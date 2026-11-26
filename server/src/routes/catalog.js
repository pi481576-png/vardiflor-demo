import { Router } from 'express';
import { z } from 'zod';
import { OCCASION_LIST } from '../db.js';
import { ADDONS, SIZES, SLOTS, DELIVERY, MAX_QTY, quote } from '../pricing.js';
import { itemsSchema } from '../schemas.js';

function safePhotos(r) {
  let entries = [];
  try { entries = JSON.parse(r.photos || '[]'); } catch { entries = []; }
  const fallback = r.photo || `/photos/${r.slug}.jpg`;
  return Array.isArray(entries) && entries.length ? entries.filter(x => typeof x === 'string').slice(0, 5) : [fallback];
}

export function toProduct(r) {
  return {
    id: r.id, slug: r.slug, name: r.name, description: r.description, category: r.category,
    price: r.price, oldPrice: r.old_price, rating: r.verified_rating ?? 0, reviews: r.verified_reviews ?? 0,
    prepMinutes: r.prep_minutes, kind: r.kind, palette: JSON.parse(r.palette), stems: r.stems,
    badge: r.badge, occasions: JSON.parse(r.occasions), isNew: !!r.is_new, sized: !!r.sized,
    composition: JSON.parse(r.composition), subcategory: r.subcategory || '',
    hidden: !!r.hidden,
    photo: safePhotos(r)[0],
    photos: safePhotos(r),
  };
}

const SORTS = {
  popular: 'popularity DESC, id',
  cheap: 'price ASC, id',
  expensive: 'price DESC, id',
  rating: '(SELECT COALESCE(AVG(sr.rating),0) FROM site_reviews sr WHERE sr.product_id=products.id AND sr.approved=1) DESC, id',
  new: 'is_new DESC, id DESC',
};

const listQuery = z.object({
  category: z.string().max(30).optional(),
  occasion: z.string().max(30).optional(),
  q: z.string().trim().max(60).optional(),
  kind: z.string().trim().max(30).optional(),
  sub: z.enum(['classic']).optional(),
  family: z.enum(['rose','peony','tulip','hydrangea','chrysanthemum','eustoma','seasonal','exotic']).optional(),
  subcategory: z.string().regex(/^[a-z-]{1,30}$/).optional(),
  sort: z.enum(Object.keys(SORTS)).default('popular'),
  min: z.coerce.number().int().min(0).optional(),
  max: z.coerce.number().int().min(0).optional(),
  isNew: z.enum(['1']).optional(),
  discount: z.enum(['1']).optional(),
  storeId: z.string().max(30).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(60),
  offset: z.coerce.number().int().min(0).default(0),
});

const quoteBody = z.object({
  items: itemsSchema,
  promo: z.string().trim().max(30).optional(),
  express: z.boolean().default(false),
  storeId: z.string().max(30).optional(),
  fulfillment: z.enum(['delivery','pickup']).default('delivery'),
});

export function findPromo(db, code) {
  if (!code) return null;
  return db.prepare('SELECT code, percent FROM promos WHERE code = ? COLLATE NOCASE AND active = 1').get(code) ?? null;
}

export function catalogRouter(db) {
  function attachReviewStats(rows) {
    if(!rows.length)return [];
    const stats = db.prepare(`SELECT product_id AS id, COUNT(*) AS n, ROUND(AVG(rating),1) AS avg
      FROM site_reviews WHERE approved=1 AND product_id IS NOT NULL GROUP BY product_id`).all();
    const map = new Map(stats.map(x=>[x.id,x]));
    return rows.map(row=>({...row,verified_reviews:map.get(row.id)?.n??0,verified_rating:map.get(row.id)?.avg??0}));
  }
  const r = Router();

  r.get('/catalog', (req, res) => {
    res.json({
      stores: db.prepare('SELECT id, name, address, phone, hours FROM stores WHERE active=1 ORDER BY sort').all(),
      categories: db.prepare('SELECT id, name, icon FROM categories ORDER BY sort').all(),
      subcategories: db.prepare('SELECT category_id AS categoryId,id,name FROM subcategories ORDER BY category_id,sort').all(),
      occasions: OCCASION_LIST,
      addons: db.prepare('SELECT id,name,price FROM addons_catalog WHERE active=1 ORDER BY sort,id').all(),
      sizes: Object.entries(SIZES).map(([id, s]) => ({ id, label: s.label, mult: s.mult })),
      slots: SLOTS,
      delivery: DELIVERY,
      maxQty: MAX_QTY,
    });
  });

  r.get('/products', (req, res) => {
    const f = listQuery.parse(req.query);
    const where = [];
    const args = {};
    if (f.storeId) {
      if (!db.prepare('SELECT 1 FROM stores WHERE id = ? AND active=1').get(f.storeId)) return res.status(404).json({ error: 'Магазин не найден' });
      where.push('id IN (SELECT product_id FROM showcase WHERE store_id = @storeId)'); args.storeId = f.storeId;
    }
    if (f.category === 'allbouquets') {
      where.push("category IN ('bouquets','monobouquets','roses','peonies','tulips','boxes','baskets','handbags')");
    } else if (f.category === 'allflowers') {
      where.push("category IN ('single','roses','peonies','tulips','plants','orchids','cacti')");
    } else if (f.category === 'orchids') {
      where.push("(category = 'orchids' OR (category = 'plants' AND kind = 'orchid'))");
    } else if (f.category) {
      where.push('category = @category'); args.category = f.category;
    }
    if (f.occasion) { where.push('occasions LIKE @occ'); args.occ = `%"${f.occasion.replace(/[^a-z]/g, '')}"%`; }
    if (f.q) {
      where.push("(name LIKE @q ESCAPE '\\' OR description LIKE @q ESCAPE '\\')");
      args.q = `%${f.q.replace(/[\\%_]/g, '\\$&')}%`;
    }
    if (f.family && f.category === 'allflowers') {
      const families = {
        rose: "kind LIKE 'rose%'", peony: "kind = 'peony'", tulip: "kind = 'tulip'",
        hydrangea: "kind = 'hydrangea'", chrysanthemum: "subcategory = 'chrysanthemum'",
        eustoma: "kind = 'lily'", seasonal: "subcategory = 'seasonal'",
        exotic: "kind IN ('orchid','exotic')",
      };
      where.push(families[f.family]);
    }
    if (f.subcategory) { where.push('subcategory = @subcategory'); args.subcategory = f.subcategory; }
    if (f.kind) {
      where.push(f.kind === 'rose' ? (f.sub === 'classic' ? "kind = 'rose'" : "kind LIKE 'rose%'") : 'kind = @kind');
      if (f.kind !== 'rose') args.kind = f.kind;
    }
    if (f.min != null) { where.push('price >= @min'); args.min = f.min * 100; }
    if (f.max != null) { where.push('price <= @max'); args.max = f.max * 100; }
    if (f.isNew) where.push('is_new = 1');
    if (f.discount) where.push('old_price > price');
    where.push('hidden = 0');
    const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const sql = `SELECT * FROM products ${whereSql} ORDER BY ${SORTS[f.sort]} LIMIT @limit OFFSET @offset`;
    const rows = db.prepare(sql).all({ ...args, limit: f.limit, offset: f.offset });
    const { total } = db.prepare(`SELECT COUNT(*) AS total FROM products ${whereSql}`).get(args);
    res.json({ items: attachReviewStats(rows).map(toProduct), total });
  });

  r.get('/stores/:id/showcase', (req, res) => {
    const store = db.prepare('SELECT id, name, address, phone, hours FROM stores WHERE id = ? AND active=1').get(req.params.id);
    if (!store) return res.status(404).json({ error: 'Магазин не найден' });
    // Витрина магазина + общий каталог (поштучные цветы) — он есть в каждой витрине
    const rows = db.prepare(`SELECT p.* FROM showcase s
      JOIN products p ON p.id = s.product_id
      WHERE s.store_id = ?
      ORDER BY CASE WHEN p.category = 'single' THEN 1 ELSE 0 END, s.sort`).all(req.params.id);
    res.json({ store, items: attachReviewStats(rows).map(toProduct) });
  });

  r.get('/products/:slug', (req, res) => {
    const row = db.prepare('SELECT * FROM products WHERE slug = ?').get(req.params.slug);
    if (!row) return res.status(404).json({ error: 'Товар не найден' });
    const reviews = db.prepare(`SELECT id,author,rating,text,photo,created_at AS date
      FROM site_reviews WHERE product_id=? AND approved=1 ORDER BY id DESC LIMIT 100`).all(row.id);
    const related = db.prepare(
      'SELECT * FROM products WHERE category = ? AND id != ? ORDER BY popularity DESC LIMIT 8',
    ).all(row.category, row.id);
    res.json({ product: toProduct(attachReviewStats([row])[0]), reviews, related: attachReviewStats(related).map(toProduct) });
  });

  r.post('/quote', (req, res) => {
    const body = quoteBody.parse(req.body);
    const promo = findPromo(db, body.promo);
    const result = quote(db, body.items, promo, body.express, body.storeId, body.fulfillment);
    res.json({ ...result, promo: promo ? { code: promo.code, percent: promo.percent } : null, promoInvalid: !!body.promo && !promo });
  });

  return r;
}
