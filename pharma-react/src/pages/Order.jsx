import PhoneField from '../components/PhoneField';
import { useCart } from '../CartContext';
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import CartItem from '../components/CartItem';
import { notify } from '../utils';
import { api } from '../api';
import { validCard, validExpiry, validCvv, validEmail, validPhone } from '../validators';

const sumOf = cart => cart.reduce((s, i) => s + i.price * i.quantity, 0);

const beforeSale=items=>items.reduce((s,i)=>s+(i.regularPrice??i.price)*i.quantity,0);

export function Cart() {
  const {items:cart,update,remove,pending}=useCart();
  const regular=beforeSale(cart);
  const total = sumOf(cart);
  return (
    <main>
      <h2>Корзина</h2>
      <div className="cart-layout">
        <div>
          {!cart.length && <div className="card">Ваша корзина пуста. <Link to="/catalog">Перейти в каталог</Link></div>}
          {cart.map(it => (
            <CartItem key={it.id} item={it}
              onChange={q=>update(it.id,q)} onRemove={()=>remove(it.id)} />
          ))}
        </div>
        <div className="card summary">
          <div className="sum-row">Цена без скидки: <span><b>{regular}</b> ₽</span></div>
          <div className="sum-row">Скидка: <span className="ok">{regular>total?"−":""}{regular-total} ₽</span></div>
          <div className="sum-row">Итого: <span><b>{total}</b> ₽</span></div>
          {!!cart.length&&(<Link aria-busy={!!pending} aria-disabled={!!pending} onClick={e=>{if(pending)e.preventDefault()}} className="btn" to="/checkout">Оформить заказ</Link>)}
        </div>
      </div>
    </main>
  );
}

export function Checkout() {
  const navigate = useNavigate();
  const [busy,setBusy]=useState(false);
  const [file, setFile] = useState(null);
  const {items:cart,token,complete,refresh,pending}=useCart();
  if(!cart.length)return <Navigate replace to="/cart"/>;
  const total = sumOf(cart);

  async function submit(e) {
    e.preventDefault();
    if(busy||pending)return;
    const f = Object.fromEntries(new FormData(e.target));
    const error =
      !token ? 'Пожалуйста, зарегистрируйтесь.' :
      !total ? 'корзина пуста.' :
      !validCard(f.card) ? 'номер карты должен содержать 16 цифр.' :
      !validExpiry(f.expiry) ? (/^(0[1-9]|1[0-2])[/]\d{2}$/.test(f.expiry) ? 'срок действия карты истёк.' : 'укажите срок в формате ММ/ГГ.') :
      !validCvv(f.cvv) ? 'CVV должен состоять из 3 цифр.' :
      !validEmail(f.email) ? 'введите корректный email.' :
      !validPhone(f.phone) ? 'введите корректный номер телефона.' : '';
    if (error) return notify('Ошибка: ' + error);
    setBusy(true);
    // данные карты на сервер не отправляются: оплата имитируется
    try {
      if (file) await api('/recipes', { method: 'POST', token,file });
      const items = cart.map(({ id, name, quantity, price }) => ({ id, name, quantity, price }));
      const { number,mail } = await api('/orders', { method: 'POST', token,body: {
        items,email:f.email.trim(),phone:f.phone,lastFour:f.card.replace(/\s/g,'').slice(-4)
      } });
      if(!complete(number,mail))return;
      window.dispatchEvent(new Event('productschange'));
      navigate('/success');
    } catch (err) {
      setBusy(false);
      if(err.status===409||err.status===401){
        refresh();
        window.dispatchEvent(new Event('productschange'));
      }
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
          <PhoneField/>
          {beforeSale(cart)>total&&<p className="ok">Экономия по акции — {beforeSale(cart)-total} ₽</p>}
          <button disabled={busy||!!pending} type="submit" className="btn green">{busy?'Оформляем заказ…':'Оплатить '+total+' ₽'}</button>
        </div>
      </form>
    </main>
  );
}

export function Success() {
  const {receipt}=useCart();
  if(!receipt)return <Navigate replace to="/profile"/>;
  return (
    <main>
      <h2>Оплата</h2>
      <div className="ok-row">
        <div className="check">✓</div>
        <div><h3>Заказ успешно оплачен</h3><p>Номер заказа: №{receipt.number}</p></div>
      </div>
      {receipt.mail==='sent'&&<p className="note">Чек отправлен на ваш email</p>}
      {receipt.mail==='failed'&&<p className="note">Заказ сохранён. Не удалось отправить письмо.</p>}
      <p className="note"><Link to="/profile">Посмотреть историю заказов</Link></p>
      <Link className="btn fit" to="/">На главную</Link>
    </main>
  );
}
