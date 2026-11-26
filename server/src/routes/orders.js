import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { quote, SLOTS, PricingError } from '../pricing.js';
import { orderSchema } from '../schemas.js';
import { findPromo } from './catalog.js';
import { requireUser } from './auth.js';
import { z } from 'zod';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function newCode() {
  const bytes = randomBytes(7);
  return 'VF-' + Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
}

// Даты считаем по Минску, независимо от часового пояса сервера.
export function minskToday(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Minsk' }).format(now);
}

export function validateDate(date, today = minskToday(), express = false) {
  const d = new Date(date + 'T00:00:00Z');
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== date) {
    throw new PricingError('Некорректная дата');
  }
  const diff = (d - new Date(today + 'T00:00:00Z')) / 86_400_000;
  if (diff < 0) throw new PricingError('Дата доставки уже прошла');
  if (diff > 60) throw new PricingError('Принимаем заказы не дальше чем на 60 дней');
  if (express && diff !== 0) throw new PricingError('Экспресс-доставка возможна только сегодня');
}

// Считаем доступность интервалов по местному времени Минска (UTC+3, без DST).
export function slotAvailable(date, slotId, now = new Date()) {
  if (slotId === 'asap') return date === minskToday(now) && (now.getUTCHours()+3)%24 < 21;
  const end = { '09-12':12, '12-15':15, '15-18':18, '18-21':21 }[slotId];
  if (end == null) return false;
  if (date !== minskToday(now)) return date > minskToday(now);
  const h = (now.getUTCHours() + 3) % 24;
  // Интервал доступен, пока его время окончания ещё не наступило.
  return h < end;
}

export function ordersRouter(db) {
  const r = Router();

  const insertOrder = db.prepare(`INSERT INTO orders
    (code, created_at, customer_name, customer_phone, recipient_name, recipient_phone, address,
     delivery_date, slot, comment, card_text, anonymous, promo, subtotal, discount, delivery, total,
     user_id, store_id, payment_method, fulfillment, offer_accepted_at, offer_version)
    VALUES (@code,@created_at,@customer_name,@customer_phone,@recipient_name,@recipient_phone,@address,
     @delivery_date,@slot,@comment,@card_text,@anonymous,@promo,@subtotal,@discount,@delivery,@total,
     @user_id,@store_id,@payment_method,@fulfillment,@offer_accepted_at,@offer_version)`);
  const insertItem = db.prepare(`INSERT INTO order_items (order_id, product_id, name, size, addons, addon_counts, addons_total, qty, unit)
    VALUES (?,?,?,?,?,?,?,?,?)`);

  const create = db.transaction((o, q, promo, userId) => {
    let code, info;
    for (let i = 0; i < 5; i++) {
      code = newCode();
      try {
        info = insertOrder.run({
          code, created_at: new Date().toISOString(),
          customer_name: o.customerName, customer_phone: o.customerPhone,
          recipient_name: o.recipientName, recipient_phone: o.recipientPhone ?? null,
          address: o.address, delivery_date: o.date, slot: o.slot,
          comment: o.comment || null, card_text: o.cardText || null,
          anonymous: o.anonymous ? 1 : 0, promo: promo?.code ?? null,
          subtotal: q.subtotal, discount: q.discount, delivery: q.delivery, total: q.total,
          user_id: userId, store_id: o.storeId, payment_method: o.paymentMethod, fulfillment: o.fulfillment,
          offer_accepted_at: new Date().toISOString(), offer_version: '2026-11-26-draft',
        });
        break;
      } catch (e) {
        if (e.code !== 'SQLITE_CONSTRAINT_UNIQUE') throw e;
      }
    }
    if (!info) throw new Error('Не удалось создать номер заказа');
    for (const l of q.lines) {
      insertItem.run(info.lastInsertRowid, l.productId, l.name, l.size, JSON.stringify(l.addons), JSON.stringify(l.addonCounts), l.addonDetails.reduce((a,b)=>a+b.sum,0), l.qty, l.unit);
    }
    return code;
  });

  r.post('/orders', (req, res) => {
    const o = orderSchema.parse(req.body);
    const slot = SLOTS.find((s) => s.id === o.slot);
    validateDate(o.date, minskToday(), !!slot.express);
    if (!slotAvailable(o.date, o.slot)) return res.status(400).json({error:'Выбранный интервал уже начался. Выберите другое время.',field:'slot'});
    const promo = findPromo(db, o.promo);
    if (o.promo && !promo) throw new PricingError('Промокод не найден');
    if (!db.prepare('SELECT 1 FROM stores WHERE id = ? AND active=1').get(o.storeId)) throw new PricingError('Выберите магазин');
    if (o.fulfillment === 'delivery' && o.address.trim().length < 5) return res.status(400).json({error:'Укажите адрес доставки',field:'address'});
    if(o.cardText?.trim() && !o.items.some(it=>it.addonCounts?.card > 0 || (!it.addonCounts && it.addons.includes('card')))) return res.status(400).json({error:'Для текста открытки сначала добавьте открытку к заказу',field:'cardText'});
    // Для авторизованных заказчиков имя и телефон берутся только из проверенной сессии.
    // Клиент не может подменить данные аккаунта через вручную изменённый запрос API.
    const customer = req.user ? {...o, customerName:req.user.name, customerPhone:req.user.phone} : o;
    const q = quote(db, customer.items, promo, !!slot.express, customer.storeId, customer.fulfillment);
    const code = create(customer, q, promo, req.user?.id ?? null);
    res.status(201).json({ code, total: q.total, delivery: q.delivery, date: o.date, slot: o.slot, paymentMethod: o.paymentMethod, fulfillment: o.fulfillment });
  });

  // Статус заказа изменяется только администратором; демонстрационная автоматика отключена.

  const listOrders = db.prepare(`SELECT o.*, s.name AS store_name FROM orders o
    LEFT JOIN stores s ON s.id = o.store_id WHERE o.user_id = ? ORDER BY o.id DESC LIMIT 100`);
  const itemsOf = db.prepare('SELECT id AS orderItemId, product_id AS productId, name, size, addons, addon_counts AS addonCounts, addons_total AS addonsTotal, qty, unit FROM order_items WHERE order_id = ?');

  const parseStoredJson = (value, fallback) => { try { const parsed = JSON.parse(value); return parsed ?? fallback; } catch { return fallback; } };

  r.get('/orders', requireUser, (req, res) => {
    const items = listOrders.all(req.user.id).map((o) => ({
      code: o.code, createdAt: o.created_at, status: o.status,
      date: o.delivery_date, slot: o.slot, address: o.address, recipientName: o.recipient_name,
      storeName: o.store_name, fulfillment: o.fulfillment || 'delivery', total: o.total, delivery: o.delivery, discount: o.discount,
      items: itemsOf.all(o.id).map((i) => ({ ...i, addons: parseStoredJson(i.addons, []), addonCounts: parseStoredJson(i.addonCounts || '{}', {}) })),
    }));
    res.json({ items });
  });

  // Гостевой заказ привязывается только при знании уникального кода заказа и совпадении телефона.
  // Одного совпадения телефона недостаточно: телефон в тестовой регистрации не верифицирован.
  r.post('/orders/claim', requireUser, (req, res) => {
    const b = z.object({code: z.string().trim().min(5).max(40)}).strict().parse(req.body);
    const digits = p => String(p || '').replace(/\D/g, '');
    const order = db.prepare('SELECT id, customer_phone, user_id FROM orders WHERE code = ? COLLATE NOCASE').get(b.code);
    if (!order || digits(order.customer_phone) !== digits(req.user.phone) || order.user_id !== null) {
      return res.status(404).json({error: 'Заказ не найден или уже привязан к аккаунту. Проверьте код и телефон.'});
    }
    const result = db.prepare('UPDATE orders SET user_id = ? WHERE id = ? AND user_id IS NULL').run(req.user.id, order.id);
    if (!result.changes) return res.status(409).json({error: 'Заказ уже привязан'});
    res.json({ok:true});
  });

  return r;
}
