import Price from './Price';
import ProductImage from '../components/ProductImage';
import { useProducts } from '../ProductsContext';

export default function CartItem({ item, onChange, onRemove }) {
  const products = useProducts();
  return (
    <div className="item">
      <div>
        <ProductImage product={products.find(p => p.id === item.id)} />
        <span className="nm">{item.name}</span>
      </div>
      <div>
        <div className="field">Количество:
          <input aria-label="Количество" type="number" min="1" max="99" value={item.quantity}
            onChange={e => onChange(Math.max(1, parseInt(e.target.value) || 1))} />
        </div>
        <div className="field">Цена: <Price product={item} quantity={item.quantity}/></div>
        <button type="button" className="btn red" onClick={onRemove}>Удалить</button>
      </div>
    </div>
  );
}
