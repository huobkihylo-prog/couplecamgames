import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Bot,
  Briefcase,
  Check,
  Clock,
  Dices,
  Flag,
  Handshake,
  Mic,
  MicOff,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import { MONOPOLY_GO_SALARY, MONOPOLY_JAIL_FINE } from '../../game/monopolyData';
import {
  buildMonopolyMoveTimeline,
  MONOPOLY_DICE_ROLL_MS,
} from '../../game/monopolyAnimation';
import { createActionTapGuard } from '../../utils/mobileRuntime';
import {
  applyMonopolyAction,
  calculatePlayerNetWorth,
  createInitialMonopolyStateForPlayers,
  getOwnedSpaces,
  getPlayerOrder,
  shouldAcceptIncomingMonopolyState,
} from '../../game/monopolyLogic';
import { decideNextAIAction } from '../../game/monopolyAI';
import {
  MONOPOLY_SEAT_IDS,
  MONOPOLY_TOKEN_ORDER,
  type MonopolyAction,
  type MonopolyLastCard,
  type MonopolyPlayerId,
  type MonopolyState,
} from '../../game/monopolyTypes';
import type {
  ConnectionMode,
  DiceSkin,
  PeerMessage,
  RoomPlayerSlot,
  RoomSeatIndex,
  VoiceConnectionStatus,
} from '../../types/duoplay';
import { getDefaultAiName, getDefaultPlayerName } from '../../i18n/i18n';
import { useI18n } from '../../i18n/LanguageContext';
import { soundFx } from '../../utils/soundFx';
import { AdsterraIframeBanner } from '../AdBanner';
import { formatMonopolyCash } from './monopolyArtMeta';
import {
  BanknoteBadge,
  IsometricHouseSvg,
  JailFreeKeySvg,
  MonopolyTokenSvg,
} from './MonopolyBoardArtwork';
import { MONOPOLY_PLAYER_ACCENTS, MonopolyBoard } from './MonopolyBoard';
import { MonopolyCardRevealModal } from './MonopolyCardRevealModal';
import { MonopolyRulesModal } from './MonopolyRulesModal';
import { MonopolyDeedModal } from './MonopolyDeedModal';
import { MonopolyAuctionModal } from './MonopolyAuctionModal';
import { MonopolyPropertiesDrawer } from './MonopolyPropertiesDrawer';
import { MonopolyTradeModal } from './MonopolyTradeModal';
import { ThrowablePopover } from '../ThrowableArtwork';
import { GameFullscreenButton } from '../GameFullscreenIcon';
import { LocalSpeakingBars } from '../VoiceStatusBadge';
import { PreMatchSetupOverlay } from '../PreMatchSetupOverlay';

interface MonopolyGameViewProps {
  localName: string;
  partnerName: string;
  connectionMode: ConnectionMode;
  localSeat: RoomSeatIndex;
  roomPlayers: RoomPlayerSlot[];
  localDiceSkin: DiceSkin;
  onSelectDiceSkin?: (skin: DiceSkin) => void;
  localSpeaking: boolean;
  remoteSpeakingBySeat: Record<number, boolean>;
  roomMonopolyState: MonopolyState | null;
  onCommitMonopolyState: (state: MonopolyState, scores?: Record<string, number>) => Promise<void>;
  onRecordVictory: () => void;
  onSendPeerMessage: (msg: PeerMessage) => void;
  registerPeerHandler: (handler: ((msg: PeerMessage) => void) | null) => void;
  isHostOrAi?: boolean;
  onReturnToRoomMenu: () => void;
  onRequestLeaveRoom?: () => void;
  micMuted?: boolean;
  hasLocalMic?: boolean;
  localAudioLevel?: number;
  voiceStatus?: VoiceConnectionStatus;
  onToggleMic?: () => void;
  onRetryVoiceCall?: () => void;
  rulesOpen?: boolean;
  onOpenRules?: () => void;
  onCloseRules?: () => void;
  tradeOpen?: boolean;
  onOpenTrade?: () => void;
  onCloseTrade?: () => void;
  onCanOpenTradeChange?: (canOpen: boolean) => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onThrowReaction?: (
    item: import('../../types/duoplay').ThrowableItemId,
    targetSeat: RoomSeatIndex,
  ) => void;
  reactionCooldownActive?: boolean;
}

interface FloatingCashDelta {
  id: number;
  playerId: MonopolyPlayerId;
  amount: number;
}

function extractPositions(st: MonopolyState): Record<string, number> {
  const out: Record<string, number> = {};
  for (const id of getPlayerOrder(st)) {
    out[id] = st.players[id]?.position ?? 0;
  }
  return out;
}

function extractCash(st: MonopolyState): Record<string, number> {
  const out: Record<string, number> = {};
  for (const id of getPlayerOrder(st)) {
    out[id] = st.players[id]?.cash ?? 0;
  }
  return out;
}

export function MonopolyGameView({
  localName,
  partnerName,
  connectionMode,
  localSeat,
  roomPlayers,
  localDiceSkin,
  onSelectDiceSkin,
  localSpeaking,
  remoteSpeakingBySeat,
  roomMonopolyState,
  onCommitMonopolyState,
  onRecordVictory,
  onSendPeerMessage,
  registerPeerHandler,
  isHostOrAi = true,
  onReturnToRoomMenu,
  onRequestLeaveRoom,
  micMuted = false,
  hasLocalMic = true,
  localAudioLevel = 0,
  voiceStatus = 'idle',
  onToggleMic,
  onRetryVoiceCall,
  rulesOpen: controlledRulesOpen,
  onOpenRules,
  onCloseRules,
  tradeOpen: controlledTradeOpen,
  onOpenTrade,
  onCloseTrade,
  onCanOpenTradeChange,
  isFullscreen = false,
  onToggleFullscreen,
  onThrowReaction,
  reactionCooldownActive = false,
}: MonopolyGameViewProps) {
  const { lang, t } = useI18n();
  const [throwTarget, setThrowTarget] = useState<{
    seat: RoomSeatIndex;
    name: string;
    rect: DOMRect;
  } | null>(null);
  const isAIMode = connectionMode === 'solo';
  const isHost = connectionMode === 'p2p-host' || isAIMode;
  const localPlayerId: MonopolyPlayerId = isAIMode
    ? 'host'
    : (MONOPOLY_SEAT_IDS[localSeat] ?? 'host');

  const [state, setState] = useState<MonopolyState>(() => {
    if (roomMonopolyState) return roomMonopolyState;
    if (roomPlayers.length >= 2) {
      return createInitialMonopolyStateForPlayers(
        roomPlayers.slice(0, 4).map((slot, idx) => ({
          id: MONOPOLY_SEAT_IDS[idx] ?? 'host',
          name: slot.name,
          token: MONOPOLY_TOKEN_ORDER[idx % MONOPOLY_TOKEN_ORDER.length],
        })),
        Date.now(),
      );
    }
    return createInitialMonopolyStateForPlayers(
      [
        {
          id: 'host',
          name: isHost ? localName || getDefaultPlayerName(0, lang) : partnerName || getDefaultPlayerName(0, lang),
          token: 'hat',
        },
        {
          id: 'guest',
          name: isAIMode
            ? getDefaultAiName(0, lang)
            : isHost
              ? partnerName || getDefaultPlayerName(1, lang)
              : localName || getDefaultPlayerName(1, lang),
          token: 'car',
        },
      ],
      Date.now(),
    );
  });

  const stateRef = useRef<MonopolyState>(state);
  stateRef.current = state;

  const playerOrder = useMemo(() => getPlayerOrder(state), [state]);

  // Show the active roller's selected 3D dice skin so everyone sees their chosen cube!
  const activeRollerDiceSkin: DiceSkin = useMemo(() => {
    if (state.turn === localPlayerId) return localDiceSkin;
    const seatIdx = MONOPOLY_SEAT_IDS.indexOf(state.turn);
    const slot = roomPlayers.find((p) => p.seat === seatIdx);
    return slot?.diceSkin ?? 'simple';
  }, [state.turn, localPlayerId, localDiceSkin, roomPlayers]);

  const [displayPositions, setDisplayPositions] = useState<Record<string, number>>(() =>
    extractPositions(state),
  );
  const [displayCash, setDisplayCash] = useState<Record<string, number>>(() => extractCash(state));
  const displayCashRef = useRef(displayCash);
  displayCashRef.current = displayCash;

  const [cashDeltas, setCashDeltas] = useState<FloatingCashDelta[]>([]);
  const cashDeltaIdRef = useRef(1);

  const [isRolling, setIsRolling] = useState(false);
  const [isAnimatingMove, setIsAnimatingMove] = useState(false);
  const [isPostLandingPause, setIsPostLandingPause] = useState(false);
  const [movingPlayerId, setMovingPlayerId] = useState<MonopolyPlayerId | null>(null);
  const [stepHopTick, setStepHopTick] = useState(0);
  const [isTeleportStep, setIsTeleportStep] = useState(false);
  const [revealedEventText, setRevealedEventText] = useState(state.lastEventText);
  const [revealedCard, setRevealedCard] = useState<MonopolyLastCard | null>(state.lastCard);
  const [activeCardModal, setActiveCardModal] = useState<MonopolyLastCard | null>(null);
  const [cardFlipSeq, setCardFlipSeq] = useState<number>(0);
  const lastPoppedCardIdRef = useRef<number>(state.lastCard?.id ?? 0);

  const [internalRulesOpen, setInternalRulesOpen] = useState(false);
  const [propertiesOpen, setPropertiesOpen] = useState(false);
  const [internalTradeOpen, setInternalTradeOpen] = useState(false);
  const [inspectedSpace, setInspectedSpace] = useState<number | null>(null);
  const [confirmedMatchId, setConfirmedMatchId] = useState<string>('');

  const rulesOpen = controlledRulesOpen ?? internalRulesOpen;
  const closeRules = useCallback(() => {
    setInternalRulesOpen(false);
    onCloseRules?.();
  }, [onCloseRules]);

  const tradeOpen = controlledTradeOpen ?? internalTradeOpen;
  const closeTrade = useCallback(() => {
    setInternalTradeOpen(false);
    onCloseTrade?.();
  }, [onCloseTrade]);

  const lastAnimIdRef = useRef<number>(state.lastMoveAnim?.id ?? 0);
  const lastRollSeqRef = useRef<number>(state.diceRollSeq);
  const isSequenceRunningRef = useRef<boolean>(false);
  const recordedWinMatchRef = useRef<string | null>(null);
  const timersRef = useRef<number[]>([]);

  const scheduleTimeout = useCallback((fn: () => void, ms: number): number => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((tId) => tId !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const clearScheduledTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearScheduledTimers();
    };
  }, [clearScheduledTimers]);

  const spawnCashDelta = useCallback((playerId: MonopolyPlayerId, amount: number) => {
    if (amount === 0) return;
    const id = cashDeltaIdRef.current++;
    setCashDeltas((prev) => [...prev.slice(-6), { id, playerId, amount }]);
    window.setTimeout(() => {
      setCashDeltas((prev) => prev.filter((item) => item.id !== id));
    }, 1500);
  }, []);

  const syncDisplayCashWithDeltas = useCallback(
    (targetCashMap: Record<string, number>) => {
      const prev = displayCashRef.current;
      let changed = false;
      const next: Record<string, number> = { ...prev };
      for (const pid of Object.keys(targetCashMap)) {
        const target = targetCashMap[pid];
        const prevVal = prev[pid] ?? target;
        const diff = target - prevVal;
        if (diff !== 0) {
          changed = true;
          spawnCashDelta(pid as MonopolyPlayerId, diff);
        }
        if (next[pid] !== target) {
          changed = true;
          next[pid] = target;
        }
      }
      if (changed) {
        displayCashRef.current = next;
        setDisplayCash(next);
      }
    },
    [spawnCashDelta],
  );

  useEffect(() => {
    document.body.dataset.state = state.phase === 'GAME_OVER' ? 'gameover' : 'playing';
  }, [state.phase]);

  useEffect(() => {
    if (
      state.phase === 'GAME_OVER' &&
      state.winner &&
      recordedWinMatchRef.current !== state.matchId
    ) {
      recordedWinMatchRef.current = state.matchId;
      soundFx.roundWin();
      if (state.winner === localPlayerId) {
        onRecordVictory();
      }
    }
  }, [state.phase, state.winner, state.matchId, localPlayerId, onRecordVictory]);

  // Accept incoming authoritative Firestore state updates
  useEffect(() => {
    if (!roomMonopolyState) return;
    if (shouldAcceptIncomingMonopolyState(stateRef.current, roomMonopolyState)) {
      const isNewMatch = roomMonopolyState.matchId !== stateRef.current.matchId;
      if (isNewMatch) {
        clearScheduledTimers();
        isSequenceRunningRef.current = false;
        lastAnimIdRef.current = roomMonopolyState.lastMoveAnim?.id ?? 0;
        lastRollSeqRef.current = roomMonopolyState.diceRollSeq;
        lastPoppedCardIdRef.current = roomMonopolyState.lastCard?.id ?? 0;
        setIsRolling(false);
        setIsAnimatingMove(false);
        setIsPostLandingPause(false);
        setMovingPlayerId(null);
        setActiveCardModal(null);
        setDisplayPositions(extractPositions(roomMonopolyState));
        const freshCash = extractCash(roomMonopolyState);
        displayCashRef.current = freshCash;
        setDisplayCash(freshCash);
        setRevealedEventText(roomMonopolyState.lastEventText);
        setRevealedCard(roomMonopolyState.lastCard);
      }
      setState(roomMonopolyState);
    }
  }, [roomMonopolyState, clearScheduledTimers]);

  // Auto-dismiss AI-drawn Chance / Community Chest 3D flip cards in Solo AI mode
  useEffect(() => {
    if (!activeCardModal) return;
    if (!isAIMode || activeCardModal.playerId === 'host') return;
    const timer = window.setTimeout(() => {
      setActiveCardModal((cur) => (cur?.id === activeCardModal.id ? null : cur));
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [activeCardModal, isAIMode]);

  // Synchronized 3-stage animation pipeline for 2-4 players
  useEffect(() => {
    const hasNewRoll = state.diceRollSeq > lastRollSeqRef.current;
    const anim = state.lastMoveAnim;
    const hasNewMove = Boolean(anim && anim.id > lastAnimIdRef.current);

    if (hasNewRoll || hasNewMove) {
      clearScheduledTimers();
      isSequenceRunningRef.current = true;
      if (hasNewRoll) {
        lastRollSeqRef.current = state.diceRollSeq;
        setIsRolling(true);
        setRevealedCard(null);
        setActiveCardModal(null);
        soundFx.parchisiDiceRoll();
        scheduleTimeout(() => {
          setIsRolling(false);
        }, MONOPOLY_DICE_ROLL_MS);
      }

      if (hasNewMove && anim) {
        lastAnimIdRef.current = anim.id;
      }

      const activeAnim = hasNewMove ? anim : null;
      const timeline = buildMonopolyMoveTimeline(activeAnim, hasNewRoll);
      const targetEventText = state.lastEventText;
      const targetCard = state.lastCard;
      const targetCashMap = extractCash(state);
      const targetPosMap = extractPositions(state);

      setIsAnimatingMove(timeline.steps.length > 0);
      setIsPostLandingPause(true);

      if (activeAnim && timeline.steps.length > 0) {
        scheduleTimeout(() => {
          setMovingPlayerId(activeAnim.playerId);
        }, timeline.moveStartMs);

        if (timeline.secondaryLegStartMs !== null && targetCard) {
          scheduleTimeout(() => {
            setRevealedCard(targetCard);
          }, Math.max(timeline.moveStartMs, timeline.secondaryLegStartMs - 260));
        }

        timeline.steps.forEach((step) => {
          scheduleTimeout(() => {
            setIsTeleportStep(step.isTeleport);
            setDisplayPositions((prev) => ({
              ...prev,
              [activeAnim.playerId]: step.spaceIndex,
            }));
            if (step.isHop) {
              setStepHopTick((tick) => tick + 1);
              soundFx.click();
            }
            if (step.passedGo) {
              const cur = displayCashRef.current;
              const nextVal = (cur[activeAnim.playerId] ?? 0) + MONOPOLY_GO_SALARY;
              const updated = { ...cur, [activeAnim.playerId]: nextVal };
              displayCashRef.current = updated;
              setDisplayCash(updated);
              spawnCashDelta(activeAnim.playerId, MONOPOLY_GO_SALARY);
            }
          }, step.atMs);
        });

        scheduleTimeout(() => {
          setIsAnimatingMove(false);
          setMovingPlayerId(null);
          setIsTeleportStep(false);
          setDisplayPositions(targetPosMap);
        }, timeline.arrivalMs);
      } else {
        setDisplayPositions(targetPosMap);
      }

      scheduleTimeout(() => {
        isSequenceRunningRef.current = false;
        setIsRolling(false);
        setIsAnimatingMove(false);
        setIsPostLandingPause(false);
        setMovingPlayerId(null);
        setRevealedEventText(targetEventText);
        setRevealedCard(targetCard);
        if (targetCard && targetCard.id > lastPoppedCardIdRef.current) {
          lastPoppedCardIdRef.current = targetCard.id;
          setCardFlipSeq((n) => n + 1);
          setActiveCardModal(targetCard);
        }
        syncDisplayCashWithDeltas(targetCashMap);
      }, timeline.revealModalMs);

      return;
    }

    if (!isSequenceRunningRef.current) {
      setDisplayPositions(extractPositions(state));
      setRevealedEventText(state.lastEventText);
      setRevealedCard(state.lastCard);
      syncDisplayCashWithDeltas(extractCash(state));
    }
  }, [
    state,
    clearScheduledTimers,
    scheduleTimeout,
    spawnCashDelta,
    syncDisplayCashWithDeltas,
  ]);

  const actionTapGuardRef = useRef(createActionTapGuard(260));

  const dispatchAction = useCallback(
    (action: MonopolyAction, explicitActor?: MonopolyPlayerId) => {
      if (
        !explicitActor &&
        (action.type === 'ROLL_DICE' ||
          action.type === 'END_TURN' ||
          action.type === 'BUY_PROPERTY' ||
          action.type === 'DECLINE_PROPERTY')
      ) {
        if (!actionTapGuardRef.current.allow(action.type)) return;
      }
      const actor = explicitActor ?? localPlayerId;
      if (isHost) {
        const current = stateRef.current;
        const next = applyMonopolyAction(current, actor, action);
        if (next === current) return;
        stateRef.current = next;
        setState(next);
        if (!isAIMode) {
          void onCommitMonopolyState(next);
        }
      } else {
        onSendPeerMessage({
          type: 'MONOPOLY_ACTION',
          senderSeat: localSeat,
          actorId: localPlayerId,
          action,
        });
      }
    },
    [isHost, isAIMode, localPlayerId, localSeat, onCommitMonopolyState, onSendPeerMessage],
  );

  // Register Guest (seats 1..3) -> Host peer action handler
  useEffect(() => {
    if (!isHost || isAIMode) {
      registerPeerHandler(null);
      return;
    }
    const handler = (msg: PeerMessage) => {
      if (msg.type === 'MONOPOLY_ACTION' && msg.action) {
        const actor: MonopolyPlayerId =
          msg.actorId ??
          (msg.senderSeat !== undefined ? MONOPOLY_SEAT_IDS[msg.senderSeat] : undefined) ??
          'guest';
        dispatchAction(msg.action, actor);
      }
    };
    registerPeerHandler(handler);
    return () => registerPeerHandler(null);
  }, [isHost, isAIMode, dispatchAction, registerPeerHandler]);

  const isBusy = isRolling || isAnimatingMove || isPostLandingPause;
  const showPreMatchSetup = Boolean(
    state.matchId &&
      confirmedMatchId !== state.matchId &&
      state.phase === 'WAIT_ROLL' &&
      state.diceRollSeq === 0 &&
      state.turnCount <= 1,
  );

  // Multi-AI loop in Solo AI mode: drives ALL non-host active seats (guest, p2, p3)
  useEffect(() => {
    if (showPreMatchSetup) return;
    if (!isAIMode) return;
    if (state.phase === 'GAME_OVER') return;
    if (isBusy || activeCardModal) return;

    const aiIds = playerOrder.filter((id) => id !== 'host' && !state.players[id]?.bankrupt);
    let chosenAiId: MonopolyPlayerId | null = null;
    let chosenAction: MonopolyAction | null = null;

    for (const aiId of aiIds) {
      const candidate = decideNextAIAction(state, aiId);
      if (candidate) {
        chosenAiId = aiId;
        chosenAction = candidate;
        break;
      }
    }

    if (!chosenAiId || !chosenAction) return;

    const actorToRun = chosenAiId;
    const delayMs = chosenAction.type === 'ROLL_DICE' ? 740 : 600;
    const timer = window.setTimeout(() => {
      const latest = stateRef.current;
      const verified = decideNextAIAction(latest, actorToRun);
      if (verified) {
        dispatchAction(verified, actorToRun);
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [showPreMatchSetup, isAIMode, state, playerOrder, isBusy, activeCardModal, dispatchAction]);

  const handlePlayAgain = useCallback(() => {
    if (!isHost) return;
    soundFx.click();
    clearScheduledTimers();
    isSequenceRunningRef.current = false;
    const cur = stateRef.current;
    const order = getPlayerOrder(cur);
    const fresh = createInitialMonopolyStateForPlayers(
      order.map((id) => ({
        id,
        name: cur.players[id]?.name ?? id,
        token: cur.players[id]?.token,
      })),
      Date.now(),
    );
    lastAnimIdRef.current = 0;
    lastRollSeqRef.current = 0;
    lastPoppedCardIdRef.current = 0;
    recordedWinMatchRef.current = null;
    stateRef.current = fresh;
    setIsRolling(false);
    setIsAnimatingMove(false);
    setIsPostLandingPause(false);
    setMovingPlayerId(null);
    setActiveCardModal(null);
    setState(fresh);
    setDisplayPositions(extractPositions(fresh));
    const freshCash = extractCash(fresh);
    displayCashRef.current = freshCash;
    setDisplayCash(freshCash);
    setRevealedEventText(fresh.lastEventText);
    setRevealedCard(null);
    if (!isAIMode) {
      void onCommitMonopolyState(fresh);
    }
  }, [isHost, isAIMode, clearScheduledTimers, onCommitMonopolyState]);

  const localOwnedCount = useMemo(
    () => getOwnedSpaces(state, localPlayerId).length,
    [state, localPlayerId],
  );

  const canOpenTrade =
    !isBusy &&
    !activeCardModal &&
    state.phase !== 'GAME_OVER' &&
    state.phase !== 'AUCTION' &&
    state.phase !== 'BUY_OR_AUCTION' &&
    !state.players[localPlayerId]?.bankrupt &&
    (state.turn === localPlayerId ||
      (state.phase === 'RAISE_FUNDS' && state.debt?.debtor === localPlayerId));

  useEffect(() => {
    onCanOpenTradeChange?.(canOpenTrade);
  }, [canOpenTrade, onCanOpenTradeChange]);

  const isMyTurn = state.turn === localPlayerId;
  const localPlayer = state.players[localPlayerId];
  const activePlayer = state.players[state.turn];
  const myDebt =
    state.phase === 'RAISE_FUNDS' && state.debt?.debtor === localPlayerId ? state.debt : null;

  const showBuyModal =
    state.phase === 'BUY_OR_AUCTION' &&
    state.pendingSpaceIndex !== null &&
    !isBusy &&
    !activeCardModal;

  const showAuctionModal = state.phase === 'AUCTION' && !isBusy && !activeCardModal;

  const hudGridClass =
    playerOrder.length === 4
      ? 'grid-cols-2 sm:grid-cols-4'
      : playerOrder.length === 3
        ? 'grid-cols-3'
        : 'grid-cols-2';

  return (
    <main
      data-testid="monopoly-game-view"
      data-player-count={playerOrder.length}
      data-fullscreen={isFullscreen ? 'true' : 'false'}
      className={`${
        isFullscreen
          ? 'fixed inset-0 z-40 h-[100dvh] w-[100dvw] pt-[env(safe-area-inset-top)]'
          : 'flex-1 min-h-0 w-full'
      } flex flex-col bg-[#FAF7F2] text-[#1F242D] overflow-hidden`}
    >
      {/* Whisper-Slim Fullscreen Floating Top Bar OR Normal 2-4 Player Strip */}
      {isFullscreen ? (
        <header
          data-testid="monopoly-fullscreen-hud"
          className="w-full min-h-[40px] sm:min-h-[44px] shrink-0 z-30 backdrop-blur-md bg-[#FAF7F2]/88 border-b border-[#EAE4DC]/80 shadow-[0_4px_14px_rgba(31,36,45,0.07)] flex items-center justify-between gap-1.5 px-1.5 sm:px-3 py-1 pl-[max(0.4rem,env(safe-area-inset-left))] pr-[max(0.4rem,env(safe-area-inset-right))]"
        >
          <button
            type="button"
            data-testid="monopoly-fs-lobby-btn"
            onClick={isHostOrAi ? onReturnToRoomMenu : (onRequestLeaveRoom ?? onReturnToRoomMenu)}
            aria-label={isHostOrAi ? t.backToRoomMenu : t.leaveRoom}
            title={isHostOrAi ? t.backToRoomMenu : t.leaveRoom}
            className="w-8 h-8 rounded-full bg-white/95 hover:bg-[#FFE8E2] border border-[#EAE4DC] shadow-xs inline-flex items-center justify-center text-[#1F242D] shrink-0 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#FF6B57] rtl:rotate-180" />
          </button>

          {/* Compact Player Cash & Turn Badges (tappable for Avatar Throwables / Tomato Splat) */}
          <div className="flex-1 min-w-0 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-1 sm:gap-1.5 mx-auto w-max py-0.5 px-0.5">
              {playerOrder.map((pid, idx) => {
                const p = state.players[pid];
                if (!p) return null;
                const isTurn = state.turn === pid && state.phase !== 'GAME_OVER';
                const accentHex = MONOPOLY_PLAYER_ACCENTS[pid] ?? '#FF6B57';
                const isSpeakingNow =
                  pid === localPlayerId ? localSpeaking : Boolean(remoteSpeakingBySeat[idx]);
                const isOpponent = pid !== localPlayerId;
                const seatIdx = idx as RoomSeatIndex;
                const badgeCls = `relative inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full border shrink-0 transition-all ${
                  p.bankrupt
                    ? 'opacity-50 bg-[#F3EFE8] border-[#E5DDD0]'
                    : isTurn
                      ? 'bg-white shadow-xs'
                      : 'bg-white/90 border-[#EAE4DC] opacity-90'
                }`;
                const inner = (
                  <>
                    <span
                      className={`w-4.5 h-4.5 sm:w-5 sm:h-5 rounded-full bg-[#FAF7F2] border flex items-center justify-center p-0.5 shrink-0 ${
                        isSpeakingNow ? 'border-[#16A34A] ring-2 ring-[#16A34A]/30' : 'border-[#EAE4DC]'
                      }`}
                    >
                      <MonopolyTokenSvg token={p.token} accentColor={accentHex} />
                    </span>
                    <span className="hidden sm:inline text-[11px] font-extrabold text-[#1F242D] max-w-[74px] truncate">
                      {p.name}
                    </span>
                    <BanknoteBadge
                      amount={displayCash[pid] ?? p.cash}
                      testId={`monopoly-cash-${pid}`}
                      className="text-[9.5px] sm:text-[10px]"
                    />
                  </>
                );

                if (isOpponent && onThrowReaction) {
                  return (
                    <button
                      key={pid}
                      type="button"
                      data-testid={`monopoly-hud-${pid}`}
                      data-reaction-target={`seat-${seatIdx}`}
                      aria-label={`${t.reactionTapToThrowAria} ${p.name}`}
                      style={{
                        borderColor: isTurn ? accentHex : undefined,
                        boxShadow: isTurn ? `0 0 0 2px ${accentHex}28` : undefined,
                      }}
                      onClick={(e) =>
                        setThrowTarget({
                          seat: seatIdx,
                          name: p.name,
                          rect: e.currentTarget.getBoundingClientRect(),
                        })
                      }
                      className={`${badgeCls} cursor-pointer hover:brightness-[0.98]`}
                    >
                      {inner}
                    </button>
                  );
                }
                return (
                  <div
                    key={pid}
                    data-testid={`monopoly-hud-${pid}`}
                    data-reaction-target={`seat-${seatIdx}`}
                    style={{
                      borderColor: isTurn ? accentHex : undefined,
                      boxShadow: isTurn ? `0 0 0 2px ${accentHex}28` : undefined,
                    }}
                    className={badgeCls}
                  >
                    {inner}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {onOpenTrade && canOpenTrade && (
              <button
                type="button"
                data-testid="monopoly-fs-trade-btn"
                onClick={onOpenTrade}
                aria-label={t.tradeShort}
                title={t.tradeShort}
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/95 hover:bg-[#E6F6EF] border border-[#EAE4DC] shadow-xs inline-flex items-center justify-center text-[#16A34A] shrink-0 cursor-pointer transition-colors"
              >
                <Handshake className="w-3.5 h-3.5" />
              </button>
            )}

            {onOpenRules && (
              <button
                type="button"
                data-testid="monopoly-fs-rules-btn"
                onClick={onOpenRules}
                aria-label={t.rulesShort}
                title={t.rulesShort}
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/95 hover:bg-[#FEF6DC] border border-[#EAE4DC] shadow-xs inline-flex items-center justify-center text-[#FF6B57] shrink-0 cursor-pointer transition-colors"
              >
                <BookOpen className="w-3.5 h-3.5" />
              </button>
            )}

            {onToggleMic && (
              <button
                type="button"
                data-testid="monopoly-fs-mic-btn"
                onClick={
                  voiceStatus === 'blocked-failed' && onRetryVoiceCall ? onRetryVoiceCall : onToggleMic
                }
                aria-label={micMuted ? t.micMuted : t.micActive}
                title={micMuted ? t.micMuted : t.micActive}
                className={`h-7 sm:h-8 px-1.5 sm:px-2 rounded-full border shadow-xs inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors ${
                  micMuted || !hasLocalMic
                    ? 'bg-[#FFF0EE] border-[#FFC7BF] text-[#DC2626]'
                    : 'bg-white/95 border-[#EAE4DC] text-[#15803D]'
                }`}
              >
                {micMuted || !hasLocalMic ? (
                  <MicOff className="w-3.5 h-3.5" />
                ) : (
                  <>
                    <Mic className="w-3.5 h-3.5" />
                    <LocalSpeakingBars level={localAudioLevel} muted={micMuted} hasMic={hasLocalMic} />
                  </>
                )}
              </button>
            )}

            {onToggleFullscreen && (
              <GameFullscreenButton
                isFullscreen={true}
                onToggle={onToggleFullscreen}
                testId="monopoly-fullscreen-exit-btn"
                size="sm"
              />
            )}
          </div>
        </header>
      ) : (
      <div
        className={`shrink-0 w-full mx-auto px-2 sm:px-4 pt-1 pb-0.5 ${
          playerOrder.length >= 3 ? 'max-w-5xl' : 'max-w-3xl'
        }`}
      >
        <div className={`grid gap-1.5 sm:gap-2 ${hudGridClass}`}>
          {playerOrder.map((pid, idx) => {
            const p = state.players[pid];
            if (!p) return null;
            const isTurn = state.turn === pid && state.phase !== 'GAME_OVER';
            const count = getOwnedSpaces(state, pid).length;
            const playerDeltas = cashDeltas.filter((d) => d.playerId === pid);
            const accentHex = MONOPOLY_PLAYER_ACCENTS[pid] ?? '#FF6B57';
            const isSpeakingNow =
              pid === localPlayerId ? localSpeaking : Boolean(remoteSpeakingBySeat[idx]);

            const isOpponent = pid !== localPlayerId;
            const seatIdx = idx as RoomSeatIndex;
            const pillClasses = `relative min-w-0 w-full rounded-2xl border border-b-2 px-2 sm:px-2.5 py-1 flex items-center justify-between gap-1.5 transition-all ${
              p.bankrupt
                ? 'opacity-50 bg-[#F3EFE8] border-[#E5DDD0]'
                : isTurn
                  ? 'bg-white ring-2 ring-[#FF6B57]/18 shadow-xs'
                  : 'border-[#EAE4DC] bg-[#FFFDF9]/92'
            }`;

            const pillInner = (
              <>
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-[#FAF7F2] border flex items-center justify-center p-0.5 shrink-0 transition-transform ${
                      isSpeakingNow
                        ? 'border-[#16A34A] ring-2 ring-[#16A34A]/30 scale-105'
                        : 'border-[#EAE4DC]'
                    }`}
                  >
                    <MonopolyTokenSvg token={p.token} accentColor={accentHex} />
                  </span>
                  <span className="text-[11px] sm:text-xs font-extrabold text-[#1F242D] truncate">
                    {p.name}
                  </span>
                  {p.bankrupt ? (
                    <span className="px-1 rounded-xs bg-[#FEE2E2] text-[#DC2626] text-[8.5px] font-black shrink-0">
                      {t.monoBankruptBadge}
                    </span>
                  ) : p.inJail ? (
                    <span className="px-1 rounded-xs bg-[#FEF2F2] text-[#DC2626] text-[8.5px] font-black shrink-0">
                      {t.monoInJailBadge}
                    </span>
                  ) : null}
                </div>

                <div className="flex items-center gap-1.5 shrink-0 leading-none">
                  <BanknoteBadge
                    amount={displayCash[pid] ?? p.cash}
                    testId={`monopoly-cash-${pid}`}
                    className="text-[10px] sm:text-xs"
                  />
                  <span className="hidden md:inline-flex items-center gap-0.5 text-[10px] font-bold text-[#6B7280] tabular-nums">
                    <IsometricHouseSvg className="w-3.5 h-3.5 shrink-0" />
                    <span>{count}</span>
                  </span>
                  {p.getOutOfJailCards > 0 && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#B45309] tabular-nums">
                      <JailFreeKeySvg className="w-3 h-3 shrink-0" />
                      <span>{p.getOutOfJailCards}</span>
                    </span>
                  )}
                </div>

                {playerDeltas.map((delta) => (
                  <BanknoteBadge
                    key={delta.id}
                    amount={delta.amount}
                    signed
                    tone={delta.amount > 0 ? 'gain' : 'loss'}
                    testId={`monopoly-cash-delta-${pid}`}
                    className="pointer-events-none absolute -top-2.5 end-2 z-30 text-[10px] sm:text-xs shadow-md monopoly-cash-float"
                  />
                ))}
              </>
            );

            if (isOpponent && onThrowReaction) {
              return (
                <button
                  key={pid}
                  type="button"
                  data-testid={`monopoly-hud-${pid}`}
                  data-reaction-target={`seat-${seatIdx}`}
                  aria-label={`${t.reactionTapToThrowAria} ${p.name}`}
                  style={{
                    borderColor: isTurn ? accentHex : undefined,
                  }}
                  onClick={(e) =>
                    setThrowTarget({
                      seat: seatIdx,
                      name: p.name,
                      rect: e.currentTarget.getBoundingClientRect(),
                    })
                  }
                  className={`${pillClasses} hover:border-[#FF6B57]/70 cursor-pointer`}
                >
                  {pillInner}
                </button>
              );
            }

            return (
              <div
                key={pid}
                data-testid={`monopoly-hud-${pid}`}
                data-reaction-target={`seat-${seatIdx}`}
                style={{
                  borderColor: isTurn ? accentHex : undefined,
                }}
                className={pillClasses}
              >
                {pillInner}
              </div>
            );
          })}
        </div>
      </div>
      )}

      {/* Opponent Throwable Popover */}
      <ThrowablePopover
        open={throwTarget !== null}
        targetName={throwTarget?.name ?? ''}
        anchorRect={throwTarget?.rect ?? null}
        cooldownActive={reactionCooldownActive}
        onSelect={(item) => {
          if (throwTarget && onThrowReaction) {
            onThrowReaction(item, throwTarget.seat);
          }
        }}
        onClose={() => setThrowTarget(null)}
      />

      {/* Main Maximized Responsive Square Board */}
      <div
        className={`flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden [container-type:size] ${
          isFullscreen ? 'px-0.5 py-0.5' : 'px-1 sm:px-2 py-0.5 sm:py-1'
        }`}
      >
        <div className="w-[min(100cqw,100cqh)] h-[min(100cqw,100cqh)] flex items-center justify-center">
          <MonopolyBoard
            state={state}
            displayPositions={displayPositions}
            movingPlayerId={movingPlayerId}
            stepHopTick={stepHopTick}
            isTeleportStep={isTeleportStep}
            localPlayerId={localPlayerId}
            diceSkin={activeRollerDiceSkin}
            isRolling={isRolling}
            isBusy={isBusy}
            showDiceTotal={!isRolling}
            revealedEventText={revealedEventText}
            revealedCard={revealedCard}
            isAIMode={isAIMode}
            hideCenterActions
            onInspectSpace={(idx) => setInspectedSpace(idx)}
            onReplayCard={() => {
              if (!revealedCard) return;
              setCardFlipSeq((n) => n + 1);
              setActiveCardModal(revealedCard);
            }}
            onRollDice={() => dispatchAction({ type: 'ROLL_DICE' })}
            onEndTurn={() => dispatchAction({ type: 'END_TURN' })}
            onPayJailFine={() => dispatchAction({ type: 'PAY_JAIL_FINE' })}
            onUseJailCard={() => dispatchAction({ type: 'USE_JAIL_CARD' })}
            onPayDebt={() => dispatchAction({ type: 'PAY_DEBT' })}
            onOpenProperties={() => setPropertiesOpen(true)}
            onDeclareBankruptcy={() => dispatchAction({ type: 'DECLARE_BANKRUPTCY' })}
          />
        </div>
      </div>

      {/* Debt / Jail Quick Pill Bar */}
      {myDebt && !isBusy && (
        <div className="shrink-0 px-3 pt-0.5 flex items-center justify-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[11px] font-extrabold text-[#B91C1C]">
            <Flag className="w-3.5 h-3.5 shrink-0" />
            <span>
              {t.monoDebtBannerTitle}: {formatMonopolyCash(myDebt.amount)} — {t.monoDebtBannerHint}
            </span>
          </div>
        </div>
      )}

      {isMyTurn && state.phase === 'WAIT_ROLL' && localPlayer?.inJail && !myDebt && (
        <div className="shrink-0 px-3 pt-0.5 flex items-center justify-center gap-1.5">
          <button
            type="button"
            data-testid="monopoly-jail-pay-btn"
            disabled={isBusy || localPlayer.cash < MONOPOLY_JAIL_FINE}
            onClick={() => dispatchAction({ type: 'PAY_JAIL_FINE' })}
            className={`px-3 py-1 rounded-full text-[11px] font-extrabold border transition-colors ${
              !isBusy && localPlayer.cash >= MONOPOLY_JAIL_FINE
                ? 'bg-[#FFFDF9] hover:bg-[#FEF6DC] border-[#F3E3BE] text-[#B45309] cursor-pointer'
                : 'bg-[#EAE4DC] text-[#9CA3AF] border-[#EAE4DC] cursor-not-allowed'
            }`}
          >
            {t.monoPayFineBtn}
          </button>
          {localPlayer.getOutOfJailCards > 0 && (
            <button
              type="button"
              data-testid="monopoly-jail-card-btn"
              disabled={isBusy}
              onClick={() => dispatchAction({ type: 'USE_JAIL_CARD' })}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-extrabold bg-[#E6F6EF] hover:bg-[#D1F2E4] text-[#15803D] border border-[#BBF7D0] cursor-pointer"
            >
              <JailFreeKeySvg className="w-3.5 h-3.5" />
              <span>{t.monoUseJailCardBtn}</span>
            </button>
          )}
        </div>
      )}

      {/* Ergonomic Bottom Action Bar */}
      <div
        data-testid="monopoly-bottom-bar"
        className={`pwa-safe-bottom-lg shrink-0 w-full max-w-3xl mx-auto px-2.5 sm:px-4 flex items-center gap-2 ${
          isFullscreen ? 'pt-0.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]' : 'pt-1 pb-4'
        }`}
      >
        <button
          type="button"
          data-testid="monopoly-open-properties"
          onClick={() => setPropertiesOpen(true)}
          className="tactile-btn-cream min-h-[46px] inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-2xl text-xs font-extrabold text-[#1F242D] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Briefcase className="w-4 h-4 text-[#D97706] shrink-0" />
          <span className="hidden sm:inline">{t.monoPropertiesBtn}</span>
          <span className="px-1.5 py-0.5 rounded-full bg-[#FAF7F2] border border-[#EAE4DC] text-[10px] font-black tabular-nums">
            {localOwnedCount}
          </span>
        </button>

        <div className="flex-1 min-w-0 flex items-center justify-center">
          {myDebt && localPlayer ? (
            localPlayer.cash >= myDebt.amount ? (
              <button
                type="button"
                data-testid="monopoly-pay-debt-btn"
                onClick={() => dispatchAction({ type: 'PAY_DEBT' })}
                className="w-full max-w-[280px] min-h-[46px] px-4 py-2 rounded-2xl bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-extrabold shadow-md inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>
                  {t.monoPayDebtBtn} ({formatMonopolyCash(myDebt.amount)})
                </span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="monopoly-bankrupt-btn"
                onClick={() => dispatchAction({ type: 'DECLARE_BANKRUPTCY' })}
                className="w-full max-w-[280px] min-h-[46px] px-4 py-2 rounded-2xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-sm font-extrabold shadow-md inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Flag className="w-4 h-4 shrink-0" />
                <span>{t.monoBankruptBtn}</span>
              </button>
            )
          ) : isMyTurn && state.phase === 'WAIT_ROLL' ? (
            <button
              type="button"
              data-testid="monopoly-roll-btn"
              disabled={isBusy}
              onClick={() => dispatchAction({ type: 'ROLL_DICE' })}
              className={`w-full max-w-[290px] min-h-[46px] px-3 sm:px-4 py-2 rounded-2xl text-xs sm:text-sm font-extrabold tracking-wide inline-flex items-center justify-center gap-1.5 sm:gap-2 transition-all whitespace-nowrap ${
                isBusy
                  ? 'bg-[#EAE4DC] text-[#6B7280] cursor-wait'
                  : 'tactile-btn-coral btn-shine cursor-pointer'
              }`}
            >
              <Dices className="w-4 h-4 shrink-0" />
              <span>{isRolling ? t.monoRollingBtn : t.monoRollBtn}</span>
            </button>
          ) : isMyTurn && state.phase === 'MANAGE_TURN' && !isBusy ? (
            <button
              type="button"
              data-testid="monopoly-end-turn-btn"
              disabled={isBusy}
              onClick={() => dispatchAction({ type: 'END_TURN' })}
              className="w-full max-w-[290px] min-h-[46px] px-4 py-2 rounded-2xl text-xs sm:text-sm font-extrabold tracking-wide bg-[#1F242D] hover:bg-[#313846] text-white border-b-4 border-[#0E1117] shadow-md inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <Check className="w-4 h-4 shrink-0" />
              <span>{t.monoEndTurnBtn}</span>
            </button>
          ) : (
            <div
              data-testid="monopoly-turn-status"
              className="w-full max-w-[290px] min-h-[44px] px-3.5 py-2 rounded-2xl bg-white/90 border border-[#EAE4DC] text-xs font-extrabold text-[#5B21B6] shadow-2xs inline-flex items-center justify-center gap-1.5 truncate"
            >
              {state.phase === 'GAME_OVER' ? (
                <>
                  <Trophy className="w-4 h-4 text-[#D97706] shrink-0" />
                  <span className="truncate">{t.monoWinnerTitle}</span>
                </>
              ) : isBusy ? (
                <>
                  <Dices className="w-4 h-4 text-[#FF6B57] shrink-0" />
                  <span className="truncate">{t.monoRollingBtn}</span>
                </>
              ) : isAIMode && state.turn !== 'host' ? (
                <>
                  <Bot className="w-4 h-4 text-[#7C5CFC] shrink-0" />
                  <span className="truncate">
                    {t.monoWaitingFor} {activePlayer?.name}
                  </span>
                </>
              ) : (
                <>
                  <Clock className="w-4 h-4 text-[#7C5CFC] shrink-0" />
                  <span className="truncate">
                    {t.monoWaitingFor} {activePlayer?.name}
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Dedicated clear spacer for Floating Chat Bubble */}
        <div className="w-[62px] sm:w-16 shrink-0" aria-hidden="true" />
      </div>

      {/* Modals & Drawers */}
      <MonopolyRulesModal open={rulesOpen} onClose={closeRules} />

      {activeCardModal && (
        <MonopolyCardRevealModal
          card={activeCardModal}
          drawerName={state.players[activeCardModal.playerId]?.name ?? ''}
          flipKey={cardFlipSeq}
          onContinue={() => setActiveCardModal(null)}
        />
      )}

      {showBuyModal && (
        <MonopolyDeedModal
          state={state}
          spaceIndex={state.pendingSpaceIndex}
          mode="buy"
          localPlayerId={localPlayerId}
          onBuy={() => dispatchAction({ type: 'BUY_PROPERTY' })}
          onAuction={() => dispatchAction({ type: 'DECLINE_PROPERTY' })}
        />
      )}

      {inspectedSpace !== null && !showBuyModal && !activeCardModal && (
        <MonopolyDeedModal
          state={state}
          spaceIndex={inspectedSpace}
          mode="inspect"
          localPlayerId={localPlayerId}
          onClose={() => setInspectedSpace(null)}
        />
      )}

      {showAuctionModal && (
        <MonopolyAuctionModal
          state={state}
          localPlayerId={localPlayerId}
          onPlaceBid={(amount) => dispatchAction({ type: 'PLACE_BID', amount })}
          onPass={() => dispatchAction({ type: 'PASS_AUCTION' })}
        />
      )}

      <MonopolyPropertiesDrawer
        open={propertiesOpen}
        state={state}
        localPlayerId={localPlayerId}
        onBuildHouse={(spaceIndex) => dispatchAction({ type: 'BUILD_HOUSE', spaceIndex })}
        onSellHouse={(spaceIndex) => dispatchAction({ type: 'SELL_HOUSE', spaceIndex })}
        onMortgage={(spaceIndex) => dispatchAction({ type: 'MORTGAGE_PROPERTY', spaceIndex })}
        onUnmortgage={(spaceIndex) => dispatchAction({ type: 'UNMORTGAGE_PROPERTY', spaceIndex })}
        onClose={() => setPropertiesOpen(false)}
      />

      <MonopolyTradeModal
        open={tradeOpen}
        state={state}
        localPlayerId={localPlayerId}
        onPropose={(payload) => dispatchAction({ type: 'PROPOSE_TRADE', ...payload })}
        onAccept={() => dispatchAction({ type: 'ACCEPT_TRADE' })}
        onDecline={() => dispatchAction({ type: 'DECLINE_TRADE' })}
        onCounter={(payload) => dispatchAction({ type: 'COUNTER_TRADE', ...payload })}
        onClose={closeTrade}
      />

      {/* Victory Modal */}
      {state.phase === 'GAME_OVER' && state.winner && !isBusy && state.players[state.winner] && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="monopoly-victory-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F242D]/50 p-4"
        >
          <div className="tactile-card w-full max-w-sm max-h-[85dvh] overflow-y-auto rounded-3xl bg-[#FFFDF9] p-5 sm:p-6 text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-3xl bg-[#FEF6DC] border border-[#F3E3BE] flex items-center justify-center text-[#D97706] shadow-xs">
              <Trophy className="w-8 h-8" />
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-extrabold uppercase tracking-widest text-[#FF6B57]">
                {t.monoWinnerTitle}
              </p>
              <div className="flex items-center justify-center gap-2">
                <span className="w-9 h-9 shrink-0">
                  <MonopolyTokenSvg
                    token={state.players[state.winner].token}
                    accentColor={MONOPOLY_PLAYER_ACCENTS[state.winner] ?? '#FF6B57'}
                  />
                </span>
                <h2 className="font-deed-serif text-2xl font-extrabold text-[#1F242D]">
                  {state.players[state.winner].name}
                </h2>
              </div>
              {state.winReason && (
                <p className="text-xs sm:text-sm text-[#6B7280]">{state.winReason}</p>
              )}
            </div>

            <div className="rounded-2xl bg-[#FAF7F2] border border-[#EAE4DC] p-3.5 grid grid-cols-2 gap-2 text-xs tabular-nums">
              <div className="flex flex-col items-center gap-1">
                <p className="text-[#6B7280] font-semibold">{t.monoNetWorthLabel}</p>
                <BanknoteBadge
                  amount={calculatePlayerNetWorth(state, state.winner)}
                  className="text-sm"
                />
              </div>
              <div className="flex flex-col items-center justify-center gap-1">
                <p className="text-[#6B7280] font-semibold">{t.monoPropertiesBtn}</p>
                <p className="text-base font-extrabold text-[#1F242D]">
                  {getOwnedSpaces(state, state.winner).length}
                </p>
              </div>
            </div>

            {isHost ? (
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  data-testid="monopoly-play-again-btn"
                  onClick={handlePlayAgain}
                  className="tactile-btn-coral min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-2xl text-sm font-extrabold cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{t.monoPlayAgain}</span>
                </button>
                <button
                  type="button"
                  data-testid="monopoly-victory-menu-btn"
                  onClick={onReturnToRoomMenu}
                  className="tactile-btn-cream min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-2xl text-sm font-extrabold text-[#1F242D] cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
                  <span>{t.lobbyShort}</span>
                </button>
              </div>
            ) : (
              <p className="rounded-2xl bg-[#EFE9FB] border border-[#DDD4F7] px-3.5 py-2.5 inline-flex items-center justify-center gap-1.5 text-xs font-extrabold text-[#5B21B6]">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>{t.roomMenuGuestWaitingBadge}</span>
              </p>
            )}

            <div className="pt-1 flex justify-center">
              <AdsterraIframeBanner variant="300x250" testId="monopoly-victory-ad" />
            </div>
          </div>
        </div>
      )}

      {/* Pre-Match 3D Dice Skin Setup Overlay */}
      <PreMatchSetupOverlay
        open={showPreMatchSetup}
        mode="dice"
        selectedDiceSkin={localDiceSkin}
        onSelectDiceSkin={(skin) => onSelectDiceSkin?.(skin)}
        isHostOrAi={isHostOrAi}
        onConfirm={() => setConfirmedMatchId(state.matchId)}
      />
    </main>
  );
}
