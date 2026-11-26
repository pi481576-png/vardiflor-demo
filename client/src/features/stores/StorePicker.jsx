import { useEffect, useRef, useState } from 'react';
import { useStore } from './store';
import { useCart } from '../cart/cart';
import s from './StorePicker.module.css';

export function StorePicker() {
  const { stores, current, select } = useStore();
  const { count, clear } = useCart();
  const pick = (storeId) => {
    if (storeId === current?.id) { setOpen(false); return; }
    if (count > 0 && !window.confirm('При смене магазина корзина очистится, поскольку ассортимент отличается. Продолжить?')) return;
    clear(); select(storeId); setOpen(false);
  };
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!current) return <div className={s.picker} />;

  return (
    <div className={s.picker} ref={ref}>
      <button className={s.btn} aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((o) => !o)}>
        <span className={s.pin} aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" />
          </svg>
        </span>
        <span className={s.text}>
          <strong>{current.name}</strong>
          <span>{current.address}</span>
        </span>
        <svg className={s.chev} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {open && (
        <ul className={s.menu} aria-label="Выбор магазина">
          <li className={s.explain}>В каждом магазине свой ассортимент. Выберите точку, чтобы увидеть доступные букеты и цветы.</li>
          {stores.map((st) => (
            <li key={st.id}>
              <button
                className={st.id === current.id ? s.on : ''}
                aria-pressed={st.id === current.id}
                onClick={() => pick(st.id)}
              >
                <strong>{st.name}</strong>
                <span>{st.address}</span>
                <span className="muted small">{st.hours}, {st.phone}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
