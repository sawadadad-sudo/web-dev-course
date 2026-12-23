import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api';

const Context = createContext([]);
export const useProducts = () => useContext(Context);

export function ProductsProvider({ children }) {
  const [products, setProducts] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api('/products').then(setProducts).catch(e => setError(e.message)); }, []);
  if (error) return <p>{error}</p>;
  if (!products) return <p>Загрузка...</p>;
  return <Context.Provider value={products}>{children}</Context.Provider>;
}
