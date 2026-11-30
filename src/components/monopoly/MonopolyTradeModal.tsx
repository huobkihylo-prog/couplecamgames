import { useEffect, useState } from 'react';
import { ArrowLeftRight, Check, Handshake, RefreshCw, X } from 'lucide-react';
import {
  getActiveOpponents,
  getOwnedSpaces,
  getSpace,
  isPropertyTradeable,
} from '../../game/monopolyLogic';
import type { MonopolyPlayerId, MonopolyState } from '../../game/monopolyTypes';
import { useI18n } from '../../i18n/LanguageContext';
import { formatMonopolyCash } from './monopolyArtMeta';
import { BanknoteBadge, JailFreeKeySvg } from './MonopolyBoardArtwork';
import { MonopolyTitleDeedCard } from './MonopolyTitleDeedCard';

interface TradePayload {
  targetPlayerId?: MonopolyPlayerId;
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
  const { t } = useI18n();
  const activeOpponents = getActiveOpponents(state, localPlayerId);

  const incomingTrade =
    state.phase === 'TRADE_PENDING' && state.trade?.to === localPlayerId ? state.trade : null;
  const outgoingTrade =
    state.phase === 'TRADE_PENDING' && state.trade?.from === localPlayerId ? state.trade : null;

  const [selectedTargetId, setSelectedTargetId] = useState<MonopolyPlayerId>(
    activeOpponents[0] ?? 'guest',
  );

  // Keep selectedTargetId valid if opponents change (e.g. bankruptcy)
  useEffect(() => {
    if (activeOpponents.length > 0 && !activeOpponents.includes(selectedTargetId)) {
      setSelectedTargetId(activeOpponents[0]);
    }
  }, [activeOpponents, selectedTargetId]);

  const oppId: MonopolyPlayerId = incomingTrade
    ? incomingTrade.from
    : outgoingTrade
      ? outgoingTrade.to
      : selectedTargetId;

  const me = state.players[localPlayerId];
  const opp = state.players[oppId];

  const [isCountering, setIsCountering] = useState(false);
  const [offerCash, setOfferCash] = useState(0);
  const [requestCash, setRequestCash] = useState(0);
  const [offerSpaces, setOfferSpaces] = useState<number[]>([]);
  const [requestSpaces, setRequestSpaces] = useState<number[]>([]);
  const [offerJailCards, setOfferJailCards] = useState(0);
  const [requestJailCards, setRequestJailCards] = useState(0);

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

  // Clear requested items if switching trade partner in 3-4P mode
  const handleSelectTarget = (nextOppId: MonopolyPlayerId) => {
    if (nextOppId === selectedTargetId) return;
    setSelectedTargetId(nextOppId);
    setRequestCash(0);
    setRequestSpaces([]);
    setRequestJailCards(0);
  };

  const shouldRender = (open || Boolean(incomingTrade) || Boolean(outgoingTrade)) && Boolean(me && opp);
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
      targetPlayerId: oppId,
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

  const renderMiniDeed = (idx: number, selected: boolean, onToggle?: () => void) => {
    const sp = getSpace(idx);
    return (
      <MonopolyTitleDeedCard
        key={idx}
        space={sp}
        isMortgaged={Boolean(state.mortgaged[String(idx)])}
        variant="mini"
        selected={selected}
        onClick={onToggle}
      />
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.monoTradeTitle}
      data-testid="monopoly-trade-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F242D]/48 p-3 sm:p-5"
      onClick={!incomingTrade && !outgoingTrade ? onClose : undefined}
    >
      <div
        className="tactile-card w-full max-w-2xl max-h-[88dvh] flex flex-col rounded-3xl bg-[#FAF7F2] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 bg-[#FFFDF9] border-b border-[#EAE4DC] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-2xl bg-[#E6F6EF] border border-[#BBF7D0] text-[#15803D] flex items-center justify-center shrink-0">
              <Handshake className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-deed-serif text-base font-extrabold text-[#1F242D] truncate">
                {incomingTrade && !isCountering
                  ? `${t.monoTradeIncomingTitle} — ${opp.name}`
                  : outgoingTrade
                    ? `${t.monoTradeWaitingResponse} (${opp.name})`
                    : `${t.monoTradeTitle} — ${opp.name}`}
              </h2>
            </div>
          </div>
          {!incomingTrade && !outgoingTrade && (
            <button
              type="button"
              data-testid="monopoly-trade-close"
              onClick={onClose}
              aria-label={t.closeBtn}
              className="w-9 h-9 rounded-full bg-[#FAF7F2] hover:bg-[#EFE9FB] border border-[#EAE4DC] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* 3-4 Player Opponent Selector */}
          {!incomingTrade && !outgoingTrade && activeOpponents.length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#6B7280]">
                {t.monoTradeWithLabel}:
              </span>
              {activeOpponents.map((pid) => {
                const candidate = state.players[pid];
                const active = pid === selectedTargetId;
                return (
                  <button
                    key={pid}
                    type="button"
                    data-testid={`monopoly-trade-target-${pid}`}
                    onClick={() => handleSelectTarget(pid)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                      active
                        ? 'bg-[#FF6B57] text-white border-[#D94A38] shadow-2xs'
                        : 'bg-white text-[#1F242D] border-[#EAE4DC] hover:border-[#FF6B57]/50'
                    }`}
                  >
                    {candidate.name} ({formatMonopolyCash(candidate.cash)})
                  </button>
                );
              })}
            </div>
          )}

          {outgoingTrade ? (
            <div className="rounded-2xl bg-[#FFFDF9] border border-[#EAE4DC] p-5 text-center space-y-3">
              <ArrowLeftRight className="w-8 h-8 text-[#7C5CFC] mx-auto" />
              <p className="text-sm font-extrabold text-[#1F242D]">{t.monoTradeWaitingResponse}</p>
              <p className="text-xs text-[#6B7280]">{opp.name}</p>
            </div>
          ) : incomingTrade && !isCountering ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[#FFFDF9] border border-[#EAE4DC] p-3.5 space-y-2.5">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#15803D]">
                    {opp.name}
                  </p>
                  {incomingTrade.offerCash > 0 && (
                    <BanknoteBadge amount={incomingTrade.offerCash} tone="gain" className="text-xs" />
                  )}
                  {incomingTrade.offerJailCards > 0 && (
                    <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1F242D]">
                      <JailFreeKeySvg className="w-4 h-4" />
                      <span>
                        {incomingTrade.offerJailCards} × {t.monoJailCardsLabel}
                      </span>
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {incomingTrade.offerSpaces.map((idx) => renderMiniDeed(idx, true))}
                  </div>
                </div>

                <div className="rounded-2xl bg-[#FFFDF9] border border-[#EAE4DC] p-3.5 space-y-2.5">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#DC2626]">
                    {me.name}
                  </p>
                  {incomingTrade.requestCash > 0 && (
                    <BanknoteBadge
                      amount={incomingTrade.requestCash}
                      tone="loss"
                      className="text-xs"
                    />
                  )}
                  {incomingTrade.requestJailCards > 0 && (
                    <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1F242D]">
                      <JailFreeKeySvg className="w-4 h-4" />
                      <span>
                        {incomingTrade.requestJailCards} × {t.monoJailCardsLabel}
                      </span>
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {incomingTrade.requestSpaces.map((idx) => renderMiniDeed(idx, true))}
                  </div>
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
                  <span>{t.monoTradeAcceptBtn}</span>
                </button>
                <button
                  type="button"
                  data-testid="monopoly-trade-counter"
                  onClick={startCounterMode}
                  className="min-h-[44px] rounded-2xl bg-[#EFE9FB] hover:bg-[#E4DBFA] text-[#5B21B6] border border-[#DDD4F7] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>{t.monoTradeCounterBtn}</span>
                </button>
                <button
                  type="button"
                  data-testid="monopoly-trade-decline"
                  onClick={onDecline}
                  className="min-h-[44px] rounded-2xl bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] border border-[#FECACA] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  <span>{t.monoTradeDeclineBtn}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* My Offer */}
              <div className="rounded-2xl bg-[#FFFDF9] border border-[#EAE4DC] p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#FF6B57]">
                    {t.monoTradeYouOffer}
                  </span>
                  <span className="text-[11px] font-bold text-[#6B7280] tabular-nums">
                    {formatMonopolyCash(me.cash)}
                  </span>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#6B7280]">{t.monoCashLabel} ($)</span>
                  <input
                    type="number"
                    min={0}
                    max={me.cash}
                    step={10}
                    value={offerCash}
                    onChange={(e) =>
                      setOfferCash(Math.min(me.cash, Math.max(0, Number(e.target.value) || 0)))
                    }
                    className="w-full h-10 px-3 rounded-xl bg-[#FAF7F2] border border-[#EAE4DC] text-[16px] font-extrabold text-[#1F242D] tabular-nums focus:outline-none focus:border-[#FF6B57] touch-manipulation"
                  />
                </label>

                {me.getOutOfJailCards > 0 && (
                  <label className="flex items-center justify-between text-xs font-bold text-[#1F242D]">
                    <span className="inline-flex items-center gap-1.5">
                      <JailFreeKeySvg className="w-4 h-4" />
                      <span>{t.monoJailCardsLabel}</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={offerJailCards > 0}
                      onChange={(e) => setOfferJailCards(e.target.checked ? 1 : 0)}
                      className="w-4 h-4 accent-[#FF6B57]"
                    />
                  </label>
                )}

                <div className="space-y-2">
                  {myTradeable.length === 0 ? (
                    <p className="text-[11px] text-[#9CA3AF]">{t.monoTradeNoTradeableProps}</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {myTradeable.map((idx) =>
                        renderMiniDeed(idx, offerSpaces.includes(idx), () =>
                          toggleItem(offerSpaces, idx, setOfferSpaces),
                        ),
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* My Request */}
              <div className="rounded-2xl bg-[#FFFDF9] border border-[#EAE4DC] p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#15803D]">
                    {t.monoTradeYouRequest}
                  </span>
                  <span className="text-[11px] font-bold text-[#6B7280] tabular-nums">
                    {formatMonopolyCash(opp.cash)}
                  </span>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#6B7280]">{t.monoCashLabel} ($)</span>
                  <input
                    type="number"
                    min={0}
                    max={opp.cash}
                    step={10}
                    value={requestCash}
                    onChange={(e) =>
                      setRequestCash(Math.min(opp.cash, Math.max(0, Number(e.target.value) || 0)))
                    }
                    className="w-full h-10 px-3 rounded-xl bg-[#FAF7F2] border border-[#EAE4DC] text-[16px] font-extrabold text-[#1F242D] tabular-nums focus:outline-none focus:border-[#16A34A] touch-manipulation"
                  />
                </label>

                {opp.getOutOfJailCards > 0 && (
                  <label className="flex items-center justify-between text-xs font-bold text-[#1F242D]">
                    <span className="inline-flex items-center gap-1.5">
                      <JailFreeKeySvg className="w-4 h-4" />
                      <span>{t.monoJailCardsLabel}</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={requestJailCards > 0}
                      onChange={(e) => setRequestJailCards(e.target.checked ? 1 : 0)}
                      className="w-4 h-4 accent-[#16A34A]"
                    />
                  </label>
                )}

                <div className="space-y-2">
                  {oppTradeable.length === 0 ? (
                    <p className="text-[11px] text-[#9CA3AF]">{t.monoTradeNoTradeableProps}</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {oppTradeable.map((idx) =>
                        renderMiniDeed(idx, requestSpaces.includes(idx), () =>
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

        {!outgoingTrade && (!incomingTrade || isCountering) && (
          <div className="px-5 py-3 bg-[#FFFDF9] border-t border-[#EAE4DC] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                if (isCountering) setIsCountering(false);
                else onClose();
              }}
              className="tactile-btn-cream min-h-[42px] px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold text-[#1F242D] cursor-pointer"
            >
              {t.cancelBtn}
            </button>
            <button
              type="button"
              data-testid="monopoly-trade-submit"
              disabled={!canSubmit}
              onClick={handleSubmit}
              className={`min-h-[42px] px-5 py-2 rounded-2xl text-xs sm:text-sm font-extrabold transition-all ${
                canSubmit
                  ? 'tactile-btn-coral cursor-pointer'
                  : 'bg-[#EAE4DC] text-[#9CA3AF] cursor-not-allowed'
              }`}
            >
              {isCountering ? t.monoTradeCounterBtn : t.monoTradeSendBtn}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
