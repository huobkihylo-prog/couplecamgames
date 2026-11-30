import { useEffect, useRef, useState } from 'react';
import type { DiceSkin } from '../types/duoplay';
import {
  computeNextDieRotation,
  computePreRollDieRotation,
  getDieFaceAngle,
  type DieRotation3D,
} from '../game/parchisiAnimation';

export const STYLED_DIE_ROLL_MS = 540;

const PIP_LAYOUTS: Record<number, readonly [number, number][]> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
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

const FACE_TRANSFORMS: readonly { face: number; transform: string }[] = [
  { face: 1, transform: 'rotateY(0deg) translateZ(var(--die-half))' },
  { face: 6, transform: 'rotateY(180deg) translateZ(var(--die-half))' },
  { face: 2, transform: 'rotateY(90deg) translateZ(var(--die-half))' },
  { face: 5, transform: 'rotateY(-90deg) translateZ(var(--die-half))' },
  { face: 3, transform: 'rotateX(90deg) translateZ(var(--die-half))' },
  { face: 4, transform: 'rotateX(-90deg) translateZ(var(--die-half))' },
];

function StyledDieFaceSvg({ face, skin }: { face: number; skin: DiceSkin }) {
  const pips = PIP_LAYOUTS[face] ?? PIP_LAYOUTS[1];

  // Cute tiny SVG heart on Face 1 for Girly Pink skin
  if (skin === 'girly' && face === 1) {
    return (
      <svg viewBox="0 0 100 100" className="w-full h-full pointer-events-none" aria-hidden="true">
        <path
          d="M50 74 C36 63.5 24 54.5 24 41.5 C24 32.5 31 26 39.5 26 C44.7 26 48.2 28.9 50 32.8 C51.8 28.9 55.3 26 60.5 26 C69 26 76 32.5 76 41.5 C76 54.5 64 63.5 50 74 Z"
          fill="rgba(255,255,255,0.65)"
          transform="translate(0, 2.5)"
        />
        <path
          d="M50 74 C36 63.5 24 54.5 24 41.5 C24 32.5 31 26 39.5 26 C44.7 26 48.2 28.9 50 32.8 C51.8 28.9 55.3 26 60.5 26 C69 26 76 32.5 76 41.5 C76 54.5 64 63.5 50 74 Z"
          fill="#BE185D"
        />
        <ellipse cx="38" cy="37" rx="5" ry="2.8" fill="rgba(255,255,255,0.45)" transform="rotate(-24 38 37)" />
      </svg>
    );
  }

  const pipFill =
    skin === 'girly'
      ? '#9D174D'
      : skin === 'golden'
        ? '#3A2605'
        : face === 1
          ? '#FF6B57'
          : '#241A13';

  const highlightFill =
    skin === 'golden'
      ? 'rgba(255,248,200,0.65)'
      : skin === 'girly'
        ? 'rgba(255,255,255,0.72)'
        : 'rgba(255,255,255,0.88)';

  return (
    <svg viewBox="0 0 100 100" className="w-full h-full pointer-events-none" aria-hidden="true">
      {pips.map(([cx, cy], idx) => (
        <g key={idx}>
          <circle cx={cx} cy={cy + 2.2} r={face === 1 ? 11.2 : 9.1} fill={highlightFill} />
          <circle cx={cx} cy={cy} r={face === 1 ? 11.2 : 9.1} fill={pipFill} />
        </g>
      ))}
    </svg>
  );
}

export interface StyledDieProps {
  value: number;
  skin: DiceSkin;
  isRolling?: boolean;
  rollSeq?: number;
  hasRealDice?: boolean;
  used?: boolean;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'a' | 'b';
  testId?: string;
}

/**
 * Glossy 3D 6-face CSS cube die supporting 3 selectable skins:
 * - `simple`: Glossy matte ivory (#FFFDF9), 3D bevel, charcoal pips, coral accent on 1
 * - `girly`: Blush-pink gradient, pearl rim, tiny heart on 1, berry-rose pips, twinkling sparkles on landing
 * - `golden`: Brushed metallic gold, deep espresso pips, smooth diagonal metallic shimmer on landing
 */
export function StyledDie({
  value,
  skin,
  isRolling = false,
  rollSeq = 0,
  hasRealDice = true,
  used = false,
  size = 'md',
  variant = 'a',
  testId,
}: StyledDieProps) {
  const safeFace = Math.max(1, Math.min(6, Math.round(value)));
  const mountedRollingRef = useRef(isRolling && hasRealDice && rollSeq > 0);
  const initialRot = mountedRollingRef.current
    ? computePreRollDieRotation(safeFace, variant)
    : getDieFaceAngle(safeFace);

  const [rotation, setRotation] = useState<DieRotation3D>(initialRot);
  const [transitionMs, setTransitionMs] = useState<number>(0);
  const [arcSeq, setArcSeq] = useState<number>(mountedRollingRef.current ? rollSeq : 0);
  const [landingFxSeq, setLandingFxSeq] = useState<number>(0);

  const rotRef = useRef<DieRotation3D>(initialRot);
  const lastHandledSeqRef = useRef<number>(mountedRollingRef.current ? -1 : rollSeq);
  const lastFaceRef = useRef<number>(safeFace);

  useEffect(() => {
    if (rollSeq <= 0 || !hasRealDice) {
      if (safeFace !== lastFaceRef.current) {
        const snapped = getDieFaceAngle(safeFace);
        rotRef.current = snapped;
        lastFaceRef.current = safeFace;
        setTransitionMs(0);
        setRotation(snapped);
      }
      if (rollSeq <= 0) lastHandledSeqRef.current = 0;
      return;
    }

    if (rollSeq === lastHandledSeqRef.current) {
      if (safeFace !== lastFaceRef.current) {
        const snapped = getDieFaceAngle(safeFace);
        rotRef.current = snapped;
        lastFaceRef.current = safeFace;
        setTransitionMs(0);
        setRotation(snapped);
      }
      return;
    }

    const isFreshMountedRoll = lastHandledSeqRef.current === -1;
    lastHandledSeqRef.current = rollSeq;
    lastFaceRef.current = safeFace;

    if (isFreshMountedRoll) {
      const target = getDieFaceAngle(safeFace);
      const rafId = window.requestAnimationFrame(() => {
        rotRef.current = target;
        setTransitionMs(STYLED_DIE_ROLL_MS);
        setRotation(target);
        setArcSeq(rollSeq);
      });
      return () => window.cancelAnimationFrame(rafId);
    }

    const nextRot = computeNextDieRotation(rotRef.current, safeFace, variant, rollSeq);
    rotRef.current = nextRot;
    setTransitionMs(STYLED_DIE_ROLL_MS);
    setRotation(nextRot);
    setArcSeq(rollSeq);
  }, [hasRealDice, safeFace, rollSeq, variant]);

  // Trigger landing sparkle (girly) / metallic shimmer (golden) right as tumble lands
  useEffect(() => {
    if (arcSeq <= 0) return;
    const timer = window.setTimeout(() => {
      setLandingFxSeq(arcSeq);
    }, STYLED_DIE_ROLL_MS - 40);
    return () => window.clearTimeout(timer);
  }, [arcSeq]);

  const arcClass =
    isRolling && arcSeq > 0
      ? variant === 'a'
        ? 'parchisi-die-arc-a'
        : 'parchisi-die-arc-b'
      : '';

  const sizeClass =
    size === 'sm'
      ? 'styled-die-scene--sm'
      : size === 'lg'
        ? 'styled-die-scene--lg'
        : 'styled-die-scene--md';

  const dropShadow =
    skin === 'girly'
      ? 'drop-shadow(0 4px 7px rgba(219, 39, 119, 0.34))'
      : skin === 'golden'
        ? 'drop-shadow(0 4px 8px rgba(161, 98, 7, 0.42))'
        : 'drop-shadow(0 3px 6px rgba(31, 36, 45, 0.32))';

  return (
    <div
      data-testid={testId ?? `styled-die-${variant}`}
      data-die-value={safeFace}
      data-die-skin={skin}
      data-rolling={isRolling ? 'true' : 'false'}
      style={{
        transform: used && !isRolling ? 'scale(0.88)' : 'scale(1)',
        transition: 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease',
        willChange: 'transform, opacity',
      }}
      className={`relative shrink-0 ${
        used && !isRolling ? 'opacity-40 grayscale-[35%]' : 'opacity-100'
      }`}
    >
      <div className={`styled-die-scene ${sizeClass}`} style={{ filter: dropShadow }}>
        <div className={`styled-die-lift ${arcClass}`}>
          <div
            className="styled-die-cube"
            style={{
              transform: `rotateX(${rotation.x}deg) rotateY(${rotation.y}deg)`,
              transition:
                transitionMs > 0
                  ? `transform ${transitionMs}ms cubic-bezier(0.18, 0.9, 0.24, 1)`
                  : 'none',
            }}
          >
            <div className={`styled-die-core styled-die-core--${skin}`} style={{ transform: 'rotateY(0deg)' }} />
            <div className={`styled-die-core styled-die-core--${skin}`} style={{ transform: 'rotateY(90deg)' }} />
            <div className={`styled-die-core styled-die-core--${skin}`} style={{ transform: 'rotateX(90deg)' }} />

            {FACE_TRANSFORMS.map(({ face, transform }) => (
              <div
                key={face}
                className={`styled-die-face styled-die-face--${skin}`}
                style={{ transform }}
              >
                <StyledDieFaceSvg face={face} skin={skin} />

                {/* Golden Metallic Shimmer Sweep on Landing */}
                {skin === 'golden' && landingFxSeq > 0 && face === safeFace && (
                  <span
                    key={`gold-sheen-${landingFxSeq}`}
                    aria-hidden="true"
                    className="die-golden-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/80 to-transparent"
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Girly Pink Twinkling SVG Sparkles on Landing */}
        {skin === 'girly' && landingFxSeq > 0 && !isRolling && (
          <div
            key={`girly-fx-${landingFxSeq}`}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-2 z-20"
          >
            <svg viewBox="0 0 20 20" className="die-sparkle-pop absolute -top-1 -left-1 w-3.5 h-3.5 text-[#F472B6]">
              <path d="M10 0l2.4 7.6L20 10l-7.6 2.4L10 20l-2.4-7.6L0 10l7.6-2.4z" fill="currentColor" />
            </svg>
            <svg
              viewBox="0 0 20 20"
              style={{ animationDelay: '90ms' }}
              className="die-sparkle-pop absolute -top-1.5 -right-1 w-3 h-3 text-[#FDE047]"
            >
              <path d="M10 0l2.4 7.6L20 10l-7.6 2.4L10 20l-2.4-7.6L0 10l7.6-2.4z" fill="currentColor" />
            </svg>
            <svg
              viewBox="0 0 20 20"
              style={{ animationDelay: '150ms' }}
              className="die-sparkle-pop absolute -bottom-1 right-0 w-2.5 h-2.5 text-[#EC4899]"
            >
              <path d="M10 0l2.4 7.6L20 10l-7.6 2.4L10 20l-2.4-7.6L0 10l7.6-2.4z" fill="currentColor" />
            </svg>
          </div>
        )}
      </div>

      {/* Spent Die Badge */}
      {used && !isRolling && (
        <span
          aria-hidden="true"
          className="absolute -top-1 -right-1 z-10 w-4 h-4 rounded-full bg-[#1F242D] border border-white/80 text-[#4ADE80] flex items-center justify-center text-[10px] font-black shadow"
        >
          ✓
        </span>
      )}
    </div>
  );
}

interface DiceSkinSelectorProps {
  value: DiceSkin;
  onChange: (skin: DiceSkin) => void;
  labels: { simple: string; girly: string; golden: string; title: string };
}

const SKIN_OPTIONS: readonly { id: DiceSkin; face: number; accent: string }[] = [
  { id: 'simple', face: 1, accent: 'border-[#FF6B57] bg-[#FFF8F6]' },
  { id: 'girly', face: 1, accent: 'border-[#F472B6] bg-[#FFF0F7]' },
  { id: 'golden', face: 6, accent: 'border-[#E8B931] bg-[#FFFBEB]' },
];

/**
 * Compact 3-card 3D Dice Skin selector for the Room Lobby.
 */
export function DiceSkinSelector({ value, onChange, labels }: DiceSkinSelectorProps) {
  return (
    <div
      data-testid="dice-skin-selector"
      className="rounded-2xl bg-[#FAF7F2] border border-[#EAE4DC] p-3 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#6B7280]">
          {labels.title}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {SKIN_OPTIONS.map((opt) => {
          const active = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              data-testid={`dice-skin-option-${opt.id}`}
              aria-pressed={active}
              onClick={() => onChange(opt.id)}
              className={`min-h-[68px] px-2 py-2 rounded-2xl border-2 border-b-4 flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer ${
                active
                  ? `${opt.accent} shadow-sm -translate-y-0.5`
                  : 'bg-white border-[#EAE4DC] border-b-[#DED6CA] hover:border-[#FF6B57]/45'
              }`}
            >
              <StyledDie value={opt.face} skin={opt.id} size="sm" testId={`dice-skin-preview-${opt.id}`} />
              <span className="text-[11px] font-extrabold text-[#1F242D] leading-none">
                {labels[opt.id]}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const NEXT_SKIN: Record<DiceSkin, DiceSkin> = {
  simple: 'girly',
  girly: 'golden',
  golden: 'simple',
};

/**
 * Compact in-game quick-switch pill next to Parcheesi's bottom dice area.
 */
export function DiceSkinQuickPill({
  value,
  onChange,
  labels,
}: {
  value: DiceSkin;
  onChange: (skin: DiceSkin) => void;
  labels: { simple: string; girly: string; golden: string; ariaLabel: string };
}) {
  return (
    <button
      type="button"
      data-testid="parcheesi-dice-skin-quick"
      onClick={() => onChange(NEXT_SKIN[value])}
      aria-label={labels.ariaLabel}
      title={labels.ariaLabel}
      className="tactile-btn-cream min-h-[42px] px-2.5 py-1.5 rounded-2xl inline-flex items-center gap-2 text-xs font-extrabold text-[#1F242D] shrink-0 cursor-pointer"
    >
      <span
        className={`w-5 h-5 rounded-md border flex items-center justify-center text-[11px] leading-none shadow-2xs ${
          value === 'girly'
            ? 'bg-gradient-to-br from-[#FFE4F0] to-[#FF8EC4] border-[#FFF5FA] text-[#9D174D]'
            : value === 'golden'
              ? 'bg-gradient-to-br from-[#FFF3B0] to-[#C48F14] border-[#FFF6C9] text-[#3A2605]'
              : 'bg-[#FFFDF9] border-[#CBBBA5] text-[#FF6B57]'
        }`}
        aria-hidden="true"
      >
        {value === 'girly' ? '♥' : value === 'golden' ? '✦' : '●'}
      </span>
      <span className="hidden sm:inline whitespace-nowrap">{labels[value]}</span>
    </button>
  );
}
