import {createContext,useContext,useEffect,useState} from 'react';

const Context=createContext(null);
export const useAdmin=()=>useContext(Context);
const key='adminSession';

export function AdminSession({children}){
  const [token,setToken]=useState(null);
  const [pending,setPending]=useState(()=>!!sessionStorage.getItem(key));
  function clear(){
    sessionStorage.removeItem(key);
    setToken(null);
    setPending(false);
  }
  async function logout(){
    const old=sessionStorage.getItem(key);
    clear();
    if(old)await fetch('/api/admin/logout',{method:'POST',headers:{Authorization:'Bearer '+old}}).catch(()=>{});
  }
  function login(value){
    localStorage.removeItem('token');
    localStorage.removeItem('currentUser');
    sessionStorage.setItem(key,value);
    setToken(value);
  }
  useEffect(()=>{
    const saved=sessionStorage.getItem(key);
    if(!saved)return;
    let active=true,timer;
    // A hard navigation cancels pending requests. Only a rejected token ends a session.
    function retry(){
      if(!active||saved!==sessionStorage.getItem(key))return;
      clearTimeout(timer);
      timer=setTimeout(verify,3000);
    }
    async function verify(){
      try{
        const r=await fetch('/api/admin/session',{headers:{Authorization:'Bearer '+saved}});
        const data=await r.json();
        if(!active||saved!==sessionStorage.getItem(key))return;
        if(r.status===401)return clear();
        if(!r.ok)return retry();
        setToken(saved);
        setPending(false);
        clearTimeout(timer);
        timer=setTimeout(clear,Math.max(0,data.ttl));
      }catch{retry()}
    }
    verify();
    window.addEventListener('focus',verify);
    return ()=>{active=false;clearTimeout(timer);window.removeEventListener('focus',verify)};
  },[token]);
  return <Context.Provider value={{token,login,logout,clear}}>
    {pending?<main>Проверяем вход…</main>:children}
  </Context.Provider>;
}
