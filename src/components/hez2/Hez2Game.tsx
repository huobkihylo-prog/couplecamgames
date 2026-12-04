import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  BookOpen,
  Mic,
  MicOff,
  RefreshCw,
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
import type {
  Hez2Action,
  Hez2ActionToast,
  Hez2Card,
  Hez2PlayerInfo,
  Hez2State,
  Hez2Suit,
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
import { useI18n } from '../../i18n/LanguageContext';
import {
  formatHez2ActionToast,
  getLocalizedHez2CartaSuitLabel,
  getLocalizedHez2PlaceBadge,
} from '../../i18n/i18n';
import { useGameFullscreen } from '../../hooks/useGameFullscreen';
import { GameFullscreenButton } from '../GameFullscreenIcon';
import { LocalSpeakingBars } from '../VoiceStatusBadge';
import { ThrowablePopover } from '../ThrowableArtwork';
import { CartaCard, preloadCartaSpriteSheet } from './CartaCard';
import { Hez2RulesModal } from './Hez2RulesModal';
import {
  INITIAL_WALLET_COINS,
  type ActiveMatchStake,
} from '../../game/coinsEngine';
import {
  resolveHez2PotSummary,
  resolveSeatAnchorForPlayer,
  type Hez2SeatAnchor,
} from './hez2CoinFx';
import {
  Hez2AnteCoinFlightOverlay,
  Hez2FullCardWishPicker,
  Hez2GoldCoinIcon,
  Hez2PodiumVictoryModal,
  Hez2RollingCounter,
  Hez2TablePotBadge,
  Hez2WinnerCoinShowerOverlay,
  Hez2WishedSuitMiniBadge,
} from './Hez2Overlays';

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
  walletCoins?: number;
}

const DISCARD_PEEK_ROTATIONS = [-6, 4.5, -2.5];

/** Subtle micro-weave felt grain texture (rendered at low opacity) */
const FELT_CLOTH_GRAIN_SVG =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.88' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='64' height='64' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E\")";

function GoldRailStud({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 14 14"
      aria-hidden="true"
      className={`pointer-events-none absolute w-2.5 h-2.5 sm:w-3 sm:h-3 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)] ${className}`}
      fill="none"
    >
      <path
        d="M7 1 L8.5 5.5 L13 7 L8.5 8.5 L7 13 L5.5 8.5 L1 7 L5.5 5.5 Z"
        fill="#F6D576"
        stroke="#8E5F14"
        strokeWidth="0.7"
      />
      <circle cx="7" cy="7" r="1.3" fill="#FFF8D8" />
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
  walletCoins = INITIAL_WALLET_COINS,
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

  // Coin Ante-In & Winner Payout FX states (strictly guarded once per matchId)
  const [anteFlightActive, setAnteFlightActive] = useState(false);
  const [potPopKey, setPotPopKey] = useState(0);
  const [potRollingFromZero, setPotRollingFromZero] = useState(false);
  const [winShowerActive, setWinShowerActive] = useState(false);
  const [victoryModalVisible, setVictoryModalVisible] = useState(false);
  const [balanceBeforeWin, setBalanceBeforeWin] = useState<number | null>(null);

  const rejectedShakeTimerRef = useRef<number | null>(null);
  const lastAudioSeqRef = useRef<number>(state.lastMove?.seq ?? 0);
  const lastToastSeqRef = useRef<number>(state.lastActionToast?.seq ?? 0);
  const victoryRecordedMatchRef = useRef<string>('');
  const anteTriggeredMatchRef = useRef<string>('');
  const payoutCelebratedMatchRef = useRef<string>('');
  const prevSuitRef = useRef<Hez2Suit>(state.activeSuit);
  const prevDeckLenRef = useRef<number>(state.deck.length);
  const prevMatchIdRef = useRef<string>(state.matchId);
  const lastKnownWalletRef = useRef<number>(walletCoins);

  useEffect(() => {
    if (!state.isRoundOver) {
      lastKnownWalletRef.current = walletCoins;
    }
  }, [walletCoins, state.isRoundOver]);

  useEffect(() => {
    return () => {
      if (rejectedShakeTimerRef.current !== null) {
        window.clearTimeout(rejectedShakeTimerRef.current);
      }
    };
  }, []);

  // Preload the 12×4 Moroccan Carta sprite sheet once on mount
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

  // Local player identity & clockwise opponent ordering
  const localPlayerId = useMemo(() => {
    const found = state.players.find((p) => p.seat === localSeat);
    return found ? found.id : makeHez2PlayerId(localSeat);
  }, [state.players, localSeat]);

  const localPlayer = useMemo(
    () => state.players.find((p) => p.id === localPlayerId) ?? state.players[0],
    [state.players, localPlayerId],
  );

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

  const arrangedOpponentIds = useMemo(
    () => arrangedOpponents.map((o) => o.id),
    [arrangedOpponents],
  );

  // NaN-proof synced Hez 2 Stake & Pot summary
  const potSummary = useMemo(
    () =>
      resolveHez2PotSummary(
        activeStake,
        state.matchId,
        state.players.map((p) => p.id),
        state.finishedOrder,
        state.isRoundOver,
      ),
    [activeStake, state.matchId, state.players, state.finishedOrder, state.isRoundOver],
  );

  const seatedAnchors = useMemo<Array<{ playerId: string; anchor: Hez2SeatAnchor }>>(
    () =>
      state.players.map((p) => ({
        playerId: p.id,
        anchor: resolveSeatAnchorForPlayer(p.id, localPlayerId, arrangedOpponentIds),
      })),
    [state.players, localPlayerId, arrangedOpponentIds],
  );

  // Trigger Match-Start Stake Ante-In animation & SFX once per matchId when staked
  useEffect(() => {
    if (!potSummary.isStaked || potSummary.potTotal <= 0 || state.isRoundOver) return;
    if (anteTriggeredMatchRef.current === state.matchId) return;
    anteTriggeredMatchRef.current = state.matchId;

    setAnteFlightActive(true);
    setPotRollingFromZero(true);
    hez2Audio.playStakeAnte(state.players.length);

    const popTimer = window.setTimeout(() => {
      setPotPopKey((k) => k + 1);
    }, 390);
    const endTimer = window.setTimeout(() => {
      setAnteFlightActive(false);
      setPotRollingFromZero(false);
    }, 1150);

    return () => {
      window.clearTimeout(popTimer);
      window.clearTimeout(endTimer);
    };
  }, [potSummary.isStaked, potSummary.potTotal, state.matchId, state.isRoundOver, state.players.length]);

  // Trigger Winner Coin Shower + Victory Modal cadence once per finished matchId
  useEffect(() => {
    if (!state.isRoundOver) {
      setWinShowerActive(false);
      setVictoryModalVisible(false);
      setBalanceBeforeWin(null);
      return;
    }
    if (payoutCelebratedMatchRef.current === state.matchId) {
      setVictoryModalVisible(true);
      return;
    }
    payoutCelebratedMatchRef.current = state.matchId;

    const localEarned = potSummary.payoutsByPlayerId[localPlayerId] ?? 0;
    if (potSummary.isStaked && localEarned > 0) {
      // Snapshot pre-win balance cleanly so the 850ms count-up rolls up even if walletCoins already updated
      const preWin =
        lastKnownWalletRef.current < walletCoins
          ? lastKnownWalletRef.current
          : Math.max(0, walletCoins - localEarned);
      setBalanceBeforeWin(preWin);
    }

    if (potSummary.isStaked && potSummary.potTotal > 0) {
      setWinShowerActive(true);
      hez2Audio.playCoinWinCascade();
      const modalTimer = window.setTimeout(() => {
        setVictoryModalVisible(true);
      }, 540);
      const showerEndTimer = window.setTimeout(() => {
        setWinShowerActive(false);
      }, 1750);
      return () => {
        window.clearTimeout(modalTimer);
        window.clearTimeout(showerEndTimer);
      };
    }

    hez2Audio.playRoundVictory();
    const modalTimer = window.setTimeout(() => {
      setVictoryModalVisible(true);
    }, 180);
    return () => window.clearTimeout(modalTimer);
  }, [
    state.isRoundOver,
    state.matchId,
    potSummary.isStaked,
    potSummary.potTotal,
    potSummary.payoutsByPlayerId,
    localPlayerId,
    walletCoins,
  ]);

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
      // Handled by the dedicated Winner Coin Cascade / Round Victory lifecycle effect
      return;
    }

    if (move.type === 'suit') {
      hez2Audio.playWishSelect();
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
        const stack = state.pendingDrawCount || 2;
        if (stack >= 3) {
          hez2Audio.playPenaltyStack(stack);
        } else {
          hez2Audio.playAttackPlusTwo(stack);
        }
      } else if (move.card.rank === 6) {
        const stack = state.pendingDrawCount || 1;
        if (stack >= 2) {
          hez2Audio.playPenaltyStack(stack);
        } else {
          hez2Audio.playAttackPlusOne(stack);
        }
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
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [state.lastActionToast]);

  // Record victory once per match when local player finishes 1st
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

  // Handle tapping a card in the local hand (zero-hint rule preserved: illegal card briefly shakes ~220ms)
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

  // Dynamic card overlap for local bottom hand so 4..12+ cards stay ergonomic on 360px–390px phones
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

  // Determine primary winner anchor & payout amount for the flying coin shower
  const winnerPlayerId = state.finishedOrder[0] ?? localPlayerId;
  const winnerAnchor = useMemo(
    () => resolveSeatAnchorForPlayer(winnerPlayerId, localPlayerId, arrangedOpponentIds),
    [winnerPlayerId, localPlayerId, arrangedOpponentIds],
  );
  const primaryWinEarned =
    potSummary.payoutsByPlayerId[localPlayerId] ||
    potSummary.payoutsByPlayerId[winnerPlayerId] ||
    0;

  // Compact floating Turn Indicator Banner copy
  const turnBannerText = useMemo(() => {
    if (state.isRoundOver) return t.hez2RoundOverTitle;
    if (isAwaitingMySuit) return t.hez2ChooseSuitHeader;
    if (state.awaitingSuitPlayerId) {
      const chooser = state.players.find((p) => p.id === state.awaitingSuitPlayerId);
      return `${chooser?.name ?? ''} · ${t.hez2ChoosingSuitWait}`;
    }
    if (isMyTurn) return t.hez2YourTurnShort;
    return t.hez2OtherTurnShort.replace('{name}', currentPlayer?.name ?? '');
  }, [
    state.isRoundOver,
    state.awaitingSuitPlayerId,
    state.players,
    isAwaitingMySuit,
    isMyTurn,
    currentPlayer,
    t,
  ]);

  // Render opponent seat (Avatar + Speaking green ring + Golden turn halo + Truncated name + Card count pill)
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
    const isSpeaking = Boolean(remoteSpeakingBySeat[opp.seat]);
    const isSide = position === 'left' || position === 'right';
    const visibleBacks = Math.min(oppHandCount, isSide ? 5 : 7);
    const hex = ROOM_SEAT_HEX[opp.color];
    const isSkippedNow = skippedPlayerId === opp.id;
    const initials = opp.name.trim().slice(0, 2).toUpperCase() || `P${opp.seat + 1}`;
    const oppPayout = state.isRoundOver ? (potSummary.payoutsByPlayerId[opp.id] ?? 0) : 0;

    return (
      <div
        key={opp.id}
        data-testid={`hez2-opponent-${opp.seat}`}
        className={`relative flex flex-col items-center gap-1 select-none ${
          isSide ? 'max-w-[98px] sm:max-w-[132px]' : 'max-w-[168px] sm:max-w-[224px]'
        }`}
      >
        {/* Floating +Coins reward above winning opponent seat */}
        <AnimatePresence>
          {oppPayout > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.82 }}
              animate={{ opacity: 1, y: -4, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 22 }}
              className="pointer-events-none absolute -top-6 z-20 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-b from-[#FCE181] to-[#D9A226] border border-[#FFF8D2] text-[#1A1305] text-[10.5px] font-black tabular-nums shadow-[0_6px_16px_rgba(229,181,59,0.5)] whitespace-nowrap"
            >
              <Hez2GoldCoinIcon className="w-3.5 h-3.5" />
              <span>+{oppPayout.toLocaleString()}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Opponent Frosted Obsidian-Gold Seat Pill (Click to Throw Reaction) */}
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
            data-testid={`hez2-pill-seat-${opp.seat}`}
            data-reaction-target={`seat-${opp.seat}`}
            aria-label={`${t.reactionTapToThrowAria} ${opp.name}`}
            onClick={(e) => {
              setThrowTarget({
                seat: opp.seat,
                name: opp.name,
                rect: e.currentTarget.getBoundingClientRect(),
              });
            }}
            className={`relative inline-flex items-center gap-1.5 ps-1 pe-2 py-0.5 sm:py-1 rounded-full bg-[#0B2221]/88 backdrop-blur-md border text-[11px] font-bold tracking-tight text-[#FAF7F2] shadow-[0_6px_16px_rgba(0,0,0,0.42)] transition-all cursor-pointer touch-manipulation ${
              isSkippedNow
                ? 'border-[#67B2F0] ring-2 ring-[#67B2F0]/75'
                : isTurn
                  ? 'border-[#F6D576] ring-2 ring-[#E5B53B]/75 shadow-[0_0_20px_rgba(229,181,59,0.42)] scale-[1.03]'
                  : 'border-[#E5B53B]/38 hover:border-[#F6D576]/80'
            }`}
          >
            {/* Avatar with speaking green ring + subtle golden rim */}
            <span
              style={{ backgroundColor: hex.dot }}
              className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full text-white text-[9.5px] sm:text-[10px] font-black flex items-center justify-center shrink-0 transition-shadow ${
                isSpeaking
                  ? 'ring-2 ring-[#22C55E] shadow-[0_0_10px_rgba(34,197,94,0.85)]'
                  : isTurn
                    ? 'ring-1.5 ring-[#FFE38E]'
                    : 'ring-1 ring-white/25'
              }`}
            >
              {initials}
            </span>

            <span className="max-w-[66px] sm:max-w-[96px] truncate font-bold text-[#FAF7F2]">
              {opp.name}
            </span>

            {finished ? (
              <span className="px-1.5 py-0.2 rounded-full bg-gradient-to-b from-[#FCE181] to-[#D9A226] text-[9.5px] font-black text-[#1B1304] whitespace-nowrap shrink-0">
                {getLocalizedHez2PlaceBadge(finishIdx + 1, lang)}
              </span>
            ) : (
              <span className="px-1.5 py-0.2 rounded-full bg-[#061818]/90 border border-[#E5B53B]/35 text-[10px] font-black text-[#F6D576] tabular-nums whitespace-nowrap shrink-0">
                {oppHandCount}
              </span>
            )}
          </button>
        </div>

        {/* Fanned Face-Down Carta Arc OR Gold Podium Medallion */}
        {finished ? (
          <div className="px-3 py-1 rounded-xl bg-gradient-to-b from-[#FCE181] to-[#D49A22] border border-[#FFF8D2] shadow-[0_6px_16px_rgba(0,0,0,0.45)] text-[11px] font-black text-[#1A1305]">
            {getLocalizedHez2PlaceBadge(finishIdx + 1, lang)}
          </div>
        ) : (
          <div
            className="relative flex items-center justify-center pt-0.5"
            style={{ height: isSide ? 42 : 46 }}
          >
            {Array.from({ length: visibleBacks }).map((_, idx) => {
              const mid = (visibleBacks - 1) / 2;
              const offset = idx - mid;
              const rot = offset * (isSide ? 5.5 : 5);
              const lift = Math.abs(offset) * 1.4;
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
                    className={isSide ? 'w-[28px] sm:w-[33px]' : 'w-[30px] sm:w-[36px]'}
                  />
                </div>
              );
            })}
            {oppHandCount > visibleBacks && (
              <span className="ms-1 px-1.5 py-0.5 rounded-full bg-[#071919]/92 border border-[#E5B53B]/45 text-[#F6D576] text-[9px] font-black tabular-nums">
                +{oppHandCount - visibleBacks}
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

  const localHex = ROOM_SEAT_HEX[localPlayer?.color ?? 'coral'];
  const localInitials =
    localPlayer?.name.trim().slice(0, 2).toUpperCase() || `P${localSeat + 1}`;
  const localEarned = state.isRoundOver
    ? (potSummary.payoutsByPlayerId[localPlayerId] ?? 0)
    : 0;

  return (
    <div
      data-testid="hez2-game-view"
      onPointerDown={() => hez2Audio.unlock()}
      className="relative h-[100dvh] w-full overflow-hidden flex flex-col justify-between select-none overscroll-none bg-[#051414] text-[#FAF7F2]"
      style={{
        backgroundImage:
          'radial-gradient(ellipse at 50% 0%, rgba(229,181,59,0.11) 0%, rgba(12,46,44,0.45) 45%, rgba(5,20,20,1) 100%)',
      }}
    >
      {/* ================================================================
          TOP RIAD ROYAL OBSIDIAN-GOLD HUD BAR
         ================================================================ */}
      <header
        data-testid="hez2-top-hud"
        className="pwa-safe-top relative z-30 shrink-0 w-full border-b border-[#E5B53B]/28 bg-[#071B1B]/90 backdrop-blur-md px-2 sm:px-4 py-1.5"
      >
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-1.5 sm:gap-2">
          {/* Left: Lobby Return Pill */}
          <button
            type="button"
            data-testid="hez2-back-lobby"
            onClick={isHostOrAi ? onReturnToRoomMenu : onRequestLeaveRoom}
            title={isHostOrAi ? t.backToRoomMenu : t.leaveRoom}
            className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0B2221]/85 hover:bg-[#113331] backdrop-blur-md border border-[#E5B53B]/40 text-xs font-bold tracking-tight text-[#FAF7F2] transition-colors cursor-pointer shrink-0 touch-manipulation"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#F6D576] shrink-0 rtl:rotate-180" />
            <span className="hidden xs:inline sm:inline">{t.lobbyShort}</span>
          </button>

          {/* Center: Sculpted Brand Pill + Live Wallet Coin Balance */}
          <div className="flex items-center justify-center gap-1.5 min-w-0">
            <div
              data-testid="hez2-brand-pill"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-[#0B2221]/85 backdrop-blur-md border border-[#E5B53B]/40 shadow-xs min-w-0"
            >
              <span className="hidden sm:inline font-extrabold tracking-tight text-xs sm:text-sm text-[#FAF7F2] whitespace-nowrap">
                Titrit<span className="text-[#F6D576]">Games</span>
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#E5B53B]/20 border border-[#E5B53B]/55 text-[10px] font-black tracking-tight text-[#FFE38E] whitespace-nowrap">
                {t.hez2ShortTitle}
              </span>
            </div>

            {/* Live Wallet Coin Counter Pill (rolls up on win!) */}
            <div
              data-testid="hez2-wallet-pill"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0B2221]/85 backdrop-blur-md border border-[#E5B53B]/45 text-[11px] sm:text-xs font-extrabold text-[#FFE38E] tabular-nums shadow-xs shrink-0"
            >
              <Hez2GoldCoinIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              {state.isRoundOver && balanceBeforeWin !== null && localEarned > 0 ? (
                <Hez2RollingCounter from={balanceBeforeWin} to={walletCoins} durationMs={850} />
              ) : (
                <span>{walletCoins.toLocaleString()}</span>
              )}
            </div>
          </div>

          {/* Right: Rules + Mic/Voice + Audio Settings + Fullscreen */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="hez2-rules-btn"
              onClick={() => setRulesOpen(true)}
              title={t.rulesShort}
              aria-label={t.rulesShort}
              className="min-h-[34px] inline-flex items-center justify-center gap-1 px-2 sm:px-2.5 py-1 rounded-full bg-[#0B2221]/85 hover:bg-[#113331] backdrop-blur-md border border-[#E5B53B]/40 text-xs font-bold tracking-tight text-[#FAF7F2] transition-colors cursor-pointer touch-manipulation"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#F6D576] shrink-0" />
              <span className="hidden md:inline">{t.rulesShort}</span>
            </button>

            <div className="inline-flex items-center gap-1 px-2 py-0.5 min-h-[34px] rounded-full bg-[#0B2221]/85 backdrop-blur-md border border-[#E5B53B]/40 text-[11px] font-bold text-[#FAF7F2]">
              {showDuoVoiceStatus && (
                <>
                  {isVoiceBlocked ? (
                    <button
                      type="button"
                      onClick={onRetryVoiceCall}
                      className="inline-flex items-center gap-1 text-[#FCA5A5] hover:underline cursor-pointer"
                    >
                      <span>{voiceDot}</span>
                      <span className="hidden sm:inline">{voiceShortText}</span>
                      <RefreshCw className="w-3 h-3" />
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[#86EFAC]">
                      <span>{voiceDot}</span>
                      <span className="hidden md:inline">{voiceShortText}</span>
                    </span>
                  )}
                  <span className="text-[#E5B53B]/35">·</span>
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
                    ? 'bg-[#EF4444]/20 text-[#FCA5A5]'
                    : localAudioLevel > 0.12
                      ? 'bg-[#22C55E]/20 text-[#86EFAC] ring-2 ring-[#22C55E]/45'
                      : 'text-[#FAF7F2] hover:bg-white/10'
                }`}
              >
                {micMuted ? (
                  <MicOff className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Mic className="w-3.5 h-3.5 text-[#4ADE80] shrink-0" />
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
      </header>

      {/* ================================================================
          MAIN LUXURY RIAD ROYAL CARD TABLE (Carved Walnut + Emerald Felt)
         ================================================================ */}
      <main
        dir="ltr"
        className="relative z-10 flex-1 min-h-0 w-full max-w-6xl mx-auto px-2 sm:px-5 pt-2 pb-1 flex flex-col justify-between gap-1.5 sm:gap-2"
      >
        {/* Dark Carved Walnut & Brushed 24K Gold Beveled Frame */}
        <div
          data-testid="hez2-card-table"
          className="relative flex-1 min-h-0 rounded-[28px] sm:rounded-[42px] p-2 sm:p-3.5 bg-gradient-to-b from-[#452B1A] via-[#2B190E] to-[#1A0E08] border border-[#E5B53B]/45 shadow-[0_24px_56px_rgba(0,0,0,0.62),inset_0_1px_1px_rgba(246,213,118,0.34),inset_0_-3px_8px_rgba(0,0,0,0.6)] flex flex-col"
        >
          {/* Subtle inner brushed-gold filigree bevel */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[2px] rounded-[26px] sm:rounded-[40px] border border-[#E5B53B]/25"
          />

          {/* 8 Inlaid Brushed-Gold 4-Point Rail Studs */}
          <GoldRailStud className="top-[2px] sm:top-[4px] left-1/2 -translate-x-1/2" />
          <GoldRailStud className="bottom-[2px] sm:bottom-[4px] left-1/2 -translate-x-1/2" />
          <GoldRailStud className="left-[2px] sm:left-[4px] top-1/2 -translate-y-1/2" />
          <GoldRailStud className="right-[2px] sm:right-[4px] top-1/2 -translate-y-1/2" />
          <GoldRailStud className="top-[2px] sm:top-[4px] left-[22%]" />
          <GoldRailStud className="top-[2px] sm:top-[4px] right-[22%]" />
          <GoldRailStud className="bottom-[2px] sm:bottom-[4px] left-[22%]" />
          <GoldRailStud className="bottom-[2px] sm:bottom-[4px] right-[22%]" />

          {/* Deep Royal Emerald Velvet Felt */}
          <div
            className="relative flex-1 min-h-0 rounded-[20px] sm:rounded-[32px] overflow-hidden border border-[#E5B53B]/45 shadow-[inset_0_0_60px_rgba(0,0,0,0.55)] flex flex-col justify-between p-2 sm:p-4"
            style={{
              background:
                'radial-gradient(ellipse at 50% 45%, #164E49 0%, #0C2E2C 56%, #061818 100%)',
            }}
          >
            {/* Subtle fine felt cloth grain */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-[0.045] mix-blend-overlay"
              style={{ backgroundImage: FELT_CLOTH_GRAIN_SVG }}
            />

            {/* Delicate Gold Stitched Felt Frame */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-2 sm:inset-3.5 rounded-[14px] sm:rounded-[24px] border border-dashed border-[#E5B53B]/22"
            />

            {/* Low-opacity Moroccan 8-Point Zellige Star Watermark centered beneath piles */}
            <svg
              viewBox="0 0 220 220"
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 sm:w-72 sm:h-72 opacity-[0.06] text-[#F6D576]"
              fill="none"
            >
              <g transform="translate(110, 110)">
                <circle r="86" stroke="currentColor" strokeWidth="1.4" />
                <circle r="66" stroke="currentColor" strokeWidth="1" strokeDasharray="4 4" />
                <rect x="-52" y="-52" width="104" height="104" stroke="currentColor" strokeWidth="1.6" />
                <rect
                  x="-52"
                  y="-52"
                  width="104"
                  height="104"
                  transform="rotate(45)"
                  stroke="currentColor"
                  strokeWidth="1.6"
                />
                <rect x="-28" y="-28" width="56" height="56" stroke="currentColor" strokeWidth="1.2" />
                <rect
                  x="-28"
                  y="-28"
                  width="56"
                  height="56"
                  transform="rotate(45)"
                  stroke="currentColor"
                  strokeWidth="1.2"
                />
              </g>
            </svg>

            {/* GPU-Composited Match-Start Stake Ante-In & Winner Coin Shower Overlays */}
            <Hez2AnteCoinFlightOverlay
              active={anteFlightActive}
              seats={seatedAnchors}
              potTotal={potSummary.potTotal}
              t={t}
            />
            <Hez2WinnerCoinShowerOverlay
              active={winShowerActive}
              winnerAnchor={winnerAnchor}
              earnedAmount={primaryWinEarned}
            />

            {/* TOP OPPONENT ZONE */}
            <div className="relative z-10 flex flex-col items-center w-full gap-1 min-h-[60px] sm:min-h-[76px]">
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
                  {/* Mobile Portrait (< sm): Left & Right opponents sit cleanly in upper arc */}
                  <div className="w-full flex sm:hidden items-start justify-between px-0.5 pt-0.5 gap-2">
                    {renderOpponentSeat(arrangedOpponents[0], 'top-left')}
                    {renderOpponentSeat(arrangedOpponents[2], 'top-right')}
                  </div>
                </>
              )}
            </div>

            {/* MIDDLE ROW: Desktop Left Opponent (4P) + CENTER PLAY ZONE + Desktop Right Opponent (4P) */}
            <div className="relative z-10 flex-1 min-h-0 flex items-center justify-between gap-1 sm:gap-3 px-0.5 sm:px-2">
              {/* Left Opponent in 4-Player Mode (Tablet / Desktop) */}
              <div className="hidden sm:flex shrink-0 items-center justify-start">
                {arrangedOpponents.length >= 3 && renderOpponentSeat(arrangedOpponents[0], 'left')}
              </div>

              {/* CENTER PLAY ZONE: Pot Badge + Action Toast + Draw Pile (+ Penalty Pill) + Discard Pile + Wished Suit Mini-Card */}
              <div className="relative flex-1 flex flex-col items-center justify-center gap-2 sm:gap-3">
                {/* Sculpted 24K Table Pot Badge & Non-Blocking Action Toast */}
                <div className="min-h-[28px] flex flex-wrap items-center justify-center gap-2">
                  <Hez2TablePotBadge
                    potSummary={potSummary}
                    potPopKey={potPopKey}
                    rollingFromZero={potRollingFromZero}
                    t={t}
                  />
                  <AnimatePresence mode="wait">
                    {activeToast && (
                      <motion.div
                        key={activeToast.seq}
                        data-testid="hez2-action-toast"
                        dir={t.dir}
                        initial={{ opacity: 0, y: 6, scale: 0.92 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.94 }}
                        transition={{ duration: 0.18 }}
                        className="px-3 py-1 rounded-full bg-[#0B2221]/90 backdrop-blur-md border border-[#E5B53B]/45 shadow-[0_8px_20px_rgba(0,0,0,0.42)] text-[11px] sm:text-xs font-bold tracking-tight text-[#FAF7F2] whitespace-nowrap"
                      >
                        {formatHez2ActionToast(activeToast, lang)}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* CENTER CARD ROW: (Draw Pile + Penalty Pill + Discard Pile) + Wished Suit Mini-Card */}
                <div className="relative flex flex-col sm:flex-row items-center justify-center gap-2.5 sm:gap-6">
                  <div className="relative flex items-center justify-center gap-4 sm:gap-7">
                    {/* 3D STACKED DRAW PILE (Strictly Neutral — Zero Hints) */}
                    <div className="relative flex flex-col items-center">
                      <button
                        type="button"
                        data-testid="hez2-draw-pile"
                        disabled={!isMyTurn}
                        onClick={() => dispatchLocalAction({ type: 'DRAW_CARD' })}
                        aria-label={t.hez2DrawAction}
                        className={`group relative transition-transform duration-200 touch-manipulation ${
                          isMyTurn
                            ? 'cursor-pointer hover:-translate-y-1 active:translate-y-0.5'
                            : 'cursor-default'
                        }`}
                      >
                        {/* Physical 3D stacked ivory card-edge thickness layers */}
                        {state.deck.length > 10 && (
                          <div className="absolute inset-0 translate-x-[5px] translate-y-[6px] rounded-[10px] bg-[#C6B89C] border border-[#9E8F73] shadow-[0_12px_24px_rgba(0,0,0,0.48)]" />
                        )}
                        {state.deck.length > 5 && (
                          <div className="absolute inset-0 translate-x-[3.2px] translate-y-[4px] rounded-[10px] bg-[#E2D6C0] border border-[#B9AA8F]" />
                        )}
                        {state.deck.length > 1 && (
                          <div className="absolute inset-0 translate-x-[1.6px] translate-y-[2px] rounded-[10px] bg-[#F4ECE0] border border-[#D4C7B0]" />
                        )}

                        <div className="relative">
                          <CartaCard faceDown className="w-[62px] sm:w-[82px]" />
                        </div>

                        {/* Remaining Deck Count Pill */}
                        <span
                          data-testid="hez2-deck-count"
                          className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-[#0B2221]/95 border border-[#E5B53B]/60 text-[10px] font-black text-[#FFE38E] tabular-nums shadow-md whitespace-nowrap"
                        >
                          {state.deck.length}
                        </span>
                      </button>

                      {/* VIVID PULSING CORAL-GOLD ACTIVE PENALTY PILL RIGHT BESIDE DRAW PILE */}
                      <AnimatePresence>
                        {state.pendingDrawCount > 0 && state.pendingAttackRank !== null && (
                          <motion.div
                            key={`atk-${state.pendingAttackRank}-${state.pendingDrawCount}`}
                            data-testid="hez2-attack-badge"
                            initial={{ scale: 0.55, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.6, opacity: 0 }}
                            transition={{ type: 'spring', stiffness: 430, damping: 20 }}
                            className={`hez2-penalty-pulse absolute -top-3.5 -right-4 sm:-right-5 z-30 px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full border-2 border-[#FFF8D8] shadow-[0_8px_22px_rgba(220,56,42,0.58)] flex items-center gap-1 ${
                              state.pendingAttackRank === 7
                                ? 'bg-gradient-to-b from-[#FF6E5A] via-[#E53E2F] to-[#B92216] text-white'
                                : 'bg-gradient-to-b from-[#FCE181] via-[#E5B53B] to-[#C28612] text-[#1C1405]'
                            }`}
                          >
                            <span className="text-xs sm:text-sm font-black tracking-tight tabular-nums">
                              +{state.pendingDrawCount}
                            </span>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {/* ORGANIC ANGLED FACE-UP DISCARD PILE */}
                    <div
                      data-testid="hez2-discard-pile"
                      className="relative w-[64px] sm:w-[84px] aspect-[2/3.25] flex items-center justify-center"
                    >
                      {/* 2–3 prior discarded cards peeking underneath (-6°, +4.5°, -2.5°) */}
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
                            className="w-[62px] sm:w-[82px]"
                          />
                        </div>
                      ))}

                      {/* Current Top Face-Up Card with soft drop shadow & smooth 240ms landing */}
                      <AnimatePresence mode="popLayout">
                        {topDiscard && (
                          <motion.div
                            key={`${topDiscard.id}-${state.discardPile.length}`}
                            data-testid="hez2-top-discard-card"
                            data-card-id={topDiscard.id}
                            initial={{ opacity: 0, y: 32, scale: 0.86, rotate: -7 }}
                            animate={{ opacity: 1, y: 0, scale: 1, rotate: 1.5 }}
                            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                            className="relative z-10 drop-shadow-[0_14px_24px_rgba(0,0,0,0.48)]"
                          >
                            <CartaCard card={topDiscard} className="w-[62px] sm:w-[82px]" />
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>

                  {/* SINGLE ACTIVE WISHED SUIT MINI-CARD BADGE (Beside discard on desktop/tablet, cleanly below on mobile) */}
                  <Hez2WishedSuitMiniBadge
                    activeSuit={state.activeSuit}
                    suitPulseKey={suitPulseKey}
                    lang={lang}
                    t={t}
                  />
                </div>
              </div>

              {/* Right Opponent in 4-Player Mode (Tablet / Desktop) */}
              <div className="hidden sm:flex shrink-0 items-center justify-end">
                {arrangedOpponents.length >= 3 && renderOpponentSeat(arrangedOpponents[2], 'right')}
              </div>
            </div>

            {/* BOTTOM FELT BAR: Centered Local Player Seat Chip + Compact Floating Turn Indicator Banner (clear of chat head) */}
            <div className="relative z-10 flex flex-wrap items-center justify-center gap-2 pt-1 px-2">
              {/* Local Player Seat Pill (Avatar + Speaking Ring + Golden Turn Halo + Card Count) */}
              <div
                data-testid={`hez2-pill-seat-${localSeat}`}
                data-reaction-target={`seat-${localSeat}`}
                className={`relative inline-flex items-center gap-1.5 ps-1 pe-2.5 py-0.5 rounded-full bg-[#0B2221]/88 backdrop-blur-md border text-[11px] font-bold tracking-tight text-[#FAF7F2] shadow-sm transition-all ${
                  isMyTurn || isAwaitingMySuit
                    ? 'border-[#F6D576] ring-2 ring-[#E5B53B]/70 shadow-[0_0_16px_rgba(229,181,59,0.35)]'
                    : 'border-[#E5B53B]/35'
                }`}
              >
                <span
                  style={{ backgroundColor: localHex.dot }}
                  className={`w-5 h-5 rounded-full text-white text-[9.5px] font-black flex items-center justify-center shrink-0 ${
                    localSpeaking
                      ? 'ring-2 ring-[#22C55E] shadow-[0_0_10px_rgba(34,197,94,0.85)]'
                      : 'ring-1 ring-white/25'
                  }`}
                >
                  {localInitials}
                </span>
                <span className="max-w-[76px] sm:max-w-[96px] truncate">
                  {localPlayer?.name ?? t.youTag}
                </span>
                {isLocalFinished ? (
                  <span className="px-1.5 py-0.2 rounded-full bg-gradient-to-b from-[#FCE181] to-[#D9A226] text-[9.5px] font-black text-[#1A1305]">
                    {getLocalizedHez2PlaceBadge(localFinishIdx + 1, lang)}
                  </span>
                ) : (
                  <span className="px-1.5 py-0.2 rounded-full bg-[#061818]/90 border border-[#E5B53B]/35 text-[10px] font-black text-[#F6D576] tabular-nums">
                    {localHand.length}
                  </span>
                )}
              </div>

              {/* Compact Floating Turn Indicator Banner (Glowing Gold for Your Turn / Calm Ivory for Opponent) */}
              <div
                data-testid="hez2-turn-banner"
                dir={t.dir}
                className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1 rounded-full text-[11px] sm:text-xs font-bold tracking-tight backdrop-blur-md border transition-all ${
                  isMyTurn || isAwaitingMySuit
                    ? 'bg-gradient-to-r from-[#2D220A]/95 via-[#3B2B0D]/95 to-[#2D220A]/95 text-[#FFE38E] border-[#F6D576]/85 shadow-[0_0_20px_rgba(229,181,59,0.34)]'
                    : 'bg-[#0B2221]/85 text-[#FAF7F2]/92 border-[#E5B53B]/35'
                }`}
              >
                {(isMyTurn || isAwaitingMySuit) && (
                  <span className="w-2 h-2 rounded-full bg-[#F6D576] animate-pulse shrink-0 shadow-[0_0_8px_#F6D576]" />
                )}
                <span className="truncate max-w-[180px] sm:max-w-[300px]">{turnBannerText}</span>
              </div>
            </div>
          </div>
        </div>

        {/* ================================================================
            LOCAL PLAYER BOTTOM HAND FAN (Zero-Hint, Clear of Floating Chat Head)
           ================================================================ */}
        <section
          aria-label={t.hez2YourHandAria}
          className="pwa-safe-bottom relative z-20 shrink-0 w-full ps-3 pe-16 sm:px-20 pt-2 pb-1.5 flex items-end justify-center min-h-[118px] sm:min-h-[148px]"
        >
          {isLocalFinished && !state.isRoundOver ? (
            <div
              data-testid="hez2-local-finished-banner"
              dir={t.dir}
              className="mb-3 px-4 py-2.5 rounded-2xl bg-[#0B2221]/92 backdrop-blur-md border border-[#E5B53B]/65 shadow-[0_10px_28px_rgba(0,0,0,0.45)] flex items-center gap-2.5 text-xs sm:text-sm font-extrabold text-[#FFE38E]"
            >
              <Trophy className="w-4 h-4 text-[#F6D576] shrink-0" />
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
                const angle = Math.max(
                  -10,
                  Math.min(10, offset * (localHand.length > 7 ? 2.0 : 3.1)),
                );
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
                    whileHover={
                      isMyTurn ? { y: archDrop - 12, scale: 1.04, zIndex: 40 } : undefined
                    }
                    whileTap={isMyTurn ? { y: archDrop - 6, scale: 0.98, zIndex: 40 } : undefined}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    aria-label={`${card.rank} ${getLocalizedHez2CartaSuitLabel(card.suit, lang)}`}
                    className={`relative rounded-[11px] opacity-100 focus:outline-none touch-manipulation ${
                      isMyTurn ? 'cursor-pointer' : 'cursor-default'
                    }`}
                  >
                    <motion.div
                      animate={{ x: shakeKeyframes }}
                      transition={{ duration: 0.22, ease: 'easeInOut' }}
                    >
                      <CartaCard card={card} className="w-[66px] sm:w-[86px]" />
                    </motion.div>
                  </motion.button>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* ================================================================
          FULL-CARD MOROCCAN CARTA WISH PICKER (Card 11 — Dheb/Hrawa/Syoufa/Koubass)
         ================================================================ */}
      <Hez2FullCardWishPicker
        open={isAwaitingMySuit}
        lang={lang}
        t={t}
        onSelectSuit={(suit: Hez2Suit) => {
          dispatchLocalAction({ type: 'CHOOSE_SUIT', suit });
        }}
      />

      {/* ================================================================
          LUXURY RIAD ROYAL PODIUM & COIN PAYOUT MODAL (Round Over)
         ================================================================ */}
      <Hez2PodiumVictoryModal
        open={victoryModalVisible && state.isRoundOver}
        players={state.players}
        finishedOrder={state.finishedOrder}
        localPlayerId={localPlayerId}
        potSummary={potSummary}
        walletCoins={walletCoins}
        balanceBeforeWin={balanceBeforeWin}
        isHostOrAi={isHostOrAi}
        lang={lang}
        t={t}
        onRematch={() => dispatchLocalAction({ type: 'REMATCH' })}
        onReturnToRoomMenu={onReturnToRoomMenu}
        onRequestLeaveRoom={onRequestLeaveRoom}
      />

      {/* Quick Rules Modal */}
      <Hez2RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />

      {/* Opponent Throwable Popover */}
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
