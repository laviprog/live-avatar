'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { BASE_PATH } from '@/lib/utils';
import type { UserAvatarOption } from '@/types/avatar';
import type { UserProfile } from '@/types/user';
import { LiveAvatarSession } from './LiveAvatarSession';

const FORM_PREFERENCES_STORAGE_KEY = 'live-avatar:form-preferences';

interface StoredFormPreferences {
  avatarId?: string;
  noInterrupt?: boolean;
}

const readStoredFormPreferences = (): StoredFormPreferences | null => {
  try {
    const rawPreferences = window.localStorage.getItem(FORM_PREFERENCES_STORAGE_KEY);
    if (!rawPreferences) return null;

    const parsedPreferences: unknown = JSON.parse(rawPreferences);
    if (!parsedPreferences || typeof parsedPreferences !== 'object') return null;

    const preferences = parsedPreferences as Record<string, unknown>;
    return {
      avatarId: typeof preferences.avatarId === 'string' ? preferences.avatarId : undefined,
      noInterrupt:
        typeof preferences.noInterrupt === 'boolean' ? preferences.noInterrupt : undefined,
    };
  } catch (error) {
    console.warn('Failed to read form preferences from localStorage:', error);
    return null;
  }
};

const getAvatars = async (): Promise<UserAvatarOption[]> => {
  const res = await fetch(`${BASE_PATH}/api/avatars`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch avatars: ${res.status}`);
  }

  return res.json();
};

const getCurrentUser = async (): Promise<UserProfile | null> => {
  const res = await fetch(`${BASE_PATH}/api/auth/me`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  if (!res.ok) {
    return null;
  }

  return res.json();
};

export const LiveAvatar = () => {
  const router = useRouter();
  const [sessionToken, setSessionToken] = useState('');
  const [startingSession, setStartingSession] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);

  const [isDataLoading, setIsDataLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [formPreferencesReady, setFormPreferencesReady] = useState(false);

  const [avatars, setAvatars] = useState<UserAvatarOption[]>([]);
  const [avatarId, setAvatarId] = useState('');
  const [noInterrupt, setNoInterrupt] = useState(false);

  const isAdmin = user?.role === 'admin';
  const selectedAvatar = avatars.find((avatar) => avatar.id === avatarId);
  const canStart = Boolean(avatarId);

  const loadFormData = useCallback(async () => {
    try {
      setIsDataLoading(true);
      setDataError(null);

      const [fetchedAvatars, fetchedUser] = await Promise.all([getAvatars(), getCurrentUser()]);

      setAvatars(fetchedAvatars);
      setUser(fetchedUser);

      const storedPreferences = readStoredFormPreferences();
      const restoredAvatarId = fetchedAvatars.some(
        (avatar) => avatar.id === storedPreferences?.avatarId
      )
        ? storedPreferences?.avatarId
        : fetchedAvatars[0]?.id;

      setAvatarId(restoredAvatarId ?? '');
      setNoInterrupt(storedPreferences?.noInterrupt ?? false);
      setFormPreferencesReady(true);
    } catch (error) {
      console.error('Failed to load form data:', error);
      setDataError('Не удалось загрузить данные. Попробуйте ещё раз.');
      toast.error('Не удалось загрузить данные формы');
    } finally {
      setIsDataLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFormData();
  }, [loadFormData]);

  useEffect(() => {
    if (!formPreferencesReady) return;

    try {
      window.localStorage.setItem(
        FORM_PREFERENCES_STORAGE_KEY,
        JSON.stringify({
          avatarId,
          noInterrupt,
        } satisfies StoredFormPreferences)
      );
    } catch (error) {
      console.warn('Failed to save form preferences to localStorage:', error);
    }
  }, [avatarId, formPreferencesReady, noInterrupt]);

  const handleStartFullSession = async () => {
    if (!canStart) {
      toast.error('Выберите аватара');
      return;
    }

    setStartingSession(true);
    try {
      const res = await fetch(`${BASE_PATH}/api/start-session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avatarId }),
      });

      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        console.error('Failed to start session', error);
        toast.error(error.error || 'Не удалось начать сессию');
        return;
      }

      const { session_token } = await res.json();
      setSessionToken(session_token);
    } catch (error) {
      console.error('Failed to start session:', error);
      toast.error('Не удалось начать сессию');
    } finally {
      setStartingSession(false);
    }
  };

  const onSessionStopped = () => {
    setSessionToken('');
  };

  const handleLogout = async () => {
    try {
      await fetch(`${BASE_PATH}/api/auth/logout`, { method: 'POST' });
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      router.replace('/login');
      router.refresh();
    }
  };

  if (isDataLoading) {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-4 border-white/20 border-t-white rounded-full animate-spin" />
          <p className="text-white/60 text-lg">Загрузка...</p>
        </div>
      </div>
    );
  }

  if (dataError) {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <div className="flex flex-col items-center gap-4 p-8">
          <p className="text-red-400 text-lg">{dataError}</p>
          <button
            type="button"
            onClick={() => void loadFormData()}
            className="px-6 py-3 rounded-lg cursor-pointer bg-white/10 text-white font-medium border border-white/20 hover:bg-white/20 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 transition-[background-color,transform]"
          >
            Повторить
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col items-center justify-center overflow-y-auto">
      {!sessionToken ? (
        <div className="w-full max-w-2xl flex flex-col items-center gap-6 p-8">
          {user && (
            <div className="w-full flex items-center justify-between text-sm text-white/60">
              <span>
                {user.email}
                {user.role === 'admin' && (
                  <span className="ml-2 px-2 py-0.5 rounded bg-white/10 text-white/80 text-xs">
                    администратор
                  </span>
                )}
              </span>
              <div className="flex items-center gap-4">
                {isAdmin && (
                  <Link
                    href="/admin"
                    className="text-white/70 hover:text-white underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded transition-colors"
                  >
                    Админка
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="cursor-pointer text-white/70 hover:text-white underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded transition-colors"
                >
                  Выйти
                </button>
              </div>
            </div>
          )}

          <div className="text-center mb-2">
            <h1 className="text-4xl font-semibold text-white mb-1">LiveAvatar</h1>
          </div>

          <div className="w-full flex flex-col items-center gap-4">
            <div className="w-full rounded-2xl bg-white/[0.04] p-3 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]">
              <div className="flex min-h-28 items-center gap-4 rounded-xl bg-black/20 p-3">
                <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-white/[0.06] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)]">
                  {selectedAvatar?.previewUrl ? (
                    // biome-ignore lint/performance/noImgElement: preview hosts are provider-controlled
                    <img
                      src={selectedAvatar.previewUrl}
                      alt={`Превью аватара ${selectedAvatar.name}`}
                      className="h-full w-full object-cover outline outline-1 -outline-offset-1 outline-white/10"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-2xl text-white/30">
                      ◉
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <label
                    htmlFor="avatar-select"
                    className="mb-1.5 block text-sm font-medium text-white"
                  >
                    Аватар
                  </label>
                  <select
                    id="avatar-select"
                    value={avatarId}
                    onChange={(e) => setAvatarId(e.target.value)}
                    disabled={avatars.length === 0}
                    className="w-full rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-lg text-white transition-colors focus:border-white/30 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {avatars.length === 0 && <option value="">Нет доступных аватаров</option>}
                    {avatars.map((avatar) => (
                      <option key={avatar.id} value={avatar.id}>
                        {avatar.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <label
              htmlFor="no-interrupt"
              className="w-full flex cursor-pointer items-start gap-3 rounded-lg border border-white/10 bg-white/5 px-4 py-3 transition-colors hover:border-white/20"
            >
              <input
                id="no-interrupt"
                type="checkbox"
                checked={noInterrupt}
                onChange={(e) => setNoInterrupt(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-white"
              />
              <span className="flex flex-col gap-0.5">
                <span className="text-sm font-medium text-white">
                  Не прерывать аватара во время ответа
                </span>
                <span className="text-xs text-white/45">
                  Микрофон отключается, пока аватар говорит
                </span>
              </span>
            </label>
          </div>

          <div className="w-full flex flex-col gap-3">
            <button
              type="button"
              onClick={handleStartFullSession}
              disabled={startingSession || !canStart}
              className="w-full px-6 py-3 rounded-lg cursor-pointer bg-white/10 text-white font-medium text-lg border border-white/20 hover:bg-white/20 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 transition-[background-color,transform] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100"
            >
              {startingSession ? 'Запуск...' : 'Начать сессию'}
            </button>
          </div>
        </div>
      ) : (
        <LiveAvatarSession
          sessionAccessToken={sessionToken}
          onSessionStopped={onSessionStopped}
          noInterrupt={noInterrupt}
        />
      )}
    </div>
  );
};
