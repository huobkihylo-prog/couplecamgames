import { useState } from 'react';
import {
  BookOpen,
  Building2,
  Check,
  Clock,
  Copy,
  Crown,
  Link2,
  LogOut,
  Mic,
  MicOff,
  Trophy,
} from 'lucide-react';
import type {
  FloatingQuickReaction,
  MicAccessStatus,
  ParchisiDiceCount,
  ParchisiMode,
  QuickReactionEmoji,
  RoomChatMessage,
  RoomRole,
  VoiceConnectionStatus,
} from '../types/duoplay';
import type { MonopolyTokenId } from '../game/monopolyTypes';
import { MONOPOLY_TOKENS } from '../game/monopolyData';
import { buildRoomShareUrl, copyTextToClipboard } from '../utils/clipboard';
import { useI18n } from '../i18n/LanguageContext';
import { VoiceAvatarCard } from './VoiceAvatarCard';
import { LiveChatPanel } from './LiveChatPanel';
import { LocalSpeakingBars, VoiceStatusBadge } from './VoiceStatusBadge';
import { MonopolyRulesModal } from './monopoly/MonopolyRulesModal';

interface RoomMenuViewProps {
  roomCode: string;
  isHost: boolean;
  isGuest: boolean;
  isAIMode: boolean;
  localRole: RoomRole;
  hostName: string;
  guestName: string;
  guestConnected: boolean;
  diceCount: ParchisiDiceCount;
  gameMode: ParchisiMode;
  parcheesiWins: number;
  monopolyWins: number;
  micMuted: boolean;
  micStatus: MicAccessStatus;
  micHint: string | null;
  hasLocalMic: boolean;
  localAudioLevel: number;
  voiceStatus: VoiceConnectionStatus;
  hostHasAudio: boolean;
  guestHasAudio: boolean;
  hostMicMuted: boolean;
  guestMicMuted: boolean;
  localSpeaking: boolean;
  remoteSpeaking: boolean;
  chatMessages: RoomChatMessage[];
  floatingReactions: FloatingQuickReaction[];
  onSetDiceCount: (count: ParchisiDiceCount) => void;
  onSetGameMode: (mode: ParchisiMode) => void;
  onStartParcheesi: () => void;
  onStartMonopoly: (hostToken: MonopolyTokenId, guestToken: MonopolyTokenId) => void;
  onToggleMic: () => void;
  onRetryVoiceCall: () => void;
  onRequestLeaveRoom: () => void;
  onSendChatMessage: (text: string) => Promise<void>;
  onSendQuickReaction: (emoji: QuickReactionEmoji) => Promise<void>;
  onNotify?: (message: string, tone?: 'success' | 'info' | 'accent') => void;
}

export function RoomMenuView({
  roomCode,
  isHost,
  isGuest,
  isAIMode,
  localRole,
  hostName,
  guestName,
  guestConnected,
  diceCount,
  gameMode,
  parcheesiWins,
  monopolyWins,
  micMuted,
  micStatus,
  micHint,
  hasLocalMic,
  localAudioLevel,
  voiceStatus,
  hostHasAudio,
  guestHasAudio,
  hostMicMuted,
  guestMicMuted,
  localSpeaking,
  remoteSpeaking,
  chatMessages,
  floatingReactions,
  onSetDiceCount,
  onSetGameMode,
  onStartParcheesi,
  onStartMonopoly,
  onToggleMic,
  onRetryVoiceCall,
  onRequestLeaveRoom,
  onSendChatMessage,
  onSendQuickReaction,
  onNotify,
}: RoomMenuViewProps) {
  const { t } = useI18n();
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [monopolyRulesOpen, setMonopolyRulesOpen] = useState(false);
  const [selectedToken, setSelectedToken] = useState<MonopolyTokenId>('hat');

  const canControlGame = isHost || isAIMode;
  const canLaunchGame = canControlGame && guestConnected;
  const partnerDefaultToken: MonopolyTokenId = selectedToken === 'car' ? 'dog' : 'car';

  const hostIsLocal = isHost || isAIMode;
  const guestIsLocal = isGuest;

  const effectiveHostHasAudio = hostIsLocal ? micStatus === 'granted' : hostHasAudio;
  const effectiveGuestHasAudio = guestIsLocal ? micStatus === 'granted' : guestHasAudio;
  const effectiveHostMuted = hostIsLocal ? micMuted : hostMicMuted;
  const effectiveGuestMuted = guestIsLocal ? micMuted : guestMicMuted;
  const effectiveHostSpeaking = hostIsLocal ? localSpeaking : remoteSpeaking;
  const effectiveGuestSpeaking = guestIsLocal ? localSpeaking : remoteSpeaking;

  const handleCopyCode = async () => {
    if (!roomCode || isAIMode) return;
    const ok = await copyTextToClipboard(roomCode);
    if (ok) {
      setCopiedCode(true);
      onNotify?.(t.toastCodeCopied, 'success');
      window.setTimeout(() => setCopiedCode(false), 1800);
    }
  };

  const handleCopyInviteLink = async () => {
    if (!roomCode || isAIMode) return;
    const ok = await copyTextToClipboard(buildRoomShareUrl(roomCode));
    if (ok) {
      setCopiedLink(true);
      onNotify?.(t.toastLinkCopied, 'success');
      window.setTimeout(() => setCopiedLink(false), 1800);
    }
  };

  return (
    <main
      data-testid="room-menu-view"
      className="relative flex-1 min-h-0 w-full overflow-y-auto bg-[#FAF7F2] text-[#1F242D]"
    >
      {/* Subtle pastel radial background matching Home */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden -z-0"
        style={{
          backgroundImage:
            'radial-gradient(640px 420px at 8% 0%, rgba(255, 232, 226, 0.58), transparent 68%), radial-gradient(560px 400px at 94% 16%, rgba(239, 233, 251, 0.65), transparent 68%)',
        }}
      />

      {/* Floating Quick Reactions Layer */}
      {floatingReactions.length > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 bottom-24 z-40 flex justify-center overflow-hidden"
        >
          <div className="relative w-72 h-40">
            {floatingReactions.map((r) => (
              <div
                key={r.id}
                style={{ left: `calc(50% + ${r.offsetX}px)` }}
                className="absolute bottom-0 -translate-x-1/2 flex flex-col items-center animate-bounce"
              >
                <span className="text-3xl sm:text-4xl drop-shadow-sm">{r.emoji}</span>
                <span className="mt-0.5 px-2 py-0.5 rounded-full bg-white/95 border border-[#EAE4DC] text-[10px] font-bold text-[#1F242D] shadow-xs whitespace-nowrap">
                  {r.senderName}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="relative z-10 max-w-6xl mx-auto px-3.5 sm:px-6 py-4 sm:py-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
          {/* LEFT 7 COLUMNS: Room Code + Voice Avatars + Parcheesi Launch Card */}
          <div className="lg:col-span-7 space-y-4 sm:space-y-5">
            {/* 1. Room Header & Invite Controls */}
            <section className="bg-white border border-[#EAE4DC] rounded-3xl p-4 sm:p-5 shadow-[0_4px_20px_rgba(31,36,45,0.05)] space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#1F242D]">
                      {t.roomMenuTitle}
                    </h1>
                    <span
                      data-testid="room-menu-connection-badge"
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold ${
                        guestConnected
                          ? 'bg-[#E6F6EF] text-[#15803D]'
                          : 'bg-[#FEF6DC] text-[#B45309]'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          guestConnected ? 'bg-[#16A34A]' : 'bg-[#F59E0B] animate-pulse'
                        }`}
                      />
                      <span>
                        {guestConnected ? t.roomMenuPartnerReady : t.roomMenuWaitingGuest}
                      </span>
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#6B7280] leading-relaxed">
                    {t.roomMenuSubtitle}
                  </p>
                </div>

                {/* Quick Voice & Leave controls */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    data-testid="room-menu-mic-toggle"
                    onClick={onToggleMic}
                    className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                      micMuted
                        ? 'bg-[#FEE2E2] text-[#DC2626] border-[#FCA5A5]'
                        : 'bg-[#FAF7F2] text-[#1F242D] border-[#EAE4DC] hover:bg-white'
                    }`}
                  >
                    {micMuted ? (
                      <MicOff className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Mic className="w-3.5 h-3.5 text-[#FF6B57] shrink-0" />
                    )}
                    <span>{micMuted ? t.micMuted : t.micActive}</span>
                    <LocalSpeakingBars
                      level={localAudioLevel}
                      muted={micMuted}
                      hasMic={hasLocalMic}
                    />
                  </button>

                  {!isAIMode && (
                    <VoiceStatusBadge status={voiceStatus} onRetry={onRetryVoiceCall} />
                  )}

                  <button
                    type="button"
                    data-testid="room-menu-leave-btn"
                    onClick={onRequestLeaveRoom}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA] hover:bg-[#FEE2E2] transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden sm:inline">{t.leaveRoom}</span>
                  </button>
                </div>
              </div>

              {/* Room Code & Share Invite Link (Duo Mode) */}
              {!isAIMode && roomCode && (
                <div className="rounded-2xl bg-[#FAF7F2] border border-[#EAE4DC] p-3 sm:p-3.5 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#6B7280]">
                      {t.shareCodeLabel}
                    </span>
                    <span
                      dir="ltr"
                      data-testid="room-menu-code"
                      className="font-mono text-xl sm:text-2xl font-extrabold tracking-[0.2em] text-[#1F242D] tabular-nums"
                    >
                      #{roomCode}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="room-menu-copy-code"
                      onClick={handleCopyCode}
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#FFFDF9] border border-[#EAE4DC] text-xs font-bold text-[#1F242D] shadow-2xs transition-colors cursor-pointer"
                    >
                      {copiedCode ? (
                        <Check className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-[#FF6B57] shrink-0" />
                      )}
                      <span>{copiedCode ? t.codeCopiedBtn : t.copyCodeBtn}</span>
                    </button>

                    <button
                      type="button"
                      data-testid="room-menu-copy-link"
                      onClick={handleCopyInviteLink}
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFE8E2] hover:bg-[#FFDAD0] border border-[#FFD1C7] text-xs font-extrabold text-[#C8412F] shadow-2xs transition-colors cursor-pointer"
                    >
                      {copiedLink ? (
                        <Check className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                      ) : (
                        <Link2 className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{copiedLink ? t.linkCopiedBtn : t.copyLinkBtn}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Voice Avatar Cards (Host + Guest/AI) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <VoiceAvatarCard
                  testId="voice-card-host"
                  name={hostName || 'Hôte'}
                  roleLabel={t.hostTag}
                  isLocal={hostIsLocal}
                  hasAudio={effectiveHostHasAudio}
                  isMuted={effectiveHostMuted}
                  isSpeaking={effectiveHostSpeaking}
                  accent="coral"
                />

                <VoiceAvatarCard
                  testId="voice-card-guest"
                  name={guestName || t.guestTag}
                  roleLabel={isAIMode ? t.aiTag : t.guestTag}
                  isLocal={guestIsLocal}
                  isAi={isAIMode}
                  isWaiting={!guestConnected}
                  hasAudio={effectiveGuestHasAudio}
                  isMuted={effectiveGuestMuted}
                  isSpeaking={effectiveGuestSpeaking}
                  accent={isAIMode ? 'lavender' : 'gold'}
                />
              </div>

              {micHint && (
                <p className="text-xs font-medium text-[#6B7280] bg-[#FAF7F2] border border-[#EAE4DC] rounded-xl px-3 py-2">
                  {micHint}
                </p>
              )}
            </section>

            {/* 2. Two-Game Pastel Bento Selector: Parcheesi & Classic Monopoly (Host-Controlled Start) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* CARD 1: PARCHEESI ROYAL (100% Preserved Controls) */}
              <section
                data-testid="room-menu-parcheesi-card"
                className="bg-white border border-[#EAE4DC] rounded-3xl p-4 sm:p-5 shadow-[0_6px_26px_rgba(31,36,45,0.06)] flex flex-col justify-between gap-4"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      {/* Classic 4-Color Parcheesi Emblem */}
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#FEF6DC] via-[#FFFDF9] to-[#FFE8E2] border border-[#F3E3BE] p-1.5 grid grid-cols-2 gap-1 shrink-0 shadow-xs">
                        <span className="rounded-sm bg-[#1E88E5]" />
                        <span className="rounded-sm bg-[#FBC02D]" />
                        <span className="rounded-sm bg-[#E53935]" />
                        <span className="rounded-sm bg-[#2E9E5B]" />
                      </div>

                      <div className="min-w-0 space-y-0.5">
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#D97706]">
                          <Crown className="w-3 h-3 shrink-0" />
                          <span>{t.roomMenuParcheesiBadge}</span>
                        </span>
                        <h2 className="text-lg sm:text-xl font-extrabold text-[#1F242D] leading-tight">
                          {t.roomMenuParcheesiTitle}
                        </h2>
                        <p className="text-xs text-[#6B7280] leading-relaxed">
                          {t.roomMenuParcheesiDesc}
                        </p>
                      </div>
                    </div>

                    {parcheesiWins > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FEF6DC] border border-[#F3E3BE] text-[11px] font-extrabold text-[#B45309] shrink-0 tabular-nums">
                        <Trophy className="w-3 h-3 shrink-0" />
                        <span>{parcheesiWins}</span>
                      </span>
                    )}
                  </div>

                  {/* 🎲 1 Dé / 🎲🎲 2 Dés & Mode Selectors */}
                  <div className="rounded-2xl bg-[#FAF7F2] border border-[#EAE4DC] p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#6B7280]">
                        {t.roomMenuDiceLabel}
                      </span>
                      {!canControlGame && (
                        <span className="text-[10px] font-bold text-[#7C5CFC]">
                          {t.roomMenuDiceHostHint}
                        </span>
                      )}
                    </div>

                    <div
                      role="group"
                      aria-label={t.roomMenuDiceLabel}
                      className="grid grid-cols-2 gap-1.5 p-1 rounded-full bg-white border border-[#EAE4DC]"
                    >
                      <button
                        type="button"
                        data-testid="room-menu-dice-1"
                        aria-pressed={diceCount === 1}
                        disabled={!canControlGame}
                        onClick={() => onSetDiceCount(1)}
                        className={`min-h-[38px] px-2.5 py-1.5 rounded-full text-xs font-extrabold transition-all whitespace-nowrap ${
                          diceCount === 1
                            ? 'bg-[#FF6B57] text-white shadow-[0_4px_12px_rgba(255,107,87,0.32)]'
                            : 'text-[#6B7280] hover:text-[#1F242D]'
                        } ${canControlGame ? 'cursor-pointer' : 'cursor-default opacity-90'}`}
                      >
                        {t.roomMenuDice1}
                      </button>
                      <button
                        type="button"
                        data-testid="room-menu-dice-2"
                        aria-pressed={diceCount === 2}
                        disabled={!canControlGame}
                        onClick={() => onSetDiceCount(2)}
                        className={`min-h-[38px] px-2.5 py-1.5 rounded-full text-xs font-extrabold transition-all whitespace-nowrap ${
                          diceCount === 2
                            ? 'bg-[#FF6B57] text-white shadow-[0_4px_12px_rgba(255,107,87,0.32)]'
                            : 'text-[#6B7280] hover:text-[#1F242D]'
                        } ${canControlGame ? 'cursor-pointer' : 'cursor-default opacity-90'}`}
                      >
                        {t.roomMenuDice2}
                      </button>
                    </div>

                    <div className="pt-0.5 space-y-1.5">
                      <span className="block text-[11px] font-extrabold uppercase tracking-wider text-[#6B7280]">
                        {t.roomMenuModeLabel}
                      </span>
                      <div
                        role="group"
                        aria-label={t.roomMenuModeLabel}
                        className="grid grid-cols-2 gap-1.5 p-1 rounded-full bg-white border border-[#EAE4DC]"
                      >
                        <button
                          type="button"
                          data-testid="room-menu-mode-1v1"
                          aria-pressed={gameMode === '1v1'}
                          disabled={!canControlGame}
                          onClick={() => onSetGameMode('1v1')}
                          className={`min-h-[36px] px-2 py-1 rounded-full text-[11px] font-extrabold transition-all whitespace-nowrap ${
                            gameMode === '1v1'
                              ? 'bg-[#1F242D] text-white shadow-xs'
                              : 'text-[#6B7280] hover:text-[#1F242D]'
                          } ${canControlGame ? 'cursor-pointer' : 'cursor-default opacity-90'}`}
                        >
                          {t.roomMenuMode1v1}
                        </button>
                        <button
                          type="button"
                          data-testid="room-menu-mode-4p"
                          aria-pressed={gameMode === '4p'}
                          disabled={!canControlGame}
                          onClick={() => onSetGameMode('4p')}
                          className={`min-h-[36px] px-2 py-1 rounded-full text-[11px] font-extrabold transition-all whitespace-nowrap ${
                            gameMode === '4p'
                              ? 'bg-[#7C5CFC] text-white shadow-xs'
                              : 'text-[#6B7280] hover:text-[#1F242D]'
                          } ${canControlGame ? 'cursor-pointer' : 'cursor-default opacity-90'}`}
                        >
                          {t.roomMenuMode4p}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Host Launch CTA vs Guest Non-Clickable Waiting Banner */}
                {canControlGame ? (
                  <button
                    type="button"
                    data-start="true"
                    data-testid="room-menu-play-parcheesi"
                    disabled={!canLaunchGame}
                    onClick={onStartParcheesi}
                    className={`w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl text-sm font-extrabold transition-all whitespace-nowrap ${
                      canLaunchGame
                        ? 'btn-shine bg-[#FF6B57] hover:bg-[#F25743] text-white shadow-[0_8px_22px_-4px_rgba(255,107,87,0.4)] hover:-translate-y-0.5 cursor-pointer'
                        : 'bg-[#EAE4DC] text-[#6B7280] cursor-not-allowed'
                    }`}
                  >
                    {canLaunchGame ? (
                      <span>{t.roomMenuPlayBtn}</span>
                    ) : (
                      <>
                        <Clock className="w-4 h-4 shrink-0" />
                        <span>{t.roomMenuPlayWaitingBtn}</span>
                      </>
                    )}
                  </button>
                ) : (
                  <div
                    role="status"
                    data-testid="room-menu-guest-waiting"
                    className="w-full min-h-[48px] px-3 py-2.5 rounded-2xl bg-[#EFE9FB] border border-[#DDD4F7] text-[#5B21B6] flex items-center justify-center text-center text-xs font-extrabold"
                  >
                    <span>{t.roomMenuGuestWaitingBadge}</span>
                  </div>
                )}
              </section>

              {/* CARD 2: CLASSIC MONOPOLY */}
              <section
                data-testid="room-menu-monopoly-card"
                className="bg-white border border-[#EAE4DC] rounded-3xl p-4 sm:p-5 shadow-[0_6px_26px_rgba(31,36,45,0.06)] flex flex-col justify-between gap-4"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      {/* Classic Monopoly Emblem styled in Cream & Pastel */}
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#E6F6EF] via-[#F7FCF9] to-[#FFE8E2] border border-[#C7E9D6] flex flex-col items-center justify-center shrink-0 shadow-xs relative overflow-hidden">
                        <span className="text-xl leading-none">🎩</span>
                        <span className="mt-0.5 px-1 rounded-xs bg-[#D92D20] text-white text-[7px] font-black tracking-wider">
                          MONO
                        </span>
                      </div>

                      <div className="min-w-0 space-y-0.5">
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#15803D]">
                          <Building2 className="w-3 h-3 shrink-0" />
                          <span>{t.roomMenuMonopolyBadge}</span>
                        </span>
                        <h2 className="text-lg sm:text-xl font-extrabold text-[#1F242D] leading-tight">
                          {t.roomMenuMonopolyTitle}
                        </h2>
                        <p className="text-xs text-[#6B7280] leading-relaxed">
                          {t.roomMenuMonopolyDesc}
                        </p>
                      </div>
                    </div>

                    {monopolyWins > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E6F6EF] border border-[#BBF7D0] text-[11px] font-extrabold text-[#15803D] shrink-0 tabular-nums">
                        <Trophy className="w-3 h-3 shrink-0" />
                        <span>{monopolyWins}</span>
                      </span>
                    )}
                  </div>

                  {/* Classic Token Picker & Rules Guide Access */}
                  <div className="rounded-2xl bg-[#FAF7F2] border border-[#EAE4DC] p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#6B7280]">
                        {t.roomMenuMonopolyTokenLabel}
                      </span>
                      <span className="text-[11px] font-extrabold text-[#15803D] tabular-nums">
                        $1,500 · Duo
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5">
                      {(Object.keys(MONOPOLY_TOKENS) as MonopolyTokenId[]).map((tid) => {
                        const tok = MONOPOLY_TOKENS[tid];
                        const shortLabel: Record<MonopolyTokenId, string> = {
                          hat: 'Hat',
                          car: 'Car',
                          dog: 'Dog',
                          ship: 'Ship',
                        };
                        const active = selectedToken === tid;
                        return (
                          <button
                            key={tid}
                            type="button"
                            data-testid={`room-menu-token-${tid}`}
                            disabled={!canControlGame}
                            onClick={() => setSelectedToken(tid)}
                            className={`min-h-[42px] rounded-xl border flex flex-col items-center justify-center py-1 transition-all ${
                              active
                                ? 'bg-[#FF6B57] text-white border-[#FF6B57] shadow-xs'
                                : 'bg-white text-[#1F242D] border-[#EAE4DC] hover:border-[#FF6B57]/50'
                            } ${canControlGame ? 'cursor-pointer' : 'cursor-default opacity-85'}`}
                          >
                            <span className="text-base leading-none">{tok.emoji}</span>
                            <span className="text-[9.5px] font-bold mt-0.5">
                              {shortLabel[tid]}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      data-testid="room-menu-monopoly-rules-btn"
                      onClick={() => setMonopolyRulesOpen(true)}
                      className="w-full min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#FFE8E2]/60 border border-[#EAE4DC] text-xs font-extrabold text-[#1F242D] cursor-pointer transition-colors"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-[#FF6B57] shrink-0" />
                      <span>{t.roomMenuMonopolyRulesLink.replace(/^📖\s*/, '')}</span>
                    </button>
                  </div>
                </div>

                {/* Host Launch CTA vs Guest Non-Clickable Waiting Banner */}
                {canControlGame ? (
                  <button
                    type="button"
                    data-testid="room-menu-play-monopoly"
                    disabled={!canLaunchGame}
                    onClick={() => onStartMonopoly(selectedToken, partnerDefaultToken)}
                    className={`w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl text-sm font-extrabold transition-all whitespace-nowrap ${
                      canLaunchGame
                        ? 'btn-shine bg-[#16A34A] hover:bg-[#15803D] text-white shadow-[0_8px_22px_-4px_rgba(22,163,74,0.38)] hover:-translate-y-0.5 cursor-pointer'
                        : 'bg-[#EAE4DC] text-[#6B7280] cursor-not-allowed'
                    }`}
                  >
                    {canLaunchGame ? (
                      <span>{t.roomMenuMonopolyPlayBtn}</span>
                    ) : (
                      <>
                        <Clock className="w-4 h-4 shrink-0" />
                        <span>{t.roomMenuPlayWaitingBtn}</span>
                      </>
                    )}
                  </button>
                ) : (
                  <div
                    role="status"
                    data-testid="room-menu-monopoly-guest-waiting"
                    className="w-full min-h-[48px] px-3 py-2.5 rounded-2xl bg-[#EFE9FB] border border-[#DDD4F7] text-[#5B21B6] flex items-center justify-center text-center text-xs font-extrabold"
                  >
                    <span>{t.roomMenuGuestWaitingBadge}</span>
                  </div>
                )}
              </section>
            </div>
          </div>

          {/* RIGHT 5 COLUMNS: Persistent Live Chat + Quick Reactions (❤️ 😂 🔥) */}
          <div className="lg:col-span-5">
            <LiveChatPanel
              messages={chatMessages}
              localRole={localRole}
              onSendMessage={onSendChatMessage}
              onSendReaction={onSendQuickReaction}
              variant="inline"
            />
          </div>
        </div>
      </div>

      {/* Monopoly Rules Guide Modal accessible anytime from Room Menu */}
      <MonopolyRulesModal
        open={monopolyRulesOpen}
        onClose={() => setMonopolyRulesOpen(false)}
      />
    </main>
  );
}
