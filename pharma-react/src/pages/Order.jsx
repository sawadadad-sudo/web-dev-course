import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import CartItem from '../components/CartItem';
import { load, save, notify } from '../utils';
import { api } from '../api';
import { validCard, validExpiry, validCvv, validEmail, validPhone } from '../validators';

const sumOf = cart => cart.reduce((s, i) => s + i.price * i.quantity, 0);

export function Cart() {
  const [cart, setCart] = useState(() => load('cart', []));
  const update = next => { save('cart', next); setCart(next); };
  const total = sumOf(cart);
  return (
    <main>
      <h2>Корзина</h2>
      <div className="cart-layout">
        <div>
          {!cart.length && <p>Ваша корзина пуста.</p>}
          {cart.map(it => (
            <CartItem key={it.name} item={it}
              onChange={q => update(cart.map(x => x === it ? { ...x, quantity: q } : x))}
              onRemove={() => { update(cart.filter(x => x !== it)); notify('Товар удалён из корзины.'); }} />
          ))}
        </div>
        <div className="card summary">
          <div className="sum-row">Цена без скидки: <span><b>{total}</b> ₽</span></div>
          <div className="sum-row">Скидка: <span>0%</span></div>
          <div className="sum-row">Итого: <span><b>{total}</b> ₽</span></div>
          <Link className="btn" to="/checkout">Оформить заказ</Link>
        </div>
      </div>
    </main>
  );
}

export function Checkout() {
  const navigate = useNavigate();
  const [file, setFile] = useState(null);
  const cart = load('cart', []);
  const total = sumOf(cart);

  async function submit(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const error =
      !load('token') ? 'войдите в аккаунт, чтобы оформить заказ.' :
      !total ? 'корзина пуста.' :
      !validCard(f.card) ? 'номер карты должен содержать 16 цифр.' :
      !validExpiry(f.expiry) ? 'срок действия должен быть в формате ММ/ГГ.' :
      !validCvv(f.cvv) ? 'CVV должен состоять из 3 цифр.' :
      !validEmail(f.email) ? 'введите корректный email.' :
      !validPhone(f.phone) ? 'введите корректный номер телефона.' : '';
    if (error) return notify('Ошибка: ' + error);
    // данные карты на сервер не отправляются: оплата имитируется
    try {
      if (file) await api('/recipes', { method: 'POST', file });
      const items = cart.map(({ name, quantity }) => ({ name, quantity }));
      const { number } = await api('/orders', { method: 'POST', body: { items } });
      save('lastOrderNumber', number);
      localStorage.removeItem('cart');
      navigate('/success');
    } catch (err) {
      notify(err.message);
    }
  }

  return (
    <main>
      <h2>Оформление заказа</h2>
      <form className="two" onSubmit={submit}>
        <div>
          <div className="card">
            <h3 className="card-title">Способ получения</h3>
            <label className="opt"><input type="radio" name="delivery" value="pickup" defaultChecked /> Самовывоз</label>
            <label className="opt"><input type="radio" name="delivery" value="courier" /> Доставка курьером</label>
          </div>
          <div className="card">
            <h3 className="card-title">Загрузка рецепта</h3>
            <label className="drop">
              <span className="ico">⬇</span>
              <span>{file?.name || 'Для загрузки файлов перетащите их сюда.'}</span>
              <input type="file" accept="image/*" onChange={e => setFile(e.target.files[0] || null)} />
            </label>
          </div>
        </div>
        <div className="card pay">
          <h3 className="card-title">Оплата</h3>
          <input type="text" name="card" placeholder="Номер карты" />
          <div className="row2">
            <input type="text" name="expiry" placeholder="Срок (ММ/ГГ)" />
            <input type="password" name="cvv" maxLength="3" placeholder="CVV" />
          </div>
          <input type="email" name="email" placeholder="Email для связи" />
          <input type="tel" name="phone" placeholder="Номер телефона" />
          <button type="submit" className="btn green">Оплатить {total} ₽</button>
        </div>
      </form>
    </main>
  );
}

export function Success() {
  return (
    <main>
      <h2>Оплата</h2>
      <div className="ok-row">
        <div className="check">✓</div>
        <div><h3>Заказ успешно оплачен</h3><p>Номер заказа: №{load('lastOrderNumber', '—')}</p></div>
      </div>
      <p className="note">Чек отправлен на ваш email</p>
      <p className="note">SMS отправлено</p>
      <Link className="btn fit" to="/">На главную</Link>
    </main>
  );
}
