import {recordSearch,matchSearch} from './Popular';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { useProducts } from '../ProductsContext';
import Price from './Price';
import ProductImage from './ProductImage';

export default function SearchBar() {
  const products=useProducts();
  const [q,setQ]=useState('');
  const [open,setOpen]=useState(false);
  const navigate=useNavigate();
  const query=q.trim().toLowerCase();
  const hints=products.filter(p=>p.name.toLowerCase().includes(query)).slice(0,5);
  return <form className="search-form" role="search"
    onSubmit={e=>{ e.preventDefault();
      const counted=matchSearch(products,q);
      recordSearch(counted);
      navigate('/catalog?q='+encodeURIComponent(q.trim()),{state:{counted}}); }}
    onBlur={e=>{ if(!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
    onKeyDown={e=>{ if(e.key==='Escape') setOpen(false); }}>
    <Search aria-hidden/>
    <input aria-label="Название товара" autoComplete="off" type="text" enterKeyHint="search" value={q}
      onFocus={()=>setOpen(true)} onChange={e=>{setQ(e.target.value); setOpen(true);}}
      placeholder="Название товара"/>
    {q && <button className="clear" type="button" aria-label="Очистить поиск" onClick={e=>{
      setQ(''); e.currentTarget.form.querySelector('input').focus();
    }}><X size={18}/></button>}
    {open && query.length>=2 && <div className="search-suggestions">
      {!hints.length && <p role="status">Ничего не найдено</p>}
      {hints.map(p=><Link className="suggestion-item" onClick={()=>recordSearch(p.id)} key={p.id} to={'/product/'+p.id}>
        <ProductImage product={p}/><span>{p.name}</span><Price product={p}/>
      </Link>)}
    </div>}
  </form>;
}
