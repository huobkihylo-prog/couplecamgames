import React, { useCallback, useRef, useState } from 'react';
import { remapJoystickDelta, useLandscapeModeContext } from '../../hooks/useLandscapeMode';

interface VirtualJoystickProps {
  onVectorChange: (vx: number, vz: number) => void;
  hintLabel?: string;
}

const OUTER_RADIUS = 56;
const KNOB_MAX_TRAVEL = 38;

/**
 * Ergonomic glowing neon-cyan virtual analog joystick for "Les Jambes" touch/pointer control.
 * Uses Pointer Events with setPointerCapture and touch-action: none so mobile never scrolls or zooms.
 */
export const VirtualJoystick: React.FC<VirtualJoystickProps> = ({
  onVectorChange,
  hintLabel,
}) => {
  const { isCssRotated90 } = useLandscapeModeContext();
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const updateFromClientPoint = useCallback(
    (clientX: number, clientY: number) => {
      const el = baseRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const remapped = remapJoystickDelta(clientX - cx, clientY - cy, isCssRotated90);
      const dx = remapped.dx;
      const dy = remapped.dy;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, KNOB_MAX_TRAVEL);
      const nx = dist > 1e-4 ? (dx / dist) * clamped : 0;
      const ny = dist > 1e-4 ? (dy / dist) * clamped : 0;

      setKnob({ x: nx, y: ny, active: true });

      const deadzone = 0.1;
      const mag = clamped / KNOB_MAX_TRAVEL;
      if (mag < deadzone) {
        onVectorChange(0, 0);
      } else {
        onVectorChange(nx / KNOB_MAX_TRAVEL, ny / KNOB_MAX_TRAVEL);
      }
    },
    [isCssRotated90, onVectorChange]
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (pointerIdRef.current !== null) return;
      e.preventDefault();
      e.stopPropagation();
      pointerIdRef.current = e.pointerId;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure on synthetic events
      }
      updateFromClientPoint(e.clientX, e.clientY);
    },
    [updateFromClientPoint]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (pointerIdRef.current !== e.pointerId) return;
      e.preventDefault();
      updateFromClientPoint(e.clientX, e.clientY);
    },
    [updateFromClientPoint]
  );

  const releasePointer = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (pointerIdRef.current !== e.pointerId) return;
      pointerIdRef.current = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      setKnob({ x: 0, y: 0, active: false });
      onVectorChange(0, 0);
    },
    [onVectorChange]
  );

  return (
    <div
      dir="ltr"
      className="flex flex-col items-center gap-2 select-none"
      data-testid="onebody-virtual-joystick"
    >
      <div
        ref={baseRef}
        dir="ltr"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={releasePointer}
        onPointerCancel={releasePointer}
        style={{
          width: OUTER_RADIUS * 2,
          height: OUTER_RADIUS * 2,
          touchAction: 'none',
        }}
        className={`relative rounded-full flex items-center justify-center cursor-pointer transition-shadow duration-150 ${
          knob.active
            ? 'border-2 border-cyan-300 bg-[#051629]/85 shadow-[0_0_28px_rgba(34,211,238,0.45)]'
            : 'border-2 border-cyan-400/55 bg-[#04101f]/80 shadow-[0_0_18px_rgba(34,211,238,0.22)]'
        }`}
      >
        {/* Inner tactical crosshair ring */}
        <div className="pointer-events-none absolute inset-3 rounded-full border border-cyan-400/25" />
        <div className="pointer-events-none absolute w-1.5 h-1.5 rounded-full bg-cyan-300/45" />

        {/* Subtle directional ticks */}
        <span className="pointer-events-none absolute top-1.5 text-[10px] text-cyan-300/60 font-bold">
          ▲
        </span>
        <span className="pointer-events-none absolute bottom-1.5 text-[10px] text-cyan-300/60 font-bold">
          ▼
        </span>
        <span className="pointer-events-none absolute left-2 text-[10px] text-cyan-300/60 font-bold">
          ◀
        </span>
        <span className="pointer-events-none absolute right-2 text-[10px] text-cyan-300/60 font-bold">
          ▶
        </span>

        {/* Movable neon-cyan thumb knob */}
        <div
          style={{
            transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
            transition: knob.active ? 'none' : 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
          className={`pointer-events-none w-12 h-12 rounded-full border-2 flex items-center justify-center ${
            knob.active
              ? 'border-cyan-100 bg-gradient-to-br from-cyan-300 via-sky-400 to-cyan-600 shadow-[0_0_22px_rgba(34,211,238,0.9)]'
              : 'border-cyan-300/90 bg-gradient-to-br from-cyan-400/90 via-sky-500/85 to-indigo-600/90 shadow-[0_0_14px_rgba(34,211,238,0.55)]'
          }`}
        >
          <div className="w-4 h-4 rounded-full bg-white/40" />
        </div>
      </div>

      {hintLabel && (
        <span
          dir="auto"
          className="text-[11px] font-semibold tracking-wide text-cyan-200/80 px-2.5 py-0.5 rounded-full bg-[#04101f]/85 border border-cyan-500/25"
        >
          {hintLabel}
        </span>
      )}
    </div>
  );
};
