import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Gem, KeyRound, Lock, RotateCw, Scissors, ShieldCheck, Zap } from 'lucide-react';
import { useI18n } from '../../i18n/LanguageContext';
import type { OneBodyStationId } from './oneBodyMap';
import {
  ALL_WIRE_COLORS,
  type WireColorId,
  isDialInSweetSpot,
  shortestAngleDegDelta,
} from './oneBodyHeistLogic';
import {
  playCutterHum,
  playDiamondStolen,
  playOneBodyDialTick,
  playOneBodyKeyBeep,
  playOneBodyPlasmaTick,
  playOneBodyStationError,
  playOneBodyStationSuccess,
  playOneBodyWireSnip,
  stopCutterHum,
} from './oneBodyAudio';

export interface OneBodyMiniGamesProps {
  stationId: OneBodyStationId;
  secretCode: string;
  wireOrder: WireColorId[];
  tumblerTargets: [number, number, number];
  diamondCutProgress: number;
  onDiamondCutProgressChange: (nextProgress: number) => void;
  onDiamondCutProgressCommit?: (finalProgress: number) => void;
  sfxMuted: boolean;
  onSolve: (stationId: OneBodyStationId) => void;
  onVaultWheelRotate?: (angleRad: number) => void;
}

const WIRE_STYLES: Record<
  WireColorId,
  {
    bg: string;
    border: string;
    glow: string;
    dot: string;
    stripe: string;
    text: string;
  }
> = {
  cyan: {
    bg: 'bg-[#082436]',
    border: 'border-cyan-400/75',
    glow: 'shadow-[0_0_16px_rgba(34,211,238,0.4)]',
    dot: 'bg-cyan-400',
    stripe: 'bg-gradient-to-r from-cyan-500 via-sky-300 to-cyan-500',
    text: 'text-cyan-100',
  },
  red: {
    bg: 'bg-[#320a16]',
    border: 'border-rose-400/75',
    glow: 'shadow-[0_0_16px_rgba(244,63,94,0.4)]',
    dot: 'bg-rose-500',
    stripe: 'bg-gradient-to-r from-rose-600 via-rose-300 to-rose-600',
    text: 'text-rose-100',
  },
  amber: {
    bg: 'bg-[#311d05]',
    border: 'border-amber-400/75',
    glow: 'shadow-[0_0_16px_rgba(251,191,36,0.4)]',
    dot: 'bg-amber-400',
    stripe: 'bg-gradient-to-r from-amber-500 via-yellow-200 to-amber-500',
    text: 'text-amber-100',
  },
  emerald: {
    bg: 'bg-[#072b20]',
    border: 'border-emerald-400/75',
    glow: 'shadow-[0_0_16px_rgba(16,185,129,0.4)]',
    dot: 'bg-emerald-400',
    stripe: 'bg-gradient-to-r from-emerald-500 via-emerald-200 to-emerald-500',
    text: 'text-emerald-100',
  },
};

const WireCutterMiniGame: React.FC<{
  wireOrder: WireColorId[];
  sfxMuted: boolean;
  onSolve: () => void;
}> = ({ wireOrder, sfxMuted, onSolve }) => {
  const { t } = useI18n();
  const [cutCount, setCutCount] = useState(0);
  const [errorFlash, setErrorFlash] = useState(false);
  const errTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (errTimeoutRef.current !== null) window.clearTimeout(errTimeoutRef.current);
    };
  }, []);

  const wireNames: Record<WireColorId, string> = {
    cyan: t.oneBodyWireCyan,
    red: t.oneBodyWireRed,
    amber: t.oneBodyWireAmber,
    emerald: t.oneBodyWireEmerald,
  };

  const cutSet = new Set(wireOrder.slice(0, cutCount));

  const handleCutWire = (color: WireColorId) => {
    if (cutSet.has(color)) return;
    const expected = wireOrder[cutCount];
    if (color === expected) {
      const nextCount = cutCount + 1;
      setCutCount(nextCount);
      playOneBodyWireSnip(sfxMuted, cutCount);
      if (nextCount >= wireOrder.length) {
        playOneBodyStationSuccess(sfxMuted);
        onSolve();
      }
    } else {
      playOneBodyStationError(sfxMuted);
      setCutCount(0);
      setErrorFlash(true);
      if (errTimeoutRef.current !== null) window.clearTimeout(errTimeoutRef.current);
      errTimeoutRef.current = window.setTimeout(() => {
        setErrorFlash(false);
        errTimeoutRef.current = null;
      }, 360);
    }
  };

  return (
    <div
      data-testid="onebody-minigame-laser_box"
      data-wire-order={wireOrder.join(',')}
      className={`w-[min(92vw,340px)] rounded-2xl border px-3.5 py-3 shadow-[0_14px_38px_rgba(0,0,0,0.72)] transition-colors ${
        errorFlash
          ? 'bg-[#2a0812]/96 border-rose-400'
          : 'bg-[#07101f]/95 border-amber-400/55'
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5">
          <Scissors className="w-4 h-4 text-amber-400 shrink-0" />
          <h3 className="text-xs sm:text-sm font-black tracking-wide text-amber-100">
            {t.oneBodyWireTitle}
          </h3>
        </div>
        <span className="text-[11px] font-mono font-bold text-amber-300 tabular-nums">
          {cutCount}/{wireOrder.length}
        </span>
      </div>

      {/* Ordered Sequence Indicator Strip */}
      <div className="mb-2.5 flex items-center justify-between gap-1.5 rounded-xl bg-[#040914] border border-white/10 px-2.5 py-1.5">
        <span className="text-[10px] font-bold text-slate-300 truncate">{t.oneBodyWireHint}</span>
        <div className="flex items-center gap-1.5 shrink-0">
          {wireOrder.map((color, idx) => {
            const done = idx < cutCount;
            const current = idx === cutCount;
            return (
              <div
                key={`${color}-${idx}`}
                className={`w-5 h-5 rounded-full flex items-center justify-center border transition-transform ${
                  done
                    ? 'bg-emerald-500/30 border-emerald-400 scale-90'
                    : current
                      ? `${WIRE_STYLES[color].dot} border-white scale-110 shadow-[0_0_10px_rgba(255,255,255,0.65)]`
                      : `${WIRE_STYLES[color].dot} opacity-55 border-white/30`
                }`}
              >
                {done && <Check className="w-3 h-3 text-emerald-200 stroke-[3]" />}
              </div>
            );
          })}
        </div>
      </div>

      {/* 4 Tactile Braided Wire Buttons */}
      <div className="grid grid-cols-2 gap-2">
        {ALL_WIRE_COLORS.map((color) => {
          const style = WIRE_STYLES[color];
          const isCut = cutSet.has(color);
          return (
            <button
              key={color}
              type="button"
              disabled={isCut}
              onClick={() => handleCutWire(color)}
              data-testid={`onebody-wire-${color}`}
              className={`relative flex flex-col items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2.5 transition-all cursor-pointer ${
                isCut
                  ? 'bg-[#09101c]/75 border-emerald-500/40 opacity-55 cursor-default'
                  : `${style.bg} ${style.border} ${style.glow} hover:brightness-115 active:scale-95`
              }`}
            >
              {/* Simulated Wire Cable (splits in middle when snipped) */}
              <div className="w-full flex items-center justify-center h-2.5">
                {isCut ? (
                  <div className="w-full flex items-center justify-between gap-2">
                    <div className={`h-1.5 flex-1 rounded-full ${style.stripe} opacity-45`} />
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <div className={`h-1.5 flex-1 rounded-full ${style.stripe} opacity-45`} />
                  </div>
                ) : (
                  <div className={`w-full h-2 rounded-full ${style.stripe}`} />
                )}
              </div>
              <span className={`text-[11px] font-extrabold tracking-wide ${style.text}`}>
                {wireNames[color]}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

const KeypadMiniGame: React.FC<{
  secretCode: string;
  sfxMuted: boolean;
  onSolve: () => void;
}> = ({ secretCode, sfxMuted, onSolve }) => {
  const { t } = useI18n();
  const [digits, setDigits] = useState('');
  const [errorState, setErrorState] = useState(false);
  const errTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (errTimeoutRef.current !== null) window.clearTimeout(errTimeoutRef.current);
    };
  }, []);

  const submitPin = useCallback(
    (pin: string) => {
      if (pin.length < 4) return;
      if (pin === secretCode) {
        playOneBodyStationSuccess(sfxMuted);
        onSolve();
      } else {
        playOneBodyStationError(sfxMuted);
        setErrorState(true);
        if (errTimeoutRef.current !== null) window.clearTimeout(errTimeoutRef.current);
        errTimeoutRef.current = window.setTimeout(() => {
          setErrorState(false);
          setDigits('');
          errTimeoutRef.current = null;
        }, 420);
      }
    },
    [onSolve, secretCode, sfxMuted]
  );

  const pressDigit = useCallback(
    (d: string) => {
      if (errorState) return;
      setDigits((prev) => {
        if (prev.length >= 4) return prev;
        playOneBodyKeyBeep(sfxMuted, Number(d));
        const next = prev + d;
        if (next.length === 4) {
          window.setTimeout(() => submitPin(next), 90);
        }
        return next;
      });
    },
    [errorState, sfxMuted, submitPin]
  );

  const handleClear = useCallback(() => {
    if (errorState) return;
    playOneBodyKeyBeep(sfxMuted, 0);
    setDigits('');
  }, [errorState, sfxMuted]);

  // Allow keyboard number entry on Desktop
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        pressDigit(e.key);
      } else if (e.key === 'Backspace' || e.key === 'Escape') {
        e.preventDefault();
        handleClear();
      } else if (e.key === 'Enter' && digits.length === 4) {
        e.preventDefault();
        submitPin(digits);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [digits, handleClear, pressDigit, submitPin]);

  return (
    <div
      data-testid="onebody-minigame-keypad"
      className={`w-[min(90vw,286px)] rounded-2xl border px-3.5 py-3 shadow-[0_14px_38px_rgba(0,0,0,0.74)] transition-colors ${
        errorState
          ? 'bg-[#2a0812]/96 border-rose-400'
          : 'bg-[#07101f]/95 border-cyan-400/55'
      }`}
    >
      <div className="flex items-center justify-center gap-1.5 mb-1">
        <KeyRound className="w-4 h-4 text-cyan-300 shrink-0" />
        <h3 className="text-xs sm:text-sm font-black tracking-wide text-cyan-100">
          {t.oneBodyKeypadTitle}
        </h3>
      </div>
      <p className="text-[10px] font-semibold text-cyan-300/85 text-center mb-2">
        {t.oneBodyKeypadAskEyes}
      </p>

      {/* 4-Slot Sci-Fi LCD Display (NEVER reveals secretCode; strictly LTR so digits never reverse in Arabic) */}
      <div
        dir="ltr"
        data-testid="onebody-keypad-display"
        className={`mb-2.5 flex items-center justify-center gap-2 rounded-xl border py-2 font-mono text-lg font-black tracking-widest ${
          errorState
            ? 'bg-rose-950/90 border-rose-400 text-rose-200'
            : 'bg-[#030812] border-cyan-400/35 text-cyan-200'
        }`}
      >
        {errorState ? (
          <span dir="auto" className="text-xs tracking-wider uppercase">{t.oneBodyKeypadError}</span>
        ) : (
          [0, 1, 2, 3].map((slot) => (
            <span
              key={slot}
              className={`w-8 h-8 rounded-lg flex items-center justify-center border ${
                digits[slot]
                  ? 'bg-cyan-500/20 border-cyan-400 text-white'
                  : 'bg-[#081326] border-cyan-500/20 text-cyan-500/40'
              }`}
            >
              {digits[slot] ?? '•'}
            </span>
          ))
        )}
      </div>

      {/* 3x4 Tactile Keypad */}
      <div dir="ltr" className="grid grid-cols-3 gap-1.5">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
          <button
            key={digit}
            type="button"
            onClick={() => pressDigit(digit)}
            data-testid={`onebody-key-${digit}`}
            className="h-10 rounded-xl bg-[#0e1b33] hover:bg-[#172b4d] active:scale-95 border border-cyan-400/30 text-sm font-black font-mono text-cyan-100 shadow-[0_3px_8px_rgba(0,0,0,0.45)] transition-all cursor-pointer"
          >
            {digit}
          </button>
        ))}
        <button
          type="button"
          onClick={handleClear}
          data-testid="onebody-key-clear"
          className="h-10 rounded-xl bg-[#2a0f18] hover:bg-[#3e1624] active:scale-95 border border-rose-400/40 text-xs font-extrabold text-rose-200 cursor-pointer"
        >
          {t.oneBodyKeypadClear}
        </button>
        <button
          type="button"
          onClick={() => pressDigit('0')}
          data-testid="onebody-key-0"
          className="h-10 rounded-xl bg-[#0e1b33] hover:bg-[#172b4d] active:scale-95 border border-cyan-400/30 text-sm font-black font-mono text-cyan-100 shadow-[0_3px_8px_rgba(0,0,0,0.45)] transition-all cursor-pointer"
        >
          0
        </button>
        <button
          type="button"
          onClick={() => submitPin(digits)}
          data-testid="onebody-key-submit"
          className="h-10 rounded-xl bg-emerald-600/85 hover:bg-emerald-500 active:scale-95 border border-emerald-300/60 text-xs font-black text-white cursor-pointer"
        >
          {t.oneBodyKeypadOk}
        </button>
      </div>
    </div>
  );
};

const SafeDialMiniGame: React.FC<{
  tumblerTargets: [number, number, number];
  sfxMuted: boolean;
  onSolve: () => void;
  onVaultWheelRotate?: (angleRad: number) => void;
}> = ({ tumblerTargets, sfxMuted, onSolve, onVaultWheelRotate }) => {
  const { t } = useI18n();
  const [tumblerIdx, setTumblerIdx] = useState(0);
  const [dialDeg, setDialDeg] = useState(0);
  const [errorFlash, setErrorFlash] = useState(false);

  const dialRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const lastTickBucketRef = useRef(0);
  const wasInSweetSpotRef = useRef(false);
  const errTimeoutRef = useRef<number | null>(null);

  const targetDeg = tumblerTargets[tumblerIdx] ?? 0;
  const inSweetSpot = isDialInSweetSpot(dialDeg, targetDeg, 14);
  const proximity01 = Math.max(0, 1 - shortestAngleDegDelta(dialDeg, targetDeg) / 70);

  useEffect(() => {
    return () => {
      if (errTimeoutRef.current !== null) window.clearTimeout(errTimeoutRef.current);
    };
  }, []);

  const applyAngle = useCallback(
    (nextDegRaw: number) => {
      const normalized = ((nextDegRaw % 360) + 360) % 360;
      setDialDeg(normalized);
      onVaultWheelRotate?.((normalized * Math.PI) / 180);

      const nowSweet = isDialInSweetSpot(normalized, targetDeg, 14);
      const bucket = Math.floor(normalized / 15);
      if (nowSweet && !wasInSweetSpotRef.current) {
        playOneBodyDialTick(sfxMuted, true);
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          try {
            navigator.vibrate(18);
          } catch {
            // ignore
          }
        }
      } else if (bucket !== lastTickBucketRef.current) {
        playOneBodyDialTick(sfxMuted, nowSweet);
      }
      lastTickBucketRef.current = bucket;
      wasInSweetSpotRef.current = nowSweet;
    },
    [onVaultWheelRotate, sfxMuted, targetDeg]
  );

  const updateAngleFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const el = dialRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const rad = Math.atan2(clientX - cx, -(clientY - cy));
      const deg = (rad * 180) / Math.PI;
      applyAngle(deg);
    },
    [applyAngle]
  );

  const handleLockTumbler = useCallback(() => {
    if (isDialInSweetSpot(dialDeg, targetDeg, 14)) {
      if (tumblerIdx + 1 >= tumblerTargets.length) {
        playOneBodyStationSuccess(sfxMuted);
        onSolve();
      } else {
        playOneBodyWireSnip(sfxMuted, tumblerIdx + 1);
        wasInSweetSpotRef.current = false;
        setTumblerIdx((prev) => prev + 1);
      }
    } else {
      playOneBodyStationError(sfxMuted);
      setErrorFlash(true);
      if (errTimeoutRef.current !== null) window.clearTimeout(errTimeoutRef.current);
      errTimeoutRef.current = window.setTimeout(() => {
        setErrorFlash(false);
        errTimeoutRef.current = null;
      }, 320);
    }
  }, [dialDeg, onSolve, sfxMuted, targetDeg, tumblerIdx, tumblerTargets.length]);

  // Compute sweet-spot arc SVG path (radius 56 around 72,72)
  const arcRadius = 56;
  const cx = 72;
  const cy = 72;
  const startRad = ((targetDeg - 14 - 90) * Math.PI) / 180;
  const endRad = ((targetDeg + 14 - 90) * Math.PI) / 180;
  const x1 = cx + arcRadius * Math.cos(startRad);
  const y1 = cy + arcRadius * Math.sin(startRad);
  const x2 = cx + arcRadius * Math.cos(endRad);
  const y2 = cy + arcRadius * Math.sin(endRad);
  const sweetArcPath = `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${arcRadius} ${arcRadius} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;

  return (
    <div
      data-testid="onebody-minigame-vault_lock"
      data-tumbler-index={tumblerIdx}
      data-target-deg={Math.round(targetDeg)}
      data-dial-deg={Math.round(dialDeg)}
      className={`w-[min(92vw,312px)] rounded-2xl border px-3.5 py-3 shadow-[0_14px_38px_rgba(0,0,0,0.74)] transition-colors ${
        errorFlash
          ? 'bg-[#2a0812]/96 border-rose-400'
          : inSweetSpot
            ? 'bg-[#061e1c]/95 border-emerald-400/80'
            : 'bg-[#07101f]/95 border-fuchsia-400/55'
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-1.5">
          <Lock className="w-4 h-4 text-fuchsia-300 shrink-0" />
          <h3 className="text-xs sm:text-sm font-black tracking-wide text-fuchsia-100">
            {t.oneBodySafeTitle}
          </h3>
        </div>
        {/* 3 Tumbler Lock Pips */}
        <div className="flex items-center gap-1">
          {tumblerTargets.map((_, idx) => (
            <span
              key={idx}
              className={`w-5 h-2 rounded-full transition-colors ${
                idx < tumblerIdx
                  ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                  : idx === tumblerIdx
                    ? inSweetSpot
                      ? 'bg-emerald-300'
                      : 'bg-amber-400'
                    : 'bg-slate-700'
              }`}
            />
          ))}
        </div>
      </div>

      <p className="text-[10px] font-semibold text-slate-300 text-center mb-2">
        {t.oneBodySafeHint}
      </p>

      {/* Tactile Interactive SVG Rotary Dial (forced LTR so CCW/CW geometry stays consistent in RTL) */}
      <div dir="ltr" className="flex items-center justify-center gap-3">
        <button
          type="button"
          aria-label="-10°"
          onClick={() => applyAngle(dialDeg - 10)}
          data-testid="onebody-safe-ccw"
          className="w-9 h-9 rounded-xl bg-[#101c33] hover:bg-[#1a2c4f] active:scale-95 border border-fuchsia-400/35 text-xs font-black text-fuchsia-200 cursor-pointer"
        >
          ↺
        </button>

        <div
          ref={dialRef}
          onPointerDown={(e) => {
            draggingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            updateAngleFromPointer(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return;
            updateAngleFromPointer(e.clientX, e.clientY);
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          onPointerCancel={() => {
            draggingRef.current = false;
          }}
          className="relative w-36 h-36 touch-none select-none cursor-grab active:cursor-grabbing"
        >
          <svg viewBox="0 0 144 144" className="w-full h-full">
            {/* Steel Safe Rim */}
            <circle
              cx="72"
              cy="72"
              r="64"
              fill="#0b1526"
              stroke={inSweetSpot ? '#34d399' : '#d946ef'}
              strokeWidth="3"
              strokeOpacity={0.65 + proximity01 * 0.35}
            />
            <circle cx="72" cy="72" r="46" fill="#112038" stroke="#334155" strokeWidth="2" />

            {/* Glowing Sweet-Spot Zone Arc */}
            <path
              d={sweetArcPath}
              fill="none"
              stroke={inSweetSpot ? '#34d399' : '#fbbf24'}
              strokeWidth="9"
              strokeLinecap="round"
            />

            {/* Rotating Dial Wheel & Pointer Needle */}
            <g transform={`rotate(${dialDeg} 72 72)`}>
              <line x1="72" y1="30" x2="72" y2="114" stroke="#f59e0b" strokeWidth="4" strokeLinecap="round" />
              <line x1="30" y1="72" x2="114" y2="72" stroke="#f59e0b" strokeWidth="4" strokeLinecap="round" />
              <circle cx="72" cy="72" r="14" fill="#1e293b" stroke="#f59e0b" strokeWidth="3" />
              {/* Crisp Bright Pointer Triangle */}
              <polygon
                points="72,11 65,24 79,24"
                fill={inSweetSpot ? '#34d399' : '#38bdf8'}
              />
            </g>
          </svg>
        </div>

        <button
          type="button"
          aria-label="+10°"
          onClick={() => applyAngle(dialDeg + 10)}
          data-testid="onebody-safe-cw"
          className="w-9 h-9 rounded-xl bg-[#101c33] hover:bg-[#1a2c4f] active:scale-95 border border-fuchsia-400/35 text-xs font-black text-fuchsia-200 cursor-pointer"
        >
          ↻
        </button>
      </div>

      {/* Lock Pin Trigger */}
      <button
        type="button"
        onClick={handleLockTumbler}
        data-testid="onebody-safe-lock-btn"
        className={`mt-2.5 w-full py-2 rounded-xl border text-xs sm:text-sm font-black tracking-wide transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
          inSweetSpot
            ? 'bg-emerald-500 hover:bg-emerald-400 active:scale-95 border-emerald-200 text-slate-950 shadow-[0_0_20px_rgba(52,211,153,0.6)]'
            : 'bg-[#171d32] hover:bg-[#1f2947] border-fuchsia-400/40 text-fuchsia-100'
        }`}
      >
        <RotateCw className="w-4 h-4" />
        <span>
          {t.oneBodySafeLockBtn} ({tumblerIdx + 1}/3)
        </span>
      </button>
    </div>
  );
};

const DiamondGlassCutterMiniGame: React.FC<{
  initialCutProgress: number;
  onCutProgressChange: (nextProgress: number) => void;
  onCutProgressCommit?: (finalProgress: number) => void;
  sfxMuted: boolean;
  onSolve: () => void;
}> = ({ initialCutProgress, onCutProgressChange, onCutProgressCommit, sfxMuted, onSolve }) => {
  const { t } = useI18n();
  const [cutProgress, setCutProgress] = useState(() =>
    Math.max(0, Math.min(100, initialCutProgress))
  ); // 0..100
  const [isHoldingCut, setIsHoldingCut] = useState(false);

  const ringRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const lastAngleRef = useRef<number | null>(null);
  const lastSoundBucketRef = useRef(Math.floor(initialCutProgress / 12));
  const cutProgressRef = useRef(Math.max(0, Math.min(100, initialCutProgress)));
  const lastCommittedRef = useRef(Math.round(Math.max(0, Math.min(100, initialCutProgress))));
  const commitFnRef = useRef(onCutProgressCommit);
  commitFnRef.current = onCutProgressCommit;

  const commitProgressIfChanged = useCallback((val: number) => {
    const rounded = Math.round(Math.max(0, Math.min(100, val)));
    if (rounded > lastCommittedRef.current) {
      lastCommittedRef.current = rounded;
      commitFnRef.current?.(rounded);
    }
  }, []);

  // Keep local progress aligned if a remote teammate advanced cutterProgress before Court-circuit
  useEffect(() => {
    const incoming = Math.max(0, Math.min(100, initialCutProgress));
    if (incoming > cutProgressRef.current + 0.5) {
      cutProgressRef.current = incoming;
      lastCommittedRef.current = Math.max(lastCommittedRef.current, Math.round(incoming));
      setCutProgress(incoming);
    }
  }, [initialCutProgress]);

  const cutComplete = cutProgress >= 100;

  // Guarantee continuous cutter hum stops on unmount (role swap, match end, or leaving station) & window blur
  useEffect(() => {
    const onBlur = () => {
      draggingRef.current = false;
      lastAngleRef.current = null;
      setIsHoldingCut(false);
      stopCutterHum();
      commitProgressIfChanged(cutProgressRef.current);
    };
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('blur', onBlur);
      stopCutterHum();
      commitProgressIfChanged(cutProgressRef.current);
    };
  }, [commitProgressIfChanged]);

  // Stop continuous cutter hum immediately once cut completes or SFX is muted
  useEffect(() => {
    if (cutComplete || sfxMuted) {
      stopCutterHum();
    }
  }, [cutComplete, sfxMuted]);

  const advanceProgress = useCallback(
    (deltaPercent: number, withContinuousHum = false) => {
      const prev = cutProgressRef.current;
      if (prev >= 100) {
        stopCutterHum();
        return;
      }
      const next = Math.min(100, prev + deltaPercent);
      cutProgressRef.current = next;
      setCutProgress(next);
      onCutProgressChange(next);

      if (next >= 100) {
        stopCutterHum();
        playOneBodyPlasmaTick(sfxMuted, 1);
        commitProgressIfChanged(100);
        return;
      }

      if (withContinuousHum) {
        playCutterHum(sfxMuted, next / 100);
      }

      const bucket = Math.floor(next / 12);
      if (bucket !== lastSoundBucketRef.current) {
        lastSoundBucketRef.current = bucket;
        playOneBodyPlasmaTick(sfxMuted, next / 100);
      }
    },
    [commitProgressIfChanged, onCutProgressChange, sfxMuted]
  );

  // Smooth plasma cutter sweep when holding the tactile button
  useEffect(() => {
    if (!isHoldingCut || cutComplete) {
      if (!draggingRef.current) {
        stopCutterHum();
      }
      return;
    }
    playCutterHum(sfxMuted, cutProgressRef.current / 100);
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.06, (now - last) / 1000);
      last = now;
      advanceProgress(dt * 78, true); // ~1.3s full circle cut
      raf = window.requestAnimationFrame(step);
    };
    raf = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(raf);
      if (!draggingRef.current) {
        stopCutterHum();
      }
    };
  }, [advanceProgress, cutComplete, isHoldingCut, sfxMuted]);

  const handleRingPointerMove = (clientX: number, clientY: number) => {
    if (!draggingRef.current || cutComplete) return;
    const el = ringRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const angle = Math.atan2(clientY - cy, clientX - cx);
    if (lastAngleRef.current !== null) {
      let delta = angle - lastAngleRef.current;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      const absDeg = Math.abs((delta * 180) / Math.PI);
      if (absDeg > 0.5 && absDeg < 60) {
        advanceProgress((absDeg / 320) * 100, true);
      }
    }
    lastAngleRef.current = angle;
  };

  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - cutProgress / 100);
  const sparkRad = ((cutProgress / 100) * 360 - 90) * (Math.PI / 180);
  const sparkX = 64 + radius * Math.cos(sparkRad);
  const sparkY = 64 + radius * Math.sin(sparkRad);

  return (
    <div
      data-testid="onebody-minigame-diamond_case"
      data-cut-progress={Math.round(cutProgress)}
      className={`w-[min(92vw,306px)] rounded-2xl border px-3.5 py-3 shadow-[0_14px_38px_rgba(0,0,0,0.75)] transition-colors ${
        cutComplete
          ? 'bg-[#06221c]/96 border-emerald-400'
          : 'bg-[#07101f]/95 border-sky-400/60'
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-1">
        <div className="flex items-center gap-1.5">
          <Gem className="w-4 h-4 text-sky-300 shrink-0" />
          <h3 className="text-xs sm:text-sm font-black tracking-wide text-sky-100">
            {t.oneBodyDiamondTitle}
          </h3>
        </div>
        <span dir="ltr" className="text-[11px] font-mono font-bold text-sky-300 tabular-nums">
          {Math.round(cutProgress)}%
        </span>
      </div>

      <p className="text-[10px] font-semibold text-slate-300 text-center mb-2">
        {t.oneBodyDiamondHint}
      </p>

      {/* Interactive Circular Laser Glass-Cutter Ring */}
      <div dir="ltr" className="flex justify-center">
        <div
          ref={ringRef}
          onPointerDown={(e) => {
            if (cutComplete) return;
            draggingRef.current = true;
            lastAngleRef.current = null;
            e.currentTarget.setPointerCapture(e.pointerId);
            playCutterHum(sfxMuted, cutProgressRef.current / 100);
            handleRingPointerMove(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => handleRingPointerMove(e.clientX, e.clientY)}
          onPointerUp={() => {
            draggingRef.current = false;
            lastAngleRef.current = null;
            if (!isHoldingCut) stopCutterHum();
            commitProgressIfChanged(cutProgressRef.current);
          }}
          onPointerCancel={() => {
            draggingRef.current = false;
            lastAngleRef.current = null;
            if (!isHoldingCut) stopCutterHum();
            commitProgressIfChanged(cutProgressRef.current);
          }}
          className="relative w-32 h-32 touch-none select-none cursor-crosshair"
        >
          <svg viewBox="0 0 128 128" className="w-full h-full">
            <circle
              cx="64"
              cy="64"
              r={radius}
              fill="rgba(14, 165, 233, 0.08)"
              stroke="#1e3a5f"
              strokeWidth="7"
            />
            <circle
              cx="64"
              cy="64"
              r={radius}
              fill="none"
              stroke={cutComplete ? '#34d399' : '#38bdf8'}
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 64 64)"
            />
            {!cutComplete && cutProgress > 0 && (
              <circle cx={sparkX} cy={sparkY} r="6" fill="#f0f9ff" stroke="#e879f9" strokeWidth="3" />
            )}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <Gem
              className={`w-8 h-8 transition-transform ${
                cutComplete ? 'text-emerald-300 scale-110' : 'text-sky-300'
              }`}
            />
          </div>
        </div>
      </div>

      {/* Hold-to-Cut Button -> Transforms into Grab Diamond at 100% */}
      {cutComplete ? (
        <button
          type="button"
          onClick={() => {
            stopCutterHum();
            playDiamondStolen(sfxMuted);
            onSolve();
          }}
          data-testid="onebody-diamond-grab-btn"
          className="mt-2.5 w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 hover:brightness-110 active:scale-95 border border-white/60 text-slate-950 text-xs sm:text-sm font-black tracking-wide shadow-[0_0_24px_rgba(52,211,153,0.65)] flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Gem className="w-4 h-4" />
          <span>{t.oneBodyDiamondGrabBtn}</span>
        </button>
      ) : (
        <button
          type="button"
          onPointerDown={() => setIsHoldingCut(true)}
          onPointerUp={() => {
            setIsHoldingCut(false);
            stopCutterHum();
            commitProgressIfChanged(cutProgressRef.current);
          }}
          onPointerLeave={() => {
            setIsHoldingCut(false);
            stopCutterHum();
            commitProgressIfChanged(cutProgressRef.current);
          }}
          onPointerCancel={() => {
            setIsHoldingCut(false);
            stopCutterHum();
            commitProgressIfChanged(cutProgressRef.current);
          }}
          onClick={() => {
            advanceProgress(20, false);
            commitProgressIfChanged(cutProgressRef.current);
          }}
          data-testid="onebody-diamond-cut-btn"
          className={`mt-2.5 w-full py-2.5 rounded-xl border text-xs sm:text-sm font-black tracking-wide flex items-center justify-center gap-1.5 touch-none select-none cursor-pointer transition-all ${
            isHoldingCut
              ? 'bg-sky-500 border-sky-200 text-slate-950 shadow-[0_0_20px_rgba(56,189,248,0.65)]'
              : 'bg-[#0e223d] hover:bg-[#153157] border-sky-400/55 text-sky-100'
          }`}
        >
          <Zap className="w-4 h-4" />
          <span>{t.oneBodyDiamondHoldBtn}</span>
        </button>
      )}
    </div>
  );
};

export const OneBodyMiniGames: React.FC<OneBodyMiniGamesProps> = ({
  stationId,
  secretCode,
  wireOrder,
  tumblerTargets,
  diamondCutProgress,
  onDiamondCutProgressChange,
  onDiamondCutProgressCommit,
  sfxMuted,
  onSolve,
  onVaultWheelRotate,
}) => {
  if (stationId === 'laser_box') {
    return (
      <WireCutterMiniGame
        wireOrder={wireOrder}
        sfxMuted={sfxMuted}
        onSolve={() => onSolve('laser_box')}
      />
    );
  }
  if (stationId === 'keypad') {
    return (
      <KeypadMiniGame
        secretCode={secretCode}
        sfxMuted={sfxMuted}
        onSolve={() => onSolve('keypad')}
      />
    );
  }
  if (stationId === 'vault_lock') {
    return (
      <SafeDialMiniGame
        tumblerTargets={tumblerTargets}
        sfxMuted={sfxMuted}
        onSolve={() => onSolve('vault_lock')}
        onVaultWheelRotate={onVaultWheelRotate}
      />
    );
  }
  return (
    <DiamondGlassCutterMiniGame
      initialCutProgress={diamondCutProgress}
      onCutProgressChange={onDiamondCutProgressChange}
      onCutProgressCommit={onDiamondCutProgressCommit}
      sfxMuted={sfxMuted}
      onSolve={() => onSolve('diamond_case')}
    />
  );
};

export const OneBodyStationSolvedBadge: React.FC<{ label: string }> = ({ label }) => (
  <div
    data-testid="onebody-station-solved-badge"
    className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#07261e]/95 border border-emerald-400/75 text-emerald-100 text-xs sm:text-sm font-extrabold shadow-[0_10px_28px_rgba(0,0,0,0.6)]"
  >
    <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
    <span>{label}</span>
  </div>
);
