import { useEffect, useRef } from 'react';

const CATS = { pain: 'Обезболивающие', antibiotics: 'Антибиотики', vitamins: 'Витамины', immunity: 'Для иммунитета' };

function PriceField({floor, placeholder, value, setValue}) {
  const ref = useRef(null);
  useEffect(() => {
    const input = ref.current;
    function wheel(event) {
      if (document.activeElement !== input || !event.deltaY || event.ctrlKey) return;
      event.preventDefault();
      const next = input.value === '' ? floor : Math.max(floor, input.valueAsNumber - Math.sign(event.deltaY));
      setValue(String(next));
    }
    input.addEventListener('wheel', wheel, {passive:false});
    return () => input.removeEventListener('wheel', wheel);
  }, [floor, setValue]);

  return <input ref={ref} type="number" step="1" min={floor} placeholder={placeholder}
    value={value} inputMode="numeric"
    onKeyDown={e => {
      if (['-', '+', 'e', 'E'].includes(e.key)) e.preventDefault();
      if (['ArrowDown', 'ArrowUp'].includes(e.key) && (value === '' || Number(value) < floor)) {
        e.preventDefault();
        setValue(String(floor));
      }
    }}
    onChange={e => {
      const raw = e.target.value;
      setValue(raw !== '' && Number(raw) < 0 ? String(floor) : raw);
    }}
    onBlur={() => {
      // Не исправляем первую цифру, пока пользователь набирает цену.
      if (value !== '' && Number(value) < floor) setValue(String(floor));
    }} />;
}

export default function Filters({ floor, ceiling, cats, toggle, min, setMin, max, setMax }) {
  return (
        <aside><details open={window.innerWidth > 720}><summary>Фильтры</summary><div className="filter-fields">
          <h3>Категория</h3>
          {Object.entries(CATS).map(([key, label]) => (
            <label key={key}><input type="checkbox" checked={cats.includes(key)} onChange={() => toggle(key)} /> {label}</label>
          ))}
          <h3>Цена</h3>
          <label>От: <PriceField floor={floor} placeholder={floor} value={min} setValue={setMin} /></label>
          <label>До: <PriceField floor={floor} placeholder={ceiling} value={max} setValue={setMax} /></label>
        </div></details></aside>
  );
}
