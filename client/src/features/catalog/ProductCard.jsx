import { Link } from 'react-router-dom';
import { Photo } from '../../shared/ui/Photo';
import { money, prepLabel, tone } from '../../shared/lib/format';
import { useCart } from '../cart/cart';
import s from './ProductCard.module.css';

export function ProductCard({ product: p }) {
  const { add, items, update, remove } = useCart();
  const matches = items.map((it,index)=>({...it,index})).filter(it=>it.product.id===p.id);
  const qty = matches.reduce((sum,it)=>sum+it.qty,0);
  const decrement = () => {
    const last = matches[matches.length-1];
    if (!last) return;
    if (last.qty===1) remove(last.index); else update(last.index,last.qty-1);
  };
  return (
    <article className={s.card} style={{ '--tone': tone(p.palette) }}>
      <div className={s.mediaWrap}>
        <Link to={`/p/${p.slug}`} className={s.media} aria-label={p.name}>
          <Photo product={p} />
          {p.badge && <span className={`badge ${p.isNew ? 'new' : ''} ${s.badge}`}>{p.badge}</span>}
        </Link>
        {qty > 0 ? <div className={s.stepper} role="group" aria-label={`Количество в корзине: ${p.name}`}>
          <button type="button" onClick={decrement} aria-label={`Уменьшить количество: ${p.name}`}>−</button>
          <output aria-live="polite">{qty}</output>
          <button type="button" onClick={() => add(p)} disabled={qty >= 20} aria-label={`Увеличить количество: ${p.name}`}>+</button>
        </div> : <button type="button" className={s.add} onClick={() => add(p)} aria-label={`В корзину: ${p.name}`} title="Добавить в корзину">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        </button>}
      </div>
      <div className={s.body}>
        <h3><Link to={`/p/${p.slug}`}>{p.name}</Link></h3>
        <p className={`muted small ${s.meta}`}>{p.reviews > 0 ? `★ ${p.rating.toFixed(1)} (${p.reviews}) · ` : ''}{prepLabel(p.prepMinutes)}</p>
        <p className={s.price}>
          {money(p.price)}
          {p.oldPrice && <s>{money(p.oldPrice)}</s>}
        </p>
      </div>
    </article>
  );
}
