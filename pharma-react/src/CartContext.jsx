import {createContext,useContext,useEffect,useState,useRef,useCallback} from 'react';
import {Link,useLocation} from 'react-router-dom';
import {api} from './api';
import {load,notify} from './utils';
import {useProducts} from './ProductsContext';
import {useAdmin} from './adminSession';

const Context=createContext(null);
export const useCart=()=>useContext(Context);
const invitation='Пожалуйста, зарегистрируйтесь или войдите в аккаунт, чтобы оформить заказ.';

export function CartProvider({token,children}){
  const admin=!!useAdmin().token;
  const products=useProducts();
  const [rows,setRows]=useState(null);
  const [error,setError]=useState('');
  const [pending,setPending]=useState(0);
  const [receipt,setReceipt]=useState(null);
  const queue=useRef(Promise.resolve());
  const mounted=useRef(true);
  const {pathname}=useLocation();

  const sync=useCallback((method='GET',id,quantity,message)=>{
    if(!token){notify(invitation);return}
    const write=method!=='GET';
    if(write)setPending(n=>n+1);
    // Keep requests in order, even when the buyer adds several items quickly.
    queue.current=queue.current.then(async()=>{
      try{
        const result=await api('/cart'+(id?'/'+id:''),{method,token,body:quantity?{quantity}:undefined});
        if(!mounted.current)return;
        setRows(result);
        setError('');
        if(message)notify(message);
      }catch(e){
        if(!mounted.current)return;
        if(e.status===401&&load('token')===token){
          localStorage.removeItem('token');
          localStorage.removeItem('currentUser');
          window.dispatchEvent(new Event('sessionchange'));
          notify(invitation);
        }else if(write)notify(e.message);
        else setError(e.message);
      }finally{if(write&&mounted.current)setPending(n=>n-1)}
    });
    return queue.current;
  },[token]);

  useEffect(()=>{
    mounted.current=true;
    const refresh=()=>{if(token)sync()};
    refresh();
    window.addEventListener('focus',refresh);
    return ()=>{mounted.current=false;window.removeEventListener('focus',refresh)};
  },[token,sync]);
  useEffect(()=>{
    if(token&&(pathname==='/cart'||pathname==='/checkout'))sync();
  },[pathname,token,sync]);

  const [draft,setDraft]=useState({});
  const revisions=useRef({});
  function update(id,q){
    const rev=(revisions.current[id]||0)+1;
    revisions.current[id]=rev;
    const quantity=Math.min(99,Math.max(1,products.find(p=>p.id===id)?.stock??99),q);
    setDraft(old=>({...old,[id]:quantity}));
    sync('PUT',id,quantity).finally(()=>{
      if(revisions.current[id]===rev)setDraft(old=>{
        const next={...old};delete next[id];return next;
      });
    });
  }
  const items=(rows||[]).map(row=>{
    const p=products.find(product=>product.id===row.id);
    return p?{...p,quantity:draft[row.id]??row.quantity}:row;
  });
  const size=items.reduce((sum,i)=>sum+i.quantity,0);
  function complete(number,mail){
    if(!mounted.current||load('token')!==token)return false;
    setReceipt({number,mail});
    setRows([]);
    sync();
    return true;
  }
  return <Context.Provider value={{admin,token,items,size,receipt,complete,error,pending,
    loading:token&&!rows,refresh:()=>sync(),
    addToCart:p=>sync('POST',p.id,null,p.name+' добавлен в корзину!'),
    update,
    remove:id=>sync('DELETE',id,null,'Товар удалён из корзины.')
  }}>{children}</Context.Provider>;
}

export function CartGate({children}){
  const {admin,token,loading,error,refresh}=useCart();
  if(admin)return <main><h2>Корзина</h2><p>Для покупок войдите в аккаунт покупателя.</p><Link to="/admin">Админ-панель</Link></main>;
  if(!token)return <main><h2>Корзина</h2><section className="card">
    <p role="status">{invitation}</p>
    <div className="account-links"><Link to="/register">Зарегистрироваться</Link><Link to="/login">Войти</Link></div>
  </section></main>;
  if(error)return <main><p role="alert">{error}</p><button onClick={refresh}>Повторить</button></main>;
  if(loading)return <main>Загружаем корзину…</main>;
  return children;
}
