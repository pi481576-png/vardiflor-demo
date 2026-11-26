export { PRODUCTS } from './products.js';

// icon: имя вида цветка, которое клиент рисует в SVG
export const CATEGORIES = [
  { id: 'bouquets', name: 'Авторские букеты', icon: 'mixed' },
  { id: 'monobouquets', name: 'Монобукеты', icon: 'rose' },
  { id: 'handbags', name: 'Букеты в сумочках', icon: 'gift' },
  { id: 'roses', name: 'Розы', icon: 'rose' },
  { id: 'peonies', name: 'Пионы', icon: 'peony' },
  { id: 'tulips', name: 'Тюльпаны', icon: 'tulip' },
  { id: 'boxes', name: 'Цветы в коробке', icon: 'box' },
  { id: 'plants', name: 'Растения', icon: 'leafy' },
  { id: 'gifts', name: 'Подарки', icon: 'gift' },
  { id: 'single', name: 'Цветы поштучно', icon: 'stem' },
  { id: 'orchids', name: 'Орхидеи', icon: 'orchid' },
  { id: 'cacti', name: 'Кактусы', icon: 'cactus' },
  { id: 'baskets', name: 'Композиции в корзинах', icon: 'basket' },
  { id: 'care', name: 'Уход и кашпо', icon: 'leafy' },
  { id: 'balloons', name: 'Шары', icon: 'balloons' },
  { id: 'cards', name: 'Открытки', icon: 'card' },
];

export const OCCASIONS = [
  { id: 'birthday', name: 'День рождения' },
  { id: 'love', name: 'Любимой' },
  { id: 'mom', name: 'Маме' },
  { id: 'wedding', name: 'Свадьба' },
  { id: 'sorry', name: 'Извинение' },
];

export const STORES = [
  { id: 'center', name: 'Центр', address: 'пр. Независимости, 25', phone: '+375 29 100-10-01', hours: '09:00–21:00' },
  { id: 'kamennaya', name: 'Каменная Горка', address: 'ул. Притыцкого, 83', phone: '+375 29 100-10-02', hours: '09:00–21:00' },
  { id: 'uruchye', name: 'Уручье', address: 'пр. Независимости, 177', phone: '+375 29 100-10-03', hours: '10:00–20:00' },
  { id: 'zhdanovichi', name: 'Ждановичи', address: 'ул. Ложинская, 30', phone: '+375 29 100-10-04', hours: '10:00–20:00' },
];

// Общий каталог: базовые цветы, продаются поштучно и одинаково во всех магазинах.
// id начинаются с 101, чтобы не пересекаться с букетами при пересеве.
export const SINGLE_FLOWERS = [
  { id: 101, slug: 'roza-krasnaya', name: 'Роза красная', category: 'single', price: 12, kind: 'rose', palette: ['#b3122f', '#d92b47', '#f4b6c2'], badge: null, popularity: 99, rating: 4.9, reviews: 214, prep: 20,
    description: 'Классическая красная роза 60 см. Поштучно — соберите свой букет сами.',
    composition: ['Роза красная — 1 шт'] },
  { id: 102, slug: 'roza-belaya', name: 'Роза белая', category: 'single', price: 12, kind: 'rose', palette: ['#fffdf8', '#efe8d8', '#d9cfb6'], badge: null, popularity: 88, rating: 4.9, reviews: 176, prep: 20,
    description: 'Белая роза 60 см: строгая, торжественная, пахнет слегка.',
    composition: ['Роза белая — 1 шт'] },
  { id: 103, slug: 'roza-rozovaya', name: 'Роза розовая', category: 'single', price: 10, kind: 'rose', palette: ['#e98aa3', '#f4b6c2', '#fbe3e8'], badge: null, popularity: 84, rating: 4.8, reviews: 132, prep: 20,
    description: 'Кустовая роза нежного розового оттенка. Пахнет как зефир.',
    composition: ['Роза розовая — 1 шт'] },
  { id: 104, slug: 'tyulpan', name: 'Тюльпан', category: 'single', price: 5, kind: 'tulip', palette: ['#ff8a7a', '#f2566b', '#ffd6cf'], badge: null, popularity: 96, rating: 4.8, reviews: 188, prep: 20,
    description: 'Весенний тюльпан. Берите сразу девять — так букет выглядит дороже.',
    composition: ['Тюльпан — 1 шт'] },
  { id: 105, slug: 'pion', name: 'Пион', category: 'single', price: 18, kind: 'peony', palette: ['#e98aa3', '#f4b6c2', '#fbe3e8'], badge: null, popularity: 90, rating: 5.0, reviews: 96, prep: 30,
    description: 'Сезонный пион с крупным бутоном. Распускается за день в вазе.',
    composition: ['Пион — 1 шт'] },
  { id: 106, slug: 'gvozdika', name: 'Гвоздика', category: 'single', price: 6, kind: 'daisy', palette: ['#d97a8e', '#e8b7c3', '#f7dee4'], badge: null, popularity: 61, rating: 4.7, reviews: 74, prep: 20,
    description: 'Стойкая гвоздика. Стоит две недели и не требует ухода.',
    composition: ['Гвоздика — 1 шт'] },
  { id: 107, slug: 'eustoma', name: 'Эустома', category: 'single', price: 9, kind: 'lily', palette: ['#c9b6f2', '#a58de0', '#ece4fb'], badge: null, popularity: 70, rating: 4.9, reviews: 63, prep: 20,
    description: 'Нежная эустома на ветке, до пяти бутонов. Раскрывается постепенно.',
    composition: ['Эустома — 1 ветка'] },
  { id: 108, slug: 'hrizantema', name: 'Хризантема кустовая', category: 'single', price: 6, kind: 'daisy', palette: ['#fffdf8', '#efe8d8', '#d9cfb6'], badge: null, popularity: 66, rating: 4.8, reviews: 101, prep: 20,
    description: 'Кустовая ромашковая хризантема. Лето в доме круглый год.',
    composition: ['Хризантема — 1 ветка'] },
  { id: 109, slug: 'gerbera', name: 'Гербера', category: 'single', price: 9, kind: 'daisy', palette: ['#ff7a4d', '#ff9a76', '#ffe3d1'], badge: null, popularity: 72, rating: 4.8, reviews: 89, prep: 20,
    description: 'Яркая гербера на длинном стебле. Смотрится как солнце.',
    composition: ['Гербера — 1 шт'] },
  { id: 110, slug: 'podsolnuh', name: 'Подсолнух', category: 'single', price: 8, kind: 'sunflower', palette: ['#ffd23f', '#ffb703', '#8a5a2a'], badge: null, popularity: 58, rating: 4.7, reviews: 58, prep: 20,
    description: 'Большой подсолнух с толстым стеблем. Заряд солнца в букете.',
    composition: ['Подсолнух — 1 шт'] },
  { id: 111, slug: 'roza-pionovidnaya-shtuchno', name: 'Роза пионовидная', category: 'single', price: 15, kind: 'rose-peony', palette: ['#f5a9b7','#e27d97','#fee9ef'], badge: null, popularity: 80, rating: 4.9, reviews: 0, prep: 20,
    description: 'Пионовидная роза с пышным бутоном. Цена за один стебель.', composition: ['Пионовидная роза — 1 шт'] },
  { id: 112, slug: 'roza-kustovaya-shtuchno', name: 'Роза кустовая', category: 'single', price: 13, kind: 'rose-spray', palette: ['#eaaab4','#d98c9a','#fee9ef'], badge: null, popularity: 81, rating: 4.9, reviews: 0, prep: 20,
    description: 'Кустовая роза с несколькими бутонами на одном стебле.', composition: ['Кустовая роза — 1 ветка'] },
  { id: 113, slug: 'gortenziya-shtuchno', name: 'Гортензия', category: 'single', price: 24, kind: 'hydrangea', palette: ['#faf9ed','#ececda','#d9d8c8'], badge: null, popularity: 72, rating: 4.9, reviews: 0, prep: 20,
    description: 'Объёмная гортензия поштучно, для самостоятельной композиции.', composition: ['Гортензия — 1 ветка'] },
  { id: 114, slug: 'alstromeriya-shtuchno', name: 'Альстромерия', category: 'single', price: 10, kind: 'lily', palette: ['#f6bfc5','#e7aab2','#ffe8ea'], badge: null, popularity: 68, rating: 4.8, reviews: 0, prep: 20,
    description: 'Альстромерия с несколькими нежными цветками на стебле.', composition: ['Альстромерия — 1 ветка'] },
  { id: 115, slug: 'ekzotika-strelitsiya', name: 'Стрелиция', category: 'single', price: 26, kind: 'orchid', palette: ['#e99956','#e4bf5f','#dee4b5'], badge: null, popularity: 52, rating: 4.8, reviews: 0, prep: 20,
    description: 'Необычный яркий цветок для современной композиции.', composition: ['Стрелиция — 1 шт'] }
];

// Онлайн-витрина каждого магазина: свой набор собранных работ, который мы показываем онлайн.
// Общий каталог (поштучные цветы и весь ассортимент) доступен в любом магазине через /catalog.
// Витрина каждого магазина: поштучные цветы — то, что можно собрать одинаково
// в любой точке. Готовые букеты собираются флористом каждый раз по-своему и в витрину
// не входят: она задаётся админом в /admin → «Витрины».
export const SHOWCASE = {};

export const PROMOS = [
  { code: 'WELCOME10', percent: 10 },
  { code: 'SPRING15', percent: 15 },
];

export const REVIEWS = [
  { productId: 1, author: 'Анастасия', rating: 5, text: 'Розы пришли свежие, стояли десять дней. Курьер позвонил заранее.', date: '2026-09-12' },
  { productId: 1, author: 'Дмитрий', rating: 5, text: 'Заказывал жене на годовщину. Букет больше, чем на фото.', date: '2026-08-30' },
  { productId: 1, author: 'Ольга', rating: 4, text: 'Красиво, но упаковка могла быть аккуратнее. Цветы отличные.', date: '2026-07-21' },
  { productId: 2, author: 'Мария', rating: 5, text: 'Мама в восторге. Запах держался несколько дней.', date: '2026-09-02' },
  { productId: 2, author: 'Екатерина', rating: 5, text: 'Привезли ровно к назначенному времени.', date: '2026-08-14' },
  { productId: 5, author: 'Виктория', rating: 5, text: 'Пионы раскрылись на следующий день, огромные. Лучший букет в этом году.', date: '2026-06-03' },
  { productId: 5, author: 'Наталья', rating: 5, text: 'Заказывала подруге в другой район города, всё доехало в идеальном виде.', date: '2026-06-10' },
  { productId: 8, author: 'Юлия', rating: 5, text: 'Взяла на 8 Марта, всем в офисе понравилось.', date: '2026-03-07' },
  { productId: 8, author: 'Игорь', rating: 4, text: 'Хороший букет за свою цену. Немного не хватило открытки в комплекте.', date: '2026-03-08' },
  { productId: 13, author: 'Алина', rating: 5, text: 'Цвет как на сайте, гортензия свежая.', date: '2026-10-01' },
  { productId: 14, author: 'Светлана', rating: 5, text: 'Нежный и объёмный. Флорист добавил веточки, которых нет на фото.', date: '2026-09-18' },
  { productId: 15, author: 'Артём', rating: 5, text: 'Попросил передать анонимно, получательница не поверила своим глазам.', date: '2026-09-25' },
  { productId: 17, author: 'Полина', rating: 5, text: 'Коробка очень красивая. Живёт у меня уже неделю.', date: '2026-10-05' },
  { productId: 17, author: 'Кирилл', rating: 5, text: 'Заказал за два часа до встречи, успели.', date: '2026-09-29' },
  { productId: 18, author: 'Денис', rating: 5, text: 'Цвет именно такой, как хотел: тёмный и глубокий.', date: '2026-10-10' },
  { productId: 20, author: 'Ирина', rating: 5, text: 'Орхидея цветёт уже второй месяц.', date: '2026-08-02' },
  { productId: 24, author: 'Максим', rating: 5, text: 'Набор оказался приятным сюрпризом, свеча пахнет ванилью.', date: '2026-02-13' },
];
