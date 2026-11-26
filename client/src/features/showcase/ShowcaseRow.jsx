import { ProductCard } from '../catalog/ProductCard';
import s from './ShowcaseRow.module.css';

// Один товар витрины — уже привычная карточка, поэтому строка собирается из них же.
// Пока данные грузятся, показываем скелетоны той же формы.
export function ShowcaseRow({ items, loading = false, skeletons = 6 }) {
  if (!loading && (!items || items.length === 0)) return null;
  const shown = loading ? Array.from({ length: skeletons }) : items;

  return (
    <div className={s.rowWrap}>
      <div className={s.row} role="list">
        {shown.map((p, i) => (
          <div key={p ? p.id : `sk${i}`} role="listitem" className={s.cell}>
            {p ? <ProductCard product={p} /> : <div className={s.skeleton} aria-hidden="true" />}
          </div>
        ))}
      </div>
    </div>
  );
}
