import ProductImage from '../components/ProductImage';
import { useProducts } from '../ProductsContext';

export default function CartItem({ item, onChange, onRemove }) {
  const products = useProducts();
  return (
    <div className="item">
      <div>
        <ProductImage product={products.find(p => p.name === item.name)} />
        <span className="nm">{item.name}</span>
      </div>
      <div>
        <div className="field">Количество:
          <input aria-label="Количество" type="number" min="1" value={item.quantity}
            onChange={e => onChange(Math.max(1, parseInt(e.target.value) || 1))} />
        </div>
        <div className="field">Цена: <span>{item.price * item.quantity} ₽</span></div>
        <button type="button" className="btn red" onClick={onRemove}>Удалить</button>
      </div>
    </div>
  );
}
