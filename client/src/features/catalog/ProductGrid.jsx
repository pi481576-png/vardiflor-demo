import { ProductCard } from './ProductCard';
import s from './ProductGrid.module.css';

// Пока данные грузятся, показываем пустые заготовки той же формы, чтобы страница не прыгала
export function ProductGrid({ items, loading = false, placeholders = 8 }) {
  if (!items && loading) {
    return (
      <div className={s.grid} aria-hidden="true">
        {Array.from({ length: placeholders }, (_, i) => (
          <div key={i} className={s.skeleton}><div /><span /><span /></div>
        ))}
      </div>
    );
  }
  return <div className={s.grid}>{(items ?? []).map((p) => <ProductCard key={p.id} product={p} />)}</div>;
}
