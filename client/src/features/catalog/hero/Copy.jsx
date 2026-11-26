import { Link } from 'react-router-dom';
import s from './Copy.module.css';

export function Copy({ center = false, facts = true }) {
  return (
    <div className={`${s.copy} ${center ? s.center : ''}`}>
      <h1>Цветы и букеты в Минске</h1>
      <p className={s.lead}>Флористы собирают заказ в ближайшем к вам магазине и присылают фото перед отправкой. Подготовка примерно за час, доставка курьерской службой по Минску.</p>
      <div className={s.actions}>
        <Link to="/catalog" className="btn btn-sun">Выбрать букет</Link>
        <Link to="/catalog?sort=cheap" className={`btn ${s.ghost}`}>Букеты недорого</Link>
      </div>
      {facts && (
        <ul className={s.facts}>
          <li>Сборка ориентировочно 60 минут</li>
          <li>Доставка 25 BYN</li>
        </ul>
      )}
    </div>
  );
}
