import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ZodError } from 'zod';
import { PricingError } from './pricing.js';
import { catalogRouter } from './routes/catalog.js';
import { ordersRouter } from './routes/orders.js';
import { authRouter, sessionMiddleware } from './routes/auth.js';
import { adminRouter } from './routes/admin.js';
import { reviewsRouter } from './routes/reviews.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(here, '..', '..', 'client', 'dist');

export function createApp(db) {
  const app = express();
  app.disable('x-powered-by');
  if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY));

  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        baseUri: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        formAction: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"], // inline styles used in React; audit before removing
        imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
        fontSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null,
      },
    },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    crossOriginEmbedderPolicy: false,
  }));
  // Requests changing personal/account/order data must originate from our web frontend.
  // Complements SameSite cookies; cross-site HTML forms cannot bypass this check.
  app.use('/api', (req, res, next) => {
    if (process.env.NODE_ENV !== 'production' || ['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const expected = process.env.PUBLIC_SITE_URL;
    const origin = req.get('origin');
    const fetchSite = req.get('sec-fetch-site');
    if (!expected || !origin || origin !== new URL(expected).origin || (fetchSite && !['same-origin', 'none'].includes(fetchSite))) {
      return res.status(403).json({ error: 'Запрос отклонён: недопустимый источник' });
    }
    next();
  });
  // Загрузка изображения через сырой binary body, без base64 и без общего повышения JSON-лимита.
  app.use('/api/admin/products/:id/photos', express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '3mb' }));
  app.use('/api/reviews/:id/photo', express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '3mb' }));
  app.use(express.json({ limit: '20kb' }));
  const uploadsDir = path.join(here, '..', 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });
  app.use('/uploads', express.static(uploadsDir, { maxAge: '1d', index: false, dotfiles: 'deny' }));

  const api = express.Router();
  api.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  const isDev = process.env.NODE_ENV !== 'production';
  api.use(rateLimit({ windowMs: 60_000, limit: isDev ? 1000 : 240, standardHeaders: 'draft-7', legacyHeaders: false }));
  api.use(sessionMiddleware(db));
  api.use('/auth', rateLimit(isDev ? { windowMs: 60_000, limit: 60 } : { windowMs: 15 * 60_000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false }));
  api.use(authRouter(db));
  api.use('/admin', adminRouter(db));
  api.use(reviewsRouter(db));
  api.use(catalogRouter(db));
  // Limit order creation and claiming, NOT GET /orders (which is polled by the account page).
  api.post('/orders', rateLimit({ windowMs: 10 * 60_000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false }));
  api.post('/orders/claim', rateLimit({ windowMs: 10 * 60_000, limit: 15, standardHeaders: 'draft-7', legacyHeaders: false }));
  api.use(ordersRouter(db));
  api.use((req, res) => res.status(404).json({ error: 'Не найдено' }));
  app.use('/api', api);

  app.get('/robots.txt', (req, res) => {
    const production = process.env.NODE_ENV === 'production';
    const base = (process.env.PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
    res.type('text/plain').send(production
      ? `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /account\nDisallow: /login\nDisallow: /register\nDisallow: /checkout\nDisallow: /cart\nDisallow: /confirm/\nDisallow: /api/\nSitemap: ${base}/sitemap.xml\n`
      : 'User-agent: *\nDisallow: /\n');
  });
  app.get('/sitemap.xml', (req, res) => {
    const site=(process.env.PUBLIC_SITE_URL||'http://localhost:3000').replace(/\/$/,'');
    const esc=(v)=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
    const slugs=db.prepare('SELECT slug FROM products WHERE hidden = 0').all();
    const urls=['/','/catalog','/about','/stores','/payment','/how-to-order',...slugs.map(p=>'/p/'+encodeURIComponent(p.slug))];
    res.type('application/xml').send('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(u=>'<url><loc>'+esc(site+u)+'</loc></url>').join('')+'</urlset>');
  });
  // No customer account, API, confirmation or admin URL should be cached by intermediaries.
  app.use(['/admin', '/account', '/confirm', '/checkout', '/cart'], (req, res, next) => {
    res.set('Cache-Control', 'no-store'); next();
  });
  if (fs.existsSync(dist)) {
    app.use(express.static(dist, { maxAge: '1h', index: false }));
    app.get('/{*splat}', (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err instanceof ZodError) {
      const issue = err.issues[0];
      return res.status(400).json({ error: issue?.message || 'Некорректные данные', field: issue?.path?.join('.') });
    }
    if (err instanceof PricingError) return res.status(400).json({ error: err.message });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Некорректный JSON' });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Слишком большой запрос' });
    console.error(err);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  });

  return app;
}
