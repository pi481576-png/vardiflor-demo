import s from './Petals.module.css';

const COLORS = ['#e8c9c5', '#a24450', '#fdf5f6', '#d99a95'];
// Фиксированный набор лепестков: положение, размер и задержка заданы заранее, чтобы рендер был стабильным
const PETALS = Array.from({ length: 24 }, (_, i) => ({
  left: (i * 29 + 7) % 100,
  size: 14 + ((i * 7) % 16),
  delay: -((i * 1.1) % 14),
  dur: 11 + ((i * 5) % 8),
  sway: 20 + ((i * 11) % 40),
  color: COLORS[i % COLORS.length],
}));

export function Petals() {
  return (
    <div className={s.petals} aria-hidden="true">
      {PETALS.map((p, i) => (
        <i
          key={i}
          style={{
            left: `${p.left}%`, width: p.size, height: p.size * 1.3, background: p.color,
            animationDuration: `${p.dur}s`, animationDelay: `${p.delay}s`, '--sway': `${p.sway}px`,
          }}
        />
      ))}
    </div>
  );
}
