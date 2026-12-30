import Popular,{matchSearch,recordSearch} from '../components/Popular';
import {Favorite} from '../components/Community';
import Price from '../components/Price';
import Reviews from '../components/Reviews';
import ProductImage from '../components/ProductImage';
import { useState,useRef } from 'react';
import { useLocation, useParams, useSearchParams } from 'react-router-dom';
import { useProducts } from '../ProductsContext';
import {useCart} from '../CartContext';
import SearchBar from '../components/SearchBar';
import Slider from '../components/Slider';
import Filters from '../components/Filters';
import ProductCard from '../components/ProductCard';

const matches = (p, q) => p.name.toLowerCase().includes(q.trim().toLowerCase());

export function Home() {
  const products = useProducts();
  return (
    <main className="store">
      <section className="hero">
        <img className="still" src="/webp/hero.webp" alt="" fetchpriority="high"/>
        <div className="intro">
          <h2>Лекарства и товары<br/><span>для здоровья</span></h2>
          <SearchBar />
          <Popular/>
        </div>
      </section>
      <Slider items={products.filter(p=>p.regularPrice>p.price)} />
    </main>

  );
}

export function Catalog() {
  const products = useProducts();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const location=useLocation();
  const counted=useRef(location.state?.counted);
  function setQ(value){
    counted.current=null;
    setParams(value ? {q:value} : {}, {replace:true});
  }
  function countChoice(id){
    if(q.trim().length<2||!id||id===counted.current)return;
    counted.current=id;
    recordSearch(id);
  }
  const [sort, setSort] = useState('default');
  const [cats, setCats] = useState([]);
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');

  const floor = products.length ? products.reduce((n,p) => Math.min(n,p.price),Infinity) : 0;
  const ceiling = products.reduce((n,p) => Math.max(n,p.price),0);
  const list = products.filter(p => matches(p, q)
    && p.price >= Math.max(floor,Number(min)) && p.price <= (max === '' ? Infinity : Math.max(floor,Number(max)))
    && (!cats.length || cats.includes(p.category)));
  const compare={cheap:(a,b)=>a.price-b.price,expensive:(a,b)=>b.price-a.price,
    name:(a,b)=>a.name.localeCompare(b.name,'ru'),rating:(a,b)=>b.rating-a.rating||b.reviewCount-a.reviewCount,
    popular:(a,b)=>b.orderCount-a.orderCount};
  if(compare[sort])list.sort(compare[sort]);
  const toggle = c => setCats(cats.includes(c) ? cats.filter(x => x !== c) : [...cats, c]);

  return (
    <main>
      <h2>Каталог товаров</h2>
      <div className="catalog-tools">
        <input aria-label="Поиск по названию" type="search" enterKeyHint="search" onKeyDown={e=>{if(e.key==='Enter')countChoice(matchSearch(products,q))}} value={q} onChange={e => setQ(e.target.value)} placeholder="Поиск по названию..."  />
        <select aria-label="Сортировка товаров" value={sort} onChange={e => setSort(e.target.value)} >
          <option value="default">По умолчанию</option>
          <option value="name">По названию А–Я</option>
          <option value="rating">По рейтингу</option>
          <option value="popular">По популярности</option>
          <option value="cheap">Сначала дешевле</option>
          <option value="expensive">Сначала дороже</option>
        </select>
        <button type="button" onClick={() => {setQ(''); setSort('default'); setCats([]); setMin(''); setMax('');}}>Сбросить фильтры</button>
        <span role="status">Найдено товаров — {list.length}</span>
      </div>
      <div className="catalog-layout">
        <Filters floor={floor} ceiling={ceiling} cats={cats} toggle={toggle} min={min} setMin={setMin} max={max} setMax={setMax} />
        <section className="product-grid">
          {!list.length && <p>Ничего не найдено. Попробуйте изменить фильтры.</p>}
          {list.map((p, i) => <ProductCard onOpen={()=>countChoice(p.id)} lazy={i >= 2} key={p.id} product={p} />)}
        </section>
      </div>
    </main>
  );
}

export function Product() {
  const {admin,addToCart}=useCart();
  const products = useProducts();
  const { id } = useParams();
  const p = products.find(x => x.id === Number(id));
  if (!p) return <main><h2>Товар не найден.</h2></main>;
  return (
    <main>
      <div className="two prod">
        <div>
          <div className="pimg"><ProductImage product={p} /></div>
          {!admin&&<button type="button" className="btn green" disabled={p.stock===0} onClick={() => addToCart(p)}>{p.stock===0?'Нет в наличии':'В корзину'}</button>}
        </div>
        <div className="info">
          <div className="product-title"><h2 className="pname">{p.name}</h2><Favorite id={p.id}/></div>
          <a className="rating" href="#reviews">{p.reviewCount?'★ '+p.rating.toFixed(1).replace('.',',')+' из 5 · Отзывы ('+p.reviewCount+')':'Оставить первый отзыв'}</a>
          <div className="price"><Price product={p}/>{p.discountPercent&&<span className="discount-label">−{p.discountPercent}%</span>}</div>
          {p.prescription && <div className="rx">Требуется рецепт</div>}
          <div className="blk"><h3>Описание (краткое)</h3><p>{p.description}</p></div>
          <div className="blk"><h3>Противопоказания</h3><p>{p.contraindications}</p></div>
          <div className="blk"><h3>Побочные эффекты</h3><p>{p.sideEffects}</p></div>
        </div>
      </div>
      <Reviews key={p.id} id={p.id}/>
    </main>
  );
}
