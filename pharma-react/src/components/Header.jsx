import { Link } from 'react-router-dom';

export default function Header() {
  return (
      <header>
        <h1>«ФармаМаркет»</h1>
        <nav>
          <Link to="/">Главная</Link>
          <Link to="/catalog">Каталог</Link>
          <Link to="/cart">Корзина</Link>
          <Link to="/profile">Личный кабинет</Link>
        </nav>
      </header>
  );
}
