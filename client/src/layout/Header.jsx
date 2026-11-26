import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useCart } from '../features/cart/cart';
import { useAuth } from '../features/auth/auth';
import { useStore } from '../features/stores/store';
import { StorePicker } from '../features/stores/StorePicker';
import s from './Header.module.css';

// Минск — UTC+3 без перехода на летнее время
function isOpenNow(hours) {
  const m = /(\d{1,2}):(\d{2})\D+(\d{1,2}):(\d{2})/.exec(hours ?? '');
  if (!m) return null;
  const d = new Date(Date.now() + 3 * 3600_000);
  const now = d.getUTCHours() * 60 + d.getUTCMinutes();
  return now >= +m[1] * 60 + +m[2] && now < +m[3] * 60 + +m[4];
}

export function Header() {
  const { count } = useCart();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const { user } = useAuth();
  const { current } = useStore();
  const open = isOpenNow(current?.hours);

  return (
    <header className={s.header}>
      <div className={`container ${s.row}`}>
        <Link to="/" className={s.logo} aria-label="Vardiflor, на главную">
          <img className={s.brandLogo} src="/vardiflor-logo-official.png" alt="" width="48" height="48" />
          <span>VardiFlor</span>
        </Link>
        <StorePicker />
        <form className={s.search} role="search" onSubmit={e=>{e.preventDefault();navigate('/catalog?q='+encodeURIComponent(search.trim()));}}><label htmlFor="global-search" className="sr-only">Поиск цветов</label><input id="global-search" type="search" placeholder="Найти букет или цветы…" value={search} onChange={e=>setSearch(e.target.value)} /><button type="submit" aria-label="Искать">⌕</button></form>
        {current && (
          <ul className={s.info} aria-label="Режим работы и телефон магазина">
            <li>
              <span className={s.label}>{open === null ? 'Часы работы' : open ? 'Открыто сегодня' : 'Сейчас закрыто'}</span>
              <strong>
                {open !== null && <i className={`${s.dot} ${open ? s.on : ''}`} aria-hidden="true" />}
                {current.hours}
              </strong>
            </li>
            <li>
              <span className={s.label}>Телефон</span>
              <a href={`tel:${current.phone.replace(/[^+\d]/g, '')}`}><strong>{current.phone}</strong></a>
            </li>
          </ul>
        )}
        <div className={s.account}>
          {user ? (
            <Link to="/account" className={s.user} aria-label="Личный кабинет">
              <span className={s.avatar} aria-hidden="true">{user.name.trim().charAt(0).toUpperCase()}</span>
              <span className={s.userName}>{user.name.split(' ')[0]}</span>
            </Link>
          ) : (
            <Link to="/login" className="btn btn-light btn-sm">Войти</Link>
          )}
        </div>
        <Link to="/cart" className={s.cart} aria-label={`Корзина, товаров: ${count}`}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
            <path d="M5 8h14l-1.2 11H6.2L5 8Z" /><path d="M9 8a3 3 0 0 1 6 0" />
          </svg>
          {count > 0 && <span className={s.count}>{count}</span>}
        </Link>
      </div>
    </header>
  );
}
