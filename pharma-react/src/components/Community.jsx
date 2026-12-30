import {createContext,useContext,useEffect,useState,useRef,useCallback} from 'react';
import {Link,Navigate,useNavigate} from 'react-router-dom';
import {Heart,Phone,Bell,MessageCircle,Send,ChevronRight,Tag} from 'lucide-react';
import {api} from '../api';
import {notify} from '../utils';
import {useAdmin} from '../adminSession';
import {useProducts} from '../ProductsContext';
import ProductCard from './ProductCard';

const Context=createContext(null);
const stamp=date=>new Date(date).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'});
export const useInbox=()=>useContext(Context);
function useFeed(path,token,interval=6000){
  const [data,setData]=useState(null);
  const [error,setError]=useState('');
  const seq=useRef(0);
  const refresh=useCallback(async()=>{
    if(!path)return;
    const n=++seq.current;
    try{
      const value=await api(path,{token});
      if(n===seq.current){setData(value);setError('')}
    }catch(e){if(n===seq.current)setError(e.message)}
  },[path,token]);
  useEffect(()=>{
    if(!path)return;
    refresh();
    const id=setInterval(()=>{if(!document.hidden)refresh()},interval);
    window.addEventListener('focus',refresh);
    return ()=>{++seq.current;clearInterval(id);window.removeEventListener('focus',refresh)};
  },[refresh,interval,path]);
  return {data,error,refresh};
}
export function Community({token,children}){
  const {data,refresh,error}=useFeed(token?'/inbox':null,token);
  const [phone,setPhone]=useState('');
  useEffect(()=>{api('/hotline').then(v=>setPhone(v.phone)).catch(()=>{})},[]);
  const notices=data?.notices||[];
  async function mark(body){
    try{await api('/inbox',{method:'PUT',body,token});await refresh()}catch(e){notify(e.message)}
  }
  return <Context.Provider value={{token,phone,favorites:data?.favorites||[],notices,unread:notices.filter(n=>!n.seen).length,mark,refresh,error}}>
    {children}
  </Context.Provider>;
}
export function Hotline(){
  const {phone}=useInbox();
  const shown=phone.replace(/^\+7(\d{3})(\d{3})(\d{2})(\d{2})$/,'+7 $1 $2-$3-$4');
  return phone?<a className="hotline" href={'tel:'+phone.replace(/[^+\d]/g,'')}><Phone size={16}/>Горячая линия · {shown}</a>:null;
}
export function Favorite({id}){
  const {token,favorites,refresh}=useInbox();
  const admin=useAdmin();
  const [busy,setBusy]=useState(false);
  const navigate=useNavigate();
  if(admin.token)return null;
  const active=favorites.includes(id);
  const title=active?'Удалить из избранного':'Добавить в избранное';
  async function change(){
    if(!token){notify('Войдите, чтобы сохранить товар');navigate('/login');return}
    setBusy(true);
    try{
      await api('/favorites/'+id,{method:'PUT',body:{active:!active},token});
      await refresh();
      notify(active?'Удалено из избранного':'Добавлено в избранное');
    }catch(e){notify(e.message)}finally{setBusy(false)}
  }
  return <button type="button" className="heart" aria-label={title} title={title} aria-pressed={active} disabled={busy} onClick={change}><Heart size={20} fill={active?'currentColor':'none'}/></button>;
}
export function AccountLinks(){
  const {unread}=useInbox();
  return <div className="account-links">
    <Link to="/favorites"><Heart/>Избранное</Link>
    <Link to="/notifications"><Bell/>Уведомления {unread>0&&<b>{unread}</b>}</Link>
    <Link to="/support"><MessageCircle/>Чат с поддержкой</Link>
  </div>;
}
export function CustomerPage({page}){
  const {token,favorites,notices,unread,mark,error}=useInbox();
  const products=useProducts();
  if(!token)return <Navigate to="/login" replace/>;
  const saved=products.filter(p=>favorites.includes(p.id));
  return <main>
    <Link to="/profile">← Личный кабинет</Link>
    <AccountLinks/>
    {error&&<p role="alert">{error}</p>}
    {page==='favorites'?<><h2>Избранное</h2>
      <section className="product-grid">{saved.map(p=><ProductCard key={p.id} product={p}/>)}</section>
      {!saved.length&&<p>Нажмите на сердечко в <Link to="/catalog">каталоге</Link>, чтобы сохранить товар.</p>}</>:
      page==='support'?<><h2>Чат с поддержкой</h2><Chat token={token}/></>:
      <><div className="review-title"><h2>Уведомления</h2>
      {!!unread&&<button onClick={()=>mark({through:notices[0].id})}>Прочитать все</button>}</div>
      {!notices.length&&<p>Здесь появятся скидки на избранное и ответы поддержки.</p>}
      {notices.map(n=><Link className={'notice card '+(n.seen?'':'fresh')} key={n.id}
        to={!n.product?'/support':n.archived?'/favorites':'/product/'+n.product} onClick={()=>mark({id:n.id})}>
        {n.product?<Tag/>:<MessageCircle/>}<span>{n.body}<small>{stamp(n.date)}{n.archived?' · Товар в архиве':''}</small></span><ChevronRight/>
      </Link>)}</>}
  </main>;
}

function Chat({token,id}){
  const path=id?'/admin/support/'+id:'/support';
  const {data,error,refresh}=useFeed(path,token,3000);
  const [text,setText]=useState('');
  const [busy,setBusy]=useState(false);
  const log=useRef(null);
  useEffect(()=>{if(log.current)log.current.scrollTop=log.current.scrollHeight},[data?.length]);
  async function send(e){
    e.preventDefault();
    if(!text.trim()||busy)return;
    setBusy(true);
    try{await api(path,{method:'POST',token,body:{body:text.trim()}});setText('');await refresh()}
    catch(e){notify(e.message)}finally{setBusy(false)}
  }
  return <section className="card chat">
    {!id&&<Hotline/>}
    <div ref={log} className="messages" role="log">
      {error&&<p role="alert">{error}</p>}
      {data?.length===0&&<p>Напишите нам по поводу товара или заказа. Не указывайте данные карты и пароли.</p>}
      {data?.map(m=><div key={m.id} className={m.staff===!!id?'outgoing':''}>
        <small>{m.staff?'Поддержка':id?'Покупатель':'Вы'} · {stamp(m.date)}</small>{m.body}</div>)}
    </div>
    <form onSubmit={send}><textarea disabled={busy} required maxLength={2000} aria-label="Сообщение" placeholder="Напишите сообщение…" value={text} onChange={e=>setText(e.target.value)}/>
    <button disabled={busy||!text.trim()}><Send size={18}/>Отправить</button></form>
  </section>;
}
export function StaffChat(){
  const {token}=useAdmin();
  const {data,error}=useFeed('/admin/support',token,4000);
  const [selected,select]=useState(null);
  useEffect(()=>{if(data?.length&&!data.some(t=>t.id===selected))select(data[0].id)},[selected,data]);
  const current=data?.find(t=>t.id===selected)||data?.[0];
  return <><h2>Поддержка</h2>{error&&<p role="alert">{error}</p>}
    {data?.length===0?<p>Пока нет обращений.</p>:<div className="threads">
      <div>{data?.map(t=><button key={t.id} aria-pressed={t.id===current?.id} onClick={()=>select(t.id)}>
        <b>{t.name} · {t.phone}</b><small>{stamp(t.date)} · {t.staff?'Ответ отправлен':'Ждёт ответа'}</small>
        <span>{t.body.slice(0,70)}</span></button>)}</div>
      {current&&<div><h3>{current.name}</h3><Chat key={current.id} token={token} id={current.id}/></div>}
    </div>}</>;
}
