import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useProducts } from '../ProductsContext';

export default function SearchBar() {
  const products = useProducts();
  const [q, setQ] = useState('');
  const navigate = useNavigate();
  const query = q.trim().toLowerCase();
  const hints = query.length < 2 ? [] : products.filter(p => p.name.toLowerCase().includes(query)).slice(0, 5);
  const submit = e => { e.preventDefault(); navigate(`/catalog?q=${encodeURIComponent(q)}`); };
  return (
    <form className="search-form" onSubmit={submit}>
      <input aria-label="Название товара" type="text" value={q} onChange={e => setQ(e.target.value)} placeholder="Введите название" />
      <button type="submit">Поиск</button>
      <div className={`search-suggestions ${hints.length ? 'active' : ''}`}>
        {hints.map(p => (
          <Link key={p.id} className="suggestion-item" to={`/product/${p.id}`}>
            {p.name} <span className="price">{p.price} ₽</span>
          </Link>
        ))}
      </div>
    </form>
  );
}
