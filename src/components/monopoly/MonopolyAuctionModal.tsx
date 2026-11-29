import { Gavel } from 'lucide-react';
import { COLOR_GROUP_META } from '../../game/monopolyData';
import { getSpace } from '../../game/monopolyLogic';
import type { MonopolyPlayerId, MonopolyState } from '../../game/monopolyTypes';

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
  if (state.phase !== 'AUCTION' || !state.auction) return null;

  const auction = state.auction;
  const space = getSpace(auction.spaceIndex);
  const groupMeta = space.colorGroup ? COLOR_GROUP_META[space.colorGroup] : null;
  const isMyTurn = auction.activeBidder === localPlayerId;
  const myCash = state.players[localPlayerId].cash;
  const minBid = auction.highestBidder ? auction.currentBid + auction.minIncrement : 10;

  const bidIncrements = auction.highestBidder
    ? [
        { label: '+$10', amount: auction.currentBid + 10 },
        { label: '+$25', amount: auction.currentBid + 25 },
        { label: '+$50', amount: auction.currentBid + 50 },
        { label: '+$100', amount: auction.currentBid + 100 },
      ]
    : [
        { label: 'Bid $10', amount: 10 },
        { label: 'Bid $25', amount: 25 },
        { label: 'Bid $50', amount: 50 },
        { label: 'Bid $100', amount: 100 },
      ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Auction for ${space.name}`}
      data-testid="monopoly-auction-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F242D]/50 backdrop-blur-xs p-3.5"
    >
      <div className="w-full max-w-sm rounded-3xl bg-white border-2 border-[#EAE4DC] shadow-[0_22px_60px_rgba(31,36,45,0.24)] overflow-hidden">
        {/* Header */}
        <div
          style={{ backgroundColor: groupMeta?.hex ?? '#1F242D' }}
          className="px-5 py-4 text-white text-center space-y-1"
        >
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/20 text-[10px] font-extrabold uppercase tracking-widest">
            <Gavel className="w-3 h-3" />
            <span>Live Auction</span>
          </span>
          <h3 className="text-lg font-extrabold leading-tight">{space.name}</h3>
          <p className="text-xs font-bold opacity-90 tabular-nums">
            List Price: ${space.price}
          </p>
        </div>

        {/* Body */}
        <div className="p-5 bg-[#FAF7F2] space-y-4">
          {/* Current High Bid */}
          <div className="rounded-2xl bg-white border border-[#EAE4DC] p-4 text-center space-y-1">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#6B7280]">
              {auction.highestBidder ? 'Highest Bid' : 'Opening Bid'}
            </p>
            <p
              data-testid="monopoly-auction-current-bid"
              className="text-3xl font-extrabold text-[#1F242D] tabular-nums"
            >
              ${auction.highestBidder ? auction.currentBid : 10}
            </p>
            <p className="text-xs font-bold text-[#6B7280]">
              {auction.highestBidder
                ? `Leading: ${state.players[auction.highestBidder].name}`
                : 'No bids placed yet'}
            </p>
          </div>

          {isMyTurn ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-[#6B7280]">
                <span>Your turn to bid</span>
                <span className="text-[#1F242D] tabular-nums">Your Cash: ${myCash}</span>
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
                          : 'bg-[#FF6B57] hover:bg-[#F25743] text-white shadow-xs cursor-pointer'
                      }`}
                    >
                      {opt.label} (${opt.amount})
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                data-testid="monopoly-auction-pass"
                onClick={onPass}
                className="w-full min-h-[44px] rounded-2xl bg-white hover:bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA] text-sm font-extrabold cursor-pointer transition-colors"
              >
                Pass / Drop Out
              </button>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#EFE9FB] border border-[#DDD4F7] px-4 py-3 text-center text-xs sm:text-sm font-extrabold text-[#5B21B6]">
              ⏳ Waiting for {state.players[auction.activeBidder].name} to bid…
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
