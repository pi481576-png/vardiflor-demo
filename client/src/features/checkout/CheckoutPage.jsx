import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../../shared/lib/api';
import { useFetch } from '../../shared/lib/useFetch';
import { Field } from '../../shared/ui/Field';
import { FulfillmentSelect } from '../../shared/ui/FulfillmentSelect';
import { dateISO, money } from '../../shared/lib/format';
import { useCart } from '../cart/cart';
import { toApiItems } from '../cart/toApiItems';
import { useAuth } from '../auth/auth';
import { useStore } from '../stores/store';
import { useCatalog } from '../catalog/catalogContext';
import s from './CheckoutPage.module.css';

export function CheckoutPage() {
  const { items, clear, offerAccepted, setOfferAccepted } = useCart();
  const nav = useNavigate();
  const locationState = useLocation().state;
  const promo = locationState?.promo || '';
  const { slots } = useCatalog();
  const { user } = useAuth();
  const { stores, current } = useStore();
  const [form, setForm] = useState({
    customerName: user?.name ?? '', customerPhone: user?.phone ?? '+375', recipientName: '', recipientPhone: '+375',
    address: '', date: dateISO(), slot: '', comment: '', cardText: '', anonymous: false, storeId: '', paymentMethod: 'cash', fulfillment: locationState?.fulfillment === 'pickup' ? 'pickup' : 'delivery',
  });
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(timer); }, []);
  useEffect(() => {
    if (user) setForm(f => ({...f, customerName: user.name, customerPhone: user.phone}));
  }, [user?.id, user?.name, user?.phone]);
  const localNow = new Date(now + 3 * 3600_000);
  const localToday = localNow.toISOString().slice(0,10);
  const currentHour = localNow.getUTCHours();
  const currentMinute = localNow.getUTCMinutes();
  const slotAvailable = (value) => {
    if (value === 'asap') return form.date === localToday && currentHour < 21;
    if (form.date > localToday) return true;
    if (form.date < localToday) return false;
    const end = {'09-12':12,'12-15':15,'15-18':18,'18-21':21}[value];
    if (end == null) return false;
    return currentHour < end;
  };
  const storeId = form.storeId || current?.id || '';
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const slot = slots.find((x) => x.id === form.slot);
  const q = useFetch(
    () => (items.length ? api.quote({ items: toApiItems(items), promo: promo || undefined, express: !!slot?.express, storeId, fulfillment: form.fulfillment }) : Promise.resolve(null)),
    JSON.stringify([toApiItems(items), promo, !!slot?.express, storeId, form.fulfillment]),
  );

  if (items.length === 0) {
    return (
      <div className={`container section ${s.empty}`}>
        <h1>В корзине пусто</h1>
        <Link to="/catalog" className="btn btn-primary">Открыть каталог</Link>
      </div>
    );
  }

  const set = (name) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [name]: value, ...(name === 'date' ? {slot:''} : {}) }));
    if (error?.field === name) setError(null);
  };
  const fe = (name) => (error?.field === name ? error.message : null);

  const submit = async (e) => {
    e.preventDefault();
    if (!offerAccepted) { setError({field:'offer',message:'Для оформления заказа подтвердите согласие с публичной офертой.'}); return; }
    setBusy(true);
    setError(null);
    try {
      const body = { ...form, cardText: items.some(it=>it.addons.includes('card')) ? form.cardText : '', storeId, items: toApiItems(items), promo: promo || undefined, offerAccepted };
      if (!body.recipientPhone || body.recipientPhone.trim() === '+375') delete body.recipientPhone;
      const res = await api.order(body);
      clear();
      nav(`/confirm/${res.code}`, { state: res, replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const quote = q.data;
  const hasCard = items.some(it => (it.addonCounts?.card || (it.addons.includes('card') ? 1 : 0)) > 0);
  const general = error && !error.field ? error.message : null;

  return (
    <div className="container section">
      <h1 className={s.title}>Оформление заказа</h1>
      <form className={s.grid} onSubmit={submit} noValidate>
        <div className={s.form}>
          <fieldset>
            <legend>Кто заказывает</legend>
            <Field id="customerName" label="Ваше имя" error={fe('customerName')}>
              <input id="customerName" readOnly={!!user} value={form.customerName} onChange={set('customerName')} autoComplete="name" aria-invalid={!!fe('customerName')} />
            </Field>
            <Field id="customerPhone" label="Ваш телефон" error={fe('customerPhone')}>
              <input id="customerPhone" type="tel" readOnly={!!user} value={form.customerPhone} onChange={set('customerPhone')} autoComplete="tel" placeholder="+375 29 000-00-00" aria-invalid={!!fe('customerPhone')} />
            </Field>
            {user && <p className="muted small">Имя и телефон берутся из вашего профиля. Изменение этих данных в заказе недоступно.</p>}
            {!user && (
              <p className="muted small">
                <Link to="/login" state={{ from: '/checkout' }} className={s.inline}>Войдите</Link>, и заказ появится в истории со статусом.
              </p>
            )}
          </fieldset>

          <fieldset>
            <legend>Кому и куда</legend>
            <Field id="recipientName" label="Имя получателя" error={fe('recipientName')}>
              <input id="recipientName" value={form.recipientName} onChange={set('recipientName')} aria-invalid={!!fe('recipientName')} />
            </Field>
            <Field id="recipientPhone" label="Телефон получателя (необязательно)" error={fe('recipientPhone')}>
              <input id="recipientPhone" type="tel" value={form.recipientPhone} onChange={set('recipientPhone')} aria-invalid={!!fe('recipientPhone')} />
            </Field>
            <Field id="fulfillment" label="Как получить заказ?">
              <FulfillmentSelect id="fulfillment" value={form.fulfillment} onChange={v=>setForm(f=>({...f,fulfillment:v}))} />
            </Field>
            {form.fulfillment === 'delivery' && <Field id="address" label="Адрес доставки" error={fe('address')}>
              <input id="address" value={form.address} onChange={set('address')} autoComplete="street-address" placeholder="Улица, дом, квартира" aria-invalid={!!fe('address')} />
            </Field>}
            <Field id="storeId" label={form.fulfillment === 'pickup' ? 'Магазин самовывоза' : 'Магазин, где соберут заказ'} error={fe('storeId')}>
              <select id="storeId" value={storeId} onChange={set('storeId')} aria-invalid={!!fe('storeId')}>
                {stores.filter((st) => st.id === current?.id).map((st) => <option key={st.id} value={st.id}>{st.name}, {st.address}</option>)}
              </select>
            </Field>
            {form.fulfillment === 'pickup' && <p className="muted small">Заказ заберёте в выбранном магазине: {current?.name}, {current?.address}. Переключить магазин можно в шапке сайта.</p>}
          </fieldset>

          <fieldset>
            <legend>{form.fulfillment === 'pickup' ? 'Когда забрать' : 'Когда привезти'}</legend>
            <div className={s.two}>
              <Field id="date" label="Дата" error={fe('date')}>
                <input id="date" type="date" value={form.date} min={dateISO()} max={dateISO(60)} onChange={set('date')} aria-invalid={!!fe('date')} />
              </Field>
              <Field id="slot" label="Время" error={fe('slot')}>
                <select id="slot" value={form.slot} onChange={set('slot')} aria-invalid={!!fe('slot')}>
                  <option value="">Выберите время</option>
                  {slots.map((x) => <option key={x.id} value={x.id} disabled={!slotAvailable(x.id)}>{x.label}{slotAvailable(x.id)?'':' — время прошло'}</option>)}
                </select>
              </Field>
            </div>
          </fieldset>

          <fieldset>
            <legend>Способ оплаты</legend>
            <Field id="paymentMethod" label="Как удобно оплатить?">
              <select id="paymentMethod" value={form.paymentMethod} onChange={set('paymentMethod')}>
                <option value="cash">Наличными при получении</option>
                <option value="card-on-delivery">Картой при получении (при подтверждении доступности)</option>
                <option value="erip">ЕРИП — после подтверждения менеджером</option>
              </select>
            </Field>
            {form.paymentMethod==='erip'&&<p className="muted small">После подтверждения заказа менеджер сообщит действительные реквизиты VardiFlor и порядок оплаты через ЕРИП. До получения реквизитов не переводите деньги.</p>}
          </fieldset>
          <fieldset>
            <legend>Открытка и комментарий</legend>
            {hasCard ? <Field id="cardText" label="Текст открытки" error={fe('cardText')}>
              <textarea id="cardText" rows="3" maxLength={300} value={form.cardText} onChange={set('cardText')} placeholder="Напишите поздравление для получателя…" />
            </Field> : <p className="muted small">Открытка не выбрана. При желании добавьте её в корзине — тогда здесь появится поле для поздравления.</p>}
            <label className={s.check}>
              <input type="checkbox" checked={form.anonymous} onChange={set('anonymous')} /> Не говорить, от кого
            </label>
            <Field id="comment" label="Комментарий курьеру" error={fe('comment')}>
              <textarea id="comment" rows="2" maxLength={300} value={form.comment} onChange={set('comment')} />
            </Field>
          </fieldset>
        </div>

        <aside className={s.summary}>
          <h2>Ваш заказ</h2>
          {quote && (
            <dl>
              {quote.lines.map((l, i) => <div className={s.summaryItem} key={i}>
                <div><dt>{l.name} × {l.qty}</dt><dd>{money(l.baseSum)}</dd></div>
                {l.addonDetails?.map(a=><div className={s.summaryAddon} key={a.id}><dt>+ {a.name} × {a.qty}</dt><dd>{money(a.sum)}</dd></div>)}
                <div className={s.summaryLine}><dt>Итого</dt><dd>{money(l.sum)}</dd></div>
              </div>)}
              {quote.discount > 0 && <div><dt>Скидка</dt><dd>−{money(quote.discount)}</dd></div>}
              <div><dt>{form.fulfillment === 'pickup' ? 'Самовывоз' : 'Доставка'}</dt><dd>{quote.delivery ? money(quote.delivery) : '0 BYN'}</dd></div>
              <div className={s.total}><dt>К оплате</dt><dd>{money(quote.total)}</dd></div>
            </dl>
          )}
          <p className={s.note}>Подготовка заказа — ориентировочно 60 минут после подтверждения. {form.fulfillment === 'pickup' ? 'Самовывоз бесплатный, только из выбранного магазина.' : 'Доставка по Минску — 25 BYN службой Яндекс Доставка. Время прибытия зависит от загруженности курьеров и дорожной ситуации.'} Способ оплаты уточняется при подтверждении заказа.</p>
          <label className={s.offerConsent}>
            <input type="checkbox" checked={offerAccepted} onChange={e=>{setOfferAccepted(e.target.checked);setError(null);}} />
            <span>Я прочитал(а) <Link to="/public-offer" target="_blank" rel="noopener noreferrer" onClick={e=>e.stopPropagation()}>Договор публичной оферты</Link> и согласен(на) с его условиями.</span>
          </label>
          {fe('offer') && <p className="err-box" role="alert">{fe('offer')}</p>}
          {general && <p className="err-box" role="alert">{general}</p>}
          {q.error && <p className="err-box">{q.error.message}</p>}
          <button className="btn btn-primary block" disabled={busy || !offerAccepted}>{busy ? 'Отправляем…' : 'Подтвердить заказ'}</button>
        </aside>
      </form>
    </div>
  );
}
