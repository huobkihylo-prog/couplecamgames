import { useId } from 'react';

export interface TitritLogoProps {
  size?: 'sm' | 'md' | 'lg';
  layout?: 'inline' | 'stacked';
  animated?: boolean;
  iconOnlyBelowSm?: boolean;
  className?: string;
}

/**
 * Flagship 3D Orbital Star Crest & Architectural Wordmark for "TITRITGames".
 * - Multi-faceted 8-point Titrit star in brushed 24K gold & royal emerald crystal
 *   with a glowing coral-ruby center spark inside a tilted 3D orbital diamond halo.
 * - Bold architectural "TITRIT" (#143D3B) paired immediately with satin brushed gold "Games" (#C8921E).
 * - Pure GPU-composited 60fps CSS transforms (`transform` & `opacity` only), respecting prefers-reduced-motion.
 */
export function TitritLogo({
  size = 'md',
  layout = 'inline',
  animated = true,
  iconOnlyBelowSm = false,
  className = '',
}: TitritLogoProps) {
  const uid = useId().replace(/:/g, '');

  const dims =
    size === 'sm'
      ? {
          crest: 'w-9 h-9',
          titleSize: 'text-[18px]',
          gamesSize: 'text-[18px]',
          gap: layout === 'stacked' ? 'gap-1.5' : 'gap-2',
        }
      : size === 'lg'
        ? {
            crest: layout === 'stacked' ? 'w-[78px] h-[78px] sm:w-[90px] sm:h-[90px]' : 'w-14 h-14 sm:w-16 sm:h-16',
            titleSize: 'text-[34px] sm:text-[42px]',
            gamesSize: 'text-[34px] sm:text-[42px]',
            gap: layout === 'stacked' ? 'gap-2' : 'gap-3',
          }
        : {
            crest: 'w-11 h-11',
            titleSize: 'text-[23px]',
            gamesSize: 'text-[23px]',
            gap: layout === 'stacked' ? 'gap-1.5' : 'gap-2.5',
          };

  return (
    <div
      dir="ltr"
      data-testid="titrit-logo-3d"
      className={`inline-flex ${
        layout === 'stacked' ? 'flex-col items-center text-center' : 'flex-row items-center'
      } ${dims.gap} select-none shrink-0 ${className}`}
    >
      {/* 3D Orbital Titrit Star Crest */}
      <div
        className={`titrit-orbital-stage relative ${dims.crest} shrink-0 flex items-center justify-center`}
      >
        {/* Subtle warm ambient gold halo behind crest (lg only) */}
        {size === 'lg' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[-18%] rounded-full opacity-75"
            style={{
              background:
                'radial-gradient(circle, rgba(229, 181, 59, 0.22) 0%, rgba(20, 61, 59, 0.08) 46%, transparent 72%)',
            }}
          />
        )}

        {/* 3D Tilted Open Orbital Diamond / Ring Halo */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-[-16%] flex items-center justify-center drop-shadow-[0_4px_8px_rgba(180,123,20,0.22)] ${
            animated ? 'titrit-halo-orbit' : ''
          }`}
          style={
            animated
              ? undefined
              : { transform: 'rotateX(64deg) rotateY(-18deg) rotateZ(24deg)' }
          }
        >
          <svg viewBox="0 0 120 120" className="w-full h-full overflow-visible">
            <defs>
              <linearGradient id={`orbitGold-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFE699" />
                <stop offset="48%" stopColor="#E5B53B" />
                <stop offset="100%" stopColor="#B47B14" />
              </linearGradient>
            </defs>
            {/* Open orbital ring arc */}
            <path
              d="M 106 60 A 46 46 0 1 1 88 23"
              fill="none"
              stroke={`url(#orbitGold-${uid})`}
              strokeWidth="3.8"
              strokeLinecap="round"
            />
            {/* Secondary hairline emerald counter-arc */}
            <path
              d="M 94 20 A 50 50 0 0 1 110 54"
              fill="none"
              stroke="#2A8A7E"
              strokeOpacity="0.72"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeDasharray="3.5 4"
            />
            {/* Orbiting Gold Diamond Node */}
            <path
              d="M 106 53.5 L 112 60 L 106 66.5 L 100 60 Z"
              fill="#FFE699"
              stroke="#B47B14"
              strokeWidth="1.3"
            />
            {/* Orbiting Coral-Ruby Counter Spark */}
            <circle cx="22" cy="87" r="3.4" fill="#FF5E4D" stroke="#FFFDF9" strokeWidth="1.1" />
          </svg>
        </div>

        {/* Multi-Faceted 8-Point Titrit Star (24K Gold + Royal Emerald Crystal + Coral-Ruby Spark) */}
        <div
          className={`relative z-10 w-full h-full flex items-center justify-center drop-shadow-[0_10px_18px_rgba(20,61,59,0.22)] ${
            animated ? 'titrit-star-sway' : ''
          }`}
        >
          <svg
            viewBox="0 0 100 100"
            className="w-full h-full overflow-visible"
            aria-hidden="true"
          >
            <defs>
              {/* 24K Gold Bright & Deep Facets */}
              <linearGradient id={`goldLit-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFF1B8" />
                <stop offset="45%" stopColor="#FFE082" />
                <stop offset="100%" stopColor="#E5B53B" />
              </linearGradient>
              <linearGradient id={`goldShade-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#E5B53B" />
                <stop offset="55%" stopColor="#C8921E" />
                <stop offset="100%" stopColor="#9A660D" />
              </linearGradient>

              {/* Royal Emerald Translucent Crystal Facets */}
              <linearGradient id={`emeraldLit-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#46B8A9" />
                <stop offset="52%" stopColor="#2A8A7E" />
                <stop offset="100%" stopColor="#143D3B" />
              </linearGradient>
              <linearGradient id={`emeraldDeep-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#1E6860" />
                <stop offset="65%" stopColor="#143D3B" />
                <stop offset="100%" stopColor="#0C2927" />
              </linearGradient>

              {/* Coral-Ruby Center Spark */}
              <radialGradient id={`rubyCore-${uid}`} cx="38%" cy="32%" r="68%">
                <stop offset="0%" stopColor="#FFAE9F" />
                <stop offset="42%" stopColor="#FF5E4D" />
                <stop offset="100%" stopColor="#B82518" />
              </radialGradient>
            </defs>

            {/* Tilted Open Diamond Frame Behind Star */}
            <polygon
              points="50,11 89,50 50,89 11,50"
              fill="none"
              stroke={`url(#goldLit-${uid})`}
              strokeOpacity="0.45"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />

            {/* === 4 INTERCARDINAL ROYAL EMERALD CRYSTAL POINTS (NE, SE, SW, NW) === */}
            {/* Top-Right (NE) */}
            <polygon points="50,50 61,39 79,21 50,41" fill={`url(#emeraldLit-${uid})`} />
            <polygon points="50,50 79,21 61,39 59,50" fill={`url(#emeraldDeep-${uid})`} />
            <path d="M50 50 L79 21" stroke="#A7EFE4" strokeOpacity="0.55" strokeWidth="0.9" />

            {/* Bottom-Right (SE) */}
            <polygon points="50,50 59,50 79,79 61,61" fill={`url(#emeraldLit-${uid})`} />
            <polygon points="50,50 79,79 50,59 61,61" fill={`url(#emeraldDeep-${uid})`} />
            <path d="M50 50 L79 79" stroke="#7EDDD0" strokeOpacity="0.45" strokeWidth="0.9" />

            {/* Bottom-Left (SW) */}
            <polygon points="50,50 50,59 21,79 39,61" fill={`url(#emeraldLit-${uid})`} />
            <polygon points="50,50 21,79 41,50 39,61" fill={`url(#emeraldDeep-${uid})`} />
            <path d="M50 50 L21 79" stroke="#7EDDD0" strokeOpacity="0.45" strokeWidth="0.9" />

            {/* Top-Left (NW) */}
            <polygon points="50,50 41,50 21,21 39,39" fill={`url(#emeraldLit-${uid})`} />
            <polygon points="50,50 21,21 50,41 39,39" fill={`url(#emeraldDeep-${uid})`} />
            <path d="M50 50 L21 21" stroke="#A7EFE4" strokeOpacity="0.55" strokeWidth="0.9" />

            {/* Crisp emerald outline bevel */}
            <path
              d="M79 21 L61 39 L79 79 L50 59 L21 79 L39 61 L21 21 L50 41 Z"
              fill="none"
              stroke="#FFE082"
              strokeOpacity="0.5"
              strokeWidth="0.9"
              strokeLinejoin="round"
            />

            {/* === 4 CARDINAL 24K BRUSHED GOLD SCULPTED POINTS (N, E, S, W) === */}
            {/* North Point */}
            <polygon points="50,5 50,50 39,39" fill={`url(#goldLit-${uid})`} />
            <polygon points="50,5 61,39 50,50" fill={`url(#goldShade-${uid})`} />
            {/* East Point */}
            <polygon points="95,50 50,50 61,39" fill={`url(#goldLit-${uid})`} />
            <polygon points="95,50 61,61 50,50" fill={`url(#goldShade-${uid})`} />
            {/* South Point */}
            <polygon points="50,95 50,50 61,61" fill={`url(#goldShade-${uid})`} />
            <polygon points="50,95 39,61 50,50" fill={`url(#goldLit-${uid})`} />
            {/* West Point */}
            <polygon points="5,50 50,50 39,61" fill={`url(#goldShade-${uid})`} />
            <polygon points="5,50 39,39 50,50" fill={`url(#goldLit-${uid})`} />

            {/* Crisp Specular Gold Ridges */}
            <path
              d="M50 5 L61 39 L95 50 L61 61 L50 95 L39 61 L5 50 L39 39 Z"
              fill="none"
              stroke="#FFF6D1"
              strokeOpacity="0.82"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />

            {/* Inner Emerald Octagon Bezel Setting */}
            <polygon
              points="50,35 60.5,39.5 65,50 60.5,60.5 50,65 39.5,60.5 35,50 39.5,39.5"
              fill="#143D3B"
              stroke={`url(#goldLit-${uid})`}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />

            {/* Glowing Coral-Ruby Center Spark */}
            <g className={animated ? 'titrit-spark-pulse' : undefined}>
              <circle cx="50" cy="50" r="10.5" fill="#FF5E4D" fillOpacity="0.28" />
              <polygon
                points="50,39.5 58.5,50 50,60.5 41.5,50"
                fill={`url(#rubyCore-${uid})`}
                stroke="#FFE082"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              {/* Facet highlight */}
              <polygon points="50,41 55.2,48.5 50,49.5 44.8,48.5" fill="#FFFFFF" fillOpacity="0.48" />
              {/* Center white star glint */}
              <path
                d="M50 44.8 L51.1 48.9 L55.2 50 L51.1 51.1 L50 55.2 L48.9 51.1 L44.8 50 L48.9 48.9 Z"
                fill="#FFFDF9"
                fillOpacity="0.92"
              />
            </g>
          </svg>
        </div>
      </div>

      {/* Architectural Wordmark: TITRIT (#143D3B) + Games (Satin Brushed Gold #C8921E) */}
      <div
        role="img"
        aria-label="TITRITGames"
        className={`relative overflow-hidden items-baseline leading-none py-0.5 ${
          iconOnlyBelowSm ? 'hidden sm:inline-flex' : 'inline-flex'
        }`}
      >
        <span
          className={`${dims.titleSize} font-black tracking-[0.04em] text-[#143D3B]`}
          style={{
            fontFamily: 'Outfit, Plus Jakarta Sans, sans-serif',
            textShadow: '0 1px 0 rgba(255, 255, 255, 0.85), 0 4px 12px rgba(20, 61, 59, 0.12)',
          }}
        >
          TITRIT
        </span>
        <span
          className={`${dims.gamesSize} font-bold tracking-[-0.02em] bg-clip-text text-transparent`}
          style={{
            fontFamily: 'Outfit, Plus Jakarta Sans, sans-serif',
            backgroundImage: 'linear-gradient(180deg, #E5B53B 0%, #C8921E 54%, #9E6E10 100%)',
            filter: 'drop-shadow(0 1px 0 rgba(255, 250, 232, 0.9))',
          }}
        >
          Games
        </span>

        {/* Periodic Soft Specular Highlight Sweep */}
        {animated && (
          <span
            aria-hidden="true"
            className="titrit-wordmark-sheen pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-transparent via-white/70 to-transparent"
          />
        )}
      </div>
    </div>
  );
}
