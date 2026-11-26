import { Link, useLocation } from 'react-router-dom';
import s from './NotFoundPage.module.css';

// Страница 404: не «ошибка», а повод показать ещё один букет
export function NotFoundPage() {
  const { pathname } = useLocation();
  return (
    <div className={`container ${s.wrap}`}>
      <svg className={s.flower} viewBox="0 0 400 480" fill="none" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="Увядший букет — страницы не найдено">
        <g className={s.stem}>
          <path d="M200 420C200 340 200 260 200 190" />
          <path d="M198 420C176 360 140 320 116 280" />
          <path d="M202 420C228 360 264 320 288 280" />
        </g>
        <g className={s.head}>
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} className={s.petal} cx="200" cy="120" rx="26" ry="44" transform={`rotate(${a} 200 170)`} />
          ))}
          <circle className={s.core} cx="200" cy="170" r="16" />
        </g>
        <g className={s.vase}>
          <path d="M170 400h60l-5 12c22 9 34 34 26 60h-100c-9-26 3-51 25-60Z" transform="translate(0,8)" />
        </g>
      </svg>
      <p className={s.code}>404</p>
      <h1 className={s.title}>
        {pathname.startsWith('/store/')
          ? 'Такого магазина у нас нет'
          : 'Такой страницы у нас не растёт'}
      </h1>
      <p className={`muted ${s.sub}`}>
        Может, её сорвали по ошибке. Зато остальные — прямо здесь.
      </p>
      <div className={s.actions}>
        <Link to="/" className="btn btn-primary">На главную</Link>
        <Link to="/catalog" className="btn btn-dark">В каталог</Link>
      </div>
    </div>
  );
}
