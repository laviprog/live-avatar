import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { getDb } from '@/lib/db/sqlite';
import type { AdminUser, AppUser, SessionSetup, UserRole } from '@/types/user';

interface UserRow {
  email: string;
  password_hash: string;
  role: UserRole;
  session_setup: SessionSetup;
  avatar_ids: string;
  context_ids: string;
  voice_agent_ids: string;
  created_at: string;
  updated_at: string;
}

export class UserConflictError extends Error {}
export class UserNotFoundError extends Error {}
export class UserValidationError extends Error {}

const SCRYPT_PREFIX = 'scrypt';

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${SCRYPT_PREFIX}$${salt}$${hash}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== SCRYPT_PREFIX) {
    return false;
  }

  const [, salt, hashHex] = parts;
  if (!salt || !hashHex) return false;

  const expected = Buffer.from(hashHex, 'hex');
  const actual = scryptSync(password, salt, expected.length);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function parseJsonArray(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function rowToAppUser(row: UserRow): AppUser {
  return {
    email: row.email,
    password: row.password_hash,
    role: row.role,
    sessionSetup: row.session_setup,
    avatarIds: parseJsonArray(row.avatar_ids),
    contextIds: parseJsonArray(row.context_ids),
    voiceAgentIds: parseJsonArray(row.voice_agent_ids),
  };
}

function rowToAdminUser(row: UserRow): AdminUser {
  return {
    email: row.email,
    role: row.role,
    sessionSetup: row.session_setup,
    avatarIds: parseJsonArray(row.avatar_ids),
    contextIds: parseJsonArray(row.context_ids),
    voiceAgentIds: parseJsonArray(row.voice_agent_ids),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function findInitialAdminCredentials(): { email: string; password: string } | null {
  const envEmail = process.env.ADMIN_EMAIL?.trim();
  const envPassword = process.env.ADMIN_PASSWORD;
  if (envEmail && envPassword) {
    return { email: normalizeEmail(envEmail), password: envPassword };
  }

  const rawUsers = process.env.USERS;
  if (!rawUsers) return null;

  try {
    const parsed: unknown = JSON.parse(rawUsers);
    if (!Array.isArray(parsed)) return null;
    const admin = parsed.find(
      (u): u is { email: string; password: string; role?: string } =>
        Boolean(u) &&
        typeof u === 'object' &&
        u.role === 'admin' &&
        typeof u.email === 'string' &&
        typeof u.password === 'string'
    );
    if (!admin) return null;
    return { email: normalizeEmail(admin.email), password: admin.password };
  } catch {
    return null;
  }
}

let seeded = false;

function ensureAdminSeeded(): void {
  if (seeded) return;

  const db = getDb();
  const countRow = db.prepare('SELECT COUNT(*) AS count FROM users').get() as
    | { count: number }
    | undefined;
  if ((countRow?.count ?? 0) > 0) {
    seeded = true;
    return;
  }

  const initialAdmin = findInitialAdminCredentials();
  if (!initialAdmin) {
    console.warn(
      'SQLite users table is empty and neither ADMIN_EMAIL/ADMIN_PASSWORD nor an admin entry in USERS is configured'
    );
    return;
  }

  const now = new Date().toISOString();
  db.prepare(
    `INSERT OR IGNORE INTO users (
      email, password_hash, role, session_setup, avatar_ids, context_ids, voice_agent_ids, created_at, updated_at
    ) VALUES (?, ?, 'admin', 'persona', '[]', '[]', '[]', ?, ?)`
  ).run(initialAdmin.email, hashPassword(initialAdmin.password), now, now);

  seeded = true;
}

export function getUsers(): AppUser[] {
  ensureAdminSeeded();
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM users ORDER BY created_at ASC')
    .all() as unknown as UserRow[];
  return rows.map(rowToAppUser);
}

export function listAdminUsers(): AdminUser[] {
  ensureAdminSeeded();
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM users ORDER BY created_at ASC')
    .all() as unknown as UserRow[];
  return rows.map(rowToAdminUser);
}

export function getUserByEmail(email: string): AppUser | undefined {
  ensureAdminSeeded();
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM users WHERE email = ?')
    .get(normalizeEmail(email)) as unknown as UserRow | undefined;
  return row ? rowToAppUser(row) : undefined;
}

/** Verifies credentials and returns the matching user on success. */
export function verifyCredentials(email: string, password: string): AppUser | null {
  const user = getUserByEmail(email);
  if (!user || !verifyPassword(password, user.password)) {
    return null;
  }
  return user;
}

export interface CreateUserInput {
  email: string;
  password: string;
  role?: UserRole;
  sessionSetup?: SessionSetup;
  avatarIds?: string[];
  contextIds?: string[];
  voiceAgentIds?: string[];
}

export function createUser(input: CreateUserInput): AdminUser {
  ensureAdminSeeded();
  const email = normalizeEmail(input.email);
  if (!email || !input.password) {
    throw new UserValidationError('Email и пароль обязательны');
  }

  const db = getDb();
  const existing = db.prepare('SELECT email FROM users WHERE email = ?').get(email);
  if (existing) {
    throw new UserConflictError('Пользователь с таким email уже существует');
  }

  const role: UserRole = input.role === 'admin' ? 'admin' : 'user';
  const sessionSetup: SessionSetup = input.sessionSetup === 'voiceAgent' ? 'voiceAgent' : 'persona';
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO users (
      email, password_hash, role, session_setup, avatar_ids, context_ids, voice_agent_ids, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    email,
    hashPassword(input.password),
    role,
    sessionSetup,
    JSON.stringify(input.avatarIds ?? []),
    JSON.stringify(input.contextIds ?? []),
    JSON.stringify(input.voiceAgentIds ?? []),
    now,
    now
  );

  const created = db
    .prepare('SELECT * FROM users WHERE email = ?')
    .get(email) as unknown as UserRow;
  return rowToAdminUser(created);
}

export interface UpdateUserInput {
  password?: string;
  role?: UserRole;
  sessionSetup?: SessionSetup;
  avatarIds?: string[];
  contextIds?: string[];
  voiceAgentIds?: string[];
}

export function updateUser(
  targetEmail: string,
  input: UpdateUserInput,
  actorEmail?: string
): AdminUser {
  ensureAdminSeeded();
  const email = normalizeEmail(targetEmail);
  const db = getDb();
  const existing = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as unknown as
    | UserRow
    | undefined;
  if (!existing) {
    throw new UserNotFoundError('Пользователь не найден');
  }

  const nextRole: UserRole =
    input.role === 'admin' || input.role === 'user' ? input.role : existing.role;

  if (existing.role === 'admin' && nextRole !== 'admin') {
    if (actorEmail && normalizeEmail(actorEmail) === email) {
      throw new UserValidationError('Нельзя снять роль администратора с самого себя');
    }
    const adminCountRow = db
      .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin'")
      .get() as { count: number };
    if (adminCountRow.count <= 1) {
      throw new UserValidationError('Нельзя удалить последнего администратора');
    }
  }

  const nextPasswordHash =
    input.password && input.password.length > 0
      ? hashPassword(input.password)
      : existing.password_hash;
  const nextSessionSetup: SessionSetup =
    input.sessionSetup === 'voiceAgent' || input.sessionSetup === 'persona'
      ? input.sessionSetup
      : existing.session_setup;
  const nextAvatarIds =
    input.avatarIds !== undefined ? JSON.stringify(input.avatarIds) : existing.avatar_ids;
  const nextContextIds =
    input.contextIds !== undefined ? JSON.stringify(input.contextIds) : existing.context_ids;
  const nextVoiceAgentIds =
    input.voiceAgentIds !== undefined
      ? JSON.stringify(input.voiceAgentIds)
      : existing.voice_agent_ids;
  const now = new Date().toISOString();

  db.prepare(
    `UPDATE users
     SET password_hash = ?, role = ?, session_setup = ?, avatar_ids = ?, context_ids = ?, voice_agent_ids = ?, updated_at = ?
     WHERE email = ?`
  ).run(
    nextPasswordHash,
    nextRole,
    nextSessionSetup,
    nextAvatarIds,
    nextContextIds,
    nextVoiceAgentIds,
    now,
    email
  );

  const updated = db
    .prepare('SELECT * FROM users WHERE email = ?')
    .get(email) as unknown as UserRow;
  return rowToAdminUser(updated);
}

export function deleteUser(targetEmail: string, actorEmail?: string): void {
  ensureAdminSeeded();
  const email = normalizeEmail(targetEmail);
  if (actorEmail && normalizeEmail(actorEmail) === email) {
    throw new UserValidationError('Нельзя удалить собственную учётную запись');
  }

  const db = getDb();
  const existing = db.prepare('SELECT role FROM users WHERE email = ?').get(email) as
    | { role: UserRole }
    | undefined;
  if (!existing) {
    throw new UserNotFoundError('Пользователь не найден');
  }

  if (existing.role === 'admin') {
    const adminCountRow = db
      .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin'")
      .get() as { count: number };
    if (adminCountRow.count <= 1) {
      throw new UserValidationError('Нельзя удалить последнего администратора');
    }
  }

  db.prepare('DELETE FROM users WHERE email = ?').run(email);
}

export function isAdmin(user: AppUser): boolean {
  return user.role === 'admin';
}

export function getSessionSetup(user: AppUser): SessionSetup {
  return user.sessionSetup === 'voiceAgent' ? 'voiceAgent' : 'persona';
}
