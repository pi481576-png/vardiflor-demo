import { openDb } from './src/db.js';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { randomBytes, scryptSync } from 'node:crypto';
const db=openDb(); const rl=createInterface({input:stdin,output:stdout});
try {
 const phone=(await rl.question('Номер телефона администратора: ')).trim().replace(/[^+\d]/g,'');
 if (!/^\+?\d{9,15}$/.test(phone)) throw new Error('Введите корректный номер');
 const name=(await rl.question('Имя администратора: ')).trim();
 if (name.length<2 || name.length>60) throw new Error('Неверная длина имени');
 const password=await rl.question('Пароль (не менее 12 символов, ввод отображается): ');
 if (password.length<12 || password.length>100) throw new Error('Пароль должен быть от 12 до 100 символов');
 const salt=randomBytes(16);
 const hash=`${salt.toString('hex')}:${scryptSync(password,salt,64).toString('hex')}`;
 const exists=db.prepare('SELECT id FROM users WHERE phone = ? COLLATE NOCASE').get(phone);
 if (exists) { db.prepare("UPDATE users SET name = ?, password_hash = ?, role = 'admin' WHERE id = ?").run(name,hash,exists.id); db.prepare('DELETE FROM sessions WHERE user_id = ?').run(exists.id); }
 else db.prepare("INSERT INTO users (phone,name,role,password_hash,created_at) VALUES (?,?,'admin',?,?)").run(phone,name,hash,new Date().toISOString());
 console.log('Администратор создан. Удалите файл server/create-admin.mjs из рабочей сборки перед публикацией.');
} catch(e) {console.error('Ошибка:',e.message);process.exitCode=1;} finally {rl.close();db.close();}
