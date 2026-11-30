import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Briefcase,
  Check,
  Clock,
  Dices,
  Flag,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import { MONOPOLY_GO_SALARY, MONOPOLY_JAIL_FINE } from '../../game/monopolyData';
import {
  buildMonopolyMoveTimeline,
  MONOPOLY_DICE_ROLL_MS,
} from '../../game/monopolyAnimation';
import {
  applyMonopolyAction,
  calculatePlayerNetWorth,
  createInitialMonopolyState,
  getOwnedSpaces,
  shouldAcceptIncomingMonopolyState,
} from '../../game/monopolyLogic';
import { decideNextAIAction } from '../../game/monopolyAI';
import type {
  MonopolyAction,
  MonopolyLastCard,
  MonopolyPlayerId,
  MonopolyState,
} from '../../game/monopolyTypes';
import type { ConnectionMode, PeerMessage } from '../../types/duoplay';
import { soundFx } from '../../utils/soundFx';
import { formatMonopolyCash } from './monopolyArtMeta';
import {
  BanknoteBadge,
  IsometricHouseSvg,
  JailFreeKeySvg,
  MonopolyTokenSvg,
} from './MonopolyBoardArtwork';
import { MonopolyBoard } from './MonopolyBoard';
import { MonopolyCardRevealModal } from './MonopolyCardRevealModal';
import { MonopolyRulesModal } from './MonopolyRulesModal';
import { MonopolyDeedModal } from './MonopolyDeedModal';
import { MonopolyAuctionModal } from './MonopolyAuctionModal';
import { MonopolyPropertiesDrawer } from './MonopolyPropertiesDrawer';
import { MonopolyTradeModal } from './MonopolyTradeModal';

interface MonopolyGameViewProps {
  localName: string;
  partnerName: string;
  connectionMode: ConnectionMode;
  roomMonopolyState: MonopolyState | null;
  onCommitMonopolyState: (state: MonopolyState, scores?: Record<string, number>) => Promise<void>;
  onRecordVictory: () => void;
  onSendPeerMessage: (msg: PeerMessage) => void;
  registerPeerHandler: (handler: ((msg: PeerMessage) => void) | null) => void;
  onReturnToRoomMenu: () => void;
  rulesOpen?: boolean;
  onCloseRules?: () => void;
  tradeOpen?: boolean;
  onCloseTrade?: () => void;
  onCanOpenTradeChange?: (canOpen: boolean) => void;
}

interface FloatingCashDelta {
  id: number;
  playerId: MonopolyPlayerId;
  amount: number;
}

export function MonopolyGameView({
  localName,
  partnerName,
  connectionMode,
  roomMonopolyState,
  onCommitMonopolyState,
  onRecordVictory,
  onSendPeerMessage,
  registerPeerHandler,
  onReturnToRoomMenu,
  rulesOpen: controlledRulesOpen,
  onCloseRules,
  tradeOpen: controlledTradeOpen,
  onCloseTrade,
  onCanOpenTradeChange,
}: MonopolyGameViewProps) {
  const isAIMode = connectionMode === 'solo';
  const isHost = connectionMode === 'p2p-host' || isAIMode;
  const localPlayerId: MonopolyPlayerId = connectionMode === 'p2p-guest' ? 'guest' : 'host';

  const [state, setState] = useState<MonopolyState>(() => {
    if (roomMonopolyState) return roomMonopolyState;
    return createInitialMonopolyState(
      isHost ? localName || 'Host' : partnerName || 'Host',
      isAIMode ? 'Camille IA' : isHost ? partnerName || 'Guest' : localName || 'Guest',
      'hat',
      'car',
      Date.now(),
    );
  });

  const stateRef = useRef<MonopolyState>(state);
  stateRef.current = state;

  // Visual synchronized animation states
  const [displayPositions, setDisplayPositions] = useState<Record<MonopolyPlayerId, number>>({
    host: state.players.host.position,
    guest: state.players.guest.position,
  });
  const [displayCash, setDisplayCash] = useState<Record<MonopolyPlayerId, number>>({
    host: state.players.host.cash,
    guest: state.players.guest.cash,
  });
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

  // Modals & Drawers
  const [internalRulesOpen, setInternalRulesOpen] = useState(false);
  const [propertiesOpen, setPropertiesOpen] = useState(false);
  const [internalTradeOpen, setInternalTradeOpen] = useState(false);
  const [inspectedSpace, setInspectedSpace] = useState<number | null>(null);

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
      timersRef.current = timersRef.current.filter((t) => t !== id);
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

  // Clean up all timers strictly on unmount
  useEffect(() => {
    return () => {
      clearScheduledTimers();
    };
  }, [clearScheduledTimers]);

  const spawnCashDelta = useCallback((playerId: MonopolyPlayerId, amount: number) => {
    if (amount === 0) return;
    const id = cashDeltaIdRef.current++;
    setCashDeltas((prev) => [...prev.slice(-4), { id, playerId, amount }]);
    window.setTimeout(() => {
      setCashDeltas((prev) => prev.filter((item) => item.id !== id));
    }, 1500);
  }, []);

  const syncDisplayCashWithDeltas = useCallback(
    (targetHostCash: number, targetGuestCash: number) => {
      const prev = displayCashRef.current;
      const hostDiff = targetHostCash - prev.host;
      const guestDiff = targetGuestCash - prev.guest;
      if (hostDiff !== 0) spawnCashDelta('host', hostDiff);
      if (guestDiff !== 0) spawnCashDelta('guest', guestDiff);
      if (hostDiff !== 0 || guestDiff !== 0) {
        const next = { host: targetHostCash, guest: targetGuestCash };
        displayCashRef.current = next;
        setDisplayCash(next);
      }
    },
    [spawnCashDelta],
  );

  // Mirror playing / gameover to document.body.dataset.state for testability
  useEffect(() => {
    document.body.dataset.state = state.phase === 'GAME_OVER' ? 'gameover' : 'playing';
  }, [state.phase]);

  // Record victory once per matchId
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

  // Accept incoming authoritative Firestore state updates (strictly monotonic stateVersion)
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
        setDisplayPositions({
          host: roomMonopolyState.players.host.position,
          guest: roomMonopolyState.players.guest.position,
        });
        const freshCash = {
          host: roomMonopolyState.players.host.cash,
          guest: roomMonopolyState.players.guest.cash,
        };
        displayCashRef.current = freshCash;
        setDisplayCash(freshCash);
        setRevealedEventText(roomMonopolyState.lastEventText);
        setRevealedCard(roomMonopolyState.lastCard);
      }
      setState(roomMonopolyState);
    }
  }, [roomMonopolyState, clearScheduledTimers]);

  // Gentle auto-dismiss for AI-drawn Chance / Community Chest 3D flip cards so AI mode never stalls
  useEffect(() => {
    if (!activeCardModal) return;
    if (!isAIMode || activeCardModal.playerId !== 'guest') return;
    const timer = window.setTimeout(() => {
      setActiveCardModal((cur) => (cur?.id === activeCardModal.id ? null : cur));
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [activeCardModal, isAIMode]);

  // Calm, synchronized 3-stage animation pipeline:
  // 1) 1000ms decelerating 3D dice roll + 350ms settle pause
  // 2) 300ms/tile stepping with vertical bounce, priority z-index, and live +$200 GO trigger
  // 3) 300ms landing pause before revealing 3D-Flip Chance/Chest card, Buy modal, and rent/tax cash deltas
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
      const targetHostCash = state.players.host.cash;
      const targetGuestCash = state.players.guest.cash;
      const targetHostPos = state.players.host.position;
      const targetGuestPos = state.players.guest.position;

      setIsAnimatingMove(timeline.steps.length > 0);
      setIsPostLandingPause(true);

      if (activeAnim && timeline.steps.length > 0) {
        scheduleTimeout(() => {
          setMovingPlayerId(activeAnim.playerId);
        }, timeline.moveStartMs);

        // Show compact center card reminder right before secondary leg starts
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
              setStepHopTick((t) => t + 1);
              soundFx.click();
            }
            if (step.passedGo) {
              const cur = displayCashRef.current;
              const nextVal = cur[activeAnim.playerId] + MONOPOLY_GO_SALARY;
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
          setDisplayPositions({
            host: targetHostPos,
            guest: targetGuestPos,
          });
        }, timeline.arrivalMs);
      } else {
        setDisplayPositions({
          host: targetHostPos,
          guest: targetGuestPos,
        });
      }

      // After the natural 300ms landing pause, trigger 3D Flip Card Modal (if a new card was drawn)
      // and reveal Buy/Event modals + remaining rent/tax/card cash deltas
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
        syncDisplayCashWithDeltas(targetHostCash, targetGuestCash);
      }, timeline.revealModalMs);

      return;
    }

    // Non-roll state transitions (buy property, auction win, houses, mortgage, trade, jail fine, end turn)
    if (!isSequenceRunningRef.current) {
      setDisplayPositions({
        host: state.players.host.position,
        guest: state.players.guest.position,
      });
      setRevealedEventText(state.lastEventText);
      setRevealedCard(state.lastCard);
      syncDisplayCashWithDeltas(state.players.host.cash, state.players.guest.cash);
    }
  }, [
    state.diceRollSeq,
    state.lastMoveAnim,
    state.stateVersion,
    state.lastEventText,
    state.lastCard,
    state.players.host.cash,
    state.players.guest.cash,
    state.players.host.position,
    state.players.guest.position,
    clearScheduledTimers,
    scheduleTimeout,
    spawnCashDelta,
    syncDisplayCashWithDeltas,
  ]);

  // Authoritative state dispatch: Host applies directly & commits to Firestore; Guest sends MONOPOLY_ACTION
  const dispatchAction = useCallback(
    (action: MonopolyAction, explicitActor?: MonopolyPlayerId) => {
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
          action,
        });
      }
    },
    [isHost, isAIMode, localPlayerId, onCommitMonopolyState, onSendPeerMessage],
  );

  // Register Guest -> Host peer action handler
  useEffect(() => {
    if (!isHost || isAIMode) {
      registerPeerHandler(null);
      return;
    }
    const handler = (msg: PeerMessage) => {
      if (msg.type === 'MONOPOLY_ACTION' && msg.action) {
        dispatchAction(msg.action, 'guest');
      }
    };
    registerPeerHandler(handler);
    return () => registerPeerHandler(null);
  }, [isHost, isAIMode, dispatchAction, registerPeerHandler]);

  const isBusy = isRolling || isAnimatingMove || isPostLandingPause;

  // Smart AI loop in Solo AI mode (pauses during calm animations and active 3D card flip modal)
  useEffect(() => {
    if (!isAIMode) return;
    if (state.phase === 'GAME_OVER') return;
    if (isBusy || activeCardModal) return;

    const aiAction = decideNextAIAction(state, 'guest');
    if (!aiAction) return;

    const delayMs = aiAction.type === 'ROLL_DICE' ? 760 : 620;
    const timer = window.setTimeout(() => {
      const latest = stateRef.current;
      const verified = decideNextAIAction(latest, 'guest');
      if (verified) {
        dispatchAction(verified, 'guest');
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [isAIMode, state, isBusy, activeCardModal, dispatchAction]);

  const handlePlayAgain = useCallback(() => {
    if (!isHost) return;
    soundFx.click();
    clearScheduledTimers();
    isSequenceRunningRef.current = false;
    const cur = stateRef.current;
    const fresh = createInitialMonopolyState(
      cur.players.host.name,
      cur.players.guest.name,
      cur.players.host.token,
      cur.players.guest.token,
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
    setDisplayPositions({ host: 0, guest: 0 });
    const freshCash = { host: fresh.players.host.cash, guest: fresh.players.guest.cash };
    displayCashRef.current = freshCash;
    setDisplayCash(freshCash);
    setRevealedEventText(fresh.lastEventText);
    setRevealedCard(null);
    if (!isAIMode) {
      void onCommitMonopolyState(fresh);
    }
  }, [isHost, isAIMode, clearScheduledTimers, onCommitMonopolyState]);

  const hostOwnedCount = useMemo(() => getOwnedSpaces(state, 'host').length, [state]);
  const guestOwnedCount = useMemo(() => getOwnedSpaces(state, 'guest').length, [state]);
  const localOwnedCount = localPlayerId === 'host' ? hostOwnedCount : guestOwnedCount;

  const canOpenTrade =
    !isBusy &&
    !activeCardModal &&
    state.phase !== 'GAME_OVER' &&
    state.phase !== 'AUCTION' &&
    state.phase !== 'BUY_OR_AUCTION' &&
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

  // Wait for full dice roll + stepping + 300ms landing pause + card modal dismiss before Buy/Auction
  const showBuyModal =
    state.phase === 'BUY_OR_AUCTION' &&
    state.pendingSpaceIndex !== null &&
    !isBusy &&
    !activeCardModal;

  const showAuctionModal = state.phase === 'AUCTION' && !isBusy && !activeCardModal;

  return (
    <main
      data-testid="monopoly-game-view"
      className="flex-1 min-h-0 w-full flex flex-col bg-[#FAF7F2] text-[#1F242D] overflow-hidden"
    >
      {/* Minimalist 2-Player Strip right below the Top Bar: [Avatar] Nom • $1,500 */}
      <div className="shrink-0 w-full max-w-3xl mx-auto px-2 sm:px-4 pt-1 pb-0.5">
        <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
          {(['host', 'guest'] as MonopolyPlayerId[]).map((pid) => {
            const p = state.players[pid];
            const isTurn = state.turn === pid && state.phase !== 'GAME_OVER';
            const count = pid === 'host' ? hostOwnedCount : guestOwnedCount;
            const playerDeltas = cashDeltas.filter((d) => d.playerId === pid);
            const accentHex = pid === 'host' ? '#FF6B57' : '#7C5CFC';
            const accentBorder =
              pid === 'host'
                ? isTurn
                  ? 'border-[#FF6B57] ring-2 ring-[#FF6B57]/20 bg-white'
                  : 'border-[#EAE4DC] bg-[#FFFDF9]/90'
                : isTurn
                  ? 'border-[#7C5CFC] ring-2 ring-[#7C5CFC]/20 bg-white'
                  : 'border-[#EAE4DC] bg-[#FFFDF9]/90';

            return (
              <div
                key={pid}
                data-testid={`monopoly-hud-${pid}`}
                className={`relative min-w-0 rounded-full border px-2 sm:px-3 py-1 shadow-2xs flex items-center justify-between gap-1.5 transition-all ${accentBorder}`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-[#FAF7F2] border border-[#EAE4DC] flex items-center justify-center p-0.5 shrink-0">
                    <MonopolyTokenSvg token={p.token} accentColor={accentHex} />
                  </span>
                  <span className="text-[11px] sm:text-xs font-extrabold text-[#1F242D] truncate">
                    {p.name}
                  </span>
                  {p.inJail && (
                    <span className="px-1 rounded-xs bg-[#FEF2F2] text-[#DC2626] text-[8.5px] font-black shrink-0">
                      PRISON
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0 leading-none">
                  <span className="text-[#D6CBBB] text-[10px]" aria-hidden="true">
                    •
                  </span>
                  <BanknoteBadge
                    amount={displayCash[pid]}
                    testId={`monopoly-cash-${pid}`}
                    className="text-[10.5px] sm:text-xs"
                  />
                  <span className="hidden sm:inline-flex items-center gap-0.5 text-[10px] font-bold text-[#6B7280] tabular-nums">
                    <IsometricHouseSvg className="w-3.5 h-3.5 shrink-0" />
                    <span>{count}</span>
                  </span>
                  {p.getOutOfJailCards > 0 && (
                    <span
                      className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#B45309] tabular-nums"
                      title="Carte Libéré de Prison"
                    >
                      <JailFreeKeySvg className="w-3 h-3 shrink-0" />
                      <span>{p.getOutOfJailCards}</span>
                    </span>
                  )}
                </div>

                {/* Floating Animated Pastel Banknote Money Deltas (+$200 / -$150) */}
                {playerDeltas.map((delta) => (
                  <BanknoteBadge
                    key={delta.id}
                    amount={delta.amount}
                    signed
                    tone={delta.amount > 0 ? 'gain' : 'loss'}
                    testId={`monopoly-cash-delta-${pid}`}
                    className="pointer-events-none absolute -top-2.5 right-2 z-30 text-[10px] sm:text-xs shadow-md monopoly-cash-float"
                  />
                ))}
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Maximized Responsive Square Board Container (~70%+ of mobile viewport!) */}
      <div className="flex-1 min-h-0 w-full flex items-center justify-center px-1 sm:px-2 py-0.5 sm:py-1 overflow-hidden [container-type:size]">
        <div className="w-[min(100cqw,100cqh)] h-[min(100cqw,100cqh)] flex items-center justify-center">
          <MonopolyBoard
            state={state}
            displayPositions={displayPositions}
            movingPlayerId={movingPlayerId}
            stepHopTick={stepHopTick}
            isTeleportStep={isTeleportStep}
            localPlayerId={localPlayerId}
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

      {/* Optional Debt Warning / Jail Quick Options directly above the Bottom Action Dock */}
      {myDebt && !isBusy && (
        <div className="shrink-0 px-3 pt-0.5 flex items-center justify-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[11px] font-extrabold text-[#B91C1C]">
            <Flag className="w-3.5 h-3.5 shrink-0" />
            <span>
              Dette {formatMonopolyCash(myDebt.amount)} — hypothèque dans Propriétés ou déclare
              faillite.
            </span>
          </div>
        </div>
      )}

      {isMyTurn && state.phase === 'WAIT_ROLL' && localPlayer.inJail && !myDebt && (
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
            Payer ${MONOPOLY_JAIL_FINE}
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
              <span>Carte Prison</span>
            </button>
          )}
        </div>
      )}

      {/* Ergonomic Bottom Action Zone: Left [💼 Propriétés] · Center [🎲 LANCER LES DÉS] · Right [Clear Chat Spacer] */}
      <div
        data-testid="monopoly-bottom-bar"
        className="shrink-0 w-full max-w-3xl mx-auto px-2.5 sm:px-4 pt-1 pb-5 sm:pb-4 flex items-center gap-2"
      >
        {/* Left: Discreet "💼 Propriétés" button */}
        <button
          type="button"
          data-testid="monopoly-open-properties"
          onClick={() => setPropertiesOpen(true)}
          className="min-h-[48px] inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-2xl bg-white hover:bg-[#FEF6DC] border border-[#EAE4DC] text-xs font-extrabold text-[#1F242D] shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Briefcase className="w-4 h-4 text-[#D97706] shrink-0" />
          <span className="hidden sm:inline">Propriétés</span>
          <span className="px-1.5 py-0.5 rounded-full bg-[#FAF7F2] border border-[#EAE4DC] text-[10px] font-black tabular-nums">
            {localOwnedCount}
          </span>
        </button>

        {/* Center: Primary Ergonomic Coral Roll / End Turn / Debt Button */}
        <div className="flex-1 min-w-0 flex items-center justify-center">
          {myDebt ? (
            localPlayer.cash >= myDebt.amount ? (
              <button
                type="button"
                data-testid="monopoly-pay-debt-btn"
                onClick={() => dispatchAction({ type: 'PAY_DEBT' })}
                className="w-full max-w-[280px] min-h-[48px] px-4 py-2 rounded-2xl bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-extrabold shadow-md inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Payer ${myDebt.amount}</span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="monopoly-bankrupt-btn"
                onClick={() => dispatchAction({ type: 'DECLARE_BANKRUPTCY' })}
                className="w-full max-w-[280px] min-h-[48px] px-4 py-2 rounded-2xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-sm font-extrabold shadow-md inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Flag className="w-4 h-4 shrink-0" />
                <span>Déclarer faillite</span>
              </button>
            )
          ) : isMyTurn && state.phase === 'WAIT_ROLL' ? (
            <button
              type="button"
              data-testid="monopoly-roll-btn"
              disabled={isBusy}
              onClick={() => dispatchAction({ type: 'ROLL_DICE' })}
              className={`w-full max-w-[290px] min-h-[48px] px-3 sm:px-4 py-2 rounded-2xl text-xs sm:text-sm font-extrabold uppercase tracking-wide inline-flex items-center justify-center gap-1.5 sm:gap-2 transition-all whitespace-nowrap ${
                isBusy
                  ? 'bg-[#EAE4DC] text-[#6B7280] cursor-wait'
                  : 'btn-shine bg-[#FF6B57] hover:bg-[#F25743] text-white shadow-[0_8px_22px_rgba(255,107,87,0.38)] hover:-translate-y-0.5 active:scale-98 cursor-pointer'
              }`}
            >
              <Dices className="w-4 h-4 shrink-0" />
              <span>
                {isRolling
                  ? 'Lancer en cours…'
                  : isBusy
                    ? 'Déplacement…'
                    : localPlayer.inJail
                      ? `Double (${localPlayer.jailTurns + 1}/3)`
                      : state.extraRollPending
                        ? 'Rejouer (Double !)'
                        : 'Lancer les dés'}
              </span>
            </button>
          ) : isMyTurn && state.phase === 'MANAGE_TURN' && !isBusy ? (
            <button
              type="button"
              data-testid="monopoly-end-turn-btn"
              disabled={isBusy}
              onClick={() => dispatchAction({ type: 'END_TURN' })}
              className="w-full max-w-[290px] min-h-[48px] px-4 py-2 rounded-2xl text-xs sm:text-sm font-extrabold uppercase tracking-wide bg-[#1F242D] hover:bg-[#313846] text-white shadow-md inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <Check className="w-4 h-4 shrink-0" />
              <span>Fin du tour</span>
            </button>
          ) : (
            <div
              data-testid="monopoly-turn-status"
              className="w-full max-w-[290px] min-h-[46px] px-3.5 py-2 rounded-2xl bg-white/90 border border-[#EAE4DC] text-xs font-extrabold text-[#5B21B6] shadow-2xs inline-flex items-center justify-center gap-1.5 truncate"
            >
              {state.phase === 'GAME_OVER' ? (
                <>
                  <Trophy className="w-4 h-4 text-[#D97706] shrink-0" />
                  <span className="truncate">Partie terminée !</span>
                </>
              ) : isBusy ? (
                <>
                  <Dices className="w-4 h-4 text-[#FF6B57] shrink-0" />
                  <span className="truncate">
                    {isRolling ? 'Lancer des dés…' : 'Déplacement…'}
                  </span>
                </>
              ) : isAIMode && state.turn === 'guest' ? (
                <>
                  <Bot className="w-4 h-4 text-[#7C5CFC] shrink-0" />
                  <span className="truncate">{activePlayer.name} joue…</span>
                </>
              ) : (
                <>
                  <Clock className="w-4 h-4 text-[#7C5CFC] shrink-0" />
                  <span className="truncate">Tour de {activePlayer.name}…</span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Right: Dedicated Clear Spacer for Floating Chat Bubble (zero overlap!) */}
        <div className="w-[74px] sm:w-16 shrink-0" aria-hidden="true" />
      </div>

      {/* MODALS & DRAWERS */}
      <MonopolyRulesModal open={rulesOpen} onClose={closeRules} />

      {/* Animated 3D-Flip Chance / Community Chest Card Reveal Modal */}
      {activeCardModal && (
        <MonopolyCardRevealModal
          card={activeCardModal}
          drawerName={state.players[activeCardModal.playerId].name}
          flipKey={cardFlipSeq}
          onContinue={() => setActiveCardModal(null)}
        />
      )}

      {/* Buy / Auction Decision Modal (opens cleanly after 300ms pause & card modal dismiss) */}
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

      {/* Tap-to-Inspect Title Deed Modal */}
      {inspectedSpace !== null && !showBuyModal && !activeCardModal && (
        <MonopolyDeedModal
          state={state}
          spaceIndex={inspectedSpace}
          mode="inspect"
          localPlayerId={localPlayerId}
          onClose={() => setInspectedSpace(null)}
        />
      )}

      {/* Quick Auction Modal */}
      {showAuctionModal && (
        <MonopolyAuctionModal
          state={state}
          localPlayerId={localPlayerId}
          onPlaceBid={(amount) => dispatchAction({ type: 'PLACE_BID', amount })}
          onPass={() => dispatchAction({ type: 'PASS_AUCTION' })}
        />
      )}

      {/* My Properties Slide-Over Drawer */}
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

      {/* Trade Modal (Proposal, Incoming Offer, Counter-Offer) */}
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

      {/* VICTORY MODAL */}
      {state.phase === 'GAME_OVER' && state.winner && !isBusy && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="monopoly-victory-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F242D]/50 p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-[#FFFDF9] border-2 border-[#D6CBBB] shadow-[0_24px_64px_rgba(31,36,45,0.28)] p-6 text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-3xl bg-[#FEF6DC] border border-[#F3E3BE] flex items-center justify-center text-[#D97706] shadow-xs">
              <Trophy className="w-8 h-8" />
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-extrabold uppercase tracking-widest text-[#FF6B57]">
                Champion Monopoly
              </p>
              <div className="flex items-center justify-center gap-2">
                <span className="w-9 h-9 shrink-0">
                  <MonopolyTokenSvg
                    token={state.players[state.winner].token}
                    accentColor={state.winner === 'host' ? '#FF6B57' : '#7C5CFC'}
                  />
                </span>
                <h2 className="font-deed-serif text-2xl font-extrabold text-[#1F242D]">
                  {state.players[state.winner].name} gagne !
                </h2>
              </div>
              {state.winReason && (
                <p className="text-xs sm:text-sm text-[#6B7280]">{state.winReason}</p>
              )}
            </div>

            <div className="rounded-2xl bg-[#FAF7F2] border border-[#EAE4DC] p-3.5 grid grid-cols-2 gap-2 text-xs tabular-nums">
              <div className="flex flex-col items-center gap-1">
                <p className="text-[#6B7280] font-semibold">Patrimoine final</p>
                <BanknoteBadge
                  amount={calculatePlayerNetWorth(state, state.winner)}
                  className="text-sm"
                />
              </div>
              <div className="flex flex-col items-center justify-center gap-1">
                <p className="text-[#6B7280] font-semibold">Propriétés</p>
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
                  className="min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#FF6B57] hover:bg-[#F25743] text-white text-sm font-extrabold shadow-sm cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Rejouer</span>
                </button>
                <button
                  type="button"
                  data-testid="monopoly-victory-menu-btn"
                  onClick={onReturnToRoomMenu}
                  className="min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#FAF7F2] hover:bg-[#EFE9FB] text-[#1F242D] border border-[#EAE4DC] text-sm font-extrabold cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Menu</span>
                </button>
              </div>
            ) : (
              <p className="rounded-2xl bg-[#EFE9FB] border border-[#DDD4F7] px-3.5 py-2.5 inline-flex items-center justify-center gap-1.5 text-xs font-extrabold text-[#5B21B6]">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>En attente que l&apos;hôte relance une partie ou revienne au Menu…</span>
              </p>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
