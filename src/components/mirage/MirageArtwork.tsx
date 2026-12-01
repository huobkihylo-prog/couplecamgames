import type { RoomSeatColor, RoomSeatIndex } from '../../types/duoplay';
import type { MirageLayerType, MiragePinKind } from '../../game/mirageTypes';
import { MirageChibiFigurineSvg } from './MirageChibiArtwork';

export const MIRAGE_LAYER_THEME: Record<
  MirageLayerType,
  {
    bg: string;
    tileTop: string;
    tileEdge: string;
    tileDeep: string;
    border: string;
    accent: string;
    text: string;
    pillBg: string;
    pillBorder: string;
  }
> = {
  trap: {
    bg: '#FFE8E3',
    tileTop: 'linear-gradient(145deg, #FFD8CF 0%, #FFB0A0 58%, #FF8976 100%)',
    tileEdge: '#E86E5C',
    tileDeep: '#C74C3B',
    border: '#FF9888',
    accent: '#FF6B57',
    text: '#B9311F',
    pillBg: 'linear-gradient(180deg, #FFF3F0 0%, #FFE2DC 100%)',
    pillBorder: '#FFB3A6',
  },
  treasure: {
    bg: '#FEF5D6',
    tileTop: 'linear-gradient(145deg, #FFF7D1 0%, #FCE186 56%, #F0C244 100%)',
    tileEdge: '#D7A325',
    tileDeep: '#B38011',
    border: '#F2CC5C',
    accent: '#E8B931',
    text: '#8F6106',
    pillBg: 'linear-gradient(180deg, #FFFBEB 0%, #FEF0BF 100%)',
    pillBorder: '#F2D272',
  },
};

const SEAT_DOT_HEX: Record<RoomSeatColor, string> = {
  coral: '#FF6B57',
  sage: '#68B684',
  sky: '#5BA4E5',
  gold: '#F4C95D',
};

/**
 * Updated Room Lobby Card Preview:
 * Floating 3D isometric pastel island, puffy cream clouds, hovering Golden Crown with red gem,
 * Coral Trap & Gold Treasure glass tiles, and the adorable Coral Fox chibi figurine!
 */
export function MirageLobbyCardSvg({ className = 'w-full h-full' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 132"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="mirageCardSky" x1="0" y1="0" x2="220" y2="132" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFDF9" />
          <stop offset="52%" stopColor="#FFF4E8" />
          <stop offset="100%" stopColor="#F2ECFA" />
        </linearGradient>
        <linearGradient id="mirageLobbyCrown" x1="114" y1="16" x2="114" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF5BE" />
          <stop offset="50%" stopColor="#F4C946" />
          <stop offset="100%" stopColor="#CE9312" />
        </linearGradient>
        <filter id="mirageLobbyShadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="5" stdDeviation="4" floodColor="#5B4229" floodOpacity="0.16" />
        </filter>
      </defs>

      <rect width="220" height="132" rx="18" fill="url(#mirageCardSky)" />

      {/* Puffy drifting cream clouds */}
      <g opacity="0.92">
        <path
          d="M16 32C16 28 19.2 25 23.2 25C24.4 21 28.1 18.5 32.5 18.5C37.5 18.5 41.6 22 42.3 26.7C45.3 27.1 47.6 29.5 47.6 32.4C47.6 35.6 45 38 41.8 38H22C18.7 38 16 35.4 16 32Z"
          fill="#FFFFFF"
          stroke="#ECE3D7"
          strokeWidth="1.2"
        />
        <path
          d="M166 28C166 24.5 168.8 22 172.3 22C173.4 18.6 176.6 16.5 180.5 16.5C184.9 16.5 188.5 19.6 189.1 23.7C191.8 24.1 193.8 26.2 193.8 28.8C193.8 31.6 191.5 33.8 188.6 33.8H171.2C168.3 33.8 166 31.3 166 28Z"
          fill="#FFFFFF"
          stroke="#ECE3D7"
          strokeWidth="1.2"
        />
      </g>

      {/* Tiny twinkling pastel stars */}
      <path d="M153 16L154.5 19.5L158 21L154.5 22.5L153 26L151.5 22.5L148 21L151.5 19.5Z" fill="#E8B931" />
      <path d="M56 18L57 20.5L59.5 21.5L57 22.5L56 25L55 22.5L52.5 21.5L55 20.5Z" fill="#FF8C7B" />

      {/* Thick Sculpted Warm Sandy-Beige Floating Isometric Island Slab */}
      <g filter="url(#mirageLobbyShadow)">
        <path d="M110 40L182 76L110 112L38 76Z" fill="#F2E4CE" stroke="#E0CCB0" strokeWidth="1.6" />
        <path d="M38 76V89L110 125V112Z" fill="#E3CFAF" />
        <path d="M182 76V89L110 125V112Z" fill="#CFAF86" />
      </g>

      {/* Isometric Tactile 3D Tiles on Island */}
      <g>
        {/* Back Cream Tile */}
        <path d="M110 47L136 60L110 73L84 60Z" fill="#FFFDF9" stroke="#E6DAC9" strokeWidth="1.2" />
        {/* Left Coral Cracked Trap Glass Tile */}
        <path d="M78 63L104 76L78 89L52 76Z" fill="#FFB9AB" stroke="#FF7865" strokeWidth="1.3" />
        <path d="M52 76V81L78 94V89Z" fill="#E97564" />
        <path d="M104 76V81L78 94V89Z" fill="#D45A48" />
        <path d="M74 72L78 76.5L75.5 80.5L82 78.5" stroke="#B9311F" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />

        {/* Right Gold Treasure Glass Tile */}
        <path d="M142 63L168 76L142 89L116 76Z" fill="#FCE28A" stroke="#E5B22A" strokeWidth="1.3" />
        <path d="M116 76V81L142 94V89Z" fill="#DCAA2A" />
        <path d="M168 76V81L142 94V89Z" fill="#C18E14" />
        <path d="M142 71L143.7 74.7L147.5 76L143.7 77.3L142 81L140.3 77.3L136.5 76L140.3 74.7Z" fill="#9A6605" />

        {/* Front Center Glowing Mint-Gold Tile */}
        <path d="M110 79L138 93L110 107L82 93Z" fill="#FFFDF9" stroke="#53C388" strokeWidth="2" />
        <path d="M82 93V98L110 112V107Z" fill="#E6DAC9" />
        <path d="M138 93V98L110 112V107Z" fill="#D4C2AB" />
      </g>

      {/* Hovering 3D Golden Crown with Ruby Gem */}
      <g filter="url(#mirageLobbyShadow)">
        <ellipse cx="110" cy="60" rx="12" ry="4.2" fill="#E8B931" opacity="0.25" />
        <path
          d="M96 42L99.5 23L106 31.5L110 18.5L114 31.5L120.5 23L124 42Z"
          fill="url(#mirageLobbyCrown)"
          stroke="#A67008"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <rect x="96" y="41" width="28" height="4.8" rx="2.4" fill="#F5CE52" stroke="#A67008" strokeWidth="1.2" />
        <circle cx="99.5" cy="22" r="2.1" fill="#FFF6C9" stroke="#B67C0A" strokeWidth="0.9" />
        <circle cx="110" cy="17.5" r="2.5" fill="#FFF6C9" stroke="#B67C0A" strokeWidth="0.9" />
        <circle cx="120.5" cy="22" r="2.1" fill="#FFF6C9" stroke="#B67C0A" strokeWidth="0.9" />
        <circle cx="110" cy="36.2" r="2.6" fill="#FF4B4B" stroke="#991B1B" strokeWidth="0.9" />
      </g>

      {/* Adorable Mini Coral Fox Figurine standing upright on front tile */}
      <g transform="translate(88 47) scale(0.68)">
        <MirageChibiFigurineSvg seat={0 as RoomSeatIndex} isActive={false} className="w-16 h-[74px]" />
      </g>
    </svg>
  );
}

/** Crisp inline SVG icons for the 2 secret tile layers (Coral Cracked Glass Trap & Gold Treasure Boost) */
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
          d="M14 3L25 14L14 25L3 14L14 3Z"
          fill="#FF6B57"
          fillOpacity="0.24"
          stroke="#C83825"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path
          d="M14.2 6.2L11.2 12.2L15.8 14L12.6 21.2"
          stroke="#B52B19"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M15.6 13.8L19.6 15.8M11.6 12L8.4 13.4"
          stroke="#C83825"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  // treasure (Golden Star/Swirl Boost Glass)
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <circle cx="14" cy="14" r="9.6" fill="#F4C95D" fillOpacity="0.28" stroke="#B67F0B" strokeWidth="1.8" />
      <path
        d="M14 6.2L16.2 11.4L21.8 14L16.2 16.6L14 21.8L11.8 16.6L6.2 14L11.8 11.4L14 6.2Z"
        fill="#F7D560"
        stroke="#9B6806"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="14" cy="14" r="2.1" fill="#FFF9D6" />
    </svg>
  );
}

/** Cracked glass fissure overlay etched right onto Coral Trap 3D tiles */
export function MirageTrapCrackSvg({ className = 'w-full h-full' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <path
        d="M16 14L29 27L24 37L38 43L48 52"
        stroke="#B9311F"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity="0.88"
      />
      <path
        d="M29 27L44 20M24 37L14 44M38 43L46 35"
        stroke="#C93E2B"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeOpacity="0.72"
      />
      <path
        d="M17.5 14L30.2 26.8L25.5 36.5"
        stroke="#FFF4F0"
        strokeWidth="1.1"
        strokeLinecap="round"
        strokeOpacity="0.75"
      />
    </svg>
  );
}

/** Golden star & swirl gleam etched right onto Gold Treasure 3D tiles */
export function MirageTreasureGleamSvg({ className = 'w-full h-full' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <circle cx="32" cy="32" r="20" stroke="#C48D11" strokeWidth="1.8" strokeDasharray="5 4" strokeOpacity="0.55" />
      <path
        d="M32 14L36.2 26.8L49 32L36.2 37.2L32 50L27.8 37.2L15 32L27.8 26.8L32 14Z"
        fill="#FFF5BD"
        fillOpacity="0.88"
        stroke="#B67C09"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="32" r="4" fill="#FFFFFF" />
      <path d="M47 17L48.5 20.5L52 22L48.5 23.5L47 27L45.5 23.5L42 22L45.5 20.5Z" fill="#FFFBE0" />
    </svg>
  );
}

/** Gleaming detailed 3D Golden Crown SVG with ruby-red center gem & sparkle */
export function MirageCrownSvg({ className = 'w-10 h-10' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 44" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="mirageCrownGold3D" x1="24" y1="6" x2="24" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF7C4" />
          <stop offset="46%" stopColor="#F5CA42" />
          <stop offset="100%" stopColor="#C88B0C" />
        </linearGradient>
        <radialGradient id="mirageRubyGem" cx="0.35" cy="0.3" r="0.7">
          <stop offset="0%" stopColor="#FF9E9E" />
          <stop offset="45%" stopColor="#FF4242" />
          <stop offset="100%" stopColor="#A61414" />
        </radialGradient>
      </defs>

      {/* Ground sparkle shadow */}
      <ellipse cx="24" cy="39.5" rx="15" ry="3.5" fill="#C88B0C" fillOpacity="0.24" />

      {/* Sculpted Crown Body */}
      <path
        d="M8 32L11.5 13.5L19 22L24 9.5L29 22L36.5 13.5L40 32Z"
        fill="url(#mirageCrownGold3D)"
        stroke="#925F05"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      {/* Rim band */}
      <rect x="8" y="30.5" width="32" height="6.2" rx="3.1" fill="#F6D155" stroke="#925F05" strokeWidth="1.7" />
      <line x1="12" y1="32.5" x2="36" y2="32.5" stroke="#FFF8D2" strokeWidth="1.2" strokeLinecap="round" opacity="0.85" />

      {/* Top pearl finials */}
      <circle cx="11.5" cy="12.5" r="2.8" fill="#FFF9D9" stroke="#A67008" strokeWidth="1.2" />
      <circle cx="24" cy="8.2" r="3.4" fill="#FFF9D9" stroke="#A67008" strokeWidth="1.2" />
      <circle cx="36.5" cy="12.5" r="2.8" fill="#FFF9D9" stroke="#A67008" strokeWidth="1.2" />

      {/* Vibrant Ruby Center Gem + Side Gold Studs */}
      <path
        d="M24 22.8L27.4 26.8L24 30.2L20.6 26.8Z"
        fill="url(#mirageRubyGem)"
        stroke="#7F1414"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <circle cx="15.5" cy="33.6" r="1.4" fill="#FF6B57" />
      <circle cx="32.5" cy="33.6" r="1.4" fill="#FF6B57" />

      {/* Twinkle sparkle at top right */}
      <path d="M40 5L41.2 8L44.2 9.2L41.2 10.4L40 13.4L38.8 10.4L35.8 9.2L38.8 8Z" fill="#FFF6C4" stroke="#E8B931" strokeWidth="0.6" />
    </svg>
  );
}

/** Soft puffy 3D cream SVG cloud drifting around the floating island */
export function MirageCloudSvg({ className = 'w-20 h-12' }: { className?: string }) {
  return (
    <svg viewBox="0 0 96 54" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="mirageCloudGrad" x1="48" y1="6" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="68%" stopColor="#FFFBF4" />
          <stop offset="100%" stopColor="#EFE6D8" />
        </linearGradient>
      </defs>
      <path
        d="M21 44C13.8 44 8 38.6 8 31.8C8 25.7 12.6 20.6 18.6 19.7C21.2 11.8 28.7 6 37.6 6C47.5 6 55.8 13.1 57.5 22.5C59.4 21.7 61.6 21.2 63.9 21.2C71.5 21.2 77.7 26.7 78.7 33.8C83.9 34.4 88 38.6 88 43.8C88 44 88 44 87.9 44H21Z"
        fill="url(#mirageCloudGrad)"
        stroke="#EAE0D2"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M26 19C28.5 13.5 33.5 10.5 39 11"
        stroke="#FFFFFF"
        strokeWidth="2.8"
        strokeLinecap="round"
        opacity="0.9"
      />
    </svg>
  );
}

/** Floating 3D glossy Promise Pin with slender pin needle and owner color dot */
export function MiragePin3DSvg({
  kind,
  ownerColor,
  compact = false,
}: {
  kind: MiragePinKind;
  ownerColor: RoomSeatColor;
  compact?: boolean;
}) {
  const dotColor = SEAT_DOT_HEX[ownerColor] ?? SEAT_DOT_HEX.coral;
  const isSafe = kind === 'safe';

  return (
    <div
      className={`inline-flex flex-col items-center select-none drop-shadow-[0_4px_6px_rgba(31,36,45,0.22)] ${
        compact ? 'scale-90' : ''
      }`}
    >
      <span
        className={`inline-flex items-center gap-1 rounded-full border-2 font-black leading-none px-1.5 py-0.5 text-[10px] ${
          isSafe
            ? 'bg-gradient-to-b from-[#EBFBF0] to-[#C8F0D6] border-[#4CAF73] text-[#146534]'
            : 'bg-gradient-to-b from-[#FFF0EC] to-[#FFD2C8] border-[#FF6B57] text-[#BD2D1A]'
        }`}
      >
        <span
          className="w-2 h-2 rounded-full border border-white shrink-0 shadow-2xs"
          style={{ backgroundColor: dotColor }}
        />
        <span>{isSafe ? '✓' : '✕'}</span>
      </span>
      <span
        className={`w-0.5 h-2 rounded-full ${isSafe ? 'bg-[#4CAF73]' : 'bg-[#FF6B57]'}`}
        aria-hidden="true"
      />
    </div>
  );
}

/** Compact inline pin badge used inside the 3-step Quick Rules modal */
export function MiragePinBadge({
  kind,
  ownerColor,
}: {
  kind: MiragePinKind;
  ownerColor: RoomSeatColor;
}) {
  const dotColor = SEAT_DOT_HEX[ownerColor] ?? SEAT_DOT_HEX.coral;
  const isSafe = kind === 'safe';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-black leading-none select-none ${
        isSafe
          ? 'bg-[#E5F7EC] border-[#78C796] text-[#186E3B]'
          : 'bg-[#FFE7E2] border-[#FF9989] text-[#C83724]'
      }`}
    >
      <span
        className="w-2 h-2 rounded-full shrink-0 border border-white/80"
        style={{ backgroundColor: dotColor }}
      />
      <span>{isSafe ? '✓' : '✕'}</span>
    </span>
  );
}

/** Gleaming Metallic Golden Truth Coin emblem */
export function MirageTruthCoinSvg({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="mirageTruthCoinGrad" x1="4" y1="3" x2="20" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF5B8" />
          <stop offset="52%" stopColor="#F2C94C" />
          <stop offset="100%" stopColor="#C98F11" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="9.6" fill="url(#mirageTruthCoinGrad)" stroke="#9A6806" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="6.6" fill="#FFF7CC" fillOpacity="0.4" stroke="#B67F0C" strokeWidth="1.1" />
      <path
        d="M8.4 12C9.7 9.9 10.9 9.1 12 9.1C13.1 9.1 14.3 9.9 15.6 12C14.3 14.1 13.1 14.9 12 14.9C10.9 14.9 9.7 14.1 8.4 12Z"
        stroke="#8C5B04"
        strokeWidth="1.5"
      />
      <circle cx="12" cy="12" r="1.5" fill="#8C5B04" />
    </svg>
  );
}
