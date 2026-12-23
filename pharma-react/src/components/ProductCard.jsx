import ProductImage from '../components/ProductImage';
import { Link } from 'react-router-dom';
import { addToCart } from '../utils';

export default function ProductCard({ product: p, compact, lazy }) {
  return (
    <article>
      <ProductImage product={p} lazy={lazy} />
      {compact ? (
        <h3><Link to={`/product/${p.id}`}>{p.name}</Link> <span className="price">{p.price} ₽</span></h3>
      ) : (
        <>
          <h3>{p.name}</h3>
          <p>{p.price} ₽</p>
          <Link to={`/product/${p.id}`}>Подробнее о товаре «{p.name}»</Link>
        </>
      )}
      <button type="button" aria-label={`В корзину — ${p.name}`} onClick={() => addToCart(p)}>В корзину</button>
    </article>
  );
}
