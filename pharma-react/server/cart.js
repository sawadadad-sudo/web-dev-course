import {Router} from 'express';
import {auth} from './auth.js';
import {pool,query} from './db.js';
import {MAX_QTY} from './validators.js';

const cart=Router();
cart.use(auth);
cart.use((req,res,next)=>{res.set('Cache-Control','no-store');next()});

const list=`SELECT c.product_id AS id,c.quantity,p.name,COALESCE(p.sale_price,p.price) AS price
  FROM cart_items c JOIN products p ON p.id=c.product_id
  WHERE c.user_id=$1 AND NOT p.archived ORDER BY c.product_id`;
cart.get('/',async(req,res)=>res.json(await query(list,[req.user.id])));

// Изменения корзины и оформление заказа одного покупателя выполняются по очереди.
export async function lockCart(client,owner){
  await client.query('SELECT pg_advisory_xact_lock(1742,$1::integer)',[owner]);
}
export async function sameCart(client,owner,items){
  await lockCart(client,owner);
  const {rows}=await client.query(list,[owner]);
  return rows.length===items.length && rows.every(row=>items.some(item=>
    item.name===row.name && item.quantity===row.quantity && (item.id===undefined||item.id===row.id)));
}

async function change(req,res){
  const id=Number(req.params.id), owner=req.user.id;
  const quantity=req.method==='DELETE'?0:req.method==='POST'?1:req.body?.quantity;
  if(!Number.isInteger(id)||id<1||id>2147483647||!Number.isInteger(quantity)||quantity<0||
     quantity>MAX_QTY||(req.method==='PUT'&&!quantity))
    return res.status(400).json({error:'Проверьте товар и количество'});
  const client=await pool.connect();
  try{
    await client.query('BEGIN');
    await lockCart(client,owner);
    if(!quantity){
      await client.query('DELETE FROM cart_items WHERE user_id=$1 AND product_id=$2',[owner,id]);
    }else{
      const {rows:[product]}=await client.query(`SELECT p.stock,COALESCE(c.quantity,0) AS current_qty
        FROM products p LEFT JOIN cart_items c ON c.product_id=p.id AND c.user_id=$1
        WHERE p.id=$2 AND NOT p.archived`,[owner,id]);
      const next=quantity+(req.method==='POST'?(product?.current_qty||0):0);
      if(!product||next>product.stock||next>MAX_QTY){
        await client.query('ROLLBACK');
        return res.status(409).json({error:product?'Можно добавить до '+Math.min(MAX_QTY,product.stock)+' шт.':'Товар недоступен'});
      }
      await client.query(`INSERT INTO cart_items(user_id,product_id,quantity) VALUES ($1,$2,$3)
        ON CONFLICT(user_id,product_id) DO UPDATE SET quantity=excluded.quantity`,[owner,id,next]);
    }
    const {rows}=await client.query(list,[owner]);
    await client.query('COMMIT');
    res.json(rows);
  }catch(e){await client.query('ROLLBACK');throw e}
  finally{client.release()}
}
cart.post('/:id',change);
cart.put('/:id',change);
cart.delete('/:id',change);
export default cart;
