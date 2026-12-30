import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api';

const Context = createContext([]);
export const useProducts = () => useContext(Context);

export function ProductsProvider({ children }) {
  const [products, setProducts] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let seq=0;
    function refresh(){
      const id=++seq;
      api('/products').then(list=>{
        if(id===seq){setProducts(list);setError('');}
      }).catch(e=>{ if(id===seq)setError(e.message); });
    }
    refresh();
    window.addEventListener('productschange',refresh);
    window.addEventListener('focus',refresh);
    return ()=>{++seq;window.removeEventListener('productschange',refresh);window.removeEventListener('focus',refresh)};
  }, []);
  if (error) return <p>{error}</p>;
  if (!products) return <p>Загрузка...</p>;
  return <Context.Provider value={products}>{children}</Context.Provider>;
}
