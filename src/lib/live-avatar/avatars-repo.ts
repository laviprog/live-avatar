import { randomUUID } from 'node:crypto';
import { getDb } from '@/lib/db/sqlite';
import type { AvatarMode, OurAvatar, UserAvatarOption } from '@/types/avatar';

interface OurAvatarRow {
  id: string;
  name: string;
  live_avatar_id: string;
  mode: AvatarMode;
  voice_id: string | null;
  voice_name: string | null;
  context_id: string | null;
  voice_agent_id: string | null;
  language: string;
  preview_url: string;
  created_at: string;
  updated_at: string;
}

export class AvatarNotFoundError extends Error {}
export class AvatarValidationError extends Error {}

function rowToOurAvatar(row: OurAvatarRow): OurAvatar {
  return {
    id: row.id,
    name: row.name,
    liveAvatarId: row.live_avatar_id,
    mode: row.mode,
    voiceId: row.voice_id,
    voiceName: row.voice_name,
    contextId: row.context_id,
    voiceAgentId: row.voice_agent_id,
    language: row.language,
    previewUrl: row.preview_url,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listOurAvatars(): OurAvatar[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM avatars ORDER BY created_at DESC')
    .all() as unknown as OurAvatarRow[];
  return rows.map(rowToOurAvatar);
}

export function listUserAvatarOptions(allowedIds?: string[]): UserAvatarOption[] {
  const all = listOurAvatars();
  const filtered = allowedIds ? all.filter((avatar) => allowedIds.includes(avatar.id)) : all;
  return filtered.map((avatar) => ({
    id: avatar.id,
    name: avatar.name,
    previewUrl: avatar.previewUrl,
    mode: avatar.mode,
  }));
}

export function getOurAvatarById(id: string): OurAvatar | undefined {
  const db = getDb();
  const row = db.prepare('SELECT * FROM avatars WHERE id = ?').get(id) as unknown as
    | OurAvatarRow
    | undefined;
  return row ? rowToOurAvatar(row) : undefined;
}

export interface SaveOurAvatarInput {
  name: string;
  liveAvatarId: string;
  mode: AvatarMode;
  voiceId?: string | null;
  voiceName?: string | null;
  contextId?: string | null;
  voiceAgentId?: string | null;
  language?: string;
  previewUrl?: string;
}

function validateInput(input: SaveOurAvatarInput) {
  const name = input.name.trim();
  const liveAvatarId = input.liveAvatarId.trim();
  const mode: AvatarMode = input.mode === 'voiceAgent' ? 'voiceAgent' : 'persona';
  const language = input.language?.trim() || 'ru';
  const voiceId = input.voiceId?.trim() || null;
  const voiceName = input.voiceName?.trim() || null;
  const contextId = input.contextId?.trim() || null;
  const voiceAgentId = input.voiceAgentId?.trim() || null;
  const previewUrl = input.previewUrl?.trim() || '';

  if (!name) {
    throw new AvatarValidationError('Название аватара обязательно');
  }
  if (!liveAvatarId) {
    throw new AvatarValidationError('Выберите внешний аватар LiveAvatar');
  }
  if (mode === 'voiceAgent' && !voiceAgentId) {
    throw new AvatarValidationError('Выберите голосового агента');
  }
  if (mode === 'persona' && !voiceId) {
    throw new AvatarValidationError('У выбранного аватара должен быть задан голос');
  }

  return {
    name,
    liveAvatarId,
    mode,
    voiceId: mode === 'persona' ? voiceId : null,
    voiceName: mode === 'persona' ? voiceName : null,
    contextId: mode === 'persona' ? contextId : null,
    voiceAgentId: mode === 'voiceAgent' ? voiceAgentId : null,
    language,
    previewUrl,
  };
}

export function createOurAvatar(input: SaveOurAvatarInput): OurAvatar {
  const validated = validateInput(input);
  const db = getDb();
  const id = randomUUID();
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO avatars (
      id, name, live_avatar_id, mode, voice_id, voice_name, context_id, voice_agent_id, language, preview_url, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    validated.name,
    validated.liveAvatarId,
    validated.mode,
    validated.voiceId,
    validated.voiceName,
    validated.contextId,
    validated.voiceAgentId,
    validated.language,
    validated.previewUrl,
    now,
    now
  );

  return getOurAvatarById(id) as OurAvatar;
}

export function updateOurAvatar(id: string, input: SaveOurAvatarInput): OurAvatar {
  const existing = getOurAvatarById(id);
  if (!existing) {
    throw new AvatarNotFoundError('Аватар не найден');
  }

  const validated = validateInput(input);
  const db = getDb();
  const now = new Date().toISOString();

  db.prepare(
    `UPDATE avatars
     SET name = ?, live_avatar_id = ?, mode = ?, voice_id = ?, voice_name = ?, context_id = ?, voice_agent_id = ?, language = ?, preview_url = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    validated.name,
    validated.liveAvatarId,
    validated.mode,
    validated.voiceId,
    validated.voiceName,
    validated.contextId,
    validated.voiceAgentId,
    validated.language,
    validated.previewUrl,
    now,
    id
  );

  return getOurAvatarById(id) as OurAvatar;
}

export function deleteOurAvatar(id: string): void {
  const db = getDb();
  const existing = getOurAvatarById(id);
  if (!existing) {
    throw new AvatarNotFoundError('Аватар не найден');
  }

  db.prepare('DELETE FROM avatars WHERE id = ?').run(id);
}
