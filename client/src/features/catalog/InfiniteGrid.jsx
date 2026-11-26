import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../shared/lib/api';
import { useStore } from '../stores/store';
import { ProductGrid } from './ProductGrid';
import { Loader } from '../../shared/ui/Loader';
import s from './InfiniteGrid.module.css';

const PAGE = 8;

// Список, который сам подгружает следующую порцию, когда пользователь доезжает до конца
export function InfiniteGrid({ sort = 'popular' }) {
  const { current } = useStore();
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const busy = useRef(false);
  const sentinel = useRef(null);

  const loadMore = useCallback(async (offset) => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    setError(false);
    try {
      if (!current) return;
      const data = await api.products({ sort, limit: PAGE, offset, storeId: current.id });
      setItems((prev) => (offset === 0 ? data.items : [...prev, ...data.items]));
      setTotal(data.total);
    } catch {
      setError(true);
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, [sort, current?.id]);

  useEffect(() => { setItems([]); setTotal(null); loadMore(0); }, [loadMore]);

  const done = total != null && items.length >= total;

  useEffect(() => {
    const el = sentinel.current;
    if (!el || done || error || total == null) return;
    const io = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) loadMore(items.length); },
      { rootMargin: '400px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [items.length, done, error, total, loadMore]);

  return (
    <>
      <ProductGrid items={total == null ? null : items} loading={total == null && !error} />
      {error && (
        <p className="err-box">
          Не удалось загрузить каталог.{' '}
          <button className="link-btn" onClick={() => loadMore(items.length)}>Повторить</button>
        </p>
      )}
      {!done && !error && <div ref={sentinel} className={s.more}>{loading && total != null ? <Loader inline /> : ''}</div>}
      {done && items.length > 0 && <p className={s.end}>Это весь каталог</p>}
    </>
  );
}
