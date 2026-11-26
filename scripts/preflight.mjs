import { readFileSync } from 'node:fs';
const legal = readFileSync(new URL('../client/src/config/legal.js', import.meta.url), 'utf8');
const offer = readFileSync(new URL('../client/src/features/legal/PublicOfferPage.jsx', import.meta.url), 'utf8');
const privacy = readFileSync(new URL('../client/src/features/legal/InfoPages.jsx', import.meta.url), 'utf8');
const issues = [];
if (legal.includes('УКАЖИТЕ ')) issues.push('Заполните все реквизиты в client/src/config/legal.js');
if (offer.includes('Проект документа')) issues.push('Оферта помечена как проект и требует юридического утверждения');
if (privacy.includes('Информационная редакция для тестирования')) issues.push('Политика персональных данных требует утверждения');
const url = process.env.PUBLIC_SITE_URL || '';
if (!/^https:\/\/[^/]+\.[^/]+$/.test(url) || /localhost|your-real-domain/.test(url)) issues.push('Установите реальный PUBLIC_SITE_URL=https://...');
if (process.env.TRUST_PROXY !== '1') issues.push('За Nginx укажите TRUST_PROXY=1 и закройте порт 3001');
console.log('VardiFlor — предпубликационная техническая проверка');
if (issues.length) {
  issues.forEach((issue, i) => console.error(`${i+1}. ${issue}`));
  console.error('Проверка НЕ пройдена. Публикация и реальные платежи запрещены до исправления и независимого аудита.');
  process.exitCode = 1;
} else console.log('Формальные настройки присутствуют. Требуется юридическая и техническая проверка: это НЕ сертификат соответствия.');
