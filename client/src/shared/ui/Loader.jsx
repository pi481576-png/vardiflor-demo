import s from './Loader.module.css';

// Лоадер на все состояния загрузки: цветок раскрывается и вращается.
// size='inline' — для кнопок, block — для секций с центрированием.
export function Loader({ block = false, label }) {
  return (
    <span className={`${s.wrap} ${block ? s.block : s.inline}`} role="status" aria-live="polite">
      <svg className={s.bloom} viewBox="0 0 48 48" width="34" height="34" aria-hidden="true">
        {[0, 60, 120, 180, 240, 300].map((a) => (
          <ellipse key={a} className={s.petal} cx="24" cy="13" rx="6.5" ry="11" transform={`rotate(${a} 24 24)`} />
        ))}
        <circle className={s.core} cx="24" cy="24" r="5.5" />
      </svg>
      {label && <span className={s.label}>{label}</span>}
      <span className="sr-only">{label || 'Загружаем'}</span>
    </span>
  );
}
