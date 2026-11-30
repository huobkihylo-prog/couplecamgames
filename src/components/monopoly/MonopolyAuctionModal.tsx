import { Clock, Gavel } from 'lucide-react';
import { COLOR_GROUP_META } from '../../game/monopolyData';
import { getPlayerOrder, getSpace } from '../../game/monopolyLogic';
import type { MonopolyPlayerId, MonopolyState } from '../../game/monopolyTypes';
import { useI18n } from '../../i18n/LanguageContext';
import { getLocalizedSpaceName } from '../../i18n/monopolyI18n';
import { formatMonopolyCash, getDeedHeaderTextColor } from './monopolyArtMeta';
import { BanknoteBadge, LightBulbSvg, LocomotiveSvg, WaterFaucetSvg } from './MonopolyBoardArtwork';

interface MonopolyAuctionModalProps {
  state: MonopolyState;
  localPlayerId: MonopolyPlayerId;
  onPlaceBid: (amount: number) => void;
  onPass: () => void;
}

export function MonopolyAuctionModal({
  state,
  localPlayerId,
  onPlaceBid,
  onPass,
}: MonopolyAuctionModalProps) {
  const { lang, t } = useI18n();
  if (state.phase !== 'AUCTION' || !state.auction) return null;

  const auction = state.auction;
  const space = getSpace(auction.spaceIndex);
  const loc = getLocalizedSpaceName(space.index, lang);
  const groupMeta = space.colorGroup ? COLOR_GROUP_META[space.colorGroup] : null;
  const headerFg = space.colorGroup ? getDeedHeaderTextColor(space.colorGroup) : '#FFFFFF';
  const isMyTurn = auction.activeBidder === localPlayerId;
  const myCash = state.players[localPlayerId]?.cash ?? 0;
  const minBid = auction.highestBidder ? auction.currentBid + auction.minIncrement : 10;
  const order = getPlayerOrder(state).filter((id) => state.players[id] && !state.players[id].bankrupt);

  const bidIncrements = auction.highestBidder
    ? [
        { label: '+$10', amount: auction.currentBid + 10 },
        { label: '+$25', amount: auction.currentBid + 25 },
        { label: '+$50', amount: auction.currentBid + 50 },
        { label: '+$100', amount: auction.currentBid + 100 },
      ]
    : [
        { label: `${t.monoBidBtn} $10`, amount: 10 },
        { label: `${t.monoBidBtn} $25`, amount: 25 },
        { label: `${t.monoBidBtn} $50`, amount: 50 },
        { label: `${t.monoBidBtn} $100`, amount: 100 },
      ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${t.monoAuctionTitle} — ${loc.name}`}
      data-testid="monopoly-auction-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F242D]/50 p-3.5"
    >
      <div className="w-full max-w-sm rounded-[24px] p-2 monopoly-deed-paper border-2 border-[#D6CBBB] shadow-[0_22px_60px_rgba(31,36,45,0.26)] overflow-hidden">
        <div className="rounded-[17px] border border-[#C9BCAA] overflow-hidden">
          {/* Printed Deed Auction Header */}
          <div
            style={{
              backgroundColor: groupMeta?.hex ?? '#1F242D',
              color: groupMeta ? headerFg : '#FFFDF9',
            }}
            className="px-5 py-4 text-center space-y-1.5"
          >
            <div className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.2em] opacity-90">
              <Gavel className="w-3.5 h-3.5" />
              <span>{t.monoAuctionTitle}</span>
            </div>
            {!groupMeta && (
              <div className="w-14 h-9 mx-auto flex items-center justify-center">
                {space.type === 'railroad' ? (
                  <LocomotiveSvg className="w-full h-full" />
                ) : space.index === 12 ? (
                  <LightBulbSvg className="w-9 h-9" />
                ) : (
                  <WaterFaucetSvg className="w-9 h-9" />
                )}
              </div>
            )}
            <h3 className="font-deed-serif text-lg font-extrabold uppercase tracking-wide leading-tight">
              {loc.name}
            </h3>
            <p className="text-xs font-bold opacity-90 tabular-nums">
              {formatMonopolyCash(space.price ?? 0)}
            </p>
          </div>

          <div className="p-4 sm:p-5 bg-[#FAF7F2] space-y-3.5">
            {/* Multi-player bidder pills for 2-4 players */}
            {order.length > 2 && (
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {order.map((pid) => {
                  const pl = state.players[pid];
                  const hasPassed = auction.passed.includes(pid);
                  const isActive = auction.activeBidder === pid;
                  return (
                    <span
                      key={pid}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                        hasPassed
                          ? 'bg-[#F3F4F6] text-[#9CA3AF] border-[#E5E7EB] line-through'
                          : isActive
                            ? 'bg-[#FFE8E2] text-[#C8412F] border-[#FF6B57]'
                            : 'bg-white text-[#1F242D] border-[#EAE4DC]'
                      }`}
                    >
                      {pl.name}
                      {hasPassed ? ` (${t.monoPassedBadge})` : ''}
                    </span>
                  );
                })}
              </div>
            )}

            {/* Current High Bid */}
            <div className="rounded-2xl bg-[#FFFDF9] border border-[#EAE4DC] p-4 text-center space-y-1.5">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#6B7280]">
                {t.monoCurrentBidLabel}
              </p>
              <div className="flex justify-center">
                <BanknoteBadge
                  amount={auction.highestBidder ? auction.currentBid : 10}
                  testId="monopoly-auction-current-bid"
                  className="text-2xl px-3.5 py-1.5"
                />
              </div>
              <p className="text-xs font-bold text-[#6B7280]">
                {auction.highestBidder
                  ? `${t.monoHighestBidderLabel}: ${state.players[auction.highestBidder]?.name ?? ''}`
                  : t.monoNoBidsYet}
              </p>
            </div>

            {isMyTurn ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs font-bold text-[#6B7280]">
                  <span>{t.monoYourBidTurn}</span>
                  <span className="text-[#1F242D] tabular-nums">
                    {t.monoCashLabel}: {formatMonopolyCash(myCash)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {bidIncrements.map((opt) => {
                    const disabled = opt.amount > myCash || opt.amount < minBid;
                    return (
                      <button
                        key={opt.amount}
                        type="button"
                        data-testid={`monopoly-bid-${opt.amount}`}
                        disabled={disabled}
                        onClick={() => onPlaceBid(opt.amount)}
                        className={`min-h-[44px] rounded-2xl text-xs sm:text-sm font-extrabold tabular-nums transition-all ${
                          disabled
                            ? 'bg-[#EAE4DC] text-[#9CA3AF] cursor-not-allowed'
                            : 'tactile-btn-coral cursor-pointer'
                        }`}
                      >
                        {opt.label} ({formatMonopolyCash(opt.amount)})
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  data-testid="monopoly-auction-pass"
                  onClick={onPass}
                  className="w-full min-h-[44px] rounded-2xl bg-[#FFFDF9] hover:bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA] text-sm font-extrabold cursor-pointer transition-colors"
                >
                  {t.monoPassBtn}
                </button>
              </div>
            ) : (
              <div className="rounded-2xl bg-[#EFE9FB] border border-[#DDD4F7] px-4 py-3 flex items-center justify-center gap-1.5 text-center text-xs sm:text-sm font-extrabold text-[#5B21B6]">
                <Clock className="w-4 h-4 shrink-0" />
                <span>
                  {t.monoWaitingBidder} {state.players[auction.activeBidder]?.name ?? ''}…
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
