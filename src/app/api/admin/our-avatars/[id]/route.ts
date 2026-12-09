import type { NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/auth/admin';
import {
  AvatarNotFoundError,
  AvatarValidationError,
  deleteOurAvatar,
  type SaveOurAvatarInput,
  updateOurAvatar,
} from '@/lib/live-avatar/avatars-repo';

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    const body = (await request.json().catch(() => ({}))) as Partial<SaveOurAvatarInput>;
    const updated = updateOurAvatar(id, {
      name: body.name ?? '',
      liveAvatarId: body.liveAvatarId ?? '',
      mode: body.mode === 'voiceAgent' ? 'voiceAgent' : 'persona',
      voiceId: body.voiceId,
      voiceName: body.voiceName,
      contextId: body.contextId,
      voiceAgentId: body.voiceAgentId,
      language: body.language,
      previewUrl: body.previewUrl,
    });
    return Response.json(updated);
  } catch (error) {
    if (error instanceof AvatarNotFoundError) {
      return Response.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof AvatarValidationError) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    console.error('Failed to update our avatar:', error);
    return Response.json({ error: 'Не удалось обновить аватара' }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    deleteOurAvatar(id);
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof AvatarNotFoundError) {
      return Response.json({ error: error.message }, { status: 404 });
    }
    console.error('Failed to delete our avatar:', error);
    return Response.json({ error: 'Не удалось удалить аватара' }, { status: 500 });
  }
}
