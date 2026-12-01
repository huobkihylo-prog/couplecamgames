import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  MessageCircle,
  Send,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  QuickReactionEmoji,
  RoomChatMessage,
  RoomReactionKind,
  RoomRole,
  RoomSeatIndex,
  SoundboardItemId,
  TrailReactionEmoji,
} from '../types/duoplay';
import {
  SOUNDBOARD_EMOJI_MAP,
  SOUNDBOARD_ITEMS,
  TRAIL_REACTION_EMOJIS,
} from '../utils/reactionsLogic';
import { useI18n } from '../i18n/LanguageContext';

interface LiveChatPanelProps {
  messages: RoomChatMessage[];
  localRole: RoomRole;
  localSeat?: RoomSeatIndex;
  onSendMessage: (text: string) => Promise<void> | void;
  onSendReaction: (emoji: QuickReactionEmoji) => Promise<void> | void;
  onSendRoomReaction?: (
    kind: RoomReactionKind,
    item: string,
    targetSeat?: RoomSeatIndex,
  ) => Promise<boolean> | void;
  reactionCooldownActive?: boolean;
  reactionSfxMuted?: boolean;
  onToggleReactionSfxMuted?: () => void;
  variant?: 'inline' | 'drawer' | 'floating';
  quickBluffChips?: readonly string[];
  onClose?: () => void;
}

const SOUNDBOARD_STYLES: Record<SoundboardItemId, { bg: string; border: string }> = {
  drumroll: { bg: '#FEF3C7', border: '#FDE68A' },
  sad_trombone: { bg: '#DBEAFE', border: '#BFDBFE' },
  applause: { bg: '#DCFCE7', border: '#BBF7D0' },
  cha_ching: { bg: '#FEF9C3', border: '#FEF08A' },
  evil_laugh: { bg: '#FEE2E2', border: '#FECACA' },
};

export function LiveChatPanel({
  messages,
  localRole,
  localSeat,
  onSendMessage,
  onSendReaction,
  onSendRoomReaction,
  reactionCooldownActive = false,
  reactionSfxMuted = false,
  onToggleReactionSfxMuted,
  variant = 'inline',
  quickBluffChips,
  onClose,
}: LiveChatPanelProps) {
  const { t } = useI18n();
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const blurResetTimerRef = useRef<number | null>(null);
  const [drawerViewport, setDrawerViewport] = useState<{ height: number; offsetTop: number } | null>(
    null,
  );

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length]);

  useEffect(() => {
    if (variant !== 'drawer' || typeof window === 'undefined') return;
    const syncViewport = () => {
      const vv = window.visualViewport;
      if (vv) {
        setDrawerViewport({
          height: Math.round(vv.height),
          offsetTop: Math.max(0, Math.round(vv.offsetTop)),
        });
      } else {
        setDrawerViewport({ height: window.innerHeight, offsetTop: 0 });
      }
    };
    syncViewport();
    const vv = window.visualViewport;
    vv?.addEventListener('resize', syncViewport);
    vv?.addEventListener('scroll', syncViewport);
    window.addEventListener('resize', syncViewport);
    return () => {
      vv?.removeEventListener('resize', syncViewport);
      vv?.removeEventListener('scroll', syncViewport);
      window.removeEventListener('resize', syncViewport);
    };
  }, [variant]);

  useEffect(() => {
    return () => {
      if (blurResetTimerRef.current !== null) {
        window.clearTimeout(blurResetTimerRef.current);
      }
    };
  }, []);

  const handleInputFocus = () => {
    const el = scrollRef.current;
    if (el) {
      window.requestAnimationFrame(() => {
        el.scrollTop = el.scrollHeight;
      });
    }
  };

  const handleInputBlur = () => {
    if (typeof window === 'undefined') return;
    const resetViewportScroll = () => {
      if (window.scrollY !== 0 || window.scrollX !== 0) {
        window.scrollTo(0, 0);
      }
    };
    resetViewportScroll();
    if (blurResetTimerRef.current !== null) {
      window.clearTimeout(blurResetTimerRef.current);
    }
    blurResetTimerRef.current = window.setTimeout(() => {
      resetViewportScroll();
      blurResetTimerRef.current = null;
    }, 80);
  };

  const soundboardLabels = useMemo<Record<SoundboardItemId, string>>(
    () => ({
      drumroll: t.sfxDrumroll,
      sad_trombone: t.sfxTrombone,
      applause: t.sfxApplause,
      cha_ching: t.sfxChaching,
      evil_laugh: t.sfxEvillaugh,
    }),
    [t],
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setDraft('');
    try {
      await onSendMessage(trimmed);
    } finally {
      setSending(false);
    }
  };

  const handleTrailTap = (emoji: TrailReactionEmoji) => {
    if (onSendRoomReaction) {
      void onSendRoomReaction('trail', emoji);
    } else if (emoji === '❤️' || emoji === '😂' || emoji === '🔥') {
      void onSendReaction(emoji);
    }
  };

  const handleSfxTap = (item: SoundboardItemId) => {
    if (onSendRoomReaction) {
      void onSendRoomReaction('sfx', item);
    }
  };

  const isOverlayVariant = variant === 'drawer' || variant === 'floating';

  const panelBody = (
    <div
      data-testid={
        variant === 'floating'
          ? 'live-chat-floating-drawer'
          : variant === 'drawer'
            ? 'live-chat-drawer'
            : 'live-chat-panel'
      }
      className={`flex flex-col border border-[#EAE4DC] overflow-hidden ${
        variant === 'floating'
          ? 'w-full h-full rounded-3xl bg-white shadow-[0_20px_48px_rgba(31,36,45,0.22)] border-b-4 border-b-[#DED6C9]'
          : variant === 'drawer'
            ? 'bg-white h-full w-full max-w-sm rounded-s-3xl shadow-[0_20px_50px_rgba(31,36,45,0.22)]'
            : 'tactile-card rounded-3xl h-[350px] sm:h-[385px]'
      }`}
    >
      {/* Header + Reaction SFX Mute Toggle */}
      <div
        className={`shrink-0 px-3.5 py-2 border-b border-[#EAE4DC] flex items-center justify-between gap-2 ${
          variant === 'floating' ? 'bg-[#FFFDF9]/90' : 'bg-[#FFFDF9]'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-full bg-[#FFE8E2] text-[#FF6B57] flex items-center justify-center shrink-0">
            <MessageCircle className="w-3.5 h-3.5" />
          </span>
          <h3 className="text-xs sm:text-sm font-extrabold text-[#1F242D] truncate">
            {t.chatTitle}
          </h3>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onToggleReactionSfxMuted && (
            <button
              type="button"
              data-testid="reaction-sfx-mute-toggle"
              onClick={onToggleReactionSfxMuted}
              aria-pressed={reactionSfxMuted}
              title={reactionSfxMuted ? t.reactionSfxUnmuteAria : t.reactionSfxMuteAria}
              aria-label={reactionSfxMuted ? t.reactionSfxUnmuteAria : t.reactionSfxMuteAria}
              className={`w-7 h-7 rounded-full border flex items-center justify-center transition-colors cursor-pointer touch-manipulation ${
                reactionSfxMuted
                  ? 'bg-[#FEE2E2] border-[#FECACA] text-[#DC2626]'
                  : 'bg-[#FAF7F2] hover:bg-[#FFE8E2] border-[#EAE4DC] text-[#1F242D]'
              }`}
            >
              {reactionSfxMuted ? (
                <VolumeX className="w-3.5 h-3.5" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
            </button>
          )}

          {isOverlayVariant && onClose && (
            <button
              type="button"
              data-testid="close-chat-drawer"
              onClick={onClose}
              aria-label={t.chatCloseAria}
              className="w-7 h-7 rounded-full bg-[#FAF7F2] hover:bg-[#F1ECE3] border border-[#EAE4DC] text-[#6B7280] flex items-center justify-center transition-colors cursor-pointer touch-manipulation"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* 1-Tap Floating Reaction Trail Strip (😂 🔥 ❤️ 😭 😈 👏) */}
      <div
        data-testid="reaction-trail-strip"
        className="shrink-0 px-2.5 py-1.5 border-b border-[#EFE9E1] bg-[#FFFDF9]/80 flex items-center justify-between gap-1 touch-manipulation"
      >
        {TRAIL_REACTION_EMOJIS.map((emoji, idx) => (
          <button
            key={emoji}
            type="button"
            data-testid={`trail-reaction-btn-${idx}`}
            disabled={reactionCooldownActive}
            onClick={() => handleTrailTap(emoji)}
            aria-label={emoji}
            className="flex-1 min-h-[30px] rounded-xl bg-[#FAF7F2] hover:bg-[#FFE8E2] disabled:opacity-45 active:scale-90 border border-[#EAE4DC] text-sm sm:text-base flex items-center justify-center transition-all cursor-pointer touch-manipulation select-none"
          >
            {emoji}
          </button>
        ))}
      </div>

      {/* Messages Feed */}
      <div
        ref={scrollRef}
        data-testid="chat-messages-list"
        className={`flex-1 min-h-0 overflow-y-auto px-3 py-2 space-y-2 ${
          variant === 'floating' ? 'bg-[#FAF7F2]/45' : 'bg-[#FAF7F2]/60'
        }`}
      >
        {messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-center px-4">
            <p className="text-xs sm:text-sm font-medium text-[#6B7280]">{t.chatEmpty}</p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMine =
              typeof msg.senderSeat === 'number' && localSeat !== undefined
                ? msg.senderSeat === localSeat
                : msg.sender === localRole;
            if (msg.kind === 'reaction') {
              return (
                <div
                  key={msg.id}
                  className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                >
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 border border-[#EAE4DC] shadow-xs text-xs font-semibold text-[#6B7280]">
                    <span className="truncate max-w-[100px]">{msg.senderName}</span>
                    <span className="text-base leading-none">{msg.text}</span>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <span className="text-[10px] font-bold text-[#6B7280] px-1.5 mb-0.5">
                  {msg.senderName}
                </span>
                <div
                  className={`max-w-[84%] px-3 py-1.5 rounded-2xl text-xs sm:text-sm font-medium leading-snug break-words shadow-xs ${
                    isMine
                      ? 'bg-[#FF6B57] text-white rounded-ee-sm'
                      : 'bg-white text-[#1F242D] border border-[#EAE4DC] rounded-es-sm'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Compact 5-Button Comedy Soundboard Strip */}
      {onSendRoomReaction && (
        <div
          data-testid="comedy-soundboard-bar"
          className="shrink-0 px-2.5 py-1.5 border-t border-[#EFE9E1] bg-[#FFFDF9]/90 flex items-center gap-1.5 touch-manipulation"
        >
          <span className="text-[10px] font-extrabold uppercase tracking-wide text-[#9CA3AF] shrink-0 px-0.5">
            {t.reactionSoundboardLabel}
          </span>
          <div className="flex-1 grid grid-cols-5 gap-1">
            {SOUNDBOARD_ITEMS.map((item) => {
              const styleCfg = SOUNDBOARD_STYLES[item];
              const emoji = SOUNDBOARD_EMOJI_MAP[item];
              const label = soundboardLabels[item];
              return (
                <button
                  key={item}
                  type="button"
                  data-testid={`sfx-btn-${item}`}
                  disabled={reactionCooldownActive}
                  title={label}
                  aria-label={label}
                  onClick={() => handleSfxTap(item)}
                  style={{ backgroundColor: styleCfg.bg, borderColor: styleCfg.border }}
                  className="min-h-[30px] rounded-lg border hover:brightness-95 disabled:opacity-45 active:scale-90 flex items-center justify-center text-base leading-none transition-all cursor-pointer touch-manipulation select-none"
                >
                  <span aria-hidden="true">{emoji}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* MIRAGE 1-Tap Quick-Bluff Chips (ONLY shown when MIRAGE is active) */}
      {quickBluffChips && quickBluffChips.length > 0 && (
        <div
          data-testid="mirage-quick-bluff-bar"
          className="shrink-0 px-2.5 py-1.5 border-t border-[#EFE9E1] bg-[#FFFDF9]/95 flex items-center gap-1.5 overflow-x-auto no-scrollbar touch-manipulation"
        >
          {quickBluffChips.map((chip, idx) => (
            <button
              key={chip}
              type="button"
              data-testid={`mirage-bluff-chip-${idx}`}
              disabled={sending}
              onClick={() => {
                if (sending) return;
                void onSendMessage(chip);
              }}
              className="shrink-0 min-h-[30px] px-2.5 py-1 rounded-full bg-[#FAF7F2] hover:bg-[#FFE8E2] active:scale-95 border border-[#EAE4DC] text-xs font-extrabold text-[#1F242D] whitespace-nowrap transition-all cursor-pointer touch-manipulation select-none"
            >
              {chip}
            </button>
          ))}
        </div>
      )}

      {/* Composer — >= 16px font-size prevents iOS Safari auto-zoom */}
      <form
        onSubmit={handleSubmit}
        className={`shrink-0 p-2 border-t border-[#EAE4DC] flex items-center gap-2 ${
          variant === 'floating' ? 'bg-white/95' : 'bg-white'
        }`}
      >
        <input
          type="text"
          data-testid="chat-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onFocus={handleInputFocus}
          onBlur={handleInputBlur}
          maxLength={280}
          placeholder={t.chatPlaceholder}
          aria-label={t.chatPlaceholder}
          className="flex-1 min-w-0 min-h-[40px] px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#EAE4DC] text-[16px] leading-snug font-medium text-[#1F242D] placeholder-[#9CA3AF] focus:bg-white focus:border-[#FF6B57] focus:ring-2 focus:ring-[#FF6B57]/20 focus:outline-none transition-all touch-manipulation"
        />
        <button
          type="submit"
          data-testid="chat-send-btn"
          disabled={!draft.trim() || sending}
          aria-label={t.chatSendBtn}
          className="min-h-[40px] px-3 rounded-xl bg-[#FF6B57] hover:bg-[#F25743] disabled:opacity-45 text-white font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 shadow-xs transition-all shrink-0 cursor-pointer touch-manipulation"
        >
          <Send className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">{t.chatSendBtn}</span>
        </button>
      </form>
    </div>
  );

  if (variant === 'drawer') {
    return (
      <div
        style={
          drawerViewport
            ? {
                top: drawerViewport.offsetTop,
                height: drawerViewport.height,
              }
            : undefined
        }
        className="fixed inset-x-0 top-0 h-[100dvh] z-50 flex justify-end bg-transparent"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose?.();
        }}
      >
        {panelBody}
      </div>
    );
  }

  return panelBody;
}
