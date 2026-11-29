import { Gavel, Home, ShoppingBag, X } from 'lucide-react';
import { COLOR_GROUP_META } from '../../game/monopolyData';
import { getSpace, getUnmortgageCost, ownsFullColorGroup } from '../../game/monopolyLogic';
import type { MonopolyPlayerId, MonopolyState } from '../../game/monopolyTypes';

interface MonopolyDeedModalProps {
  state: MonopolyState;
  spaceIndex: number | null;
  mode: 'inspect' | 'buy';
  localPlayerId: MonopolyPlayerId;
  onBuy?: () => void;
  onAuction?: () => void;
  onClose?: () => void;
}

export function MonopolyDeedModal({
  state,
  spaceIndex,
  mode,
  localPlayerId,
  onBuy,
  onAuction,
  onClose,
}: MonopolyDeedModalProps) {
  if (spaceIndex === null) return null;
  const space = getSpace(spaceIndex);
  const key = String(space.index);
  const ownerId = state.ownership[key];
  const owner = ownerId ? state.players[ownerId] : null;
  const isMortgaged = Boolean(state.mortgaged[key]);
  const houseCount = state.houses[key] ?? 0;
  const groupMeta = space.colorGroup ? COLOR_GROUP_META[space.colorGroup] : null;
  const hasMonopoly =
    ownerId && space.colorGroup ? ownsFullColorGroup(state, ownerId, space.colorGroup) : false;

  const canAfford = (space.price ?? 0) <= state.players[localPlayerId].cash;
  const isMyTurnToBuy = mode === 'buy' && state.turn === localPlayerId;

  const headerBg =
    groupMeta?.hex ??
    (space.type === 'railroad'
      ? '#1F242D'
      : space.type === 'utility'
        ? '#0EA5E9'
        : space.type === 'chance'
          ? '#F97316'
          : space.type === 'community_chest'
            ? '#3B82F6'
            : space.type === 'tax'
              ? '#EF4444'
              : '#16A34A');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={space.name}
      data-testid={mode === 'buy' ? 'monopoly-buy-modal' : 'monopoly-inspect-modal'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F242D]/45 backdrop-blur-xs p-3.5"
      onClick={mode === 'inspect' ? onClose : undefined}
    >
      <div
        className="w-full max-w-sm rounded-3xl bg-white border-2 border-[#EAE4DC] shadow-[0_22px_60px_rgba(31,36,45,0.24)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Title Deed Color Header */}
        <div
          style={{ backgroundColor: headerBg }}
          className="relative px-5 py-4 text-white text-center"
        >
          {mode === 'inspect' && onClose && (
            <button
              type="button"
              data-testid="monopoly-deed-close"
              onClick={onClose}
              aria-label="Close deed"
              className="absolute top-3 end-3 w-8 h-8 rounded-full bg-black/20 hover:bg-black/35 text-white flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] opacity-90">
            {space.type === 'street'
              ? 'TITLE DEED'
              : space.type === 'railroad'
                ? 'RAILROAD DEED'
                : space.type === 'utility'
                  ? 'UTILITY DEED'
                  : 'BOARD SPACE'}
          </p>
          <h3 className="mt-0.5 text-lg sm:text-xl font-extrabold leading-tight drop-shadow-2xs">
            {space.name}
          </h3>
          {space.price && (
            <p className="mt-1 text-xs font-extrabold tracking-wide opacity-95 tabular-nums">
              Price ${space.price}
            </p>
          )}
        </div>

        {/* Deed Details */}
        <div className="p-4 sm:p-5 space-y-3.5 bg-[#FAF7F2]/60">
          {/* Ownership status bar */}
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-white border border-[#EAE4DC] text-xs font-bold">
            <span className="text-[#6B7280]">Status</span>
            {owner ? (
              <span className="inline-flex items-center gap-1.5 text-[#1F242D]">
                <span>Owned by {owner.name}</span>
                {isMortgaged && (
                  <span className="px-2 py-0.5 rounded-full bg-[#FEF2F2] text-[#DC2626] text-[10px] font-extrabold">
                    MORTGAGED
                  </span>
                )}
                {!isMortgaged && hasMonopoly && (
                  <span className="px-2 py-0.5 rounded-full bg-[#E6F6EF] text-[#15803D] text-[10px] font-extrabold">
                    MONOPOLY 2×
                  </span>
                )}
              </span>
            ) : (
              <span className="text-[#16A34A] font-extrabold">Available from Bank</span>
            )}
          </div>

          {/* Street Rent Schedule */}
          {space.type === 'street' && space.rents && (
            <div className="rounded-2xl bg-white border border-[#EAE4DC] p-3.5 space-y-1.5 text-xs tabular-nums">
              <div className="flex justify-between font-bold text-[#1F242D]">
                <span>Base Rent</span>
                <span>${space.rents[0]}</span>
              </div>
              <div className="flex justify-between font-bold text-[#15803D]">
                <span>With Color Monopoly (unimproved)</span>
                <span>${space.rents[0] * 2}</span>
              </div>
              <div className="h-px bg-[#EAE4DC] my-1" />
              {[1, 2, 3, 4].map((h) => (
                <div
                  key={h}
                  className={`flex justify-between ${
                    houseCount === h ? 'font-extrabold text-[#FF6B57]' : 'text-[#6B7280]'
                  }`}
                >
                  <span>
                    With {h} House{h > 1 ? 's' : ''}
                  </span>
                  <span>${space.rents![h]}</span>
                </div>
              ))}
              <div
                className={`flex justify-between ${
                  houseCount === 5 ? 'font-extrabold text-[#DC2626]' : 'font-bold text-[#1F242D]'
                }`}
              >
                <span>With HOTEL 🏨</span>
                <span>${space.rents[5]}</span>
              </div>
              <div className="h-px bg-[#EAE4DC] my-1.5" />
              <div className="flex justify-between text-[#6B7280]">
                <span>House / Hotel Cost</span>
                <span className="font-bold text-[#1F242D]">${space.houseCost} each</span>
              </div>
              <div className="flex justify-between text-[#6B7280]">
                <span>Mortgage / Unmortgage (+10%)</span>
                <span className="font-bold text-[#1F242D]">
                  ${space.mortgageValue} / ${getUnmortgageCost(space)}
                </span>
              </div>
            </div>
          )}

          {/* Railroad Rent Schedule */}
          {space.type === 'railroad' && (
            <div className="rounded-2xl bg-white border border-[#EAE4DC] p-3.5 space-y-1.5 text-xs tabular-nums">
              <div className="flex justify-between">
                <span className="text-[#6B7280]">1 Railroad owned</span>
                <span className="font-bold text-[#1F242D]">$25</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7280]">2 Railroads owned</span>
                <span className="font-bold text-[#1F242D]">$50</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7280]">3 Railroads owned</span>
                <span className="font-bold text-[#1F242D]">$100</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B7280]">All 4 Railroads owned</span>
                <span className="font-extrabold text-[#15803D]">$200</span>
              </div>
              <div className="h-px bg-[#EAE4DC] my-1" />
              <div className="flex justify-between text-[#6B7280]">
                <span>Mortgage / Unmortgage</span>
                <span className="font-bold text-[#1F242D]">
                  ${space.mortgageValue} / ${getUnmortgageCost(space)}
                </span>
              </div>
            </div>
          )}

          {/* Utility Rent Schedule */}
          {space.type === 'utility' && (
            <div className="rounded-2xl bg-white border border-[#EAE4DC] p-3.5 space-y-2 text-xs text-[#6B7280]">
              <p>
                <strong className="text-[#1F242D]">1 Utility owned:</strong> Rent is{' '}
                <strong className="text-[#1F242D]">4×</strong> the dice roll.
              </p>
              <p>
                <strong className="text-[#1F242D]">Both Utilities owned:</strong> Rent is{' '}
                <strong className="text-[#15803D]">10×</strong> the dice roll.
              </p>
              <div className="h-px bg-[#EAE4DC]" />
              <div className="flex justify-between tabular-nums">
                <span>Mortgage / Unmortgage</span>
                <span className="font-bold text-[#1F242D]">
                  ${space.mortgageValue} / ${getUnmortgageCost(space)}
                </span>
              </div>
            </div>
          )}

          {/* Non-ownable special space explanation */}
          {space.type !== 'street' && space.type !== 'railroad' && space.type !== 'utility' && (
            <div className="rounded-2xl bg-white border border-[#EAE4DC] p-3.5 text-xs sm:text-sm text-[#6B7280] leading-relaxed">
              {space.type === 'go' && 'Collect $200 salary every time you pass or land on GO!'}
              {space.type === 'jail' &&
                'Just Visiting is safe. If sent to Jail, pay $50, use a Get Out of Jail Free card, or roll doubles.'}
              {space.type === 'free_parking' &&
                'Classic safe resting space — no penalty, no extra money pot.'}
              {space.type === 'go_to_jail' &&
                'Go directly to Jail! Do not pass GO and do not collect $200.'}
              {space.type === 'tax' && `Pay $${space.taxAmount} tax directly to the Bank.`}
              {space.type === 'chance' && 'Draw the top Chance card and follow its instructions.'}
              {space.type === 'community_chest' &&
                'Draw the top Community Chest card and follow its instructions.'}
            </div>
          )}

          {/* Action Buttons */}
          {mode === 'buy' ? (
            isMyTurnToBuy ? (
              <div className="space-y-2 pt-1">
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    data-testid="monopoly-buy-btn"
                    disabled={!canAfford}
                    onClick={onBuy}
                    className={`min-h-[46px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl text-sm font-extrabold transition-all whitespace-nowrap ${
                      canAfford
                        ? 'bg-[#FF6B57] hover:bg-[#F25743] text-white shadow-[0_6px_18px_rgba(255,107,87,0.34)] cursor-pointer'
                        : 'bg-[#EAE4DC] text-[#6B7280] cursor-not-allowed'
                    }`}
                  >
                    <ShoppingBag className="w-4 h-4 shrink-0" />
                    <span>Buy ${space.price}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="monopoly-auction-btn"
                    onClick={onAuction}
                    className="min-h-[46px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl text-sm font-extrabold bg-[#EFE9FB] hover:bg-[#E4DBFA] text-[#5B21B6] border border-[#DDD4F7] transition-all whitespace-nowrap cursor-pointer"
                  >
                    <Gavel className="w-4 h-4 shrink-0" />
                    <span>Auction</span>
                  </button>
                </div>
                {!canAfford && (
                  <p className="text-center text-[11px] font-bold text-[#DC2626]">
                    Not enough cash (${state.players[localPlayerId].cash}) — send to Auction!
                  </p>
                )}
              </div>
            ) : (
              <div className="rounded-2xl bg-[#EFE9FB] border border-[#DDD4F7] px-3.5 py-2.5 text-center text-xs font-extrabold text-[#5B21B6]">
                ⏳ {state.players[state.turn].name} is deciding whether to buy {space.name}…
              </div>
            )
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-2xl bg-white hover:bg-[#FAF7F2] border border-[#EAE4DC] text-xs sm:text-sm font-extrabold text-[#1F242D] cursor-pointer transition-colors"
            >
              <Home className="w-4 h-4 text-[#FF6B57]" />
              <span>Close Deed</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
