import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

let dbInstance: DatabaseSync | null = null;

function resolveDbPath(): string {
  const configured = process.env.DATABASE_PATH?.trim();
  if (configured) {
    return path.isAbsolute(configured) ? configured : path.resolve(process.cwd(), configured);
  }
  return path.join(process.cwd(), 'data', 'live-avatar.db');
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      email TEXT PRIMARY KEY,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('admin', 'user')),
      session_setup TEXT NOT NULL DEFAULT 'persona' CHECK (session_setup IN ('persona', 'voiceAgent')),
      avatar_ids TEXT NOT NULL DEFAULT '[]',
      context_ids TEXT NOT NULL DEFAULT '[]',
      voice_agent_ids TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS avatar_settings (
      avatar_id TEXT PRIMARY KEY,
      voice_agent_id TEXT,
      custom_name TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS avatars (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      live_avatar_id TEXT NOT NULL,
      mode TEXT NOT NULL CHECK (mode IN ('persona', 'voiceAgent')),
      voice_id TEXT,
      voice_name TEXT,
      context_id TEXT,
      voice_agent_id TEXT,
      language TEXT NOT NULL DEFAULT 'ru',
      preview_url TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  const columns = db.prepare('PRAGMA table_info(avatar_settings)').all() as Array<{ name: string }>;
  if (!columns.some((col) => col.name === 'custom_name')) {
    db.exec('ALTER TABLE avatar_settings ADD COLUMN custom_name TEXT;');
  }
}

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  const dbPath = resolveDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const db = new DatabaseSync(dbPath);
  initSchema(db);
  dbInstance = db;
  return db;
}
