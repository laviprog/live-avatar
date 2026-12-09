'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { LANGUAGE_LIST } from '@/data/languages';
import { BASE_PATH } from '@/lib/utils';
import type { Avatar, AvatarMode, AvatarPage, AvatarSource, OurAvatar } from '@/types/avatar';
import type { Context } from '@/types/context';
import type { AdminUser, UserRole } from '@/types/user';
import type { VoiceAgent } from '@/types/voice-agent';

type AdminTab = 'avatars' | 'users';

const ADMIN_TOAST_OPTIONS = { position: 'bottom-right' } as const;

interface UserFormState {
  mode: 'create' | 'edit';
  email: string;
  password: string;
  role: UserRole;
  avatarIds: string[];
}

interface AvatarFormState {
  editId: string | null;
  name: string;
  liveAvatarId: string;
  previewUrl: string;
  mode: AvatarMode;
  voiceId: string;
  voiceName: string;
  contextId: string;
  voiceAgentId: string;
  language: string;
}

const EMPTY_USER_FORM: UserFormState = {
  mode: 'create',
  email: '',
  password: '',
  role: 'user',
  avatarIds: [],
};

const createEmptyAvatarForm = (defaultAgentId = ''): AvatarFormState => ({
  editId: null,
  name: '',
  liveAvatarId: '',
  previewUrl: '',
  mode: 'persona',
  voiceId: '',
  voiceName: '',
  contextId: '',
  voiceAgentId: defaultAgentId,
  language: 'ru',
});

const toggleId = (list: string[], id: string): string[] =>
  list.includes(id) ? list.filter((item) => item !== id) : [...list, id];

export function AdminPanel({ currentUserEmail }: { currentUserEmail: string }) {
  const [tab, setTab] = useState<AdminTab>('avatars');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [ourAvatars, setOurAvatars] = useState<OurAvatar[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [personalLiveAvatars, setPersonalLiveAvatars] = useState<Avatar[]>([]);
  const [publicLiveAvatars, setPublicLiveAvatars] = useState<Avatar[]>([]);
  const [publicLoaded, setPublicLoaded] = useState(false);
  const [publicHasMore, setPublicHasMore] = useState(false);
  const [publicPage, setPublicPage] = useState(1);
  const [loadingPublic, setLoadingPublic] = useState(false);
  const [voiceAgents, setVoiceAgents] = useState<VoiceAgent[]>([]);
  const [contexts, setContexts] = useState<Context[]>([]);

  const [avatarForm, setAvatarForm] = useState<AvatarFormState | null>(null);
  const [liveAvatarSource, setLiveAvatarSource] = useState<AvatarSource>('personal');
  const [liveAvatarSearch, setLiveAvatarSearch] = useState('');
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [deletingAvatarId, setDeletingAvatarId] = useState<string | null>(null);

  const [userForm, setUserForm] = useState<UserFormState | null>(null);
  const [savingUser, setSavingUser] = useState(false);
  const [deletingEmail, setDeletingEmail] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [ourRes, usersRes, liveRes, agentsRes, contextsRes] = await Promise.all([
        fetch(`${BASE_PATH}/api/admin/our-avatars`),
        fetch(`${BASE_PATH}/api/admin/users`),
        fetch(`${BASE_PATH}/api/admin/live-avatars?source=personal`),
        fetch(`${BASE_PATH}/api/admin/voice-agents`),
        fetch(`${BASE_PATH}/api/admin/contexts`),
      ]);

      if (!ourRes.ok || !usersRes.ok || !liveRes.ok || !agentsRes.ok || !contextsRes.ok) {
        throw new Error('Failed to load admin data');
      }

      const [ourData, usersData, livePage, agentsData, contextsData] = await Promise.all([
        ourRes.json() as Promise<OurAvatar[]>,
        usersRes.json() as Promise<AdminUser[]>,
        liveRes.json() as Promise<AvatarPage>,
        agentsRes.json() as Promise<VoiceAgent[]>,
        contextsRes.json() as Promise<Context[]>,
      ]);

      setOurAvatars(ourData);
      setUsers(usersData);
      setPersonalLiveAvatars(livePage.results);
      setVoiceAgents(agentsData);
      setContexts(contextsData);
    } catch (err) {
      console.error('Failed to load admin panel data:', err);
      setError('Не удалось загрузить данные админ-панели.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const loadPublicLiveAvatars = async (page: number) => {
    if (loadingPublic) return;
    setLoadingPublic(true);
    try {
      const res = await fetch(
        `${BASE_PATH}/api/admin/live-avatars?source=public&page=${page}&page_size=100`
      );
      if (!res.ok) {
        toast.error('Не удалось загрузить публичные аватары', ADMIN_TOAST_OPTIONS);
        return;
      }
      const data = (await res.json()) as AvatarPage;
      setPublicLiveAvatars((prev) => {
        if (page === 1) return data.results;
        const ids = new Set(prev.map((a) => a.id));
        return [...prev, ...data.results.filter((a) => !ids.has(a.id))];
      });
      setPublicPage(page);
      setPublicHasMore(Boolean(data.next));
      setPublicLoaded(true);
    } catch (err) {
      console.error('Failed to load public live avatars:', err);
      toast.error('Не удалось загрузить публичные аватары', ADMIN_TOAST_OPTIONS);
    } finally {
      setLoadingPublic(false);
    }
  };

  const handleSelectLiveAvatarSource = (source: AvatarSource) => {
    setLiveAvatarSource(source);
    if (source === 'public' && !publicLoaded) {
      void loadPublicLiveAvatars(1);
    }
  };

  const handlePickLiveAvatar = (liveAvatar: Avatar) => {
    setAvatarForm((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        name: prev.name.trim() ? prev.name : liveAvatar.name,
        liveAvatarId: liveAvatar.id,
        previewUrl: liveAvatar.preview_url ?? '',
        voiceId: liveAvatar.default_voice?.id ?? prev.voiceId,
        voiceName: liveAvatar.default_voice?.name ?? '',
      };
    });
  };

  const handleSaveAvatar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!avatarForm || savingAvatar) return;

    setSavingAvatar(true);
    try {
      const isEdit = Boolean(avatarForm.editId);
      const url = isEdit
        ? `${BASE_PATH}/api/admin/our-avatars/${encodeURIComponent(avatarForm.editId as string)}`
        : `${BASE_PATH}/api/admin/our-avatars`;
      const method = isEdit ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: avatarForm.name,
          liveAvatarId: avatarForm.liveAvatarId,
          previewUrl: avatarForm.previewUrl,
          mode: avatarForm.mode,
          voiceId: avatarForm.voiceId || null,
          voiceName: avatarForm.voiceName || null,
          contextId: avatarForm.contextId || null,
          voiceAgentId: avatarForm.voiceAgentId || null,
          language: avatarForm.language,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || 'Не удалось сохранить аватара', ADMIN_TOAST_OPTIONS);
        return;
      }

      const saved = data as OurAvatar;
      setOurAvatars((prev) =>
        isEdit ? prev.map((a) => (a.id === saved.id ? saved : a)) : [saved, ...prev]
      );
      setAvatarForm(null);
      setLiveAvatarSearch('');
      toast.success(isEdit ? 'Аватар обновлён' : 'Аватар создан', ADMIN_TOAST_OPTIONS);
    } catch (err) {
      console.error('Failed to save avatar:', err);
      toast.error('Не удалось сохранить аватара', ADMIN_TOAST_OPTIONS);
    } finally {
      setSavingAvatar(false);
    }
  };

  const handleDeleteAvatar = async (id: string) => {
    setDeletingAvatarId(id);
    try {
      const res = await fetch(`${BASE_PATH}/api/admin/our-avatars/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || 'Не удалось удалить аватара', ADMIN_TOAST_OPTIONS);
        return;
      }
      setOurAvatars((prev) => prev.filter((a) => a.id !== id));
      toast.success('Аватар удалён', ADMIN_TOAST_OPTIONS);
    } catch (err) {
      console.error('Failed to delete avatar:', err);
      toast.error('Не удалось удалить аватара', ADMIN_TOAST_OPTIONS);
    } finally {
      setDeletingAvatarId(null);
    }
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userForm || savingUser) return;

    setSavingUser(true);
    try {
      const isCreate = userForm.mode === 'create';
      const url = isCreate
        ? `${BASE_PATH}/api/admin/users`
        : `${BASE_PATH}/api/admin/users/${encodeURIComponent(userForm.email)}`;
      const method = isCreate ? 'POST' : 'PATCH';

      const payload = isCreate
        ? {
            email: userForm.email,
            password: userForm.password,
            role: userForm.role,
            avatarIds: userForm.avatarIds,
          }
        : {
            ...(userForm.password ? { password: userForm.password } : {}),
            role: userForm.role,
            avatarIds: userForm.avatarIds,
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
      setUserForm(null);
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

  const activeLiveCatalog =
    liveAvatarSource === 'personal' ? personalLiveAvatars : publicLiveAvatars;
  const normalizedLiveSearch = liveAvatarSearch.trim().toLocaleLowerCase();
  const filteredLiveCatalog = normalizedLiveSearch
    ? activeLiveCatalog.filter((a) => a.name.toLocaleLowerCase().includes(normalizedLiveSearch))
    : activeLiveCatalog;

  const contextNames = new Map(contexts.map((c) => [c.id, c.name]));
  const agentNames = new Map(voiceAgents.map((a) => [a.id, a.name]));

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
      <div className="mx-auto w-full max-w-5xl flex flex-col gap-6 p-6 sm:p-8">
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
            onClick={() => setTab('avatars')}
            className={`min-h-10 flex-1 rounded-lg px-4 text-sm font-medium cursor-pointer transition-[background-color,color,transform] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
              tab === 'avatars'
                ? 'bg-white text-black shadow-sm'
                : 'text-white/60 hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            Аватары <span className="ml-1.5 tabular-nums opacity-60">{ourAvatars.length}</span>
          </button>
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
        </div>

        {/* Avatars Tab */}
        {tab === 'avatars' && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-white/60">
                Создавайте готовые профили аватаров на базе LiveAvatar с нужным голосом, контекстом
                или голосовым агентом.
              </p>
              {!avatarForm && (
                <button
                  type="button"
                  onClick={() => setAvatarForm(createEmptyAvatarForm(voiceAgents[0]?.id ?? ''))}
                  className="min-h-10 px-4 py-2 rounded-lg cursor-pointer bg-white text-black text-sm font-medium hover:bg-gray-100 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 transition-[background-color,transform]"
                >
                  + Создать аватар
                </button>
              )}
            </div>

            {avatarForm && (
              <form
                onSubmit={handleSaveAvatar}
                className="rounded-2xl bg-white/[0.04] p-5 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)] flex flex-col gap-5"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-medium text-white">
                    {avatarForm.editId ? 'Редактирование аватара' : 'Новый аватар'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setAvatarForm(null)}
                    className="text-sm text-white/60 hover:text-white cursor-pointer"
                  >
                    Отмена
                  </button>
                </div>

                {/* Step 1: Name */}
                <div>
                  <label
                    htmlFor="our-avatar-name"
                    className="block mb-1.5 text-sm font-medium text-white"
                  >
                    Название в системе
                  </label>
                  <input
                    id="our-avatar-name"
                    type="text"
                    required
                    value={avatarForm.name}
                    onChange={(e) => setAvatarForm({ ...avatarForm, name: e.target.value })}
                    placeholder="Например: Анна — Консультант продаж"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-black/30 text-white text-sm border border-white/10 placeholder:text-white/35 focus:outline-none focus:border-white/30"
                  />
                </div>

                {/* Step 2: Visual LiveAvatar picker */}
                <div className="flex flex-col gap-3 rounded-xl bg-black/25 p-4 border border-white/10">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-sm font-medium text-white">
                      Внешний аватар (LiveAvatar)
                    </span>
                    <div className="flex rounded-lg bg-white/[0.06] p-0.5">
                      {(['personal', 'public'] as const).map((src) => (
                        <button
                          key={src}
                          type="button"
                          onClick={() => handleSelectLiveAvatarSource(src)}
                          className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                            liveAvatarSource === src
                              ? 'bg-white text-black'
                              : 'text-white/65 hover:text-white'
                          }`}
                        >
                          {src === 'personal' ? 'Личные' : 'Публичные'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <input
                    type="search"
                    value={liveAvatarSearch}
                    onChange={(e) => setLiveAvatarSearch(e.target.value)}
                    placeholder="Поиск внешнего аватара по имени..."
                    className="w-full px-3 py-2 rounded-lg bg-black/30 text-white text-sm border border-white/10 placeholder:text-white/35 focus:outline-none focus:border-white/30"
                  />

                  {loadingPublic && liveAvatarSource === 'public' && (
                    <p className="text-xs text-white/50">Загрузка публичных аватаров...</p>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 max-h-64 overflow-y-auto pr-1">
                    {filteredLiveCatalog.map((item) => {
                      const isSelected = avatarForm.liveAvatarId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handlePickLiveAvatar(item)}
                          className={`group flex flex-col overflow-hidden rounded-lg border text-left cursor-pointer transition-[border-color,background-color,transform] active:scale-[0.98] ${
                            isSelected
                              ? 'border-white bg-white/15'
                              : 'border-white/10 bg-black/30 hover:border-white/30'
                          }`}
                        >
                          <div className="aspect-video w-full bg-white/5 overflow-hidden">
                            {item.preview_url ? (
                              // biome-ignore lint/performance/noImgElement: preview hosts are provider-controlled
                              <img
                                src={item.preview_url}
                                alt={item.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-white/25">
                                ◉
                              </div>
                            )}
                          </div>
                          <div className="p-2 min-w-0">
                            <p className="text-xs font-medium text-white truncate">{item.name}</p>
                            <p className="text-[11px] text-white/45 truncate">
                              {item.default_voice?.name ?? 'Без голоса'}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                    {filteredLiveCatalog.length === 0 && !loadingPublic && (
                      <p className="col-span-full text-xs text-white/45 py-4 text-center">
                        Ничего не найдено
                      </p>
                    )}
                  </div>

                  {liveAvatarSource === 'public' && publicHasMore && (
                    <button
                      type="button"
                      disabled={loadingPublic}
                      onClick={() => void loadPublicLiveAvatars(publicPage + 1)}
                      className="self-start px-3 py-1.5 rounded-lg bg-white/10 text-xs text-white/80 hover:bg-white/15 cursor-pointer disabled:opacity-50"
                    >
                      {loadingPublic ? 'Загрузка...' : 'Загрузить ещё'}
                    </button>
                  )}
                </div>

                {/* Step 3: Mode & Settings */}
                <div className="flex flex-col gap-4">
                  <div>
                    <p className="text-sm font-medium text-white mb-2">Режим работы</p>
                    <div className="flex rounded-xl bg-black/30 p-1 border border-white/10">
                      <button
                        type="button"
                        onClick={() => setAvatarForm({ ...avatarForm, mode: 'persona' })}
                        className={`min-h-9 flex-1 rounded-lg px-3 text-sm font-medium cursor-pointer transition-colors ${
                          avatarForm.mode === 'persona'
                            ? 'bg-white text-black'
                            : 'text-white/60 hover:text-white'
                        }`}
                      >
                        Голос + Контекст
                      </button>
                      <button
                        type="button"
                        onClick={() => setAvatarForm({ ...avatarForm, mode: 'voiceAgent' })}
                        className={`min-h-9 flex-1 rounded-lg px-3 text-sm font-medium cursor-pointer transition-colors ${
                          avatarForm.mode === 'voiceAgent'
                            ? 'bg-white text-black'
                            : 'text-white/60 hover:text-white'
                        }`}
                      >
                        Голосовой агент
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {avatarForm.mode === 'persona' ? (
                      <>
                        <div>
                          <label
                            htmlFor="our-avatar-context"
                            className="block mb-1 text-sm font-medium text-white"
                          >
                            Контекст
                          </label>
                          <select
                            id="our-avatar-context"
                            value={avatarForm.contextId}
                            onChange={(e) =>
                              setAvatarForm({ ...avatarForm, contextId: e.target.value })
                            }
                            className="w-full px-3 py-2.5 rounded-lg bg-black/30 text-white text-sm border border-white/10 focus:outline-none focus:border-white/30"
                          >
                            <option value="">Без контекста</option>
                            {contexts.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label
                            htmlFor="our-avatar-voice"
                            className="block mb-1 text-sm font-medium text-white"
                          >
                            ID голоса (по умолчанию из LiveAvatar)
                          </label>
                          <input
                            id="our-avatar-voice"
                            type="text"
                            value={avatarForm.voiceId}
                            onChange={(e) =>
                              setAvatarForm({
                                ...avatarForm,
                                voiceId: e.target.value,
                                voiceName: '',
                              })
                            }
                            placeholder="Выберите аватар выше или введите voice_id"
                            className="w-full px-3 py-2.5 rounded-lg bg-black/30 text-white text-sm border border-white/10 focus:outline-none focus:border-white/30"
                          />
                          {avatarForm.voiceName && (
                            <p className="text-xs text-white/45 mt-1">
                              Голос: {avatarForm.voiceName}
                            </p>
                          )}
                        </div>
                      </>
                    ) : (
                      <div>
                        <label
                          htmlFor="our-avatar-agent"
                          className="block mb-1 text-sm font-medium text-white"
                        >
                          Голосовой агент (private)
                        </label>
                        <select
                          id="our-avatar-agent"
                          value={avatarForm.voiceAgentId}
                          onChange={(e) =>
                            setAvatarForm({ ...avatarForm, voiceAgentId: e.target.value })
                          }
                          className="w-full px-3 py-2.5 rounded-lg bg-black/30 text-white text-sm border border-white/10 focus:outline-none focus:border-white/30"
                        >
                          <option value="">Выберите голосового агента</option>
                          {voiceAgents.map((agent) => (
                            <option key={agent.id} value={agent.id}>
                              {agent.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="our-avatar-language"
                        className="block mb-1 text-sm font-medium text-white"
                      >
                        Язык
                      </label>
                      <select
                        id="our-avatar-language"
                        value={avatarForm.language}
                        onChange={(e) => setAvatarForm({ ...avatarForm, language: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-lg bg-black/30 text-white text-sm border border-white/10 focus:outline-none focus:border-white/30"
                      >
                        {LANGUAGE_LIST.map((lang) => (
                          <option key={lang.key} value={lang.value}>
                            {lang.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => setAvatarForm(null)}
                    className="min-h-10 px-4 py-2 rounded-lg cursor-pointer bg-white/10 text-white text-sm font-medium hover:bg-white/15 active:scale-[0.96] transition-[background-color,transform]"
                  >
                    Отмена
                  </button>
                  <button
                    type="submit"
                    disabled={savingAvatar}
                    className="min-h-10 px-5 py-2 rounded-lg cursor-pointer bg-white text-black text-sm font-medium hover:bg-gray-100 active:scale-[0.96] disabled:opacity-50 transition-[background-color,transform]"
                  >
                    {savingAvatar ? 'Сохранение...' : 'Сохранить'}
                  </button>
                </div>
              </form>
            )}

            {ourAvatars.length === 0 && !avatarForm ? (
              <div className="rounded-xl bg-white/[0.03] border border-white/10 p-8 text-center">
                <p className="text-white/60 text-sm">
                  Пока нет ни одного настроенного аватара. Нажмите «+ Создать аватар», чтобы
                  добавить первый профиль.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {ourAvatars.map((avatar) => (
                  <div
                    key={avatar.id}
                    className="rounded-xl bg-white/[0.04] p-4 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-white/[0.06] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)]">
                        {avatar.previewUrl ? (
                          // biome-ignore lint/performance/noImgElement: preview hosts are provider-controlled
                          <img
                            src={avatar.previewUrl}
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
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium text-white truncate">{avatar.name}</p>
                          <span className="px-2 py-0.5 rounded bg-white/10 text-[11px] font-medium text-white/80">
                            {avatar.mode === 'voiceAgent' ? 'Голосовой агент' : 'Голос + Контекст'}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-white/5 text-[11px] text-white/55 uppercase">
                            {avatar.language}
                          </span>
                        </div>
                        <p className="text-xs text-white/45 truncate mt-1">
                          {avatar.mode === 'voiceAgent'
                            ? `Агент: ${
                                (avatar.voiceAgentId && agentNames.get(avatar.voiceAgentId)) ||
                                avatar.voiceAgentId ||
                                'не задан'
                              }`
                            : `Контекст: ${
                                (avatar.contextId && contextNames.get(avatar.contextId)) ||
                                'не выбран'
                              }${avatar.voiceName ? ` · Голос: ${avatar.voiceName}` : ''}`}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setAvatarForm({
                            editId: avatar.id,
                            name: avatar.name,
                            liveAvatarId: avatar.liveAvatarId,
                            previewUrl: avatar.previewUrl,
                            mode: avatar.mode,
                            voiceId: avatar.voiceId ?? '',
                            voiceName: avatar.voiceName ?? '',
                            contextId: avatar.contextId ?? '',
                            voiceAgentId: avatar.voiceAgentId ?? voiceAgents[0]?.id ?? '',
                            language: avatar.language,
                          })
                        }
                        className="min-h-9 px-3 py-1.5 rounded-lg cursor-pointer bg-white/10 text-white text-xs font-medium hover:bg-white/15 active:scale-[0.96] transition-[background-color,transform]"
                      >
                        Редактировать
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setAvatarForm({
                            editId: null,
                            name: `${avatar.name} (копия)`,
                            liveAvatarId: avatar.liveAvatarId,
                            previewUrl: avatar.previewUrl,
                            mode: avatar.mode,
                            voiceId: avatar.voiceId ?? '',
                            voiceName: avatar.voiceName ?? '',
                            contextId: avatar.contextId ?? '',
                            voiceAgentId: avatar.voiceAgentId ?? voiceAgents[0]?.id ?? '',
                            language: avatar.language,
                          })
                        }
                        className="min-h-9 px-3 py-1.5 rounded-lg cursor-pointer bg-white/10 text-white text-xs font-medium hover:bg-white/15 active:scale-[0.96] transition-[background-color,transform]"
                      >
                        Дублировать
                      </button>
                      <button
                        type="button"
                        disabled={deletingAvatarId === avatar.id}
                        onClick={() => void handleDeleteAvatar(avatar.id)}
                        className="min-h-9 px-3 py-1.5 rounded-lg cursor-pointer bg-red-500/10 text-red-400 border border-red-500/20 text-xs font-medium hover:bg-red-500/20 active:scale-[0.96] disabled:opacity-40 transition-[background-color,transform]"
                      >
                        {deletingAvatarId === avatar.id ? 'Удаление...' : 'Удалить'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Users Tab */}
        {tab === 'users' && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-white/60">
                Добавляйте пользователей и отмечайте, к каким готовым аватарам у них есть доступ.
              </p>
              {!userForm && (
                <button
                  type="button"
                  onClick={() => setUserForm(EMPTY_USER_FORM)}
                  className="min-h-10 px-4 py-2 rounded-lg cursor-pointer bg-white text-black text-sm font-medium hover:bg-gray-100 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 transition-[background-color,transform]"
                >
                  + Добавить пользователя
                </button>
              )}
            </div>

            {userForm && (
              <form
                onSubmit={handleSaveUser}
                className="rounded-2xl bg-white/[0.04] p-5 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)] flex flex-col gap-4"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-medium text-white">
                    {userForm.mode === 'create'
                      ? 'Новый пользователь'
                      : `Редактирование: ${userForm.email}`}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setUserForm(null)}
                    className="text-sm text-white/60 hover:text-white cursor-pointer"
                  >
                    Отмена
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
                      disabled={userForm.mode === 'edit'}
                      value={userForm.email}
                      onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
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
                      required={userForm.mode === 'create'}
                      value={userForm.password}
                      onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                      placeholder={
                        userForm.mode === 'edit' ? 'Оставьте пустым, чтобы не менять' : 'Пароль'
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
                      value={userForm.role}
                      onChange={(e) =>
                        setUserForm({ ...userForm, role: e.target.value as UserRole })
                      }
                      className="w-full px-3 py-2.5 rounded-lg bg-black/30 text-white text-sm border border-white/10 focus:outline-none focus:border-white/30"
                    >
                      <option value="user">Пользователь</option>
                      <option value="admin">Администратор</option>
                    </select>
                  </div>
                </div>

                {userForm.role === 'user' && (
                  <div className="pt-2 border-t border-white/10">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm font-medium text-white">Доступные аватары</p>
                      {ourAvatars.length > 0 && (
                        <div className="flex gap-3 text-xs">
                          <button
                            type="button"
                            onClick={() =>
                              setUserForm({
                                ...userForm,
                                avatarIds: ourAvatars.map((a) => a.id),
                              })
                            }
                            className="text-white/65 hover:text-white cursor-pointer"
                          >
                            Выбрать все
                          </button>
                          <button
                            type="button"
                            onClick={() => setUserForm({ ...userForm, avatarIds: [] })}
                            className="text-white/65 hover:text-white cursor-pointer"
                          >
                            Снять все
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto rounded-lg bg-black/25 p-3 border border-white/10">
                      {ourAvatars.length === 0 && (
                        <p className="text-xs text-white/40 col-span-full">
                          Сначала создайте аватаров во вкладке «Аватары»
                        </p>
                      )}
                      {ourAvatars.map((avatar) => (
                        <label
                          key={avatar.id}
                          className="flex items-center gap-2.5 rounded-lg p-1.5 text-sm text-white/85 cursor-pointer hover:bg-white/[0.04] hover:text-white"
                        >
                          <input
                            type="checkbox"
                            checked={userForm.avatarIds.includes(avatar.id)}
                            onChange={() =>
                              setUserForm({
                                ...userForm,
                                avatarIds: toggleId(userForm.avatarIds, avatar.id),
                              })
                            }
                            className="h-4 w-4 accent-white cursor-pointer shrink-0"
                          />
                          <div className="h-8 w-8 shrink-0 overflow-hidden rounded bg-white/10">
                            {avatar.previewUrl ? (
                              // biome-ignore lint/performance/noImgElement: preview hosts are provider-controlled
                              <img
                                src={avatar.previewUrl}
                                alt=""
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-xs text-white/30">
                                ◉
                              </div>
                            )}
                          </div>
                          <span className="truncate">{avatar.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setUserForm(null)}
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
                          ? 'Полный доступ ко всем аватарам'
                          : `Доступно аватаров: ${user.avatarIds.length}`}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setUserForm({
                            mode: 'edit',
                            email: user.email,
                            password: '',
                            role: user.role,
                            avatarIds: user.avatarIds,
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
      </div>
    </div>
  );
}
