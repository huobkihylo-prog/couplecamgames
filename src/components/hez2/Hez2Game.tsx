import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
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
import { createActionTapGuard } from '../../utils/mobileRuntime';
import type {
  Hez2Action,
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
  canTapHez2HandCard,
  computeHandOverflowState,
  isHez2WishSuitActive,
  shouldShowHez2PotPill,
  type HandScrollOverflowState,
} from './hez2TableLayout';
import {
  Hez2AnteCoinFlightOverlay,
  Hez2FullCardWishPicker,
  Hez2GoldCoinIcon,
  Hez2PodiumVictoryModal,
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

/** Crisp mini Moroccan card-back icon paired with opponent exact card count (`×4`) */
function MiniCardBackIcon() {
  return (
    <svg
      viewBox="0 0 14 20"
      aria-hidden="true"
      className="w-3 h-[17px] shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]"
      fill="none"
    >
      <rect x="0.6" y="0.6" width="12.8" height="18.8" rx="2.2" fill="#F4F1EA" stroke="#E5B53B" strokeWidth="0.8" />
      <rect x="2.1" y="2.1" width="9.8" height="15.8" rx="1.2" fill="#2E6470" />
      <path d="M7 5.6 L9.3 10 L7 14.4 L4.7 10 Z" fill="#F6D576" />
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

  // Smart horizontal-scroll hand overflow detection
  const handScrollRef = useRef<HTMLDivElement | null>(null);
  const [handOverflow, setHandOverflow] = useState<HandScrollOverflowState>({
    isOverflowing: false,
    canScrollLeft: false,
    canScrollRight: false,
  });

  // Coin Ante-In & Winner Payout FX states (strictly guarded once per matchId)
  const [anteFlightActive, setAnteFlightActive] = useState(false);
  const [potPopKey, setPotPopKey] = useState(0);
  const [potRollingFromZero, setPotRollingFromZero] = useState(false);
  const [winShowerActive, setWinShowerActive] = useState(false);
  const [victoryModalVisible, setVictoryModalVisible] = useState(false);
  const [balanceBeforeWin, setBalanceBeforeWin] = useState<number | null>(null);

  const rejectedShakeTimerRef = useRef<number | null>(null);
  const lastAudioSeqRef = useRef<number>(state.lastMove?.seq ?? 0);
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

  const actionTapGuardRef = useRef(createActionTapGuard(260));

  // Dispatch local player's action (authoritative or sent to host)
  const dispatchLocalAction = useCallback(
    (action: Hez2Action) => {
      if (
        action.type === 'PLAY_CARD' ||
        action.type === 'DRAW_CARD' ||
        action.type === 'CHOOSE_SUIT'
      ) {
        if (!actionTapGuardRef.current.allow(action.type)) return;
      }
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
  const showWishSuitBadge = isHez2WishSuitActive(state);
  const showPotPill = shouldShowHez2PotPill(potSummary);

  const topDiscard = getTopDiscardCard(state);
  const peekDiscards = useMemo(() => {
    if (state.discardPile.length <= 1) return [];
    const start = Math.max(0, state.discardPile.length - 4);
    return state.discardPile.slice(start, state.discardPile.length - 1);
  }, [state.discardPile]);

  // Observe hand strip width, scroll position, and mouse wheel (converts vertical wheel -> horizontal scroll when overflowing)
  const syncHandOverflow = useCallback(() => {
    const el = handScrollRef.current;
    if (!el) return;
    const next = computeHandOverflowState({
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
      scrollLeft: el.scrollLeft,
    });
    setHandOverflow((prev) =>
      prev.isOverflowing === next.isOverflowing &&
      prev.canScrollLeft === next.canScrollLeft &&
      prev.canScrollRight === next.canScrollRight
        ? prev
        : next,
    );
  }, []);

  useEffect(() => {
    const el = handScrollRef.current;
    if (!el) return;

    syncHandOverflow();
    const rafId = window.requestAnimationFrame(syncHandOverflow);

    const handleScroll = () => syncHandOverflow();
    const handleWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth + 2) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
        syncHandOverflow();
      }
    };

    el.addEventListener('scroll', handleScroll, { passive: true });
    el.addEventListener('wheel', handleWheel, { passive: false });

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(syncHandOverflow);
      ro.observe(el);
      if (el.firstElementChild) {
        ro.observe(el.firstElementChild);
      }
    } else {
      window.addEventListener('resize', syncHandOverflow);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      el.removeEventListener('scroll', handleScroll);
      el.removeEventListener('wheel', handleWheel);
      ro?.disconnect();
      window.removeEventListener('resize', syncHandOverflow);
    };
  }, [localHand.length, isLocalFinished, syncHandOverflow]);

  // Handle tapping a card in the local hand (zero-hint rule preserved + strategy-safe ignore while Wish Picker is open)
  const handleHandCardTap = useCallback(
    (card: Hez2Card) => {
      if (!canTapHez2HandCard({ isMyTurn, isAwaitingMySuit })) return;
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
    [isMyTurn, isAwaitingMySuit, localPlayerId, dispatchLocalAction],
  );

  const isVoiceBlocked = connectionMode !== 'solo' && voiceStatus === 'blocked-failed';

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

  // Compact essentials-only opponent seat: Avatar (speaking ring + turn glow) + short Name + Mini Card-Back ×N
  const renderOpponentSeat = (opp: Hez2PlayerInfo) => {
    const oppHandCount = state.hands[opp.id]?.length ?? 0;
    const finishIdx = state.finishedOrder.indexOf(opp.id);
    const finished = finishIdx >= 0;
    const isTurn =
      !state.isRoundOver &&
      (state.awaitingSuitPlayerId === opp.id ||
        (state.awaitingSuitPlayerId === null && currentPlayer?.id === opp.id));
    const isSpeaking = Boolean(remoteSpeakingBySeat[opp.seat]);
    const hex = ROOM_SEAT_HEX[opp.color];
    const isSkippedNow = skippedPlayerId === opp.id;
    const initials = opp.name.trim().slice(0, 2).toUpperCase() || `P${opp.seat + 1}`;
    const oppPayout = state.isRoundOver ? (potSummary.payoutsByPlayerId[opp.id] ?? 0) : 0;

    return (
      <div
        key={opp.id}
        data-testid={`hez2-opponent-${opp.seat}`}
        className="relative flex flex-col items-center select-none shrink-0"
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
            className={`relative inline-flex items-center gap-1.5 ps-1 pe-2 py-1 rounded-full bg-[#051B14]/86 backdrop-blur-md border text-[11px] sm:text-xs font-bold tracking-tight text-[#FAF7F2] shadow-[0_8px_20px_rgba(0,0,0,0.42)] transition-all cursor-pointer touch-manipulation ${
              isSkippedNow
                ? 'border-[#67B2F0] ring-2 ring-[#67B2F0]/75'
                : isTurn
                  ? 'border-[#F6D576] ring-2 ring-[#E5B53B]/75 shadow-[0_0_22px_rgba(229,181,59,0.44)]'
                  : 'border-[#E5B53B]/32 hover:border-[#F6D576]/75'
            }`}
          >
            {/* Avatar with live voice-speaking emerald ring + subtle gold glow on active turn */}
            <span
              style={{ backgroundColor: hex.dot }}
              className={`w-6 h-6 sm:w-7 sm:h-7 rounded-full text-white text-[10px] sm:text-[11px] font-black flex items-center justify-center shrink-0 transition-shadow ${
                isSpeaking
                  ? 'ring-2 ring-[#22C55E] shadow-[0_0_12px_rgba(34,197,94,0.9)]'
                  : isTurn
                    ? 'ring-2 ring-[#FFE38E] shadow-[0_0_10px_rgba(229,181,59,0.65)]'
                    : 'ring-1 ring-white/25'
              }`}
            >
              {initials}
            </span>

            <span className="max-w-[84px] truncate font-bold text-[#FAF7F2]">
              {opp.name}
            </span>

            {finished ? (
              <span className="px-1.5 py-0.5 rounded-full bg-gradient-to-b from-[#FCE181] to-[#D9A226] text-[9.5px] font-black text-[#1B1304] whitespace-nowrap shrink-0">
                {getLocalizedHez2PlaceBadge(finishIdx + 1, lang)}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 ps-1 text-[11px] font-black text-[#F6D576] tabular-nums whitespace-nowrap shrink-0">
                <MiniCardBackIcon />
                <span>×{oppHandCount}</span>
              </span>
            )}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      data-testid="hez2-game-view"
      onPointerDown={() => hez2Audio.unlock()}
      className="relative h-[100dvh] w-full overflow-hidden flex flex-col justify-between select-none overscroll-none bg-[#040B09] text-[#FAF7F2]"
      style={{
        backgroundImage:
          'radial-gradient(ellipse at 50% 34%, rgba(19,78,60,0.28) 0%, rgba(5,16,12,0.95) 56%, #030806 100%)',
      }}
    >
      {/* ================================================================
          VERTICAL FRAMED RIAD ROYAL TABLETOP
          (Mobile: Full-Bleed Vertical | Desktop: Centered max-w-[920px] Luxury Frame)
         ================================================================ */}
      <div className="relative flex-1 min-h-0 w-full md:max-w-[920px] md:mx-auto md:py-3 md:px-4 flex flex-col">
        {/* Beveled Dark Walnut Wood Outer Rail */}
        <div
          data-testid="hez2-card-table"
          className="relative flex-1 min-h-0 p-[6px] sm:p-[8px] md:rounded-[30px] bg-gradient-to-b from-[#4A301D] via-[#2B1A0F] to-[#170D07] shadow-[0_28px_70px_rgba(0,0,0,0.78),inset_0_1px_1px_rgba(246,213,118,0.28)] flex flex-col"
        >
          {/* Deep Emerald Velvet Felt + Brushed 24K Gold Inner Trim */}
          <div
            dir="ltr"
            className="relative flex-1 min-h-0 rounded-[24px] overflow-hidden ring-1 ring-[#E5B53B]/75 shadow-[inset_0_0_50px_rgba(0,0,0,0.6)] flex flex-col justify-between"
            style={{
              background:
                'radial-gradient(ellipse at 50% 42%, #134E3C 0%, #0A2E24 58%, #041812 100%)',
            }}
          >
            {/* Overhead warm studio lighting sheen along the top bevel */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#FFE699]/[0.1] via-white/[0.025] to-transparent"
            />

            {/* Subtle fine felt cloth grain */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-[0.04] mix-blend-overlay"
              style={{ backgroundImage: FELT_CLOTH_GRAIN_SVG }}
            />

            {/* Ultra-subtle (opacity 0.07) Moroccan 8-Point Star Watermark centered behind piles */}
            <svg
              viewBox="0 0 220 220"
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-[47%] -translate-x-1/2 -translate-y-1/2 w-52 h-52 sm:w-72 sm:h-72 opacity-[0.07] text-[#F6D576]"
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

            {/* ================================================================
                TOP ZONE: Minimal Corner Controls + Pot Pill (Staked Only) + Opponents
               ================================================================ */}
            <div
              data-testid="hez2-top-hud"
              className="pwa-safe-top relative z-20 shrink-0 w-full px-2.5 sm:px-4 pt-2 sm:pt-3 flex flex-col items-center gap-2"
            >
              {/* Slim Top Corner Row (Exit + Rules | Optional Pot Pill | Mic + Audio + Fullscreen) */}
              <div className="w-full flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    data-testid="hez2-back-lobby"
                    onClick={isHostOrAi ? onReturnToRoomMenu : onRequestLeaveRoom}
                    title={isHostOrAi ? t.backToRoomMenu : t.leaveRoom}
                    aria-label={isHostOrAi ? t.backToRoomMenu : t.leaveRoom}
                    className="w-8 h-8 sm:w-9 sm:h-9 inline-flex items-center justify-center rounded-full bg-[#051B14]/72 hover:bg-[#0B3226]/90 backdrop-blur-md border border-[#E5B53B]/35 text-[#F6D576] transition-colors cursor-pointer touch-manipulation"
                  >
                    <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
                  </button>

                  <button
                    type="button"
                    data-testid="hez2-rules-btn"
                    onClick={() => setRulesOpen(true)}
                    title={t.rulesShort}
                    aria-label={t.rulesShort}
                    className="w-8 h-8 sm:w-9 sm:h-9 inline-flex items-center justify-center rounded-full bg-[#051B14]/72 hover:bg-[#0B3226]/90 backdrop-blur-md border border-[#E5B53B]/35 text-[#F6D576] transition-colors cursor-pointer touch-manipulation"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Single Glowing Gold Pot Pill — strictly hidden on Free matches */}
                <div className="flex-1 flex items-center justify-center min-w-0">
                  {showPotPill && (
                    <Hez2TablePotBadge
                      potSummary={potSummary}
                      potPopKey={potPopKey}
                      rollingFromZero={potRollingFromZero}
                      t={t}
                    />
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isVoiceBlocked && (
                    <button
                      type="button"
                      onClick={onRetryVoiceCall}
                      title={t.voiceStatusRetryShort}
                      aria-label={t.voiceStatusRetryShort}
                      className="w-8 h-8 sm:w-9 sm:h-9 inline-flex items-center justify-center rounded-full bg-[#3A1414]/80 border border-[#FCA5A5]/50 text-[#FCA5A5] cursor-pointer touch-manipulation"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="hez2-mic-btn"
                    onClick={onToggleMic}
                    title={micMuted ? t.micMuted : t.micActive}
                    aria-label={micMuted ? t.micMuted : t.micActive}
                    aria-pressed={micMuted}
                    className={`min-h-[32px] sm:min-h-[36px] inline-flex items-center gap-1 px-2 rounded-full backdrop-blur-md border transition-all cursor-pointer touch-manipulation ${
                      micMuted
                        ? 'bg-[#3A1414]/75 border-[#EF4444]/50 text-[#FCA5A5]'
                        : localSpeaking || localAudioLevel > 0.12
                          ? 'bg-[#093221]/88 border-[#22C55E]/75 text-[#86EFAC] ring-2 ring-[#22C55E]/40'
                          : 'bg-[#051B14]/72 border-[#E5B53B]/35 text-[#FAF7F2] hover:bg-[#0B3226]/90'
                    }`}
                  >
                    {micMuted ? (
                      <MicOff className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Mic className="w-3.5 h-3.5 text-[#4ADE80] shrink-0" />
                    )}
                    <LocalSpeakingBars level={localAudioLevel} muted={micMuted} hasMic={hasLocalMic} />
                  </button>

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

              {/* Compact Opponent Seats (Cleanly clear of corner buttons) */}
              <div className="w-full flex flex-wrap items-center justify-center gap-2 sm:gap-4 px-1">
                {arrangedOpponents.length === 1 && renderOpponentSeat(arrangedOpponents[0])}
                {arrangedOpponents.length === 2 && (
                  <>
                    {renderOpponentSeat(arrangedOpponents[0])}
                    {renderOpponentSeat(arrangedOpponents[1])}
                  </>
                )}
                {arrangedOpponents.length >= 3 && (
                  <>
                    {renderOpponentSeat(arrangedOpponents[1])}
                    <div className="w-full flex sm:hidden items-center justify-between px-1 gap-2">
                      {renderOpponentSeat(arrangedOpponents[0])}
                      {renderOpponentSeat(arrangedOpponents[2])}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* ================================================================
                CENTER PLAY ZONE: Draw Deck + Discard Pile + Conditional Badges
                + Floating 4-Card Wish Picker (Never covers bottom hand!)
               ================================================================ */}
            <div className="relative z-10 flex-1 min-h-0 w-full flex items-center justify-between px-2 sm:px-5">
              {/* Desktop 4-Player Left Opponent */}
              <div className="hidden sm:flex shrink-0 items-center justify-start">
                {arrangedOpponents.length >= 3 && renderOpponentSeat(arrangedOpponents[0])}
              </div>

              {/* Center Piles + Conditional Penalty & Wished Suit Badges */}
              <div className="relative flex-1 flex flex-col items-center justify-center gap-3">
                <div className="relative flex items-center justify-center gap-5 sm:gap-8">
                  {/* 3D STACKED DRAW DECK (Tap-to-Draw Golden Glow ONLY on Your Turn) */}
                  <div className="relative flex flex-col items-center">
                    <button
                      type="button"
                      data-testid="hez2-draw-pile"
                      disabled={!isMyTurn}
                      onClick={() => dispatchLocalAction({ type: 'DRAW_CARD' })}
                      aria-label={t.hez2DrawAction}
                      className={`group relative rounded-[11px] transition-all duration-200 touch-manipulation ${
                        isMyTurn
                          ? 'cursor-pointer hover:-translate-y-1 active:translate-y-0.5 ring-2 ring-[#E5B53B]/80 shadow-[0_0_26px_rgba(229,181,59,0.42)]'
                          : 'cursor-default'
                      }`}
                    >
                      {/* Physical 3D stacked ivory card-edge thickness */}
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
                        <CartaCard faceDown className="w-[70px] sm:w-[90px] !aspect-[2.5/3.5]" />
                      </div>

                      {/* Remaining Deck Count */}
                      <span
                        data-testid="hez2-deck-count"
                        className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-[#051B14]/95 border border-[#E5B53B]/60 text-[10px] font-black text-[#FFE38E] tabular-nums shadow-md whitespace-nowrap"
                      >
                        {state.deck.length}
                      </span>
                    </button>

                    {/* Active Penalty Pill (+2, +4, +6, +1) — shown ONLY when penalty is active */}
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
                    className="relative w-[72px] sm:w-[92px] aspect-[2.5/3.5] flex items-center justify-center"
                  >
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
                          className="w-[70px] sm:w-[90px] !aspect-[2.5/3.5]"
                        />
                      </div>
                    ))}

                    <AnimatePresence mode="popLayout">
                      {topDiscard && (
                        <motion.div
                          key={`${topDiscard.id}-${state.discardPile.length}`}
                          data-testid="hez2-top-discard-card"
                          data-card-id={topDiscard.id}
                          initial={{ opacity: 0, y: 28, scale: 0.88, rotate: -6 }}
                          animate={{ opacity: 1, y: 0, scale: 1, rotate: 1.5 }}
                          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                          className="relative z-10 drop-shadow-[0_14px_26px_rgba(0,0,0,0.52)]"
                        >
                          <CartaCard
                            card={topDiscard}
                            className="w-[70px] sm:w-[90px] !aspect-[2.5/3.5]"
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                {/* Active Wished Suit Mini-Card — shown ONLY while a Wish suit is active */}
                <AnimatePresence>
                  {showWishSuitBadge && (
                    <Hez2WishedSuitMiniBadge
                      activeSuit={state.activeSuit}
                      suitPulseKey={suitPulseKey}
                      lang={lang}
                      t={t}
                    />
                  )}
                </AnimatePresence>
              </div>

              {/* Desktop 4-Player Right Opponent */}
              <div className="hidden sm:flex shrink-0 items-center justify-end">
                {arrangedOpponents.length >= 3 && renderOpponentSeat(arrangedOpponents[2])}
              </div>

              {/* FLOATING CENTER 4-CARD WISH PICKER (Strictly inside center felt — NEVER covers bottom hand!) */}
              <Hez2FullCardWishPicker
                open={isAwaitingMySuit}
                lang={lang}
                t={t}
                onSelectSuit={(suit: Hez2Suit) => {
                  dispatchLocalAction({ type: 'CHOOSE_SUIT', suit });
                }}
              />
            </div>

            {/* ================================================================
                BOTTOM PLAYER HAND DOCK: Minimal Turn Indicator + Smart Horizontal-Scroll Hand
               ================================================================ */}
            <section
              aria-label={t.hez2YourHandAria}
              data-reaction-target={`seat-${localSeat}`}
              data-testid="hez2-hand-dock"
              className={`pwa-safe-bottom relative z-20 shrink-0 w-full flex flex-col items-center opacity-100 transition-colors duration-200 ${
                isMyTurn || isAwaitingMySuit
                  ? 'border-t border-[#E5B53B]/55 bg-gradient-to-t from-[#03110C]/86 via-[#051B14]/45 to-transparent shadow-[inset_0_1px_18px_rgba(229,181,59,0.16)]'
                  : 'border-t border-[#E5B53B]/15 bg-gradient-to-t from-[#03110C]/75 via-[#041610]/30 to-transparent'
              }`}
            >
              {/* Minimal Turn Pill — shown ONLY when it is the local player's turn */}
              <div className="pointer-events-none h-0 relative w-full flex justify-center">
                <AnimatePresence>
                  {isMyTurn && (
                    <motion.div
                      key="hez2-your-turn-pill"
                      data-testid="hez2-turn-banner"
                      dir={t.dir}
                      initial={{ opacity: 0, y: 4, scale: 0.92 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4, scale: 0.92 }}
                      transition={{ duration: 0.16 }}
                      className="absolute -top-3 z-30 px-3 py-0.5 rounded-full bg-gradient-to-b from-[#3A2B0E]/96 to-[#211807]/96 border border-[#F6D576]/85 text-[#FFE494] text-[10.5px] sm:text-[11px] font-extrabold tracking-tight shadow-[0_4px_14px_rgba(229,181,59,0.34)] whitespace-nowrap"
                    >
                      {t.hez2YourTurnShort}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {isLocalFinished && !state.isRoundOver ? (
                <div className="py-5 px-4 flex items-center justify-center">
                  <div
                    data-testid="hez2-local-finished-banner"
                    dir={t.dir}
                    className="px-4 py-2 rounded-2xl bg-[#06221B]/92 backdrop-blur-md border border-[#E5B53B]/65 shadow-[0_10px_28px_rgba(0,0,0,0.45)] flex items-center gap-2 text-xs sm:text-sm font-extrabold text-[#FFE38E]"
                  >
                    <Trophy className="w-4 h-4 text-[#F6D576] shrink-0" />
                    <span>
                      {getLocalizedHez2PlaceBadge(localFinishIdx + 1, lang)} ·{' '}
                      {t.hez2WatchingOthersLive}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="relative w-full">
                  {/* Subtle Golden Edge Fade & Non-Blocking Chevron Cues (ONLY when overflowing) */}
                  {handOverflow.isOverflowing && handOverflow.canScrollLeft && (
                    <div
                      aria-hidden="true"
                      data-testid="hez2-hand-overflow-left"
                      className="pointer-events-none absolute inset-y-0 left-0 z-30 w-9 bg-gradient-to-r from-[#041812]/90 via-[#041812]/45 to-transparent flex items-center justify-start ps-1"
                    >
                      <ChevronLeft className="w-4 h-4 text-[#F6D576]/85 drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)]" />
                    </div>
                  )}
                  {handOverflow.isOverflowing && handOverflow.canScrollRight && (
                    <div
                      aria-hidden="true"
                      data-testid="hez2-hand-overflow-right"
                      className="pointer-events-none absolute inset-y-0 right-0 z-30 w-9 bg-gradient-to-l from-[#041812]/90 via-[#041812]/45 to-transparent flex items-center justify-end pe-1"
                    >
                      <ChevronRight className="w-4 h-4 text-[#F6D576]/85 drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)]" />
                    </div>
                  )}

                  {/* Smooth Horizontal Scroll Viewport (Auto-centered via w-max mx-auto, NEVER clips left cards) */}
                  <div
                    ref={handScrollRef}
                    data-testid="hez2-hand-scroll"
                    data-overflowing={handOverflow.isOverflowing ? 'true' : 'false'}
                    className="w-full overflow-x-auto overflow-y-visible touch-pan-x scroll-smooth px-4 pt-5 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                  >
                    <div
                      data-testid="hez2-local-hand"
                      className="flex flex-nowrap items-end w-max mx-auto"
                    >
                      {localHand.map((card, idx) => {
                        const isShaking = rejectedShake?.cardId === card.id;
                        const shakeKeyframes =
                          isShaking && rejectedShake
                            ? rejectedShake.nonce % 2 === 0
                              ? [0, -6, 6, -4, 3, 0]
                              : [0, 6, -6, 4, -3, 0]
                            : 0;
                        const canPlayTap = canTapHez2HandCard({ isMyTurn, isAwaitingMySuit });

                        return (
                          <button
                            key={card.id}
                            type="button"
                            data-testid={`hez2-hand-card-${card.id}`}
                            data-shaking={isShaking ? 'true' : 'false'}
                            aria-disabled={!canPlayTap}
                            onClick={() => handleHandCardTap(card)}
                            style={{ zIndex: idx + 1 }}
                            aria-label={`${card.rank} ${getLocalizedHez2CartaSuitLabel(card.suit, lang)}`}
                            className={`relative min-w-[64px] w-[68px] sm:min-w-[82px] sm:w-[86px] aspect-[2.5/3.5] shrink-0 rounded-[10px] opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F6D576] touch-pan-x transition-transform duration-150 ${
                              idx === 0 ? 'ml-0' : '-ml-4 sm:-ml-5'
                            } ${
                              canPlayTap
                                ? 'cursor-pointer hover:-translate-y-3 hover:z-30 active:-translate-y-1.5'
                                : 'cursor-default'
                            }`}
                          >
                            <motion.div
                              animate={{ x: shakeKeyframes }}
                              transition={{ duration: 0.22, ease: 'easeInOut' }}
                              className="w-full h-full"
                            >
                              <CartaCard
                                card={card}
                                className="w-full h-full !aspect-[2.5/3.5]"
                              />
                            </motion.div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      </div>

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
