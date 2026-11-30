import { useId } from 'react';

interface TitritLogo3DProps {
  size?: 'sm' | 'md' | 'lg';
  animated?: boolean;
}

/**
 * Sculpted, glossy 3D wordmark "TitritGames" in coral (#FF6B57) & metallic gold (#E8B931)
 * with layered bevel extrusion, GPU-accelerated subtle 3D float, and periodic diagonal sheen.
 */
export function TitritLogo3D({ size = 'md', animated = true }: TitritLogo3DProps) {
  const uid = useId().replace(/:/g, '');

  const dims =
    size === 'sm'
      ? { badge: 'w-9 h-9', svgW: 126, svgH: 34, gap: 'gap-2' }
      : size === 'lg'
        ? { badge: 'w-14 h-14 sm:w-16 sm:h-16', svgW: 238, svgH: 58, gap: 'gap-3' }
        : { badge: 'w-11 h-11', svgW: 168, svgH: 42, gap: 'gap-2.5' };

  return (
    <div
      dir="ltr"
      data-testid="titrit-logo-3d"
      className={`inline-flex items-center ${dims.gap} select-none shrink-0 ${
        animated ? 'titrit-logo-3d' : ''
      }`}
    >
      {/* 3D Sculpted Cream-and-Gold Tile with Coral Monogram T */}
      <div className={`relative ${dims.badge} shrink-0 drop-shadow-[0_6px_12px_rgba(196,143,20,0.28)]`}>
        <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id={`tileBg-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFDF9" />
              <stop offset="60%" stopColor="#FAF0DE" />
              <stop offset="100%" stopColor="#F3D999" />
            </linearGradient>
            <linearGradient id={`tileGold-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFF3B0" />
              <stop offset="50%" stopColor="#E8B931" />
              <stop offset="100%" stopColor="#B8820E" />
            </linearGradient>
            <linearGradient id={`tileCoral-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FF8E7D" />
              <stop offset="52%" stopColor="#FF6B57" />
              <stop offset="100%" stopColor="#D64331" />
            </linearGradient>
          </defs>
          {/* 3D Bottom Lip */}
          <rect x="4" y="8" width="56" height="54" rx="16" fill="#C48F14" />
          {/* Main Glossy Tile */}
          <rect
            x="4"
            y="4"
            width="56"
            height="54"
            rx="16"
            fill={`url(#tileBg-${uid})`}
            stroke={`url(#tileGold-${uid})`}
            strokeWidth="3"
          />
          {/* Top Inner Specular Gloss */}
          <rect x="9" y="8" width="46" height="20" rx="10" fill="#FFFFFF" fillOpacity="0.6" />
          {/* Extruded 3D T Shadow */}
          <path d="M17 20h30v8H37v21H27V28H17z" fill="#B53827" transform="translate(1.5, 3)" />
          {/* Coral Sculpted T */}
          <path
            d="M17 20h30v8H37v21H27V28H17z"
            fill={`url(#tileCoral-${uid})`}
            stroke="#FFFDF9"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          {/* Sparkle / Die Pip Accent */}
          <circle cx="49" cy="14" r="3.4" fill={`url(#tileGold-${uid})`} />
          <path
            d="M49 8.5l1 2.7 2.7 1-2.7 1-1 2.7-1-2.7-2.7-1 2.7-1z"
            fill="#FFFFFF"
          />
        </svg>
      </div>

      {/* Sculpted 3D Wordmark with Periodic Diagonal Sheen */}
      <div className="relative overflow-hidden py-0.5 pr-1">
        <svg
          width={dims.svgW}
          height={dims.svgH}
          viewBox="0 0 246 58"
          className="block overflow-visible"
          role="img"
          aria-label="TitritGames"
        >
          <defs>
            <linearGradient id={`wordCoral-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FF9180" />
              <stop offset="48%" stopColor="#FF6B57" />
              <stop offset="100%" stopColor="#D64331" />
            </linearGradient>
            <linearGradient id={`wordGold-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFF0A8" />
              <stop offset="48%" stopColor="#E8B931" />
              <stop offset="100%" stopColor="#B8800F" />
            </linearGradient>
          </defs>

          {/* 3D Extrusion Back Layer */}
          <text
            x="2"
            y="44"
            fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
            fontWeight="900"
            fontSize="41"
            letterSpacing="-0.8"
            fill="#9E3022"
            transform="translate(0, 3.2)"
          >
            Titrit
            <tspan fill="#8D6109">Games</tspan>
          </text>

          {/* Warm Cream Outline Bevel */}
          <text
            x="2"
            y="44"
            fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
            fontWeight="900"
            fontSize="41"
            letterSpacing="-0.8"
            fill="none"
            stroke="#FFFDF9"
            strokeWidth="4.5"
            strokeLinejoin="round"
          >
            TitritGames
          </text>

          {/* Glossy Front Sculpted Letters */}
          <text
            x="2"
            y="44"
            fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
            fontWeight="900"
            fontSize="41"
            letterSpacing="-0.8"
            fill={`url(#wordCoral-${uid})`}
          >
            Titrit
            <tspan fill={`url(#wordGold-${uid})`}>Games</tspan>
          </text>
        </svg>

        {/* Periodic Soft Diagonal Shimmer Sweep */}
        {animated && (
          <div
            aria-hidden="true"
            className="titrit-logo-sheen pointer-events-none absolute inset-y-0 left-0 w-14 bg-gradient-to-r from-transparent via-white/75 to-transparent"
          />
        )}
      </div>
    </div>
  );
}

/**
 * Welcome-Screen-only gently orbiting 3D SVG dice (Simple, Girly, Golden) and pastel pawns.
 * Strictly NEVER mounted inside active games.
 */
export function WelcomeFloatingBackdrop() {
  return (
    <div
      aria-hidden="true"
      data-testid="welcome-floating-backdrop"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none z-0"
    >
      {/* Top-Left Orbiting Girly Pink 3D Die */}
      <svg
        viewBox="0 0 64 64"
        className="titrit-orbit-a hidden sm:block absolute top-24 left-[5%] w-12 h-12 opacity-65 drop-shadow-[0_10px_18px_rgba(244,114,182,0.28)]"
      >
        <defs>
          <linearGradient id="orbGirly" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFE4F0" />
            <stop offset="55%" stopColor="#FFB8D9" />
            <stop offset="100%" stopColor="#FF8EC4" />
          </linearGradient>
        </defs>
        <rect x="8" y="10" width="48" height="48" rx="13" fill="#EC69A8" />
        <rect x="8" y="6" width="48" height="48" rx="13" fill="url(#orbGirly)" stroke="#FFF5FA" strokeWidth="2.5" />
        <path
          d="M32 40.5c-5.8-4.1-10.2-7.6-10.2-12.2 0-3.1 2.4-5.5 5.4-5.5 2 0 3.7 1.1 4.8 2.8 1.1-1.7 2.8-2.8 4.8-2.8 3 0 5.4 2.4 5.4 5.5 0 4.6-4.4 8.1-10.2 12.2z"
          fill="#9D174D"
        />
      </svg>

      {/* Top-Right Orbiting Golden Metallic 3D Die */}
      <svg
        viewBox="0 0 64 64"
        className="titrit-orbit-b hidden sm:block absolute top-28 right-[6%] w-13 h-13 opacity-70 drop-shadow-[0_10px_18px_rgba(196,143,20,0.3)]"
      >
        <defs>
          <linearGradient id="orbGold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFF3B0" />
            <stop offset="52%" stopColor="#E8B931" />
            <stop offset="100%" stopColor="#C48F14" />
          </linearGradient>
        </defs>
        <rect x="8" y="10" width="48" height="48" rx="13" fill="#9A6C09" />
        <rect x="8" y="6" width="48" height="48" rx="13" fill="url(#orbGold)" stroke="#FFF7CE" strokeWidth="2.5" />
        <circle cx="22" cy="20" r="4.2" fill="#3A2605" />
        <circle cx="42" cy="20" r="4.2" fill="#3A2605" />
        <circle cx="32" cy="30" r="4.2" fill="#3A2605" />
        <circle cx="22" cy="40" r="4.2" fill="#3A2605" />
        <circle cx="42" cy="40" r="4.2" fill="#3A2605" />
      </svg>

      {/* Bottom-Left Pastel Coral Pawn */}
      <svg
        viewBox="0 0 56 64"
        className="titrit-orbit-b hidden lg:block absolute bottom-12 left-[4%] w-10 h-12 opacity-60 drop-shadow-[0_8px_14px_rgba(255,107,87,0.22)]"
      >
        <ellipse cx="28" cy="54" rx="17" ry="6" fill="#C93D2B" />
        <path d="M14 52c2-11 7-18 14-18s12 7 14 18z" fill="#FF6B57" stroke="#FFFDF9" strokeWidth="2" />
        <circle cx="28" cy="21" r="11" fill="#FF8776" stroke="#FFFDF9" strokeWidth="2" />
        <circle cx="24.5" cy="17.5" r="3" fill="#FFFFFF" fillOpacity="0.55" />
      </svg>

      {/* Bottom-Right Simple Ivory Die + Sage Pawn */}
      <svg
        viewBox="0 0 64 64"
        className="titrit-orbit-a hidden lg:block absolute bottom-14 right-[5%] w-11 h-11 opacity-60 drop-shadow-[0_10px_16px_rgba(31,36,45,0.12)]"
      >
        <rect x="8" y="10" width="48" height="48" rx="13" fill="#D5C8B7" />
        <rect x="8" y="6" width="48" height="48" rx="13" fill="#FFFDF9" stroke="#EAE4DC" strokeWidth="2.5" />
        <circle cx="22" cy="20" r="4.2" fill="#241A13" />
        <circle cx="42" cy="40" r="4.2" fill="#241A13" />
        <circle cx="32" cy="30" r="4.5" fill="#FF6B57" />
      </svg>
    </div>
  );
}
