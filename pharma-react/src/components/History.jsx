import {useRef,useEffect} from 'react';

export default function History({children}){
  const area=useRef(null);
  useEffect(()=>{
    const box=area.current;
    let start=null,frame=0,target=0;
    function wheel(e){
      if(e.ctrlKey||!e.deltaY||start)return;
      const max=box.scrollHeight-box.clientHeight;
      if(!max||(box.scrollTop<=0&&e.deltaY<0)||(box.scrollTop>=max-1&&e.deltaY>0))return;
      if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
      e.preventDefault();
      target=Math.min(max,Math.max(0,(frame?target:box.scrollTop)+e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?box.clientHeight:1)));
      if(!frame)frame=requestAnimationFrame(tick);
    }
    function tick(){
      const d=target-box.scrollTop;
      if(Math.abs(d)<3){box.scrollTop=target;frame=0;return}
      box.scrollTop+=d*.28;
      frame=requestAnimationFrame(tick);
    }
    function down(e){
      cancelAnimationFrame(frame);frame=0;
      if(e.pointerType!=='mouse'||e.button!==0||e.target.closest('button,a')||e.clientX-box.getBoundingClientRect().left>=box.clientWidth||box.scrollHeight<=box.clientHeight)return;
      start={y:e.clientY,top:box.scrollTop};
      box.setPointerCapture(e.pointerId);
      box.classList.add('grabbing');
    }
    function move(e){if(start)box.scrollTop=start.top+start.y-e.clientY}
    function up(){start=null;box.classList.remove('grabbing')}
    const handlers={wheel,pointerdown:down,pointermove:move,lostpointercapture:up};
    for(const [key,fn] of Object.entries(handlers))box.addEventListener(key,fn,{passive:false});
    return ()=>{cancelAnimationFrame(frame);for(const [key,fn] of Object.entries(handlers))box.removeEventListener(key,fn)};
  },[]);
  return <div className="orders" tabIndex={0} role="region" aria-label="История заказов" ref={area}>{children}</div>;
}
