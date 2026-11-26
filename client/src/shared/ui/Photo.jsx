import { useState } from 'react';
import { tone } from '../lib/format';
import s from './Photo.module.css';

// Фото букета заполняет родителя. Если файла нет, остаётся заливка цвета букета.
export function Photo({ product, eager = false }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={s.photo} style={{ background: `color-mix(in srgb, ${tone(product.palette)} 35%, #fff)` }}>
      {!failed && (
        <img
          src={product.photo}
          alt={product.name}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}
