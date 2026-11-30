import { Clock, Gavel, ShoppingBag, X } from 'lucide-react';
import { getSpace, ownsFullColorGroup } from '../../game/monopolyLogic';
import type { MonopolyPlayerId, MonopolyState } from '../../game/monopolyTypes';
import { useI18n } from '../../i18n/LanguageContext';
import { getLocalizedSpaceName } from '../../i18n/monopolyI18n';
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
  const { lang, t } = useI18n();
  if (spaceIndex === null) return null;

  const space = getSpace(spaceIndex);
  const loc = getLocalizedSpaceName(space.index, lang);
  const key = String(space.index);
  const ownerId = state.ownership[key];
  const owner = ownerId ? state.players[ownerId] : null;
  const isMortgaged = Boolean(state.mortgaged[key]);
  const houseCount = state.houses[key] ?? 0;
  const hasMonopoly =
    ownerId && space.colorGroup ? ownsFullColorGroup(state, ownerId, space.colorGroup) : false;

  const localPlayer = state.players[localPlayerId];
  const activePlayer = state.players[state.turn];
  const canAfford = (space.price ?? 0) <= (localPlayer?.cash ?? 0);
  const isMyTurnToBuy = mode === 'buy' && state.turn === localPlayerId;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={loc.name}
      data-testid={mode === 'buy' ? 'monopoly-buy-modal' : 'monopoly-inspect-modal'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F242D]/48 p-3.5"
      onClick={mode === 'inspect' ? onClose : undefined}
    >
      <div
        className="relative w-full max-w-[360px] space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        {mode === 'inspect' && onClose && (
          <button
            type="button"
            data-testid="monopoly-deed-close"
            onClick={onClose}
            aria-label={t.closeBtn}
            className="absolute -top-3 -end-2 z-30 w-9 h-9 rounded-full bg-[#FFFDF9] hover:bg-[#FFE8E2] border border-[#D8CEC0] text-[#1F242D] shadow-md flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        <MonopolyTitleDeedCard
          space={space}
          ownerName={owner?.name ?? null}
          isMortgaged={isMortgaged}
          houseCount={houseCount}
          hasMonopoly={hasMonopoly}
          variant="full"
        />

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
                        ? 'tactile-btn-coral cursor-pointer'
                        : 'bg-[#EAE4DC] text-[#6B7280] cursor-not-allowed'
                    }`}
                  >
                    <ShoppingBag className="w-4 h-4 shrink-0" />
                    <span>
                      {t.monoBuyBtn} {formatMonopolyCash(space.price ?? 0)}
                    </span>
                  </button>
                  <button
                    type="button"
                    data-testid="monopoly-auction-btn"
                    onClick={onAuction}
                    className="tactile-btn-cream min-h-[46px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl text-sm font-extrabold text-[#5B21B6] transition-all whitespace-nowrap cursor-pointer"
                  >
                    <Gavel className="w-4 h-4 shrink-0" />
                    <span>{t.monoAuctionBtn}</span>
                  </button>
                </div>
                {!canAfford && (
                  <p className="text-center text-[11px] font-bold text-[#DC2626] tabular-nums">
                    {t.monoCashLabel}: {formatMonopolyCash(localPlayer?.cash ?? 0)}
                  </p>
                )}
              </div>
            ) : (
              <div className="rounded-xl bg-[#EFE9FB] border border-[#DDD4F7] px-3.5 py-2.5 flex items-center justify-center gap-1.5 text-center text-xs font-extrabold text-[#5B21B6]">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {t.monoWaitingFor} {activePlayer?.name ?? ''}
                </span>
              </div>
            )
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="tactile-btn-cream w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl text-xs sm:text-sm font-extrabold text-[#1F242D] cursor-pointer"
            >
              <span>{t.closeBtn}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
