import { memo } from 'react';
import type { Hez2Card, Hez2Rank, Hez2Suit } from '../../game/hez2Types';

/**
 * Authentic Vintage Moroccan Carta ("Litho Cartes") Palette
 * Matches the attached 40-card Ronda / Carta deck photo:
 * - Crimson Red (#D63327), Cobalt Blue (#2678B2), Warm Ochre Yellow (#E5BA2B), Black Ink (#1E1E1E)
 * - Warm Vintage Off-White Cardstock (#F4F1E8) & Charcoal Pinta Frame (#2B2B2B)
 */
const INK = '#1E1E1E';
const FRAME = '#2B2B2B';
const PAPER = '#F4F1E8';
const RED = '#D63327';
const RED_DARK = '#A82219';
const BLUE = '#2678B2';
const BLUE_LIGHT = '#52A2D9';
const BLUE_DARK = '#1A537E';
const YELLOW = '#E5BA2B';
const YELLOW_LIGHT = '#F6DC74';
const YELLOW_DARK = '#B68A12';
const SKIN = '#F4D8BA';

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
    primary: YELLOW,
    secondary: YELLOW_LIGHT,
    deep: YELLOW_DARK,
    softBg: '#FBF5DC',
    softBorder: '#E5BA2B',
    ink: '#7D5B07',
    pintaBreaks: 0, // Solid unbroken top & bottom lines
  },
  kbas: {
    primary: RED,
    secondary: YELLOW,
    deep: RED_DARK,
    softBg: '#FDECE8',
    softBorder: '#E89B92',
    ink: '#9E2219',
    pintaBreaks: 1, // 1 center break
  },
  sif: {
    primary: BLUE,
    secondary: BLUE_LIGHT,
    deep: BLUE_DARK,
    softBg: '#E8F3FC',
    softBorder: '#97C5E8',
    ink: '#1A537E',
    pintaBreaks: 2, // 2 breaks
  },
  zrawet: {
    primary: RED,
    secondary: BLUE,
    deep: '#7D2218',
    softBg: '#F7EFE6',
    softBorder: '#D9A77A',
    ink: '#7A251B',
    pintaBreaks: 3, // 3 breaks
  },
};

/** Kept as a clean no-op export for callers; all 40 cards render instantaneously via crisp inline SVG. */
export function preloadCartaSpriteSheet(): void {
  // All 40 authentic Moroccan Carta cards are rendered via inline SVG (zero external files required).
}

// ============================================================================
// TRADITIONAL MOROCCAN PINTA FRAME & CORNER NUMBERS (viewBox 0 0 100 162)
// ============================================================================

function MoroccanPintaFrame({ suit }: { suit: Hez2Suit }) {
  const breaks = HEZ2_SUIT_PALETTE[suit].pintaBreaks;

  const renderHorizontalBorder = (y: number) => {
    if (breaks === 0) {
      return <line x1="7" y1={y} x2="93" y2={y} stroke={FRAME} strokeWidth="1.25" />;
    }
    if (breaks === 1) {
      return (
        <>
          <line x1="7" y1={y} x2="43.5" y2={y} stroke={FRAME} strokeWidth="1.25" />
          <line x1="56.5" y1={y} x2="93" y2={y} stroke={FRAME} strokeWidth="1.25" />
        </>
      );
    }
    if (breaks === 2) {
      return (
        <>
          <line x1="7" y1={y} x2="32.5" y2={y} stroke={FRAME} strokeWidth="1.25" />
          <line x1="42" y1={y} x2="58" y2={y} stroke={FRAME} strokeWidth="1.25" />
          <line x1="67.5" y1={y} x2="93" y2={y} stroke={FRAME} strokeWidth="1.25" />
        </>
      );
    }
    // 3 breaks (Zrawet / Clubs)
    return (
      <>
        <line x1="7" y1={y} x2="25.5" y2={y} stroke={FRAME} strokeWidth="1.25" />
        <line x1="33" y1={y} x2="46.5" y2={y} stroke={FRAME} strokeWidth="1.25" />
        <line x1="53.5" y1={y} x2="67" y2={y} stroke={FRAME} strokeWidth="1.25" />
        <line x1="74.5" y1={y} x2="93" y2={y} stroke={FRAME} strokeWidth="1.25" />
      </>
    );
  };

  return (
    <g>
      {/* Vintage off-white cardstock */}
      <rect width="100" height="162" fill={PAPER} />
      {/* Subtle antique paper edge warmth */}
      <rect x="0.8" y="0.8" width="98.4" height="160.4" rx="5" fill="none" stroke="#E0D8C4" strokeWidth="1" />

      {/* Left & right vertical charcoal inner borders */}
      <line x1="7" y1="8" x2="7" y2="154" stroke={FRAME} strokeWidth="1.25" />
      <line x1="93" y1="8" x2="93" y2="154" stroke={FRAME} strokeWidth="1.25" />

      {/* Top & bottom pinta borders with exact 0 / 1 / 2 / 3 breaks */}
      {renderHorizontalBorder(8)}
      {renderHorizontalBorder(154)}
    </g>
  );
}

function MoroccanCornerIndices({ rank }: { rank: Hez2Rank }) {
  const isTwoDigit = rank >= 10;

  return (
    <g>
      {/* Top-Left Corner Number (crisp black serif, always crisp over frame & court art) */}
      <rect x="4" y="4.5" width={isTwoDigit ? 16.5 : 10.5} height="13.5" fill={PAPER} />
      <text
        x={isTwoDigit ? 12.2 : 9.4}
        y="16.2"
        textAnchor="middle"
        fill={INK}
        fontSize={isTwoDigit ? '11.2' : '12.4'}
        fontWeight="700"
        fontFamily="Georgia, 'Times New Roman', serif"
      >
        {rank}
      </text>

      {/* Bottom-Right Inverted Corner Number */}
      <g transform="rotate(180 50 81)">
        <rect x="4" y="4.5" width={isTwoDigit ? 16.5 : 10.5} height="13.5" fill={PAPER} />
        <text
          x={isTwoDigit ? 12.2 : 9.4}
          y="16.2"
          textAnchor="middle"
          fill={INK}
          fontSize={isTwoDigit ? '11.2' : '12.4'}
          fontWeight="700"
          fontFamily="Georgia, 'Times New Roman', serif"
        >
          {rank}
        </text>
      </g>
    </g>
  );
}

// ============================================================================
// FOLK-ART MINI MOTIFS (Tiny Moroccan Flowers used on 3/4/5 of Zrawet & Sif)
// ============================================================================

function VintageFlower({
  x,
  y,
  scale = 1,
  rotate = 0,
}: {
  x: number;
  y: number;
  scale?: number;
  rotate?: number;
}) {
  return (
    <g transform={`translate(${x}, ${y}) rotate(${rotate}) scale(${scale})`}>
      <path d="M0 10 Q0 2 0 -4" stroke={INK} strokeWidth="1.1" fill="none" />
      <path d="M0 5 C-4 4 -6 1 -5 -1 C-3 -1 -1 2 0 4 Z" fill={BLUE} stroke={INK} strokeWidth="0.8" />
      <path d="M0 5 C4 4 6 1 5 -1 C3 -1 1 2 0 4 Z" fill={BLUE} stroke={INK} strokeWidth="0.8" />
      {/* 3-petal red/yellow folk blossom */}
      <path
        d="M0 -1 C-4 -3 -5 -8 -2 -9 C-1 -7 0 -6 0 -10 C0 -6 1 -7 2 -9 C5 -8 4 -3 0 -1 Z"
        fill={RED}
        stroke={INK}
        strokeWidth="0.85"
        strokeLinejoin="round"
      />
      <circle cx="0" cy="-4.5" r="1.8" fill={YELLOW} stroke={INK} strokeWidth="0.65" />
    </g>
  );
}

// ============================================================================
// ROW 1: ZRAWET (CLUBS / BASTOS) — Knobby Vintage Moroccan Clubs
// ============================================================================

function ClubPip({
  color,
  budA,
  budB,
  x = 0,
  y = 0,
  scale = 1,
  scaleX,
  scaleY,
  rotate = 0,
}: {
  color: 'red' | 'blue' | 'yellow';
  budA?: 'red' | 'blue' | 'yellow';
  budB?: 'red' | 'blue' | 'yellow';
  x?: number;
  y?: number;
  scale?: number;
  scaleX?: number;
  scaleY?: number;
  rotate?: number;
}) {
  const fillMap = { red: RED, blue: BLUE, yellow: YELLOW };
  const mainFill = fillMap[color];
  const knot1 = fillMap[budA ?? (color === 'red' ? 'yellow' : color === 'blue' ? 'red' : 'blue')];
  const knot2 = fillMap[budB ?? (color === 'red' ? 'blue' : color === 'blue' ? 'yellow' : 'red')];
  const sx = scaleX ?? scale;
  const sy = scaleY ?? scale;

  return (
    <g transform={`translate(${x}, ${y}) rotate(${rotate}) scale(${sx}, ${sy})`}>
      {/* Knobby tapered cudgel body: bulbous rounded top (-26), slim banded base (+26) */}
      <path
        d="M-6.2 -17 C-7.5 -24 -3.2 -28.5 0.5 -28.5 C4.8 -28.5 8.2 -23.5 6.8 -16 C5.6 -9 4.2 3 4.4 17 C4.6 22 6.0 24.5 6.5 26 C3.2 28 -3.2 28 -5.8 26 C-5.0 23.5 -3.8 20 -3.8 14 C-3.8 2 -4.8 -9 -6.2 -17 Z"
        fill={mainFill}
        stroke={INK}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      {/* Vintage ink contour line down the club */}
      <path d="M-1.2 -21 C-1.8 -8 -1.4 8 -1.2 22" stroke={INK} strokeWidth="0.7" opacity="0.55" fill="none" />
      {/* Colored side buds / lopped-off branch knobs */}
      <circle cx="-5.8" cy="-8" r="2.5" fill={knot1} stroke={INK} strokeWidth="0.95" />
      <circle cx="5.2" cy="1.5" r="2.4" fill={knot2} stroke={INK} strokeWidth="0.95" />
      <circle cx="-4.8" cy="10.5" r="2.3" fill={knot2} stroke={INK} strokeWidth="0.95" />
      <circle cx="4.8" cy="14.5" r="2.1" fill={knot1} stroke={INK} strokeWidth="0.9" />
      {/* Base ring band */}
      <path d="M-4.6 22.8 Q0 24.5 5.2 22.8" stroke={INK} strokeWidth="0.9" fill="none" />
    </g>
  );
}

/** Exact Ace (1) of Zrawet from the photo: large curved red club with blue side branches */
function ZrawetAceArt() {
  return (
    <g>
      {/* Left cobalt-blue curved shoots sprouting off the main red club */}
      <g fill={BLUE} stroke={INK} strokeWidth="1.15" strokeLinejoin="round">
        <path d="M36 56 C24 52 17 44 15 38 C19 37 26 42 38 48 Z" />
        <path d="M43 76 C29 74 18 68 15 62 C20 60 30 64 44 68 Z" />
        <path d="M51 97 C36 96 22 93 17 87 C22 84 34 86 52 89 Z" />
        <path d="M59 116 C44 119 32 122 25 119 C28 113 40 110 58 109 Z" />
        {/* Right cobalt-blue shoots */}
        <path d="M53 45 C65 36 74 28 83 25 C84 31 76 40 58 52 Z" />
        <path d="M62 68 C72 60 79 54 85 52 C85 58 77 67 65 76 Z" />
        <path d="M70 92 C78 86 83 82 87 81 C86 87 80 94 72 99 Z" />
        <path d="M76 113 C82 110 86 108 88 108 C87 114 82 118 77 120 Z" />
        {/* Bottom curling blue base spur */}
        <path d="M65 133 C59 138 54 143 52 146 C61 146 72 145 78 142 Z" />
      </g>
      {/* Small yellow/red tip buds on the blue branches */}
      <circle cx="17" cy="40" r="2.2" fill={YELLOW} stroke={INK} strokeWidth="0.85" />
      <circle cx="17" cy="64" r="2.2" fill={RED} stroke={INK} strokeWidth="0.85" />
      <circle cx="19" cy="88" r="2.2" fill={YELLOW} stroke={INK} strokeWidth="0.85" />
      <circle cx="82" cy="27" r="2.2" fill={YELLOW} stroke={INK} strokeWidth="0.85" />
      <circle cx="83" cy="54" r="2.2" fill={RED} stroke={INK} strokeWidth="0.85" />

      {/* Main large sweeping curved crimson-red club */}
      <path
        d="M23 29 C16 20 26 11 38 16 C49 21 56 36 63 59 C70 82 77 108 82 135 C77 141 68 142 63 137 C56 114 48 91 39 68 C33 52 27 37 23 29 Z"
        fill={RED}
        stroke={INK}
        strokeWidth="1.45"
        strokeLinejoin="round"
      />
      {/* Vintage ink contour & golden bark knots */}
      <path d="M35 28 C44 48 56 85 71 131" stroke={INK} strokeWidth="0.85" opacity="0.6" fill="none" />
      <circle cx="48" cy="56" r="2.3" fill={YELLOW} stroke={INK} strokeWidth="0.85" />
      <circle cx="62" cy="96" r="2.3" fill={YELLOW} stroke={INK} strokeWidth="0.85" />
      <circle cx="71" cy="127" r="2.2" fill={BLUE} stroke={INK} strokeWidth="0.85" />
    </g>
  );
}

function ZrawetPipCard({ rank }: { rank: 1 | 2 | 3 | 4 | 5 | 6 | 7 }) {
  if (rank === 1) return <ZrawetAceArt />;

  if (rank === 2) {
    // Photo: 2 tall slightly arched upright clubs (left red, right blue) with side buds/branches
    return (
      <g>
        <g transform="translate(31, 82) scale(1.38, 1.98)">
          <path d="M-5 -8 C-10 -12 -11 -16 -9 -18 C-7 -16 -5 -13 -4 -10 Z" fill={BLUE} stroke={INK} strokeWidth="0.8" />
          <path d="M5 0 C10 -5 12 -9 11 -11 C8 -10 6 -6 4 -2 Z" fill={BLUE} stroke={INK} strokeWidth="0.8" />
          <path d="M-4 8 C-9 4 -11 0 -9 -2 C-7 0 -5 3 -3 6 Z" fill={YELLOW} stroke={INK} strokeWidth="0.8" />
          <ClubPip color="red" budA="yellow" budB="blue" />
        </g>
        <g transform="translate(69, 82) scale(1.38, 1.98)">
          <path d="M-5 -2 C-10 -7 -11 -11 -9 -13 C-7 -11 -5 -8 -4 -4 Z" fill={RED} stroke={INK} strokeWidth="0.8" />
          <path d="M5 -10 C10 -14 11 -18 9 -20 C7 -18 5 -15 4 -11 Z" fill={YELLOW} stroke={INK} strokeWidth="0.8" />
          <path d="M5 10 C10 5 11 1 9 -1 C7 1 5 4 4 8 Z" fill={RED} stroke={INK} strokeWidth="0.8" />
          <ClubPip color="blue" budA="red" budB="yellow" />
        </g>
      </g>
    );
  }

  if (rank === 3) {
    // Photo: Tall slender crossed X (blue + red) OVER a tall vertical yellow club + two little side flowers
    return (
      <g>
        <VintageFlower x={19} y={82} scale={1.15} />
        <VintageFlower x={81} y={82} scale={1.15} />
        <ClubPip color="yellow" budA="blue" budB="red" x={50} y={81} scaleX={1.15} scaleY={1.92} />
        <ClubPip color="red" budA="yellow" budB="blue" x={50} y={81} scaleX={1.1} scaleY={2.02} rotate={24} />
        <ClubPip color="blue" budA="red" budB="yellow" x={50} y={81} scaleX={1.1} scaleY={2.02} rotate={-24} />
      </g>
    );
  }

  if (rank === 4) {
    // Photo: 4 diagonally angled corner clubs pointing inward + 2 vertical flowers in the center
    return (
      <g>
        <VintageFlower x={50} y={40} scale={1.18} />
        <VintageFlower x={50} y={114} scale={1.18} />
        <ClubPip color="red" x={29} y={50} scale={1.08} rotate={-28} />
        <ClubPip color="blue" x={71} y={50} scale={1.08} rotate={28} />
        <ClubPip color="blue" x={29} y={113} scale={1.08} rotate={152} />
        <ClubPip color="red" x={71} y={113} scale={1.08} rotate={-152} />
      </g>
    );
  }

  if (rank === 5) {
    // Photo: Diamond of 4 clubs around 1 horizontal yellow club across center
    return (
      <g>
        <ClubPip color="blue" x={30} y={46} scale={1.06} rotate={34} />
        <ClubPip color="red" x={70} y={46} scale={1.06} rotate={-34} />
        <ClubPip color="yellow" x={50} y={81} scale={1.18} rotate={90} />
        <ClubPip color="red" x={30} y={116} scale={1.06} rotate={146} />
        <ClubPip color="blue" x={70} y={116} scale={1.06} rotate={-146} />
      </g>
    );
  }

  if (rank === 6) {
    // Photo: Two neat rows of 3 upright clubs (top: blue, yellow, red; bottom: red, blue, yellow)
    return (
      <g>
        <ClubPip color="blue" x={23} y={48} scale={1.05} />
        <ClubPip color="yellow" x={50} y={48} scale={1.05} />
        <ClubPip color="red" x={77} y={48} scale={1.05} />
        <ClubPip color="red" x={23} y={114} scale={1.05} rotate={180} />
        <ClubPip color="blue" x={50} y={114} scale={1.05} rotate={180} />
        <ClubPip color="yellow" x={77} y={114} scale={1.05} rotate={180} />
      </g>
    );
  }

  // Rank 7: Two rows of 3 clubs divided by 1 horizontal blue club across the middle
  return (
    <g>
      <ClubPip color="blue" x={23} y={42} scale={0.92} />
      <ClubPip color="red" x={50} y={42} scale={0.92} />
      <ClubPip color="yellow" x={77} y={42} scale={0.92} />
      <ClubPip color="blue" x={50} y={81} scale={1.18} rotate={90} />
      <ClubPip color="yellow" x={23} y={120} scale={0.92} rotate={180} />
      <ClubPip color="blue" x={50} y={120} scale={0.92} rotate={180} />
      <ClubPip color="red" x={77} y={120} scale={0.92} rotate={180} />
    </g>
  );
}

// ============================================================================
// ROW 2: SIF (SWORDS / ESPADAS) — Cobalt-Blue Blades, Crimson Handles, Yellow Guards
// ============================================================================

function SwordPip({
  x = 0,
  y = 0,
  scaleX = 1,
  scaleY = 1,
  rotate = 0,
}: {
  x?: number;
  y?: number;
  scaleX?: number;
  scaleY?: number;
  rotate?: number;
}) {
  // Default orientation: hilt at top (-26..-12), slender blue blade pointing DOWN (+28)
  return (
    <g transform={`translate(${x}, ${y}) rotate(${rotate}) scale(${scaleX}, ${scaleY})`}>
      {/* Pommel */}
      <circle cx="0" cy="-27" r="2.4" fill={YELLOW} stroke={INK} strokeWidth="1" />
      {/* Ribbed crimson-red grip */}
      <path
        d="M-2.6 -24.5 C-3.6 -21 -3.6 -17 -2.4 -13.5 H2.4 C3.6 -17 3.6 -21 2.6 -24.5 Z"
        fill={RED}
        stroke={INK}
        strokeWidth="1.05"
      />
      <line x1="-2.7" y1="-20.5" x2="2.7" y2="-20.5" stroke={INK} strokeWidth="0.7" />
      <line x1="-2.7" y1="-17" x2="2.7" y2="-17" stroke={INK} strokeWidth="0.7" />
      {/* Curved yellow Moorish crossguard */}
      <path
        d="M-9.2 -10.5 C-7.5 -14.2 -3.2 -14.5 0 -13.5 C3.2 -14.5 7.5 -14.2 9.2 -10.5 C6.5 -11.5 3.2 -10.8 0 -10.6 C-3.2 -10.8 -6.5 -11.5 -9.2 -10.5 Z"
        fill={YELLOW}
        stroke={INK}
        strokeWidth="1"
        strokeLinejoin="round"
      />
      {/* Cobalt-blue slender tapered blade */}
      <path
        d="M-3.0 -10.6 L-2.4 20.5 L0 28.5 L2.4 20.5 L3.0 -10.6 Z"
        fill={BLUE}
        stroke={INK}
        strokeWidth="1.15"
        strokeLinejoin="round"
      />
      {/* Central metallic ridge highlight */}
      <line x1="0" y1="-10" x2="0" y2="25.5" stroke={BLUE_LIGHT} strokeWidth="0.85" />
    </g>
  );
}

/** Exact Ace (1) of Sif from the photo: ornate crossed sword with yellow & red sash ribbons */
function SifAceArt() {
  return (
    <g>
      {/* Sweeping yellow & red sash ribbons crossing behind and over the blade */}
      <path
        d="M22 28 C34 45 55 95 79 135 C75 139 70 137 67 132 C49 101 34 62 19 36 Z"
        fill={YELLOW}
        stroke={INK}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      {/* Top-left blue/red ribbon swallowtail */}
      <path d="M22 29 L16 20 L27 25 Z" fill={BLUE} stroke={INK} strokeWidth="1" />
      <path d="M21 36 L14 39 L20 43 L28 38 Z" fill={RED} stroke={INK} strokeWidth="1" />
      {/* Bottom-right red ribbon tail */}
      <path d="M77 134 L84 140 L78 144 L72 138 Z" fill={RED} stroke={INK} strokeWidth="1" />

      {/* Ornate diagonal sword (hilt top-right, blade pointing bottom-left) */}
      <g transform="translate(50, 82) rotate(33) scale(1.48, 1.98)">
        <SwordPip />
      </g>

      {/* Looping red sash knot & golden rosette across the blade */}
      <path
        d="M28 60 C41 56 59 56 71 61 C69 66 57 67 45 66 C36 66 29 64 28 60 Z"
        fill={RED}
        stroke={INK}
        strokeWidth="1.15"
      />
      <circle cx="29" cy="61" r="5.2" fill={YELLOW} stroke={INK} strokeWidth="1.1" />
      <circle cx="29" cy="61" r="2.1" fill={RED} stroke={INK} strokeWidth="0.8" />
    </g>
  );
}

function SifPipCard({ rank }: { rank: 1 | 2 | 3 | 4 | 5 | 6 | 7 }) {
  if (rank === 1) return <SifAceArt />;

  if (rank === 2) {
    // Photo: 2 tall upright swords side-by-side (left pointing up, right pointing down)
    return (
      <g>
        <SwordPip x={31} y={81} scaleX={1.25} scaleY={1.95} rotate={180} />
        <SwordPip x={69} y={81} scaleX={1.25} scaleY={1.95} rotate={0} />
      </g>
    );
  }

  if (rank === 3) {
    // Photo: 3 tall vertical swords (left & right pointing down, center pointing up)
    return (
      <g>
        <SwordPip x={25} y={81} scaleX={1.1} scaleY={1.92} rotate={0} />
        <SwordPip x={50} y={81} scaleX={1.1} scaleY={1.92} rotate={180} />
        <SwordPip x={75} y={81} scaleX={1.1} scaleY={1.92} rotate={0} />
      </g>
    );
  }

  if (rank === 4) {
    // Photo: 4 diagonal corner swords pointing inward + 4 small red/blue folk flowers between them
    return (
      <g>
        <VintageFlower x={50} y={36} scale={1.1} />
        <VintageFlower x={50} y={126} scale={1.1} rotate={180} />
        <VintageFlower x={20} y={81} scale={0.95} rotate={-90} />
        <VintageFlower x={80} y={81} scale={0.95} rotate={90} />
        <SwordPip x={31} y={50} scaleX={0.96} scaleY={1.18} rotate={-34} />
        <SwordPip x={69} y={50} scaleX={0.96} scaleY={1.18} rotate={34} />
        <SwordPip x={31} y={112} scaleX={0.96} scaleY={1.18} rotate={-146} />
        <SwordPip x={69} y={112} scaleX={0.96} scaleY={1.18} rotate={146} />
      </g>
    );
  }

  if (rank === 5) {
    // Photo: 4 vertical corner swords + 2 vertical floral sprigs + 1 horizontal center sword
    return (
      <g>
        <VintageFlower x={50} y={44} scale={1.15} />
        <VintageFlower x={50} y={118} scale={1.15} rotate={180} />
        <SwordPip x={24} y={46} scaleX={0.95} scaleY={1.05} rotate={180} />
        <SwordPip x={76} y={46} scaleX={0.95} scaleY={1.05} rotate={0} />
        <SwordPip x={50} y={81} scaleX={0.98} scaleY={1.28} rotate={90} />
        <SwordPip x={24} y={116} scaleX={0.95} scaleY={1.05} rotate={0} />
        <SwordPip x={76} y={116} scaleX={0.95} scaleY={1.05} rotate={180} />
      </g>
    );
  }

  if (rank === 6) {
    // Photo: 6 vertical swords in 3 columns × 2 rows (center pair slightly staggered)
    return (
      <g>
        <SwordPip x={23} y={46} scaleX={0.9} scaleY={1.06} rotate={0} />
        <SwordPip x={50} y={52} scaleX={0.9} scaleY={1.04} rotate={180} />
        <SwordPip x={77} y={46} scaleX={0.9} scaleY={1.06} rotate={0} />
        <SwordPip x={23} y={116} scaleX={0.9} scaleY={1.06} rotate={180} />
        <SwordPip x={50} y={110} scaleX={0.9} scaleY={1.04} rotate={0} />
        <SwordPip x={77} y={116} scaleX={0.9} scaleY={1.06} rotate={180} />
      </g>
    );
  }

  // Rank 7: 6 vertical swords + 1 horizontal sword across the middle
  return (
    <g>
      <SwordPip x={23} y={42} scaleX={0.85} scaleY={0.94} rotate={0} />
      <SwordPip x={50} y={45} scaleX={0.85} scaleY={0.92} rotate={180} />
      <SwordPip x={77} y={42} scaleX={0.85} scaleY={0.94} rotate={0} />
      <SwordPip x={50} y={81} scaleX={0.95} scaleY={1.32} rotate={-90} />
      <SwordPip x={23} y={120} scaleX={0.85} scaleY={0.94} rotate={180} />
      <SwordPip x={50} y={117} scaleX={0.85} scaleY={0.92} rotate={0} />
      <SwordPip x={77} y={120} scaleX={0.85} scaleY={0.94} rotate={180} />
    </g>
  );
}

// ============================================================================
// ROW 3: DHEB (COINS / OROS) — Ochre Sun-Coins with Scalloped Black Borders & Wheels
// ============================================================================

const COIN_SPOKE_ANGLES = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];

function CoinPip({
  x = 0,
  y = 0,
  r = 16,
  ornate = false,
}: {
  x?: number;
  y?: number;
  r?: number;
  ornate?: boolean;
}) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Bright ochre-yellow outer disc */}
      <circle r={r} fill={YELLOW} stroke={INK} strokeWidth={r > 18 ? 1.35 : 1.1} />
      {/* Bold black sawtooth / sun-ray dotted ring */}
      <circle
        r={r * 0.82}
        fill={YELLOW_LIGHT}
        stroke={INK}
        strokeWidth={r * 0.17}
        strokeDasharray={`${(r * 0.14).toFixed(2)} ${(r * 0.14).toFixed(2)}`}
      />
      {/* Crisp inner bezel */}
      <circle r={r * 0.67} fill={YELLOW} stroke={INK} strokeWidth="0.95" />
      {/* Radiating Moroccan wheel rosette */}
      {COIN_SPOKE_ANGLES.map((deg) => (
        <line
          key={deg}
          x1="0"
          y1={-r * 0.2}
          x2="0"
          y2={-r * 0.65}
          stroke={INK}
          strokeWidth={r > 18 ? 0.95 : 0.72}
          transform={`rotate(${deg})`}
        />
      ))}
      {ornate && (
        <g>
          <path
            d={`M0 ${-r * 0.52} Q${r * 0.18} ${-r * 0.22} 0 0 Q${-r * 0.18} ${-r * 0.22} 0 ${-r * 0.52} Z`}
            fill={YELLOW_DARK}
            stroke={INK}
            strokeWidth="0.7"
          />
          <path
            d={`M0 ${r * 0.52} Q${r * 0.18} ${r * 0.22} 0 0 Q${-r * 0.18} ${r * 0.22} 0 ${r * 0.52} Z`}
            fill={YELLOW_DARK}
            stroke={INK}
            strokeWidth="0.7"
          />
          <path
            d={`M${-r * 0.52} 0 Q${-r * 0.22} ${r * 0.18} 0 0 Q${-r * 0.22} ${-r * 0.18} ${-r * 0.52} 0 Z`}
            fill={YELLOW_DARK}
            stroke={INK}
            strokeWidth="0.7"
          />
          <path
            d={`M${r * 0.52} 0 Q${r * 0.22} ${r * 0.18} 0 0 Q${r * 0.22} ${-r * 0.18} ${r * 0.52} 0 Z`}
            fill={YELLOW_DARK}
            stroke={INK}
            strokeWidth="0.7"
          />
        </g>
      )}
      <circle r={r * 0.22} fill={YELLOW_LIGHT} stroke={INK} strokeWidth="0.85" />
    </g>
  );
}

/** Exact Ace (1) of Dheb from the photo: large ornate yellow coin framed by curved blue & red banners */
function DhebAceArt() {
  return (
    <g>
      {/* Top curved cobalt-blue & crimson-red Moroccan scroll banner */}
      <path
        d="M15 44 C26 24 74 24 85 44 L81 56 C70 39 30 39 19 56 Z"
        fill={BLUE}
        stroke={INK}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <path
        d="M18 51 C30 37 70 37 82 51 L86 45 C74 30 26 30 14 45 Z"
        fill={RED}
        stroke={INK}
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <path d="M16 51 L13 62 L22 57 Z M84 51 L87 62 L78 57 Z" fill={RED} stroke={INK} strokeWidth="1" />

      {/* Bottom mirrored cobalt-blue & crimson-red scroll banner */}
      <g transform="rotate(180 50 81)">
        <path
          d="M15 44 C26 24 74 24 85 44 L81 56 C70 39 30 39 19 56 Z"
          fill={BLUE}
          stroke={INK}
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
        <path
          d="M18 51 C30 37 70 37 82 51 L86 45 C74 30 26 30 14 45 Z"
          fill={RED}
          stroke={INK}
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <path d="M16 51 L13 62 L22 57 Z M84 51 L87 62 L78 57 Z" fill={RED} stroke={INK} strokeWidth="1" />
      </g>

      {/* Large central ornate yellow sun-coin */}
      <CoinPip x={50} y={81} r={27} ornate />
      {/* Vintage crest medallion detail inside the Ace coin */}
      <circle cx="50" cy="81" r="11" fill={YELLOW_LIGHT} stroke={INK} strokeWidth="1.1" />
      <path d="M44 77 L47 73 L50 76 L53 73 L56 77 V84 H44 Z" fill={YELLOW} stroke={INK} strokeWidth="0.95" />
      <circle cx="48" cy="80.5" r="0.9" fill={INK} />
      <circle cx="52" cy="80.5" r="0.9" fill={INK} />
    </g>
  );
}

function DhebPipCard({ rank }: { rank: 1 | 2 | 3 | 4 | 5 | 6 | 7 }) {
  if (rank === 1) return <DhebAceArt />;

  if (rank === 2) {
    // Photo: Two large stacked sun-coins
    return (
      <g>
        <CoinPip x={50} y={49} r={26.5} />
        <CoinPip x={50} y={113} r={26.5} />
      </g>
    );
  }

  if (rank === 3) {
    // Photo: Triangular 3 coins (top-right, mid-left, bottom-right)
    return (
      <g>
        <CoinPip x={66} y={44} r={19.5} />
        <CoinPip x={34} y={81} r={19.5} />
        <CoinPip x={66} y={118} r={19.5} />
      </g>
    );
  }

  if (rank === 4) {
    // Photo: 4 corner coins framing iconic red/yellow scalloped sunburst heraldic medallion
    return (
      <g>
        <CoinPip x={29} y={39} r={16.5} />
        <CoinPip x={71} y={39} r={16.5} />
        {/* Central Moroccan scalloped heraldic sunburst medallion */}
        <g transform="translate(50, 81)">
          {/* Top yellow crown fan & bottom blue fleur-de-lis tassel */}
          <path d="M-9 -15 L-6 -26 L0 -21 L6 -26 L9 -15 Z" fill={YELLOW} stroke={INK} strokeWidth="0.95" />
          <path d="M-8 15 L0 26 L8 15 Z" fill={BLUE} stroke={INK} strokeWidth="0.95" />
          {/* Crimson scalloped baroque sunburst wings */}
          <path
            d="M-33 0 C-31 -7 -26 -13 -18 -16 C-12 -19 -5 -20 0 -20 C5 -20 12 -19 18 -16 C26 -13 31 -7 33 0 C31 7 26 13 18 16 C12 19 5 20 0 20 C-5 20 -12 19 -18 16 C-26 13 -31 7 -33 0 Z"
            fill={RED}
            stroke={INK}
            strokeWidth="1.15"
          />
          <ellipse cx="0" cy="0" rx="25.5" ry="14" fill={YELLOW_LIGHT} stroke={INK} strokeWidth="0.95" />
          <ellipse cx="0" cy="0" rx="21.5" ry="11.5" fill={PAPER} stroke={RED} strokeWidth="1.2" strokeDasharray="2.5 1.8" />
          {/* Smiling cobalt-blue sun-face */}
          <circle cx="0" cy="0" r="9.8" fill={BLUE} stroke={INK} strokeWidth="1.05" />
          <circle cx="-3.1" cy="-2" r="1.05" fill={INK} />
          <circle cx="3.1" cy="-2" r="1.05" fill={INK} />
          <path d="M-3.3 2.8 Q0 5.4 3.3 2.8" stroke={INK} strokeWidth="0.95" fill="none" strokeLinecap="round" />
        </g>
        <CoinPip x={29} y={123} r={16.5} />
        <CoinPip x={71} y={123} r={16.5} />
      </g>
    );
  }

  if (rank === 5) {
    // Photo: 4 corner coins around a large ornate black-and-gold rosette wheel coin
    return (
      <g>
        <CoinPip x={29} y={38} r={15.5} />
        <CoinPip x={71} y={38} r={15.5} />
        <CoinPip x={50} y={81} r={24} ornate />
        <CoinPip x={29} y={124} r={15.5} />
        <CoinPip x={71} y={124} r={15.5} />
      </g>
    );
  }

  if (rank === 6) {
    // Photo: Two neat columns of 3 coins
    return (
      <g>
        <CoinPip x={31} y={40} r={15.5} />
        <CoinPip x={69} y={40} r={15.5} />
        <CoinPip x={31} y={81} r={15.5} />
        <CoinPip x={69} y={81} r={15.5} />
        <CoinPip x={31} y={122} r={15.5} />
        <CoinPip x={69} y={122} r={15.5} />
      </g>
    );
  }

  // Rank 7: Staggered 3-1-3 layout with clean spacing matching the photo
  return (
    <g>
      <CoinPip x={27} y={37} r={13.5} />
      <CoinPip x={73} y={37} r={13.5} />
      <CoinPip x={50} y={64} r={13.5} />
      <CoinPip x={27} y={88} r={13.5} />
      <CoinPip x={73} y={92} r={13.5} />
      <CoinPip x={27} y={126} r={13.5} />
      <CoinPip x={73} y={126} r={13.5} />
    </g>
  );
}

// ============================================================================
// ROW 4: KBAS (CUPS / COPAS) — Broad Moroccan Domed Chalices (Red / Yellow / Blue)
// ============================================================================

function CupPip({
  x = 0,
  y = 0,
  scale = 1,
}: {
  x?: number;
  y?: number;
  scale?: number;
}) {
  // Iconic broad Moroccan domed chalice matching Row 4 of the photo
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      {/* Crimson-red domed top with vertical ribs */}
      <path
        d="M-15 -5 C-15 -14 -7 -17 0 -17 C7 -17 15 -14 15 -5 Z"
        fill={RED}
        stroke={INK}
        strokeWidth="1.2"
      />
      <line x1="-8" y1="-15" x2="-9.5" y2="-5.5" stroke={INK} strokeWidth="0.7" />
      <line x1="-3" y1="-16.5" x2="-3.5" y2="-5.5" stroke={INK} strokeWidth="0.7" />
      <line x1="3" y1="-16.5" x2="3.5" y2="-5.5" stroke={INK} strokeWidth="0.7" />
      <line x1="8" y1="-15" x2="9.5" y2="-5.5" stroke={INK} strokeWidth="0.7" />

      {/* Ochre-yellow scalloped waist band */}
      <path
        d="M-16.5 -5.5 H16.5 L14.5 4.2 H-14.5 Z"
        fill={YELLOW}
        stroke={INK}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <line x1="-10" y1="-5" x2="-9" y2="3.8" stroke={INK} strokeWidth="0.75" />
      <line x1="-4" y1="-5" x2="-3.5" y2="3.8" stroke={INK} strokeWidth="0.75" />
      <line x1="4" y1="-5" x2="3.5" y2="3.8" stroke={INK} strokeWidth="0.75" />
      <line x1="10" y1="-5" x2="9" y2="3.8" stroke={INK} strokeWidth="0.75" />

      {/* Stem collar & cobalt-blue flared pedestal base */}
      <rect x="-5.5" y="4.2" width="11" height="4.2" rx="1.2" fill={RED} stroke={INK} strokeWidth="1.05" />
      <path
        d="M-13 15.5 C-10 9.5 -5.5 8.4 0 8.4 C5.5 8.4 10 9.5 13 15.5 Z"
        fill={BLUE}
        stroke={INK}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Red pedestal foot rim */}
      <rect x="-14" y="14.5" width="28" height="3.2" rx="1.2" fill={RED} stroke={INK} strokeWidth="1" />
    </g>
  );
}

/** Exact Ace (1) of Kbas from the photo: grand multi-tiered yellow, blue & red Moroccan urn */
function KbasAceArt() {
  return (
    <g transform="translate(50, 82)">
      {/* Blue trefoil finial knob at top */}
      <path
        d="M-5 -51 C-7 -58 0 -63 0 -63 C0 -63 7 -58 5 -51 Z"
        fill={BLUE}
        stroke={INK}
        strokeWidth="1.2"
      />
      {/* Crimson & yellow upper crown cap */}
      <path
        d="M-12 -42 C-11 -49 -6 -52 0 -52 C6 -52 11 -49 12 -42 Z"
        fill={RED}
        stroke={INK}
        strokeWidth="1.2"
      />
      <rect x="-13" y="-42.5" width="26" height="5" rx="2" fill={YELLOW} stroke={INK} strokeWidth="1.15" />

      {/* Ornate domed yellow upper vessel with vertical ribbing */}
      <path
        d="M-32 -8 C-30 -27 -18 -37.5 0 -37.5 C18 -37.5 30 -27 32 -8 Z"
        fill={YELLOW}
        stroke={INK}
        strokeWidth="1.35"
      />
      <path d="M-21 -30 L-24 -8 M-11 -35 L-13 -8 M0 -37 L0 -8 M11 -35 L13 -8 M21 -30 L24 -8" stroke={INK} strokeWidth="0.85" />

      {/* Central crimson scalloped belt */}
      <path
        d="M-34 -8 H34 C33 -1 30 3 27 5 H-27 C-30 3 -33 -1 -34 -8 Z"
        fill={RED}
        stroke={INK}
        strokeWidth="1.3"
      />
      <path d="M-31 -3.5 Q-22 1 -14 -3.5 Q-7 1 0 -3.5 Q7 1 14 -3.5 Q22 1 31 -3.5" stroke={YELLOW_LIGHT} strokeWidth="1.3" fill="none" />

      {/* Plush cobalt-blue lower bowl */}
      <path
        d="M-29 5 H29 C26 18 16 25 8 28 H-8 C-16 25 -26 18 -29 5 Z"
        fill={BLUE}
        stroke={INK}
        strokeWidth="1.35"
      />
      <path d="M-19 6 C-16 16 -10 22 -5 27 M0 6 V27 M19 6 C16 16 10 22 5 27" stroke={INK} strokeWidth="0.85" />

      {/* Yellow stem & dramatic blue/red tiered pedestal base */}
      <rect x="-10" y="28" width="20" height="7" rx="2" fill={YELLOW} stroke={INK} strokeWidth="1.2" />
      <path
        d="M-22 46 C-18 37 -12 35 0 35 C12 35 18 37 22 46 Z"
        fill={RED}
        stroke={INK}
        strokeWidth="1.25"
      />
      <path d="M-28 54 L-23 46 H23 L28 54 Z" fill={BLUE} stroke={INK} strokeWidth="1.25" />
      <rect x="-30" y="53.5" width="60" height="5.5" rx="1.5" fill={YELLOW} stroke={INK} strokeWidth="1.25" />
    </g>
  );
}

function KbasPipCard({ rank }: { rank: 1 | 2 | 3 | 4 | 5 | 6 | 7 }) {
  if (rank === 1) return <KbasAceArt />;

  if (rank === 2) {
    // Photo: Two wide chalices with ornate red/yellow/blue floral scroll between them
    return (
      <g>
        <CupPip x={50} y={41} scale={1.5} />
        {/* Decorative center scroll */}
        <g transform="translate(50, 81)">
          <path d="M-34 -7 C-22 -14 -8 -10 0 -1 C8 -10 22 -14 34 -7 C24 1 12 3 0 1 C-12 3 -24 1 -34 -7 Z" fill={YELLOW} stroke={INK} strokeWidth="1" />
          <path d="M-16 2 C-10 -6 -3 -8 0 -1 C3 -8 10 -6 16 2 C9 6 4 6 0 2 C-4 6 -9 6 -16 2 Z" fill={RED} stroke={INK} strokeWidth="1" />
          <circle cx="-28" cy="4" r="4" fill={BLUE} stroke={INK} strokeWidth="0.9" />
          <circle cx="28" cy="4" r="4" fill={BLUE} stroke={INK} strokeWidth="0.9" />
        </g>
        <CupPip x={50} y={121} scale={1.5} />
      </g>
    );
  }

  if (rank === 3) {
    // Photo: Diagonal/staggered trio (top-right, mid-left, bottom-right)
    return (
      <g>
        <CupPip x={68} y={40} scale={1.15} />
        <CupPip x={32} y={81} scale={1.15} />
        <CupPip x={68} y={122} scale={1.15} />
      </g>
    );
  }

  if (rank === 4) {
    // Photo: 4 corner cups around iconic red/yellow ribbon oval centerpiece ("Litho Cartes")
    return (
      <g>
        <CupPip x={28} y={37} scale={0.98} />
        <CupPip x={72} y={37} scale={0.98} />
        {/* Vintage Moroccan ribbon oval centerpiece */}
        <g transform="translate(50, 81)">
          <ellipse cx="0" cy="0" rx="28" ry="18.5" fill={RED} stroke={INK} strokeWidth="1.2" />
          <ellipse cx="0" cy="0" rx="22" ry="13.5" fill={PAPER} stroke={YELLOW} strokeWidth="1.8" />
          <ellipse cx="0" cy="0" rx="20.5" ry="12" fill="none" stroke={INK} strokeWidth="0.8" />
          <path d="M-28 -4 L-33 -9 L-25 -10 Z M28 -4 L33 -9 L25 -10 Z" fill={BLUE} stroke={INK} strokeWidth="0.85" />
          <path d="M-28 4 L-33 9 L-25 10 Z M28 4 L33 9 L25 10 Z" fill={BLUE} stroke={INK} strokeWidth="0.85" />
          <text
            x="0"
            y="-1.5"
            textAnchor="middle"
            fill={INK}
            fontSize="6.5"
            fontStyle="italic"
            fontWeight="700"
            fontFamily="Georgia, serif"
          >
            Litho
          </text>
          <text
            x="0"
            y="6.2"
            textAnchor="middle"
            fill={INK}
            fontSize="6.2"
            fontStyle="italic"
            fontWeight="700"
            fontFamily="Georgia, serif"
          >
            Cartes
          </text>
        </g>
        <CupPip x={28} y={125} scale={0.98} />
        <CupPip x={72} y={125} scale={0.98} />
      </g>
    );
  }

  if (rank === 5) {
    // Photo: 2 top, 1 center, 2 bottom
    return (
      <g>
        <CupPip x={28} y={38} scale={1.06} />
        <CupPip x={72} y={38} scale={1.06} />
        <CupPip x={50} y={81} scale={1.08} />
        <CupPip x={28} y={124} scale={1.06} />
        <CupPip x={72} y={124} scale={1.06} />
      </g>
    );
  }

  if (rank === 6) {
    // Photo: Two neat columns of 3 cups
    return (
      <g>
        <CupPip x={29} y={40} scale={1.02} />
        <CupPip x={71} y={40} scale={1.02} />
        <CupPip x={29} y={81} scale={1.02} />
        <CupPip x={71} y={81} scale={1.02} />
        <CupPip x={29} y={122} scale={1.02} />
        <CupPip x={71} y={122} scale={1.02} />
      </g>
    );
  }

  // Rank 7: Two columns of 3 cups + 1 center cup nestled cleanly above middle
  return (
    <g>
      <CupPip x={24} y={37} scale={0.8} />
      <CupPip x={76} y={37} scale={0.8} />
      <CupPip x={50} y={60} scale={0.8} />
      <CupPip x={24} y={86} scale={0.8} />
      <CupPip x={76} y={86} scale={0.8} />
      <CupPip x={24} y={127} scale={0.8} />
      <CupPip x={76} y={127} scale={0.8} />
    </g>
  );
}

// ============================================================================
// COURT FIGURES (10 SOTA, 11 CABALLO ON BLUE HORSE, 12 REY) — MATCHING PHOTO
// ============================================================================

function HeldCourtEmblem({
  suit,
  rank,
}: {
  suit: Hez2Suit;
  rank: 10 | 11 | 12;
}) {
  if (suit === 'zrawet') {
    if (rank === 10) {
      return <ClubPip color="red" budA="blue" budB="yellow" x={23} y={76} scale={1.25} rotate={-14} />;
    }
    if (rank === 11) {
      return <ClubPip color="blue" budA="red" budB="yellow" x={22} y={63} scale={1.15} rotate={-18} />;
    }
    return <ClubPip color="red" budA="blue" budB="yellow" x={20} y={69} scale={1.2} rotate={-10} />;
  }

  if (suit === 'sif') {
    if (rank === 10) {
      return <SwordPip x={24} y={64} scaleX={1.0} scaleY={1.2} rotate={148} />;
    }
    if (rank === 11) {
      return <SwordPip x={25} y={55} scaleX={0.95} scaleY={1.15} rotate={142} />;
    }
    return <SwordPip x={24} y={63} scaleX={1.0} scaleY={1.2} rotate={152} />;
  }

  if (suit === 'dheb') {
    if (rank === 10) {
      return <CoinPip x={24} y={41} r={12.5} />;
    }
    if (rank === 11) {
      return <CoinPip x={23} y={40} r={12} />;
    }
    return <CoinPip x={23} y={44} r={12.5} />;
  }

  // Kbas (Cups)
  if (rank === 10) {
    return <CupPip x={25} y={43} scale={0.78} />;
  }
  if (rank === 11) {
    return <CupPip x={24} y={40} scale={0.74} />;
  }
  return <CupPip x={24} y={44} scale={0.76} />;
}

/** 10 (Sota): Standing young page in red flat cap, belted red/yellow tunic, blue/yellow leggings */
function CourtSotaSvg({ suit }: { suit: Hez2Suit }) {
  const leggingsColor = suit === 'dheb' ? YELLOW : BLUE;
  const sleeveColor = suit === 'zrawet' ? YELLOW : BLUE;

  return (
    <g>
      {/* Yellow vintage ground strip */}
      <rect x="7.6" y="136" width="84.8" height="17.4" fill={YELLOW} opacity="0.62" />
      <line x1="7.6" y1="136" x2="92.4" y2="136" stroke={INK} strokeWidth="0.9" />

      {/* Legs & buckled shoes */}
      <path d="M40 105 L36 138 L44 138 L49 108 Z" fill={leggingsColor} stroke={INK} strokeWidth="1.2" />
      <path d="M55 105 L58 138 L66 138 L63 105 Z" fill={leggingsColor} stroke={INK} strokeWidth="1.2" />
      <path d="M36 137 L27 143 L44 143 Z" fill={RED} stroke={INK} strokeWidth="1.15" strokeLinejoin="round" />
      <path d="M58 137 L69 143 L57 143 Z" fill={RED} stroke={INK} strokeWidth="1.15" strokeLinejoin="round" />

      {/* Striped red & yellow trunk hose */}
      <path
        d="M35 88 H68 C70 98 67 108 59 109 H42 C34 108 33 98 35 88 Z"
        fill={RED}
        stroke={INK}
        strokeWidth="1.25"
      />
      <path d="M42 89 V108 M49 89 V108 M56 89 V108 M62 89 V108" stroke={YELLOW} strokeWidth="1.6" />

      {/* Puffed right & left arms */}
      <path
        d="M65 53 C77 56 83 68 79 81 C74 84 68 80 65 73 Z"
        fill={sleeveColor}
        stroke={INK}
        strokeWidth="1.2"
      />
      <path
        d="M37 53 C27 56 21 63 23 73 C28 74 34 70 38 64 Z"
        fill={sleeveColor}
        stroke={INK}
        strokeWidth="1.2"
      />
      {/* Hands */}
      <circle cx="25" cy="68" r="4.2" fill={SKIN} stroke={INK} strokeWidth="1" />
      <circle cx="71" cy="79" r="4.2" fill={SKIN} stroke={INK} strokeWidth="1" />

      {/* Belted crimson & yellow doublet tunic */}
      <path
        d="M36 51 C42 48 60 48 66 51 L69 89 H34 Z"
        fill={RED}
        stroke={INK}
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      {/* Yellow collar, center sash & studded waist belt */}
      <path d="M43 50 L51 64 L59 50 Z" fill={YELLOW} stroke={INK} strokeWidth="1" />
      <rect x="34.5" y="79" width="34" height="6.5" fill={YELLOW} stroke={INK} strokeWidth="1.1" />
      <line x1="36" y1="82.2" x2="67" y2="82.2" stroke={INK} strokeWidth="0.9" strokeDasharray="3 2.5" />

      {/* Head & vintage bob hair */}
      <path d="M40 34 C37 41 38 48 42 50 H60 C64 48 65 41 62 34 Z" fill={INK} />
      <ellipse cx="51" cy="40" rx="8.8" ry="10.2" fill={SKIN} stroke={INK} strokeWidth="1.15" />
      <circle cx="48" cy="38.5" r="1.1" fill={INK} />
      <circle cx="54" cy="38.5" r="1.1" fill={INK} />
      <path d="M51 39.5 V43 M48.5 45.5 Q51 47.2 53.5 45.5" stroke={INK} strokeWidth="0.95" fill="none" />

      {/* Iconic red flat cap with blue rim */}
      <path
        d="M37 31 C40 23 62 23 66 31 C61 33 41 33 37 31 Z"
        fill={RED}
        stroke={INK}
        strokeWidth="1.2"
      />
      <path d="M35 31.5 Q51 35 68 31.5 L65 28.5 Q51 31.5 38 28.5 Z" fill={BLUE} stroke={INK} strokeWidth="1.05" />

      {/* Suit Emblem held by the Page */}
      <HeldCourtEmblem suit={suit} rank={10} />
    </g>
  );
}

/** 11 (Caballo — Wish Card): Rider in red/yellow coat mounted on rearing cobalt-blue horse */
function CourtCaballoSvg({ suit }: { suit: Hez2Suit }) {
  return (
    <g>
      {/* Yellow vintage ground strip */}
      <rect x="7.6" y="136" width="84.8" height="17.4" fill={YELLOW} opacity="0.62" />
      <line x1="7.6" y1="136" x2="92.4" y2="136" stroke={INK} strokeWidth="0.9" />

      {/* Rearing Cobalt-Blue Horse (signature Moroccan Carta Caballo!) */}
      <g>
        {/* Flowing tail */}
        <path
          d="M21 102 C12 106 10 122 15 134 C19 128 22 118 24 109 Z"
          fill={BLUE_DARK}
          stroke={INK}
          strokeWidth="1.15"
        />
        {/* Back hind legs planted on ground */}
        <path d="M24 114 L18 142 L26 142 L34 118 Z" fill={BLUE} stroke={INK} strokeWidth="1.2" />
        <path d="M33 116 L33 142 L41 142 L42 118 Z" fill={BLUE_DARK} stroke={INK} strokeWidth="1.2" />
        {/* Raised rearing forelegs */}
        <path
          d="M65 103 C75 103 83 112 85 123 L78 126 C75 117 69 113 61 112 Z"
          fill={BLUE}
          stroke={INK}
          strokeWidth="1.2"
        />
        <path
          d="M61 108 C70 116 74 127 72 137 L65 137 C66 128 62 119 54 114 Z"
          fill={BLUE_DARK}
          stroke={INK}
          strokeWidth="1.2"
        />
        {/* Horse barrel & arched neck + head */}
        <path
          d="M20 100 C21 86 35 83 54 85 C63 75 68 62 74 56 C78 52 84 55 88 64 C90 69 87 75 82 76 C77 76 75 72 74 75 C73 86 73 98 69 109 C57 118 33 119 20 109 Z"
          fill={BLUE}
          stroke={INK}
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        {/* Horse mane, eye & red/yellow bridle */}
        <path d="M62 76 C65 65 70 57 74 54" stroke={INK} strokeWidth="2.2" strokeLinecap="round" fill="none" />
        <circle cx="80.5" cy="64.5" r="1.4" fill={PAPER} stroke={INK} strokeWidth="0.7" />
        <path d="M74 61 L86 71 M72 69 L83 73" stroke={RED} strokeWidth="1.4" />
        {/* Red & yellow scalloped saddlecloth */}
        <path
          d="M27 86 H59 L56 105 C49 109 37 109 29 104 Z"
          fill={RED}
          stroke={INK}
          strokeWidth="1.15"
        />
        <path d="M29 101 Q36 106 43 101 Q50 106 57 101" stroke={YELLOW} strokeWidth="2" fill="none" />
      </g>

      {/* Mounted Rider in red & yellow coat + yellow boots */}
      <path d="M47 93 L53 119 L62 121 L59 125 L48 123 L41 96 Z" fill={YELLOW} stroke={INK} strokeWidth="1.15" />
      <path
        d="M36 53 C43 49 56 49 62 54 L64 90 C55 95 40 94 33 88 Z"
        fill={RED}
        stroke={INK}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      {/* Yellow diagonal sash & trim */}
      <path d="M40 53 L59 87" stroke={YELLOW} strokeWidth="4.2" />
      <path d="M40 53 L59 87" stroke={INK} strokeWidth="0.9" fill="none" />
      {/* Rider arm */}
      <path d="M36 56 L26 65 L32 72 L42 64 Z" fill={YELLOW} stroke={INK} strokeWidth="1.1" />
      <circle cx="27" cy="67" r="3.8" fill={SKIN} stroke={INK} strokeWidth="1" />

      {/* Rider Head & Red Flat Cap */}
      <path d="M40 35 C38 42 39 48 43 50 H57 C61 48 62 42 60 35 Z" fill={INK} />
      <ellipse cx="50" cy="40.5" rx="8" ry="9.2" fill={SKIN} stroke={INK} strokeWidth="1.1" />
      <circle cx="47.5" cy="39" r="1.05" fill={INK} />
      <circle cx="53" cy="39" r="1.05" fill={INK} />
      <path d="M48 45 Q50.5 46.5 53 45" stroke={INK} strokeWidth="0.9" fill="none" />
      <path d="M37 31.5 C40 24.5 60 24.5 64 31.5 C58 33.5 42 33.5 37 31.5 Z" fill={RED} stroke={INK} strokeWidth="1.15" />
      <path d="M35 32 Q50 35 65 32" stroke={YELLOW} strokeWidth="2.1" fill="none" />

      {/* Suit Emblem held aloft */}
      <HeldCourtEmblem suit={suit} rank={11} />
    </g>
  );
}

/** 12 (Rey): Standing crowned sovereign king in floor-length crimson-red & cobalt-blue royal mantle */
function CourtReySvg({ suit }: { suit: Hez2Suit }) {
  return (
    <g>
      {/* Yellow vintage ground strip */}
      <rect x="7.6" y="138" width="84.8" height="15.4" fill={YELLOW} opacity="0.62" />
      <line x1="7.6" y1="138" x2="92.4" y2="138" stroke={INK} strokeWidth="0.9" />

      {/* Sweeping floor-length crimson-red royal mantle */}
      <path
        d="M32 54 C40 49 62 49 70 54 C81 66 86 104 88 145 H14 C16 104 22 66 32 54 Z"
        fill={RED}
        stroke={INK}
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      {/* Rich cobalt-blue inner royal robe panels */}
      <path d="M34 56 L22 144 H42 L47 82 Z" fill={BLUE} stroke={INK} strokeWidth="1.1" />
      <path d="M68 56 L80 144 H60 L55 82 Z" fill={BLUE} stroke={INK} strokeWidth="1.1" />
      {/* Center crimson brocade panel & wide ochre-yellow embroidered borders */}
      <path d="M42 54 H60 L64 144 H38 Z" fill={RED} stroke={INK} strokeWidth="1.15" />
      <path d="M34 55 L20 144 M68 55 L82 144" stroke={YELLOW} strokeWidth="4.2" />
      <path d="M34 55 L20 144 M68 55 L82 144" stroke={INK} strokeWidth="0.9" strokeDasharray="3 2.5" />
      <rect x="37" y="79" width="28" height="6.8" fill={YELLOW} stroke={INK} strokeWidth="1.1" />
      <path d="M44 54 L51 70 L58 54 Z" fill={YELLOW} stroke={INK} strokeWidth="1" />

      {/* Sleeves & royal hands */}
      <path d="M29 58 C20 64 17 75 21 84 L31 80 Z" fill={YELLOW} stroke={INK} strokeWidth="1.1" />
      <path d="M73 58 C82 64 85 75 81 84 L71 80 Z" fill={YELLOW} stroke={INK} strokeWidth="1.1" />
      <circle cx="25" cy="80" r="4" fill={SKIN} stroke={INK} strokeWidth="1" />
      <circle cx="77" cy="80" r="4" fill={SKIN} stroke={INK} strokeWidth="1" />

      {/* For Kbas-12 King, add iconic little golden star scepter in right hand (matches photo!) */}
      {suit === 'kbas' && (
        <g transform="translate(80, 56)">
          <line x1="0" y1="22" x2="2" y2="-10" stroke={INK} strokeWidth="1.5" />
          <path
            d="M2 -18 L4 -12 L10 -10 L4 -8 L2 -2 L0 -8 L-6 -10 L0 -12 Z"
            fill={YELLOW}
            stroke={INK}
            strokeWidth="0.95"
          />
        </g>
      )}

      {/* Sovereign Head, Shoulder Hair & Regal Beard */}
      <path d="M38 35 C34 43 35 52 40 54 H62 C67 52 68 43 64 35 Z" fill={INK} />
      <ellipse cx="51" cy="41.5" rx="9" ry="10.2" fill={SKIN} stroke={INK} strokeWidth="1.15" />
      <circle cx="48" cy="39.5" r="1.1" fill={INK} />
      <circle cx="54" cy="39.5" r="1.1" fill={INK} />
      <path d="M45 45.5 C47 50 55 50 57 45.5" stroke={INK} strokeWidth="1.2" fill="none" />
      <path d="M48.5 45.5 Q51 47 53.5 45.5" stroke={INK} strokeWidth="0.9" fill="none" />

      {/* Tall 5-Point Golden Royal Crown */}
      <path
        d="M36 33 L34 21 L41 27 L46 19 L51 26 L56 19 L61 27 L68 21 L66 33 Z"
        fill={YELLOW}
        stroke={INK}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <circle cx="34" cy="20" r="1.4" fill={YELLOW} stroke={INK} strokeWidth="0.8" />
      <circle cx="46" cy="18" r="1.4" fill={YELLOW} stroke={INK} strokeWidth="0.8" />
      <circle cx="56" cy="18" r="1.4" fill={YELLOW} stroke={INK} strokeWidth="0.8" />
      <circle cx="68" cy="20" r="1.4" fill={YELLOW} stroke={INK} strokeWidth="0.8" />
      <rect x="36" y="31.5" width="30" height="3.2" fill={RED} stroke={INK} strokeWidth="0.9" />

      {/* Suit Emblem held by the King */}
      <HeldCourtEmblem suit={suit} rank={12} />
    </g>
  );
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
// LUXURY MOROCCAN 8-POINT STAR LATTICE CARD BACK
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
// AUTHENTIC VINTAGE ACE (`1`) SUIT BADGE (Suit Picker, Active Suit Pill & Rules)
// Uses the exact same vintage Moroccan SVG Ace artwork for each suit!
// ============================================================================

export function SuitGlyphSvg({
  suit,
  className = 'w-6 h-6',
}: {
  suit: Hez2Suit;
  className?: string;
}) {
  return (
    <svg viewBox="6 10 88 142" className={className} fill="none" aria-hidden="true">
      {suit === 'dheb' && <DhebAceArt />}
      {suit === 'kbas' && <KbasAceArt />}
      {suit === 'sif' && <SifAceArt />}
      {suit === 'zrawet' && <ZrawetAceArt />}
    </svg>
  );
}

export const SuitAceBadge = memo(function SuitAceBadge({
  suit,
  className = 'w-6 h-6',
}: {
  suit: Hez2Suit;
  className?: string;
}) {
  const pal = HEZ2_SUIT_PALETTE[suit];

  return (
    <span
      data-testid={`hez2-suit-ace-${suit}`}
      data-sprite-mode="vintage-svg-ace"
      style={{ borderColor: pal.softBorder, backgroundColor: PAPER }}
      className={`relative inline-flex items-center justify-center rounded-full overflow-hidden border-[1.5px] shadow-[inset_0_1px_2px_rgba(255,255,255,0.85),0_2px_5px_rgba(35,28,20,0.22)] shrink-0 p-[3px] ${className}`}
    >
      <SuitGlyphSvg suit={suit} className="w-full h-full" />
    </span>
  );
});

// ============================================================================
// MAIN 40-CARD AUTHENTIC MOROCCAN CARTA COMPONENT (`aspect-[2/3.25]`)
// ============================================================================

function AuthenticMoroccanCartaFaceSvg({ card }: { card: Hez2Card }) {
  const isCourt = card.rank === 10 || card.rank === 11 || card.rank === 12;

  return (
    <svg viewBox="0 0 100 162" className="w-full h-full block select-none" fill="none" aria-hidden="true">
      <MoroccanPintaFrame suit={card.suit} />

      {isCourt ? (
        card.rank === 10 ? (
          <CourtSotaSvg suit={card.suit} />
        ) : card.rank === 11 ? (
          <CourtCaballoSvg suit={card.suit} />
        ) : (
          <CourtReySvg suit={card.suit} />
        )
      ) : card.suit === 'zrawet' ? (
        <ZrawetPipCard rank={card.rank as 1 | 2 | 3 | 4 | 5 | 6 | 7} />
      ) : card.suit === 'sif' ? (
        <SifPipCard rank={card.rank as 1 | 2 | 3 | 4 | 5 | 6 | 7} />
      ) : card.suit === 'dheb' ? (
        <DhebPipCard rank={card.rank as 1 | 2 | 3 | 4 | 5 | 6 | 7} />
      ) : (
        <KbasPipCard rank={card.rank as 1 | 2 | 3 | 4 | 5 | 6 | 7} />
      )}

      {/* Render corner indices on top so bottom-right 10/11/12 stay razor-crisp over ground strips */}
      <MoroccanCornerIndices rank={card.rank} />
    </svg>
  );
}

export interface CartaCardProps {
  card?: Hez2Card;
  faceDown?: boolean;
  className?: string;
  showPowerBadge?: boolean;
}

/**
 * Authentic 40-card Moroccan Carta / Ronda playing card rendered in crisp inline SVG.
 * Faithfully matches the vintage Moroccan Litho Cartes deck (crimson red, cobalt blue,
 * ochre yellow, black ink outlines, exact 0/1/2/3 pinta breaks, pip layouts 1–7,
 * and royal court figures 10 Sota, 11 Caballo on blue horse, 12 Rey).
 */
export const CartaCard = memo(function CartaCard({
  card,
  faceDown = false,
  className = 'w-[74px]',
  showPowerBadge = true,
}: CartaCardProps) {
  return (
    <div
      data-carta-render={faceDown || !card ? 'back' : 'vintage-carta-svg'}
      className={`relative aspect-[2/3.25] rounded-[10px] p-[2px] bg-[#FAF6EC] border border-[#DDD2BE] shadow-[0_6px_14px_rgba(35,28,20,0.28),0_1px_2px_rgba(35,28,20,0.16)] select-none ${className}`}
    >
      <div className="relative w-full h-full overflow-hidden rounded-[8px] bg-[#F4F1E8]">
        {faceDown || !card ? (
          <MoroccanCardBackSvg />
        ) : (
          <AuthenticMoroccanCartaFaceSvg card={card} />
        )}

        {/* Subtle tactile top-edge specular sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[24%] bg-gradient-to-b from-white/35 via-white/8 to-transparent"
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
 * Lobby Preview Card for Hez 2:
 * Honey-oak wood rails, slate-teal felt, fanned authentic Moroccan Carta cards
 * (7 of Dheb & 11 of Sif on cobalt-blue horse + star-lattice back), and glossy coral "+2" badge.
 */
export function Hez2LobbyCardSvg({ className = 'w-full h-36' }: { className?: string }) {
  return (
    <svg viewBox="0 0 260 154" className={className} fill="none" aria-hidden="true">
      <rect width="260" height="154" fill="#FAF7F2" />

      {/* Warm Honey-Oak 3D Card Table Frame */}
      <rect x="10" y="10" width="240" height="134" rx="22" fill="#8B552B" />
      <rect x="13" y="12" width="234" height="128" rx="20" fill="#B57845" stroke="#7A4922" strokeWidth="1.5" />
      <path d="M130 14 L132.2 17 L130 20 L127.8 17 Z" fill="#F2D27C" />
      <path d="M130 134 L132.2 137 L130 140 L127.8 137 Z" fill="#F2D27C" />
      <path d="M18 77 L21 74.8 L24 77 L21 79.2 Z" fill="#F2D27C" />
      <path d="M236 77 L239 74.8 L242 77 L239 79.2 Z" fill="#F2D27C" />

      {/* Slate-Teal Felt Surface */}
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
      <g transform="translate(54, 35) rotate(-14)">
        <rect x="2" y="4" width="52" height="82" rx="6" fill="#1F3E46" opacity="0.35" />
        <rect x="0" y="0" width="52" height="82" rx="6" fill="#FAF6EC" stroke="#D7CCB8" strokeWidth="1.3" />
        <rect x="4" y="4" width="44" height="74" rx="3.5" fill="#4B8996" stroke="#D6A946" strokeWidth="0.9" />
        <g transform="translate(26, 41)">
          <rect x="-7" y="-7" width="14" height="14" fill="#D6A946" />
          <rect x="-7" y="-7" width="14" height="14" transform="rotate(45)" fill="#D6A946" />
          <circle cx="0" cy="0" r="3.6" fill="#4B8996" />
        </g>
      </g>

      {/* Center Hero Card: Authentic 7 of Dheb (Coins) */}
      <g transform="translate(96, 28) rotate(-3)">
        <rect x="2" y="5" width="56" height="88" rx="6" fill="#1F3E46" opacity="0.38" />
        <rect x="0" y="0" width="56" height="88" rx="6" fill={PAPER} stroke={YELLOW} strokeWidth="1.6" />
        <g transform="scale(0.56, 0.543)">
          <MoroccanPintaFrame suit="dheb" />
          <DhebPipCard rank={7} />
          <MoroccanCornerIndices rank={7} />
        </g>
      </g>

      {/* Right Fanned Card: Authentic 11 of Sif (Caballo on Cobalt-Blue Horse) */}
      <g transform="translate(148, 34) rotate(13)">
        <rect x="2" y="5" width="54" height="86" rx="6" fill="#1F3E46" opacity="0.38" />
        <rect x="0" y="0" width="54" height="86" rx="6" fill={PAPER} stroke="#D8CEBC" strokeWidth="1.4" />
        <g transform="scale(0.54, 0.53)">
          <MoroccanPintaFrame suit="sif" />
          <CourtCaballoSvg suit="sif" />
          <MoroccanCornerIndices rank={11} />
        </g>
      </g>

      {/* Glossy Coral 3D "+2" Attack Pill */}
      <g transform="translate(178, 92)">
        <rect x="1" y="4" width="46" height="26" rx="13" fill="#A82219" />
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
