import { useEffect, useState } from 'react';
import ProductCard from './ProductCard';

export default function Slider({ items }) {
  const [index, setIndex] = useState(0);
  const move = step => setIndex(i => (i + step + items.length) % items.length);

  // автопрокрутка; таймер перезапускается после каждой смены слайда
  useEffect(() => {
    if (items.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setTimeout(() => move(1), 4000);
    return () => clearTimeout(timer);
  }, [index, items.length]);
  if (!items[index]) return <p>Пока нет предложений</p>;

  return (
    <div className="slider">
      <button type="button" className="arrow" onClick={() => move(-1)} aria-label="Назад">‹</button>
      <ProductCard key={items[index].id} product={items[index]} compact />
      <button type="button" className="arrow" onClick={() => move(1)} aria-label="Вперёд">›</button>
    </div>
  );
}
