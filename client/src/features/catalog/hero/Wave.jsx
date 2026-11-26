import s from './Wave.module.css';

// Волнистый переход из фона героя в белый цвет следующей секции
export function Wave() {
  return (
    <svg className={s.wave} viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 90V46C180 8 360 6 560 36S980 84 1180 56C1290 40 1370 24 1440 30V90Z" fill="#fff" />
    </svg>
  );
}
