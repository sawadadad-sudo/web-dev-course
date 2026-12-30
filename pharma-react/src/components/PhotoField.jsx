import {useRef,useState} from 'react';
import {Camera, UserRound} from 'lucide-react';
import ProductImage from './ProductImage';

export function Avatar({user}){
  return user?.avatar ? <img className="avatar" alt="" src={user.avatar}/> :
    <span className="avatar" aria-hidden="true">{user?.nickname?.[0]?.toUpperCase()||<UserRound/>}</span>;
}

export default function PhotoField({user,item,value,onChange,onReading}){
  const file=useRef();
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(false);
  const existing=user?user.avatar:item?.img;
  function select(e){
    const f=e.target.files[0];
    e.target.value='';
    if(!f)return;
    if(!['image/png','image/jpeg','image/webp'].includes(f.type)){
      setError('Выберите фото в формате JPG, PNG или WebP');return;
    }
    if(f.size>20*1024*1024){
      setError('Размер файла превышает 20 МБ');return;
    }
    const reader=new FileReader();
    setLoading(true);onReading(true);
    reader.onload=()=>{setError('');onChange(reader.result)};
    reader.onerror=()=>setError('Не удалось открыть файл');
    reader.onloadend=()=>{setLoading(false);onReading(false)};
    reader.readAsDataURL(f);
  }
  return <div className="photofield">
    <div className={user?'portrait':'packshot'}>
      {value?<img src={value} alt="Предпросмотр"/>:user?
        <Avatar user={value===null?{...user,avatar:null}:user}/>:
        <ProductImage product={value===null?{}:item}/>}
    </div>
    <div>
      <b>{user?'Фото профиля':'Фото товара'}</b>
      <small>JPG, PNG или WebP · до 20 МБ и 120 Мп</small>
      <input hidden ref={file} type="file" accept="image/png,image/jpeg,image/webp" onChange={select}/>
      <button className="pick" type="button" disabled={loading} onClick={()=>file.current.click()}>
        <Camera size={17}/>{value||(existing&&value!==null)?'Заменить фото':'Добавить фото'}
      </button>
      {value!==undefined?<button type="button" className="undo" onClick={()=>{onChange(undefined);setError('')}}>Сбросить</button>:
        existing&&(user||existing.startsWith('/api/'))?<button type="button" className="undo" onClick={()=>onChange(null)}>{user?'Удалить':'Убрать замену'}</button>:null}
      {error&&<p role="alert">{error}</p>}
    </div>
  </div>
}
