import { Link } from 'react-router-dom';
import s from './Occasions.module.css';

const TINTS = [
  ['#e7eee6', '#5b8065'],
  ['#f7e9dc', '#c68e72'],
  ['#f1e9df', '#8b9e84'],
  ['#e9eddf', '#7b967b'],
  ['#e9f1de', '#6f8f5a'],
  ['#f6f0e7', '#a0926e'],
  ['#f0e8f0', '#8f6d95'],
];

// Лепесток-цветок в углу плитки, цвет берётся из --accent
function Bloom() {
  return (
    <svg className={s.bloom} viewBox="0 0 80 80" aria-hidden="true">
      {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="40" cy="22" rx="11" ry="19" transform={`rotate(${a} 40 40)`} />)}
      <circle cx="40" cy="40" r="8" className={s.core} />
    </svg>
  );
}

export function Occasions({ items }) {
  return (
    <div>
      <h2 className={s.heading}>Цветы для каждого повода</h2>
      <div className={s.grid}>
        {items.map((o, i) => {
          const [bg, accent] = TINTS[i % TINTS.length];
          return (
            <Link key={o.id} to={`/catalog?occasion=${o.id}`} className={s.tile} style={{ '--bg': bg, '--accent': accent }}>
              <Bloom />
              <span className={s.name}>{o.name}</span>
              <span className={s.go}>Смотреть <i aria-hidden="true">→</i></span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
