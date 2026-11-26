import { Router } from 'express';
import { z } from 'zod';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);
const COOKIE = 'vf_session';
const SESSION_DAYS = 30;
const SECURE = process.env.NODE_ENV === 'production';

async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, 64);
  return `${salt.toString('hex')}:${key.toString('hex')}`;
}

async function verifyPassword(password, stored) {
  const [saltHex, keyHex] = stored.split(':');
  const key = await scryptAsync(password, Buffer.from(saltHex, 'hex'), 64);
  const expected = Buffer.from(keyHex, 'hex');
  return key.length === expected.length && timingSafeEqual(key, expected);
}

// Хеш для сравнения, когда пользователя нет: время ответа не выдаёт, зарегистрирован ли телефон.
const DUMMY_HASH = `${'00'.repeat(16)}:${'00'.repeat(64)}`;

const sha = (s) => createHash('sha256').update(s).digest('hex');

// Сравниваем нормализованный телефон: убираем всё, кроме цифр и + (как его ни напечатали)
const phoneKey = (p) => p.replace(/[^\d+]/g, '');

function readCookie(req, name) {
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

function setSession(res, token) {
  res.cookie(COOKIE, token, {
    httpOnly: true, sameSite: 'lax', secure: SECURE, path: '/api', maxAge: SESSION_DAYS * 86_400_000,
  });
}

const publicUser = (u) => ({ id: u.id, phone: u.phone, name: u.name, role: u.role ?? 'user' });

/** Подставляет req.user, если есть действующая сессия. Не требует входа. */
export function sessionMiddleware(db) {
  const find = db.prepare(`SELECT u.id, u.phone, u.name, u.role FROM sessions s
    JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?`);
  return (req, res, next) => {
    const token = readCookie(req, COOKIE);
    req.user = token ? find.get(sha(token), Date.now()) ?? null : null;
    next();
  };
}

export function requireUser(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Войдите в аккаунт' });
  next();
}

/** Только для админов. */
export function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Войдите в аккаунт' });
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Доступ только для администратора' });
  next();
}

const phoneField = z.string().trim().regex(/^\+?[0-9\s\-()]{7,20}$/, 'Проверьте номер телефона').max(24);
const password = z.string().min(process.env.NODE_ENV === 'production' ? 12 : 8, process.env.NODE_ENV === 'production' ? 'Пароль не короче 12 символов' : 'Пароль не короче 8 символов').max(100);
const registerBody = z.object({
  name: z.string().trim().min(2, 'Укажите имя').max(60),
  phone: phoneField,
  password,
}).strict();
const loginBody = z.object({ phone: phoneField, password: z.string().min(1, 'Введите пароль').max(100) }).strict();

export function authRouter(db) {
  const r = Router();
  const insertUser = db.prepare('INSERT INTO users (phone, name, role, password_hash, created_at) VALUES (?,?,?,?,?)');
  const insertSession = db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?,?,?)');
  const deleteSession = db.prepare('DELETE FROM sessions WHERE token_hash = ?');
  const byPhone = db.prepare('SELECT * FROM users WHERE phone = ? COLLATE NOCASE');

  function startSession(res, userId) {
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
    const token = randomBytes(32).toString('base64url');
    insertSession.run(sha(token), userId, Date.now() + SESSION_DAYS * 86_400_000);
    setSession(res, token);
  }

  r.post('/auth/register', async (req, res) => {
    const b = registerBody.parse(req.body);
    const norm = phoneKey(b.phone);
    if (byPhone.get(norm)) return res.status(409).json({ error: 'Этот номер уже зарегистрирован', field: 'phone' });
    // Публичная регистрация никогда не выдаёт права администратора.
    const role = 'user';
    const info = insertUser.run(norm, b.name, role, await hashPassword(b.password), new Date().toISOString());
    startSession(res, info.lastInsertRowid);
    res.status(201).json({ user: { id: Number(info.lastInsertRowid), phone: b.phone, name: b.name, role } });
  });

  r.post('/auth/login', async (req, res) => {
    const b = loginBody.parse(req.body);
    const user = byPhone.get(phoneKey(b.phone));
    const ok = await verifyPassword(b.password, user?.password_hash ?? DUMMY_HASH);
    if (!user || !ok) return res.status(401).json({ error: 'Неверный телефон или пароль' });
    startSession(res, user.id);
    res.json({ user: publicUser(user) });
  });

  r.post('/auth/logout', (req, res) => {
    const token = readCookie(req, COOKIE);
    if (token) deleteSession.run(sha(token));
    res.clearCookie(COOKIE, { path: '/api' });
    res.json({ ok: true });
  });

  r.get('/auth/me', (req, res) => res.json({ user: req.user ? publicUser(req.user) : null }));

  return r;
}
