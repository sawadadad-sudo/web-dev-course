import ProductImage from '../components/ProductImage';
import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useProducts } from '../ProductsContext';
import { addToCart } from '../utils';
import SearchBar from '../components/SearchBar';
import Slider from '../components/Slider';
import Filters from '../components/Filters';
import ProductCard from '../components/ProductCard';

const matches = (p, q) => p.name.toLowerCase().includes(q.trim().toLowerCase());

export function Home() {
  const products = useProducts();
  return (
    <>
      <SearchBar />
      <main>
        <h2>Товары со скидкой</h2>
        <Slider items={products.slice(0, 4)} />
      </main>
    </>
  );
}

export function Catalog() {
  const products = useProducts();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const setQ = value => setParams(value ? {q:value} : {}, {replace:true});
  const [sort, setSort] = useState('default');
  const [cats, setCats] = useState([]);
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');

  const list = products.filter(p => matches(p, q)
    && p.price >= Number(min) && p.price <= (max === '' ? Infinity : Number(max))
    && (!cats.length || cats.includes(p.category)));
  if (sort !== 'default') list.sort((a, b) => sort === 'cheap' ? a.price - b.price : b.price - a.price);
  const toggle = c => setCats(cats.includes(c) ? cats.filter(x => x !== c) : [...cats, c]);

  return (
    <main>
      <h2>Каталог товаров</h2>
      <div className="catalog-tools">
        <input aria-label="Поиск по названию" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Поиск по названию..." style={{ padding: 10, width: 300 }} />
        <select aria-label="Сортировка по цене" value={sort} onChange={e => setSort(e.target.value)} style={{ padding: 10 }}>
          <option value="default">По умолчанию</option>
          <option value="cheap">Сначала дешевле</option>
          <option value="expensive">Сначала дороже</option>
        </select>
        <button type="button" onClick={() => {setQ(''); setSort('default'); setCats([]); setMin(''); setMax('');}}>Сбросить фильтры</button>
        <span role="status">Найдено товаров — {list.length}</span>
      </div>
      <div className="catalog-layout">
        <Filters cats={cats} toggle={toggle} min={min} setMin={setMin} max={max} setMax={setMax} />
        <section className="product-grid">
          {!list.length && <p>Ничего не найдено. Попробуйте изменить фильтры.</p>}
          {list.map((p, i) => <ProductCard lazy={i >= 2} key={p.id} product={p} />)}
        </section>
      </div>
    </main>
  );
}

export function Product() {
  const products = useProducts();
  const { id } = useParams();
  const p = products.find(x => x.id === Number(id));
  if (!p) return <main><h2>Товар не найден.</h2></main>;
  return (
    <main>
      <div className="two prod">
        <div>
          <div className="pimg"><ProductImage product={p} /></div>
          <button type="button" className="btn green" onClick={() => addToCart(p)}>В корзину</button>
        </div>
        <div className="info">
          <h2 className="pname">{p.name}</h2>
          <div className="price">{p.price} ₽</div>
          {p.prescription && <div className="rx">Требуется рецепт</div>}
          <div className="blk"><h3>Инструкция (краткая)</h3><p>{p.description}</p></div>
          <div className="blk"><h3>Противопоказания</h3><p>{p.contraindications}</p></div>
          <div className="blk"><h3>Побочные эффекты</h3><p>{p.sideEffects}</p></div>
        </div>
      </div>
    </main>
  );
}
