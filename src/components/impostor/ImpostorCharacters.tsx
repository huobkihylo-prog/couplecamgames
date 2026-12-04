import { useId } from 'react';
import type { ImpostorCharId } from '../../game/impostorTypes';

export type ImpostorCharMood = 'idle' | 'thinking' | 'sweating' | 'laughing' | 'exposed';

export interface ImpostorCharacterTheme {
  id: ImpostorCharId;
  primary: string;
  secondary: string;
  accent: string;
  auraRgba: string;
  badgeBg: string;
}

export const IMPOSTOR_CHARACTER_THEMES: Record<ImpostorCharId, ImpostorCharacterTheme> = {
  moustache: {
    id: 'moustache',
    primary: '#0EA5E9',
    secondary: '#FACC15',
    accent: '#38BDF8',
    auraRgba: 'rgba(14, 165, 233, 0.45)',
    badgeBg: 'from-[#0EA5E9] to-[#0284C7]',
  },
  bandit: {
    id: 'bandit',
    primary: '#F97316',
    secondary: '#FBBF24',
    accent: '#FB923C',
    auraRgba: 'rgba(249, 115, 22, 0.45)',
    badgeBg: 'from-[#F97316] to-[#EA580C]',
  },
  carnival: {
    id: 'carnival',
    primary: '#EC4899',
    secondary: '#2DD4BF',
    accent: '#F472B6',
    auraRgba: 'rgba(236, 72, 153, 0.45)',
    badgeBg: 'from-[#EC4899] to-[#DB2777]',
  },
  ninja: {
    id: 'ninja',
    primary: '#22C55E',
    secondary: '#A855F7',
    accent: '#4ADE80',
    auraRgba: 'rgba(34, 197, 94, 0.45)',
    badgeBg: 'from-[#22C55E] to-[#16A34A]',
  },
};

export interface ImpostorCharacterAvatarProps {
  character: ImpostorCharId;
  mood?: ImpostorCharMood;
  isSpeaking?: boolean;
  size?: number;
  className?: string;
}

const INK = '#1A132B';

/**
 * 4 ultra-distinct, glossy 3D comic-book / vinyl-toy masked characters for "CHKOUN ? : L'Intrus".
 * Pure high-DPI layered SVG (`viewBox="0 0 180 180"`), bold comic outlines, specular highlights,
 * live mood animations (sweat drop, laughing stars, exposed tilted mask & dizzy stars), and read-only speaking aura.
 */
export function ImpostorCharacterAvatar({
  character,
  mood = 'idle',
  isSpeaking = false,
  size = 112,
  className = '',
}: ImpostorCharacterAvatarProps) {
  const uid = useId().replace(/:/g, '');
  const theme = IMPOSTOR_CHARACTER_THEMES[character] ?? IMPOSTOR_CHARACTER_THEMES.moustache;
  const isExposed = mood === 'exposed';
  const isSweating = mood === 'sweating';
  const isLaughing = mood === 'laughing';
  const isThinking = mood === 'thinking';

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
    >
      {/* Signature speaking soundwave halo */}
      {isSpeaking && (
        <span
          aria-hidden="true"
          style={{
            boxShadow: `0 0 0 3px ${theme.primary}, 0 0 22px ${theme.auraRgba}`,
          }}
          className="pointer-events-none absolute inset-1.5 rounded-full animate-pulse"
        />
      )}

      <svg
        viewBox="0 0 180 180"
        width={size}
        height={size}
        className={`w-full h-full overflow-visible drop-shadow-[0_10px_16px_rgba(12,18,38,0.42)] ${
          isSpeaking
            ? 'impostor-char-speak'
            : isSweating
              ? 'impostor-char-sweat'
              : isLaughing
                ? 'impostor-char-laugh'
                : 'impostor-char-float'
        }`}
        aria-hidden="true"
      >
        <defs>
          {/* Shared warm skin gradient */}
          <radialGradient id={`skin-${uid}`} cx="36%" cy="28%" r="70%">
            <stop offset="0%" stopColor="#FFE7CC" />
            <stop offset="58%" stopColor="#FFC896" />
            <stop offset="100%" stopColor="#E69B66" />
          </radialGradient>

          {/* Character 1: Inspecteur Blague (Cyan & Yellow) */}
          <radialGradient id={`cyan-${uid}`} cx="32%" cy="26%" r="72%">
            <stop offset="0%" stopColor="#7DD3FC" />
            <stop offset="55%" stopColor="#0EA5E9" />
            <stop offset="100%" stopColor="#0369A1" />
          </radialGradient>
          <linearGradient id={`yellow-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="52%" stopColor="#FACC15" />
            <stop offset="100%" stopColor="#CA8A04" />
          </linearGradient>

          {/* Character 2: Zorro Rigolo (Tangerine, Fez Red & Gold) */}
          <radialGradient id={`fez-${uid}`} cx="34%" cy="25%" r="75%">
            <stop offset="0%" stopColor="#FB7185" />
            <stop offset="50%" stopColor="#E11D48" />
            <stop offset="100%" stopColor="#9F1239" />
          </radialGradient>
          <linearGradient id={`orange-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FDBA74" />
            <stop offset="52%" stopColor="#F97316" />
            <stop offset="100%" stopColor="#C2410C" />
          </linearGradient>
          <linearGradient id={`domino-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#3B3355" />
            <stop offset="100%" stopColor="#141022" />
          </linearGradient>

          {/* Character 3: Diva Masquée (Hot Magenta & Royal Turquoise) */}
          <linearGradient id={`magenta-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F9A8D4" />
            <stop offset="50%" stopColor="#EC4899" />
            <stop offset="100%" stopColor="#9D174D" />
          </linearGradient>
          <linearGradient id={`turq-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#99F6E4" />
            <stop offset="50%" stopColor="#2DD4BF" />
            <stop offset="100%" stopColor="#0F766E" />
          </linearGradient>
          <radialGradient id={`hair-${uid}`} cx="35%" cy="28%" r="75%">
            <stop offset="0%" stopColor="#6D28D9" />
            <stop offset="65%" stopColor="#3B1D6A" />
            <stop offset="100%" stopColor="#1E1038" />
          </radialGradient>

          {/* Character 4: Tonton Ninja (Electric Purple & Lime-Emerald) */}
          <radialGradient id={`purple-${uid}`} cx="32%" cy="24%" r="75%">
            <stop offset="0%" stopColor="#D8B4FE" />
            <stop offset="48%" stopColor="#9333EA" />
            <stop offset="100%" stopColor="#581C87" />
          </radialGradient>
          <linearGradient id={`lime-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#86EFAC" />
            <stop offset="50%" stopColor="#22C55E" />
            <stop offset="100%" stopColor="#15803D" />
          </linearGradient>

          {/* Sweat droplet glossy gradient */}
          <radialGradient id={`sweat-${uid}`} cx="35%" cy="30%" r="65%">
            <stop offset="0%" stopColor="#E0F2FE" />
            <stop offset="55%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#0284C7" />
          </radialGradient>
        </defs>

        {/* Ground pedestal glow shadow */}
        <ellipse cx="90" cy="164" rx="50" ry="10" fill="rgba(7, 13, 30, 0.42)" />

        {/* ================================================================ */}
        {/* 1. INSPECTEUR BLAGUE (Oversized Glasses + Plastic Nose + Mustache) */}
        {/* ================================================================ */}
        {character === 'moustache' && (
          <g>
            {/* Cyan Detective Coat / Shoulders */}
            <path
              d="M42 158 C45 131 62 122 90 122 C118 122 135 131 138 158 Z"
              fill={`url(#cyan-${uid})`}
              stroke={INK}
              strokeWidth="4.5"
              strokeLinejoin="round"
            />
            {/* Yellow Bowtie / Collar Accent */}
            <path
              d="M72 132 L90 140 L108 132 L104 148 L90 142 L76 148 Z"
              fill={`url(#yellow-${uid})`}
              stroke={INK}
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            {/* Ears */}
            <circle cx="38" cy="96" r="11" fill={`url(#skin-${uid})`} stroke={INK} strokeWidth="4.5" />
            <circle cx="142" cy="96" r="11" fill={`url(#skin-${uid})`} stroke={INK} strokeWidth="4.5" />

            {/* 3D Vinyl Round Head */}
            <circle cx="90" cy="94" r="50" fill={`url(#skin-${uid})`} stroke={INK} strokeWidth="4.5" />
            {/* Glossy top highlight */}
            <ellipse cx="72" cy="64" rx="18" ry="8" fill="rgba(255,255,255,0.42)" transform="rotate(-14 72 64)" />

            {/* Rosy Cheeks */}
            <ellipse cx="56" cy="108" rx="9" ry="5.5" fill="#FF7F8A" opacity="0.55" />
            <ellipse cx="124" cy="108" rx="9" ry="5.5" fill="#FF7F8A" opacity="0.55" />

            {/* Tiny Tilted Yellow Detective Cap */}
            <g transform={isExposed ? 'translate(8,-10) rotate(14 90 48)' : 'rotate(-7 90 48)'}>
              <path
                d="M52 54 C54 27 72 20 92 20 C112 20 126 30 128 54 Z"
                fill={`url(#yellow-${uid})`}
                stroke={INK}
                strokeWidth="4.5"
                strokeLinejoin="round"
              />
              {/* Cap Band */}
              <path
                d="M52 49 Q90 42 128 49 L129 56 Q90 49 51 56 Z"
                fill={`url(#cyan-${uid})`}
                stroke={INK}
                strokeWidth="3.5"
              />
              {/* Cap Brim */}
              <path
                d="M42 56 Q90 44 139 58 Q120 66 90 61 Q60 64 42 56 Z"
                fill={`url(#yellow-${uid})`}
                stroke={INK}
                strokeWidth="4.2"
                strokeLinejoin="round"
              />
              {/* Top Cap Button */}
              <circle cx="91" cy="19" r="5.5" fill={`url(#cyan-${uid})`} stroke={INK} strokeWidth="3.5" />
            </g>

            {/* Cheeky Eyebrows (one raised!) */}
            <path
              d={isThinking ? 'M55 68 Q68 62 79 68' : 'M54 71 Q67 60 80 68'}
              fill="none"
              stroke={INK}
              strokeWidth="5.2"
              strokeLinecap="round"
            />
            <path
              d={isSweating ? 'M100 72 Q113 65 126 73' : 'M101 66 Q114 55 127 64'}
              fill="none"
              stroke={INK}
              strokeWidth="5.2"
              strokeLinecap="round"
            />

            {/* Disguise Glasses + Oversized Fake Nose + Giant Bushy Mustache */}
            <g transform={isExposed ? 'translate(0,-9) rotate(-9 90 92)' : undefined}>
              {/* Glasses Frames */}
              <circle cx="69" cy="87" r="18" fill="#FFFFFF" stroke={INK} strokeWidth="5.2" />
              <circle cx="111" cy="87" r="18" fill="#FFFFFF" stroke={INK} strokeWidth="5.2" />
              <path d="M87 86 Q90 82 93 86" fill="none" stroke={INK} strokeWidth="5.2" strokeLinecap="round" />

              {/* Eyes inside frames */}
              {isLaughing ? (
                <>
                  <path d="M60 89 Q69 78 78 89" fill="none" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
                  <path d="M102 89 Q111 78 120 89" fill="none" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
                </>
              ) : (
                <>
                  <circle cx={isThinking ? 73 : 71} cy={isExposed ? 86 : 88} r={isSweating ? 5.5 : 7} fill={INK} />
                  <circle cx={isThinking ? 115 : 109} cy={isExposed ? 86 : 88} r={isSweating ? 5.5 : 7} fill={INK} />
                  <circle cx={isThinking ? 75 : 73} cy="85" r="2.6" fill="#FFFFFF" />
                  <circle cx={isThinking ? 117 : 111} cy="85" r="2.6" fill="#FFFFFF" />
                </>
              )}
              {/* Lens shine */}
              <path d="M58 78 L64 74" stroke="#38BDF8" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
              <path d="M100 78 L106 74" stroke="#38BDF8" strokeWidth="3" strokeLinecap="round" opacity="0.7" />

              {/* Oversized Goofy Fake Plastic Nose */}
              <path
                d="M84 86 C80 96 78 106 90 108 C102 106 100 96 96 86 Z"
                fill="#FF8B6B"
                stroke={INK}
                strokeWidth="4.2"
                strokeLinejoin="round"
              />
              <ellipse cx="87" cy="96" rx="3.2" ry="5" fill="rgba(255,255,255,0.45)" />

              {/* Giant Bushy Curly Mustache */}
              <path
                className={isSweating || isSpeaking ? 'impostor-stache-wiggle' : undefined}
                d="M90 107 C82 99 66 101 58 109 C51 116 44 114 43 108 C41 118 52 127 67 123 C77 120 84 116 90 113 C96 116 103 120 113 123 C128 127 139 118 137 108 C136 114 129 116 122 109 C114 101 98 99 90 107 Z"
                fill="#2E2244"
                stroke={INK}
                strokeWidth="4"
                strokeLinejoin="round"
              />
            </g>

            {/* Mouth peeking under mustache */}
            {isExposed ? (
              <ellipse cx="90" cy="129" rx="8" ry="9" fill="#991B1B" stroke={INK} strokeWidth="3.8" />
            ) : isSpeaking || isLaughing ? (
              <path
                d="M78 124 Q90 138 102 124 Z"
                fill="#BE123C"
                stroke={INK}
                strokeWidth="3.6"
                strokeLinejoin="round"
              />
            ) : (
              <path d="M81 126 Q90 132 100 125" fill="none" stroke={INK} strokeWidth="3.8" strokeLinecap="round" />
            )}
          </g>
        )}

        {/* ================================================================ */}
        {/* 2. ZORRO RIGOLO (Black Domino Bandit Mask + Red & Gold Moroccan Fez) */}
        {/* ================================================================ */}
        {character === 'bandit' && (
          <g>
            {/* Tangerine Bandit Cape & Collar */}
            <path
              d="M38 158 C42 130 62 122 90 122 C118 122 138 130 142 158 Z"
              fill={`url(#orange-${uid})`}
              stroke={INK}
              strokeWidth="4.5"
              strokeLinejoin="round"
            />
            <path
              d="M62 128 L90 146 L118 128 L108 121 L90 132 L72 121 Z"
              fill={`url(#yellow-${uid})`}
              stroke={INK}
              strokeWidth="3.8"
              strokeLinejoin="round"
            />

            {/* Fluttering Domino Mask Side Ribbons */}
            <path
              d="M38 86 Q20 79 16 92 Q26 95 39 94 Z"
              fill="#1E1730"
              stroke={INK}
              strokeWidth="3.8"
              strokeLinejoin="round"
            />
            <path
              d="M142 86 Q160 79 164 92 Q154 95 141 94 Z"
              fill="#1E1730"
              stroke={INK}
              strokeWidth="3.8"
              strokeLinejoin="round"
            />

            {/* Ears */}
            <circle cx="40" cy="98" r="10.5" fill={`url(#skin-${uid})`} stroke={INK} strokeWidth="4.5" />
            <circle cx="140" cy="98" r="10.5" fill={`url(#skin-${uid})`} stroke={INK} strokeWidth="4.5" />

            {/* Head */}
            <circle cx="90" cy="96" r="49" fill={`url(#skin-${uid})`} stroke={INK} strokeWidth="4.5" />

            {/* Spiky Hair Tufts peeking below Fez */}
            <path
              d="M46 72 L54 55 L68 65 L80 51 L95 62 L112 50 L124 64 L135 58 L136 74 Q90 64 46 72 Z"
              fill="#271C3A"
              stroke={INK}
              strokeWidth="4"
              strokeLinejoin="round"
            />

            {/* Classic Red-and-Gold Moroccan Fez Hat + Bouncy Tassel */}
            <g transform={isExposed ? 'translate(-8,-11) rotate(-14 90 42)' : 'rotate(4 90 42)'}>
              <path
                d="M60 56 L66 20 Q90 15 114 20 L120 56 Q90 62 60 56 Z"
                fill={`url(#fez-${uid})`}
                stroke={INK}
                strokeWidth="4.5"
                strokeLinejoin="round"
              />
              {/* Gold Fez Rim Trim */}
              <path
                d="M61 50 Q90 56 119 50 L120 57 Q90 63 60 57 Z"
                fill={`url(#yellow-${uid})`}
                stroke={INK}
                strokeWidth="3.2"
              />
              {/* Fez specular shine */}
              <path d="M72 25 L69 47" stroke="rgba(255,255,255,0.35)" strokeWidth="4.5" strokeLinecap="round" />
              {/* Golden Tassel */}
              <path
                d="M90 19 Q116 20 124 38"
                fill="none"
                stroke="#FBBF24"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
              <circle cx="90" cy="18" r="4.5" fill="#FBBF24" stroke={INK} strokeWidth="3" />
              <path
                d="M124 35 L117 50 L132 49 Z"
                fill={`url(#yellow-${uid})`}
                stroke={INK}
                strokeWidth="3.5"
                strokeLinejoin="round"
              />
            </g>

            {/* Sleek Black Domino Bandit Mask */}
            <g transform={isExposed ? 'translate(0,-10) rotate(8 90 90)' : undefined}>
              <path
                d="M42 84 C49 71 75 72 90 81 C105 72 131 71 138 84 C142 97 131 108 112 106 C100 105 94 98 90 98 C86 98 80 105 68 106 C49 108 38 97 42 84 Z"
                fill={`url(#domino-${uid})`}
                stroke={INK}
                strokeWidth="4.5"
                strokeLinejoin="round"
              />
              {/* Glossy Mask Rim Highlight */}
              <path d="M51 80 Q66 75 79 81" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="3" strokeLinecap="round" />

              {/* Huge Expressive Cartoon Eyes */}
              {isLaughing ? (
                <>
                  <path d="M57 92 Q68 80 79 92" fill="none" stroke="#FFFFFF" strokeWidth="4.8" strokeLinecap="round" />
                  <path d="M101 92 Q112 80 123 92" fill="none" stroke="#FFFFFF" strokeWidth="4.8" strokeLinecap="round" />
                </>
              ) : (
                <>
                  <ellipse cx="68" cy="91" rx="13" ry="11.5" fill="#FFFFFF" stroke={INK} strokeWidth="3.5" />
                  <ellipse cx="112" cy="91" rx="13" ry="11.5" fill="#FFFFFF" stroke={INK} strokeWidth="3.5" />
                  <circle cx={isThinking ? 73 : 70} cy={isSweating ? 92 : 91} r={isSweating ? 5.2 : 6.8} fill={INK} />
                  <circle cx={isThinking ? 117 : 110} cy={isSweating ? 92 : 91} r={isSweating ? 5.2 : 6.8} fill={INK} />
                  <circle cx={isThinking ? 75 : 72} cy="88" r="2.6" fill="#FFFFFF" />
                  <circle cx={isThinking ? 119 : 112} cy="88" r="2.6" fill="#FFFFFF" />
                </>
              )}
            </g>

            {/* Cute Button Nose */}
            <path d="M86 108 Q90 113 94 108" fill="none" stroke="#C97C4B" strokeWidth="3.8" strokeLinecap="round" />

            {/* Crooked Confident Bandit Grin / Speaking Mouth */}
            {isExposed ? (
              <ellipse cx="90" cy="124" rx="9" ry="10" fill="#991B1B" stroke={INK} strokeWidth="4" />
            ) : isSpeaking || isLaughing ? (
              <path
                d="M72 119 Q90 137 108 117 Q90 122 72 119 Z"
                fill="#FFFFFF"
                stroke={INK}
                strokeWidth="4"
                strokeLinejoin="round"
              />
            ) : isSweating ? (
              <path
                d="M76 125 Q83 120 90 125 Q97 130 104 123"
                fill="none"
                stroke={INK}
                strokeWidth="4.2"
                strokeLinecap="round"
              />
            ) : (
              <path
                d="M72 120 Q92 132 109 116"
                fill="none"
                stroke={INK}
                strokeWidth="4.5"
                strokeLinecap="round"
              />
            )}
          </g>
        )}

        {/* ================================================================ */}
        {/* 3. DIVA MASQUÉE (Glittery Venetian Carnival Mask + Turquoise Feather) */}
        {/* ================================================================ */}
        {character === 'carnival' && (
          <g>
            {/* Wavy Violet Hair Back Silhouette */}
            <path
              d="M36 92 C32 52 54 32 90 32 C126 32 148 52 144 92 C148 118 140 136 126 142 L54 142 C40 136 32 118 36 92 Z"
              fill={`url(#hair-${uid})`}
              stroke={INK}
              strokeWidth="4.5"
              strokeLinejoin="round"
            />

            {/* Royal Turquoise Tall Carnival Feather sticking out! */}
            <g transform={isExposed ? 'translate(8,-8) rotate(18 134 68)' : 'rotate(6 134 68)'}>
              <path
                d="M126 76 C138 44 156 26 168 18 C164 40 156 62 134 80 Z"
                fill={`url(#turq-${uid})`}
                stroke={INK}
                strokeWidth="4.2"
                strokeLinejoin="round"
              />
              <path
                d="M130 74 Q148 48 162 24"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="2.5"
                strokeLinecap="round"
                opacity="0.7"
              />
              {/* Secondary Magenta Plume */}
              <path
                d="M124 72 C131 48 142 36 151 32 C148 48 142 62 129 76 Z"
                fill={`url(#magenta-${uid})`}
                stroke={INK}
                strokeWidth="3.5"
                strokeLinejoin="round"
              />
            </g>

            {/* Glamorous Magenta Dress Shoulders + Pearl Necklace */}
            <path
              d="M44 158 C48 132 66 124 90 124 C114 124 132 132 136 158 Z"
              fill={`url(#magenta-${uid})`}
              stroke={INK}
              strokeWidth="4.5"
              strokeLinejoin="round"
            />
            <circle cx="76" cy="133" r="4.5" fill="#FEF08A" stroke={INK} strokeWidth="2.5" />
            <circle cx="90" cy="136" r="5" fill="#99F6E4" stroke={INK} strokeWidth="2.5" />
            <circle cx="104" cy="133" r="4.5" fill="#FEF08A" stroke={INK} strokeWidth="2.5" />

            {/* Face */}
            <circle cx="90" cy="94" r="45" fill={`url(#skin-${uid})`} stroke={INK} strokeWidth="4.5" />
            {/* Side Bangs */}
            <path
              d="M46 82 C54 54 78 48 92 50 C72 58 60 68 50 86 Z"
              fill={`url(#hair-${uid})`}
              stroke={INK}
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <path
              d="M134 82 C126 54 104 48 90 50 C108 58 120 68 130 86 Z"
              fill={`url(#hair-${uid})`}
              stroke={INK}
              strokeWidth="4"
              strokeLinejoin="round"
            />

            {/* Rosy Cheeks */}
            <ellipse cx="58" cy="110" rx="8.5" ry="5" fill="#F472B6" opacity="0.62" />
            <ellipse cx="122" cy="110" rx="8.5" ry="5" fill="#F472B6" opacity="0.62" />

            {/* Glittery Feathered Venetian Carnival Mask */}
            <g transform={isExposed ? 'translate(0,-10) rotate(-10 90 88)' : undefined}>
              <path
                d="M36 78 C48 64 74 68 90 78 C106 68 132 64 144 78 C142 96 128 106 110 104 C99 102 94 95 90 95 C86 95 81 102 70 104 C52 106 38 96 36 78 Z"
                fill={`url(#magenta-${uid})`}
                stroke={INK}
                strokeWidth="4.5"
                strokeLinejoin="round"
              />
              {/* Gold Crown Crest & Glitter Dots */}
              <polygon
                points="90,63 97,75 90,82 83,75"
                fill={`url(#turq-${uid})`}
                stroke={INK}
                strokeWidth="3.2"
              />
              <circle cx="52" cy="77" r="2.8" fill="#FEF08A" />
              <circle cx="128" cy="77" r="2.8" fill="#FEF08A" />

              {/* Big Sparkling Eyelashes */}
              <path d="M51 82 L44 75 M56 79 L51 71" stroke={INK} strokeWidth="3.6" strokeLinecap="round" />
              <path d="M129 82 L136 75 M124 79 L129 71" stroke={INK} strokeWidth="3.6" strokeLinecap="round" />

              {/* Eyes */}
              {isLaughing ? (
                <>
                  <path d="M58 91 Q68 80 78 91" fill="none" stroke="#FFFFFF" strokeWidth="4.6" strokeLinecap="round" />
                  <path d="M102 91 Q112 80 122 91" fill="none" stroke="#FFFFFF" strokeWidth="4.6" strokeLinecap="round" />
                </>
              ) : (
                <>
                  <ellipse cx="69" cy="89" rx="12.5" ry="10.5" fill="#FFFFFF" stroke={INK} strokeWidth="3.5" />
                  <ellipse cx="111" cy="89" rx="12.5" ry="10.5" fill="#FFFFFF" stroke={INK} strokeWidth="3.5" />
                  <circle cx={isThinking ? 73 : 70} cy="89" r={isSweating ? 5 : 6.6} fill={INK} />
                  <circle cx={isThinking ? 115 : 110} cy="89" r={isSweating ? 5 : 6.6} fill={INK} />
                  <circle cx={isThinking ? 75 : 72} cy="86" r="2.6" fill="#FFFFFF" />
                  <circle cx={isThinking ? 117 : 112} cy="86" r="2.6" fill="#FFFFFF" />
                </>
              )}
            </g>

            {/* Gossiping Diva Smile / Lipstick */}
            {isExposed ? (
              <ellipse cx="90" cy="122" rx="8.5" ry="9.5" fill="#BE185D" stroke={INK} strokeWidth="3.8" />
            ) : isSpeaking || isLaughing ? (
              <path
                d="M76 117 Q90 134 104 117 Z"
                fill="#EC4899"
                stroke={INK}
                strokeWidth="3.8"
                strokeLinejoin="round"
              />
            ) : (
              <path
                d="M77 118 Q90 128 103 117"
                fill="none"
                stroke="#DB2777"
                strokeWidth="4.8"
                strokeLinecap="round"
              />
            )}
          </g>
        )}

        {/* ================================================================ */}
        {/* 4. TONTON NINJA (Purple & Lime Ninja Hood + Floating Tails + Big Eyes) */}
        {/* ================================================================ */}
        {character === 'ninja' && (
          <g>
            {/* Floating Cartoon Headband Tails fluttering on the right */}
            <g className={isSweating || isSpeaking ? 'impostor-stache-wiggle' : undefined}>
              <path
                d="M134 62 Q158 52 168 62 Q156 72 136 72 Z"
                fill={`url(#lime-${uid})`}
                stroke={INK}
                strokeWidth="4.2"
                strokeLinejoin="round"
              />
              <path
                d="M133 70 Q154 76 164 90 Q148 90 133 78 Z"
                fill={`url(#lime-${uid})`}
                stroke={INK}
                strokeWidth="4.2"
                strokeLinejoin="round"
              />
            </g>

            {/* Ninja Suit Shoulders + Cross Strap */}
            <path
              d="M40 158 C44 130 62 122 90 122 C118 122 136 130 140 158 Z"
              fill={`url(#purple-${uid})`}
              stroke={INK}
              strokeWidth="4.5"
              strokeLinejoin="round"
            />
            <path
              d="M62 126 L114 156"
              stroke={`url(#lime-${uid})`}
              strokeWidth="8"
              strokeLinecap="round"
            />
            <path
              d="M118 126 L66 156"
              stroke={`url(#lime-${uid})`}
              strokeWidth="8"
              strokeLinecap="round"
            />
            <circle cx="90" cy="141" r="7" fill="#FACC15" stroke={INK} strokeWidth="3.2" />

            {/* Full 3D Vinyl Purple Ninja Hood */}
            <circle cx="90" cy="92" r="52" fill={`url(#purple-${uid})`} stroke={INK} strokeWidth="4.5" />
            {/* Hood Glossy Highlight */}
            <ellipse cx="70" cy="56" rx="18" ry="8" fill="rgba(255,255,255,0.28)" transform="rotate(-18 70 56)" />

            {/* Bright Lime Forehead Headband + Metal Spy Emblem */}
            <g transform={isExposed ? 'translate(0,-7) rotate(-6 90 64)' : undefined}>
              <path
                d="M40 72 Q90 54 140 72 L141 83 Q90 66 39 83 Z"
                fill={`url(#lime-${uid})`}
                stroke={INK}
                strokeWidth="4.2"
                strokeLinejoin="round"
              />
              <rect
                x="76"
                y="57"
                width="28"
                height="16"
                rx="6"
                fill="#E2E8F0"
                stroke={INK}
                strokeWidth="3.6"
              />
              <circle cx="90" cy="65" r="3.2" fill="#22C55E" />
            </g>

            {/* Eye Slit Opening */}
            <rect
              x="47"
              y="76"
              width="86"
              height="34"
              rx="16"
              fill={`url(#skin-${uid})`}
              stroke={INK}
              strokeWidth="4.4"
            />

            {/* Massive Panicked / Expressive Cartoon Eyes & Bushy Brows */}
            {isLaughing ? (
              <>
                <path d="M60 96 Q70 84 80 96" fill="none" stroke={INK} strokeWidth="4.8" strokeLinecap="round" />
                <path d="M100 96 Q110 84 120 96" fill="none" stroke={INK} strokeWidth="4.8" strokeLinecap="round" />
              </>
            ) : (
              <>
                <circle cx="71" cy="93" r="13.5" fill="#FFFFFF" stroke={INK} strokeWidth="3.8" />
                <circle cx="109" cy="93" r="13.5" fill="#FFFFFF" stroke={INK} strokeWidth="3.8" />
                <circle
                  cx={isThinking ? 76 : 72}
                  cy={isSweating ? 95 : 93}
                  r={isSweating || isExposed ? 4.8 : 7}
                  fill={INK}
                />
                <circle
                  cx={isThinking ? 114 : 108}
                  cy={isSweating ? 95 : 93}
                  r={isSweating || isExposed ? 4.8 : 7}
                  fill={INK}
                />
                <circle cx={isThinking ? 78 : 74} cy="90" r="2.6" fill="#FFFFFF" />
                <circle cx={isThinking ? 116 : 110} cy="90" r="2.6" fill="#FFFFFF" />
              </>
            )}

            {/* Thick Expressive Bushy Ninja Eyebrows */}
            <path
              d={isSweating ? 'M55 83 Q68 75 82 81' : 'M54 78 Q70 84 83 80'}
              fill="none"
              stroke={INK}
              strokeWidth="5.2"
              strokeLinecap="round"
            />
            <path
              d={isSweating ? 'M98 81 Q112 75 125 83' : 'M97 80 Q110 84 126 78'}
              fill="none"
              stroke={INK}
              strokeWidth="5.2"
              strokeLinecap="round"
            />

            {/* Ninja Cloth Mouth Bulge / Wiggle when speaking or exposed! */}
            {isExposed ? (
              <path
                d="M72 122 Q90 135 108 122 Q90 112 72 122 Z"
                fill="#581C87"
                stroke={INK}
                strokeWidth="3.5"
              />
            ) : (
              <path
                className={isSpeaking ? 'impostor-stache-wiggle' : undefined}
                d={isSpeaking ? 'M70 122 Q90 132 110 122' : 'M72 122 Q90 126 108 122'}
                fill="none"
                stroke="#C084FC"
                strokeWidth="4"
                strokeLinecap="round"
                opacity="0.78"
              />
            )}
          </g>
        )}

        {/* ================================================================ */}
        {/* LIVE MOOD OVERLAYS (Sweat Drop / Laughing Stars / Exposed Dizzy) */}
        {/* ================================================================ */}
        {isSweating && (
          <g className="impostor-sweat-drop">
            <path
              d="M144 54 C144 54 156 70 156 78 C156 85 151 90 144 90 C137 90 132 85 132 78 C132 70 144 54 144 54 Z"
              fill={`url(#sweat-${uid})`}
              stroke={INK}
              strokeWidth="3.6"
              strokeLinejoin="round"
            />
            <ellipse cx="140" cy="75" rx="2.5" ry="4.5" fill="#FFFFFF" opacity="0.85" />
          </g>
        )}

        {isLaughing && (
          <g>
            <polygon
              points="26,46 30,54 39,55 32,61 34,70 26,65 18,70 20,61 13,55 22,54"
              fill="#FACC15"
              stroke={INK}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <polygon
              points="154,40 157,46 164,47 159,52 160,59 154,55 148,59 149,52 144,47 151,46"
              fill="#2DD4BF"
              stroke={INK}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          </g>
        )}

        {isExposed && (
          <g className="impostor-dizzy-orbit">
            <ellipse
              cx="90"
              cy="22"
              rx="42"
              ry="10"
              fill="none"
              stroke="#FACC15"
              strokeWidth="3"
              strokeDasharray="6 5"
              opacity="0.9"
            />
            <polygon
              points="52,16 55,22 62,23 57,28 58,34 52,31 46,34 47,28 42,23 49,22"
              fill="#FACC15"
              stroke={INK}
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            <polygon
              points="128,16 131,22 138,23 133,28 134,34 128,31 122,34 123,28 118,23 125,22"
              fill="#EC4899"
              stroke={INK}
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
          </g>
        )}
      </svg>
    </div>
  );
}
