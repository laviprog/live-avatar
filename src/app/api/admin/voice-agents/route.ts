import { requireAdmin } from '@/lib/auth/admin';
import { listVoiceAgents, VoiceAgentsApiError } from '@/lib/live-avatar/voice-agents';

export async function GET() {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const privateAgents = await listVoiceAgents('private');
    return Response.json(privateAgents);
  } catch (error) {
    console.error('Error getting admin voice agents:', error);
    const status = error instanceof VoiceAgentsApiError ? error.status : 500;
    return Response.json({ error: 'Не удалось загрузить голосовых агентов' }, { status });
  }
}
