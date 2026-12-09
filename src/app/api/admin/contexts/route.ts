import { requireAdmin } from '@/lib/auth/admin';
import { type LiveAvatarResponse, liveAvatarFetch } from '@/lib/live-avatar/api';
import type { Context } from '@/types/context';

export async function GET() {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const res = await liveAvatarFetch('/v1/contexts');
    if (!res.ok) {
      return Response.json({ error: 'Не удалось загрузить контексты' }, { status: res.status });
    }

    const contexts = ((await res.json()) as LiveAvatarResponse<{ results: Context[] }>).data
      .results;
    return Response.json(contexts);
  } catch (error) {
    console.error('Error getting admin contexts:', error);
    return Response.json({ error: 'Не удалось загрузить контексты' }, { status: 500 });
  }
}
