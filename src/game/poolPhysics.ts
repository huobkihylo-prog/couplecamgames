import type { PoolBall, PoolBallSnapshot, PoolShotEvent } from './poolTypes';

/**
 * Canonical 2:1 regulation pool table felt dimensions (in logical canvas units).
 * Both desktop/landscape and portrait-rotated views run identical deterministic physics
 * inside this coordinate space so multiplayer shots match pixel-for-pixel.
 */
export const POOL_TABLE_W = 920;
export const POOL_TABLE_H = 460;
export const POOL_BALL_RADIUS = 13.5;
export const POOL_HEAD_STRING_X = POOL_TABLE_W * 0.25; // 230
export const POOL_FOOT_SPOT_X = POOL_TABLE_W * 0.75; // 690
export const POOL_FOOT_SPOT_Y = POOL_TABLE_H * 0.5; // 230

export const POOL_CORNER_POCKET_RADIUS = 25.5;
export const POOL_SIDE_POCKET_RADIUS = 23;
export const POOL_CORNER_MOUTH_GAP = 33.5;
export const POOL_SIDE_MOUTH_GAP = 25.5;

export const POOL_SUBSTEPS = 8;
export const POOL_MAX_SHOT_SPEED = 1480;
export const POOL_MIN_SHOT_SPEED = 155;
export const POOL_CUSHION_RESTITUTION = 0.82;
export const POOL_BALL_RESTITUTION = 0.945;
/** Sliding friction acceleration on felt (px/s^2) driving two-phase slide->roll transition */
export const POOL_SLIDE_FRICTION = 410;
/** Gentle natural rolling resistance (px/s^2) on plush tournament felt */
export const POOL_ROLL_DECEL = 148;
/** Low stopping threshold for silky, non-robotic coast-to-stop curves */
export const POOL_STOP_EPSILON = 2.8;
export const POOL_SLIP_EPSILON = 12;

export interface PoolPocketDef {
  index: number;
  x: number;
  y: number;
  radius: number;
  /** Physical curved slate shelf cutout radius: ball tips & falls once center crosses this edge */
  lipRadius: number;
  /** Inner leather pocket back-wall containment radius */
  wellWallRadius: number;
  isCorner: boolean;
}

export const POOL_POCKETS: readonly PoolPocketDef[] = [
  { index: 0, x: 4, y: 4, radius: POOL_CORNER_POCKET_RADIUS, lipRadius: 23.2, wellWallRadius: 15.5, isCorner: true },
  { index: 1, x: POOL_TABLE_W / 2, y: -5, radius: POOL_SIDE_POCKET_RADIUS, lipRadius: 21.4, wellWallRadius: 14.2, isCorner: false },
  { index: 2, x: POOL_TABLE_W - 4, y: 4, radius: POOL_CORNER_POCKET_RADIUS, lipRadius: 23.2, wellWallRadius: 15.5, isCorner: true },
  { index: 3, x: 4, y: POOL_TABLE_H - 4, radius: POOL_CORNER_POCKET_RADIUS, lipRadius: 23.2, wellWallRadius: 15.5, isCorner: true },
  { index: 4, x: POOL_TABLE_W / 2, y: POOL_TABLE_H + 5, radius: POOL_SIDE_POCKET_RADIUS, lipRadius: 21.4, wellWallRadius: 14.2, isCorner: false },
  { index: 5, x: POOL_TABLE_W - 4, y: POOL_TABLE_H - 4, radius: POOL_CORNER_POCKET_RADIUS, lipRadius: 23.2, wellWallRadius: 15.5, isCorner: true },
];

export interface PoolJawPostDef {
  x: number;
  y: number;
  r: number;
  pocketIndex: number;
}

export interface PoolPocketFacingDef {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  pocketIndex: number;
}

/**
 * Physical rounded rubber cushion knuckles (JAW_RADIUS) framing the 6 pocket mouths.
 * Paired with authentic angled pocket facings:
 * - Corner pockets: ~142° facing angle (38° inward off the rail line)
 * - Side pockets: ~104° tighter angle (76° steep inward wall off the long rail)
 */
const CORNER_JAW_R = 6.2;
const SIDE_JAW_R = 6.4;
export const POOL_JAW_POSTS: readonly PoolJawPostDef[] = [
  // Top-left corner jaws (pocket 0)
  { x: POOL_CORNER_MOUTH_GAP + 2.5, y: -3.2, r: CORNER_JAW_R, pocketIndex: 0 },
  { x: -3.2, y: POOL_CORNER_MOUTH_GAP + 2.5, r: CORNER_JAW_R, pocketIndex: 0 },
  // Top-center side pocket jaws (pocket 1 — tighter parallel knuckles)
  { x: POOL_TABLE_W / 2 - POOL_SIDE_MOUTH_GAP - 1.2, y: -3.8, r: SIDE_JAW_R, pocketIndex: 1 },
  { x: POOL_TABLE_W / 2 + POOL_SIDE_MOUTH_GAP + 1.2, y: -3.8, r: SIDE_JAW_R, pocketIndex: 1 },
  // Top-right corner jaws (pocket 2)
  { x: POOL_TABLE_W - POOL_CORNER_MOUTH_GAP - 2.5, y: -3.2, r: CORNER_JAW_R, pocketIndex: 2 },
  { x: POOL_TABLE_W + 3.2, y: POOL_CORNER_MOUTH_GAP + 2.5, r: CORNER_JAW_R, pocketIndex: 2 },
  // Bottom-left corner jaws (pocket 3)
  { x: POOL_CORNER_MOUTH_GAP + 2.5, y: POOL_TABLE_H + 3.2, r: CORNER_JAW_R, pocketIndex: 3 },
  { x: -3.2, y: POOL_TABLE_H - POOL_CORNER_MOUTH_GAP - 2.5, r: CORNER_JAW_R, pocketIndex: 3 },
  // Bottom-center side pocket jaws (pocket 4 — tighter parallel knuckles)
  { x: POOL_TABLE_W / 2 - POOL_SIDE_MOUTH_GAP - 1.2, y: POOL_TABLE_H + 3.8, r: SIDE_JAW_R, pocketIndex: 4 },
  { x: POOL_TABLE_W / 2 + POOL_SIDE_MOUTH_GAP + 1.2, y: POOL_TABLE_H + 3.8, r: SIDE_JAW_R, pocketIndex: 4 },
  // Bottom-right corner jaws (pocket 5)
  { x: POOL_TABLE_W - POOL_CORNER_MOUTH_GAP - 2.5, y: POOL_TABLE_H + 3.2, r: CORNER_JAW_R, pocketIndex: 5 },
  { x: POOL_TABLE_W + 3.2, y: POOL_TABLE_H - POOL_CORNER_MOUTH_GAP - 2.5, r: CORNER_JAW_R, pocketIndex: 5 },
];

// Facing vector offsets derived directly from real tournament angles:
// Corner facing = 142° interior (38° off rail): cos(38°)≈0.788, sin(38°)≈0.616 over 24px depth
const C_RUN = 18.9;
const C_DEPTH = 14.8;
// Side facing = 104° interior (76° off rail -> steep funnel): cos(76°)≈0.242, sin(76°)≈0.970 over 22px depth
const S_RUN = 5.3;
const S_DEPTH = 21.3;

export const POOL_POCKET_FACINGS: readonly PoolPocketFacingDef[] = [
  // Pocket 0 (top-left corner, 142° angled facings)
  { ax: POOL_CORNER_MOUTH_GAP + 2.5, ay: 0, bx: POOL_CORNER_MOUTH_GAP + 2.5 - C_RUN, by: -C_DEPTH, pocketIndex: 0 },
  { ax: 0, ay: POOL_CORNER_MOUTH_GAP + 2.5, bx: -C_DEPTH, by: POOL_CORNER_MOUTH_GAP + 2.5 - C_RUN, pocketIndex: 0 },
  // Pocket 1 (top side, 104° tighter angled facings)
  { ax: POOL_TABLE_W / 2 - POOL_SIDE_MOUTH_GAP - 1.2, ay: 0, bx: POOL_TABLE_W / 2 - POOL_SIDE_MOUTH_GAP - 1.2 + S_RUN, by: -S_DEPTH, pocketIndex: 1 },
  { ax: POOL_TABLE_W / 2 + POOL_SIDE_MOUTH_GAP + 1.2, ay: 0, bx: POOL_TABLE_W / 2 + POOL_SIDE_MOUTH_GAP + 1.2 - S_RUN, by: -S_DEPTH, pocketIndex: 1 },
  // Pocket 2 (top-right corner, 142° angled facings)
  { ax: POOL_TABLE_W - POOL_CORNER_MOUTH_GAP - 2.5, ay: 0, bx: POOL_TABLE_W - POOL_CORNER_MOUTH_GAP - 2.5 + C_RUN, by: -C_DEPTH, pocketIndex: 2 },
  { ax: POOL_TABLE_W, ay: POOL_CORNER_MOUTH_GAP + 2.5, bx: POOL_TABLE_W + C_DEPTH, by: POOL_CORNER_MOUTH_GAP + 2.5 - C_RUN, pocketIndex: 2 },
  // Pocket 3 (bottom-left corner, 142° angled facings)
  { ax: POOL_CORNER_MOUTH_GAP + 2.5, ay: POOL_TABLE_H, bx: POOL_CORNER_MOUTH_GAP + 2.5 - C_RUN, by: POOL_TABLE_H + C_DEPTH, pocketIndex: 3 },
  { ax: 0, ay: POOL_TABLE_H - POOL_CORNER_MOUTH_GAP - 2.5, bx: -C_DEPTH, by: POOL_TABLE_H - POOL_CORNER_MOUTH_GAP - 2.5 + C_RUN, pocketIndex: 3 },
  // Pocket 4 (bottom side, 104° tighter angled facings)
  { ax: POOL_TABLE_W / 2 - POOL_SIDE_MOUTH_GAP - 1.2, ay: POOL_TABLE_H, bx: POOL_TABLE_W / 2 - POOL_SIDE_MOUTH_GAP - 1.2 + S_RUN, by: POOL_TABLE_H + S_DEPTH, pocketIndex: 4 },
  { ax: POOL_TABLE_W / 2 + POOL_SIDE_MOUTH_GAP + 1.2, ay: POOL_TABLE_H, bx: POOL_TABLE_W / 2 + POOL_SIDE_MOUTH_GAP + 1.2 - S_RUN, by: POOL_TABLE_H + S_DEPTH, pocketIndex: 4 },
  // Pocket 5 (bottom-right corner, 142° angled facings)
  { ax: POOL_TABLE_W - POOL_CORNER_MOUTH_GAP - 2.5, ay: POOL_TABLE_H, bx: POOL_TABLE_W - POOL_CORNER_MOUTH_GAP - 2.5 + C_RUN, by: POOL_TABLE_H + C_DEPTH, pocketIndex: 5 },
  { ax: POOL_TABLE_W, ay: POOL_TABLE_H - POOL_CORNER_MOUTH_GAP - 2.5, bx: POOL_TABLE_W + C_DEPTH, by: POOL_TABLE_H - POOL_CORNER_MOUTH_GAP - 2.5 + C_RUN, pocketIndex: 5 },
];

export type PoolPhysicsEvent =
  | { type: 'ball'; ballA: number; ballB: number; speed: number; x: number; y: number }
  | { type: 'cushion'; ballId: number; speed: number; x: number; y: number; nx: number; ny: number }
  | { type: 'jaw'; ballId: number; pocketIndex: number; speed: number; x: number; y: number }
  | { type: 'pocket'; ballId: number; pocketIndex: number; speed: number; x: number; y: number }
  | { type: 'pocket_complete'; ballId: number; pocketIndex: number };

export interface PoolShotTelemetry {
  firstHitBallId: number | null;
  cushionContactAfterFirstHit: boolean;
  cushionTouchedBallIds: number[];
  pocketedBallIds: number[];
}

export interface PoolAimRaycast {
  ghostX: number;
  ghostY: number;
  hitBallId: number | null;
  targetBallX?: number;
  targetBallY?: number;
  /** Unit direction vector of struck object ball */
  targetDirX?: number;
  targetDirY?: number;
  /** Short cue ball deflection vector (tangent to impact) */
  cueDeflectX?: number;
  cueDeflectY?: number;
  /** Cushion rebound unit vector when ray hits a rail directly */
  cushionReboundX?: number;
  cushionReboundY?: number;
}

export interface PoolCanvasProjection {
  offsetX: number;
  offsetY: number;
  scale: number;
  frameMargin: number;
  isPortrait: boolean;
}

/**
 * Exact canonical table-space <-> canvas CSS pixel projection.
 * In portrait mode, the table is rotated -90° (-Math.PI/2) so Head-String / Break (low X)
 * sits cleanly at the BOTTOM of the phone and the Triangle Rack (high X) sits at the TOP
 * so players shoot upward naturally while physics stays 100% canonical.
 */
export function tableToCanvasPoint(
  tableX: number,
  tableY: number,
  proj: PoolCanvasProjection,
): { x: number; y: number } {
  const fullW = POOL_TABLE_W + proj.frameMargin * 2;
  if (!proj.isPortrait) {
    return {
      x: proj.offsetX + (tableX + proj.frameMargin) * proj.scale,
      y: proj.offsetY + (tableY + proj.frameMargin) * proj.scale,
    };
  }
  return {
    x: proj.offsetX + (tableY + proj.frameMargin) * proj.scale,
    y: proj.offsetY + (fullW - (tableX + proj.frameMargin)) * proj.scale,
  };
}

export function canvasToTablePoint(
  canvasX: number,
  canvasY: number,
  proj: PoolCanvasProjection,
): { x: number; y: number } {
  const fullW = POOL_TABLE_W + proj.frameMargin * 2;
  if (!proj.isPortrait) {
    return {
      x: (canvasX - proj.offsetX) / proj.scale - proj.frameMargin,
      y: (canvasY - proj.offsetY) / proj.scale - proj.frameMargin,
    };
  }
  return {
    x: fullW - (canvasY - proj.offsetY) / proj.scale - proj.frameMargin,
    y: (canvasX - proj.offsetX) / proj.scale - proj.frameMargin,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * World-space incremental quaternion rotation by angular velocity `(wx, wy, wz)` over `dt` seconds.
 * Left-multiplies `dq * q` and normalizes to prevent drift.
 */
export function rotateBallQuaternion(
  b: Pick<PoolBall, 'qx' | 'qy' | 'qz' | 'qw'>,
  wx: number,
  wy: number,
  wz: number,
  dt: number,
): void {
  const wMag = Math.hypot(wx, wy, wz);
  if (wMag < 1e-6 || dt <= 0) return;

  const angle = wMag * dt;
  const half = angle * 0.5;
  const s = Math.sin(half) / wMag;
  const dqx = wx * s;
  const dqy = wy * s;
  const dqz = wz * s;
  const dqw = Math.cos(half);

  const qx = b.qx;
  const qy = b.qy;
  const qz = b.qz;
  const qw = b.qw;

  // Hamilton product: dq * q
  const nx = dqw * qx + dqx * qw + dqy * qz - dqz * qy;
  const ny = dqw * qy - dqx * qz + dqy * qw + dqz * qx;
  const nz = dqw * qz + dqx * qy - dqy * qx + dqz * qw;
  const nw = dqw * qw - dqx * qx - dqy * qy - dqz * qz;

  const invLen = 1 / (Math.hypot(nx, ny, nz, nw) || 1);
  b.qx = nx * invLen;
  b.qy = ny * invLen;
  b.qz = nz * invLen;
  b.qw = nw * invLen;
}

/**
 * Extracts the 3 orthonormal columns (u = local X, v = local Y stripe pole, n = local Z number pole)
 * of the 3x3 rotation matrix corresponding to unit quaternion `(qx, qy, qz, qw)`.
 */
export function quatToBasis3x3(qx: number, qy: number, qz: number, qw: number): {
  ux: number; uy: number; uz: number;
  vx: number; vy: number; vz: number;
  nx: number; ny: number; nz: number;
} {
  const xx = qx * qx;
  const yy = qy * qy;
  const zz = qz * qz;
  const xy = qx * qy;
  const xz = qx * qz;
  const yz = qy * qz;
  const wx = qw * qx;
  const wy = qw * qy;
  const wz = qw * qz;

  return {
    ux: 1 - 2 * (yy + zz),
    uy: 2 * (xy + wz),
    uz: 2 * (xz - wy),
    vx: 2 * (xy - wz),
    vy: 1 - 2 * (xx + zz),
    vz: 2 * (yz + wx),
    nx: 2 * (xz + wy),
    ny: 2 * (yz - wx),
    nz: 1 - 2 * (xx + yy),
  };
}

/**
 * Creates a natural, slightly varied starting orientation for each racked ball with
 * its number medallion cleanly facing upward (`nz > 0.82`) and varied stripe tilt.
 */
export function createInitialBallQuaternion(ballId: number): {
  qx: number;
  qy: number;
  qz: number;
  qw: number;
} {
  const q = { qx: 0, qy: 0, qz: 0, qw: 1 };
  // Slight varied in-plane twist (around Z) so stripe orientations look organic in the rack
  const twistZ = ((ballId * 0.73) % (Math.PI * 2)) - Math.PI;
  // Subtle natural tilt (<= ~14 deg) so every racked ball reads crisply & authentically
  const tiltX = Math.sin(ballId * 1.9) * 0.22;
  const tiltY = Math.cos(ballId * 2.3) * 0.22;
  rotateBallQuaternion(q, 0, 0, twistZ, 1);
  rotateBallQuaternion(q, tiltX, tiltY, 0, 1);
  return q;
}

/**
 * Gently nudges a resting ball's quaternion only if its number medallion stopped completely
 * on the underside (`nz < 0.38`), ensuring resting numbers remain crisply legible without snapping.
 */
export function settleBallOrientationAtRest(b: PoolBall, dt: number): boolean {
  if (b.id === 0 || b.pocketed || b.pocketing) return false;
  const { nx, ny, nz } = quatToBasis3x3(b.qx, b.qy, b.qz, b.qw);
  if (nz >= 0.62) return false;
  // Axis perpendicular to n and +Z is (ny, -nx, 0)
  const ax = ny;
  const ay = -nx;
  const aLen = Math.hypot(ax, ay);
  const rx = aLen > 1e-4 ? ax / aLen : 1;
  const ry = aLen > 1e-4 ? ay / aLen : 0;
  const settleRate = 3.2;
  rotateBallQuaternion(b, rx * settleRate, ry * settleRate, 0, dt);
  return true;
}

export function createEmptyShotTelemetry(): PoolShotTelemetry {
  return {
    firstHitBallId: null,
    cushionContactAfterFirstHit: false,
    cushionTouchedBallIds: [],
    pocketedBallIds: [],
  };
}

/**
 * Generates an official 8-Ball legal triangle rack:
 * - 8-ball dead center of row 3 (index 4 in 0..14 triangle order).
 * - One Solid (1..7) and one Stripe (9..15) in the two back corners (indices 10 and 14).
 * - Cue ball placed cleanly behind the head string.
 */
export function createLegalRackBalls(): PoolBallSnapshot[] {
  const rackIds = [
    1, // apex solid
    9,
    2,
    10,
    8, // center of row 3 MUST be 8-ball
    3,
    4,
    11,
    12,
    5,
    6, // back-left corner: Solid
    13,
    7,
    14,
    15, // back-right corner: Stripe
  ];

  const balls: PoolBallSnapshot[] = [
    {
      id: 0,
      x: Math.round((POOL_HEAD_STRING_X - 18) * 100) / 100,
      y: Math.round(POOL_FOOT_SPOT_Y * 100) / 100,
      pocketed: false,
    },
  ];

  const spacing = POOL_BALL_RADIUS * 2 + 0.35;
  const dx = spacing * Math.cos(Math.PI / 6);
  let idx = 0;

  for (let row = 0; row < 5; row += 1) {
    const colCount = row + 1;
    const x = POOL_FOOT_SPOT_X + row * dx;
    const startY = POOL_FOOT_SPOT_Y - ((colCount - 1) * spacing) / 2;
    for (let col = 0; col < colCount; col += 1) {
      const id = rackIds[idx];
      idx += 1;
      const y = startY + col * spacing;
      balls.push({
        id,
        x: Math.round(x * 100) / 100,
        y: Math.round(y * 100) / 100,
        pocketed: false,
      });
    }
  }

  return balls;
}

export function hydratePoolBalls(
  snapshots: PoolBallSnapshot[],
  previousBalls?: readonly PoolBall[],
): PoolBall[] {
  const prevById = new Map<number, PoolBall>();
  if (previousBalls) {
    for (const pb of previousBalls) {
      prevById.set(pb.id, pb);
    }
  }

  return snapshots.map((b) => {
    const prev = prevById.get(b.id);
    const q = prev
      ? { qx: prev.qx, qy: prev.qy, qz: prev.qz, qw: prev.qw }
      : createInitialBallQuaternion(b.id);
    return {
      id: b.id,
      x: b.x,
      y: b.y,
      vx: 0,
      vy: 0,
      spinX: 0,
      spinY: 0,
      qx: q.qx,
      qy: q.qy,
      qz: q.qz,
      qw: q.qw,
      wx: 0,
      wy: 0,
      wz: 0,
      slideFactor: 0,
      rollAngle: prev?.rollAngle ?? (b.id * 0.85) % (Math.PI * 2),
      rollDirX: prev?.rollDirX ?? 1,
      rollDirY: prev?.rollDirY ?? 0,
      pocketed: b.pocketed,
      pocketing: false,
      sinkProgress: b.pocketed ? 1 : 0,
    };
  });
}

export function snapshotPoolBalls(balls: PoolBall[]): PoolBallSnapshot[] {
  return balls.map((b) => ({
    id: b.id,
    x: Math.round(b.x * 100) / 100,
    y: Math.round(b.y * 100) / 100,
    pocketed: b.pocketed || Boolean(b.pocketing),
  }));
}

/**
 * Applies a shot impulse to the cue ball using normalized power (0..1) and spin (-1..1).
 * Sets true initial 3D angular velocity `(wx, wy, wz)` so sliding-to-rolling felt physics
 * naturally produces follow (topspin acceleration), draw (pause + bite + reverse), and English.
 */
export function applyShotToBalls(balls: PoolBall[], shot: PoolShotEvent): void {
  const cue = balls.find((b) => b.id === 0);
  if (!cue) return;
  const clampedPower = clamp(shot.power, 0.04, 1);
  // Silky precision on delicate finesse shots & explosive energy on 100% breaks
  const speed =
    POOL_MIN_SHOT_SPEED +
    (POOL_MAX_SHOT_SPEED - POOL_MIN_SHOT_SPEED) * Math.pow(clampedPower, 1.18);

  const dirX = Math.cos(shot.angle);
  const dirY = Math.sin(shot.angle);
  const sX = clamp(shot.spinX, -1, 1);
  const sY = clamp(shot.spinY, -1, 1);

  cue.pocketed = false;
  cue.pocketing = false;
  cue.pocketIndex = undefined;
  cue.sinkProgress = 0;
  cue.pocketDropTime = 0;
  cue.x = shot.cueX;
  cue.y = shot.cueY;
  cue.vx = dirX * speed;
  cue.vy = dirY * speed;
  cue.spinX = sX;
  cue.spinY = sY;

  // Initial longitudinal angular velocity (rad/s):
  // - Neutral center hit (sY = 0) starts sliding (omega = 0) and grips into natural rolling
  // - Topspin (sY > 0) imparts forward overspin -> naturally accelerates forward after object contact
  // - Backspin (sY < 0) imparts reverse underspin -> pauses, bites felt, and zips cleanly backward
  const baseRollW = speed / POOL_BALL_RADIUS;
  let omegaFwd = 0;
  if (sY > 0.02) {
    omegaFwd = baseRollW * (0.85 + sY * 1.95);
  } else if (sY < -0.02) {
    omegaFwd = baseRollW * (sY * 2.15);
  } else {
    omegaFwd = baseRollW * 0.12;
  }

  cue.wy = dirX * omegaFwd;
  cue.wx = -dirY * omegaFwd;
  cue.wz = sX * baseRollW * 1.15;
  cue.slideFactor = 1;
}

export function arePoolBallsMoving(balls: PoolBall[]): boolean {
  for (let i = 0; i < balls.length; i += 1) {
    const b = balls[i];
    if (b.pocketing) return true;
    if (b.pocketed) {
      if ((b.sinkProgress ?? 1) < 1) return true;
      continue;
    }
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > POOL_STOP_EPSILON) {
      return true;
    }
    // Check residual contact-point slip (e.g. draw shot pausing at v≈0 right before zipping backward!)
    const slipX = b.vx - b.wy * POOL_BALL_RADIUS;
    const slipY = b.vy + b.wx * POOL_BALL_RADIUS;
    if (Math.hypot(slipX, slipY) > POOL_SLIP_EPSILON) {
      return true;
    }
  }
  return false;
}

function isNearTopBottomPocketMouth(x: number): boolean {
  if (x < POOL_CORNER_MOUTH_GAP) return true;
  if (x > POOL_TABLE_W - POOL_CORNER_MOUTH_GAP) return true;
  if (Math.abs(x - POOL_TABLE_W / 2) < POOL_SIDE_MOUTH_GAP) return true;
  return false;
}

function isNearLeftRightPocketMouth(y: number): boolean {
  if (y < POOL_CORNER_MOUTH_GAP) return true;
  if (y > POOL_TABLE_H - POOL_CORNER_MOUTH_GAP) return true;
  return false;
}

/**
 * Advances all 16 balls by `dt` seconds using 6 deterministic sub-steps (`dt / 6`):
 * - Two-phase sliding-to-rolling felt inertia (Marlow/Alciatore slip equations)
 * - True 3D spherical quaternion rolling + sidespin integration
 * - Rounded corner & side pocket jaws with realistic jaw-rattle bounces
 * - Swirling gravity-lip pocket drop animation (320ms–480ms)
 */
export function stepPoolSimulation(
  balls: PoolBall[],
  rawDt: number,
  telemetry?: PoolShotTelemetry,
  eventsOut?: PoolPhysicsEvent[],
): boolean {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  if (dt <= 0) return arePoolBallsMoving(balls);

  const subDt = dt / POOL_SUBSTEPS;
  const minDist = POOL_BALL_RADIUS * 2;
  const minDistSq = minDist * minDist;

  // 0. Advance physical slate-lip vertical free-fall drop (`pocketing` state: NO fake spirals!)
  for (let i = 0; i < balls.length; i += 1) {
    const b = balls[i];
    if (!b.pocketing) continue;
    const pocket = b.pocketIndex !== undefined ? POOL_POCKETS[b.pocketIndex] : undefined;
    b.pocketDropTime = (b.pocketDropTime ?? 0) + dt;

    // Real vertical gravity acceleration (z = 0 at slate surface, z = 1 at bottom of leather pocket well)
    const vz = (b.pocketDropVz ?? 0.6) + 12.2 * dt;
    const z = clamp((b.pocketDropZ ?? 0) + vz * dt, 0, 1);
    b.pocketDropVz = vz;
    b.pocketDropZ = z;
    b.sinkProgress = z;

    // Preserve real horizontal entry momentum inside the pocket well, deflecting softly off the curved leather back-wall
    let pvx = b.pocketVelX ?? 0;
    let pvy = b.pocketVelY ?? 0;
    b.x += pvx * dt;
    b.y += pvy * dt;

    if (pocket) {
      const dx = b.x - pocket.x;
      const dy = b.y - pocket.y;
      const dist = Math.hypot(dx, dy);
      const maxDist = pocket.wellWallRadius;
      if (dist > maxDist && dist > 0.001) {
        const nx = dx / dist;
        const ny = dy / dist;
        b.x = pocket.x + nx * maxDist;
        b.y = pocket.y + ny * maxDist;
        const vn = pvx * nx + pvy * ny;
        if (vn > 0) {
          // Padded leather pocket wall absorbs most horizontal rebound energy
          pvx -= 1.28 * vn * nx;
          pvy -= 1.28 * vn * ny;
        }
        pvx *= 0.72;
        pvy *= 0.72;
      }
      // Subtle inward slate-bevel nudge only right as the sphere tips over the edge
      if (z < 0.25 && dist > 1) {
        pvx -= (dx / dist) * 55 * dt;
        pvy -= (dy / dist) * 55 * dt;
      }
    }
    // Gentle air/leather drag
    const dropDrag = Math.exp(-dt * 2.6);
    b.pocketVelX = pvx * dropDrag;
    b.pocketVelY = pvy * dropDrag;

    // Natural forward 3D tumble as the heavy resin sphere tips over the slate edge
    const tumbleBoost = 1.15 + z * 0.65;
    rotateBallQuaternion(b, b.wx * tumbleBoost, b.wy * tumbleBoost, b.wz, dt);

    if (z >= 1) {
      b.pocketing = false;
      b.pocketed = true;
      b.sinkProgress = 1;
      b.pocketVelX = 0;
      b.pocketVelY = 0;
      b.wx = 0;
      b.wy = 0;
      b.wz = 0;
      if (b.pocketIndex !== undefined) {
        eventsOut?.push({
          type: 'pocket_complete',
          ballId: b.id,
          pocketIndex: b.pocketIndex,
        });
      }
    }
  }

  for (let step = 0; step < POOL_SUBSTEPS; step += 1) {
    // 1. Integrate positions, two-phase sliding-to-rolling inertia, & true 3D quaternion rotation
    for (let i = 0; i < balls.length; i += 1) {
      const b = balls[i];
      if (b.pocketed || b.pocketing) continue;

      // Advance position
      b.x += b.vx * subDt;
      b.y += b.vy * subDt;

      // Rotate 3D sphere orientation from current angular velocity (wx, wy, wz)
      rotateBallQuaternion(b, b.wx, b.wy, b.wz, subDt);

      // Compute contact-point slip velocity at the bottom of the ball: v_slip = v - omega x (0,0,-R)
      const slipX = b.vx - b.wy * POOL_BALL_RADIUS;
      const slipY = b.vy + b.wx * POOL_BALL_RADIUS;
      const slipSpeed = Math.hypot(slipX, slipY);

      if (slipSpeed > POOL_SLIP_EPSILON) {
        // PHASE 1: SLIDING / SPIN GRIPPING THE FELT
        // Solid sphere inertia (I = 2/5 m R^2): d(v_slip)/dt = -(7/2) * mu_slide * g
        const invSlip = 1 / slipSpeed;
        const sx = slipX * invSlip;
        const sy = slipY * invSlip;
        const timeToRoll = slipSpeed / (3.5 * POOL_SLIDE_FRICTION);
        const effDt = Math.min(subDt, timeToRoll);

        const dv = POOL_SLIDE_FRICTION * effDt;
        b.vx -= sx * dv;
        b.vy -= sy * dv;

        const dOmega = (2.5 * dv) / POOL_BALL_RADIUS;
        b.wy += sx * dOmega;
        b.wx -= sy * dOmega;

        b.slideFactor = clamp(slipSpeed / 320, 0, 1);

        // If slip resolved mid-substep, apply remaining substep as pure rolling
        const remDt = subDt - effDt;
        if (remDt > 1e-6) {
          const spd = Math.hypot(b.vx, b.vy);
          if (spd > POOL_STOP_EPSILON) {
            const taper = spd < 65 ? 0.48 + 0.52 * (spd / 65) : 1;
            const nextSpd = Math.max(0, spd - POOL_ROLL_DECEL * taper * remDt);
            const ratio = nextSpd / spd;
            b.vx *= ratio;
            b.vy *= ratio;
            b.wy = b.vx / POOL_BALL_RADIUS;
            b.wx = -b.vy / POOL_BALL_RADIUS;
          }
        }
      } else {
        // PHASE 2: NATURAL PURE ROLLING WITH VELVETY TAPERED STOPPING CURVE
        b.slideFactor = 0;
        const speed = Math.hypot(b.vx, b.vy);
        if (speed > POOL_STOP_EPSILON) {
          // Gentle deceleration taper below 65 px/s eliminates robotic abrupt stops
          const taper = speed < 65 ? 0.45 + 0.55 * (speed / 65) : 1;
          const nextSpeed = Math.max(0, speed - POOL_ROLL_DECEL * taper * subDt);
          if (nextSpeed <= POOL_STOP_EPSILON) {
            b.vx = 0;
            b.vy = 0;
            b.wx = 0;
            b.wy = 0;
            b.wz = 0;
            b.spinX = 0;
            b.spinY = 0;
          } else {
            const ratio = nextSpeed / speed;
            b.vx *= ratio;
            b.vy *= ratio;
            // Lock angular velocity to exact pure rolling
            b.wy = b.vx / POOL_BALL_RADIUS;
            b.wx = -b.vy / POOL_BALL_RADIUS;
          }
        } else {
          b.vx = 0;
          b.vy = 0;
          b.wx = 0;
          b.wy = 0;
          b.wz = 0;
          b.spinX = 0;
          b.spinY = 0;
        }
      }

      // Decay vertical sidespin (English) smoothly on felt
      if (Math.abs(b.wz) > 0.05) {
        const zDecay = Math.max(0, 1 - subDt * 1.15);
        b.wz *= zDecay;
        b.spinX *= Math.max(0, 1 - subDt * 0.55);
      } else {
        b.wz = 0;
        b.spinX = 0;
      }

      // Maintain legacy rollDir/rollAngle for any listeners
      const curSpd = Math.hypot(b.vx, b.vy);
      if (curSpd > 0.5) {
        b.rollDirX = b.vx / curSpd;
        b.rollDirY = b.vy / curSpd;
        b.rollAngle = (b.rollAngle + (curSpd * subDt) / POOL_BALL_RADIUS) % (Math.PI * 2);
      }
    }

    // 2. Real slate-shelf drop detection (DEAD FLAT felt — ZERO magnetic suction!)
    for (let i = 0; i < balls.length; i += 1) {
      const b = balls[i];
      if (b.pocketed || b.pocketing) continue;

      for (let p = 0; p < POOL_POCKETS.length; p += 1) {
        const pocket = POOL_POCKETS[p];
        const dx = b.x - pocket.x;
        const dy = b.y - pocket.y;
        const dist = Math.hypot(dx, dy);

        // Ball tips & drops ONLY once its center of mass crosses the physical curved slate shelf cutout
        if (dist < pocket.lipRadius) {
          const entrySpeed = Math.hypot(b.vx, b.vy);
          const safeDist = Math.max(1, dist);

          b.pocketing = true;
          b.pocketed = true;
          b.pocketIndex = pocket.index;
          b.sinkProgress = 0;
          b.pocketDropTime = 0;
          b.pocketDropZ = 0;
          // Faster entry tips faster over the edge (~310ms), slow lip hangers tip gently (~410ms)
          b.pocketDropVz = clamp(0.45 + (entrySpeed / 900) * 1.45, 0.45, 1.9);
          // Preserve real linear entry trajectory inside the pocket well (damped slightly by lip friction)
          const velCarry = clamp(0.55 + (entrySpeed / 1400) * 0.25, 0.55, 0.78);
          b.pocketVelX = b.vx * velCarry;
          b.pocketVelY = b.vy * velCarry;

          // Natural forward tipping roll over the slate lip
          const inX = -dx / safeDist;
          const inY = -dy / safeDist;
          const tumbleRate = Math.max(9.5, entrySpeed / POOL_BALL_RADIUS);
          b.wy = inX * tumbleRate;
          b.wx = -inY * tumbleRate;

          b.vx = 0;
          b.vy = 0;
          b.spinX = 0;
          b.spinY = 0;

          if (telemetry && !telemetry.pocketedBallIds.includes(b.id)) {
            telemetry.pocketedBallIds.push(b.id);
          }
          eventsOut?.push({
            type: 'pocket',
            ballId: b.id,
            pocketIndex: pocket.index,
            speed: entrySpeed,
            x: pocket.x,
            y: pocket.y,
          });
          break;
        }
      }
    }

    // 3. Cushion compression rebounds (with English throw + impact coords) & rounded pocket jaw rattles
    for (let i = 0; i < balls.length; i += 1) {
      const b = balls[i];
      if (b.pocketed || b.pocketing) continue;

      let hitCushionSpeed = 0;
      let hitX = b.x;
      let hitY = b.y;
      let hitNx = 0;
      let hitNy = 0;

      // Left rail
      if (b.x < POOL_BALL_RADIUS && !isNearLeftRightPocketMouth(b.y)) {
        b.x = POOL_BALL_RADIUS;
        if (b.vx < 0) {
          hitCushionSpeed = Math.max(hitCushionSpeed, Math.abs(b.vx));
          hitX = 0;
          hitY = b.y;
          hitNx = 1;
          hitNy = 0;
          b.vx = -b.vx * POOL_CUSHION_RESTITUTION;
          // English sidespin throws rebound along rail & compresses slightly
          if (Math.abs(b.wz) > 0.25) {
            b.vy += clamp(b.wz * POOL_BALL_RADIUS * 0.24, -260, 260);
            b.wz *= 0.55;
          }
          // Subtle cushion grip shifts rolling axis toward post-bounce velocity
          b.wy *= -0.32;
        }
      }
      // Right rail
      if (b.x > POOL_TABLE_W - POOL_BALL_RADIUS && !isNearLeftRightPocketMouth(b.y)) {
        b.x = POOL_TABLE_W - POOL_BALL_RADIUS;
        if (b.vx > 0) {
          hitCushionSpeed = Math.max(hitCushionSpeed, Math.abs(b.vx));
          hitX = POOL_TABLE_W;
          hitY = b.y;
          hitNx = -1;
          hitNy = 0;
          b.vx = -b.vx * POOL_CUSHION_RESTITUTION;
          if (Math.abs(b.wz) > 0.25) {
            b.vy -= clamp(b.wz * POOL_BALL_RADIUS * 0.24, -260, 260);
            b.wz *= 0.55;
          }
          b.wy *= -0.32;
        }
      }
      // Top rail
      if (b.y < POOL_BALL_RADIUS && !isNearTopBottomPocketMouth(b.x)) {
        b.y = POOL_BALL_RADIUS;
        if (b.vy < 0) {
          hitCushionSpeed = Math.max(hitCushionSpeed, Math.abs(b.vy));
          hitX = b.x;
          hitY = 0;
          hitNx = 0;
          hitNy = 1;
          b.vy = -b.vy * POOL_CUSHION_RESTITUTION;
          if (Math.abs(b.wz) > 0.25) {
            b.vx -= clamp(b.wz * POOL_BALL_RADIUS * 0.24, -260, 260);
            b.wz *= 0.55;
          }
          b.wx *= -0.32;
        }
      }
      // Bottom rail
      if (b.y > POOL_TABLE_H - POOL_BALL_RADIUS && !isNearTopBottomPocketMouth(b.x)) {
        b.y = POOL_TABLE_H - POOL_BALL_RADIUS;
        if (b.vy > 0) {
          hitCushionSpeed = Math.max(hitCushionSpeed, Math.abs(b.vy));
          hitX = b.x;
          hitY = POOL_TABLE_H;
          hitNx = 0;
          hitNy = -1;
          b.vy = -b.vy * POOL_CUSHION_RESTITUTION;
          if (Math.abs(b.wz) > 0.25) {
            b.vx += clamp(b.wz * POOL_BALL_RADIUS * 0.24, -260, 260);
            b.wz *= 0.55;
          }
          b.wx *= -0.32;
        }
      }

      // Rounded rubber pocket jaw knuckles & angled pocket facings (~142° corners, ~104° sides)
      let hitJawSpeed = 0;
      let hitJawPocket = -1;
      let hitJawX = b.x;
      let hitJawY = b.y;
      for (let j = 0; j < POOL_JAW_POSTS.length; j += 1) {
        const jaw = POOL_JAW_POSTS[j];
        const dx = b.x - jaw.x;
        const dy = b.y - jaw.y;
        const sumR = POOL_BALL_RADIUS + jaw.r;
        const distSq = dx * dx + dy * dy;
        if (distSq < sumR * sumR && distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = sumR - dist;
          b.x += nx * overlap;
          b.y += ny * overlap;
          const vn = b.vx * nx + b.vy * ny;
          if (vn < 0) {
            const impact = Math.abs(vn);
            const jawRestitution = POOL_CUSHION_RESTITUTION * 0.88;
            b.vx -= (1 + jawRestitution) * vn * nx;
            b.vy -= (1 + jawRestitution) * vn * ny;
            const vt = -b.vx * ny + b.vy * nx;
            b.wz += clamp((vt / POOL_BALL_RADIUS) * 0.14, -14, 14);
            if (impact > hitJawSpeed) {
              hitJawSpeed = impact;
              hitJawPocket = jaw.pocketIndex;
              hitJawX = jaw.x + nx * jaw.r;
              hitJawY = jaw.y + ny * jaw.r;
            }
          }
        }
      }

      // Physical angled pocket facing line segments (exact ball-to-segment elastic collisions)
      for (let f = 0; f < POOL_POCKET_FACINGS.length; f += 1) {
        const seg = POOL_POCKET_FACINGS[f];
        const abX = seg.bx - seg.ax;
        const abY = seg.by - seg.ay;
        const abLenSq = abX * abX + abY * abY;
        if (abLenSq <= 1e-6) continue;
        const tProj = clamp(((b.x - seg.ax) * abX + (b.y - seg.ay) * abY) / abLenSq, 0, 1);
        const cx = seg.ax + abX * tProj;
        const cy = seg.ay + abY * tProj;
        const dx = b.x - cx;
        const dy = b.y - cy;
        const distSq = dx * dx + dy * dy;
        if (distSq < POOL_BALL_RADIUS * POOL_BALL_RADIUS && distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = POOL_BALL_RADIUS - dist;
          b.x += nx * overlap;
          b.y += ny * overlap;
          const vn = b.vx * nx + b.vy * ny;
          if (vn < 0) {
            const impact = Math.abs(vn);
            const facingRestitution = POOL_CUSHION_RESTITUTION * 0.84;
            b.vx -= (1 + facingRestitution) * vn * nx;
            b.vy -= (1 + facingRestitution) * vn * ny;
            if (impact > hitJawSpeed) {
              hitJawSpeed = impact;
              hitJawPocket = seg.pocketIndex;
              hitJawX = cx;
              hitJawY = cy;
            }
          }
        }
      }

      // Hard outer safety clamp so no ball can ever escape table bounds even on max-power edge hits
      if (b.x < -8) {
        b.x = -8;
        b.vx = Math.abs(b.vx) * 0.5;
      } else if (b.x > POOL_TABLE_W + 8) {
        b.x = POOL_TABLE_W + 8;
        b.vx = -Math.abs(b.vx) * 0.5;
      }
      if (b.y < -8) {
        b.y = -8;
        b.vy = Math.abs(b.vy) * 0.5;
      } else if (b.y > POOL_TABLE_H + 8) {
        b.y = POOL_TABLE_H + 8;
        b.vy = -Math.abs(b.vy) * 0.5;
      }

      if (hitJawSpeed > 18 && hitJawPocket >= 0) {
        if (telemetry) {
          if (telemetry.firstHitBallId !== null) {
            telemetry.cushionContactAfterFirstHit = true;
          }
          if (b.id !== 0 && !telemetry.cushionTouchedBallIds.includes(b.id)) {
            telemetry.cushionTouchedBallIds.push(b.id);
          }
        }
        eventsOut?.push({
          type: 'jaw',
          ballId: b.id,
          pocketIndex: hitJawPocket,
          speed: hitJawSpeed,
          x: hitJawX,
          y: hitJawY,
        });
      }

      if (hitCushionSpeed > 18) {
        if (telemetry) {
          if (telemetry.firstHitBallId !== null) {
            telemetry.cushionContactAfterFirstHit = true;
          }
          if (b.id !== 0 && !telemetry.cushionTouchedBallIds.includes(b.id)) {
            telemetry.cushionTouchedBallIds.push(b.id);
          }
        }
        eventsOut?.push({
          type: 'cushion',
          ballId: b.id,
          speed: hitCushionSpeed,
          x: hitX,
          y: hitY,
          nx: hitNx,
          ny: hitNy,
        });
      }
    }

    // 4. Ball-to-ball elastic impulse collisions (pairwise, exact normal/tangent decomposition)
    for (let i = 0; i < balls.length; i += 1) {
      const a = balls[i];
      if (a.pocketed || a.pocketing) continue;

      for (let j = i + 1; j < balls.length; j += 1) {
        const b = balls[j];
        if (b.pocketed || b.pocketing) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distSq = dx * dx + dy * dy;
        if (distSq >= minDistSq || distSq <= 0.000001) continue;

        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const ny = dy / dist;

        // Positional overlap separation
        const overlap = minDist - dist;
        const half = overlap * 0.505;
        a.x -= nx * half;
        a.y -= ny * half;
        b.x += nx * half;
        b.y += ny * half;

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const velAlongNormal = rvx * nx + rvy * ny;

        // Track first object ball hit by cue ball cleanly
        if (telemetry && telemetry.firstHitBallId === null) {
          if (a.id === 0 && b.id !== 0) telemetry.firstHitBallId = b.id;
          else if (b.id === 0 && a.id !== 0) telemetry.firstHitBallId = a.id;
        }

        if (velAlongNormal >= 0) continue;

        const impactSpeed = -velAlongNormal;
        const impulse = (1 + POOL_BALL_RESTITUTION) * impactSpeed * 0.5;
        a.vx -= impulse * nx;
        a.vy -= impulse * ny;
        b.vx += impulse * nx;
        b.vy += impulse * ny;

        // Subtle phenolic collision spin transfer (cut-induced throw & natural sliding on struck ball)
        const tx = -ny;
        const ty = nx;
        const relTangential = rvx * tx + rvy * ty;
        const throwSpin = clamp((relTangential / POOL_BALL_RADIUS) * 0.055, -8, 8);
        a.wz -= throwSpin;
        b.wz += throwSpin;
        // Struck ball briefly slides before felt friction spins it smoothly into natural rolling
        b.slideFactor = Math.max(b.slideFactor, clamp(impactSpeed / 500, 0.25, 1));
        a.slideFactor = Math.max(a.slideFactor, clamp(impactSpeed / 500, 0.25, 1));

        if (impactSpeed > 12) {
          eventsOut?.push({
            type: 'ball',
            ballA: a.id,
            ballB: b.id,
            speed: impactSpeed,
            x: (a.x + b.x) * 0.5,
            y: (a.y + b.y) * 0.5,
          });
        }
      }
    }
  }

  return arePoolBallsMoving(balls);
}

/**
 * Exact circle-swept raycast (`2 * R` swept sphere) from the cue ball along `angle`
 * against all active object balls and inner cushion planes.
 * Returns the true ghost-ball impact center, object-ball travel direction, and cue deflection.
 */
export function computeAimRaycast(
  balls: readonly { id: number; x: number; y: number; pocketed: boolean }[],
  angle: number,
): PoolAimRaycast | null {
  const cue = balls.find((b) => b.id === 0 && !b.pocketed);
  if (!cue) return null;

  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const R = POOL_BALL_RADIUS;
  const hitRadius = R * 2;
  const hitRadiusSq = hitRadius * hitRadius;

  // 1. Intersect with inner cushion rectangle [R, W - R] x [R, H - R]
  let bestT = Infinity;
  let wallNormalX = 0;
  let wallNormalY = 0;

  if (dx < -1e-6) {
    const t = (R - cue.x) / dx;
    if (t > 0 && t < bestT) {
      bestT = t;
      wallNormalX = 1;
      wallNormalY = 0;
    }
  } else if (dx > 1e-6) {
    const t = (POOL_TABLE_W - R - cue.x) / dx;
    if (t > 0 && t < bestT) {
      bestT = t;
      wallNormalX = -1;
      wallNormalY = 0;
    }
  }

  if (dy < -1e-6) {
    const t = (R - cue.y) / dy;
    if (t > 0 && t < bestT) {
      bestT = t;
      wallNormalX = 0;
      wallNormalY = 1;
    }
  } else if (dy > 1e-6) {
    const t = (POOL_TABLE_H - R - cue.y) / dy;
    if (t > 0 && t < bestT) {
      bestT = t;
      wallNormalX = 0;
      wallNormalY = -1;
    }
  }

  // 2. Intersect swept cue circle with every active object ball
  let hitBall: { id: number; x: number; y: number } | null = null;
  for (let i = 0; i < balls.length; i += 1) {
    const b = balls[i];
    if (b.id === 0 || b.pocketed) continue;

    const ocX = b.x - cue.x;
    const ocY = b.y - cue.y;
    const proj = ocX * dx + ocY * dy;
    if (proj <= 0) continue;

    const perpSq = ocX * ocX + ocY * ocY - proj * proj;
    if (perpSq >= hitRadiusSq) continue;

    const thc = Math.sqrt(hitRadiusSq - perpSq);
    const t = proj - thc;
    if (t > 0.001 && t < bestT) {
      bestT = t;
      hitBall = b;
    }
  }

  if (!Number.isFinite(bestT)) {
    return null;
  }

  const ghostX = cue.x + dx * bestT;
  const ghostY = cue.y + dy * bestT;

  if (hitBall) {
    const nx = hitBall.x - ghostX;
    const ny = hitBall.y - ghostY;
    const nLen = Math.hypot(nx, ny) || 1;
    const targetDirX = nx / nLen;
    const targetDirY = ny / nLen;

    // Cue ball tangent deflection direction (90-degree tangent line minus normal component)
    const dot = dx * targetDirX + dy * targetDirY;
    const rawDefX = dx - dot * targetDirX;
    const rawDefY = dy - dot * targetDirY;
    const defLen = Math.hypot(rawDefX, rawDefY);

    return {
      ghostX,
      ghostY,
      hitBallId: hitBall.id,
      targetBallX: hitBall.x,
      targetBallY: hitBall.y,
      targetDirX,
      targetDirY,
      cueDeflectX: defLen > 0.04 ? rawDefX / defLen : undefined,
      cueDeflectY: defLen > 0.04 ? rawDefY / defLen : undefined,
    };
  }

  // Hit cushion directly: compute reflected bounce vector
  const dotWall = dx * wallNormalX + dy * wallNormalY;
  const rx = dx - 2 * dotWall * wallNormalX;
  const ry = dy - 2 * dotWall * wallNormalY;
  const rLen = Math.hypot(rx, ry) || 1;

  return {
    ghostX,
    ghostY,
    hitBallId: null,
    cushionReboundX: rx / rLen,
    cushionReboundY: ry / rLen,
  };
}

/**
 * Validates and snaps a Ball-in-Hand cue ball position so it stays strictly inside
 * legal bounds and never overlaps any active object ball.
 */
export function findSafeCueBallPlacement(
  balls: readonly { id: number; x: number; y: number; pocketed: boolean }[],
  desiredX: number,
  desiredY: number,
  behindHeadString: boolean,
): { x: number; y: number } {
  const pad = POOL_BALL_RADIUS + 4;
  const maxX = behindHeadString ? POOL_HEAD_STRING_X - POOL_BALL_RADIUS : POOL_TABLE_W - pad;
  const minX = pad;
  const minY = pad;
  const maxY = POOL_TABLE_H - pad;

  const baseX = clamp(desiredX, minX, maxX);
  const baseY = clamp(desiredY, minY, maxY);
  const minClearSq = (POOL_BALL_RADIUS * 2 + 2.5) ** 2;

  const isClear = (x: number, y: number): boolean => {
    if (x < minX || x > maxX || y < minY || y > maxY) return false;
    for (let i = 0; i < balls.length; i += 1) {
      const b = balls[i];
      if (b.id === 0 || b.pocketed) continue;
      const dx = x - b.x;
      const dy = y - b.y;
      if (dx * dx + dy * dy < minClearSq) return false;
    }
    return true;
  };

  if (isClear(baseX, baseY)) {
    return { x: Math.round(baseX * 100) / 100, y: Math.round(baseY * 100) / 100 };
  }

  // Spiral outward search to find nearest legal non-overlapping placement
  for (let radius = 6; radius <= 220; radius += 8) {
    for (let a = 0; a < 24; a += 1) {
      const theta = (a / 24) * Math.PI * 2;
      const cx = baseX + Math.cos(theta) * radius;
      const cy = baseY + Math.sin(theta) * radius;
      if (isClear(cx, cy)) {
        return { x: Math.round(cx * 100) / 100, y: Math.round(cy * 100) / 100 };
      }
    }
  }

  return {
    x: Math.round((POOL_HEAD_STRING_X - 18) * 100) / 100,
    y: Math.round(POOL_FOOT_SPOT_Y * 100) / 100,
  };
}

/**
 * Deterministically runs a full shot to rest at fixed 60fps timestep (`1 / 60`).
 * Useful for unit testing, rules verification, and AI planning.
 */
export function simulateShotToRest(
  initialSnapshots: PoolBallSnapshot[],
  shot: PoolShotEvent,
  maxFrames = 900,
): { balls: PoolBallSnapshot[]; telemetry: PoolShotTelemetry; frames: number } {
  const balls = hydratePoolBalls(initialSnapshots);
  applyShotToBalls(balls, shot);
  const telemetry = createEmptyShotTelemetry();
  let frames = 0;

  while (frames < maxFrames) {
    frames += 1;
    const moving = stepPoolSimulation(balls, 1 / 60, telemetry);
    if (!moving) break;
  }

  // Guarantee clean stop on timeout fallback
  for (const b of balls) {
    b.vx = 0;
    b.vy = 0;
    b.wx = 0;
    b.wy = 0;
    b.wz = 0;
    if (b.pocketing || b.pocketed) {
      b.pocketing = false;
      b.pocketed = true;
      b.sinkProgress = 1;
    }
  }

  return {
    balls: snapshotPoolBalls(balls),
    telemetry,
    frames,
  };
}
