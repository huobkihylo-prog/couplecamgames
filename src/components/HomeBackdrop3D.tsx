import { useId } from 'react';

/* -------------------------------------------------------------------------- */
/*  1. UNISEX RIAD BOTANICAL SPRIG (OLIVE LEAVES, WHITE JASMINE & 24K GOLD)   */
/* -------------------------------------------------------------------------- */
function BotanicalSprigSvg({
  flip = false,
  className = '',
}: {
  flip?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      viewBox="0 0 220 260"
      aria-hidden="true"
      className={`overflow-visible select-none ${className}`}
      style={flip ? { transform: 'scaleX(-1)' } : undefined}
    >
      <defs>
        <linearGradient id={`oliveDeep-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#2C7A6F" />
          <stop offset="55%" stopColor="#1A544E" />
          <stop offset="100%" stopColor="#143D3B" />
        </linearGradient>
        <linearGradient id={`oliveSoft-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#469688" />
          <stop offset="58%" stopColor="#256C63" />
          <stop offset="100%" stopColor="#143D3B" />
        </linearGradient>
        <linearGradient id={`goldSprig-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFE494" />
          <stop offset="52%" stopColor="#E5B53B" />
          <stop offset="100%" stopColor="#B47B14" />
        </linearGradient>
      </defs>

      {/* Main graceful olive branch stem */}
      <path
        d="M 14 244 C 44 198, 72 150, 96 98 C 112 64, 134 38, 168 18"
        fill="none"
        stroke="#1E5B54"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeOpacity="0.82"
      />
      {/* Secondary brushed-gold twig */}
      <path
        d="M 52 184 C 82 162, 118 148, 158 142"
        fill="none"
        stroke={`url(#goldSprig-${uid})`}
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeOpacity="0.85"
      />

      {/* Deep Emerald Olive Leaves */}
      <g transform="translate(56, 178) rotate(-52)">
        <path d="M 0 0 C 12 -10, 32 -10, 44 0 C 32 10, 12 10, 0 0 Z" fill={`url(#oliveDeep-${uid})`} />
        <path d="M 4 0 L 40 0" stroke="#A7E0D5" strokeOpacity="0.45" strokeWidth="1" strokeLinecap="round" />
      </g>
      <g transform="translate(80, 132) rotate(-138)">
        <path d="M 0 0 C 11 -9, 30 -9, 42 0 C 30 9, 11 9, 0 0 Z" fill={`url(#oliveSoft-${uid})`} />
        <path d="M 4 0 L 38 0" stroke="#BCEAE0" strokeOpacity="0.45" strokeWidth="1" strokeLinecap="round" />
      </g>
      <g transform="translate(96, 102) rotate(-32)">
        <path d="M 0 0 C 12 -9.5, 32 -9.5, 45 0 C 32 9.5, 12 9.5, 0 0 Z" fill={`url(#oliveDeep-${uid})`} />
        <path d="M 4 0 L 41 0" stroke="#A7E0D5" strokeOpacity="0.45" strokeWidth="1" strokeLinecap="round" />
      </g>
      <g transform="translate(118, 62) rotate(-122)">
        <path d="M 0 0 C 10 -8, 28 -8, 38 0 C 28 8, 10 8, 0 0 Z" fill={`url(#oliveSoft-${uid})`} />
        <path d="M 4 0 L 34 0" stroke="#BCEAE0" strokeOpacity="0.42" strokeWidth="0.9" strokeLinecap="round" />
      </g>
      <g transform="translate(148, 30) rotate(-20)">
        <path d="M 0 0 C 9 -7, 25 -7, 34 0 C 25 7, 9 7, 0 0 Z" fill={`url(#oliveDeep-${uid})`} />
      </g>

      {/* Brushed 24K Gold Accent Leaf Sprigs */}
      <g transform="translate(94, 162) rotate(12)">
        <path d="M 0 0 C 9 -6.5, 24 -6.5, 32 0 C 24 6.5, 9 6.5, 0 0 Z" fill={`url(#goldSprig-${uid})`} fillOpacity="0.88" />
      </g>
      <g transform="translate(126, 146) rotate(-24)">
        <path d="M 0 0 C 8 -5.5, 21 -5.5, 28 0 C 21 5.5, 8 5.5, 0 0 Z" fill={`url(#goldSprig-${uid})`} fillOpacity="0.85" />
      </g>
      <g transform="translate(146, 142) rotate(18)">
        <path d="M 0 0 C 7 -5, 18 -5, 24 0 C 18 5, 7 5, 0 0 Z" fill={`url(#goldSprig-${uid})`} fillOpacity="0.78" />
      </g>

      {/* Crisp White Jasmine Blossoms with Warm Gold Stamens */}
      {[
        { x: 76, y: 152, scale: 1 },
        { x: 132, y: 80, scale: 0.84 },
        { x: 164, y: 136, scale: 0.72 },
      ].map((flower, idx) => (
        <g key={idx} transform={`translate(${flower.x}, ${flower.y}) scale(${flower.scale})`}>
          {[0, 72, 144, 216, 288].map((deg) => (
            <ellipse
              key={deg}
              cx="0"
              cy="-9.5"
              rx="4.6"
              ry="8.5"
              fill="#FFFFFF"
              stroke="#E6DFD3"
              strokeWidth="0.9"
              transform={`rotate(${deg})`}
            />
          ))}
          <circle cx="0" cy="0" r="3.6" fill="#E5B53B" />
          <circle cx="-0.8" cy="-0.8" r="1.3" fill="#FFF7D6" />
        </g>
      ))}
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/*  2. PIECE 1: ROTATING MOROCCAN CARTA CARDS (DHEB SUN-COIN + EMERALD BACK)  */
/* -------------------------------------------------------------------------- */
function CartaPairPiece({ compact = false }: { compact?: boolean }) {
  const uid = useId().replace(/:/g, '');
  const cardW = compact ? 'w-[46px] h-[70px]' : 'w-[76px] h-[116px] xl:w-[86px] xl:h-[130px]';

  return (
    <div
      className={`riad-piece-perspective relative flex items-center justify-center ${
        compact ? 'w-[76px] h-[80px]' : 'w-[136px] h-[146px] xl:w-[152px] xl:h-[160px]'
      }`}
    >
      {/* Back Card: Royal Emerald & 24K Gold Geometric Card Back (+11deg) */}
      <div
        className={`riad-carta-float-b absolute ${
          compact ? 'right-1 top-1' : 'right-1 top-2'
        } ${cardW} rounded-[10px] shadow-[0_14px_26px_rgba(20,61,59,0.24)]`}
      >
        <svg viewBox="0 0 84 128" className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id={`cartaBackBg-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1D5E58" />
              <stop offset="55%" stopColor="#143D3B" />
              <stop offset="100%" stopColor="#0C2927" />
            </linearGradient>
            <linearGradient id={`cartaGold-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFE494" />
              <stop offset="50%" stopColor="#E5B53B" />
              <stop offset="100%" stopColor="#B47B14" />
            </linearGradient>
          </defs>
          <rect
            x="1.5"
            y="1.5"
            width="81"
            height="125"
            rx="10"
            fill="#F4F1E8"
            stroke="#DFD5C3"
            strokeWidth="1.5"
          />
          <rect x="6" y="6" width="72" height="116" rx="6.5" fill={`url(#cartaBackBg-${uid})`} />
          <rect
            x="10.5"
            y="10.5"
            width="63"
            height="107"
            rx="4"
            fill="none"
            stroke={`url(#cartaGold-${uid})`}
            strokeWidth="1.3"
            strokeOpacity="0.88"
          />
          {/* Moroccan 8-point Khatam medallion */}
          <g transform="translate(42, 64)">
            <rect
              x="-16"
              y="-16"
              width="32"
              height="32"
              fill="none"
              stroke={`url(#cartaGold-${uid})`}
              strokeWidth="1.3"
            />
            <rect
              x="-16"
              y="-16"
              width="32"
              height="32"
              fill="none"
              stroke={`url(#cartaGold-${uid})`}
              strokeWidth="1.3"
              transform="rotate(45)"
            />
            <circle cx="0" cy="0" r="8.5" fill="#143D3B" stroke="#FFE082" strokeWidth="1.2" />
            <path
              d="M0 -5.5 L1.5 -1.5 L5.5 0 L1.5 1.5 L0 5.5 L-1.5 1.5 L-5.5 0 L-1.5 -1.5 Z"
              fill="#FF5E4D"
            />
          </g>
          {/* Corner diamond finials */}
          <path d="M42 18 L46 24 L42 30 L38 24 Z" fill="#E5B53B" fillOpacity="0.72" />
          <path d="M42 98 L46 104 L42 110 L38 104 Z" fill="#E5B53B" fillOpacity="0.72" />
        </svg>
      </div>

      {/* Front Card: Authentic Moroccan Sun-Coin (Dheb Ace) Face (-14deg) */}
      <div
        className={`riad-carta-float-a absolute ${
          compact ? 'left-0.5 bottom-0.5' : 'left-1 bottom-1'
        } ${cardW} rounded-[10px] shadow-[0_18px_32px_rgba(20,61,59,0.2)]`}
      >
        <svg viewBox="0 0 84 128" className="w-full h-full overflow-visible">
          <defs>
            <radialGradient id={`dhebSun-${uid}`} cx="38%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#FFF3B8" />
              <stop offset="52%" stopColor="#E5B53B" />
              <stop offset="100%" stopColor="#B87E14" />
            </radialGradient>
          </defs>
          {/* Vintage warm ivory Moroccan Carta cardstock */}
          <rect
            x="1.5"
            y="1.5"
            width="81"
            height="125"
            rx="10"
            fill="#F6F2E8"
            stroke="#DDD2BF"
            strokeWidth="1.5"
          />
          {/* Crisp dark-charcoal inner rectangular border */}
          <rect
            x="6.5"
            y="6.5"
            width="71"
            height="115"
            rx="4.5"
            fill="none"
            stroke="#2B2B2B"
            strokeWidth="1.4"
          />
          {/* Corner index "1" */}
          <text
            x="11.5"
            y="20"
            fill="#143D3B"
            fontSize="11.5"
            fontWeight="900"
            fontFamily="Outfit, sans-serif"
          >
            1
          </text>
          <text
            x="72.5"
            y="115"
            fill="#143D3B"
            fontSize="11.5"
            fontWeight="900"
            fontFamily="Outfit, sans-serif"
            textAnchor="end"
          >
            1
          </text>
          {/* Top & Bottom Decorative Moroccan Ribbons */}
          <path
            d="M22 33 Q42 22 62 33 L58 41 Q42 32 26 41 Z"
            fill="#143D3B"
            stroke="#2B2B2B"
            strokeWidth="0.9"
          />
          <path d="M26 36 Q42 28 58 36" fill="none" stroke="#FF5E4D" strokeWidth="2.2" />
          <path
            d="M22 95 Q42 106 62 95 L58 87 Q42 96 26 87 Z"
            fill="#143D3B"
            stroke="#2B2B2B"
            strokeWidth="0.9"
          />
          <path d="M26 92 Q42 100 58 92" fill="none" stroke="#FF5E4D" strokeWidth="2.2" />

          {/* Ornate Golden Moroccan Sun-Coin (Dheb) Centerpiece */}
          <g transform="translate(42, 64)">
            <circle cx="0" cy="0" r="21" fill={`url(#dhebSun-${uid})`} stroke="#7D540B" strokeWidth="1.4" />
            <circle
              cx="0"
              cy="0"
              r="16.5"
              fill="none"
              stroke="#FFF5C4"
              strokeWidth="1.1"
              strokeDasharray="2.5 2.2"
            />
            <circle cx="0" cy="0" r="12.5" fill="#FBE58D" stroke="#9B6A0F" strokeWidth="1" />
            {/* 8-point sun star inside coin */}
            <path
              d="M0 -10.5 L2.4 -3.2 L9.5 -4.5 L3.8 0.4 L9.5 5.2 L2.4 3.5 L0 10.5 L-2.4 3.5 L-9.5 5.2 L-3.8 0.4 L-9.5 -4.5 L-2.4 -3.2 Z"
              fill="#C88B14"
            />
            <circle cx="0" cy="0" r="3.4" fill="#FFF8DC" stroke="#8C5D0A" strokeWidth="0.8" />
          </g>
        </svg>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  3. PIECE 2: ROLLING TRUE 3D DICE (24K GOLD & ROYAL EMERALD)               */
/* -------------------------------------------------------------------------- */
const PIP_LAYOUTS: Record<1 | 2 | 3 | 4 | 5 | 6, [number, number][]> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [26, 26],
    [50, 50],
    [74, 74],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [26, 26],
    [74, 26],
    [50, 50],
    [26, 74],
    [74, 74],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

function RollingDie3D({
  variant,
  size = 46,
}: {
  variant: 'gold' | 'emerald';
  size?: number;
}) {
  const half = size / 2;
  const isGold = variant === 'gold';

  const faceStyleBase = isGold
    ? {
        background: 'linear-gradient(142deg, #FFF3BD 0%, #F1C94E 42%, #E5B53B 72%, #B98014 100%)',
        border: '1.5px solid #FFF7D1',
        boxShadow:
          'inset 0 2px 4px rgba(255,255,255,0.75), inset 0 -3px 6px rgba(114,72,6,0.34)',
      }
    : {
        background: 'linear-gradient(142deg, #2C867B 0%, #19534E 46%, #143D3B 78%, #0B2624 100%)',
        border: '1.5px solid rgba(229, 181, 59, 0.72)',
        boxShadow:
          'inset 0 2px 4px rgba(145,235,222,0.32), inset 0 -3px 6px rgba(4,17,16,0.52)',
      };

  const pipFill = isGold ? '#143D3B' : '#FFE082';
  const pipStroke = isGold ? '#FFF4C2' : '#9B6B12';

  const faces: { num: 1 | 2 | 3 | 4 | 5 | 6; transform: string }[] = [
    { num: 5, transform: `rotateY(0deg) translateZ(${half}px)` },
    { num: 2, transform: `rotateY(180deg) translateZ(${half}px)` },
    { num: 3, transform: `rotateY(90deg) translateZ(${half}px)` },
    { num: 4, transform: `rotateY(-90deg) translateZ(${half}px)` },
    { num: 6, transform: `rotateX(90deg) translateZ(${half}px)` },
    { num: 1, transform: `rotateX(-90deg) translateZ(${half}px)` },
  ];

  return (
    <div
      className="riad-piece-perspective relative flex flex-col items-center"
      style={{ width: size + 16, height: size + 20 }}
    >
      <div
        className={isGold ? 'riad-die-roll-gold' : 'riad-die-roll-emerald'}
        style={{
          width: size,
          height: size,
          position: 'relative',
          marginTop: 4,
        }}
      >
        {/* Solid 3-axis inner core planes so rounded cube edges never show hollow gaps while tumbling */}
        {[
          'rotateY(0deg)',
          'rotateY(90deg)',
          'rotateX(90deg)',
        ].map((coreTransform, idx) => (
          <div
            key={`core-${idx}`}
            style={{
              position: 'absolute',
              inset: 2,
              borderRadius: Math.max(5, Math.round(size * 0.14)),
              background: isGold ? '#C9901A' : '#0E2E2C',
              transform: coreTransform,
            }}
          />
        ))}
        {faces.map((face) => (
          <div
            key={face.num}
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: Math.max(7, Math.round(size * 0.18)),
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
              transform: face.transform,
              ...faceStyleBase,
            }}
          >
            <svg viewBox="0 0 100 100" className="w-full h-full">
              {PIP_LAYOUTS[face.num].map(([cx, cy], idx) => (
                <circle
                  key={idx}
                  cx={cx}
                  cy={cy}
                  r={face.num === 1 ? 13 : 9.4}
                  fill={face.num === 1 && isGold ? '#FF5E4D' : pipFill}
                  stroke={pipStroke}
                  strokeWidth="1.6"
                />
              ))}
            </svg>
          </div>
        ))}
      </div>
      {/* Soft studio ground shadow */}
      <div
        className="mt-2 rounded-full opacity-35"
        style={{
          width: size * 0.86,
          height: 8,
          background:
            'radial-gradient(ellipse at center, rgba(20,61,59,0.55) 0%, transparent 74%)',
        }}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  4. PIECE 3: GLOSSY OBSIDIAN BILLIARD 8-BALL                               */
/* -------------------------------------------------------------------------- */
function BilliardEightBallPiece({ size = 62 }: { size?: number }) {
  const uid = useId().replace(/:/g, '');
  return (
    <div className="riad-eightball-drift relative inline-flex flex-col items-center">
      <svg
        width={size}
        height={size}
        viewBox="0 0 80 80"
        className="overflow-visible drop-shadow-[0_14px_22px_rgba(14,22,28,0.28)]"
      >
        <defs>
          <radialGradient id={`obsidianBall-${uid}`} cx="34%" cy="28%" r="68%">
            <stop offset="0%" stopColor="#434D5B" />
            <stop offset="28%" stopColor="#1C222B" />
            <stop offset="70%" stopColor="#0D1016" />
            <stop offset="100%" stopColor="#05070A" />
          </radialGradient>
          <radialGradient id={`ballSpec-${uid}`} cx="32%" cy="24%" r="36%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.88" />
            <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* Main glossy resin sphere */}
        <circle cx="40" cy="40" r="34" fill={`url(#obsidianBall-${uid})`} />
        {/* Warm gold-emerald studio bounce rim on lower right */}
        <path
          d="M 18 62 A 31 31 0 0 0 65 55"
          fill="none"
          stroke="#E5B53B"
          strokeOpacity="0.32"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        {/* Crisp Ivory White 8-Ball Circle */}
        <circle cx="43" cy="42" r="14.5" fill="#FAF7F2" stroke="#D8D1C5" strokeWidth="1" />
        <text
          x="43"
          y="48"
          textAnchor="middle"
          fill="#11151B"
          fontSize="19"
          fontWeight="900"
          fontFamily="Outfit, sans-serif"
        >
          8
        </text>
        {/* Curved Studio Specular Gloss */}
        <ellipse
          cx="29"
          cy="24"
          rx="13"
          ry="7.5"
          fill={`url(#ballSpec-${uid})`}
          transform="rotate(-28 29 24)"
        />
        <circle cx="24" cy="21" r="3.2" fill="#FFFFFF" fillOpacity="0.82" />
      </svg>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  5. PIECE 4: ROYAL EMERALD & 24K GOLD VIP CASINO CHIP                      */
/* -------------------------------------------------------------------------- */
function VipCasinoChipPiece({ size = 64 }: { size?: number }) {
  const uid = useId().replace(/:/g, '');
  return (
    <div className="riad-piece-perspective inline-flex items-center justify-center">
      <div className="riad-vipchip-tilt">
        <svg
          width={size}
          height={size}
          viewBox="0 0 80 80"
          className="overflow-visible drop-shadow-[0_14px_22px_rgba(20,61,59,0.26)]"
        >
          <defs>
            <linearGradient id={`chipGold-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFF0B3" />
              <stop offset="50%" stopColor="#E5B53B" />
              <stop offset="100%" stopColor="#A97410" />
            </linearGradient>
            <linearGradient id={`chipEmerald-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#26776D" />
              <stop offset="55%" stopColor="#143D3B" />
              <stop offset="100%" stopColor="#0C2927" />
            </linearGradient>
          </defs>
          {/* 3D Clay Thickness Base */}
          <ellipse cx="40" cy="43.5" rx="34" ry="32.5" fill="#0A2220" />
          {/* Main Royal Emerald Body */}
          <circle
            cx="40"
            cy="39.5"
            r="34"
            fill={`url(#chipEmerald-${uid})`}
            stroke="#0C2927"
            strokeWidth="1.5"
          />
          {/* 6 Brushed 24K Gold Edge Inlay Stripes */}
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <rect
              key={deg}
              x="36"
              y="6.2"
              width="8"
              height="8.8"
              rx="2"
              fill={`url(#chipGold-${uid})`}
              transform={`rotate(${deg} 40 39.5)`}
            />
          ))}
          {/* Inner Dashed Gold Filigree Ring */}
          <circle
            cx="40"
            cy="39.5"
            r="25"
            fill="none"
            stroke="#FFE082"
            strokeWidth="1.6"
            strokeDasharray="4 3"
            strokeOpacity="0.88"
          />
          {/* Ivory Center Medallion */}
          <circle
            cx="40"
            cy="39.5"
            r="19.5"
            fill="#FAF7F2"
            stroke={`url(#chipGold-${uid})`}
            strokeWidth="2.2"
          />
          {/* VIP Architectural Wordmark */}
          <text
            x="40"
            y="44.5"
            textAnchor="middle"
            fill="#143D3B"
            fontSize="14.5"
            fontWeight="900"
            letterSpacing="1.1"
            fontFamily="Outfit, sans-serif"
          >
            VIP
          </text>
          {/* Tiny Coral-Gold Star Accent */}
          <path
            d="M40 24.5 L41.2 27.6 L44.3 28.8 L41.2 30 L40 33.1 L38.8 30 L35.7 28.8 L38.8 27.6 Z"
            fill="#E5B53B"
          />
          {/* Specular Top Sheen */}
          <path
            d="M18 24 C 24 14, 34 10, 46 11"
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity="0.46"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  6. PIECE 5: GLOSSY CORAL-AND-GOLD BOARD GAME PAWN                         */
/* -------------------------------------------------------------------------- */
function BoardPawnPiece({ size = 56 }: { size?: number }) {
  const uid = useId().replace(/:/g, '');
  return (
    <div className="riad-pawn-float inline-flex items-center justify-center">
      <svg
        width={size}
        height={Math.round(size * 1.2)}
        viewBox="0 0 64 78"
        className="overflow-visible drop-shadow-[0_14px_20px_rgba(255,94,77,0.28)]"
      >
        <defs>
          <linearGradient id={`pawnCoral-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FF8A7A" />
            <stop offset="48%" stopColor="#FF5E4D" />
            <stop offset="100%" stopColor="#C23223" />
          </linearGradient>
          <linearGradient id={`pawnGold-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFF2B8" />
            <stop offset="50%" stopColor="#E5B53B" />
            <stop offset="100%" stopColor="#A97410" />
          </linearGradient>
        </defs>
        {/* Soft studio shadow */}
        <ellipse cx="32" cy="71" rx="20" ry="5.2" fill="#143D3B" fillOpacity="0.16" />
        {/* 24K Gold Base Rim */}
        <ellipse cx="32" cy="66" rx="20" ry="6.2" fill={`url(#pawnGold-${uid})`} stroke="#9E6A0C" strokeWidth="1.2" />
        {/* Turned Coral Body */}
        <path
          d="M 15 64 C 17 48, 22 39, 25 33 L 39 33 C 42 39, 47 48, 49 64 C 41 68, 23 68, 15 64 Z"
          fill={`url(#pawnCoral-${uid})`}
          stroke="#FFF8F5"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        {/* Brushed Gold Collar Ring */}
        <ellipse cx="32" cy="34" rx="10.5" ry="3.6" fill={`url(#pawnGold-${uid})`} stroke="#FFF4C2" strokeWidth="1" />
        {/* Glossy Coral Head Sphere */}
        <circle
          cx="32"
          cy="20"
          r="12.5"
          fill={`url(#pawnCoral-${uid})`}
          stroke="#FFF8F5"
          strokeWidth="1.5"
        />
        {/* Crisp Specular Highlights */}
        <ellipse cx="27.5" cy="15.5" rx="4.2" ry="2.8" fill="#FFFFFF" fillOpacity="0.62" transform="rotate(-26 27.5 15.5)" />
        <path
          d="M 22 57 C 23.5 47, 25.5 41, 27.5 38"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.42"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  7. MAIN BACKDROP: RIAD ROYAL CANVAS + DESKTOP MARGIN GAME PIECES          */
/* -------------------------------------------------------------------------- */
/**
 * Unisex Riad Royal visual stage for the Home screen ONLY.
 * - Warm ivory canvas (#FAF7F2) with subtle 8-point Moroccan star watermark (`opacity-[0.055]`).
 * - Desktop (`md:`): Frames open left/right margins with unisex olive/jasmine/gold sprigs and
 *   all 5 60fps floating/rotating/rolling 3D game pieces — strictly outside the centered card.
 * - Mobile (`< md`): Keeps top bar, hero logo & card 100% clear with a delicate top-left sprig;
 *   all 5 game pieces sit neatly in flow below the card via `<HomeMobilePiecesShelf />`.
 */
export function HomeBackdrop3D() {
  const uid = useId().replace(/:/g, '');

  return (
    <div
      aria-hidden="true"
      data-testid="home-backdrop-3d"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none z-0"
    >
      {/* Luminous Riad Royal Ivory / Subtle Gold & Royal Emerald Light Wash */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            'radial-gradient(680px 460px at 8% 4%, rgba(229, 181, 59, 0.12), transparent 68%), radial-gradient(640px 480px at 92% 10%, rgba(20, 61, 59, 0.08), transparent 68%), radial-gradient(640px 420px at 50% 98%, rgba(255, 94, 77, 0.06), transparent 68%)',
        }}
      />

      {/* Subtle Architectural 8-Point Moroccan Star Watermark (opacity-[0.055]) */}
      <svg className="absolute inset-0 w-full h-full opacity-[0.055]" preserveAspectRatio="none">
        <defs>
          <pattern
            id={`riadStarPattern-${uid}`}
            width="120"
            height="120"
            patternUnits="userSpaceOnUse"
          >
            {/* Interlocking 8-point Rub el Hizb Moroccan Star */}
            <g transform="translate(60, 60)" fill="none" stroke="#143D3B" strokeWidth="1.2">
              <rect x="-24" y="-24" width="48" height="48" />
              <rect x="-24" y="-24" width="48" height="48" transform="rotate(45)" />
              <circle cx="0" cy="0" r="10" stroke="#C8921E" strokeWidth="1.1" />
              <path
                d="M0 -34 L0 -46 M0 34 L0 46 M-34 0 L-46 0 M34 0 L46 0"
                stroke="#143D3B"
                strokeOpacity="0.65"
                strokeWidth="1"
              />
            </g>
            {/* Corner diamond connector */}
            <polygon
              points="0,-9 9,0 0,9 -9,0"
              fill="none"
              stroke="#C8921E"
              strokeWidth="1"
            />
            <polygon
              points="120,-9 129,0 120,9 111,0"
              fill="none"
              stroke="#C8921E"
              strokeWidth="1"
            />
            <polygon
              points="0,111 9,120 0,129 -9,120"
              fill="none"
              stroke="#C8921E"
              strokeWidth="1"
            />
            <polygon
              points="120,111 129,120 120,129 111,120"
              fill="none"
              stroke="#C8921E"
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#riadStarPattern-${uid})`} />
      </svg>

      {/* === MOBILE TOP-LEFT DELICATE OLIVE & JASMINE CORNER SPRIG (ZERO OVERLAP) === */}
      <div className="md:hidden absolute top-[54px] -left-6 w-[112px] h-[130px] opacity-75">
        <div className="riad-botanical-sway-a w-full h-full">
          <BotanicalSprigSvg className="w-full h-full" />
        </div>
      </div>

      {/* === DESKTOP LEFT MARGIN STAGE (OPEN SPACE OUTSIDE CENTERED CARD) === */}
      <div className="hidden md:block">
        {/* Top-Left Unisex Olive, Jasmine & Gold Botanical Spray */}
        <div className="absolute top-[52px] -left-10 lg:-left-6 xl:-left-2 w-[166px] lg:w-[196px] xl:w-[222px] opacity-85">
          <div className="riad-botanical-sway-a">
            <BotanicalSprigSvg className="w-full h-auto" />
          </div>
        </div>

        {/* Bottom-Left Subtle Botanical Accent */}
        <div className="hidden lg:block absolute -bottom-10 -left-8 w-[184px] xl:w-[210px] opacity-72 rotate-[12deg]">
          <div className="riad-botanical-sway-b">
            <BotanicalSprigSvg className="w-full h-auto" />
          </div>
        </div>

        {/* Piece 1: Rotating Moroccan Carta Cards (Upper-Left Wing) */}
        <div
          data-testid="home-piece-carta"
          className="absolute top-[27%] left-[3%] lg:left-[7%] xl:left-[11.5%] md:scale-75 lg:scale-90 xl:scale-100 origin-center"
        >
          <CartaPairPiece />
        </div>

        {/* Piece 2A: Rolling Royal Emerald 3D Die (Mid-Lower-Left Wing) */}
        <div
          data-testid="home-piece-die-emerald"
          className="absolute top-[58%] left-[4%] lg:left-[8.5%] xl:left-[13%] md:scale-80 lg:scale-95 xl:scale-100 origin-center"
        >
          <RollingDie3D variant="emerald" size={44} />
        </div>

        {/* Piece 5: Glossy Coral-and-Gold Board Pawn (Lower-Left Wing) */}
        <div
          data-testid="home-piece-pawn"
          className="absolute bottom-[9%] left-[9%] lg:left-[14%] xl:left-[19.5%] md:scale-80 lg:scale-95 xl:scale-100 origin-center"
        >
          <BoardPawnPiece size={56} />
        </div>
      </div>

      {/* === DESKTOP RIGHT MARGIN STAGE (OPEN SPACE OUTSIDE CENTERED CARD) === */}
      <div className="hidden md:block">
        {/* Top-Right Unisex Olive, Jasmine & Gold Botanical Spray (Mirrored) */}
        <div className="absolute top-[52px] -right-10 lg:-right-6 xl:-right-2 w-[166px] lg:w-[196px] xl:w-[222px] opacity-85">
          <div className="riad-botanical-sway-b">
            <BotanicalSprigSvg flip className="w-full h-auto" />
          </div>
        </div>

        {/* Bottom-Right Subtle Botanical Accent */}
        <div className="hidden lg:block absolute -bottom-10 -right-8 w-[184px] xl:w-[210px] opacity-72 -rotate-[12deg]">
          <div className="riad-botanical-sway-a">
            <BotanicalSprigSvg flip className="w-full h-auto" />
          </div>
        </div>

        {/* Piece 2B: Rolling 24K Gold 3D Die (Upper-Right Wing) */}
        <div
          data-testid="home-piece-die-gold"
          className="absolute top-[25%] right-[5%] lg:right-[9%] xl:right-[14.5%] md:scale-80 lg:scale-95 xl:scale-100 origin-center"
        >
          <RollingDie3D variant="gold" size={48} />
        </div>

        {/* Piece 3: Glossy Billiard 8-Ball (Mid-Right Wing) */}
        <div
          data-testid="home-piece-eightball"
          className="absolute top-[50%] right-[3%] lg:right-[6.5%] xl:right-[10.5%] md:scale-80 lg:scale-95 xl:scale-100 origin-center"
        >
          <BilliardEightBallPiece size={66} />
        </div>

        {/* Piece 4: Royal Emerald & Gold VIP Casino Chip (Lower-Right Wing) */}
        <div
          data-testid="home-piece-vipchip"
          className="absolute bottom-[9%] right-[9%] lg:right-[14%] xl:right-[19%] md:scale-80 lg:scale-95 xl:scale-100 origin-center"
        >
          <VipCasinoChipPiece size={68} />
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  8. MOBILE BOTTOM GAME-PIECES SHOWCASE (STRICTLY BELOW CARD — ZERO OVERLAP)*/
/* -------------------------------------------------------------------------- */
export function HomeMobilePiecesShelf() {
  return (
    <div
      aria-hidden="true"
      data-testid="home-mobile-pieces-shelf"
      className="md:hidden pointer-events-none relative w-full max-w-[390px] mx-auto pt-4 pb-2 px-2 overflow-visible select-none"
    >
      {/* Subtle bottom-edge olive & jasmine botanical framing tucked outward */}
      <div className="absolute -left-9 -bottom-5 w-[92px] opacity-55">
        <div className="riad-botanical-sway-a">
          <BotanicalSprigSvg className="w-full h-auto" />
        </div>
      </div>
      <div className="absolute -right-9 -bottom-5 w-[92px] opacity-55">
        <div className="riad-botanical-sway-b">
          <BotanicalSprigSvg flip className="w-full h-auto" />
        </div>
      </div>

      {/* Curated horizontal 60fps 3D pieces parade — never covers card or controls */}
      <div className="relative z-10 flex items-center justify-between gap-1 px-1">
        <CartaPairPiece compact />
        <RollingDie3D variant="gold" size={34} />
        <BoardPawnPiece size={38} />
        <VipCasinoChipPiece size={44} />
        <BilliardEightBallPiece size={44} />
      </div>
    </div>
  );
}
