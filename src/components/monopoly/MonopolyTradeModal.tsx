import { useEffect, useState } from 'react';
import { ArrowLeftRight, Check, Handshake, RefreshCw, X } from 'lucide-react';
import { COLOR_GROUP_META } from '../../game/monopolyData';
import { getOpponent, getOwnedSpaces, getSpace, isPropertyTradeable } from '../../game/monopolyLogic';
import type { MonopolyPlayerId, MonopolyState } from '../../game/monopolyTypes';

interface TradePayload {
  offerCash: number;
  requestCash: number;
  offerSpaces: number[];
  requestSpaces: number[];
  offerJailCards: number;
  requestJailCards: number;
}

interface MonopolyTradeModalProps {
  open: boolean;
  state: MonopolyState;
  localPlayerId: MonopolyPlayerId;
  onPropose: (payload: TradePayload) => void;
  onAccept: () => void;
  onDecline: () => void;
  onCounter: (payload: TradePayload) => void;
  onClose: () => void;
}

export function MonopolyTradeModal({
  open,
  state,
  localPlayerId,
  onPropose,
  onAccept,
  onDecline,
  onCounter,
  onClose,
}: MonopolyTradeModalProps) {
  const oppId = getOpponent(localPlayerId);
  const me = state.players[localPlayerId];
  const opp = state.players[oppId];

  const incomingTrade =
    state.phase === 'TRADE_PENDING' && state.trade?.to === localPlayerId ? state.trade : null;
  const outgoingTrade =
    state.phase === 'TRADE_PENDING' && state.trade?.from === localPlayerId ? state.trade : null;

  const [isCountering, setIsCountering] = useState(false);
  const [offerCash, setOfferCash] = useState(0);
  const [requestCash, setRequestCash] = useState(0);
  const [offerSpaces, setOfferSpaces] = useState<number[]>([]);
  const [requestSpaces, setRequestSpaces] = useState<number[]>([]);
  const [offerJailCards, setOfferJailCards] = useState(0);
  const [requestJailCards, setRequestJailCards] = useState(0);

  // Reset form when opening fresh or switching to counter mode
  useEffect(() => {
    if (!open && !incomingTrade) {
      setIsCountering(false);
      setOfferCash(0);
      setRequestCash(0);
      setOfferSpaces([]);
      setRequestSpaces([]);
      setOfferJailCards(0);
      setRequestJailCards(0);
    }
  }, [open, incomingTrade]);

  const shouldRender = open || Boolean(incomingTrade) || Boolean(outgoingTrade);
  if (!shouldRender) return null;

  const myTradeable = getOwnedSpaces(state, localPlayerId).filter((idx) =>
    isPropertyTradeable(state, localPlayerId, idx),
  );
  const oppTradeable = getOwnedSpaces(state, oppId).filter((idx) =>
    isPropertyTradeable(state, oppId, idx),
  );

  const toggleItem = (list: number[], val: number, setter: (v: number[]) => void) => {
    setter(list.includes(val) ? list.filter((x) => x !== val) : [...list, val]);
  };

  const canSubmit =
    offerCash > 0 ||
    requestCash > 0 ||
    offerSpaces.length > 0 ||
    requestSpaces.length > 0 ||
    offerJailCards > 0 ||
    requestJailCards > 0;

  const startCounterMode = () => {
    if (!incomingTrade) return;
    // Flip sides from incoming trade so I can adjust my offer/request cleanly
    setOfferCash(incomingTrade.requestCash);
    setRequestCash(incomingTrade.offerCash);
    setOfferSpaces([...incomingTrade.requestSpaces]);
    setRequestSpaces([...incomingTrade.offerSpaces]);
    setOfferJailCards(incomingTrade.requestJailCards);
    setRequestJailCards(incomingTrade.offerJailCards);
    setIsCountering(true);
  };

  const handleSubmit = () => {
    if (!canSubmit) return;
    const payload: TradePayload = {
      offerCash: Math.min(me.cash, Math.max(0, Math.floor(offerCash))),
      requestCash: Math.min(opp.cash, Math.max(0, Math.floor(requestCash))),
      offerSpaces,
      requestSpaces,
      offerJailCards: Math.min(me.getOutOfJailCards, offerJailCards),
      requestJailCards: Math.min(opp.getOutOfJailCards, requestJailCards),
    };
    if (isCountering && incomingTrade) {
      onCounter(payload);
      setIsCountering(false);
    } else {
      onPropose(payload);
      onClose();
    }
  };

  const renderSpacePill = (
    idx: number,
    selected: boolean,
    onToggle?: () => void,
  ) => {
    const sp = getSpace(idx);
    const hex = sp.colorGroup
      ? COLOR_GROUP_META[sp.colorGroup].hex
      : sp.type === 'railroad'
        ? '#1F242D'
        : '#0EA5E9';
    return (
      <button
        key={idx}
        type="button"
        disabled={!onToggle}
        onClick={onToggle}
        className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1.5 border transition-all ${
          selected
            ? 'bg-[#1F242D] text-white border-[#1F242D]'
            : 'bg-white text-[#1F242D] border-[#EAE4DC] hover:border-[#FF6B57]/50'
        } ${onToggle ? 'cursor-pointer' : 'cursor-default'}`}
      >
        <span
          style={{ backgroundColor: hex }}
          className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/60"
        />
        <span className="truncate max-w-[130px]">{sp.shortName}</span>
        {state.mortgaged[String(idx)] && <span className="text-[9px] opacity-75">(M)</span>}
      </button>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Trade Center"
      data-testid="monopoly-trade-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F242D]/45 backdrop-blur-xs p-3 sm:p-5"
      onClick={!incomingTrade && !outgoingTrade ? onClose : undefined}
    >
      <div
        className="w-full max-w-xl max-h-[88dvh] flex flex-col rounded-3xl bg-[#FAF7F2] border border-[#EAE4DC] shadow-[0_22px_60px_rgba(31,36,45,0.24)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-white border-b border-[#EAE4DC] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-2xl bg-[#E6F6EF] text-[#15803D] flex items-center justify-center shrink-0">
              <Handshake className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-[#1F242D]">
                {incomingTrade && !isCountering
                  ? `Trade Offer from ${opp.name}`
                  : outgoingTrade
                    ? `Waiting for ${opp.name}…`
                    : isCountering
                      ? `Counter-Offer to ${opp.name}`
                      : `Propose Trade with ${opp.name}`}
              </h2>
              <p className="text-[11px] font-medium text-[#6B7280]">
                Exchange cash, unimproved properties, and Get Out of Jail Free cards.
              </p>
            </div>
          </div>
          {!incomingTrade && !outgoingTrade && (
            <button
              type="button"
              data-testid="monopoly-trade-close"
              onClick={onClose}
              aria-label="Close trade"
              className="w-9 h-9 rounded-full bg-[#FAF7F2] hover:bg-[#EFE9FB] border border-[#EAE4DC] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
          {outgoingTrade ? (
            <div className="rounded-2xl bg-white border border-[#EAE4DC] p-5 text-center space-y-3">
              <ArrowLeftRight className="w-8 h-8 text-[#7C5CFC] mx-auto animate-pulse" />
              <p className="text-sm font-extrabold text-[#1F242D]">
                Trade offer sent to {opp.name}!
              </p>
              <p className="text-xs text-[#6B7280]">
                Waiting for {opp.name} to Accept, Decline, or send a Counter-Offer…
              </p>
            </div>
          ) : incomingTrade && !isCountering ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-2xl bg-white border border-[#EAE4DC] p-3.5 space-y-2">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#15803D]">
                    You Receive from {opp.name}
                  </p>
                  {incomingTrade.offerCash > 0 && (
                    <p className="text-sm font-extrabold text-[#1F242D] tabular-nums">
                      💵 ${incomingTrade.offerCash}
                    </p>
                  )}
                  {incomingTrade.offerJailCards > 0 && (
                    <p className="text-xs font-bold text-[#1F242D]">
                      🎟️ {incomingTrade.offerJailCards} Get Out of Jail Free card
                    </p>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    {incomingTrade.offerSpaces.map((idx) => renderSpacePill(idx, true))}
                  </div>
                  {incomingTrade.offerCash === 0 &&
                    incomingTrade.offerSpaces.length === 0 &&
                    incomingTrade.offerJailCards === 0 && (
                      <p className="text-xs text-[#6B7280]">Nothing</p>
                    )}
                </div>

                <div className="rounded-2xl bg-white border border-[#EAE4DC] p-3.5 space-y-2">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#DC2626]">
                    You Give to {opp.name}
                  </p>
                  {incomingTrade.requestCash > 0 && (
                    <p className="text-sm font-extrabold text-[#1F242D] tabular-nums">
                      💵 ${incomingTrade.requestCash}
                    </p>
                  )}
                  {incomingTrade.requestJailCards > 0 && (
                    <p className="text-xs font-bold text-[#1F242D]">
                      🎟️ {incomingTrade.requestJailCards} Get Out of Jail Free card
                    </p>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    {incomingTrade.requestSpaces.map((idx) => renderSpacePill(idx, true))}
                  </div>
                  {incomingTrade.requestCash === 0 &&
                    incomingTrade.requestSpaces.length === 0 &&
                    incomingTrade.requestJailCards === 0 && (
                      <p className="text-xs text-[#6B7280]">Nothing</p>
                    )}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  data-testid="monopoly-trade-accept"
                  onClick={onAccept}
                  className="min-h-[44px] rounded-2xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>Accept</span>
                </button>
                <button
                  type="button"
                  data-testid="monopoly-trade-counter"
                  onClick={startCounterMode}
                  className="min-h-[44px] rounded-2xl bg-[#EFE9FB] hover:bg-[#E4DBFA] text-[#5B21B6] border border-[#DDD4F7] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Counter</span>
                </button>
                <button
                  type="button"
                  data-testid="monopoly-trade-decline"
                  onClick={onDecline}
                  className="min-h-[44px] rounded-2xl bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] border border-[#FECACA] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  <span>Decline</span>
                </button>
              </div>
            </div>
          ) : (
            /* Builder Form (Propose or Counter) */
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* My Offer */}
              <div className="rounded-2xl bg-white border border-[#EAE4DC] p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#FF6B57]">
                    You Offer
                  </span>
                  <span className="text-[11px] font-bold text-[#6B7280] tabular-nums">
                    Cash: ${me.cash}
                  </span>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#6B7280]">Cash ($)</span>
                  <input
                    type="number"
                    min={0}
                    max={me.cash}
                    step={10}
                    value={offerCash}
                    onChange={(e) =>
                      setOfferCash(Math.min(me.cash, Math.max(0, Number(e.target.value) || 0)))
                    }
                    className="w-full h-10 px-3 rounded-xl bg-[#FAF7F2] border border-[#EAE4DC] text-sm font-extrabold text-[#1F242D] tabular-nums focus:outline-none focus:border-[#FF6B57]"
                  />
                </label>

                {me.getOutOfJailCards > 0 && (
                  <label className="flex items-center justify-between text-xs font-bold text-[#1F242D]">
                    <span>🎟️ Jail Free Card</span>
                    <input
                      type="checkbox"
                      checked={offerJailCards > 0}
                      onChange={(e) => setOfferJailCards(e.target.checked ? 1 : 0)}
                      className="w-4 h-4 accent-[#FF6B57]"
                    />
                  </label>
                )}

                <div className="space-y-1.5">
                  <span className="block text-[11px] font-bold text-[#6B7280]">
                    Your Properties ({myTradeable.length})
                  </span>
                  {myTradeable.length === 0 ? (
                    <p className="text-[11px] text-[#9CA3AF]">No unimproved properties</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {myTradeable.map((idx) =>
                        renderSpacePill(idx, offerSpaces.includes(idx), () =>
                          toggleItem(offerSpaces, idx, setOfferSpaces),
                        ),
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* My Request */}
              <div className="rounded-2xl bg-white border border-[#EAE4DC] p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#15803D]">
                    You Request
                  </span>
                  <span className="text-[11px] font-bold text-[#6B7280] tabular-nums">
                    Cash: ${opp.cash}
                  </span>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#6B7280]">Cash ($)</span>
                  <input
                    type="number"
                    min={0}
                    max={opp.cash}
                    step={10}
                    value={requestCash}
                    onChange={(e) =>
                      setRequestCash(Math.min(opp.cash, Math.max(0, Number(e.target.value) || 0)))
                    }
                    className="w-full h-10 px-3 rounded-xl bg-[#FAF7F2] border border-[#EAE4DC] text-sm font-extrabold text-[#1F242D] tabular-nums focus:outline-none focus:border-[#16A34A]"
                  />
                </label>

                {opp.getOutOfJailCards > 0 && (
                  <label className="flex items-center justify-between text-xs font-bold text-[#1F242D]">
                    <span>🎟️ Jail Free Card</span>
                    <input
                      type="checkbox"
                      checked={requestJailCards > 0}
                      onChange={(e) => setRequestJailCards(e.target.checked ? 1 : 0)}
                      className="w-4 h-4 accent-[#16A34A]"
                    />
                  </label>
                )}

                <div className="space-y-1.5">
                  <span className="block text-[11px] font-bold text-[#6B7280]">
                    {opp.name}&apos;s Properties ({oppTradeable.length})
                  </span>
                  {oppTradeable.length === 0 ? (
                    <p className="text-[11px] text-[#9CA3AF]">No unimproved properties</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {oppTradeable.map((idx) =>
                        renderSpacePill(idx, requestSpaces.includes(idx), () =>
                          toggleItem(requestSpaces, idx, setRequestSpaces),
                        ),
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer for Builder Form */}
        {!outgoingTrade && (!incomingTrade || isCountering) && (
          <div className="px-5 py-3 bg-white border-t border-[#EAE4DC] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                if (isCountering) setIsCountering(false);
                else onClose();
              }}
              className="min-h-[42px] px-4 py-2 rounded-full bg-[#FAF7F2] hover:bg-[#EFE9FB] border border-[#EAE4DC] text-xs sm:text-sm font-bold text-[#1F242D] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              data-testid="monopoly-trade-submit"
              disabled={!canSubmit}
              onClick={handleSubmit}
              className={`min-h-[42px] px-5 py-2 rounded-full text-xs sm:text-sm font-extrabold transition-all ${
                canSubmit
                  ? 'bg-[#FF6B57] hover:bg-[#F25743] text-white shadow-xs cursor-pointer'
                  : 'bg-[#EAE4DC] text-[#9CA3AF] cursor-not-allowed'
              }`}
            >
              {isCountering ? 'Send Counter-Offer' : 'Send Trade Offer'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
