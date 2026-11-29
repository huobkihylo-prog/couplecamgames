import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Briefcase,
  Flag,
  Handshake,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import { MONOPOLY_TOKENS } from '../../game/monopolyData';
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
  MonopolyPlayerId,
  MonopolyState,
} from '../../game/monopolyTypes';
import type { ConnectionMode, PeerMessage } from '../../types/duoplay';
import { soundFx } from '../../utils/soundFx';
import { MonopolyBoard } from './MonopolyBoard';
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

  // Visual step-by-step animation positions
  const [displayPositions, setDisplayPositions] = useState<Record<MonopolyPlayerId, number>>({
    host: state.players.host.position,
    guest: state.players.guest.position,
  });
  const [isRolling, setIsRolling] = useState(false);
  const [isAnimatingMove, setIsAnimatingMove] = useState(false);

  // Modals & Drawers
  const [rulesOpen, setRulesOpen] = useState(false);
  const [propertiesOpen, setPropertiesOpen] = useState(false);
  const [tradeOpen, setTradeOpen] = useState(false);
  const [inspectedSpace, setInspectedSpace] = useState<number | null>(null);

  const lastAnimIdRef = useRef<number>(state.lastMoveAnim?.id ?? 0);
  const lastRollSeqRef = useRef<number>(state.diceRollSeq);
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

  // Clean up all timers strictly on unmount
  useEffect(() => {
    return () => {
      for (const id of timersRef.current) {
        window.clearTimeout(id);
      }
      timersRef.current = [];
    };
  }, []);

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
      setState(roomMonopolyState);
    }
  }, [roomMonopolyState]);

  // Smooth dice-roll + tile-by-tile token stepping animation whenever diceRollSeq or lastMoveAnim advances
  useEffect(() => {
    if (state.diceRollSeq > lastRollSeqRef.current) {
      lastRollSeqRef.current = state.diceRollSeq;
      setIsRolling(true);
      soundFx.click();
      scheduleTimeout(() => setIsRolling(false), 360);
    }

    const anim = state.lastMoveAnim;
    if (anim && anim.id > lastAnimIdRef.current && anim.steps.length > 0) {
      lastAnimIdRef.current = anim.id;
      setIsAnimatingMove(true);

      const stepMs = anim.isTeleport ? 60 : Math.min(115, Math.max(55, Math.floor(620 / anim.steps.length)));
      anim.steps.forEach((stepPos, idx) => {
        scheduleTimeout(() => {
          setDisplayPositions((prev) => ({
            ...prev,
            [anim.playerId]: stepPos,
          }));
          if (idx === anim.steps.length - 1) {
            setIsAnimatingMove(false);
          }
        }, 120 + idx * stepMs);
      });
    } else if (!anim) {
      setDisplayPositions({
        host: state.players.host.position,
        guest: state.players.guest.position,
      });
    }
  }, [
    state.diceRollSeq,
    state.lastMoveAnim,
    state.players.host.position,
    state.players.guest.position,
    scheduleTimeout,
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

  // Smart AI loop in Solo AI mode (cleanly pauses during animations and cleans up on unmount)
  useEffect(() => {
    if (!isAIMode) return;
    if (state.phase === 'GAME_OVER') return;
    if (isRolling || isAnimatingMove) return;

    const aiAction = decideNextAIAction(state, 'guest');
    if (!aiAction) return;

    const delayMs = aiAction.type === 'ROLL_DICE' ? 680 : 560;
    const timer = window.setTimeout(() => {
      const latest = stateRef.current;
      const verified = decideNextAIAction(latest, 'guest');
      if (verified) {
        dispatchAction(verified, 'guest');
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [isAIMode, state, isRolling, isAnimatingMove, dispatchAction]);

  const handlePlayAgain = useCallback(() => {
    if (!isHost) return;
    soundFx.click();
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
    recordedWinMatchRef.current = null;
    stateRef.current = fresh;
    setState(fresh);
    setDisplayPositions({ host: 0, guest: 0 });
    if (!isAIMode) {
      void onCommitMonopolyState(fresh);
    }
  }, [isHost, isAIMode, onCommitMonopolyState]);

  const hostOwnedCount = useMemo(() => getOwnedSpaces(state, 'host').length, [state]);
  const guestOwnedCount = useMemo(() => getOwnedSpaces(state, 'guest').length, [state]);
  const localOwnedCount = localPlayerId === 'host' ? hostOwnedCount : guestOwnedCount;

  const canOpenTrade =
    state.phase !== 'GAME_OVER' &&
    state.phase !== 'AUCTION' &&
    state.phase !== 'BUY_OR_AUCTION' &&
    (state.turn === localPlayerId ||
      (state.phase === 'RAISE_FUNDS' && state.debt?.debtor === localPlayerId));

  const showBuyModal =
    state.phase === 'BUY_OR_AUCTION' &&
    state.pendingSpaceIndex !== null &&
    !isRolling &&
    !isAnimatingMove;

  return (
    <main
      data-testid="monopoly-game-view"
      className="flex-1 min-h-0 w-full flex flex-col bg-[#FAF7F2] text-[#1F242D] overflow-hidden"
    >
      {/* Top Compact HUD: Player Cash Cards + Rules / Properties / Trade Controls */}
      <div className="shrink-0 w-full max-w-6xl mx-auto px-2.5 sm:px-5 pt-1.5 sm:pt-2 pb-1 sm:pb-1.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2">
        {/* 2 Player Status Cards */}
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-1.5 sm:gap-2 min-w-0 sm:flex-1">
          {(['host', 'guest'] as MonopolyPlayerId[]).map((pid) => {
            const p = state.players[pid];
            const isTurn = state.turn === pid && state.phase !== 'GAME_OVER';
            const count = pid === 'host' ? hostOwnedCount : guestOwnedCount;
            const accentBorder =
              pid === 'host'
                ? isTurn
                  ? 'border-[#FF6B57] ring-2 ring-[#FF6B57]/20'
                  : 'border-[#EAE4DC]'
                : isTurn
                  ? 'border-[#7C5CFC] ring-2 ring-[#7C5CFC]/20'
                  : 'border-[#EAE4DC]';

            return (
              <div
                key={pid}
                data-testid={`monopoly-hud-${pid}`}
                className={`min-w-0 sm:flex-1 sm:max-w-[230px] rounded-2xl bg-white border px-2 sm:px-2.5 py-1.5 shadow-2xs flex items-center gap-1.5 sm:gap-2 transition-all ${accentBorder}`}
              >
                <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-[#FAF7F2] border border-[#EAE4DC] flex items-center justify-center text-sm sm:text-base shrink-0">
                  {MONOPOLY_TOKENS[p.token].emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] sm:text-xs font-extrabold text-[#1F242D] truncate">
                      {p.name}
                    </span>
                    {pid === localPlayerId && (
                      <span className="text-[9px] font-bold text-[#6B7280] shrink-0">(You)</span>
                    )}
                    {p.inJail && (
                      <span className="px-1 py-0.2 rounded-sm bg-[#FEF2F2] text-[#DC2626] text-[9px] font-black shrink-0">
                        JAIL
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-extrabold tabular-nums">
                    <span className="text-[#15803D]" data-testid={`monopoly-cash-${pid}`}>
                      ${p.cash}
                    </span>
                    <span className="text-[10px] font-bold text-[#6B7280]">
                      🏠 {count}
                    </span>
                    {p.getOutOfJailCards > 0 && (
                      <span className="text-[10px] font-bold text-[#D97706]">🎟️{p.getOutOfJailCards}</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Utility Action Buttons: 📖 Rules, 💼 Properties, 🤝 Trade */}
        <div className="grid grid-cols-3 sm:flex sm:items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="monopoly-open-rules"
            onClick={() => setRulesOpen(true)}
            className="min-h-[34px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-white hover:bg-[#FFFDF9] border border-[#EAE4DC] text-[11px] sm:text-xs font-extrabold text-[#1F242D] shadow-2xs cursor-pointer transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#FF6B57] shrink-0" />
            <span>Rules</span>
          </button>

          <button
            type="button"
            data-testid="monopoly-open-properties"
            onClick={() => setPropertiesOpen(true)}
            className="min-h-[34px] sm:min-h-[36px] inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1 rounded-full bg-white hover:bg-[#FEF6DC] border border-[#EAE4DC] text-[11px] sm:text-xs font-extrabold text-[#1F242D] shadow-2xs cursor-pointer transition-colors"
          >
            <Briefcase className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
            <span>Properties</span>
            <span className="px-1.5 py-0.2 rounded-full bg-[#FAF7F2] border border-[#EAE4DC] text-[10px] tabular-nums">
              {localOwnedCount}
            </span>
          </button>

          <button
            type="button"
            data-testid="monopoly-open-trade"
            disabled={!canOpenTrade}
            onClick={() => setTradeOpen(true)}
            className={`min-h-[34px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full border text-[11px] sm:text-xs font-extrabold shadow-2xs transition-colors ${
              canOpenTrade
                ? 'bg-white hover:bg-[#E6F6EF] border-[#EAE4DC] text-[#1F242D] cursor-pointer'
                : 'bg-[#F5F2EC] border-[#EAE4DC] text-[#9CA3AF] cursor-not-allowed'
            }`}
          >
            <Handshake className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
            <span>Trade</span>
          </button>
        </div>
      </div>

      {/* Main Centered Responsive Square Board Container (fits 100dvh on mobile & desktop!) */}
      <div className="flex-1 min-h-0 w-full flex items-center justify-center p-1.5 sm:p-3 overflow-hidden">
        <div className="w-full h-full max-w-[min(96vw,calc(100dvh-176px))] max-h-[min(96vw,calc(100dvh-176px))] sm:max-w-[min(96vw,calc(100dvh-132px))] sm:max-h-[min(96vw,calc(100dvh-132px))] flex items-center justify-center">
          <MonopolyBoard
            state={state}
            displayPositions={displayPositions}
            localPlayerId={localPlayerId}
            isRolling={isRolling}
            isAnimatingMove={isAnimatingMove}
            isAIMode={isAIMode}
            onInspectSpace={(idx) => setInspectedSpace(idx)}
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

      {/* Optional Declare Bankruptcy escape button during own MANAGE_TURN or RAISE_FUNDS */}
      {state.phase === 'RAISE_FUNDS' && state.debt?.debtor === localPlayerId && (
        <div className="shrink-0 px-3 pb-2 flex items-center justify-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-xs font-extrabold text-[#B91C1C]">
            <Flag className="w-3.5 h-3.5" />
            <span>
              You owe ${state.debt.amount} ({state.debt.reason}) — raise funds in Properties or
              declare bankruptcy.
            </span>
          </div>
        </div>
      )}

      {/* MODALS & DRAWERS */}
      <MonopolyRulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />

      {/* Buy / Auction Decision Modal */}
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
      {inspectedSpace !== null && !showBuyModal && (
        <MonopolyDeedModal
          state={state}
          spaceIndex={inspectedSpace}
          mode="inspect"
          localPlayerId={localPlayerId}
          onClose={() => setInspectedSpace(null)}
        />
      )}

      {/* Quick Auction Modal */}
      <MonopolyAuctionModal
        state={state}
        localPlayerId={localPlayerId}
        onPlaceBid={(amount) => dispatchAction({ type: 'PLACE_BID', amount })}
        onPass={() => dispatchAction({ type: 'PASS_AUCTION' })}
      />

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
        onClose={() => setTradeOpen(false)}
      />

      {/* VICTORY MODAL */}
      {state.phase === 'GAME_OVER' && state.winner && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="monopoly-victory-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F242D]/50 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white border-2 border-[#EAE4DC] shadow-[0_24px_64px_rgba(31,36,45,0.28)] p-6 text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-3xl bg-[#FEF6DC] border border-[#F3E3BE] flex items-center justify-center text-[#D97706] shadow-xs">
              <Trophy className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-extrabold uppercase tracking-widest text-[#FF6B57]">
                Monopoly Champion
              </p>
              <h2 className="text-2xl font-extrabold text-[#1F242D]">
                {MONOPOLY_TOKENS[state.players[state.winner].token].emoji}{' '}
                {state.players[state.winner].name} Wins!
              </h2>
              {state.winReason && (
                <p className="text-xs sm:text-sm text-[#6B7280]">{state.winReason}</p>
              )}
            </div>

            <div className="rounded-2xl bg-[#FAF7F2] border border-[#EAE4DC] p-3.5 grid grid-cols-2 gap-2 text-xs tabular-nums">
              <div>
                <p className="text-[#6B7280] font-semibold">Final Net Worth</p>
                <p className="text-base font-extrabold text-[#15803D]">
                  ${calculatePlayerNetWorth(state, state.winner)}
                </p>
              </div>
              <div>
                <p className="text-[#6B7280] font-semibold">Properties Owned</p>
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
                  <span>Play Again</span>
                </button>
                <button
                  type="button"
                  data-testid="monopoly-victory-menu-btn"
                  onClick={onReturnToRoomMenu}
                  className="min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#FAF7F2] hover:bg-[#EFE9FB] text-[#1F242D] border border-[#EAE4DC] text-sm font-extrabold cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Room Menu</span>
                </button>
              </div>
            ) : (
              <p className="rounded-2xl bg-[#EFE9FB] border border-[#DDD4F7] px-3.5 py-2.5 text-xs font-extrabold text-[#5B21B6]">
                ⏳ Waiting for host to start a rematch or return to Room Menu…
              </p>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
