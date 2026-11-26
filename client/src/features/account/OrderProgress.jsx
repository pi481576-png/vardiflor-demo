import s from './OrderProgress.module.css';

const STEPS = [
  ['accepted', 'Принят'],
  ['assembling', 'Собираем'],
  ['delivering', 'В пути'],
  ['delivered', 'Доставлен'],
];

export function OrderProgress({ status }) {
  if (status === 'cancelled') return <p className={s.cancelled}>Заказ отменён</p>;
  const at = STEPS.findIndex(([id]) => id === status);
  return (
    <ol className={s.steps} aria-label="Статус заказа">
      {STEPS.map(([id, label], i) => (
        <li key={id} className={i < at ? s.done : i === at ? s.now : ''} aria-current={i === at ? 'step' : undefined}>
          {label}
        </li>
      ))}
    </ol>
  );
}
