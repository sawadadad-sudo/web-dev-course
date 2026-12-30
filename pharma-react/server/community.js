import {query} from './db.js';
import {auth} from './auth.js';

const valid=id=>/^[1-9]\d{0,8}$/.test(id);
const bad=res=>res.status(400).json({error:'Проверьте данные'});
const timeline=id=>query('SELECT id,staff,body,created_at AS date FROM messages WHERE user_id=$1 ORDER BY id',[id]);

async function send(req,res,staff){
  const id=staff?req.params.id:req.user.id;
  const text=req.body?.body;
  if(!valid(id)||typeof text!=='string'||!text.trim()||text.length>2000)return bad(res);
  if(staff){
    const rows=await query(`WITH reply AS (
      INSERT INTO messages(user_id,staff,body) SELECT $1,true,$2
      WHERE EXISTS(SELECT 1 FROM messages WHERE user_id=$1 AND NOT staff) RETURNING user_id
    ) INSERT INTO notices(user_id,body) SELECT user_id,'Поддержка ответила на ваше сообщение' FROM reply RETURNING id`,[id,text.trim()]);
    if(!rows.length)return bad(res);
  }else await query('INSERT INTO messages(user_id,staff,body) VALUES($1,false,$2)',[id,text.trim()]);
  res.status(201).json({ok:true});
}

export function staffChat(admin){
  admin.get('/support',async(req,res)=>res.json(await query(`
    SELECT t.*,u.name,u.phone FROM (
      SELECT DISTINCT ON(user_id) user_id AS id,staff,body,created_at AS date
      FROM messages ORDER BY user_id,messages.id DESC
    ) t JOIN users u ON u.id=t.id ORDER BY t.staff,t.date DESC`)));
  admin.get('/support/:id',async(req,res)=>valid(req.params.id)?res.json(await timeline(req.params.id)):bad(res));
  admin.post('/support/:id',(req,res)=>send(req,res,true));
}

export function community(app){
  app.get('/api/hotline',(req,res)=>res.json({phone:process.env.HOTLINE_PHONE||'+79999999999'}));
  app.get('/api/support',auth,async(req,res)=>res.set('Cache-Control','no-store').json(await timeline(req.user.id)));
  app.post('/api/support',auth,(req,res)=>send(req,res,false));
  app.get('/api/inbox',auth,async(req,res)=>{
    const ids=[req.user.id];
    const favorites=await query('SELECT product_id FROM favorites WHERE user_id=$1',ids);
    const notices=await query(`SELECT n.id,n.body,n.seen,n.created_at AS date,n.product_id AS product,p.archived
       FROM notices n LEFT JOIN products p ON p.id=n.product_id WHERE n.user_id=$1 ORDER BY n.id DESC`,ids);
    res.set('Cache-Control','no-store').json({favorites:favorites.map(f=>f.product_id),notices});
  });
  app.put('/api/inbox',auth,async(req,res)=>{
    const {id,through}=req.body||{};
    if(!valid(id)&&!valid(through))return bad(res);
    await query('UPDATE notices SET seen=true WHERE user_id=$1 AND '+(valid(id)?'id=$2':'id<=$2'),[req.user.id,valid(id)?id:through]);
    res.sendStatus(204);
  });
  app.put('/api/favorites/:id',auth,async(req,res)=>{
    if(!valid(req.params.id)||typeof req.body?.active!=='boolean')return bad(res);
    const ids=[req.user.id,req.params.id];
    if(!req.body.active)await query('DELETE FROM favorites WHERE user_id=$1 AND product_id=$2',ids);
    else await query(`WITH added AS (
      INSERT INTO favorites(user_id,product_id) SELECT $1,id FROM products WHERE id=$2 AND NOT archived
      ON CONFLICT DO NOTHING RETURNING product_id,user_id
    ) INSERT INTO notices(user_id,product_id,body)
      SELECT a.user_id,p.id,p.name||' — скидка '||p.discount_percent||'%, цена '||p.sale_price||' ₽'
      FROM added a JOIN products p ON p.id=a.product_id WHERE p.sale_price IS NOT NULL`,ids);
    res.sendStatus(204);
  });
}
