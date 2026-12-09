export interface Voice {
  id: string;
  name: string;
}

export interface Avatar {
  id: string;
  space_id: string | null;
  type: string;
  status: string;
  name: string;
  originalName?: string;
  customName?: string | null;
  preview_url: string;
  is_expired: boolean;
  default_voice: Voice | null;
  customVoiceAgentId?: string | null;
  created_at: string;
  updated_at: string;
  error_message: string | null;
}

export interface AvatarPage {
  count: number;
  next: string | null;
  previous: string | null;
  results: Avatar[];
}

export type AvatarSource = 'personal' | 'public';

export type AvatarMode = 'persona' | 'voiceAgent';

export interface OurAvatar {
  id: string;
  name: string;
  liveAvatarId: string;
  mode: AvatarMode;
  voiceId: string | null;
  voiceName: string | null;
  contextId: string | null;
  voiceAgentId: string | null;
  language: string;
  previewUrl: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserAvatarOption {
  id: string;
  name: string;
  previewUrl: string;
  mode: AvatarMode;
}
