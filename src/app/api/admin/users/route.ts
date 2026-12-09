import type { NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/auth/admin';
import {
  createUser,
  listAdminUsers,
  UserConflictError,
  UserValidationError,
} from '@/lib/auth/users';
import type { SessionSetup, UserRole } from '@/types/user';

interface CreateUserBody {
  email?: string;
  password?: string;
  role?: UserRole;
  sessionSetup?: SessionSetup;
  avatarIds?: string[];
  contextIds?: string[];
  voiceAgentIds?: string[];
}

export async function GET() {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  return Response.json(listAdminUsers());
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await request.json().catch(() => ({}))) as CreateUserBody;
    const created = createUser({
      email: body.email ?? '',
      password: body.password ?? '',
      role: body.role,
      sessionSetup: body.sessionSetup,
      avatarIds: Array.isArray(body.avatarIds) ? body.avatarIds : [],
      contextIds: Array.isArray(body.contextIds) ? body.contextIds : [],
      voiceAgentIds: Array.isArray(body.voiceAgentIds) ? body.voiceAgentIds : [],
    });

    return Response.json(created, { status: 201 });
  } catch (error) {
    if (error instanceof UserConflictError) {
      return Response.json({ error: error.message }, { status: 409 });
    }
    if (error instanceof UserValidationError) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    console.error('Failed to create user:', error);
    return Response.json({ error: 'Не удалось создать пользователя' }, { status: 500 });
  }
}
