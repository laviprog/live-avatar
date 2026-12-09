import { forbidden, unauthorized } from '@/lib/auth/responses';
import { getCurrentUser } from '@/lib/auth/session';
import { isAdmin } from '@/lib/auth/users';
import type { AppUser } from '@/types/user';

export async function requireAdmin(): Promise<
  { user: AppUser; errorResponse?: never } | { user?: never; errorResponse: Response }
> {
  const user = await getCurrentUser();
  if (!user) {
    return { errorResponse: unauthorized() };
  }
  if (!isAdmin(user)) {
    return { errorResponse: forbidden('Требуются права администратора') };
  }
  return { user };
}
