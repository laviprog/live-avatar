import { unauthorized } from '@/lib/auth/responses';
import { getCurrentUser } from '@/lib/auth/session';
import { isAdmin } from '@/lib/auth/users';
import { listUserAvatarOptions } from '@/lib/live-avatar/avatars-repo';

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorized();

    const avatars = listUserAvatarOptions(isAdmin(user) ? undefined : (user.avatarIds ?? []));
    return Response.json(avatars);
  } catch (error) {
    console.error('Error getting avatars data:', error);
    return Response.json({ error: 'Не удалось загрузить аватары' }, { status: 500 });
  }
}
