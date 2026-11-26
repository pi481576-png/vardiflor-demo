import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { toProduct } from './catalog.js';
import { PricingError } from '../pricing.js';
import { requireAdmin } from './auth.js';

const STATUS_FLOW = ['accepted', 'assembling', 'delivering', 'delivered', 'cancelled'];

const orderPatch = z.object({
  status: z.enum(STATUS_FLOW),
}).strict();

const productPatch = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().min(5).max(500).optional(),
  category: z.string().regex(/^[a-z][a-z0-9-]{1,29}$/).optional(),
  price: z.number().int().min(100).max(1_000_000).optional(),
  kind: z.string().trim().max(20).optional(),
  subcategory: z.string().regex(/^[a-z-]{0,30}$/).optional(),
  badge: z.string().trim().max(20).nullable().optional(),
  hidden: z.boolean().optional(),
  photo: z.string().trim().max(300).nullable().optional(),
}).strict();

const productBody = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(5).max(500),
  price: z.number().int().min(100).max(1_000_000),
  category: z.string().regex(/^[a-z][a-z0-9-]{1,29}$/),
  kind: z.string().trim().max(20).default('mixed'),
  subcategory: z.string().regex(/^[a-z-]{0,30}$/).default(''),
  palette: z.array(z.string().regex(/^#[0-9a-f]{6}$/i)).length(3),
  badge: z.string().trim().max(20).nullable().default(null),
  composition: z.array(z.string().trim().min(1).max(60)).min(1).max(12),
  photo: z.string().trim().max(300).nullable().optional(),
  storeIds: z.array(z.string().min(1).max(30)).max(20).optional(),
}).strict();

const showcaseBody = z.object({
  productIds: z.array(z.number().int().positive()).max(60),
}).strict();

export function adminRouter(db) {
  const r = Router();

  r.use(requireAdmin);

  // Add-ons managed in admin; historical order prices remain stored in order_items.
  const addonInput = z.object({ name: z.string().trim().min(2).max(70), price: z.number().int().min(0).max(1000000) }).strict();
  r.get('/addons', (_req,res) => res.json({items: db.prepare('SELECT id,name,price,active,sort FROM addons_catalog ORDER BY sort,id').all()}));
  r.post('/addons', (req,res) => {
    const input=addonInput.parse(req.body);
    const id = `extra-${randomBytes(6).toString('hex')}`;
    const sort = db.prepare('SELECT COALESCE(MAX(sort),0)+1 AS n FROM addons_catalog').get().n;
    db.prepare('INSERT INTO addons_catalog(id,name,price,active,sort) VALUES (?,?,?,1,?)').run(id,input.name,input.price,sort);
    res.status(201).json({ok:true,id});
  });
  r.patch('/addons/:id', (req,res) => {
    const input=z.object({name:z.string().trim().min(2).max(70).optional(),price:z.number().int().min(0).max(1000000).optional(),active:z.boolean().optional()}).strict().parse(req.body);
    const old=db.prepare('SELECT * FROM addons_catalog WHERE id=?').get(req.params.id);
    if(!old) return res.status(404).json({error:'Дополнение не найдено'});
    const result=db.prepare('UPDATE addons_catalog SET name=?,price=?,active=? WHERE id=?').run(input.name??old.name,input.price??old.price,input.active===undefined?old.active:Number(input.active),old.id);
    res.json({ok:result.changes>0});
  });
  r.delete('/addons/:id', (req,res) => {
    const result=db.prepare('UPDATE addons_catalog SET active=0 WHERE id=?').run(req.params.id);
    if(!result.changes)return res.status(404).json({error:'Дополнение не найдено'});
    res.json({ok:true});
  });

  // Все заказы + позиции
  const parseStoredJson = (value,fallback) => { try { return JSON.parse(value) ?? fallback; } catch { return fallback; } };

  r.get('/orders', (req, res) => {
    const rows = db.prepare(`
      SELECT o.*, u.name AS user_name, u.phone AS user_phone, s.name AS store_name
      FROM orders o
      LEFT JOIN users u ON u.id = o.user_id
      LEFT JOIN stores s ON s.id = o.store_id
      ORDER BY o.id DESC LIMIT 200`).all();
    const itemsOf = db.prepare('SELECT name, size, addons, addon_counts AS addonCounts, addons_total AS addonsTotal, qty, unit FROM order_items WHERE order_id = ?');
    res.json({
      items: rows.map((o) => ({
        id: o.id, code: o.code, createdAt: o.created_at, status: o.status,
        customerName: o.customer_name, customerPhone: o.customer_phone,
        recipientName: o.recipient_name, address: o.address, deliveryDate: o.delivery_date,
        slot: o.slot, promo: o.promo, subtotal: o.subtotal, discount: o.discount,
        delivery: o.delivery, total: o.total, paymentMethod:o.payment_method, fulfillment:o.fulfillment || 'delivery', storeName: o.store_name,
        userName: o.user_name, userPhone: o.user_phone,
        items: itemsOf.all(o.id).map((i) => ({ ...i, addons: parseStoredJson(i.addons, []), addonCounts: parseStoredJson(i.addonCounts || '{}', {}) })),
      })),
    });
  });

  r.patch('/orders/:code', (req, res) => {
    const { status } = orderPatch.parse(req.body);
    const order = db.prepare('SELECT id, status FROM orders WHERE code = ?').get(req.params.code);
    if (!order) return res.status(404).json({ error: 'Заказ не найден' });
    db.prepare(`UPDATE orders SET status = ?,
      delivered_at = CASE WHEN ? = 'delivered' THEN COALESCE(delivered_at, ?) ELSE NULL END
      WHERE id = ?`).run(status,status,new Date().toISOString(),order.id);
    res.json({ ok: true, status });
  });

  // Статистика для дашборда
  r.get('/stats', (req, res) => {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Minsk' }).format(new Date());
    const todayStats = db.prepare(`SELECT
       (SELECT COUNT(*) FROM orders WHERE substr(datetime(created_at, '+3 hours'),1,10) = @today AND status != 'cancelled') AS orders,
       (SELECT COALESCE(SUM(total),0) FROM orders WHERE status='delivered'
         AND substr(datetime(COALESCE(delivered_at,created_at), '+3 hours'),1,10) = @today) AS revenue`).get({today});
    const byStatus = db.prepare('SELECT status, COUNT(*) AS n FROM orders GROUP BY status').all();
    const topProducts = db.prepare(`SELECT p.name, SUM(oi.qty) AS qty, SUM(oi.qty * oi.unit + oi.addons_total) AS revenue
      FROM order_items oi JOIN products p ON p.id = oi.product_id
      GROUP BY oi.product_id ORDER BY qty DESC LIMIT 5`).all();
    res.json({
      today: todayStats,
      byStatus,
      topProducts,
      users: db.prepare('SELECT COUNT(*) AS n FROM users').get().n,
    });
  });

  // Витрины магазинов
  r.get('/stores', (req, res) => {
    const stores = db.prepare('SELECT id, name, address, phone, hours, active FROM stores ORDER BY sort').all();
    const showcase = db.prepare('SELECT store_id, product_id FROM showcase ORDER BY sort');
    const result = stores.map((st) => ({
      ...st,
      productIds: showcase.all().filter((r) => r.store_id === st.id).map((r) => r.product_id),
    }));
    res.json({ stores: result });
  });

  r.patch('/stores/:id', (req, res) => {
    const schema=z.object({name:z.string().trim().min(2).max(80),address:z.string().trim().min(5).max(160),phone:z.string().trim().min(7).max(35),hours:z.string().trim().min(5).max(60)}).strict();
    const b=schema.parse(req.body);
    const info=db.prepare('UPDATE stores SET name=?,address=?,phone=?,hours=? WHERE id=?').run(b.name,b.address,b.phone,b.hours,req.params.id);
    if(!info.changes)return res.status(404).json({error:'Магазин не найден'});
    res.json({ok:true});
  });

  // Мягкая деактивация: товары, витрины и исторические заказы остаются в БД.
  r.delete('/stores/:id', (req,res) => {
    const info = db.prepare('UPDATE stores SET active=0 WHERE id=?').run(req.params.id);
    if (!info.changes) return res.status(404).json({error:'Магазин не найден'});
    res.json({ok:true,active:false});
  });
  r.post('/stores/:id/restore', (req,res) => {
    const info = db.prepare('UPDATE stores SET active=1 WHERE id=?').run(req.params.id);
    if (!info.changes) return res.status(404).json({error:'Магазин не найден'});
    res.json({ok:true,active:true});
  });

  r.put('/stores/:id/showcase', (req, res) => {
    const store = db.prepare('SELECT id FROM stores WHERE id = ?').get(req.params.id);
    if (!store) return res.status(404).json({ error: 'Магазин не найден' });
    const { productIds } = showcaseBody.parse(req.body);
    const valid = productIds.length === 0 || db.prepare(
      `SELECT COUNT(*) AS n FROM products WHERE id IN (${productIds.map(() => '?').join(',')})`,
    ).get(...productIds).n === productIds.length;
    if (!valid) return res.status(400).json({ error: 'Есть несуществующие товары' });
    const tx = db.transaction(() => {
      db.prepare('DELETE FROM showcase WHERE store_id = ?').run(store.id);
      const ins = db.prepare('INSERT OR IGNORE INTO showcase (store_id, product_id, sort) VALUES (?,?,?)');
      productIds.forEach((pid, i) => ins.run(store.id, pid, i));
    });
    tx();
    res.json({ ok: true });
  });

  // Справочники каталога: создание/переименование без редактирования исходников.
  const catInput = z.object({id:z.string().regex(/^[a-z][a-z0-9-]{1,29}$/),name:z.string().trim().min(2).max(70),icon:z.string().trim().max(30).default('flower')}).strict();
  const subInput = z.object({id:z.string().regex(/^[a-z][a-z0-9-]{1,29}$/),name:z.string().trim().min(2).max(70)}).strict();
  r.get('/categories', (_req,res)=>res.json({
    categories:db.prepare('SELECT id,name,icon,sort FROM categories ORDER BY sort,id').all(),
    subcategories:db.prepare('SELECT category_id AS categoryId,id,name,sort FROM subcategories ORDER BY category_id,sort,id').all(),
  }));
  r.post('/categories',(req,res)=>{
    const b=catInput.parse(req.body);
    if(db.prepare('SELECT 1 FROM categories WHERE id=?').get(b.id)) return res.status(409).json({error:'Такой код категории уже существует'});
    const sort=db.prepare('SELECT COALESCE(MAX(sort),0)+1 AS next FROM categories').get().next;
    db.prepare('INSERT INTO categories(id,name,icon,sort) VALUES (?,?,?,?)').run(b.id,b.name,b.icon,sort);
    res.status(201).json({ok:true});
  });
  r.patch('/categories/:id',(req,res)=>{
    const b=z.object({name:z.string().trim().min(2).max(70)}).strict().parse(req.body);
    const info=db.prepare('UPDATE categories SET name=? WHERE id=?').run(b.name,req.params.id);
    if(!info.changes)return res.status(404).json({error:'Категория не найдена'});
    res.json({ok:true});
  });
  r.delete('/categories/:id',(req,res)=>{
    const id=req.params.id;
    if(db.prepare('SELECT 1 FROM products WHERE category=? LIMIT 1').get(id)) return res.status(409).json({error:'Сначала перенесите товары в другую категорию'});
    const info=db.prepare('DELETE FROM categories WHERE id=?').run(id);
    if(!info.changes)return res.status(404).json({error:'Категория не найдена'});
    res.json({ok:true});
  });
  r.post('/categories/:id/subcategories',(req,res)=>{
    const cat=req.params.id;const b=subInput.parse(req.body);
    if(!db.prepare('SELECT 1 FROM categories WHERE id=?').get(cat))return res.status(404).json({error:'Категория не найдена'});
    if(db.prepare('SELECT 1 FROM subcategories WHERE category_id=? AND id=?').get(cat,b.id))return res.status(409).json({error:'Такой код подкатегории уже существует'});
    const sort=db.prepare('SELECT COALESCE(MAX(sort),0)+1 AS next FROM subcategories WHERE category_id=?').get(cat).next;
    db.prepare('INSERT INTO subcategories(category_id,id,name,sort) VALUES (?,?,?,?)').run(cat,b.id,b.name,sort);res.status(201).json({ok:true});
  });
  r.patch('/categories/:id/subcategories/:sub',(req,res)=>{
    const b=z.object({name:z.string().trim().min(2).max(70)}).strict().parse(req.body);
    const info=db.prepare('UPDATE subcategories SET name=? WHERE category_id=? AND id=?').run(b.name,req.params.id,req.params.sub);
    if(!info.changes)return res.status(404).json({error:'Подкатегория не найдена'});res.json({ok:true});
  });
  r.delete('/categories/:id/subcategories/:sub',(req,res)=>{
    const {id,sub}=req.params;
    if(db.prepare('SELECT 1 FROM products WHERE category=? AND subcategory=? LIMIT 1').get(id,sub))return res.status(409).json({error:'Перенесите товары из подраздела перед удалением'});
    const info=db.prepare('DELETE FROM subcategories WHERE category_id=? AND id=?').run(id,sub);
    if(!info.changes)return res.status(404).json({error:'Подкатегория не найдена'});res.json({ok:true});
  });

  // Товары: полный список, включая скрытые
  r.get('/products', (req, res) => {
    const rows = db.prepare('SELECT * FROM products ORDER BY id').all();
    res.json({ items: rows.map((r) => ({ ...toProduct(r), hidden: !!r.hidden })) });
  });

  r.post('/products', (req, res) => {
    const b = productBody.parse(req.body);
    if(!db.prepare('SELECT 1 FROM categories WHERE id=?').get(b.category)) return res.status(400).json({error:'Категория не найдена'});
    if(b.subcategory && !db.prepare('SELECT 1 FROM subcategories WHERE category_id=? AND id=?').get(b.category,b.subcategory))return res.status(400).json({error:'Подкатегория не найдена'});
    const slug = 'admin-' + Date.now().toString(36);
    const popularity = db.prepare('SELECT MAX(popularity) AS m FROM products').get().m ? 10 : 1;
    const info = db.prepare(`INSERT INTO products
      (slug, name, description, category, price, old_price, rating, reviews, prep_minutes, kind,
       palette, stems, badge, occasions, popularity, is_new, sized, composition, hidden, photo, subcategory)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,?,?)`).run(
      slug, b.name, b.description, b.category, b.price, null, 0, 0, 60, b.kind,
      JSON.stringify(b.palette), 1, b.badge, JSON.stringify([]), popularity, 1, 1,
      JSON.stringify(b.composition), b.photo ?? null, b.subcategory,
    );
    const row = db.prepare('SELECT * FROM products WHERE id = ?').get(info.lastInsertRowid);
    const activeStores = db.prepare('SELECT id FROM stores WHERE active=1').all()
      .filter(st=>!b.storeIds || b.storeIds.includes(st.id));
    const assign = db.prepare('INSERT OR IGNORE INTO showcase (store_id,product_id,sort) VALUES (?,?,?)');
    db.transaction(() => activeStores.forEach((st,i)=>assign.run(st.id,row.id,1000+i)))();
    res.status(201).json({ product: { ...toProduct(row), hidden: !!row.hidden }, assignedStores: activeStores.map(st=>st.id) });
  });

  r.patch('/products/:id', (req, res) => {
    const id = Number(req.params.id);
    const row = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    if (!row) return res.status(404).json({ error: 'Товар не найден' });
    const b = productPatch.parse(req.body);
    const targetCat=b.category??row.category;const targetSub=b.subcategory!==undefined?b.subcategory:row.subcategory;
    if(!db.prepare('SELECT 1 FROM categories WHERE id=?').get(targetCat))return res.status(400).json({error:'Категория не найдена'});
    if(targetSub && !db.prepare('SELECT 1 FROM subcategories WHERE category_id=? AND id=?').get(targetCat,targetSub))return res.status(400).json({error:'Подкатегория не найдена'});
    const updates = {
      name: b.name ?? row.name,
      description: b.description ?? row.description,
      category: b.category ?? row.category,
      kind: b.kind ?? row.kind,
      subcategory: b.subcategory !== undefined ? b.subcategory : row.subcategory,
      price: b.price != null ? b.price : row.price,
      badge: b.badge !== undefined ? b.badge : row.badge,
      hidden: b.hidden != null ? (b.hidden ? 1 : 0) : row.hidden,
      photo: b.photo !== undefined ? b.photo : row.photo,
    };
    db.prepare('UPDATE products SET name = ?, description = ?, category = ?, kind = ?, subcategory = ?, price = ?, badge = ?, hidden = ?, photo = ? WHERE id = ?')
      .run(updates.name, updates.description, updates.category, updates.kind, updates.subcategory, updates.price, updates.badge, updates.hidden, updates.photo, id);
    const fresh = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    res.json({ product: { ...toProduct(fresh), hidden: !!fresh.hidden } });
  });


  // Фотогалерея: максимум 5 файлов, включая исходную фотографию.
  const uploadsPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'uploads');
  fs.mkdirSync(uploadsPath, { recursive: true });
  function photoList(row) {
    try { const v = JSON.parse(row.photos || '[]'); if (Array.isArray(v) && v.length) return v; } catch {}
    return [row.photo || `/photos/${row.slug}.jpg`];
  }
  function savePhotoList(id, urls) {
    db.prepare('UPDATE products SET photos = ? WHERE id = ?').run(JSON.stringify(urls), id);
    return { photos: urls, photo: urls[0] };
  }
  r.post('/products/:id/photos', (req, res) => {
    const id = Number(req.params.id);
    const row = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    if (!row) return res.status(404).json({ error: 'Товар не найден' });
    const urls = photoList(row);
    if (urls.length >= 5) return res.status(409).json({ error: 'Максимум 5 фотографий' });
    if (!Buffer.isBuffer(req.body) || !req.body.length || req.body.length > 3_000_000) return res.status(400).json({ error: 'Загрузите JPEG, PNG или WebP размером до 3 МБ' });
    const buf = req.body;
    const jpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    const png = buf.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
    const webp = buf.subarray(0,4).toString() === 'RIFF' && buf.subarray(8,12).toString() === 'WEBP';
    const ext = jpeg ? '.jpg' : png ? '.png' : webp ? '.webp' : null;
    if (!ext) return res.status(415).json({ error: 'Недопустимый формат изображения' });
    const filename = `${id}-${randomBytes(12).toString('hex')}${ext}`;
    fs.writeFileSync(path.join(uploadsPath, filename), buf, { flag: 'wx' });
    urls.push(`/uploads/${filename}`);
    res.status(201).json(savePhotoList(id, urls));
  });
  r.patch('/products/:id/photos', (req, res) => {
    const row = db.prepare('SELECT * FROM products WHERE id = ?').get(Number(req.params.id));
    if (!row) return res.status(404).json({ error: 'Товар не найден' });
    const urls = photoList(row);
    const index = z.object({ index: z.number().int().min(0).max(4) }).parse(req.body).index;
    if (!urls[index]) return res.status(404).json({ error: 'Фото не найдено' });
    urls.unshift(urls.splice(index, 1)[0]);
    res.json(savePhotoList(row.id, urls));
  });
  r.delete('/products/:id/photos/:index', (req, res) => {
    const row = db.prepare('SELECT * FROM products WHERE id = ?').get(Number(req.params.id));
    if (!row) return res.status(404).json({ error: 'Товар не найден' });
    const urls = photoList(row);
    const index = Number(req.params.index);
    if (!Number.isInteger(index) || index < 0 || index >= urls.length) return res.status(400).json({ error: 'Неверный номер фото' });
    if (urls.length === 1) return res.status(409).json({ error: 'У товара должна быть хотя бы одна фотография' });
    urls.splice(index, 1);
    res.json(savePhotoList(row.id, urls));
  });

  r.delete('/products/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'Неверный идентификатор товара' });
    const info = db.prepare('UPDATE products SET hidden = 1 WHERE id = ?').run(id);
    if (!info.changes) return res.status(404).json({ error: 'Товар не найден' });
    // Мягкое удаление сохраняет карточку, историю заказов и отзывы.
    db.prepare('DELETE FROM showcase WHERE product_id = ?').run(id);
    res.json({ ok: true, archived: true });
  });

  return r;
}

export { STATUS_FLOW };
