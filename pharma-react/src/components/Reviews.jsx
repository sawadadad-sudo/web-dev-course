import {useAdmin} from '../adminSession';
import {ShieldCheck,BadgeCheck} from 'lucide-react';
import {useEffect,useState} from 'react';
import {Link,useNavigate,useLocation} from 'react-router-dom';
import {Star,Trash2,ThumbsUp,ThumbsDown,Pin} from 'lucide-react';
import {api} from '../api';
import {load,notify} from '../utils';
import {Avatar} from './PhotoField';

const stars=[1,2,3,4,5];
function Score({value}){
  return <span className="score" role="img" aria-label={value+' из 5'}>
    {stars.map(n=><Star key={n} size={17} fill={n<=value?'#eea51d':'none'} color={n<=value?'#d99212':'#94a6ad'}/>)}
  </span>;
}
function Identity({user}){
  return user.isAdmin?<span className="avatar official"><ShieldCheck size={24}/></span>:<Avatar user={user}/>;
}
function Counter({kind,value,active,staff,busy,save}){
  const [editing,edit]=useState(false);
  const Icon=kind==='up'?ThumbsUp:ThumbsDown;
  const title=kind==='up'?'Согласны':'Не согласны';
  if(editing)return <label className="counter">{title}
    <input autoFocus type="number" min="0" max="999999999" defaultValue={value}
      onFocus={e=>e.target.select()} onKeyDown={e=>{
        if(e.key==='Escape'){e.target.value=value;e.target.blur()}
        if(e.key==='Enter')e.target.blur();
      }} onBlur={e=>{
        const n=e.target.valueAsNumber;
        edit(false);
        if(Number.isInteger(n)&&n>=0&&n<=999999999&&n!==value)save({kind,count:n});
      }}/>
  </label>;
  return <button disabled={busy} aria-pressed={staff?undefined:!!active}
    onClick={()=>staff?edit(true):save({kind,active:!active})}>
    <Icon size={16}/>{title} <b>{value}</b></button>;
}

export function Feedback({row,reload,moderation=false}){
  const admin=useAdmin();
  const token=admin.token||load('token');
  const [busy,setBusy]=useState(false);
  const [editor,setEditor]=useState(null);
  const [open,expand]=useState(false);
  const navigate=useNavigate();
  const link='/product/'+row.productId+'#review-'+row.id;
  const path='/reviews/'+row.id;
  const replies=row.replies||[];
  async function act(url,method,body){
    if(!token)return notify('Сначала войдите в аккаунт');
    setBusy(true);
    try{
      await api(url,{token,method,body});
      if(method==='POST')expand(true);
      if(body?.body)setEditor(null);
      reload();
      if(method==='DELETE'||body?.stars)window.dispatchEvent(new Event('productschange'));
    }catch(e){notify(e.message)}finally{setBusy(false)}
  }
  function entry(r,root){
    const url=root?path:'/replies/'+r.id;
    const owner=r.mine||(admin.token&&r.isAdmin);
    const parent=replies.find(x=>x.id===r.reply_to);
    const editing=editor?.url===url;
    function submit(e){
      e.preventDefault();
      const f=new FormData(e.target);
      const body=f.get('body').trim();
      if(!body)return notify('Введите текст');
      if(editor.reply)act(path+'/replies','POST',{body,replyTo:root?null:r.id});
      else act(url,'PUT',{body,stars:root?Number(f.get('stars')):undefined});
    }
    function erase(){
      const question=root?(replies.length?'Удалить отзыв вместе со всеми ответами?':'Удалить отзыв?'):'Удалить ответ?';
      if(confirm(question))act(url,'DELETE');
    }
    return <div key={url} className={root?'message':'response'+(r.isAdmin?' staff-response':'')}>
      <div className="author">
        <Identity user={r}/>
        <div><b>{r.nickname}</b>
          {r.isAdmin&&<span className="verified"><ShieldCheck size={14}/>Администратор</span>}
          {r.purchased&&<span className="purchased"><BadgeCheck size={16}/>Подтверждённая покупка</span>}
          <time dateTime={r.date}>{new Date(r.date).toLocaleDateString('ru-RU')}</time>
        </div>
        {root&&<Score value={r.stars}/>}
      </div>
      {root&&moderation&&<h3><Link to={link}>{row.product}</Link></h3>}
      <p>{parent&&<strong>{parent.nickname}, </strong>}{r.body}</p>
      <div className="reactions">
        {root&&<>
          {['up','down'].map(kind=><Counter key={kind} kind={kind} staff={!!admin.token} busy={busy}
            value={kind==='up'?r.likes:r.dislikes} active={kind==='up'?r.liked:r.disliked}
            save={body=>act(path+'/reactions','PUT',body)}/>)}
          {admin.token&&<button disabled={busy} onClick={()=>act('/admin'+path,'PATCH',{pinned:!r.pinned})}>
            <Pin size={16}/>{r.pinned?'Открепить':'Закрепить'}</button>}
        </>}
        {token&&<button disabled={busy} onClick={()=>setEditor({url,reply:true})}>Ответить</button>}
        {owner&&<button disabled={busy} onClick={()=>setEditor({url,reply:false})}>Редактировать</button>}
        {(owner||admin.token)&&<button disabled={busy} className="red" onClick={erase}><Trash2 size={16}/>{root?'Удалить отзыв':'Удалить ответ'}</button>}
      </div>
      {editing&&<form key={String(editor.reply)} className="review-form" onSubmit={submit}>
        {editor.reply?<h4>Ответ для {r.nickname}</h4>:root&&<select aria-label="Оценка" name="stars" defaultValue={r.stars}>{stars.map(n=><option key={n} value={n}>{n} ★</option>)}</select>}
        <textarea name="body" aria-label="Сообщение" autoFocus maxLength={1500} rows={3} required defaultValue={editor.reply?'':r.body}/>
        <button disabled={busy}>{editor.reply?'Отправить':'Сохранить'}</button>
        <button className="undo" type="button" onClick={()=>setEditor(null)}>Отмена</button>
      </form>}
    </div>;
  }
  return <div id={'review-'+row.id} className={'feedback'+(row.isAdmin?' official-review':'')}
    onClick={e=>{if(moderation&&!e.target.closest('button,a,form,label,input')&&!window.getSelection()?.toString())navigate(link)}}>
    {row.pinned&&<span className="pinned"><Pin size={15}/>Закреплено</span>}
    {entry(row,true)}
    {!!replies.length&&<button className="thread-toggle" aria-expanded={open} onClick={()=>expand(!open)}>
      {open?'Свернуть':'Посмотреть ответы ('+replies.length+')'}</button>}
    {open&&replies.map(r=>entry(r,false))}
  </div>;
}
export default function Reviews({id}){
  const admin=useAdmin();
  return <ReviewList key={id+(admin.token?'staff':'buyer')} id={id}/>;
}
function ReviewList({id}){
  const [list,setList]=useState(null);
  const [error,setError]=useState('');
  const [edit,setEdit]=useState(false);
  const [score,setScore]=useState(0);
  const [busy,setBusy]=useState(false);
  const [version,refresh]=useState(0);
  const admin=useAdmin();
  const token=admin.token||load('token');
  const user=admin.token?{nickname:'Админ',isAdmin:true}:load('currentUser');
  const url='/products/'+id+'/reviews';
  useEffect(()=>{
    let generation=0;
    const fetchList=()=>{
      const current=++generation;
      api(url,{token}).then(rows=>{if(generation===current){setList(rows);setError('')}})
        .catch(e=>{if(generation===current)setError(e.message)});
    };
    fetchList();
    window.addEventListener('focus',fetchList);
    return ()=>{++generation;window.removeEventListener('focus',fetchList)};
  },[url,version,token]);
  const [order,setOrder]=useState('new');
  const [filter,setFilter]=useState('');
  const rank=r=>order==='popular'?r.likes+r.dislikes:order==='rating'?r.likes-r.dislikes:0;
  const visible=list?.filter(r=>!filter||r.stars===Number(filter)).sort((a,b)=>
    Number(b.pinned)-Number(a.pinned)||rank(b)-rank(a)||Date.parse(b.date)-Date.parse(a.date)||b.id-a.id);
  const {hash}=useLocation();
  const loaded=!!list;
  useEffect(()=>{
    if(!loaded||!/^#review-\d+$/.test(hash))return;
    const frame=requestAnimationFrame(()=>document.getElementById(hash.slice(1))?.scrollIntoView({block:'center'}));
    return ()=>cancelAnimationFrame(frame);
  },[hash,loaded]);
  const average=list?.length?(list.reduce((s,r)=>s+r.stars,0)/list.length).toFixed(1).replace('.',','):null;
  async function submit(e){
    e.preventDefault();
    const body=e.target.elements.body.value.trim();
    if(!body||!score)return setError('Поставьте оценку и напишите отзыв.');
    setBusy(true);
    try{
      await api(url,{token,method:'PUT',body:{stars:score,body}});
      setEdit(false);refresh(v=>v+1);
      window.dispatchEvent(new Event('productschange'));
      notify('Ваш отзыв опубликован');
    }catch(err){setError(err.message)}finally{setBusy(false)}
  }
  return <section className="reviews card" id="reviews">
    <div className="review-title">
      <h2>Отзывы покупателей</h2>
      {average&&<b className="mean">★ {average} из 5 · {list.length}</b>}
      {!edit&&(user?<button onClick={()=>{setScore(0);setEdit(true)}} disabled={!list}>
        Оставить отзыв</button>:<Link to="/login">Войти, чтобы оставить отзыв</Link>)}
    </div>
    {edit&&<form className="review-form" onSubmit={submit}>
      <div className="author"><Identity user={user}/><b>{user?.nickname||'Покупатель'}</b></div>
      <fieldset><legend>Ваша оценка</legend>
        {stars.map(n=><label key={n}>
          <input type="radio" name="stars" required checked={score===n} onChange={()=>setScore(n)} aria-label={n+' из 5'}/>
          <Star size={30} fill={n<=score?'#eea51d':'none'} color={n<=score?'#d99212':'#6d8589'}/>
        </label>)}
      </fieldset>
      <textarea name="body" aria-label="Текст отзыва" required maxLength={1500} rows={4}  placeholder="Расскажите о товаре. Не указывайте личные данные."/>
      <button disabled={busy}>Опубликовать</button>
      <button type="button" className="undo" onClick={()=>{setEdit(false);setError('')}}>Отмена</button>
    </form>}
    {error&&<p role="alert">{error}</p>}
    {list?.length===0&&!edit&&<p>Пока нет отзывов. Поделитесь первым впечатлением о товаре.</p>}
    {!!list?.length&&<div className="review-filters">
      <select aria-label="Сортировка отзывов" value={order} onChange={e=>setOrder(e.target.value)}>
        <option value="new">Сначала новые</option><option value="rating">По рейтингу</option><option value="popular">По популярности</option>
      </select>
      <select aria-label="Количество звёзд" value={filter} onChange={e=>setFilter(e.target.value)}>
        <option value="">Все оценки</option>{[5,4,3,2,1].map(n=><option key={n} value={n}>{n} ★</option>)}
      </select>
    </div>}
    {!!list?.length&&!visible.length&&<p>Нет отзывов с такой оценкой.</p>}
    {visible?.map(r=><Feedback key={r.id} row={r} reload={()=>refresh(v=>v+1)}/>)}
  </section>;
}
