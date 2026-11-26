import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../shared/lib/api';
import { useFetch } from '../../shared/lib/useFetch';
import { Photo } from '../../shared/ui/Photo';
import { Loader } from '../../shared/ui/Loader';
import { money, plural, prepLabel } from '../../shared/lib/format';
import { useCart } from '../cart/cart';
import { useCatalog } from '../catalog/catalogContext';
import { ProductGrid } from '../catalog/ProductGrid';
import s from './ProductPage.module.css';

export function ProductPage() {
  const { slug } = useParams();
  const { add, items, update, remove } = useCart();
  const { addons: addonList, categories } = useCatalog();
  const res = useFetch(() => api.product(slug), slug);
  const [addons, setAddons] = useState([]);
  const [photoIndex, setPhotoIndex] = useState(0);
  const reviewRef = useRef(null);
  const scrollReviews = direction => reviewRef.current?.scrollBy({left:direction*Math.max(240,reviewRef.current.clientWidth*.8),behavior:'smooth'});

  if (res.loading) return <div className="container section"><Loader block /></div>;
  if (res.error) {
    return (
      <div className="container section">
        <p className="err-box">{res.error.message}</p>
        <Link to="/catalog" className="btn btn-light" style={{ marginTop: 16 }}>В каталог</Link>
      </div>
    );
  }

  const { product: p, reviews, related } = res.data;
  const categoryName = categories.find((c) => c.id === p.category)?.name ?? 'Каталог';
  const photos = p.photos?.length ? p.photos : [p.photo];
  const selectedIndex = Math.min(photoIndex, photos.length - 1);
  const unit = Math.round(p.price / 100) * 100
    + addons.reduce((sum, id) => sum + (addonList.find((a) => a.id === id)?.price ?? 0), 0);
  const toggle = (id) => setAddons((current) => {
    if (current.includes(id)) return current.filter(x => x !== id);
    const withoutWrap = id.startsWith('wrap-') ? current.filter(x => !x.startsWith('wrap-')) : current;
    return [...withoutWrap,id];
  });
  const selectedAddonKey = [...addons].sort().join(',');
  const matchingRows = items.map((it, index) => ({ ...it, index })).filter(it =>
    it.product.id === p.id && it.size === 's' && [...it.addons].sort().join(',') === selectedAddonKey
  );
  const selectedQty = matchingRows.reduce((sum, it) => sum + it.qty, 0);
  const put = () => { if (!p.hidden && selectedQty < 20) add(p, 's', addons); };
  const decrement = () => {
    const last = matchingRows[matchingRows.length - 1];
    if (!last) return;
    if (last.qty <= 1) remove(last.index);
    else update(last.index, last.qty - 1);
  };

  return (
    <div className="container section">
      <nav className={`muted small ${s.crumbs}`} aria-label="Путь">
        <Link to="/catalog">Каталог</Link> / <Link to={`/catalog?category=${p.category}`}>{categoryName}</Link>
      </nav>

      <div className={s.grid}>
        <div className={s.gallery}>
          <div className={s.photo}>
            <img className={s.mainPhoto} src={photos[selectedIndex]} alt={`${p.name} — фото ${selectedIndex+1}`} />
            {photos.length > 1 && <>
              <button className={`${s.arrow} ${s.prev}`} aria-label="Предыдущее фото" onClick={() => setPhotoIndex((selectedIndex-1+photos.length)%photos.length)}>‹</button>
              <button className={`${s.arrow} ${s.next}`} aria-label="Следующее фото" onClick={() => setPhotoIndex((selectedIndex+1)%photos.length)}>›</button>
              <span className={s.counter}>{selectedIndex+1} / {photos.length}</span>
            </>}
          </div>
          {photos.length > 1 && <div className={s.thumbs} aria-label="Фотографии товара">{photos.map((src,i)=><button type="button" key={src+i} className={i===selectedIndex?s.activeThumb:''} aria-label={`Показать фото ${i+1}`} aria-pressed={i===selectedIndex} onClick={()=>setPhotoIndex(i)}><img src={src} alt="" /></button>)}</div>}
        </div>

        <div className={s.info}>
          {p.badge && <span className={`badge ${p.isNew ? 'new' : ''}`}>{p.badge}</span>}
          <h1>{p.name}</h1>
          {p.hidden && <p className={s.unavailable} role="status">Товар временно отсутствует в продаже. Вы можете посмотреть фотографии и отзывы, но заказать его сейчас нельзя.</p>}
          <p className="muted">
            {p.reviews > 0 ? `★ ${p.rating.toFixed(1)}, ${p.reviews} ${plural(p.reviews, 'отзыв', 'отзыва', 'отзывов')}. ` : 'Пока нет отзывов. '}Подготовка ориентировочно {prepLabel(p.prepMinutes)}
          </p>
          <p className={s.desc}>{p.description}</p><p className="muted small">🚚 Доставка по Минску — 25 BYN, службой Яндекс Доставка. Время прибытия курьера может меняться.</p>
          {p.composition.length > 0 && <p className="muted small">Состав: {p.composition.join(', ')}</p>}

          <fieldset className={s.opts}>
            <legend>Добавить к заказу</legend>
            {addonList.map((a) => (
              <label key={a.id} className={`${s.opt} ${addons.includes(a.id) ? s.on : ''}`}>
                <input type="checkbox" checked={addons.includes(a.id)} onChange={() => toggle(a.id)} />
                {a.name}, +{money(a.price)}
              </label>
            ))}
          </fieldset>

          <div className={s.buy}>
            <p className={s.price}>{money(unit)}{p.oldPrice > p.price && <s>{money(p.oldPrice)}</s>}</p>
            <div className={s.buttons}>
              {p.hidden ? <button className="btn btn-primary" disabled>Нет в наличии</button>
                : selectedQty > 0 ? <div className={s.productQty} role="group" aria-label={`Количество в корзине: ${p.name}`}>
                    <button type="button" onClick={decrement} aria-label="Уменьшить количество">−</button>
                    <output aria-live="polite">{selectedQty}</output>
                    <button type="button" onClick={put} disabled={selectedQty >= 20} aria-label="Увеличить количество">+</button>
                  </div>
                : <button type="button" className="btn btn-primary" onClick={put}>В корзину</button>}
            </div>
          </div>
        </div>
      </div>

      <section className={s.block}>
        <h2>Отзывы</h2>
        {reviews.length === 0 && <p className="muted">Отзывов пока нет.</p>}
        {reviews.length > 0 && <div className={`${s.reviewSliderWrap} ${reviews.length <= 5 ? s.reviewShort : ''}`}>
          {reviews.length > 5 && <button type="button" className={`${s.reviewArrow} ${s.reviewLeft}`} aria-label="Предыдущие отзывы" onClick={()=>scrollReviews(-1)}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m14.5 5-7 7 7 7" /></svg></button>}
          <ul className={s.reviews} ref={reviewRef}>
            {reviews.map((r, i) => <li key={i}>
              <p className={s.stars} aria-label={`Оценка ${r.rating} из 5`}>{'★'.repeat(r.rating)}</p>
              <p>{r.text}</p>
              {r.photo && <img src={r.photo} alt="Фото покупателя" loading="lazy" className={s.reviewPhoto}/>}
              <p className="muted small">{r.author}</p>
            </li>)}
          </ul>
          {reviews.length > 5 && <button type="button" className={`${s.reviewArrow} ${s.reviewRight}`} aria-label="Следующие отзывы" onClick={()=>scrollReviews(1)}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m9.5 5 7 7-7 7" /></svg></button>}
        </div>}
        <p className="muted" style={{marginTop:22}}>Купили этот товар? После каждой доставки заказа вы сможете оставить отзыв о покупке в <Link to="/account" className="link-btn">личном кабинете</Link>.</p>
      </section>

      {related.length > 0 && (
        <section className={s.block}>
          <h2>Похожие букеты</h2>
          <ProductGrid items={related.slice(0, 4)} />
        </section>
      )}
    </div>
  );
}
