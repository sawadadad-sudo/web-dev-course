import {useAdmin} from '../adminSession';
import {useInbox} from './Community';
import {Bell,Heart,ShieldCheck} from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {useCart} from '../CartContext';
import { ShoppingCart, UserRound, LayoutGrid, House, Plus } from 'lucide-react';

export default function Header() {
  const {token}=useAdmin();
  const inbox=useInbox();
  const {size}=useCart();
  const {pathname}=useLocation();
  return <header><div className="bar">
    <h1><Link to="/"><Plus strokeWidth={4} aria-hidden/>Фарма<span>Маркет</span></Link></h1>
    <nav aria-label="Основная навигация">
      <NavLink to="/"><House/>Главная</NavLink>
      <NavLink to="/catalog"><LayoutGrid/>Каталог</NavLink>
      {!token&&<NavLink to="/cart"><ShoppingCart/>Корзина{size>0 && <b>{size}</b>}</NavLink>}
      <NavLink className={({isActive})=>isActive||['/login','/register'].includes(pathname)?'active':''} to="/profile"><UserRound/>Личный кабинет</NavLink>
      {inbox.token&&<><NavLink to="/favorites" aria-label="Избранное" title="Избранное"><Heart/></NavLink>
      <NavLink to="/notifications" aria-label="Уведомления" title="Уведомления"><Bell/>{!!inbox.unread&&<b>{inbox.unread}</b>}</NavLink></>}
      {token&&<NavLink className="admin-link" to="/admin"><ShieldCheck/>Админ-панель</NavLink>}
    </nav>
  </div></header>
}
