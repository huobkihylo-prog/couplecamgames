import { memo } from 'react';
import type { Hez2Card, Hez2Rank, Hez2Suit } from '../../game/hez2Types';

/**
 * Direct photographic Moroccan Ronda / Carta 10×4 sprite sheet URL.
 * Rows (0..3): zrawet, sif, dheb, kbas
 * Cols (0..9): ranks 1..7 -> 0..6, 10 -> 7, 11 -> 8, 12 -> 9
 */
export const CARTA_SHEET_URL = 'https://i.postimg.cc/wBRZTr00/carta-sheet.jpg';

export const CARTA_PAPER_BG = '#F4F1EA';

// Tight inner-paper [x%, y%, w%, h%] crop box strictly inside each card's white paper border
export const CARD_RECTS: Record<Hez2Suit, Record<Hez2Rank, [number, number, number, number]>> = {
  zrawet: {
    1: [1.9, 1.7, 7.5, 21.4],
    2: [11.1, 1.8, 7.6, 21.4],
    3: [20.5, 2.0, 7.6, 21.4],
    4: [30.0, 2.3, 7.6, 21.4],
    5: [39.4, 2.3, 7.7, 21.4],
    6: [48.9, 2.5, 7.7, 21.4],
    7: [58.7, 2.7, 7.7, 21.4],
    10: [68.6, 3.0, 7.8, 21.4],
    11: [78.4, 3.2, 7.8, 21.4],
    12: [88.3, 3.4, 7.8, 21.4],
  },
  sif: {
    1: [1.6, 25.1, 7.6, 21.5],
    2: [10.9, 25.3, 7.6, 21.5],
    3: [20.4, 25.7, 7.6, 21.5],
    4: [30.0, 26.1, 7.7, 21.5],
    5: [39.6, 26.2, 7.7, 21.5],
    6: [49.2, 26.5, 7.7, 21.5],
    7: [58.9, 26.8, 7.7, 21.5],
    10: [68.8, 27.2, 7.8, 21.5],
    11: [78.7, 27.5, 7.8, 21.5],
    12: [88.7, 27.7, 7.8, 21.5],
  },
  dheb: {
    1: [1.4, 49.3, 7.7, 21.7],
    2: [11.0, 49.4, 7.8, 21.7],
    3: [20.7, 49.7, 7.8, 21.7],
    4: [30.7, 49.9, 7.8, 21.7],
    5: [40.5, 50.2, 7.8, 21.7],
    6: [49.9, 50.4, 7.8, 21.7],
    7: [59.4, 50.6, 7.9, 21.7],
    10: [69.4, 50.8, 7.9, 21.7],
    11: [79.2, 51.0, 7.9, 21.7],
    12: [89.3, 51.2, 8.0, 21.7],
  },
  kbas: {
    1: [1.3, 73.5, 7.8, 22.0],
    2: [10.9, 73.7, 7.9, 22.0],
    3: [20.8, 74.0, 7.9, 22.0],
    4: [30.9, 74.3, 7.9, 22.0],
    5: [40.8, 74.5, 7.9, 22.0],
    6: [50.7, 74.7, 7.9, 22.0],
    7: [60.5, 74.9, 7.9, 22.0],
    10: [70.5, 75.2, 8.0, 22.0],
    11: [80.4, 75.4, 8.0, 22.0],
    12: [90.4, 75.6, 8.0, 22.0],
  },
};

function getCartaRectBackgroundStyle(suit: Hez2Suit, rank: Hez2Rank) {
  const [x, y, w, h] = CARD_RECTS[suit][rank];
  const bgWidth = (100 / w) * 100;
  const bgHeight = (100 / h) * 100;
  const bgPosX = (x / (100 - w)) * 100;
  const bgPosY = (y / (100 - h)) * 100;

  return {
    backgroundColor: CARTA_PAPER_BG,
    backgroundImage: `url('${CARTA_SHEET_URL}')`,
    backgroundSize: `${bgWidth.toFixed(4)}% ${bgHeight.toFixed(4)}%`,
    backgroundPosition: `${bgPosX.toFixed(4)}% ${bgPosY.toFixed(4)}%`,
    backgroundRepeat: 'no-repeat' as const,
  };
}

export const HEZ2_SUIT_PALETTE: Record<
  Hez2Suit,
  {
    primary: string;
    secondary: string;
    deep: string;
    softBg: string;
    softBorder: string;
    ink: string;
    pintaBreaks: number;
  }
> = {
  dheb: {
    primary: '#E5BA2B',
    secondary: '#F6DC74',
    deep: '#B68A12',
    softBg: '#FBF5DC',
    softBorder: '#E5BA2B',
    ink: '#7D5B07',
    pintaBreaks: 0,
  },
  kbas: {
    primary: '#D63327',
    secondary: '#E5BA2B',
    deep: '#A82219',
    softBg: '#FDECE8',
    softBorder: '#E89B92',
    ink: '#9E2219',
    pintaBreaks: 1,
  },
  sif: {
    primary: '#2678B2',
    secondary: '#52A2D9',
    deep: '#1A537E',
    softBg: '#E8F3FC',
    softBorder: '#97C5E8',
    ink: '#1A537E',
    pintaBreaks: 2,
  },
  zrawet: {
    primary: '#D63327',
    secondary: '#2678B2',
    deep: '#7D2218',
    softBg: '#F7EFE6',
    softBorder: '#D9A77A',
    ink: '#7A251B',
    pintaBreaks: 3,
  },
};

let sheetPreloaded = false;

/** Preloads the real photographic Moroccan Carta sheet once so every card appears immediately. */
export function preloadCartaSpriteSheet(): void {
  if (sheetPreloaded || typeof window === 'undefined') return;
  sheetPreloaded = true;
  const img = new Image();
  img.decoding = 'async';
  img.src = CARTA_SHEET_URL;
}

// ============================================================================
// COMPACT SPECIAL POWER INDICATOR PILL (7 = +2, 6 = +1, 2 = Skip, 11 = Wish)
// ============================================================================

function SpecialPowerPillOverlay({ rank }: { rank: Hez2Rank }) {
  if (rank === 7) {
    return (
      <span className="pointer-events-none absolute top-1 right-1 z-20 px-1.5 py-[1px] rounded-full bg-gradient-to-b from-[#FF7B69] to-[#D63327] border border-white/95 text-[9px] sm:text-[10px] font-black leading-tight text-white shadow-[0_2px_5px_rgba(160,30,20,0.48)]">
        +2
      </span>
    );
  }
  if (rank === 6) {
    return (
      <span className="pointer-events-none absolute top-1 right-1 z-20 px-1.5 py-[1px] rounded-full bg-gradient-to-b from-[#F5CF58] to-[#D49B1A] border border-white/95 text-[9px] sm:text-[10px] font-black leading-tight text-[#1F242D] shadow-[0_2px_5px_rgba(150,105,12,0.42)]">
        +1
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span className="pointer-events-none absolute top-1 right-1 z-20 w-[18px] h-[18px] sm:w-[20px] sm:h-[20px] rounded-full bg-gradient-to-b from-[#4E9FD4] to-[#2678B2] border border-white/95 flex items-center justify-center shadow-[0_2px_5px_rgba(24,80,140,0.42)]">
        <svg viewBox="0 0 12 12" className="w-2.5 h-2.5" fill="none" aria-hidden="true">
          <circle cx="6" cy="6" r="4" stroke="#FFFFFF" strokeWidth="1.6" />
          <line x1="3.2" y1="8.8" x2="8.8" y2="3.2" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </span>
    );
  }
  if (rank === 11) {
    return (
      <span className="pointer-events-none absolute top-1 right-1 z-20 w-[18px] h-[18px] sm:w-[20px] sm:h-[20px] rounded-full bg-gradient-to-b from-[#74C490] to-[#499B67] border border-white/95 flex items-center justify-center shadow-[0_2px_5px_rgba(30,115,65,0.42)]">
        <svg viewBox="0 0 12 12" className="w-2.5 h-2.5" fill="none" aria-hidden="true">
          <path
            d="M6 1.6 L7.3 4.4 L10.3 4.8 L8.1 6.8 L8.7 9.8 L6 8.3 L3.3 9.8 L3.9 6.8 L1.7 4.8 L4.7 4.4 Z"
            fill="#FFFFFF"
          />
        </svg>
      </span>
    );
  }
  return null;
}

// ============================================================================
// LUXURY MOROCCAN 8-POINT STAR LATTICE CARD BACK (Face-Down Cards)
// ============================================================================

function MoroccanCardBackSvg() {
  return (
    <svg viewBox="0 0 100 162" className="w-full h-full block select-none" fill="none" aria-hidden="true">
      <rect width="100" height="162" fill="#FAF7F2" />
      <rect x="4" y="4" width="92" height="154" rx="6" fill="#4B8996" />
      <rect x="7.5" y="7.5" width="85" height="147" rx="4.5" fill="none" stroke="#D6A946" strokeWidth="1.4" />
      <rect
        x="10.5"
        y="10.5"
        width="79"
        height="141"
        rx="3"
        fill="none"
        stroke="#F2D788"
        strokeWidth="0.65"
        strokeDasharray="2.5 2"
      />
      <path
        d="M15 20 L19.5 15.5 L24 20 L19.5 24.5 Z M76 20 L80.5 15.5 L85 20 L80.5 24.5 Z M15 142 L19.5 137.5 L24 142 L19.5 146.5 Z M76 142 L80.5 137.5 L85 142 L80.5 146.5 Z"
        fill="#D6A946"
      />
      <g stroke="#7CB3BF" strokeWidth="0.75" opacity="0.58">
        <path d="M12 46 L50 14 L88 46 L50 81 Z" />
        <path d="M12 116 L50 81 L88 116 L50 148 Z" />
        <line x1="18" y1="81" x2="82" y2="81" />
        <line x1="50" y1="22" x2="50" y2="140" />
      </g>
      <circle cx="50" cy="81" r="23" fill="#356A76" stroke="#D6A946" strokeWidth="1.6" />
      <circle cx="50" cy="81" r="19" fill="none" stroke="#F4D784" strokeWidth="0.7" strokeDasharray="2 2" />
      <g transform="translate(50, 81)">
        <rect x="-12.5" y="-12.5" width="25" height="25" rx="1.5" fill="#D6A946" stroke="#FAF7F2" strokeWidth="0.95" />
        <rect
          x="-12.5"
          y="-12.5"
          width="25"
          height="25"
          rx="1.5"
          transform="rotate(45)"
          fill="#D6A946"
          stroke="#FAF7F2"
          strokeWidth="0.95"
        />
        <circle cx="0" cy="0" r="7" fill="#4B8996" stroke="#FAF7F2" strokeWidth="1.15" />
        <circle cx="0" cy="0" r="2.8" fill="#FCE69D" />
      </g>
      <path d="M50 26 L52.8 31.5 L58.3 34.2 L52.8 37 L50 42.5 L47.2 37 L41.7 34.2 L47.2 31.5 Z" fill="#F0CF74" />
      <path d="M50 119.5 L52.8 125 L58.3 127.7 L52.8 130.5 L50 136 L47.2 130.5 L41.7 127.7 L47.2 125 Z" fill="#F0CF74" />
    </svg>
  );
}

// ============================================================================
// REAL PHOTOGRAPHIC ACE (`col = 0`, `row = 0..3`) CIRCULAR SUIT BADGE
// Used by the `11` Wish Suit Picker, Active Suit Pill, and Rules modal
// ============================================================================

export const SuitAceBadge = memo(function SuitAceBadge({
  suit,
  className = 'w-6 h-6',
}: {
  suit: Hez2Suit;
  className?: string;
}) {
  const pal = HEZ2_SUIT_PALETTE[suit];
  const aceCropStyle = getCartaRectBackgroundStyle(suit, 1);

  return (
    <span
      data-testid={`hez2-suit-ace-${suit}`}
      data-sprite-mode="real-photo-ace"
      style={{ borderColor: pal.softBorder, backgroundColor: CARTA_PAPER_BG }}
      className={`relative inline-flex items-center justify-center rounded-full overflow-hidden border-[1.5px] shadow-[inset_0_1px_2px_rgba(255,255,255,0.85),0_2px_5px_rgba(35,28,20,0.22)] shrink-0 ${className}`}
    >
      <span className="w-[82%] aspect-[100/162] overflow-hidden flex items-center justify-center shrink-0 bg-[#F4F1EA]">
        <span
          aria-hidden="true"
          className="block w-full h-full scale-[1.18]"
          style={aceCropStyle}
        />
      </span>
    </span>
  );
});

// ============================================================================
// MAIN 40-CARD PHOTOGRAPHIC MOROCCAN RONDA CARD COMPONENT
// ============================================================================

export interface CartaCardProps {
  card?: Hez2Card;
  faceDown?: boolean;
  className?: string;
  showPowerBadge?: boolean;
}

/**
 * Real photographic Moroccan Ronda / Carta playing card sliced directly from
 * the 10×4 `CARTA_SHEET_URL` photo grid. Face-down cards display the Moroccan
 * geometric star-lattice card back.
 */
export const CartaCard = memo(function CartaCard({
  card,
  faceDown = false,
  className = 'w-[74px]',
  showPowerBadge = true,
}: CartaCardProps) {
  if (faceDown || !card) {
    return (
      <div
        data-carta-render="back"
        className={`relative overflow-hidden rounded-[9px] aspect-[100/162] bg-[#F4F1EA] border border-[#E2DDD2] shadow-[0_6px_14px_rgba(30,24,18,0.28)] select-none ${className}`}
      >
        <MoroccanCardBackSvg />
      </div>
    );
  }

  const cropStyle = getCartaRectBackgroundStyle(card.suit, card.rank);

  return (
    <div
      data-carta-render="real-photo-sheet"
      data-carta-id={card.id}
      className={`relative overflow-hidden rounded-[9px] aspect-[100/162] bg-[#F4F1EA] p-[2.5px] border border-[#E2DDD2] shadow-[0_6px_14px_rgba(30,24,18,0.28)] select-none ${className}`}
    >
      <div
        aria-hidden="true"
        className="w-full h-full rounded-[6px] overflow-hidden bg-[#F4F1EA]"
        style={{
          ...cropStyle,
          boxShadow: 'inset 0 0 2px 1.5px #F4F1EA',
        }}
      />

      {/* Compact special-card power pill (+2, +1, Skip, Wish) */}
      {showPowerBadge && <SpecialPowerPillOverlay rank={card.rank} />}
    </div>
  );
});

// ============================================================================
// LOBBY PREVIEW CARD (Uses Real Photographic Sliced Moroccan Ronda Cards)
// ============================================================================

const LOBBY_CARD_7_DHEB: Hez2Card = { id: 'dheb-7', suit: 'dheb', rank: 7 };
const LOBBY_CARD_11_SIF: Hez2Card = { id: 'sif-11', suit: 'sif', rank: 11 };

export function Hez2LobbyCardSvg({ className = 'w-full h-36' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`relative overflow-hidden bg-[#FAF7F2] p-2.5 flex items-center justify-center select-none ${className}`}
    >
      {/* Warm Honey-Oak 3D Card Table Frame */}
      <div className="relative w-full h-full min-h-[124px] rounded-[18px] p-2 bg-gradient-to-b from-[#C58A56] via-[#B57845] to-[#8B552B] border border-[#7A4922] shadow-[inset_0_1px_1px_rgba(255,240,214,0.5),0_4px_10px_rgba(35,24,14,0.2)] flex items-center justify-center">
        {/* Slate-Teal Felt Surface */}
        <div
          className="relative w-full h-full rounded-[12px] border border-[#2D5A64] overflow-hidden flex items-center justify-center"
          style={{
            background: 'radial-gradient(ellipse at 50% 45%, #5D929D 0%, #4A7E8A 62%, #376570 100%)',
          }}
        >
          <div className="pointer-events-none absolute inset-1.5 rounded-[9px] border border-dashed border-[#E8C772]/45" />

          {/* Fanned Real Photographic Cards + Card Back */}
          <div className="relative flex items-center justify-center pt-1">
            <div className="-rotate-[14deg] translate-y-1.5 -mr-4">
              <CartaCard faceDown className="w-[46px]" />
            </div>
            <div className="-rotate-[3deg] z-10 -translate-y-0.5">
              <CartaCard card={LOBBY_CARD_7_DHEB} showPowerBadge={false} className="w-[50px]" />
            </div>
            <div className="rotate-[13deg] translate-y-1.5 -ml-4 z-20">
              <CartaCard card={LOBBY_CARD_11_SIF} showPowerBadge={false} className="w-[48px]" />
            </div>

            {/* Glossy Coral "+2" Attack Pill */}
            <span className="absolute -right-2.5 bottom-1 z-30 px-2.5 py-0.5 rounded-full bg-gradient-to-b from-[#FF7B69] to-[#E54B37] border-2 border-[#FFFDF8] text-[11px] font-black text-white shadow-[0_3px_0_#A82219,0_5px_10px_rgba(30,20,12,0.35)]">
              +2
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
