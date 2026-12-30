import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {ChevronLeft,ChevronRight,ArrowRight} from 'lucide-react';
import ProductCard from './ProductCard';

export default function Slider({items}){
  const track=useRef(),drag=useRef(null),suppress=useRef(false);
  const [edges,setEdges]=useState({first:true,last:true});
  useEffect(()=>{
    const el=track.current;
    function update(){
      const first=el.scrollLeft<=1;
      const last=el.scrollLeft+el.clientWidth>=el.scrollWidth-1;
      setEdges(prev=>prev.first===first&&prev.last===last?prev:{first,last});
    }
    const observer=new ResizeObserver(update);
    observer.observe(el);
    el.addEventListener('scroll',update);
    update();
    return ()=>{observer.disconnect();el.removeEventListener('scroll',update)};
  },[items.length]);
  function stride(){
    const el=track.current;
    return el.children[1]?.offsetLeft-el.children[0]?.offsetLeft||el.clientWidth;
  }
  function go(x){
    track.current.scrollTo({left:x,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
  function start(e){
    suppress.current=false;
    if(e.pointerType!=='mouse'||e.button!==0||e.target.closest('button')||edges.first&&edges.last)return;
    drag.current={id:e.pointerId,x:e.clientX,left:track.current.scrollLeft};
  }
  function move(e){
    const d=drag.current;
    if(!d||e.pointerId!==d.id)return;
    const dx=d.x-e.clientX;
    if(Math.abs(dx)>5&&!suppress.current){suppress.current=true;track.current.setPointerCapture(e.pointerId)}
    if(suppress.current){
      track.current.classList.add('dragging');
      track.current.scrollLeft=d.left+dx;
    }
  }
  function stop(e){
    const d=drag.current;
    if(!d||e.pointerId!==d.id)return;
    drag.current=null;
    const el=track.current;
    const step=stride();
    const dx=d.x-e.clientX;
    const dest=Math.round(d.left/step)+(Math.abs(dx)>30?Math.sign(dx)*Math.max(1,Math.round(Math.abs(dx)/step)):0);
    el.classList.remove('dragging');
    if(suppress.current)go(dest*step);
    setTimeout(()=>{suppress.current=false},0);
  }
  return <section className="featured">
    <div className="section-title"><h2>Товары со скидкой</h2>
      <Link to="/catalog">Весь каталог <ArrowRight size={18}/></Link>
      <div className="arrows" hidden={edges.first&&edges.last}>
        <button disabled={edges.first} aria-label="Назад" onClick={()=>go(track.current.scrollLeft-stride())}><ChevronLeft/></button>
        <button disabled={edges.last} aria-label="Вперёд" onClick={()=>go(track.current.scrollLeft+stride())}><ChevronRight/></button>
      </div>
    </div>
    {!items.length&&<p>Пока нет предложений</p>}
    <div ref={track} className="sale-track" onPointerDown={start} onPointerMove={move}
      onPointerLeave={e=>{if(!suppress.current)drag.current=null}} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}
      onDragStart={e=>e.preventDefault()} onClickCapture={e=>{if(suppress.current){e.preventDefault();e.stopPropagation()}}}>
      {items.map(p=><ProductCard key={p.id} product={p}/>)}
    </div>
  </section>;
}
