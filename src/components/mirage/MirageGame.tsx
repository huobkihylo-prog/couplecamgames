import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  BookOpen,
  Crown,
  Flame,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type {
  ConnectionMode,
  PeerMessage,
  RoomPlayerSlot,
  RoomReactionKind,
  RoomSeatIndex,
  ThrowableItemId,
  VoiceConnectionStatus,
} from '../../types/duoplay';
import {
  MIRAGE_MAX_PLAY_CARDS,
  MIRAGE_STARTING_SEALS,
  MIRAGE_TURN_DURATION_MS,
  type MirageAction,
  type MirageCardType,
  type MirageMaskId,
  type MirageState,
} from '../../game/mirageTypes';
import {
  applyMirageAction,
  canCallKedba,
  chooseMirageAiAction,
  createInitialMirageState,
  getMiragePodiumSeats,
  isCardMatchingRelic,
  isMustCallKedba,
} from '../../game/mirageEngine';
import type { ActiveMatchStake } from '../../game/coinsEngine';
import { mirageAudio } from '../../utils/mirageAudio';
import { loadGearPrefs, saveGearPrefs } from '../../utils/gearPrefs';
import { useI18n } from '../../i18n/LanguageContext';
import {
  getLocalizedMirageRelicName,
  getLocalizedMirageWaitingText,
  getMirageAiBluffLines,
} from '../../i18n/i18n';
import { useGameFullscreen } from '../../hooks/useGameFullscreen';
import { GameFullscreenButton } from '../GameFullscreenIcon';
import { AudioSettingsPopover } from '../AudioSettingsPopover';
import { LocalSpeakingBars } from '../VoiceStatusBadge';
import { ThrowablePopover } from '../ThrowableArtwork';
import { PreMatchSetupOverlay } from '../PreMatchSetupOverlay';
import { LivePotBadge } from '../CasinoBettingUI';
import { AdsterraIframeBanner } from '../AdBanner';
import { MirageCard, RelicIcon } from './MirageCard';
import { MirageCharacterAvatar, RoyalSealGem } from './MirageCharacters';
import { resolvePlayerCharacterMood } from './mirageCharacterUtils';
import { MirageRulesModal } from './MirageRulesModal';

export interface MirageGameProps {
  connectionMode: ConnectionMode;
  isHost: boolean;
  isHostOrAi: boolean;
  localSeat: RoomSeatIndex;
  roomPlayers: RoomPlayerSlot[];
  roomMirageState: MirageState | null;
  sfxMuted: boolean;
  rulesOpen: boolean;
  onOpenRules: () => void;
  onCloseRules: () => void;
  micMuted: boolean;
  hasLocalMic: boolean;
  localAudioLevel: number;
  voiceStatus: VoiceConnectionStatus;
  localSpeaking: boolean;
  remoteSpeakingBySeat: Record<number, boolean>;
  onToggleMic: () => void;
  onRetryVoiceCall: () => void;
  onCommitMirageState: (state: MirageState) => Promise<void> | void;
  onTransactMirageState: (
    expectedMatchId: string,
    expectedTurnVersion: number,
    computeNext: (current: MirageState) => MirageState | null,
  ) => Promise<MirageState | null>;
  onSendPeerMessage: (msg: PeerMessage) => void;
  registerPeerHandler: (handler: ((msg: PeerMessage) => void) | null) => void;
  onSendRoomReaction: (
    kind: RoomReactionKind,
    item: string,
    targetSeat?: RoomSeatIndex,
  ) => Promise<boolean | void> | void;
  reactionCooldownActive: boolean;
  onAppendSoloBotChat: (seat: RoomSeatIndex, senderName: string, text: string) => void;
  onVictory: () => void;
  onBackToRoomMenu: () => void;
  onRequestLeaveRoom: () => void;
  activeStake?: ActiveMatchStake | null;
}

const FELT_GRAIN_BG =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='64' height='64' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E\")";

function getShortMirageCardLabel(type: MirageCardType, lang: 'fr' | 'en' | 'ar'): string {
  if (lang === 'en') {
    if (type === 'sun') return 'Sun';
    if (type === 'moon') return 'Moon';
    if (type === 'star') return 'Star';
    return 'Crown';
  }
  if (lang === 'ar') {
    if (type === 'sun') return 'شمس';
    if (type === 'moon') return 'قمر';
    if (type === 'star') return 'نجمة';
    return 'تاج';
  }
  if (type === 'sun') return 'Soleil';
  if (type === 'moon') return 'Lune';
  if (type === 'star') return 'Étoile';
  return 'Couronne';
}

export function MirageGame({
  connectionMode,
  isHost,
  isHostOrAi,
  localSeat,
  roomPlayers,
  roomMirageState,
  sfxMuted,
  rulesOpen,
  onOpenRules,
  onCloseRules,
  micMuted,
  hasLocalMic,
  localAudioLevel,
  voiceStatus,
  localSpeaking,
  remoteSpeakingBySeat,
  onToggleMic,
  onRetryVoiceCall,
  onCommitMirageState,
  onTransactMirageState,
  onSendPeerMessage,
  registerPeerHandler,
  onSendRoomReaction,
  reactionCooldownActive,
  onAppendSoloBotChat,
  onVictory,
  onBackToRoomMenu,
  onRequestLeaveRoom,
  activeStake = null,
}: MirageGameProps) {
  const { lang, t } = useI18n();
  const isSolo = connectionMode === 'solo';
  const isAuthoritative = isSolo || isHost;

  // Fullscreen toggle (zero voice disruption)
  const { isFullscreen, toggleFullscreen } = useGameFullscreen({
    lockLandscape: false,
    active: true,
  });

  // Sync SFX mute flag into mirageAudio engine
  useEffect(() => {
    mirageAudio.setMuted(sfxMuted);
  }, [sfxMuted]);

  // Local fallback state in Solo mode; in Multiplayer always follow roomMirageState monotonically
  const [localState, setLocalState] = useState<MirageState | null>(() => {
    if (roomMirageState) return roomMirageState;
    if (!isSolo) return null;
    const savedMask = loadGearPrefs().mirageMask;
    const participants =
      roomPlayers.length >= 2
        ? roomPlayers.slice(0, 4).map((p, idx) => ({
            seat: p.seat,
            name: p.name,
            color: p.color,
            isAi: Boolean(p.isAi || idx > 0),
            mask: p.seat === localSeat ? savedMask : undefined,
          }))
        : [
            { seat: 0 as RoomSeatIndex, name: 'Player 1', color: 'coral' as const, isAi: false, mask: savedMask },
            { seat: 1 as RoomSeatIndex, name: 'AI', color: 'sage' as const, isAi: true },
          ];
    return createInitialMirageState(participants, Date.now());
  });

  useEffect(() => {
    if (!roomMirageState) return;
    setLocalState((prev) => {
      if (
        prev &&
        prev.matchId === roomMirageState.matchId &&
        roomMirageState.turnVersion < prev.turnVersion
      ) {
        return prev;
      }
      return roomMirageState;
    });
  }, [roomMirageState]);

  const state = localState;
  const stateRef = useRef<MirageState | null>(state);
  stateRef.current = state;

  // Local UI interaction states
  const [selectedCardIds, setSelectedCardIds] = useState<string[]>([]);
  const [localMaskChoice, setLocalMaskChoice] = useState<MirageMaskId>(() => loadGearPrefs().mirageMask);
  const [guestConfirmedMask, setGuestConfirmedMask] = useState(false);
  const [revealedCardCount, setRevealedCardCount] = useState(0);
  const [showAccusationOutcome, setShowAccusationOutcome] = useState(false);
  const [clockMs, setClockMs] = useState(() => Date.now());
  const [throwTarget, setThrowTarget] = useState<{
    seat: RoomSeatIndex;
    name: string;
    anchorRect: DOMRect;
  } | null>(null);

  // Sync guest pre-match overlay reset on new match
  const prevMatchIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!state) return;
    if (prevMatchIdRef.current !== state.matchId) {
      prevMatchIdRef.current = state.matchId;
      setSelectedCardIds([]);
      setGuestConfirmedMask(false);
      setRevealedCardCount(0);
      setShowAccusationOutcome(false);
    }
  }, [state?.matchId]);

  // Clear card selection whenever turn or round changes
  useEffect(() => {
    setSelectedCardIds([]);
  }, [state?.round, state?.currentTurnIndex, state?.phase]);

  // Tick local clock for smooth 25-second turn progress rings
  useEffect(() => {
    if (!state || state.phase !== 'playing') return;
    const id = window.setInterval(() => setClockMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [state?.phase]);

  // Record victory once per matchId
  const recordedWinMatchRef = useRef<string | null>(null);
  useEffect(() => {
    if (!state || state.phase !== 'game_over' || state.winnerSeat === null) return;
    if (recordedWinMatchRef.current === state.matchId) return;
    recordedWinMatchRef.current = state.matchId;
    mirageAudio.playMirageVictory();
    if (state.winnerSeat === localSeat) {
      onVictory();
    }
  }, [state, localSeat, onVictory]);

  // Audio reactions to phase & play transitions
  const prevPhaseRef = useRef<string | null>(null);
  const prevTurnVerRef = useRef<number>(0);
  const prevLastPlayCountRef = useRef<number>(0);
  useEffect(() => {
    if (!state) return;
    const phaseChanged = prevPhaseRef.current !== state.phase;
    const verChanged = prevTurnVerRef.current !== state.turnVersion;

    if (phaseChanged && state.phase === 'round_intro') {
      mirageAudio.playMirageDeal();
    } else if (phaseChanged && state.phase === 'accusation_reveal') {
      mirageAudio.playMirageAccuse();
    } else if (
      verChanged &&
      state.phase === 'playing' &&
      state.lastPlay &&
      state.tablePileCount > prevLastPlayCountRef.current
    ) {
      mirageAudio.playMiragePlaceCards(state.lastPlay.count);
    }

    prevPhaseRef.current = state.phase;
    prevTurnVerRef.current = state.turnVersion;
    prevLastPlayCountRef.current = state.tablePileCount;
  }, [state]);

  // Staggered 3D card reveal choreography during `accusation_reveal`
  useEffect(() => {
    if (!state || state.phase !== 'accusation_reveal' || !state.accusation) {
      setRevealedCardCount(0);
      setShowAccusationOutcome(false);
      return;
    }

    const cards = state.accusation.cards;
    const targetRelic = state.accusation.targetRelic;
    setRevealedCardCount(0);
    setShowAccusationOutcome(false);

    const timers: number[] = [];
    cards.forEach((card, idx) => {
      const tid = window.setTimeout(() => {
        setRevealedCardCount(idx + 1);
        mirageAudio.playMirageCardFlip(isCardMatchingRelic(card, targetRelic));
      }, 360 + idx * 340);
      timers.push(tid);
    });

    const outcomeTid = window.setTimeout(() => {
      setShowAccusationOutcome(true);
      mirageAudio.playMirageSealShatter();
    }, 360 + cards.length * 340 + 260);
    timers.push(outcomeTid);

    return () => {
      timers.forEach((tid) => window.clearTimeout(tid));
    };
  }, [state?.phase, state?.turnVersion]);

  // Unified atomic dispatch (Host/Solo executes transaction; Guest sends MIRAGE_ACTION peer message)
  const dispatchAction = useCallback(
    async (actorSeat: RoomSeatIndex, action: MirageAction) => {
      const cur = stateRef.current;
      if (!cur) return;

      if (!isAuthoritative) {
        onSendPeerMessage({
          type: 'MIRAGE_ACTION',
          senderSeat: actorSeat,
          action,
        });
        return;
      }

      if (action.type === 'REMATCH') {
        const fresh = applyMirageAction(cur, actorSeat, action, {
          isHostOrAi: true,
          nowMs: Date.now(),
        });
        setLocalState(fresh);
        await onCommitMirageState(fresh);
        return;
      }

      const actorIsHostOrAi = isSolo || actorSeat === 0;
      if (isSolo) {
        const next = applyMirageAction(cur, actorSeat, action, {
          isHostOrAi: actorIsHostOrAi,
          nowMs: Date.now(),
        });
        if (next !== cur) {
          setLocalState(next);
          await onCommitMirageState(next);
        }
        return;
      }

      // Multiplayer Host: run turnVersion-guarded atomic Firestore transaction!
      const committed = await onTransactMirageState(
        cur.matchId,
        cur.turnVersion,
        (latest) => {
          const next = applyMirageAction(latest, actorSeat, action, {
            isHostOrAi: actorIsHostOrAi,
            nowMs: Date.now(),
          });
          return next === latest ? null : next;
        },
      );
      if (committed) {
        setLocalState(committed);
      }
    },
    [isAuthoritative, isSolo, onCommitMirageState, onTransactMirageState, onSendPeerMessage],
  );

  // Host handles incoming guest MIRAGE_ACTION messages atomically
  useEffect(() => {
    if (!isHost) {
      registerPeerHandler(null);
      return;
    }
    registerPeerHandler((msg: PeerMessage) => {
      if (msg.type !== 'MIRAGE_ACTION') return;
      const actorSeat = (msg.senderSeat ?? 1) as RoomSeatIndex;
      void dispatchAction(actorSeat, msg.action);
    });
    return () => registerPeerHandler(null);
  }, [isHost, registerPeerHandler, dispatchAction]);

  // Authoritative phase auto-advancement (`round_intro`, `accusation_reveal`, 25s turn timeout)
  useEffect(() => {
    if (!isAuthoritative || !state) return;

    if (state.phase === 'round_intro') {
      const waitMs = Math.max(250, state.phaseDeadline - Date.now());
      const tid = window.setTimeout(() => {
        void dispatchAction(0, { type: 'ADVANCE_ROUND_INTRO' });
      }, waitMs);
      return () => window.clearTimeout(tid);
    }

    if (state.phase === 'accusation_reveal') {
      const waitMs = Math.max(400, state.phaseDeadline - Date.now());
      const tid = window.setTimeout(() => {
        void dispatchAction(0, { type: 'ADVANCE_AFTER_ACCUSATION' });
      }, waitMs);
      return () => window.clearTimeout(tid);
    }

    if (state.phase === 'playing' && state.turnDeadline > 0) {
      const currentPlayer = state.players[state.currentTurnIndex];
      if (!currentPlayer || currentPlayer.isAi) return;
      const waitMs = Math.max(500, state.turnDeadline - Date.now());
      const tid = window.setTimeout(() => {
        void dispatchAction(currentPlayer.seat, { type: 'TIMEOUT_FALLBACK' });
      }, waitMs);
      return () => window.clearTimeout(tid);
    }
  }, [
    isAuthoritative,
    state?.phase,
    state?.turnVersion,
    state?.phaseDeadline,
    state?.turnDeadline,
    dispatchAction,
  ]);

  // Smart AI Bot Turn Driver (Solo mode)
  useEffect(() => {
    if (!isAuthoritative || !state || state.phase !== 'playing') return;
    const current = state.players[state.currentTurnIndex];
    if (!current || !current.isAi || current.eliminated) return;

    const delayMs = 1050 + ((state.turnVersion * 277) % 550);
    const tid = window.setTimeout(() => {
      const latest = stateRef.current;
      if (!latest || latest.phase !== 'playing') return;
      const actor = latest.players[latest.currentTurnIndex];
      if (!actor || !actor.isAi || actor.seat !== current.seat) return;

      const aiAction = chooseMirageAiAction(latest, actor.seat);
      if (!aiAction) return;

      // Occasional lively bluff banter in Solo AI chat
      if (isSolo && aiAction.type === 'PLAY_CARDS' && latest.turnVersion % 3 === 1) {
        const lines = getMirageAiBluffLines(lang);
        const line = lines[(latest.turnVersion + actor.seat) % lines.length];
        if (line) onAppendSoloBotChat(actor.seat, actor.name, line);
      }

      void dispatchAction(actor.seat, aiAction);
    }, delayMs);

    return () => window.clearTimeout(tid);
  }, [
    isAuthoritative,
    isSolo,
    state?.phase,
    state?.turnVersion,
    state?.currentTurnIndex,
    lang,
    onAppendSoloBotChat,
    dispatchAction,
  ]);

  // Derived seat layout: local player at bottom, opponents arranged clockwise around top arc
  const { localPlayer, opponents } = useMemo(() => {
    if (!state) return { localPlayer: null, opponents: [] };
    const idx = state.players.findIndex((p) => p.seat === localSeat);
    const safeIdx = idx >= 0 ? idx : 0;
    const ordered = [
      ...state.players.slice(safeIdx),
      ...state.players.slice(0, safeIdx),
    ];
    return {
      localPlayer: ordered[0] ?? null,
      opponents: ordered.slice(1),
    };
  }, [state, localSeat]);

  // Zero-kick loading guard if Firestore snapshot is still arriving
  if (!state || !localPlayer) {
    return (
      <div
        data-testid="mirage-syncing-guard"
        className="h-[100dvh] w-full flex items-center justify-center bg-gradient-to-b from-[#103835] to-[#061817] text-[#FAF7F2] px-4"
      >
        <div className="rounded-3xl bg-[#0A2623]/95 border border-[#E5B53B]/45 shadow-[0_18px_46px_rgba(0,0,0,0.45)] px-6 py-4 flex items-center gap-3">
          <Loader2 className="w-5 h-5 animate-spin text-[#E5B53B]" />
          <span className="text-sm font-extrabold tracking-wide text-[#FFE699]">
            {t.mirageSyncingTable}
          </span>
        </div>
      </div>
    );
  }

  const activePlayer = state.players[state.currentTurnIndex] ?? state.players[0];
  const isLocalTurn =
    state.phase === 'playing' &&
    activePlayer?.seat === localPlayer.seat &&
    !localPlayer.eliminated;
  const mustCallKedba = isMustCallKedba(state, localPlayer.seat);
  const canLocalCallKedba = canCallKedba(state, localPlayer.seat);

  const turnRemainingFrac =
    state.phase === 'playing' && state.turnDeadline > 0
      ? Math.max(0, Math.min(1, (state.turnDeadline - clockMs) / MIRAGE_TURN_DURATION_MS))
      : 1;

  const targetRelicName = getLocalizedMirageRelicName(state.targetRelic, lang);

  const toggleCardSelection = (cardId: string) => {
    if (!isLocalTurn || mustCallKedba) return;
    setSelectedCardIds((prev) => {
      if (prev.includes(cardId)) {
        mirageAudio.playMirageCardSelect();
        return prev.filter((id) => id !== cardId);
      }
      if (prev.length >= MIRAGE_MAX_PLAY_CARDS) return prev;
      mirageAudio.playMirageCardSelect();
      return [...prev, cardId];
    });
  };

  const handlePlaySelected = () => {
    if (!isLocalTurn || mustCallKedba || selectedCardIds.length === 0) return;
    const ids = [...selectedCardIds];
    setSelectedCardIds([]);
    void dispatchAction(localPlayer.seat, { type: 'PLAY_CARDS', cardIds: ids });
  };

  const handleCallKedba = () => {
    if (!canLocalCallKedba) return;
    setSelectedCardIds([]);
    void dispatchAction(localPlayer.seat, { type: 'CALL_KEDBA' });
  };

  const handleSelectPreMatchMask = (mask: MirageMaskId) => {
    setLocalMaskChoice(mask);
    saveGearPrefs({ mirageMask: mask });
    void dispatchAction(localPlayer.seat, { type: 'SELECT_MASK', mask });
  };

  const handleConfirmPreMatch = () => {
    saveGearPrefs({ mirageMask: localMaskChoice });
    if (!isHostOrAi) {
      setGuestConfirmedMask(true);
    }
    void dispatchAction(localPlayer.seat, {
      type: 'CONFIRM_PRE_MATCH',
      mask: localMaskChoice,
    });
  };

  const handleOpenThrowPopover = (
    seat: RoomSeatIndex,
    name: string,
    targetEl: HTMLElement,
  ) => {
    setThrowTarget({
      seat,
      name,
      anchorRect: targetEl.getBoundingClientRect(),
    });
  };

  const podiumSeats = state.phase === 'game_over' ? getMiragePodiumSeats(state) : [];
  const winnerPlayer =
    state.winnerSeat !== null
      ? state.players.find((p) => p.seat === state.winnerSeat) ?? null
      : null;

  return (
    <div
      data-testid="mirage-arena"
      className="relative h-[100dvh] w-full overflow-hidden flex flex-col justify-between select-none text-[#FAF7F2]"
      style={{
        background:
          'radial-gradient(ellipse 85% 68% at 50% 42%, #134440 0%, #0B2B28 54%, #051414 100%)',
      }}
    >
      {/* Subtle Velvet Felt Grain + Royal Moroccan 8-Point Star Watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.055] mix-blend-overlay"
        style={{ backgroundImage: FELT_GRAIN_BG }}
      />
      <svg
        viewBox="0 0 400 400"
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(78vw,460px)] h-[min(78vw,460px)] opacity-[0.07]"
        fill="none"
      >
        <g transform="translate(200 200)" stroke="#E5B53B" strokeWidth="1.4">
          <circle r="175" strokeDasharray="6 8" />
          <circle r="140" />
          <rect x="-86" y="-86" width="172" height="172" />
          <rect x="-86" y="-86" width="172" height="172" transform="rotate(45)" />
          <circle r="48" />
        </g>
      </svg>

      {/* Beveled Dark Walnut & 24K Gold Table Rim Border */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-1.5 sm:inset-3 rounded-[28px] sm:rounded-[38px] border-2 border-[#E5B53B]/28 shadow-[inset_0_0_60px_rgba(0,0,0,0.55)]"
      />

      {/* Overhead Atmospheric Spotlight Cone */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[55%] transition-opacity duration-500"
        style={{
          background:
            state.phase === 'accusation_reveal'
              ? 'radial-gradient(circle at 50% 44%, rgba(255,94,77,0.22) 0%, rgba(229,181,59,0.12) 32%, transparent 70%)'
              : 'radial-gradient(circle at 50% 34%, rgba(229,181,59,0.14) 0%, transparent 66%)',
        }}
      />

      {/* ================= SLIM TRANSLUCENT ROYAL TOP BAR ================= */}
      <header className="relative z-30 shrink-0 px-2.5 sm:px-4 pt-2 pb-1.5 flex items-center justify-between gap-2 bg-black/28 backdrop-blur-md border-b border-[#E5B53B]/20">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            data-testid="mirage-back-lobby-btn"
            onClick={isHostOrAi ? onBackToRoomMenu : onRequestLeaveRoom}
            aria-label={isHostOrAi ? t.backToRoomMenu : t.leaveRoom}
            className="min-h-[38px] min-w-[38px] px-2.5 rounded-xl bg-white/10 hover:bg-white/18 border border-white/15 text-white flex items-center justify-center gap-1.5 text-xs font-extrabold transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
            <span className="hidden sm:inline">{t.lobbyShort}</span>
          </button>

          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-xs sm:text-sm font-black tracking-tight text-[#FFE394] truncate">
              {t.roomMenuMirageTitle}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] sm:text-[11px] font-extrabold text-white/90 whitespace-nowrap">
              {t.mirageRoundLabel} {state.round}
            </span>
          </div>

          {/* Live Target Relic Pill */}
          <div
            data-testid="mirage-target-relic-pill"
            className="hidden min-[440px]:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#092421]/90 border border-[#E5B53B]/55 shadow-[0_0_16px_rgba(229,181,59,0.22)] shrink-0"
          >
            <RelicIcon type={state.targetRelic} className="w-4 h-4" />
            <span className="text-[11px] font-black text-[#FFE599] whitespace-nowrap">
              {targetRelicName}
            </span>
          </div>

          {activeStake && activeStake.potTotal > 0 && (
            <div className="hidden md:block">
              <LivePotBadge activeStake={activeStake} compact />
            </div>
          )}
        </div>

        {/* Right Controls: Rules, Mic, Audio Settings, Fullscreen */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="mirage-rules-btn"
            onClick={onOpenRules}
            aria-label={t.rulesShort}
            className="min-h-[38px] px-2.5 rounded-xl bg-white/10 hover:bg-white/18 border border-white/15 text-white/95 flex items-center gap-1.5 text-xs font-extrabold transition-colors cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-[#FFE394]" />
            <span className="hidden md:inline">{t.rulesShort}</span>
          </button>

          {!isSolo && (
            <button
              type="button"
              data-testid="mirage-mic-btn"
              onClick={onToggleMic}
              aria-label={micMuted ? t.enableMic : t.micMuted}
              className={`min-h-[38px] px-2.5 rounded-xl border flex items-center gap-1.5 text-xs font-extrabold transition-all cursor-pointer ${
                !micMuted && hasLocalMic
                  ? 'bg-[#124E43]/90 border-[#34F5C5]/55 text-[#B4FFE9]'
                  : 'bg-white/10 border-white/15 text-white/80 hover:bg-white/18'
              }`}
            >
              {micMuted || !hasLocalMic ? (
                <MicOff className="w-4 h-4 text-[#FF8A7A]" />
              ) : (
                <Mic className="w-4 h-4 text-[#34F5C5]" />
              )}
              {!micMuted && hasLocalMic && (
                <LocalSpeakingBars level={localAudioLevel} muted={micMuted} hasMic={hasLocalMic} />
              )}
            </button>
          )}

          <AudioSettingsPopover size="sm" variant="mixer" />

          <GameFullscreenButton
            isFullscreen={isFullscreen}
            onToggle={() => void toggleFullscreen()}
            size="sm"
          />
        </div>
      </header>

      {/* ================= OPPONENT SEATING ZONE ================= */}
      <section
        aria-label="Opponents"
        className="relative z-20 shrink-0 px-2 sm:px-6 pt-2 sm:pt-3 flex items-stretch sm:items-start justify-center gap-1.5 sm:gap-5 md:gap-8 w-full max-w-full"
      >
        {opponents.map((opp) => {
          const isOppTurn =
            state.phase === 'playing' && activePlayer?.seat === opp.seat && !opp.eliminated;
          const isOppSpeaking = Boolean(remoteSpeakingBySeat[opp.seat]);
          const isAccusedSeat =
            state.phase === 'accusation_reveal' && state.accusation?.accusedSeat === opp.seat;
          const isLoserSeat =
            showAccusationOutcome && state.accusation?.loserSeat === opp.seat;

          return (
            <motion.button
              key={opp.id}
              type="button"
              data-testid={`mirage-opponent-seat-${opp.seat}`}
              onClick={(e) => handleOpenThrowPopover(opp.seat, opp.name, e.currentTarget)}
              animate={isLoserSeat ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }}
              transition={{ duration: 0.45 }}
              className={`group relative rounded-2xl px-1.5 py-1.5 sm:px-3.5 sm:py-2 flex flex-col sm:flex-row items-center gap-1 sm:gap-2.5 border backdrop-blur-md transition-all cursor-pointer flex-1 sm:flex-none min-w-0 max-w-[118px] sm:max-w-[230px] ${
                isAccusedSeat
                  ? 'bg-[#3D1419]/85 border-[#FF5E4D] shadow-[0_0_24px_rgba(255,94,77,0.45)]'
                  : isOppTurn
                    ? 'bg-[#123E39]/90 border-[#E5B53B] shadow-[0_0_22px_rgba(229,181,59,0.3)]'
                    : 'bg-black/32 border-white/14 hover:border-[#E5B53B]/45'
              } ${opp.eliminated ? 'opacity-50' : ''}`}
            >
              <MirageCharacterAvatar
                character={opp.mask}
                size="sm"
                mood={resolvePlayerCharacterMood(state, opp.seat, showAccusationOutcome)}
                isSpeaking={isOppSpeaking}
                isActiveTurn={isOppTurn}
                eliminated={opp.eliminated}
                timerProgress={isOppTurn ? turnRemainingFrac : undefined}
              />

              <div className="min-w-0 w-full sm:w-auto text-center sm:text-start">
                <div className="flex items-center justify-center sm:justify-start gap-1">
                  <span className="text-[10.5px] sm:text-xs font-extrabold text-white truncate max-w-[78px] sm:max-w-[115px]">
                    {opp.name}
                  </span>
                  {opp.isAi && (
                    <span className="hidden sm:inline-block px-1 py-0.2 rounded bg-white/12 text-[9px] font-black text-[#FFE394]">
                      {t.aiTag}
                    </span>
                  )}
                </div>

                {/* 3 Faceted Royal Seal Life Gems */}
                <div className="mt-1 flex items-center justify-center sm:justify-start gap-0.5 sm:gap-1">
                  {Array.from({ length: MIRAGE_STARTING_SEALS }).map((_, i) => (
                    <RoyalSealGem key={i} intact={i < opp.seals} size="xs" />
                  ))}
                  {!opp.eliminated && (
                    <span className="ms-0.5 sm:ms-1 px-1 sm:px-1.5 py-0.5 rounded-md bg-white/10 text-[9px] sm:text-[9.5px] font-black text-[#FFE394] whitespace-nowrap">
                      {opp.safeThisRound ? t.mirageSafeBadge : `×${opp.hand.length}`}
                    </span>
                  )}
                  {opp.eliminated && (
                    <span className="ms-0.5 sm:ms-1 px-1 sm:px-1.5 py-0.5 rounded-md bg-[#FF5E4D]/25 text-[8.5px] sm:text-[9px] font-black text-[#FFB4AA]">
                      {t.mirageEliminatedBadge}
                    </span>
                  )}
                </div>
              </div>
            </motion.button>
          );
        })}
      </section>

      {/* ================= CENTER 3D SHOWDOWN STAGE ================= */}
      <main className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center px-3 py-1">
        <AnimatePresence mode="wait">
          {/* PHASE 1: ROUND INTRO BANNER */}
          {state.phase === 'round_intro' && (
            <motion.div
              key={`round-intro-${state.round}`}
              data-testid="mirage-round-intro"
              initial={{ opacity: 0, scale: 0.88, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: -10 }}
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
              className="rounded-[28px] bg-gradient-to-b from-[#0E3934]/95 to-[#061C1A]/95 border-2 border-[#E5B53B]/70 shadow-[0_24px_60px_rgba(0,0,0,0.58)] px-7 py-5 sm:px-10 sm:py-6 flex flex-col items-center text-center max-w-[360px]"
            >
              <span className="px-3 py-0.5 rounded-full bg-[#E5B53B]/20 border border-[#E5B53B]/45 text-[11px] font-black uppercase tracking-widest text-[#FFE394]">
                {t.mirageRoundLabel} {state.round}
              </span>
              <div className="my-3 w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-black/35 border border-[#E5B53B]/55 flex items-center justify-center shadow-[0_0_32px_rgba(229,181,59,0.4)]">
                <RelicIcon type={state.targetRelic} className="w-12 h-12 sm:w-14 sm:h-14" />
              </div>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight text-[#FFF3C4]">
                {targetRelicName}
              </h2>
              <p className="mt-1 text-xs sm:text-sm font-semibold text-white/75">
                {t.mirageRoundIntroSub}
              </p>
            </motion.div>
          )}

          {/* PHASE 2: ACCUSATION REVEAL (DRAMATIC 3D CARD FLIP) */}
          {state.phase === 'accusation_reveal' && state.accusation && (
            <motion.div
              key={`accusation-${state.turnVersion}`}
              data-testid="mirage-accusation-stage"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-[520px] flex flex-col items-center gap-3"
            >
              {/* Accuser vs Accused Header Pill */}
              <div className="px-4 py-1.5 rounded-full bg-black/55 border border-[#FF5E4D]/65 backdrop-blur-md flex items-center gap-2 text-xs sm:text-sm font-extrabold shadow-[0_0_24px_rgba(255,94,77,0.35)]">
                <ShieldAlert className="w-4 h-4 text-[#FF5E4D] shrink-0" />
                <span className="text-[#FFE394]">{state.accusation.accuserName}</span>
                <span className="text-white/70">{t.mirageAccusedBy}</span>
                <span className="text-white">{state.accusation.accusedName}</span>
              </div>

              {/* Dramatic 3D Staggered Card Reveal Row */}
              <div className="flex items-center justify-center gap-2.5 sm:gap-4 py-1">
                {state.accusation.cards.map((card, idx) => {
                  const isFlipped = idx < revealedCardCount;
                  const matches = isCardMatchingRelic(card, state.accusation!.targetRelic);
                  return (
                    <motion.div
                      key={card.id}
                      initial={{ y: 20, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ delay: idx * 0.08, type: 'spring', stiffness: 300, damping: 24 }}
                    >
                      <MirageCard
                        type={isFlipped ? card.type : undefined}
                        label={isFlipped ? getLocalizedMirageRelicName(card.type, lang) : undefined}
                        shortLabel={isFlipped ? getShortMirageCardLabel(card.type, lang) : undefined}
                        wildcardTag={t.mirageWildcardTag}
                        faceDown={!isFlipped}
                        highlightResult={isFlipped ? (matches ? 'truth' : 'bluff') : null}
                        size="lg"
                        testId={`mirage-reveal-card-${idx}`}
                      />
                    </motion.div>
                  );
                })}
              </div>

              {/* Outcome Verdict & Shattered Seal Banner */}
              <AnimatePresence>
                {showAccusationOutcome && (
                  <motion.div
                    data-testid="mirage-accusation-verdict"
                    initial={{ opacity: 0, scale: 0.85, y: 8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    className={`rounded-2xl px-5 py-2.5 border-2 text-center shadow-[0_16px_40px_rgba(0,0,0,0.55)] ${
                      state.accusation.isTruth
                        ? 'bg-[#0C352C]/95 border-[#34E89E]'
                        : 'bg-[#3E1318]/95 border-[#FF5E4D]'
                    }`}
                  >
                    <p
                      className={`text-base sm:text-lg font-black tracking-wide ${
                        state.accusation.isTruth ? 'text-[#6CF5BC]' : 'text-[#FF8D7F]'
                      }`}
                    >
                      {state.accusation.isTruth ? t.mirageOutcomeTruth : t.mirageOutcomeKedba}
                    </p>
                    <p className="text-xs font-bold text-white/90 mt-0.5 flex items-center justify-center gap-1.5">
                      <RoyalSealGem intact={false} size="xs" />
                      <span>
                        {state.accusation.loserName} —{' '}
                        {state.accusation.loserEliminated
                          ? t.mirageEliminatedBadge
                          : t.mirageSealShattered}
                      </span>
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}

          {/* PHASE 3: LIVE PLAYING TABLE */}
          {(state.phase === 'playing' || state.phase === 'pre_match') && (
            <motion.div
              key="playing-table"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="w-full max-w-[480px] flex flex-col items-center gap-2.5 sm:gap-3.5"
            >
              {/* Target Relic Crest Badge (Visible clearly on compact mobile too) */}
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#092421]/85 border border-[#E5B53B]/55 shadow-[0_8px_24px_rgba(0,0,0,0.35)]">
                <span className="text-[10px] font-black uppercase tracking-wider text-white/65">
                  {t.mirageTargetLabel}
                </span>
                <RelicIcon type={state.targetRelic} className="w-5 h-5" />
                <span className="text-xs sm:text-sm font-black text-[#FFE599]">
                  {targetRelicName}
                </span>
              </div>

              {/* Center Face-Down Played Cards Stage */}
              <div
                data-testid="mirage-center-pile"
                className="relative min-h-[118px] sm:min-h-[144px] w-full flex flex-col items-center justify-center"
              >
                {state.lastPlay ? (
                  <>
                    <div className="relative flex items-center justify-center h-[92px] sm:h-[116px]">
                      {state.lastPlay.cards.map((card, idx) => {
                        const mid = (state.lastPlay!.cards.length - 1) / 2;
                        const offset = (idx - mid) * 26;
                        const rot = (idx - mid) * 9;
                        return (
                          <motion.div
                            key={`${state.turnVersion}-${card.id}`}
                            initial={{ y: 26, opacity: 0, scale: 0.84 }}
                            animate={{ y: 0, opacity: 1, scale: 1, x: offset, rotate: rot }}
                            transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                            className="absolute"
                          >
                            <MirageCard
                              faceDown
                              size="sm"
                              testId={`mirage-pile-card-${idx}`}
                            />
                          </motion.div>
                        );
                      })}
                    </div>

                    {/* Bold Declaration Pill */}
                    <motion.div
                      key={`decl-${state.turnVersion}`}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      data-testid="mirage-declaration-pill"
                      className="mt-2 px-4 py-1.5 rounded-full bg-black/52 border border-[#E5B53B]/55 backdrop-blur-md flex items-center gap-2 shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
                    >
                      <span className="text-xs sm:text-sm font-extrabold text-white">
                        {state.lastPlay.playerName}
                      </span>
                      <span className="text-[#E5B53B] font-black">→</span>
                      <span className="inline-flex items-center gap-1 text-xs sm:text-sm font-black text-[#FFE599]">
                        <span>{state.lastPlay.count}×</span>
                        <RelicIcon type={state.lastPlay.declaredRelic} className="w-4 h-4" />
                        <span>{getLocalizedMirageRelicName(state.lastPlay.declaredRelic, lang)}</span>
                      </span>
                      <span className="ms-1 px-1.5 py-0.5 rounded-md bg-white/10 text-[10px] font-bold text-white/75">
                        {t.mirageTablePotLabel}: {state.tablePileCount}
                      </span>
                    </motion.div>
                  </>
                ) : (
                  <div className="rounded-2xl border-2 border-dashed border-[#E5B53B]/30 bg-black/20 px-6 py-5 text-center max-w-[300px]">
                    <p className="text-xs sm:text-sm font-bold text-white/75">
                      {t.mirageTableEmptyHint}
                    </p>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* ================= BOTTOM LOCAL PLAYER DOCK ================= */}
      <footer className="relative z-20 shrink-0 px-2.5 sm:px-5 pt-1.5 pb-[max(0.55rem,env(safe-area-inset-bottom))] bg-gradient-to-t from-black/68 via-black/42 to-transparent flex flex-col items-center gap-2">
        {/* Local Player Status Bar */}
        <div className="w-full max-w-[680px] flex items-center justify-between gap-2 px-2">
          <div className="flex items-center gap-2 min-w-0">
            <MirageCharacterAvatar
              character={localPlayer.mask}
              size="xs"
              mood={resolvePlayerCharacterMood(state, localPlayer.seat, showAccusationOutcome)}
              isSpeaking={localSpeaking}
              isActiveTurn={isLocalTurn}
              eliminated={localPlayer.eliminated}
              timerProgress={isLocalTurn ? turnRemainingFrac : undefined}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs sm:text-sm font-black text-white truncate max-w-[110px] sm:max-w-[180px]">
                  {localPlayer.name}
                </span>
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: MIRAGE_STARTING_SEALS }).map((_, i) => (
                    <RoyalSealGem key={i} intact={i < localPlayer.seals} size="xs" />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Dynamic Turn / Action Guidance Pill */}
          <div
            data-testid="mirage-turn-banner"
            className={`px-3 py-1 rounded-full text-[11px] sm:text-xs font-black tracking-wide whitespace-nowrap border ${
              localPlayer.eliminated
                ? 'bg-[#FF5E4D]/20 border-[#FF5E4D]/50 text-[#FFB4AA]'
                : isLocalTurn
                  ? mustCallKedba
                    ? 'bg-[#FF5E4D]/90 border-[#FFE082] text-white animate-pulse'
                    : 'bg-gradient-to-r from-[#E5B53B] to-[#F7D774] border-[#FFF5C4] text-[#0D2E2B] shadow-[0_4px_14px_rgba(229,181,59,0.45)]'
                  : 'bg-black/45 border-white/15 text-white/85'
            }`}
          >
            {localPlayer.eliminated
              ? t.mirageEliminatedBadge
              : isLocalTurn
                ? mustCallKedba
                  ? t.mirageMustCallKedbaHint
                  : t.mirageYourTurn
                : getLocalizedMirageWaitingText(activePlayer?.name ?? '', lang)}
          </div>
        </div>

        {/* Local 5-Card Interactive Hand Row */}
        <div
          data-testid="mirage-local-hand"
          className="w-full max-w-[680px] flex items-end justify-center gap-1.5 sm:gap-3 pt-3 pb-0.5 min-h-[108px] sm:min-h-[140px]"
        >
          {localPlayer.hand.length > 0 ? (
            localPlayer.hand.map((card, idx) => {
              const selIdx = selectedCardIds.indexOf(card.id);
              const isSelected = selIdx >= 0;
              return (
                <MirageCard
                  key={card.id}
                  type={card.type}
                  label={getLocalizedMirageRelicName(card.type, lang)}
                  shortLabel={getShortMirageCardLabel(card.type, lang)}
                  wildcardTag={t.mirageWildcardTag}
                  interactive
                  disabled={!isLocalTurn || mustCallKedba}
                  selected={isSelected}
                  selectionOrder={isSelected ? selIdx + 1 : null}
                  onClick={() => toggleCardSelection(card.id)}
                  testId={`mirage-hand-card-${idx}`}
                />
              );
            })
          ) : (
            <div className="px-4 py-2 rounded-full bg-white/8 border border-white/15 text-xs font-bold text-white/75 mb-4">
              {localPlayer.eliminated ? t.mirageEliminatedBadge : t.mirageSafeBadge}
            </div>
          )}
        </div>

        {/* Ergonomic 3D Action Dock: PLAY (1–3) & KEDBA ! */}
        <div className="w-full max-w-[520px] grid grid-cols-2 gap-2.5 sm:gap-3.5">
          <button
            type="button"
            data-testid="mirage-play-btn"
            disabled={!isLocalTurn || mustCallKedba || selectedCardIds.length === 0}
            onClick={handlePlaySelected}
            className={`min-h-[48px] sm:min-h-[52px] rounded-2xl px-4 font-black text-sm sm:text-base tracking-wide flex items-center justify-center gap-2 transition-all border-2 ${
              isLocalTurn && !mustCallKedba && selectedCardIds.length > 0
                ? 'bg-gradient-to-b from-[#1EA37C] to-[#0E6A52] border-[#7CF5CC]/70 text-white shadow-[0_6px_0_#073E30,0_12px_26px_rgba(14,106,82,0.45)] active:translate-y-0.5 cursor-pointer'
                : 'bg-white/8 border-white/12 text-white/40 cursor-not-allowed'
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>
              {t.miragePlayBtn}
              {selectedCardIds.length > 0 ? ` (${selectedCardIds.length})` : ''}
            </span>
          </button>

          <button
            type="button"
            data-testid="mirage-kedba-btn"
            disabled={!canLocalCallKedba}
            onClick={handleCallKedba}
            className={`min-h-[48px] sm:min-h-[52px] rounded-2xl px-4 font-black text-sm sm:text-base tracking-wider flex items-center justify-center gap-2 transition-all border-2 ${
              canLocalCallKedba
                ? `bg-gradient-to-b from-[#FF6B57] to-[#D93829] border-[#FFD39A]/85 text-white shadow-[0_6px_0_#8E1F16,0_12px_28px_rgba(255,94,77,0.52)] active:translate-y-0.5 cursor-pointer ${
                    mustCallKedba ? 'animate-pulse ring-2 ring-[#FFE394]' : ''
                  }`
                : 'bg-white/8 border-white/12 text-white/40 cursor-not-allowed'
            }`}
          >
            <Flame className="w-4 h-4 shrink-0" />
            <span>{t.mirageKedbaBtn}</span>
          </button>
        </div>
      </footer>

      {/* ================= PRE-MATCH ROYAL MASK OVERLAY ================= */}
      <PreMatchSetupOverlay
        open={state.phase === 'pre_match' && (isHostOrAi || !guestConfirmedMask)}
        mode="mask"
        selectedMask={localMaskChoice}
        onSelectMask={handleSelectPreMatchMask}
        isHostOrAi={isHostOrAi}
        onConfirm={handleConfirmPreMatch}
      />

      {/* ================= RULES MODAL ================= */}
      <MirageRulesModal open={rulesOpen} onClose={onCloseRules} />

      {/* ================= THROWABLES POPOVER ON OPPONENT TAP ================= */}
      <ThrowablePopover
        open={Boolean(throwTarget)}
        targetName={throwTarget?.name ?? ''}
        anchorRect={throwTarget?.anchorRect ?? null}
        cooldownActive={reactionCooldownActive}
        onClose={() => setThrowTarget(null)}
        onSelect={(item: ThrowableItemId) => {
          if (throwTarget) {
            void onSendRoomReaction('throw', item, throwTarget.seat);
          }
          setThrowTarget(null);
        }}
      />

      {/* ================= POST-GAME VICTORY / PODIUM MODAL (ONLY AD PLACEMENT) ================= */}
      <AnimatePresence>
        {state.phase === 'game_over' && (
          <motion.div
            key="mirage-victory-modal"
            data-testid="mirage-victory-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
              className="w-full max-w-[440px] max-h-[92dvh] overflow-y-auto rounded-[28px] border-2 border-[#E5B53B]/75 bg-gradient-to-b from-[#0F3B36] to-[#061A18] text-[#FAF7F2] shadow-[0_28px_72px_rgba(0,0,0,0.7)] p-5 space-y-4 text-center"
            >
              <div className="flex flex-col items-center">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#FFF2B2] to-[#C88814] text-[#0E2E2B] flex items-center justify-center shadow-[0_0_28px_rgba(229,181,59,0.55)] mb-2">
                  <Trophy className="w-7 h-7" />
                </div>
                <h2 className="text-xl sm:text-2xl font-black tracking-tight text-[#FFE599]">
                  {t.mirageWinnerTitle}
                </h2>
                <p className="text-xs sm:text-sm font-semibold text-white/80 mt-0.5">
                  {winnerPlayer ? `${winnerPlayer.name} — ` : ''}
                  {t.mirageWinnerSubtitle}
                </p>
              </div>

              {/* Ranked 1st–4th Royal Podium */}
              <div className="space-y-2 text-start">
                {podiumSeats.map((seat, idx) => {
                  const p = state.players.find((pl) => pl.seat === seat);
                  if (!p) return null;
                  const rank = idx + 1;
                  return (
                    <div
                      key={p.id}
                      className={`rounded-2xl px-3 py-2 flex items-center justify-between gap-2 border ${
                        rank === 1
                          ? 'bg-[#E5B53B]/18 border-[#E5B53B]/75 shadow-[0_0_18px_rgba(229,181,59,0.2)]'
                          : 'bg-white/[0.06] border-white/12'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                            rank === 1
                              ? 'bg-[#E5B53B] text-[#0D2E2B]'
                              : rank === 2
                                ? 'bg-slate-300 text-slate-900'
                                : rank === 3
                                  ? 'bg-amber-700 text-white'
                                  : 'bg-white/15 text-white/80'
                          }`}
                        >
                          {rank === 1 ? <Crown className="w-4 h-4" /> : `#${rank}`}
                        </span>
                        <MirageCharacterAvatar
                          character={p.mask}
                          size="xs"
                          mood={rank === 1 ? 'smug' : 'eliminated'}
                          eliminated={rank !== 1 && p.eliminated}
                        />
                        <span className="text-sm font-extrabold text-white truncate">{p.name}</span>
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        {Array.from({ length: MIRAGE_STARTING_SEALS }).map((_, sIdx) => (
                          <RoyalSealGem key={sIdx} intact={sIdx < p.seals} size="xs" />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-2.5">
                {isHostOrAi && (
                  <button
                    type="button"
                    data-testid="mirage-rematch-btn"
                    onClick={() => void dispatchAction(localPlayer.seat, { type: 'REMATCH' })}
                    className="btn-shine tactile-btn-coral min-h-[46px] rounded-2xl text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>{t.miragePlayAgain}</span>
                  </button>
                )}
                <button
                  type="button"
                  data-testid="mirage-victory-lobby-btn"
                  onClick={isHostOrAi ? onBackToRoomMenu : onRequestLeaveRoom}
                  className={`min-h-[46px] rounded-2xl bg-white/12 hover:bg-white/20 border border-white/20 text-white text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                    isHostOrAi ? '' : 'col-span-2'
                  }`}
                >
                  <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
                  <span>{t.backToRoomMenu}</span>
                </button>
              </div>

              {/* Single Clean 300x250 Adsterra Post-Game Banner (Strictly Zero Ads During Gameplay) */}
              <div className="pt-1 flex justify-center">
                <AdsterraIframeBanner variant="300x250" />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
