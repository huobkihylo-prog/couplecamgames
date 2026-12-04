import { useId } from 'react';
import type { MirageMaskId } from '../../game/mirageTypes';
import {
  MIRAGE_CHARACTER_THEMES,
  resolveMirageCharacterId,
  type MirageCharacterId,
  type MirageCharacterMood,
} from './mirageCharacterUtils';

export interface MirageCharacterAvatarProps {
  /** Accepts new character IDs ('fennec'|'cat'|'lion'|'owl') or legacy IDs ('falcon'|'cobra'|'phoenix'|'jackal') */
  character: MirageCharacterId | MirageMaskId | string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'picker';
  mood?: MirageCharacterMood;
  isSpeaking?: boolean;
  isActiveTurn?: boolean;
  eliminated?: boolean;
  /** Normalized 0..1 remaining turn timer for SVG golden ring */
  timerProgress?: number;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<MirageCharacterAvatarProps['size']>, string> = {
  xs: 'w-10 h-10',
  sm: 'w-12 h-12 sm:w-14 sm:h-14',
  md: 'w-16 h-16 sm:w-18 sm:h-18',
  lg: 'w-20 h-20 sm:w-22 sm:h-22',
  picker: 'w-24 h-24 sm:w-28 sm:h-28',
};

const INK = '#1A1423';

interface EyeProps {
  cxL: number;
  cxR: number;
  cy: number;
  r: number;
  irisColor: string;
  mood: MirageCharacterMood;
  browYOffset?: number;
  browColor?: string;
}

function ComicEyes({
  cxL,
  cxR,
  cy,
  r,
  irisColor,
  mood,
  browYOffset = -17,
  browColor = '#3A2318',
}: EyeProps) {
  if (mood === 'eliminated') {
    const s = r * 0.68;
    return (
      <g stroke={INK} strokeWidth="4.2" strokeLinecap="round" fill="none">
        <path d={`M${cxL - s} ${cy - s} L${cxL + s} ${cy + s} M${cxL + s} ${cy - s} L${cxL - s} ${cy + s}`} />
        <path d={`M${cxR - s} ${cy - s} L${cxR + s} ${cy + s} M${cxR + s} ${cy - s} L${cxR - s} ${cy + s}`} />
      </g>
    );
  }

  if (mood === 'smug') {
    const w = r * 0.95;
    const h = r * 0.65;
    return (
      <g>
        {/* Happy curved ^ ^ comic eyes */}
        <path
          d={`M${cxL - w} ${cy + 2} Q${cxL} ${cy - h * 1.4} ${cxL + w} ${cy + 2}`}
          stroke={INK}
          strokeWidth="4.6"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d={`M${cxR - w} ${cy + 2} Q${cxR} ${cy - h * 1.4} ${cxR + w} ${cy + 2}`}
          stroke={INK}
          strokeWidth="4.6"
          strokeLinecap="round"
          fill="none"
        />
        {/* Playful raised eyebrows */}
        <path
          d={`M${cxL - w * 0.85} ${cy + browYOffset - 2} Q${cxL} ${cy + browYOffset - 7} ${cxL + w * 0.85} ${cy + browYOffset - 1}`}
          stroke={browColor}
          strokeWidth="3.6"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d={`M${cxR - w * 0.85} ${cy + browYOffset - 1} Q${cxR} ${cy + browYOffset - 7} ${cxR + w * 0.85} ${cy + browYOffset - 2}`}
          stroke={browColor}
          strokeWidth="3.6"
          strokeLinecap="round"
          fill="none"
        />
      </g>
    );
  }

  if (mood === 'shocked') {
    const bigR = r * 1.18;
    return (
      <g>
        {/* Giant wide shocked O-eyes */}
        <circle cx={cxL} cy={cy} r={bigR} fill="#FFFFFF" stroke={INK} strokeWidth="3.8" />
        <circle cx={cxR} cy={cy} r={bigR} fill="#FFFFFF" stroke={INK} strokeWidth="3.8" />
        {/* Tiny startled pupils */}
        <circle cx={cxL} cy={cy} r={r * 0.34} fill={INK} />
        <circle cx={cxR} cy={cy} r={r * 0.34} fill={INK} />
        <circle cx={cxL - r * 0.16} cy={cy - r * 0.18} r={r * 0.14} fill="#FFFFFF" />
        <circle cx={cxR - r * 0.16} cy={cy - r * 0.18} r={r * 0.14} fill="#FFFFFF" />
        {/* High alarmed eyebrows */}
        <path
          d={`M${cxL - r} ${cy + browYOffset - 3} Q${cxL} ${cy + browYOffset - 9} ${cxL + r * 0.7} ${cy + browYOffset - 5}`}
          stroke={browColor}
          strokeWidth="3.6"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d={`M${cxR - r * 0.7} ${cy + browYOffset - 5} Q${cxR} ${cy + browYOffset - 9} ${cxR + r} ${cy + browYOffset - 3}`}
          stroke={browColor}
          strokeWidth="3.6"
          strokeLinecap="round"
          fill="none"
        />
      </g>
    );
  }

  const glanceX = mood === 'thinking' ? r * 0.28 : 0;
  const glanceY = mood === 'thinking' ? -r * 0.1 : 0;
  const blinkClass = mood === 'idle' ? 'mirage-char-blink' : undefined;

  return (
    <g>
      <g className={blinkClass}>
        {/* Left glossy comic eye */}
        <circle cx={cxL} cy={cy} r={r} fill="#FFFFFF" stroke={INK} strokeWidth="3.6" />
        <circle cx={cxL + glanceX} cy={cy + glanceY} r={r * 0.7} fill={irisColor} />
        <circle cx={cxL + glanceX} cy={cy + glanceY + 0.6} r={r * 0.44} fill={INK} />
        {/* Two crisp catchlight sparkle dots */}
        <circle cx={cxL + glanceX - r * 0.28} cy={cy + glanceY - r * 0.28} r={r * 0.25} fill="#FFFFFF" />
        <circle cx={cxL + glanceX + r * 0.24} cy={cy + glanceY + r * 0.22} r={r * 0.12} fill="#FFFFFF" fillOpacity="0.92" />

        {/* Right glossy comic eye */}
        <circle cx={cxR} cy={cy} r={r} fill="#FFFFFF" stroke={INK} strokeWidth="3.6" />
        <circle cx={cxR + glanceX} cy={cy + glanceY} r={r * 0.7} fill={irisColor} />
        <circle cx={cxR + glanceX} cy={cy + glanceY + 0.6} r={r * 0.44} fill={INK} />
        <circle cx={cxR + glanceX - r * 0.28} cy={cy + glanceY - r * 0.28} r={r * 0.25} fill="#FFFFFF" />
        <circle cx={cxR + glanceX + r * 0.24} cy={cy + glanceY + r * 0.22} r={r * 0.12} fill="#FFFFFF" fillOpacity="0.92" />
      </g>

      {/* Expressive floating comic eyebrows */}
      {mood === 'thinking' ? (
        <>
          <path
            d={`M${cxL - r * 0.85} ${cy + browYOffset + 1} Q${cxL} ${cy + browYOffset - 2} ${cxL + r * 0.8} ${cy + browYOffset + 1}`}
            stroke={browColor}
            strokeWidth="3.8"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d={`M${cxR - r * 0.75} ${cy + browYOffset - 4} Q${cxR} ${cy + browYOffset - 9} ${cxR + r * 0.9} ${cy + browYOffset - 2}`}
            stroke={browColor}
            strokeWidth="3.8"
            strokeLinecap="round"
            fill="none"
          />
        </>
      ) : (
        <>
          <path
            d={`M${cxL - r * 0.82} ${cy + browYOffset} Q${cxL} ${cy + browYOffset - 4.5} ${cxL + r * 0.78} ${cy + browYOffset - 1}`}
            stroke={browColor}
            strokeWidth="3.6"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d={`M${cxR - r * 0.78} ${cy + browYOffset - 1} Q${cxR} ${cy + browYOffset - 4.5} ${cxR + r * 0.82} ${cy + browYOffset}`}
            stroke={browColor}
            strokeWidth="3.6"
            strokeLinecap="round"
            fill="none"
          />
        </>
      )}
    </g>
  );
}

function ComicMoodOverlays({ mood }: { mood: MirageCharacterMood }) {
  if (mood === 'shocked') {
    return (
      <g className="mirage-sweat-drop">
        {/* Glossy comic blue sweat drop */}
        <path
          d="M119 46 C125 56 127 63 121 67 C115 70 110 64 113 56 C115 51 117 48 119 46 Z"
          fill="#38BDF8"
          stroke={INK}
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        <ellipse cx="117.5" cy="58" rx="2.1" ry="4" transform="rotate(-15 117.5 58)" fill="#FFFFFF" fillOpacity="0.82" />
      </g>
    );
  }

  if (mood === 'smug') {
    return (
      <g>
        {/* Twinkling golden comic star sparkles */}
        <path
          className="mirage-star-twinkle"
          d="M23 36 L26 27 L29 36 L38 39 L29 42 L26 51 L23 42 L14 39 Z"
          fill="#FDE047"
          stroke={INK}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path
          className="mirage-star-twinkle"
          style={{ animationDelay: '0.45s' }}
          d="M135 28 L137.5 21 L140 28 L147 30.5 L140 33 L137.5 40 L135 33 L128 30.5 Z"
          fill="#FEF08A"
          stroke={INK}
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </g>
    );
  }

  if (mood === 'thinking') {
    return (
      <g className="mirage-think-float">
        <circle cx="136" cy="34" r="13.5" fill="#FFFBEB" stroke={INK} strokeWidth="3.2" />
        <text
          x="136"
          y="40.5"
          textAnchor="middle"
          fill="#D97706"
          fontSize="18"
          fontWeight="900"
          fontFamily="Outfit, sans-serif"
        >
          ?
        </text>
      </g>
    );
  }

  if (mood === 'eliminated') {
    return (
      <g className="mirage-dizzy-orbit">
        <ellipse cx="80" cy="18" rx="28" ry="6.5" stroke="#FDE047" strokeWidth="2.4" strokeDasharray="5 4" fill="none" />
        <path
          d="M52 18 L54.5 13 L57 18 L62 20 L57 22 L54.5 27 L52 22 L47 20 Z"
          fill="#FDE047"
          stroke={INK}
          strokeWidth="1.8"
        />
        <path
          d="M104 14 L106.5 9 L109 14 L114 16 L109 18 L106.5 23 L104 18 L99 16 Z"
          fill="#FEF08A"
          stroke={INK}
          strokeWidth="1.8"
        />
      </g>
    );
  }

  return null;
}

/**
 * 1. ZIKO THE FENNEC — Electric Sapphire Blue (#2563EB / #38BDF8)
 * Giant oversized pointed fennec ears + tilted Royal Red-and-Gold Fez + sapphire scarf
 */
function FennecArtwork({
  uid,
  mood,
  isSpeaking,
}: {
  uid: string;
  mood: MirageCharacterMood;
  isSpeaking: boolean;
}) {
  const hatTilt = mood === 'eliminated' ? 'rotate(-16 80 34)' : 'rotate(-10 80 34)';
  return (
    <g>
      <defs>
        <radialGradient id={`fn-fur-${uid}`} cx="35%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#FFE4A8" />
          <stop offset="52%" stopColor="#F5B04B" />
          <stop offset="100%" stopColor="#C9731E" />
        </radialGradient>
        <radialGradient id={`fn-ear-${uid}`} cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#FFF5E1" />
          <stop offset="65%" stopColor="#FAD3A8" />
          <stop offset="100%" stopColor="#E69B66" />
        </radialGradient>
        <linearGradient id={`fn-fez-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FF5B5B" />
          <stop offset="55%" stopColor="#DC2626" />
          <stop offset="100%" stopColor="#8A101B" />
        </linearGradient>
        <linearGradient id={`fn-scarf-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="52%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </linearGradient>
      </defs>

      {/* Snappy Sapphire & Gold Collar Scarf (clipped inside medallion bottom) */}
      <g clipPath={`url(#med-clip-${uid})`}>
        <path
          d="M34 152 C40 124 60 116 80 116 C100 116 120 124 126 152 Z"
          fill={`url(#fn-scarf-${uid})`}
          stroke={INK}
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path
          d="M46 126 Q80 137 114 126 L112 135 Q80 146 48 135 Z"
          fill="#FBBF24"
          stroke={INK}
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
        <circle cx="80" cy="136" r="6" fill="#38BDF8" stroke={INK} strokeWidth="3" />
      </g>

      {/* GIANT OVERSIZED DIAGONAL FENNEC EARS (Popping boldly outside rim!) */}
      {/* Left Ear */}
      <path
        d="M48 64 C24 54 0 30 -2 14 C18 14 48 26 65 48 Z"
        fill={`url(#fn-fur-${uid})`}
        stroke={INK}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d="M45 58 C27 49 11 33 10 22 C23 23 44 33 56 49 Z"
        fill={`url(#fn-ear-${uid})`}
      />
      {/* Cute Golden Ear-Ring Hoop on Left Ear */}
      <circle cx="14" cy="36" r="5" fill="none" stroke="#FBBF24" strokeWidth="3.6" />
      <circle cx="14" cy="36" r="5" fill="none" stroke={INK} strokeWidth="1.2" />

      {/* Right Ear */}
      <path
        d="M112 64 C136 54 160 30 162 14 C142 14 112 26 95 48 Z"
        fill={`url(#fn-fur-${uid})`}
        stroke={INK}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d="M115 58 C133 49 149 33 150 22 C137 23 116 33 104 49 Z"
        fill={`url(#fn-ear-${uid})`}
      />

      {/* Sculpted Plush Fennec Head + Fluffy White Cheek Tufts */}
      <path
        d="M80 42 C105 42 122 57 123 79 L131 87 L120 96 C115 113 99 124 80 124 C61 124 45 113 40 96 L29 87 L37 79 C38 57 55 42 80 42 Z"
        fill={`url(#fn-fur-${uid})`}
        stroke={INK}
        strokeWidth="4"
        strokeLinejoin="round"
      />

      {/* Creamy Plush Lower Muzzle & Cheek Fur */}
      <path
        d="M44 92 C52 84 65 86 80 86 C95 86 108 84 116 92 C113 110 98 121 80 121 C62 121 47 110 44 92 Z"
        fill="#FFF7E6"
      />

      {/* Forehead Specular 3D Vinyl Shine Pill */}
      <ellipse cx="64" cy="54" rx="11" ry="4.8" transform="rotate(-18 64 54)" fill="#FFFFFF" fillOpacity="0.45" />

      {/* Soft Rosy Cheek Blush */}
      <ellipse cx="52" cy="95" rx="7.5" ry="4.5" fill="#FF7C8A" fillOpacity="0.48" />
      <ellipse cx="108" cy="95" rx="7.5" ry="4.5" fill="#FF7C8A" fillOpacity="0.48" />

      {/* Expressive Oversized Comic Eyes */}
      <ComicEyes
        cxL={62}
        cxR={98}
        cy={79}
        r={11.5}
        irisColor="#2563EB"
        mood={mood}
        browYOffset={-16}
        browColor="#7C3F12"
      />

      {/* Glossy Tiny Button Black Nose */}
      <ellipse cx="80" cy="93" rx="6.5" ry="4.8" fill={INK} />
      <ellipse cx="78" cy="91.5" rx="2.2" ry="1.3" fill="#FFFFFF" fillOpacity="0.72" />

      {/* Dynamic Comic Mouth (Voice Talk / Shocked / Cheeky Crooked Smirk) */}
      {isSpeaking && mood !== 'eliminated' ? (
        <g className="mirage-char-talk">
          <path
            d="M68 103 Q80 100 92 103 Q89 116 80 116 Q71 116 68 103 Z"
            fill="#881337"
            stroke={INK}
            strokeWidth="3.2"
          />
          <ellipse cx="80" cy="112" rx="6.5" ry="3" fill="#FB7185" />
        </g>
      ) : mood === 'shocked' ? (
        <ellipse cx="80" cy="108" rx="7.5" ry="8.5" fill="#881337" stroke={INK} strokeWidth="3.2" />
      ) : mood === 'eliminated' ? (
        <path d="M70 109 Q80 103 90 109" stroke={INK} strokeWidth="3.6" strokeLinecap="round" fill="none" />
      ) : mood === 'smug' ? (
        <path
          d="M66 102 Q80 115 95 101"
          stroke={INK}
          strokeWidth="3.8"
          strokeLinecap="round"
          fill="#FFFDF9"
        />
      ) : (
        /* Cheeky crooked master-bluffer smirk */
        <path
          d="M70 104 Q82 110 93 100"
          stroke={INK}
          strokeWidth="3.8"
          strokeLinecap="round"
          fill="none"
        />
      )}

      {/* TILTED ROYAL RED-AND-GOLD FEZ HAT WITH DANGLING TASSEL */}
      <g transform={hatTilt}>
        <path
          d="M63 44 L67 16 Q80 11 93 16 L97 44 Q80 49 63 44 Z"
          fill={`url(#fn-fez-${uid})`}
          stroke={INK}
          strokeWidth="3.8"
          strokeLinejoin="round"
        />
        {/* Gold Rim Band */}
        <path
          d="M63.5 39 Q80 44 96.5 39 L97 44 Q80 49 63 44 Z"
          fill="#FBBF24"
          stroke={INK}
          strokeWidth="2.8"
        />
        {/* Glossy Shine on Fez */}
        <ellipse cx="73" cy="24" rx="3.2" ry="7.5" transform="rotate(-8 73 24)" fill="#FFFFFF" fillOpacity="0.4" />
        {/* Dangling Golden Tassel */}
        <path d="M80 14 Q96 15 103 28" stroke="#FBBF24" strokeWidth="3.4" strokeLinecap="round" fill="none" />
        <circle cx="80" cy="14" r="3.4" fill="#FDE047" stroke={INK} strokeWidth="2.2" />
        <path
          d="M100 26 L108 27 L107 39 L99 38 Z"
          fill="#FBBF24"
          stroke={INK}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
      </g>
    </g>
  );
}

/**
 * 2. MIMI THE SULTAN CAT — Royal Emerald Green (#10B981 / #34D399)
 * Plump round chubby cream-and-caramel kitty + oversized puffy 3D Emerald Silk Sultan Turban & cyan feather
 */
function CatArtwork({
  uid,
  mood,
  isSpeaking,
}: {
  uid: string;
  mood: MirageCharacterMood;
  isSpeaking: boolean;
}) {
  const turbanTilt = mood === 'eliminated' ? 'rotate(12 80 42)' : 'rotate(0 80 42)';
  return (
    <g>
      <defs>
        <radialGradient id={`ct-fur-${uid}`} cx="36%" cy="30%" r="72%">
          <stop offset="0%" stopColor="#FFFDF7" />
          <stop offset="60%" stopColor="#FCE7C8" />
          <stop offset="100%" stopColor="#E4B582" />
        </radialGradient>
        <radialGradient id={`ct-turban-${uid}`} cx="35%" cy="25%" r="75%">
          <stop offset="0%" stopColor="#6EE7B7" />
          <stop offset="48%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#065F46" />
        </radialGradient>
        <linearGradient id={`ct-feather-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#A5F3FC" />
          <stop offset="55%" stopColor="#06B6D4" />
          <stop offset="100%" stopColor="#0E7490" />
        </linearGradient>
      </defs>

      {/* Emerald & Gold Sultan Collar with Tiny Bell */}
      <g clipPath={`url(#med-clip-${uid})`}>
        <path
          d="M36 152 C43 124 62 117 80 117 C98 117 117 124 124 152 Z"
          fill={`url(#ct-turban-${uid})`}
          stroke={INK}
          strokeWidth="4"
        />
        <path d="M49 124 Q80 136 111 124" stroke="#FBBF24" strokeWidth="5" strokeLinecap="round" fill="none" />
        <circle cx="80" cy="135" r="7.5" fill="#FDE047" stroke={INK} strokeWidth="3.2" />
        <circle cx="78" cy="133" r="2" fill="#FFFFFF" fillOpacity="0.7" />
      </g>

      {/* Cute Kitty Ears Peeking Out Beside Turban */}
      <path
        d="M35 66 L26 42 C36 39 48 45 54 55 Z"
        fill="#E9B886"
        stroke={INK}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path d="M35 60 L32 48 C39 48 45 51 48 56 Z" fill="#FDA4AF" />

      <path
        d="M125 66 L134 42 C124 39 112 45 106 55 Z"
        fill="#E9B886"
        stroke={INK}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path d="M125 60 L128 48 C121 48 115 51 112 56 Z" fill="#FDA4AF" />

      {/* Plump Round Chubby Kitty Face */}
      <ellipse
        cx="80"
        cy="90"
        rx="47"
        ry="39"
        fill={`url(#ct-fur-${uid})`}
        stroke={INK}
        strokeWidth="4"
      />

      {/* Caramel Forehead & Side Kitty Markings */}
      <path d="M36 82 Q44 80 48 84" stroke="#D99B66" strokeWidth="4.2" strokeLinecap="round" />
      <path d="M35 90 Q43 89 47 92" stroke="#D99B66" strokeWidth="3.8" strokeLinecap="round" />
      <path d="M124 82 Q116 80 112 84" stroke="#D99B66" strokeWidth="4.2" strokeLinecap="round" />
      <path d="M125 90 Q117 89 113 92" stroke="#D99B66" strokeWidth="3.8" strokeLinecap="round" />

      {/* Squishy Rosy Cheeks */}
      <ellipse cx="49" cy="100" rx="8.5" ry="5" fill="#FB7185" fillOpacity="0.48" />
      <ellipse cx="111" cy="100" rx="8.5" ry="5" fill="#FB7185" fillOpacity="0.48" />

      {/* Cute Tiny Curved Kitty Whiskers */}
      <g stroke={INK} strokeWidth="2.8" strokeLinecap="round" fill="none">
        <path d="M38 96 Q29 94 23 97" />
        <path d="M39 103 Q30 104 25 108" />
        <path d="M122 96 Q131 94 137 97" />
        <path d="M121 103 Q130 104 135 108" />
      </g>

      {/* Huge Innocent Emerald Kitty Eyes */}
      <ComicEyes
        cxL={61}
        cxR={99}
        cy={86}
        r={12.5}
        irisColor="#10B981"
        mood={mood}
        browYOffset={-17}
        browColor="#92400E"
      />

      {/* Little Pink Heart Nose */}
      <path
        d="M80 102 C74 98 73 92 77.5 92 C79.2 92 80 93.4 80 93.4 C80 93.4 80.8 92 82.5 92 C87 92 86 98 80 102 Z"
        fill="#FB7185"
        stroke={INK}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <circle cx="77.5" cy="94.5" r="1.4" fill="#FFFFFF" fillOpacity="0.8" />

      {/* Cute Kitty :3 Mouth / Voice Talk / Shocked */}
      {isSpeaking && mood !== 'eliminated' ? (
        <g className="mirage-char-talk">
          <ellipse cx="80" cy="110" rx="9" ry="7.5" fill="#881337" stroke={INK} strokeWidth="3.2" />
          <ellipse cx="80" cy="114" rx="5.5" ry="2.8" fill="#FB7185" />
        </g>
      ) : mood === 'shocked' ? (
        <ellipse cx="80" cy="111" rx="7.5" ry="8.5" fill="#881337" stroke={INK} strokeWidth="3.2" />
      ) : mood === 'eliminated' ? (
        <path d="M72 112 Q80 106 88 112" stroke={INK} strokeWidth="3.4" strokeLinecap="round" fill="none" />
      ) : (
        <path
          d="M69 106 Q74.5 113 80 106 Q85.5 113 91 106"
          stroke={INK}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      )}

      {/* OVERSIZED PUFFY 3D EMERALD SILK SULTAN TURBAN + CYAN FEATHER & RUBY BROOCH */}
      <g transform={turbanTilt}>
        {/* Tall Sparkling Cyan Feather popping above rim */}
        <path
          d="M82 26 C86 6 105 -2 114 4 C112 18 98 28 86 30 Z"
          fill={`url(#ct-feather-${uid})`}
          stroke={INK}
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <path d="M87 24 Q99 13 108 7" stroke="#ECFEFF" strokeWidth="2.2" strokeLinecap="round" />

        {/* Left & Right Puffy Silk Turban Folds */}
        <path
          d="M32 62 C26 36 46 20 80 20 C114 20 134 36 128 62 C112 54 96 52 80 52 C64 52 48 54 32 62 Z"
          fill={`url(#ct-turban-${uid})`}
          stroke={INK}
          strokeWidth="4"
          strokeLinejoin="round"
        />
        {/* Golden Silk Wrap Bands */}
        <path d="M40 34 Q80 56 122 44" stroke="#FBBF24" strokeWidth="4.6" strokeLinecap="round" fill="none" />
        <path d="M38 48 Q80 34 120 34" stroke="#FDE68A" strokeWidth="3.4" strokeLinecap="round" fill="none" />
        {/* Turban Specular Gloss Pill */}
        <ellipse cx="58" cy="30" rx="12" ry="4.6" transform="rotate(-14 58 30)" fill="#FFFFFF" fillOpacity="0.42" />

        {/* Sparkling Ruby & Gold Brooch */}
        <ellipse cx="80" cy="44" rx="10.5" ry="11.5" fill="#FBBF24" stroke={INK} strokeWidth="3.2" />
        <ellipse cx="80" cy="44" rx="6.2" ry="7.2" fill="#EF4444" stroke="#7F1D1D" strokeWidth="1.5" />
        <ellipse cx="77.5" cy="41" rx="2.2" ry="3.2" transform="rotate(-18 77.5 41)" fill="#FFFFFF" fillOpacity="0.82" />
      </g>
    </g>
  );
}

/**
 * 3. SIMBA THE MINI SULTAN — Fiery Coral-Red (#EF4444 / #FBBF24)
 * Fluffy scalloped cloud-shaped crimson-orange mane + chunky golden muzzle + tilted 24K gold crown
 */
function LionArtwork({
  uid,
  mood,
  isSpeaking,
}: {
  uid: string;
  mood: MirageCharacterMood;
  isSpeaking: boolean;
}) {
  const crownTilt = mood === 'eliminated' ? 'rotate(24 94 28)' : 'rotate(13 94 28)';
  return (
    <g>
      <defs>
        <radialGradient id={`ln-mane-${uid}`} cx="36%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#FF8A4C" />
          <stop offset="52%" stopColor="#EF4444" />
          <stop offset="100%" stopColor="#991B1B" />
        </radialGradient>
        <radialGradient id={`ln-face-${uid}`} cx="35%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="55%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#D97706" />
        </radialGradient>
        <linearGradient id={`ln-crown-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="48%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
      </defs>

      {/* BIG FLUFFY SCALLOPED CLOUD-SHAPED CRIMSON-ORANGE MANE */}
      <path
        d="M80 26 C92 17 110 21 114 35 C128 33 141 47 135 62 C148 70 148 90 135 98 C142 113 130 129 114 126 C109 140 91 144 80 135 C69 144 51 140 46 126 C30 129 18 113 25 98 C12 90 12 70 25 62 C19 47 32 33 46 35 C50 21 68 17 80 26 Z"
        fill={`url(#ln-mane-${uid})`}
        stroke={INK}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      {/* Mane Inner Plush Highlight */}
      <path
        d="M42 48 C50 34 65 30 78 34"
        stroke="#FDBA74"
        strokeOpacity="0.6"
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
      />

      {/* Round Fuzzy Golden Ears */}
      <circle cx="44" cy="52" r="13" fill={`url(#ln-face-${uid})`} stroke={INK} strokeWidth="3.8" />
      <circle cx="44" cy="52" r="6.5" fill="#FCA5A5" />
      <circle cx="116" cy="52" r="13" fill={`url(#ln-face-${uid})`} stroke={INK} strokeWidth="3.8" />
      <circle cx="116" cy="52" r="6.5" fill="#FCA5A5" />

      {/* Chubby Golden Baby Lion Face */}
      <ellipse
        cx="80"
        cy="86"
        rx="40"
        ry="36"
        fill={`url(#ln-face-${uid})`}
        stroke={INK}
        strokeWidth="4"
      />
      {/* Forehead Specular Shine */}
      <ellipse cx="64" cy="60" rx="10" ry="4.5" transform="rotate(-14 64 60)" fill="#FFFFFF" fillOpacity="0.45" />

      {/* Chunky Cream-Gold Muzzle Pads */}
      <ellipse cx="70" cy="100" rx="14" ry="11.5" fill="#FEF3C7" stroke={INK} strokeWidth="3" />
      <ellipse cx="90" cy="100" rx="14" ry="11.5" fill="#FEF3C7" stroke={INK} strokeWidth="3" />
      <ellipse cx="80" cy="96" rx="16" ry="8" fill="#FEF3C7" />

      {/* Rosy Cheeks */}
      <ellipse cx="49" cy="94" rx="7" ry="4.2" fill="#FB7185" fillOpacity="0.52" />
      <ellipse cx="111" cy="94" rx="7" ry="4.2" fill="#FB7185" fillOpacity="0.52" />

      {/* Expressive Bold Eyes */}
      <ComicEyes
        cxL={63}
        cxR={97}
        cy={78}
        r={11}
        irisColor="#D97706"
        mood={mood}
        browYOffset={-16}
        browColor="#7C2D12"
      />

      {/* Chunky Lion Triangle Nose */}
      <path
        d="M71 91 Q80 88 89 91 L82.5 99 Q80 101 77.5 99 Z"
        fill="#7C2D12"
        stroke={INK}
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <ellipse cx="78" cy="92.2" rx="3" ry="1.3" fill="#FFFFFF" fillOpacity="0.58" />

      {/* Confident Toothy Grin / Talking / Shocked */}
      {isSpeaking && mood !== 'eliminated' ? (
        <g className="mirage-char-talk">
          <path
            d="M65 103 Q80 101 95 103 Q92 118 80 118 Q68 118 65 103 Z"
            fill="#881337"
            stroke={INK}
            strokeWidth="3.2"
          />
          <path d="M68 104 L92 104 L90 108 L70 108 Z" fill="#FFFFFF" />
          <ellipse cx="80" cy="114" rx="6.5" ry="2.8" fill="#FB7185" />
        </g>
      ) : mood === 'shocked' ? (
        <ellipse cx="80" cy="110" rx="8" ry="8.5" fill="#881337" stroke={INK} strokeWidth="3.2" />
      ) : mood === 'eliminated' ? (
        <path d="M70 111 Q80 104 90 111" stroke={INK} strokeWidth="3.6" strokeLinecap="round" fill="none" />
      ) : (
        /* Bold confident toothy comic grin */
        <g>
          <path
            d="M65 103 Q80 117 95 103 Q80 106 65 103 Z"
            fill="#FFFFFF"
            stroke={INK}
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
        </g>
      )}

      {/* CHUNKY GLOSSY 24K GOLD ROYAL CROWN TILTED PLAYFULLY */}
      <g transform={crownTilt}>
        <path
          d="M62 42 L57 16 L72 27 L82 10 L92 27 L107 16 L102 42 Z"
          fill={`url(#ln-crown-${uid})`}
          stroke={INK}
          strokeWidth="3.8"
          strokeLinejoin="round"
        />
        <rect x="61" y="36" width="42" height="8.5" rx="4" fill="#F59E0B" stroke={INK} strokeWidth="3" />
        {/* Embedded Red Ruby Gems */}
        <circle cx="82" cy="40" r="3.6" fill="#EF4444" stroke={INK} strokeWidth="1.8" />
        <circle cx="69" cy="40" r="2.6" fill="#38BDF8" stroke={INK} strokeWidth="1.5" />
        <circle cx="95" cy="40" r="2.6" fill="#38BDF8" stroke={INK} strokeWidth="1.5" />
        {/* Crown Specular Shine */}
        <ellipse cx="82" cy="21" rx="2.5" ry="5" fill="#FFFFFF" fillOpacity="0.6" />
      </g>
    </g>
  );
}

/**
 * 4. BOBO THE MYSTIC OWL — Royal Amethyst Purple (#9333EA / #C084FC)
 * Dramatic spiky ear-tufts + scalloped chest feathers + giant gold comic glasses + mystic wizard hood
 */
function OwlArtwork({
  uid,
  mood,
  isSpeaking,
}: {
  uid: string;
  mood: MirageCharacterMood;
  isSpeaking: boolean;
}) {
  const hoodTilt = mood === 'eliminated' ? 'rotate(-14 80 34)' : 'rotate(0 80 34)';
  return (
    <g>
      <defs>
        <radialGradient id={`ow-body-${uid}`} cx="36%" cy="28%" r="74%">
          <stop offset="0%" stopColor="#DDD6FE" />
          <stop offset="48%" stopColor="#9333EA" />
          <stop offset="100%" stopColor="#4C1D95" />
        </radialGradient>
        <linearGradient id={`ow-hood-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7E22CE" />
          <stop offset="55%" stopColor="#4C1D95" />
          <stop offset="100%" stopColor="#2E1065" />
        </linearGradient>
        <linearGradient id={`ow-beak-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="55%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
      </defs>

      {/* Cozy Dark-Violet Mystic Hood Backdrop & Pointed Wizard Tip */}
      <g transform={hoodTilt}>
        <path
          d="M30 88 C26 42 52 16 82 14 C96 13 116 4 128 8 C120 22 128 46 130 88 Z"
          fill={`url(#ow-hood-${uid})`}
          stroke={INK}
          strokeWidth="4"
          strokeLinejoin="round"
        />
        {/* Golden Starry Trim on Mystic Hood */}
        <path
          d="M36 62 Q80 28 124 62"
          stroke="#FBBF24"
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
        />
        <ellipse cx="64" cy="28" rx="11" ry="4" transform="rotate(-18 64 28)" fill="#FFFFFF" fillOpacity="0.28" />
        <path d="M107 18 L109 14 L111 18 L115 20 L111 22 L109 26 L107 22 L103 20 Z" fill="#FDE047" />
      </g>

      {/* Plump Round Owl Body & Layered Scalloped Lavender Chest Feathers */}
      <g clipPath={`url(#med-clip-${uid})`}>
        <ellipse
          cx="80"
          cy="118"
          rx="48"
          ry="42"
          fill={`url(#ow-body-${uid})`}
          stroke={INK}
          strokeWidth="4"
        />
        <ellipse cx="80" cy="126" rx="30" ry="26" fill="#EDE9FE" />
        {/* Layered Scalloped Chest Feather Arcs */}
        <path d="M56 121 Q64 129 72 121 Q80 129 88 121 Q96 129 104 121" stroke="#A855F7" strokeWidth="3.2" strokeLinecap="round" fill="none" />
        <path d="M62 133 Q71 140 80 133 Q89 140 98 133" stroke="#9333EA" strokeWidth="3.2" strokeLinecap="round" fill="none" />
      </g>

      {/* Spiky Feathered Owl Ear-Tufts */}
      <path
        d="M44 58 L30 34 L56 46 Z"
        fill="#A855F7"
        stroke={INK}
        strokeWidth="3.8"
        strokeLinejoin="round"
      />
      <path
        d="M116 58 L130 34 L104 46 Z"
        fill="#A855F7"
        stroke={INK}
        strokeWidth="3.8"
        strokeLinejoin="round"
      />

      {/* Plump Owl Head */}
      <ellipse
        cx="80"
        cy="82"
        rx="44"
        ry="37"
        fill={`url(#ow-body-${uid})`}
        stroke={INK}
        strokeWidth="4"
      />

      {/* Soft Lavender Facial Disc */}
      <path
        d="M44 82 C44 64 62 58 80 68 C98 58 116 64 116 82 C116 102 98 114 80 114 C62 114 44 102 44 82 Z"
        fill="#F5F3FF"
      />

      {/* Rosy Cheeks */}
      <ellipse cx="48" cy="96" rx="6.5" ry="3.8" fill="#F472B6" fillOpacity="0.45" />
      <ellipse cx="112" cy="96" rx="6.5" ry="3.8" fill="#F472B6" fillOpacity="0.45" />

      {/* Expressive Eyes Behind Glasses */}
      <ComicEyes
        cxL={61}
        cxR={99}
        cy={82}
        r={11.2}
        irisColor="#9333EA"
        mood={mood}
        browYOffset={-18}
        browColor="#3B0764"
      />

      {/* GIANT OVERSIZED ROUND GOLD-RIMMED COMIC GLASSES WITH DIAGONAL REFLECTION */}
      <g>
        {/* Translucent Crystal Glass Lenses */}
        <circle cx="60" cy="82" r="19.5" fill="#E0F2FE" fillOpacity="0.22" stroke="#FBBF24" strokeWidth="4.6" />
        <circle cx="100" cy="82" r="19.5" fill="#E0F2FE" fillOpacity="0.22" stroke="#FBBF24" strokeWidth="4.6" />
        {/* Crisp Dark Ink Outer Rim Hairline */}
        <circle cx="60" cy="82" r="21.5" fill="none" stroke={INK} strokeWidth="2.2" />
        <circle cx="100" cy="82" r="21.5" fill="none" stroke={INK} strokeWidth="2.2" />
        {/* Golden Nose Bridge */}
        <path d="M79 80 Q80 76 81 80" stroke="#FBBF24" strokeWidth="4.4" strokeLinecap="round" />
        {/* Diagonal White Glass Reflection Streaks */}
        <line x1="48" y1="73" x2="55" y2="66" stroke="#FFFFFF" strokeOpacity="0.72" strokeWidth="3.2" strokeLinecap="round" />
        <line x1="51" y1="78" x2="60" y2="69" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
        <line x1="88" y1="73" x2="95" y2="66" stroke="#FFFFFF" strokeOpacity="0.72" strokeWidth="3.2" strokeLinecap="round" />
        <line x1="91" y1="78" x2="100" y2="69" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
      </g>

      {/* Cute Small Golden Curved Beak (Animates when Speaking or Shocked!) */}
      {isSpeaking && mood !== 'eliminated' ? (
        <g className="mirage-char-talk">
          <path
            d="M73 95 Q80 90 87 95 L80 107 Z"
            fill={`url(#ow-beak-${uid})`}
            stroke={INK}
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <ellipse cx="80" cy="105" rx="5.5" ry="4.5" fill="#881337" stroke={INK} strokeWidth="2.6" />
        </g>
      ) : mood === 'shocked' ? (
        <g>
          <path d="M73 94 Q80 89 87 94 L80 101 Z" fill={`url(#ow-beak-${uid})`} stroke={INK} strokeWidth="3" />
          <ellipse cx="80" cy="106" rx="6" ry="6.5" fill="#881337" stroke={INK} strokeWidth="2.8" />
        </g>
      ) : (
        <g>
          <path
            d="M73 94 Q80 89 87 94 L80 107 Z"
            fill={`url(#ow-beak-${uid})`}
            stroke={INK}
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <ellipse cx="78.5" cy="95" rx="2.4" ry="1.4" fill="#FFFFFF" fillOpacity="0.65" />
        </g>
      )}
    </g>
  );
}

/**
 * High-DPI 3D Cute Comic Character Avatar with Color-Coded Medallion,
 * Live Reactive Expressions, Voice Speaking Aura, and 25s Timer Ring.
 */
export function MirageCharacterAvatar({
  character,
  size = 'md',
  mood = 'idle',
  isSpeaking = false,
  isActiveTurn = false,
  eliminated = false,
  timerProgress,
  className = '',
}: MirageCharacterAvatarProps) {
  const uid = useId().replace(/:/g, '');
  const charId = resolveMirageCharacterId(character);
  const theme = MIRAGE_CHARACTER_THEMES[charId];
  const effectiveMood: MirageCharacterMood = eliminated ? 'eliminated' : mood;
  const isElim = effectiveMood === 'eliminated';

  const ringRadius = 68;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const clampedTimer =
    typeof timerProgress === 'number' ? Math.max(0, Math.min(1, timerProgress)) : null;

  const motionClass =
    effectiveMood === 'shocked'
      ? 'mirage-char-shake'
      : effectiveMood === 'eliminated'
        ? ''
        : 'mirage-char-bob';

  return (
    <div
      data-testid={`mirage-character-${charId}`}
      data-mood={effectiveMood}
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${SIZE_CLASSES[size]} ${
        isElim ? 'opacity-55 grayscale' : ''
      } ${className}`}
    >
      {/* Signature-Colored Live WebRTC Voice Aura Ring (Strictly Read-Only Visual) */}
      {isSpeaking && !isElim && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1 rounded-full border-[2.5px] animate-pulse"
          style={{
            borderColor: theme.secondary,
            boxShadow: `0 0 22px ${theme.glowRgba}`,
          }}
        />
      )}

      {/* Active Turn Radiant Spotlight Glow */}
      {isActiveTurn && !isElim && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-0.5 rounded-full blur-[6px] opacity-40"
          style={{ backgroundColor: theme.secondary }}
        />
      )}

      <svg
        viewBox="0 0 160 160"
        overflow="visible"
        className={`w-full h-full drop-shadow-[0_8px_16px_rgba(0,0,0,0.42)] ${motionClass}`}
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`med-bg-${uid}`} cx="35%" cy="28%" r="72%">
            <stop offset="0%" stopColor={theme.bgInner} />
            <stop offset="100%" stopColor={theme.bgOuter} />
          </radialGradient>
          <linearGradient id={`med-rim-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={theme.rimLight} />
            <stop offset="50%" stopColor={theme.primary} />
            <stop offset="100%" stopColor={theme.rimDark} />
          </linearGradient>
          <clipPath id={`med-clip-${uid}`}>
            <circle cx="80" cy="88" r="61" />
          </clipPath>
        </defs>

        {/* Glossy Color-Coded 3D Circular Medallion Frame */}
        <circle cx="80" cy="91" r="65" fill="#090D16" fillOpacity="0.38" />
        <circle
          cx="80"
          cy="88"
          r="64"
          fill={`url(#med-bg-${uid})`}
          stroke={`url(#med-rim-${uid})`}
          strokeWidth="6.5"
        />
        <circle cx="80" cy="88" r="67" stroke={INK} strokeWidth="2.8" />
        {/* Soft Studio Top-Arc Specular Highlight inside Medallion */}
        <path
          d="M36 52 C50 32 76 24 106 31"
          stroke="#FFFFFF"
          strokeOpacity="0.32"
          strokeWidth="6"
          strokeLinecap="round"
        />

        {/* Character Artwork (Ears/Hats/Crowns playfully break out above top rim!) */}
        {charId === 'fennec' && (
          <FennecArtwork uid={uid} mood={effectiveMood} isSpeaking={isSpeaking} />
        )}
        {charId === 'cat' && (
          <CatArtwork uid={uid} mood={effectiveMood} isSpeaking={isSpeaking} />
        )}
        {charId === 'lion' && (
          <LionArtwork uid={uid} mood={effectiveMood} isSpeaking={isSpeaking} />
        )}
        {charId === 'owl' && (
          <OwlArtwork uid={uid} mood={effectiveMood} isSpeaking={isSpeaking} />
        )}

        {/* Comic Mood Overlays (Sweat drop / Gold stars / Thinking ? / Dizzy X stars) */}
        <ComicMoodOverlays mood={effectiveMood} />

        {/* 25-Second Circular Golden Countdown Ring on Active Turn */}
        {clampedTimer !== null && isActiveTurn && !isElim && (
          <circle
            cx="80"
            cy="88"
            r={ringRadius}
            stroke={clampedTimer < 0.25 ? '#FF5E4D' : '#FDE047'}
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={ringCircumference}
            strokeDashoffset={ringCircumference * (1 - clampedTimer)}
            transform="rotate(-90 80 88)"
            className="transition-[stroke-dashoffset] duration-200 ease-linear"
          />
        )}
      </svg>

      {/* 3 Dancing Comic Soundwave Bars beside Avatar when Speaking */}
      {isSpeaking && !isElim && (
        <span
          aria-hidden="true"
          data-testid={`mirage-speaking-waves-${charId}`}
          className="pointer-events-none absolute -bottom-1 -end-1 px-1.5 py-1 rounded-full bg-[#09181A]/95 border-[1.8px] flex items-end gap-[2.5px] shadow-md"
          style={{ borderColor: theme.secondary }}
        >
          <span
            className="w-[3px] h-2 rounded-full mirage-wave-bar-1"
            style={{ backgroundColor: theme.secondary }}
          />
          <span
            className="w-[3px] h-3 rounded-full mirage-wave-bar-2"
            style={{ backgroundColor: '#FDE047' }}
          />
          <span
            className="w-[3px] h-2 rounded-full mirage-wave-bar-3"
            style={{ backgroundColor: theme.secondary }}
          />
        </span>
      )}
    </div>
  );
}

/**
 * 3D Faceted Emerald-Gold Crystal Royal Seal (Life Indicator).
 */
export function RoyalSealGem({
  intact,
  size = 'sm',
}: {
  intact: boolean;
  size?: 'xs' | 'sm' | 'md';
}) {
  const uid = useId().replace(/:/g, '');
  const dim = size === 'xs' ? 'w-3.5 h-3.5' : size === 'md' ? 'w-5 h-5' : 'w-4 h-4';
  return (
    <svg
      viewBox="0 0 24 24"
      className={`${dim} shrink-0 transition-all duration-300 ${
        intact
          ? 'drop-shadow-[0_0_6px_rgba(229,181,59,0.65)] scale-100'
          : 'opacity-75 scale-90'
      }`}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`gem-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFF5C4" />
          <stop offset="45%" stopColor="#E5B53B" />
          <stop offset="100%" stopColor="#1B8F6A" />
        </linearGradient>
      </defs>
      {intact ? (
        <>
          <polygon
            points="12,2 21,9 17,22 7,22 3,9"
            fill={`url(#gem-${uid})`}
            stroke="#FFF4C2"
            strokeWidth="1.2"
          />
          <polygon points="12,5 17,10 14.5,18.5 9.5,18.5 7,10" fill="#2EE59D" fillOpacity="0.48" />
          <polygon points="12,2 17,10 12,12 7,10" fill="#FFFFFF" fillOpacity="0.45" />
        </>
      ) : (
        <>
          <polygon
            points="12,2 21,9 17,22 7,22 3,9"
            fill="#1D1115"
            stroke="#FF8A7A"
            strokeOpacity="0.55"
            strokeWidth="1.2"
            strokeDasharray="2.5 2"
          />
          <path
            d="M8 6.5 L13.5 13 L9.5 19"
            stroke="#FF6B5B"
            strokeOpacity="0.95"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}
