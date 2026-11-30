import { Clock, Gavel, ShoppingBag, X } from 'lucide-react';
import { getSpace, ownsFullColorGroup } from '../../game/monopolyLogic';
import type { MonopolyPlayerId, MonopolyState } from '../../game/monopolyTypes';
import { formatMonopolyCash } from './monopolyArtMeta';
import { MonopolyTitleDeedCard } from './MonopolyTitleDeedCard';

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
  const hasMonopoly =
    ownerId && space.colorGroup ? ownsFullColorGroup(state, ownerId, space.colorGroup) : false;

  const canAfford = (space.price ?? 0) <= state.players[localPlayerId].cash;
  const isMyTurnToBuy = mode === 'buy' && state.turn === localPlayerId;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={space.name}
      data-testid={mode === 'buy' ? 'monopoly-buy-modal' : 'monopoly-inspect-modal'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F242D]/48 p-3.5"
      onClick={mode === 'inspect' ? onClose : undefined}
    >
      <div
        className="relative w-full max-w-[360px] space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Floating Close Button on Inspect Mode */}
        {mode === 'inspect' && onClose && (
          <button
            type="button"
            data-testid="monopoly-deed-close"
            onClick={onClose}
            aria-label="Fermer la carte"
            className="absolute -top-3 -right-2 z-30 w-9 h-9 rounded-full bg-[#FFFDF9] hover:bg-[#FFE8E2] border border-[#D8CEC0] text-[#1F242D] shadow-md flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {/* Authentic Printed Luxury Title Deed Card */}
        <MonopolyTitleDeedCard
          space={space}
          ownerName={owner?.name ?? null}
          isMortgaged={isMortgaged}
          houseCount={houseCount}
          hasMonopoly={hasMonopoly}
          variant="full"
        />

        {/* Action Strip Below the Printed Deed Card */}
        <div className="rounded-2xl bg-[#FFFDF9] border border-[#D8CEC0] p-3 shadow-[0_12px_30px_rgba(31,36,45,0.16)]">
          {mode === 'buy' ? (
            isMyTurnToBuy ? (
              <div className="space-y-2">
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
                    <span>Acheter {formatMonopolyCash(space.price ?? 0)}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="monopoly-auction-btn"
                    onClick={onAuction}
                    className="min-h-[46px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl text-sm font-extrabold bg-[#EFE9FB] hover:bg-[#E4DBFA] text-[#5B21B6] border border-[#DDD4F7] transition-all whitespace-nowrap cursor-pointer"
                  >
                    <Gavel className="w-4 h-4 shrink-0" />
                    <span>Enchères</span>
                  </button>
                </div>
                {!canAfford && (
                  <p className="text-center text-[11px] font-bold text-[#DC2626] tabular-nums">
                    Solde insuffisant ({formatMonopolyCash(state.players[localPlayerId].cash)}) — mets en enchères !
                  </p>
                )}
              </div>
            ) : (
              <div className="rounded-xl bg-[#EFE9FB] border border-[#DDD4F7] px-3.5 py-2.5 flex items-center justify-center gap-1.5 text-center text-xs font-extrabold text-[#5B21B6]">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>{state.players[state.turn].name} décide d&apos;acheter {space.name}…</span>
              </div>
            )
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE9FB] border border-[#EAE4DC] text-xs sm:text-sm font-extrabold text-[#1F242D] cursor-pointer transition-colors"
            >
              <span>Fermer le titre</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
