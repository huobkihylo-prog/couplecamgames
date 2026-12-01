import { POOL_BALL_RADIUS } from './poolPhysics';

export interface PoolCueStrikeSpec {
  /** Initial pullback distance in logical px before release */
  startPull: number;
  /** Forward snap duration from pullback to tip-ball impact (0.055s..0.075s) */
  snapDuration: number;
  /** Follow-through travel past impact point (10px..26px) */
  followThroughDepth: number;
  /** Follow-through extension time after impact (~0.055s) */
  followThroughDuration: number;
  /** Smooth deceleration + fade-out duration (0.25s) */
  fadeOutDuration: number;
  /** Subtle lateral cue tip offset in logical px reflecting chosen English (spinX) */
  englishOffsetY: number;
  /** Whether this shot qualifies for the ultra-subtle damped break camera punch (power >= 0.80) */
  triggersCameraPunch: boolean;
}

export interface PoolCueStrikeSample {
  /** Offset added to base cue tip distance (positive = pulled back, negative = follow-through) */
  strikeOffset: number;
  /** 0..1 opacity of the cue stick */
  opacity: number;
  /** True once the cue tip has reached exact contact with the cue ball */
  hasImpacted: boolean;
  /** True once the entire strike + follow-through + fade-out sequence has finished */
  finished: boolean;
}

export interface PoolContactChalkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  age: number;
  life: number;
  color: string;
  alpha: number;
}

export interface PoolContactRingFx {
  x: number;
  y: number;
  startMs: number;
  durationMs: number;
  strength: number;
}

export interface PoolCameraPunchFx {
  active: boolean;
  elapsed: number;
  duration: number;
  dirX: number;
  dirY: number;
  amplitude: number;
}

export const POOL_MAX_PULLBACK_PX = 84;
export const POOL_CONTACT_CHALK_LIFE_S = 0.26;
export const POOL_CONTACT_RING_MS = 120;
export const POOL_BREAK_PUNCH_THRESHOLD = 0.8;
export const POOL_BREAK_PUNCH_MAX_PX = 1.5;
export const POOL_BREAK_PUNCH_DURATION_S = 0.14;

const CONTACT_CHALK_COLORS = ['#7CC2FF', '#B5DCFF', '#E8F4FF', '#FFFDF8'] as const;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Smooth tension pullback curve (0..1 -> 0..84px) with subtle progressive resistance.
 */
export function computeCuePullbackPx(power: number): number {
  const p = clamp(power, 0, 1);
  if (p <= 0.001) return 0;
  return Math.pow(p, 0.92) * POOL_MAX_PULLBACK_PX;
}

/**
 * Computes physical stroke timing and follow-through parameters from shot power & spin:
 * - Quadratic snap: 55ms (100% power) to 75ms (delicate shot)
 * - Follow-through: 10px..26px (punchier on Topspin/Follow, crisper/shorter on Backspin/Draw)
 * - Smooth 250ms deceleration & fade-out after follow-through peak
 * - Subtle lateral English offset reflecting chosen sidespin (`spinX`)
 */
export function computeCueStrikeSpec(
  power: number,
  spinX: number,
  spinY: number,
): PoolCueStrikeSpec {
  const p = clamp(power, 0.04, 1);
  const sX = clamp(spinX, -1, 1);
  const sY = clamp(spinY, -1, 1);

  const startPull = Math.max(10, computeCuePullbackPx(p));
  const snapDuration = 0.075 - p * 0.02; // 0.075s -> 0.055s

  // Follow-through: 10..26px scaled by power, +3.2px punchier on Topspin, -3.2px crisper on Backspin
  const baseFollow = 10 + p * 13;
  const spinBias = sY > 0.05 ? sY * 3.2 : sY < -0.05 ? sY * 3.2 : 0;
  const followThroughDepth = clamp(baseFollow + spinBias, 10, 26);

  return {
    startPull,
    snapDuration,
    followThroughDepth,
    followThroughDuration: 0.055,
    fadeOutDuration: 0.25,
    englishOffsetY: sX * 4.4,
    triggersCameraPunch: p >= POOL_BREAK_PUNCH_THRESHOLD,
  };
}

/**
 * Samples cue strike offset & opacity at `elapsed` seconds:
 * 1. `0 .. snapDuration`: Quadratic acceleration (`t^2`) from `startPull` straight to impact (`0`).
 * 2. `snapDuration .. snapDuration + followThroughDuration`: Decelerated extension past contact into `-followThroughDepth`.
 * 3. Next `250ms`: Gentle recoil deceleration & smooth fade-out (`1 -> 0`).
 */
export function sampleCueStrikeState(
  spec: PoolCueStrikeSpec,
  elapsed: number,
): PoolCueStrikeSample {
  const t = Math.max(0, elapsed);

  // Phase 1: Quadratic forward acceleration into exact tip-to-ball contact
  if (t < spec.snapDuration) {
    const u = t / Math.max(0.001, spec.snapDuration);
    const accel = u * u; // true quadratic acceleration
    // At u = 1, tip arrives directly at cue ball contact (-7 compensates resting 7px gap)
    const strikeOffset = spec.startPull + (-7 - spec.startPull) * accel;
    return {
      strikeOffset,
      opacity: 1,
      hasImpacted: false,
      finished: false,
    };
  }

  // Phase 2: Natural follow-through travel past impact point (10px..26px)
  const followEnd = spec.snapDuration + spec.followThroughDuration;
  if (t < followEnd) {
    const u = (t - spec.snapDuration) / Math.max(0.001, spec.followThroughDuration);
    const easeOut = 1 - (1 - u) * (1 - u);
    const strikeOffset = -7 + (-spec.followThroughDepth + 7) * easeOut;
    return {
      strikeOffset,
      opacity: 1,
      hasImpacted: true,
      finished: false,
    };
  }

  // Phase 3: Smooth 250ms deceleration & clean fade-out
  const fadeEnd = followEnd + spec.fadeOutDuration;
  if (t < fadeEnd) {
    const u = (t - followEnd) / Math.max(0.001, spec.fadeOutDuration);
    const smooth = u * u * (3 - 2 * u);
    // Gentle damped settle back by ~7px while fading cleanly to 0
    const strikeOffset = -spec.followThroughDepth + 7 * smooth;
    return {
      strikeOffset,
      opacity: Math.max(0, 1 - smooth),
      hasImpacted: true,
      finished: false,
    };
  }

  return {
    strikeOffset: 0,
    opacity: 0,
    hasImpacted: true,
    finished: true,
  };
}

/**
 * Spawns a tiny, barely-visible pale blue chalk-dust wisp ONLY on hard strikes (`power > 0.70`),
 * fading cleanly over ~220ms — strictly photorealistic, never a cartoon puff or flash.
 */
export function createContactChalkPuff(params: {
  cueX: number;
  cueY: number;
  angle: number;
  power: number;
  spinX: number;
  rng?: () => number;
}): PoolContactChalkParticle[] {
  const p = clamp(params.power, 0.05, 1);
  if (p <= 0.7) return [];

  const rand = params.rng ?? Math.random;
  const dirX = Math.cos(params.angle);
  const dirY = Math.sin(params.angle);
  const perpX = -dirY;
  const perpY = dirX;
  const englishLat = clamp(params.spinX, -1, 1) * 4.4;

  // Exact contact point on the back hemisphere of the cue ball
  const contactX = params.cueX - dirX * (POOL_BALL_RADIUS + 0.5) + perpX * englishLat;
  const contactY = params.cueY - dirY * (POOL_BALL_RADIUS + 0.5) + perpY * englishLat;

  // Tiny barely-visible chalk wisp (4..6 ultra-fine pale blue motes)
  const hardRatio = (p - 0.7) / 0.3;
  const count = Math.round(4 + hardRatio * 2);
  const particles: PoolContactChalkParticle[] = [];

  for (let i = 0; i < count; i += 1) {
    const spreadAngle = params.angle + Math.PI + (rand() - 0.5) * 1.75;
    const speed = (18 + rand() * 34) * (0.65 + hardRatio * 0.45);
    particles.push({
      x: contactX + (rand() - 0.5) * 2,
      y: contactY + (rand() - 0.5) * 2,
      vx: Math.cos(spreadAngle) * speed,
      vy: Math.sin(spreadAngle) * speed,
      size: 1.1 + rand() * 1.35,
      age: 0,
      life: 0.19 + rand() * 0.06, // ~190..250ms subtle wisp
      color: CONTACT_CHALK_COLORS[Math.floor(rand() * CONTACT_CHALK_COLORS.length)],
      alpha: 0.18 + rand() * 0.16, // barely visible, authentic fine chalk mist
    });
  }

  return particles;
}

/**
 * Advances active contact chalk-dust puff particles in-place and prunes expired ones.
 */
export function stepContactChalkPuff(
  particles: PoolContactChalkParticle[],
  rawDt: number,
): number {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  const drag = Math.exp(-dt * 6.5);
  let writeIdx = 0;

  for (let i = 0; i < particles.length; i += 1) {
    const p = particles[i];
    p.age += dt;
    if (p.age >= p.life) continue;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= drag;
    p.vy *= drag;
    particles[writeIdx] = p;
    writeIdx += 1;
  }

  particles.length = writeIdx;
  return writeIdx;
}

/**
 * Computes the ultra-subtle damped camera punch offset (<= 1.5px over 140ms)
 * triggered only on high-power break shots (`power >= 80%`).
 */
export function sampleCameraPunchOffset(punch: PoolCameraPunchFx): { x: number; y: number } {
  if (!punch.active || punch.elapsed >= punch.duration) {
    return { x: 0, y: 0 };
  }
  const u = clamp(punch.elapsed / Math.max(0.001, punch.duration), 0, 1);
  // Single crisp damped impulse wave that settles smoothly to zero
  const wave = Math.sin(u * Math.PI * 1.5) * Math.pow(1 - u, 2.2);
  const mag = clamp(punch.amplitude, 0, POOL_BREAK_PUNCH_MAX_PX) * wave;
  return {
    x: punch.dirX * mag,
    y: punch.dirY * mag,
  };
}
