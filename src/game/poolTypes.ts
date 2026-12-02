import type { RoomSeatIndex } from '../types/duoplay';

export type PoolTableSkin = 'classic' | 'girly' | 'golden';
export type PoolBallGroup = 'solids' | 'stripes';
export type PoolPhase = 'AIMING' | 'BALL_IN_HAND' | 'SHOOTING' | 'GAME_OVER';

export interface PoolBall {
  /** 0 = Cue ball, 1-7 = Solids, 8 = Black 8-Ball, 9-15 = Stripes */
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Residual longitudinal spin (topspin > 0, backspin < 0) */
  spinY: number;
  /** Residual side English (right > 0, left < 0) affecting cushion rebound angles */
  spinX: number;
  /** True 3D unit quaternion orientation on the table (X right, Y down, Z up toward camera) */
  qx: number;
  qy: number;
  qz: number;
  qw: number;
  /** 3D angular velocity in rad/s (wx/wy rolling axes, wz vertical sidespin) */
  wx: number;
  wy: number;
  wz: number;
  /** 0..1 sliding indicator (0 = pure natural rolling, 1 = sliding/slipping on felt) */
  slideFactor: number;
  /** Visual roll accumulator kept for backward compatibility */
  rollAngle: number;
  rollDirX: number;
  rollDirY: number;
  /** True once fully dropped into a pocket (or captured into pocketing drop) */
  pocketed: boolean;
  /** True during the physical slate-edge free-fall drop into the pocket well */
  pocketing?: boolean;
  /** Pocket index 0..5 if pocketing or pocketed */
  pocketIndex?: number;
  /** 0..1 visual drop depth when falling into a pocket well */
  sinkProgress?: number;
  /** Seconds elapsed in current pocket drop */
  pocketDropTime?: number;
  /** Normalized vertical fall depth (0 = slate plane, 1 = pocket bottom) */
  pocketDropZ?: number;
  /** Normalized vertical fall velocity (1/s) driven by gravity */
  pocketDropVz?: number;
  /** Preserved horizontal momentum inside the pocket well (px/s) */
  pocketVelX?: number;
  pocketVelY?: number;
  /** True once the falling ball has slammed the curved back leather pocket wall */
  pocketHitBackWall?: boolean;
  /** Short countdown (s) set when grazing a pocket jaw knuckle right before entry */
  jawGrazeTimer?: number;
}

/** Compact resting ball snapshot persisted in Firestore (NEVER streamed at 60fps). */
export interface PoolBallSnapshot {
  id: number;
  x: number;
  y: number;
  pocketed: boolean;
}

/** Single lightweight shot event broadcast once when a player releases the cue. */
export interface PoolShotEvent {
  shotId: number;
  shooterSeat: RoomSeatIndex;
  angle: number;
  /** Normalized 0..1 shot power */
  power: number;
  /** Normalized -1..1 side English (left/right) */
  spinX: number;
  /** Normalized -1..1 vertical spin (backspin/topspin) */
  spinY: number;
  cueX: number;
  cueY: number;
  timestamp: number;
}

/** Throttled (~150ms) live aim preview so opponent & spectators see cue rotation smoothly. */
export interface PoolAimPreview {
  seat: RoomSeatIndex;
  angle: number;
  power: number;
  cueX?: number;
  cueY?: number;
  updatedAt: number;
}

export type PoolEventKind =
  | 'match_start'
  | 'turn'
  | 'assigned'
  | 'foul'
  | 'scratch'
  | 'eight_win'
  | 'eight_loss';

export type PoolFoulReason =
  | 'scratch'
  | 'no_hit'
  | 'wrong_ball'
  | 'no_rail'
  | 'illegal_break';

export type PoolWinReason =
  | 'eight_pocketed'
  | 'opponent_early_eight'
  | 'opponent_scratch_on_eight';

export interface PoolLastEvent {
  seq: number;
  kind: PoolEventKind;
  actorSeat: RoomSeatIndex;
  group?: PoolBallGroup;
  foulReason?: PoolFoulReason;
}

export interface PoolState {
  matchId: string;
  stateVersion: number;
  phase: PoolPhase;
  guideEnabled: boolean;
  tableSkin: PoolTableSkin;
  /** The 2 active playing seats (e.g. [0, 1]); seats 2 & 3 spectate live if present */
  playerSeats: RoomSeatIndex[];
  playerNames: string[];
  playerIsAi: boolean[];
  turnSeat: RoomSeatIndex;
  /** Map keyed by seat string ("0", "1", ...) -> 'solids' | 'stripes' | null */
  groups: Record<string, PoolBallGroup | null>;
  isBreakShot: boolean;
  ballInHand: boolean;
  ballInHandBehindHeadString: boolean;
  balls: PoolBallSnapshot[];
  /** Ordered object ball IDs pocketed so far (rendered in the right brushed-gold return channel) */
  pocketedOrder: number[];
  aim: PoolAimPreview | null;
  lastShot: PoolShotEvent | null;
  lastEvent: PoolLastEvent | null;
  winnerSeat: RoomSeatIndex | null;
  winReason: PoolWinReason | null;
  shotCount: number;
  updatedAt: number;
}

export interface PoolLaunchOptions {
  guideEnabled: boolean;
  tableSkin: PoolTableSkin;
  /** Optional explicit seat pair when swapping players after a 3-4P room match */
  playerSeats?: [RoomSeatIndex, RoomSeatIndex];
}

export type PoolAction =
  | { type: 'AIM_UPDATE'; aim: PoolAimPreview }
  | { type: 'CUE_PLACE'; x: number; y: number }
  | { type: 'FIRE_SHOT'; shot: PoolShotEvent }
  | { type: 'REMATCH'; options?: Partial<PoolLaunchOptions> };
