import { useEffect, useRef, useState } from 'react';
import s from './FulfillmentSelect.module.css';

const OPTIONS = [
  {value:'delivery', label:'Доставка по Минску — 25 BYN'},
  {value:'pickup', label:'Самовывоз из выбранного магазина — бесплатно'},
];

/** Accessible button-based dropdown (unlike native select, the option panel can be rounded). */
export function FulfillmentSelect({value,onChange,id='fulfillment'}) {
  const [open,setOpen]=useState(false);
  const root=useRef(null);
  useEffect(()=>{
    const outside=e=>{if(!root.current?.contains(e.target))setOpen(false)};
    const key=e=>{if(e.key==='Escape')setOpen(false)};
    document.addEventListener('pointerdown',outside);
    document.addEventListener('keydown',key);
    return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',key)};
  },[]);
  return <div className={s.root} ref={root}>
    <button type="button" id={id} className={s.trigger} aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}-options`} onClick={()=>setOpen(v=>!v)}>
      <span>{OPTIONS.find(o=>o.value===value)?.label||OPTIONS[0].label}</span>
      <span className={`${s.chevron} ${open?s.open:''}`} aria-hidden="true">⌄</span>
    </button>
    {open&&<div id={`${id}-options`} className={s.menu} role="listbox" aria-labelledby={id}>
      {OPTIONS.map(o=><button type="button" key={o.value} className={`${s.option} ${value===o.value?s.active:''}`} role="option" aria-selected={value===o.value} onClick={()=>{onChange(o.value);setOpen(false)}}>
        <span>{o.label}</span>{value===o.value&&<span aria-hidden="true">✓</span>}
      </button>)}
    </div>}
  </div>;
}
