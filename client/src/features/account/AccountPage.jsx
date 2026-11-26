import { useEffect, useId, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { api } from '../../shared/lib/api';
import { useFetch } from '../../shared/lib/useFetch';
import { Loader } from '../../shared/ui/Loader';
import { money, plural } from '../../shared/lib/format';
import { useAuth } from '../auth/auth';
import { OrderProgress } from './OrderProgress';
import s from './AccountPage.module.css';

const SLOT_LABELS = { express: 'в течение часа', '09-12': '09:00–12:00', '12-15': '12:00–15:00', '15-18': '15:00–18:00', '18-21': '18:00–21:00' };

export function AccountPage() {
  const { user, ready, logout } = useAuth();
  const nav = useNavigate();
  const [ordersVersion, setOrdersVersion] = useState(0);
  useEffect(() => {
    const interval=window.setInterval(()=>{if(document.visibilityState==='visible')setOrdersVersion(v=>v+1);},12000);
    return ()=>window.clearInterval(interval);
  },[]);
  const res = useFetch(() => (user ? api.myOrders() : Promise.resolve(null)), `${user?.id || 'none'}-${ordersVersion}`);
  const [claimCode,setClaimCode] = useState('');
  const [claimError,setClaimError] = useState('');
  const [claimBusy,setClaimBusy] = useState(false);
  const [reviewsVersion, setReviewsVersion] = useState(0);
  const myReviews = useFetch(() => user ? api.myReviews() : Promise.resolve(null), `my-reviews-${user?.id}-${reviewsVersion}`);

  if (!ready) return <div className="container section"><Loader block /></div>;
  if (!user) return <Navigate to="/login" state={{ from: '/account' }} replace />;

  const orders = res.data?.items ?? [];
  return (
    <div className="container section">
      <header className={s.head}>
        <span className={s.avatar} aria-hidden="true">{user.name.trim().charAt(0).toUpperCase()}</span>
        <div>
          <h1>{user.name}</h1>
          <p className="muted">{user.phone}</p>
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 12, alignItems: 'center' }}>
          {user.role === 'admin' && (
            <Link to="/admin" className="btn btn-dark btn-sm">Админ-панель</Link>
          )}
          <button className="link-btn" onClick={() => logout().then(() => nav('/'))}>
            Выйти
          </button>
        </div>
      </header>

      <form className={s.claimBox} onSubmit={async(e)=>{e.preventDefault();setClaimBusy(true);setClaimError('');try{await api.claimOrder(claimCode.trim());setClaimCode('');setOrdersVersion(v=>v+1);}catch(err){setClaimError(err.message)}finally{setClaimBusy(false)}}}>
        <div><strong>Заказы без регистрации</strong><p className="muted small">Если оформляли заказ как гость, укажите его номер. Телефон заказа должен совпадать с телефоном аккаунта.</p></div>
        <label className="sr-only" htmlFor="claim-code">Номер гостевого заказа</label>
        <input id="claim-code" value={claimCode} onChange={e=>setClaimCode(e.target.value)} placeholder="Например, VF-ABCDEFG" required maxLength={40}/>
        <button className="btn btn-primary btn-sm" disabled={claimBusy}>{claimBusy?'Проверяем…':'Привязать заказ'}</button>
        {claimError&&<p className="err-box" role="alert">{claimError}</p>}
      </form>
      <p className={s.help}>Отзывы можно оставлять после доставки заказа — по одному на каждую покупку товара. При повторной покупке можно оставить новый отзыв. Откройте соответствующий заказ и нажмите «Оставить отзыв».</p>
      <h2 className={s.title}>Мои заказы{res.data && `: ${orders.length}`}</h2>
      {res.loading && !res.data && <Loader block label="Загружаем заказы" />}
      {res.error && <div className="err-box" role="alert">Не удалось загрузить историю заказов: {res.error.message}. <button type="button" className="link-btn" onClick={()=>setOrdersVersion(v=>v+1)}>Повторить</button></div>}
      {res.data && orders.length === 0 && (
        <div className={s.empty}>
          <p>Заказов пока нет. Выберите первый букет.</p>
          <Link to="/catalog" className="btn btn-primary">Открыть каталог</Link>
        </div>
      )}

      <ul className={s.orders}>
        {orders.map((o) => {
          const qty = o.items.reduce((sum, it) => sum + it.qty, 0);
          return (
            <li key={o.code} className={s.order}>
              <div className={s.top}>
                <div>
                  <p className={s.code}>{o.code}</p>
                  <p className="muted small">от {new Date(o.createdAt).toLocaleDateString('ru-RU')}, {qty} {plural(qty, 'позиция', 'позиции', 'позиций')}</p>
                </div>
                <p className={s.sum}>{money(o.total)}</p>
              </div>
              <OrderProgress status={o.status} />
              <ul className={s.items}>
                {o.items.map((it, i) => <li key={i} className={s.orderItem}>
                  <span>{it.name} × {it.qty}</span>
                  {o.status === 'delivered' && it.productId && (
                    myReviews.data?.items?.some(r=>r.orderItemId === it.orderItemId)
                      ? <span className={s.reviewDone}>Отзыв отправлен</span>
                      : <ReviewForm key={`${o.code}-${it.orderItemId}`} productId={it.productId} orderItemId={it.orderItemId} name={it.name} onDone={()=>setReviewsVersion(v=>v+1)} />
                  )}
                </li>)}
              </ul>
              <p className="muted small">
                {o.fulfillment === 'pickup' ? 'Самовывоз' : 'Доставка'} {o.date}, {SLOT_LABELS[o.slot] ?? o.slot}. Получатель: {o.recipientName}{o.fulfillment === 'pickup' ? '' : `, ${o.address}` }.
                {o.storeName && <> Магазин: {o.storeName}.</>}
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}


function ReviewForm({productId,orderItemId,name,onDone}) {
  const [open,setOpen] = useState(false);
  const [rating,setRating] = useState(5);
  const [body,setBody] = useState('');
  const [photo,setPhoto] = useState(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const picker = useRef(null);
  const inputId = useId();
  const send=async (e)=>{
    e.preventDefault();setBusy(true);setError('');
    try{
      if(photo && photo.size>2_500_000) throw new Error('Размер фотографии не должен превышать 2,5 МБ');
      const r=await api.addReview({productId,orderItemId,rating,text:body.trim()});
      if(photo) await api.addReviewPhoto(r.id,photo);
      onDone();setOpen(false);
    }catch(err){setError(err.message);}finally{setBusy(false);}
  };
  return <div className={s.reviewUnit}>
    <button type="button" className={s.reviewToggle} onClick={()=>setOpen(v=>!v)} aria-expanded={open}>★ Оставить отзыв</button>
    {open&&<form className={s.reviewForm} onSubmit={send}>
      <strong>Ваш отзыв о «{name}»</strong>
      <p className="muted small">Отзыв публикуется после проверки администратором.</p>
      <div className={s.stars} role="group" aria-label="Оценка товара">
        {[1,2,3,4,5].map(n=><button key={n} type="button" aria-label={`${n} звёзд`} aria-pressed={rating===n} onClick={()=>setRating(n)} style={{color:n<=rating?'#b489cb':'#d7cedc'}}>★</button>)}
      </div>
      <label>Отзыв<textarea required minLength={10} maxLength={1500} rows={4} value={body} onChange={e=>setBody(e.target.value)} placeholder="Расскажите о ваших впечатлениях…"/></label>
      <label className={s.fileUpload} htmlFor={inputId}><span>Выбрать фото</span><small>{photo?.name||'Необязательно, до 2,5 МБ'}</small></label>
      <input ref={picker} id={inputId} className={s.fileInput} type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setPhoto(e.target.files?.[0]||null)}/>
      {error&&<p className="err-box" role="alert">{error}</p>}
      <button className="btn btn-primary" disabled={busy}>{busy?'Отправляем…':'Отправить на модерацию'}</button>
    </form>}
  </div>;
}
