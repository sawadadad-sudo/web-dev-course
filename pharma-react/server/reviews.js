import {query} from './db.js';
import {auth} from './auth.js';

const purchase=(author,root)=>`EXISTS (SELECT 1 FROM orders o JOIN order_items i ON i.order_id=o.id
 WHERE o.user_id=${author}.user_id AND i.product_id=${root}.product_id AND o.status<>'Отклонён') AS purchased`;

async function threads(rows,token=null,staff=true){
  if(!rows.length)return rows;
  const byId=new Map(rows.map(r=>[r.id,{...r,replies:[]}]));
  const replies=await query(`SELECT a.id,a.review_id,a.body,a.reply_to,a.created_at AS date,
    a.user_id IS NULL AS "isAdmin",CASE WHEN $3 THEN a.user_id IS NULL ELSE coalesce(u.token=$2,false) END AS mine,
    CASE WHEN a.user_id IS NULL THEN 'Админ' ELSE coalesce(u.nickname,'Покупатель '||u.id) END AS nickname,
    '/api/photo/avatar/'||u.photo_key AS avatar,${purchase('a','r')}
    FROM review_replies a JOIN reviews r ON r.id=a.review_id LEFT JOIN users u ON a.user_id=u.id
    WHERE a.review_id=ANY($1::int[]) ORDER BY a.id`,[[...byId.keys()],token,staff]);
  for(const a of replies)byId.get(a.review_id).replies.push(a);
  return [...byId.values()];
}
function select(personal=false){
  return `SELECT r.id,r.stars,r.body,r.created_at AS date,r.demo,r.pinned,
    r.user_id IS NULL AS "isAdmin",${purchase("r","r")},
    greatest(0,r.admin_up+v.likes) AS likes,greatest(0,r.admin_down+v.dislikes) AS dislikes,
    ${personal?`CASE WHEN $3 THEN r.user_id IS NULL ELSE COALESCE(u.token=$2,false) END AS mine,
      COALESCE(v.liked,false) AS liked,COALESCE(v.disliked,false) AS disliked,`:''}
    CASE WHEN r.user_id IS NULL THEN 'Админ' WHEN r.demo THEN 'Демо Покупатель'
      ELSE COALESCE(u.nickname,'Покупатель '||u.id) END AS nickname,
    '/api/photo/avatar/'||u.photo_key AS avatar,p.name AS product,p.id AS "productId"
    FROM reviews r LEFT JOIN users u ON u.id=r.user_id JOIN products p ON p.id=r.product_id
    CROSS JOIN LATERAL (
      SELECT (count(*) FILTER(WHERE kind='up'))::int likes,(count(*) FILTER(WHERE kind='down'))::int dislikes
      ${personal?`,bool_or(a.token=$2 AND kind='up') liked,bool_or(a.token=$2 AND kind='down') disliked`:''}
      FROM reactions x JOIN users a ON a.id=x.user_id WHERE x.review_id=r.id
    ) v`;
}
const validId=s=>/^[1-9]\d{0,8}$/.test(s);
export function publicReviews(app,isAdmin){
  const login=(req,res,next)=>isAdmin(req)?next():auth(req,res,next);
  app.get('/api/products/:id/reviews',async(req,res)=>{
    if(!validId(req.params.id))return res.sendStatus(404);
    const token=req.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
    const rows=await query(select(true)+' WHERE p.id=$1 AND NOT p.archived ORDER BY r.pinned DESC,r.created_at DESC,r.id DESC',
      [req.params.id,token||null,isAdmin(req)]);
    res.set('Cache-Control','no-store').json(await threads(rows,token||null,isAdmin(req)));
  });
  app.put('/api/reviews/:id/reactions',login,async(req,res)=>{
    const {kind,active,count}=req.body||{};
    const id=req.params.id;
    if(!validId(id)||!['up','down'].includes(kind)||(count===undefined?typeof active!=='boolean':req.user||!Number.isInteger(count)||count<0||count>999999999))return res.status(400).json({error:'Некорректная реакция'});
    if(!req.user){
      const col=kind==='up'?'admin_up':'admin_down';
      const result=count===undefined
        ?await query(`UPDATE reviews SET ${col}=${col}+$2 WHERE id=$1 RETURNING id`,[id,active?1:-1])
        :await query(`UPDATE reviews SET ${col}=$2::int-(SELECT count(*)::int FROM reactions WHERE review_id=$1 AND kind=$3) WHERE id=$1 RETURNING id`,[id,count,kind]);
      if(!result.length)return res.status(404).json({error:'Отзыв удалён'});
    }else{
      const args=[id,req.user.id,kind];
      if(active)await query('INSERT INTO reactions SELECT id,$2,$3 FROM reviews WHERE id=$1 ON CONFLICT DO NOTHING',args);
      else await query('DELETE FROM reactions WHERE review_id=$1 AND user_id=$2 AND kind=$3',args);
    }
    res.sendStatus(204);
  });
  app.put('/api/products/:id/reviews',login,async(req,res)=>{
    const {stars,body}=req.body||{};
    if(!validId(req.params.id)||!Number.isInteger(stars)||stars<1||stars>5||
      typeof body!=='string'||!body.trim()||body.trim().length>1500)
      return res.status(400).json({error:'Выберите от 1 до 5 звёзд и напишите отзыв до 1500 символов.'});
    const owner=req.user?.id??null;
    const [row]=await query(`INSERT INTO reviews(product_id,user_id,stars,body)
      SELECT id,$2,$3,$4 FROM products WHERE id=$1 AND NOT archived RETURNING id`,[req.params.id,owner,stars,body.trim()]);
    if(!row)return res.status(404).json({error:'Товар недоступен'});
    res.json(row);
  });
  const validText=v=>typeof v==='string' && v.trim().length>0 && v.trim().length<=1500;
  app.post('/api/reviews/:id/replies',login,async(req,res)=>{
    const {body,replyTo=null}=req.body||{};
    if(!validId(req.params.id)||!validText(body)||(replyTo!==null&&!validId(replyTo)))return res.sendStatus(400);
    const [row]=await query(`INSERT INTO review_replies(review_id,user_id,body,reply_to)
      SELECT r.id,$2,$3,$4 FROM reviews r JOIN products p ON p.id=r.product_id
      WHERE r.id=$1 AND NOT p.archived AND ($4::int IS NULL OR EXISTS
      (SELECT 1 FROM review_replies WHERE review_id=r.id AND id=$4)) RETURNING id`,
      [req.params.id,req.user?.id??null,body.trim(),replyTo]);
    if(!row)return res.status(404).json({error:'Ветка недоступна'});
    res.json(row);
  });
  for(const table of ['reviews','review_replies']){
    const root=table==='reviews';
    const path=root?'/api/reviews/:id':'/api/replies/:id';
    app.put(path,login,async(req,res)=>{
      const {body,stars}=req.body||{};
      if(!validId(req.params.id)||!validText(body)||(root&&(!Number.isInteger(stars)||stars<1||stars>5)))return res.sendStatus(400);
      const [row]=await query(`UPDATE ${table} SET body=$3${root?',stars=$4,updated_at=now(),demo=false':''}
        WHERE id=$1 AND user_id IS NOT DISTINCT FROM $2::int RETURNING id`,
        [req.params.id,req.user?.id??null,body.trim(),...(root?[stars]:[])]);
      if(!row)return res.status(403).json({error:'Редактировать можно только свои записи'});
      res.json(row);
    });
    app.delete(path,login,async(req,res)=>{
      if(!validId(req.params.id))return res.sendStatus(400);
      const [row]=await query(`DELETE FROM ${table} WHERE id=$1 AND ($2::boolean OR user_id=$3) RETURNING id`,
        [req.params.id,isAdmin(req),req.user?.id??null]);
      if(!row)return res.status(403).json({error:'Запись недоступна'});
      res.sendStatus(204);
    });
  }
}
export function moderate(admin){
  admin.get('/reviews',async(req,res)=>res.json(await threads(await query(select()+' ORDER BY r.pinned DESC,r.created_at DESC,r.id DESC'))));
  admin.patch('/reviews/:id',async(req,res)=>{
    if(!validId(req.params.id)||typeof req.body?.pinned!=='boolean')return res.sendStatus(400);
    const rows=await query('UPDATE reviews SET pinned=$2 WHERE id=$1 RETURNING id',[req.params.id,req.body.pinned]);
    if(!rows.length)return res.status(404).json({error:'Отзыв уже удалён'});
    res.sendStatus(204);
  });
  admin.delete('/reviews/:id',async(req,res)=>{
    if(!validId(req.params.id))return res.sendStatus(404);
    const rows=await query('DELETE FROM reviews WHERE id=$1 RETURNING id',[req.params.id]);
    if(!rows.length)return res.status(404).json({error:'Отзыв уже удалён'});
    res.sendStatus(204);
  });
}
