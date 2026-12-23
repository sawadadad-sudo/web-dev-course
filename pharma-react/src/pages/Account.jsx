import { useEffect, useState } from 'react';
import { api } from '../api';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { load, save, notify } from '../utils';

function Field({ label, ...props }) {
  return <label>{label}<input required {...props} /></label>;
}
const read = e => { e.preventDefault(); return Object.fromEntries(new FormData(e.target)); };

export function Login() {
  const navigate = useNavigate();
  async function submit(e) {
    const { phone, password } = read(e);
    if (phone === 'admin' && password === 'admin') return window.location.assign('/admin-products.html');
    try {
      const { token, user } = await api('/login', { method: 'POST', body: { phone, password } });
      save('token', token);
      save('currentUser', user);
      navigate('/profile');
    } catch (err) { notify(err.message); }
  }
  return (
    <main>
      <h2>Вход в личный кабинет</h2>
      <form onSubmit={submit}>
        <Field label="Номер телефона:" type="tel" name="phone" />
        <Field label="Пароль:" type="password" name="password" />
        <button type="submit">Войти</button>
      </form>
      <p>Нет аккаунта? <Link to="/register">Зарегистрироваться</Link></p>
    </main>
  );
}

export function Register() {
  const navigate = useNavigate();
  async function submit(e) {
    const user = read(e);
    try {
      await api('/register', { method: 'POST', body: user });
      notify('Регистрация успешна!');
      navigate('/login');
    } catch (err) { notify(err.message); }
  }
  return (
    <main>
      <h2>Регистрация</h2>
      <form onSubmit={submit}>
        <Field label="Имя:" type="text" name="name" />
        <Field label="Номер телефона:" type="tel" name="phone" />
        <Field label="Пароль:" type="password" name="password" />
        <button type="submit">Зарегистрироваться</button>
      </form>
      <p>Уже есть аккаунт? <Link to="/login">Войти</Link></p>
    </main>
  );
}

export function Profile() {
  const user = load('currentUser');
  const [orders, setOrders] = useState([]);
  useEffect(() => {
    if (load('token')) api('/orders').then(setOrders).catch(e => notify(e.message));
  }, []);
  async function cancel(number) {
    try {
      await api(`/orders/${number}`, { method: 'DELETE' });
      setOrders(list => list.filter(o => o.number !== number));
      notify('Заказ отменён.');
    } catch (err) { notify(err.message); }
  }
  return (
    <main>
      <h2>Личный кабинет</h2>
      <div className="two">
        <div className="card user">
          <p>ФИО: {user?.name || 'Гость'}</p>
          <p>Телефон: {user?.phone || '—'}</p>
        </div>
        <div className="side">
          <Link className="btn" to="/profile/edit">Редактировать профиль</Link>
          <h3>История заказов</h3>
          <div className="orders">
            {!orders.length && <div className="order"><p>{user ? 'У вас пока нет заказов.' : 'Войдите в аккаунт, чтобы увидеть заказы.'}</p></div>}
            {orders.map(o => (
              <div className="order" key={o.number}>
                <p>Заказ №{o.number} от {o.date}</p>
                <p>Сумма: {o.total} ₽</p>
                <p>Статус: <span className="ok">{o.status}</span></p>
                <button type="button" className="btn red" onClick={() => cancel(o.number)}>Отменить</button>
              </div>
            ))}
          </div>
          <Link className="btn red" to="/login" onClick={() => { localStorage.removeItem('currentUser'); localStorage.removeItem('token'); }}>Выйти</Link>
        </div>
      </div>
    </main>
  );
}

export function ProfileEdit() {
  const navigate = useNavigate();
  const user = load('currentUser');
  if (!user) return <Navigate to="/login" />;
  async function submit(e) {
    const data = read(e);
    try {
      save('currentUser', await api('/me', { method: 'PUT', body: data }));
      notify('Профиль обновлён!');
      navigate('/profile');
    } catch (err) { notify(err.message); }
  }
  return (
    <main>
      <h2>Редактирование профиля</h2>
      <form onSubmit={submit}>
        <Field label="Имя:" type="text" name="name" defaultValue={user.name} />
        <Field label="Телефон:" type="tel" name="phone" defaultValue={user.phone} />
        <button type="submit">Сохранить</button>
      </form>
    </main>
  );
}
