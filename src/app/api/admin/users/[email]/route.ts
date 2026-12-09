import type { NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/auth/admin';
import { deleteUser, UserNotFoundError, UserValidationError, updateUser } from '@/lib/auth/users';
import type { SessionSetup, UserRole } from '@/types/user';

interface UpdateUserBody {
  password?: string;
  role?: UserRole;
  sessionSetup?: SessionSetup;
  avatarIds?: string[];
  contextIds?: string[];
  voiceAgentIds?: string[];
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ email: string }> }) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { email } = await context.params;
    const targetEmail = decodeURIComponent(email);
    const body = (await request.json().catch(() => ({}))) as UpdateUserBody;

    const updated = updateUser(
      targetEmail,
      {
        password: body.password,
        role: body.role,
        sessionSetup: body.sessionSetup,
        avatarIds: Array.isArray(body.avatarIds) ? body.avatarIds : undefined,
        contextIds: Array.isArray(body.contextIds) ? body.contextIds : undefined,
        voiceAgentIds: Array.isArray(body.voiceAgentIds) ? body.voiceAgentIds : undefined,
      },
      auth.user.email
    );

    return Response.json(updated);
  } catch (error) {
    if (error instanceof UserNotFoundError) {
      return Response.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof UserValidationError) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    console.error('Failed to update user:', error);
    return Response.json({ error: 'Не удалось обновить пользователя' }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ email: string }> }
) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { email } = await context.params;
    const targetEmail = decodeURIComponent(email);
    deleteUser(targetEmail, auth.user.email);
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof UserNotFoundError) {
      return Response.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof UserValidationError) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    console.error('Failed to delete user:', error);
    return Response.json({ error: 'Не удалось удалить пользователя' }, { status: 500 });
  }
}
