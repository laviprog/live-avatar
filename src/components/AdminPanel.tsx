'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { BASE_PATH } from '@/lib/utils';
import type { Avatar } from '@/types/avatar';
import type { Context } from '@/types/context';
import type { AdminUser, SessionSetup, UserRole } from '@/types/user';
import type { VoiceAgent } from '@/types/voice-agent';

type AdminTab = 'users' | 'avatars';

const ADMIN_TOAST_OPTIONS = { position: 'bottom-right' } as const;

interface UserFormState {
  mode: 'create' | 'edit';
  email: string;
  password: string;
  role: UserRole;
  sessionSetup: SessionSetup;
  avatarIds: string[];
  contextIds: string[];
  voiceAgentIds: string[];
}

const EMPTY_FORM: UserFormState = {
  mode: 'create',
  email: '',
  password: '',
  role: 'user',
  sessionSetup: 'persona',
  avatarIds: [],
  contextIds: [],
  voiceAgentIds: [],
};

const toggleId = (list: string[], id: string): string[] =>
  list.includes(id) ? list.filter((item) => item !== id) : [...list, id];

export function AdminPanel({ currentUserEmail }: { currentUserEmail: string }) {
  const [tab, setTab] = useState<AdminTab>('users');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [avatars, setAvatars] = useState<Avatar[]>([]);
  const [voiceAgents, setVoiceAgents] = useState<VoiceAgent[]>([]);
  const [contexts, setContexts] = useState<Context[]>([]);

  const [form, setForm] = useState<UserFormState | null>(null);
  const [savingUser, setSavingUser] = useState(false);
  const [deletingEmail, setDeletingEmail] = useState<string | null>(null);
  const [savingAvatarId, setSavingAvatarId] = useState<string | null>(null);
  const [draftNames, setDraftNames] = useState<Record<string, string>>({});

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [usersRes, avatarsRes, agentsRes, contextsRes] = await Promise.all([
        fetch(`${BASE_PATH}/api/admin/users`),
        fetch(`${BASE_PATH}/api/admin/avatars`),
        fetch(`${BASE_PATH}/api/admin/voice-agents`),
        fetch(`${BASE_PATH}/api/admin/contexts`),
      ]);

      if (!usersRes.ok || !avatarsRes.ok || !agentsRes.ok || !contextsRes.ok) {
        throw new Error('Failed to load admin data');
      }

      const [usersData, avatarsData, agentsData, contextsData] = await Promise.all([
        usersRes.json() as Promise<AdminUser[]>,
        avatarsRes.json() as Promise<Avatar[]>,
        agentsRes.json() as Promise<VoiceAgent[]>,
        contextsRes.json() as Promise<Context[]>,
      ]);

      setUsers(usersData);
      setAvatars(avatarsData);
      setVoiceAgents(agentsData);
      setContexts(contextsData);
    } catch (err) {
      console.error('Failed to load admin panel data:', err);
      setError('Не удалось загрузить данные админки.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form || savingUser) return;

    setSavingUser(true);
    try {
      const isCreate = form.mode === 'create';
      const url = isCreate
        ? `${BASE_PATH}/api/admin/users`
        : `${BASE_PATH}/api/admin/users/${encodeURIComponent(form.email)}`;
      const method = isCreate ? 'POST' : 'PATCH';

      const payload = isCreate
        ? {
            email: form.email,
            password: form.password,
            role: form.role,
            sessionSetup: form.sessionSetup,
            avatarIds: form.avatarIds,
            contextIds: form.contextIds,
            voiceAgentIds: form.voiceAgentIds,
          }
        : {
            ...(form.password ? { password: form.password } : {}),
            role: form.role,
            sessionSetup: form.sessionSetup,
            avatarIds: form.avatarIds,
            contextIds: form.contextIds,
            voiceAgentIds: form.voiceAgentIds,
          };

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || 'Не удалось сохранить пользователя', ADMIN_TOAST_OPTIONS);
        return;
      }

      const savedUser = data as AdminUser;
      setUsers((prev) =>
        isCreate
          ? [...prev, savedUser]
          : prev.map((u) => (u.email === savedUser.email ? savedUser : u))
      );
      setForm(null);
      toast.success(
        isCreate ? 'Пользователь создан' : 'Пользователь обновлён',
        ADMIN_TOAST_OPTIONS
      );
    } catch (err) {
      console.error('Failed to save user:', err);
      toast.error('Не удалось сохранить пользователя', ADMIN_TOAST_OPTIONS);
    } finally {
      setSavingUser(false);
    }
  };

  const handleDeleteUser = async (email: string) => {
    setDeletingEmail(email);
    try {
      const res = await fetch(`${BASE_PATH}/api/admin/users/${encodeURIComponent(email)}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || 'Не удалось удалить пользователя', ADMIN_TOAST_OPTIONS);
        return;
      }

      setUsers((prev) => prev.filter((u) => u.email !== email));
      toast.success('Пользователь удалён', ADMIN_TOAST_OPTIONS);
    } catch (err) {
      console.error('Failed to delete user:', err);
      toast.error('Не удалось удалить пользователя', ADMIN_TOAST_OPTIONS);
    } finally {
      setDeletingEmail(null);
    }
  };

  const updateAvatarSettings = async (
    avatarId: string,
    payload: { voiceAgentId?: string | null; customName?: string | null }
  ) => {
    setSavingAvatarId(avatarId);

    try {
      const res = await fetch(`${BASE_PATH}/api/admin/avatars`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avatarId, ...payload }),
      });

      if (!res.ok) {
        toast.error('Не удалось сохранить настройку аватара', ADMIN_TOAST_OPTIONS);
        return;
      }

      const data = (await res.json()) as {
        avatarId: string;
        voiceAgentId: string | null;
        customName: string | null;
      };

      setAvatars((prev) =>
        prev.map((avatar) => {
          if (avatar.id !== avatarId) return avatar;
          const originalName = avatar.originalName ?? avatar.name;
          return {
            ...avatar,
            originalName,
            customName: data.customName,
            name: data.customName || originalName,
            customVoiceAgentId: data.voiceAgentId,
          };
        })
      );
      if (payload.customName !== undefined) {
        setDraftNames((prev) => {
          const next = { ...prev };
          delete next[avatarId];
          return next;
        });
      }
      toast.success('Настройка аватара сохранена', ADMIN_TOAST_OPTIONS);
    } catch (err) {
      console.error('Failed to update avatar setting:', err);
      toast.error('Не удалось сохранить настройку аватара', ADMIN_TOAST_OPTIONS);
    } finally {
      setSavingAvatarId(null);
    }
  };

  if (loading) {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-4 border-white/20 border-t-white rounded-full animate-spin" />
          <p className="text-white/60 text-lg">Загрузка админ-панели...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <div className="flex flex-col items-center gap-4 p-8">
          <p className="text-red-400 text-lg">{error}</p>
          <button
            type="button"
            onClick={() => void loadAll()}
            className="px-6 py-3 rounded-lg cursor-pointer bg-white/10 text-white font-medium border border-white/20 hover:bg-white/20 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 transition-[background-color,transform]"
          >
            Повторить
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-4xl flex flex-col gap-6 p-6 sm:p-8">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold text-white">Админ-панель</h1>
            <p className="text-sm text-white/50 mt-0.5">{currentUserEmail}</p>
          </div>
          <Link
            href="/"
            className="min-h-10 inline-flex items-center px-4 py-2 rounded-lg bg-white/10 text-white text-sm font-medium border border-white/15 hover:bg-white/15 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 transition-[background-color,transform]"
          >
            ← К аватару
          </Link>
        </div>

        {/* Tabs */}
        <div className="flex rounded-xl bg-white/[0.04] p-1 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]">
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`min-h-10 flex-1 rounded-lg px-4 text-sm font-medium cursor-pointer transition-[background-color,color,transform] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
              tab === 'users'
                ? 'bg-white text-black shadow-sm'
                : 'text-white/60 hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            Пользователи <span className="ml-1.5 tabular-nums opacity-60">{users.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('avatars')}
            className={`min-h-10 flex-1 rounded-lg px-4 text-sm font-medium cursor-pointer transition-[background-color,color,transform] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
              tab === 'avatars'
                ? 'bg-white text-black shadow-sm'
                : 'text-white/60 hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            Аватары <span className="ml-1.5 tabular-nums opacity-60">{avatars.length}</span>
          </button>
        </div>

        {/* Users Tab */}
        {tab === 'users' && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-white/60">
                Управление учётными записями и доступом к аватарам
              </p>
              {!form && (
                <button
                  type="button"
                  onClick={() => setForm(EMPTY_FORM)}
                  className="min-h-10 px-4 py-2 rounded-lg cursor-pointer bg-white text-black text-sm font-medium hover:bg-gray-100 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 transition-[background-color,transform]"
                >
                  + Добавить пользователя
                </button>
              )}
            </div>

            {form && (
              <form
                onSubmit={handleSaveUser}
                className="rounded-2xl bg-white/[0.04] p-5 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)] flex flex-col gap-4"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-medium text-white">
                    {form.mode === 'create'
                      ? 'Новый пользователь'
                      : `Редактирование: ${form.email}`}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setForm(null)}
                    className="text-sm text-white/60 hover:text-white cursor-pointer"
                  >
                    Отмена
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="admin-user-email"
                      className="block mb-1 text-sm font-medium text-white"
                    >
                      Email
                    </label>
                    <input
                      id="admin-user-email"
                      type="email"
                      required
                      disabled={form.mode === 'edit'}
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="user@example.com"
                      className="w-full px-3 py-2.5 rounded-lg bg-black/30 text-white text-sm border border-white/10 focus:outline-none focus:border-white/30 disabled:opacity-50"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="admin-user-password"
                      className="block mb-1 text-sm font-medium text-white"
                    >
                      Пароль
                    </label>
                    <input
                      id="admin-user-password"
                      type="password"
                      required={form.mode === 'create'}
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      placeholder={
                        form.mode === 'edit'
                          ? 'Оставьте пустым, чтобы не менять'
                          : 'Минимум 1 символ'
                      }
                      className="w-full px-3 py-2.5 rounded-lg bg-black/30 text-white text-sm border border-white/10 focus:outline-none focus:border-white/30"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="admin-user-role"
                      className="block mb-1 text-sm font-medium text-white"
                    >
                      Роль
                    </label>
                    <select
                      id="admin-user-role"
                      value={form.role}
                      onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
                      className="w-full px-3 py-2.5 rounded-lg bg-black/30 text-white text-sm border border-white/10 focus:outline-none focus:border-white/30"
                    >
                      <option value="user">Пользователь</option>
                      <option value="admin">Администратор</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="admin-user-setup"
                      className="block mb-1 text-sm font-medium text-white"
                    >
                      Режим по умолчанию
                    </label>
                    <select
                      id="admin-user-setup"
                      value={form.sessionSetup}
                      onChange={(e) =>
                        setForm({ ...form, sessionSetup: e.target.value as SessionSetup })
                      }
                      className="w-full px-3 py-2.5 rounded-lg bg-black/30 text-white text-sm border border-white/10 focus:outline-none focus:border-white/30"
                    >
                      <option value="persona">Голос аватара + контекст</option>
                      <option value="voiceAgent">Голосовые агенты</option>
                    </select>
                  </div>
                </div>

                {form.role === 'user' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/10">
                    <div>
                      <p className="text-sm font-medium text-white mb-2">Доступные аватары</p>
                      <div className="max-h-48 overflow-y-auto flex flex-col gap-1.5 rounded-lg bg-black/25 p-3 border border-white/10">
                        {avatars.length === 0 && (
                          <p className="text-xs text-white/40">Нет доступных аватаров</p>
                        )}
                        {avatars.map((avatar) => (
                          <label
                            key={avatar.id}
                            className="flex items-center gap-2 text-sm text-white/85 cursor-pointer hover:text-white"
                          >
                            <input
                              type="checkbox"
                              checked={form.avatarIds.includes(avatar.id)}
                              onChange={() =>
                                setForm({ ...form, avatarIds: toggleId(form.avatarIds, avatar.id) })
                              }
                              className="h-4 w-4 accent-white cursor-pointer"
                            />
                            <span className="truncate">{avatar.name}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="text-sm font-medium text-white mb-2">
                        {form.sessionSetup === 'voiceAgent'
                          ? 'Доступные голосовые агенты'
                          : 'Доступные контексты'}
                      </p>
                      <div className="max-h-48 overflow-y-auto flex flex-col gap-1.5 rounded-lg bg-black/25 p-3 border border-white/10">
                        {form.sessionSetup === 'voiceAgent' ? (
                          voiceAgents.length === 0 ? (
                            <p className="text-xs text-white/40">Нет голосовых агентов</p>
                          ) : (
                            voiceAgents.map((agent) => (
                              <label
                                key={agent.id}
                                className="flex items-center gap-2 text-sm text-white/85 cursor-pointer hover:text-white"
                              >
                                <input
                                  type="checkbox"
                                  checked={form.voiceAgentIds.includes(agent.id)}
                                  onChange={() =>
                                    setForm({
                                      ...form,
                                      voiceAgentIds: toggleId(form.voiceAgentIds, agent.id),
                                    })
                                  }
                                  className="h-4 w-4 accent-white cursor-pointer"
                                />
                                <span className="truncate">{agent.name}</span>
                              </label>
                            ))
                          )
                        ) : contexts.length === 0 ? (
                          <p className="text-xs text-white/40">Нет контекстов</p>
                        ) : (
                          contexts.map((context) => (
                            <label
                              key={context.id}
                              className="flex items-center gap-2 text-sm text-white/85 cursor-pointer hover:text-white"
                            >
                              <input
                                type="checkbox"
                                checked={form.contextIds.includes(context.id)}
                                onChange={() =>
                                  setForm({
                                    ...form,
                                    contextIds: toggleId(form.contextIds, context.id),
                                  })
                                }
                                className="h-4 w-4 accent-white cursor-pointer"
                              />
                              <span className="truncate">{context.name}</span>
                            </label>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setForm(null)}
                    className="min-h-10 px-4 py-2 rounded-lg cursor-pointer bg-white/10 text-white text-sm font-medium hover:bg-white/15 active:scale-[0.96] transition-[background-color,transform]"
                  >
                    Отмена
                  </button>
                  <button
                    type="submit"
                    disabled={savingUser}
                    className="min-h-10 px-5 py-2 rounded-lg cursor-pointer bg-white text-black text-sm font-medium hover:bg-gray-100 active:scale-[0.96] disabled:opacity-50 transition-[background-color,transform]"
                  >
                    {savingUser ? 'Сохранение...' : 'Сохранить'}
                  </button>
                </div>
              </form>
            )}

            <div className="flex flex-col gap-2">
              {users.map((user) => {
                const isSelf = user.email === currentUserEmail.toLowerCase();
                return (
                  <div
                    key={user.email}
                    className="rounded-xl bg-white/[0.04] p-4 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)] flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-white truncate">{user.email}</span>
                        <span
                          className={`px-2 py-0.5 rounded text-xs font-medium ${
                            user.role === 'admin'
                              ? 'bg-white/15 text-white'
                              : 'bg-white/5 text-white/60'
                          }`}
                        >
                          {user.role === 'admin' ? 'администратор' : 'пользователь'}
                        </span>
                      </div>
                      <p className="text-xs text-white/45 mt-1">
                        {user.role === 'admin'
                          ? 'Полный доступ ко всем аватарам и контекстам'
                          : `Аватаров: ${user.avatarIds.length} · ${
                              user.sessionSetup === 'voiceAgent'
                                ? `Агентов: ${user.voiceAgentIds.length}`
                                : `Контекстов: ${user.contextIds.length}`
                            }`}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setForm({
                            mode: 'edit',
                            email: user.email,
                            password: '',
                            role: user.role,
                            sessionSetup: user.sessionSetup,
                            avatarIds: user.avatarIds,
                            contextIds: user.contextIds,
                            voiceAgentIds: user.voiceAgentIds,
                          })
                        }
                        className="min-h-9 px-3 py-1.5 rounded-lg cursor-pointer bg-white/10 text-white text-xs font-medium hover:bg-white/15 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 transition-[background-color,transform]"
                      >
                        Редактировать
                      </button>
                      {!isSelf && (
                        <button
                          type="button"
                          disabled={deletingEmail === user.email}
                          onClick={() => void handleDeleteUser(user.email)}
                          className="min-h-9 px-3 py-1.5 rounded-lg cursor-pointer bg-red-500/10 text-red-400 border border-red-500/20 text-xs font-medium hover:bg-red-500/20 active:scale-[0.96] disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400/50 transition-[background-color,transform]"
                        >
                          {deletingEmail === user.email ? 'Удаление...' : 'Удалить'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Avatars Tab */}
        {tab === 'avatars' && (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-white/60">
              Задайте кастомное имя или назначьте голосового агента для аватара — он переопределит
              голос по умолчанию и выбор контекста при запуске сессии.
            </p>
            {avatars.map((avatar) => {
              const originalName = avatar.originalName ?? avatar.name;
              const currentCustomName = avatar.customName ?? '';
              const draftName = draftNames[avatar.id] ?? currentCustomName;
              const isNameDirty = draftName.trim() !== currentCustomName;

              return (
                <div
                  key={avatar.id}
                  className="rounded-xl bg-white/[0.04] p-4 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)] flex flex-col gap-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-white/[0.06] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)]">
                        {avatar.preview_url ? (
                          // biome-ignore lint/performance/noImgElement: preview hosts are provider-controlled
                          <img
                            src={avatar.preview_url}
                            alt={avatar.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-white/30">
                            ◉
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-white truncate">{avatar.name}</p>
                        {avatar.customName && (
                          <p className="text-xs text-white/40 truncate">HeyGen: {originalName}</p>
                        )}
                        <p className="text-xs text-white/45 truncate mt-0.5">
                          Голос по умолчанию: {avatar.default_voice?.name ?? 'не задан'}
                        </p>
                      </div>
                    </div>

                    <div className="w-full sm:w-72 shrink-0">
                      <select
                        aria-label={`Голосовой агент для ${avatar.name}`}
                        value={avatar.customVoiceAgentId ?? ''}
                        disabled={savingAvatarId === avatar.id}
                        onChange={(e) =>
                          void updateAvatarSettings(avatar.id, {
                            voiceAgentId: e.target.value || null,
                          })
                        }
                        className="w-full px-3 py-2.5 rounded-lg bg-black/30 text-white text-sm border border-white/10 focus:outline-none focus:border-white/30 disabled:opacity-50"
                      >
                        <option value="">По умолчанию (голос аватара)</option>
                        {voiceAgents.map((agent) => (
                          <option key={agent.id} value={agent.id}>
                            {agent.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-white/10">
                    <input
                      type="text"
                      aria-label={`Кастомное имя для ${originalName}`}
                      value={draftName}
                      disabled={savingAvatarId === avatar.id}
                      onChange={(e) =>
                        setDraftNames((prev) => ({ ...prev, [avatar.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && isNameDirty && savingAvatarId !== avatar.id) {
                          void updateAvatarSettings(avatar.id, { customName: draftName || null });
                        }
                      }}
                      placeholder={`Кастомное имя (в HeyGen: ${originalName})`}
                      className="min-h-10 min-w-0 flex-1 px-3 py-2 rounded-lg bg-black/30 text-white text-sm border border-white/10 placeholder:text-white/35 focus:outline-none focus:border-white/30 disabled:opacity-50"
                    />
                    <button
                      type="button"
                      disabled={!isNameDirty || savingAvatarId === avatar.id}
                      onClick={() =>
                        void updateAvatarSettings(avatar.id, { customName: draftName || null })
                      }
                      className="min-h-10 px-4 py-2 rounded-lg cursor-pointer bg-white/10 text-white text-sm font-medium hover:bg-white/15 active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 transition-[background-color,transform]"
                    >
                      Сохранить имя
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
