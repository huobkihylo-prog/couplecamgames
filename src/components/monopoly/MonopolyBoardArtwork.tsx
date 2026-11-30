import type { MonopolySpace, MonopolyTokenId } from '../../game/monopolyTypes';
import { formatMonopolyCash, type MonopolyCardArtKind } from './monopolyArtMeta';

/* ============================================================================
 * 1. SPECIAL BOARD SPACE VECTOR ILLUSTRATIONS (ZERO EMOJIS, CRISP VIEWBOXES)
 * ========================================================================== */

/** Stylized coral arrow pointing left for Space 0 (GO / DÉPART) */
export function GoArrowSvg({ className = 'w-full h-full' }: { className?: string }) {
  return (
    <svg viewBox="0 0 88 28" className={className} fill="none" aria-hidden="true">
      <path
        d="M80 14H14M14 14L27 5.5M14 14L27 22.5"
        stroke="#FF6B57"
        strokeWidth="4.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M78 14H20"
        stroke="#FF9A8B"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.7"
      />
      <circle cx="80" cy="14" r="3.4" fill="#FF6B57" />
    </svg>
  );
}

/** Authentic Jail / Just Visiting corner art: pastel orange cell with bars + outer L-shaped path */
export function JailCornerCellSvg({ className = 'w-full h-full' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
      {/* Warm pastel orange cell square */}
      <rect
        x="4"
        y="4"
        width="56"
        height="56"
        rx="7"
        fill="#FFD8B8"
        stroke="#D97706"
        strokeWidth="2.5"
      />
      {/* Inner light bevel */}
      <rect
        x="8"
        y="8"
        width="48"
        height="48"
        rx="4"
        fill="#FFEBD9"
        stroke="#F59E0B"
        strokeWidth="1"
        opacity="0.9"
      />
      {/* Prison window frame */}
      <rect
        x="14"
        y="13"
        width="36"
        height="38"
        rx="4"
        fill="#FFF8F0"
        stroke="#475569"
        strokeWidth="2.5"
      />
      {/* Vertical iron bars */}
      <line x1="23" y1="13" x2="23" y2="51" stroke="#334155" strokeWidth="2.8" />
      <line x1="32" y1="13" x2="32" y2="51" stroke="#334155" strokeWidth="2.8" />
      <line x1="41" y1="13" x2="41" y2="51" stroke="#334155" strokeWidth="2.8" />
      {/* Crossbar & lock rivet */}
      <line x1="14" y1="26" x2="50" y2="26" stroke="#475569" strokeWidth="2.4" />
      <line x1="14" y1="39" x2="50" y2="39" stroke="#475569" strokeWidth="2.4" />
      <rect x="28.5" y="29" width="7" height="7" rx="1.5" fill="#D97706" stroke="#1F242D" strokeWidth="1.2" />
      <circle cx="32" cy="32.5" r="1.2" fill="#FFFDF9" />
    </svg>
  );
}

/** Retro coral-red coupe car illustration for Space 20 (Free Parking / Parc Gratuit) */
export function FreeParkingCarSvg({ className = 'w-full h-full' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 46" className={className} fill="none" aria-hidden="true">
      {/* Ground shadow */}
      <ellipse cx="32" cy="39.5" rx="24" ry="3.2" fill="#1F242D" opacity="0.12" />
      {/* Cabin roof */}
      <path
        d="M19 22L24.5 11.5C25.5 9.8 27.2 8.8 29.2 8.8H38.8C40.8 8.8 42.5 9.8 43.5 11.5L48.5 22H19Z"
        fill="#FFE4DE"
        stroke="#1F242D"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Window pane */}
      <path
        d="M23 20.5L26.8 12.8H33.5V20.5H23ZM36 12.8H40.4L44.2 20.5H36V12.8Z"
        fill="#BAE6FD"
        stroke="#1F242D"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {/* Sculpted vintage body */}
      <path
        d="M9 28.5C9 24.4 12.2 21.2 16.4 21.2H49.6C53.2 21.2 56 24 56 27.6V32.2C56 33.8 54.7 35 53.1 35H11.8C10.2 35 9 33.8 9 32.2V28.5Z"
        fill="#FF6B57"
        stroke="#1F242D"
        strokeWidth="2.2"
      />
      {/* Cream racing trim */}
      <path d="M12.5 27.6H52.5" stroke="#FFFDF9" strokeWidth="2.2" strokeLinecap="round" />
      {/* Headlight & bumper */}
      <circle cx="53" cy="26.5" r="2.2" fill="#FEF08A" stroke="#1F242D" strokeWidth="1.2" />
      <rect x="6" y="30.5" width="5" height="3.2" rx="1.4" fill="#E5E7EB" stroke="#1F242D" strokeWidth="1.2" />
      <rect x="53.5" y="30.5" width="5" height="3.2" rx="1.4" fill="#E5E7EB" stroke="#1F242D" strokeWidth="1.2" />
      {/* Wheels */}
      <circle cx="20" cy="34.8" r="6.2" fill="#1F242D" />
      <circle cx="20" cy="34.8" r="3" fill="#FFFDF9" />
      <circle cx="20" cy="34.8" r="1.2" fill="#FF6B57" />
      <circle cx="45" cy="34.8" r="6.2" fill="#1F242D" />
      <circle cx="45" cy="34.8" r="3" fill="#FFFDF9" />
      <circle cx="45" cy="34.8" r="1.2" fill="#FF6B57" />
    </svg>
  );
}

/** Stylized police badge + directional arrow for Space 30 (Go To Jail / Allez en Prison) */
export function GoToJailBadgeSvg({ className = 'w-full h-full' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 56" className={className} fill="none" aria-hidden="true">
      {/* Diagonal directional arrow pointing down-left toward Jail */}
      <path
        d="M52 10L16 46M16 46H30M16 46V32"
        stroke="#FF6B57"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.35"
      />
      {/* Shield crest */}
      <path
        d="M32 6L49 12.5V27C49 38.2 41.5 46.8 32 50C22.5 46.8 15 38.2 15 27V12.5L32 6Z"
        fill="#1E3A8A"
        stroke="#1F242D"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M32 10.2L45 15.2V26.6C45 35.6 39.2 42.6 32 45.4C24.8 42.6 19 35.6 19 26.6V15.2L32 10.2Z"
        fill="#2563EB"
        stroke="#93C5FD"
        strokeWidth="1.2"
      />
      {/* Golden 5-point star */}
      <path
        d="M32 16.5L34.7 22.3L41 23L36.3 27.3L37.5 33.6L32 30.5L26.5 33.6L27.7 27.3L23 23L29.3 22.3L32 16.5Z"
        fill="#FACC15"
        stroke="#92400E"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      {/* Mini diagonal jail arrow badge */}
      <circle cx="49" cy="43" r="8.5" fill="#FF6B57" stroke="#FFFDF9" strokeWidth="2" />
      <path
        d="M52.2 39.8L45.8 46.2M45.8 46.2H50.5M45.8 46.2V41.5"
        stroke="#FFFDF9"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Detailed vintage steam locomotive for all 4 Railroads (board + Title Deed) */
export function LocomotiveSvg({ className = 'w-full h-full' }: { className?: string }) {
  return (
    <svg viewBox="0 0 76 48" className={className} fill="none" aria-hidden="true">
      {/* Steam puffs */}
      <circle cx="21" cy="7.5" r="3.4" fill="#CBD5E1" opacity="0.85" />
      <circle cx="27.5" cy="5.5" r="2.6" fill="#E2E8F0" opacity="0.9" />
      <circle cx="15.5" cy="10.5" r="2.1" fill="#CBD5E1" opacity="0.7" />
      {/* Smokestack */}
      <path
        d="M17.5 14H24.5L23.2 22.5H18.8L17.5 14Z"
        fill="#1F242D"
        stroke="#1F242D"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <rect x="16" y="12.5" width="10" height="2.6" rx="1.2" fill="#D97706" stroke="#1F242D" strokeWidth="1.2" />
      {/* Brass steam dome */}
      <path
        d="M32 22.5V17.8C32 15.6 33.8 14 36 14C38.2 14 40 15.6 40 17.8V22.5H32Z"
        fill="#F59E0B"
        stroke="#1F242D"
        strokeWidth="1.5"
      />
      {/* Boiler body */}
      <rect
        x="15"
        y="21.5"
        width="31"
        height="13"
        rx="3"
        fill="#27303F"
        stroke="#1F242D"
        strokeWidth="1.8"
      />
      {/* Gold boiler bands */}
      <line x1="25" y1="22" x2="25" y2="34" stroke="#FBBF24" strokeWidth="1.8" />
      <line x1="36" y1="22" x2="36" y2="34" stroke="#FBBF24" strokeWidth="1.8" />
      {/* Engineer Cab */}
      <rect
        x="45"
        y="13"
        width="19"
        height="21.5"
        rx="2"
        fill="#1F242D"
        stroke="#1F242D"
        strokeWidth="1.8"
      />
      {/* Cab roof */}
      <path d="M42.5 13H66.5" stroke="#FF6B57" strokeWidth="3.2" strokeLinecap="round" />
      {/* Cab window */}
      <rect x="49.5" y="17.2" width="10" height="7.5" rx="1.6" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="1.1" />
      {/* Cowcatcher */}
      <path
        d="M15 30L6.5 37.5H16.5V30H15Z"
        fill="#FF6B57"
        stroke="#1F242D"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Chassis rail */}
      <rect x="14" y="34.2" width="52" height="3.2" rx="1.4" fill="#FF6B57" stroke="#1F242D" strokeWidth="1.2" />
      {/* Wheels + connecting rod */}
      <circle cx="22.5" cy="39.5" r="5" fill="#1F242D" stroke="#FFFDF9" strokeWidth="1.2" />
      <circle cx="22.5" cy="39.5" r="2" fill="#FBBF24" />
      <circle cx="36" cy="39.5" r="5" fill="#1F242D" stroke="#FFFDF9" strokeWidth="1.2" />
      <circle cx="36" cy="39.5" r="2" fill="#FBBF24" />
      <circle cx="53.5" cy="38.5" r="6" fill="#1F242D" stroke="#FFFDF9" strokeWidth="1.2" />
      <circle cx="53.5" cy="38.5" r="2.4" fill="#FBBF24" />
      <line x1="22.5" y1="39.5" x2="53.5" y2="39.5" stroke="#E2E8F0" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** Luminous retro Edison lightbulb for Electric Company (Space 12 + Utility Deed) */
export function LightBulbSvg({ className = 'w-full h-full' }: { className?: string }) {
  return (
    <svg viewBox="0 0 56 56" className={className} fill="none" aria-hidden="true">
      {/* Warm outer glow rays */}
      <g stroke="#F59E0B" strokeWidth="2.4" strokeLinecap="round">
        <line x1="28" y1="4.5" x2="28" y2="9" />
        <line x1="11.5" y1="11.5" x2="14.8" y2="14.8" />
        <line x1="44.5" y1="11.5" x2="41.2" y2="14.8" />
        <line x1="5.5" y1="26" x2="10" y2="26" />
        <line x1="50.5" y1="26" x2="46" y2="26" />
      </g>
      {/* Glass bulb */}
      <path
        d="M28 12.5C20.5 12.5 14.8 18.2 14.8 25.4C14.8 30.2 17.6 33.7 20.4 36.8C21.4 37.9 22 39.4 22 40.8H34C34 39.4 34.6 37.9 35.6 36.8C38.4 33.7 41.2 30.2 41.2 25.4C41.2 18.2 35.5 12.5 28 12.5Z"
        fill="#FEF08A"
        stroke="#1F242D"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Specular highlight */}
      <path
        d="M20.2 22.5C20.5 19.2 23 16.8 26.2 16.4"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Vintage filament */}
      <path
        d="M24.2 39.5V29.5L26.2 26L28 29L29.8 26L31.8 29.5V39.5"
        stroke="#D97706"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Brass screw base */}
      <rect x="21.5" y="40.5" width="13" height="8" rx="2.5" fill="#94A3B8" stroke="#1F242D" strokeWidth="2" />
      <line x1="22.5" y1="44.5" x2="33.5" y2="44.5" stroke="#1F242D" strokeWidth="1.5" />
      <path d="M24.5 48.5H31.5L30.2 51.5H25.8L24.5 48.5Z" fill="#475569" stroke="#1F242D" strokeWidth="1.5" />
    </svg>
  );
}

/** Classic sculpted faucet + water droplet for Water Works (Space 28 + Utility Deed) */
export function WaterFaucetSvg({ className = 'w-full h-full' }: { className?: string }) {
  return (
    <svg viewBox="0 0 56 56" className={className} fill="none" aria-hidden="true">
      {/* Valve T-handle */}
      <path d="M22 10H38" stroke="#0284C7" strokeWidth="4.2" strokeLinecap="round" />
      <circle cx="22" cy="10" r="2.4" fill="#38BDF8" stroke="#1F242D" strokeWidth="1.3" />
      <circle cx="38" cy="10" r="2.4" fill="#38BDF8" stroke="#1F242D" strokeWidth="1.3" />
      <rect x="27.5" y="10" width="5" height="9" fill="#94A3B8" stroke="#1F242D" strokeWidth="1.7" />
      {/* Faucet pipe body */}
      <path
        d="M9 22H36C41.8 22 46 26.2 46 31.8V35.5H38.5V31.5C38.5 29.8 37.3 28.8 35.4 28.8H9V22Z"
        fill="#CBD5E1"
        stroke="#1F242D"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      {/* Pipe flange */}
      <rect x="7" y="19.5" width="4.5" height="11.8" rx="1.5" fill="#94A3B8" stroke="#1F242D" strokeWidth="1.7" />
      {/* Center valve collar */}
      <rect x="24.5" y="18.5" width="11" height="12.5" rx="2.4" fill="#E2E8F0" stroke="#1F242D" strokeWidth="1.9" />
      {/* Sculpted water drop */}
      <path
        d="M42.2 38.2C42.2 38.2 36.6 44.2 36.6 47.6C36.6 50.8 39.1 53.2 42.2 53.2C45.3 53.2 47.8 50.8 47.8 47.6C47.8 44.2 42.2 38.2 42.2 38.2Z"
        fill="#38BDF8"
        stroke="#0369A1"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M40.2 47.2C40.2 45.8 41.1 44.3 41.8 43.4" stroke="#E0F2FE" strokeWidth="1.6" strokeLinecap="round" />
      {/* Water wave accent */}
      <path
        d="M12 46C15.5 43.2 19 48.8 22.5 46C26 43.2 29.5 48.8 33 46"
        stroke="#0EA5E9"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Neat stack of golden coins for Income Tax (Space 4) */
export function IncomeTaxCoinsSvg({ className = 'w-full h-full' }: { className?: string }) {
  return (
    <svg viewBox="0 0 56 48" className={className} fill="none" aria-hidden="true">
      {/* Back coin stack */}
      <ellipse cx="36" cy="36" rx="11" ry="4.5" fill="#D97706" stroke="#1F242D" strokeWidth="1.6" />
      <rect x="25" y="25" width="22" height="11" fill="#F59E0B" stroke="#1F242D" strokeWidth="1.6" />
      <ellipse cx="36" cy="25" rx="11" ry="4.5" fill="#FDE047" stroke="#1F242D" strokeWidth="1.6" />
      {/* Front taller coin stack */}
      <ellipse cx="22" cy="38.5" rx="12" ry="4.8" fill="#B45309" stroke="#1F242D" strokeWidth="1.7" />
      <path d="M10 17V38.5H34V17H10Z" fill="#F59E0B" stroke="#1F242D" strokeWidth="1.7" />
      <line x1="10.5" y1="24" x2="33.5" y2="24" stroke="#B45309" strokeWidth="1.5" />
      <line x1="10.5" y1="31" x2="33.5" y2="31" stroke="#B45309" strokeWidth="1.5" />
      <ellipse cx="22" cy="17" rx="12" ry="4.8" fill="#FEF08A" stroke="#1F242D" strokeWidth="1.7" />
      <text
        x="22"
        y="19.3"
        textAnchor="middle"
        fill="#92400E"
        fontSize="8.5"
        fontWeight="900"
        fontFamily="Outfit, sans-serif"
      >
        $
      </text>
    </svg>
  );
}

/** Faceted luxury diamond jewel for Luxury Tax (Space 38) */
export function LuxuryTaxDiamondSvg({ className = 'w-full h-full' }: { className?: string }) {
  return (
    <svg viewBox="0 0 56 48" className={className} fill="none" aria-hidden="true">
      <polygon
        points="16,9 40,9 50,20 28,43 6,20"
        fill="#BAE6FD"
        stroke="#1F242D"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <polygon points="16,9 40,9 35,20 21,20" fill="#E0F2FE" />
      <polygon points="21,20 35,20 28,43" fill="#38BDF8" opacity="0.85" />
      <polygon points="6,20 21,20 28,43" fill="#7DD3FC" opacity="0.7" />
      <line x1="6" y1="20" x2="50" y2="20" stroke="#1F242D" strokeWidth="1.6" />
      <line x1="16" y1="9" x2="21" y2="20" stroke="#1F242D" strokeWidth="1.4" />
      <line x1="40" y1="9" x2="35" y2="20" stroke="#1F242D" strokeWidth="1.4" />
      <line x1="21" y1="20" x2="28" y2="43" stroke="#1F242D" strokeWidth="1.4" />
      <line x1="35" y1="20" x2="28" y2="43" stroke="#1F242D" strokeWidth="1.4" />
      {/* Sparkle glint */}
      <path d="M46 6V11M43.5 8.5H48.5" stroke="#FF6B57" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

/** Ornate vintage serif question mark for Chance spaces & deck */
export function ChanceQuestionSvg({
  className = 'w-full h-full',
  accent = '#EA580C',
}: {
  className?: string;
  accent?: string;
}) {
  return (
    <svg viewBox="0 0 48 56" className={className} fill="none" aria-hidden="true">
      {/* Subtle drop shadow offset */}
      <path
        d="M15.5 19.5C15.5 13 20.5 8.8 27 8.8C33.4 8.8 37.8 12.6 37.8 18C37.8 22.8 34.4 25.4 30.8 27.6C28 29.3 26.8 31 26.8 34.2V36"
        stroke="#1F242D"
        strokeWidth="6.4"
        strokeLinecap="round"
        opacity="0.16"
        transform="translate(2, 2.5)"
      />
      <path
        d="M15.5 19.5C15.5 13 20.5 8.8 27 8.8C33.4 8.8 37.8 12.6 37.8 18C37.8 22.8 34.4 25.4 30.8 27.6C28 29.3 26.8 31 26.8 34.2V36"
        stroke={accent}
        strokeWidth="6.2"
        strokeLinecap="round"
      />
      <path
        d="M16.5 18C17 13.5 21 10.6 26.2 10.6"
        stroke="#FFFDF9"
        strokeWidth="1.8"
        strokeLinecap="round"
        opacity="0.7"
      />
      <circle cx="26.8" cy="45.5" r="4.2" fill={accent} stroke="#1F242D" strokeWidth="1.5" />
    </svg>
  );
}

/** Illustrated treasure chest for Community Chest spaces & deck */
export function CommunityChestSvg({ className = 'w-full h-full' }: { className?: string }) {
  return (
    <svg viewBox="0 0 60 48" className={className} fill="none" aria-hidden="true">
      {/* Lid arch */}
      <path
        d="M9 21C9 13.2 15.2 9 30 9C44.8 9 51 13.2 51 21H9Z"
        fill="#60A5FA"
        stroke="#1F242D"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Lid highlight */}
      <path d="M16 14.5C20 12.6 24.8 12 30 12C35.2 12 40 12.6 44 14.5" stroke="#DBEAFE" strokeWidth="2" strokeLinecap="round" />
      {/* Chest lower body */}
      <rect
        x="9"
        y="21"
        width="42"
        height="20.5"
        rx="3.5"
        fill="#3B82F6"
        stroke="#1F242D"
        strokeWidth="2.2"
      />
      {/* Brass straps */}
      <rect x="17" y="10.2" width="4.6" height="31" fill="#FBBF24" stroke="#1F242D" strokeWidth="1.4" />
      <rect x="38.4" y="10.2" width="4.6" height="31" fill="#FBBF24" stroke="#1F242D" strokeWidth="1.4" />
      {/* Center rim */}
      <line x1="9" y1="21.5" x2="51" y2="21.5" stroke="#1F242D" strokeWidth="2.2" />
      {/* Golden lock escutcheon */}
      <rect x="26" y="18.2" width="8" height="9.2" rx="2.2" fill="#FDE047" stroke="#1F242D" strokeWidth="1.7" />
      <circle cx="30" cy="22.4" r="1.4" fill="#1F242D" />
      <path d="M30 23.4V25.5" stroke="#1F242D" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** Helper rendering the exact bespoke SVG icon for any special Monopoly space */
export function MonopolySpaceIllustration({
  space,
  className,
}: {
  space: MonopolySpace;
  className?: string;
}) {
  switch (space.type) {
    case 'free_parking':
      return <FreeParkingCarSvg className={className} />;
    case 'go_to_jail':
      return <GoToJailBadgeSvg className={className} />;
    case 'railroad':
      return <LocomotiveSvg className={className} />;
    case 'utility':
      return space.index === 12 ? (
        <LightBulbSvg className={className} />
      ) : (
        <WaterFaucetSvg className={className} />
      );
    case 'chance':
      return (
        <ChanceQuestionSvg
          className={className}
          accent={space.index === 7 ? '#EA580C' : space.index === 22 ? '#2563EB' : '#FF6B57'}
        />
      );
    case 'community_chest':
      return <CommunityChestSvg className={className} />;
    case 'tax':
      return space.index === 4 ? (
        <IncomeTaxCoinsSvg className={className} />
      ) : (
        <LuxuryTaxDiamondSvg className={className} />
      );
    default:
      return null;
  }
}

/* ============================================================================
 * 2. ISOMETRIC EMERALD HOUSES & CORAL HOTELS (BOARD BANDS + TITLE DEED CARDS)
 * ========================================================================== */

/** 3D-shaded isometric emerald house SVG */
export function IsometricHouseSvg({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 26" className={className} fill="none" aria-hidden="true">
      {/* Front sunlit wall */}
      <polygon points="5,13 15,17 15,24 5,20" fill="#22C55E" stroke="#14532D" strokeWidth="1.3" strokeLinejoin="round" />
      {/* Shaded right wall */}
      <polygon points="15,17 23,13 23,20 15,24" fill="#15803D" stroke="#14532D" strokeWidth="1.3" strokeLinejoin="round" />
      {/* Pitched roof left slope */}
      <polygon points="3.5,13.5 14,5 15,17" fill="#4ADE80" stroke="#14532D" strokeWidth="1.3" strokeLinejoin="round" />
      {/* Pitched roof right slope */}
      <polygon points="14,5 24.5,13.5 15,17" fill="#16A34A" stroke="#14532D" strokeWidth="1.3" strokeLinejoin="round" />
      {/* Tiny cream window */}
      <polygon points="8.5,16.5 11.8,17.9 11.8,20.8 8.5,19.4" fill="#FFFDF9" opacity="0.9" />
    </svg>
  );
}

/** 3D-shaded isometric coral-red grand hotel SVG */
export function IsometricHotelSvg({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 28" className={className} fill="none" aria-hidden="true">
      {/* Front coral facade */}
      <polygon points="4,12 17,17.5 17,25.5 4,20" fill="#FF6B57" stroke="#7F1D1D" strokeWidth="1.4" strokeLinejoin="round" />
      {/* Deep crimson right facade */}
      <polygon points="17,17.5 28,12 28,20 17,25.5" fill="#DC2626" stroke="#7F1D1D" strokeWidth="1.4" strokeLinejoin="round" />
      {/* Mansard roof left */}
      <polygon points="3,12 16,4 17,17.5" fill="#FF8F7E" stroke="#7F1D1D" strokeWidth="1.4" strokeLinejoin="round" />
      {/* Mansard roof right */}
      <polygon points="16,4 29,12 17,17.5" fill="#EF4444" stroke="#7F1D1D" strokeWidth="1.4" strokeLinejoin="round" />
      {/* Cream hotel windows */}
      <polygon points="6.8,15.5 9.6,16.7 9.6,19.2 6.8,18" fill="#FFFDF9" />
      <polygon points="11.5,17.5 14.3,18.7 14.3,21.2 11.5,20" fill="#FFFDF9" />
      <polygon points="20.2,17.6 23,16.3 23,18.8 20.2,20.1" fill="#FFE4DE" />
    </svg>
  );
}

/* ============================================================================
 * 3. SCULPTED 3D-RELIEF PLAYER TOKENS (PEDESTAL + FIGURINE + SOFT SHADOW)
 * ========================================================================== */

export function MonopolyTokenSvg({
  token,
  accentColor = '#FF6B57',
  className = 'w-full h-full',
}: {
  token: MonopolyTokenId;
  accentColor?: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
      {/* Ground drop shadow */}
      <ellipse cx="24" cy="41.5" rx="17" ry="4.5" fill="#1F242D" opacity="0.22" />
      {/* Colored beveled pedestal rim */}
      <ellipse cx="24" cy="38.5" rx="16.5" ry="5.5" fill={accentColor} stroke="#1F242D" strokeWidth="1.8" />
      {/* Upper glossy pedestal plate */}
      <ellipse cx="24" cy="36.2" rx="14.5" ry="4.4" fill="#FFFDF9" stroke={accentColor} strokeWidth="1.4" />

      {token === 'hat' && (
        <g>
          {/* Top Hat brim */}
          <ellipse cx="24" cy="34.5" rx="13.5" ry="4.2" fill="#2A313D" stroke="#111827" strokeWidth="1.7" />
          {/* Tall silk crown */}
          <path
            d="M15.2 33.4L13.5 13.8C13.5 11.2 18.2 9.4 24 9.4C29.8 9.4 34.5 11.2 34.5 13.8L32.8 33.4C32.8 35.1 28.9 36.4 24 36.4C19.1 36.4 15.2 35.1 15.2 33.4Z"
            fill="#1F242D"
            stroke="#0F172A"
            strokeWidth="1.7"
          />
          {/* Top oval */}
          <ellipse cx="24" cy="13.6" rx="10.2" ry="3.2" fill="#3B4454" stroke="#0F172A" strokeWidth="1.4" />
          {/* Satin ribbon band */}
          <path
            d="M14.9 28.4C17.5 30.1 20.6 30.8 24 30.8C27.4 30.8 30.5 30.1 33.1 28.4L32.8 32.8C30.3 34.4 27.3 35.1 24 35.1C20.7 35.1 17.7 34.4 15.2 32.8L14.9 28.4Z"
            fill={accentColor}
          />
          {/* Silk sheen highlight */}
          <path d="M18.2 16.5L18.8 27" stroke="#94A3B8" strokeWidth="2.1" strokeLinecap="round" opacity="0.55" />
        </g>
      )}

      {token === 'car' && (
        <g>
          {/* Vintage Grand Prix race car body */}
          <path
            d="M8.5 31.8C8.5 27.5 12.2 24.4 17.5 23.4L23.5 17.8C25.2 16.2 28.8 16.2 30.8 18L34.5 23.2H39C41.8 23.2 43.2 25.2 43.2 28V31.8C43.2 33.2 42 34.4 40.5 34.4H11C9.5 34.4 8.5 33.2 8.5 31.8Z"
            fill="#E2E8F0"
            stroke="#1F242D"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          {/* Colored racing stripe */}
          <path d="M10.5 28.8H41.5" stroke={accentColor} strokeWidth="3.2" strokeLinecap="round" />
          {/* Driver cockpit */}
          <path d="M23.5 22.8L26.5 19H30.2L32 22.8H23.5Z" fill="#1F242D" />
          {/* Metallic sheen */}
          <path d="M14 25.5L21 24.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
          {/* Wheels */}
          <circle cx="16.5" cy="34" r="4.6" fill="#1F242D" stroke="#FFFDF9" strokeWidth="1.2" />
          <circle cx="16.5" cy="34" r="1.8" fill="#FBBF24" />
          <circle cx="35.2" cy="34" r="4.6" fill="#1F242D" stroke="#FFFDF9" strokeWidth="1.2" />
          <circle cx="35.2" cy="34" r="1.8" fill="#FBBF24" />
        </g>
      )}

      {token === 'dog' && (
        <g>
          {/* Sculpted Scottie Dog figurine */}
          <path
            d="M14 35V25.5L11.5 21.5L14.5 20.5L16.5 23H27.5L31.5 16L33.5 12L35.8 15.8L40.8 17.6C41.8 18 42 19.6 40.8 20.4L36.2 22.5L35 28.5V35H30.2V30H19.5V35H14Z"
            fill="#C27849"
            stroke="#1F242D"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          {/* Collar */}
          <path d="M27.8 22.6L34.5 24.5" stroke={accentColor} strokeWidth="2.8" strokeLinecap="round" />
          {/* Eye & highlight */}
          <circle cx="35" cy="18.2" r="1.2" fill="#1F242D" />
          <path d="M18 25H26" stroke="#FDE68A" strokeWidth="1.5" strokeLinecap="round" opacity="0.65" />
        </g>
      )}

      {token === 'ship' && (
        <g>
          {/* Twin smokestacks */}
          <rect x="19" y="13.5" width="4.2" height="9" rx="1" fill="#64748B" stroke="#1F242D" strokeWidth="1.5" />
          <rect x="26.2" y="15" width="4.2" height="7.5" rx="1" fill="#64748B" stroke="#1F242D" strokeWidth="1.5" />
          <line x1="19.5" y1="16" x2="22.8" y2="16" stroke={accentColor} strokeWidth="2" />
          <line x1="26.7" y1="17.5" x2="30" y2="17.5" stroke={accentColor} strokeWidth="2" />
          {/* Bridge deck */}
          <rect x="15.5" y="21.5" width="18" height="5.5" rx="1.5" fill="#E2E8F0" stroke="#1F242D" strokeWidth="1.5" />
          {/* Hull */}
          <path
            d="M8.5 26.8H40.5L36.2 35H13L8.5 26.8Z"
            fill="#334155"
            stroke="#1F242D"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path d="M11 30.8H38" stroke={accentColor} strokeWidth="2" />
        </g>
      )}
    </svg>
  );
}

/* ============================================================================
 * 4. LUXURY PAPER FILIGREE, VINTAGE CARD BACKS & TILTED BOARD CARD DECKS
 * ========================================================================== */

/** Delicate vintage corner filigree ornament for luxury Chance & Community Chest cards */
export function LuxuryCornerFiligreeSvg({
  className = 'w-5 h-5',
  stroke = '#C2410C',
}: {
  className?: string;
  stroke?: string;
}) {
  return (
    <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
      <path
        d="M3 25V9C3 5.7 5.7 3 9 3H25"
        stroke={stroke}
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M7 21V11.5C7 9 9 7 11.5 7H21"
        stroke={stroke}
        strokeWidth="1.15"
        strokeLinecap="round"
        opacity="0.72"
      />
      <circle cx="10.5" cy="10.5" r="1.8" fill={stroke} opacity="0.82" />
      <path
        d="M14.5 7C14.5 9.8 12.8 11.5 10 11.5"
        stroke={stroke}
        strokeWidth="1"
        strokeLinecap="round"
        opacity="0.6"
      />
    </svg>
  );
}

/** Rich framed vintage card-back emblem (engraved "?" medallion for Chance, gleaming Treasure Chest for Community Chest) */
export function LuxuryCardBackArt({
  deck,
  className = 'w-32 h-32',
}: {
  deck: 'chance' | 'community_chest';
  className?: string;
}) {
  if (deck === 'chance') {
    return (
      <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
        {/* Soft radiant sunburst rays */}
        <g stroke="#EA580C" strokeWidth="1.2" strokeLinecap="round" opacity="0.22">
          <line x1="70" y1="8" x2="70" y2="20" />
          <line x1="70" y1="120" x2="70" y2="132" />
          <line x1="8" y1="70" x2="20" y2="70" />
          <line x1="120" y1="70" x2="132" y2="70" />
          <line x1="26" y1="26" x2="35" y2="35" />
          <line x1="105" y1="105" x2="114" y2="114" />
          <line x1="114" y1="26" x2="105" y2="35" />
          <line x1="35" y1="105" x2="26" y2="114" />
        </g>
        {/* Outer scalloped vintage medallion */}
        <circle
          cx="70"
          cy="70"
          r="52"
          fill="#FFFDF9"
          stroke="#EA580C"
          strokeWidth="2.2"
        />
        <circle
          cx="70"
          cy="70"
          r="46"
          fill="#FFF6EB"
          stroke="#F59E0B"
          strokeWidth="1.3"
          strokeDasharray="3.5 3.5"
        />
        {/* Inner cream seal */}
        <circle cx="70" cy="70" r="39" fill="#FFFDF9" stroke="#FDBA74" strokeWidth="1.2" />
        {/* Vintage engraved serif Question Mark */}
        <path
          d="M52 54C52 43.2 60 36.2 70.8 36.2C81.2 36.2 88.2 42.6 88.2 51.6C88.2 59.5 82.8 63.8 76.6 67.6C72 70.4 70 73.2 70 78.6V81.5"
          stroke="#1F242D"
          strokeWidth="9.2"
          strokeLinecap="round"
          opacity="0.14"
          transform="translate(2.5, 3)"
        />
        <path
          d="M52 54C52 43.2 60 36.2 70.8 36.2C81.2 36.2 88.2 42.6 88.2 51.6C88.2 59.5 82.8 63.8 76.6 67.6C72 70.4 70 73.2 70 78.6V81.5"
          stroke="#DC5115"
          strokeWidth="8.8"
          strokeLinecap="round"
        />
        {/* Serif finial & specular glint */}
        <circle cx="52" cy="54" r="4.4" fill="#DC5115" />
        <path
          d="M55.5 49C57.5 43.2 63 39.5 70.2 39.5"
          stroke="#FFFDF9"
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.72"
        />
        <circle cx="70" cy="96.5" r="6" fill="#DC5115" stroke="#9A3412" strokeWidth="1.6" />
        <circle cx="68.3" cy="94.8" r="1.6" fill="#FFFDF9" opacity="0.75" />
        {/* Tiny decorative stars */}
        <path d="M36 70L38 66L40 70L38 74Z" fill="#F59E0B" />
        <path d="M100 70L102 66L104 70L102 74Z" fill="#F59E0B" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 140 140" className={className} fill="none" aria-hidden="true">
      {/* Radiant heritage halo */}
      <g stroke="#2563EB" strokeWidth="1.2" strokeLinecap="round" opacity="0.2">
        <line x1="70" y1="8" x2="70" y2="20" />
        <line x1="70" y1="120" x2="70" y2="132" />
        <line x1="8" y1="70" x2="20" y2="70" />
        <line x1="120" y1="70" x2="132" y2="70" />
        <line x1="26" y1="26" x2="35" y2="35" />
        <line x1="105" y1="105" x2="114" y2="114" />
        <line x1="114" y1="26" x2="105" y2="35" />
        <line x1="35" y1="105" x2="26" y2="114" />
      </g>
      {/* Outer classic royal-blue seal */}
      <circle cx="70" cy="70" r="52" fill="#FFFDF9" stroke="#2563EB" strokeWidth="2.2" />
      <circle
        cx="70"
        cy="70"
        r="46"
        fill="#EFF6FF"
        stroke="#60A5FA"
        strokeWidth="1.3"
        strokeDasharray="3.5 3.5"
      />
      <circle cx="70" cy="70" r="39" fill="#FFFDF9" stroke="#BFDBFE" strokeWidth="1.2" />

      {/* Warm golden gleam behind treasure chest */}
      <ellipse cx="70" cy="60" rx="26" ry="16" fill="#FEF08A" opacity="0.55" />
      {/* Sparkles above chest */}
      <path d="M46 43V49M43 46H49" stroke="#F59E0B" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M94 42V48M91 45H97" stroke="#F59E0B" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="70" cy="39" r="2.2" fill="#F59E0B" />

      {/* Detailed Illustrated Vintage Treasure Chest */}
      <g transform="translate(34, 43)">
        {/* Ground shadow */}
        <ellipse cx="36" cy="54" rx="28" ry="4" fill="#1F242D" opacity="0.14" />
        {/* Vaulted lid */}
        <path
          d="M8 25C8 14.5 16.5 9.5 36 9.5C55.5 9.5 64 14.5 64 25H8Z"
          fill="#60A5FA"
          stroke="#1E3A8A"
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
        <path
          d="M17 16.5C22.5 14 29 13.2 36 13.2C43 13.2 49.5 14 55 16.5"
          stroke="#DBEAFE"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Lower chest body */}
        <rect
          x="8"
          y="25"
          width="56"
          height="27"
          rx="4"
          fill="#2563EB"
          stroke="#1E3A8A"
          strokeWidth="2.3"
        />
        {/* Wood/panel planks */}
        <line x1="9" y1="34" x2="63" y2="34" stroke="#1D4ED8" strokeWidth="1.5" opacity="0.7" />
        <line x1="9" y1="43" x2="63" y2="43" stroke="#1D4ED8" strokeWidth="1.5" opacity="0.7" />
        {/* Brass riveted straps */}
        <rect x="18" y="10.8" width="6" height="40.5" fill="#FBBF24" stroke="#92400E" strokeWidth="1.5" />
        <rect x="48" y="10.8" width="6" height="40.5" fill="#FBBF24" stroke="#92400E" strokeWidth="1.5" />
        <circle cx="21" cy="17" r="1.2" fill="#92400E" />
        <circle cx="21" cy="45" r="1.2" fill="#92400E" />
        <circle cx="51" cy="17" r="1.2" fill="#92400E" />
        <circle cx="51" cy="45" r="1.2" fill="#92400E" />
        {/* Rim line */}
        <line x1="8" y1="25.5" x2="64" y2="25.5" stroke="#1E3A8A" strokeWidth="2.3" />
        {/* Ornate golden lockplate */}
        <rect
          x="30.5"
          y="21"
          width="11"
          height="12.5"
          rx="2.8"
          fill="#FDE047"
          stroke="#92400E"
          strokeWidth="1.8"
        />
        <circle cx="36" cy="26.2" r="1.7" fill="#1F242D" />
        <path d="M36 27.6V30.4" stroke="#1F242D" strokeWidth="1.7" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** Ornate tilted luxury-paper Community Chest card pile for the center of the board */
export function CommunityChestDeckPile({
  className = '',
  label = 'Caisse',
}: {
  className?: string;
  label?: string;
}) {
  return (
    <div
      data-testid="monopoly-deck-chest"
      className={`relative shrink-0 select-none ${className}`}
    >
      {/* Stacked cardstock paper layers */}
      <div className="absolute inset-0 translate-x-[3.5px] translate-y-[3.5px] rounded-lg sm:rounded-xl bg-[#BFDBFE] border border-[#60A5FA]/80" />
      <div className="absolute inset-0 translate-x-[1.8px] translate-y-[1.8px] rounded-lg sm:rounded-xl bg-[#E0EEFF] border border-[#93C5FD]" />
      {/* Top luxury linen card back */}
      <div className="relative rounded-lg sm:rounded-xl monopoly-luxury-linen-chest border-[1.5px] border-[#60A5FA] p-[3px] sm:p-1 shadow-[0_5px_14px_rgba(37,99,235,0.18)]">
        <div className="relative rounded-[5px] sm:rounded-[8px] border border-[#3B82F6]/65 px-2 py-1 sm:px-3 sm:py-1.5 flex flex-col items-center justify-center text-center">
          <LuxuryCornerFiligreeSvg
            className="hidden sm:block pointer-events-none absolute top-[2px] left-[2px] w-2.5 h-2.5 opacity-75"
            stroke="#1D4ED8"
          />
          <LuxuryCornerFiligreeSvg
            className="hidden sm:block pointer-events-none absolute bottom-[2px] right-[2px] w-2.5 h-2.5 rotate-180 opacity-75"
            stroke="#1D4ED8"
          />
          <CommunityChestSvg className="w-5 h-4 sm:w-8 sm:h-6 md:w-9 md:h-7" />
          <span className="font-deed-serif text-[6.5px] sm:text-[8.5px] md:text-[9.5px] font-bold uppercase tracking-[0.1em] text-[#1E40AF] leading-none mt-0.5">
            {label}
          </span>
        </div>
      </div>
    </div>
  );
}

/** Ornate tilted luxury-paper Chance card pile for the center of the board */
export function ChanceDeckPile({
  className = '',
  label = 'Chance',
}: {
  className?: string;
  label?: string;
}) {
  return (
    <div
      data-testid="monopoly-deck-chance"
      className={`relative shrink-0 select-none ${className}`}
    >
      {/* Stacked cardstock paper layers */}
      <div className="absolute inset-0 -translate-x-[3.5px] translate-y-[3.5px] rounded-lg sm:rounded-xl bg-[#FDBA74] border border-[#EA580C]/70" />
      <div className="absolute inset-0 -translate-x-[1.8px] translate-y-[1.8px] rounded-lg sm:rounded-xl bg-[#FFEDD5] border border-[#FB923C]" />
      {/* Top luxury linen card back */}
      <div className="relative rounded-lg sm:rounded-xl monopoly-luxury-linen-chance border-[1.5px] border-[#FB923C] p-[3px] sm:p-1 shadow-[0_5px_14px_rgba(234,88,12,0.2)]">
        <div className="relative rounded-[5px] sm:rounded-[8px] border border-[#EA580C]/60 px-2 py-1 sm:px-3 sm:py-1.5 flex flex-col items-center justify-center text-center">
          <LuxuryCornerFiligreeSvg
            className="hidden sm:block pointer-events-none absolute top-[2px] left-[2px] w-2.5 h-2.5 opacity-75"
            stroke="#C2410C"
          />
          <LuxuryCornerFiligreeSvg
            className="hidden sm:block pointer-events-none absolute bottom-[2px] right-[2px] w-2.5 h-2.5 rotate-180 opacity-75"
            stroke="#C2410C"
          />
          <ChanceQuestionSvg className="w-4 h-4 sm:w-6 sm:h-6 md:w-7 md:h-7" accent="#EA580C" />
          <span className="font-deed-serif text-[6.5px] sm:text-[8.5px] md:text-[9.5px] font-bold uppercase tracking-[0.1em] text-[#9A3412] leading-none mt-0.5">
            {label}
          </span>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 5. PASTEL BANKNOTE BADGE (HUD CASH BALANCE & FLOATING +$200 / -$150 DELTAS)
 * ========================================================================== */

export function BanknoteBadge({
  amount,
  signed = false,
  tone = 'neutral',
  className = '',
  testId,
}: {
  amount: number;
  signed?: boolean;
  tone?: 'neutral' | 'gain' | 'loss';
  className?: string;
  testId?: string;
}) {
  const isGain = tone === 'gain' || (signed && amount > 0);
  const isLoss = tone === 'loss' || (signed && amount < 0);

  const palette = isLoss
    ? 'bg-gradient-to-r from-[#FEF2F2] via-[#FFF5F5] to-[#FEE2E2] border-[#F87171] text-[#B91C1C]'
    : isGain
      ? 'bg-gradient-to-r from-[#DCFCE7] via-[#F0FDF4] to-[#D1FAE5] border-[#4ADE80] text-[#166534]'
      : 'bg-gradient-to-r from-[#EBF7EE] via-[#F6FBF7] to-[#E3F4E8] border-[#86C99E] text-[#14532D]';

  const innerBorder = isLoss
    ? 'border-[#FCA5A5]/70'
    : isGain
      ? 'border-[#86EFAC]/80'
      : 'border-[#A7D9B8]/80';

  const formatted = signed
    ? amount > 0
      ? `+${formatMonopolyCash(amount)}`
      : formatMonopolyCash(amount)
    : formatMonopolyCash(amount);

  return (
    <span
      data-testid={testId}
      className={`relative inline-flex items-center justify-center rounded-[7px] border px-1.5 py-[2px] shadow-[0_1px_3px_rgba(31,36,45,0.08)] tabular-nums font-extrabold ${palette} ${className}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-[2px] rounded-[4px] border border-dashed ${innerBorder}`}
      />
      <span className="relative z-10 flex items-center gap-1 leading-none">
        <span className="w-1 h-1 rounded-full bg-current opacity-45 shrink-0" aria-hidden="true" />
        <span>{formatted}</span>
        <span className="w-1 h-1 rounded-full bg-current opacity-45 shrink-0" aria-hidden="true" />
      </span>
    </span>
  );
}

/** Mini golden Jail Free pass key SVG (replaces ticket emoji) */
export function JailFreeKeySvg({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
      <circle cx="10" cy="14" r="5.5" fill="#FDE047" stroke="#92400E" strokeWidth="2" />
      <circle cx="10" cy="14" r="2" fill="#FFFDF9" />
      <path d="M15.5 14H25M21 14V18M24 14V17" stroke="#92400E" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

/* ============================================================================
 * 6. BESPOKE ILLUSTRATIONS FOR CHANCE & CAISSE DE COMMUNAUTÉ DRAWN CARDS
 * ========================================================================== */

export function CardEffectIllustrationSvg({
  kind,
  className = 'w-28 h-24',
}: {
  kind: MonopolyCardArtKind;
  className?: string;
}) {
  switch (kind) {
    case 'railroad':
      return <LocomotiveSvg className={className} />;
    case 'utility':
      return <LightBulbSvg className={className} />;
    case 'go_arrow':
      return (
        <svg viewBox="0 0 112 84" className={className} fill="none" aria-hidden="true">
          <rect x="8" y="14" width="96" height="56" rx="12" fill="#EBF7EE" stroke="#86C99E" strokeWidth="2" />
          <path
            d="M86 38H24M24 38L41 24M24 38L41 52"
            stroke="#FF6B57"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="52" y="47" width="44" height="17" rx="8.5" fill="#16A34A" />
          <text
            x="74"
            y="59"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="11"
            fontWeight="800"
            fontFamily="Outfit, sans-serif"
          >
            +$200
          </text>
        </svg>
      );
    case 'money_bag':
      return (
        <svg viewBox="0 0 112 88" className={className} fill="none" aria-hidden="true">
          {/* Floating pastel banknotes behind bag */}
          <rect x="12" y="22" width="32" height="18" rx="4" fill="#DCFCE7" stroke="#15803D" strokeWidth="1.8" transform="rotate(-14 28 31)" />
          <rect x="68" y="20" width="32" height="18" rx="4" fill="#DCFCE7" stroke="#15803D" strokeWidth="1.8" transform="rotate(14 84 29)" />
          {/* Money bag */}
          <path
            d="M44 24L39 14H73L68 24H44Z"
            fill="#FDE68A"
            stroke="#1F242D"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M42 26C30 34 26 48 29 61C31.5 72 42 78 56 78C70 78 80.5 72 83 61C86 48 82 34 70 26H42Z"
            fill="#FEF3C7"
            stroke="#1F242D"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Ribbon tie */}
          <rect x="41" y="22.5" width="30" height="5.5" rx="2.7" fill="#FF6B57" stroke="#1F242D" strokeWidth="1.6" />
          {/* Dollar medallion */}
          <circle cx="56" cy="53" r="14" fill="#16A34A" stroke="#14532D" strokeWidth="2" />
          <text
            x="56"
            y="59"
            textAnchor="middle"
            fill="#FFFDF9"
            fontSize="18"
            fontWeight="900"
            fontFamily="Playfair Display, Georgia, serif"
          >
            $
          </text>
        </svg>
      );
    case 'fine_pay':
      return (
        <svg viewBox="0 0 112 88" className={className} fill="none" aria-hidden="true">
          {/* Receipt / Invoice paper */}
          <path
            d="M28 12H84V74L77 69L70 74L63 69L56 74L49 69L42 74L35 69L28 74V12Z"
            fill="#FFFDF9"
            stroke="#1F242D"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <rect x="37" y="21" width="38" height="6" rx="3" fill="#FFE4DE" />
          <line x1="37" y1="36" x2="75" y2="36" stroke="#CBD5E1" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="37" y1="45" x2="66" y2="45" stroke="#CBD5E1" strokeWidth="2.4" strokeLinecap="round" />
          {/* Coral wax seal / stamp */}
          <circle cx="72" cy="54" r="14" fill="#FF6B57" stroke="#FFFDF9" strokeWidth="2.4" />
          <text
            x="72"
            y="59.5"
            textAnchor="middle"
            fill="#FFFDF9"
            fontSize="16"
            fontWeight="900"
            fontFamily="Outfit, sans-serif"
          >
            -$
          </text>
        </svg>
      );
    case 'repairs':
      return (
        <svg viewBox="0 0 112 88" className={className} fill="none" aria-hidden="true">
          {/* House silhouette */}
          <polygon points="22,42 54,18 86,42" fill="#FF8F7E" stroke="#1F242D" strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="30" y="42" width="48" height="32" rx="3" fill="#FFFDF9" stroke="#1F242D" strokeWidth="2.2" />
          <rect x="47" y="54" width="14" height="20" rx="2" fill="#4ADE80" stroke="#1F242D" strokeWidth="1.8" />
          <rect x="35" y="48" width="8" height="8" rx="1.5" fill="#BAE6FD" stroke="#1F242D" strokeWidth="1.5" />
          {/* Crossed wrench badge */}
          <circle cx="80" cy="60" r="16" fill="#FEF3C7" stroke="#D97706" strokeWidth="2.2" />
          <path
            d="M73 67L84 56M84 56C85.8 54.2 86.2 51.4 84.8 49.6L82.2 52.2L80 50L82.6 47.4C80.8 46 78 46.4 76.2 48.2C74.6 49.8 74.2 52.2 75.2 54.2L70.5 58.9"
            stroke="#92400E"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'jail_bars':
      return (
        <svg viewBox="0 0 112 88" className={className} fill="none" aria-hidden="true">
          <rect x="20" y="10" width="72" height="68" rx="10" fill="#FFD8B8" stroke="#D97706" strokeWidth="2.4" />
          <rect x="28" y="18" width="56" height="52" rx="6" fill="#FFF8F0" stroke="#334155" strokeWidth="2.6" />
          <line x1="42" y1="18" x2="42" y2="70" stroke="#334155" strokeWidth="3.2" />
          <line x1="56" y1="18" x2="56" y2="70" stroke="#334155" strokeWidth="3.2" />
          <line x1="70" y1="18" x2="70" y2="70" stroke="#334155" strokeWidth="3.2" />
          <line x1="28" y1="36" x2="84" y2="36" stroke="#475569" strokeWidth="2.6" />
          <line x1="28" y1="53" x2="84" y2="53" stroke="#475569" strokeWidth="2.6" />
          {/* Heavy padlock */}
          <path d="M51 42V38C51 35.2 53.2 33 56 33C58.8 33 61 35.2 61 38V42" stroke="#1F242D" strokeWidth="2.5" />
          <rect x="47.5" y="41.5" width="17" height="14" rx="3" fill="#FF6B57" stroke="#1F242D" strokeWidth="2" />
          <circle cx="56" cy="48" r="2" fill="#FFFDF9" />
        </svg>
      );
    case 'jail_free_key':
      return (
        <svg viewBox="0 0 112 88" className={className} fill="none" aria-hidden="true">
          {/* Open prison bars background */}
          <rect x="16" y="12" width="46" height="62" rx="8" fill="#EBF7EE" stroke="#16A34A" strokeWidth="2" />
          <line x1="28" y1="12" x2="28" y2="74" stroke="#64748B" strokeWidth="2.6" />
          <line x1="39" y1="12" x2="39" y2="74" stroke="#64748B" strokeWidth="2.6" />
          <line x1="50" y1="12" x2="50" y2="74" stroke="#64748B" strokeWidth="2.6" />
          {/* Large ornate golden key */}
          <circle cx="48" cy="48" r="14" fill="#FDE047" stroke="#92400E" strokeWidth="2.6" />
          <circle cx="48" cy="48" r="5.5" fill="#FFFDF9" stroke="#92400E" strokeWidth="1.8" />
          <path
            d="M61.5 48H96M81 48V59M90 48V56"
            stroke="#B45309"
            strokeWidth="5.2"
            strokeLinecap="round"
          />
          <path
            d="M61.5 48H95M81 48V58M90 48V55"
            stroke="#FDE047"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          {/* Sparkles */}
          <path d="M84 22V30M80 26H88" stroke="#F59E0B" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'detour_back':
      return (
        <svg viewBox="0 0 112 88" className={className} fill="none" aria-hidden="true">
          <rect x="14" y="14" width="84" height="60" rx="12" fill="#FFF7ED" stroke="#FDBA74" strokeWidth="2.2" />
          <path
            d="M78 56H42C31 56 26 48 26 40C26 32 32 26 42 26H74"
            stroke="#EA580C"
            strokeWidth="5.5"
            strokeLinecap="round"
          />
          <path
            d="M62 17L76 26L62 35"
            stroke="#EA580C"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            transform="rotate(180 69 26) translate(32 0)"
          />
          <circle cx="78" cy="56" r="5" fill="#FF6B57" />
        </svg>
      );
    case 'birthday_gift':
      return (
        <svg viewBox="0 0 112 88" className={className} fill="none" aria-hidden="true">
          <rect x="26" y="34" width="60" height="42" rx="6" fill="#FFE4DE" stroke="#1F242D" strokeWidth="2.2" />
          <rect x="22" y="24" width="68" height="13" rx="4" fill="#FF6B57" stroke="#1F242D" strokeWidth="2.2" />
          <rect x="51" y="24" width="10" height="52" fill="#FDE047" stroke="#1F242D" strokeWidth="1.8" />
          {/* Ribbon bow */}
          <path
            d="M56 24C49 12 37 12 37 19C37 23 45 24 56 24ZM56 24C63 12 75 12 75 19C75 23 67 24 56 24Z"
            fill="#FDE047"
            stroke="#1F242D"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'move_advance':
    default:
      return (
        <svg viewBox="0 0 112 88" className={className} fill="none" aria-hidden="true">
          <rect x="12" y="14" width="88" height="60" rx="12" fill="#EFE9FB" stroke="#C4B5FD" strokeWidth="2" />
          {/* Board footsteps / map route */}
          <path
            d="M26 56C40 56 44 32 62 32H84"
            stroke="#7C5CFC"
            strokeWidth="4.8"
            strokeLinecap="round"
            strokeDasharray="8 6"
          />
          <path
            d="M73 22L87 32L73 42"
            stroke="#FF6B57"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="26" cy="56" r="6" fill="#FF6B57" stroke="#FFFDF9" strokeWidth="2" />
        </svg>
      );
  }
}
