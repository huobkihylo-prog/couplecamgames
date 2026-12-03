import { useEffect, useState } from 'react';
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
  Share2,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  ROOM_SEAT_COLOR_ORDER,
  ROOM_SEAT_HEX,
  type AiOpponentCount,
  type DiceSkin,
  type FloatingQuickReaction,
  type MicAccessStatus,
  type ParchisiDiceCount,
  type ParchisiMode,
  type QuickReactionEmoji,
  type RoomChatMessage,
  type RoomPlayerSlot,
  type RoomReactionKind,
  type RoomRole,
  type RoomSeatIndex,
  type ThrowableItemId,
  type VoiceConnectionStatus,
} from '../types/duoplay';
import type { MonopolyTokenId } from '../game/monopolyTypes';
import { MONOPOLY_TOKENS } from '../game/monopolyData';
import { buildRoomShareUrl, copyTextToClipboard } from '../utils/clipboard';
import { isSeatBrieflyReconnecting } from '../utils/sessionPersistence';
import { useI18n } from '../i18n/LanguageContext';
import { getLocalizedDiceSkinLabel, getLocalizedTokenName } from '../i18n/i18n';
import { LiveChatPanel } from './LiveChatPanel';
import { LocalSpeakingBars, VoiceStatusBadge } from './VoiceStatusBadge';
import { MonopolyRulesModal } from './monopoly/MonopolyRulesModal';
import { MirageLobbyCardSvg } from './mirage/MirageArtwork';
import { MirageRulesModal } from './mirage/MirageRulesModal';
import { PoolLobbyCardSvg, PoolRulesModal } from './pool/PoolArtwork';
import { Hez2LobbyCardSvg } from './hez2/CartaCard';
import { Hez2RulesModal } from './hez2/Hez2RulesModal';
import { LobbyResponsiveAdSlot } from './AdBanner';
import type { PoolLaunchOptions, PoolTableSkin } from '../game/poolTypes';
import { DiceSkinSelector } from './StyledDie';
import { ThrowablePopover } from './ThrowableArtwork';
import { InstallAppBanner } from './InstallAppBanner';
import { INITIAL_WALLET_COINS, type StakeTier } from '../game/coinsEngine';
import { GoldCoinSvg, StakeTierSelector } from './CasinoBettingUI';

interface RoomMenuViewProps {
  roomCode: string;
  isHost: boolean;
  isGuest: boolean;
  isAIMode: boolean;
  localRole: RoomRole;
  localSeat: RoomSeatIndex;
  roomPlayers: RoomPlayerSlot[];
  aiOpponentCount: AiOpponentCount;
  diceSkin: DiceSkin;
  hostName: string;
  guestName: string;
  guestConnected: boolean;
  diceCount: ParchisiDiceCount;
  gameMode: ParchisiMode;
  parcheesiWins: number;
  monopolyWins: number;
  mirageWins: number;
  poolWins: number;
  hez2Wins: number;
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
  remoteSpeakingBySeat: Record<number, boolean>;
  chatMessages: RoomChatMessage[];
  floatingReactions: FloatingQuickReaction[];
  onSetDiceCount: (count: ParchisiDiceCount) => void;
  onSetGameMode: (mode: ParchisiMode) => void;
  onSetAiOpponentCount: (count: AiOpponentCount) => void;
  onSetDiceSkin: (skin: DiceSkin) => void;
  onStartParcheesi: () => void;
  onStartMonopoly: (hostToken: MonopolyTokenId, guestToken: MonopolyTokenId) => void;
  onStartMirage: () => void;
  onStartPool: (options: PoolLaunchOptions) => void;
  onStartHez2: () => void;
  onToggleMic: () => void;
  onRetryVoiceCall: () => void;
  onRequestLeaveRoom: () => void;
  onSendChatMessage: (text: string) => Promise<void>;
  onSendQuickReaction: (emoji: QuickReactionEmoji) => Promise<void>;
  onSendRoomReaction: (
    kind: RoomReactionKind,
    item: string,
    targetSeat?: RoomSeatIndex,
  ) => Promise<boolean> | void;
  reactionCooldownActive: boolean;
  reactionSfxMuted: boolean;
  onToggleReactionSfxMuted: () => void;
  walletCoins: number;
  selectedStake: StakeTier;
  onSelectStake: (tier: StakeTier) => void;
  onClaimFreeRefill: () => void;
  onNotify?: (message: string, tone?: 'success' | 'info' | 'accent') => void;
}

const SEAT_PASTEL_BG: readonly string[] = [
  'bg-[#FFF2EE] border-[#FFD3C8]',
  'bg-[#EEF9F2] border-[#C5EBD3]',
  'bg-[#EFF6FF] border-[#C8DFFE]',
  'bg-[#FEF9E7] border-[#F8E29D]',
];

export function RoomMenuView({
  roomCode,
  isHost,
  isAIMode,
  localRole,
  localSeat,
  roomPlayers,
  aiOpponentCount,
  diceSkin,
  guestConnected,
  diceCount,
  parcheesiWins,
  monopolyWins,
  mirageWins,
  poolWins,
  hez2Wins,
  micMuted,
  micStatus,
  micHint,
  hasLocalMic,
  localAudioLevel,
  voiceStatus,
  localSpeaking,
  remoteSpeaking,
  remoteSpeakingBySeat,
  chatMessages,
  floatingReactions,
  onSetDiceCount,
  onSetAiOpponentCount,
  onSetDiceSkin,
  onStartParcheesi,
  onStartMonopoly,
  onStartMirage,
  onStartPool,
  onStartHez2,
  onToggleMic,
  onRetryVoiceCall,
  onRequestLeaveRoom,
  onSendChatMessage,
  onSendQuickReaction,
  onSendRoomReaction,
  reactionCooldownActive,
  reactionSfxMuted,
  onToggleReactionSfxMuted,
  walletCoins,
  selectedStake,
  onSelectStake,
  onClaimFreeRefill,
  onNotify,
}: RoomMenuViewProps) {
  const { lang, t } = useI18n();
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [monopolyRulesOpen, setMonopolyRulesOpen] = useState(false);
  const [mirageRulesOpen, setMirageRulesOpen] = useState(false);
  const [poolRulesOpen, setPoolRulesOpen] = useState(false);
  const [hez2RulesOpen, setHez2RulesOpen] = useState(false);
  const [poolGuideEnabled, setPoolGuideEnabled] = useState(true);
  const [poolShotClockEnabled, setPoolShotClockEnabled] = useState(!isAIMode);
  const [poolCallPocketEnabled, setPoolCallPocketEnabled] = useState(true);
  const [poolTableSkin, setPoolTableSkin] = useState<PoolTableSkin>('classic');
  const [selectedToken, setSelectedToken] = useState<MonopolyTokenId>('hat');
  const [throwTarget, setThrowTarget] = useState<{
    seat: RoomSeatIndex;
    name: string;
    rect: DOMRect;
  } | null>(null);
  const [presenceNowMs, setPresenceNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (isAIMode) return;
    const id = window.setInterval(() => setPresenceNowMs(Date.now()), 10_000);
    return () => window.clearInterval(id);
  }, [isAIMode]);

  const canControlGame = isHost || isAIMode;
  const activePlayerCount = Math.max(1, roomPlayers.length);
  const canLaunchGame = canControlGame && (isAIMode || activePlayerCount >= 2 || guestConnected);
  const partnerDefaultToken: MonopolyTokenId = selectedToken === 'car' ? 'dog' : 'car';

  const handleCopyCode = async () => {
    if (!roomCode || isAIMode) return;
    const ok = await copyTextToClipboard(roomCode);
    if (ok) {
      setCopiedCode(true);
      onNotify?.(t.toastCodeCopied, 'success');
      window.setTimeout(() => setCopiedCode(false), 1800);
    }
  };

  const handleShareInviteLink = async () => {
    if (!roomCode || isAIMode) return;
    const inviteUrl = buildRoomShareUrl(roomCode);

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'TitritGames',
          text: `${t.shareInviteText} #${roomCode}`,
          url: inviteUrl,
        });
        onNotify?.(t.toastInviteShared, 'success');
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        // Fall through to clipboard copy on unsupported/denied Web Share
      }
    }

    const ok = await copyTextToClipboard(inviteUrl);
    if (ok) {
      setCopiedLink(true);
      onNotify?.(t.toastLinkCopied, 'success');
      window.setTimeout(() => setCopiedLink(false), 1800);
    }
  };

  const slotBySeat = new Map<RoomSeatIndex, RoomPlayerSlot>();
  for (const p of roomPlayers) {
    slotBySeat.set(p.seat, p);
  }

  return (
    <main
      data-testid="room-menu-view"
      className="relative flex-1 min-h-0 w-full overflow-y-auto bg-[#FAF7F2] text-[#1F242D]"
    >
      {/* Subtle pastel radial ambiance */}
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

      <div className="pwa-safe-bottom-lg relative z-10 max-w-6xl mx-auto px-3.5 sm:px-6 py-4 sm:py-5 space-y-4">
        {/* Non-intrusive PWA Install Banner (Room Lobby ONLY — NEVER inside games) */}
        <InstallAppBanner />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
          {/* LEFT 7 COLUMNS: Room Code + 2x2 4-Player Grid + 3D Dice Skin Picker + 2 Game Cards */}
          <div className="lg:col-span-7 space-y-4">
            {/* 1. Room Header, Invite Controls & 2x2 4-Player Seat Grid */}
            <section className="tactile-card rounded-3xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#1F242D]">
                      {t.roomMenuTitle}
                    </h1>
                    <span
                      data-testid="room-menu-connection-badge"
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold ${
                        canLaunchGame || guestConnected
                          ? 'bg-[#E6F6EF] text-[#15803D]'
                          : 'bg-[#FEF6DC] text-[#B45309]'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          canLaunchGame || guestConnected
                            ? 'bg-[#16A34A]'
                            : 'bg-[#F59E0B] animate-pulse'
                        }`}
                      />
                      <span>
                        {activePlayerCount}/4 ·{' '}
                        {canLaunchGame || guestConnected
                          ? t.roomMenuPlayersReady
                          : t.roomMenuWaitingPlayers}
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

              {/* Room Code & Share Invite Link (Multiplayer Mode) */}
              {!isAIMode && roomCode && (
                <div className="rounded-2xl bg-[#FAF7F2] border border-[#EAE4DC] p-3 flex flex-wrap items-center justify-between gap-2.5">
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
                      className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#FFFDF9] border border-[#EAE4DC] text-xs font-bold text-[#1F242D] shadow-2xs transition-colors cursor-pointer"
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
                      onClick={() => void handleShareInviteLink()}
                      className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFE8E2] hover:bg-[#FFDAD0] border border-[#FFD1C7] text-xs font-extrabold text-[#C8412F] shadow-2xs transition-colors cursor-pointer"
                    >
                      {copiedLink ? (
                        <Check className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                      ) : typeof navigator !== 'undefined' && typeof navigator.share === 'function' ? (
                        <Share2 className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <Link2 className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>
                        {copiedLink
                          ? t.linkCopiedBtn
                          : typeof navigator !== 'undefined' && typeof navigator.share === 'function'
                            ? t.shareInviteBtn
                            : t.copyLinkBtn}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {/* Solo AI Opponent Count Selector (1, 2, or 3 AI -> 2 to 4 players!) */}
              {isAIMode && (
                <div
                  data-testid="room-menu-ai-count"
                  className="rounded-2xl bg-[#FAF7F2] border border-[#EAE4DC] p-3 flex flex-wrap items-center justify-between gap-2.5"
                >
                  <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#1F242D]">
                    <Users className="w-4 h-4 text-[#7C5CFC]" />
                    <span>{t.roomMenuAiOpponentsLabel}</span>
                  </div>
                  <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white border border-[#EAE4DC]">
                    {([1, 2, 3] as AiOpponentCount[]).map((count) => {
                      const active = aiOpponentCount === count;
                      const label =
                        count === 1 ? t.roomMenuAi1 : count === 2 ? t.roomMenuAi2 : t.roomMenuAi3;
                      return (
                        <button
                          key={count}
                          type="button"
                          data-testid={`room-menu-ai-count-${count}`}
                          aria-pressed={active}
                          onClick={() => onSetAiOpponentCount(count)}
                          className={`min-h-[32px] px-3 py-1 rounded-full text-xs font-extrabold transition-all cursor-pointer ${
                            active
                              ? 'bg-[#7C5CFC] text-white shadow-xs'
                              : 'text-[#6B7280] hover:text-[#1F242D]'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 2x2 4-Player Seat Grid */}
              <div
                data-testid="room-menu-player-grid"
                className="grid grid-cols-2 gap-2.5"
              >
                {([0, 1, 2, 3] as RoomSeatIndex[]).map((seat) => {
                  const slot = slotBySeat.get(seat);
                  const seatColor = ROOM_SEAT_COLOR_ORDER[seat];
                  const hex = ROOM_SEAT_HEX[seatColor];

                  if (!slot) {
                    return (
                      <div
                        key={seat}
                        data-testid={`room-seat-${seat}-empty`}
                        className="rounded-2xl border border-dashed border-[#DDD3C5] bg-[#FAF7F2]/60 px-3 py-3 flex items-center gap-2.5 text-[#9CA3AF]"
                      >
                        <div className="w-9 h-9 rounded-full bg-white border border-dashed border-[#D6CBBB] flex items-center justify-center shrink-0">
                          <UserPlus className="w-4 h-4 text-[#B5ABA0]" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#9CA3AF] truncate">
                            {t.roomMenuOpenSeat}
                          </p>
                          <p className="text-[10px] font-semibold text-[#B5ABA0]">
                            #{seat + 1}
                          </p>
                        </div>
                      </div>
                    );
                  }

                  const isMe = slot.seat === localSeat;
                  const speaking = isMe
                    ? localSpeaking
                    : Boolean(remoteSpeakingBySeat[slot.seat] ?? (slot.seat === 1 && remoteSpeaking));
                  const muted = isMe ? micMuted : slot.micMuted;
                  const audioLive = isMe ? micStatus === 'granted' : slot.hasAudio;
                  const brieflyReconnecting =
                    !isMe && !slot.isAi && isSeatBrieflyReconnecting(slot.lastSeen, presenceNowMs);
                  const initials = slot.name.trim().slice(0, 2).toUpperCase() || `P${seat + 1}`;

                  const cardContent = (
                    <>
                      <div
                        style={{ backgroundColor: hex.dot }}
                        className="relative w-9 h-9 rounded-full text-white font-extrabold text-xs flex items-center justify-center shrink-0 shadow-xs"
                      >
                        {initials}
                        {(slot.isHost || slot.seat === 0) && (
                          <span className="absolute -top-1 -end-1 w-4 h-4 rounded-full bg-[#FEF6DC] border border-white text-[#D97706] flex items-center justify-center">
                            <Crown className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </div>

                      <div className="min-w-0 flex-1 text-start">
                        <div className="flex items-center gap-1 min-w-0">
                          <p className="text-xs sm:text-sm font-extrabold text-[#1F242D] truncate">
                            {slot.name}
                          </p>
                          {isMe && (
                            <span className="px-1.5 py-0.2 rounded-full bg-white/90 text-[9px] font-extrabold text-[#FF6B57] shrink-0">
                              {t.youTag}
                            </span>
                          )}
                          {brieflyReconnecting && (
                            <span
                              data-testid={`room-seat-${seat}-reconnecting`}
                              className="px-1.5 py-0.2 rounded-full bg-[#FEF6DC] border border-[#F5DF98] text-[9px] font-extrabold text-[#92400E] shrink-0 animate-pulse"
                            >
                              {t.audioStatusReconnecting}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 sm:gap-1.5 mt-0.5 text-[10px] font-bold text-[#6B7280] min-w-0">
                          <span className="truncate">
                            {slot.isAi
                              ? t.aiTag
                              : slot.isHost || slot.seat === 0
                                ? t.hostTag
                                : t.guestTag}
                          </span>
                          <span className="hidden sm:inline">·</span>
                          <span className="hidden sm:inline truncate">
                            🎲 {getLocalizedDiceSkinLabel(slot.diceSkin, lang)}
                          </span>
                          <span>·</span>
                          <span
                            dir="ltr"
                            className="inline-flex items-center gap-0.5 font-extrabold text-[#8A6208] tabular-nums shrink-0"
                          >
                            <GoldCoinSvg size={12} />
                            {(isMe
                              ? walletCoins
                              : slot.isAi
                                ? Math.max(INITIAL_WALLET_COINS, selectedStake * 2)
                                : (slot.coins ?? INITIAL_WALLET_COINS)
                            ).toLocaleString('en-US')}
                          </span>
                        </div>
                      </div>

                      {!slot.isAi && (
                        <span
                          className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                            muted
                              ? 'bg-[#FEE2E2] text-[#DC2626]'
                              : speaking
                                ? 'bg-[#16A34A] text-white animate-pulse'
                                : audioLive
                                  ? 'bg-white/90 text-[#15803D]'
                                  : 'bg-white/70 text-[#9CA3AF]'
                          }`}
                        >
                          {muted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                        </span>
                      )}
                    </>
                  );

                  if (!isMe) {
                    return (
                      <button
                        key={seat}
                        type="button"
                        data-testid={`room-seat-${seat}`}
                        data-reaction-target={`seat-${seat}`}
                        aria-label={`${t.reactionTapToThrowAria} ${slot.name}`}
                        onClick={(e) => {
                          setThrowTarget({
                            seat,
                            name: slot.name,
                            rect: e.currentTarget.getBoundingClientRect(),
                          });
                        }}
                        className={`w-full rounded-2xl border px-3 py-2.5 flex items-center gap-2.5 transition-all hover:shadow-sm hover:brightness-[0.99] cursor-pointer ${
                          SEAT_PASTEL_BG[seat]
                        } ${speaking ? 'ring-2 ring-[#FF6B57]/50 shadow-sm' : ''}`}
                      >
                        {cardContent}
                      </button>
                    );
                  }

                  return (
                    <div
                      key={seat}
                      data-testid={`room-seat-${seat}`}
                      data-reaction-target={`seat-${seat}`}
                      className={`rounded-2xl border px-3 py-2.5 flex items-center gap-2.5 transition-all ${
                        SEAT_PASTEL_BG[seat]
                      } ${speaking ? 'ring-2 ring-[#FF6B57]/50 shadow-sm' : ''}`}
                    >
                      {cardContent}
                    </div>
                  );
                })}
              </div>

              {/* 3D Dice Skin Selector (Simple / Girly / Golden) */}
              <DiceSkinSelector
                value={diceSkin}
                onChange={onSetDiceSkin}
                labels={{
                  title: t.diceSkinTitle,
                  simple: t.diceSkinSimple,
                  girly: t.diceSkinGirly,
                  golden: t.diceSkinGolden,
                }}
              />

              {micHint && (
                <p className="text-xs font-medium text-[#6B7280] bg-[#FAF7F2] border border-[#EAE4DC] rounded-xl px-3 py-2">
                  {micHint}
                </p>
              )}
            </section>

            {/* 1B. Luxury VIP Casino Virtual Coin Stake Selector (0 / 50 / 100 / 250 / 500) */}
            <StakeTierSelector
              selectedStake={selectedStake}
              coins={walletCoins}
              playerCount={activePlayerCount}
              canEdit={canControlGame}
              onSelectStake={onSelectStake}
              onClaimRefill={onClaimFreeRefill}
            />

            {/* 2. Two-Game Tactile 3D Pastel Bento Selector: Parcheesi & Classic Monopoly */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* CARD 1: PARCHEESI ROYAL (2–4 Players) */}
              <section
                data-testid="room-menu-parcheesi-card"
                className="tactile-card rounded-3xl p-4 sm:p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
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

                  {/* 1 Die / 2 Dice Selector (Locked once launched) */}
                  <div className="rounded-2xl bg-[#FAF7F2] border border-[#EAE4DC] p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#6B7280]">
                        {t.roomMenuDiceLabel}
                      </span>
                      <span className="text-[11px] font-extrabold text-[#FF6B57] tabular-nums">
                        {Math.max(2, activePlayerCount)}P
                      </span>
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
                        ? 'btn-shine tactile-btn-coral cursor-pointer'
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

              {/* CARD 2: CLASSIC MONOPOLY (2–4 Players) */}
              <section
                data-testid="room-menu-monopoly-card"
                className="tactile-card rounded-3xl p-4 sm:p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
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
                        $1,500 · {Math.max(2, activePlayerCount)}P
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5">
                      {(Object.keys(MONOPOLY_TOKENS) as MonopolyTokenId[]).map((tid) => {
                        const tok = MONOPOLY_TOKENS[tid];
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
                            <span className="text-[9.5px] font-bold mt-0.5 truncate max-w-full px-0.5">
                              {getLocalizedTokenName(tid, lang)}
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
                      <span>{t.roomMenuMonopolyRulesLink}</span>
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
                        ? 'btn-shine tactile-btn-sage cursor-pointer'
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

              {/* CARD 3: MIRAGE — SPLIT-REALITY STRATEGY & BLUFFING (2–4 Players) */}
              <section
                data-testid="room-menu-mirage-card"
                className="md:col-span-2 tactile-card rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row items-stretch gap-4 overflow-hidden"
              >
                {/* Left Custom Isometric 3D Pastel Preview */}
                <div className="sm:w-52 shrink-0 rounded-2xl border border-[#EAE4DC] bg-[#FFFDF9] overflow-hidden shadow-2xs flex items-center justify-center">
                  <MirageLobbyCardSvg className="w-full h-32 sm:h-full object-cover" />
                </div>

                {/* Right Info, 2-4 Players Badge, Rules & Coral Play CTA */}
                <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#FF6B57]">
                        <Crown className="w-3 h-3 shrink-0" />
                        <span>{t.roomMenuMirageBadge}</span>
                      </span>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          data-testid="room-menu-mirage-players-badge"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FAF7F2] border border-[#EAE4DC] text-[11px] font-extrabold text-[#1F242D]"
                        >
                          <Users className="w-3 h-3 text-[#FF6B57] shrink-0" />
                          <span>{t.roomMenuPlayersBadge}</span>
                        </span>

                        {mirageWins > 0 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FEF6DC] border border-[#F3E3BE] text-[11px] font-extrabold text-[#B45309] tabular-nums">
                            <Trophy className="w-3 h-3 shrink-0" />
                            <span>{mirageWins}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <h2 className="text-xl font-extrabold tracking-tight text-[#1F242D] leading-tight">
                      {t.roomMenuMirageTitle}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#6B7280] leading-relaxed">
                      {t.roomMenuMirageDesc}
                    </p>
                  </div>

                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="room-menu-mirage-rules-btn"
                      onClick={() => setMirageRulesOpen(true)}
                      className="min-h-[46px] px-3.5 rounded-2xl bg-[#FAF7F2] hover:bg-[#FFE8E2]/60 border border-[#EAE4DC] text-xs font-extrabold text-[#1F242D] inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-[#FF6B57] shrink-0" />
                      <span>{t.roomMenuMonopolyRulesLink}</span>
                    </button>

                    {canControlGame ? (
                      <button
                        type="button"
                        data-testid="room-menu-play-mirage"
                        disabled={!canLaunchGame}
                        onClick={onStartMirage}
                        className={`flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-extrabold transition-all whitespace-nowrap ${
                          canLaunchGame
                            ? 'btn-shine tactile-btn-coral cursor-pointer'
                            : 'bg-[#EAE4DC] text-[#6B7280] cursor-not-allowed'
                        }`}
                      >
                        {canLaunchGame ? (
                          <span>{t.roomMenuMiragePlayBtn}</span>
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
                        data-testid="room-menu-mirage-guest-waiting"
                        className="flex-1 min-h-[46px] px-3 py-2 rounded-2xl bg-[#EFE9FB] border border-[#DDD4F7] text-[#5B21B6] flex items-center justify-center text-center text-xs font-extrabold"
                      >
                        <span>{t.roomMenuGuestWaitingBadge}</span>
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* CARD 4: 8-BALL POOL — BOUTIQUE 3D LUXURY BILLIARDS (2 Players + Live Spectators) */}
              <section
                data-testid="room-menu-pool-card"
                className="md:col-span-2 tactile-card rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row items-stretch gap-4 overflow-hidden"
              >
                {/* Left Custom 3D Luxury Pool Table Preview (reacts live to Classic / Girly / Golden skin!) */}
                <div className="sm:w-52 shrink-0 rounded-2xl border border-[#EAE4DC] bg-[#FFFDF9] overflow-hidden shadow-2xs flex items-center justify-center">
                  <PoolLobbyCardSvg
                    skin={poolTableSkin}
                    className="w-full h-36 sm:h-full object-cover"
                  />
                </div>

                {/* Right Info, 2 Players Badge, Pre-Match Guide & Skin Pills, Rules & Coral Play CTA */}
                <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#3E7682]">
                        <Crown className="w-3 h-3 text-[#E8B931] shrink-0" />
                        <span>{t.roomMenuPoolBadge}</span>
                      </span>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          data-testid="room-menu-pool-players-badge"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FAF7F2] border border-[#EAE4DC] text-[11px] font-extrabold text-[#1F242D]"
                        >
                          <Users className="w-3 h-3 text-[#FF6B57] shrink-0" />
                          <span>{t.roomMenuPoolPlayersBadge}</span>
                        </span>

                        {poolWins > 0 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FEF6DC] border border-[#F3E3BE] text-[11px] font-extrabold text-[#B45309] tabular-nums">
                            <Trophy className="w-3 h-3 shrink-0" />
                            <span>{poolWins}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <h2 className="text-xl font-extrabold tracking-tight text-[#1F242D] leading-tight">
                      {t.roomMenuPoolTitle}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#6B7280] leading-relaxed">
                      {t.roomMenuPoolDesc}
                    </p>

                    {/* Pre-Match Setup Pill Bar: Guide ON/OFF + Table & Cue Skin */}
                    <div className="pt-0.5 flex flex-wrap items-center gap-2">
                      {/* Aiming Guide Toggle */}
                      <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#FAF7F2] border border-[#EAE4DC]">
                        <span className="px-2 text-[10px] font-extrabold text-[#6B7280] whitespace-nowrap">
                          {t.poolGuideLabel}
                        </span>
                        <button
                          type="button"
                          data-testid="pool-guide-on-btn"
                          onClick={() => setPoolGuideEnabled(true)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold transition-all cursor-pointer ${
                            poolGuideEnabled
                              ? 'bg-[#FF6B57] text-white shadow-xs'
                              : 'text-[#596070] hover:text-[#1F242D]'
                          }`}
                        >
                          {t.poolGuideOn}
                        </button>
                        <button
                          type="button"
                          data-testid="pool-guide-off-btn"
                          onClick={() => setPoolGuideEnabled(false)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold transition-all cursor-pointer ${
                            !poolGuideEnabled
                              ? 'bg-[#1F242D] text-white shadow-xs'
                              : 'text-[#596070] hover:text-[#1F242D]'
                          }`}
                        >
                          {t.poolGuideOff}
                        </button>
                      </div>

                      {/* 30s Shot Clock Toggle (default ON in Multiplayer, optional in Solo) */}
                      <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#FAF7F2] border border-[#EAE4DC]">
                        <span className="px-2 text-[10px] font-extrabold text-[#6B7280] whitespace-nowrap">
                          {t.poolShotClockLabel}
                        </span>
                        <button
                          type="button"
                          data-testid="pool-clock-on-btn"
                          onClick={() => setPoolShotClockEnabled(true)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold transition-all cursor-pointer ${
                            poolShotClockEnabled
                              ? 'bg-[#68B684] text-white shadow-xs'
                              : 'text-[#596070] hover:text-[#1F242D]'
                          }`}
                        >
                          {t.poolShotClockOn}
                        </button>
                        <button
                          type="button"
                          data-testid="pool-clock-off-btn"
                          onClick={() => setPoolShotClockEnabled(false)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold transition-all cursor-pointer ${
                            !poolShotClockEnabled
                              ? 'bg-[#1F242D] text-white shadow-xs'
                              : 'text-[#596070] hover:text-[#1F242D]'
                          }`}
                        >
                          {t.poolShotClockOff}
                        </button>
                      </div>

                      {/* Call Pocket for the 8-Ball Toggle */}
                      <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#FAF7F2] border border-[#EAE4DC]">
                        <span className="px-2 text-[10px] font-extrabold text-[#6B7280] whitespace-nowrap">
                          {t.poolCallPocketLabel}
                        </span>
                        <button
                          type="button"
                          data-testid="pool-call-pocket-on-btn"
                          onClick={() => setPoolCallPocketEnabled(true)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold transition-all cursor-pointer ${
                            poolCallPocketEnabled
                              ? 'bg-[#E8B931] text-white shadow-xs'
                              : 'text-[#596070] hover:text-[#1F242D]'
                          }`}
                        >
                          {t.poolShotClockOn}
                        </button>
                        <button
                          type="button"
                          data-testid="pool-call-pocket-off-btn"
                          onClick={() => setPoolCallPocketEnabled(false)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold transition-all cursor-pointer ${
                            !poolCallPocketEnabled
                              ? 'bg-[#1F242D] text-white shadow-xs'
                              : 'text-[#596070] hover:text-[#1F242D]'
                          }`}
                        >
                          {t.poolShotClockOff}
                        </button>
                      </div>

                      {/* Table & Cue Skin Selector */}
                      <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#FAF7F2] border border-[#EAE4DC]">
                        <span className="px-2 text-[10px] font-extrabold text-[#6B7280] whitespace-nowrap">
                          {t.poolSkinLabel}
                        </span>
                        {(
                          [
                            { id: 'classic', label: t.poolSkinClassic, swatch: '#4B8996' },
                            { id: 'girly', label: t.poolSkinGirly, swatch: '#D885A3' },
                            { id: 'golden', label: t.poolSkinGolden, swatch: '#E8B931' },
                          ] as const
                        ).map((skinOpt) => {
                          const active = poolTableSkin === skinOpt.id;
                          return (
                            <button
                              key={skinOpt.id}
                              type="button"
                              data-testid={`pool-skin-${skinOpt.id}-btn`}
                              onClick={() => setPoolTableSkin(skinOpt.id)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold transition-all cursor-pointer ${
                                active
                                  ? 'bg-white text-[#1F242D] border border-[#E8B931] shadow-xs'
                                  : 'text-[#596070] hover:text-[#1F242D]'
                              }`}
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                                style={{ backgroundColor: skinOpt.swatch }}
                              />
                              <span>{skinOpt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="room-menu-pool-rules-btn"
                      onClick={() => setPoolRulesOpen(true)}
                      className="min-h-[46px] px-3.5 rounded-2xl bg-[#FAF7F2] hover:bg-[#FFE8E2]/60 border border-[#EAE4DC] text-xs font-extrabold text-[#1F242D] inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-[#FF6B57] shrink-0" />
                      <span>{t.roomMenuMonopolyRulesLink}</span>
                    </button>

                    {canControlGame ? (
                      <button
                        type="button"
                        data-testid="room-menu-play-pool"
                        disabled={!canLaunchGame}
                        onClick={() =>
                          onStartPool({
                            guideEnabled: poolGuideEnabled,
                            tableSkin: poolTableSkin,
                            shotClockEnabled: poolShotClockEnabled,
                            callPocketEnabled: poolCallPocketEnabled,
                          })
                        }
                        className={`flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-extrabold transition-all whitespace-nowrap ${
                          canLaunchGame
                            ? 'btn-shine tactile-btn-coral cursor-pointer'
                            : 'bg-[#EAE4DC] text-[#6B7280] cursor-not-allowed'
                        }`}
                      >
                        {canLaunchGame ? (
                          <span>{t.roomMenuPoolPlayBtn}</span>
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
                        data-testid="room-menu-pool-guest-waiting"
                        className="flex-1 min-h-[46px] px-3 py-2 rounded-2xl bg-[#EFE9FB] border border-[#DDD4F7] text-[#5B21B6] flex items-center justify-center text-center text-xs font-extrabold"
                      >
                        <span>{t.roomMenuGuestWaitingBadge}</span>
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* CARD 5: HEZ 2 — MOROCCAN CARTA CARD GAME (2–4 Players + Solo vs 1–3 AI) */}
              <section
                data-testid="room-menu-hez2-card"
                className="md:col-span-2 tactile-card rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row items-stretch gap-4 overflow-hidden"
              >
                {/* Left Custom Inline SVG Preview: Fanned Moroccan Carta 7 of Coins & 11 of Swords + Coral +2 */}
                <div className="sm:w-52 shrink-0 rounded-2xl border border-[#EAE4DC] bg-[#FFFDF9] overflow-hidden shadow-2xs flex items-center justify-center">
                  <Hez2LobbyCardSvg className="w-full h-36 sm:h-full object-cover" />
                </div>

                {/* Right Info, 2–4 Players Badge, Solo 1/2/3 AI Selector, Rules & Play CTA */}
                <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#B45309]">
                        <Crown className="w-3 h-3 text-[#E8B931] shrink-0" />
                        <span>{t.roomMenuHez2Badge}</span>
                      </span>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          data-testid="room-menu-hez2-players-badge"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FAF7F2] border border-[#EAE4DC] text-[11px] font-extrabold text-[#1F242D]"
                        >
                          <Users className="w-3 h-3 text-[#FF6B57] shrink-0" />
                          <span>{t.roomMenuPlayersBadge}</span>
                        </span>

                        {hez2Wins > 0 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FEF6DC] border border-[#F3E3BE] text-[11px] font-extrabold text-[#B45309] tabular-nums">
                            <Trophy className="w-3 h-3 shrink-0" />
                            <span>{hez2Wins}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <h2 className="text-xl font-extrabold tracking-tight text-[#1F242D] leading-tight">
                      {t.roomMenuHez2Title}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#6B7280] leading-relaxed">
                      {t.roomMenuHez2Desc}
                    </p>

                    {/* Solo AI Opponent Count Selector (1, 2, or 3 AI Opponents -> 2 to 4 Players) */}
                    {isAIMode && (
                      <div className="pt-0.5 flex flex-wrap items-center gap-1.5">
                        <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#FAF7F2] border border-[#EAE4DC]">
                          <span className="px-2 text-[10px] font-extrabold text-[#6B7280] whitespace-nowrap">
                            {t.roomMenuAiOpponentsLabel}
                          </span>
                          {([1, 2, 3] as AiOpponentCount[]).map((count) => {
                            const active = aiOpponentCount === count;
                            const label =
                              count === 1
                                ? t.roomMenuAi1
                                : count === 2
                                  ? t.roomMenuAi2
                                  : t.roomMenuAi3;
                            return (
                              <button
                                key={count}
                                type="button"
                                data-testid={`hez2-ai-count-${count}`}
                                aria-pressed={active}
                                onClick={() => onSetAiOpponentCount(count)}
                                className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold transition-all cursor-pointer ${
                                  active
                                    ? 'bg-[#FF6B57] text-white shadow-xs'
                                    : 'text-[#596070] hover:text-[#1F242D]'
                                }`}
                              >
                                {label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="room-menu-hez2-rules-btn"
                      onClick={() => setHez2RulesOpen(true)}
                      className="min-h-[46px] px-3.5 rounded-2xl bg-[#FAF7F2] hover:bg-[#FFE8E2]/60 border border-[#EAE4DC] text-xs font-extrabold text-[#1F242D] inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-[#FF6B57] shrink-0" />
                      <span>{t.roomMenuMonopolyRulesLink}</span>
                    </button>

                    {canControlGame ? (
                      <button
                        type="button"
                        data-testid="room-menu-play-hez2"
                        disabled={!canLaunchGame}
                        onClick={onStartHez2}
                        className={`flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-extrabold transition-all whitespace-nowrap ${
                          canLaunchGame
                            ? 'btn-shine tactile-btn-coral cursor-pointer'
                            : 'bg-[#EAE4DC] text-[#6B7280] cursor-not-allowed'
                        }`}
                      >
                        {canLaunchGame ? (
                          <span>{t.roomMenuHez2PlayBtn}</span>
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
                        data-testid="room-menu-hez2-guest-waiting"
                        className="flex-1 min-h-[46px] px-3 py-2 rounded-2xl bg-[#EFE9FB] border border-[#DDD4F7] text-[#5B21B6] flex items-center justify-center text-center text-xs font-extrabold"
                      >
                        <span>{t.roomMenuGuestWaitingBadge}</span>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            </div>
          </div>

          {/* RIGHT 5 COLUMNS: Persistent Live Chat + Quick Reactions */}
          <div className="lg:col-span-5">
            <LiveChatPanel
              messages={chatMessages}
              localRole={localRole}
              localSeat={localSeat}
              onSendMessage={onSendChatMessage}
              onSendReaction={onSendQuickReaction}
              onSendRoomReaction={onSendRoomReaction}
              reactionCooldownActive={reactionCooldownActive}
              reactionSfxMuted={reactionSfxMuted}
              onToggleReactionSfxMuted={onToggleReactionSfxMuted}
              variant="inline"
            />
          </div>
        </div>

        {/* Clean Non-Intrusive Lobby Footer Banner (Max 1 Visible Unit: 728x90 Desktop / 320x50 Mobile) */}
        <LobbyResponsiveAdSlot />
      </div>

      {/* Opponent Throwable Popover */}
      <ThrowablePopover
        open={throwTarget !== null}
        targetName={throwTarget?.name ?? ''}
        anchorRect={throwTarget?.rect ?? null}
        cooldownActive={reactionCooldownActive}
        onSelect={(item: ThrowableItemId) => {
          if (throwTarget) {
            void onSendRoomReaction('throw', item, throwTarget.seat);
          }
        }}
        onClose={() => setThrowTarget(null)}
      />

      {/* Monopoly Rules Guide Modal accessible anytime from Room Menu */}
      <MonopolyRulesModal
        open={monopolyRulesOpen}
        onClose={() => setMonopolyRulesOpen(false)}
      />

      {/* MIRAGE 3-Step Visual Rules Modal accessible anytime from Room Menu */}
      <MirageRulesModal
        open={mirageRulesOpen}
        onClose={() => setMirageRulesOpen(false)}
      />

      {/* 8-Ball Pool 3-Step Visual Rules Modal accessible anytime from Room Menu */}
      <PoolRulesModal open={poolRulesOpen} onClose={() => setPoolRulesOpen(false)} />

      {/* Hez 2 Moroccan Carta Quick Rules Modal accessible anytime from Room Menu */}
      <Hez2RulesModal open={hez2RulesOpen} onClose={() => setHez2RulesOpen(false)} />
    </main>
  );
}
