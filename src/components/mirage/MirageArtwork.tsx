import type { RoomSeatColor } from '../../types/duoplay';
import type { MirageLayerType, MiragePinKind } from '../../game/mirageTypes';

export const MIRAGE_LAYER_THEME: Record<
  MirageLayerType,
  {
    bg: string;
    tileTint: string;
    border: string;
    bottomBorder: string;
    accent: string;
    text: string;
  }
> = {
  trap: {
    bg: '#FFE8E3',
    tileTint: 'rgba(255, 107, 87, 0.16)',
    border: '#FFB8AC',
    bottomBorder: '#F29384',
    accent: '#FF6B57',
    text: '#C83B28',
  },
  portal: {
    bg: '#FEF5D6',
    tileTint: 'rgba(232, 185, 49, 0.18)',
    border: '#F3D67B',
    bottomBorder: '#D9B145',
    accent: '#E8B931',
    text: '#9B6F09',
  },
  freeze: {
    bg: '#E3F1FD',
    tileTint: 'rgba(91, 164, 229, 0.17)',
    border: '#A7D0F5',
    bottomBorder: '#79B4EC',
    accent: '#5BA4E5',
    text: '#1D63A8',
  },
  steal: {
    bg: '#E3F5EA',
    tileTint: 'rgba(104, 182, 132, 0.18)',
    border: '#A6DBB9',
    bottomBorder: '#76BE90',
    accent: '#68B684',
    text: '#237342',
  },
};

const PAWN_PALETTE: Record<
  RoomSeatColor,
  { top: string; mid: string; base: string; rim: string; glow: string }
> = {
  coral: {
    top: '#FF9A8B',
    mid: '#FF6B57',
    base: '#D94936',
    rim: '#FFE3DE',
    glow: 'rgba(255, 107, 87, 0.38)',
  },
  sage: {
    top: '#95D6AC',
    mid: '#68B684',
    base: '#3F8E5D',
    rim: '#E2F7E9',
    glow: 'rgba(104, 182, 132, 0.38)',
  },
  sky: {
    top: '#8DC4F5',
    mid: '#5BA4E5',
    base: '#3276B8',
    rim: '#E3F1FD',
    glow: 'rgba(91, 164, 229, 0.38)',
  },
  gold: {
    top: '#F7DC7E',
    mid: '#E8B931',
    base: '#BE8F14',
    rim: '#FEF7DB',
    glow: 'rgba(232, 185, 49, 0.4)',
  },
};

/**
 * Custom inline 3D isometric preview of MIRAGE floating pastel tiles,
 * hovering Golden Crown, and Split-Vision lens emblem for the Room Lobby card.
 */
export function MirageLobbyCardSvg({ className = 'w-full h-full' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 124"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="mirageCardBg" x1="0" y1="0" x2="220" y2="124" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFDF9" />
          <stop offset="55%" stopColor="#FFF6EC" />
          <stop offset="100%" stopColor="#F5EEFC" />
        </linearGradient>
        <linearGradient id="mirageCrownGrad" x1="110" y1="20" x2="110" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF3B0" />
          <stop offset="52%" stopColor="#F2C94C" />
          <stop offset="100%" stopColor="#D69E1A" />
        </linearGradient>
        <filter id="mirageSoftShadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="4" stdDeviation="3.5" floodColor="#1F242D" floodOpacity="0.12" />
        </filter>
      </defs>

      <rect width="220" height="124" rx="18" fill="url(#mirageCardBg)" />

      {/* Subtle ambient pastel orbs */}
      <circle cx="36" cy="24" r="24" fill="#FFE8E2" opacity="0.65" />
      <circle cx="188" cy="96" r="28" fill="#E3F1FD" opacity="0.7" />
      <circle cx="182" cy="24" r="18" fill="#FEF5D6" opacity="0.75" />

      {/* Isometric 3x3 floating pastel tiles */}
      <g filter="url(#mirageSoftShadow)">
        {/* Back tile (Sage Steal glass) */}
        <path d="M110 38L138 52L110 66L82 52Z" fill="#DDF4E6" stroke="#8AD0A4" strokeWidth="1.4" />
        <path d="M82 52V59L110 73V66Z" fill="#A6DBB9" />
        <path d="M138 52V59L110 73V66Z" fill="#7FC399" />

        {/* Left tile (Coral Trap glass) */}
        <path d="M77 56L105 70L77 84L49 70Z" fill="#FFE4DE" stroke="#FF8B7B" strokeWidth="1.4" />
        <path d="M49 70V77L77 91V84Z" fill="#FFB8AC" />
        <path d="M105 70V77L77 91V84Z" fill="#F28574" />
        {/* Tiny crack icon */}
        <path d="M73 66L77 71L74 75L81 73" stroke="#FF6B57" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />

        {/* Right tile (Sky Freeze glass) */}
        <path d="M143 56L171 70L143 84L115 70Z" fill="#DFEEFC" stroke="#7EB8EC" strokeWidth="1.4" />
        <path d="M115 70V77L143 91V84Z" fill="#A7D0F5" />
        <path d="M171 70V77L143 91V84Z" fill="#74B1EA" />
        {/* Tiny snowflake */}
        <path d="M143 65V75M138 70H148" stroke="#2D78BD" strokeWidth="1.6" strokeLinecap="round" />

        {/* Front center tile (Warm Ivory + Gold rim) */}
        <path d="M110 74L142 90L110 106L78 90Z" fill="#FFFDF9" stroke="#E8B931" strokeWidth="1.8" />
        <path d="M78 90V98L110 114V106Z" fill="#EDE3D5" />
        <path d="M142 90V98L110 114V106Z" fill="#DFD2C0" />
      </g>

      {/* Hovering Golden Crown over center */}
      <g filter="url(#mirageSoftShadow)">
        <ellipse cx="110" cy="87" rx="14" ry="5" fill="#E8B931" opacity="0.22" />
        <path
          d="M95 50L99 30L106 39L110 25L114 39L121 30L125 50Z"
          fill="url(#mirageCrownGrad)"
          stroke="#B57E0D"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <rect x="95" y="49" width="30" height="5" rx="2.5" fill="#F2C94C" stroke="#B57E0D" strokeWidth="1.2" />
        <circle cx="99" cy="29" r="2.2" fill="#FFF6C9" stroke="#C58B12" strokeWidth="0.9" />
        <circle cx="110" cy="24" r="2.6" fill="#FFF6C9" stroke="#C58B12" strokeWidth="0.9" />
        <circle cx="121" cy="29" r="2.2" fill="#FFF6C9" stroke="#C58B12" strokeWidth="0.9" />
      </g>

      {/* Split-Vision Eye / Lens Badge (top-left floating) */}
      <g transform="translate(22 14)">
        <rect width="38" height="24" rx="12" fill="#FFFFFF" stroke="#EAE4DC" strokeWidth="1.4" />
        <path
          d="M8 12C11.2 7.2 14.8 5.6 19 5.6C23.2 5.6 26.8 7.2 30 12C26.8 16.8 23.2 18.4 19 18.4C14.8 18.4 11.2 16.8 8 12Z"
          fill="#FFF3EE"
          stroke="#FF6B57"
          strokeWidth="1.5"
        />
        <circle cx="19" cy="12" r="3.6" fill="#FF6B57" />
        <circle cx="20.2" cy="10.8" r="1.2" fill="#FFFFFF" />
      </g>

      {/* Mini floating Promise Pin (top-right) */}
      <g transform="translate(166 15)">
        <rect width="32" height="22" rx="11" fill="#E3F5EA" stroke="#7FC399" strokeWidth="1.4" />
        <path d="M11 11.5L14.5 15L21.5 8" stroke="#1F7A43" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

/** Crisp minimal inline SVG icon for each of the 4 hidden MIRAGE layers. */
export function MirageLayerIcon({
  layer,
  className = 'w-5 h-5',
}: {
  layer: MirageLayerType;
  className?: string;
}) {
  if (layer === 'trap') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path
          d="M14 3.5L24.5 14L14 24.5L3.5 14L14 3.5Z"
          fill="#FF6B57"
          fillOpacity="0.18"
          stroke="#E54B37"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M14 7.5L11.5 13L15.5 14.5L13 20.5"
          stroke="#D93D28"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (layer === 'portal') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="14" cy="14" r="9.5" fill="#E8B931" fillOpacity="0.16" stroke="#CC9612" strokeWidth="2" />
        <path
          d="M14 8C17.3 8 20 10.7 20 14C20 16.5 18 18.5 15.5 18.5C13.5 18.5 12 17 12 15C12 13.6 13.1 12.5 14.5 12.5"
          stroke="#B57E0D"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <circle cx="14.5" cy="14.5" r="1.6" fill="#E8B931" />
      </svg>
    );
  }

  if (layer === 'freeze') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path
          d="M14 4V24M5.3 9L22.7 19M22.7 9L5.3 19"
          stroke="#2E7CC4"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d="M11.5 6.5L14 9L16.5 6.5M11.5 21.5L14 19L16.5 21.5"
          stroke="#2E7CC4"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="14" cy="14" r="2.6" fill="#E3F1FD" stroke="#2E7CC4" strokeWidth="1.8" />
      </svg>
    );
  }

  // steal (sage magnet/sparkle)
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <path
        d="M8.5 7V15.5C8.5 18.8 11 21.5 14 21.5C17 21.5 19.5 18.8 19.5 15.5V7"
        stroke="#277A48"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <rect x="6.5" y="5" width="4" height="4.2" rx="1.2" fill="#68B684" stroke="#277A48" strokeWidth="1.3" />
      <rect x="17.5" y="5" width="4" height="4.2" rx="1.2" fill="#68B684" stroke="#277A48" strokeWidth="1.3" />
      <path d="M14 10L15.1 12.2L17.4 13L15.1 13.8L14 16L12.9 13.8L10.6 13L12.9 12.2L14 10Z" fill="#E8B931" />
    </svg>
  );
}

/** Hovering 3D Golden Crown SVG */
export function MirageCrownSvg({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 32" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="mirageGoldCrownFill" x1="18" y1="3" x2="18" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF4B8" />
          <stop offset="48%" stopColor="#F4C946" />
          <stop offset="100%" stopColor="#CC9010" />
        </linearGradient>
      </defs>
      <path
        d="M5 24L8.5 9L14.5 16L18 6L21.5 16L27.5 9L31 24Z"
        fill="url(#mirageGoldCrownFill)"
        stroke="#9D6A07"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <rect x="5" y="23" width="26" height="5" rx="2.5" fill="#F6D155" stroke="#9D6A07" strokeWidth="1.6" />
      <circle cx="8.5" cy="8.5" r="2.4" fill="#FFF8D2" stroke="#B67C0A" strokeWidth="1.2" />
      <circle cx="18" cy="5.5" r="2.8" fill="#FFF8D2" stroke="#B67C0A" strokeWidth="1.2" />
      <circle cx="27.5" cy="8.5" r="2.4" fill="#FFF8D2" stroke="#B67C0A" strokeWidth="1.2" />
      <circle cx="18" cy="25.5" r="1.4" fill="#FF6B57" />
    </svg>
  );
}

/** Cute sculpted glossy 3D pastel SVG pawn */
export function MiragePawnSvg({
  color,
  shielded = false,
  isActive = false,
  className = 'w-7 h-7',
}: {
  color: RoomSeatColor;
  shielded?: boolean;
  isActive?: boolean;
  className?: string;
}) {
  const pal = PAWN_PALETTE[color] ?? PAWN_PALETTE.coral;
  const gradId = `mirage-pawn-${color}`;
  return (
    <svg viewBox="0 0 36 42" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="12" y1="6" x2="26" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={pal.top} />
          <stop offset="55%" stopColor={pal.mid} />
          <stop offset="100%" stopColor={pal.base} />
        </linearGradient>
      </defs>

      {/* Soft ground shadow */}
      <ellipse cx="18" cy="37.5" rx={isActive ? 11.5 : 9.5} ry="3.2" fill="#1F242D" fillOpacity="0.2" />

      {/* Pastel Shield halo if protected */}
      {shielded && (
        <circle
          cx="18"
          cy="21"
          r="15.5"
          fill="#E3F1FD"
          fillOpacity="0.32"
          stroke="#5BA4E5"
          strokeWidth="2"
          strokeDasharray="3 2.5"
        />
      )}

      {/* Sculpted pawn body */}
      <path
        d="M9.5 34.5C9.5 29.5 12.2 25.5 14 21.5H22C23.8 25.5 26.5 29.5 26.5 34.5C26.5 36.2 25.1 37.2 23.4 37.2H12.6C10.9 37.2 9.5 36.2 9.5 34.5Z"
        fill={`url(#${gradId})`}
        stroke="#FFFFFF"
        strokeWidth="1.8"
      />
      {/* Collar ring */}
      <ellipse cx="18" cy="21.2" rx="6.2" ry="2.2" fill={pal.rim} stroke={pal.base} strokeWidth="1.1" />
      {/* Glossy head sphere */}
      <circle cx="18" cy="13" r="7.2" fill={`url(#${gradId})`} stroke="#FFFFFF" strokeWidth="1.8" />
      {/* Specular shine */}
      <ellipse cx="15.3" cy="10.2" rx="2.3" ry="1.4" transform="rotate(-24 15.3 10.2)" fill="#FFFFFF" fillOpacity="0.72" />
    </svg>
  );
}

/** Crisp floating 3D Promise Pin tagged with placing player's color dot */
export function MiragePinBadge({
  kind,
  ownerColor,
  compact = false,
}: {
  kind: MiragePinKind;
  ownerColor: RoomSeatColor;
  compact?: boolean;
}) {
  const pal = PAWN_PALETTE[ownerColor] ?? PAWN_PALETTE.coral;
  const isSafe = kind === 'safe';
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-full border shadow-xs font-black leading-none select-none ${
        compact ? 'px-1 py-0.5 text-[9px]' : 'px-1.5 py-0.5 text-[10px]'
      } ${
        isSafe
          ? 'bg-[#E5F7EC] border-[#78C796] text-[#186E3B]'
          : 'bg-[#FFE7E2] border-[#FF9989] text-[#C83724]'
      }`}
    >
      <span
        className="w-1.5 h-1.5 rounded-full shrink-0 border border-white/80"
        style={{ backgroundColor: pal.mid }}
      />
      <span>{isSafe ? '✓' : '✕'}</span>
    </span>
  );
}

/** Gleaming Golden Truth Coin emblem */
export function MirageTruthCoinSvg({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" fill="#F5CE52" stroke="#B67F0C" strokeWidth="1.7" />
      <circle cx="12" cy="12" r="6.5" fill="#FFF3B8" fillOpacity="0.45" stroke="#CC9212" strokeWidth="1.1" />
      <path
        d="M8.5 12C9.8 10 10.9 9.2 12 9.2C13.1 9.2 14.2 10 15.5 12C14.2 14 13.1 14.8 12 14.8C10.9 14.8 9.8 14 8.5 12Z"
        stroke="#9A6706"
        strokeWidth="1.5"
      />
      <circle cx="12" cy="12" r="1.4" fill="#9A6706" />
    </svg>
  );
}
