import type { NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/auth/admin';
import {
  AvatarValidationError,
  createOurAvatar,
  listOurAvatars,
  type SaveOurAvatarInput,
} from '@/lib/live-avatar/avatars-repo';

export async function GET() {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  return Response.json(listOurAvatars());
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await request.json().catch(() => ({}))) as Partial<SaveOurAvatarInput>;
    const created = createOurAvatar({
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
    return Response.json(created, { status: 201 });
  } catch (error) {
    if (error instanceof AvatarValidationError) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    console.error('Failed to create our avatar:', error);
    return Response.json({ error: 'Не удалось создать аватара' }, { status: 500 });
  }
}
