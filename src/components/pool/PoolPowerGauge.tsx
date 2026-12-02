import type { PointerEventHandler, RefObject } from 'react';
import {
  POOL_POWER_CANCEL_THRESHOLD,
  POOL_POWER_HIGH_THRESHOLD,
} from '../../game/poolPhysics';

export interface PoolPowerGaugeTheme {
  cueShaft: string;
  cueRing: string;
  cueButt: string;
  cueButtAccent: string;
}

interface PoolPowerGaugeProps {
  orientation: 'vertical' | 'horizontal';
  trackRef: RefObject<HTMLDivElement | null>;
  power: number;
  isCharging: boolean;
  disabled: boolean;
  compact?: boolean;
  ariaLabel: string;
  cancelLabel: string;
  theme: PoolPowerGaugeTheme;
  testId: string;
  onPointerDown: PointerEventHandler<HTMLDivElement>;
  onPointerMove: PointerEventHandler<HTMLDivElement>;
  onPointerUp: PointerEventHandler<HTMLDivElement>;
}

/**
 * Resolves the luxury power-zone gradient & accent color:
 * - 1–35%: Calm Sage-Mint (#68B684)
 * - 36–75%: Warm Champagne Gold (#E8B931)
 * - 76–100%: Vibrant Coral-Crimson (#FF6B57)
 */
function getPowerZoneStyle(power: number, vertical: boolean): {
  gradient: string;
  accent: string;
  badgeBg: string;
  badgeText: string;
  isHigh: boolean;
  inCancelZone: boolean;
} {
  const dir = vertical ? '180deg' : '90deg';
  const inCancelZone = power <= POOL_POWER_CANCEL_THRESHOLD;
  if (inCancelZone) {
    return {
      gradient: `linear-gradient(${dir}, #CFC6B8 0%, #B8AFA1 100%)`,
      accent: '#8D8578',
      badgeBg: '#F4EFE6',
      badgeText: '#596070',
      isHigh: false,
      inCancelZone: true,
    };
  }
  if (power <= 0.35) {
    return {
      gradient: `linear-gradient(${dir}, #8AD1A3 0%, #68B684 100%)`,
      accent: '#4F9E6B',
      badgeBg: '#ECF8F0',
      badgeText: '#1F6A3B',
      isHigh: false,
      inCancelZone: false,
    };
  }
  if (power <= 0.75) {
    return {
      gradient: `linear-gradient(${dir}, #68B684 0%, #D9BC56 46%, #E8B931 100%)`,
      accent: '#C99614',
      badgeBg: '#FEF6DC',
      badgeText: '#9A6A09',
      isHigh: false,
      inCancelZone: false,
    };
  }
  return {
    gradient: `linear-gradient(${dir}, #68B684 0%, #E8B931 48%, #FF7D57 78%, #FF6B57 100%)`,
    accent: '#E24B38',
    badgeBg: '#FFF0EE',
    badgeText: '#C93726',
    isHigh: power >= POOL_POWER_HIGH_THRESHOLD,
    inCancelZone: false,
  };
}

const CALIBRATION_TICKS = [25, 50, 75, 100] as const;

/**
 * Luxury Boutique Billiards Power Gauge:
 * - Sculpted warm ivory capsule with brushed champagne-gold inner bezel & 25/50/75/100% hairline ticks.
 * - Miniature two-piece maple & brass cue butt grip gliding along a dynamic Sage/Gold/Coral fill.
 * - Floating crisp live percentage badge appears ONLY while pulling and vanishes upon release.
 * - Top/Left 0–5% cancel zone dims cleanly so players can disarm without firing.
 */
export function PoolPowerGauge({
  orientation,
  trackRef,
  power,
  isCharging,
  disabled,
  compact = false,
  ariaLabel,
  cancelLabel,
  theme,
  testId,
  onPointerDown,
  onPointerMove,
  onPointerUp,
}: PoolPowerGaugeProps) {
  const vertical = orientation === 'vertical';
  const clamped = Math.max(0, Math.min(1, power));
  const pct = Math.round(clamped * 100);
  const zone = getPowerZoneStyle(clamped, vertical);

  // Thumb travel range keeps the miniature cue butt cleanly inset within the capsule
  const thumbPct = Math.round(clamped * 76);

  if (vertical) {
    return (
      <div className="relative flex items-center justify-center flex-1 w-full">
        {/* Outer Warm Ivory + Brushed Champagne-Gold Sculpted Capsule */}
        <div
          ref={trackRef}
          data-testid={testId}
          data-charging={isCharging ? 'true' : 'false'}
          data-cancel-zone={isCharging && zone.inCancelZone ? 'true' : 'false'}
          data-high-power={isCharging && zone.isHigh ? 'true' : 'false'}
          role="slider"
          aria-label={ariaLabel}
          aria-orientation="vertical"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className={`relative w-[38px] sm:w-[42px] h-full ${
            compact ? 'min-h-[148px] sm:min-h-[192px]' : 'min-h-[214px]'
          } rounded-full p-[3px] touch-none select-none transition-all duration-150 ${
            disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-ns-resize opacity-100'
          } ${
            isCharging && zone.isHigh
              ? 'ring-[3px] ring-[#FF6B57]/45 shadow-[0_0_16px_rgba(255,107,87,0.34),0_10px_22px_rgba(31,36,45,0.12)]'
              : 'shadow-[0_10px_24px_rgba(31,36,45,0.12),inset_0_1px_0_rgba(255,255,255,0.95)]'
          }`}
          style={{
            background:
              'linear-gradient(160deg, #FFFDF9 0%, #F4ECE0 52%, #E4D6BE 100%)',
            border: isCharging && zone.isHigh
              ? '1.5px solid #FF6B57'
              : '1.5px solid #D7C298',
          }}
        >
          {/* Brushed Champagne-Gold Inner Bezel */}
          <div
            className="relative w-full h-full rounded-full p-[2px]"
            style={{
              background:
                'linear-gradient(180deg, rgba(232,185,49,0.52) 0%, rgba(208,181,126,0.35) 55%, rgba(168,136,78,0.45) 100%)',
            }}
          >
            {/* Recessed Satin Channel */}
            <div
              className="relative w-full h-full rounded-full overflow-hidden"
              style={{
                background:
                  'linear-gradient(90deg, #EDE6DA 0%, #F7F2E9 52%, #EAE2D4 100%)',
                boxShadow:
                  'inset 0 2px 6px rgba(31,36,45,0.14), inset 0 -1px 3px rgba(255,255,255,0.65)',
              }}
            >
              {/* Top 0–5% Subtle Cancel-Zone Well */}
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-[8%] border-b border-dashed border-[#B8AEA0]/45"
                style={{
                  background: isCharging && zone.inCancelZone
                    ? 'rgba(141, 133, 120, 0.18)'
                    : 'rgba(255, 255, 255, 0.32)',
                }}
              />

              {/* Dynamic Luminous Zone Fill */}
              <div
                className="pointer-events-none absolute inset-x-[2px] top-[2px] rounded-full transition-opacity duration-100"
                style={{
                  height: `calc(${pct}% - 2px)`,
                  background: zone.gradient,
                  opacity: clamped > 0.015 ? (zone.inCancelZone ? 0.35 : 0.92) : 0,
                  boxShadow:
                    clamped > 0.05
                      ? `inset 1px 0 2px rgba(255,255,255,0.42), 0 2px 8px ${zone.accent}44`
                      : 'none',
                }}
              />

              {/* Hairline Calibration Ticks (25% / 50% / 75% / 100%) */}
              <div className="pointer-events-none absolute inset-0">
                {CALIBRATION_TICKS.map((mark) => (
                  <span
                    key={mark}
                    className="absolute left-1/2 -translate-x-1/2 h-[1px] rounded-full"
                    style={{
                      top: `${mark === 100 ? 94 : mark}%`,
                      width: mark === 50 ? '14px' : '9px',
                      backgroundColor:
                        pct >= mark && clamped > POOL_POWER_CANCEL_THRESHOLD
                          ? 'rgba(255,255,255,0.72)'
                          : 'rgba(116,104,88,0.34)',
                    }}
                  />
                ))}
              </div>

              {/* Miniature Two-Piece Maple & Brass Cue Butt Grip */}
              <div
                className="pointer-events-none absolute left-1/2 -translate-x-1/2 w-[22px] rounded-full border border-white/85 transition-opacity duration-100"
                style={{
                  top: `calc(${thumbPct}% + 3px)`,
                  height: '44px',
                  opacity: isCharging && zone.inCancelZone ? 0.62 : 1,
                  background: `linear-gradient(180deg, #2563C9 0%, #2563C9 10%, #FAF7F0 10%, #FAF7F0 22%, ${theme.cueShaft} 22%, ${theme.cueShaft} 48%, #D9AF3C 48%, #F4DC8B 53%, #B8871B 58%, ${theme.cueButt} 58%, ${theme.cueButtAccent} 90%, #1C1F26 90%, #1C1F26 100%)`,
                  boxShadow:
                    '0 4px 10px rgba(31,36,45,0.30), inset 1px 0 1px rgba(255,255,255,0.55)',
                }}
              />
            </div>
          </div>
        </div>

        {/* Floating Live Power Readout Badge — Visible ONLY while pulling! */}
        {isCharging && (
          <div
            data-testid="pool-power-live-badge"
            className="pointer-events-none absolute left-full ml-2 z-30 px-2 py-0.5 rounded-full border text-[10.5px] font-extrabold tabular-nums whitespace-nowrap shadow-[0_6px_14px_rgba(31,36,45,0.16)]"
            style={{
              top: `calc(${Math.max(8, Math.min(86, thumbPct + 7))}%)`,
              transform: 'translateY(-50%)',
              backgroundColor: zone.badgeBg,
              borderColor: `${zone.accent}66`,
              color: zone.badgeText,
            }}
          >
            {zone.inCancelZone ? cancelLabel : `${pct}%`}
          </div>
        )}
      </div>
    );
  }

  // ==================== PORTRAIT HORIZONTAL CAPSULE ====================
  return (
    <div className="relative flex-1 flex items-center">
      {/* Floating Live Power Readout Badge ABOVE thumb — Visible ONLY while pulling! */}
      {isCharging && (
        <div
          data-testid="pool-power-live-badge-mobile"
          className="pointer-events-none absolute -top-7 z-30 px-2 py-0.5 rounded-full border text-[10.5px] font-extrabold tabular-nums whitespace-nowrap shadow-[0_6px_14px_rgba(31,36,45,0.16)]"
          style={{
            left: `calc(${Math.max(10, Math.min(88, thumbPct + 8))}%)`,
            transform: 'translateX(-50%)',
            backgroundColor: zone.badgeBg,
            borderColor: `${zone.accent}66`,
            color: zone.badgeText,
          }}
        >
          {zone.inCancelZone ? cancelLabel : `${pct}%`}
        </div>
      )}

      <div
        ref={trackRef}
        data-testid={testId}
        data-charging={isCharging ? 'true' : 'false'}
        data-cancel-zone={isCharging && zone.inCancelZone ? 'true' : 'false'}
        data-high-power={isCharging && zone.isHigh ? 'true' : 'false'}
        role="slider"
        aria-label={ariaLabel}
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className={`relative w-full h-[38px] rounded-full p-[3px] touch-none select-none transition-all duration-150 ${
          disabled ? 'opacity-45' : 'opacity-100'
        } ${
          isCharging && zone.isHigh
            ? 'ring-[3px] ring-[#FF6B57]/45 shadow-[0_0_14px_rgba(255,107,87,0.34),0_6px_16px_rgba(31,36,45,0.12)]'
            : 'shadow-[0_6px_16px_rgba(31,36,45,0.10),inset_0_1px_0_rgba(255,255,255,0.95)]'
        }`}
        style={{
          background:
            'linear-gradient(180deg, #FFFDF9 0%, #F4ECE0 58%, #E4D6BE 100%)',
          border: isCharging && zone.isHigh
            ? '1.5px solid #FF6B57'
            : '1.5px solid #D7C298',
        }}
      >
        {/* Brushed Champagne-Gold Inner Bezel */}
        <div
          className="relative w-full h-full rounded-full p-[2px]"
          style={{
            background:
              'linear-gradient(90deg, rgba(232,185,49,0.5) 0%, rgba(208,181,126,0.34) 55%, rgba(168,136,78,0.44) 100%)',
          }}
        >
          {/* Recessed Satin Channel */}
          <div
            className="relative w-full h-full rounded-full overflow-hidden"
            style={{
              background:
                'linear-gradient(180deg, #EAE2D4 0%, #F7F2E9 56%, #EFE9DF 100%)',
              boxShadow:
                'inset 0 2px 5px rgba(31,36,45,0.14), inset 0 -1px 2px rgba(255,255,255,0.65)',
            }}
          >
            {/* Left 0–5% Subtle Cancel-Zone Well */}
            <div
              className="pointer-events-none absolute inset-y-0 left-0 w-[8%] border-r border-dashed border-[#B8AEA0]/45"
              style={{
                background: isCharging && zone.inCancelZone
                  ? 'rgba(141, 133, 120, 0.18)'
                  : 'rgba(255, 255, 255, 0.32)',
              }}
            />

            {/* Dynamic Luminous Zone Fill */}
            <div
              className="pointer-events-none absolute inset-y-[2px] left-[2px] rounded-full transition-opacity duration-100"
              style={{
                width: `calc(${pct}% - 2px)`,
                background: zone.gradient,
                opacity: clamped > 0.015 ? (zone.inCancelZone ? 0.35 : 0.92) : 0,
                boxShadow:
                  clamped > 0.05
                    ? `inset 0 1px 2px rgba(255,255,255,0.42), 2px 0 8px ${zone.accent}44`
                    : 'none',
              }}
            />

            {/* Hairline Calibration Ticks (25% / 50% / 75% / 100%) */}
            <div className="pointer-events-none absolute inset-0">
              {CALIBRATION_TICKS.map((mark) => (
                <span
                  key={mark}
                  className="absolute top-1/2 -translate-y-1/2 w-[1px] rounded-full"
                  style={{
                    left: `${mark === 100 ? 94 : mark}%`,
                    height: mark === 50 ? '13px' : '8px',
                    backgroundColor:
                      pct >= mark && clamped > POOL_POWER_CANCEL_THRESHOLD
                        ? 'rgba(255,255,255,0.72)'
                        : 'rgba(116,104,88,0.34)',
                  }}
                />
              ))}
            </div>

            {/* Miniature Horizontal Two-Piece Maple & Brass Cue Butt Grip */}
            <div
              className="pointer-events-none absolute top-1/2 -translate-y-1/2 h-[20px] w-[42px] rounded-full border border-white/85 transition-opacity duration-100"
              style={{
                left: `calc(${thumbPct}% + 3px)`,
                opacity: isCharging && zone.inCancelZone ? 0.62 : 1,
                background: `linear-gradient(90deg, #2563C9 0%, #2563C9 10%, #FAF7F0 10%, #FAF7F0 22%, ${theme.cueShaft} 22%, ${theme.cueShaft} 48%, #D9AF3C 48%, #F4DC8B 53%, #B8871B 58%, ${theme.cueButt} 58%, ${theme.cueButtAccent} 90%, #1C1F26 90%, #1C1F26 100%)`,
                boxShadow:
                  '0 3px 8px rgba(31,36,45,0.28), inset 0 1px 1px rgba(255,255,255,0.55)',
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
