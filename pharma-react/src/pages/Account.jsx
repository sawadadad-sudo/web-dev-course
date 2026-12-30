import PhoneField,{formatPhone} from '../components/PhoneField';
import History from '../components/History';
import {useAdmin} from '../adminSession';
import {ShieldCheck} from 'lucide-react';
import {AccountLinks} from '../components/Community';
import PhotoField,{Avatar} from '../components/PhotoField';
import { useEffect, useState } from 'react';
import { api } from '../api';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { load, save, notify } from '../utils';

function Field({ label, ...props }) {
  return <label>{label}{props.name==='phone'?<PhoneField required {...props}/>:<input required {...props}/>}</label>;
}
const read = e => { e.preventDefault(); return Object.fromEntries(new FormData(e.target)); };

export function Login() {
  const admin=useAdmin();
  const navigate = useNavigate();
  async function submit(e) {
    const { phone, password } = read(e);

    try {
      if(phone.trim().toLowerCase()==='admin'){
        const data=await api('/admin/login',{method:'POST',body:{password}});
        admin.login(data.token);
        return navigate('/admin/products');
      }
      const { token, user } = await api('/login', { method: 'POST', body: { phone, password } });
      if(admin.token)await admin.logout();
      save('token', token);
      save('currentUser', user);
      navigate('/profile');
    } catch (err) { notify(err.message); }
  }
  return (
    <main>
      <h2>Вход в личный кабинет</h2>
      <form onSubmit={submit}>
        <Field label="Телефон или логин:" type="text" name="phone" />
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
        <label>Ник для отзывов (необязательно)<input type="text" name="nickname" maxLength={32}/></label>
        <Field label="Номер телефона:" type="tel" name="phone" />
        <Field label="Пароль:" type="password" name="password" />
        <button type="submit">Зарегистрироваться</button>
      </form>
      <p>Уже есть аккаунт? <Link to="/login">Войти</Link></p>
    </main>
  );
}

export function Profile() {
  const {token,logout}=useAdmin();
  if(!token)return <BuyerProfile/>;
  return <main>
    <h2>Личный кабинет</h2>
    <section className="card admin-profile">
      <div className="profile-name"><span className="avatar"><ShieldCheck size={42}/></span>
        <div><h3>Админ</h3><span>Администратор ФармаМаркета</span></div>
      </div>
      <Link className="btn" to="/admin/products">Админ-панель</Link>
      <Link className="btn red" to="/login" onClick={logout}>Выйти</Link>
    </section>
  </main>
}

function BuyerProfile() {
  const [user,setUser] = useState(()=>load('currentUser'));
  const [orders, setOrders] = useState([]);
  useEffect(() => {
    const token=load('token');
    if(token)api('/me').then(data=>{
      if(load('token')===token){setUser(data);save('currentUser',data)}
    }).catch(e=>notify(e.message));
    if (token) api('/orders').then(setOrders).catch(e => notify(e.message));
  }, []);
  async function cancel(number) {
    try {
      await api(`/orders/${number}`, { method: 'DELETE' });
      setOrders(list => list.filter(o => o.number !== number));
      notify('Заказ отменён.');
      window.dispatchEvent(new Event('productschange'));
    } catch (err) { notify(err.message); }
  }
  return (
    <main>
      <h2>Личный кабинет</h2>
      <div className="two">
        <div className="card user">
          {user&&<div className="profile-name"><Avatar user={user}/><div><h3>{user.nickname||'Покупатель'}</h3><Link to="/profile/edit">{user.avatar?'Изменить фото':'Добавить фото'}</Link></div></div>}
          <p>ФИО: {user?.name || 'Гость'}</p>
          {user&&<AccountLinks/>}
          <p>Телефон: {formatPhone(user?.phone) || '—'}</p>
        </div>
        <div className="side">
          {user ? <Link className="btn" to="/profile/edit">Редактировать профиль</Link> : <Link className="btn" to="/login">Войти в аккаунт</Link>}
          <h3>История заказов</h3>
          <History>
            {!orders.length && <div className="order"><p>{user ? 'У вас пока нет заказов.' : 'Войдите в аккаунт, чтобы увидеть заказы.'}</p></div>}
            {orders.map(o => (
              <div className="order" key={o.number}>
                <p>Заказ №{o.number} от {o.date}</p>
                <p>Сумма: {o.total} ₽</p>
                <p>Статус: <span className="ok">{o.status}</span></p>
                <button type="button" className="btn red" onClick={() => cancel(o.number)}>Отменить</button>
              </div>
            ))}
          </History>
          {user && <Link className="btn red" to="/login" onClick={() => { localStorage.removeItem('currentUser'); localStorage.removeItem('token'); window.dispatchEvent(new Event('sessionchange')); }}>Выйти</Link>}
        </div>
      </div>
    </main>
  );
}

export function ProfileEdit() {
  const admin=useAdmin();
  const navigate = useNavigate();
  const user = load('currentUser');
  const [photo,setPhoto]=useState();
  const [reading,setReading]=useState(false);
  const [busy,setBusy]=useState(false);
  if(admin.token)return <Navigate replace to="/profile"/>;
  if (!user) return <Navigate to="/login" />;
  async function submit(e) {
    const data = {...read(e),photo};
    setBusy(true);
    try {
      save('currentUser', await api('/me', { method: 'PUT', body: data }));
      notify('Профиль обновлён!');
      navigate('/profile');
    } catch (err) { notify('Ошибка: '+err.message);setBusy(false); }
  }
  return (
    <main>
      <h2>Редактирование профиля</h2>
      <form onSubmit={submit}>
        <PhotoField user={user} value={photo} onChange={setPhoto} onReading={setReading}/>
        <label>Ник для отзывов<input name="nickname" type="text" maxLength={32} required defaultValue={user.nickname}/></label>
        <p className="privacy">Ник и фото увидят другие покупатели в ваших отзывах.</p>
        <Field label="Имя:" type="text" name="name" defaultValue={user.name} />
        <Field label="Телефон:" type="tel" name="phone" defaultValue={user.phone} />
        <button type="submit" disabled={busy||reading}>Сохранить</button>
      </form>
    </main>
  );
}
