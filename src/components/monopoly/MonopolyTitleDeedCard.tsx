import type { ReactNode } from 'react';
import { COLOR_GROUP_META } from '../../game/monopolyData';
import { getUnmortgageCost } from '../../game/monopolyLogic';
import type { MonopolySpace } from '../../game/monopolyTypes';
import { useI18n } from '../../i18n/LanguageContext';
import { getLocalizedSpaceName } from '../../i18n/monopolyI18n';
import { formatMonopolyCash, getDeedHeaderTextColor } from './monopolyArtMeta';
import {
  IsometricHotelSvg,
  IsometricHouseSvg,
  LightBulbSvg,
  LocomotiveSvg,
  MonopolySpaceIllustration,
  WaterFaucetSvg,
} from './MonopolyBoardArtwork';

interface MonopolyTitleDeedCardProps {
  space: MonopolySpace;
  ownerName?: string | null;
  isMortgaged?: boolean;
  houseCount?: number;
  hasMonopoly?: boolean;
  variant?: 'full' | 'compact' | 'mini';
  selected?: boolean;
  onClick?: () => void;
  footerActions?: ReactNode;
}

function MortgagedStamp({ label, compact = false }: { label: string; compact?: boolean }) {
  return (
    <div
      data-testid="monopoly-mortgaged-stamp"
      aria-label={label}
      className={`pointer-events-none absolute inset-0 z-20 flex overflow-hidden ${
        compact ? 'items-start justify-end pt-3 pe-3' : 'items-center justify-center'
      }`}
    >
      <div
        className={`-rotate-12 rounded-md border-[2.5px] border-[#D92D20]/85 bg-[#FFFDF9]/92 shadow-[0_2px_10px_rgba(217,45,32,0.16)] ${
          compact ? 'px-2 py-0.5 border-[1.8px]' : 'px-4 py-1.5'
        }`}
      >
        <span
          className={`font-deed-serif font-extrabold uppercase tracking-[0.14em] text-[#D92D20] leading-none ${
            compact ? 'text-[9px]' : 'text-sm sm:text-base'
          }`}
        >
          {label}
        </span>
      </div>
    </div>
  );
}

/**
 * Authentic luxury printed Monopoly Title Deed card.
 * Fully localized in pure FR, EN, and AR with zero mixed languages.
 */
export function MonopolyTitleDeedCard({
  space,
  ownerName,
  isMortgaged = false,
  houseCount = 0,
  hasMonopoly = false,
  variant = 'full',
  selected = false,
  onClick,
  footerActions,
}: MonopolyTitleDeedCardProps) {
  const { lang, t } = useI18n();
  const groupMeta = space.colorGroup ? COLOR_GROUP_META[space.colorGroup] : null;
  const headerFg = space.colorGroup ? getDeedHeaderTextColor(space.colorGroup) : '#1F242D';
  const loc = getLocalizedSpaceName(space.index, lang);

  if (variant === 'mini') {
    const Wrapper = onClick ? 'button' : 'div';
    return (
      <Wrapper
        type={onClick ? 'button' : undefined}
        onClick={onClick}
        data-testid={`monopoly-mini-deed-${space.index}`}
        className={`relative w-[108px] rounded-xl p-[4px] text-start transition-all select-none overflow-hidden ${
          isMortgaged ? 'monopoly-deed-mortgaged-bg' : 'monopoly-deed-paper'
        } ${
          selected
            ? 'border-2 border-[#FF6B57] ring-2 ring-[#FF6B57]/25 shadow-[0_6px_16px_rgba(255,107,87,0.22)] -translate-y-0.5'
            : 'border border-[#D9CFC0] shadow-[0_2px_6px_rgba(31,36,45,0.08)] hover:border-[#FF6B57]/70'
        } ${onClick ? 'cursor-pointer' : ''}`}
      >
        <div className="rounded-[8px] border border-[#D8CEC0]/90 overflow-hidden bg-transparent">
          {groupMeta ? (
            <div
              style={{ backgroundColor: groupMeta.hex, color: headerFg }}
              className="px-1.5 py-1 text-center border-b border-black/10"
            >
              <p className="font-deed-serif text-[10px] font-bold uppercase leading-tight truncate">
                {loc.shortName}
              </p>
            </div>
          ) : (
            <div className="px-1.5 py-1.5 bg-[#FAF5EC] border-b border-[#E5DDD0] flex flex-col items-center">
              {space.type === 'railroad' ? (
                <LocomotiveSvg className="w-9 h-6" />
              ) : space.index === 12 ? (
                <LightBulbSvg className="w-6 h-6" />
              ) : (
                <WaterFaucetSvg className="w-6 h-6" />
              )}
              <p className="font-deed-serif text-[9.5px] font-bold uppercase text-[#1F242D] leading-tight truncate max-w-full mt-0.5">
                {loc.shortName}
              </p>
            </div>
          )}

          <div className="px-1.5 py-1.5 flex items-center justify-center text-[10px] font-extrabold text-[#1F242D] tabular-nums">
            {space.price ? formatMonopolyCash(space.price) : '—'}
          </div>
        </div>

        {isMortgaged && <MortgagedStamp label={t.monoMortgagedStamp} compact />}
      </Wrapper>
    );
  }

  if (variant === 'compact') {
    const activeRent =
      space.type === 'street' && space.rents
        ? houseCount > 0
          ? space.rents[houseCount]
          : hasMonopoly
            ? space.rents[0] * 2
            : space.rents[0]
        : null;

    return (
      <div
        data-testid={`monopoly-drawer-deed-${space.index}`}
        className={`relative rounded-2xl p-[5px] border border-[#D8CEC0] shadow-[0_4px_14px_rgba(31,36,45,0.07)] overflow-hidden transition-colors ${
          isMortgaged ? 'monopoly-deed-mortgaged-bg' : 'monopoly-deed-paper'
        }`}
      >
        <div className="rounded-[12px] border border-[#DDD3C5] overflow-hidden">
          {groupMeta ? (
            <div
              style={{ backgroundColor: groupMeta.hex, color: headerFg }}
              className={`px-3 py-2 flex items-center justify-between gap-2 border-b border-black/10 ${
                isMortgaged ? 'opacity-65 saturate-50' : ''
              }`}
            >
              <div className="min-w-0">
                <p className="text-[8px] font-extrabold uppercase tracking-[0.16em] opacity-85 leading-none">
                  {t.monoDeedTitle}
                </p>
                <p className="font-deed-serif text-sm font-extrabold uppercase tracking-wide truncate mt-0.5 leading-tight">
                  {loc.name}
                </p>
              </div>
              {space.price && (
                <span className="text-[11px] font-extrabold tabular-nums shrink-0 opacity-95">
                  {formatMonopolyCash(space.price)}
                </span>
              )}
            </div>
          ) : (
            <div
              className={`px-3 py-2 bg-[#FAF5EC] border-b border-[#E5DDD0] flex items-center justify-between gap-2 ${
                isMortgaged ? 'opacity-65 saturate-50' : ''
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-8 h-6 flex items-center justify-center shrink-0">
                  {space.type === 'railroad' ? (
                    <LocomotiveSvg className="w-8 h-6" />
                  ) : space.index === 12 ? (
                    <LightBulbSvg className="w-6 h-6" />
                  ) : (
                    <WaterFaucetSvg className="w-6 h-6" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-[8px] font-extrabold uppercase tracking-[0.14em] text-[#6B7280] leading-none">
                    {t.monoDeedTitle}
                  </p>
                  <p className="font-deed-serif text-sm font-extrabold uppercase text-[#1F242D] truncate mt-0.5 leading-tight">
                    {loc.name}
                  </p>
                </div>
              </div>
              {space.price && (
                <span className="text-[11px] font-extrabold text-[#1F242D] tabular-nums shrink-0">
                  {formatMonopolyCash(space.price)}
                </span>
              )}
            </div>
          )}

          <div className="px-3 py-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
              <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
                {isMortgaged ? (
                  <span className="font-bold text-[#B91C1C]">
                    {t.monoUnmortgageCostLabel}: {formatMonopolyCash(getUnmortgageCost(space))}
                  </span>
                ) : space.type === 'street' ? (
                  <>
                    <span className="font-bold text-[#4B5563]">
                      {t.monoRentBase}:{' '}
                      <strong className="text-[#1F242D]">
                        {formatMonopolyCash(activeRent ?? 0)}
                      </strong>
                    </span>
                    {houseCount === 5 ? (
                      <span className="inline-flex items-center gap-0.5 text-[#DC2626] font-extrabold">
                        <IsometricHotelSvg className="w-4 h-4" />
                      </span>
                    ) : houseCount > 0 ? (
                      <span className="inline-flex items-center gap-0.5">
                        {Array.from({ length: houseCount }).map((_, idx) => (
                          <IsometricHouseSvg key={idx} className="w-3.5 h-3.5" />
                        ))}
                      </span>
                    ) : hasMonopoly ? (
                      <span className="text-[10px] font-extrabold text-[#15803D]">×2</span>
                    ) : null}
                  </>
                ) : space.type === 'railroad' ? (
                  <span className="font-semibold text-[#4B5563]">$25 · $50 · $100 · $200</span>
                ) : (
                  <span className="font-semibold text-[#4B5563]">4× / 10×</span>
                )}
              </div>

              {space.houseCost && !isMortgaged && (
                <span className="text-[10.5px] font-bold text-[#6B7280] shrink-0">
                  {formatMonopolyCash(space.houseCost)}
                </span>
              )}
            </div>

            {footerActions && (
              <div className="pt-1.5 border-t border-[#EAE4DC]/80 flex items-center justify-end gap-1.5 relative z-30">
                {footerActions}
              </div>
            )}
          </div>
        </div>

        {isMortgaged && <MortgagedStamp label={t.monoMortgagedStamp} compact />}
      </div>
    );
  }

  const houseLabels = [
    t.monoRentHouse1,
    t.monoRentHouse2,
    t.monoRentHouse3,
    t.monoRentHouse4,
  ];

  return (
    <div
      data-testid="monopoly-title-deed-card"
      data-mortgaged={isMortgaged ? 'true' : 'false'}
      className={`relative rounded-[22px] p-2 border-2 border-[#D6CBBB] shadow-[0_14px_34px_rgba(31,36,45,0.14)] overflow-hidden ${
        isMortgaged ? 'monopoly-deed-mortgaged-bg' : 'monopoly-deed-paper'
      }`}
    >
      <div className="rounded-[15px] border border-[#C9BCAA] p-3 sm:p-4 space-y-3">
        {space.type === 'street' && groupMeta && (
          <div
            style={{ backgroundColor: groupMeta.hex, color: headerFg }}
            className={`rounded-xl border border-black/15 px-4 py-3 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] ${
              isMortgaged ? 'opacity-65 saturate-50' : ''
            }`}
          >
            <p className="text-[9.5px] font-extrabold uppercase tracking-[0.22em] opacity-90 leading-none">
              {t.monoDeedTitle}
            </p>
            <h3 className="font-deed-serif mt-1.5 text-lg sm:text-xl font-extrabold uppercase tracking-wider leading-tight">
              {loc.name}
            </h3>
          </div>
        )}

        {space.type === 'railroad' && (
          <div className="text-center pb-2 border-b border-[#DCD2C4]">
            <p className="text-[9.5px] font-extrabold uppercase tracking-[0.22em] text-[#6B7280]">
              {t.monoDeedTitle}
            </p>
            <div className="my-2 mx-auto w-24 h-14 flex items-center justify-center">
              <LocomotiveSvg className="w-full h-full" />
            </div>
            <h3 className="font-deed-serif text-lg sm:text-xl font-extrabold uppercase tracking-wider text-[#1F242D]">
              {loc.name}
            </h3>
          </div>
        )}

        {space.type === 'utility' && (
          <div className="text-center pb-2 border-b border-[#DCD2C4]">
            <p className="text-[9.5px] font-extrabold uppercase tracking-[0.22em] text-[#6B7280]">
              {t.monoDeedTitle}
            </p>
            <div className="my-2 mx-auto w-16 h-16 flex items-center justify-center">
              {space.index === 12 ? (
                <LightBulbSvg className="w-full h-full" />
              ) : (
                <WaterFaucetSvg className="w-full h-full" />
              )}
            </div>
            <h3 className="font-deed-serif text-lg sm:text-xl font-extrabold uppercase tracking-wider text-[#1F242D]">
              {loc.name}
            </h3>
          </div>
        )}

        {space.type !== 'street' && space.type !== 'railroad' && space.type !== 'utility' && (
          <div className="text-center pb-2 border-b border-[#DCD2C4]">
            <div className="my-2.5 mx-auto w-16 h-14 flex items-center justify-center">
              <MonopolySpaceIllustration space={space} className="w-full h-full" />
            </div>
            <h3 className="font-deed-serif text-lg sm:text-xl font-extrabold uppercase tracking-wider text-[#1F242D]">
              {loc.name}
            </h3>
          </div>
        )}

        {space.price !== undefined && (
          <div className="flex items-center justify-between text-[11px] font-bold text-[#6B7280] border-b border-[#EAE4DC] pb-2 tabular-nums">
            <span>
              {ownerName ? (
                <>
                  {t.monoOwnerLabel}: <strong className="text-[#1F242D]">{ownerName}</strong>
                </>
              ) : (
                <strong className="text-[#15803D]">{t.monoUnownedLabel}</strong>
              )}
            </span>
            <span className="font-extrabold text-[#1F242D]">{formatMonopolyCash(space.price)}</span>
          </div>
        )}

        {space.type === 'street' && space.rents && (
          <div className="space-y-2 text-xs tabular-nums">
            <div className="space-y-0.5 pb-1.5 border-b border-[#EAE4DC]">
              <div className="flex items-center justify-between font-extrabold text-[#1F242D] text-[13px]">
                <span>{t.monoRentBase}</span>
                <span>{formatMonopolyCash(space.rents[0])}</span>
              </div>
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#15803D]">
                <span>{t.monoRentMonopoly}</span>
                <span className="font-extrabold">{formatMonopolyCash(space.rents[0] * 2)}</span>
              </div>
            </div>

            <div className="space-y-1.5">
              {[1, 2, 3, 4].map((h, idx) => {
                const isCurrent = houseCount === h && !isMortgaged;
                return (
                  <div
                    key={h}
                    className={`flex items-center justify-between px-1.5 py-0.5 rounded-md ${
                      isCurrent
                        ? 'bg-[#FFE8E2] text-[#B91C1C] font-extrabold'
                        : 'text-[#374151] font-semibold'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <IsometricHouseSvg className="w-4 h-4 shrink-0" />
                      <span>{houseLabels[idx]}</span>
                    </span>
                    <span className="font-extrabold text-[#1F242D]">
                      {formatMonopolyCash(space.rents![h])}
                    </span>
                  </div>
                );
              })}

              <div
                className={`flex items-center justify-between px-1.5 py-1 rounded-md ${
                  houseCount === 5 && !isMortgaged
                    ? 'bg-[#FFE8E2] text-[#B91C1C] font-extrabold'
                    : 'bg-[#FAF5EC] text-[#1F242D] font-extrabold'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <IsometricHotelSvg className="w-4 h-4 shrink-0" />
                  <span>{t.monoRentHotel}</span>
                </span>
                <span>{formatMonopolyCash(space.rents[5])}</span>
              </div>
            </div>

            <div className="pt-2 border-t border-[#DCD2C4] space-y-1 text-[11px] text-[#4B5563]">
              <div className="flex items-center justify-between">
                <span>{t.monoHouseCostLabel}</span>
                <span className="font-extrabold text-[#1F242D]">
                  {formatMonopolyCash(space.houseCost ?? 0)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>{t.monoMortgageValueLabel}</span>
                <span className="font-extrabold text-[#1F242D]">
                  {formatMonopolyCash(space.mortgageValue ?? 0)} /{' '}
                  {formatMonopolyCash(getUnmortgageCost(space))}
                </span>
              </div>
            </div>
          </div>
        )}

        {space.type === 'railroad' && (
          <div className="space-y-2 text-xs tabular-nums">
            <div className="space-y-1.5">
              {[
                { label: t.monoRailroadRent1, rent: 25 },
                { label: t.monoRailroadRent2, rent: 50 },
                { label: t.monoRailroadRent3, rent: 100 },
                { label: t.monoRailroadRent4, rent: 200 },
              ].map((row, i) => (
                <div
                  key={row.label}
                  className={`flex items-center justify-between px-2 py-1 rounded-md ${
                    i === 3 ? 'bg-[#EBF7EE] font-extrabold text-[#15803D]' : 'text-[#374151] font-semibold'
                  }`}
                >
                  <span>{row.label}</span>
                  <span className="font-extrabold">{formatMonopolyCash(row.rent)}</span>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-[#DCD2C4] flex items-center justify-between text-[11px] text-[#4B5563]">
              <span>{t.monoMortgageValueLabel}</span>
              <span className="font-extrabold text-[#1F242D]">
                {formatMonopolyCash(space.mortgageValue ?? 100)} /{' '}
                {formatMonopolyCash(getUnmortgageCost(space))}
              </span>
            </div>
          </div>
        )}

        {space.type === 'utility' && (
          <div className="space-y-2.5 text-xs text-[#374151] leading-relaxed">
            <div className="rounded-xl bg-[#FAF5EC] border border-[#EAE4DC] p-2.5 space-y-1.5 font-semibold">
              <p>{t.monoUtilityDesc1}</p>
              <p>{t.monoUtilityDesc2}</p>
            </div>

            <div className="pt-1.5 border-t border-[#DCD2C4] flex items-center justify-between text-[11px] text-[#4B5563] tabular-nums">
              <span>{t.monoMortgageValueLabel}</span>
              <span className="font-extrabold text-[#1F242D]">
                {formatMonopolyCash(space.mortgageValue ?? 75)} /{' '}
                {formatMonopolyCash(getUnmortgageCost(space))}
              </span>
            </div>
          </div>
        )}

        {space.type !== 'street' && space.type !== 'railroad' && space.type !== 'utility' && (
          <p className="text-xs sm:text-sm text-[#4B5563] text-center leading-relaxed py-1">
            {space.type === 'go' && t.monoRulesBasicsBody}
            {space.type === 'jail' && t.monoRulesJailBody}
            {space.type === 'free_parking' && loc.name}
            {space.type === 'go_to_jail' && t.monoRulesJailBody}
            {space.type === 'tax' && `${loc.name}: ${formatMonopolyCash(space.taxAmount ?? 0)}`}
            {space.type === 'chance' && t.monoChanceLabel}
            {space.type === 'community_chest' && t.monoChestLabel}
          </p>
        )}
      </div>

      {isMortgaged && <MortgagedStamp label={t.monoMortgagedStamp} />}
    </div>
  );
}
