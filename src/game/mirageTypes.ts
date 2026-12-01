import type { RoomSeatColor, RoomSeatIndex } from '../types/duoplay';

/** Simplified 2-layer Split-Reality secret tile types */
export type MirageLayerType = 'trap' | 'treasure';
export type MirageTileType = 'empty' | MirageLayerType;
export type MiragePinKind = 'safe' | 'danger';
export type MiragePhase = 'PLAYING' | 'GAME_OVER';
export type MirageXRayVerdict = 'caught_lying' | 'told_truth' | 'scanned';

export type MirageEventKind =
  | 'start'
  | 'move'
  | 'crown'
  | 'trap'
  | 'trap_shielded'
  | 'treasure'
  | 'pin'
  | 'xray_liar'
  | 'xray_truth'
  | 'xray_scan'
  | 'mirage_flip'
  | 'win';

export interface MiragePlayerState {
  seat: RoomSeatIndex;
  name: string;
  color: RoomSeatColor;
  isAi: boolean;
  startTile: number;
  position: number;
  crowns: number;
  truthCoins: number;
  /** 1 = protected against next trap hit */
  shieldTurns: number;
}

export interface MiragePin {
  seat: RoomSeatIndex;
  tileIndex: number;
  kind: MiragePinKind;
  placedAt: number;
}

export interface MirageRevealEvent {
  seq: number;
  tileIndex: number;
  tileType: MirageLayerType;
  actorSeat: RoomSeatIndex;
  timestamp: number;
}

export interface MirageXRayEvent {
  seq: number;
  tileIndex: number;
  tileType: MirageTileType;
  challengerSeat: RoomSeatIndex;
  targetSeat: RoomSeatIndex | null;
  verdict: MirageXRayVerdict;
  timestamp: number;
}

export interface MirageEventNotice {
  seq: number;
  kind: MirageEventKind;
  actorSeat: RoomSeatIndex;
  targetSeat: RoomSeatIndex | null;
  tileIndex: number | null;
  timestamp: number;
}

export interface MirageState {
  matchId: string;
  stateVersion: number;
  phase: MiragePhase;
  round: number;
  /** Swaps player vision (trap <-> treasure) on every 4-round Mirage Flip */
  visionOffset: number;
  mirageFlipSeq: number;
  /** 25-tile 5x5 hidden grid */
  tiles: MirageTileType[];
  crownTile: number;
  players: MiragePlayerState[];
  currentTurnIndex: number;
  /** True when active player is taking a free bonus move (from Treasure or catching a liar via X-Ray) */
  extraMovePending: boolean;
  /** Queued free bonus moves remaining after the current move completes */
  bonusMovesQueued: number;
  /** Prevents double X-Ray spam in a single turn */
  xrayUsedThisTurn: boolean;
  pins: MiragePin[];
  lastReveal: MirageRevealEvent | null;
  lastXRay: MirageXRayEvent | null;
  lastEvent: MirageEventNotice;
  winnerSeat: RoomSeatIndex | null;
  rngSeed: number;
}

export type MirageAction =
  | { type: 'MOVE'; tileIndex: number }
  | { type: 'PIN'; tileIndex: number; kind: MiragePinKind }
  | { type: 'CLEAR_PIN' }
  | { type: 'XRAY'; tileIndex: number }
  | { type: 'REMATCH' };

export interface MirageParticipantInit {
  seat: RoomSeatIndex;
  name: string;
  color: RoomSeatColor;
  isAi: boolean;
}
