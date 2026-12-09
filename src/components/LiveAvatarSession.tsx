'use client';

import { ConnectionQuality, SessionState, type VoiceChatConfig } from '@heygen/liveavatar-web-sdk';
import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAvatarActions } from '@/hooks/useAvatarActions';
import { useSession } from '@/hooks/useSession';
import { useVoiceChat } from '@/hooks/useVoiceChat';
import { LiveAvatarContextProvider, useLiveAvatarContext } from '@/logic/context';

const SESSION_STATE_LABELS: Record<SessionState, string> = {
  [SessionState.INACTIVE]: 'Неактивна',
  [SessionState.CONNECTING]: 'Подключение',
  [SessionState.CONNECTED]: 'Подключено',
  [SessionState.DISCONNECTING]: 'Отключение',
  [SessionState.DISCONNECTED]: 'Отключено',
};

const CONNECTION_QUALITY_LABELS: Record<ConnectionQuality, string> = {
  [ConnectionQuality.UNKNOWN]: 'Нет данных',
  [ConnectionQuality.GOOD]: 'Хорошая связь',
  [ConnectionQuality.BAD]: 'Плохая связь',
};

const StatusDot: React.FC<{ active: boolean; label: string }> = ({ active, label }) => (
  <div className="flex items-center gap-1.5 text-xs text-gray-400">
    <div className={`w-2 h-2 rounded-full ${active ? 'bg-green-400' : 'bg-gray-600'}`} />
    {label}
  </div>
);

const FullscreenIcon: React.FC = () => (
  <svg
    className="w-4 h-4"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M8 3H5a2 2 0 0 0-2 2v3" />
    <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
    <path d="M3 16v3a2 2 0 0 0 2 2h3" />
    <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
  </svg>
);

const ExitFullscreenIcon: React.FC = () => (
  <svg
    className="w-4 h-4"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M8 3v3a2 2 0 0 1-2 2H3" />
    <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
    <path d="M3 16h3a2 2 0 0 1 2 2v3" />
    <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
  </svg>
);

const ChatIcon: React.FC = () => (
  <svg
    className="w-4 h-4"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </svg>
);

const CloseIcon: React.FC = () => (
  <svg
    className="w-4 h-4"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M18 6 6 18" />
    <path d="m6 6 12 12" />
  </svg>
);

const ActionButton: React.FC<{
  onClick: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'danger';
  size?: 'sm' | 'md';
  children: React.ReactNode;
}> = ({ onClick, disabled, variant = 'secondary', size = 'md', children }) => {
  const base =
    'min-h-10 cursor-pointer font-medium rounded-lg transition-[background-color,color,opacity,transform] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100';
  const sizes = {
    sm: 'px-4 py-2 text-sm',
    md: 'px-5 py-2.5 text-sm',
  };
  const variants = {
    primary: 'bg-white text-black hover:bg-gray-100 active:bg-gray-200',
    secondary: 'bg-white/10 text-white border border-white/10 hover:bg-white/15 active:bg-white/20',
    danger:
      'bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 active:bg-red-500/30',
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`${base} ${sizes[size]} ${variants[variant]}`}
    >
      {children}
    </button>
  );
};

const LiveAvatarSessionComponent: React.FC<{
  onSessionStopped: () => void;
  noInterrupt: boolean;
}> = ({ onSessionStopped, noInterrupt }) => {
  const [message, setMessage] = useState('');
  const [pendingChatAction, setPendingChatAction] = useState<'send' | 'repeat' | null>(null);
  const {
    sessionState,
    isStreamReady,
    startSession,
    stopSession,
    connectionQuality,
    keepAlive,
    attachElement,
  } = useSession();
  const {
    isAvatarTalking,
    isUserTalking,
    isMuted,
    isMicSuspended,
    isActive,
    isLoading,
    start,
    stop,
    mute,
    unmute,
    error: voiceChatError,
  } = useVoiceChat();

  const { interrupt, repeat, sendMessage, startListening, stopListening } = useAvatarActions();
  const { messages: chatMessages } = useLiveAvatarContext();
  const videoRef = useRef<HTMLVideoElement>(null);
  const sessionContainerRef = useRef<HTMLDivElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const [videoHeight, setVideoHeight] = useState<number>(0);
  const [hasVideoDimensions, setHasVideoDimensions] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(true);
  const isVideoSized = isStreamReady && hasVideoDimensions;

  useEffect(() => {
    if (!isStreamReady) {
      setHasVideoDimensions(false);
    }
  }, [isStreamReady]);

  useEffect(() => {
    const container = sessionContainerRef.current;
    const handleFullscreenChange = () => {
      setIsFullscreen(document.fullscreenElement === sessionContainerRef.current);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      if (container && document.fullscreenElement === container) {
        void document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    if (sessionState === SessionState.DISCONNECTED) {
      if (document.fullscreenElement === sessionContainerRef.current) {
        void document.exitFullscreen().catch(() => {});
      }
      onSessionStopped();
    }
  }, [sessionState, onSessionStopped]);

  const toggleFullscreen = useCallback(async () => {
    const container = sessionContainerRef.current;
    if (!container) return;

    try {
      if (document.fullscreenElement === container) {
        await document.exitFullscreen();
      } else if (container.requestFullscreen) {
        await container.requestFullscreen();
      }
    } catch (error) {
      console.error('Failed to toggle fullscreen:', error);
    }
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll whenever a message arrives or chat reopens
  useEffect(() => {
    if (isChatOpen) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, isChatOpen]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the video element is re-measured once the stream is ready
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setVideoHeight(entry.contentRect.height);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [isStreamReady]);

  useEffect(() => {
    if (isStreamReady && videoRef.current) {
      attachElement(videoRef.current);
    }
  }, [attachElement, isStreamReady]);

  useEffect(() => {
    if (sessionState === SessionState.INACTIVE) {
      startSession();
    }
  }, [startSession, sessionState]);

  const qualityColor =
    connectionQuality === 'GOOD'
      ? 'text-green-400'
      : connectionQuality === 'BAD'
        ? 'text-red-400'
        : 'text-gray-500';
  const trimmedMessage = message.trim();
  const isChatActionPending = pendingChatAction !== null;
  // A new chat message would replace the current answer, so wait until the avatar finishes
  const isChatLocked = noInterrupt && (isAvatarTalking || isMicSuspended);

  const handleChatAction = async (action: 'send' | 'repeat') => {
    if (!trimmedMessage || isChatActionPending || isChatLocked) return;

    setPendingChatAction(action);
    try {
      if (action === 'send') {
        await sendMessage(trimmedMessage);
      } else {
        await repeat(trimmedMessage);
      }
      setMessage('');
    } catch (error) {
      console.error(`Failed to ${action} chat message:`, error);
    } finally {
      setPendingChatAction(null);
    }
  };

  const chatPanel = isChatOpen ? (
    <div
      className={
        isFullscreen
          ? 'absolute top-16 right-4 bottom-28 sm:bottom-24 z-20 w-[350px] max-w-[calc(100vw-2rem)] overflow-hidden border border-white/15 rounded-xl bg-black/75 backdrop-blur-md flex flex-col'
          : 'w-full lg:w-[350px] shrink-0 overflow-hidden border border-white/10 rounded-lg bg-white/5 flex flex-col'
      }
      style={isFullscreen ? undefined : { height: videoHeight > 0 ? videoHeight : 400 }}
    >
      <div className="px-4 py-3 border-b border-white/10 shrink-0 flex items-center justify-between">
        <p className="font-medium text-sm text-white">Чат</p>
        <button
          type="button"
          onClick={() => setIsChatOpen(false)}
          aria-label="Скрыть чат"
          title="Скрыть чат"
          className="h-8 w-8 flex items-center justify-center rounded-md cursor-pointer text-white/60 hover:text-white hover:bg-white/10 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 transition-[background-color,color,transform]"
        >
          <CloseIcon />
        </button>
      </div>
      <div
        className="flex-1 overflow-y-auto p-3 flex flex-col gap-2"
        style={{ scrollbarWidth: 'none' }}
      >
        {chatMessages.length === 0 && (
          <p className="text-gray-500 text-xs text-center mt-8">
            Расшифровка диалога появится здесь
          </p>
        )}
        {chatMessages.map((msg, i) => (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: messages are only appended or updated in place
            key={i}
            className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] px-3 py-2 rounded-lg text-sm ${
                msg.sender === 'user'
                  ? 'bg-blue-500/20 text-blue-100 border border-blue-500/10'
                  : 'bg-white/10 text-gray-200 border border-white/5'
              }`}
            >
              <span className="font-medium text-xs uppercase tracking-wider opacity-50 block mb-0.5">
                {msg.sender === 'user' ? 'Вы' : 'Аватар'}
              </span>
              <p className="leading-relaxed">{msg.message}</p>
            </div>
          </div>
        ))}
        <div ref={chatEndRef} />
      </div>
      <div
        className="shrink-0 px-3 py-3 border-t border-white/10 flex flex-col gap-2"
        aria-busy={isChatActionPending}
      >
        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          disabled={isChatActionPending}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && trimmedMessage && !isChatActionPending && !isChatLocked) {
              void handleChatAction('send');
            }
          }}
          placeholder="Введите сообщение..."
          className="w-full px-4 py-2 rounded-lg bg-white/5 text-white text-sm border border-white/10 focus:outline-none focus:border-white/30 placeholder-gray-500 transition-colors disabled:cursor-wait disabled:opacity-60"
        />
        <div className="flex items-center gap-2">
          <ActionButton
            onClick={() => handleChatAction('send')}
            disabled={!trimmedMessage || isChatActionPending || isChatLocked}
            variant="primary"
            size="sm"
          >
            {pendingChatAction === 'send' ? 'Отправка...' : 'Отправить'}
          </ActionButton>
          <ActionButton
            onClick={() => handleChatAction('repeat')}
            disabled={!trimmedMessage || isChatActionPending || isChatLocked}
            size="sm"
          >
            {pendingChatAction === 'repeat' ? 'Повтор...' : 'Повторить'}
          </ActionButton>
        </div>
        {isChatLocked && (
          <p className="text-xs text-gray-500">Дождитесь окончания ответа аватара</p>
        )}
      </div>
    </div>
  ) : null;

  const controlsPanel = (
    <div
      className={
        isFullscreen
          ? 'flex flex-col items-center gap-2 bg-black/60 backdrop-blur-md border border-white/10 rounded-xl px-3 py-2'
          : 'w-full flex flex-col items-center gap-3'
      }
    >
      {voiceChatError && (
        <p className="text-red-400 text-xs bg-red-500/10 border border-red-500/20 px-3 py-1.5 rounded-lg">
          {voiceChatError}
        </p>
      )}

      {/* Voice Chat */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <StatusDot active={isActive} label="Голосовой чат" />
        <ActionButton
          onClick={() => (isActive ? stop() : start())}
          disabled={isLoading}
          variant={isActive ? 'danger' : 'primary'}
          size="sm"
        >
          {isLoading
            ? 'Загрузка...'
            : isActive
              ? 'Остановить голосовой чат'
              : 'Запустить голосовой чат'}
        </ActionButton>
        {isActive && (
          <ActionButton
            onClick={() => (isMuted ? unmute() : mute())}
            size="sm"
            variant={isMuted ? 'primary' : 'secondary'}
          >
            {isMuted ? 'Включить микрофон' : 'Выключить микрофон'}
          </ActionButton>
        )}
      </div>

      {/* Avatar Controls */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <ActionButton onClick={startListening} size="sm">
          Включить позу слушания
        </ActionButton>
        <ActionButton onClick={stopListening} size="sm">
          Выключить позу слушания
        </ActionButton>
        <ActionButton onClick={interrupt} size="sm">
          Прервать
        </ActionButton>
        <ActionButton onClick={keepAlive} size="sm">
          Продлить сессию
        </ActionButton>
      </div>
    </div>
  );

  const talkingIndicators = (
    <div className="flex items-center gap-2">
      <div
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full backdrop-blur-sm transition-colors ${
          isUserTalking ? 'bg-blue-500/30 border border-blue-400/30' : 'bg-black/40'
        }`}
      >
        <div
          className={`w-2 h-2 rounded-full transition-colors ${isUserTalking ? 'bg-blue-400 animate-pulse' : 'bg-gray-500'}`}
        />
        <span className="text-xs text-white/70 font-medium">Вы</span>
      </div>
      <div
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full backdrop-blur-sm transition-colors ${
          isAvatarTalking ? 'bg-purple-500/30 border border-purple-400/30' : 'bg-black/40'
        }`}
      >
        <div
          className={`w-2 h-2 rounded-full transition-colors ${isAvatarTalking ? 'bg-purple-400 animate-pulse' : 'bg-gray-500'}`}
        />
        <span className="text-xs text-white/70 font-medium">Аватар</span>
      </div>
      {noInterrupt && isActive && isMicSuspended && !isMuted && (
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/60 backdrop-blur-sm">
          <div className="w-2 h-2 rounded-full bg-amber-400" />
          <span className="text-xs text-white/70 font-medium">Микрофон на паузе</span>
        </div>
      )}
    </div>
  );

  const stopSessionButton = (
    <button
      type="button"
      className="px-4 py-2 text-sm font-medium rounded-lg cursor-pointer bg-red-500/80 text-white hover:bg-red-500 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400/60 backdrop-blur-sm transition-[background-color,transform]"
      onClick={() => stopSession()}
    >
      Завершить сессию
    </button>
  );

  return (
    <div className="w-full max-w-[1400px] h-full flex flex-col justify-center gap-4 py-4">
      {/* Video + Chat row */}
      <div className="w-full flex flex-col lg:flex-row items-center lg:items-start justify-center gap-4">
        <div
          ref={sessionContainerRef}
          className={`relative overflow-hidden flex flex-col items-center justify-center bg-black ${
            isFullscreen
              ? 'w-screen h-screen rounded-none'
              : `w-full flex-1 min-w-0 rounded-lg outline outline-1 -outline-offset-1 outline-white/10 ${
                  !isVideoSized ? 'aspect-video min-h-[400px]' : ''
                }`
          }`}
        >
          {/* biome-ignore lint/a11y/useMediaCaption: live avatar stream; the transcript is shown in the chat */}
          <video
            ref={videoRef}
            autoPlay
            playsInline
            onLoadedMetadata={(e) => {
              if (e.currentTarget.videoWidth > 0 && e.currentTarget.videoHeight > 0) {
                setHasVideoDimensions(true);
              }
            }}
            onResize={(e) => {
              if (e.currentTarget.videoWidth > 0 && e.currentTarget.videoHeight > 0) {
                setHasVideoDimensions(true);
              }
            }}
            className={
              isFullscreen || !isVideoSized
                ? 'w-full h-full object-contain'
                : 'w-full h-auto object-contain'
            }
          />
          {!isVideoSized && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3">
              <div className="w-9 h-9 border-3 border-white/15 border-t-white/80 rounded-full animate-spin" />
              <span className="text-sm text-white/55">Подключение видео аватара...</span>
            </div>
          )}
          {/* Overlay status badges */}
          <div className="absolute top-3 left-3 z-20 flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/60 backdrop-blur-sm">
              <div
                className={`w-2 h-2 rounded-full ${
                  sessionState === SessionState.CONNECTED
                    ? 'bg-green-400'
                    : sessionState === SessionState.CONNECTING
                      ? 'bg-yellow-400 animate-pulse'
                      : 'bg-gray-500'
                }`}
              />
              <span className="text-xs text-white/70 font-medium uppercase tracking-wider">
                {SESSION_STATE_LABELS[sessionState]}
              </span>
            </div>
            <span
              className={`text-xs font-medium uppercase tracking-wider px-3 py-1.5 rounded-full bg-black/60 backdrop-blur-sm ${qualityColor}`}
            >
              {CONNECTION_QUALITY_LABELS[connectionQuality]}
            </span>
          </div>

          {/* Top-right action buttons: Chat toggle & Fullscreen toggle */}
          <div className="absolute top-3 right-3 z-30 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsChatOpen((prev) => !prev)}
              aria-label={isChatOpen ? 'Скрыть чат' : 'Показать чат'}
              title={isChatOpen ? 'Скрыть чат' : 'Показать чат'}
              className="min-h-9 flex items-center gap-1.5 px-3 py-1.5 rounded-full cursor-pointer bg-black/60 hover:bg-black/80 text-white/80 hover:text-white backdrop-blur-sm border border-white/10 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 transition-[background-color,color,transform] text-xs font-medium"
            >
              <ChatIcon />
              <span>{isChatOpen ? 'Скрыть чат' : 'Чат'}</span>
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Выйти из полноэкранного режима' : 'На весь экран'}
              title={isFullscreen ? 'Выйти из полноэкранного режима' : 'На весь экран'}
              className="min-h-9 flex items-center gap-1.5 px-3 py-1.5 rounded-full cursor-pointer bg-black/60 hover:bg-black/80 text-white/80 hover:text-white backdrop-blur-sm border border-white/10 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 transition-[background-color,color,transform] text-xs font-medium"
            >
              {isFullscreen ? <ExitFullscreenIcon /> : <FullscreenIcon />}
              <span>{isFullscreen ? 'Свернуть' : 'Во весь экран'}</span>
            </button>
          </div>

          {/* Fullscreen overlay chat */}
          {isFullscreen && chatPanel}

          {/* Bottom overlays */}
          {isFullscreen ? (
            <div className="absolute inset-x-3 bottom-3 z-20 flex flex-wrap items-end justify-between gap-3">
              {talkingIndicators}
              {controlsPanel}
              {stopSessionButton}
            </div>
          ) : (
            <>
              <div className="absolute bottom-3 left-3">{talkingIndicators}</div>
              <div className="absolute bottom-3 right-3">{stopSessionButton}</div>
            </>
          )}
        </div>

        {/* Normal mode Chat History */}
        {!isFullscreen && chatPanel}
      </div>

      {/* Normal mode Controls */}
      {!isFullscreen && controlsPanel}
    </div>
  );
};

export const LiveAvatarSession: React.FC<{
  sessionAccessToken: string;
  onSessionStopped: () => void;
  voiceChatConfig?: VoiceChatConfig;
  noInterrupt?: boolean;
}> = ({ sessionAccessToken, onSessionStopped, voiceChatConfig, noInterrupt = false }) => {
  return (
    <LiveAvatarContextProvider
      sessionAccessToken={sessionAccessToken}
      voiceChatConfig={voiceChatConfig}
      noInterrupt={noInterrupt}
    >
      <LiveAvatarSessionComponent onSessionStopped={onSessionStopped} noInterrupt={noInterrupt} />
    </LiveAvatarContextProvider>
  );
};
