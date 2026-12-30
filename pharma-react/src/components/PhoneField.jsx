export function formatPhone(raw=''){
  if(!/^[+\d ()-]+$/.test(raw))return raw;
  const n=raw.replace(/\D/g,'');
  if(!/^[78]\d{0,10}$/.test(n))return raw;
  const parts=[n.slice(1,4),n.slice(4,7),n.slice(7,9),n.slice(9)];
  return (n.startsWith('8')&&n.length<11?'8':'+7')+(parts[0]?' ('+parts[0]:'')+(parts[0].length===3?')':'')+
    (parts[1]?' '+parts[1]:'')+(parts[2]?'-'+parts[2]:'')+(parts[3]?'-'+parts[3]:'');
}

export default function PhoneField({defaultValue='',...props}){
  function format(e){
    const el=e.currentTarget;
    const raw=el.value;
    const end=el.selectionStart;
    let before=raw.slice(0,end).replace(/\D/g,'').length;
    const value=formatPhone(raw);
    if(raw===value)return;
    el.value=value;
    let caret=0;
    while(before>0&&caret<value.length)if(/\d/.test(value[caret++]))before--;
    if(end===raw.length)caret=value.length;
    el.setSelectionRange(caret,caret);
  }
  function erase(e){
    const el=e.currentTarget;
    const pos=el.selectionStart;
    if(pos!==el.selectionEnd||!el.value.startsWith('+7'))return;
    if(e.key==='Backspace'){
      let start=pos;
      while(start>0&&!/\d/.test(el.value[start-1]))start--;
      if(start!==pos||pos===2)el.setSelectionRange(start<=2?0:start-1,pos);
    }else if(e.key==='Delete'){
      let end=pos;
      while(end<el.value.length&&!/\d/.test(el.value[end]))end++;
      if(end>pos)el.setSelectionRange(pos,end+1);
    }
  }
  return <input name="phone" type="tel" autoComplete="tel" placeholder="+7 (999) 000-00-00"
    defaultValue={formatPhone(defaultValue)} onInput={format} onKeyDown={erase} {...props}/>;
}
