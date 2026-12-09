import type { NextRequest } from 'next/server';
import { forbidden, unauthorized } from '@/lib/auth/responses';
import { getCurrentUser } from '@/lib/auth/session';
import { getSessionSetup, isAdmin } from '@/lib/auth/users';
import { type LiveAvatarResponse, liveAvatarFetch } from '@/lib/live-avatar/api';
import { getAvatarSetting } from '@/lib/live-avatar/avatar-settings';
import { getVoiceAgent, SUPPORTED_AGENT_TYPE } from '@/lib/live-avatar/voice-agents';

interface StartSessionRequestBody {
  avatarId?: string;
  language?: string;
  voiceAgentId?: string | null;
  voiceId?: string;
  contextId?: string | null;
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
    const { avatarId, language, voiceAgentId, voiceId, contextId } = body;
    if (!avatarId || !language) return badRequest('Аватар и язык обязательны');

    const avatarCustomVoiceAgentId = getAvatarSetting(avatarId);
    let effectiveVoiceAgentId: string | null = null;

    if (avatarCustomVoiceAgentId) {
      if (!isAdmin(user) && !user.avatarIds?.includes(avatarId)) {
        return forbidden('Доступ к аватару запрещён');
      }
      effectiveVoiceAgentId = avatarCustomVoiceAgentId;
    } else {
      const setup = getSessionSetup(user);
      if (setup === 'voiceAgent' && !voiceAgentId) return badRequest('Выберите голосового агента');
      if (setup === 'persona' && voiceAgentId) {
        return badRequest('Голосовые агенты недоступны для этого пользователя');
      }
      if (setup === 'persona' && !voiceId) return badRequest('Голос аватара обязателен');

      if (!isAdmin(user)) {
        const allowed =
          user.avatarIds?.includes(avatarId) &&
          (voiceAgentId
            ? user.voiceAgentIds?.includes(voiceAgentId)
            : !contextId || user.contextIds?.includes(contextId));
        if (!allowed) return forbidden('Доступ к аватару, агенту или контексту запрещён');
      }
      effectiveVoiceAgentId = voiceAgentId ?? null;
    }

    if (effectiveVoiceAgentId) {
      const agent = await getVoiceAgent(effectiveVoiceAgentId);
      if (!agent) return badRequest('Голосовой агент не найден');
      if (agent.agent_type !== SUPPORTED_AGENT_TYPE) {
        return badRequest('Поддерживаются только агенты типа LiveAvatar');
      }
    }

    const res = await liveAvatarFetch('/v1/sessions/token', {
      method: 'POST',
      body: JSON.stringify({
        mode: 'FULL',
        avatar_id: avatarId,
        ...(effectiveVoiceAgentId
          ? { voice_agent: { id: effectiveVoiceAgentId, language } }
          : {
              avatar_persona: {
                voice_id: voiceId,
                ...(contextId && { context_id: contextId }),
                language,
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
