import { Link, useParams } from 'react-router-dom';
import { useEffect } from 'react';
import { useStore } from '../stores/store';
import { useCart } from '../cart/cart';
import { api } from '../../shared/lib/api';
import { useFetch } from '../../shared/lib/useFetch';
import { useCatalog } from '../catalog/catalogContext';
import { ProductGrid } from '../catalog/ProductGrid';
import { StorePicker } from '../stores/StorePicker';
import s from './ShowcasePage.module.css';

export function ShowcasePage() {
  const { id } = useParams();
  const { stores } = useCatalog();
  const { current, select } = useStore();
  const { count, clear } = useCart();
  useEffect(()=>{
    if(current && current.id!==id && stores.some(s=>s.id===id)) {
      if(!count || window.confirm('Для просмотра другого магазина корзина будет очищена. Продолжить?')){clear();select(id);}
    }
  },[id,current?.id,stores.length]);
  const data = useFetch(() => api.showcase(id), id);
  const store = data.data?.store;
  const items = data.data?.items;
  const isSingle = (p) => p.category === 'single';
  const curated = items?.filter((p) => !isSingle(p));
  const singles = items?.filter(isSingle);

  if (data.error) {
    return (
      <div className={`container section ${s.empty}`}>
        <h1>Магазин не найден</h1>
        <p className="muted">Возможно, он закрылся или ссылка устарела.</p>
        <Link to="/" className="btn btn-primary">На главную</Link>
      </div>
    );
  }

  return (
    <div className={`container section ${s.wrap}`}>
      {store && (
        <header className={s.head}>
          <h1 className={s.title}>{store.name}</h1>
          <p className={s.sub}>
            {store.address} · {store.hours} · <a href={`tel:${store.phone.replace(/[^+\d]/g, '')}`}>{store.phone}</a>
          </p>
          <nav className={s.tabs} aria-label="Магазины сети">
            {stores.map((st) => (
              <Link key={st.id} to={`/store/${st.id}`} className={`chip ${st.id === store.id ? 'on' : ''}`}>
                {st.name}
              </Link>
            ))}
          </nav>
        </header>
      )}

      <section className={s.block}>
        <div className={s.blockHead}>
          <h2>Витрина магазина</h2>
        </div>
        {data.loading && !items && <ProductGrid loading placeholders={6} />}
        {items && curated.length === 0 && (
          <p className="muted">В этом магазине витрина пока пустая — загляните в каталог.</p>
        )}
        {curated && curated.length > 0 && <ProductGrid items={curated} />}
      </section>

      <section className={s.block}>
        <div className={s.blockHead}>
          <h2>Цветы поштучно</h2>
        </div>
        {singles && <ProductGrid items={singles} />}
        <div className={s.actions}>
          <Link to="/catalog?category=single" className="btn btn-light btn-sm">Открыть поштучный каталог</Link>
          <Link to="/catalog" className="btn btn-dark btn-sm">Весь каталог</Link>
        </div>
      </section>
    </div>
  );
}

export { StorePicker };
