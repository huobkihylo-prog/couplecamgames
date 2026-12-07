import { useId } from 'react';
import { Check } from 'lucide-react';
import type { ScoreboardGameKey } from '../game/scoreboard';

export type LobbyGameKey = ScoreboardGameKey | 'onebody' | 'kitchen';

export interface GameBannerCardProps {
  gameKey: LobbyGameKey;
  title: string;
  genreTag: string;
  playersBadge: string;
  selectedLabel: string;
  selected: boolean;
  isRtl?: boolean;
  onSelect: () => void;
  className?: string;
}

interface BannerTheme {
  bgStyle: string;
  glowStyle: string;
  accentDot: string;
}

const BANNER_THEMES: Record<LobbyGameKey, BannerTheme> = {
  hez2: {
    bgStyle: 'linear-gradient(135deg, #0D3530 0%, #134A42 52%, #185D52 100%)',
    glowStyle:
      'radial-gradient(circle at 82% 24%, rgba(229, 181, 59, 0.34) 0%, rgba(229, 181, 59, 0.08) 44%, transparent 72%)',
    accentDot: '#E5B53B',
  },
  pool: {
    bgStyle: 'linear-gradient(135deg, #092431 0%, #103A4B 52%, #175265 100%)',
    glowStyle:
      'radial-gradient(circle at 80% 22%, rgba(125, 224, 235, 0.28) 0%, rgba(229, 181, 59, 0.14) 46%, transparent 72%)',
    accentDot: '#5CE1E6',
  },
  parcheesi: {
    bgStyle: 'linear-gradient(135deg, #561C24 0%, #7B2627 52%, #A2372A 100%)',
    glowStyle:
      'radial-gradient(circle at 82% 24%, rgba(248, 198, 92, 0.34) 0%, rgba(255, 94, 77, 0.14) 48%, transparent 74%)',
    accentDot: '#F6C65A',
  },
  monopoly: {
    bgStyle: 'linear-gradient(135deg, #0E2933 0%, #143B3E 52%, #1D524B 100%)',
    glowStyle:
      'radial-gradient(circle at 82% 22%, rgba(235, 196, 102, 0.30) 0%, rgba(45, 178, 140, 0.14) 46%, transparent 72%)',
    accentDot: '#EBC466',
  },
  mirage: {
    bgStyle: 'linear-gradient(135deg, #0A2524 0%, #17203A 50%, #32183B 100%)',
    glowStyle:
      'radial-gradient(circle at 80% 26%, rgba(229, 181, 59, 0.38) 0%, rgba(46, 229, 157, 0.16) 46%, transparent 74%)',
    accentDot: '#E5B53B',
  },
  impostor: {
    bgStyle: 'linear-gradient(135deg, #0F294A 0%, #163E63 48%, #5A1B54 100%)',
    glowStyle:
      'radial-gradient(circle at 80% 24%, rgba(45, 212, 191, 0.42) 0%, rgba(250, 204, 21, 0.24) 44%, rgba(236, 72, 153, 0.14) 72%, transparent 88%)',
    accentDot: '#2DD4BF',
  },
  onebody: {
    bgStyle: 'linear-gradient(135deg, #050914 0%, #0C1B33 52%, #1E113A 100%)',
    glowStyle:
      'radial-gradient(circle at 78% 28%, rgba(34, 211, 238, 0.42) 0%, rgba(232, 121, 249, 0.22) 44%, rgba(229, 181, 59, 0.14) 70%, transparent 88%)',
    accentDot: '#22D3EE',
  },
  kitchen: {
    bgStyle: 'linear-gradient(135deg, #21120B 0%, #3E1D11 52%, #7C2D12 100%)',
    glowStyle:
      'radial-gradient(circle at 76% 32%, rgba(251, 146, 60, 0.45) 0%, rgba(229, 181, 59, 0.26) 45%, rgba(15, 118, 110, 0.16) 72%, transparent 90%)',
    accentDot: '#FB923C',
  },
};

function Hez2BannerArt({ uid, isRtl }: { uid: string; isRtl?: boolean }) {
  const rtlShift = isRtl ? 'translate(-156 0)' : undefined;
  return (
    <svg
      viewBox="0 0 360 220"
      preserveAspectRatio="xMidYMid slice"
      className="w-full h-full"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <pattern id={`zellige-${uid}`} width="44" height="44" patternUnits="userSpaceOnUse">
          <path
            d="M22 2 L27 17 L42 22 L27 27 L22 42 L17 27 L2 22 L17 17 Z"
            stroke="#E5B53B"
            strokeOpacity="0.14"
            strokeWidth="0.9"
            fill="none"
          />
          <circle cx="22" cy="22" r="2.2" fill="#E5B53B" fillOpacity="0.16" />
        </pattern>
        <linearGradient id={`goldCard-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFF0AD" />
          <stop offset="50%" stopColor="#E5B53B" />
          <stop offset="100%" stopColor="#B67C11" />
        </linearGradient>
        <linearGradient id={`cardPaper-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FAF8F2" />
          <stop offset="100%" stopColor="#ECE6D8" />
        </linearGradient>
      </defs>

      {/* Subtle Moroccan Zellige Geometric Lattice */}
      <rect width="360" height="220" fill={`url(#zellige-${uid})`} />

      <g transform={rtlShift}>
      {/* Warm 24K Gold Rim Arc */}
      <circle cx="272" cy="96" r="88" stroke="#E5B53B" strokeOpacity="0.16" strokeWidth="1.2" />
      <circle cx="272" cy="96" r="64" stroke="#FFE49E" strokeOpacity="0.14" strokeWidth="1" strokeDasharray="4 5" />

      {/* Fanned Moroccan Carta Trio (Right-Focused Focal Composition) */}
      {/* Back-Left Card (Cobalt / Sword Suit) */}
      <g transform="translate(208 42) rotate(-18)">
        <rect x="0" y="0" width="70" height="104" rx="9" fill="#082420" fillOpacity="0.35" transform="translate(3 6)" />
        <rect x="0" y="0" width="70" height="104" rx="9" fill={`url(#cardPaper-${uid})`} stroke="#D8CCB6" strokeWidth="1.5" />
        <rect x="5" y="5" width="60" height="94" rx="6" stroke="#1D5B8A" strokeWidth="1.4" strokeOpacity="0.7" />
        <text x="11" y="20" fill="#1D5B8A" fontSize="13" fontWeight="900" fontFamily="Outfit, sans-serif">
          11
        </text>
        <path d="M35 28 L41 56 L35 76 L29 56 Z" fill="#1D5B8A" fillOpacity="0.86" />
        <rect x="27" y="54" width="16" height="4" rx="2" fill="#E5B53B" />
      </g>

      {/* Back-Right Card (Emerald / Club Suit) */}
      <g transform="translate(262 34) rotate(14)">
        <rect x="0" y="0" width="70" height="104" rx="9" fill="#082420" fillOpacity="0.35" transform="translate(3 6)" />
        <rect x="0" y="0" width="70" height="104" rx="9" fill={`url(#cardPaper-${uid})`} stroke="#D8CCB6" strokeWidth="1.5" />
        <rect x="5" y="5" width="60" height="94" rx="6" stroke="#1B7A56" strokeWidth="1.4" strokeOpacity="0.7" />
        <text x="11" y="20" fill="#1B7A56" fontSize="13" fontWeight="900" fontFamily="Outfit, sans-serif">
          6
        </text>
        <circle cx="35" cy="52" r="13" fill="#1B7A56" fillOpacity="0.85" />
        <circle cx="35" cy="52" r="6" fill="#E5B53B" />
      </g>

      {/* Front Hero Card: 7 of Oro (Golden Sun Medallion + +2 Badge) */}
      <g transform="translate(230 30) rotate(-2)">
        <rect x="0" y="0" width="78" height="114" rx="10" fill="#061D1A" fillOpacity="0.45" transform="translate(4 9)" />
        <rect x="0" y="0" width="78" height="114" rx="10" fill={`url(#cardPaper-${uid})`} stroke={`url(#goldCard-${uid})`} strokeWidth="2.2" />
        <rect x="6" y="6" width="66" height="102" rx="6" stroke="#C9921A" strokeWidth="1.3" strokeOpacity="0.85" />
        <text x="12" y="22" fill="#B57B0E" fontSize="14" fontWeight="900" fontFamily="Outfit, sans-serif">
          7
        </text>
        <text x="58" y="102" fill="#B57B0E" fontSize="14" fontWeight="900" fontFamily="Outfit, sans-serif">
          7
        </text>
        {/* Moroccan Oro Sun Medallion */}
        <circle cx="39" cy="57" r="21" fill={`url(#goldCard-${uid})`} stroke="#9E680A" strokeWidth="1.5" />
        <circle cx="39" cy="57" r="14.5" fill="#FFF7D4" stroke="#C8921E" strokeWidth="1.1" />
        <path
          d="M39 45 L42.5 53.5 L51 57 L42.5 60.5 L39 69 L35.5 60.5 L27 57 L35.5 53.5 Z"
          fill="#C8921E"
        />
        {/* Crisp Coral +2 Attack Medallion */}
        <circle cx="67" cy="97" r="14" fill="#FF5E4D" stroke="#FFFDF9" strokeWidth="2.2" />
        <text x="67" y="101.5" textAnchor="middle" fill="#FFFFFF" fontSize="11.5" fontWeight="900" fontFamily="Outfit, sans-serif">
          +2
        </text>
      </g>
      </g>
    </svg>
  );
}

function PoolBannerArt({ uid, isRtl }: { uid: string; isRtl?: boolean }) {
  const rtlShift = isRtl ? 'translate(-148 0)' : undefined;
  return (
    <svg
      viewBox="0 0 360 220"
      preserveAspectRatio="xMidYMid slice"
      className="w-full h-full"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`ball8-${uid}`} cx="36%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#4B5563" />
          <stop offset="35%" stopColor="#171A21" />
          <stop offset="100%" stopColor="#05070B" />
        </radialGradient>
        <radialGradient id={`ballGold-${uid}`} cx="34%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFF0A8" />
          <stop offset="48%" stopColor="#E5B53B" />
          <stop offset="100%" stopColor="#9A640A" />
        </radialGradient>
        <linearGradient id={`cueWood-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#3B1D14" />
          <stop offset="42%" stopColor="#7C4327" />
          <stop offset="68%" stopColor="#E5B53B" />
          <stop offset="100%" stopColor="#F8EBD0" />
        </linearGradient>
      </defs>

      {/* Tournament Baize Table Lines & Diamond Sights */}
      <rect x="18" y="18" width="324" height="184" rx="18" stroke="#7DE0EB" strokeOpacity="0.14" strokeWidth="1.2" />
      <line x1="120" y1="18" x2="120" y2="202" stroke="#7DE0EB" strokeOpacity="0.1" strokeWidth="1" strokeDasharray="5 5" />
      <polygon points="180,18 184,23 180,28 176,23" fill="#E5B53B" fillOpacity="0.35" />
      <polygon points="270,18 274,23 270,28 266,23" fill="#E5B53B" fillOpacity="0.35" />

      {/* Subtle Aim Trajectory Line */}
      <g transform={rtlShift}>
      <line x1="148" y1="142" x2="262" y2="96" stroke="#E5F9FC" strokeOpacity="0.35" strokeWidth="1.6" strokeDasharray="4 5" />
      <circle cx="262" cy="96" r="46" stroke="#7DE0EB" strokeOpacity="0.18" strokeWidth="1.1" />

      {/* Secondary Striped Gold Ball */}
      <g transform="translate(306 58)">
        <ellipse cx="4" cy="24" rx="20" ry="6" fill="#04151E" fillOpacity="0.48" />
        <circle cx="0" cy="0" r="21" fill="#FBF8F1" />
        <path d="M-19 -8 H19 V8 H-19 Z" fill={`url(#ballGold-${uid})`} />
        <circle cx="0" cy="0" r="21" stroke="#08202B" strokeOpacity="0.25" strokeWidth="1.2" />
        <ellipse cx="-6" cy="-8" rx="6" ry="3.5" transform="rotate(-24 -6 -8)" fill="#FFFFFF" fillOpacity="0.6" />
      </g>

      {/* Hero 3D Obsidian 8-Ball */}
      <g transform="translate(258 98)">
        <ellipse cx="5" cy="40" rx="34" ry="10" fill="#04121B" fillOpacity="0.58" />
        <circle cx="0" cy="0" r="38" fill={`url(#ball8-${uid})`} stroke="#E5B53B" strokeOpacity="0.35" strokeWidth="1.4" />
        {/* Specular Studio Light Arc */}
        <path d="M-24 -18 C-16 -30 4 -33 18 -24" stroke="#FFFFFF" strokeOpacity="0.42" strokeWidth="3.5" strokeLinecap="round" />
        <ellipse cx="-14" cy="-16" rx="8" ry="4.5" transform="rotate(-32 -14 -16)" fill="#FFFFFF" fillOpacity="0.36" />
        {/* Center Ivory Medallion & 8 */}
        <circle cx="0" cy="1" r="15.5" fill="#FFFDF8" />
        <text x="0" y="7" textAnchor="middle" fill="#111827" fontSize="18" fontWeight="900" fontFamily="Outfit, sans-serif">
          8
        </text>
      </g>

      {/* Angled Golden-Inlay Pro Cue Stick */}
      <g transform="translate(162 152) rotate(-22)">
        <rect x="-56" y="4" width="166" height="9" rx="4" fill="#04121B" fillOpacity="0.4" />
        <path d="M-58 -5 L92 -2.6 L92 2.6 L-58 5 Z" fill={`url(#cueWood-${uid})`} />
        {/* Gold Collar Ring */}
        <rect x="26" y="-3.6" width="8" height="7.2" fill="#E5B53B" />
        {/* Ivory Ferrule & Blue Chalked Tip */}
        <rect x="92" y="-2.5" width="9" height="5" rx="0.8" fill="#FAF8F2" />
        <path d="M101 -2.4 L106 -1.9 C107.6 -1.1 107.6 1.1 106 1.9 L101 2.4 Z" fill="#38BDF8" />
        {/* Glint Line */}
        <line x1="-50" y1="-2.4" x2="90" y2="-1.2" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.1" />
      </g>
      </g>
    </svg>
  );
}

function ParcheesiBannerArt({ uid, isRtl }: { uid: string; isRtl?: boolean }) {
  const rtlShift = isRtl ? 'translate(-156 0)' : undefined;
  return (
    <svg
      viewBox="0 0 360 220"
      preserveAspectRatio="xMidYMid slice"
      className="w-full h-full"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`dieGold-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFF2B8" />
          <stop offset="48%" stopColor="#E5B53B" />
          <stop offset="100%" stopColor="#AA710D" />
        </linearGradient>
        <linearGradient id={`pawnEmerald-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#43C6A8" />
          <stop offset="55%" stopColor="#177867" />
          <stop offset="100%" stopColor="#0D433A" />
        </linearGradient>
        <linearGradient id={`pawnCoral-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FF9788" />
          <stop offset="55%" stopColor="#FF5E4D" />
          <stop offset="100%" stopColor="#B82A1D" />
        </linearGradient>
      </defs>

      {/* Architectural Quadrant Board Track Geometry */}
      <g transform={rtlShift}>
      <g opacity="0.22" stroke="#FCE59B" strokeWidth="1.2">
        <rect x="206" y="18" width="132" height="132" rx="16" />
        <line x1="272" y1="18" x2="272" y2="150" />
        <line x1="206" y1="84" x2="338" y2="84" />
        <polygon points="272,62 294,84 272,106 250,84" fill="#E5B53B" fillOpacity="0.24" />
      </g>

      {/* Secondary Coral Sculpted Pawn */}
      <g transform="translate(228 66)">
        <ellipse cx="0" cy="56" rx="18" ry="6" fill="#2A0B0F" fillOpacity="0.45" />
        <path d="M-15 54 C-15 44 -8 38 -6 22 L6 22 C8 38 15 44 15 54 Z" fill={`url(#pawnCoral-${uid})`} stroke="#FFD0C7" strokeOpacity="0.55" strokeWidth="1" />
        <circle cx="0" cy="14" r="12" fill={`url(#pawnCoral-${uid})`} stroke="#FFE0D9" strokeOpacity="0.65" strokeWidth="1" />
        <ellipse cx="-4" cy="10" rx="3.5" ry="2.2" transform="rotate(-28 -4 10)" fill="#FFFFFF" fillOpacity="0.55" />
      </g>

      {/* Hero Emerald Sculpted Pawn */}
      <g transform="translate(264 52)">
        <ellipse cx="0" cy="68" rx="22" ry="7" fill="#2A0B0F" fillOpacity="0.52" />
        <path d="M-19 65 C-19 52 -10 44 -8 24 L8 24 C10 44 19 52 19 65 Z" fill={`url(#pawnEmerald-${uid})`} stroke="#B8F5E6" strokeOpacity="0.55" strokeWidth="1.1" />
        <rect x="-11" y="22" width="22" height="4.5" rx="2.2" fill="#E5B53B" />
        <circle cx="0" cy="12" r="14" fill={`url(#pawnEmerald-${uid})`} stroke="#E5B53B" strokeOpacity="0.7" strokeWidth="1.2" />
        <ellipse cx="-5" cy="7" rx="4.2" ry="2.5" transform="rotate(-28 -5 7)" fill="#FFFFFF" fillOpacity="0.58" />
      </g>

      {/* Tilted 24K Golden Die Showing 5 */}
      <g transform="translate(292 86) rotate(14)">
        <rect x="2" y="6" width="46" height="46" rx="11" fill="#2A0B0F" fillOpacity="0.48" />
        <rect x="0" y="0" width="46" height="46" rx="11" fill={`url(#dieGold-${uid})`} stroke="#FFF6D1" strokeWidth="1.6" />
        <circle cx="13" cy="13" r="3.6" fill="#462A04" />
        <circle cx="33" cy="13" r="3.6" fill="#462A04" />
        <circle cx="23" cy="23" r="3.6" fill="#462A04" />
        <circle cx="13" cy="33" r="3.6" fill="#462A04" />
        <circle cx="33" cy="33" r="3.6" fill="#462A04" />
      </g>
      </g>
    </svg>
  );
}

function MonopolyBannerArt({ uid, isRtl }: { uid: string; isRtl?: boolean }) {
  const rtlShift = isRtl ? 'translate(-156 0)' : undefined;
  return (
    <svg
      viewBox="0 0 360 220"
      preserveAspectRatio="xMidYMid slice"
      className="w-full h-full"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`crestGold-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFF0B0" />
          <stop offset="50%" stopColor="#E5B53B" />
          <stop offset="100%" stopColor="#B0770F" />
        </linearGradient>
        <linearGradient id={`skyline-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#EBC466" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#EBC466" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {/* Subtle Art-Deco Architectural Skyline Silhouette */}
      <g transform={rtlShift}>
      <path
        d="M148 164 V112 H166 V94 H182 V112 H198 V74 H218 V56 H228 V74 H246 V102 H268 V64 H292 V46 H304 V64 H324 V96 H344 V164 Z"
        fill={`url(#skyline-${uid})`}
      />

      {/* Beveled Champagne Gold Estate Crest */}
      <g transform="translate(264 92)">
        <polygon points="0,-54 54,0 0,54 -54,0" fill="#0B2228" fillOpacity="0.55" stroke={`url(#crestGold-${uid})`} strokeWidth="2.2" />
        <polygon points="0,-45 45,0 0,45 -45,0" fill="none" stroke="#FFF2B8" strokeOpacity="0.35" strokeWidth="1" />

        {/* Grand Hotel / Estate Silhouette inside Crest */}
        <path d="M-24 20 V-4 L0 -22 L24 -4 V20 Z" fill={`url(#crestGold-${uid})`} />
        <path d="M-28 -2 L0 -25 L28 -2" stroke="#FFF6D1" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        {/* Windows */}
        <rect x="-14" y="0" width="6" height="7" rx="1.2" fill="#102C36" />
        <rect x="-3" y="0" width="6" height="7" rx="1.2" fill="#102C36" />
        <rect x="8" y="0" width="6" height="7" rx="1.2" fill="#102C36" />
        <rect x="-4" y="11" width="8" height="9" rx="1.2" fill="#102C36" />
      </g>

      {/* Crisp Ivory & Gold Die Glint Accent */}
      <g transform="translate(186 98) rotate(-14)">
        <rect x="2" y="5" width="38" height="38" rx="9" fill="#07191E" fillOpacity="0.45" />
        <rect x="0" y="0" width="38" height="38" rx="9" fill="#FAF7F0" stroke="#E5B53B" strokeWidth="1.6" />
        <circle cx="11" cy="11" r="3" fill="#143D3B" />
        <circle cx="27" cy="11" r="3" fill="#143D3B" />
        <circle cx="11" cy="19" r="3" fill="#143D3B" />
        <circle cx="27" cy="19" r="3" fill="#143D3B" />
        <circle cx="11" cy="27" r="3" fill="#143D3B" />
        <circle cx="27" cy="27" r="3" fill="#143D3B" />
      </g>
      </g>
    </svg>
  );
}

function MirageBannerArt({ uid, isRtl }: { uid: string; isRtl?: boolean }) {
  const rtlShift = isRtl ? 'translate(-156 0)' : undefined;
  return (
    <svg
      viewBox="0 0 360 220"
      preserveAspectRatio="xMidYMid slice"
      className="w-full h-full"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`maskGold-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFF5C4" />
          <stop offset="48%" stopColor="#E5B53B" />
          <stop offset="100%" stopColor="#9E650D" />
        </linearGradient>
        <radialGradient id={`fnFur-${uid}`} cx="35%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#FFE4A8" />
          <stop offset="55%" stopColor="#F5B04B" />
          <stop offset="100%" stopColor="#C9731E" />
        </radialGradient>
        <radialGradient id={`owBody-${uid}`} cx="35%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#DDD6FE" />
          <stop offset="52%" stopColor="#9333EA" />
          <stop offset="100%" stopColor="#4C1D95" />
        </radialGradient>
        <radialGradient id={`relicGlow-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
        </radialGradient>
      </defs>

      <g transform={rtlShift}>
        {/* Celestial Voice Bluffing Aura */}
        <circle cx="268" cy="100" r="82" stroke="#E5B53B" strokeOpacity="0.16" strokeWidth="1.3" />
        <circle cx="268" cy="100" r="58" stroke="#38BDF8" strokeOpacity="0.24" strokeWidth="1.2" strokeDasharray="4 6" />
        <circle cx="268" cy="100" r="52" fill={`url(#relicGlow-${uid})`} />

        {/* ZIKO THE FENNEC (Sapphire Blue Medallion + Giant Ears + Red Fez) peeking left */}
        <g transform="translate(216 94) rotate(-8)">
          <circle cx="0" cy="3" r="32" fill="#041010" fillOpacity="0.45" />
          <circle cx="0" cy="0" r="30" fill="#2563EB" stroke="#38BDF8" strokeWidth="3.2" />
          <circle cx="0" cy="0" r="31.5" stroke="#1A1423" strokeWidth="1.8" />
          {/* Giant Fennec Ears */}
          <path d="M-14 -10 C-26 -16 -38 -28 -38 -36 C-28 -36 -14 -28 -6 -17 Z" fill={`url(#fnFur-${uid})`} stroke="#1A1423" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M14 -10 C26 -16 38 -28 38 -36 C28 -36 14 -28 6 -17 Z" fill={`url(#fnFur-${uid})`} stroke="#1A1423" strokeWidth="2.4" strokeLinejoin="round" />
          {/* Fox Head */}
          <path d="M0 -20 C13 -20 22 -12 22 -1 L26 4 L20 9 C18 18 10 23 0 23 C-10 23 -18 18 -20 9 L-26 4 L-22 -1 C-22 -12 -13 -20 0 -20 Z" fill={`url(#fnFur-${uid})`} stroke="#1A1423" strokeWidth="2.4" />
          <path d="M-18 6 C-12 2 -6 3 0 3 C6 3 12 2 18 6 C16 16 9 21 0 21 C-9 21 -16 16 -18 6 Z" fill="#FFF7E6" />
          {/* Glossy Comic Eyes */}
          <circle cx="-9" cy="-1" r="6" fill="#FFFFFF" stroke="#1A1423" strokeWidth="2" />
          <circle cx="-8.5" cy="-1" r="3.4" fill="#2563EB" />
          <circle cx="-8.5" cy="-1" r="2" fill="#1A1423" />
          <circle cx="-10" cy="-2.5" r="1.4" fill="#FFFFFF" />
          <circle cx="9" cy="-1" r="6" fill="#FFFFFF" stroke="#1A1423" strokeWidth="2" />
          <circle cx="9.5" cy="-1" r="3.4" fill="#2563EB" />
          <circle cx="9.5" cy="-1" r="2" fill="#1A1423" />
          <circle cx="8" cy="-2.5" r="1.4" fill="#FFFFFF" />
          {/* Nose & Sly Smirk */}
          <ellipse cx="0" cy="6.5" rx="3.4" ry="2.4" fill="#1A1423" />
          <path d="M-5 12 Q1 15.5 7 10.5" stroke="#1A1423" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          {/* Tiny Tilted Red Fez */}
          <g transform="rotate(-10 0 -22)">
            <path d="M-9 -19 L-7 -33 Q0 -36 7 -33 L9 -19 Q0 -16 -9 -19 Z" fill="#DC2626" stroke="#1A1423" strokeWidth="2.2" />
            <path d="M-9 -21 Q0 -18 9 -21" stroke="#FBBF24" strokeWidth="2.5" />
            <path d="M0 -34 Q8 -33 12 -26" stroke="#FBBF24" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          </g>
        </g>

        {/* BOBO THE MYSTIC OWL (Amethyst Purple Medallion + Gold Comic Glasses + Wizard Hood) peeking right */}
        <g transform="translate(314 92) rotate(9)">
          <circle cx="0" cy="3" r="31" fill="#041010" fillOpacity="0.45" />
          <circle cx="0" cy="0" r="29" fill="#9333EA" stroke="#C084FC" strokeWidth="3.2" />
          <circle cx="0" cy="0" r="30.5" stroke="#1A1423" strokeWidth="1.8" />
          {/* Mystic Hood Tip */}
          <path d="M-24 2 C-24 -20 -12 -32 2 -33 C10 -34 20 -38 26 -35 C22 -26 24 -12 24 2 Z" fill="#4C1D95" stroke="#1A1423" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M-20 -12 Q0 -26 20 -12" stroke="#FBBF24" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          {/* Owl Head */}
          <ellipse cx="0" cy="0" rx="22" ry="19" fill={`url(#owBody-${uid})`} stroke="#1A1423" strokeWidth="2.4" />
          <path d="M-18 0 C-18 -9 -9 -12 0 -7 C9 -12 18 -9 18 0 C18 10 9 16 0 16 C-9 16 -18 10 -18 0 Z" fill="#F5F3FF" />
          {/* Eyes + Giant Gold Comic Glasses */}
          <circle cx="-9" cy="0" r="5.4" fill="#FFFFFF" stroke="#1A1423" strokeWidth="1.8" />
          <circle cx="-9" cy="0" r="3" fill="#9333EA" />
          <circle cx="-9" cy="0" r="1.8" fill="#1A1423" />
          <circle cx="-10.2" cy="-1.4" r="1.2" fill="#FFFFFF" />
          <circle cx="9" cy="0" r="5.4" fill="#FFFFFF" stroke="#1A1423" strokeWidth="1.8" />
          <circle cx="9" cy="0" r="3" fill="#9333EA" />
          <circle cx="9" cy="0" r="1.8" fill="#1A1423" />
          <circle cx="7.8" cy="-1.4" r="1.2" fill="#FFFFFF" />
          <circle cx="-9.5" cy="0" r="9.5" fill="#E0F2FE" fillOpacity="0.2" stroke="#FBBF24" strokeWidth="2.5" />
          <circle cx="9.5" cy="0" r="9.5" fill="#E0F2FE" fillOpacity="0.2" stroke="#FBBF24" strokeWidth="2.5" />
          <line x1="-14" y1="-4" x2="-10" y2="-8" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="5" y1="-4" x2="9" y2="-8" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="1.8" strokeLinecap="round" />
          {/* Golden Beak */}
          <path d="M-3.5 6 Q0 3.5 3.5 6 L0 12.5 Z" fill="#F59E0B" stroke="#1A1423" strokeWidth="1.8" strokeLinejoin="round" />
        </g>

        {/* Center Front Hero Golden Crown Relic Card */}
        <g transform="translate(236 66) rotate(-3)">
          <rect x="4" y="7" width="62" height="88" rx="11" fill="#041010" fillOpacity="0.58" />
          <rect x="0" y="0" width="62" height="88" rx="11" fill="#2A1019" stroke={`url(#maskGold-${uid})`} strokeWidth="2.4" />
          <rect x="6" y="6" width="50" height="76" rx="6" stroke="#FF5E4D" strokeOpacity="0.55" strokeWidth="1.2" />
          <path d="M16 54 L14 32 L25 40 L31 24 L37 40 L48 32 L46 54 Z" fill={`url(#maskGold-${uid})`} stroke="#1A1423" strokeWidth="1.8" strokeLinejoin="round" />
          <rect x="16" y="54" width="30" height="6" rx="2.5" fill="#FF5E4D" stroke="#1A1423" strokeWidth="1.5" />
          <circle cx="31" cy="57" r="2" fill="#FEF08A" />
        </g>

        {/* Ambient Comic Sparkles */}
        <path d="M192 44 L194.5 38 L197 44 L203 46.5 L197 49 L194.5 55 L192 49 L186 46.5 Z" fill="#FDE047" />
        <circle cx="338" cy="48" r="2.2" fill="#34D399" fillOpacity="0.9" />
      </g>
    </svg>
  );
}

function ImpostorBannerArt({ uid, isRtl }: { uid: string; isRtl?: boolean }) {
  const rtlShift = isRtl ? 'translate(-156 0)' : undefined;
  return (
    <svg
      viewBox="0 0 360 220"
      preserveAspectRatio="xMidYMid slice"
      className="w-full h-full"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`impGold-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="52%" stopColor="#FACC15" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <radialGradient id={`impSpot-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#2DD4BF" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`impPink-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F9A8D4" />
          <stop offset="55%" stopColor="#EC4899" />
          <stop offset="100%" stopColor="#9D174D" />
        </linearGradient>
      </defs>

      <g transform={rtlShift}>
        {/* Party Stage Spotlight Beams */}
        <polygon points="210,0 326,0 356,220 180,220" fill="#2DD4BF" fillOpacity="0.09" />
        <circle cx="268" cy="98" r="72" fill={`url(#impSpot-${uid})`} />
        <circle cx="268" cy="98" r="64" stroke="#FACC15" strokeOpacity="0.22" strokeWidth="1.4" strokeDasharray="5 5" />

        {/* Left Masked Character: Inspecteur Blague (Disguise Glasses + Giant Mustache) */}
        <g transform="translate(216 102) rotate(-8)">
          <circle cx="0" cy="4" r="30" fill="#071326" fillOpacity="0.45" />
          <circle cx="0" cy="0" r="28" fill="#0EA5E9" stroke="#FACC15" strokeWidth="3" />
          <circle cx="0" cy="2" r="22" fill="#FFD1A3" stroke="#1A132B" strokeWidth="2.4" />
          {/* Tilted Yellow Detective Cap */}
          <path d="M-18 -13 C-16 -26 14 -26 18 -13 Z" fill={`url(#impGold-${uid})`} stroke="#1A132B" strokeWidth="2.2" />
          <path d="M-23 -12 Q0 -18 23 -11" stroke="#1A132B" strokeWidth="2.8" strokeLinecap="round" />
          {/* Oversized Glasses + Mustache */}
          <circle cx="-9" cy="-1" r="8" fill="#FFFFFF" stroke="#1A132B" strokeWidth="2.6" />
          <circle cx="9" cy="-1" r="8" fill="#FFFFFF" stroke="#1A132B" strokeWidth="2.6" />
          <circle cx="-8" cy="-1" r="3.2" fill="#1A132B" />
          <circle cx="8" cy="-1" r="3.2" fill="#1A132B" />
          <path d="M0 9 C-6 5 -15 8 -18 14 C-11 19 -3 16 0 13 C3 16 11 19 18 14 C15 8 6 5 0 9 Z" fill="#2B1F42" stroke="#1A132B" strokeWidth="2" />
        </g>

        {/* Right Masked Character: Diva Masquée (Magenta Venetian Mask + Turquoise Feather) */}
        <g transform="translate(316 100) rotate(9)">
          <circle cx="0" cy="4" r="29" fill="#071326" fillOpacity="0.45" />
          <circle cx="0" cy="0" r="27" fill="#EC4899" stroke="#2DD4BF" strokeWidth="3" />
          {/* Turquoise Feather */}
          <path d="M14 -12 C22 -28 32 -36 38 -38 C35 -24 29 -12 18 -6 Z" fill="#2DD4BF" stroke="#1A132B" strokeWidth="2.2" />
          <circle cx="0" cy="2" r="21" fill="#FFD1A3" stroke="#1A132B" strokeWidth="2.4" />
          {/* Venetian Mask */}
          <path d="M-20 -4 C-14 -11 -4 -10 0 -5 C4 -10 14 -11 20 -4 C19 6 12 9 4 7 L0 4 L-4 7 C-12 9 -19 6 -20 -4 Z" fill={`url(#impPink-${uid})`} stroke="#1A132B" strokeWidth="2.2" />
          <ellipse cx="-8" cy="-1" rx="5" ry="4" fill="#FFFFFF" stroke="#1A132B" strokeWidth="1.6" />
          <ellipse cx="8" cy="-1" rx="5" ry="4" fill="#FFFFFF" stroke="#1A132B" strokeWidth="1.6" />
          <circle cx="-7.5" cy="-1" r="2.2" fill="#1A132B" />
          <circle cx="7.5" cy="-1" r="2.2" fill="#1A132B" />
        </g>

        {/* Center Hero Glowing 3D "?" Mystery Badge */}
        <g transform="translate(267 86) rotate(-4)">
          <circle cx="3" cy="8" r="34" fill="#061224" fillOpacity="0.58" />
          <circle cx="0" cy="0" r="33" fill={`url(#impGold-${uid})`} stroke="#1A132B" strokeWidth="3.2" />
          <circle cx="0" cy="0" r="26" fill="#132B47" stroke="#FEF08A" strokeWidth="1.8" />
          <text
            x="0"
            y="14"
            textAnchor="middle"
            fill="#FEF08A"
            fontSize="40"
            fontWeight="900"
            fontFamily="Outfit, sans-serif"
          >
            ?
          </text>
        </g>

        {/* Comic Sparkles */}
        <path d="M196 42 L199 35 L202 42 L209 45 L202 48 L199 55 L196 48 L189 45 Z" fill="#FACC15" />
        <path d="M336 44 L338 39 L340 44 L345 46 L340 48 L338 53 L336 48 L331 46 Z" fill="#2DD4BF" />
      </g>
    </svg>
  );
}

function OneBodyBannerArt({ uid, isRtl }: { uid: string; isRtl?: boolean }) {
  return (
    <svg
      viewBox="0 0 360 220"
      preserveAspectRatio="xMidYMid slice"
      className="w-full h-full"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`obLeftVignette-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#030712" stopOpacity="0.94" />
          <stop offset="34%" stopColor="#040A18" stopOpacity="0.82" />
          <stop offset="50%" stopColor="#061024" stopOpacity="0.28" />
          <stop offset="66%" stopColor="#061024" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`obDiamond-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F0F9FF" />
          <stop offset="40%" stopColor="#38BDF8" />
          <stop offset="80%" stopColor="#0284C7" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>
        <linearGradient id={`obDiamondShade-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#1E1B4B" stopOpacity="0.82" />
        </linearGradient>
        <linearGradient id={`obGold-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <linearGradient id={`obHandRing-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
        <linearGradient id={`obSpySuit-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="55%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#060B17" />
        </linearGradient>
        <linearGradient id={`obVitrineBeam-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.03" />
          <stop offset="50%" stopColor="#22D3EE" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.34" />
        </linearGradient>
        <radialGradient id={`obDiamondAura-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#67E8F9" stopOpacity="0.62" />
          <stop offset="45%" stopColor="#22D3EE" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#22D3EE" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`obSpyRim-${uid}`} cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#22D3EE" stopOpacity="0" />
        </radialGradient>
        <filter id={`obLaserGlow-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.6" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id={`obNeonSoft-${uid}`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="1.8" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Entire scene mirrors horizontally in RTL so obsidian vignette protects the Arabic title on the right */}
      <g transform={isRtl ? 'translate(360 0) scale(-1 1)' : undefined}>
        {/* Architectural Museum Perspective Floor Grid */}
        <g stroke="#22D3EE" strokeOpacity="0.16" strokeWidth="0.95">
          <line x1="108" y1="146" x2="360" y2="146" />
          <line x1="90" y1="170" x2="360" y2="170" />
          <line x1="72" y1="198" x2="360" y2="198" />
          <line x1="162" y1="130" x2="116" y2="220" />
          <line x1="218" y1="130" x2="204" y2="220" />
          <line x1="274" y1="130" x2="288" y2="220" />
          <line x1="322" y1="130" x2="352" y2="220" />
        </g>

        {/* Ambient Cyan Glow Behind Agent & Diamond */}
        <ellipse cx="212" cy="120" rx="58" ry="46" fill={`url(#obSpyRim-${uid})`} />
        <circle cx="305" cy="108" r="56" fill={`url(#obDiamondAura-${uid})`} />

        {/* 3 Diagonal Crimson-Red Security Laser Beams */}
        <g filter={`url(#obLaserGlow-${uid})`}>
          <line x1="122" y1="22" x2="358" y2="110" stroke="#FF2A5F" strokeOpacity="0.88" strokeWidth="2.7" />
          <line x1="122" y1="22" x2="358" y2="110" stroke="#FFE4EC" strokeOpacity="0.92" strokeWidth="0.85" />

          <line x1="140" y1="192" x2="356" y2="48" stroke="#FF2A5F" strokeOpacity="0.82" strokeWidth="2.3" />
          <line x1="140" y1="192" x2="356" y2="48" stroke="#FFE4EC" strokeOpacity="0.86" strokeWidth="0.8" />

          <line x1="128" y1="118" x2="356" y2="184" stroke="#FF2A5F" strokeOpacity="0.72" strokeWidth="2" />
          <line x1="128" y1="118" x2="356" y2="184" stroke="#FFE4EC" strokeOpacity="0.78" strokeWidth="0.75" />
        </g>
        {/* Wall Laser Emitter Nodes */}
        <circle cx="352" cy="108" r="2.4" fill="#FF2A5F" />
        <circle cx="352" cy="51" r="2.2" fill="#FF2A5F" />
        <circle cx="352" cy="182" r="2.1" fill="#FF2A5F" />

        {/* Far-Right Radiant Diamond on Obsidian-Gold Pedestal inside Open Glass Display Beam */}
        <g>
          {/* Open / Broken Glass Vitrine Holographic Light Column */}
          <polygon points="278,150 282,56 328,56 332,150" fill={`url(#obVitrineBeam-${uid})`} />
          <path
            d="M280 148 L280 82 L291 72 M330 148 L330 68 L317 60"
            stroke="#7DD3FC"
            strokeOpacity="0.55"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
          {/* Floating Glass Shards showing open display */}
          <polygon points="278,74 285,69 283,78" fill="#BAE6FD" fillOpacity="0.68" />
          <polygon points="324,63 332,59 329,69" fill="#BAE6FD" fillOpacity="0.58" />

          {/* Obsidian-Gold Octagonal Pedestal */}
          <polygon
            points="276,154 289,145 321,145 334,154 321,165 289,165"
            fill="#0A1324"
            stroke={`url(#obGold-${uid})`}
            strokeWidth="1.6"
          />
          <polygon
            points="283,165 327,165 323,181 287,181"
            fill="#070D1B"
            stroke="#E5B53B"
            strokeOpacity="0.55"
            strokeWidth="1.1"
          />
          <line x1="285" y1="154" x2="325" y2="154" stroke="#22D3EE" strokeWidth="2.2" strokeLinecap="round" />

          {/* Sparkling Multifaceted Cyan-White Diamond */}
          <g transform="translate(305 108)">
            <polygon
              points="0,-27 20,-4 0,27 -20,-4"
              fill={`url(#obDiamond-${uid})`}
              stroke="#E0F2FE"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <polygon points="0,-27 9,-4 0,27 -9,-4" fill="#FFFFFF" fillOpacity="0.34" />
            <polygon points="-20,-4 0,-10 20,-4 0,27" fill={`url(#obDiamondShade-${uid})`} />
            <line x1="-20" y1="-4" x2="20" y2="-4" stroke="#E0F2FE" strokeOpacity="0.88" strokeWidth="1.1" />
            <line x1="0" y1="-27" x2="0" y2="27" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="1" />
          </g>

          {/* Diamond Specular Star Sparkles */}
          <path d="M286 84 L288 78 L290 84 L296 86 L290 88 L288 94 L286 88 L280 86 Z" fill="#FFFFFF" />
          <path d="M326 88 L327.6 83.5 L329.2 88 L333.8 89.6 L329.2 91.2 L327.6 95.8 L326 91.2 L321.4 89.6 Z" fill="#FDE047" />
          <path d="M320 132 L321.4 128.5 L322.8 132 L326.3 133.4 L322.8 134.8 L321.4 138.3 L320 134.8 L316.5 133.4 Z" fill="#67E8F9" />
        </g>

        {/* Dynamic Low-Poly Crouching Stealth Spy Silhouette Reaching Toward Diamond */}
        <g>
          {/* Ground Contact Shadow */}
          <ellipse cx="204" cy="153" rx="33" ry="6.5" fill="#020617" fillOpacity="0.78" />

          {/* Back Leg (Pushing Off) */}
          <path
            d="M190 120 L172 132 L163 148 L174 150 L183 136 L200 127 Z"
            fill="#0A1120"
            stroke="#38BDF8"
            strokeOpacity="0.68"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />

          {/* Trailing Balancing Arm */}
          <path
            d="M192 98 L174 108 L168 121 L176 123 L183 113 L197 106 Z"
            fill="#0D1629"
            stroke="#38BDF8"
            strokeOpacity="0.58"
            strokeWidth="1.15"
            strokeLinejoin="round"
          />

          {/* Front Bent Crouching Leg & Sneaker */}
          <path
            d="M202 116 L224 124 L221 148 L236 150 L237 144 L229 143 L234 119 L210 109 Z"
            fill={`url(#obSpySuit-${uid})`}
            stroke="#38BDF8"
            strokeOpacity="0.86"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
          {/* Bright Emerald Accents on Sneaking Boots */}
          <line x1="222" y1="148" x2="236" y2="149" stroke="#34D399" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="163" y1="148" x2="174" y2="150" stroke="#34D399" strokeWidth="2" strokeLinecap="round" />

          {/* Low-Poly Leaning Tactical Torso & Utility Belt */}
          <polygon
            points="186,100 212,90 222,106 206,123 184,117"
            fill={`url(#obSpySuit-${uid})`}
            stroke="#38BDF8"
            strokeOpacity="0.9"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          {/* Low-Poly Chest Facet & Utility Belt */}
          <polygon points="200,94 212,90 218,103 205,106" fill="#1E293B" fillOpacity="0.75" />
          <line x1="189" y1="114" x2="211" y2="119" stroke="#F59E0B" strokeOpacity="0.9" strokeWidth="1.7" strokeLinecap="round" />

          {/* Bold Forward-Reaching Arm & Tactical Glove */}
          <path
            d="M210 92 L238 89 L260 97 L259 104 L236 98 L212 101 Z"
            fill={`url(#obSpySuit-${uid})`}
            stroke="#38BDF8"
            strokeOpacity="0.95"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
          {/* Reaching Glove & Fingertips */}
          <path
            d="M258 96 L269 95 L272 99 L268 103 L258 104 Z"
            fill="#172554"
            stroke="#FBBF24"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          {/* Electric Spark Between Reaching Fingertips and Diamond */}
          <line x1="273" y1="100" x2="283" y2="103" stroke="#FDE047" strokeOpacity="0.9" strokeWidth="1.3" strokeDasharray="2 2.5" />

          {/* Spy Head & Sleek Hood Silhouette */}
          <polygon
            points="202,71 216,69 223,80 217,91 202,90 197,80"
            fill="#0B1324"
            stroke="#38BDF8"
            strokeOpacity="0.95"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          {/* Glowing Cyan Stealth Visor Goggles */}
          <g filter={`url(#obNeonSoft-${uid})`}>
            <polygon points="210,76 223,77 222,83 209,82" fill="#22D3EE" />
            <line x1="212" y1="78.5" x2="221" y2="79.2" stroke="#F0F9FF" strokeWidth="1.35" strokeLinecap="round" />
          </g>
        </g>

        {/* 3 ICONIC CONNECTED ROLE BADGES + LUMINOUS DOTTED NEURAL TETHERS */}

        {/* 1) TOP-CENTER -> AGENT'S HEAD/EYES: Cyan Surveillance Eye Badge (clear of wide AR 2-3 players badge) */}
        <g>
          <path
            d="M201 68 C206 72, 210 75, 214 78"
            stroke="#22D3EE"
            strokeWidth="1.55"
            strokeDasharray="3 3"
            strokeLinecap="round"
          />
          <circle cx="214" cy="78" r="2.4" fill="#67E8F9" />
          <g transform="translate(194 56)">
            {/* Outer Badge Disc */}
            <circle cx="0" cy="0" r="14.8" fill="#050D1E" fillOpacity="0.95" stroke="#22D3EE" strokeWidth="1.8" />
            {/* CCTV Corner Bracket Ticks */}
            <path
              d="M-9.2 -5.8 L-9.2 -9.2 L-5.8 -9.2 M5.8 -9.2 L9.2 -9.2 L9.2 -5.8 M-9.2 5.8 L-9.2 9.2 L-5.8 9.2 M5.8 9.2 L9.2 9.2 L9.2 5.8"
              stroke="#67E8F9"
              strokeOpacity="0.82"
              strokeWidth="1.15"
              strokeLinecap="round"
            />
            {/* Crisp Surveillance Eye Icon */}
            <path
              d="M-8 0 C-5 -5, 5 -5, 8 0 C5 5, -5 5, -8 0 Z"
              fill="#082F49"
              stroke="#67E8F9"
              strokeWidth="1.45"
              strokeLinejoin="round"
            />
            <circle cx="0" cy="0" r="3.1" fill="#22D3EE" />
            <circle cx="1" cy="-1" r="1.1" fill="#FFFFFF" />
          </g>
        </g>

        {/* 2) MID-RIGHT -> AGENT'S REACHING HAND: Gold/Magenta Hand + Mini Lock/Spark Badge */}
        <g>
          <path
            d="M259 85 C262 89, 264 92, 266 96"
            stroke="#F59E0B"
            strokeWidth="1.55"
            strokeDasharray="3 3"
            strokeLinecap="round"
          />
          <circle cx="266" cy="96" r="2.4" fill="#FDE047" />
          <g transform="translate(256 71)">
            <circle cx="0" cy="0" r="14.8" fill="#140A1E" fillOpacity="0.95" stroke={`url(#obHandRing-${uid})`} strokeWidth="1.85" />
            {/* Stylized Tactile Hand Silhouette */}
            <path
              d="M-5.4 1.6 L-5.4 -3.8 C-5.4 -4.9 -4.0 -4.9 -4.0 -3.8 L-4.0 -0.8 M-4.0 -0.8 L-4.0 -6.0 C-4.0 -7.2 -2.3 -7.2 -2.3 -6.0 L-2.3 -1.0 M-2.3 -1.0 L-2.3 -6.7 C-2.3 -7.8 -0.6 -7.8 -0.6 -6.7 L-0.6 -0.8 M-0.6 -0.8 L-0.6 -4.9 C-0.6 -6.0 0.9 -6.0 0.9 -4.9 L0.9 2.3 C0.9 5.2 -1.0 6.9 -3.5 6.9 C-6.0 6.9 -7.9 4.9 -7.9 2.3 L-7.9 0.4 C-7.9 -0.5 -6.5 -0.5 -6.5 0.4 L-6.5 1.6 Z"
              fill="#FBBF24"
              stroke="#FEF08A"
              strokeWidth="0.68"
              strokeLinejoin="round"
            />
            {/* Mini Cyber Lock & Pink Spark Beside Hand */}
            <rect x="2.7" y="0.8" width="6.2" height="5.2" rx="1.2" fill="#EC4899" stroke="#FDE68A" strokeWidth="0.9" />
            <path d="M4.0 0.8 V-1.0 C4.0 -2.4 7.6 -2.4 7.6 -1.0 V0.8" stroke="#FDE68A" strokeWidth="1.1" strokeLinecap="round" />
            <path d="M5.8 -6.8 L6.4 -4.8 L8.4 -4.2 L6.4 -3.6 L5.8 -1.6 L5.2 -3.6 L3.2 -4.2 L5.2 -4.8 Z" fill="#FDE047" />
          </g>
        </g>

        {/* 3) BOTTOM-RIGHT OF SPY -> AGENT'S FEET/LEGS: High-Luminance Emerald Running/Footsteps Badge (100% clear of LTR/RTL titles) */}
        <g>
          <path
            d="M242 157 C239 154, 236 151, 233 149"
            stroke="#34D399"
            strokeWidth="1.65"
            strokeDasharray="3 3"
            strokeLinecap="round"
          />
          <circle cx="233" cy="149" r="2.5" fill="#6EE7B7" />
          <g transform="translate(251 168)">
            <circle cx="0" cy="0" r="14.8" fill="#052E24" fillOpacity="0.96" stroke="#34D399" strokeWidth="1.95" />
            {/* Crisp Speed Motion Lines */}
            <line x1="-9.5" y1="-2.9" x2="-5.2" y2="-2.9" stroke="#A7F3D0" strokeWidth="1.4" strokeLinecap="round" />
            <line x1="-10.2" y1="0.9" x2="-6.3" y2="0.9" stroke="#6EE7B7" strokeWidth="1.4" strokeLinecap="round" />
            <line x1="-8.8" y1="4.5" x2="-5.4" y2="4.5" stroke="#34D399" strokeWidth="1.3" strokeLinecap="round" />
            {/* Crisp Stealth Running Sneaker / Footstep Pair */}
            <path
              d="M-2.7 -1.8 L1.2 -5.0 L3.8 -1.5 L8.5 -0.4 C9.4 -0.1 9.7 1.1 8.8 1.6 L-2.2 1.6 C-3.3 1.6 -3.7 -1.0 -2.7 -1.8 Z"
              fill="#6EE7B7"
              stroke="#ECFDF5"
              strokeWidth="0.9"
              strokeLinejoin="round"
            />
            <path d="M-3.8 3.8 L4.2 3.8 L5.5 5.9 L-3.8 5.9 Z" fill="#34D399" />
            {/* Forward Chevron Step Cue */}
            <path d="M4.8 -5.3 L7.6 -3.8 L4.8 -2.3" stroke="#ECFDF5" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </g>

        {/* Deep Midnight-Obsidian Left Vignette Scrim (0% -> 46% width) Keeping Title & Pill Crisp */}
        <rect x="0" y="0" width="360" height="220" fill={`url(#obLeftVignette-${uid})`} />
      </g>
    </svg>
  );
}

function KitchenBannerArt({ uid, isRtl }: { uid: string; isRtl?: boolean }) {
  return (
    <svg
      viewBox="0 0 360 220"
      preserveAspectRatio="xMidYMid slice"
      className="w-full h-full"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <pattern id={`kitZellige-${uid}`} width="36" height="36" patternUnits="userSpaceOnUse">
          <path
            d="M18 2 L22 14 L34 18 L22 22 L18 34 L14 22 L2 18 L14 14 Z"
            stroke="#F59E0B"
            strokeOpacity="0.16"
            strokeWidth="0.9"
            fill="none"
          />
          <circle cx="18" cy="18" r="2" fill="#0F766E" fillOpacity="0.22" />
        </pattern>
        <linearGradient id={`kitLeftVignette-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#1B0E08" stopOpacity="0.96" />
          <stop offset="36%" stopColor="#24130B" stopOpacity="0.88" />
          <stop offset="50%" stopColor="#2C160C" stopOpacity="0.34" />
          <stop offset="66%" stopColor="#2C160C" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`kitClay-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#EA7336" />
          <stop offset="55%" stopColor="#C2410C" />
          <stop offset="100%" stopColor="#7C2D12" />
        </linearGradient>
        <linearGradient id={`kitFlame-${uid}`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#DC2626" />
          <stop offset="52%" stopColor="#F97316" />
          <stop offset="100%" stopColor="#FEF08A" />
        </linearGradient>
        <linearGradient id={`kitSilver-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="50%" stopColor="#CBD5E1" />
          <stop offset="100%" stopColor="#64748B" />
        </linearGradient>
        <linearGradient id={`kitGold-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="55%" stopColor="#E5B53B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <radialGradient id={`kitHearthGlow-${uid}`} cx="50%" cy="55%" r="52%">
          <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.46" />
          <stop offset="55%" stopColor="#EA580C" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#EA580C" stopOpacity="0" />
        </radialGradient>
      </defs>

      <g transform={isRtl ? 'translate(360 0) scale(-1 1)' : undefined}>
        {/* Subtle Warm Moroccan Zellige Star Pattern Backdrop on Right 58% */}
        <rect x="148" y="0" width="212" height="220" fill={`url(#kitZellige-${uid})`} />
        <circle cx="242" cy="126" r="96" fill={`url(#kitHearthGlow-${uid})`} />

        {/* Warm Sunlit Riad Kitchen Counter Surface Shelf */}
        <rect x="142" y="162" width="224" height="58" fill="#3B2012" fillOpacity="0.72" />
        <line x1="142" y1="162" x2="360" y2="162" stroke="#E5B53B" strokeOpacity="0.45" strokeWidth="1.6" />

        {/* CHEF SILHOUETTE #1 (Back-Left of Right Stage, Dashing Right with Chef Toque & Wooden Spoon) */}
        <g transform="translate(174 52)" opacity="0.94">
          {/* Speed dash streaks */}
          <line x1="-22" y1="22" x2="-6" y2="22" stroke="#FDE68A" strokeOpacity="0.55" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="-18" y1="30" x2="-4" y2="30" stroke="#FB923C" strokeOpacity="0.5" strokeWidth="1.6" strokeLinecap="round" />
          {/* Pleated White Chef Toque */}
          <path
            d="M11 8 C5 8 3 1 9 -2 C11 -7 21 -7 23 -2 C29 0 27 8 21 8 Z"
            fill="#FFFDF7"
            stroke="#F59E0B"
            strokeWidth="0.9"
          />
          <rect x="10.5" y="7.5" width="11" height="4.5" rx="1.2" fill="#FDE68A" />
          {/* Head & Dashing Silhouette Body */}
          <circle cx="16.5" cy="18.5" r="7.2" fill="#2A170E" stroke="#FDE68A" strokeWidth="1.1" />
          <path
            d="M8 29 C11 25 22 25 26 29 L31 51 L21 53 L18 41 L12 54 L4 51 Z"
            fill="#1E110A"
            stroke="#F59E0B"
            strokeOpacity="0.7"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          {/* Outstretched Arm Holding Wooden Cooking Spoon */}
          <path d="M23 32 L38 25" stroke="#1E110A" strokeWidth="4.2" strokeLinecap="round" />
          <line x1="36" y1="26" x2="49" y2="14" stroke="#E5B53B" strokeWidth="2.4" strokeLinecap="round" />
          <ellipse cx="51.5" cy="11.5" rx="5.2" ry="3.2" transform="rotate(-40 51.5 11.5)" fill="#F59E0B" />
        </g>

        {/* CHEF SILHOUETTE #2 (Mid-Right, Below Selected Badge Safe Zone, Dashing Left with Red Fez & Plate) */}
        <g transform="translate(284 74) scale(0.92)" opacity="0.96">
          {/* Speed dash streaks */}
          <line x1="36" y1="20" x2="52" y2="20" stroke="#FDE68A" strokeOpacity="0.55" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="34" y1="28" x2="47" y2="28" stroke="#FB923C" strokeOpacity="0.5" strokeWidth="1.6" strokeLinecap="round" />
          {/* Traditional Red Moroccan Fez / Tarboush + Tassel */}
          <path d="M13 11 L15.5 0 L26.5 0 L29 11 Z" fill="#DC2626" stroke="#FCA5A5" strokeWidth="0.9" />
          <path d="M26 2 Q33 5 31 12" stroke="#18181B" strokeWidth="1.6" strokeLinecap="round" />
          {/* Head & Dashing Silhouette Body */}
          <circle cx="21" cy="18.5" r="7.2" fill="#2A170E" stroke="#FDE68A" strokeWidth="1.1" />
          <path
            d="M12 29 C16 25 27 25 30 29 L35 51 L26 54 L20 42 L15 53 L6 50 Z"
            fill="#1E110A"
            stroke="#0F766E"
            strokeOpacity="0.85"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          {/* Outstretched Arm Holding Raised Plate */}
          <path d="M14 33 L-1 28" stroke="#1E110A" strokeWidth="4.2" strokeLinecap="round" />
          <ellipse cx="-5" cy="25" rx="13" ry="3.8" fill="#FFFDF7" stroke="#E5B53B" strokeWidth="1.3" />
          <ellipse cx="-5" cy="23.5" rx="8" ry="2.2" fill="#F59E0B" />
        </g>

        {/* HERO CENTERPIECE: Traditional Clay Moroccan Tagine with Rising Steam & Playful Flames */}
        <g transform="translate(232 140)">
          {/* Playful Flickering Orange-Gold Flames Underneath */}
          <path
            d="M-34 24 C-38 11 -26 4 -24 14 C-22 1 -10 -4 -8 12 C-3 -2 9 -2 12 12 C17 3 28 7 26 16 C33 9 40 16 34 25 Z"
            fill={`url(#kitFlame-${uid})`}
          />
          <path
            d="M-20 24 C-21 15 -12 11 -10 18 C-7 10 4 10 7 18 C11 12 20 14 19 24 Z"
            fill="#FEF08A"
            fillOpacity="0.9"
          />

          {/* Clay Tagine Base Dish */}
          <path
            d="M-40 8 Q-36 22 0 22 Q36 22 40 8 Z"
            fill="#9A3412"
            stroke="#FDBA74"
            strokeOpacity="0.55"
            strokeWidth="1.2"
          />
          <ellipse cx="0" cy="8" rx="40" ry="6.5" fill="#7C2D12" stroke="#E5B53B" strokeWidth="1.5" />

          {/* Iconic Gleaming Conical Clay Tagine Lid */}
          <path
            d="M-36 7 L-6 -46 C-4 -50 4 -50 6 -46 L36 7 Q0 15 -36 7 Z"
            fill={`url(#kitClay-${uid})`}
            stroke="#FDE68A"
            strokeOpacity="0.6"
            strokeWidth="1.2"
          />
          {/* Decorative Gold Moroccan Band & Specular Gloss on Lid */}
          <path d="M-21 -18 Q0 -12 21 -18" stroke="#FCE588" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.82" />
          <path d="M-12 -32 L-24 2" stroke="#FFF7ED" strokeOpacity="0.32" strokeWidth="3.5" strokeLinecap="round" />
          {/* Top Knob Finial */}
          <ellipse cx="0" cy="-49" rx="7" ry="4" fill="#9A3412" stroke="#FCE588" strokeWidth="1.2" />

          {/* Stylized Rising Steam Swirls */}
          <path
            d="M-11 -58 C-16 -68 -5 -74 -10 -86"
            stroke="#FFF7ED"
            strokeOpacity="0.82"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M2 -60 C9 -71 -2 -79 5 -92"
            stroke="#FEF08A"
            strokeOpacity="0.85"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M14 -56 C20 -65 11 -72 17 -82"
            stroke="#FFF7ED"
            strokeOpacity="0.68"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>

        {/* GLEAMING SILVER MOROCCAN MINT TEAPOT (BERRAD) — Bottom Right */}
        <g transform="translate(314 150)">
          {/* Foot */}
          <path d="M-10 22 L-13 28 L13 28 L10 22 Z" fill="#64748B" />
          {/* Iconic Curved Pouring Spout */}
          <path
            d="M-14 14 C-26 12 -30 -4 -35 -10 C-30 -9 -24 2 -14 4 Z"
            fill={`url(#kitSilver-${uid})`}
            stroke="#FFFFFF"
            strokeWidth="0.9"
          />
          {/* Scrolled Handle */}
          <path
            d="M14 2 C25 -1 26 17 13 18"
            stroke="#CBD5E1"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          {/* Bulbous Engraved Silver Body */}
          <path
            d="M-15 10 C-17 22 -8 24 0 24 C8 24 17 22 15 10 L11 -4 L-11 -4 Z"
            fill={`url(#kitSilver-${uid})`}
            stroke="#F8FAFC"
            strokeWidth="1.1"
          />
          {/* Pointed Conical Dome Lid + Finial */}
          <path d="M-12 -4 L0 -21 L12 -4 Z" fill="#E2E8F0" stroke="#FFFFFF" strokeWidth="1" />
          <circle cx="0" cy="-23" r="3" fill="#F8FAFC" />
          {/* Specular Silver Star Gleam */}
          <path d="M-4 4 L-2.5 0 L-1 4 L3 5.5 L-1 7 L-2.5 11 L-4 7 L-8 5.5 Z" fill="#FFFFFF" />
        </g>

        {/* GOLDEN PLATE OF COUSCOUS / MSEMEN — Front-Left of Tagine */}
        <g transform="translate(176 168)">
          <ellipse cx="0" cy="11" rx="28" ry="8.5" fill="#0F766E" stroke={`url(#kitGold-${uid})`} strokeWidth="2" />
          <ellipse cx="0" cy="9.5" rx="21" ry="5.5" fill="#FEF3C7" />
          {/* Golden Couscous Mound + Terracotta/Emerald Veggie Garnish */}
          <path d="M-18 9 Q0 -8 18 9 Z" fill={`url(#kitGold-${uid})`} />
          <circle cx="-5" cy="4" r="2.6" fill="#EA580C" />
          <circle cx="5" cy="3" r="2.5" fill="#16A34A" />
          <circle cx="0" cy="-1" r="2.4" fill="#DC2626" />
        </g>

        {/* Warm Espresso/Charcoal Left Vignette Scrim (42% Left Side) Keeping Badge & Title 100% Crisp */}
        <rect x="0" y="0" width="360" height="220" fill={`url(#kitLeftVignette-${uid})`} />
      </g>
    </svg>
  );
}

export function GameBannerCard({
  gameKey,
  title,
  genreTag,
  playersBadge,
  selectedLabel,
  selected,
  isRtl = false,
  onSelect,
  className = '',
}: GameBannerCardProps) {
  const uid = useId().replace(/:/g, '');
  const theme = BANNER_THEMES[gameKey];

  return (
    <button
      type="button"
      data-testid={`lobby-game-card-${gameKey}`}
      aria-pressed={selected}
      onClick={onSelect}
      className={`group relative w-full overflow-hidden rounded-[20px] text-start transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5B53B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF7F2] ${
        selected
          ? 'ring-2 ring-[#E5B53B] shadow-[0_14px_30px_rgba(20,61,59,0.28)]'
          : 'ring-1 ring-[#143D3B]/15 hover:ring-[#E5B53B]/70 shadow-[0_6px_18px_rgba(20,61,59,0.12)]'
      } ${className}`}
      style={{
        backgroundImage: theme.bgStyle,
      }}
    >
      {/* Ambient Radial Rim Light */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ backgroundImage: theme.glowStyle }}
      />

      {/* Bespoke High-Res Inline SVG Focal Artwork with GPU Hover Zoom */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
      >
        {gameKey === 'hez2' && <Hez2BannerArt uid={uid} isRtl={isRtl} />}
        {gameKey === 'pool' && <PoolBannerArt uid={uid} isRtl={isRtl} />}
        {gameKey === 'parcheesi' && <ParcheesiBannerArt uid={uid} isRtl={isRtl} />}
        {gameKey === 'monopoly' && <MonopolyBannerArt uid={uid} isRtl={isRtl} />}
        {gameKey === 'mirage' && <MirageBannerArt uid={uid} isRtl={isRtl} />}
        {gameKey === 'impostor' && <ImpostorBannerArt uid={uid} isRtl={isRtl} />}
        {gameKey === 'onebody' && <OneBodyBannerArt uid={uid} isRtl={isRtl} />}
        {gameKey === 'kitchen' && <KitchenBannerArt uid={uid} isRtl={isRtl} />}
      </div>

      {/* GPU Diagonal Glass Sheen Sweep on Hover */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/18 to-transparent -translate-x-full group-hover:translate-x-[360%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
      />

      {/* Measured Bottom Dark Readability Scrim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/82 via-black/26 to-black/10"
      />

      {/* Inner Crisp Highlight Bezel */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 rounded-[20px] border transition-colors ${
          selected ? 'border-[#FCE588]/70' : 'border-white/12 group-hover:border-white/25'
        }`}
      />

      {/* Banner Content Overlay */}
      <div className="relative z-10 h-full w-full p-3 sm:p-3.5 flex flex-col justify-between">
        {/* Top Row: Player Format Badge (Left) + Selected Checkmark Badge (Right) */}
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-black/40 backdrop-blur-md border border-white/18 text-[10px] sm:text-[10.5px] font-extrabold text-white/95 tracking-wide whitespace-nowrap">
            {playersBadge}
          </span>

          {selected && (
            <span
              data-testid={`lobby-game-selected-${gameKey}`}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-[#E5B53B] to-[#F7D774] text-[#143D3B] text-[10px] font-black shadow-[0_4px_12px_rgba(229,181,59,0.4)] whitespace-nowrap"
            >
              <Check className="w-3 h-3 stroke-[3]" />
              <span className="hidden min-[380px]:inline">{selectedLabel}</span>
            </span>
          )}
        </div>

        {/* Bottom-Left: Bold Localized Game Title + Ultra-Short Genre Tag */}
        <div className="min-w-0">
          <h3
            className={`font-black tracking-tight text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)] ${
              gameKey === 'impostor'
                ? 'text-[13px] min-[390px]:text-[14px] sm:text-[15.5px] leading-[1.15] line-clamp-2'
                : 'text-[15px] sm:text-[17px] leading-tight truncate'
            }`}
          >
            {title}
          </h3>
          <p className="mt-0.5 flex items-center gap-1.5 text-[10.5px] sm:text-[11px] font-bold text-white/80 tracking-wide truncate">
            <span
              aria-hidden="true"
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ backgroundColor: theme.accentDot }}
            />
            <span className="truncate">{genreTag}</span>
          </p>
        </div>
      </div>
    </button>
  );
}
