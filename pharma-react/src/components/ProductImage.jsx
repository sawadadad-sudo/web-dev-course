// Для новых изображений без подготовленной копии остаётся исходный URL.
const optimized = new Set(['arbidol','ascorbic','atarax','atarax_50','ciprofloxacin','ciprofloxacin_drops','dexonal','echinacea','mexidel','nurofen']);
export default function ProductImage({ product, lazy = false }) {
  if (!product?.img) return <img alt="" src="/icon.svg" />;
  if(product.img.startsWith('/api/photo/product/'))return <img className={/^(Мексидол|Ципрофлоксацин)$/i.test(product.name)?'light-pack':''} src={product.img} alt={product.name} decoding="async" loading={lazy?'lazy':'eager'}/>;
  const stem = product.img.replace(/\.png$/, '');
  const original = '/img/' + product.img;
  return <img className={['mexidel','ciprofloxacin'].includes(stem)?'pack-'+stem:''} alt={product.name} decoding="async" loading={lazy ? 'lazy' : 'eager'}
    src={optimized.has(stem) ? '/webp/' + stem + '.webp' : original}
    onError={e => { if (e.currentTarget.getAttribute('src') !== original) e.currentTarget.src = original; }} />;
}
