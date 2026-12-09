import { getDb } from '@/lib/db/sqlite';
import type { Avatar } from '@/types/avatar';

export interface AvatarSetting {
  voiceAgentId: string | null;
  customName: string | null;
}

interface AvatarSettingRow {
  avatar_id: string;
  voice_agent_id: string | null;
  custom_name: string | null;
  updated_at: string;
}

export function getAvatarSetting(avatarId: string): string | null {
  const db = getDb();
  const row = db
    .prepare('SELECT voice_agent_id FROM avatar_settings WHERE avatar_id = ?')
    .get(avatarId) as { voice_agent_id: string | null } | undefined;
  return row?.voice_agent_id ?? null;
}

export function getAllAvatarSettings(): Record<string, AvatarSetting> {
  const db = getDb();
  const rows = db
    .prepare('SELECT avatar_id, voice_agent_id, custom_name FROM avatar_settings')
    .all() as unknown as AvatarSettingRow[];

  const map: Record<string, AvatarSetting> = {};
  for (const row of rows) {
    if (row.voice_agent_id || row.custom_name) {
      map[row.avatar_id] = {
        voiceAgentId: row.voice_agent_id ?? null,
        customName: row.custom_name ?? null,
      };
    }
  }
  return map;
}

export function setAvatarSettings(
  avatarId: string,
  input: { voiceAgentId?: string | null; customName?: string | null }
): AvatarSetting {
  const db = getDb();
  const existing = db
    .prepare('SELECT voice_agent_id, custom_name FROM avatar_settings WHERE avatar_id = ?')
    .get(avatarId) as { voice_agent_id: string | null; custom_name: string | null } | undefined;

  const nextVoiceAgentId =
    input.voiceAgentId !== undefined
      ? input.voiceAgentId?.trim() || null
      : (existing?.voice_agent_id ?? null);
  const nextCustomName =
    input.customName !== undefined
      ? input.customName?.trim() || null
      : (existing?.custom_name ?? null);

  if (!nextVoiceAgentId && !nextCustomName) {
    db.prepare('DELETE FROM avatar_settings WHERE avatar_id = ?').run(avatarId);
    return { voiceAgentId: null, customName: null };
  }

  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO avatar_settings (avatar_id, voice_agent_id, custom_name, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(avatar_id) DO UPDATE SET
       voice_agent_id = excluded.voice_agent_id,
       custom_name = excluded.custom_name,
       updated_at = excluded.updated_at`
  ).run(avatarId, nextVoiceAgentId, nextCustomName, now);

  return { voiceAgentId: nextVoiceAgentId, customName: nextCustomName };
}

export function applyAvatarSettings(
  avatars: Avatar[],
  settings: Record<string, AvatarSetting>
): Avatar[] {
  return avatars.map((avatar) => {
    const setting = settings[avatar.id];
    const customName = setting?.customName ?? null;
    return {
      ...avatar,
      originalName: avatar.name,
      name: customName || avatar.name,
      customName,
      customVoiceAgentId: setting?.voiceAgentId ?? null,
    };
  });
}
