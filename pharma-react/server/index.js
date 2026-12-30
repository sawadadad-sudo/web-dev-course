import cart,{sameCart} from './cart.js';
import {picture, productPhoto, userFields, servePhoto} from './photos.js';
import {publicReviews} from './reviews.js';
import admin, { changeOrder, isAdmin } from './admin.js';
import compression from 'compression';
import express from 'express';
import { randomBytes, randomUUID } from 'node:crypto';
import { createWriteStream, existsSync } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { resolve } from 'node:path';
import { pool, query, initSchema } from './db.js';
import {receipt,validAddress} from './mail.js';
import {community} from './community.js';
import { seed, enrich } from './seed.js';
import swaggerUi from 'swagger-ui-express';
import { openapi } from './openapi.js';
import { MAX_QTY, normalizePhone, validPhone, validRegistration, validItems, normalizeItems } from './validators.js';
import { auth, hashPassword, checkPassword } from './auth.js';

const app = express();
app.use((req, res, next) => { console.log(req.method, req.url); next(); });
const imageJson=express.json({limit:'28mb'});
app.put('/api/me',auth,imageJson);
app.use('/api/admin',admin);
app.use(express.json());
app.get('/api/photo/:kind/:key',servePhoto);
publicReviews(app,isAdmin);
community(app);
app.use('/api/cart',cart);

const fail = (res, status, error) => res.status(status).json({ error });
async function startSession(user) {
  const token = randomBytes(32).toString('hex');
  await query('UPDATE users SET token = $1 WHERE id = $2', [token, user.id]);
  return {token,user:{name:user.name,phone:user.phone,nickname:user.nickname,avatar:user.avatar}};
}

app.get('/api/searches',async(req,res)=>{
  res.set('Cache-Control','no-store').json(await query(`SELECT p.id,p.name
    FROM product_searches s JOIN products p ON p.id=s.product_id
    WHERE NOT p.archived ORDER BY s.hits DESC,s.last_hit DESC,p.id LIMIT 3`));
});
app.post('/api/searches/:id',async(req,res)=>{
  if(!/^[1-9]\d{0,8}$/.test(req.params.id))return res.sendStatus(400);
  const rows=await query(`INSERT INTO product_searches(product_id)
    SELECT id FROM products WHERE id=$1 AND NOT archived
    ON CONFLICT(product_id) DO UPDATE SET hits=product_searches.hits+1,last_hit=now()
    RETURNING product_id`,[req.params.id]);
  res.sendStatus(rows.length?204:404);
});

app.get('/api/products', async (req, res) => {
  res.json(await query(`SELECT id, name, price AS "regularPrice", discount_percent AS "discountPercent", COALESCE(sale_price,price) AS price, stock, category_id AS category, ${productPhoto}, prescription,
    (SELECT round(avg(stars),1)::float FROM reviews WHERE product_id=products.id) AS rating,
    (SELECT count(*)::int FROM reviews WHERE product_id=products.id) AS "reviewCount",
    (SELECT count(*)::int FROM order_items i JOIN orders o ON o.id=i.order_id WHERE i.product_id=products.id AND o.status<>'Отклонён') AS "orderCount",
    description, contraindications, side_effects AS "sideEffects" FROM products WHERE NOT archived ORDER BY id`));
});

app.post('/api/register', async (req, res) => {
  const { name, phone, password } = req.body ?? {};
  if (!validRegistration(req.body)) return fail(res, 400, 'Проверьте имя, телефон и пароль (от 4 символов)');
  const nick=req.body.nickname??'';
  if(typeof nick!=='string'||nick.trim().length>32)return fail(res,400,'Ник должен быть не длиннее 32 символов');
  const rows = await query('INSERT INTO users(name, phone, hash,nickname) VALUES ($1,$2,$3,$4) ON CONFLICT (phone) DO NOTHING RETURNING id',
    [name.trim(), normalizePhone(phone), hashPassword(String(password)),nick.trim()||null]);
  rows.length ? res.status(201).json({ ok: true }) : fail(res, 409, 'Этот телефон уже зарегистрирован');
});

app.post('/api/login', async (req, res) => {
  const { phone, password } = req.body ?? {};
  const number=normalizePhone(phone);
  if(!validPhone(phone))return fail(res,401,'Неверный телефон или пароль');
  const legacy=number.replace(/^7(?=\d{10}$)/,'8');
  const users=await query(`SELECT id,hash,${userFields} FROM users WHERE phone IN ($1,$2) ORDER BY (phone=$1) DESC`,[number,legacy]);
  const user=users.find(u=>checkPassword(String(password ?? ''),u.hash));
  if (!user) return fail(res, 401, 'Неверный телефон или пароль');
  res.json(await startSession(user));
});

app.get('/api/me',auth,async(req,res)=>{
  const [user]=await query(`SELECT ${userFields} FROM users WHERE id=$1`,[req.user.id]);
  res.set('Cache-Control','no-store').json(user);
});
app.put('/api/me', async (req, res) => {
  const { name, phone } = req.body ?? {};
  if (!name?.trim() || !validPhone(phone)) return fail(res, 400, 'Проверьте имя и телефон');
  if ((await query('SELECT 1 FROM users WHERE phone = $1 AND id <> $2', [normalizePhone(phone), req.user.id])).length) return fail(res, 409, 'Телефон занят');
  const nick=req.body.nickname;
  if(nick!==undefined&&(typeof nick!=='string'||!nick.trim()||nick.trim().length>32))
    return fail(res,400,'Укажите ник длиной до 32 символов');
  let photo;
  try { photo=await picture(req.body.photo,true); }
  catch(e){ return fail(res,400,e.message); }
  const [user]=await query(`UPDATE users SET name=$1,phone=$2,nickname=COALESCE($4,nickname),
    photo=CASE WHEN $7 THEN $5 ELSE photo END,photo_key=CASE WHEN $7 THEN $6 ELSE photo_key END
    WHERE id=$3 RETURNING ${userFields}`,[name.trim(),normalizePhone(phone),req.user.id,nick?.trim(),...photo]);
  res.json(user);
});

app.get('/api/orders', auth, async (req, res) => {
  res.json(await query(`SELECT o.id AS number, to_char(o.created_at, 'DD.MM.YYYY') AS date, o.status,
      SUM(i.price::bigint * i.quantity) AS total
    FROM orders o JOIN order_items i ON i.order_id = o.id
    WHERE o.user_id = $1 GROUP BY o.id ORDER BY o.id DESC`, [req.user.id]));
});

app.post('/api/orders', auth, async (req, res) => {
  const {email,phone,lastFour}=req.body||{};
  if((email!==undefined&&!validAddress(email))||(phone!==undefined&&(typeof phone!=='string'||!validPhone(phone)))||
     (lastFour!==undefined&&(typeof lastFour!=='string'||!/^\d{4}$/.test(lastFour))))
    return fail(res,400,'Проверьте email, телефон и данные карты');
  const items = req.body?.items;
  if (!Array.isArray(items) || !items.length) return fail(res, 400, 'Корзина пуста');
  if (!validItems(items)) return fail(res, 400, 'Неверное количество');
  const merged = normalizeItems(items);
  if (merged.some(i => i.quantity > MAX_QTY)) return fail(res, 400, 'Неверное количество');
  // транзакция: заказ и его позиции сохраняются целиком или не сохраняются вовсе
  const client = await pool.connect();
  const lines=[];
  let total=0,number;
  try {
    await client.query('BEGIN');
    if(!await sameCart(client,req.user.id,items)){
      await client.query('ROLLBACK');
      return fail(res,409,'Корзина изменилась. Проверьте товары перед оформлением.');
    }
    const {rows:[order]}=await client.query('INSERT INTO orders(user_id,reserved,contact_email,contact_phone,last_four) VALUES($1,true,$2,$3,$4) RETURNING id',
      [req.user.id,email,normalizePhone(phone||req.user.phone),lastFour]);
    number=order.id;
    for (const item of merged.sort((a,b)=>String(a.name).localeCompare(String(b.name)))) {
      const {rows:[p]} = await client.query('SELECT id,COALESCE(sale_price,price) AS price,stock FROM products WHERE name=$1 AND NOT archived FOR UPDATE',[String(item.name)]);
      if(!p) {await client.query('ROLLBACK');return fail(res,400,'Товар недоступен. Обновите корзину.');}
      if(p.stock<item.quantity || items.some(i=>i.name===item.name && i.price!==undefined && i.price!==p.price)){
        await client.query('ROLLBACK');
        return fail(res,409,'Изменилась цена или недостаточно товара. Обновите корзину.');
      }
      await client.query('DELETE FROM cart_items WHERE user_id=$1 AND product_id=$2',[req.user.id,p.id]);
      await client.query('UPDATE products SET stock=stock-$1 WHERE id=$2',[item.quantity,p.id]);
      await client.query('INSERT INTO order_items VALUES ($1,$2,$3,$4)',[order.id,p.id,item.quantity,p.price]);
      lines.push(item.name+" × "+item.quantity+" — "+(p.price*item.quantity)+" ₽");
      total+=p.price*item.quantity;
    }
    await client.query('COMMIT');

  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  res.status(201).json({number,total,mail:await receipt(email,number,total,lines)});
});

app.delete('/api/orders/:id',auth,changeOrder);
app.get('/admin-:section.html',(req,res)=>res.redirect('/admin/'+req.params.section));

// загрузка рецепта потоком прямо в файл
app.post('/api/recipes', auth, async (req, res) => {
  const ext = { 'image/png': 'png', 'image/jpeg': 'jpg' }[req.headers['content-type']];
  const size = Number(req.headers['content-length']);
  if (!ext || !size || size > 5e6) return fail(res, 400, 'Нужен PNG или JPG до 5 МБ');
  const file = `${randomUUID()}.${ext}`;
  await pipeline(req, createWriteStream(`data/recipes/${file}`));
  res.status(201).json({ file });
});

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openapi));
app.use('/api', (req, res) => fail(res, 404, 'Нет такого маршрута'));

// в production сервер отдаёт и собранный React
if (existsSync('dist')) {
  app.use(compression());
  app.use('/assets', express.static('dist/assets', { immutable: true, maxAge: '1y' }));
  app.use('/webp', express.static('dist/webp', { maxAge: '1d' }));
  app.use(express.static('dist'));
  app.get('/{*path}', (req, res) => {
    if (!/^\/(catalog|product\/\d+|admin(\/(products|orders|reports|reviews|support))?|favorites|notifications|support|cart|checkout|success|login|register|profile(\/edit)?)\/?$/.test(req.path))
      res.status(404);
    res.sendFile(resolve('dist/index.html'));
  });
}
app.use((err, req, res, next) => { console.error(err); fail(res, err.status || 500, 'Ошибка сервера'); });

await initSchema();
await seed();
await enrich();
app.listen(3001, () => console.log('API: http://localhost:3001'));
