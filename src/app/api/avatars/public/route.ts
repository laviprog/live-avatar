import type { NextRequest } from 'next/server';
import { forbidden, unauthorized } from '@/lib/auth/responses';
import { getCurrentUser } from '@/lib/auth/session';
import { isAdmin } from '@/lib/auth/users';
import { applyAvatarSettings, getAllAvatarSettings } from '@/lib/live-avatar/avatar-settings';
import { getPublicAvatarPage, PublicAvatarsApiError } from '@/lib/live-avatar/public-avatars';

const DEFAULT_PAGE_SIZE = 24;
const MAX_PAGE_SIZE = 100;

const parsePositiveInteger = (value: string | null, fallback: number) => {
  if (value === null) return fallback;

  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorized();
    // The public catalog is admin-only: regular users work with their assigned avatars.
    if (!isAdmin(user)) return forbidden();

    const page = parsePositiveInteger(request.nextUrl.searchParams.get('page'), 1);
    const pageSize = parsePositiveInteger(
      request.nextUrl.searchParams.get('page_size'),
      DEFAULT_PAGE_SIZE
    );

    if (page === null || pageSize === null || pageSize > MAX_PAGE_SIZE) {
      return Response.json(
        {
          error: `page и page_size должны быть положительными целыми числами; page_size не должен превышать ${MAX_PAGE_SIZE}`,
        },
        { status: 400 }
      );
    }

    const avatars = await getPublicAvatarPage(page, pageSize);
    const settings = getAllAvatarSettings();
    return Response.json({
      ...avatars,
      results: applyAvatarSettings(avatars.results, settings),
    });
  } catch (error) {
    console.error('Error getting public avatars data:', error);

    if (error instanceof PublicAvatarsApiError) {
      return Response.json(
        { error: 'Не удалось загрузить публичные аватары' },
        { status: error.status }
      );
    }

    return Response.json({ error: 'Не удалось загрузить публичные аватары' }, { status: 500 });
  }
}
