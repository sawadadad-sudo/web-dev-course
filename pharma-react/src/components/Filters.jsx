const CATS = { pain: 'Обезболивающие', antibiotics: 'Антибиотики', vitamins: 'Витамины', immunity: 'Для иммунитета' };

export default function Filters({ cats, toggle, min, setMin, max, setMax }) {
  return (
        <aside>
          <h3>Категория</h3>
          {Object.entries(CATS).map(([key, label]) => (
            <label key={key}><input type="checkbox" checked={cats.includes(key)} onChange={() => toggle(key)} /> {label}</label>
          ))}
          <h3>Цена</h3>
          <label>От: <input type="number" value={min} onChange={e => setMin(e.target.value)} placeholder="0" /></label>
          <label>До: <input type="number" value={max} onChange={e => setMax(e.target.value)} placeholder="9999" /></label>
        </aside>
  );
}
