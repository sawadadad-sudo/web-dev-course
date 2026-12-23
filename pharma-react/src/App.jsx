import { updateMetadata } from './metadata';
import { useProducts } from './ProductsContext';
import Header from './components/Header';
import { useEffect } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import { Home, Catalog, Product } from './pages/Shop';
import { Cart, Checkout, Success } from './pages/Order';
import { Login, Register, Profile, ProfileEdit } from './pages/Account';

export default function App() {
  const { pathname } = useLocation();
  const products = useProducts();
  useEffect(() => updateMetadata(pathname, products), [pathname, products]);
  useEffect(() => {
    document.body.className = pathname === '/' ? 'home' : pathname === '/success' ? 'pg pg-white' : 'pg';
  }, [pathname]);
  return (
    <>
      <Header />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/catalog" element={<Catalog />} />
        <Route path="/product/:id" element={<Product />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/success" element={<Success />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/profile/edit" element={<ProfileEdit />} />
        <Route path="*" element={<main><h2>Страница не найдена</h2></main>} />
      </Routes>
    </>
  );
}
