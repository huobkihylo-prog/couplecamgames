import type { PoolTableSkin } from './poolTypes';
import { POOL_BALL_RADIUS } from './poolPhysics';

export type CueParticleKind = 'chalk' | 'wood';

export interface PoolCueParticle {
  active: boolean;
  kind: CueParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  length: number;
  angle: number;
  spin: number;
  age: number;
  life: number;
  color: string;
  alpha: number;
}

export interface CueStrikeTrailParams {
  isPortrait: boolean;
  cueX: number;
  cueY: number;
  angle: number;
  power: number;
  startPull: number;
  tableSkin: PoolTableSkin;
  /** Optional deterministic RNG in [0, 1) for unit tests */
  rng?: () => number;
}

export const POOL_CUE_PARTICLE_CAPACITY = 48;

const CHALK_PALETTE = ['#6EB0FA', '#9BC8FF', '#D9ECFF', '#FFFDF8'] as const;

const WOOD_PALETTES: Record<PoolTableSkin, readonly string[]> = {
  classic: ['#E8C38E', '#C99253', '#F5E1BE', '#B0753C'],
  girly: ['#F5BAC8', '#E494AE', '#FCE3EA', '#D47B98'],
  golden: ['#F4CC70', '#D9A438', '#FFF2C8', '#B88424'],
};

/** Pre-allocates a fixed-capacity zero-GC particle pool for the Portrait cue strike trail. */
export function createCueTrailPool(): PoolCueParticle[] {
  const pool: PoolCueParticle[] = [];
  for (let i = 0; i < POOL_CUE_PARTICLE_CAPACITY; i += 1) {
    pool.push({
      active: false,
      kind: 'chalk',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 2,
      length: 4,
      angle: 0,
      spin: 0,
      age: 0,
      life: 0.3,
      color: '#9BC8FF',
      alpha: 0,
    });
  }
  return pool;
}

function acquireParticle(pool: PoolCueParticle[]): PoolCueParticle | null {
  let oldestIdx = -1;
  let maxAgeRatio = -1;
  for (let i = 0; i < pool.length; i += 1) {
    if (!pool[i].active) return pool[i];
    const ratio = pool[i].age / Math.max(0.01, pool[i].life);
    if (ratio > maxAgeRatio) {
      maxAgeRatio = ratio;
      oldestIdx = i;
    }
  }
  return oldestIdx >= 0 ? pool[oldestIdx] : null;
}

export function clearCueTrailPool(pool: PoolCueParticle[]): void {
  for (let i = 0; i < pool.length; i += 1) {
    pool[i].active = false;
  }
}

export function countActiveCueTrailParticles(pool: readonly PoolCueParticle[]): number {
  let count = 0;
  for (let i = 0; i < pool.length; i += 1) {
    if (pool[i].active) count += 1;
  }
  return count;
}

/**
 * Emits a light, ephemeral trail of blue billiard chalk dust and warm wood motes
 * behind the cue stick during shot execution — STRICTLY in Portrait mode (`isPortrait === true`).
 * Returns the number of particles spawned (`0` in Landscape / Desktop).
 */
export function emitPortraitCueStrikeParticles(
  pool: PoolCueParticle[],
  params: CueStrikeTrailParams,
): number {
  if (!params.isPortrait) return 0;

  const rand = params.rng ?? Math.random;
  const clampedPower = Math.max(0.08, Math.min(1, params.power));
  const dirX = Math.cos(params.angle);
  const dirY = Math.sin(params.angle);
  const perpX = -dirY;
  const perpY = dirX;

  const woodPalette = WOOD_PALETTES[params.tableSkin] ?? WOOD_PALETTES.classic;
  const chalkCount = Math.round(11 + clampedPower * 9); // 12..20 airy chalk dust motes
  const woodCount = Math.round(9 + clampedPower * 7); // 10..16 delicate wood motes

  let spawned = 0;

  // 1. Ephemeral blue/ivory chalk puff & wake right behind the cue tip along the strike path
  const maxChalkBack = POOL_BALL_RADIUS + 20 + params.startPull * 0.92;
  for (let i = 0; i < chalkCount; i += 1) {
    const p = acquireParticle(pool);
    if (!p) break;

    const along = POOL_BALL_RADIUS + 2 + rand() * Math.max(22, maxChalkBack - POOL_BALL_RADIUS);
    const sideSign = rand() < 0.5 ? -1 : 1;
    const lateral = sideSign * (2.5 + rand() * (11 + clampedPower * 9));
    const driftSpeed = (28 + rand() * 88) * (0.45 + clampedPower * 0.72);
    const lateralVel = sideSign * (18 + rand() * (44 + clampedPower * 48));

    p.active = true;
    p.kind = 'chalk';
    p.x = params.cueX - dirX * along + perpX * lateral;
    p.y = params.cueY - dirY * along + perpY * lateral;
    // Soft forward slipstream + airy lateral chalk puff dispersion
    p.vx = dirX * driftSpeed * (rand() < 0.6 ? 0.45 : -0.32) + perpX * lateralVel;
    p.vy = dirY * driftSpeed * (rand() < 0.6 ? 0.45 : -0.32) + perpY * lateralVel;
    p.size = 2.4 + rand() * (3.1 + clampedPower * 1.6);
    p.length = p.size * 1.45;
    p.angle = params.angle + (rand() - 0.5) * 0.5;
    p.spin = (rand() - 0.5) * 3.5;
    p.age = 0;
    p.life = 0.28 + rand() * 0.2; // 280..480ms ephemeral puff
    p.color = CHALK_PALETTE[Math.floor(rand() * CHALK_PALETTE.length)];
    p.alpha = 0.62 + rand() * 0.3;
    spawned += 1;
  }

  // 2. Delicate warm wood-shaving motes & motion flecks trailing along and behind the cue shaft
  const shaftSpan = 105 + params.startPull * 1.05 + clampedPower * 85;
  for (let i = 0; i < woodCount; i += 1) {
    const p = acquireParticle(pool);
    if (!p) break;

    const along = POOL_BALL_RADIUS + 22 + rand() * shaftSpan;
    const sideSign = rand() < 0.5 ? -1 : 1;
    const lateral = sideSign * (4 + rand() * (12 + clampedPower * 8));
    const wakeSpeed = (42 + rand() * 98) * (0.48 + clampedPower * 0.75);
    const lateralVel = sideSign * (14 + rand() * (34 + clampedPower * 36));

    p.active = true;
    p.kind = 'wood';
    p.x = params.cueX - dirX * along + perpX * lateral;
    p.y = params.cueY - dirY * along + perpY * lateral;
    // Trailing motion wake gliding slightly backward/sideways behind the snapping shaft
    p.vx = -dirX * wakeSpeed * 0.48 + perpX * lateralVel;
    p.vy = -dirY * wakeSpeed * 0.48 + perpY * lateralVel;
    p.size = 1.6 + rand() * 1.6;
    p.length = 6.2 + rand() * (6.8 + clampedPower * 4.2);
    p.angle = params.angle + (rand() - 0.5) * 0.28;
    p.spin = (rand() - 0.5) * 4.8;
    p.age = 0;
    p.life = 0.24 + rand() * 0.2; // 240..440ms crisp ephemeral wood streak
    p.color = woodPalette[Math.floor(rand() * woodPalette.length)];
    p.alpha = 0.68 + rand() * 0.28;
    spawned += 1;
  }

  return spawned;
}

/**
 * Emits 2 tiny trailing motes right behind the cue tip/shaft while it snaps forward
 * during the ~70ms strike lunge (Portrait mode only).
 */
export function emitPortraitCueLungeWake(
  pool: PoolCueParticle[],
  params: {
    isPortrait: boolean;
    cueX: number;
    cueY: number;
    angle: number;
    tipDist: number;
    power: number;
    tableSkin: PoolTableSkin;
    rng?: () => number;
  },
): number {
  if (!params.isPortrait) return 0;
  const rand = params.rng ?? Math.random;
  const dirX = Math.cos(params.angle);
  const dirY = Math.sin(params.angle);
  const perpX = -dirY;
  const perpY = dirX;
  const woodPalette = WOOD_PALETTES[params.tableSkin] ?? WOOD_PALETTES.classic;

  let spawned = 0;
  const specs: readonly { kind: CueParticleKind; offset: number }[] = [
    { kind: 'chalk', offset: params.tipDist + 3 + rand() * 14 },
    { kind: 'wood', offset: params.tipDist + 28 + rand() * 88 },
  ];

  for (const spec of specs) {
    const p = acquireParticle(pool);
    if (!p) break;
    const sideSign = rand() < 0.5 ? -1 : 1;
    const lateral = sideSign * (3 + rand() * 10);
    p.active = true;
    p.kind = spec.kind;
    p.x = params.cueX - dirX * spec.offset + perpX * lateral;
    p.y = params.cueY - dirY * spec.offset + perpY * lateral;
    p.vx = -dirX * (24 + rand() * 52) + perpX * sideSign * (14 + rand() * 28);
    p.vy = -dirY * (24 + rand() * 52) + perpY * sideSign * (14 + rand() * 28);
    p.size = spec.kind === 'chalk' ? 2.4 + rand() * 2.4 : 1.5 + rand() * 1.4;
    p.length = spec.kind === 'chalk' ? p.size * 1.35 : 6.4 + rand() * 5.2;
    p.angle = params.angle + (rand() - 0.5) * 0.24;
    p.spin = (rand() - 0.5) * 3.8;
    p.age = 0;
    p.life = spec.kind === 'chalk' ? 0.28 + rand() * 0.14 : 0.23 + rand() * 0.15;
    p.color =
      spec.kind === 'chalk'
        ? CHALK_PALETTE[Math.floor(rand() * CHALK_PALETTE.length)]
        : woodPalette[Math.floor(rand() * woodPalette.length)];
    p.alpha = spec.kind === 'chalk' ? 0.68 : 0.74;
    spawned += 1;
  }

  return spawned;
}

/** Advances all active cue trail particles in-place and returns the remaining active count. */
export function stepCueTrailPool(pool: PoolCueParticle[], rawDt: number): number {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  const drag = Math.exp(-dt * 4.8);
  let activeCount = 0;

  for (let i = 0; i < pool.length; i += 1) {
    const p = pool[i];
    if (!p.active) continue;

    p.age += dt;
    if (p.age >= p.life) {
      p.active = false;
      continue;
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= drag;
    p.vy *= drag;
    p.angle += p.spin * dt;
    activeCount += 1;
  }

  return activeCount;
}
