import {useAdmin} from '../adminSession';
import PhotoField from '../components/PhotoField';
import {Feedback} from '../components/Reviews';
import {StaffChat} from '../components/Community';
import {Headphones,MessageSquare} from 'lucide-react';
import {useState,useEffect} from 'react';
import {Navigate,NavLink,useParams} from 'react-router-dom';
import {Boxes,ClipboardList,ChartColumn,LogOut,Plus,Search,Archive,RotateCcw,Pencil,Download} from 'lucide-react';
import ProductImage from '../components/ProductImage';
import {notify} from '../utils';
import './admin.css';

const money=n=>n.toLocaleString('ru-RU')+' ₽';
const tabs=[['products','Товары',Boxes],['orders','Заказы',ClipboardList],['reports','Отчёты',ChartColumn],['reviews','Отзывы',MessageSquare],['support','Поддержка',Headphones]];
const statuses=['Оплачен','Собран','Доставлен','Отклонён'];

const total=o=>o.items.reduce((v,i)=>v+i.qty*i.price,0);

export default function Admin(){
  const {tab='products'}=useParams();
  const {token,logout,clear}=useAdmin();
  const [result,setResult]=useState(null);
  const [error,setError]=useState('');
  const [version,setVersion]=useState(0);
  const resource=tab==='reports'?'orders':tab;
  async function request(url,method='GET',body,signal){
    const r=await fetch('/api/admin/'+url,{method,signal,headers:{
      'Content-Type':'application/json',Authorization:'Bearer '+token
    },body:JSON.stringify(body)});
    const data=r.status===204?null:await r.json();
    if(r.status===401)clear();
    if(!r.ok)throw Error(data.error);
    return data;
  }
  useEffect(()=>{

    if(!token||tab==='support')return;
    const controller=new AbortController();
    setError('');
    request(resource,'GET',undefined,controller.signal).then(data=>setResult({resource,data})).catch(e=>{
      if(!controller.signal.aborted)setError(e.message);
    });
    return ()=>controller.abort();
  },[token,tab,version]);
  async function change(url,method,body){
    await request(url,method,body);
    setVersion(v=>v+1);
      window.dispatchEvent(new Event('productschange'));
    notify('Изменения сохранены');
  }
  if(!token)return <Navigate replace to="/login"/>;
  const data=result?.resource===resource?result.data:null;
  return <main className="staff">
    <div className="staffbar">
      {tabs.map(([id,label,Icon])=><NavLink key={id} className={id===tab?'chosen':''} to={'/admin/'+id}><Icon size={19}/>{label}</NavLink>)}
      <button onClick={logout}><LogOut size={18}/>Выйти</button>
    </div>
    {tab==='support'?<StaffChat/>:error?<p role="alert">{error}</p>:!data?<p>Загрузка…</p>:
      tab==='reviews'?<Moderation rows={data} reload={()=>setVersion(v=>v+1)}/>:
      tab==='products'?<Inventory {...data} change={change}/>:
      tab==='orders'?<Orders orders={data} change={change}/>:<Reports orders={data}/>}
  </main>
}

function Inventory({products,categories,change}){
  const [q,setQ]=useState('');
  const [archive,setArchive]=useState(false);
  const [edit,setEdit]=useState(null);
  const list=products.filter(p=>p.archived===archive&&p.name.toLowerCase().includes(q.trim().toLowerCase()));
  if(edit)return <Editor item={edit} categories={categories} change={change} close={()=>setEdit(null)}/>;
  return <>
    <div className="stafftitle"><h2>Товары</h2>
      <button onClick={()=>setEdit({stock:0})}><Plus size={19}/>Добавить товар</button></div>
    <div className="stafftools"><label><Search size={19}/><input aria-label="Поиск товара" placeholder="Поиск по названию" type="search" value={q} onChange={e=>setQ(e.target.value)}/></label>
      <button className="quiet" onClick={()=>setArchive(!archive)}>{archive?'Вернуться к товарам':'Архив ('+products.filter(p=>p.archived).length+')'}</button>
    </div>
    <div className="inventory">
      <div className="stockline legend"><span>Название</span><span>Цена</span><span>Остаток</span><span>Статус</span><span>Действия</span></div>
      {list.map(p=><div key={p.id} className="stockline">
        <div><ProductImage product={p}/><div><b>{p.name}</b><small>{categories.find(c=>c.id===p.category)?.title}</small></div></div>
        <span className="stock-price">{p.salePrice&&<del>{money(p.price)}</del>}<b>{money(p.salePrice??p.price)}</b></span><span>{p.stock} шт.</span>
        <span className={p.stock&&!archive?'good':'muted'}>{archive?'В архиве':p.stock?'В наличии':'Нет в наличии'}</span>
        <div><button className="quiet" onClick={()=>setEdit(p)}><Pencil size={16}/>Изменить</button>
          <button title={archive?'Восстановить':'В архив'} aria-label={(archive?'Восстановить ':'В архив ')+p.name} className="quiet" onClick={async()=>{
            if(!archive&&!confirm('Убрать «'+p.name+'» с витрины?'))return;
            try{await change('products/'+p.id,'PATCH',{archived:!archive})}catch(e){notify('Ошибка: '+e.message)}
          }}>{archive?<RotateCcw size={18}/>:<Archive size={18}/>}</button></div>
      </div>)}
      {!list.length&&<p>Товаров нет</p>}
    </div>
  </>;
}

function Editor({item,categories,close,change}){
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [photo,setPhoto]=useState();
  const [reading,setReading]=useState(false);
  const [discount,setDiscount]=useState(item.discountPercent!=null);
  const [price,setPrice]=useState(item.price??'');
  const [percent,setPercent]=useState(item.discountPercent??'');
  const sale=Math.max(1,Math.round(Number(price)*(100-Number(percent))/100));
  const validSale=Number.isInteger(+percent)&&+percent>=1&&+percent<=99&&sale<Number(price);
  async function submit(e){
    e.preventDefault();
    const d=Object.fromEntries(new FormData(e.target));
    setBusy(true);
    try{
      await change(item.id?'products/'+item.id:'products',item.id?'PUT':'POST',
        {...d,photo,discountPercent:discount?Number(percent):null,price:+d.price,stock:+d.stock,previousStock:item.stock,prescription:!!d.prescription});
      close();
    }catch(e){setError(e.message);setBusy(false)}
  }
  return <><h2>{item.id?'Редактирование товара':'Новый товар'}</h2>
    <form className="two card editing" onSubmit={submit}>
      <PhotoField item={item} value={photo} onChange={setPhoto} onReading={setReading}/>
      <label>Название<input name="name" required maxLength={100} defaultValue={item.name}/></label>
      <label>Категория<select name="category" defaultValue={item.category}>{categories.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
      <label>Обычная цена, ₽<input type="number" name="price" min="1" max="1000000" required value={price} onChange={e=>setPrice(e.target.value)}/></label>
      <label>Остаток, шт.<input type="number" name="stock" min="0" max="1000000" required defaultValue={item.stock}/></label>
      <div className="sale-editor">
        <label><input type="checkbox" name="discount" checked={discount} onChange={e=>setDiscount(e.target.checked)}/> Показывать в разделе «Товары со скидкой»</label>
        {discount&&<>
          <label>Скидка, %<input type="number" name="discountPercent" min="1" max="99" step="1" required value={percent} placeholder="От 1 до 99" onChange={e=>setPercent(e.target.value)}/></label>
          <p aria-live="polite">{validSale?<><del>{money(+price)}</del> → <b>{money(sale)}</b> · Экономия {money(price-sale)}</>:'Введите целый процент от 1 до 99. Цена должна уменьшиться минимум на 1 ₽.'}</p>
        </>}
      </div>
      <label><input type="checkbox" name="prescription" defaultChecked={item.prescription}/> Требуется рецепт</label>
      {[['description','Описание'],['contraindications','Противопоказания'],['sideEffects','Побочные эффекты']].map(([key,title])=>
        <label key={key}>{title}<textarea rows={3} name={key} maxLength={3000} defaultValue={item[key]||''}/></label>)}
      {error&&<p role="alert">{error}</p>}
      <div><button disabled={busy||reading||(discount&&!validSale)}>Сохранить</button> <button type="button" className="quiet" onClick={close}>Отмена</button></div>
    </form></>
}
function Orders({orders,change}){
  const [status,setStatus]=useState('');
  const rows=orders.filter(o=>!status||o.status===status);
  return <><div className="stafftitle"><h2>Заказы</h2>
    <select aria-label="Фильтр заказов" value={status} onChange={e=>setStatus(e.target.value)}>
      <option value="">Все статусы</option>{statuses.map(s=><option key={s}>{s}</option>)}
    </select></div>
    {rows.map(o=><form key={o.id} className="two card ticket" onSubmit={async e=>{
      e.preventDefault();const d=Object.fromEntries(new FormData(e.target));
      if(d.status==='Отклонён'&&o.status!=='Отклонён'&&!confirm('Отклонить заказ и вернуть товар на склад?'))return;
      try{await change('orders/'+o.id,'PUT',d)}catch(err){notify('Ошибка: '+err.message)}
    }}>
      <div><h3>№ {o.id} · {o.name}</h3><small>{new Date(o.date).toLocaleString('ru-RU')}</small>
      <details className="contacts"><summary>Контакты и карта</summary>
        <p>Телефон профиля · <a href={'tel:+'+o.phone}>+{o.phone}</a></p>
        {o.contactPhone&&o.contactPhone!==o.phone&&<p>Для связи · <a href={'tel:+'+o.contactPhone}>+{o.contactPhone}</a></p>}
        {o.email&&<p><a href={'mailto:'+o.email}>{o.email}</a></p>}
        <p>{o.lastFour?'Карта •••• '+o.lastFour:'Данных карты нет'}</p>
      </details>
      {o.items.map(i=><p key={i.name}>{i.name} × {i.qty} · {money(i.price*i.qty)}</p>)}<b>Итого {money(total(o))}</b></div>
      <div><label>Статус<select name="status" defaultValue={o.status}>
        {statuses.map(s=><option key={s} disabled={o.status==='Отклонён'&&s!==o.status}>{s}</option>)}</select></label>
        <label>Внутренний комментарий<input name="comment" maxLength={500} defaultValue={o.comment}/></label>
        <button>Сохранить</button></div>
    </form>)}
    {!rows.length&&<p>Заказов нет</p>}</>;
}

function Reports({orders}){
  const [period,setPeriod]=useState('За месяц');
  const start=new Date();start.setHours(0,0,0,0);
  if(period!=='За день')start.setDate(1);
  if(period==='За год')start.setMonth(0);
  const rows=orders.filter(o=>o.status!=='Отклонён'&&(period==='За всё время'||new Date(o.date)>=start));
  const sums=new Map();
  for(const o of rows)for(const i of o.items){
    const rec=sums.get(i.name)||{name:i.name,qty:0,sum:0};
    rec.qty+=i.qty;rec.sum+=i.qty*i.price;sums.set(i.name,rec);
  }
  const lines=[...sums.values()].sort((a,b)=>b.sum-a.sum);
  async function download(){
    try{
      const {default:Excel}=await import('exceljs');
      const book=new Excel.Workbook();
      const sheet=book.addWorksheet('Продажи');
      const border={style:'thin',color:{argb:'FF8CABA6'}};
      const data=[['Товар','Упаковок','Сумма, ₽'],...lines.map(x=>[x.name,x.qty,x.sum])];
      [46,18,22].forEach((w,i)=>sheet.getColumn(i+4).width=w);
      data.forEach((values,i)=>{
        const row=sheet.getRow(i+4);
        row.height=i?22:28;
        values.forEach((value,k)=>{
          const c=row.getCell(k+4);
          c.value=value;
          c.border={left:border,right:border,top:border,bottom:border};
          c.fill={type:'pattern',pattern:'solid',fgColor:{argb:i?(i%2?'FFFFFFFF':'FFECF7F5'):'FF006D5C'}};
          c.font={name:'Calibri',size:11,bold:!i,color:{argb:i?'FF183634':'FFFFFFFF'}};
          c.alignment={vertical:'middle',horizontal:i&&k?'right':'left',indent:1,shrinkToFit:true};
          if(i&&k===2)c.numFmt='#,##0 "₽"';
        });
      });
      sheet.autoFilter='D4:F'+(4+lines.length);
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([await book.xlsx.writeBuffer()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
      a.download='ФармаМаркет — '+period+'.xlsx';
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    }catch(e){notify('Ошибка: не удалось создать файл Excel')}
  }
  return <><div className="stafftitle"><h2>Отчёты по продажам</h2>
    <select aria-label="Период" value={period} onChange={e=>setPeriod(e.target.value)}>
      {['За день','За месяц','За год','За всё время'].map(t=><option key={t}>{t}</option>)}
    </select></div>
    <div className="card sales"><small>Сумма заказов без отклонённых</small><h2>{money(rows.reduce((a,o)=>a+total(o),0))}</h2>
      <p>Заказов за период — {rows.length}</p>
      {lines.map(x=><div key={x.name}><b>{x.name}</b><progress value={x.sum} max={lines[0].sum}/><span>{x.qty} шт.</span><b>{money(x.sum)}</b></div>)}
      <button disabled={!lines.length} onClick={download}><Download size={18}/>Экспорт в Excel</button>
    </div></>
}

function Moderation({rows,reload}){
  const [query,setQuery]=useState('');
  const matches=rows.filter(r=>[r.nickname,r.product,r.body].some(x=>x.toLowerCase().includes(query.trim().toLowerCase())));
  return <><h2>Отзывы покупателей</h2>
    <div className="stafftools"><label><Search size={19}/><input aria-label="Поиск отзывов" type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Ник, товар или текст отзыва"/></label></div>
    <section className="card moderation">{matches.length===0&&<p>Нет отзывов</p>}
      {matches.map(row=><Feedback row={row} key={row.id} moderation reload={reload}/>)}
    </section>
  </>
}
