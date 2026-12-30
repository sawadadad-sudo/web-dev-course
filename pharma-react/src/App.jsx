import {CartProvider,CartGate} from './CartContext';
import {Community,CustomerPage,Hotline} from './components/Community';
import {useAdmin} from './adminSession';
import {load} from './utils';
import { updateMetadata } from './metadata';
import { useProducts } from './ProductsContext';
import Header from './components/Header';
import { lazy, Suspense, useEffect, useSyncExternalStore } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import { Home, Catalog, Product } from './pages/Shop';
import { Cart, Checkout, Success } from './pages/Order';
import { Login, Register, Profile, ProfileEdit } from './pages/Account';

const Admin=lazy(()=>import('./pages/Admin'));

function subscribe(fn){
  function changed(e){if(!e.key||e.key==='token')fn()}
  window.addEventListener('storage',changed);
  window.addEventListener('sessionchange',changed);
  return ()=>{
    window.removeEventListener('storage',changed);
    window.removeEventListener('sessionchange',changed);
  };
}
const readToken=()=>load('token');
export default function App() {
  const admin=useAdmin();
  const session=useSyncExternalStore(subscribe,readToken);
  const buyer=admin.token?null:session;
  const { pathname } = useLocation();
  useEffect(() => {
    document.querySelectorAll(".toast[role=alert]").forEach(el => el.remove());
    window.scrollTo(0, 0);
  }, [pathname]);
  const products = useProducts();
  useEffect(() => updateMetadata(pathname, products), [pathname, products]);
  useEffect(() => {
    document.body.className = pathname === '/' ? 'home' : pathname === '/success' ? 'pg pg-white' : 'pg';
  }, [pathname]);
  return (
    <Community key={buyer||"public"} token={buyer}>
      <CartProvider token={buyer}>
      <Header />
      <Routes>
        <Route path="/admin/:tab?" element={<Suspense fallback={<main>Загрузка…</main>}><Admin/></Suspense>} />
        <Route path="/" element={<Home />} />
        <Route path="/catalog" element={<Catalog />} />
        <Route path="/product/:id" element={<Product />} />
        <Route path="/cart" element={<CartGate><Cart /></CartGate>} />
        <Route path="/checkout" element={<CartGate><Checkout /></CartGate>} />
        <Route path="/success" element={<Success />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/profile/edit" element={<ProfileEdit />} />
        <Route path="*" element={<main><h2>Страница не найдена</h2></main>} />
        {['favorites','notifications','support'].map(page=><Route key={page} path={'/'+page} element={<CustomerPage page={page}/>}/>)}
      </Routes>
      </CartProvider>
      <footer><Hotline/></footer>
    </Community>
  );
}
