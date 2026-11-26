import Database from 'better-sqlite3';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORIES, OCCASIONS, PRODUCTS, REVIEWS, PROMOS, STORES, SINGLE_FLOWERS, SHOWCASE } from './seed.js';
import { ADDONS } from './pricing.js';

const here = path.dirname(fileURLToPath(import.meta.url));

export function openDb(file = process.env.DB_FILE || path.join(here, '..', 'vardiflor.db')) {
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  migrate(db);
  seedIfEmpty(db);
  return db;
}

function migrate(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, icon TEXT NOT NULL, sort INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL REFERENCES categories(id),
      price INTEGER NOT NULL,
      old_price INTEGER,
      rating REAL NOT NULL,
      reviews INTEGER NOT NULL,
      prep_minutes INTEGER NOT NULL,
      kind TEXT NOT NULL,
      palette TEXT NOT NULL,
      stems INTEGER NOT NULL,
      badge TEXT,
      occasions TEXT NOT NULL,
      popularity INTEGER NOT NULL,
      is_new INTEGER NOT NULL DEFAULT 0,
      sized INTEGER NOT NULL DEFAULT 1,
      composition TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id),
      author TEXT NOT NULL, rating INTEGER NOT NULL, text TEXT NOT NULL, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS site_reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      author TEXT NOT NULL, rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      text TEXT NOT NULL, photo TEXT, approved INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_site_reviews_approved ON site_reviews(approved, id);
    CREATE TABLE IF NOT EXISTS promos (
      code TEXT PRIMARY KEY, percent INTEGER NOT NULL, active INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'accepted',
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      recipient_name TEXT NOT NULL,
      recipient_phone TEXT,
      address TEXT NOT NULL,
      delivery_date TEXT NOT NULL,
      slot TEXT NOT NULL,
      comment TEXT,
      card_text TEXT,
      anonymous INTEGER NOT NULL DEFAULT 0,
      promo TEXT,
      subtotal INTEGER NOT NULL,
      discount INTEGER NOT NULL,
      delivery INTEGER NOT NULL,
      total INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id),
      product_id INTEGER NOT NULL,
      name TEXT NOT NULL, size TEXT NOT NULL, addons TEXT NOT NULL,
      qty INTEGER NOT NULL, unit INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_products_cat ON products(category);
    CREATE INDEX IF NOT EXISTS idx_reviews_product ON reviews(product_id);
    CREATE TABLE IF NOT EXISTS stores (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, address TEXT NOT NULL, phone TEXT NOT NULL,
      hours TEXT NOT NULL, sort INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS showcase (
      store_id TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      sort INTEGER NOT NULL,
      PRIMARY KEY (store_id, product_id)
    );
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phone TEXT NOT NULL UNIQUE COLLATE NOCASE,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );
  `);
  if (!db.prepare('PRAGMA table_info(stores)').all().some(c=>c.name==='active')) db.exec('ALTER TABLE stores ADD COLUMN active INTEGER NOT NULL DEFAULT 1');
  // Столбцы, добавленные после первой версии схемы.
  const cols = new Set(db.prepare('PRAGMA table_info(orders)').all().map((c) => c.name));
  if (!cols.has('user_id')) db.exec('ALTER TABLE orders ADD COLUMN user_id INTEGER REFERENCES users(id)');
  if (!cols.has('store_id')) db.exec('ALTER TABLE orders ADD COLUMN store_id TEXT');
  if (!cols.has('payment_method')) db.exec("ALTER TABLE orders ADD COLUMN payment_method TEXT NOT NULL DEFAULT 'cash'");
  if (!cols.has('fulfillment')) db.exec("ALTER TABLE orders ADD COLUMN fulfillment TEXT NOT NULL DEFAULT 'delivery'");
  if (!cols.has('offer_accepted_at')) db.exec('ALTER TABLE orders ADD COLUMN offer_accepted_at TEXT');
  if (!cols.has('offer_version')) db.exec('ALTER TABLE orders ADD COLUMN offer_version TEXT');
  if (!cols.has('delivered_at')) {
    db.exec('ALTER TABLE orders ADD COLUMN delivered_at TEXT');
    // Legacy delivered orders have no transition timestamp; keep them in historical reporting.
    db.exec("UPDATE orders SET delivered_at=created_at WHERE status='delivered' AND delivered_at IS NULL");
  }
  const itemCols = new Set(db.prepare('PRAGMA table_info(order_items)').all().map(c=>c.name));
  if (!itemCols.has('addon_counts')) db.exec("ALTER TABLE order_items ADD COLUMN addon_counts TEXT NOT NULL DEFAULT '{}'");
  if (!itemCols.has('addons_total')) db.exec("ALTER TABLE order_items ADD COLUMN addons_total INTEGER NOT NULL DEFAULT 0");
  db.exec('CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id)');

  // Управляемые подкатегории и привязка отзывов к товарам.
  db.exec(`CREATE TABLE IF NOT EXISTS subcategories (
    category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    id TEXT NOT NULL,
    name TEXT NOT NULL,
    sort INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY(category_id, id)
  )`);
  const reviewCols = db.prepare('PRAGMA table_info(site_reviews)').all().map(c => c.name);
  if (!reviewCols.includes('product_id')) db.exec('ALTER TABLE site_reviews ADD COLUMN product_id INTEGER REFERENCES products(id) ON DELETE SET NULL');
  db.exec('CREATE INDEX IF NOT EXISTS idx_site_reviews_product ON site_reviews(product_id, approved)');
  // Существующие дубли из тестовых данных не мешают миграции: защиту обеспечивает серверная проверка в транзакции.
  db.exec('CREATE INDEX IF NOT EXISTS idx_site_reviews_user_product ON site_reviews(user_id, product_id)');
  // One review for each *delivered order item*, rather than one per product forever.
  // Existing reviews remain valid; they are not deleted during migration.
  if (!reviewCols.includes('order_item_id')) db.exec('ALTER TABLE site_reviews ADD COLUMN order_item_id INTEGER REFERENCES order_items(id)');
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_site_reviews_order_item ON site_reviews(order_item_id) WHERE order_item_id IS NOT NULL');
  // Legacy reviews: associate with a delivered purchase where possible, without overwriting another review.
  const oldReviews = db.prepare('SELECT id,user_id,product_id FROM site_reviews WHERE order_item_id IS NULL AND product_id IS NOT NULL ORDER BY id').all();
  const candidateItem = db.prepare(`SELECT oi.id FROM order_items oi JOIN orders o ON o.id=oi.order_id
    WHERE o.user_id=? AND oi.product_id=? AND o.status='delivered'
      AND NOT EXISTS(SELECT 1 FROM site_reviews r WHERE r.order_item_id=oi.id)
    ORDER BY o.id,oi.id LIMIT 1`);
  const attachReview = db.prepare('UPDATE site_reviews SET order_item_id=? WHERE id=?');
  db.transaction(() => {
    for (const review of oldReviews) {
      const target=candidateItem.get(review.user_id,review.product_id);
      if(target) attachReview.run(target.id,review.id);
    }
  })();

  db.exec('CREATE TABLE IF NOT EXISTS app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)');

  // Вход только по телефону: если в users ещё есть колонка email — переезжаем на phone.
  // Устойчиво к перезапускам: чистим остатки незавершённой миграции перед повтором.
  const userCols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  const oldSessions = db.prepare("SELECT sql FROM sqlite_master WHERE name = 'sessions_old'").get();
  if (userCols.includes('email') || oldSessions) {
    db.pragma('foreign_keys = OFF');
    db.exec(`
      BEGIN;
      DROP TABLE IF EXISTS sessions_old;
      DROP TABLE IF EXISTS users_new;
      ALTER TABLE sessions RENAME TO sessions_old;
      CREATE TABLE users_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        phone TEXT NOT NULL UNIQUE COLLATE NOCASE,
        name TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'user',
        password_hash TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      INSERT INTO users_new (id, phone, name, role, password_hash, created_at)
        SELECT id, COALESCE(NULLIF(TRIM(phone), ''), NULLIF(TRIM(email), ''), 'user-' || id),
               name, 'user', password_hash, created_at
        FROM users;
      DROP TABLE users;
      DROP TABLE sessions_old;
      ALTER TABLE sessions RENAME TO sessions;
      CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
      COMMIT;
    `);
    db.pragma('foreign_keys = ON');
  }
  // Роль админа: добавляем колонку, если её ещё нет.
  if (!userCols.includes('role')) {
    const hasAdminColumn = db.prepare("PRAGMA table_info(users)").all().some((c) => c.name === 'role');
    if (!hasAdminColumn) db.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user'");
  }
  // Витрины и каталог: признак «скрыт из каталога» и кастомное фото для товаров.
  const prodCols = db.prepare('PRAGMA table_info(products)').all().map((c) => c.name);
  if (!prodCols.includes('hidden')) {
    db.exec('ALTER TABLE products ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0');
  }
  if (!prodCols.includes('photo')) {
    db.exec('ALTER TABLE products ADD COLUMN photo TEXT');
  }
  if (!prodCols.includes('photos')) {
    db.exec("ALTER TABLE products ADD COLUMN photos TEXT NOT NULL DEFAULT '[]'");
  }
  // Таксономия каталога: отдельные подкатегории, не зависящие от названий и kind.
  if (!prodCols.includes('subcategory')) db.exec("ALTER TABLE products ADD COLUMN subcategory TEXT NOT NULL DEFAULT ''");
  db.exec("CREATE INDEX IF NOT EXISTS idx_products_subcategory ON products(category, subcategory)");

  // Если после той же миграции остались таблицы с FK на users_old — перестраиваем их на users.
  const staleFkTables = db.prepare(
    "SELECT name, sql FROM sqlite_master WHERE type = 'table' AND sql LIKE '%users_old%' AND name NOT LIKE 'sqlite_%'",
  ).all();
  if (staleFkTables.length) {
    db.pragma('foreign_keys = OFF');
    db.exec('BEGIN');
    for (const { name, sql } of staleFkTables) {
      const fixed = sql.replaceAll('users_old', 'users');
      const tmp = `__fix_${name}`;
      db.exec(`DROP TABLE IF EXISTS ${tmp}; ${fixed.replace(`TABLE ${name}`, `TABLE ${tmp}`)}`);
      db.exec(`INSERT INTO ${tmp} SELECT * FROM ${name}`);
      const idx = db.prepare("SELECT name, sql FROM sqlite_master WHERE type = 'index' AND tbl_name = ? AND sql NOT NULL").all(name);
      db.exec(`DROP TABLE ${name}`);
      db.exec(`ALTER TABLE ${tmp} RENAME TO ${name}`);
      for (const { sql: isql } of idx) db.exec(isql);
    }
    db.exec('COMMIT');
    db.pragma('foreign_keys = ON');
  }
}

function seedStores(db) {
  if (db.prepare('SELECT COUNT(*) AS n FROM stores').get().n > 0) return;
  const ins = db.prepare('INSERT INTO stores (id,name,address,phone,hours,sort) VALUES (?,?,?,?,?,?)');
  STORES.forEach((s, i) => ins.run(s.id, s.name, s.address, s.phone, s.hours, i));
}

function seedShowcase(db) {
  // Никогда не удаляем ассортимент, выбранный администратором.
  // На новой базе формируем РАЗНЫЕ стартовые витрины для точек.
  const insert = db.prepare('INSERT OR IGNORE INTO showcase (store_id, product_id, sort) VALUES (?,?,?)');
  const countForStore = db.prepare('SELECT COUNT(*) AS n FROM showcase WHERE store_id = ?');
  const stores = db.prepare('SELECT id FROM stores ORDER BY sort').all();
  const bouquetIds = db.prepare("SELECT id FROM products WHERE category != 'single' AND hidden = 0 ORDER BY popularity DESC").all().map(p => p.id);
  const singles = db.prepare("SELECT id FROM products WHERE category = 'single' ORDER BY popularity DESC").all().map(p => p.id);
  stores.forEach(({id}, i) => {
    if (countForStore.get(id).n) return;
    // Товар доступен только в тех точках, где он находится в showcase.
    const preferred = bouquetIds.filter((_, j) => j % stores.length === i || (j+i) % 4 === 0);
    const curated = [...preferred, ...bouquetIds.filter(id => !preferred.includes(id))].slice(0, 12);
    [...curated, ...singles].forEach((pid, index) => insert.run(id, pid, index));
  });
}

// Досев в существующую базу: витрины и поштучные цветы добавляются после первой версии схемы.
function seedExtras(db) {
  const already = db.prepare("SELECT 1 FROM app_meta WHERE key='extras_seeded'").get();
  if (!already) for (const [id, name, icon] of [['monobouquets','Монобукеты','rose'], ['handbags','Букеты в сумочках','gift'], ['care','Уход и кашпо','leafy'], ['orchids','Орхидеи','orchid'], ['cacti','Кактусы','cactus'], ['baskets','Корзины','basket'], ['balloons','Шары','balloons'], ['cards','Открытки','card']]) {
    db.prepare('INSERT OR IGNORE INTO categories (id, name, icon, sort) VALUES (?, ?, ?, (SELECT COUNT(*) FROM categories))').run(id, name, icon);
  }
  if (!already) db.prepare("INSERT INTO categories (id, name, icon, sort) SELECT 'single', 'Цветы поштучно', 'stem', 7 WHERE NOT EXISTS (SELECT 1 FROM categories WHERE id = 'single')").run();
  const prod = db.prepare(`INSERT INTO products
    (id, slug, name, description, category, price, old_price, rating, reviews, prep_minutes,
     kind, palette, stems, badge, occasions, popularity, is_new, sized, composition, hidden)
    VALUES (@id, @slug, @name, @description, @category, @price, @old_price, @rating, @reviews, @prep_minutes,
     @kind, @palette, @stems, @badge, @occasions, @popularity, @is_new, @sized, @composition, 0)
    ON CONFLICT(slug) DO NOTHING`);
  if (!already) for (const p of SINGLE_FLOWERS) {
    prod.run({
      id: p.id, slug: p.slug, name: p.name, description: p.description, category: p.category,
      price: p.price * 100, old_price: null,
      rating: p.rating, reviews: p.reviews, prep_minutes: p.prep, kind: p.kind,
      palette: JSON.stringify(p.palette), stems: p.stems ?? 1, badge: p.badge ?? null,
      occasions: JSON.stringify(p.occasions ?? []), popularity: p.popularity,
      is_new: p.isNew ? 1 : 0, sized: 0,
      composition: JSON.stringify(p.composition),
    });
  }
  if (!already) seedShowcase(db);
  if(!already)db.prepare("INSERT OR REPLACE INTO app_meta(key,value) VALUES('extras_seeded','1')").run();
}

function seedIfEmpty(db) {
  // Existing database is migrated without deleting orders, reviews or catalog.
  db.exec(`CREATE TABLE IF NOT EXISTS addons_catalog (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, price INTEGER NOT NULL CHECK(price >= 0),
    active INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0
  )`);
  if (!db.prepare('SELECT COUNT(*) AS n FROM addons_catalog').get().n) {
    const insert = db.prepare('INSERT INTO addons_catalog(id,name,price,active,sort) VALUES (?,?,?,1,?)');
    db.transaction(() => ADDONS.forEach((a,i)=>insert.run(a.id,a.name,a.price,i)))();
  }
  seedStores(db);
  if (db.prepare('SELECT COUNT(*) AS n FROM products').get().n === 0) {
    const tx = db.transaction(() => {
      const cat = db.prepare('INSERT INTO categories VALUES (?,?,?,?)');
      CATEGORIES.forEach((c, i) => cat.run(c.id, c.name, c.icon, i));

      const prod = db.prepare(`INSERT INTO products
        (id,slug,name,description,category,price,old_price,rating,reviews,prep_minutes,
         kind,palette,stems,badge,occasions,popularity,is_new,sized,composition) VALUES
        (@id,@slug,@name,@description,@category,@price,@old_price,@rating,@reviews,@prep_minutes,
         @kind,@palette,@stems,@badge,@occasions,@popularity,@is_new,@sized,@composition)`);
      for (const p of PRODUCTS) {
        prod.run({
          id: p.id, slug: p.slug, name: p.name, description: p.description, category: p.category,
          price: p.price * 100, old_price: p.old ? p.old * 100 : null,
          rating: p.rating, reviews: p.reviews, prep_minutes: p.prep, kind: p.kind,
          palette: JSON.stringify(p.palette), stems: p.stems, badge: p.badge ?? null,
          occasions: JSON.stringify(p.occasions), popularity: p.popularity,
          is_new: p.isNew ? 1 : 0, sized: p.sized === false ? 0 : 1,
          composition: JSON.stringify(p.composition),
        });
      }
      const rev = db.prepare('INSERT INTO reviews (product_id, author, rating, text, created_at) VALUES (?,?,?,?,?)');
      for (const r of REVIEWS) rev.run(r.productId, r.author, r.rating, r.text, r.date);
      const promo = db.prepare('INSERT INTO promos (code, percent) VALUES (?,?)');
      for (const p of PROMOS) promo.run(p.code, p.percent);
    });
    tx();
  }
  seedExtras(db);
  seedTaxonomy(db);
  seedSubcategories(db);
}

function seedTaxonomy(db) {
  if(db.prepare("SELECT 1 FROM app_meta WHERE key='taxonomy_seeded'").get()) return;
  const examples = [
    ['myagkaya-igrushka', 'Мягкая игрушка «Мишка»', 'Подарок к букету — плюшевый мишка для тёплого сюрприза.', 'gifts','toys', 2900, 'gift','/photos/nabor-priyatnoe.jpg'],
    ['aromaticheskaya-svecha', 'Ароматическая свеча', 'Свеча в подарочной упаковке, дополнение к букету.', 'gifts','candles', 1900, 'gift','/photos/nabor-priyatnoe.jpg'],
    ['sladkij-podarok', 'Сладкий подарок', 'Небольшой подарочный набор сладостей.', 'gifts','sweets', 2400, 'gift','/photos/nabor-dlya-dvoih.jpg'],
    ['vazochka', 'Ваза для цветов', 'Небольшая декоративная ваза для свежих цветов.', 'gifts','vases', 3500, 'gift','/photos/monstera.jpg'],
    ['sharik-serdce', 'Воздушный шар «Сердце»', 'Воздушный шар для поздравления.', 'gifts','balloons', 1200, 'gift','/photos/nabor-priyatnoe.jpg'],
    ['orchideya-cimbidium', 'Орхидея цимбидиум', 'Декоративная орхидея цимбидиум для дома.', 'orchids','cymbidium', 8900, 'orchid','/photos/orhideya-falenopsis.jpg'],
    ['orchideya-dendrobium', 'Орхидея дендробиум', 'Нежная горшечная орхидея дендробиум.', 'orchids','dendrobium', 7900, 'orchid','/photos/orhideya-falenopsis.jpg'],
    ['grunt-dlya-cvetov', 'Грунт для растений', 'Универсальный грунт для домашних растений.', 'care','soil', 900, 'leafy','/photos/monstera.jpg'],
    ['udobrenie-dlya-cvetov', 'Удобрение для растений', 'Средство для подкормки домашних цветов.', 'care','fertilizer', 1100, 'leafy','/photos/monstera.jpg'],
  ];
  const add = db.prepare(`INSERT INTO products
    (slug,name,description,category,price,old_price,rating,reviews,prep_minutes,kind,palette,stems,badge,occasions,popularity,is_new,sized,composition,hidden,photo,subcategory)
    VALUES (?,?,?,?,?,NULL,0,0,60,?,?,1,NULL,'[]',30,0,0,'[]',0,?,?) ON CONFLICT(slug) DO NOTHING`);
  const getId = db.prepare('SELECT id FROM products WHERE slug = ?');
  const pick = db.prepare('INSERT OR IGNORE INTO showcase (store_id, product_id, sort) VALUES (?,?,?)');
  const stores = db.prepare('SELECT id FROM stores ORDER BY sort').all();
  db.transaction(() => {
    for (const [slug,name,description,cat,sub,price,kind,photo] of examples) {
      add.run(slug,name,description,cat,price,kind,'["#E9D9D2","#F4E9E1","#A7786A"]',photo,sub);
      const row = getId.get(slug);
      if (row) stores.forEach((s,i) => { if ((i+row.id)%3 !== 0) pick.run(s.id,row.id,90+i); });
    }
    const rules = [
      ["category='single' AND kind='rose-peony'",'peony'],
      ["category='single' AND kind='rose-spray'",'spray'],
      ["(category='single' OR category='roses') AND kind='rose'",'classic'],
      ["category='single' AND slug LIKE '%hrizantem%'",'chrysanthemum'],
      ["category='single' AND kind IN ('daisy','sunflower')",'seasonal'],
      ["category='single' AND kind='lily'",'eustoma'],
      ["category='plants' AND kind='orchid'",'phalaenopsis'],
      ["category='plants' AND kind='succulent'",'succulents'],
      ["category='plants' AND kind='leafy'",'green'],
      ["category='gifts' AND kind='gift'",'sets'],
      ["category='cards'",'greeting'],
      ["category='care' AND kind='leafy'",'planters'],
      ["category='bouquets' AND kind='mixed'",'pastel'],
      ["category='bouquets' AND kind='sunflower'",'bright'],
      ["category='bouquets' AND kind IN ('daisy','lily','hydrangea')",'seasonal'],
      ["category='monobouquets' AND kind='rose'",'rose'],
      ["category='monobouquets' AND kind='tulip'",'tulip'],
      ["category='boxes' AND kind='rose'",'rose'],
      ["category='boxes' AND kind='peony'",'peony'],
      ["category='baskets'",'mixed'],
      ["category='handbags'",'mixed'],
      ["category='orchids'",'phalaenopsis'],
    ];
    for (const [condition,sub] of rules) db.prepare(`UPDATE products SET subcategory = ? WHERE subcategory = '' AND ${condition}`).run(sub);
  })();
  db.prepare("INSERT OR REPLACE INTO app_meta(key,value) VALUES('taxonomy_seeded','1')").run();
}


function seedSubcategories(db) {
  if(db.prepare("SELECT 1 FROM app_meta WHERE key='subcategories_seeded'").get()) return;
  const values = {
    bouquets:[['pastel','Нежные'],['bright','Яркие'],['seasonal','Сезонные']],
    monobouquets:[['rose','Из роз'],['tulip','Из тюльпанов'],['peony','Из пионов']],
    handbags:[['mixed','Смешанные'],['rose','С розами']],
    roses:[['classic','Классические'],['peony','Пионовидные'],['spray','Кустовые']],
    boxes:[['rose','С розами'],['peony','С пионами'],['mixed','Смешанные']],
    plants:[['phalaenopsis','Орхидеи'],['green','Декоративно-лиственные'],['succulents','Суккуленты и флорариумы'],['flowering','Цветущие']],
    orchids:[['phalaenopsis','Фаленопсисы'],['cymbidium','Цимбидиумы'],['dendrobium','Дендробиумы']],
    gifts:[['toys','Мягкие игрушки'],['candles','Свечи'],['sweets','Сладости'],['balloons','Шары'],['vases','Вазы'],['sets','Подарочные наборы']],
    cards:[['greeting','Поздравительные'],['love','Романтические'],['universal','Универсальные']],
    care:[['planters','Кашпо и горшки'],['soil','Грунт'],['fertilizer','Удобрения']],
    baskets:[['mixed','Цветочные корзины'],['seasonal','Сезонные']],
    single:[['classic','Классические розы'],['peony','Пионы'],['spray','Кустовые розы'],['seasonal','Сезонные']],
  };
  const add=db.prepare('INSERT OR IGNORE INTO subcategories(category_id,id,name,sort) VALUES (?,?,?,?)');
  db.transaction(()=>{
    for(const [cat,subs] of Object.entries(values)) {
      if(!db.prepare('SELECT 1 FROM categories WHERE id=?').get(cat)) continue;
      subs.forEach(([id,name],i)=>add.run(cat,id,name,i));
    }
    db.prepare("INSERT INTO app_meta(key,value) VALUES('subcategories_seeded','1')").run();
  })();
}

export const OCCASION_LIST = OCCASIONS;
