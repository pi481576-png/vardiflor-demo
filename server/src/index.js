import { openDb } from './db.js';
import { createApp } from './app.js';

if (process.env.NODE_ENV === 'production') {
  const site = process.env.PUBLIC_SITE_URL;
  let parsed;
  try { parsed = new URL(site); } catch { /* invalid URL */ }
  if (!parsed || parsed.protocol !== 'https:' || parsed.hostname === 'localhost') {
    throw new Error('Для production укажите PUBLIC_SITE_URL=https://ваш-домен.by');
  }
  if (process.env.TRUST_PROXY !== '1') {
    throw new Error('Для Nginx установите TRUST_PROXY=1 (и не открывайте Node.js наружу)');
  }
}
const db = openDb();
if (process.env.NODE_ENV === 'production' && db.prepare("SELECT 1 FROM users WHERE phone = ? AND role = 'admin'").get('+375290000000')) {
  db.close();
  throw new Error('Обнаружен тестовый администратор. Удалите его перед production-запуском.');
}
const port = Number(process.env.PORT) || 3001;
const server = createApp(db).listen(port, '0.0.0.0', () => {
  console.log(`API: http://localhost:${port}`);
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => server.close(() => { db.close(); process.exit(0); }));
}
