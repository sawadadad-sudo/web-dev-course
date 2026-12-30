import {Favorite} from './Community';
import Price from './Price';
import ProductImage from './ProductImage';
import { Link } from 'react-router-dom';
import { ShoppingCart } from 'lucide-react';
import {useCart} from '../CartContext';

export default function ProductCard({product:p,lazy,onOpen}) {
  const {admin,addToCart}=useCart();
  return <article>
    <Favorite id={p.id}/>
    <Link onClick={onOpen} className="details" to={'/product/'+p.id} aria-label={'Подробнее о товаре «'+p.name+'»'}>
      {p.regularPrice>p.price&&<span className="sale-badge">−{p.discountPercent}%</span>}
      <ProductImage product={p} lazy={lazy}/>
      <h3>{p.name}</h3>
      {p.reviewCount>0&&<div className="rating">★ {p.rating.toFixed(1).replace('.',',')} · Отзывы ({p.reviewCount})</div>}
    </Link>
    {p.prescription && <small>По рецепту</small>}
    <div className="buy"><Price product={p}/>
      {!admin&&<button type="button" aria-label={'В корзину — '+p.name} disabled={p.stock===0} onClick={()=>addToCart(p)}><ShoppingCart size={17}/>{p.stock===0?'Нет в наличии':'В корзину'}</button>}
    </div>
  </article>
}
