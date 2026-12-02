import { useCallback, useRef } from 'react';
import { BookOpen, RotateCcw, Sparkles, X } from 'lucide-react';
import type { PoolTableSkin } from '../../game/poolTypes';
import { useI18n } from '../../i18n/LanguageContext';

export interface PoolBallVisualStyle {
  id: number;
  base: string;
  dark: string;
  stripe: boolean;
}

export const POOL_BALL_STYLES: Record<number, PoolBallVisualStyle> = {
  0: { id: 0, base: '#F5F2EA', dark: '#C4BEB0', stripe: false },
  1: { id: 1, base: '#EAB308', dark: '#9A6B04', stripe: false },
  2: { id: 2, base: '#1D4ED8', dark: '#133088', stripe: false },
  3: { id: 3, base: '#DC2626', dark: '#8A1515', stripe: false },
  4: { id: 4, base: '#5B21B6', dark: '#361070', stripe: false },
  5: { id: 5, base: '#EA580C', dark: '#9A3306', stripe: false },
  6: { id: 6, base: '#15803D', dark: '#0D4D25', stripe: false },
  7: { id: 7, base: '#881337', dark: '#4F091E', stripe: false },
  8: { id: 8, base: '#111111', dark: '#040405', stripe: false },
  9: { id: 9, base: '#EAB308', dark: '#9A6B04', stripe: true },
  10: { id: 10, base: '#1D4ED8', dark: '#133088', stripe: true },
  11: { id: 11, base: '#DC2626', dark: '#8A1515', stripe: true },
  12: { id: 12, base: '#5B21B6', dark: '#361070', stripe: true },
  13: { id: 13, base: '#EA580C', dark: '#9A3306', stripe: true },
  14: { id: 14, base: '#15803D', dark: '#0D4D25', stripe: true },
  15: { id: 15, base: '#881337', dark: '#4F091E', stripe: true },
};

export interface PoolSkinTheme {
  id: PoolTableSkin;
  feltCenter: string;
  feltMid: string;
  feltEdge: string;
  feltBounce: string;
  cushionFace: string;
  cushionDark: string;
  cushionTop: string;
  railOuterLight: string;
  railOuterDark: string;
  railInnerBevel: string;
  railStroke: string;
  plateLight: string;
  plateMid: string;
  plateDark: string;
  diamondFill: string;
  diamondStroke: string;
  cueButt: string;
  cueButtAccent: string;
  cueShaft: string;
  cueRing: string;
  cueWrap: string;
  cueVeneer: string;
  channelBg: string;
  channelBorder: string;
}

export const POOL_SKIN_THEMES: Record<PoolTableSkin, PoolSkinTheme> = {
  classic: {
    id: 'classic',
    feltCenter: '#247D94',
    feltMid: '#1F6E82',
    feltEdge: '#144B5A',
    feltBounce: 'rgba(42, 136, 158, 0.24)',
    cushionFace: '#195B6C',
    cushionDark: '#0F3C48',
    cushionTop: '#2E8EA6',
    railOuterLight: '#9C653A',
    railOuterDark: '#522F15',
    railInnerBevel: '#7C4C27',
    railStroke: '#381E0C',
    plateLight: '#E6CC8E',
    plateMid: '#B99449',
    plateDark: '#73561E',
    diamondFill: '#EAE2CE',
    diamondStroke: '#4D331B',
    cueButt: '#4C2617',
    cueButtAccent: '#25120B',
    cueShaft: '#E8D2AE',
    cueRing: '#C9A452',
    cueWrap: '#1D1E22',
    cueVeneer: '#E6CFA8',
    channelBg: 'from-[#E8D2A0] via-[#C9A353] to-[#98752B]',
    channelBorder: '#82611F',
  },
  girly: {
    id: 'girly',
    feltCenter: '#7E344D',
    feltMid: '#6E2C42',
    feltEdge: '#491B2B',
    feltBounce: 'rgba(136, 62, 88, 0.24)',
    cushionFace: '#5B2235',
    cushionDark: '#3A1421',
    cushionTop: '#964561',
    railOuterLight: '#8E5157',
    railOuterDark: '#472127',
    railInnerBevel: '#6E393F',
    railStroke: '#2E1418',
    plateLight: '#E7DBDC',
    plateMid: '#BCA8AC',
    plateDark: '#79656A',
    diamondFill: '#F0E6E8',
    diamondStroke: '#4D2B31',
    cueButt: '#582532',
    cueButtAccent: '#2B1118',
    cueShaft: '#EDE0CE',
    cueRing: '#D2B59E',
    cueWrap: '#231A1E',
    cueVeneer: '#E8D1D5',
    channelBg: 'from-[#EBD7DC] via-[#C9A3AE] to-[#99727E]',
    channelBorder: '#825B67',
  },
  golden: {
    id: 'golden',
    feltCenter: '#237B52',
    feltMid: '#1E6B47',
    feltEdge: '#12462E',
    feltBounce: 'rgba(42, 134, 88, 0.24)',
    cushionFace: '#175739',
    cushionDark: '#0D3623',
    cushionTop: '#2E9162',
    railOuterLight: '#663B26',
    railOuterDark: '#2A150B',
    railInnerBevel: '#4B2918',
    railStroke: '#1B0D06',
    plateLight: '#EBD18E',
    plateMid: '#BD9642',
    plateDark: '#735416',
    diamondFill: '#EFE6CE',
    diamondStroke: '#382210',
    cueButt: '#251D1A',
    cueButtAccent: '#110D0C',
    cueShaft: '#EAD5B0',
    cueRing: '#CCA44B',
    cueWrap: '#16171B',
    cueVeneer: '#E6CFA2',
    channelBg: 'from-[#EDD79C] via-[#C89F45] to-[#916D1D]',
    channelBorder: '#7A5B16',
  },
};

/**
 * Custom 3D boutique luxury pool table preview SVG for the 4th Lobby Card.
 */
export function PoolLobbyCardSvg({
  skin = 'classic',
  className = 'w-full h-36',
}: {
  skin?: PoolTableSkin;
  className?: string;
}) {
  const theme = POOL_SKIN_THEMES[skin];
  return (
    <svg
      viewBox="0 0 260 154"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`poolCardFelt-${skin}`} cx="50%" cy="46%" r="65%">
          <stop offset="0%" stopColor={theme.feltCenter} />
          <stop offset="68%" stopColor={theme.feltMid} />
          <stop offset="100%" stopColor={theme.feltEdge} />
        </radialGradient>
        <linearGradient id={`poolCardWood-${skin}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={theme.railOuterLight} />
          <stop offset="100%" stopColor={theme.railOuterDark} />
        </linearGradient>
        <linearGradient id={`poolCardPlate-${skin}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={theme.plateLight} />
          <stop offset="55%" stopColor={theme.plateMid} />
          <stop offset="100%" stopColor={theme.plateDark} />
        </linearGradient>
        <filter id="poolCardDrop" x="-10%" y="-10%" width="120%" height="130%">
          <feDropShadow dx="0" dy="8" stdDeviation="6" floodColor="#1F242D" floodOpacity="0.16" />
        </filter>
      </defs>

      {/* Soft Cream Studio Background */}
      <rect width="260" height="154" rx="16" fill="#FFFDF9" />
      <ellipse cx="130" cy="84" rx="108" ry="52" fill="#EAE4DC" opacity="0.45" />

      {/* 3D Wood Frame */}
      <g filter="url(#poolCardDrop)">
        <rect
          x="18"
          y="20"
          width="224"
          height="114"
          rx="18"
          fill={`url(#poolCardWood-${skin})`}
          stroke={theme.railStroke}
          strokeWidth="2"
        />
        {/* Inner Cushion Frame */}
        <rect
          x="31"
          y="33"
          width="198"
          height="88"
          rx="9"
          fill={theme.cushionFace}
        />
        {/* Felt Surface */}
        <rect
          x="35"
          y="37"
          width="190"
          height="80"
          rx="6"
          fill={`url(#poolCardFelt-${skin})`}
        />
      </g>

      {/* Head String Line */}
      <line
        x1="82"
        y1="39"
        x2="82"
        y2="115"
        stroke="#FFFFFF"
        strokeOpacity="0.22"
        strokeWidth="1.2"
        strokeDasharray="3 3"
      />

      {/* Brushed Gold Corner & Side Pocket Plates */}
      {[
        { cx: 31, cy: 33 },
        { cx: 130, cy: 31 },
        { cx: 229, cy: 33 },
        { cx: 31, cy: 121 },
        { cx: 130, cy: 123 },
        { cx: 229, cy: 121 },
      ].map((p, idx) => (
        <g key={idx}>
          <circle cx={p.cx} cy={p.cy} r="9" fill={`url(#poolCardPlate-${skin})`} />
          <circle cx={p.cx} cy={p.cy} r="6" fill="#181C23" />
        </g>
      ))}

      {/* Inlaid Gold Diamond Sights */}
      {[62, 95, 165, 198].map((dx) => (
        <g key={dx}>
          <polygon points={`${dx},24 ${dx + 2.5},26.5 ${dx},29 ${dx - 2.5},26.5`} fill={theme.diamondFill} />
          <polygon points={`${dx},125 ${dx + 2.5},127.5 ${dx},130 ${dx - 2.5},127.5`} fill={theme.diamondFill} />
        </g>
      ))}

      {/* Glowing Golden Aiming Line + Ghost Ball */}
      <line
        x1="76"
        y1="77"
        x2="152"
        y2="77"
        stroke="#FFF6CC"
        strokeWidth="1.8"
        strokeDasharray="5 4"
        opacity="0.9"
      />
      <circle
        cx="152"
        cy="77"
        r="6.2"
        stroke="#FBE39B"
        strokeWidth="1.5"
        fill="#FFFFFF"
        fillOpacity="0.16"
      />

      {/* Glossy Cue Ball */}
      <g>
        <ellipse cx="77.5" cy="80" rx="6.5" ry="5" fill="#16282E" opacity="0.34" />
        <circle cx="76" cy="77" r="6.4" fill="#FFFDF8" stroke="#E5DED2" strokeWidth="0.8" />
        <circle cx="74" cy="74.8" r="2" fill="#FFFFFF" opacity="0.9" />
      </g>

      {/* Triangle Rack of Glossy 3D Balls */}
      {[
        { x: 164, y: 77, color: '#F5C438', stripe: false },
        { x: 175, y: 70.5, color: '#EE5246', stripe: false },
        { x: 175, y: 83.5, color: '#2F74DC', stripe: true },
        { x: 186, y: 64, color: '#8152E5', stripe: true },
        { x: 186, y: 77, color: '#1C2029', stripe: false, isEight: true },
        { x: 186, y: 90, color: '#309F66', stripe: false },
        { x: 197, y: 58, color: '#F58534', stripe: false },
        { x: 197, y: 70.5, color: '#A73645', stripe: true },
        { x: 197, y: 83.5, color: '#F5C438', stripe: true },
        { x: 197, y: 96, color: '#2F74DC', stripe: false },
      ].map((b, i) => (
        <g key={i}>
          <ellipse cx={b.x + 1.4} cy={b.y + 2.4} rx="6.1" ry="4.6" fill="#13252A" opacity="0.32" />
          <circle cx={b.x} cy={b.y} r="6.1" fill={b.stripe ? '#FFFDF8' : b.color} />
          {b.stripe && (
            <rect x={b.x - 5.4} y={b.y - 2.6} width="10.8" height="5.2" rx="2.4" fill={b.color} />
          )}
          {b.isEight && (
            <>
              <circle cx={b.x} cy={b.y} r="2.7" fill="#FFFDF8" />
              <text
                x={b.x}
                y={b.y + 1.5}
                textAnchor="middle"
                fontSize="4.6"
                fontWeight="900"
                fill="#11141A"
              >
                8
              </text>
            </>
          )}
          <circle cx={b.x - 1.9} cy={b.y - 2.1} r="1.7" fill="#FFFFFF" opacity="0.72" />
        </g>
      ))}

      {/* Sculpted Cue Stick */}
      <g transform="rotate(-12 64 81)">
        <rect x="6" y="79" width="54" height="4.8" rx="2.4" fill={theme.cueButt} />
        <rect x="28" y="79" width="24" height="4.8" fill={theme.cueShaft} />
        <rect x="26" y="79" width="3" height="4.8" fill={theme.cueRing} />
        <rect x="52" y="79.3" width="5" height="4.2" rx="1" fill="#FFFDF8" />
        <rect x="57" y="79.5" width="3" height="3.8" rx="1" fill="#2A6DD4" />
      </g>
    </svg>
  );
}

/**
 * Miniature 3D glossy numbered billiard ball for HUD target slots & the right Ball Return Channel.
 */
export function PoolBallMini({
  ballId,
  size = 20,
  faded = false,
}: {
  ballId: number;
  size?: number;
  faded?: boolean;
}) {
  const style = POOL_BALL_STYLES[ballId] ?? POOL_BALL_STYLES[0];
  return (
    <span
      className={`relative inline-flex items-center justify-center rounded-full shrink-0 select-none ${
        faded ? 'opacity-25 grayscale' : ''
      }`}
      style={{
        width: size,
        height: size,
        boxShadow: faded
          ? 'inset 0 1px 2px rgba(31,36,45,0.22)'
          : '0 2px 4px rgba(31,36,45,0.28), inset 0 -2px 3px rgba(0,0,0,0.26)',
        background: style.stripe
          ? '#FFFDF8'
          : `radial-gradient(circle at 34% 28%, ${style.base} 0%, ${style.dark} 100%)`,
      }}
      aria-label={`Ball ${ballId}`}
    >
      {style.stripe && (
        <span
          className="absolute inset-x-0 rounded-full"
          style={{
            top: '23%',
            bottom: '23%',
            background: `linear-gradient(180deg, ${style.base} 0%, ${style.dark} 100%)`,
          }}
        />
      )}
      {ballId > 0 && (
        <span
          className="relative z-10 inline-flex items-center justify-center rounded-full bg-[#FFFDF8] text-[#1F242D] font-black leading-none tabular-nums"
          style={{
            width: Math.max(10, Math.round(size * 0.5)),
            height: Math.max(10, Math.round(size * 0.5)),
            fontSize: Math.max(7, Math.round(size * 0.34)),
          }}
        >
          {ballId}
        </span>
      )}
      {/* Specular glossy dot */}
      <span
        className="pointer-events-none absolute rounded-full bg-white/80"
        style={{
          top: '14%',
          left: '20%',
          width: '26%',
          height: '20%',
          transform: 'rotate(-24deg)',
        }}
      />
    </span>
  );
}

/**
 * Cute boutique 3D chibi avatar badge for Player 1 (Coral) & Player 2 (Sky Blue) HUD pills.
 */
export function PoolChibiAvatar({
  variant,
  initial,
  active,
}: {
  variant: 'coral' | 'sky';
  initial: string;
  active: boolean;
}) {
  const bg =
    variant === 'coral'
      ? 'from-[#FF8F7E] via-[#FF6B57] to-[#DF4D3A]'
      : 'from-[#81BEFA] via-[#5BA4E5] to-[#3B82C4]';
  return (
    <span
      className={`relative inline-flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gradient-to-br ${bg} text-white font-black text-xs sm:text-sm border-2 border-white shrink-0 transition-transform ${
        active
          ? 'scale-105 shadow-[0_4px_12px_rgba(255,107,87,0.38)]'
          : 'shadow-[0_2px_6px_rgba(31,36,45,0.16)]'
      }`}
    >
      <span className="drop-shadow-[0_1px_1px_rgba(0,0,0,0.22)]">
        {(initial || 'P').slice(0, 1).toUpperCase()}
      </span>
      <span className="pointer-events-none absolute top-0.5 left-1.5 w-2.5 h-1 rounded-full bg-white/55" />
    </span>
  );
}

/**
 * Floating Cue Ball Spin Control Popup (Topspin / Backspin / Left & Right English).
 */
export function PoolSpinControlPopup({
  open,
  spinX,
  spinY,
  onChangeSpin,
  onResetSpin,
  onClose,
}: {
  open: boolean;
  spinX: number;
  spinY: number;
  onChangeSpin: (sx: number, sy: number) => void;
  onResetSpin: () => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const ballRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const updateFromClientPoint = useCallback(
    (clientX: number, clientY: number) => {
      const el = ballRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const r = rect.width / 2;
      let nx = (clientX - cx) / r;
      let ny = -(clientY - cy) / r; // up = topspin (+1), down = backspin (-1)
      const mag = Math.hypot(nx, ny);
      const maxR = 0.82;
      if (mag > maxR) {
        nx = (nx / mag) * maxR;
        ny = (ny / mag) * maxR;
      }
      onChangeSpin(Math.round(nx * 100) / 100, Math.round(ny * 100) / 100);
    },
    [onChangeSpin],
  );

  if (!open) return null;

  const dotLeftPct = 50 + spinX * 44;
  const dotTopPct = 50 - spinY * 44;

  return (
    <div
      data-testid="pool-spin-popup"
      className="fixed top-14 sm:top-16 right-3 sm:right-5 z-50 w-52 rounded-3xl bg-[#FFFDF9] border-2 border-[#EAE4DC] shadow-[0_18px_42px_rgba(31,36,45,0.20)] p-3.5 select-none"
    >
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <span className="text-xs font-extrabold text-[#1F242D] tracking-tight">
          {t.poolSpinTitle}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.closeBtn}
          className="w-7 h-7 rounded-full bg-[#FAF7F2] hover:bg-[#EAE4DC] border border-[#EAE4DC] inline-flex items-center justify-center text-[#1F242D] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Magnified Interactive 3D Cue Ball */}
      <div className="flex justify-center py-1">
        <div
          ref={ballRef}
          data-testid="pool-spin-ball-pad"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            draggingRef.current = true;
            updateFromClientPoint(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return;
            updateFromClientPoint(e.clientX, e.clientY);
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          onPointerCancel={() => {
            draggingRef.current = false;
          }}
          className="relative w-32 h-32 rounded-full cursor-crosshair touch-none border-2 border-[#E4DDD2]"
          style={{
            background:
              'radial-gradient(circle at 34% 26%, #FFFFFF 0%, #FAF5EC 58%, #E2D9C9 100%)',
            boxShadow:
              '0 10px 24px rgba(31,36,45,0.16), inset 0 -6px 12px rgba(120,104,84,0.18)',
          }}
        >
          {/* Subtle Precision Crosshair */}
          <span className="pointer-events-none absolute inset-x-4 top-1/2 h-px bg-[#1F242D]/10" />
          <span className="pointer-events-none absolute inset-y-4 left-1/2 w-px bg-[#1F242D]/10" />
          <span className="pointer-events-none absolute inset-5 rounded-full border border-dashed border-[#1F242D]/12" />

          {/* Coral Hit-Point Dot */}
          <span
            data-testid="pool-spin-dot"
            className="pointer-events-none absolute w-4 h-4 -ml-2 -mt-2 rounded-full bg-[#FF6B57] border-2 border-white shadow-[0_2px_8px_rgba(255,107,87,0.55)]"
            style={{
              left: `${dotLeftPct}%`,
              top: `${dotTopPct}%`,
            }}
          />
        </div>
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold text-[#6B7280] tabular-nums">
          X {spinX >= 0 ? '+' : ''}
          {Math.round(spinX * 100)}% · Y {spinY >= 0 ? '+' : ''}
          {Math.round(spinY * 100)}%
        </span>
        <button
          type="button"
          data-testid="pool-spin-reset-btn"
          onClick={onResetSpin}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FAF7F2] hover:bg-[#FFE8E2] border border-[#EAE4DC] text-[11px] font-extrabold text-[#1F242D] cursor-pointer transition-colors"
        >
          <RotateCcw className="w-3 h-3 text-[#FF6B57]" />
          <span>{t.poolSpinReset}</span>
        </button>
      </div>
    </div>
  );
}

/**
 * Clean 3-Step Visual Rules Modal for 8-Ball Pool (Pure FR / EN / AR).
 */
export function PoolRulesModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useI18n();
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="pool-rules-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F242D]/45 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-[#FFFDF9] border-2 border-[#EAE4DC] shadow-[0_24px_60px_rgba(31,36,45,0.26)] p-5 sm:p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-2xl bg-[#FFE8E2] border border-[#FFD1C7] inline-flex items-center justify-center text-[#FF6B57] shrink-0">
              <BookOpen className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-lg font-extrabold text-[#1F242D] leading-tight">
                {t.poolRulesTitle}
              </h3>
              <p className="text-xs text-[#6B7280] mt-0.5">{t.poolRulesSubtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeBtn}
            className="w-9 h-9 rounded-full bg-[#FAF7F2] hover:bg-[#EAE4DC] border border-[#EAE4DC] inline-flex items-center justify-center text-[#1F242D] shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5">
          {[
            {
              title: t.poolRulesStep1Title,
              body: t.poolRulesStep1Body,
              balls: [1, 10],
            },
            {
              title: t.poolRulesStep2Title,
              body: t.poolRulesStep2Body,
              balls: [0, 3],
            },
            {
              title: t.poolRulesStep3Title,
              body: t.poolRulesStep3Body,
              balls: [8],
            },
          ].map((step, idx) => (
            <div
              key={idx}
              className="rounded-2xl bg-[#FAF7F2] border border-[#EAE4DC] p-3 flex items-start gap-3"
            >
              <div className="flex items-center gap-1 pt-0.5 shrink-0">
                {step.balls.map((id) => (
                  <PoolBallMini key={id} ballId={id} size={22} />
                ))}
              </div>
              <div className="min-w-0">
                <h4 className="text-xs sm:text-sm font-extrabold text-[#1F242D]">
                  {step.title}
                </h4>
                <p className="text-xs text-[#596070] leading-relaxed mt-0.5">{step.body}</p>
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[46px] rounded-2xl tactile-btn-coral font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>{t.closeBtn}</span>
        </button>
      </div>
    </div>
  );
}

/**
 * Crisp YouTube-style inline SVG icon for 8-Ball Pool Fullscreen toggle:
 * - Normal mode: 4 outward corner brackets (Enter Fullscreen)
 * - Fullscreen mode: 4 inward corner brackets (Exit Fullscreen)
 */
export function PoolFullscreenIcon({
  isFullscreen,
  className = 'w-4 h-4',
}: {
  isFullscreen: boolean;
  className?: string;
}) {
  if (isFullscreen) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.35"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
      >
        <path d="M9 4v5H4" />
        <path d="M15 4v5h5" />
        <path d="M9 20v-5H4" />
        <path d="M15 20v-5h5" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.35"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 9V4h5" />
      <path d="M20 9V4h-5" />
      <path d="M4 15v5h5" />
      <path d="M20 15v5h-5" />
    </svg>
  );
}
