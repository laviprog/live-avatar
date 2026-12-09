import type { NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/auth/admin';
import { type LiveAvatarResponse, liveAvatarFetch } from '@/lib/live-avatar/api';
import {
  applyAvatarSettings,
  getAllAvatarSettings,
  setAvatarSettings,
} from '@/lib/live-avatar/avatar-settings';
import type { Avatar } from '@/types/avatar';

interface UpdateAvatarSettingBody {
  avatarId?: string;
  voiceAgentId?: string | null;
  customName?: string | null;
}

export async function GET() {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const res = await liveAvatarFetch('/v1/avatars');
    if (!res.ok) {
      return Response.json({ error: 'Не удалось загрузить аватары' }, { status: res.status });
    }

    const avatars = ((await res.json()) as LiveAvatarResponse<{ results: Avatar[] }>).data.results;
    const settings = getAllAvatarSettings();

    return Response.json(applyAvatarSettings(avatars, settings));
  } catch (error) {
    console.error('Failed to load admin avatars:', error);
    return Response.json({ error: 'Не удалось загрузить аватары' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const body = (await request.json().catch(() => ({}))) as UpdateAvatarSettingBody;
  if (!body.avatarId) {
    return Response.json({ error: 'avatarId обязателен' }, { status: 400 });
  }

  const updated = setAvatarSettings(body.avatarId, {
    voiceAgentId: body.voiceAgentId,
    customName: body.customName,
  });

  return Response.json({
    avatarId: body.avatarId,
    voiceAgentId: updated.voiceAgentId,
    customName: updated.customName,
  });
}
