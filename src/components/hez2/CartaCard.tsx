import { memo, useEffect, useState } from 'react';
import type { Hez2Card, Hez2Rank, Hez2Suit } from '../../game/hez2Types';
import {
  CARTA_SPRITE_URL,
  getCartaAceCropSprite,
  getCartaCardSprite,
} from '../../game/hez2Sprite';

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
    primary: '#D99B26',
    secondary: '#F5D576',
    deep: '#9A5B0B',
    softBg: '#FEF7DF',
    softBorder: '#EFC963',
    ink: '#8C4D08',
    pintaBreaks: 0, // Traditional Ronda: Oros / Dheb = continuous border
  },
  kbas: {
    primary: '#C4322B',
    secondary: '#E8B931',
    deep: '#8B1E19',
    softBg: '#FDECE8',
    softBorder: '#F3B4A8',
    ink: '#9E231D',
    pintaBreaks: 1, // Copas / Kbas = 1 break
  },
  sif: {
    primary: '#1D4E9E',
    secondary: '#7DB2F0',
    deep: '#12326B',
    softBg: '#EAF2FF',
    softBorder: '#B4D0FA',
    ink: '#173E82',
    pintaBreaks: 2, // Espadas / Sif = 2 breaks
  },
  zrawet: {
    primary: '#1F6E43',
    secondary: '#B85A24',
    deep: '#154B2E',
    softBg: '#E7F6EE',
    softBorder: '#ABDCC1',
    ink: '#185434',
    pintaBreaks: 3, // Bastos / Zrawet = 3 breaks
  },
};

// ============================================================================
// SINGLETON SPRITE SHEET PRELOADER (`/carta-sheet.webp`)
// Preloads once on mount so all 40 cards & Ace suit badges render with zero
// flicker on mobile 4G/5G, and falls back cleanly if the asset is missing.
// ============================================================================

type SpriteLoadState = 'idle' | 'loading' | 'loaded' | 'error';

let spriteLoadState: SpriteLoadState = 'idle';
const spriteListeners = new Set<(state: SpriteLoadState) => void>();

function notifySpriteListeners(next: SpriteLoadState): void {
  spriteLoadState = next;
  spriteListeners.forEach((cb) => cb(next));
}

export function preloadCartaSpriteSheet(): void {
  if (typeof window === 'undefined') return;
  if (spriteLoadState !== 'idle') return;

  spriteLoadState = 'loading';
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      notifySpriteListeners('loaded');
    } else {
      notifySpriteListeners('error');
    }
  };
  img.onerror = () => {
    notifySpriteListeners('error');
  };
  img.src = CARTA_SPRITE_URL;
}

export function useCartaSpriteReady(): boolean {
  const [status, setStatus] = useState<SpriteLoadState>(() => spriteLoadState);

  useEffect(() => {
    preloadCartaSpriteSheet();
    setStatus(spriteLoadState);

    const listener = (next: SpriteLoadState) => setStatus(next);
    spriteListeners.add(listener);
    return () => {
      spriteListeners.delete(listener);
    };
  }, []);

  return status === 'loaded';
}

// ============================================================================
// VINTAGE MOROCCAN CARTA SVG SUIT GLYPHS (Fallback & Lobby Card Artwork)
// ============================================================================

export function SuitGlyphSvg({
  suit,
  className = 'w-5 h-5',
}: {
  suit: Hez2Suit;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <SuitGlyphPaths suit={suit} />
    </svg>
  );
}

function SuitGlyphPaths({ suit }: { suit: Hez2Suit }) {
  if (suit === 'dheb') {
    // Dheb (Coins / Oros): vintage embossed Moroccan gold sun-coin
    return (
      <g>
        <circle cx="12" cy="12" r="9.6" fill="#D99B26" stroke="#8C4D08" strokeWidth="1.4" />
        <circle cx="12" cy="12" r="7.4" fill="#FCE597" stroke="#C07C14" strokeWidth="0.95" />
        <path
          d="M12 5.2 L13.4 9.2 L17.4 8.0 L15.1 11.4 L18.8 12 L15.1 12.6 L17.4 16.0 L13.4 14.8 L12 18.8 L10.6 14.8 L6.6 16.0 L8.9 12.6 L5.2 12 L8.9 11.4 L6.6 8.0 L10.6 9.2 Z"
          fill="#C4322B"
          opacity="0.88"
        />
        <circle cx="12" cy="12" r="2.6" fill="#FFF8DC" stroke="#8C4D08" strokeWidth="0.85" />
      </g>
    );
  }

  if (suit === 'kbas') {
    // Kbas (Cups / Copas): vintage crimson & gold Moroccan ceremonial chalice
    return (
      <g>
        <path
          d="M6.0 4.6 H18.0 L16.7 10.7 C16.3 13.2 14.4 14.9 12 14.9 C9.6 14.9 7.7 13.2 7.3 10.7 Z"
          fill="#C4322B"
          stroke="#7D1814"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        <path d="M5.2 4.6 H18.8" stroke="#E5B23A" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M8.6 7.8 H15.4" stroke="#F8D878" strokeWidth="1.3" strokeLinecap="round" />
        <rect x="10.4" y="14.7" width="3.2" height="3.8" rx="0.9" fill="#E5B23A" stroke="#7D1814" strokeWidth="0.9" />
        <path
          d="M7.3 19.7 C8.3 18.1 15.7 18.1 16.7 19.7 Z"
          fill="#C4322B"
          stroke="#7D1814"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </g>
    );
  }

  if (suit === 'sif') {
    // Sif (Swords / Espadas): vintage royal-cobalt Moorish blade with gilded hilt
    return (
      <g>
        <path
          d="M12.5 2.2 C15.2 6.1 15.6 11.4 13.5 15.6 L10.5 15.6 C11.7 11.8 11.4 7.4 10.2 4.3 Z"
          fill="#1D4E9E"
          stroke="#12326B"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path d="M12.6 5.0 C13.7 8.4 13.7 11.6 12.6 14.5" stroke="#CFE3FF" strokeWidth="1.15" strokeLinecap="round" />
        <path
          d="M7.2 15.4 Q12 14.0 16.8 15.4 Q12 17.3 7.2 15.4 Z"
          fill="#E5B23A"
          stroke="#8C4D08"
          strokeWidth="1"
        />
        <rect x="10.9" y="16.4" width="2.2" height="4.1" rx="0.8" fill="#C4322B" stroke="#7D1814" strokeWidth="0.6" />
        <circle cx="12" cy="21.1" r="1.5" fill="#E5B23A" stroke="#8C4D08" strokeWidth="0.8" />
      </g>
    );
  }

  // Zrawet (Clubs / Bastos): vintage carved wood & crimson-banded ceremonial cudgel with emerald leaves
  return (
    <g>
      <path
        d="M10.4 3.4 C10.6 2.5 13.4 2.5 13.6 3.4 L14.9 19.2 C15.0 20.5 13.6 21.4 12 21.4 C10.4 21.4 9.0 20.5 9.1 19.2 Z"
        fill="#B85A24"
        stroke="#6E3012"
        strokeWidth="1.2"
      />
      <path d="M9.6 8.2 H14.4 M9.4 12.6 H14.6 M9.3 17 H14.7" stroke="#E5B23A" strokeWidth="1.55" strokeLinecap="round" />
      <path d="M9.5 9.8 C6.8 9.5 5.6 7.5 6.9 6.2 C8.5 6.4 9.5 7.9 9.8 9.3 Z" fill="#1F6E43" stroke="#154B2E" strokeWidth="0.85" />
      <path d="M14.5 13.9 C17.2 13.6 18.4 11.6 17.1 10.3 C15.5 10.6 14.5 12.0 14.2 13.5 Z" fill="#1F6E43" stroke="#154B2E" strokeWidth="0.85" />
      <circle cx="12" cy="4.2" r="1.55" fill="#C4322B" stroke="#7D1814" strokeWidth="0.7" />
    </g>
  );
}

// ============================================================================
// VINTAGE MOROCCAN SUIT ICON (Circular Zoomed Crop of Ace `1` from Sprite Sheet)
// Used in the `11` Wish Suit Picker modal, Active Suit Pill, and Rules modal.
// ============================================================================

export const SuitAceBadge = memo(function SuitAceBadge({
  suit,
  className = 'w-6 h-6',
}: {
  suit: Hez2Suit;
  className?: string;
}) {
  const spriteReady = useCartaSpriteReady();
  const pal = HEZ2_SUIT_PALETTE[suit];
  const aceCrop = getCartaAceCropSprite(suit);

  return (
    <span
      data-testid={`hez2-suit-ace-${suit}`}
      data-sprite-mode={spriteReady ? 'sheet' : 'fallback'}
      style={{ borderColor: pal.softBorder, backgroundColor: '#FAF6EC' }}
      className={`relative inline-flex items-center justify-center rounded-full overflow-hidden border-[1.5px] shadow-[inset_0_1px_2px_rgba(255,255,255,0.85),0_2px_5px_rgba(35,28,20,0.22)] shrink-0 ${className}`}
    >
      {spriteReady ? (
        <span
          aria-hidden="true"
          className="absolute inset-0 bg-no-repeat"
          style={{
            backgroundImage: `url('${CARTA_SPRITE_URL}')`,
            backgroundSize: aceCrop.backgroundSize,
            backgroundPosition: aceCrop.backgroundPosition,
          }}
        />
      ) : (
        <span
          className="w-full h-full flex items-center justify-center p-[12%]"
          style={{ backgroundColor: pal.softBg }}
        >
          <SuitGlyphSvg suit={suit} className="w-full h-full" />
        </span>
      )}
    </span>
  );
});

// ============================================================================
// VINTAGE MOROCCAN RONDA FALLBACK SVG ARTWORK (Used only if /carta-sheet.webp
// is unavailable — never shows a broken image box)
// ============================================================================

const PIP_POSITIONS: Record<1 | 2 | 3 | 4 | 5 | 6 | 7, readonly [number, number, boolean?][]> = {
  1: [[50, 81]],
  2: [
    [50, 48],
    [50, 114, true],
  ],
  3: [
    [50, 44],
    [50, 81],
    [50, 118, true],
  ],
  4: [
    [35, 48],
    [65, 48],
    [35, 114, true],
    [65, 114, true],
  ],
  5: [
    [34, 46],
    [66, 46],
    [50, 81],
    [34, 116, true],
    [66, 116, true],
  ],
  6: [
    [34, 44],
    [66, 44],
    [34, 81],
    [66, 81],
    [34, 118, true],
    [66, 118, true],
  ],
  7: [
    [34, 42],
    [66, 42],
    [50, 62],
    [34, 83],
    [66, 83],
    [34, 120, true],
    [66, 120, true],
  ],
};

/** Authentic Spanish/Moroccan "La Pinta" top & bottom border breaks identifying suit */
function VintagePintaFrame({ suit }: { suit: Hez2Suit }) {
  const pal = HEZ2_SUIT_PALETTE[suit];
  const breaks = pal.pintaBreaks;

  // Render horizontal bar segmented by `breaks` clean gaps at top (y=10) & bottom (y=152.5)
  const renderBar = (y: number) => {
    if (breaks === 0) {
      return <line x1="12" y1={y} x2="88" y2={y} stroke={pal.primary} strokeWidth="2.2" strokeLinecap="round" />;
    }
    if (breaks === 1) {
      return (
        <>
          <line x1="12" y1={y} x2="43" y2={y} stroke={pal.primary} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="57" y1={y} x2="88" y2={y} stroke={pal.primary} strokeWidth="2.2" strokeLinecap="round" />
        </>
      );
    }
    if (breaks === 2) {
      return (
        <>
          <line x1="12" y1={y} x2="32" y2={y} stroke={pal.primary} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="42" y1={y} x2="58" y2={y} stroke={pal.primary} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="68" y1={y} x2="88" y2={y} stroke={pal.primary} strokeWidth="2.2" strokeLinecap="round" />
        </>
      );
    }
    return (
      <>
        <line x1="12" y1={y} x2="26" y2={y} stroke={pal.primary} strokeWidth="2.2" strokeLinecap="round" />
        <line x1="34" y1={y} x2="46" y2={y} stroke={pal.primary} strokeWidth="2.2" strokeLinecap="round" />
        <line x1="54" y1={y} x2="66" y2={y} stroke={pal.primary} strokeWidth="2.2" strokeLinecap="round" />
        <line x1="74" y1={y} x2="88" y2={y} stroke={pal.primary} strokeWidth="2.2" strokeLinecap="round" />
      </>
    );
  };

  return (
    <g>
      <rect x="6" y="6" width="88" height="150.5" rx="5" fill="#FDF8EC" stroke="#DFD2B6" strokeWidth="1" />
      <line x1="9" y1="13" x2="9" y2="149.5" stroke={pal.primary} strokeWidth="1.5" opacity="0.82" />
      <line x1="91" y1="13" x2="91" y2="149.5" stroke={pal.primary} strokeWidth="1.5" opacity="0.82" />
      {renderBar(10)}
      {renderBar(152.5)}
    </g>
  );
}

function VintageCourtArtwork({ rank, suit }: { rank: 10 | 11 | 12; suit: Hez2Suit }) {
  const pal = HEZ2_SUIT_PALETTE[suit];

  return (
    <g>
      {/* Moorish vintage frame */}
      <path
        d="M21 134 V54 C21 36 34 28 50 28 C66 28 79 36 79 54 V134 Z"
        fill={pal.softBg}
        stroke={pal.primary}
        strokeWidth="1.8"
      />
      <path
        d="M25 130 V56 C25 41 36 33 50 33 C64 33 75 41 75 56 V130 Z"
        fill="none"
        stroke="#D99B26"
        strokeWidth="1"
        strokeDasharray="2.5 2"
      />

      {rank === 10 && (
        // 10 (Sota): Vintage royal page with crimson/gold tunic & suit crest
        <g>
          <path d="M38 52 L43 42 L50 48 L57 42 L62 52 Z" fill="#D99B26" stroke="#8C4D08" strokeWidth="1.2" strokeLinejoin="round" />
          <circle cx="50" cy="62" r="8" fill="#FBE3CA" stroke={pal.deep} strokeWidth="1.2" />
          <path d="M35 112 C36 86 41 75 50 75 C59 75 64 86 65 112 Z" fill={pal.primary} stroke={pal.deep} strokeWidth="1.3" />
          <path d="M50 76 L59 93 L50 110 L41 93 Z" fill="#FFFDF7" stroke="#D99B26" strokeWidth="1.15" />
          <g transform="translate(41, 84) scale(0.75)">
            <SuitGlyphPaths suit={suit} />
          </g>
        </g>
      )}

      {rank === 11 && (
        // 11 (Caballo / Awd — Wish / Change Suit): Vintage Moroccan steed & golden medallion
        <g>
          <circle cx="50" cy="64" r="20" fill="#FFFDF7" stroke="#D99B26" strokeWidth="1.5" />
          <path
            d="M38 82 C38 71 42 62 46 55 L44 47 L49 49 L54 45 L56 52 C61 54 64 60 62 66 C59 67 56 65 54 67 C56 72 60 78 62 84 L55 85 L52 76 L47 77 L45 85 Z"
            fill={pal.primary}
            stroke={pal.deep}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <circle cx="53.5" cy="56.5" r="1.3" fill="#FFFDF7" />
          <path d="M47 61 L56 64" stroke="#E5B23A" strokeWidth="1.5" strokeLinecap="round" />
          <g transform="translate(38.5, 92) scale(0.95)">
            <SuitGlyphPaths suit={suit} />
          </g>
        </g>
      )}

      {rank === 12 && (
        // 12 (Rey / Riy): Sovereign 5-point crown & crimson/gold mantle
        <g>
          <path
            d="M33 58 L36 42 L44 50 L50 38 L56 50 L64 42 L67 58 Z"
            fill="#E5B23A"
            stroke="#8C4D08"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <circle cx="50" cy="38" r="2.2" fill="#C4322B" />
          <rect x="34" y="58" width="32" height="4.5" rx="2" fill={pal.primary} stroke={pal.deep} strokeWidth="1" />
          <path
            d="M31 118 C33 88 40 72 50 72 C60 72 67 88 69 118 Z"
            fill={pal.deep}
            stroke="#E5B23A"
            strokeWidth="1.3"
          />
          <path d="M50 72 V118" stroke="#E5B23A" strokeWidth="1.6" />
          <circle cx="50" cy="95" r="13.5" fill="#FFFDF7" stroke="#E5B23A" strokeWidth="1.4" />
          <g transform="translate(40, 85) scale(0.84)">
            <SuitGlyphPaths suit={suit} />
          </g>
        </g>
      )}
    </g>
  );
}

/** Crisp tactile corner power pill overlaid cleanly on special cards (7, 6, 2, 11) */
function SpecialPowerPillOverlay({ rank }: { rank: Hez2Rank }) {
  if (rank === 7) {
    return (
      <span className="pointer-events-none absolute top-1 right-1 z-20 px-1.5 py-[1px] rounded-full bg-gradient-to-b from-[#FF7B69] to-[#E04532] border border-white/90 text-[9px] sm:text-[10px] font-black leading-tight text-white shadow-[0_2px_5px_rgba(180,35,25,0.45)]">
        +2
      </span>
    );
  }
  if (rank === 6) {
    return (
      <span className="pointer-events-none absolute top-1 right-1 z-20 px-1.5 py-[1px] rounded-full bg-gradient-to-b from-[#F5CF58] to-[#D49B1A] border border-white/90 text-[9px] sm:text-[10px] font-black leading-tight text-[#1F242D] shadow-[0_2px_5px_rgba(160,110,15,0.4)]">
        +1
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span className="pointer-events-none absolute top-1 right-1 z-20 w-[18px] h-[18px] sm:w-[20px] sm:h-[20px] rounded-full bg-gradient-to-b from-[#67B2F0] to-[#3B82C9] border border-white/90 flex items-center justify-center shadow-[0_2px_5px_rgba(30,90,170,0.4)]">
        <svg viewBox="0 0 12 12" className="w-2.5 h-2.5" fill="none" aria-hidden="true">
          <circle cx="6" cy="6" r="4" stroke="#FFFFFF" strokeWidth="1.6" />
          <line x1="3.2" y1="8.8" x2="8.8" y2="3.2" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </span>
    );
  }
  if (rank === 11) {
    return (
      <span className="pointer-events-none absolute top-1 right-1 z-20 w-[18px] h-[18px] sm:w-[20px] sm:h-[20px] rounded-full bg-gradient-to-b from-[#74C490] to-[#499B67] border border-white/90 flex items-center justify-center shadow-[0_2px_5px_rgba(35,120,70,0.4)]">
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

/** Luxury Moroccan 8-point star lattice card back (cream #FAF7F2, brushed-gold #D6A946, slate-teal #4B8996) */
function MoroccanCardBackSvg() {
  return (
    <svg viewBox="0 0 100 162.5" className="w-full h-full block select-none" fill="none" aria-hidden="true">
      {/* Cream outer inner-card field */}
      <rect width="100" height="162.5" fill="#FAF7F2" />
      {/* Plush slate-teal Moroccan zellige panel */}
      <rect x="4" y="4" width="92" height="154.5" rx="6" fill="#4B8996" />
      <rect
        x="7.5"
        y="7.5"
        width="85"
        height="147.5"
        rx="4.5"
        fill="none"
        stroke="#D6A946"
        strokeWidth="1.4"
      />
      <rect
        x="10.5"
        y="10.5"
        width="79"
        height="141.5"
        rx="3"
        fill="none"
        stroke="#F2D788"
        strokeWidth="0.65"
        strokeDasharray="2.5 2"
      />

      {/* Corner gold geometric diamonds */}
      <path
        d="M15 20 L19.5 15.5 L24 20 L19.5 24.5 Z M76 20 L80.5 15.5 L85 20 L80.5 24.5 Z M15 142.5 L19.5 138 L24 142.5 L19.5 147 Z M76 142.5 L80.5 138 L85 142.5 L80.5 147 Z"
        fill="#D6A946"
      />

      {/* Moroccan star lattice geometry */}
      <g stroke="#7CB3BF" strokeWidth="0.75" opacity="0.58">
        <path d="M12 46 L50 14 L88 46 L50 81.25 Z" />
        <path d="M12 116.5 L50 81.25 L88 116.5 L50 148.5 Z" />
        <line x1="18" y1="81.25" x2="82" y2="81.25" />
        <line x1="50" y1="22" x2="50" y2="140.5" />
      </g>

      {/* Center 8-Point Brushed Gold Star Medallion */}
      <circle cx="50" cy="81.25" r="23" fill="#356A76" stroke="#D6A946" strokeWidth="1.6" />
      <circle cx="50" cy="81.25" r="19" fill="none" stroke="#F4D784" strokeWidth="0.7" strokeDasharray="2 2" />
      <g transform="translate(50, 81.25)">
        <rect
          x="-12.5"
          y="-12.5"
          width="25"
          height="25"
          rx="1.5"
          fill="#D6A946"
          stroke="#FAF7F2"
          strokeWidth="0.95"
        />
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

      {/* Top & bottom 4-point star flourishes */}
      <path d="M50 26 L52.8 31.5 L58.3 34.2 L52.8 37 L50 42.5 L47.2 37 L41.7 34.2 L47.2 31.5 Z" fill="#F0CF74" />
      <path d="M50 120 L52.8 125.5 L58.3 128.2 L52.8 131 L50 136.5 L47.2 131 L41.7 128.2 L47.2 125.5 Z" fill="#F0CF74" />
    </svg>
  );
}

function VintageCartaFallbackSvg({ card }: { card: Hez2Card }) {
  const pal = HEZ2_SUIT_PALETTE[card.suit];
  const isCourt = card.rank === 10 || card.rank === 11 || card.rank === 12;
  const pips = !isCourt ? PIP_POSITIONS[card.rank as 1 | 2 | 3 | 4 | 5 | 6 | 7] : [];
  const pipScale = card.rank === 1 ? 1.95 : card.rank <= 3 ? 1.08 : 0.88;

  return (
    <svg viewBox="0 0 100 162.5" className="w-full h-full block select-none" fill="none" aria-hidden="true">
      {/* Warm antique ivory paper */}
      <rect width="100" height="162.5" fill="#FDF8EC" />
      <VintagePintaFrame suit={card.suit} />

      {/* Top-Left Corner Rank & Mini Suit */}
      <g>
        <text
          x="18.5"
          y="27"
          textAnchor="middle"
          fill={pal.ink}
          fontSize={card.rank >= 10 ? '14.5' : '17'}
          fontWeight="900"
          fontFamily="Georgia, 'Times New Roman', serif"
        >
          {card.rank}
        </text>
        <g transform="translate(12.2, 29.5) scale(0.52)">
          <SuitGlyphPaths suit={card.suit} />
        </g>
      </g>

      {/* Bottom-Right Inverted Corner Rank & Mini Suit */}
      <g transform="rotate(180 50 81.25)">
        <text
          x="18.5"
          y="27"
          textAnchor="middle"
          fill={pal.ink}
          fontSize={card.rank >= 10 ? '14.5' : '17'}
          fontWeight="900"
          fontFamily="Georgia, 'Times New Roman', serif"
        >
          {card.rank}
        </text>
        <g transform="translate(12.2, 29.5) scale(0.52)">
          <SuitGlyphPaths suit={card.suit} />
        </g>
      </g>

      {/* Center Traditional Moroccan Ronda Art */}
      {isCourt ? (
        <VintageCourtArtwork rank={card.rank as 10 | 11 | 12} suit={card.suit} />
      ) : (
        <g>
          {card.rank === 1 && (
            <>
              <circle cx="50" cy="81.25" r="30" fill={pal.softBg} stroke={pal.primary} strokeWidth="1.4" />
              <circle
                cx="50"
                cy="81.25"
                r="25.5"
                fill="none"
                stroke="#D99B26"
                strokeWidth="0.9"
                strokeDasharray="2.5 2"
              />
            </>
          )}
          {pips.map(([cx, cy, inverted], idx) => (
            <g
              key={idx}
              transform={`translate(${cx}, ${cy}) ${inverted ? 'rotate(180)' : ''} scale(${pipScale}) translate(-12, -12)`}
            >
              <SuitGlyphPaths suit={card.suit} />
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}

// ============================================================================
// MAIN TACTILE 3D MOROCCAN CARTA CARD COMPONENT (`aspect-[2/3.25]`)
// ============================================================================

export interface CartaCardProps {
  card?: Hez2Card;
  faceDown?: boolean;
  className?: string;
  showPowerBadge?: boolean;
}

/**
 * Tactile 3D glossy Moroccan Carta playing card.
 * - Renders authentic Ronda artwork directly from `/carta-sheet.webp` (12×4 sprite grid)
 *   with crisp ~2.5% per-cell over-scale margin cropping.
 * - Automatically falls back to vintage Moroccan Ronda SVG artwork if the sheet fails to load.
 * - Face-down cards render the luxury cream/gold/slate-teal 8-point Moroccan star lattice.
 */
export const CartaCard = memo(function CartaCard({
  card,
  faceDown = false,
  className = 'w-[74px]',
  showPowerBadge = true,
}: CartaCardProps) {
  const spriteReady = useCartaSpriteReady();
  const spriteStyle = !faceDown && card ? getCartaCardSprite(card.suit, card.rank) : null;

  return (
    <div
      data-carta-render={faceDown || !card ? 'back' : spriteReady ? 'sprite' : 'fallback'}
      className={`relative aspect-[2/3.25] rounded-[10px] p-[2px] bg-[#FAF6EC] border border-[#DDD2BE] shadow-[0_6px_14px_rgba(35,28,20,0.28),0_1px_2px_rgba(35,28,20,0.16)] select-none ${className}`}
    >
      {/* Inner clipped card artwork viewport */}
      <div className="relative w-full h-full overflow-hidden rounded-[8px] bg-[#FDF8EC]">
        {faceDown || !card ? (
          <MoroccanCardBackSvg />
        ) : spriteReady && spriteStyle ? (
          <div
            aria-hidden="true"
            className="w-full h-full bg-no-repeat"
            style={{
              backgroundImage: `url('${CARTA_SPRITE_URL}')`,
              backgroundSize: spriteStyle.backgroundSize,
              backgroundPosition: spriteStyle.backgroundPosition,
            }}
          />
        ) : (
          <VintageCartaFallbackSvg card={card} />
        )}

        {/* Subtle tactile top-edge glossy specular sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[28%] bg-gradient-to-b from-white/40 via-white/10 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[8px] ring-1 ring-inset ring-black/6"
        />

        {/* Compact special-card power pill (+2, +1, Skip, Wish) */}
        {!faceDown && card && showPowerBadge && <SpecialPowerPillOverlay rank={card.rank} />}
      </div>
    </div>
  );
});

/**
 * Custom inline SVG Lobby Preview Card for Hez 2:
 * Honey-oak wood rails, slate-teal felt, fanned Moroccan Carta cards
 * (7 of Golden Coins & 11 of Swords + star-lattice back), and a glossy coral "+2" badge.
 */
export function Hez2LobbyCardSvg({ className = 'w-full h-36' }: { className?: string }) {
  return (
    <svg viewBox="0 0 260 154" className={className} fill="none" aria-hidden="true">
      {/* Cream background */}
      <rect width="260" height="154" fill="#FAF7F2" />

      {/* Warm Honey-Oak 3D Card Table Frame */}
      <rect x="10" y="10" width="240" height="134" rx="22" fill="#8B552B" />
      <rect x="13" y="12" width="234" height="128" rx="20" fill="#B57845" stroke="#7A4922" strokeWidth="1.5" />
      {/* 8 Brushed Gold 4-Point Star Studs */}
      <path d="M130 14 L132.2 17 L130 20 L127.8 17 Z" fill="#F2D27C" />
      <path d="M130 134 L132.2 137 L130 140 L127.8 137 Z" fill="#F2D27C" />
      <path d="M18 77 L21 74.8 L24 77 L21 79.2 Z" fill="#F2D27C" />
      <path d="M236 77 L239 74.8 L242 77 L239 79.2 Z" fill="#F2D27C" />
      <circle cx="29" cy="21" r="2" fill="#F2D27C" />
      <circle cx="231" cy="21" r="2" fill="#F2D27C" />
      <circle cx="29" cy="133" r="2" fill="#F2D27C" />
      <circle cx="231" cy="133" r="2" fill="#F2D27C" />

      {/* Velvety Slate-Teal Felt Surface */}
      <rect x="24" y="22" width="212" height="110" rx="14" fill="#4A7E8A" stroke="#2D5A64" strokeWidth="1.5" />
      <rect
        x="30"
        y="28"
        width="200"
        height="98"
        rx="10"
        fill="none"
        stroke="#E8C772"
        strokeWidth="0.9"
        strokeOpacity="0.45"
        strokeDasharray="4 3"
      />

      {/* Left Fanned Card Back (Moroccan Zellige) */}
      <g transform="translate(56, 36) rotate(-14)">
        <rect x="2" y="4" width="52" height="75" rx="6" fill="#1F3E46" opacity="0.35" />
        <rect x="0" y="0" width="52" height="75" rx="6" fill="#FAF6EC" stroke="#D7CCB8" strokeWidth="1.3" />
        <rect x="4" y="4" width="44" height="67" rx="3.5" fill="#4B8996" stroke="#D6A946" strokeWidth="0.9" />
        <g transform="translate(26, 37.5)">
          <rect x="-7" y="-7" width="14" height="14" fill="#D6A946" />
          <rect x="-7" y="-7" width="14" height="14" transform="rotate(45)" fill="#D6A946" />
          <circle cx="0" cy="0" r="3.6" fill="#4B8996" />
        </g>
      </g>

      {/* Center Hero Card: 7 of Dheb (Golden Coins) */}
      <g transform="translate(97, 30) rotate(-3)">
        <rect x="2" y="5" width="58" height="84" rx="7" fill="#1F3E46" opacity="0.38" />
        <rect x="0" y="0" width="58" height="84" rx="7" fill="#FDF8EC" stroke="#E8B931" strokeWidth="1.6" />
        <text x="10" y="15" textAnchor="middle" fill="#8C4D08" fontSize="12" fontWeight="900" fontFamily="Georgia, serif">
          7
        </text>
        <circle cx="29" cy="43" r="16" fill="#FEF7DF" stroke="#EFC963" strokeWidth="1.2" />
        <g transform="translate(17, 31) scale(1)">
          <SuitGlyphPaths suit="dheb" />
        </g>
      </g>

      {/* Right Fanned Card: 11 of Sif (Swords — Wish) */}
      <g transform="translate(148, 35) rotate(13)">
        <rect x="2" y="5" width="56" height="80" rx="7" fill="#1F3E46" opacity="0.38" />
        <rect x="0" y="0" width="56" height="80" rx="7" fill="#FDF8EC" stroke="#D8CEBC" strokeWidth="1.4" />
        <text x="11" y="15" textAnchor="middle" fill="#173E82" fontSize="11" fontWeight="900" fontFamily="Georgia, serif">
          11
        </text>
        <rect x="13" y="21" width="30" height="44" rx="12" fill="#EAF2FF" stroke="#1D4E9E" strokeWidth="1.1" />
        <g transform="translate(16.5, 31) scale(0.95)">
          <SuitGlyphPaths suit="sif" />
        </g>
      </g>

      {/* Glossy Coral 3D "+2" Attack Pill */}
      <g transform="translate(178, 92)">
        <rect x="1" y="4" width="46" height="26" rx="13" fill="#B83423" />
        <rect x="0" y="0" width="46" height="26" rx="13" fill="#FF6B57" stroke="#FFFDF8" strokeWidth="2" />
        <text
          x="23"
          y="17.5"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="14"
          fontWeight="900"
          fontFamily="system-ui, -apple-system, sans-serif"
        >
          +2
        </text>
      </g>
    </svg>
  );
}
