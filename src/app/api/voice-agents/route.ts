import { forbidden, unauthorized } from '@/lib/auth/responses';
import { getCurrentUser } from '@/lib/auth/session';
import { getSessionSetup, isAdmin } from '@/lib/auth/users';
import { listVoiceAgents, VoiceAgentsApiError } from '@/lib/live-avatar/voice-agents';

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorized();
    if (getSessionSetup(user) !== 'voiceAgent') return forbidden();

    const agents = await listVoiceAgents('private');
    if (!isAdmin(user)) {
      // Regular users only see explicitly allowed agents from the account's own space
      return Response.json(agents.filter((a) => user.voiceAgentIds?.includes(a.id)));
    }

    return Response.json(agents);
  } catch (error) {
    console.error('Error getting voice agents:', error);
    const status = error instanceof VoiceAgentsApiError ? error.status : 500;
    return Response.json({ error: 'Не удалось загрузить голосовых агентов' }, { status });
  }
}
