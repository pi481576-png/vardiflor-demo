import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../shared/lib/api';
import { useFetch } from '../../shared/lib/useFetch';
import { Photo } from '../../shared/ui/Photo';
import { Loader } from '../../shared/ui/Loader';
import { FulfillmentSelect } from '../../shared/ui/FulfillmentSelect';
import { money } from '../../shared/lib/format';
import { useCart } from './cart';
import { toApiItems } from './toApiItems';
import { useCatalog } from '../catalog/catalogContext';
import { useStore } from '../stores/store';
import s from './CartPage.module.css';

export function CartPage() {
  const { items, update, updateAddons, updateAddonCount, remove, offerAccepted, setOfferAccepted } = useCart();
  const { addons } = useCatalog();
  const { current } = useStore();
  const [promoInput, setPromoInput] = useState('');
  const [promo, setPromo] = useState('');
  const [fulfillment, setFulfillment] = useState('delivery');
  const key = JSON.stringify([toApiItems(items), promo, current?.id, fulfillment]);
  // Суммы считает сервер, клиент их только показывает
  const q = useFetch(
    () => (items.length ? api.quote({ items: toApiItems(items), promo: promo || undefined, storeId: current?.id, fulfillment }) : Promise.resolve(null)),
    key,
  );

  if (items.length === 0) {
    return (
      <div className={`container section ${s.empty}`}>
        <h1>В корзине пусто</h1>
        <p className="muted">Выберите букет в каталоге, и он появится здесь.</p>
        <Link to="/catalog" className="btn btn-primary">Открыть каталог</Link>
      </div>
    );
  }

  const quote = q.data;
  const addonName = (id) => addons.find((a) => a.id === id)?.name ?? id;

  return (
    <div className="container section">
      <h1 className={s.title}>Корзина</h1>
      <div className={s.grid}>
        <div>
          <ul className={s.list}>
            {items.map((it, i) => (
              <li key={`${it.product.id}-${it.size}-${it.addons.join()}-${i}`} className={s.row}>
                <Link to={`/p/${it.product.slug}`} className={s.art} aria-label={it.product.name}>
                  <Photo product={it.product} />
                </Link>
                <div className={s.info}>
                  <Link to={`/p/${it.product.slug}`} className={s.name}>{it.product.name}</Link>
                  <details className={s.addonEditor}>
                    <summary><span className={s.addonTrigger}><span className={s.addonIcon}>✧</span><span>Дополнения <small>{it.addons.length > 0 ? `${it.addons.length} выбрано` : 'Добавить к заказу'}</small></span></span><span className={s.chevron}>⌄</span></summary>
                    <div className={s.addonOptions}>{addons.map(a => <div className={s.addonChoice} key={a.id}>
                      <label><input type="checkbox" checked={it.addons.includes(a.id)} onChange={(e) => {
                        const next = e.target.checked
                          ? [...it.addons.filter(x => !a.id.startsWith('wrap-') || !x.startsWith('wrap-')),a.id]
                          : it.addons.filter(x => x!==a.id);
                        updateAddons(i,next);
                      }} /> <span>{a.name}<small>{money(a.price)} за шт.</small></span></label>
                      {it.addons.includes(a.id) && <div className={s.addonQty} role="group" aria-label={`Количество: ${a.name}`}>
                        <button type="button" aria-label={`Меньше: ${a.name}`} disabled={(it.addonCounts?.[a.id] || 1) <= 1} onClick={()=>updateAddonCount(i,a.id,(it.addonCounts?.[a.id]||1)-1)}>−</button>
                        <output>{it.addonCounts?.[a.id] || 1}</output>
                        <button type="button" aria-label={`Больше: ${a.name}`} disabled={(it.addonCounts?.[a.id] || 1) >= 20} onClick={()=>updateAddonCount(i,a.id,(it.addonCounts?.[a.id]||1)+1)}>+</button>
                      </div>}
                    </div>)}</div>
                  </details>
                  <div className={s.rowFoot}>
                    <div className={s.qty} role="group" aria-label={`Количество: ${it.product.name}`}>
                      <button aria-label="Меньше" onClick={() => update(i, it.qty - 1)} disabled={it.qty <= 1}>−</button>
                      <span aria-live="polite">{it.qty}</span>
                      <button aria-label="Больше" onClick={() => update(i, it.qty + 1)} disabled={it.qty >= 20}>+</button>
                    </div>
                    <button className="link-btn" onClick={() => remove(i)}>Удалить</button>
                  </div>
                </div>
                <div className={s.priceBreakdown}>
                  {quote?.lines[i] ? <>
                    <div><span>{it.product.name} × {it.qty}</span><b>{money(quote.lines[i].baseSum)}</b></div>
                    {quote.lines[i].addonDetails?.map(a=><div key={a.id} className={s.extraPrice}><span>{a.name} × {a.qty}</span><b>+{money(a.sum)}</b></div>)}
                    <div className={s.lineTotal}><span>Итого за позицию</span><strong>{money(quote.lines[i].sum)}</strong></div>
                  </>:<span className={s.ghost}>Считаем цену…</span>}
                </div>
              </li>
            ))}
          </ul>
          <Link to="/catalog" className="link-btn">Добавить ещё цветы ↗</Link>
        </div>

        <aside className={s.checkout} aria-label="Итого к оплате">
          <h2 className={s.checkoutTitle}>Итого</h2>
          {q.error && <p className="err-box">{q.error.message}</p>}
          <div className={s.checkoutBody}>
            <label className={s.fulfillmentLabel} htmlFor="cart-fulfillment">Способ получения</label>
            <FulfillmentSelect id="cart-fulfillment" value={fulfillment} onChange={setFulfillment} />
            {q.loading && <Loader inline />}
            {quote && (
              <dl className={s.totals}>
                <div><dt>Товары</dt><dd>{money(quote.subtotal)}</dd></div>
                {quote.discount > 0 && <div className={s.sale}><dt>Скидка {quote.promo?.percent}%</dt><dd>−{money(quote.discount)}</dd></div>}
                <div><dt>{fulfillment === 'pickup' ? 'Самовывоз' : 'Доставка'}</dt><dd>{quote.delivery ? money(quote.delivery) : '0 BYN'}</dd></div>
                <div className={s.total}><dt>К оплате</dt><dd>{money(quote.total)}</dd></div>
              </dl>
            )}
            {!quote && !q.loading && !q.error && items.length > 0 && (
              <p className={`muted small ${s.counting}`}>Считаем стоимость…</p>
            )}
            <form className={s.promo} onSubmit={(e) => { e.preventDefault(); setPromo(promoInput.trim()); }}>
              <label className="sr-only" htmlFor="promo">Промокод</label>
              <input id="promo" value={promoInput} onChange={(e) => setPromoInput(e.target.value)} placeholder="Промокод" maxLength={30} />
              <button className="btn btn-sun btn-sm">Применить</button>
            </form>
            {quote?.promoInvalid && <p className={s.bad}>Такого промокода нет. Проверьте написание.</p>}
          </div>
          <label className={s.offerConsent}>
            <input type="checkbox" checked={offerAccepted} onChange={e=>setOfferAccepted(e.target.checked)} />
            <span>Я прочитал(а) <Link to="/public-offer" target="_blank" rel="noopener noreferrer" onClick={e=>e.stopPropagation()}>Договор публичной оферты</Link> и согласен(на) с его условиями.</span>
          </label>
          {q.error ? <p className="err-box">Измените состав заказа или выберите магазин, где доступны эти товары.</p> : offerAccepted ? <Link to="/checkout" state={{ promo, fulfillment }} className={`btn btn-primary block ${s.cta}`}>Оформить заказ</Link> : <button type="button" className={`btn btn-primary block ${s.cta}`} disabled title="Подтвердите согласие с публичной офертой">Сначала примите условия оферты</button>}
        </aside>
      </div>
    </div>
  );
}
