import {picture,productPhoto} from './photos.js';
import {staffChat} from './community.js';
import {moderate} from './reviews.js';
import { Router, json } from 'express';
import { randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { pool, query } from './db.js';

const admin = Router();
const sessions = new Map();
export function isAdmin(req){
  const token=req.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  return sessions.get(token)>Date.now();
}
const password = process.env.ADMIN_PASSWORD || '';
const digest = value => createHash('sha256').update(value).digest();
const fail = (res,status,error) => res.status(status).json({error});
const integer = n => Number.isSafeInteger(n) && n>=0 && n<=1000000;

admin.use((req,res,next)=>{
  res.set('Cache-Control','no-store');
  for(const [key,expiry] of sessions) if(expiry<=Date.now()) sessions.delete(key);
  next();
});
admin.post('/login',json(),(req,res)=>{
  if(password.length<2) return fail(res,503,'Задайте ADMIN_PASSWORD длиной от 2 символов в .env и перезапустите приложение.');
  const pass=req.body?.password;
  if(typeof pass!=='string'|| !timingSafeEqual(digest(pass),digest(password))) return fail(res,401,'Неверный пароль администратора');
  const token=randomBytes(32).toString('hex');
  sessions.set(token,Date.now()+4*3600000);
  res.json({token});
});
admin.use((req,res,next)=>{
  const token=req.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  if(!isAdmin(req)) return fail(res,401,'Войдите как администратор');
  req.adminToken=token;
  next();
});
admin.use(json({limit:'28mb'}));
admin.get('/session',(req,res)=>res.json({ttl:sessions.get(req.adminToken)-Date.now()}));
moderate(admin);
staffChat(admin);
admin.post('/logout',(req,res)=>{sessions.delete(req.adminToken);res.sendStatus(204)});
admin.get('/products',async(req,res)=>{
  const products=await query(`SELECT id,name,price,sale_price AS "salePrice",discount_percent AS "discountPercent",stock,${productPhoto},prescription,archived,category_id AS category,
    description,contraindications,side_effects AS "sideEffects" FROM products ORDER BY archived,id`);
  res.json({products,categories:await query('SELECT * FROM categories ORDER BY title')});
});
async function save(req,res){
  const b=req.body||{};
  const name=typeof b.name==='string'?b.name.trim():'';
  const texts=[b.description,b.contraindications,b.sideEffects].map(v=>v??'');
  if(!name||name.length>100||!integer(b.price)||!b.price||!integer(b.stock)||
    typeof b.category!=='string'||typeof b.prescription!=='boolean'||texts.some(v=>typeof v!=='string'||v.length>3000))
    return fail(res,400,'Проверьте название, цену, остаток и описание');
  const sale=b.discountPercent??null;
  if(sale!==null&&(!integer(sale)||sale<1||sale>99||Math.max(1,Math.round(b.price*(100-sale)/100))>=b.price))
    return fail(res,400,'Укажите скидку от 1 до 99%, которая уменьшит цену хотя бы на 1 ₽.');
  let photo;
  try {photo=await picture(b.photo)}catch(e){return fail(res,400,e.message)}
  const values=[name,b.price,b.stock,b.category,b.prescription,...texts];
  try {
    let rows;
    if(req.method==='POST'){
      rows=await query('INSERT INTO products(name,price,stock,category_id,prescription,description,contraindications,side_effects,photo,photo_key,discount_percent) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id',[...values,photo[0],photo[1],sale]);
    }else{
      rows=await query(`UPDATE products SET discount_percent=$14,name=$1,price=$2,stock=$3,category_id=$4,prescription=$5,
        description=$6,contraindications=$7,side_effects=$8,photo=CASE WHEN $13 THEN $11 ELSE photo END,
        photo_key=CASE WHEN $13 THEN $12 ELSE photo_key END WHERE id=$9 AND stock=$10 RETURNING id`,
        [...values,req.params.id,b.previousStock,...photo,sale]);
    }
    if(!rows.length) return fail(res,409,'Остаток изменился. Обновите список товаров.');
    res.status(req.method==='POST'?201:200).json(rows[0]);
  }catch(e){
    if(e.code==='23505') return fail(res,409,'Такое название уже есть в каталоге или архиве');
    if(e.code==='23503') return fail(res,400,'Категория не найдена');
    throw e;
  }
}
admin.post('/products',save);
admin.put('/products/:id',save);
admin.patch('/products/:id',async(req,res)=>{
  if(typeof req.body?.archived!=='boolean')return fail(res,400,'Укажите состояние карточки');
  const [row]=await query('UPDATE products SET archived=$1 WHERE id=$2 RETURNING id',[req.body.archived,req.params.id]);
  if(!row)return fail(res,404,'Товар не найден');
  res.json(row);
});
admin.get('/orders',async(req,res)=>{
  res.json(await query(`SELECT o.id,o.created_at AS date,o.status,o.comment,u.name,u.phone, o.contact_phone AS "contactPhone",o.contact_email AS email,o.last_four AS "lastFour",
    json_agg(json_build_object('name',p.name,'qty',i.quantity,'price',i.price) ORDER BY p.id) AS items
    FROM orders o JOIN users u ON u.id=o.user_id JOIN order_items i ON i.order_id=o.id
    JOIN products p ON p.id=i.product_id GROUP BY o.id,u.id ORDER BY o.id DESC`));
});

// Старая история не списывала складские остатки. Возвращаем только реально списанные упаковки.
export async function changeOrder(req,res){
  const cancel=req.method==='DELETE';
  const {status,comment}=req.body||{};
  if(!cancel && (!['Оплачен','Собран','Доставлен','Отклонён'].includes(status)||typeof comment!=='string'||comment.length>500))
    return fail(res,400,'Проверьте статус и комментарий');
  const client=await pool.connect();
  try{
    await client.query('BEGIN');
    const {rows:[order]}=await client.query('SELECT * FROM orders WHERE id=$1 FOR UPDATE',[Number(req.params.id)||0]);
    if(!order||(cancel&&order.user_id!==req.user.id)){
      await client.query('ROLLBACK');return fail(res,404,'Заказ не найден');
    }
    if(!cancel && order.status==='Отклонён' && status!==order.status){
      await client.query('ROLLBACK');return fail(res,409,'Отклонённый заказ нельзя открыть повторно');
    }
    const release=order.reserved && (cancel||status==='Отклонён');
    if(release)await client.query(`UPDATE products p SET stock=p.stock+i.quantity FROM order_items i
      WHERE i.order_id=$1 AND i.product_id=p.id`,[order.id]);
    if(cancel)await client.query('DELETE FROM orders WHERE id=$1',[order.id]);
    else await client.query('UPDATE orders SET status=$1,comment=$2,reserved=$3 WHERE id=$4',
      [status,comment,order.reserved&&!release,order.id]);
    await client.query('COMMIT');
    res.sendStatus(204);
  }catch(e){await client.query('ROLLBACK');throw e}
  finally{client.release()}
}
admin.put('/orders/:id',changeOrder);
export default admin;
