import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  BookOpen,
  Mic,
  MicOff,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  ROOM_SEAT_HEX,
  type ConnectionMode,
  type PeerMessage,
  type RoomPlayerSlot,
  type RoomSeatIndex,
  type ThrowableItemId,
  type VoiceConnectionStatus,
} from '../../types/duoplay';
import {
  HEZ2_SUITS,
  type Hez2Action,
  type Hez2ActionToast,
  type Hez2Card,
  type Hez2PlayerInfo,
  type Hez2State,
  type Hez2Suit,
} from '../../game/hez2Types';
import {
  chooseHez2Suit,
  computeAiHez2Action,
  createInitialHez2State,
  drawHez2Cards,
  getTopDiscardCard,
  isHez2CardPlayable,
  makeHez2PlayerId,
  playHez2Card,
} from '../../game/hez2Rules';
import { hez2Audio } from '../../utils/hez2Audio';
import { AudioSettingsPopover } from '../AudioSettingsPopover';
import { AdsterraIframeBanner } from '../AdBanner';
import { useI18n } from '../../i18n/LanguageContext';
import {
  formatHez2ActionToast,
  getLocalizedHez2PlaceBadge,
  getLocalizedHez2SuitName,
} from '../../i18n/i18n';
import { useGameFullscreen } from '../../hooks/useGameFullscreen';
import { GameFullscreenButton } from '../GameFullscreenIcon';
import { LocalSpeakingBars } from '../VoiceStatusBadge';
import { ThrowablePopover } from '../ThrowableArtwork';
import {
  CartaCard,
  HEZ2_SUIT_PALETTE,
  SuitAceBadge,
  preloadCartaSpriteSheet,
} from './CartaCard';
import { Hez2RulesModal } from './Hez2RulesModal';
import type { ActiveMatchStake } from '../../game/coinsEngine';
import { LivePotBadge } from '../CasinoBettingUI';

interface Hez2GameProps {
  connectionMode: ConnectionMode;
  isHost: boolean;
  isHostOrAi: boolean;
  localSeat: RoomSeatIndex;
  roomPlayers: RoomPlayerSlot[];
  roomHez2State: Hez2State | null;
  sfxMuted: boolean;
  micMuted: boolean;
  hasLocalMic: boolean;
  localAudioLevel: number;
  voiceStatus: VoiceConnectionStatus;
  localSpeaking: boolean;
  remoteSpeakingBySeat: Record<number, boolean>;
  onToggleMic: () => void;
  onRetryVoiceCall: () => void;
  onCommitHez2State: (state: Hez2State) => Promise<void> | void;
  onSendPeerMessage: (msg: PeerMessage) => void;
  registerPeerHandler: (handler: ((msg: PeerMessage) => void) | null) => void;
  onThrowReaction: (item: ThrowableItemId, targetSeat: RoomSeatIndex) => void;
  reactionCooldownActive: boolean;
  onRecordVictory: () => void;
  onReturnToRoomMenu: () => void;
  onRequestLeaveRoom: () => void;
  activeStake?: ActiveMatchStake | null;
}

const DISCARD_PEEK_ROTATIONS = [-6, 4, -2];

/** Subtle micro-weave felt grain pattern (rendered at opacity 0.05) */
const FELT_CLOTH_GRAIN_SVG =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.88' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='64' height='64' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E\")";

function CornerStarOrnament({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 80 80"
      className={`pointer-events-none select-none w-20 h-20 sm:w-28 sm:h-28 text-[#D6A946] opacity-[0.14] ${className}`}
      fill="none"
      aria-hidden="true"
    >
      <g transform="translate(40, 40)">
        <rect x="-18" y="-18" width="36" height="36" stroke="currentColor" strokeWidth="1.5" />
        <rect
          x="-18"
          y="-18"
          width="36"
          height="36"
          transform="rotate(45)"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <circle cx="0" cy="0" r="8" stroke="currentColor" strokeWidth="1.2" />
      </g>
    </svg>
  );
}

function GoldRailStud({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 14 14"
      aria-hidden="true"
      className={`pointer-events-none absolute w-2.5 h-2.5 sm:w-3 sm:h-3 drop-shadow-[0_1px_1.5px_rgba(64,36,12,0.55)] ${className}`}
      fill="none"
    >
      <path
        d="M7 1 L8.5 5.5 L13 7 L8.5 8.5 L7 13 L5.5 8.5 L1 7 L5.5 5.5 Z"
        fill="#F4D782"
        stroke="#9A6B21"
        strokeWidth="0.7"
      />
      <circle cx="7" cy="7" r="1.3" fill="#FFF7DA" />
    </svg>
  );
}

export function Hez2Game({
  connectionMode,
  isHost,
  isHostOrAi,
  localSeat,
  roomPlayers,
  roomHez2State,
  sfxMuted,
  micMuted,
  hasLocalMic,
  localAudioLevel,
  voiceStatus,
  localSpeaking,
  remoteSpeakingBySeat,
  onToggleMic,
  onRetryVoiceCall,
  onCommitHez2State,
  onSendPeerMessage,
  registerPeerHandler,
  onThrowReaction,
  reactionCooldownActive,
  onRecordVictory,
  onReturnToRoomMenu,
  onRequestLeaveRoom,
  activeStake = null,
}: Hez2GameProps) {
  const { lang, t } = useI18n();
  const isSolo = connectionMode === 'solo';
  const isAuthoritative = isSolo || isHost;

  // Shared YouTube-style Fullscreen hook (preserves Portrait or Landscape naturally)
  const { isFullscreen, toggleFullscreen } = useGameFullscreen({
    lockLandscape: false,
    active: true,
  });

  // Fallback local state if roomHez2State hasn't arrived yet
  const [localState, setLocalState] = useState<Hez2State>(() => {
    if (roomHez2State) return roomHez2State;
    const participants =
      roomPlayers.length >= 2
        ? roomPlayers.slice(0, 4).map((p) => ({
            seat: p.seat,
            name: p.name,
            color: p.color,
            isAi: Boolean(p.isAi),
          }))
        : [
            { seat: 0 as RoomSeatIndex, name: 'Player 1', color: 'coral' as const, isAi: false },
            { seat: 1 as RoomSeatIndex, name: 'AI', color: 'sage' as const, isAi: true },
          ];
    return createInitialHez2State(participants, Date.now());
  });

  // Sync authoritative Firestore snapshot into localState
  useEffect(() => {
    if (!roomHez2State) return;
    setLocalState((prev) => {
      if (
        prev.matchId === roomHez2State.matchId &&
        roomHez2State.stateVersion < prev.stateVersion
      ) {
        return prev;
      }
      return roomHez2State;
    });
  }, [roomHez2State]);

  const state = localState;
  const stateRef = useRef<Hez2State>(state);
  stateRef.current = state;

  const [rulesOpen, setRulesOpen] = useState(false);
  const [activeToast, setActiveToast] = useState<Hez2ActionToast | null>(null);
  const [suitPulseKey, setSuitPulseKey] = useState(0);
  const [skippedPlayerId, setSkippedPlayerId] = useState<string | null>(null);
  const [rejectedShake, setRejectedShake] = useState<{ cardId: string; nonce: number } | null>(
    null,
  );
  const [throwTarget, setThrowTarget] = useState<{
    seat: RoomSeatIndex;
    name: string;
    rect: DOMRect;
  } | null>(null);

  const rejectedShakeTimerRef = useRef<number | null>(null);
  const lastAudioSeqRef = useRef<number>(state.lastMove?.seq ?? 0);
  const lastToastSeqRef = useRef<number>(state.lastActionToast?.seq ?? 0);
  const victoryRecordedMatchRef = useRef<string>('');
  const prevSuitRef = useRef<Hez2Suit>(state.activeSuit);
  const prevDeckLenRef = useRef<number>(state.deck.length);
  const prevMatchIdRef = useRef<string>(state.matchId);

  useEffect(() => {
    return () => {
      if (rejectedShakeTimerRef.current !== null) {
        window.clearTimeout(rejectedShakeTimerRef.current);
      }
    };
  }, []);

  // Preload the 12×4 Moroccan Ronda sprite sheet once on mount (zero flicker on 4G/5G)
  useEffect(() => {
    preloadCartaSpriteSheet();
  }, []);

  // Sync audio mute
  useEffect(() => {
    hez2Audio.muted = sfxMuted;
  }, [sfxMuted]);

  // Mirror game state to document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = state.isRoundOver ? 'gameover' : 'playing';
  }, [state.isRoundOver]);

  // Suit change pulse feedback
  useEffect(() => {
    if (state.activeSuit !== prevSuitRef.current) {
      prevSuitRef.current = state.activeSuit;
      setSuitPulseKey((k) => k + 1);
    }
  }, [state.activeSuit]);

  // Detect automatic discard-pile reshuffle into deck and trigger crisp riffle audio
  useEffect(() => {
    if (prevMatchIdRef.current !== state.matchId) {
      prevMatchIdRef.current = state.matchId;
      prevDeckLenRef.current = state.deck.length;
      return;
    }
    if (state.deck.length > prevDeckLenRef.current) {
      hez2Audio.playDeckShuffle();
    }
    prevDeckLenRef.current = state.deck.length;
  }, [state.deck.length, state.matchId]);

  // Trigger studio acoustic SFX & skip-ring flash on new moves
  useEffect(() => {
    const move = state.lastMove;
    if (!move || move.seq <= lastAudioSeqRef.current) return;
    lastAudioSeqRef.current = move.seq;

    // Trigger crisp skip-ring flash on skipped player's avatar whenever a 2 (Skip) lands
    if (state.lastActionToast?.kind === 'skip_2') {
      const skipped = state.players.find(
        (p) =>
          (state.lastActionToast?.targetSeat !== undefined &&
            p.seat === state.lastActionToast.targetSeat) ||
          (state.lastActionToast?.targetName !== undefined &&
            p.name === state.lastActionToast.targetName),
      );
      if (skipped) {
        setSkippedPlayerId(skipped.id);
        window.setTimeout(() => {
          setSkippedPlayerId((cur) => (cur === skipped.id ? null : cur));
        }, 950);
      }
    }

    if (state.isRoundOver) {
      hez2Audio.playRoundVictory();
      return;
    }

    if (move.type === 'suit') {
      hez2Audio.playSuitChosen();
      return;
    }

    if (move.type === 'draw') {
      const drawn = move.drawCount ?? 1;
      if (state.lastActionToast?.kind === 'draw_penalty' || drawn > 1) {
        hez2Audio.playPenaltyDraw(drawn);
      } else {
        hez2Audio.playCardDraw(1);
      }
      return;
    }

    if (move.type === 'play' && move.card) {
      if (state.lastActionToast?.kind === 'player_finished') {
        const placeRank = Math.max(1, state.finishedOrder.length);
        hez2Audio.playPodiumPlace(placeRank);
        if (move.card.rank === 11 && state.awaitingSuitPlayerId !== null) {
          window.setTimeout(() => hez2Audio.playWishOpen(), 120);
        }
      } else if (move.card.rank === 7) {
        hez2Audio.playAttackPlusTwo(state.pendingDrawCount || 2);
      } else if (move.card.rank === 6) {
        hez2Audio.playAttackPlusOne(state.pendingDrawCount || 1);
      } else if (move.card.rank === 2) {
        hez2Audio.playSkip();
      } else if (move.card.rank === 11) {
        hez2Audio.playWishOpen();
      } else {
        hez2Audio.playCardPlay();
      }
    }
  }, [
    state.lastMove,
    state.isRoundOver,
    state.pendingDrawCount,
    state.lastActionToast,
    state.players,
    state.finishedOrder.length,
    state.awaitingSuitPlayerId,
  ]);

  // Floating non-blocking action micro-toast
  useEffect(() => {
    const toast = state.lastActionToast;
    if (!toast || toast.seq <= lastToastSeqRef.current) return;
    lastToastSeqRef.current = toast.seq;
    setActiveToast(toast);
    const timer = window.setTimeout(() => {
      setActiveToast((cur) => (cur?.seq === toast.seq ? null : cur));
    }, 2300);
    return () => window.clearTimeout(timer);
  }, [state.lastActionToast]);

  // Record victory once per match when local player finishes 1st
  const localPlayerId = useMemo(() => {
    const found = state.players.find((p) => p.seat === localSeat);
    return found ? found.id : makeHez2PlayerId(localSeat);
  }, [state.players, localSeat]);

  useEffect(() => {
    if (
      state.isRoundOver &&
      state.finishedOrder[0] === localPlayerId &&
      victoryRecordedMatchRef.current !== state.matchId
    ) {
      victoryRecordedMatchRef.current = state.matchId;
      onRecordVictory();
    }
  }, [state.isRoundOver, state.finishedOrder, state.matchId, localPlayerId, onRecordVictory]);

  // Authoritative state commit helper
  const commitNextState = useCallback(
    (next: Hez2State) => {
      if (next === stateRef.current) return;
      stateRef.current = next;
      setLocalState(next);
      void onCommitHez2State(next);
    },
    [onCommitHez2State],
  );

  // Execute a validated game action (host/solo authoritative)
  const applyAuthoritativeAction = useCallback(
    (actorPlayerId: string, action: Hez2Action) => {
      const cur = stateRef.current;
      if (action.type === 'REMATCH') {
        const fresh = createInitialHez2State(
          cur.players.map((p) => ({
            seat: p.seat,
            name: p.name,
            color: p.color,
            isAi: p.isAi,
          })),
          Date.now(),
        );
        lastAudioSeqRef.current = 0;
        lastToastSeqRef.current = 0;
        commitNextState(fresh);
        return;
      }

      let next = cur;
      if (action.type === 'PLAY_CARD') {
        next = playHez2Card(cur, actorPlayerId, action.cardId, Date.now());
      } else if (action.type === 'CHOOSE_SUIT') {
        next = chooseHez2Suit(cur, actorPlayerId, action.suit, Date.now());
      } else if (action.type === 'DRAW_CARD') {
        next = drawHez2Cards(cur, actorPlayerId, Date.now());
      }
      if (next !== cur) {
        commitNextState(next);
      }
    },
    [commitNextState],
  );

  // Register multiplayer guest-to-host action handler
  useEffect(() => {
    if (!isHost) {
      registerPeerHandler(null);
      return;
    }
    registerPeerHandler((msg) => {
      if (msg.type !== 'HEZ2_ACTION') return;
      const seat = msg.senderSeat;
      if (typeof seat !== 'number') return;
      const actorId = makeHez2PlayerId(seat);
      applyAuthoritativeAction(actorId, msg.action);
    });
    return () => registerPeerHandler(null);
  }, [isHost, registerPeerHandler, applyAuthoritativeAction]);

  // Dispatch local player's action (authoritative or sent to host)
  const dispatchLocalAction = useCallback(
    (action: Hez2Action) => {
      if (isAuthoritative) {
        applyAuthoritativeAction(localPlayerId, action);
      } else {
        onSendPeerMessage({
          type: 'HEZ2_ACTION',
          senderSeat: localSeat,
          action,
        });
      }
    },
    [isAuthoritative, applyAuthoritativeAction, localPlayerId, onSendPeerMessage, localSeat],
  );

  // Smart Solo AI turn loop (~750–980ms thinking time; ~580ms for Suit Picker)
  useEffect(() => {
    if (!isAuthoritative || state.isRoundOver) return;

    const awaitingPlayer = state.awaitingSuitPlayerId
      ? state.players.find((p) => p.id === state.awaitingSuitPlayerId)
      : null;

    if (awaitingPlayer?.isAi) {
      const timer = window.setTimeout(() => {
        const aiAct = computeAiHez2Action(stateRef.current, awaitingPlayer.id);
        if (aiAct) {
          applyAuthoritativeAction(awaitingPlayer.id, aiAct);
        }
      }, 580);
      return () => window.clearTimeout(timer);
    }

    if (state.awaitingSuitPlayerId !== null) return;

    const currentPlayer = state.players[state.currentPlayerIndex];
    if (!currentPlayer || !currentPlayer.isAi) return;

    const delay = 760 + (state.stateVersion % 3) * 85;
    const timer = window.setTimeout(() => {
      const aiAct = computeAiHez2Action(stateRef.current, currentPlayer.id);
      if (aiAct) {
        applyAuthoritativeAction(currentPlayer.id, aiAct);
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [
    isAuthoritative,
    state.isRoundOver,
    state.awaitingSuitPlayerId,
    state.currentPlayerIndex,
    state.stateVersion,
    state.players,
    applyAuthoritativeAction,
  ]);

  // Derived view values
  const currentPlayer = state.players[state.currentPlayerIndex] ?? state.players[0];
  const isMyTurn =
    !state.isRoundOver &&
    state.awaitingSuitPlayerId === null &&
    currentPlayer?.id === localPlayerId;
  const isAwaitingMySuit = !state.isRoundOver && state.awaitingSuitPlayerId === localPlayerId;
  const localHand = state.hands[localPlayerId] ?? [];
  const localFinishIdx = state.finishedOrder.indexOf(localPlayerId);
  const isLocalFinished = localFinishIdx >= 0;

  const topDiscard = getTopDiscardCard(state);
  const peekDiscards = useMemo(() => {
    if (state.discardPile.length <= 1) return [];
    const start = Math.max(0, state.discardPile.length - 4);
    return state.discardPile.slice(start, state.discardPile.length - 1);
  }, [state.discardPile]);

  // Handle tapping a card in the local hand:
  // Legal card plays normally; illegal card triggers a brief ~220ms horizontal shake with zero hints.
  const handleHandCardTap = useCallback(
    (card: Hez2Card) => {
      if (!isMyTurn) return;
      if (isHez2CardPlayable(stateRef.current, localPlayerId, card)) {
        dispatchLocalAction({ type: 'PLAY_CARD', cardId: card.id });
        return;
      }
      if (rejectedShakeTimerRef.current !== null) {
        window.clearTimeout(rejectedShakeTimerRef.current);
      }
      setRejectedShake((prev) => ({ cardId: card.id, nonce: (prev?.nonce ?? 0) + 1 }));
      rejectedShakeTimerRef.current = window.setTimeout(() => {
        setRejectedShake(null);
        rejectedShakeTimerRef.current = null;
      }, 240);
    },
    [isMyTurn, localPlayerId, dispatchLocalAction],
  );

  // Arrange opponents clockwise from local player's seat
  const arrangedOpponents = useMemo(() => {
    const myIdx = Math.max(
      0,
      state.players.findIndex((p) => p.id === localPlayerId),
    );
    const ordered: Hez2PlayerInfo[] = [];
    for (let offset = 1; offset < state.players.length; offset += 1) {
      ordered.push(state.players[(myIdx + offset) % state.players.length]);
    }
    return ordered;
  }, [state.players, localPlayerId]);

  // Voice status helpers for Top HUD Bar
  const showDuoVoiceStatus = connectionMode !== 'solo' && voiceStatus !== 'idle';
  const isVoiceBlocked = voiceStatus === 'blocked-failed';
  const isVoiceLive = voiceStatus === 'voice-live' || voiceStatus === 'voice-live-relay';
  const voiceDot = isVoiceBlocked ? '🔴' : isVoiceLive ? '🟢' : '🟡';
  const voiceShortText = isVoiceBlocked
    ? t.voiceStatusRetryShort
    : voiceStatus === 'voice-live-relay'
      ? t.voiceStatusLive4g
      : isVoiceLive
        ? t.voiceStatusLive
        : t.voiceStatusConnecting;

  const activeSuitPalette = HEZ2_SUIT_PALETTE[state.activeSuit];

  // Dynamic card overlap for local bottom hand so 4..12+ cards stay ergonomic on 390px Mobile Portrait
  const handCount = localHand.length;
  const cardOverlapPx =
    handCount <= 4
      ? -6
      : handCount <= 6
        ? -14
        : handCount <= 8
          ? -24
          : handCount <= 10
            ? -32
            : -38;

  // Render opponent hand arc card
  const renderOpponentSeat = (
    opp: Hez2PlayerInfo,
    position: 'top' | 'top-left' | 'top-right' | 'left' | 'right',
  ) => {
    const oppHandCount = state.hands[opp.id]?.length ?? 0;
    const finishIdx = state.finishedOrder.indexOf(opp.id);
    const finished = finishIdx >= 0;
    const isTurn =
      !state.isRoundOver &&
      (state.awaitingSuitPlayerId === opp.id ||
        (state.awaitingSuitPlayerId === null && currentPlayer?.id === opp.id));
    const isSide = position === 'left' || position === 'right';
    const visibleBacks = Math.min(oppHandCount, isSide ? 6 : 8);
    const hex = ROOM_SEAT_HEX[opp.color];

    const isSkippedNow = skippedPlayerId === opp.id;

    return (
      <div
        key={opp.id}
        data-testid={`hez2-opponent-${opp.seat}`}
        className={`flex flex-col items-center gap-1 select-none ${
          isSide ? 'max-w-[92px] sm:max-w-[126px]' : 'max-w-[175px] sm:max-w-[230px]'
        }`}
      >
        {/* Opponent Name + Count / Podium Pill */}
        <div className="relative">
          <AnimatePresence>
            {isSkippedNow && (
              <motion.span
                key={`skip-ring-opp-${opp.id}`}
                aria-hidden="true"
                initial={{ scale: 0.85, opacity: 0.95 }}
                animate={{ scale: 1.38, opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.72, ease: 'easeOut' }}
                className="pointer-events-none absolute -inset-1.5 rounded-full border-2 border-[#67B2F0] shadow-[0_0_14px_rgba(91,164,229,0.75)]"
              />
            )}
          </AnimatePresence>
          <button
            type="button"
            onClick={(e) => {
              setThrowTarget({
                seat: opp.seat,
                name: opp.name,
                rect: e.currentTarget.getBoundingClientRect(),
              });
            }}
            className={`relative inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FAF7F2]/96 border text-[11px] font-extrabold text-[#1F242D] shadow-sm transition-all cursor-pointer ${
              isSkippedNow
                ? 'border-[#5BA4E5] ring-2 ring-[#5BA4E5]/70'
                : isTurn
                  ? 'border-[#FF6B57] ring-2 ring-[#E8B931]/75 scale-[1.03]'
                  : 'border-[#EAE4DC]/90 hover:border-[#FF6B57]/50'
            }`}
          >
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: hex.dot }}
            />
            <span className="truncate max-w-[74px] sm:max-w-[100px]">{opp.name}</span>
            {finished ? (
              <span className="px-1.5 py-0.2 rounded-full bg-gradient-to-b from-[#FFF6D4] to-[#F6DB7D] border border-[#DFB03A] text-[10px] font-black text-[#8B4707] shadow-2xs whitespace-nowrap">
                {getLocalizedHez2PlaceBadge(finishIdx + 1, lang)}
              </span>
            ) : (
              <span className="px-1.5 py-0.2 rounded-full bg-white border border-[#EAE4DC] text-[10px] font-black text-[#376570] tabular-nums whitespace-nowrap">
                🃏 {oppHandCount}
              </span>
            )}
          </button>
        </div>

        {/* Fanned Face-Down Carta Arc OR Glossy 3D Podium Medallion */}
        {finished ? (
          <div className="px-3.5 py-1.5 rounded-2xl bg-gradient-to-b from-[#FFF9E3] via-[#FDEEB7] to-[#F4D571] border-2 border-[#DFA92C] border-b-[3px] border-b-[#B5821A] shadow-[0_6px_14px_rgba(24,42,48,0.34),inset_0_1px_1px_rgba(255,255,255,0.85)] text-xs font-black text-[#7C3E08] flex items-center gap-1.5">
            <span>{getLocalizedHez2PlaceBadge(finishIdx + 1, lang)}</span>
          </div>
        ) : (
          <div
            className="relative flex items-center justify-center pt-0.5"
            style={{ height: isSide ? 48 : 54 }}
          >
            {Array.from({ length: visibleBacks }).map((_, idx) => {
              const mid = (visibleBacks - 1) / 2;
              const offset = idx - mid;
              const rot = offset * (isSide ? 6 : 5.5);
              const lift = Math.abs(offset) * 1.5;
              return (
                <div
                  key={idx}
                  style={{
                    marginLeft: idx === 0 ? 0 : isSide ? -20 : -18,
                    transform: `translateY(${lift}px) rotate(${rot}deg)`,
                  }}
                  className="transition-transform duration-200"
                >
                  <CartaCard
                    faceDown
                    className={isSide ? 'w-[30px] sm:w-[34px]' : 'w-[33px] sm:w-[38px]'}
                  />
                </div>
              );
            })}
            {oppHandCount > visibleBacks && (
              <span className="ms-1 px-1.5 py-0.5 rounded-full bg-[#1F242D]/85 text-white text-[9px] font-black tabular-nums">
                +{oppHandCount - visibleBacks}
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

  const turnPromptText = useMemo(() => {
    if (state.isRoundOver) return t.hez2RoundOverTitle;
    if (isAwaitingMySuit) return t.hez2ChooseSuitTitle;
    if (state.awaitingSuitPlayerId) {
      const chooser = state.players.find((p) => p.id === state.awaitingSuitPlayerId);
      return `${chooser?.name ?? ''} · ${t.hez2ChoosingSuitWait}`;
    }
    if (isMyTurn) {
      return t.parcheesiYourTurn;
    }
    return `${t.hez2WaitingTurn} ${currentPlayer?.name ?? ''}…`;
  }, [
    state.isRoundOver,
    state.awaitingSuitPlayerId,
    state.players,
    isAwaitingMySuit,
    isMyTurn,
    currentPlayer,
    t,
  ]);

  return (
    <div
      data-testid="hez2-game-view"
      onPointerDown={() => hez2Audio.unlock()}
      className="relative h-[100dvh] w-full overflow-hidden select-none overscroll-none bg-[#FAF7F2] text-[#1F242D] flex flex-col"
    >
      {/* Subtle Cream & Gold Moroccan Corner Ornaments */}
      <CornerStarOrnament className="fixed top-10 left-1 z-0" />
      <CornerStarOrnament className="fixed top-10 right-1 z-0" />
      <CornerStarOrnament className="fixed bottom-2 left-1 z-0" />
      <CornerStarOrnament className="fixed bottom-2 right-1 z-0" />

      {/* ================================================================
          TOP BOUTIQUE HUD BAR (Zero Room Code, Zero Footer)
         ================================================================ */}
      <header
        data-testid="hez2-top-hud"
        className="pwa-safe-top relative z-30 shrink-0 w-full border-b border-[#EAE4DC] bg-[#FAF7F2]/95 px-2.5 sm:px-4 pt-1.5 pb-1.5 space-y-1.5"
      >
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2">
          {/* Left: Lobby Return Pill */}
          <button
            type="button"
            data-testid="hez2-back-lobby"
            onClick={isHostOrAi ? onReturnToRoomMenu : onRequestLeaveRoom}
            title={isHostOrAi ? t.backToRoomMenu : t.leaveRoom}
            className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white hover:bg-[#FFFDF9] border border-[#EAE4DC] border-b-2 border-b-[#DDD3C5] text-xs font-extrabold text-[#1F242D] transition-all cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#FF6B57] shrink-0 rtl:rotate-180" />
            <span>{t.lobbyShort}</span>
          </button>

          {/* Center: Sculpted TitritGames + Hez 2 Pill + Live Casino Pot when staked */}
          <div className="flex items-center justify-center gap-1.5 min-w-0">
            <div
              data-testid="hez2-brand-pill"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-white border border-[#EAE4DC] shadow-2xs min-w-0"
            >
              <span className="hidden xs:inline sm:inline font-extrabold tracking-tight text-xs sm:text-sm text-[#1F242D] whitespace-nowrap">
                Titrit<span className="text-[#FF6B57]">Games</span>
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#FFE8E2] border border-[#FFC7BC] text-[10px] font-black text-[#C83B28] whitespace-nowrap">
                {t.hez2ShortTitle}
              </span>
            </div>
            <LivePotBadge activeStake={activeStake} compact />
          </div>

          {/* Right: Quick Rules + Voice/Mute + Shared YouTube-style Fullscreen */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="hez2-rules-btn"
              onClick={() => setRulesOpen(true)}
              title={t.rulesShort}
              aria-label={t.rulesShort}
              className="min-h-[34px] inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-full bg-white hover:bg-[#FFFDF9] border border-[#EAE4DC] border-b-2 border-b-[#DDD3C5] text-xs font-extrabold text-[#1F242D] transition-colors cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#FF6B57] shrink-0" />
              <span className="hidden sm:inline">{t.rulesShort}</span>
            </button>

            <div className="inline-flex items-center gap-1 px-2 py-0.5 min-h-[34px] rounded-full bg-white border border-[#EAE4DC] border-b-2 border-b-[#DDD3C5] text-[11px] font-bold">
              {showDuoVoiceStatus && (
                <>
                  {isVoiceBlocked ? (
                    <button
                      type="button"
                      onClick={onRetryVoiceCall}
                      className="inline-flex items-center gap-1 text-[#DC2626] hover:underline cursor-pointer"
                    >
                      <span>{voiceDot}</span>
                      <span className="hidden sm:inline">{voiceShortText}</span>
                      <RefreshCw className="w-3 h-3" />
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[#15803D]">
                      <span>{voiceDot}</span>
                      <span className="hidden md:inline">{voiceShortText}</span>
                    </span>
                  )}
                  <span className="text-[#D6CBBB]">·</span>
                </>
              )}
              <button
                type="button"
                data-testid="hez2-mic-btn"
                onClick={onToggleMic}
                title={micMuted ? t.micMuted : t.micActive}
                aria-label={micMuted ? t.micMuted : t.micActive}
                aria-pressed={micMuted}
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full transition-all cursor-pointer touch-manipulation ${
                  micMuted
                    ? 'bg-[#FEE2E2] text-[#DC2626]'
                    : localAudioLevel > 0.12
                      ? 'bg-[#ECFDF5] text-[#15803D] ring-2 ring-[#22C55E]/40'
                      : 'text-[#1F242D] hover:bg-[#FAF7F2]'
                }`}
              >
                {micMuted ? (
                  <MicOff className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Mic className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                )}
                <LocalSpeakingBars level={localAudioLevel} muted={micMuted} hasMic={hasLocalMic} />
              </button>
            </div>

            <AudioSettingsPopover triggerTestId="hez2-audio-btn" size="sm" />

            <GameFullscreenButton
              isFullscreen={isFullscreen}
              onToggle={() => {
                void toggleFullscreen();
              }}
              testId="hez2-fullscreen-btn"
              size="sm"
            />
          </div>
        </div>

        {/* 2–4 Player Pills Strip (Avatars, Turn Glow, Card Count / Podium Medals, Throw Targets) */}
        <div
          data-testid="hez2-player-pills"
          className="max-w-4xl mx-auto flex items-center justify-center gap-1 sm:gap-2 w-full"
        >
          {state.players.map((p) => {
            const isMe = p.id === localPlayerId;
            const hex = ROOM_SEAT_HEX[p.color];
            const cardCount = state.hands[p.id]?.length ?? 0;
            const finishIdx = state.finishedOrder.indexOf(p.id);
            const finished = finishIdx >= 0;
            const isTurn =
              !state.isRoundOver &&
              (state.awaitingSuitPlayerId === p.id ||
                (state.awaitingSuitPlayerId === null && currentPlayer?.id === p.id));
            const speaking = isMe ? localSpeaking : Boolean(remoteSpeakingBySeat[p.seat]);
            const initials = p.name.trim().slice(0, 2).toUpperCase() || `P${p.seat + 1}`;
            const compactMobile = state.players.length >= 3;

            const pillInner = (
              <>
                <span
                  style={{ backgroundColor: hex.dot }}
                  className={`${
                    compactMobile ? 'w-2.5 h-2.5 sm:w-6 sm:h-6' : 'w-5 h-5 sm:w-6 sm:h-6'
                  } rounded-full text-white text-[10px] font-black flex items-center justify-center shrink-0 ${
                    speaking ? 'ring-2 ring-[#68B684] animate-pulse' : ''
                  }`}
                >
                  <span className={compactMobile ? 'hidden sm:inline' : 'inline'}>{initials}</span>
                </span>
                <span
                  className={`${
                    compactMobile
                      ? 'text-[10px] sm:text-[11px] max-w-[44px] sm:max-w-[92px]'
                      : 'text-[11px] max-w-[80px] sm:max-w-[110px]'
                  } font-extrabold text-[#1F242D] truncate`}
                >
                  {p.name}
                </span>
                {finished ? (
                  <span className="px-1 sm:px-1.5 py-0.5 rounded-full bg-[#FEF6DC] border border-[#F3D677] text-[9.5px] sm:text-[10px] font-black text-[#92400E] whitespace-nowrap shrink-0">
                    {getLocalizedHez2PlaceBadge(finishIdx + 1, lang)}
                  </span>
                ) : (
                  <span className="px-1 sm:px-1.5 py-0.5 rounded-full bg-[#FAF7F2] border border-[#EAE4DC] text-[9.5px] sm:text-[10px] font-black text-[#3E7682] tabular-nums whitespace-nowrap shrink-0">
                    🃏{cardCount}
                  </span>
                )}
              </>
            );

            const isSkipped = skippedPlayerId === p.id;
            const pillClasses = `relative inline-flex items-center gap-1 sm:gap-1.5 ${
              compactMobile ? 'ps-1.5 pe-1 sm:ps-1 sm:pe-2' : 'ps-1 pe-2'
            } py-0.5 rounded-full bg-white border transition-all min-w-0 ${
              isSkipped
                ? 'border-[#5BA4E5] ring-2 ring-[#5BA4E5]/75 shadow-[0_0_16px_rgba(91,164,229,0.45)]'
                : isTurn
                  ? 'border-[#FF6B57] ring-2 ring-[#E8B931]/65 shadow-[0_4px_14px_rgba(255,107,87,0.22)]'
                  : 'border-[#EAE4DC] shadow-2xs'
            }`;

            if (!isMe) {
              return (
                <button
                  key={p.id}
                  type="button"
                  data-testid={`hez2-pill-seat-${p.seat}`}
                  data-reaction-target={`seat-${p.seat}`}
                  aria-label={`${t.reactionTapToThrowAria} ${p.name}`}
                  onClick={(e) => {
                    setThrowTarget({
                      seat: p.seat,
                      name: p.name,
                      rect: e.currentTarget.getBoundingClientRect(),
                    });
                  }}
                  className={`${pillClasses} cursor-pointer hover:border-[#FF6B57]/60`}
                >
                  {pillInner}
                </button>
              );
            }

            return (
              <div
                key={p.id}
                data-testid={`hez2-pill-seat-${p.seat}`}
                data-reaction-target={`seat-${p.seat}`}
                className={pillClasses}
              >
                {pillInner}
              </div>
            );
          })}
        </div>
      </header>

      {/* ================================================================
          MAIN BOUTIQUE 3D HONEY-OAK & SLATE-TEAL CARD TABLE (dir="ltr")
         ================================================================ */}
      <main
        dir="ltr"
        className="relative z-10 flex-1 min-h-0 w-full max-w-6xl mx-auto px-2 sm:px-5 pt-2 pb-1 flex flex-col justify-between gap-1.5 sm:gap-2"
      >
        {/* Sculpted 3D Honey-Oak Rounded Table Frame */}
        <div
          data-testid="hez2-card-table"
          className="relative flex-1 min-h-0 rounded-[32px] sm:rounded-[46px] p-2.5 sm:p-4 bg-gradient-to-b from-[#CE9460] via-[#B57845] to-[#8B552B] border-2 border-[#73431E] shadow-[0_22px_46px_rgba(35,24,14,0.28),0_6px_14px_rgba(35,24,14,0.18),inset_0_2px_3px_rgba(255,240,214,0.58),inset_0_-3px_6px_rgba(74,40,14,0.45)] flex flex-col"
        >
          {/* Subtle wood-grain horizontal sheen & corner miter bevel lines */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[2px] rounded-[30px] sm:rounded-[44px] border border-[#F5D6B0]/35"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-3 left-3 w-4 h-[1.5px] bg-[#6F3E18]/45 rotate-45 origin-top-left"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-3 right-3 w-4 h-[1.5px] bg-[#6F3E18]/45 -rotate-45 origin-top-right"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-3 left-3 w-4 h-[1.5px] bg-[#5E3312]/50 -rotate-45 origin-bottom-left"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-3 right-3 w-4 h-[1.5px] bg-[#5E3312]/50 rotate-45 origin-bottom-right"
          />

          {/* 8 Inlaid Brushed-Gold 4-Point Star Studs along Honey-Oak Rails */}
          <GoldRailStud className="top-[3px] sm:top-[5px] left-1/2 -translate-x-1/2" />
          <GoldRailStud className="bottom-[3px] sm:bottom-[5px] left-1/2 -translate-x-1/2" />
          <GoldRailStud className="left-[3px] sm:left-[5px] top-1/2 -translate-y-1/2" />
          <GoldRailStud className="right-[3px] sm:right-[5px] top-1/2 -translate-y-1/2" />
          <GoldRailStud className="top-[3px] sm:top-[5px] left-[22%]" />
          <GoldRailStud className="top-[3px] sm:top-[5px] right-[22%]" />
          <GoldRailStud className="bottom-[3px] sm:bottom-[5px] left-[22%]" />
          <GoldRailStud className="bottom-[3px] sm:bottom-[5px] right-[22%]" />

          {/* Recessed Inner Wood Cushion Lip & Velvety Slate-Teal Illuminated Felt */}
          <div
            className="relative flex-1 min-h-0 rounded-[22px] sm:rounded-[34px] overflow-hidden border-[3px] border-[#5D3719]/80 shadow-[inset_0_0_14px_rgba(12,32,38,0.58),inset_0_10px_28px_rgba(14,36,44,0.46)] flex flex-col justify-between p-2 sm:p-4"
            style={{
              background:
                'radial-gradient(ellipse at 50% 45%, #659BA6 0%, #4A7E8A 56%, #376570 100%)',
            }}
          >
            {/* Subtle fine felt cloth grain (opacity 0.05) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-[0.05] mix-blend-overlay"
              style={{ backgroundImage: FELT_CLOTH_GRAIN_SVG }}
            />
            {/* Delicate Gold Stitched Felt Border & Subtle Center Medallion */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-2.5 sm:inset-4 rounded-[16px] sm:rounded-[24px] border border-dashed border-[#E8C772]/32"
            />
            <svg
              viewBox="0 0 200 200"
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-44 h-44 sm:w-64 sm:h-64 opacity-[0.09] text-[#F5DC93]"
              fill="none"
            >
              <g transform="translate(100, 100)">
                <circle r="76" stroke="currentColor" strokeWidth="1.5" />
                <rect x="-46" y="-46" width="92" height="92" stroke="currentColor" strokeWidth="1.5" />
                <rect
                  x="-46"
                  y="-46"
                  width="92"
                  height="92"
                  transform="rotate(45)"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
              </g>
            </svg>

            {/* TOP OPPONENT ZONE (2P: 1 centered | 3P: 2 top-left & top-right | 4P: top center + mobile upper-left/right arc) */}
            <div className="relative z-10 flex flex-col items-center w-full gap-1.5 min-h-[64px] sm:min-h-[82px]">
              {arrangedOpponents.length === 1 && renderOpponentSeat(arrangedOpponents[0], 'top')}
              {arrangedOpponents.length === 2 && (
                <div className="w-full flex items-start justify-between px-1 sm:px-8 gap-2">
                  {renderOpponentSeat(arrangedOpponents[0], 'top-left')}
                  {renderOpponentSeat(arrangedOpponents[1], 'top-right')}
                </div>
              )}
              {arrangedOpponents.length >= 3 && (
                <>
                  {renderOpponentSeat(arrangedOpponents[1], 'top')}
                  {/* Mobile Portrait (< sm): Left & Right opponents sit cleanly in upper arc above center piles */}
                  <div className="w-full flex sm:hidden items-start justify-between px-1 pt-0.5 gap-2">
                    {renderOpponentSeat(arrangedOpponents[0], 'top-left')}
                    {renderOpponentSeat(arrangedOpponents[2], 'top-right')}
                  </div>
                </>
              )}
            </div>

            {/* MIDDLE ROW: Desktop Left Opponent (4P) + CENTER PLAY ZONE + Desktop Right Opponent (4P) */}
            <div className="relative z-10 flex-1 min-h-0 flex items-center justify-between gap-1 sm:gap-4 px-0.5 sm:px-2">
              {/* Left Opponent in 4-Player Mode (Tablet / Desktop) */}
              <div className="hidden sm:flex shrink-0 items-center justify-start">
                {arrangedOpponents.length >= 3 && renderOpponentSeat(arrangedOpponents[0], 'left')}
              </div>

              {/* CENTER PLAY ZONE: Micro-Toast + Draw Pile + Attack Badge + Discard Pile + Active Suit Pill */}
              <div className="relative flex-1 flex flex-col items-center justify-center gap-2 sm:gap-3">
                {/* Brief Non-Blocking Action Micro-Toast */}
                <div className="min-h-[26px] flex items-center justify-center">
                  <AnimatePresence mode="wait">
                    {activeToast && (
                      <motion.div
                        key={activeToast.seq}
                        data-testid="hez2-action-toast"
                        dir={t.dir}
                        initial={{ opacity: 0, y: 8, scale: 0.92 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.94 }}
                        transition={{ duration: 0.2 }}
                        className="px-3 py-1 rounded-full bg-[#FAF7F2]/96 border border-[#EAE4DC] shadow-[0_6px_18px_rgba(16,40,48,0.28)] text-[11px] sm:text-xs font-extrabold text-[#1F242D] whitespace-nowrap"
                      >
                        {formatHez2ActionToast(activeToast, lang)}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Draw Pile + Floating Coral Attack Badge + Discard Pile */}
                <div className="relative flex items-center justify-center gap-5 sm:gap-9">
                  {/* 3D STACKED DRAW PILE (Strictly Neutral — Zero Hints or Halo) */}
                  <div className="relative flex flex-col items-center">
                    <button
                      type="button"
                      data-testid="hez2-draw-pile"
                      disabled={!isMyTurn}
                      onClick={() => dispatchLocalAction({ type: 'DRAW_CARD' })}
                      aria-label={t.hez2DrawAction}
                      className={`group relative transition-transform duration-200 ${
                        isMyTurn
                          ? 'cursor-pointer hover:-translate-y-1 active:translate-y-0.5'
                          : 'cursor-default'
                      }`}
                    >
                      {/* Physical 3D stacked ivory card-edge thickness layers */}
                      {state.deck.length > 10 && (
                        <div className="absolute inset-0 translate-x-[5px] translate-y-[6px] rounded-[10px] bg-[#C8BA9F] border border-[#A89A7E] shadow-md" />
                      )}
                      {state.deck.length > 5 && (
                        <div className="absolute inset-0 translate-x-[3.2px] translate-y-[4px] rounded-[10px] bg-[#E2D7C3] border border-[#BFB196]" />
                      )}
                      {state.deck.length > 1 && (
                        <div className="absolute inset-0 translate-x-[1.6px] translate-y-[2px] rounded-[10px] bg-[#F4ECE0] border border-[#D4C7B0]" />
                      )}

                      <div className="relative">
                        <CartaCard faceDown className="w-[66px] sm:w-[82px]" />
                      </div>

                      {/* Remaining Deck Count Badge */}
                      <span
                        data-testid="hez2-deck-count"
                        className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-[#1F242D]/92 border border-[#E8C772]/70 text-[10px] font-black text-[#FFFDF8] tabular-nums shadow-sm whitespace-nowrap"
                      >
                        {state.deck.length}
                      </span>
                    </button>
                  </div>

                  {/* FLOATING GLOSSY 3D ATTACK STACK BADGE (+2/+4/+6/+8 or +1/+2/+3) */}
                  <AnimatePresence>
                    {state.pendingDrawCount > 0 && state.pendingAttackRank !== null && (
                      <motion.div
                        key={`atk-${state.pendingAttackRank}-${state.pendingDrawCount}`}
                        data-testid="hez2-attack-badge"
                        initial={{ scale: 0.48, y: 12, opacity: 0 }}
                        animate={{ scale: 1, y: 0, opacity: 1 }}
                        exit={{ scale: 0.6, opacity: 0 }}
                        transition={{ type: 'spring', stiffness: 430, damping: 20 }}
                        className={`absolute -top-7 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1 rounded-full border-2 border-white shadow-[0_8px_22px_rgba(180,38,24,0.48),inset_0_1px_2px_rgba(255,255,255,0.65)] flex items-center gap-1.5 ${
                          state.pendingAttackRank === 7
                            ? 'bg-gradient-to-b from-[#FF7B69] to-[#DF412E] text-white'
                            : 'bg-gradient-to-b from-[#F5CF58] to-[#D69B19] text-[#1F242D]'
                        }`}
                      >
                        <span className="text-sm sm:text-base font-black tracking-tight tabular-nums">
                          +{state.pendingDrawCount}
                        </span>
                        <span className="text-[10px] font-extrabold opacity-90 whitespace-nowrap">
                          ({state.pendingAttackRank})
                        </span>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* ORGANIC ANGLED FACE-UP DISCARD PILE */}
                  <div
                    data-testid="hez2-discard-pile"
                    className="relative w-[68px] sm:w-[84px] aspect-[2/3.25] flex items-center justify-center"
                  >
                    {/* 2–3 prior discarded cards peeking underneath (-6°, +4°, -2°) */}
                    {peekDiscards.map((card, idx) => (
                      <div
                        key={card.id}
                        style={{
                          transform: `rotate(${DISCARD_PEEK_ROTATIONS[idx % DISCARD_PEEK_ROTATIONS.length]}deg) translate(${(idx - 1) * 2.5}px, ${(idx - 1) * 2}px)`,
                        }}
                        className="absolute inset-0 flex items-center justify-center opacity-90 pointer-events-none"
                      >
                        <CartaCard
                          card={card}
                          showPowerBadge={false}
                          className="w-[66px] sm:w-[82px]"
                        />
                      </div>
                    ))}

                    {/* Current Top Face-Up Card with ~240ms smooth curved spring landing */}
                    <AnimatePresence mode="popLayout">
                      {topDiscard && (
                        <motion.div
                          key={`${topDiscard.id}-${state.discardPile.length}`}
                          data-testid="hez2-top-discard-card"
                          data-card-id={topDiscard.id}
                          initial={{ opacity: 0, y: 36, scale: 0.84, rotate: -9 }}
                          animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
                          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                          className="relative z-10"
                        >
                          <CartaCard card={topDiscard} className="w-[66px] sm:w-[82px]" />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                {/* DYNAMIC ACTIVE SUIT PILL (Circular Ace Crop from /carta-sheet.webp) */}
                <motion.div
                  key={suitPulseKey}
                  data-testid="hez2-active-suit-pill"
                  data-active-suit={state.activeSuit}
                  dir={t.dir}
                  initial={{ scale: 0.9 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 450, damping: 20 }}
                  style={{
                    backgroundColor: activeSuitPalette.softBg,
                    borderColor: activeSuitPalette.softBorder,
                  }}
                  className="inline-flex items-center gap-1.5 ps-1.5 pe-3 py-1 rounded-full border-2 shadow-[0_6px_16px_rgba(16,42,48,0.28)]"
                >
                  <SuitAceBadge suit={state.activeSuit} className="w-5 h-5 sm:w-6 sm:h-6" />
                  <span
                    className="text-[11px] sm:text-xs font-black tracking-tight whitespace-nowrap"
                    style={{ color: activeSuitPalette.ink }}
                  >
                    {getLocalizedHez2SuitName(state.activeSuit, lang)}
                  </span>
                </motion.div>
              </div>

              {/* Right Opponent in 4-Player Mode (Tablet / Desktop) */}
              <div className="hidden sm:flex shrink-0 items-center justify-end">
                {arrangedOpponents.length >= 3 && renderOpponentSeat(arrangedOpponents[2], 'right')}
              </div>
            </div>

            {/* Subtle Turn Status Ribbon inside bottom of felt */}
            <div className="relative z-10 flex items-center justify-center pt-1">
              <div
                data-testid="hez2-turn-banner"
                dir={t.dir}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[11px] sm:text-xs font-extrabold shadow-sm border transition-all ${
                  isMyTurn || isAwaitingMySuit
                    ? 'bg-[#FFFDF8] text-[#1F242D] border-[#E8B931] ring-2 ring-[#E8B931]/40'
                    : 'bg-[#1F3F48]/75 text-[#F4EFE6] border-white/15'
                }`}
              >
                {(isMyTurn || isAwaitingMySuit) && (
                  <span className="w-2 h-2 rounded-full bg-[#FF6B57] animate-pulse shrink-0" />
                )}
                <span className="truncate max-w-[260px] sm:max-w-[420px]">{turnPromptText}</span>
              </div>
            </div>
          </div>
        </div>

        {/* ================================================================
            LOCAL PLAYER BOTTOM HAND FAN (z-20, Clear of Floating Chat Head)
           ================================================================ */}
        <section
          aria-label={t.hez2YourHandAria}
          className="pwa-safe-bottom relative z-20 shrink-0 w-full ps-3 pe-16 sm:px-20 pt-2.5 pb-1.5 flex items-end justify-center min-h-[122px] sm:min-h-[150px]"
        >
          {isLocalFinished && !state.isRoundOver ? (
            <div
              data-testid="hez2-local-finished-banner"
              dir={t.dir}
              className="mb-3 px-4 py-2.5 rounded-2xl bg-[#FEF6DC] border-2 border-[#E8B931] shadow-md flex items-center gap-2.5 text-xs sm:text-sm font-extrabold text-[#92400E]"
            >
              <Trophy className="w-4 h-4 text-[#D97706] shrink-0" />
              <span>
                {getLocalizedHez2PlaceBadge(localFinishIdx + 1, lang)} · {t.hez2WatchingOthersLive}
              </span>
            </div>
          ) : (
            <div
              data-testid="hez2-local-hand"
              className="flex items-end justify-center max-w-full overflow-visible"
            >
              {localHand.map((card, idx) => {
                const mid = (localHand.length - 1) / 2;
                const offset = idx - mid;
                const angle = Math.max(-10, Math.min(10, offset * (localHand.length > 7 ? 2.0 : 3.1)));
                const archDrop = Math.abs(offset) * (localHand.length > 7 ? 1.4 : 2.2);
                const isShaking = rejectedShake?.cardId === card.id;
                const shakeKeyframes =
                  isShaking && rejectedShake
                    ? rejectedShake.nonce % 2 === 0
                      ? [0, -6, 6, -4, 3, 0]
                      : [0, 6, -6, 4, -3, 0]
                    : 0;

                return (
                  <motion.button
                    key={card.id}
                    type="button"
                    layout
                    data-testid={`hez2-hand-card-${card.id}`}
                    data-shaking={isShaking ? 'true' : 'false'}
                    disabled={!isMyTurn}
                    onClick={() => handleHandCardTap(card)}
                    style={{
                      marginLeft: idx === 0 ? 0 : cardOverlapPx,
                      zIndex: idx + 1,
                    }}
                    initial={{ opacity: 0, y: 28, scale: 0.88 }}
                    animate={{
                      opacity: 1,
                      y: archDrop,
                      rotate: angle,
                      scale: 1,
                    }}
                    whileHover={isMyTurn ? { y: archDrop - 12, scale: 1.04, zIndex: 40 } : undefined}
                    whileTap={isMyTurn ? { y: archDrop - 6, scale: 0.98, zIndex: 40 } : undefined}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    aria-label={`${card.rank} ${getLocalizedHez2SuitName(card.suit, lang)}`}
                    className={`relative rounded-[11px] opacity-100 focus:outline-none ${
                      isMyTurn ? 'cursor-pointer' : 'cursor-default'
                    }`}
                  >
                    <motion.div
                      animate={{ x: shakeKeyframes }}
                      transition={{ duration: 0.22, ease: 'easeInOut' }}
                    >
                      <CartaCard card={card} className="w-[68px] sm:w-[86px]" />
                    </motion.div>
                  </motion.button>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* ================================================================
          CENTERED 3D PASTEL SUIT PICKER MODAL (Played 11 — Wish / Change Suit)
         ================================================================ */}
      <AnimatePresence>
        {isAwaitingMySuit && (
          <motion.div
            role="dialog"
            aria-modal="true"
            data-testid="hez2-suit-picker"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[65] flex items-center justify-center p-4 bg-[#1F242D]/50"
          >
            <motion.div
              dir={t.dir}
              initial={{ scale: 0.88, y: 16 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 26 }}
              className="w-full max-w-sm rounded-3xl bg-[#FAF7F2] border-2 border-[#EAE4DC] shadow-[0_24px_60px_rgba(31,36,45,0.28)] p-5 space-y-4 text-center"
            >
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E6F6EF] border border-[#B9E8CE] text-[11px] font-black text-[#15803D]">
                  <Sparkles className="w-3 h-3" />
                  <span>11 · {t.hez2WishBadge}</span>
                </span>
                <h2 className="text-lg sm:text-xl font-extrabold text-[#1F242D]">
                  {t.hez2ChooseSuitTitle}
                </h2>
                <p className="text-xs text-[#6B7280]">{t.hez2ChooseSuitSubtitle}</p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {HEZ2_SUITS.map((suit) => {
                  const pal = HEZ2_SUIT_PALETTE[suit];
                  return (
                    <button
                      key={suit}
                      type="button"
                      data-testid={`hez2-pick-suit-${suit}`}
                      onClick={() => dispatchLocalAction({ type: 'CHOOSE_SUIT', suit })}
                      style={{
                        backgroundColor: pal.softBg,
                        borderColor: pal.softBorder,
                      }}
                      className="min-h-[82px] rounded-2xl border-2 border-b-4 p-3 flex flex-col items-center justify-center gap-1.5 shadow-xs hover:brightness-[0.98] active:translate-y-0.5 transition-all cursor-pointer"
                    >
                      <SuitAceBadge suit={suit} className="w-11 h-11" />
                      <span className="text-xs sm:text-sm font-extrabold" style={{ color: pal.ink }}>
                        {getLocalizedHez2SuitName(suit, lang)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================
          CELEBRATORY 3D PASTEL PODIUM RANKING CARD (Round Over)
         ================================================================ */}
      <AnimatePresence>
        {state.isRoundOver && (
          <motion.div
            role="dialog"
            aria-modal="true"
            data-testid="hez2-podium-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[65] flex items-center justify-center p-4 bg-[#1F242D]/55"
          >
            <motion.div
              dir={t.dir}
              initial={{ scale: 0.9, y: 18 }}
              animate={{ scale: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 24 }}
              className="w-full max-w-md max-h-[85dvh] overflow-y-auto rounded-3xl bg-[#FAF7F2] border-2 border-[#EAE4DC] shadow-[0_26px_68px_rgba(31,36,45,0.32)] p-5 sm:p-6 space-y-4 text-center"
            >
              <div className="space-y-1">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FEF6DC] border-2 border-[#F3D677] flex items-center justify-center shadow-sm">
                  <Trophy className="w-7 h-7 text-[#D97706]" />
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#1F242D]">
                  {t.hez2RoundOverTitle}
                </h2>
                <p className="text-xs sm:text-sm text-[#6B7280]">{t.hez2RoundOverSubtitle}</p>
              </div>

              {/* Ranked Podium List (1st, 2nd, 3rd, 4th) */}
              <div className="space-y-2 text-start">
                {state.finishedOrder.map((pid, idx) => {
                  const player = state.players.find((p) => p.id === pid);
                  if (!player) return null;
                  const hex = ROOM_SEAT_HEX[player.color];
                  const isFirst = idx === 0;
                  return (
                    <div
                      key={pid}
                      data-testid={`hez2-podium-rank-${idx + 1}`}
                      className={`rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-2 ${
                        isFirst
                          ? 'bg-[#FEF6DC] border-[#E8B931] shadow-xs'
                          : 'bg-white border-[#EAE4DC]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-sm sm:text-base font-black whitespace-nowrap">
                          {getLocalizedHez2PlaceBadge(idx + 1, lang)}
                        </span>
                        <span
                          style={{ backgroundColor: hex.dot }}
                          className="w-7 h-7 rounded-full text-white text-[11px] font-black flex items-center justify-center shrink-0"
                        >
                          {player.name.trim().slice(0, 2).toUpperCase()}
                        </span>
                        <span className="text-sm font-extrabold text-[#1F242D] truncate">
                          {player.name}
                        </span>
                      </div>
                      {player.id === localPlayerId && (
                        <span className="px-2 py-0.5 rounded-full bg-[#FFE8E2] text-[10px] font-extrabold text-[#C8412F] shrink-0">
                          {t.youTag}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Rematch & Back to Lobby CTAs */}
              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                {isHostOrAi ? (
                  <button
                    type="button"
                    data-testid="hez2-rematch-btn"
                    onClick={() => dispatchLocalAction({ type: 'REMATCH' })}
                    className="flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 rounded-2xl tactile-btn-coral font-extrabold text-sm cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4 shrink-0" />
                    <span>{t.hez2RematchBtn}</span>
                  </button>
                ) : (
                  <div className="flex-1 min-h-[46px] px-3 rounded-2xl bg-[#EFE9FB] border border-[#DDD4F7] text-[#5B21B6] flex items-center justify-center text-xs font-extrabold">
                    {t.roomMenuGuestWaitingBadge}
                  </div>
                )}

                <button
                  type="button"
                  data-testid="hez2-podium-lobby-btn"
                  onClick={isHostOrAi ? onReturnToRoomMenu : onRequestLeaveRoom}
                  className="min-h-[46px] px-4 rounded-2xl bg-white hover:bg-[#FFFDF9] border border-[#EAE4DC] border-b-2 border-b-[#DDD3C5] text-sm font-extrabold text-[#1F242D] cursor-pointer"
                >
                  {t.backToRoomMenu}
                </button>
              </div>

              <div className="pt-1 flex justify-center">
                <AdsterraIframeBanner variant="300x250" testId="hez2-victory-ad" />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Quick Rules Modal */}
      <Hez2RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />

      {/* Opponent Throwable Popover (Rose / Confetti / Pillow / Crown / Tomato Splat!) */}
      <ThrowablePopover
        open={throwTarget !== null}
        targetName={throwTarget?.name ?? ''}
        anchorRect={throwTarget?.rect ?? null}
        cooldownActive={reactionCooldownActive}
        onSelect={(item) => {
          if (throwTarget) {
            onThrowReaction(item, throwTarget.seat);
          }
        }}
        onClose={() => setThrowTarget(null)}
      />
    </div>
  );
}
