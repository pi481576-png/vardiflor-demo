import { useState } from 'react';
import { api } from '../../shared/lib/api';
import { useFetch } from '../../shared/lib/useFetch';
import { money } from '../../shared/lib/format';
import s from './AddonsTab.module.css';

export function AddonsTab({onChanged}) {
  const [version,setVersion] = useState(0);
  const [name,setName]=useState('');
  const [price,setPrice]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const res=useFetch(()=>api.admin.addons(),`addons-${version}`);
  const refresh=()=>{setVersion(v=>v+1);window.dispatchEvent(new Event('vardiflor:catalog-changed'));onChanged?.()};
  const create=async(e)=>{e.preventDefault();setBusy(true);setError('');try{
    await api.admin.createAddon({name:name.trim(),price:Math.round(Number(price.replace(',','.'))*100)});
    setName('');setPrice('');refresh();
  }catch(e){setError(e.message)}finally{setBusy(false)}};
  return <section className={s.wrap}>
    <h2>Дополнения к заказу</h2>
    <p className="muted">Здесь настраиваются дополнения и для карточки товара, и для корзины. Изменения цен применяются к новым заказам. Стоимость уже оформленных заказов сохраняется.</p>
    {error&&<p className="err-box" role="alert">{error}</p>}
    {res.error&&<p className="err-box">{res.error.message}</p>}
    <div className={s.grid}>{(res.data?.items||[]).map(a=><AddonRow key={a.id} addon={a} onUpdated={refresh} />)}</div>
    <form className={s.form} onSubmit={create}>
      <h3>Новое дополнение</h3>
      <label>Название<input required minLength={2} maxLength={70} value={name} onChange={e=>setName(e.target.value)} placeholder="Например, лента атласная" /></label>
      <label>Цена, BYN<input required type="number" min="0" step="0.01" value={price} onChange={e=>setPrice(e.target.value)} placeholder="5.00" /></label>
      <button className="btn btn-primary btn-sm" disabled={busy}>Добавить</button>
    </form>
  </section>;
}
function AddonRow({addon,onUpdated}) {
  const [name,setName]=useState(addon.name),[price,setPrice]=useState(String(addon.price/100)),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const change=async(body)=>{setBusy(true);setError('');try{await api.admin.patchAddon(addon.id,body);onUpdated()}catch(e){setError(e.message)}finally{setBusy(false)}};
  return <div className={s.card}>
    <div className={s.cardHead}><strong>{addon.name}</strong><span>{addon.active?'В продаже':'Скрыто'} · {money(addon.price)}</span></div>
    <div className={s.row}><label>Название<input value={name} maxLength={70} onChange={e=>setName(e.target.value)} /></label><label>Цена, BYN<input type="number" min="0" step="0.01" value={price} onChange={e=>setPrice(e.target.value)} /></label></div>
    <div className={s.actions}><button className="btn btn-primary btn-sm" disabled={busy} onClick={()=>change({name:name.trim(),price:Math.round(Number(price)*100)})}>Сохранить</button><button className="btn btn-light btn-sm" disabled={busy} onClick={()=>change({active:!addon.active})}>{addon.active?'Скрыть':'Восстановить'}</button></div>
    {error&&<p className="err-box" role="alert">{error}</p>}
  </div>;
}
