import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema';
import { INIT_SQL } from './init';

export type DB = BetterSQLite3Database<typeof schema>;

export function createDb(dbPath: string): DB {
  const sqlite = new Database(dbPath);
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  sqlite.exec(INIT_SQL);
  return drizzle(sqlite, { schema });
}
