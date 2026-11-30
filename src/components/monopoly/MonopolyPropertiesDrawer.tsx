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
import { formatMonopolyCash } from './monopolyArtMeta';
import {
  BanknoteBadge,
  IsometricHotelSvg,
  IsometricHouseSvg,
  JailFreeKeySvg,
} from './MonopolyBoardArtwork';
import { MonopolyTitleDeedCard } from './MonopolyTitleDeedCard';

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
      aria-label="Mes Propriétés"
      data-testid="monopoly-properties-drawer"
      className="fixed inset-0 z-50 flex justify-end bg-[#1F242D]/42"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md h-full bg-[#FAF7F2] border-s border-[#EAE4DC] shadow-[0_0_40px_rgba(31,36,45,0.2)] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3.5 bg-[#FFFDF9] border-b border-[#EAE4DC] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-2xl bg-[#FEF6DC] border border-[#F3E3BE] text-[#B45309] flex items-center justify-center shrink-0">
              <Briefcase className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="font-deed-serif text-base font-extrabold text-[#1F242D] truncate">
                Mes Propriétés ({owned.length})
              </h2>
              <div className="flex items-center gap-2 mt-0.5">
                <BanknoteBadge amount={player.cash} className="text-[11px]" />
                {player.getOutOfJailCards > 0 && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#92400E]">
                    <JailFreeKeySvg className="w-3.5 h-3.5" />
                    <span>{player.getOutOfJailCards} Libéré</span>
                  </span>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            data-testid="monopoly-properties-close"
            onClick={onClose}
            aria-label="Fermer mes propriétés"
            className="w-9 h-9 rounded-full bg-[#FAF7F2] hover:bg-[#EFE9FB] border border-[#EAE4DC] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Debt reminder if raising funds */}
        {state.phase === 'RAISE_FUNDS' && state.debt?.debtor === localPlayerId && (
          <div className="px-4 py-2.5 bg-[#FEF2F2] border-b border-[#FECACA] text-xs font-bold text-[#B91C1C]">
            Dette à régler : <strong>{formatMonopolyCash(state.debt.amount)}</strong> — vends des
            maisons (50%) ou hypothèque tes titres pour couvrir le montant.
          </div>
        )}

        {/* Content: Luxury Compact Title Deed Cards */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
          {owned.length === 0 ? (
            <div className="rounded-3xl bg-[#FFFDF9] border border-[#EAE4DC] p-6 text-center space-y-2">
              <Building2 className="w-8 h-8 text-[#9CA3AF] mx-auto" />
              <p className="text-sm font-extrabold text-[#1F242D]">Aucune propriété pour le moment</p>
              <p className="text-xs text-[#6B7280]">
                Achète des rues libres, remporte des enchères ou propose un échange pour bâtir ton
                empire !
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
                  <div key={group} className="space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <div className="flex items-center gap-2">
                        <span
                          style={{ backgroundColor: meta.hex }}
                          className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                        />
                        <span className="text-xs font-extrabold text-[#1F242D]">
                          {meta.name} · {groupOwned.length}/{meta.spaces.length}
                        </span>
                      </div>
                      {fullSet && (
                        <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#15803D]">
                          Monopole Complet
                        </span>
                      )}
                    </div>

                    <div className="space-y-2.5">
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
                          <MonopolyTitleDeedCard
                            key={idx}
                            space={space}
                            isMortgaged={isMort}
                            houseCount={houses}
                            hasMonopoly={fullSet}
                            variant="compact"
                            footerActions={
                              <>
                                {fullSet && !isMort && (
                                  <>
                                    <button
                                      type="button"
                                      data-testid={`monopoly-sell-house-${idx}`}
                                      disabled={!canSell}
                                      onClick={() => onSellHouse(idx)}
                                      title="Vendre une maison (50%, vente équilibrée)"
                                      className={`h-8 px-2.5 rounded-xl text-[11px] font-extrabold inline-flex items-center gap-1 border transition-colors ${
                                        canSell
                                          ? 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA] hover:bg-[#FEE2E2] cursor-pointer'
                                          : 'bg-[#F5F2EC] text-[#9CA3AF] border-[#EAE4DC] cursor-not-allowed'
                                      }`}
                                    >
                                      <Minus className="w-3 h-3" />
                                      <IsometricHouseSvg className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      data-testid={`monopoly-build-house-${idx}`}
                                      disabled={!canBuild}
                                      onClick={() => onBuildHouse(idx)}
                                      title={`Construire ${houses === 4 ? 'un Hôtel' : 'une Maison'} ($${space.houseCost})`}
                                      className={`h-8 px-2.5 rounded-xl text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors ${
                                        canBuild
                                          ? 'bg-[#16A34A] hover:bg-[#15803D] text-white cursor-pointer'
                                          : 'bg-[#F5F2EC] text-[#9CA3AF] border border-[#EAE4DC] cursor-not-allowed'
                                      }`}
                                    >
                                      <Plus className="w-3 h-3" />
                                      {houses === 4 ? (
                                        <IsometricHotelSvg className="w-3.5 h-3.5" />
                                      ) : (
                                        <IsometricHouseSvg className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                  </>
                                )}

                                {isMort ? (
                                  <button
                                    type="button"
                                    data-testid={`monopoly-unmortgage-${idx}`}
                                    disabled={!canUnmort}
                                    onClick={() => onUnmortgage(idx)}
                                    className={`h-8 px-3 rounded-xl text-[11px] font-extrabold tabular-nums transition-colors ${
                                      canUnmort
                                        ? 'bg-[#1F242D] hover:bg-[#313846] text-white cursor-pointer'
                                        : 'bg-[#F5F2EC] text-[#9CA3AF] border border-[#EAE4DC] cursor-not-allowed'
                                    }`}
                                  >
                                    Lever -{formatMonopolyCash(unmortCost)}
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    data-testid={`monopoly-mortgage-${idx}`}
                                    disabled={!canMort}
                                    onClick={() => onMortgage(idx)}
                                    title="Hypothéquer pour 50% en espèces (sans maison sur le groupe)"
                                    className={`h-8 px-3 rounded-xl text-[11px] font-extrabold tabular-nums border transition-colors ${
                                      canMort
                                        ? 'bg-[#FEF6DC] hover:bg-[#FDEFC3] text-[#B45309] border-[#F3E3BE] cursor-pointer'
                                        : 'bg-[#F5F2EC] text-[#9CA3AF] border-[#EAE4DC] cursor-not-allowed'
                                    }`}
                                  >
                                    Hypoth. +{formatMonopolyCash(space.mortgageValue ?? 0)}
                                  </button>
                                )}
                              </>
                            }
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {/* Railroads & Utilities */}
              {(ownedRailroads.length > 0 || ownedUtilities.length > 0) && (
                <div className="space-y-2">
                  <p className="px-1 text-xs font-extrabold text-[#1F242D]">
                    Gares &amp; Compagnies ({ownedRailroads.length + ownedUtilities.length})
                  </p>
                  <div className="space-y-2.5">
                    {[...ownedRailroads, ...ownedUtilities].map((idx) => {
                      const space = getSpace(idx);
                      const isMort = Boolean(state.mortgaged[String(idx)]);
                      const canMort = canActNow && canMortgageProperty(state, localPlayerId, idx);
                      const canUnmort =
                        canActNow && canUnmortgageProperty(state, localPlayerId, idx);
                      const unmortCost = getUnmortgageCost(space);

                      return (
                        <MonopolyTitleDeedCard
                          key={idx}
                          space={space}
                          isMortgaged={isMort}
                          variant="compact"
                          footerActions={
                            isMort ? (
                              <button
                                type="button"
                                data-testid={`monopoly-unmortgage-${idx}`}
                                disabled={!canUnmort}
                                onClick={() => onUnmortgage(idx)}
                                className={`h-8 px-3 rounded-xl text-[11px] font-extrabold tabular-nums ${
                                  canUnmort
                                    ? 'bg-[#1F242D] text-white cursor-pointer'
                                    : 'bg-[#F5F2EC] text-[#9CA3AF] border border-[#EAE4DC] cursor-not-allowed'
                                }`}
                              >
                                Lever -{formatMonopolyCash(unmortCost)}
                              </button>
                            ) : (
                              <button
                                type="button"
                                data-testid={`monopoly-mortgage-${idx}`}
                                disabled={!canMort}
                                onClick={() => onMortgage(idx)}
                                className={`h-8 px-3 rounded-xl text-[11px] font-extrabold tabular-nums border ${
                                  canMort
                                    ? 'bg-[#FEF6DC] text-[#B45309] border-[#F3E3BE] cursor-pointer'
                                    : 'bg-[#F5F2EC] text-[#9CA3AF] border-[#EAE4DC] cursor-not-allowed'
                                }`}
                              >
                                Hypoth. +{formatMonopolyCash(space.mortgageValue ?? 0)}
                              </button>
                            )
                          }
                        />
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
