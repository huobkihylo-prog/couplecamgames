export const TOMATO_FLIGHT_DURATION_MS = 680;
export const TOMATO_SHAKE_DURATION_MS = 350;
export const TOMATO_POP_BANNER_MS = 800;
export const TOMATO_SPLAT_HOLD_MS = 1800;
export const TOMATO_SPLAT_FADEOUT_MS = 500;
export const TOMATO_SPLAT_TOTAL_MS = TOMATO_SPLAT_HOLD_MS + TOMATO_SPLAT_FADEOUT_MS;
export const TOMATO_PARTICLE_MIN_COUNT = 12;
export const TOMATO_PARTICLE_MAX_COUNT = 16;

export interface TomatoArcSample {
  x: number;
  y: number;
  scale: number;
  rotationDeg: number;
  tangentDeg: number;
  opacity: number;
  squashX: number;
  squashY: number;
}

export type TomatoParticleKind = 'droplet' | 'pulp' | 'seed';

export interface TomatoBurstParticle {
  id: number;
  kind: TomatoParticleKind;
  angleRad: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  accentColor: string;
  rotationDeg: number;
  spinDegPerSec: number;
  drag: number;
  gravity: number;
  lifeSec: number;
}

export interface TomatoParticleState {
  x: number;
  y: number;
  rotationDeg: number;
  scale: number;
  opacity: number;
}

export interface TomatoDripTendril {
  id: number;
  offsetX: number;
  startY: number;
  width: number;
  length: number;
  delayMs: number;
  durationMs: number;
  color: string;
}

/** Deterministic PRNG (Mulberry32) for reproducible organic splatter layouts & tests. */
export function createSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashStringSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Smooth ease-in-out cubic/quad blend for snappy parabolic tomato tosses. */
export function easeInOutTomato(rawT: number): number {
  const t = Math.max(0, Math.min(1, rawT));
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

/**
 * Samples the plump 3D tomato's position, rapid spin, arc scale, and tangent angle
 * along a high curved parabolic trajectory from sender pill to target pill.
 */
export function sampleTomatoArc(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  rawT: number,
): TomatoArcSample {
  const t = Math.max(0, Math.min(1, rawT));
  const ease = easeInOutTomato(t);
  const dx = endX - startX;
  const dy = endY - startY;
  const dist = Math.hypot(dx, dy);
  const rawArcHeight = Math.min(210, Math.max(96, dist * 0.42));
  // Keep peak comfortably inside viewport (>= 36px from top) so top-strip throws never clip
  const midLinearY = (startY + endY) / 2;
  const maxSafeArcHeight = Math.max(32, midLinearY - 36);
  const arcHeight = Math.min(rawArcHeight, maxSafeArcHeight);
  const spinDir = dx >= 0 ? 1 : -1;

  const x = startX + dx * ease;
  const linearY = startY + dy * ease;
  const lift = 4 * arcHeight * t * (1 - t);
  const y = linearY - lift;

  // Approximate derivative for motion streak orientation
  const dt = 0.01;
  const tPrev = Math.max(0, t - dt);
  const easePrev = easeInOutTomato(tPrev);
  const prevX = startX + dx * easePrev;
  const prevY = startY + dy * easePrev - 4 * arcHeight * tPrev * (1 - tPrev);
  const tangentDeg =
    t > 0.002 ? (Math.atan2(y - prevY, x - prevX) * 180) / Math.PI : (Math.atan2(dy - arcHeight, dx) * 180) / Math.PI;

  // High-arc depth scale (grows closer to viewer mid-flight, slightly squashes on imminent collision)
  const arcScale = 0.84 + Math.sin(t * Math.PI) * 0.62;
  const impactApproach = t > 0.9 ? (t - 0.9) / 0.1 : 0;
  const squashX = 1 + impactApproach * 0.18;
  const squashY = 1 - impactApproach * 0.14;

  return {
    x,
    y,
    scale: arcScale,
    rotationDeg: spinDir * t * 760,
    tangentDeg,
    opacity: t < 0.06 ? t / 0.06 : 1,
    squashX,
    squashY,
  };
}

/**
 * Generates 12–16 high-speed 360-degree bursting droplets, chunky tomato pulp bits,
 * and tiny yellow tomato seeds with realistic velocity, drag, and gravity.
 */
export function createTomatoBurstParticles(
  seed: number,
  requestedCount = 15,
): TomatoBurstParticle[] {
  const count = Math.max(
    TOMATO_PARTICLE_MIN_COUNT,
    Math.min(TOMATO_PARTICLE_MAX_COUNT, Math.round(requestedCount)),
  );
  const rng = createSeededRng(seed);
  const particles: TomatoBurstParticle[] = [];

  for (let i = 0; i < count; i += 1) {
    const baseAngle = (i / count) * Math.PI * 2;
    const jitter = (rng() - 0.5) * ((Math.PI * 2) / count) * 0.65;
    const angleRad = baseAngle + jitter;

    // Mix of glossy droplets (~47%), fleshy pulp chunks (~27%), and tiny yellow tomato seeds (~26%)
    const mod = i % 4;
    const kind: TomatoParticleKind =
      mod === 0 || mod === 2 ? 'droplet' : mod === 1 ? 'pulp' : 'seed';

    const speed =
      kind === 'droplet'
        ? 175 + rng() * 145
        : kind === 'pulp'
          ? 125 + rng() * 105
          : 155 + rng() * 130;

    // Slight upward launch bias so gravity pulls particles into a natural fountain spray
    const vx = Math.cos(angleRad) * speed;
    const vy = Math.sin(angleRad) * speed - (26 + rng() * 34);

    const size =
      kind === 'droplet'
        ? 6 + rng() * 5.5
        : kind === 'pulp'
          ? 8.5 + rng() * 5
          : 4.8 + rng() * 2.4;

    const color =
      kind === 'seed'
        ? '#FDE047'
        : kind === 'pulp'
          ? rng() > 0.5
            ? '#E63946'
            : '#C81D25'
          : rng() > 0.45
            ? '#D90429'
            : '#E63946';

    const accentColor =
      kind === 'seed' ? '#D97706' : kind === 'pulp' ? '#FF758F' : '#FF8FA3';

    particles.push({
      id: i,
      kind,
      angleRad,
      vx,
      vy,
      size,
      color,
      accentColor,
      rotationDeg: rng() * 360,
      spinDegPerSec: (rng() > 0.5 ? 1 : -1) * (180 + rng() * 340),
      drag: kind === 'pulp' ? 3.4 + rng() * 1.1 : 2.8 + rng() * 1.0,
      gravity: kind === 'seed' ? 290 + rng() * 90 : 360 + rng() * 110,
      lifeSec: 0.58 + rng() * 0.34,
    });
  }

  return particles;
}

/**
 * Evaluates a burst particle's position, rotation, scale, and opacity at `elapsedSec`
 * using closed-form exponential air drag + constant downward gravity.
 */
export function stepTomatoParticle(
  particle: TomatoBurstParticle,
  elapsedSec: number,
): TomatoParticleState {
  const t = Math.max(0, elapsedSec);
  const k = Math.max(0.1, particle.drag);
  const decayFactor = (1 - Math.exp(-k * t)) / k;

  const x = particle.vx * decayFactor;
  const y = particle.vy * decayFactor + 0.5 * particle.gravity * t * t;
  const progress = Math.min(1, t / Math.max(0.1, particle.lifeSec));

  const scale = progress < 0.14 ? 0.55 + (progress / 0.14) * 0.55 : Math.max(0.28, 1.1 - progress * 0.72);
  const opacity = progress < 0.62 ? 1 : Math.max(0, 1 - (progress - 0.62) / 0.38);

  return {
    x,
    y,
    rotationDeg: particle.rotationDeg + particle.spinDegPerSec * t * 0.65,
    scale,
    opacity,
  };
}

/**
 * Generates 5 juicy oozing liquid tendrils dripping visibly downward off the central splatter over ~1.2s.
 */
export function createTomatoDripTendrils(seed: number): TomatoDripTendril[] {
  const rng = createSeededRng(seed ^ 0x51a7beef);
  const anchors = [-28, -14, 0, 15, 29];
  return anchors.map((baseX, idx) => ({
    id: idx,
    offsetX: baseX + (rng() - 0.5) * 4,
    startY: 22 + rng() * 10,
    width: idx === 2 ? 8 + rng() * 2 : 5 + rng() * 3.2,
    length: idx === 2 ? 52 + rng() * 12 : 34 + rng() * 22,
    delayMs: 60 + idx * 65 + Math.round(rng() * 55),
    durationMs: 1050 + Math.round(rng() * 280),
    color: idx % 2 === 0 ? '#E63946' : '#D90429',
  }));
}
