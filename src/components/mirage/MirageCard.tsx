import { useEffect, useId, useRef, useState } from 'react';
import type { MirageCardType } from '../../game/mirageTypes';
import {
  MIRAGE_FLIP_STAGE1_MS,
  MIRAGE_FLIP_STAGE2_MS,
  resolveMirageCardRenderSide,
  type MirageCardDisplaySide,
} from './mirageCardUtils';

export interface RelicIconProps {
  type: MirageCardType;
  className?: string;
}

export function RelicIcon({ type, className = 'w-6 h-6' }: RelicIconProps) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`sun-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFF7C8" />
          <stop offset="48%" stopColor="#F5B832" />
          <stop offset="100%" stopColor="#B86B0A" />
        </linearGradient>
        <linearGradient id={`moon-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="52%" stopColor="#CBD8E8" />
          <stop offset="100%" stopColor="#6D84A3" />
        </linearGradient>
        <linearGradient id={`star-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#C8FFE8" />
          <stop offset="48%" stopColor="#2EE59D" />
          <stop offset="100%" stopColor="#0E6B4B" />
        </linearGradient>
        <linearGradient id={`crown-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFF5BE" />
          <stop offset="45%" stopColor="#F0B934" />
          <stop offset="100%" stopColor="#FF5E4D" />
        </linearGradient>
      </defs>

      {type === 'sun' && (
        <g>
          {/* 8 sculpted solar rays */}
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <polygon
              key={deg}
              points="32,4 36,16 28,16"
              fill={`url(#sun-${uid})`}
              transform={`rotate(${deg} 32 32)`}
            />
          ))}
          <circle cx="32" cy="32" r="15.5" fill={`url(#sun-${uid})`} stroke="#FFF8DC" strokeWidth="1.8" />
          <circle cx="32" cy="32" r="9.5" fill="#FFF7D4" fillOpacity="0.42" />
          <circle cx="28" cy="28" r="3.5" fill="#FFFFFF" fillOpacity="0.65" />
        </g>
      )}

      {type === 'moon' && (
        <g>
          <path
            d="M42 12 C28 11 16 21 16 35 C16 48 27 56 41 53 C46 52 50 49 53 45 C42 47 32 39 32 28 C32 21 36 15 42 12 Z"
            fill={`url(#moon-${uid})`}
            stroke="#F8FAFC"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <polygon points="46,16 48.2,21.8 54,24 48.2,26.2 46,32 43.8,26.2 38,24 43.8,21.8" fill="#E8F1FF" />
          <circle cx="24" cy="30" r="2.6" fill="#FFFFFF" fillOpacity="0.45" />
        </g>
      )}

      {type === 'star' && (
        <g>
          <polygon
            points="32,5 39,23 58,24 43,36 49,56 32,44 15,56 21,36 6,24 25,23"
            fill={`url(#star-${uid})`}
            stroke="#DBFFF0"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <polygon points="32,14 36.5,26.5 49,27.5 39,35.5 42.5,48 32,40.5 21.5,48 25,35.5 15,27.5 27.5,26.5" fill="#FFFFFF" fillOpacity="0.22" />
          <polygon points="32,23 36,32 32,41 28,32" fill="#FFF6C8" />
        </g>
      )}

      {type === 'crown' && (
        <g>
          <path
            d="M10 47 L6 20 L21 31 L32 13 L43 31 L58 20 L54 47 Z"
            fill={`url(#crown-${uid})`}
            stroke="#FFF8D6"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <rect x="10" y="47" width="44" height="7" rx="3" fill="#B57410" stroke="#FFF4C2" strokeWidth="1.4" />
          <circle cx="32" cy="12" r="3.5" fill="#FFF8D6" />
          <circle cx="6" cy="19" r="3" fill="#FFE699" />
          <circle cx="58" cy="19" r="3" fill="#FFE699" />
          <polygon points="32,27 37,35 32,42 27,35" fill="#2EE59D" stroke="#FFF8D6" strokeWidth="1.2" />
        </g>
      )}
    </svg>
  );
}

const CARD_THEME: Record<
  MirageCardType,
  {
    faceBg: string;
    border: string;
    accent: string;
    glow: string;
    badgeBg: string;
    pipColor: string;
  }
> = {
  sun: {
    faceBg: 'linear-gradient(155deg, #271E0C 0%, #171209 55%, #2C1E0A 100%)',
    border: '#E5B53B',
    accent: '#FBD264',
    glow: 'rgba(245, 184, 50, 0.36)',
    badgeBg: 'rgba(229, 181, 59, 0.20)',
    pipColor: '#FDE08D',
  },
  moon: {
    faceBg: 'linear-gradient(155deg, #131E30 0%, #0C1320 55%, #1A283F 100%)',
    border: '#B8CCE2',
    accent: '#DCE9F7',
    glow: 'rgba(184, 204, 226, 0.34)',
    badgeBg: 'rgba(184, 204, 226, 0.18)',
    pipColor: '#E8F2FC',
  },
  star: {
    faceBg: 'linear-gradient(155deg, #0C2B24 0%, #071B17 55%, #0F352C 100%)',
    border: '#34E89E',
    accent: '#6CF5BC',
    glow: 'rgba(52, 232, 158, 0.34)',
    badgeBg: 'rgba(52, 232, 158, 0.18)',
    pipColor: '#90FAD0',
  },
  crown: {
    faceBg: 'linear-gradient(155deg, #35151E 0%, #1D0B12 52%, #3B230B 100%)',
    border: '#FFD56B',
    accent: '#FFE599',
    glow: 'rgba(255, 195, 77, 0.5)',
    badgeBg: 'rgba(255, 94, 77, 0.28)',
    pipColor: '#FFE599',
  },
};

/**
 * Standalone ornate Moroccan Zellige Emerald & 24K Gold card back.
 * Rendered exclusively when a Mirage card is face-down so zero front-face symbols,
 * pips, or suit colors ever enter the DOM on mobile WebKit/Chrome GPUs.
 */
export function MirageCardBack() {
  const uid = useId().replace(/:/g, '');
  return (
    <div
      data-testid="mirage-card-back"
      className="absolute inset-0 rounded-[13px] sm:rounded-[15px] overflow-hidden"
      style={{
        backfaceVisibility: 'hidden',
        WebkitBackfaceVisibility: 'hidden',
        transform: 'translateZ(1px)',
        background: 'linear-gradient(145deg, #0E3D37 0%, #07221F 55%, #0D332F 100%)',
        border: '1.8px solid #E5B53B',
      }}
    >
      <svg viewBox="0 0 100 140" className="w-full h-full" fill="none" aria-hidden="true">
        <defs>
          <pattern id={`zel-${uid}`} width="20" height="20" patternUnits="userSpaceOnUse">
            <path
              d="M10 1 L13 7 L19 10 L13 13 L10 19 L7 13 L1 10 L7 7 Z"
              stroke="#E5B53B"
              strokeOpacity="0.24"
              strokeWidth="0.9"
            />
          </pattern>
        </defs>
        <rect width="100" height="140" fill={`url(#zel-${uid})`} />
        <rect x="7" y="7" width="86" height="126" rx="9" stroke="#E5B53B" strokeOpacity="0.72" strokeWidth="1.4" />
        <rect x="12" y="12" width="76" height="116" rx="6" stroke="#FCE59B" strokeOpacity="0.32" strokeWidth="0.9" />
        {/* Center Royal 8-Point Star Crest */}
        <g transform="translate(50 70)">
          <circle r="21" fill="#071C19" stroke="#E5B53B" strokeWidth="1.8" />
          <rect x="-12" y="-12" width="24" height="24" stroke="#FCE59B" strokeWidth="1.3" />
          <rect x="-12" y="-12" width="24" height="24" transform="rotate(45)" stroke="#E5B53B" strokeWidth="1.3" />
          <circle r="5.5" fill="#E5B53B" />
          <circle r="2.2" fill="#FFF7D6" />
        </g>
      </svg>
    </div>
  );
}

export interface MirageCardProps {
  /** Optional when `faceDown` is true so hidden pile cards never even receive real suit data. */
  type?: MirageCardType;
  label?: string;
  shortLabel?: string;
  wildcardTag?: string;
  faceDown?: boolean;
  selected?: boolean;
  selectionOrder?: number | null;
  highlightResult?: 'truth' | 'bluff' | null;
  interactive?: boolean;
  disabled?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  onClick?: () => void;
  testId?: string;
  className?: string;
}

const CARD_SIZE_MAP: Record<NonNullable<MirageCardProps['size']>, string> = {
  xs: 'w-10',
  sm: 'w-14 sm:w-16',
  md: 'w-[62px] min-[390px]:w-[68px] sm:w-[82px] md:w-[92px]',
  lg: 'w-[74px] sm:w-[92px] md:w-[104px]',
};

export function MirageCard({
  type,
  label = '',
  shortLabel,
  wildcardTag,
  faceDown = false,
  selected = false,
  selectionOrder = null,
  highlightResult = null,
  interactive = false,
  disabled = false,
  size = 'md',
  onClick,
  testId,
  className = '',
}: MirageCardProps) {
  const isCompact = size === 'xs' || size === 'sm';

  // Two-stage mobile-safe 3D flip state:
  // - Initial mount respects `faceDown` immediately (zero 1-frame flash).
  // - When `faceDown` flips `true -> false`, rotates back 0deg -> 90deg (200ms),
  //   swaps DOM cleanly to front face at 90deg, then rotates 90deg -> 0deg (240ms).
  const [displaySide, setDisplaySide] = useState<MirageCardDisplaySide>(() =>
    faceDown || !type ? 'back' : 'front',
  );
  const [flipDeg, setFlipDeg] = useState<0 | 90>(0);
  const [flipDurationMs, setFlipDurationMs] = useState<number>(MIRAGE_FLIP_STAGE1_MS);
  const prevFaceDownRef = useRef<boolean>(faceDown);
  const stageTimerRef = useRef<number | null>(null);
  const raf1Ref = useRef<number | null>(null);
  const raf2Ref = useRef<number | null>(null);

  useEffect(() => {
    const clearPendingFlip = () => {
      if (stageTimerRef.current !== null) {
        window.clearTimeout(stageTimerRef.current);
        stageTimerRef.current = null;
      }
      if (raf1Ref.current !== null) {
        window.cancelAnimationFrame(raf1Ref.current);
        raf1Ref.current = null;
      }
      if (raf2Ref.current !== null) {
        window.cancelAnimationFrame(raf2Ref.current);
        raf2Ref.current = null;
      }
    };

    const wasFaceDown = prevFaceDownRef.current;
    prevFaceDownRef.current = faceDown;

    if (faceDown || !type) {
      clearPendingFlip();
      setDisplaySide('back');
      setFlipDurationMs(0);
      setFlipDeg(0);
      return clearPendingFlip;
    }

    if (wasFaceDown && !faceDown) {
      // Stage 1: rotate card back from 0deg -> 90deg while front face is STILL absent from DOM
      clearPendingFlip();
      setDisplaySide('back');
      setFlipDurationMs(MIRAGE_FLIP_STAGE1_MS);
      setFlipDeg(90);

      stageTimerRef.current = window.setTimeout(() => {
        stageTimerRef.current = null;
        // Midpoint swap at 90deg edge-on: mount real front face, then open 90deg -> 0deg
        setDisplaySide('front');
        setFlipDurationMs(0);
        setFlipDeg(90);

        raf1Ref.current = window.requestAnimationFrame(() => {
          raf1Ref.current = null;
          raf2Ref.current = window.requestAnimationFrame(() => {
            raf2Ref.current = null;
            setFlipDurationMs(MIRAGE_FLIP_STAGE2_MS);
            setFlipDeg(0);
          });
        });
      }, MIRAGE_FLIP_STAGE1_MS);
    } else {
      // Already face-up (e.g. player's own hand)
      clearPendingFlip();
      setDisplaySide('front');
      setFlipDurationMs(0);
      setFlipDeg(0);
    }

    return clearPendingFlip;
  }, [faceDown, type]);

  const renderedSide = resolveMirageCardRenderSide(faceDown, displaySide, type);
  const activeTheme = renderedSide === 'front' && type ? CARD_THEME[type] : null;

  const resultRing =
    renderedSide === 'front' && highlightResult === 'truth'
      ? 'ring-2 ring-[#34E89E] shadow-[0_0_24px_rgba(52,232,158,0.65)]'
      : renderedSide === 'front' && highlightResult === 'bluff'
        ? 'ring-2 ring-[#FF5E4D] shadow-[0_0_24px_rgba(255,94,77,0.72)]'
        : selected
          ? 'ring-2 ring-[#FCE082] shadow-[0_14px_30px_rgba(229,181,59,0.5)]'
          : 'shadow-[0_10px_22px_rgba(0,0,0,0.48)]';

  const wrapperClasses = `relative aspect-[2.5/3.5] ${CARD_SIZE_MAP[size]} select-none transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
    selected ? '-translate-y-4 sm:-translate-y-5 scale-[1.05] z-20' : ''
  } ${
    interactive && !disabled
      ? 'cursor-pointer hover:-translate-y-2 active:scale-[0.98]'
      : ''
  } ${disabled ? 'opacity-65 cursor-default' : ''} ${className}`;

  const content = (
    <div
      className="relative w-full h-full"
      style={{
        perspective: '1000px',
        WebkitPerspective: '1000px',
      }}
    >
      <div
        className={`relative w-full h-full rounded-[13px] sm:rounded-[15px] ${resultRing}`}
        style={{
          transform: `rotateY(${flipDeg}deg)`,
          transition:
            flipDurationMs > 0
              ? `transform ${flipDurationMs}ms ${
                  flipDeg === 90 ? 'cubic-bezier(0.4, 0, 1, 1)' : 'cubic-bezier(0.22, 1, 0.36, 1)'
                }`
              : 'none',
          willChange: flipDeg !== 0 ? 'transform' : undefined,
        }}
      >
        {renderedSide === 'front' && type && activeTheme ? (
          /* FRONT FACE (Mounted ONLY when revealed or in local player's hand — ZERO mobile DOM leak!) */
          <div
            data-testid="mirage-card-front"
            data-relic-type={type}
            className="absolute inset-0 rounded-[13px] sm:rounded-[15px] overflow-hidden flex flex-col items-center justify-between p-1.5 sm:p-2"
            style={{
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
              transform: 'translateZ(1px)',
              backgroundImage: activeTheme.faceBg,
              border: `1.8px solid ${activeTheme.border}`,
            }}
          >
            {/* Subtle Metallic Diagonal Sheen */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(128deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.03) 36%, transparent 56%, rgba(229,181,59,0.08) 100%)',
              }}
            />

            {/* Inner Gold Filigree Frame */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-[4px] rounded-[9px] sm:rounded-[11px] border"
              style={{ borderColor: `${activeTheme.border}55` }}
            />

            {/* Top Row: Mini Corner Pip + Wildcard Badge */}
            <div className="relative z-10 w-full flex items-center justify-between px-0.5">
              <RelicIcon type={type} className={isCompact ? 'w-3 h-3' : 'w-3.5 h-3.5 sm:w-4 sm:h-4'} />
              {type === 'crown' && wildcardTag && !isCompact && (
                <span className="px-1 py-0.5 rounded bg-[#FF5E4D]/90 text-[8px] sm:text-[9px] font-black uppercase tracking-wider text-white leading-none">
                  {wildcardTag}
                </span>
              )}
            </div>

            {/* Center Sculpted Relic Medallion */}
            <div className="relative z-10 flex-1 flex items-center justify-center">
              <div
                className="rounded-full flex items-center justify-center p-1"
                style={{
                  background: `radial-gradient(circle, ${activeTheme.glow} 0%, transparent 72%)`,
                }}
              >
                <RelicIcon
                  type={type}
                  className={
                    size === 'xs'
                      ? 'w-5 h-5'
                      : size === 'sm'
                        ? 'w-7 h-7'
                        : size === 'lg'
                          ? 'w-11 h-11 sm:w-14 sm:h-14'
                          : 'w-9 h-9 sm:w-11 sm:h-11'
                  }
                />
              </div>
            </div>

            {/* Bottom Relic Name Banner */}
            {!isCompact && (
              <div
                className="relative z-10 w-full rounded-md px-1 py-0.5 text-center truncate text-[9.5px] sm:text-[10.5px] font-extrabold tracking-wide leading-tight"
                style={{
                  backgroundColor: activeTheme.badgeBg,
                  color: activeTheme.pipColor,
                }}
              >
                {shortLabel ?? label}
              </div>
            )}
          </div>
        ) : (
          /* BACK FACE ONLY — ZERO front-face DOM, ZERO RelicIcon, ZERO real suit colors */
          <MirageCardBack />
        )}
      </div>

      {/* Tactile Selection Order Badge (1 / 2 / 3) */}
      {selected && selectionOrder !== null && (
        <span
          aria-hidden="true"
          className="absolute -top-2 -right-2 z-30 w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-gradient-to-br from-[#FFF1B0] to-[#E5B53B] text-[#102E2B] text-[10px] sm:text-xs font-black flex items-center justify-center border-2 border-[#0B2623] shadow-md"
        >
          {selectionOrder}
        </span>
      )}
    </div>
  );

  if (interactive) {
    return (
      <button
        type="button"
        data-testid={testId}
        disabled={disabled}
        aria-pressed={selected}
        onClick={onClick}
        className={`${wrapperClasses} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5B53B] rounded-[14px]`}
      >
        {content}
      </button>
    );
  }

  return (
    <div data-testid={testId} className={wrapperClasses}>
      {content}
    </div>
  );
}
