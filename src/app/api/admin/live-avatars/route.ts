import type { NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/auth/admin';
import { type LiveAvatarResponse, liveAvatarFetch } from '@/lib/live-avatar/api';
import { getPublicAvatarPage, PublicAvatarsApiError } from '@/lib/live-avatar/public-avatars';
import type { Avatar } from '@/types/avatar';

export async function GET(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const source = request.nextUrl.searchParams.get('source') === 'public' ? 'public' : 'personal';

  try {
    if (source === 'public') {
      const page = Number(request.nextUrl.searchParams.get('page') ?? '1') || 1;
      const pageSize = Math.min(
        Number(request.nextUrl.searchParams.get('page_size') ?? '100') || 100,
        100
      );
      const publicPage = await getPublicAvatarPage(page, pageSize);
      return Response.json(publicPage);
    }

    const res = await liveAvatarFetch('/v1/avatars');
    if (!res.ok) {
      return Response.json({ error: 'Не удалось загрузить аватары' }, { status: res.status });
    }
    const avatars = ((await res.json()) as LiveAvatarResponse<{ results: Avatar[] }>).data.results;
    return Response.json({
      count: avatars.length,
      next: null,
      previous: null,
      results: avatars,
    });
  } catch (error) {
    if (error instanceof PublicAvatarsApiError) {
      return Response.json({ error: 'Не удалось загрузить аватары' }, { status: error.status });
    }
    console.error('Failed to load LiveAvatar catalog:', error);
    return Response.json({ error: 'Не удалось загрузить аватары' }, { status: 500 });
  }
}
