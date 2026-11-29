import { Briefcase, Building2, Minus, Plus, X } from 'lucide-react';
import { COLOR_GROUP_META, RAILROAD_SPACES, UTILITY_SPACES } from '../../game/monopolyData';
import {
  canBuildHouse,
  canMortgageProperty,
  canSellHouse,
  canUnmortgageProperty,
  getOwnedSpaces,
  getSpace,
  getUnmortgageCost,
  ownsFullColorGroup,
} from '../../game/monopolyLogic';
import type { MonopolyColorGroup, MonopolyPlayerId, MonopolyState } from '../../game/monopolyTypes';

interface MonopolyPropertiesDrawerProps {
  open: boolean;
  state: MonopolyState;
  localPlayerId: MonopolyPlayerId;
  onBuildHouse: (spaceIndex: number) => void;
  onSellHouse: (spaceIndex: number) => void;
  onMortgage: (spaceIndex: number) => void;
  onUnmortgage: (spaceIndex: number) => void;
  onClose: () => void;
}

const COLOR_ORDER: MonopolyColorGroup[] = [
  'brown',
  'light_blue',
  'pink',
  'orange',
  'red',
  'yellow',
  'green',
  'dark_blue',
];

export function MonopolyPropertiesDrawer({
  open,
  state,
  localPlayerId,
  onBuildHouse,
  onSellHouse,
  onMortgage,
  onUnmortgage,
  onClose,
}: MonopolyPropertiesDrawerProps) {
  if (!open) return null;

  const owned = getOwnedSpaces(state, localPlayerId);
  const player = state.players[localPlayerId];
  const canActNow =
    (state.turn === localPlayerId &&
      state.phase !== 'AUCTION' &&
      state.phase !== 'TRADE_PENDING' &&
      state.phase !== 'GAME_OVER') ||
    (state.phase === 'RAISE_FUNDS' && state.debt?.debtor === localPlayerId);

  const ownedRailroads = RAILROAD_SPACES.filter((idx) => state.ownership[String(idx)] === localPlayerId);
  const ownedUtilities = UTILITY_SPACES.filter((idx) => state.ownership[String(idx)] === localPlayerId);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="My Properties"
      data-testid="monopoly-properties-drawer"
      className="fixed inset-0 z-50 flex justify-end bg-[#1F242D]/40 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md h-full bg-[#FAF7F2] border-s border-[#EAE4DC] shadow-[0_0_40px_rgba(31,36,45,0.2)] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3.5 bg-white border-b border-[#EAE4DC] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-2xl bg-[#FEF6DC] text-[#B45309] flex items-center justify-center shrink-0">
              <Briefcase className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-[#1F242D] truncate">
                My Properties ({owned.length})
              </h2>
              <p className="text-xs font-bold text-[#6B7280] tabular-nums">
                Cash: <span className="text-[#15803D]">${player.cash}</span>
                {player.getOutOfJailCards > 0 && ` · 🎟️ ${player.getOutOfJailCards} Jail Card`}
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="monopoly-properties-close"
            onClick={onClose}
            aria-label="Close properties"
            className="w-9 h-9 rounded-full bg-[#FAF7F2] hover:bg-[#EFE9FB] border border-[#EAE4DC] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Debt reminder if raising funds */}
        {state.phase === 'RAISE_FUNDS' && state.debt?.debtor === localPlayerId && (
          <div className="px-4 py-2.5 bg-[#FEF2F2] border-b border-[#FECACA] text-xs font-bold text-[#B91C1C]">
            Debt due: <strong>${state.debt.amount}</strong> — sell houses (50% refund) or mortgage
            properties (50% value) to cover it.
          </div>
        )}

        {/* Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
          {owned.length === 0 ? (
            <div className="rounded-3xl bg-white border border-[#EAE4DC] p-6 text-center space-y-2">
              <Building2 className="w-8 h-8 text-[#9CA3AF] mx-auto" />
              <p className="text-sm font-extrabold text-[#1F242D]">No properties owned yet</p>
              <p className="text-xs text-[#6B7280]">
                Land on unowned spaces to buy them, win auctions, or make a trade!
              </p>
            </div>
          ) : (
            <>
              {/* Streets grouped by color */}
              {COLOR_ORDER.map((group) => {
                const meta = COLOR_GROUP_META[group];
                const groupOwned = meta.spaces.filter(
                  (idx) => state.ownership[String(idx)] === localPlayerId,
                );
                if (groupOwned.length === 0) return null;
                const fullSet = ownsFullColorGroup(state, localPlayerId, group);

                return (
                  <div
                    key={group}
                    className="rounded-2xl bg-white border border-[#EAE4DC] overflow-hidden shadow-2xs"
                  >
                    <div
                      style={{ backgroundColor: meta.softBg, borderColor: meta.border }}
                      className="px-3.5 py-2 border-b flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          style={{ backgroundColor: meta.hex }}
                          className="w-3.5 h-3.5 rounded-full border border-white shadow-2xs shrink-0"
                        />
                        <span className="text-xs font-extrabold text-[#1F242D]">
                          {meta.name} ({groupOwned.length}/{meta.spaces.length})
                        </span>
                      </div>
                      {fullSet && (
                        <span className="px-2 py-0.5 rounded-full bg-[#15803D] text-white text-[10px] font-extrabold">
                          MONOPOLY
                        </span>
                      )}
                    </div>

                    <div className="divide-y divide-[#F1ECE4]">
                      {groupOwned.map((idx) => {
                        const space = getSpace(idx);
                        const key = String(idx);
                        const houses = state.houses[key] ?? 0;
                        const isMort = Boolean(state.mortgaged[key]);
                        const canBuild = canActNow && canBuildHouse(state, localPlayerId, idx);
                        const canSell = canActNow && canSellHouse(state, localPlayerId, idx);
                        const canMort = canActNow && canMortgageProperty(state, localPlayerId, idx);
                        const canUnmort =
                          canActNow && canUnmortgageProperty(state, localPlayerId, idx);
                        const unmortCost = getUnmortgageCost(space);

                        return (
                          <div key={idx} className="p-3 flex flex-col gap-2">
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-xs sm:text-sm font-extrabold text-[#1F242D] truncate">
                                  {space.name}
                                </p>
                                <p className="text-[11px] font-semibold text-[#6B7280] tabular-nums">
                                  {isMort
                                    ? `Mortgaged · Unmortgage $${unmortCost}`
                                    : houses === 5
                                      ? `🏨 Hotel · Rent $${space.rents?.[5]}`
                                      : houses > 0
                                        ? `${'🏠'.repeat(houses)} · Rent $${space.rents?.[houses]}`
                                        : `Base Rent $${fullSet ? (space.rents?.[0] ?? 0) * 2 : space.rents?.[0]} · House $${space.houseCost}`}
                                </p>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {fullSet && !isMort && (
                                  <>
                                    <button
                                      type="button"
                                      data-testid={`monopoly-sell-house-${idx}`}
                                      disabled={!canSell}
                                      onClick={() => onSellHouse(idx)}
                                      title="Sell house (50% refund, even selling)"
                                      className={`h-8 px-2 rounded-xl text-[11px] font-extrabold inline-flex items-center gap-0.5 border transition-colors ${
                                        canSell
                                          ? 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA] hover:bg-[#FEE2E2] cursor-pointer'
                                          : 'bg-[#F5F2EC] text-[#9CA3AF] border-[#EAE4DC] cursor-not-allowed'
                                      }`}
                                    >
                                      <Minus className="w-3 h-3" />
                                      <span>🏠</span>
                                    </button>
                                    <button
                                      type="button"
                                      data-testid={`monopoly-build-house-${idx}`}
                                      disabled={!canBuild}
                                      onClick={() => onBuildHouse(idx)}
                                      title={`Build ${houses === 4 ? 'Hotel' : 'House'} ($${space.houseCost}, even building)`}
                                      className={`h-8 px-2.5 rounded-xl text-[11px] font-extrabold inline-flex items-center gap-0.5 transition-colors ${
                                        canBuild
                                          ? 'bg-[#16A34A] hover:bg-[#15803D] text-white cursor-pointer'
                                          : 'bg-[#F5F2EC] text-[#9CA3AF] border border-[#EAE4DC] cursor-not-allowed'
                                      }`}
                                    >
                                      <Plus className="w-3 h-3" />
                                      <span>{houses === 4 ? '🏨' : '🏠'}</span>
                                    </button>
                                  </>
                                )}

                                {isMort ? (
                                  <button
                                    type="button"
                                    data-testid={`monopoly-unmortgage-${idx}`}
                                    disabled={!canUnmort}
                                    onClick={() => onUnmortgage(idx)}
                                    className={`h-8 px-2.5 rounded-xl text-[11px] font-extrabold tabular-nums transition-colors ${
                                      canUnmort
                                        ? 'bg-[#1F242D] hover:bg-[#313846] text-white cursor-pointer'
                                        : 'bg-[#F5F2EC] text-[#9CA3AF] border border-[#EAE4DC] cursor-not-allowed'
                                    }`}
                                  >
                                    Lift -${unmortCost}
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    data-testid={`monopoly-mortgage-${idx}`}
                                    disabled={!canMort}
                                    onClick={() => onMortgage(idx)}
                                    title="Mortgage for 50% cash (requires 0 houses on color group)"
                                    className={`h-8 px-2.5 rounded-xl text-[11px] font-extrabold tabular-nums border transition-colors ${
                                      canMort
                                        ? 'bg-[#FEF6DC] hover:bg-[#FDEFC3] text-[#B45309] border-[#F3E3BE] cursor-pointer'
                                        : 'bg-[#F5F2EC] text-[#9CA3AF] border-[#EAE4DC] cursor-not-allowed'
                                    }`}
                                  >
                                    Mortg +${space.mortgageValue}
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {/* Railroads & Utilities */}
              {(ownedRailroads.length > 0 || ownedUtilities.length > 0) && (
                <div className="rounded-2xl bg-white border border-[#EAE4DC] overflow-hidden shadow-2xs">
                  <div className="px-3.5 py-2 bg-[#FAF7F2] border-b border-[#EAE4DC] text-xs font-extrabold text-[#1F242D]">
                    🚂 Railroads & 💡 Utilities
                  </div>
                  <div className="divide-y divide-[#F1ECE4]">
                    {[...ownedRailroads, ...ownedUtilities].map((idx) => {
                      const space = getSpace(idx);
                      const isMort = Boolean(state.mortgaged[String(idx)]);
                      const canMort = canActNow && canMortgageProperty(state, localPlayerId, idx);
                      const canUnmort =
                        canActNow && canUnmortgageProperty(state, localPlayerId, idx);
                      const unmortCost = getUnmortgageCost(space);

                      return (
                        <div key={idx} className="p-3 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-extrabold text-[#1F242D] truncate">
                              {space.type === 'railroad' ? '🚂 ' : '💡 '}
                              {space.name}
                            </p>
                            <p className="text-[11px] font-semibold text-[#6B7280] tabular-nums">
                              {isMort
                                ? `Mortgaged · Lift $${unmortCost}`
                                : `Mortgage value $${space.mortgageValue}`}
                            </p>
                          </div>
                          {isMort ? (
                            <button
                              type="button"
                              disabled={!canUnmort}
                              onClick={() => onUnmortgage(idx)}
                              className={`h-8 px-2.5 rounded-xl text-[11px] font-extrabold tabular-nums ${
                                canUnmort
                                  ? 'bg-[#1F242D] text-white cursor-pointer'
                                  : 'bg-[#F5F2EC] text-[#9CA3AF] border border-[#EAE4DC] cursor-not-allowed'
                              }`}
                            >
                              Lift -${unmortCost}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={!canMort}
                              onClick={() => onMortgage(idx)}
                              className={`h-8 px-2.5 rounded-xl text-[11px] font-extrabold tabular-nums border ${
                                canMort
                                  ? 'bg-[#FEF6DC] text-[#B45309] border-[#F3E3BE] cursor-pointer'
                                  : 'bg-[#F5F2EC] text-[#9CA3AF] border-[#EAE4DC] cursor-not-allowed'
                              }`}
                            >
                              Mortg +${space.mortgageValue}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
