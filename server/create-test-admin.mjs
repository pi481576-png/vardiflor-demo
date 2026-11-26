// Только для локальной разработки! Не переносите в публичный репозиторий или production.
import { randomBytes, scryptSync } from 'node:crypto';
import { openDb } from './src/db.js';

if (process.env.NODE_ENV === 'production') {
  console.error('Тестовый администратор запрещён в production.');
  process.exit(1);
}
if (process.env.ALLOW_DEMO_ADMIN !== '1') {
  console.error('Для явного создания тестового администратора задайте ALLOW_DEMO_ADMIN=1. Не используйте его на публичном сервере.');
  process.exit(1);
}
const phone = '+375290000000';
const password = 'admin123';
const salt = randomBytes(16);
const hash = `${salt.toString('hex')}:${scryptSync(password, salt, 64).toString('hex')}`;
const db = openDb();
try {
  const existing = db.prepare('SELECT id FROM users WHERE phone=?').get(phone);
  if (existing) {
    db.prepare("UPDATE users SET role='admin',name=?,password_hash=? WHERE id=?").run('Тестовый администратор', hash, existing.id);
    db.prepare('DELETE FROM sessions WHERE user_id=?').run(existing.id);
  } else {
    db.prepare("INSERT INTO users (phone,name,role,password_hash,created_at) VALUES (?,?,'admin',?,?)")
      .run(phone, 'Тестовый администратор', hash, new Date().toISOString());
  }
  console.log('ТЕСТОВЫЙ АДМИНИСТРАТОР создан. Вход: +375290000000, пароль: admin123. Удалите тестовую учётную запись и этот скрипт перед публикацией.');
} finally { db.close(); }
