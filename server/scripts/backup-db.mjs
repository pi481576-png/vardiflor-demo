import { mkdir, chmod } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
const root = path.dirname(fileURLToPath(import.meta.url));
const dbFile = process.env.DB_FILE || path.resolve(root, '..', 'vardiflor.db');
const backupDir = process.env.BACKUP_DIR || path.resolve(root, '..', '..', 'backups');
await mkdir(backupDir, { recursive: true, mode: 0o700 });
const stamp = new Date().toISOString().replaceAll(':', '-').replaceAll('.', '-');
const target = path.join(backupDir, `vardiflor-${stamp}.db`);
const db = new Database(dbFile, { readonly: true, fileMustExist: true });
try {
  await db.backup(target);
  await chmod(target, 0o600);
  console.log(`Резервная копия SQLite: ${target}`);
} finally { db.close(); }
