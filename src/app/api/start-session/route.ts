import type { NextRequest } from 'next/server';
import { forbidden, unauthorized } from '@/lib/auth/responses';
import { getCurrentUser } from '@/lib/auth/session';
import { isAdmin } from '@/lib/auth/users';
import { type LiveAvatarResponse, liveAvatarFetch } from '@/lib/live-avatar/api';
import { getOurAvatarById } from '@/lib/live-avatar/avatars-repo';
import { getVoiceAgent, SUPPORTED_AGENT_TYPE } from '@/lib/live-avatar/voice-agents';

interface StartSessionRequestBody {
  avatarId?: string;
}

interface SessionTokenData {
  session_token: string;
  session_id: string;
}

const START_FAILED = 'Не удалось начать сессию';
const badRequest = (error: string) => Response.json({ error }, { status: 400 });

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorized();

    const body: StartSessionRequestBody = await request.json().catch(() => ({}));
    const avatarId = body.avatarId?.trim();
    if (!avatarId) return badRequest('Выберите аватара');

    if (!isAdmin(user) && !user.avatarIds?.includes(avatarId)) {
      return forbidden('Доступ к аватару запрещён');
    }

    const avatar = getOurAvatarById(avatarId);
    if (!avatar) {
      return badRequest('Аватар не найден');
    }

    if (avatar.mode === 'voiceAgent') {
      if (!avatar.voiceAgentId) {
        return badRequest('У аватара не задан голосовой агент');
      }
      const agent = await getVoiceAgent(avatar.voiceAgentId);
      if (!agent) return badRequest('Голосовой агент не найден');
      if (agent.agent_type !== SUPPORTED_AGENT_TYPE) {
        return badRequest('Поддерживаются только агенты типа LiveAvatar');
      }
    } else if (!avatar.voiceId) {
      return badRequest('У аватара не задан голос');
    }

    const res = await liveAvatarFetch('/v1/sessions/token', {
      method: 'POST',
      body: JSON.stringify({
        mode: 'FULL',
        avatar_id: avatar.liveAvatarId,
        ...(avatar.mode === 'voiceAgent'
          ? { voice_agent: { id: avatar.voiceAgentId, language: avatar.language } }
          : {
              avatar_persona: {
                voice_id: avatar.voiceId,
                ...(avatar.contextId && { context_id: avatar.contextId }),
                language: avatar.language,
              },
            }),
      }),
    });

    if (!res.ok) {
      console.error('Session token request failed:', res.status, await res.text());
      return Response.json({ error: START_FAILED }, { status: res.status });
    }

    const { data } = (await res.json()) as LiveAvatarResponse<SessionTokenData>;
    if (!data?.session_token) {
      return Response.json({ error: START_FAILED }, { status: 502 });
    }

    return Response.json({ session_token: data.session_token, session_id: data.session_id });
  } catch (error) {
    console.error('Error retrieving session token:', error);
    return Response.json({ error: START_FAILED }, { status: 500 });
  }
}
