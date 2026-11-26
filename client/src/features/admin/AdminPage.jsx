import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { api } from '../../shared/lib/api';
import { useFetch } from '../../shared/lib/useFetch';
import { Loader, Photo, money } from '../../shared/ui/exports';
import { useAuth } from '../auth/auth';
import s from './AdminPage.module.css';
import { CategoriesTab } from './CategoriesTab';
import { AddonsTab } from './AddonsTab';

const STATUS = {
  accepted: 'Принят',
  assembling: 'Собирается',
  delivering: 'В доставке',
  delivered: 'Доставлен',
  cancelled: 'Отменён',
};
// Тона статусов держим рядом с палитрой магазина: приглушённая ботва, вино для отмены
const STATUS_PILL = {
  accepted: { bg: '#eef2ea', fg: '#3d5226' },
  assembling: { bg: '#fdeee0', fg: '#8a4d1a' },
  delivering: { bg: '#ece7f4', fg: '#54357e' },
  delivered: { bg: '#e2efe2', fg: '#276b31' },
  cancelled: { bg: '#f7dcd8', fg: '#8c1d18' },
};
const CATEGORIES = [
  ['bouquets', 'Авторские букеты'], ['monobouquets', 'Монобукеты'], ['handbags', 'Букеты в сумочках'], ['care', 'Уход и кашпо'], ['roses', 'Розы'], ['peonies', 'Пионы'], ['tulips', 'Тюльпаны'],
  ['boxes', 'Цветы в коробке'], ['plants', 'Растения'], ['gifts', 'Подарки'], ['single', 'Поштучно'],
  ['orchids','Орхидеи'],['cacti','Кактусы'],['baskets','Композиции в корзинах'],['balloons','Шары'],['cards','Открытки'],
];
const SUBCATEGORIES = {
  bouquets: [['pastel','Нежные'],['bright','Яркие'],['seasonal','Сезонные']],
  monobouquets: [['rose','Из роз'],['tulip','Из тюльпанов'],['peony','Из пионов']],
  handbags: [['mixed','Смешанные'],['rose','С розами']],
  roses: [['classic','Классические'],['peony','Пионовидные'],['spray','Кустовые']],
  single: [['classic','Розы классические'],['peony','Пионы / пионовидные'],['spray','Розы кустовые'],['seasonal','Сезонные'],['chrysanthemum','Хризантемы'],['eustoma','Эустомы']],
  boxes: [['rose','С розами'],['peony','С пионами'],['mixed','Смешанные']],
  plants: [['orchids','Орхидеи'],['phalaenopsis','Фаленопсисы'],['green','Декоративно-лиственные'],['succulents','Суккуленты и флорариумы'],['flowering','Цветущие']],
  orchids: [['phalaenopsis','Фаленопсисы'],['cymbidium','Цимбидиумы'],['dendrobium','Дендробиумы']],
  gifts: [['toys','Мягкие игрушки'],['candles','Свечи'],['sweets','Сладости'],['balloons','Воздушные шары'],['vases','Вазы'],['sets','Подарочные наборы']],
  cards: [['greeting','Поздравительные'],['love','Романтические'],['universal','Универсальные']],
  care: [['planters','Кашпо и горшки'],['soil','Грунт'],['fertilizer','Удобрения']],
  baskets: [['mixed','Цветочные корзины'],['seasonal','Сезонные']],
};
const BADGE_HINTS = ['', 'Хит', 'Новинка', '-40%', 'Топ'];

/* ---------- Общая модалка: один каркас на все разделы ---------- */
function Modal({ title, subtitle, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    ref.current?.querySelector('[data-autofocus]')?.focus();
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [onClose]);
  return (
    <div className={s.overlay} onClick={onClose} role="presentation">
      <div ref={ref} className={s.modal} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <header className={s.modalHead}>
          <div>
            <h2>{title}</h2>
            {subtitle && <p className={`muted small ${s.modalSub}`}>{subtitle}</p>}
          </div>
          <button className={s.close} onClick={onClose} aria-label="Закрыть">×</button>
        </header>
        <div className={s.modalBody}>{children}</div>
      </div>
    </div>
  );
}

function ErrorNote({ children }) {
  if (!children) return null;
  return <p className="err-box">{children}</p>;
}

/* ---------- Статистика ---------- */
function Stats({ version }) {
  const res = useFetch(() => api.admin.stats(), `admin-stats-${version}`);
  if (!res.data) return null;
  const { today, users } = res.data;
  const tiles = [
    [today.orders, 'заказов сегодня'],
    [money(today.revenue), 'сумма доставленных заказов за день (не подтверждённая оплата)'],
    [users, 'покупателей'],
  ];
  return (
    <dl className={s.tiles}>
      {tiles.map(([num, label]) => (
        <div key={label} className={s.tile}>
          <dd className={s.tileNum}>{num}</dd>
          <dt className="muted small">{label}</dt>
        </div>
      ))}
    </dl>
  );
}

/* ---------- Заказы ---------- */
function OrderModal({ order, onClose, onChanged }) {
  const [status, setStatus] = useState(order.status);
  const [statusOpen, setStatusOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dirty = status !== order.status;

  const saveStatus = async () => {
    setBusy(true);
    setError('');
    try {
      await api.admin.setOrderStatus(order.code, status);
      onChanged();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const rows = [
    ['Получатель', [order.recipientName, order.address].filter(Boolean).join(', ')],
    ['Отправитель', `${order.customerName}, ${order.customerPhone}`],
    ['Дата доставки', `${order.deliveryDate}${order.slot ? `, ${order.slot}` : ''}`],
    ...(order.storeName ? [['Магазин', order.storeName]] : []),
    ...(order.promo ? [['Промокод', order.promo]] : []),
    ['Способ оплаты',({cash:'Наличные','card-on-delivery':'Карта при получении',erip:'ЕРИП после подтверждения'})[order.paymentMethod]||'Наличные'],
  ];

  return (
    <Modal title={`Заказ ${order.code}`} subtitle={new Date(order.createdAt).toLocaleString('ru-RU', { dateStyle: 'long', timeStyle: 'short' })} onClose={onClose}>
      <div className={s.orderStatusRow}>
        <span className={s.pill} style={{ background: STATUS_PILL[order.status].bg, color: STATUS_PILL[order.status].fg }}>
          {STATUS[order.status]}
        </span>
        <label className={s.inlineField}>
          <span className="muted small">Изменить статус</span>
          <span className={s.statusPicker}>
            <button type="button" className={s.statusTrigger} aria-expanded={statusOpen} aria-haspopup="listbox" onClick={() => setStatusOpen(open => !open)}>
              <span>{STATUS[status]}</span><span aria-hidden="true">⌄</span>
            </button>
            {statusOpen && <span className={s.statusOptions} role="listbox" aria-label="Статус заказа">
              {Object.entries(STATUS).map(([id,label]) => <button key={id} type="button" role="option" aria-selected={status===id} className={status===id?s.statusSelected:''} onClick={()=>{setStatus(id);setStatusOpen(false)}}>{label}</button>)}
            </span>}
          </span>
        </label>
      </div>

      <dl className={s.facts}>
        {rows.filter(([, v]) => v).map(([k, v]) => (
          <div key={k} className={s.fact}>
            <dt className="muted small">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>

      <ul className={s.orderItems}>
        {order.items.map((it, i) => (
          <li key={i} className={s.orderItem}>
            <span>{it.name} × {it.qty}</span>
            <strong>{money(it.unit * it.qty)}</strong>
            {(it.addons?.length || it.size !== 'M') && (
              <span className={`muted small ${s.addons}`}>
                {[it.size !== 'M' && `размер ${it.size}`, ...(it.addons ?? []).map((a) => typeof a === 'string' ? a : a.name)].filter(Boolean).join(', ')}
              </span>
            )}
          </li>
        ))}
      </ul>

      <div className={s.totals}>
        <span className="muted small">Товары {money(order.subtotal)}{order.discount ? ` · скидка −${money(order.discount)}` : ''}{order.delivery ? ` · доставка ${money(order.delivery)}` : ''}</span>
        <strong className={s.grand}>{money(order.total)}</strong>
      </div>

      <ErrorNote>{error}</ErrorNote>
      <div className={s.modalActions}>
        <button type="button" className="link-btn" disabled={busy} onClick={() => setStatus('cancelled')}>
          Отменить заказ
        </button>
        <div className={s.saveCluster}>
          <button type="button" className="btn btn-light btn-sm" onClick={onClose}>Закрыть</button>
          <button className="btn btn-primary btn-sm" data-autofocus="" disabled={!dirty || busy} onClick={saveStatus}>
            {dirty ? 'Сохранить статус' : 'Без изменений'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function OrdersTab({ search, version, onChanged }) {
  // Данные перечитывает родитель через version; здесь только фильтр по строке поиска
  const res = useFetch(() => api.admin.orders(), `orders-${version}`);
  const [openCode, setOpenCode] = useState(null);

  if (res.loading && !res.data) return <Loader block />;
  if (res.error && !res.data) return <p className="err-box">{res.error.message}</p>;
  const all = res.data?.items ?? [];
  const q = search.trim().toLowerCase();
  const orders = !q ? all : all.filter((o) =>
    [o.code, o.customerName, o.customerPhone, o.recipientName, o.address, o.storeName]
      .filter(Boolean).some((t) => t.toLowerCase().includes(q)));

  if (orders.length === 0) return <p className="muted">Заказов не найдено.</p>;
  return (
    <>
      <div className={s.orders}>
        {orders.map((o) => (
          <button key={o.code} type="button" className={s.orderRow} onClick={() => setOpenCode(o.code)}>
            <span className={s.rowCode}>{o.code}</span>
            <span className={s.rowWho}>
              <strong>{o.customerName}</strong>
              <span className="muted small">{new Date(o.createdAt).toLocaleDateString('ru-RU')} · {o.items.length} поз.</span>
            </span>
            <span className="muted small">{o.address}</span>
            <strong className={s.rowTotal}>{money(o.total)}</strong>
            <span className={s.pill} style={{ background: STATUS_PILL[o.status].bg, color: STATUS_PILL[o.status].fg }}>
              {STATUS[o.status]}
            </span>
          </button>
        ))}
      </div>
      {openCode && (() => {
        const order = orders.find((o) => o.code === openCode);
        return order && <OrderModal order={order} onClose={() => setOpenCode(null)} onChanged={onChanged} />;
      })()}
    </>
  );
}

/* ---------- Витрины ---------- */
function ShowcaseTab({ products, stores, onChanged }) {
  const [activeStore, setActiveStore] = useState(stores[0]?.id);
  const [draft, setDraft] = useState(null);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const store = stores.find((st) => st.id === activeStore) ?? stores[0];
  const picked = draft ?? new Set(store?.productIds ?? []);
  const dirty = draft != null;
  const q = query.trim().toLowerCase();
  const visible = products.filter((p) => !q || p.name.toLowerCase().includes(q));

  const save = async () => {
    setBusy(true);
    try { await api.admin.setStoreShowcase(store.id, [...picked]); setDraft(null); onChanged(); }
    finally { setBusy(false); }
  };

  return (
    <div>
      <div className={s.tabLead}>
        <h3>Что показывать в витрине магазина</h3>
        <p className="muted small">Первые карточки видны покупателям сразу на главной.</p>
      </div>
      <div className="chips" role="tablist" aria-label="Магазины">
        {stores.map((st) => (
          <button key={st.id} className={`chip ${st.id === store?.id ? 'on' : ''}`} onClick={() => { setActiveStore(st.id); setDraft(null); }}>
            {st.name}
          </button>
        ))}
      </div>
      <input
        className={s.search}
        placeholder="Найти букет…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="Поиск по товарам"
      />
      <div className={s.pickGrid}>
        {visible.map((p) => (
          <label key={p.id} className={`${s.pickCard} ${picked.has(p.id) ? s.picked : ''}`}>
            <input type="checkbox" checked={picked.has(p.id)} onChange={() => {
              const next = new Set(picked);
              next.has(p.id) ? next.delete(p.id) : next.add(p.id);
              setDraft(next);
            }} aria-label={`Показывать в витрине: ${p.name}`} />
            <span className={s.pickThumb}><Photo product={p} /></span>
            <span className={s.pickName}>{p.name}</span>
            <span className="muted small">{money(p.price)}</span>
          </label>
        ))}
        {visible.length === 0 && <p className="muted">Ничего не найдено.</p>}
      </div>
      <div className={s.saveRow}>
        <button className="btn btn-primary btn-sm" disabled={!dirty || busy} onClick={save}>
          Сохранить витрину{dirty ? ` (${picked.size})` : ''}
        </button>
        {dirty && <button className="link-btn" onClick={() => setDraft(null)}>Отменить правки</button>}
        {store && <span className="muted small">{store.name}{store.address ? `, ${store.address}` : ''}</span>}
      </div>
    </div>
  );
}

/* ---------- Товары: вся правка живёт в модалке ---------- */
const emptyDraft = {
  name: '', description: '', price: '', category: 'bouquets', kind: 'mixed', subcategory: 'pastel',
  badge: '', photo: '', palette: ['#e9b7c6', '#c98da0', '#5e141d'], composition: '',
};

function toDraft(p) {
  return {
    name: p.name,
    description: p.description,
    price: String(p.price / 100),
    category: p.category,
    kind: p.kind || 'mixed',
    subcategory: p.subcategory || '',
    badge: p.badge ?? '',
    photo: p.photo?.startsWith('/photos/') ? '' : (p.photo ?? ''),
    palette: p.palette ?? ['#e9b7c6', '#c98da0', '#5e141d'],
    composition: (p.composition ?? []).join(', '),
    hidden: !!p.hidden,
  };
}

function ProductModal({ product /* объект товара или null для нового */, onClose, onDone, categoryOptions, subcategoryOptions, stores=[] }) {
  const isNew = !product;
  const [draft, setDraft] = useState(product ? toDraft(product) : { ...emptyDraft, hidden: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [photos, setPhotos] = useState(product?.photos || []);
  const [storeIds,setStoreIds]=useState(()=>stores.filter(x=>x.active)[0]?.id ? [stores.find(x=>x.active).id] : []);
  const upload = async (e) => {
    const file = e.target.files?.[0]; if (!file || !product) return;
    if (file.size > 3_000_000) { setError('Фото должно быть не больше 3 МБ'); return; }
    setBusy(true); setError('');
    try { const data = await api.admin.uploadPhoto(product.id, file); setPhotos(data.photos); }
    catch (err) { setError(err.message); } finally { setBusy(false); e.target.value = ''; }
  };
  const changePhoto = async (index, remove) => {
    setBusy(true); setError('');
    try { const data = remove ? await api.admin.deletePhoto(product.id, index) : await api.admin.primaryPhoto(product.id, index); setPhotos(data.photos); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  const preview = { ...product, name: draft.name || 'Название появится здесь', photo: photos[0] || draft.photo || product?.photo || `/photos/${product?.slug ?? 'hero'}.jpg`, palette: draft.palette };
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const composition = draft.composition.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);
    try {
      if (isNew) {
        if (!storeIds.length) throw new Error('Выберите хотя бы один магазин для нового товара');
        await api.admin.createProduct({
          storeIds,
          name: draft.name.trim(),
          description: draft.description.trim(),
          price: Math.round(Number(draft.price.replace(',', '.')) * 100),
          category: draft.category,
          kind: draft.kind,
          subcategory: draft.subcategory,
          palette: draft.palette,
          badge: draft.badge.trim() || null,
          composition,
          photo: draft.photo.trim() || null,
        });
      } else {
        await api.admin.patchProduct(product.id, {
          name: draft.name.trim(),
          description: draft.description.trim(),
          category: draft.category,
          kind: draft.kind,
          subcategory: draft.subcategory,
          price: Math.round(Number(draft.price.replace(',', '.')) * 100),
          badge: draft.badge.trim() || null,
          photo: draft.photo.trim() || null,
          hidden: draft.hidden,
        });
      }
      onDone(isNew ? 'Готово — товар добавлен' : 'Изменения сохранены');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Удалить «${draft.name}»? Он исчезнет из каталога.`)) return;
    setBusy(true);
    setError('');
    try { await api.admin.deleteProduct(product.id); onDone('Товар удалён'); }
    catch (err) { setError(err.message); setBusy(false); }
  };

  return (
    <Modal
      title={isNew ? 'Новый товар' : 'Товар'}
      subtitle={isNew ? 'Выберите магазины, в которых будет продаваться товар. Фотографии можно добавить после создания.' : undefined}
      onClose={onClose}
    >
      <form id="vf-product-form" className={`${s.productForm} ${!isNew ? s.hasPreview : ''}`} onSubmit={submit}>
        {!isNew && (
          <div className={s.previewCol}>
            <div className={s.previewBox}><Photo product={{ ...preview, slug: product.slug }} eager /></div>
            <div className={s.paletteDots}>
              {draft.palette.map((c, i) => (
                <label key={i} className={s.dotWrap} title={['Основной', 'Дополнительный', 'Акцент'][i]}>
                  <input type="color" value={c} onChange={(e) => {
                    const next = [...draft.palette]; next[i] = e.target.value; set({ palette: next });
                  }} />
                  <span className={s.dot} style={{ background: c }} />
                </label>
              ))}
            </div>
            <div className={s.photoEditor}>
              <p className="muted small">Фотографии {photos.length || 1}/5. Первое фото — главное.</p>
              <div className={s.photoThumbs}>{photos.map((src, i) => (
                <div key={`${src}-${i}`} className={s.photoTile}>
                  <img src={src} alt={`Фото ${i + 1}`} />
                  {i > 0 && <button type="button" disabled={busy} onClick={() => changePhoto(i, false)}>Главное</button>}
                  {photos.length > 1 && <button type="button" disabled={busy} onClick={() => changePhoto(i, true)}>Удалить</button>}
                </div>
              ))}</div>
              {(photos.length || 1) < 5 && <label className="btn btn-light btn-sm">+ Загрузить фото<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={upload} disabled={busy} /></label>}
              <p className="muted small">JPEG, PNG, WebP — до 3 МБ. После добавления обнови страницу товара.</p>
            </div>
          </div>
        )}
        <div className={s.fieldsCol}>
          <div className="field">
            <label htmlFor="pf-name">Название</label>
            <input id="pf-name" required minLength={2} maxLength={80} value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="Например, «Облако пионов»" data-autofocus="" />
          </div>
          <div className="field">
            <label htmlFor="pf-desc">Описание</label>
            <textarea id="pf-desc" required minLength={5} maxLength={500} rows={3} value={draft.description} onChange={(e) => set({ description: e.target.value })} placeholder="Какие цветы внутри, кому подойдёт" />
          </div>
          <div className={s.fieldPair}>
            <div className="field">
              <label htmlFor="pf-price">Цена, Br</label>
              <input id="pf-price" required type="number" min="1" step="0.01" inputMode="decimal" value={draft.price} onChange={(e) => set({ price: e.target.value })} placeholder="85" />
            </div>
            <div className="field">
              <label htmlFor="pf-cat">Категория</label>
              <select id="pf-cat" value={draft.category} onChange={(e) => set({ category: e.target.value, subcategory: '' })}>
                {categoryOptions.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>
          <div className="field">
            <label htmlFor="pf-kind">Вид цветка / подкатегория</label>
            <select id="pf-kind" value={draft.kind} onChange={(e) => set({ kind: e.target.value })}>
              <option value="mixed">Смешанная композиция</option>
              <option value="rose">Розы классические</option>
              <option value="rose-peony">Розы пионовидные</option>
              <option value="rose-spray">Розы кустовые</option>
              <option value="peony">Пионы</option>
              <option value="tulip">Тюльпаны</option>
              <option value="hydrangea">Гортензии</option>
              <option value="daisy">Хризантемы / ромашковые</option>
              <option value="lily">Эустома / альстромерия</option>
              <option value="sunflower">Полевые цветы</option>
              <option value="orchid">Экзотика / орхидеи</option>
              <option value="succulent">Суккуленты</option>
              <option value="leafy">Горшечные растения</option>
              <option value="gift">Подарки</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="pf-subcategory">Подкатегория товара</label>
            <select id="pf-subcategory" value={draft.subcategory} onChange={(e) => set({ subcategory: e.target.value })}>
              <option value="">Без подкатегории</option>
              {subcategoryOptions.filter(c=>c.categoryId===draft.category).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <p className="muted small">Подразделы зависят от выбранной категории. Покупатель увидит только подходящие фильтры.</p>
          </div>
          {isNew && (
            <>
              <fieldset className="field" style={{border:'1px solid var(--line)',borderRadius:16,padding:14}}>
                <legend style={{fontWeight:700}}>В каких магазинах продавать товар?</legend>
                <p className="muted small">Новый товар появится только в выбранных витринах. После сохранения можно изменить ассортимент в разделе «Витрины».</p>
                {stores.filter(x=>x.active).map(st=><label key={st.id} style={{display:'flex',alignItems:'center',gap:8}}>
                  <input type="checkbox" checked={storeIds.includes(st.id)} onChange={e=>setStoreIds(ids=>e.target.checked?[...ids,st.id]:ids.filter(id=>id!==st.id))}/>{st.name}
                </label>)}
              </fieldset>
              <div className="field">
                <label htmlFor="pf-comp">Состав через запятую</label>
                <input id="pf-comp" value={draft.composition} onChange={(e) => set({ composition: e.target.value })} placeholder="Пион, эвкалипт, упаковка крафт" required />
              </div>
              <div className="field">
                <label>Основные цвета (для тени карточки)</label>
                <div className={s.paletteRow}>
                  {['#e9b7c6', '#c98da0', '#5e141d'].map((def, i) => (
                    <label key={i} className={s.dotWrap}>
                      <input type="color" value={draft.palette[i]} onChange={(e) => {
                        const next = [...draft.palette]; next[i] = e.target.value; set({ palette: next });
                      }} />
                      <span className={s.dot} style={{ background: draft.palette[i] }} />
                    </label>
                  ))}
                </div>
              </div>
            </>
          )}
          <div className={s.fieldPair}>
            <div className="field">
              <label htmlFor="pf-badge">Метка</label>
              <input id="pf-badge" list="badge-hints" maxLength={20} value={draft.badge} onChange={(e) => set({ badge: e.target.value })} placeholder="Хит, Новинка или пусто" />
              <datalist id="badge-hints">
                {BADGE_HINTS.filter(Boolean).map((h) => <option key={h} value={h} />)}
              </datalist>
            </div>
            <div className="field">
              <label htmlFor="pf-photo">Фото (ссылка)</label>
              <input id="pf-photo" maxLength={300} value={draft.photo} onChange={(e) => set({ photo: e.target.value })} placeholder="/photos/... или https://…" />
            </div>
          </div>
          {!isNew && (
            <label className={s.switchRow}>
              <input type="checkbox" checked={draft.hidden} onChange={(e) => set({ hidden: e.target.checked })} />
              <span className={s.switchTrack} aria-hidden="true"><span className={s.switchKnob} /></span>
              Скрыть из каталога (товар останется в прошлых заказах)
            </label>
          )}
          <ErrorNote>{error}</ErrorNote>
        </div>
      </form>

      <div className={s.modalActions}>
        {!isNew ? (
          <button type="button" className={`${s.deleteBtn}`} disabled={busy} onClick={remove}>Удалить</button>
        ) : <span />}
        <div className={s.saveCluster}>
          <button type="button" className="btn btn-light btn-sm" onClick={onClose}>Отмена</button>
          <button type="submit" form="vf-product-form" className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Сохраняем…' : 'Сохранить'}</button>
        </div>
      </div>
    </Modal>
  );
}

function ProductsTab({ products, onChanged, notify, categoryOptions, subcategoryOptions, stores }) {
  const [editingId, setEditingId] = useState(null); // число | 'new'
  const [query, setQuery] = useState('');
  const [hiddenOnly, setHiddenOnly] = useState(false);
  const q = query.trim().toLowerCase();
  const visible = products.filter((p) =>
    (!q || p.name.toLowerCase().includes(q)) && (!hiddenOnly || p.hidden));
  const editing = editingId === 'new' ? null : products.find((p) => p.id === editingId);

  return (
    <div>
      <div className={s.row}>
        <input className={s.search} placeholder="Поиск по названию…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Поиск товаров" />
        <label className={`${s.filterChip} ${hiddenOnly ? s.filterOn : ''}`}>
          <input type="checkbox" checked={hiddenOnly} onChange={(e) => setHiddenOnly(e.target.checked)} />
          Только скрытые
        </label>
        <button className="btn btn-dark btn-sm" onClick={() => setEditingId('new')}>+ Новый товар</button>
      </div>

      <div className={s.prodGrid}>
        {visible.map((p) => (
          <button key={p.id} type="button" className={`${s.prodCard} ${p.hidden ? s.dimmed : ''}`} onClick={() => setEditingId(p.id)} title={`Изменить «${p.name}»`}>
            <span className={s.prodThumb}>
              <Photo product={p} />
              {p.badge && <span className="badge">{p.badge}</span>}
              {p.hidden && <span className={`${s.miniTag} ${s.tagHidden}`}>скрыт</span>}
            </span>
            <span className={s.prodMeta}>
              <span className={s.prodName}>{p.name}</span>
              <span className={s.prodPrice}>{money(p.price)}</span>
            </span>
            <span className={s.editHint}>Изменить</span>
          </button>
        ))}
        {visible.length === 0 && <p className="muted">Ничего не найдено — попробуйте другой запрос или снимите фильтр.</p>}
      </div>

      {(editingId !== null) && (
        <ProductModal
          key={editingId}
          product={editing}
          categoryOptions={categoryOptions}
          subcategoryOptions={subcategoryOptions}
          stores={stores}
          onClose={() => setEditingId(null)}
          onDone={(msg) => { setEditingId(null); onChanged(); notify(msg); }}
        />
      )}
    </div>
  );
}

function StoresSettingsTab({stores,onChanged}){
 const [active,setActive]=useState(stores[0]?.id||'');
 const st=stores.find(x=>x.id===active)||stores[0];
 const [draft,setDraft]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const data=draft||{name:st?.name||'',address:st?.address||'',phone:st?.phone||'',hours:st?.hours||''};
 const toggleStore=async()=>{if(!window.confirm(st?.active?'Скрыть магазин с сайта? Каталог и заказы сохранятся.':'Восстановить магазин на сайте?'))return;setBusy(true);setError('');try{if(st.active)await api.admin.disableStore(st.id);else await api.admin.restoreStore(st.id);onChanged();}catch(err){setError(err.message)}finally{setBusy(false)}};
 const save=async(e)=>{e.preventDefault();setBusy(true);setError('');try{await api.admin.patchStore(st.id,data);setDraft(null);onChanged();}catch(err){setError(err.message)}finally{setBusy(false)}};
 return <div style={{display:'grid',gap:22}}>
 <h3>Настройки магазинов</h3><p className="muted">Укажи реальные адреса и контакты перед публикацией — в архиве используются демонстрационные данные.</p>
 <div className="chips">{stores.map(x=><button key={x.id} type="button" className={`chip ${x.id===st?.id?'on':''}`} onClick={()=>{setActive(x.id);setDraft(null)}}>{x.name}{x.active?'':' · скрыт'}</button>)}</div>
 {st&&<form style={{display:'grid',gap:15,maxWidth:620}} onSubmit={save}>
  {['name','address','phone','hours'].map((key)=><div className="field" key={key}><label htmlFor={'store-'+key}>{({name:'Название',address:'Адрес',phone:'Телефон',hours:'Режим работы'})[key]}</label><input id={'store-'+key} required value={data[key]} onChange={e=>setDraft({...data,[key]:e.target.value})}/></div>)}
  {error&&<p className="err-box">{error}</p>}<button className="btn btn-primary" disabled={busy||!draft}>{busy?'Сохраняем…':'Сохранить магазин'}</button>
  <button type="button" className="btn btn-light" disabled={busy} onClick={toggleStore}>{st.active?'Скрыть магазин с сайта':'Восстановить магазин'}</button>
  <p className="muted small">Скрытие не удаляет товары, витрины или историю заказов. Скрытый магазин можно восстановить здесь.</p>
 </form>}
 </div>
}

function ReviewsTab(){
 const [version,setVersion]=useState(0);const res=useFetch(()=>api.admin.reviews(),`admin-reviews-${version}`);
 const [error,setError]=useState('');const [busy,setBusy]=useState(false);
 const act=async(id,approved,remove=false)=>{setBusy(true);setError('');try{
  if(remove) await api.admin.deleteReview(id);else await api.admin.approveReview(id,approved);
  setVersion(v=>v+1);
 }catch(e){setError(e.message)}finally{setBusy(false)}};
 return <div style={{display:'grid',gap:18}}><h3>Модерация отзывов</h3>{error&&<p className="err-box">{error}</p>}
  {res.loading&&<Loader block/>}{res.error&&<p className="err-box">{res.error.message}</p>}
  {(res.data?.items||[]).map(rev=><article key={rev.id} style={{border:'1px solid var(--line)',borderRadius:15,padding:20,display:'grid',gap:12}}>
   <p><b>{rev.author}</b> · {'★'.repeat(rev.rating)} · {rev.approved?'Опубликован':'Ожидает проверки'} · {rev.productName || 'Без товара'}</p>
   <p>{rev.text}</p>{rev.photo&&<img src={rev.photo} alt="Фото к отзыву" style={{maxWidth:220,maxHeight:190,objectFit:'cover',borderRadius:10}}/>}
   <div style={{display:'flex',gap:10,flexWrap:'wrap'}}>
    {!rev.approved&&<button className="btn btn-primary btn-sm" disabled={busy} onClick={()=>act(rev.id,true)}>Опубликовать</button>}
    {!!rev.approved&&<button className="btn btn-light btn-sm" disabled={busy} onClick={()=>act(rev.id,false)}>Снять с публикации</button>}
    <button className="btn btn-light btn-sm" disabled={busy} onClick={()=>{if(window.confirm('Удалить отзыв?'))act(rev.id,false,true)}}>Удалить</button>
   </div>
  </article>)}
  {res.data?.items?.length===0&&<p className="muted">Отзывов пока нет.</p>}
 </div>
}

export function AdminPage() {
  const { user, ready } = useAuth();
  const [tab, setTab] = useState('products');
  const [dataVersion, setDataVersion] = useState(0);
  const [liveVersion, setLiveVersion] = useState(0);
  // Refresh order notifications and revenue while admin panel is open, without a page reload.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') setLiveVersion(v => v + 1);
    }, 3000);
    return () => window.clearInterval(id);
  }, []);
  const [search, setSearch] = useState('');
  const [note, setNote] = useState('');
  const bump = () => setDataVersion((v) => v + 1);
  const notify = (msg) => {
    setNote(msg);
    window.clearTimeout(notify._t);
    notify._t = window.setTimeout(() => setNote(''), 2600);
  };

  const productsRes = useFetch(() => api.admin.products(), `products-${dataVersion}`);
  const storesRes = useFetch(() => api.admin.stores(), `stores-${dataVersion}`);
  const categoriesRes = useFetch(() => api.admin.categories(), `categories-${dataVersion}`);

  useEffect(() => { setSearch(''); }, [tab]);

  if (!ready) return <div className="container section"><Loader block /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'admin') {
    return (
      <div className={`container section ${s.wrap}`}>
        <h1>Админ-панель</h1>
        <p className="muted">Доступ только для администратора магазина.</p>
      </div>
    );
  }

  const products = productsRes.data?.items ?? [];
  const stores = storesRes.data?.stores ?? [];

  return (
    <div className={`container section ${s.wrap}`}>
      <header className={s.head}>
        <h1>Админ-панель</h1>
        <span className={s.role}>{user.name}</span>
      </header>

      <Stats version={`${dataVersion}-${liveVersion}`} />

      <nav className={s.tabs} aria-label="Разделы">
        <button className={`chip ${tab === 'orders' ? 'on' : ''}`} onClick={() => setTab('orders')}>Заказы</button>
        <button className={`chip ${tab === 'showcase' ? 'on' : ''}`} onClick={() => setTab('showcase')}>Витрины</button>
        <button className={`chip ${tab === 'products' ? 'on' : ''}`} onClick={() => setTab('products')}>Товары</button>
        <button className={`chip ${tab === 'categories' ? 'on' : ''}`} onClick={() => setTab('categories')}>Категории</button>
        <button className={`chip ${tab === 'addons' ? 'on' : ''}`} onClick={() => setTab('addons')}>Дополнения</button>
        <button className={`chip ${tab === 'reviews' ? 'on' : ''}`} onClick={() => setTab('reviews')}>Отзывы</button>
        <button className={`chip ${tab === 'settings' ? 'on' : ''}`} onClick={() => setTab('settings')}>Магазины</button>
      </nav>

      <div className={s.tabBody}>
        {tab === 'orders' && (
          <>
            <input className={s.search} placeholder="Поиск: номер, имя, телефон, адрес…"
              value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Поиск по заказам" />
            <OrdersTab search={search} version={`${dataVersion}-${liveVersion}`} onChanged={bump} />
          </>
        )}
        {tab === 'showcase' && <ShowcaseTab products={products} stores={stores} onChanged={bump} />}
        {tab === 'products' && <ProductsTab products={products} onChanged={bump} notify={notify} categoryOptions={categoriesRes.data?.categories||[]} subcategoryOptions={categoriesRes.data?.subcategories||[]} stores={stores} />}
        {tab === 'categories' && <CategoriesTab onChanged={bump} />}
        {tab === 'addons' && <AddonsTab onChanged={bump} />}
        {tab === 'reviews' && <ReviewsTab />}
        {tab === 'settings' && <StoresSettingsTab stores={stores} onChanged={bump} />}
      </div>

      {note && <div className={s.toast} role="status">✓ {note}</div>}
    </div>
  );
}
