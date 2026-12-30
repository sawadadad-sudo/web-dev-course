import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';

export function recordSearch(id){
  if(!id)return;
  fetch('/api/searches/'+id,{method:'POST',keepalive:true})
    .then(r=>{if(r.ok)window.dispatchEvent(new Event('searchchange'))})
    .catch(()=>{});
}

export function matchSearch(products,q){
  const key=q.trim().toLowerCase();
  if(key.length<2)return;
  const found=products.filter(p=>p.name.toLowerCase().includes(key));
  return (found.length===1?found[0]:found.find(p=>p.name.toLowerCase()===key))?.id;
}

export default function Popular(){
  const [rows,setRows]=useState([]);
  useEffect(()=>{
    let seq=0;
    async function refresh(){
      const n=++seq;
      try{
        const r=await fetch('/api/searches');
        if(!r.ok)return;
        const data=await r.json();
        if(n===seq)setRows(data);
      }catch{/* Поиск доступен независимо от статистики. */}
    }
    refresh();
    window.addEventListener('focus',refresh);
    window.addEventListener('searchchange',refresh);
    return ()=>{
      ++seq;
      window.removeEventListener('focus',refresh);
      window.removeEventListener('searchchange',refresh);
    };
  },[]);
  return rows.length?<div className="quick">Часто ищут {rows.map(p=>
    <Link key={p.id} state={{counted:p.id}} to={'/catalog?q='+encodeURIComponent(p.name)}>{p.name}</Link>)}</div>:null;
}
