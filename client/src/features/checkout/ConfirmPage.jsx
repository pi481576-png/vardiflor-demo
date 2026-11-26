import { Link, useLocation, useParams } from 'react-router-dom';
import { money } from '../../shared/lib/format';
import { useAuth } from '../auth/auth';
import s from './ConfirmPage.module.css';

export function ConfirmPage() {
  const { code } = useParams();
  const order = useLocation().state;
  const { user } = useAuth();

  return (
    <div className={`container section ${s.page}`}>
      <div className={s.mark} aria-hidden="true">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
      </div>
      <h1>Заказ принят</h1>
      <p className={s.code}>Номер заказа <strong>{code}</strong></p>
      {order && <p className="muted">{order.fulfillment === 'pickup' ? 'Дата самовывоза' : 'Дата доставки'}: {order.date}. Сумма {money(order.total)}. {order.paymentMethod==='erip'?'Для оплаты через ЕРИП дождитесь подтверждения и реквизитов менеджера.':order.paymentMethod==='card-on-delivery'?'Оплата картой при получении — после подтверждения менеджером.':'Оплата наличными при получении.'}</p>}
      <p className="muted">Мы позвоним, чтобы подтвердить детали. {order?.fulfillment === 'pickup' ? 'Забрать заказ можно в магазине, выбранном при оформлении. Стоимость доставки — 0 BYN.' : ''}</p>
      {!user && <p className="muted">Оформили без аккаунта? Сохраните номер заказа. После регистрации с тем же номером телефона откройте «Мои заказы» и привяжите покупку по этому номеру.</p>}
      <div className={s.actions}>
        {user && <Link to="/account" className="btn btn-dark">Следить за заказом</Link>}
        <Link to="/catalog" className="btn btn-light">Вернуться в каталог</Link>
      </div>
    </div>
  );
}
