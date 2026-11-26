// Суммы приходят с сервера в копейках.
const nf = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

export const money = (kop) => `${nf.format(kop / 100)} Br`;

export function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
  return many;
}

export function prepLabel(min) {
  return min <= 60 ? 'от 60 минут' : min < 180 ? `от ${min / 60} ч` : 'на завтра';
}

// Основной цвет букета: им окрашиваются тень карточки и фон под фото
export const tone = (palette) => palette?.[1] || '#9a7ed6';

export function dateISO(offsetDays = 0) {
  // Минск — UTC+3 без перехода на летнее время
  const d = new Date(Date.now() + 3 * 3600_000 + offsetDays * 86_400_000);
  return d.toISOString().slice(0, 10);
}
