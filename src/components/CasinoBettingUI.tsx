import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Clock, Crown, Loader2, Lock, Sparkles } from 'lucide-react';
import {
  STAKE_TIERS,
  canAffordStake,
  canClaimFreeRefill,
  type ActiveMatchStake,
  type StakeTier,
} from '../game/coinsEngine';
import { useCoinReward } from '../hooks/useCoinReward';
import { useI18n } from '../i18n/LanguageContext';
import { formatRewardCooldownMMSS } from '../utils/coinRewardLogic';

interface ChipTheme {
  rim: string;
  rimDark: string;
  body: string;
  stripe: string;
  centerBg: string;
  centerStroke: string;
  textColor: string;
  activeRing: string;
  activeBg: string;
  glow: string;
}

const CHIP_THEMES: Record<StakeTier, ChipTheme> = {
  0: {
    rim: '#E7DFD3',
    rimDark: '#BDB2A3',
    body: '#F7F3EB',
    stripe: '#C7BCB0',
    centerBg: '#FFFFFF',
    centerStroke: '#D9CFC2',
    textColor: '#5B5347',
    activeRing: 'border-[#B8AA96] ring-2 ring-[#D5C9B7]/60',
    activeBg: 'bg-[#FAF6EF]',
    glow: 'rgba(184, 170, 150, 0.28)',
  },
  50: {
    rim: '#24A870',
    rimDark: '#0E5D3B',
    body: '#1B8A5A',
    stripe: '#FBF7EE',
    centerBg: '#F9FBF9',
    centerStroke: '#C6EBD8',
    textColor: '#0F5C3B',
    activeRing: 'border-[#1B8A5A] ring-2 ring-[#1B8A5A]/30',
    activeBg: 'bg-[#ECF9F2]',
    glow: 'rgba(27, 138, 90, 0.28)',
  },
  100: {
    rim: '#2B78CC',
    rimDark: '#103D70',
    body: '#1D5FA8',
    stripe: '#FBF7EE',
    centerBg: '#F7FAFF',
    centerStroke: '#C2DBFE',
    textColor: '#123D70',
    activeRing: 'border-[#1D5FA8] ring-2 ring-[#1D5FA8]/30',
    activeBg: 'bg-[#EEF5FF]',
    glow: 'rgba(29, 95, 168, 0.28)',
  },
  250: {
    rim: '#DF3C4F',
    rimDark: '#861522',
    body: '#C62839',
    stripe: '#FFF6E8',
    centerBg: '#FFF8F8',
    centerStroke: '#F8C6CC',
    textColor: '#8E1624',
    activeRing: 'border-[#C62839] ring-2 ring-[#C62839]/30',
    activeBg: 'bg-[#FFF0F2]',
    glow: 'rgba(198, 40, 57, 0.28)',
  },
  500: {
    rim: '#F2CA52',
    rimDark: '#9A6E0D',
    body: '#1F242D',
    stripe: '#E8B931',
    centerBg: '#FFF8DE',
    centerStroke: '#E8B931',
    textColor: '#7C5404',
    activeRing: 'border-[#D4A12A] ring-2 ring-[#E8B931]/45',
    activeBg: 'bg-[#FEF8E2]',
    glow: 'rgba(232, 185, 49, 0.42)',
  },
};

export function GoldCoinSvg({
  size = 20,
  className = '',
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <circle cx="14" cy="15" r="12" fill="#9A6B0A" fillOpacity="0.35" />
      <circle cx="14" cy="14" r="12" fill="url(#titritGoldCoinRim)" stroke="#9C6E0B" strokeWidth="1.2" />
      <circle cx="14" cy="14" r="9.1" fill="url(#titritGoldCoinFace)" stroke="#FFF2B2" strokeWidth="1" />
      <path
        d="M14 7.6L15.8 11.4L20 12L17 14.8L17.8 18.9L14 16.9L10.2 18.9L11 14.8L8 12L12.2 11.4L14 7.6Z"
        fill="#FFF7D4"
        stroke="#B57E09"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      <path
        d="M6.4 9.5C8.3 6.2 11.6 4.8 15.6 5.2"
        stroke="#FFFFFF"
        strokeOpacity="0.72"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
      <defs>
        <linearGradient id="titritGoldCoinRim" x1="3" y1="2" x2="25" y2="26" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFF0A8" />
          <stop offset="0.48" stopColor="#E8B931" />
          <stop offset="1" stopColor="#B8820E" />
        </linearGradient>
        <radialGradient id="titritGoldCoinFace" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(11 10) rotate(52) scale(16)">
          <stop stopColor="#FFE98A" />
          <stop offset="0.58" stopColor="#E6B227" />
          <stop offset="1" stopColor="#C18A11" />
        </radialGradient>
      </defs>
    </svg>
  );
}

/**
 * Jewel-toned 3D SVG Casino Chip for TitritGames VIP Betting (`0`, `50`, `100`, `250`, `500`).
 */
export function CasinoChipSvg({
  tier,
  size = 44,
  labelOverride,
  className = '',
}: {
  tier: StakeTier;
  size?: number;
  labelOverride?: string;
  className?: string;
}) {
  const theme = CHIP_THEMES[tier];
  const label = labelOverride ?? (tier === 0 ? '0' : String(tier));

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 56 56"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {/* Subtle 3D thickness edge */}
      <ellipse cx="28" cy="30.5" rx="24.5" ry="23.5" fill={theme.rimDark} />

      {/* Outer clay body */}
      <circle cx="28" cy="27.5" r="24.5" fill={theme.body} stroke={theme.rimDark} strokeWidth="1.4" />

      {/* 6 authentic Monte Carlo edge inlay stripes */}
      {[0, 60, 120, 180, 240, 300].map((deg) => (
        <rect
          key={deg}
          x="25.2"
          y="3.6"
          width="5.6"
          height="6.2"
          rx="1.5"
          fill={theme.stripe}
          transform={`rotate(${deg} 28 27.5)`}
        />
      ))}

      {/* Inner metallic highlight ring */}
      <circle
        cx="28"
        cy="27.5"
        r="18.2"
        fill="none"
        stroke={theme.rim}
        strokeWidth="1.6"
        strokeDasharray="3.2 2.4"
        strokeOpacity="0.92"
      />

      {/* Recessed center medallion */}
      <circle
        cx="28"
        cy="27.5"
        r="14.6"
        fill={theme.centerBg}
        stroke={theme.centerStroke}
        strokeWidth="1.5"
      />

      {/* Top glossy specular arc */}
      <path
        d="M11.8 17.5C15.5 10.6 21.7 7.6 29.8 7.9"
        stroke="#FFFFFF"
        strokeOpacity="0.52"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Crisp denomination numeral */}
      <text
        x="28"
        y="31.5"
        textAnchor="middle"
        fill={theme.textColor}
        fontSize={label.length >= 3 ? '11.5' : '13'}
        fontWeight="900"
        fontFamily="var(--font-display), system-ui, sans-serif"
      >
        {label}
      </text>
    </svg>
  );
}

/**
 * Smooth 60fps rolling integer counter (`tabular-nums`) for wallet balance & pot updates.
 */
export function AnimatedCoinCount({
  value,
  className = '',
}: {
  value: number;
  className?: string;
}) {
  const [displayed, setDisplayed] = useState<number>(value);
  const currentRef = useRef<number>(value);

  useEffect(() => {
    const startVal = currentRef.current;
    const endVal = Math.round(value);
    if (startVal === endVal) {
      setDisplayed(endVal);
      return;
    }

    if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
      currentRef.current = endVal;
      setDisplayed(endVal);
      return;
    }

    const durationMs = Math.min(620, Math.max(240, Math.abs(endVal - startVal) * 0.75));
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(startVal + (endVal - startVal) * eased);
      currentRef.current = next;
      setDisplayed(next);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [value]);

  return (
    <span dir="ltr" className={`tabular-nums ${className}`}>
      {displayed.toLocaleString('en-US')}
    </span>
  );
}

/**
 * Bulletproof native `<a>` Smartlink reward CTA (`+100 Free` / `+100 Gratuit` / `+100 مجاناً`).
 *
 * - Renders a genuine HTML `<a href={REWARD_SMARTLINK_URL} target="_blank" rel="noopener noreferrer">`
 *   when eligible and not on cooldown (ZERO `e.preventDefault()`, ZERO `window.open()`).
 * - Renders a disabled `<button disabled>` while claiming (`Claiming +100…`) or during the 5-minute
 *   persisted cooldown (`04:59`) so clicking never opens an unrewarded tab.
 */
export function RewardSmartlinkButton({
  onClaimRefill,
  compact = false,
  eligible = true,
  visibility = 'always',
  shortMobileLabel = false,
  testId = 'wallet-refill-btn',
  className = '',
}: {
  onClaimRefill: () => void;
  compact?: boolean;
  eligible?: boolean;
  visibility?: 'always' | 'smUp' | 'belowSm';
  shortMobileLabel?: boolean;
  testId?: string;
  className?: string;
}) {
  const { t } = useI18n();
  const { mode, smartlinkUrl, cooldownSeconds, handleSmartlinkClick } = useCoinReward({
    onCreditReward: onClaimRefill,
    eligible,
  });

  const displayClass =
    visibility === 'smUp'
      ? 'hidden sm:inline-flex'
      : visibility === 'belowSm'
        ? 'inline-flex sm:hidden'
        : 'inline-flex';

  const sizeClass = compact
    ? 'h-8 px-3 text-xs'
    : 'min-h-[38px] px-3 py-1 text-xs';

  if (mode === 'link') {
    return (
      <a
        href={smartlinkUrl}
        target="_blank"
        rel="noopener noreferrer"
        data-testid={testId}
        data-reward-state="ready"
        aria-label={t.casinoFreeRefillBtn}
        onClick={handleSmartlinkClick}
        className={`relative overflow-hidden ${displayClass} items-center justify-center gap-1 rounded-full font-bold text-[#472B02] bg-gradient-to-b from-[#FFE684] via-[#E8B931] to-[#CF9815] border border-[#E5C158] shadow-sm hover:brightness-105 active:scale-95 transition-all whitespace-nowrap shrink-0 cursor-pointer select-none touch-manipulation no-underline ${sizeClass} ${className}`}
      >
        <span
          aria-hidden="true"
          className="casino-gold-sheen pointer-events-none absolute inset-y-0 w-10 bg-gradient-to-r from-transparent via-white/75 to-transparent"
        />
        <Sparkles className="w-3.5 h-3.5 text-[#5C3903] shrink-0 relative z-10" />
        {shortMobileLabel ? (
          <>
            <span className="relative z-10 min-[390px]:hidden">+100</span>
            <span className="relative z-10 hidden min-[390px]:inline">{t.casinoFreeRefillBtn}</span>
          </>
        ) : (
          <span className="relative z-10">{t.casinoFreeRefillBtn}</span>
        )}
      </a>
    );
  }

  if (mode === 'claiming') {
    return (
      <button
        type="button"
        disabled
        data-testid={testId}
        data-reward-state="claiming"
        aria-busy="true"
        className={`${displayClass} items-center justify-center gap-1.5 rounded-full font-bold text-[#5B3B05] bg-[#FEF4CC] border border-[#DFB545] shadow-2xs whitespace-nowrap shrink-0 cursor-wait opacity-90 select-none touch-manipulation ${sizeClass} ${className}`}
      >
        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#9A6C09] shrink-0" />
        <span>{t.casinoClaimingRefillBtn}</span>
      </button>
    );
  }

  const formattedCooldown = cooldownSeconds > 0 ? formatRewardCooldownMMSS(cooldownSeconds) : '';
  const cooldownAria =
    cooldownSeconds > 0
      ? `${t.casinoRefillAvailableIn} ${formattedCooldown}`
      : t.casinoFreeRefillBtn;

  return (
    <button
      type="button"
      disabled
      data-testid={testId}
      data-reward-state={mode}
      title={cooldownAria}
      aria-label={cooldownAria}
      className={`${displayClass} items-center justify-center gap-1 rounded-full font-bold text-[#7B6B54] bg-[#F3EDE2] border border-[#DFD4C2] whitespace-nowrap shrink-0 cursor-not-allowed opacity-85 select-none touch-manipulation ${sizeClass} ${className}`}
    >
      <Clock className="w-3 h-3 text-[#9B8970] shrink-0" />
      <span dir="ltr" className="tabular-nums">
        {cooldownSeconds > 0 ? formattedCooldown : '—'}
      </span>
      {!compact && cooldownSeconds > 0 && (
        <span className="hidden sm:inline text-[10px] font-bold text-[#8A7961]">
          · {t.casinoRefillAvailableIn}
        </span>
      )}
    </button>
  );
}

/**
 * Glossy burnished-gold Wallet Pill paired with the native `<a>` `+100 Free` Smartlink reward CTA.
 */
export function WalletBadge({
  coins,
  onClaimRefill,
  compact = false,
  hideRefillBelowSm = false,
  hideRefill = false,
  pillClassName,
  testIdPrefix = 'wallet',
}: {
  coins: number;
  onClaimRefill: () => void;
  compact?: boolean;
  hideRefillBelowSm?: boolean;
  hideRefill?: boolean;
  pillClassName?: string;
  testIdPrefix?: string;
}) {
  const { t } = useI18n();

  return (
    <div className="inline-flex items-center gap-1.5 flex-nowrap shrink-0">
      <div
        data-testid={`${testIdPrefix}-pill`}
        aria-label={`${t.casinoWalletLabel}: ${coins}`}
        className={`relative overflow-hidden inline-flex items-center gap-1.5 rounded-full border border-[#DFB545] bg-gradient-to-b from-[#FFFDF2] via-[#FEF4C7] to-[#F7DF8A] text-[#5B3B05] shadow-[0_1px_4px_rgba(198,144,18,0.18),inset_0_1px_0_rgba(255,255,255,0.92)] whitespace-nowrap shrink-0 ${
          pillClassName ??
          (compact
            ? 'h-9 px-2.5 text-xs'
            : 'min-h-[38px] px-3 py-1 text-xs sm:text-sm')
        }`}
      >
        <GoldCoinSvg size={compact ? 16 : 20} />
        <AnimatedCoinCount value={coins} className="font-black tracking-tight whitespace-nowrap" />
        {!compact && (
          <span className="hidden sm:inline text-[10px] font-extrabold uppercase tracking-wider text-[#8C610B]">
            {t.casinoCoinsUnit}
          </span>
        )}
      </div>

      {!hideRefill && (
        <RewardSmartlinkButton
          onClaimRefill={onClaimRefill}
          compact={compact}
          visibility={hideRefillBelowSm ? 'smUp' : 'always'}
          testId="wallet-refill-btn"
        />
      )}
    </div>
  );
}

/**
 * Luxury VIP Stake Tier Selector (`0 / 50 / 100 / 250 / 500`) inside the Room Menu.
 * Harmonizes jewel-toned chips & burnished gold with TitritGames' Cream & Soft Pastel aesthetic.
 */
export function StakeTierSelector({
  selectedStake,
  coins,
  playerCount,
  canEdit,
  onSelectStake,
  onClaimRefill,
}: {
  selectedStake: StakeTier;
  coins: number;
  playerCount: number;
  canEdit: boolean;
  onSelectStake: (tier: StakeTier) => void;
  onClaimRefill: () => void;
}) {
  const { t } = useI18n();
  const effectivePlayers = Math.max(2, Math.min(4, playerCount));
  const projectedPot = selectedStake * effectivePlayers;
  const showRefill = canClaimFreeRefill(coins);

  return (
    <section
      data-testid="casino-stake-selector"
      className="tactile-card rounded-3xl p-4 sm:p-5 space-y-3.5 bg-gradient-to-br from-[#FFFFFF] via-[#FFFDF7] to-[#FEF8E6]"
    >
      {/* Header row: VIP Stake title + Wallet / Refill / Projected Pot */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-gradient-to-br from-[#FFE78C] to-[#D9A31F] text-[#5B3B05] shadow-xs shrink-0">
              <Crown className="w-3.5 h-3.5" />
            </span>
            <h2 className="text-sm sm:text-base font-extrabold tracking-tight text-[#1F242D]">
              {t.casinoStakeTitle}
            </h2>
            {!canEdit && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EFE9FB] border border-[#DDD4F7] text-[10px] font-extrabold text-[#5B21B6]">
                <Lock className="w-2.5 h-2.5 shrink-0" />
                <span>{t.casinoStakeHostOnly}</span>
              </span>
            )}
          </div>
          <p className="text-[11.5px] sm:text-xs text-[#6B7280] leading-snug">
            {t.casinoStakeSubtitle}
          </p>
        </div>

        <WalletBadge coins={coins} onClaimRefill={onClaimRefill} testIdPrefix="room-menu-wallet" />
      </div>

      {/* 5 Jewel-Toned 3D Casino Chip Tiers */}
      <div
        role="radiogroup"
        aria-label={t.casinoStakeTitle}
        className="grid grid-cols-5 gap-1.5 sm:gap-2.5"
      >
        {STAKE_TIERS.map((tier) => {
          const active = selectedStake === tier;
          const affordable = canAffordStake(coins, tier);
          const disabled = !canEdit || !affordable;
          const theme = CHIP_THEMES[tier];

          return (
            <button
              key={tier}
              type="button"
              role="radio"
              aria-checked={active}
              data-testid={`stake-tier-${tier}`}
              disabled={disabled}
              onClick={() => onSelectStake(tier)}
              style={active ? { boxShadow: `0 6px 18px ${theme.glow}` } : undefined}
              className={`group relative rounded-2xl border px-1.5 py-2 sm:py-2.5 flex flex-col items-center justify-center gap-1 transition-all ${
                active
                  ? `${theme.activeBg} ${theme.activeRing} -translate-y-0.5`
                  : affordable
                    ? 'bg-white border-[#EAE4DC] hover:border-[#D9C7A3] hover:bg-[#FFFDF8]'
                    : 'bg-[#F5F1EB]/75 border-[#EAE4DC] opacity-50'
              } ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <CasinoChipSvg
                tier={tier}
                size={40}
                labelOverride={tier === 0 ? '0' : String(tier)}
                className={`transition-transform duration-150 ${
                  active ? 'scale-108' : affordable && canEdit ? 'group-hover:scale-105' : ''
                }`}
              />
              <span
                className={`text-[10.5px] sm:text-xs font-extrabold leading-none tabular-nums whitespace-nowrap ${
                  active ? 'text-[#1F242D]' : 'text-[#5A6170]'
                }`}
              >
                {tier === 0 ? t.casinoStakeFreeLabel : `${tier}`}
              </span>
            </button>
          );
        })}
      </div>

      {/* Footer readout: Live Projected Pot or Friendly Match Pill + 3-4P Podium Split Hint */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] font-bold">
        {selectedStake > 0 ? (
          <div
            data-testid="stake-projected-pot"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gradient-to-r from-[#FEF6DC] to-[#FFFDF5] border border-[#EBD185] text-[#6B4706]"
          >
            <GoldCoinSvg size={16} />
            <span>{t.casinoProjectedPot}:</span>
            <span dir="ltr" className="font-black text-[#1F242D] tabular-nums">
              {projectedPot.toLocaleString('en-US')}
            </span>
            <span dir="ltr" className="text-[10px] text-[#8A6721] tabular-nums">
              ({selectedStake} × {effectivePlayers})
            </span>
          </div>
        ) : (
          <span
            data-testid="stake-projected-pot"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FAF7F2] border border-[#EAE4DC] text-[#6B7280]"
          >
            <span>{t.casinoFriendlyTag}</span>
          </span>
        )}

        {showRefill ? (
          <span className="text-[11px] font-extrabold text-[#B45309]">
            {t.casinoInsufficientShort}
          </span>
        ) : (
          selectedStake > 0 &&
          effectivePlayers >= 3 && (
            <span className="text-[10.5px] font-semibold text-[#8A6721]">
              {t.casinoPodiumSplitHint}
            </span>
          )
        )}
      </div>
    </section>
  );
}

/**
 * Compact burnished-gold Live Pot Indicator shown during active paid matches.
 */
export function LivePotBadge({
  activeStake,
  compact = false,
  className = '',
}: {
  activeStake: ActiveMatchStake | null;
  compact?: boolean;
  className?: string;
}) {
  const { t } = useI18n();
  if (!activeStake || activeStake.entryBet <= 0 || activeStake.potTotal <= 0) return null;

  const chipTier = (
    STAKE_TIERS.includes(activeStake.entryBet as StakeTier) ? activeStake.entryBet : 100
  ) as StakeTier;

  return (
    <div
      data-testid="live-pot-badge"
      aria-label={`${t.casinoPotLabel}: ${activeStake.potTotal}`}
      className={`inline-flex items-center gap-1.5 rounded-full border border-[#DFB545] border-b-2 border-b-[#B78714] bg-gradient-to-b from-[#FFFDF2] via-[#FEF3C6] to-[#F7DE88] text-[#5B3B05] shadow-[0_3px_12px_rgba(198,144,18,0.28)] whitespace-nowrap shrink-0 ${
        compact ? 'min-h-[28px] px-2 py-0.5 text-[11px]' : 'min-h-[32px] px-2.5 py-0.5 text-xs'
      } ${className}`}
    >
      <CasinoChipSvg tier={chipTier} size={compact ? 18 : 20} />
      <span className="font-extrabold text-[#7B5208] hidden xs:inline sm:inline">
        {t.casinoPotLabel}
      </span>
      <span dir="ltr" className="font-black text-[#1F242D] tabular-nums">
        {activeStake.potTotal.toLocaleString('en-US')}
      </span>
    </div>
  );
}

export interface CasinoAnimationEvent {
  id: number;
  kind: 'ante' | 'payout';
  entryBet: number;
  potTotal: number;
  payoutAmount: number;
  participantCount: number;
}

const ANTE_VECTORS: readonly { sx: number; sy: number; ey: number; delay: number }[] = [
  { sx: -130, sy: 120, ey: 8, delay: 0 },
  { sx: 130, sy: 120, ey: 3, delay: 75 },
  { sx: -120, sy: -90, ey: -2, delay: 150 },
  { sx: 120, sy: -90, ey: -7, delay: 225 },
];

const COIN_SHOWER_ITEMS: readonly { x: string; drift: string; delay: number; size: number }[] = [
  { x: '-42vw', drift: '18px', delay: 0, size: 22 },
  { x: '-31vw', drift: '-14px', delay: 90, size: 26 },
  { x: '-22vw', drift: '22px', delay: 160, size: 20 },
  { x: '-14vw', drift: '-18px', delay: 50, size: 28 },
  { x: '-6vw', drift: '15px', delay: 210, size: 22 },
  { x: '4vw', drift: '-16px', delay: 110, size: 26 },
  { x: '13vw', drift: '20px', delay: 30, size: 24 },
  { x: '22vw', drift: '-22px', delay: 180, size: 28 },
  { x: '31vw', drift: '14px', delay: 80, size: 21 },
  { x: '41vw', drift: '-18px', delay: 140, size: 25 },
  { x: '-27vw', drift: '12px', delay: 270, size: 19 },
  { x: '27vw', drift: '-12px', delay: 240, size: 19 },
];

/**
 * Root-level 60fps GPU-composited (`transform` & `opacity` only) VIP Casino animation overlay.
 * Strictly `pointer-events-none` so it NEVER blocks gameplay or modals.
 */
export function CasinoChipOverlay({
  event,
  onComplete,
}: {
  event: CasinoAnimationEvent | null;
  onComplete: (id: number) => void;
}) {
  const { t } = useI18n();

  useEffect(() => {
    if (!event) return;
    const duration = event.kind === 'payout' ? 2350 : 1250;
    const timer = window.setTimeout(() => {
      onComplete(event.id);
    }, duration);
    return () => window.clearTimeout(timer);
  }, [event, onComplete]);

  if (!event) return null;

  const chipTier = (
    STAKE_TIERS.includes(event.entryBet as StakeTier) ? event.entryBet : 100
  ) as StakeTier;

  if (event.kind === 'ante') {
    const chipCount = Math.max(2, Math.min(4, event.participantCount));
    return (
      <div
        key={event.id}
        data-testid="casino-ante-overlay"
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[55] flex items-center justify-center overflow-hidden"
      >
        <div className="relative flex flex-col items-center justify-center">
          <div className="relative w-16 h-16 flex items-center justify-center">
            {ANTE_VECTORS.slice(0, chipCount).map((vec, idx) => (
              <div
                key={idx}
                className="casino-chip-fly-in absolute"
                style={
                  {
                    '--chip-sx': `${vec.sx}px`,
                    '--chip-sy': `${vec.sy}px`,
                    '--chip-ey': `${vec.ey}px`,
                    animationDelay: `${vec.delay}ms`,
                  } as CSSProperties
                }
              >
                <CasinoChipSvg tier={chipTier} size={46} />
              </div>
            ))}
          </div>

          <div
            className="casino-banner-pop mt-3 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#FFFDF2] via-[#FEF3C6] to-[#F7DE88] border-2 border-[#D4A12A] shadow-[0_12px_28px_rgba(31,36,45,0.22)]"
            style={{ animationDuration: '1150ms' }}
          >
            <GoldCoinSvg size={20} />
            <span className="text-xs sm:text-sm font-black text-[#4E3405]">
              {t.casinoAnteBanner}
            </span>
            <span className="text-[#B88918]">·</span>
            <span dir="ltr" className="text-sm sm:text-base font-black text-[#1F242D] tabular-nums">
              {event.potTotal.toLocaleString('en-US')}
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      key={event.id}
      data-testid="casino-payout-overlay"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[55] flex flex-col items-center overflow-hidden"
    >
      {/* 60fps Falling Golden Coin Cascade */}
      <div className="relative w-full h-full flex justify-center">
        {COIN_SHOWER_ITEMS.map((coin, idx) => (
          <div
            key={idx}
            className="casino-coin-cascade absolute top-0"
            style={
              {
                '--coin-x': coin.x,
                '--coin-drift': coin.drift,
                animationDelay: `${coin.delay}ms`,
              } as CSSProperties
            }
          >
            <GoldCoinSvg size={coin.size} />
          </div>
        ))}

        {/* Top-center non-blocking VIP Pot Won Celebration Ribbon */}
        <div className="casino-banner-pop absolute top-14 sm:top-16 inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-gradient-to-b from-[#FFFDF2] via-[#FEF3C6] to-[#F5D673] border-2 border-[#D4A12A] shadow-[0_16px_38px_rgba(180,126,12,0.38)]">
          <GoldCoinSvg size={26} />
          <div className="flex items-center gap-2">
            <span className="text-xs sm:text-sm font-black uppercase tracking-wide text-[#5B3B05]">
              {t.casinoWinBannerTitle}
            </span>
            <span
              dir="ltr"
              data-testid="casino-payout-amount"
              className="px-2.5 py-0.5 rounded-full bg-[#1F242D] text-[#FFE580] text-sm sm:text-base font-black tabular-nums shadow-xs"
            >
              +{event.payoutAmount.toLocaleString('en-US')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
