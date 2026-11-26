import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../shared/lib/api';
import { useFetch } from '../../shared/lib/useFetch';
import s from './ReviewsSection.module.css';

export function ReviewsSection(){
  const ref = useRef(null);
  const [refresh,setRefresh]=useState(0);
  useEffect(()=>{const id=window.setInterval(()=>{if(document.visibilityState==='visible')setRefresh(n=>n+1)},18000);return ()=>window.clearInterval(id)},[]);
  const result = useFetch(()=>api.reviews(),`approved-product-reviews-${refresh}`);
  const items = result.data?.items || [];
  const move = (dir) => ref.current?.scrollBy({left: dir * Math.max(260,ref.current.clientWidth * .78),behavior:'smooth'});
  return <section className="container section" id="reviews">
    <div className={s.heading}>
      <div><p className="eyebrow">НАСТОЯЩИЕ ВПЕЧАТЛЕНИЯ</p><h2>Отзывы о наших цветах</h2><p className="muted">Все опубликованные отзывы проходят модерацию и относятся к конкретным товарам.</p></div>

    </div>
    {result.error&&<p className="err-box">{result.error.message}</p>}
    {result.loading&&<p className="muted">Загружаем отзывы…</p>}
    {!result.loading&&items.length===0&&<div className={s.empty}><p>Пока нет опубликованных отзывов о товарах.</p><p>Покупатели могут оставлять отзывы в личном кабинете после получения заказа.</p><Link to="/catalog?category=allbouquets" className="btn btn-primary">Выбрать букет</Link></div>}
    {items.length>0&&<div className={s.sliderWrap}>
      <button className={`${s.sideArrow} ${s.left}`} aria-label="Предыдущие отзывы" onClick={()=>move(-1)}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m14.5 5-7 7 7 7" /></svg></button>
      <div className={s.slider} ref={ref} role="region" aria-label="Отзывы покупателей">
      {items.map(rev=><article className={s.review} key={rev.id}>
        <div className={s.star} aria-label={`${rev.rating} из 5`}>{'★'.repeat(rev.rating)}</div>
        <p className={s.quote}>{rev.text}</p>
        {rev.photo&&<img src={rev.photo} alt={`Фото покупателя к товару ${rev.productName}`} loading="lazy" />}
        <Link className={s.productLink} to={`/p/${encodeURIComponent(rev.productSlug)}`}>{rev.productName} ↗</Link>
        {rev.productHidden ? <span className={s.unavailable}>Временно нет в продаже</span> : null}
        <div className={s.author}>{rev.author} <span>· {new Date(rev.createdAt).toLocaleDateString('ru-RU')}</span></div>
      </article>)}
      </div>
      <button className={`${s.sideArrow} ${s.right}`} aria-label="Следующие отзывы" onClick={()=>move(1)}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m9.5 5 7 7-7 7" /></svg></button>
    </div>}
  </section>;
}
