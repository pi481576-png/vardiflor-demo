// Все суммы хранятся в копейках (целые числа), чтобы не накапливать ошибки float.
// Цены считает только сервер: клиент присылает id, размер и допы, но не суммы.

export const SIZES = {
  s: { label: 'Стандарт', mult: 1 },
  m: { label: 'Большой', mult: 1.4 },
  l: { label: 'Премиум', mult: 1.9 },
};

export const ADDONS = [
  { id: 'card', name: 'Открытка', price: 300, emoji: '💌' },
  { id: 'ribbon', name: 'Лента', price: 250, emoji: '🎀' },
  { id: 'wrap-kraft', name: 'Упаковка крафт', price: 700, emoji: '🎁' },
  { id: 'wrap-premium', name: 'Упаковка премиум', price: 1200, emoji: '✨' },
  { id: 'choco', name: 'Шоколад', price: 1200, emoji: '🍫' },
  { id: 'balloons', name: 'Шары', price: 1800, emoji: '🎈' },
  { id: 'vase', name: 'Ваза', price: 2500, emoji: '🏺' },
];

export const DELIVERY = { fee: 2500, freeFrom: Number.MAX_SAFE_INTEGER, expressFee: 0 };

export const SLOTS = [
  { id: 'asap', label: 'Ближайшее доступное время (после согласования)' },
  { id: '09-12', label: '09:00 – 12:00' },
  { id: '12-15', label: '12:00 – 15:00' },
  { id: '15-18', label: '15:00 – 18:00' },
  { id: '18-21', label: '18:00 – 21:00' },
];

export const MAX_QTY = 20;
export const MAX_LINES = 30;

const roundBYN = (kop) => Math.round(kop / 100) * 100;

export function unitPrice(product, sizeId, addonIds) {
  const size = product.sized ? SIZES[sizeId] : SIZES.s;
  if (!size) throw new PricingError('Неизвестный размер');
  let price = roundBYN(product.price * size.mult);
  const selected = new Set(addonIds);
  if (selected.has('wrap-kraft') && selected.has('wrap-premium')) throw new PricingError('Выберите один тип упаковки');
  for (const id of selected) {
    const addon = ADDONS.find((a) => a.id === id);
    if (!addon) throw new PricingError('Неизвестное дополнение');
    price += addon.price;
  }
  return price;
}

export class PricingError extends Error {}

/**
 * @param items [{productId, size, qty, addons}]
 * @param promo {code, percent} | null
 * @param express доставка в течение часа
 */
export function quote(db, items, promo, express = false, storeId = null, fulfillment = 'delivery') {
  if (!['delivery','pickup'].includes(fulfillment)) throw new PricingError('Неизвестный способ получения');
  if (storeId && !db.prepare('SELECT 1 FROM stores WHERE id=? AND active=1').get(storeId)) throw new PricingError('Выбранный магазин временно недоступен');
  const find = db.prepare('SELECT * FROM products WHERE id = ?');
  const activeAddons = new Map(db.prepare('SELECT id,name,price FROM addons_catalog WHERE active=1').all().map(a => [a.id,a]));
  const lines = items.map((it) => {
    const product = find.get(it.productId);
    if (!product || product.hidden) throw new PricingError('Товар отсутствует в каталоге');
    if (storeId && !db.prepare('SELECT 1 FROM showcase WHERE store_id = ? AND product_id = ?').get(storeId, product.id)) {
      throw new PricingError(`Товара «${product.name}» нет в выбранном магазине`);
    }
    const sized = product.sized ? SIZES[it.size] : SIZES.s;
    if (!sized) throw new PricingError('Неизвестный размер');
    const baseUnit = roundBYN(product.price * sized.mult);
    const counts = it.addonCounts || Object.fromEntries([...new Set(it.addons)].map(id => [id, 1]));
    if (Object.keys(counts).some(id => !it.addons.includes(id)) || it.addons.some(id => !(id in counts))) throw new PricingError('Некорректный список дополнений');
    if ((counts['wrap-kraft'] || 0) > 0 && (counts['wrap-premium'] || 0) > 0) throw new PricingError('Выберите один тип упаковки');
    const addonDetails = Object.entries(counts).filter(([,quantity])=>quantity>0).map(([id, quantity]) => {
      const addon = activeAddons.get(id);
      if (!addon || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY) throw new PricingError('Некорректное дополнение');
      return { id, name: addon.name, qty: quantity, unit: addon.price, sum: addon.price * quantity };
    });
    const addonsSum = addonDetails.reduce((sum, addon) => sum + addon.sum, 0);
    const sum = baseUnit * it.qty + addonsSum;
    return {
      baseUnit,
      baseSum: baseUnit * it.qty,
      addonDetails,
      productId: product.id,
      name: product.name,
      size: product.sized ? it.size : 's',
      addons: addonDetails.map(a=>a.id),
      addonCounts: Object.fromEntries(addonDetails.map(a=>[a.id,a.qty])),
      qty: it.qty,
      unit: baseUnit,
      sum,
    };
  });
  const subtotal = lines.reduce((s, l) => s + l.sum, 0);
  const discount = promo ? Math.round((subtotal * promo.percent) / 100) : 0;
  const afterDiscount = subtotal - discount;
  const free = afterDiscount >= DELIVERY.freeFrom;
  const delivery = fulfillment === 'pickup' ? 0 : (free ? 0 : DELIVERY.fee) + (express ? DELIVERY.expressFee : 0);
  return { lines, subtotal, discount, delivery, total: afterDiscount + delivery, freeDelivery: free };
}
