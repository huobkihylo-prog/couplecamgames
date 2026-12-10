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

export const POOL_BALL_DIAMETER = POOL_BALL_RADIUS * 2; // 27
/** Rounded rubber cushion knuckle radius (~0.45 * BALL_RADIUS = 6.075px), tangent to both flat rails & pocket facings */
export const POOL_JAW_RADIUS = Math.round(POOL_BALL_RADIUS * 0.45 * 1000) / 1000; // 6.075
/** Visual cushion rail depth from inner nose (0) to outer wood frame (-18) */
export const POOL_CUSHION_DEPTH = 18;

/**
 * Exact tournament pocket mouth calibration:
 * - Corner clear opening across 45° diagonal: (43.5 + 6.075)*sqrt(2) - 2*6.075 = 57.96px (~2.15 × BALL_DIAMETER)
 * - Side clear opening between jaw noses: 2*(36.45 - 6.075) = 60.75px (2.25 × BALL_DIAMETER)
 */
export const POOL_CORNER_MOUTH_GAP = 43.5;
export const POOL_SIDE_MOUTH_GAP = 36.45;
export const POOL_CORNER_MOUTH_OPENING =
  (POOL_CORNER_MOUTH_GAP + POOL_JAW_RADIUS) * Math.SQRT2 - 2 * POOL_JAW_RADIUS;
export const POOL_SIDE_MOUTH_OPENING = 2 * (POOL_SIDE_MOUTH_GAP - POOL_JAW_RADIUS);

export const POOL_CORNER_POCKET_RADIUS = 27.5;
export const POOL_SIDE_POCKET_RADIUS = 24.5;
/** Side pocket center recessed cleanly behind the long rail line so angled cross-table shots drop while parallel rail rolls stay on felt */
export const POOL_SIDE_POCKET_OUTWARD_OFFSET = 11.5;
export const POOL_CORNER_POCKET_OFFSET = -2.0;

/** Fixed 120Hz physics simulation timestep (8.333ms) for identical trajectories across 60/90/120Hz displays */
export const POOL_FIXED_DT = 1 / 120;
export const POOL_MAX_FRAME_DT = 0.05;
export const POOL_SUBSTEPS = 8;
/** Substeps used per fixed 120Hz tick (4 * 120Hz = 480Hz swept collision resolution) */
export const POOL_FIXED_SUBSTEPS = 4;
export const POOL_POWER_CANCEL_THRESHOLD = 0.05;
export const POOL_POWER_HIGH_THRESHOLD = 0.9;
export const POOL_MAX_SHOT_SPEED = 1480;
export const POOL_MIN_SHOT_SPEED = 155;
export const POOL_CUSHION_RESTITUTION = 0.78;
export const POOL_JAW_RESTITUTION = 0.72;
export const POOL_BACK_WALL_RESTITUTION = 0.18;
export const POOL_BALL_RESTITUTION = 0.945;
/** Sliding friction acceleration on felt (px/s^2) driving two-phase slide->roll transition */
export const POOL_SLIDE_FRICTION = 410;
/** Gentle natural rolling resistance (px/s^2) on plush tournament felt */
export const POOL_ROLL_DECEL = 148;
/** Ultra-low stopping threshold paired with C1 smoothstep taper for silky coast-to-stop deceleration */
export const POOL_STOP_EPSILON = 2.0;
export const POOL_SLIP_EPSILON = 12;
/** Natural break-shot cluster dispersion bounds (seeded ±0.75° contact-normal perturbation on high-energy hits) */
export const POOL_BREAK_PERTURB_MAX_RAD = (0.75 * Math.PI) / 180;
export const POOL_BREAK_HIGH_SPEED_THRESHOLD = 260;
/** Realistic hand-racked micro-imperfection bounds (0.15px–0.55px per object ball) */
export const POOL_RACK_MICRO_GAP_MIN = 0.15;
export const POOL_RACK_MICRO_GAP_MAX = 0.55;
/** Off-center pre-break cue spawn ratio (~12% of table short width = ~55px off longitudinal axis) */
export const POOL_CUE_BREAK_OFFSET_RATIO = 0.12;

export interface PoolBreakDispersionState {
  isBreakShot: boolean;
  seed: number;
  collisionSeq: number;
}

export function createBreakDispersionState(
  isBreakShot: boolean,
  seed?: number | null,
): PoolBreakDispersionState {
  return {
    isBreakShot,
    seed: ((seed ?? 0x9e3779b9) >>> 0) || 1,
    collisionSeq: 0,
  };
}

/** Fast deterministic uint32 PRNG (Mulberry32) used for synced rack shuffles and micro-offsets. */
function createSeededRng(seed: number): () => number {
  let a = (seed >>> 0) || 0x6d2b79f5;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic uint32 mixer mapping (breakSeed, ballPair, collisionSeq) -> uniform [0, 1). Zero allocations. */
function hashBreakUint32(seed: number, idA: number, idB: number, seq: number): number {
  const lo = idA < idB ? idA : idB;
  const hi = idA < idB ? idB : idA;
  let h = (seed ^ Math.imul((lo << 5) | hi, 0x9e3779b1) ^ Math.imul(seq + 1, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

export interface PoolPocketDef {
  index: number;
  x: number;
  y: number;
  /** Visual dark circular pocket cavity radius */
  radius: number;
  /** Physical curved slate shelf cutout radius (~0.92 * visualRadius): zero magnetic pull outside this edge */
  lipRadius: number;
  /** Inner leather pocket back-wall containment radius */
  wellWallRadius: number;
  isCorner: boolean;
}

const CORNER_LIP_RADIUS = Math.round(POOL_CORNER_POCKET_RADIUS * 0.92 * 100) / 100; // 25.3
const SIDE_LIP_RADIUS = Math.round(POOL_SIDE_POCKET_RADIUS * 0.92 * 100) / 100; // 22.54

export const POOL_POCKETS: readonly PoolPocketDef[] = [
  {
    index: 0,
    x: POOL_CORNER_POCKET_OFFSET,
    y: POOL_CORNER_POCKET_OFFSET,
    radius: POOL_CORNER_POCKET_RADIUS,
    lipRadius: CORNER_LIP_RADIUS,
    wellWallRadius: 15.5,
    isCorner: true,
  },
  {
    index: 1,
    x: POOL_TABLE_W / 2,
    y: -POOL_SIDE_POCKET_OUTWARD_OFFSET,
    radius: POOL_SIDE_POCKET_RADIUS,
    lipRadius: SIDE_LIP_RADIUS,
    wellWallRadius: 15.0,
    isCorner: false,
  },
  {
    index: 2,
    x: POOL_TABLE_W - POOL_CORNER_POCKET_OFFSET,
    y: POOL_CORNER_POCKET_OFFSET,
    radius: POOL_CORNER_POCKET_RADIUS,
    lipRadius: CORNER_LIP_RADIUS,
    wellWallRadius: 15.5,
    isCorner: true,
  },
  {
    index: 3,
    x: POOL_CORNER_POCKET_OFFSET,
    y: POOL_TABLE_H - POOL_CORNER_POCKET_OFFSET,
    radius: POOL_CORNER_POCKET_RADIUS,
    lipRadius: CORNER_LIP_RADIUS,
    wellWallRadius: 15.5,
    isCorner: true,
  },
  {
    index: 4,
    x: POOL_TABLE_W / 2,
    y: POOL_TABLE_H + POOL_SIDE_POCKET_OUTWARD_OFFSET,
    radius: POOL_SIDE_POCKET_RADIUS,
    lipRadius: SIDE_LIP_RADIUS,
    wellWallRadius: 15.0,
    isCorner: false,
  },
  {
    index: 5,
    x: POOL_TABLE_W - POOL_CORNER_POCKET_OFFSET,
    y: POOL_TABLE_H - POOL_CORNER_POCKET_OFFSET,
    radius: POOL_CORNER_POCKET_RADIUS,
    lipRadius: CORNER_LIP_RADIUS,
    wellWallRadius: 15.5,
    isCorner: true,
  },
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

export interface PoolCushionVisualDef {
  /** Closed polygon vertices [x, y] matching exact flat rail + rounded jaw tangents + angled facings */
  points: readonly [number, number][];
  /** Gradient direction from outer rail edge to inner cushion nose */
  gradFrom: readonly [number, number];
  gradTo: readonly [number, number];
}

export interface PoolPocketThroatPoly {
  pocketIndex: number;
  points: readonly [number, number][];
}

/**
 * Single-source-of-truth rounded rubber cushion knuckles (`POOL_JAW_RADIUS = 6.075`).
 * Every knuckle center sits strictly at `-POOL_JAW_RADIUS` (or `W/H + POOL_JAW_RADIUS`)
 * from the flat rail line so it meets the flat cushion nose with C1 tangency and ZERO felt protrusion.
 */
const JR = POOL_JAW_RADIUS;
const C_END = POOL_CORNER_MOUTH_GAP; // 43.5
const S_HALF = POOL_SIDE_MOUTH_GAP; // 36.45
const MID_X = POOL_TABLE_W / 2; // 460

export const POOL_JAW_POSTS: readonly PoolJawPostDef[] = [
  // Pocket 0 (top-left corner)
  { x: C_END, y: -JR, r: JR, pocketIndex: 0 },
  { x: -JR, y: C_END, r: JR, pocketIndex: 0 },
  // Pocket 1 (top side)
  { x: MID_X - S_HALF, y: -JR, r: JR, pocketIndex: 1 },
  { x: MID_X + S_HALF, y: -JR, r: JR, pocketIndex: 1 },
  // Pocket 2 (top-right corner)
  { x: POOL_TABLE_W - C_END, y: -JR, r: JR, pocketIndex: 2 },
  { x: POOL_TABLE_W + JR, y: C_END, r: JR, pocketIndex: 2 },
  // Pocket 3 (bottom-left corner)
  { x: C_END, y: POOL_TABLE_H + JR, r: JR, pocketIndex: 3 },
  { x: -JR, y: POOL_TABLE_H - C_END, r: JR, pocketIndex: 3 },
  // Pocket 4 (bottom side)
  { x: MID_X - S_HALF, y: POOL_TABLE_H + JR, r: JR, pocketIndex: 4 },
  { x: MID_X + S_HALF, y: POOL_TABLE_H + JR, r: JR, pocketIndex: 4 },
  // Pocket 5 (bottom-right corner)
  { x: POOL_TABLE_W - C_END, y: POOL_TABLE_H + JR, r: JR, pocketIndex: 5 },
  { x: POOL_TABLE_W + JR, y: POOL_TABLE_H - C_END, r: JR, pocketIndex: 5 },
];

// Exact tangent angled pocket facings:
// - Corner pockets: 140° interior (40° flare off the rail line into the pocket throat)
// - Side pockets: 106° interior (74° flare off the long rail into the middle pocket throat)
const CORNER_FLARE_RAD = (40 * Math.PI) / 180;
const C_COS = Math.cos(CORNER_FLARE_RAD); // 0.7660
const C_SIN = Math.sin(CORNER_FLARE_RAD); // 0.6428
const C_LEN = 24;

const SIDE_FLARE_RAD = (74 * Math.PI) / 180;
const S_COS = Math.cos(SIDE_FLARE_RAD); // 0.2756
const S_SIN = Math.sin(SIDE_FLARE_RAD); // 0.9613
const S_LEN = 22;

function makeTangentFacing(
  jx: number,
  jy: number,
  nx: number,
  ny: number,
  dx: number,
  dy: number,
  len: number,
  pocketIndex: number,
): PoolPocketFacingDef {
  const ax = jx + nx * JR;
  const ay = jy + ny * JR;
  return {
    ax,
    ay,
    bx: ax + dx * len,
    by: ay + dy * len,
    pocketIndex,
  };
}

export const POOL_POCKET_FACINGS: readonly PoolPocketFacingDef[] = [
  // Pocket 0 (top-left corner, 140°)
  makeTangentFacing(C_END, -JR, -C_SIN, C_COS, -C_COS, -C_SIN, C_LEN, 0),
  makeTangentFacing(-JR, C_END, C_COS, -C_SIN, -C_SIN, -C_COS, C_LEN, 0),
  // Pocket 1 (top side, 106°)
  makeTangentFacing(MID_X - S_HALF, -JR, S_SIN, S_COS, S_COS, -S_SIN, S_LEN, 1),
  makeTangentFacing(MID_X + S_HALF, -JR, -S_SIN, S_COS, -S_COS, -S_SIN, S_LEN, 1),
  // Pocket 2 (top-right corner, 140°)
  makeTangentFacing(POOL_TABLE_W - C_END, -JR, C_SIN, C_COS, C_COS, -C_SIN, C_LEN, 2),
  makeTangentFacing(POOL_TABLE_W + JR, C_END, -C_COS, -C_SIN, C_SIN, -C_COS, C_LEN, 2),
  // Pocket 3 (bottom-left corner, 140°)
  makeTangentFacing(C_END, POOL_TABLE_H + JR, -C_SIN, -C_COS, -C_COS, C_SIN, C_LEN, 3),
  makeTangentFacing(-JR, POOL_TABLE_H - C_END, C_COS, C_SIN, -C_SIN, C_COS, C_LEN, 3),
  // Pocket 4 (bottom side, 106°)
  makeTangentFacing(MID_X - S_HALF, POOL_TABLE_H + JR, S_SIN, -S_COS, S_COS, S_SIN, S_LEN, 4),
  makeTangentFacing(MID_X + S_HALF, POOL_TABLE_H + JR, -S_SIN, -S_COS, -S_COS, S_SIN, S_LEN, 4),
  // Pocket 5 (bottom-right corner, 140°)
  makeTangentFacing(POOL_TABLE_W - C_END, POOL_TABLE_H + JR, C_SIN, -C_COS, C_COS, C_SIN, C_LEN, 5),
  makeTangentFacing(POOL_TABLE_W + JR, POOL_TABLE_H - C_END, -C_COS, C_SIN, C_SIN, C_COS, C_LEN, 5),
];

/** Sample smooth circular arc points along a rounded cushion jaw knuckle from angle a0 to a1 */
function sampleJawArc(
  jx: number,
  jy: number,
  a0: number,
  a1: number,
  steps = 6,
): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= steps; i += 1) {
    const a = a0 + ((a1 - a0) * i) / steps;
    pts.push([jx + Math.cos(a) * JR, jy + Math.sin(a) * JR]);
  }
  return pts;
}

/** Intersect a facing ray (ax,ay)->(bx,by) with horizontal line y = yTarget or vertical line x = xTarget */
function intersectFacingWithY(f: PoolPocketFacingDef, yTarget: number): [number, number] {
  const dy = f.by - f.ay;
  const t = Math.abs(dy) > 1e-5 ? (yTarget - f.ay) / dy : 1;
  return [f.ax + (f.bx - f.ax) * t, yTarget];
}

function intersectFacingWithX(f: PoolPocketFacingDef, xTarget: number): [number, number] {
  const dx = f.bx - f.ax;
  const t = Math.abs(dx) > 1e-5 ? (xTarget - f.ax) / dx : 1;
  return [xTarget, f.ay + (f.by - f.ay) * t];
}

/**
 * Exact visual cushion rail polygons derived directly from `POOL_JAW_POSTS` and `POOL_POCKET_FACINGS`
 * so the rendered rubber cushions, rounded knuckles, and angled pocket facings match physics 1:1.
 */
const CD = POOL_CUSHION_DEPTH;
export const POOL_CUSHION_VISUALS: readonly PoolCushionVisualDef[] = [
  // 0: Top-left long cushion (between pocket 0 top facing [0] and pocket 1 left facing [2])
  {
    points: [
      intersectFacingWithY(POOL_POCKET_FACINGS[0], -CD),
      intersectFacingWithY(POOL_POCKET_FACINGS[2], -CD),
      ...sampleJawArc(MID_X - S_HALF, -JR, Math.atan2(S_COS, S_SIN), Math.PI / 2),
      ...sampleJawArc(C_END, -JR, Math.PI / 2, Math.atan2(C_COS, -C_SIN)),
    ],
    gradFrom: [0, -CD],
    gradTo: [0, 0],
  },
  // 1: Top-right long cushion (between pocket 1 right facing [3] and pocket 2 top facing [4])
  {
    points: [
      intersectFacingWithY(POOL_POCKET_FACINGS[3], -CD),
      intersectFacingWithY(POOL_POCKET_FACINGS[4], -CD),
      ...sampleJawArc(POOL_TABLE_W - C_END, -JR, Math.atan2(C_COS, C_SIN), Math.PI / 2),
      ...sampleJawArc(MID_X + S_HALF, -JR, Math.PI / 2, Math.atan2(S_COS, -S_SIN)),
    ],
    gradFrom: [0, -CD],
    gradTo: [0, 0],
  },
  // 2: Bottom-left long cushion (between pocket 3 bottom facing [6] and pocket 4 left facing [8])
  {
    points: [
      intersectFacingWithY(POOL_POCKET_FACINGS[6], POOL_TABLE_H + CD),
      ...sampleJawArc(C_END, POOL_TABLE_H + JR, Math.atan2(-C_COS, -C_SIN), -Math.PI / 2),
      ...sampleJawArc(MID_X - S_HALF, POOL_TABLE_H + JR, -Math.PI / 2, Math.atan2(-S_COS, S_SIN)),
      intersectFacingWithY(POOL_POCKET_FACINGS[8], POOL_TABLE_H + CD),
    ],
    gradFrom: [0, POOL_TABLE_H + CD],
    gradTo: [0, POOL_TABLE_H],
  },
  // 3: Bottom-right long cushion (between pocket 4 right facing [9] and pocket 5 bottom facing [10])
  {
    points: [
      intersectFacingWithY(POOL_POCKET_FACINGS[9], POOL_TABLE_H + CD),
      ...sampleJawArc(MID_X + S_HALF, POOL_TABLE_H + JR, Math.atan2(-S_COS, -S_SIN), -Math.PI / 2),
      ...sampleJawArc(POOL_TABLE_W - C_END, POOL_TABLE_H + JR, -Math.PI / 2, Math.atan2(-C_COS, C_SIN)),
      intersectFacingWithY(POOL_POCKET_FACINGS[10], POOL_TABLE_H + CD),
    ],
    gradFrom: [0, POOL_TABLE_H + CD],
    gradTo: [0, POOL_TABLE_H],
  },
  // 4: Left short cushion (between pocket 0 left facing [1] and pocket 3 left facing [7])
  {
    points: [
      intersectFacingWithX(POOL_POCKET_FACINGS[1], -CD),
      ...sampleJawArc(-JR, C_END, Math.atan2(-C_SIN, C_COS), 0),
      ...sampleJawArc(-JR, POOL_TABLE_H - C_END, 0, Math.atan2(C_SIN, C_COS)),
      intersectFacingWithX(POOL_POCKET_FACINGS[7], -CD),
    ],
    gradFrom: [-CD, 0],
    gradTo: [0, 0],
  },
  // 5: Right short cushion (between pocket 2 right facing [5] and pocket 5 right facing [11])
  {
    points: [
      intersectFacingWithX(POOL_POCKET_FACINGS[5], POOL_TABLE_W + CD),
      intersectFacingWithX(POOL_POCKET_FACINGS[11], POOL_TABLE_W + CD),
      ...sampleJawArc(POOL_TABLE_W + JR, POOL_TABLE_H - C_END, Math.atan2(C_SIN, -C_COS), Math.PI),
      ...sampleJawArc(POOL_TABLE_W + JR, C_END, -Math.PI, Math.atan2(-C_SIN, -C_COS)),
    ],
    gradFrom: [POOL_TABLE_W + CD, 0],
    gradTo: [POOL_TABLE_W, 0],
  },
];

/**
 * Cloth pocket throat shelf polygons (between each pocket's two angled facings)
 * so the felt cloth extends realistically into all 6 pocket jaws right up to the curved slate drop lip.
 */
export const POOL_POCKET_THROATS: readonly PoolPocketThroatPoly[] = [
  // Pocket 0 (top-left)
  {
    pocketIndex: 0,
    points: [
      [C_END, 0],
      [POOL_POCKET_FACINGS[0].ax, POOL_POCKET_FACINGS[0].ay],
      [POOL_POCKET_FACINGS[0].bx, POOL_POCKET_FACINGS[0].by],
      [POOL_POCKETS[0].x, POOL_POCKETS[0].y],
      [POOL_POCKET_FACINGS[1].bx, POOL_POCKET_FACINGS[1].by],
      [POOL_POCKET_FACINGS[1].ax, POOL_POCKET_FACINGS[1].ay],
      [0, C_END],
      [0, 0],
    ],
  },
  // Pocket 1 (top side)
  {
    pocketIndex: 1,
    points: [
      [MID_X - S_HALF, 0],
      [POOL_POCKET_FACINGS[2].ax, POOL_POCKET_FACINGS[2].ay],
      [POOL_POCKET_FACINGS[2].bx, POOL_POCKET_FACINGS[2].by],
      [POOL_POCKET_FACINGS[3].bx, POOL_POCKET_FACINGS[3].by],
      [POOL_POCKET_FACINGS[3].ax, POOL_POCKET_FACINGS[3].ay],
      [MID_X + S_HALF, 0],
    ],
  },
  // Pocket 2 (top-right)
  {
    pocketIndex: 2,
    points: [
      [POOL_TABLE_W - C_END, 0],
      [POOL_POCKET_FACINGS[4].ax, POOL_POCKET_FACINGS[4].ay],
      [POOL_POCKET_FACINGS[4].bx, POOL_POCKET_FACINGS[4].by],
      [POOL_POCKETS[2].x, POOL_POCKETS[2].y],
      [POOL_POCKET_FACINGS[5].bx, POOL_POCKET_FACINGS[5].by],
      [POOL_POCKET_FACINGS[5].ax, POOL_POCKET_FACINGS[5].ay],
      [POOL_TABLE_W, C_END],
      [POOL_TABLE_W, 0],
    ],
  },
  // Pocket 3 (bottom-left)
  {
    pocketIndex: 3,
    points: [
      [C_END, POOL_TABLE_H],
      [POOL_POCKET_FACINGS[6].ax, POOL_POCKET_FACINGS[6].ay],
      [POOL_POCKET_FACINGS[6].bx, POOL_POCKET_FACINGS[6].by],
      [POOL_POCKETS[3].x, POOL_POCKETS[3].y],
      [POOL_POCKET_FACINGS[7].bx, POOL_POCKET_FACINGS[7].by],
      [POOL_POCKET_FACINGS[7].ax, POOL_POCKET_FACINGS[7].ay],
      [0, POOL_TABLE_H - C_END],
      [0, POOL_TABLE_H],
    ],
  },
  // Pocket 4 (bottom side)
  {
    pocketIndex: 4,
    points: [
      [MID_X - S_HALF, POOL_TABLE_H],
      [POOL_POCKET_FACINGS[8].ax, POOL_POCKET_FACINGS[8].ay],
      [POOL_POCKET_FACINGS[8].bx, POOL_POCKET_FACINGS[8].by],
      [POOL_POCKET_FACINGS[9].bx, POOL_POCKET_FACINGS[9].by],
      [POOL_POCKET_FACINGS[9].ax, POOL_POCKET_FACINGS[9].ay],
      [MID_X + S_HALF, POOL_TABLE_H],
    ],
  },
  // Pocket 5 (bottom-right)
  {
    pocketIndex: 5,
    points: [
      [POOL_TABLE_W - C_END, POOL_TABLE_H],
      [POOL_POCKET_FACINGS[10].ax, POOL_POCKET_FACINGS[10].ay],
      [POOL_POCKET_FACINGS[10].bx, POOL_POCKET_FACINGS[10].by],
      [POOL_POCKETS[5].x, POOL_POCKETS[5].y],
      [POOL_POCKET_FACINGS[11].bx, POOL_POCKET_FACINGS[11].by],
      [POOL_POCKET_FACINGS[11].ax, POOL_POCKET_FACINGS[11].ay],
      [POOL_TABLE_W, POOL_TABLE_H - C_END],
      [POOL_TABLE_W, POOL_TABLE_H],
    ],
  },
];

export type PoolPhysicsEvent =
  | { type: 'ball'; ballA: number; ballB: number; speed: number; x: number; y: number }
  | { type: 'cushion'; ballId: number; speed: number; x: number; y: number; nx: number; ny: number }
  | { type: 'jaw'; ballId: number; pocketIndex: number; speed: number; x: number; y: number }
  | {
      type: 'pocket';
      ballId: number;
      pocketIndex: number;
      speed: number;
      x: number;
      y: number;
      grazedJaw: boolean;
    }
  | { type: 'pocket_backwall'; ballId: number; pocketIndex: number; speed: number; x: number; y: number }
  | { type: 'pocket_complete'; ballId: number; pocketIndex: number };

export interface PoolPocketedBallDetail {
  ballId: number;
  pocketIndex: number;
  hitRailAfterCueContact: boolean;
}

export interface PoolShotTelemetry {
  firstHitBallId: number | null;
  cushionContactAfterFirstHit: boolean;
  cushionTouchedBallIds: number[];
  pocketedBallIds: number[];
  /** Detailed per-ball pocket record (pocket index for Call 8-Ball + rail bounce for Bank Shot) */
  pocketedDetails: PoolPocketedBallDetail[];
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

export interface PoolBasis3x3 {
  ux: number; uy: number; uz: number;
  vx: number; vy: number; vz: number;
  nx: number; ny: number; nz: number;
}

export interface PoolQuatScratch {
  qx: number;
  qy: number;
  qz: number;
  qw: number;
}

/**
 * Tactile power bar response curve:
 * - Landscape: linear 0..1 response
 * - Portrait mobile: non-linear low-end precision curve (`ratio^1.38`) so 10%–35% finesse shots
 *   have generous thumb travel, while values inside `<= 0.05` cancel cleanly.
 */
export function applyPoolPowerCurve(rawRatio: number, isPortrait: boolean): number {
  const r = clamp(rawRatio, 0, 1);
  if (r <= POOL_POWER_CANCEL_THRESHOLD) return r;
  if (!isPortrait) return r;
  // Map [0.05..1] smoothly through power 1.38 while keeping endpoints exact
  const norm = (r - POOL_POWER_CANCEL_THRESHOLD) / (1 - POOL_POWER_CANCEL_THRESHOLD);
  return POOL_POWER_CANCEL_THRESHOLD + Math.pow(norm, 1.38) * (1 - POOL_POWER_CANCEL_THRESHOLD);
}

/**
 * Zero-GC snapshot of every ball's previous physics step position, drop depth, and quaternion.
 * Call right before advancing each fixed `POOL_FIXED_DT` step to enable silky sub-frame interpolation.
 */
export function capturePoolBallPreviousState(balls: readonly PoolBall[]): void {
  for (let i = 0; i < balls.length; i += 1) {
    const b = balls[i];
    b.prevX = b.x;
    b.prevY = b.y;
    b.prevDropZ = b.pocketDropZ ?? b.sinkProgress ?? 0;
    b.prevQx = b.qx;
    b.prevQy = b.qy;
    b.prevQz = b.qz;
    b.prevQw = b.qw;
  }
}

/**
 * Shortest-arc spherical linear interpolation (slerp) between two unit quaternions,
 * written directly into pre-allocated scratch object `out` (ZERO GC allocations inside rAF).
 */
export function slerpBallQuaternionInto(
  out: PoolQuatScratch,
  ax: number,
  ay: number,
  az: number,
  aw: number,
  bx: number,
  by: number,
  bz: number,
  bw: number,
  alpha: number,
): void {
  const t = clamp(alpha, 0, 1);
  let dot = ax * bx + ay * by + az * bz + aw * bw;
  let tx = bx;
  let ty = by;
  let tz = bz;
  let tw = bw;
  if (dot < 0) {
    dot = -dot;
    tx = -tx;
    ty = -ty;
    tz = -tz;
    tw = -tw;
  }

  let s0: number;
  let s1: number;
  if (dot > 0.9995) {
    s0 = 1 - t;
    s1 = t;
  } else {
    const theta = Math.acos(clamp(dot, -1, 1));
    const sinTheta = Math.sin(theta);
    const invSin = sinTheta > 1e-6 ? 1 / sinTheta : 1;
    s0 = Math.sin((1 - t) * theta) * invSin;
    s1 = Math.sin(t * theta) * invSin;
  }

  const rx = s0 * ax + s1 * tx;
  const ry = s0 * ay + s1 * ty;
  const rz = s0 * az + s1 * tz;
  const rw = s0 * aw + s1 * tw;
  const invLen = 1 / (Math.hypot(rx, ry, rz, rw) || 1);
  out.qx = rx * invLen;
  out.qy = ry * invLen;
  out.qz = rz * invLen;
  out.qw = rw * invLen;
}

/**
 * Zero-GC variant of `quatToBasis3x3` that writes directly into a reusable scratch object.
 */
export function quatToBasis3x3Into(
  out: PoolBasis3x3,
  qx: number,
  qy: number,
  qz: number,
  qw: number,
): void {
  const xx = qx * qx;
  const yy = qy * qy;
  const zz = qz * qz;
  const xy = qx * qy;
  const xz = qx * qz;
  const yz = qy * qz;
  const wx = qw * qx;
  const wy = qw * qy;
  const wz = qw * qz;

  out.ux = 1 - 2 * (yy + zz);
  out.uy = 2 * (xy + wz);
  out.uz = 2 * (xz - wy);
  out.vx = 2 * (xy - wz);
  out.vy = 1 - 2 * (xx + zz);
  out.vz = 2 * (yz + wx);
  out.nx = 2 * (xz + wy);
  out.ny = 2 * (yz - wx);
  out.nz = 1 - 2 * (xx + yy);
}

/**
 * Extracts the 3 orthonormal columns (u = local X, v = local Y stripe pole, n = local Z number pole)
 * of the 3x3 rotation matrix corresponding to unit quaternion `(qx, qy, qz, qw)`.
 */
export function quatToBasis3x3(qx: number, qy: number, qz: number, qw: number): PoolBasis3x3 {
  const out: PoolBasis3x3 = {
    ux: 1, uy: 0, uz: 0,
    vx: 0, vy: 1, vz: 0,
    nx: 0, ny: 0, nz: 1,
  };
  quatToBasis3x3Into(out, qx, qy, qz, qw);
  return out;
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
    pocketedDetails: [],
  };
}

/**
 * Generates an official 8-Ball legal triangle rack with realistic hand-racked micro-imperfections:
 * - Non-8-ball IDs are shuffled deterministically from `seed` while keeping the **8-Ball** dead center
 *   of row 3 (index 4) and one Solid (1..7) + one Stripe (9..15) in the two back corners (indices 10 & 14).
 * - Each object ball gets a subtle `0.15px–0.55px` micro-offset with exact non-overlap separation so
 *   every break scatters organically instead of mirroring a rigid mathematical grid.
 * - Cue ball spawns slightly off the dead-center longitudinal axis behind the head string (~12% of table width).
 */
export function createLegalRackBalls(seed?: number): PoolBallSnapshot[] {
  const resolvedSeed =
    seed !== undefined
      ? seed >>> 0
      : ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) || 1;
  const rng = createSeededRng(resolvedSeed);

  const solids = [1, 2, 3, 4, 5, 6, 7];
  const stripes = [9, 10, 11, 12, 13, 14, 15];
  const shuffle = (arr: number[]) => {
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
  };
  shuffle(solids);
  shuffle(stripes);

  const cornerSolid = solids.pop()!;
  const cornerStripe = stripes.pop()!;
  const swapBackCorners = rng() < 0.5;
  const remaining = [...solids, ...stripes];
  shuffle(remaining);

  const rackIds: number[] = new Array(15);
  rackIds[4] = 8; // center of row 3 MUST be 8-ball
  rackIds[10] = swapBackCorners ? cornerStripe : cornerSolid; // back-left corner
  rackIds[14] = swapBackCorners ? cornerSolid : cornerStripe; // back-right corner

  let remIdx = 0;
  for (let slot = 0; slot < 15; slot += 1) {
    if (slot === 4 || slot === 10 || slot === 14) continue;
    rackIds[slot] = remaining[remIdx];
    remIdx += 1;
  }

  // Realistic off-center cue ball spawn behind the head string (~12% of table short width ≈ 55px)
  const sideSign = rng() < 0.5 ? -1 : 1;
  const baseOffsetY = POOL_TABLE_H * POOL_CUE_BREAK_OFFSET_RATIO; // 55.2px
  const cueOffsetY = sideSign * (baseOffsetY + (rng() - 0.5) * 10);
  const cueX = clamp(POOL_HEAD_STRING_X - 18, POOL_BALL_RADIUS + 8, POOL_HEAD_STRING_X - POOL_BALL_RADIUS);
  const cueY = clamp(POOL_FOOT_SPOT_Y + cueOffsetY, POOL_BALL_RADIUS + 18, POOL_TABLE_H - POOL_BALL_RADIUS - 18);

  const balls: PoolBallSnapshot[] = [
    {
      id: 0,
      x: Math.round(cueX * 100) / 100,
      y: Math.round(cueY * 100) / 100,
      pocketed: false,
    },
  ];

  // Nominal spacing leaves room for natural 0.15px–0.55px micro-gaps without initial overlap
  const nominalSpacing = POOL_BALL_RADIUS * 2 + 0.56;
  const dx = nominalSpacing * Math.cos(Math.PI / 6);
  const rackCoords: { id: number; x: number; y: number }[] = [];
  let idx = 0;

  for (let row = 0; row < 5; row += 1) {
    const colCount = row + 1;
    const baseX = POOL_FOOT_SPOT_X + row * dx;
    const startY = POOL_FOOT_SPOT_Y - ((colCount - 1) * nominalSpacing) / 2;
    for (let col = 0; col < colCount; col += 1) {
      const id = rackIds[idx];
      idx += 1;
      const baseY = startY + col * nominalSpacing;
      // Keep apex close to foot spot while giving every ball a real 0.15px–0.55px imperfection
      const mag =
        POOL_RACK_MICRO_GAP_MIN + rng() * (POOL_RACK_MICRO_GAP_MAX - POOL_RACK_MICRO_GAP_MIN);
      const ang = rng() * Math.PI * 2;
      rackCoords.push({
        id,
        x: baseX + Math.cos(ang) * mag,
        y: baseY + Math.sin(ang) * mag,
      });
    }
  }

  // Exact non-overlap pass ensuring every adjacent pair has >= 0.15px micro-clearance
  const minRackCenterDist = POOL_BALL_RADIUS * 2 + POOL_RACK_MICRO_GAP_MIN;
  const minRackCenterDistSq = minRackCenterDist * minRackCenterDist;
  for (let pass = 0; pass < 4; pass += 1) {
    for (let i = 0; i < rackCoords.length; i += 1) {
      for (let j = i + 1; j < rackCoords.length; j += 1) {
        const a = rackCoords[i];
        const b = rackCoords[j];
        const rx = b.x - a.x;
        const ry = b.y - a.y;
        const dSq = rx * rx + ry * ry;
        if (dSq < minRackCenterDistSq && dSq > 1e-8) {
          const d = Math.sqrt(dSq);
          const push = (minRackCenterDist - d) * 0.51;
          const nx = rx / d;
          const ny = ry / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }

  for (let i = 0; i < rackCoords.length; i += 1) {
    balls.push({
      id: rackCoords[i].id,
      x: Math.round(rackCoords[i].x * 100) / 100,
      y: Math.round(rackCoords[i].y * 100) / 100,
      pocketed: false,
    });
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
      prevX: b.x,
      prevY: b.y,
      prevDropZ: b.pocketed ? 1 : 0,
      prevQx: q.qx,
      prevQy: q.qy,
      prevQz: q.qz,
      prevQw: q.qw,
      hitRailSinceCueHit: false,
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

  for (let i = 0; i < balls.length; i += 1) {
    balls[i].hitRailSinceCueHit = false;
  }

  cue.pocketed = false;
  cue.pocketing = false;
  cue.pocketIndex = undefined;
  cue.sinkProgress = 0;
  cue.pocketDropTime = 0;
  cue.pocketHitBackWall = false;
  cue.jawGrazeTimer = 0;
  cue.x = shot.cueX;
  cue.y = shot.cueY;
  cue.prevX = shot.cueX;
  cue.prevY = shot.cueY;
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
  substepsOverride?: number,
  breakDispersion?: PoolBreakDispersionState,
): boolean {
  const dt = Math.min(Math.max(rawDt, 0), POOL_MAX_FRAME_DT);
  if (dt <= 0) return arePoolBallsMoving(balls);

  const substeps =
    substepsOverride ?? (dt <= POOL_FIXED_DT * 1.15 ? POOL_FIXED_SUBSTEPS : POOL_SUBSTEPS);
  const subDt = dt / substeps;
  const minDist = POOL_BALL_RADIUS * 2;
  const minDistSq = minDist * minDist;

  // 0. Advance physical slate-lip vertical free-fall drop (`pocketing` state: ~220-320ms ballistic drop)
  for (let i = 0; i < balls.length; i += 1) {
    const b = balls[i];
    if (!b.pocketing) continue;
    const pocket = b.pocketIndex !== undefined ? POOL_POCKETS[b.pocketIndex] : undefined;
    b.pocketDropTime = (b.pocketDropTime ?? 0) + dt;

    // Rapid tournament ballistic gravity (completes in ~220-300ms, never floaty)
    const vz = (b.pocketDropVz ?? 0.85) + 20.5 * dt;
    const z = clamp((b.pocketDropZ ?? 0) + vz * dt, 0, 1);
    b.pocketDropVz = vz;
    b.pocketDropZ = z;
    b.sinkProgress = z;

    // Preserve incoming horizontal velocity while gently accelerating inward off the curved slate lip
    let pvx = b.pocketVelX ?? 0;
    let pvy = b.pocketVelY ?? 0;
    if (pocket) {
      const preDx = b.x - pocket.x;
      const preDy = b.y - pocket.y;
      const preDist = Math.hypot(preDx, preDy);
      if (z < 0.36 && preDist > 1) {
        const lipAccel = 145 * (1 - z / 0.36);
        pvx -= (preDx / preDist) * lipAccel * dt;
        pvy -= (preDy / preDist) * lipAccel * dt;
      }
    }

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
        const vn = pvx * nx + pvy * ny;
        // Only collide & clamp when traveling OUTWARD into the curved back leather wall (zero front-lip snap!)
        if (vn > 0) {
          b.x = pocket.x + nx * maxDist;
          b.y = pocket.y + ny * maxDist;
          if (!b.pocketHitBackWall && vn > 24) {
            b.pocketHitBackWall = true;
            eventsOut?.push({
              type: 'pocket_backwall',
              ballId: b.id,
              pocketIndex: pocket.index,
              speed: vn,
              x: pocket.x,
              y: pocket.y,
            });
          }
          // Heavy padded leather back wall kills horizontal speed (restitution 0.18 + strong leather damping)
          pvx -= (1 + POOL_BACK_WALL_RESTITUTION) * vn * nx;
          pvy -= (1 + POOL_BACK_WALL_RESTITUTION) * vn * ny;
          pvx *= 0.52;
          pvy *= 0.52;
        }
      }
    }

    // Gentle air/leather cavity drag
    const dropDrag = Math.exp(-dt * 2.4);
    b.pocketVelX = pvx * dropDrag;
    b.pocketVelY = pvy * dropDrag;

    // Continuous 3D quaternion rolling & natural forward tumble as the resin sphere drops
    const tumbleBoost = 1.1 + z * 0.55;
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

  for (let step = 0; step < substeps; step += 1) {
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
            const u = clamp(spd / 85, 0, 1);
            const smoothTaper = 0.38 + 0.62 * (u * u * (3 - 2 * u));
            const nextSpd = Math.max(0, spd - POOL_ROLL_DECEL * smoothTaper * remDt);
            const ratio = nextSpd / spd;
            b.vx *= ratio;
            b.vy *= ratio;
            b.wy = b.vx / POOL_BALL_RADIUS;
            b.wx = -b.vy / POOL_BALL_RADIUS;
          }
        }
      } else {
        // PHASE 2: NATURAL PURE ROLLING WITH SILKY C1 SMOOTHSTEP COAST-TO-STOP CURVE
        b.slideFactor = 0;
        const speed = Math.hypot(b.vx, b.vy);
        if (speed > POOL_STOP_EPSILON) {
          // C1 smoothstep deceleration taper below 85 px/s eliminates any snap-to-zero freeze
          const u = clamp((speed - POOL_STOP_EPSILON) / (85 - POOL_STOP_EPSILON), 0, 1);
          const smoothTaper = 0.34 + 0.66 * (u * u * (3 - 2 * u));
          const nextSpeed = Math.max(0, speed - POOL_ROLL_DECEL * smoothTaper * subDt);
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

      // Decay recent jaw-graze flag cleanly
      if (b.jawGrazeTimer && b.jawGrazeTimer > 0) {
        b.jawGrazeTimer = Math.max(0, b.jawGrazeTimer - subDt);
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
        if (dist <= pocket.lipRadius) {
          const entrySpeed = Math.hypot(b.vx, b.vy);
          const safeDist = Math.max(1, dist);
          const grazedJaw = (b.jawGrazeTimer ?? 0) > 0;

          b.pocketing = true;
          b.pocketed = true;
          b.pocketIndex = pocket.index;
          b.sinkProgress = 0;
          b.pocketDropTime = 0;
          b.pocketDropZ = 0;
          b.pocketHitBackWall = false;
          b.jawGrazeTimer = 0;
          // Rapid tournament drop (~225ms fast shots, ~285ms slow lip hangers)
          b.pocketDropVz = clamp(0.65 + (entrySpeed / 1050) * 1.45, 0.65, 2.1);
          // Preserve real linear entry trajectory inside the pocket well
          const velCarry = clamp(0.62 + (entrySpeed / 1400) * 0.22, 0.62, 0.84);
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
            telemetry.pocketedDetails.push({
              ballId: b.id,
              pocketIndex: pocket.index,
              hitRailAfterCueContact: Boolean(b.hitRailSinceCueHit),
            });
          }
          eventsOut?.push({
            type: 'pocket',
            ballId: b.id,
            pocketIndex: pocket.index,
            speed: entrySpeed,
            x: pocket.x,
            y: pocket.y,
            grazedJaw,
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

      // Rounded rubber pocket jaw knuckles & angled pocket facings (140° corners, 106° sides)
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
            b.vx -= (1 + POOL_JAW_RESTITUTION) * vn * nx;
            b.vy -= (1 + POOL_JAW_RESTITUTION) * vn * ny;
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
            b.vx -= (1 + POOL_JAW_RESTITUTION) * vn * nx;
            b.vy -= (1 + POOL_JAW_RESTITUTION) * vn * ny;
            if (impact > hitJawSpeed) {
              hitJawSpeed = impact;
              hitJawPocket = seg.pocketIndex;
              hitJawX = cx;
              hitJawY = cy;
            }
          }
        }
      }

      // Outer safety bounds sit well behind all 6 pocket throats so deep pocket shots never bounce off phantom walls
      if (b.x < -28) {
        b.x = -28;
        b.vx = Math.abs(b.vx) * 0.4;
      } else if (b.x > POOL_TABLE_W + 28) {
        b.x = POOL_TABLE_W + 28;
        b.vx = -Math.abs(b.vx) * 0.4;
      }
      if (b.y < -28) {
        b.y = -28;
        b.vy = Math.abs(b.vy) * 0.4;
      } else if (b.y > POOL_TABLE_H + 28) {
        b.y = POOL_TABLE_H + 28;
        b.vy = -Math.abs(b.vy) * 0.4;
      }

      if (hitJawSpeed > 18 && hitJawPocket >= 0) {
        b.jawGrazeTimer = 0.24;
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
            if (b.id !== 0) {
              b.hitRailSinceCueHit = true;
            }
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
        let impNx = nx;
        let impNy = ny;
        let impulseScale = 1;

        // Seeded break cluster dispersion (±0.75° contact-normal perturbation on high-energy break hits)
        if (breakDispersion?.isBreakShot && impactSpeed > POOL_BREAK_HIGH_SPEED_THRESHOLD) {
          const seq = breakDispersion.collisionSeq;
          breakDispersion.collisionSeq += 1;
          const u = hashBreakUint32(breakDispersion.seed, a.id, b.id, seq) * 2 - 1;
          const v = hashBreakUint32(breakDispersion.seed ^ 0x51f15e5, a.id, b.id, seq) * 2 - 1;
          const deltaAngle = u * POOL_BREAK_PERTURB_MAX_RAD;
          const c = Math.cos(deltaAngle);
          const s = Math.sin(deltaAngle);
          impNx = nx * c - ny * s;
          impNy = nx * s + ny * c;
          impulseScale = 1 + v * 0.008;
        }

        const impulse = (1 + POOL_BALL_RESTITUTION) * impactSpeed * 0.5 * impulseScale;
        a.vx -= impulse * impNx;
        a.vy -= impulse * impNy;
        b.vx += impulse * impNx;
        b.vy += impulse * impNy;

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
    for (let i = 0; i < POOL_POCKETS.length; i += 1) {
      const pocket = POOL_POCKETS[i];
      const pdx = x - pocket.x;
      const pdy = y - pocket.y;
      const pClear = pocket.radius + POOL_BALL_RADIUS * 0.45;
      if (pdx * pdx + pdy * pdy < pClear * pClear) return false;
    }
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
 * Checks whether placing the cue ball at `(x, y)` is strictly legal:
 * inside playable felt margins (and behind head string when required), clear of all 6 pockets,
 * and non-overlapping with every active object ball (`>= 2 * R + 1.5px` clearance).
 */
export function isCueBallPlacementValid(
  balls: readonly { id: number; x: number; y: number; pocketed: boolean }[],
  x: number,
  y: number,
  behindHeadString: boolean,
): boolean {
  const minX = POOL_BALL_RADIUS + 1.5;
  const maxX = behindHeadString
    ? POOL_HEAD_STRING_X - POOL_BALL_RADIUS
    : POOL_TABLE_W - POOL_BALL_RADIUS - 1.5;
  const minY = POOL_BALL_RADIUS + 1.5;
  const maxY = POOL_TABLE_H - POOL_BALL_RADIUS - 1.5;

  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  if (x < minX || x > maxX || y < minY || y > maxY) return false;

  for (let i = 0; i < POOL_POCKETS.length; i += 1) {
    const pocket = POOL_POCKETS[i];
    const pdx = x - pocket.x;
    const pdy = y - pocket.y;
    const pClear = pocket.radius + POOL_BALL_RADIUS * 0.45;
    if (pdx * pdx + pdy * pdy < pClear * pClear) return false;
  }

  const minClear = POOL_BALL_RADIUS * 2 + 1.5;
  const minClearSq = minClear * minClear;
  for (let i = 0; i < balls.length; i += 1) {
    const b = balls[i];
    if (b.id === 0 || b.pocketed) continue;
    const dx = x - b.x;
    const dy = y - b.y;
    if (dx * dx + dy * dy < minClearSq) return false;
  }
  return true;
}

/**
 * Official 8-Ball re-spot helper (used when the 8-ball is pocketed on the break shot):
 * Places `ballId` on the foot spot `(POOL_FOOT_SPOT_X, POOL_FOOT_SPOT_Y)`, nudging
 * cleanly along the center line toward the foot rail (then toward head / spiral fallback)
 * if occupied so there is zero ball or cushion overlap.
 */
export function respotPoolBall(
  balls: readonly PoolBallSnapshot[],
  ballId = 8,
): PoolBallSnapshot[] {
  const nextBalls = balls.map((b) => ({ ...b }));
  const target = nextBalls.find((b) => b.id === ballId);
  if (!target) return nextBalls;

  const minX = POOL_BALL_RADIUS + 1.5;
  const maxX = POOL_TABLE_W - POOL_BALL_RADIUS - 1.5;
  const minY = POOL_BALL_RADIUS + 1.5;
  const maxY = POOL_TABLE_H - POOL_BALL_RADIUS - 1.5;
  const minClear = POOL_BALL_RADIUS * 2 + 1.5;
  const minClearSq = minClear * minClear;

  const isSpotClear = (cx: number, cy: number): boolean => {
    if (cx < minX || cx > maxX || cy < minY || cy > maxY) return false;
    for (let i = 0; i < nextBalls.length; i += 1) {
      const b = nextBalls[i];
      if (b.id === ballId || b.pocketed) continue;
      const dx = cx - b.x;
      const dy = cy - b.y;
      if (dx * dx + dy * dy < minClearSq) return false;
    }
    return true;
  };

  let chosenX = POOL_FOOT_SPOT_X;
  let chosenY = POOL_FOOT_SPOT_Y;
  let found = isSpotClear(chosenX, chosenY);

  // 1. Nudge along center line toward the foot rail (+x) per official WPA/BCA spotting
  if (!found) {
    for (let x = POOL_FOOT_SPOT_X + 2; x <= maxX; x += 2) {
      if (isSpotClear(x, POOL_FOOT_SPOT_Y)) {
        chosenX = x;
        chosenY = POOL_FOOT_SPOT_Y;
        found = true;
        break;
      }
    }
  }

  // 2. Fallback: nudge along center line toward head rail (-x)
  if (!found) {
    for (let x = POOL_FOOT_SPOT_X - 2; x >= minX; x -= 2) {
      if (isSpotClear(x, POOL_FOOT_SPOT_Y)) {
        chosenX = x;
        chosenY = POOL_FOOT_SPOT_Y;
        found = true;
        break;
      }
    }
  }

  // 3. Last-resort spiral outward search around foot spot
  if (!found) {
    for (let r = 8; r <= 240 && !found; r += 8) {
      for (let a = 0; a < 24; a += 1) {
        const theta = (a / 24) * Math.PI * 2;
        const cx = POOL_FOOT_SPOT_X + Math.cos(theta) * r;
        const cy = POOL_FOOT_SPOT_Y + Math.sin(theta) * r;
        if (isSpotClear(cx, cy)) {
          chosenX = cx;
          chosenY = cy;
          found = true;
          break;
        }
      }
    }
  }

  target.pocketed = false;
  target.x = Math.round(chosenX * 100) / 100;
  target.y = Math.round(chosenY * 100) / 100;
  return nextBalls;
}

/**
 * Deterministically runs a full shot to rest at fixed 120Hz timestep (`POOL_FIXED_DT = 1 / 120`).
 * Useful for unit testing, rules verification, and AI planning.
 */
export function simulateShotToRest(
  initialSnapshots: PoolBallSnapshot[],
  shot: PoolShotEvent,
  maxFrames = 1800,
): { balls: PoolBallSnapshot[]; telemetry: PoolShotTelemetry; frames: number } {
  const balls = hydratePoolBalls(initialSnapshots);
  applyShotToBalls(balls, shot);
  const telemetry = createEmptyShotTelemetry();
  const breakDispersion = createBreakDispersionState(
    Boolean(shot.isBreakShot),
    shot.breakSeed ?? ((shot.timestamp ^ (shot.shotId * 2654435761)) >>> 0),
  );
  let frames = 0;

  while (frames < maxFrames) {
    frames += 1;
    const moving = stepPoolSimulation(
      balls,
      POOL_FIXED_DT,
      telemetry,
      undefined,
      undefined,
      breakDispersion,
    );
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
