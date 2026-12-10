import {
  getKitchenMap,
  getKitchenSpawnForSlot,
  isWalkableTileKind,
  tileKey,
  tileToWorld,
  type KitchenCarryItem,
  type KitchenMapDef,
  type KitchenMapId,
} from './kitchenMap';
import {
  KITCHEN_READY_COUNTDOWN_SEC,
  KITCHEN_SHIFT_DURATION_SEC,
  createInitialKitchenState,
  type KitchenEngineState,
  type KitchenEngineSurface,
  type KitchenMatchPhase,
  type KitchenOrderTicket,
  type KitchenWorkContext,
} from './kitchenEngine';
import type { DishId } from './kitchenRecipes';

export const KITCHEN_WORLD_HEARTBEAT_MS = 220;
export const KITCHEN_WORLD_DISCRETE_DEBOUNCE_MS = 60;
export const KITCHEN_CHEF_MOVE_THROTTLE_MS = 85; // ~11.7 Hz while moving, 0 writes when idle

export type KitchenSharedEventType =
  | 'none'
  | 'order_arrive'
  | 'order_expire'
  | 'serve'
  | 'wrong_dish'
  | 'fire_ignite'
  | 'fire_out'
  | 'final_30s'
  | 'shift_end';

export interface KitchenSharedServeEventPayload {
  dishId: DishId;
  basePoints: number;
  tipBonus: number;
  comboUsed: number;
  points: number;
}

/**
 * Isolated authoritative Kitchen World document stored at:
 * `rooms/{roomCode}/liveSync/kitchenWorld`
 * NEVER written to the root `rooms/{roomCode}` document during gameplay!
 */
export interface KitchenWorldSyncDoc {
  matchId: string;
  /** Authoritative active kitchen layout ID (`riad_kitchen` | `jemaa_night` | `royal_wedding`). */
  mapId?: KitchenMapId;
  /** Epoch ms timestamp when `'playing'` officially starts (after 2.1s 3-2-1-GO! countdown). */
  startedAt: number;
  actingHostId: string;
  playerCount: number;
  matchPhase: KitchenMatchPhase;
  readyCountdownSec: number;
  shiftTimeLeftSec: number;
  score: number;
  comboStreak: number;
  servedCount: number;
  expiredCount: number;
  firesExtinguished: number;
  orders: KitchenOrderTicket[];
  nextOrderSeq: number;
  nextOrderSpawnSec: number;
  nextItemSeq: number;
  /** Sparse map containing only surfaces that have items, plates, dirty plates, wash progress, or fire. */
  surfaces: Record<string, KitchenEngineSurface>;
  chefsHeldItems: Record<string, KitchenCarryItem | null>;
  pendingDirtyReturns: number[];
  lastEventSeq: number;
  lastEventType: KitchenSharedEventType;
  lastEventPayload: KitchenSharedServeEventPayload | null;
  updatedAt: number;
}

/**
 * Per-chef lightweight presence & action intent document stored at:
 * `rooms/{roomCode}/liveSync/kitchenChef_${playerId}`
 * Each player writes ONLY their own document (zero write contention!).
 */
export interface KitchenChefLiveDoc {
  matchId: string;
  playerId: string;
  seat: number;
  x: number;
  z: number;
  rotY: number;
  isMoving: boolean;
  isWorking: KitchenWorkContext;
  facingCol: number;
  facingRow: number;
  interactSeq: number;
  interactTile: { col: number; row: number } | null;
  updatedAt: number;
}

/**
 * Stable canonical player ID derived from room seat index (`0..3`).
 */
export function getKitchenSeatKey(seat: number): string {
  return `seat-${Math.max(0, Math.min(3, Math.trunc(seat)))}`;
}

/**
 * Canonical `liveSync` document ID for a seated chef (`kitchenChef_seat-0` .. `kitchenChef_seat-3`).
 */
export function getKitchenChefDocId(playerId: string): string {
  const safeId = /^seat-[0-3]$/.test(playerId) ? playerId : getKitchenSeatKey(0);
  return `kitchenChef_${safeId}`;
}

/**
 * Generates a unique Kitchen shift match ID.
 */
export function createKitchenMatchId(
  nowMs: number = Date.now(),
  rng: () => number = Math.random,
): string {
  const safeNow = Math.max(1, Math.trunc(nowMs));
  const suffix = Math.floor(Math.max(0, Math.min(0.999999, rng())) * 1_000_000)
    .toString(36)
    .padStart(4, '0');
  return `kitchen-${safeNow}-${suffix}`;
}

/**
 * Determines the Acting Host for the authoritative Kitchen simulation:
 * - Prefers the room host (`seat-0`) whenever active/seated.
 * - Automatically fails over to the lowest-index active seated player if the host disconnects mid-shift!
 */
export function resolveActingKitchenHost(
  seatedPlayerIds: readonly string[],
  roomHostId: string = getKitchenSeatKey(0),
  activePresenceIds?: ReadonlySet<string>,
): string {
  const ordered = Array.from(
    new Set(seatedPlayerIds.filter((id) => /^seat-[0-3]$/.test(id))),
  ).sort();

  if (ordered.length === 0) return roomHostId;

  const isActive = (id: string) => !activePresenceIds || activePresenceIds.size === 0 || activePresenceIds.has(id);

  if (ordered.includes(roomHostId) && isActive(roomHostId)) {
    return roomHostId;
  }

  const activeFallback = ordered.find((id) => isActive(id));
  return activeFallback ?? ordered[0];
}

/**
 * Returns true ONLY when the shift should run online Firestore liveSync (2+ seated players in an online room).
 * Solo practice and 1-player rooms bypass Firestore liveSync completely (ZERO reads/writes!).
 */
export function shouldUseKitchenLiveSync(
  isSoloMode: boolean,
  roomCode: string,
  seatedCount: number,
): boolean {
  if (isSoloMode) return false;
  if (!roomCode || roomCode.trim().length !== 4) return false;
  return seatedCount >= 2;
}

/**
 * Creates a clean initial KitchenChefLiveDoc at the player's safe non-overlapping spawn tile.
 */
export function createInitialKitchenChefDoc(
  matchId: string,
  playerId: string,
  seat: number,
  map: KitchenMapDef,
  totalPlayers: number,
  nowMs: number = Date.now(),
): KitchenChefLiveDoc {
  const spawn = getKitchenSpawnForSlot(map, seat, totalPlayers);
  const worldPos = tileToWorld(spawn.col, spawn.row, map.cols, map.rows, map.tileSize);
  return {
    matchId,
    playerId,
    seat: Math.max(0, Math.min(3, Math.trunc(seat))),
    x: Number(worldPos.x.toFixed(3)),
    z: Number(worldPos.z.toFixed(3)),
    rotY: Number(spawn.yaw.toFixed(3)),
    isMoving: false,
    isWorking: 'none',
    facingCol: -1,
    facingRow: -1,
    interactSeq: 0,
    interactTile: null,
    updatedAt: Math.max(1, Math.trunc(nowMs)),
  };
}

function isSurfaceNonDefault(surf: KitchenEngineSurface): boolean {
  return (
    surf.item !== null ||
    surf.plateCount > 0 ||
    surf.dirtyPlateCount > 0 ||
    surf.washProgress > 0 ||
    surf.burntHeatElapsedSec > 0 ||
    surf.fireIntensity > 0 ||
    surf.fireSpreadTimerSec > 0
  );
}

/**
 * Serializes the authoritative KitchenEngineState into a compact Firestore-safe `KitchenWorldSyncDoc`.
 * Only non-empty / active surfaces are serialized to minimize document size and bandwidth.
 */
export function serializeKitchenWorldToSyncDoc(params: {
  matchId: string;
  mapId?: KitchenMapId;
  startedAt: number;
  actingHostId: string;
  world: KitchenEngineState;
  lastEventSeq: number;
  lastEventType: KitchenSharedEventType;
  lastEventPayload?: KitchenSharedServeEventPayload | null;
  nowMs?: number;
}): KitchenWorldSyncDoc {
  const {
    matchId,
    mapId = 'riad_kitchen',
    startedAt,
    actingHostId,
    world,
    lastEventSeq,
    lastEventType,
    lastEventPayload = null,
    nowMs = Date.now(),
  } = params;

  const compactSurfaces: Record<string, KitchenEngineSurface> = {};
  for (const [key, surf] of Object.entries(world.surfaces)) {
    if (isSurfaceNonDefault(surf)) {
      compactSurfaces[key] = {
        item: surf.item ? { ...surf.item } : null,
        plateCount: surf.plateCount,
        dirtyPlateCount: surf.dirtyPlateCount,
        washProgress: Number(surf.washProgress.toFixed(3)),
        burntHeatElapsedSec: Number(surf.burntHeatElapsedSec.toFixed(3)),
        fireIntensity: Number(surf.fireIntensity.toFixed(3)),
        fireSpreadTimerSec: Number(surf.fireSpreadTimerSec.toFixed(3)),
      };
    }
  }

  const cleanHeld: Record<string, KitchenCarryItem | null> = {};
  for (const [pid, item] of Object.entries(world.chefsHeldItems)) {
    cleanHeld[pid] = item ? { ...item } : null;
  }

  return {
    matchId,
    mapId: getKitchenMap(mapId).id,
    startedAt: Math.max(1, Math.trunc(startedAt)),
    actingHostId,
    playerCount: Math.max(1, Math.min(4, Math.trunc(world.playerCount || 1))),
    matchPhase: world.matchPhase,
    readyCountdownSec: Number(Math.max(0, world.readyCountdownSec).toFixed(3)),
    shiftTimeLeftSec: Number(Math.max(0, world.shiftTimeLeftSec).toFixed(3)),
    score: Math.max(0, Math.trunc(world.score)),
    comboStreak: Math.max(1, Math.trunc(world.comboStreak)),
    servedCount: Math.max(0, Math.trunc(world.servedCount)),
    expiredCount: Math.max(0, Math.trunc(world.expiredCount)),
    firesExtinguished: Math.max(0, Math.trunc(world.firesExtinguished)),
    orders: world.orders.map((o) => ({
      id: o.id,
      dishId: o.dishId,
      patienceSec: Number(Math.max(0, o.patienceSec).toFixed(3)),
      maxPatienceSec: o.maxPatienceSec,
    })),
    nextOrderSeq: Math.max(1, Math.trunc(world.nextOrderSeq)),
    nextOrderSpawnSec: Number(Math.max(0, world.nextOrderSpawnSec).toFixed(3)),
    nextItemSeq: Math.max(1, Math.trunc(world.nextItemSeq)),
    surfaces: compactSurfaces,
    chefsHeldItems: cleanHeld,
    pendingDirtyReturns: world.pendingDirtyReturns.map((t) => Number(Math.max(0, t).toFixed(3))),
    lastEventSeq: Math.max(0, Math.trunc(lastEventSeq)),
    lastEventType,
    lastEventPayload: lastEventPayload ? { ...lastEventPayload } : null,
    updatedAt: Math.max(1, Math.trunc(nowMs)),
  };
}

/**
 * Hydrates a received `KitchenWorldSyncDoc` back into a full `KitchenEngineState` for rendering
 * and smooth local 60fps extrapolation between 220ms snapshots.
 */
export function applyKitchenWorldSyncDocToState(
  docData: KitchenWorldSyncDoc,
  map: KitchenMapDef,
  localPlayerId: string,
): KitchenEngineState {
  const fullSurfaces: Record<string, KitchenEngineSurface> = {};
  for (const tile of map.tiles) {
    if (isWalkableTileKind(tile.kind)) continue;
    const key = tileKey(tile.col, tile.row);
    const incomingSurf = docData.surfaces[key];
    if (incomingSurf) {
      fullSurfaces[key] = {
        item: incomingSurf.item ? { ...incomingSurf.item } : null,
        plateCount: incomingSurf.plateCount ?? 0,
        dirtyPlateCount: incomingSurf.dirtyPlateCount ?? 0,
        washProgress: incomingSurf.washProgress ?? 0,
        burntHeatElapsedSec: incomingSurf.burntHeatElapsedSec ?? 0,
        fireIntensity: incomingSurf.fireIntensity ?? 0,
        fireSpreadTimerSec: incomingSurf.fireSpreadTimerSec ?? 0,
      };
    } else {
      fullSurfaces[key] = {
        item: null,
        plateCount: 0,
        dirtyPlateCount: 0,
        washProgress: 0,
        burntHeatElapsedSec: 0,
        fireIntensity: 0,
        fireSpreadTimerSec: 0,
      };
    }
  }

  const chefsHeldItems: Record<string, KitchenCarryItem | null> = {};
  for (const [pid, item] of Object.entries(docData.chefsHeldItems || {})) {
    chefsHeldItems[pid] = item ? { ...item } : null;
  }

  return {
    heldItem: chefsHeldItems[localPlayerId] ?? null,
    chefsHeldItems,
    playerCount: Math.max(1, Math.min(4, Math.trunc(docData.playerCount || 1))),
    surfaces: fullSurfaces,
    nextItemSeq: Math.max(1, Math.trunc(docData.nextItemSeq || 1)),
    servedCount: Math.max(0, Math.trunc(docData.servedCount || 0)),
    totalPoints: Math.max(0, Math.trunc(docData.score || 0)),
    pendingDirtyReturns: Array.isArray(docData.pendingDirtyReturns)
      ? [...docData.pendingDirtyReturns]
      : [],
    ordersEnabled: true,
    matchPhase: docData.matchPhase,
    readyCountdownSec: Math.max(0, docData.readyCountdownSec ?? 0),
    shiftTimeLeftSec: Math.max(0, docData.shiftTimeLeftSec ?? KITCHEN_SHIFT_DURATION_SEC),
    orders: Array.isArray(docData.orders) ? docData.orders.map((o) => ({ ...o })) : [],
    nextOrderSeq: Math.max(1, Math.trunc(docData.nextOrderSeq || 1)),
    nextOrderSpawnSec: Math.max(0, docData.nextOrderSpawnSec ?? 12),
    comboStreak: Math.max(1, Math.trunc(docData.comboStreak || 1)),
    score: Math.max(0, Math.trunc(docData.score || 0)),
    expiredCount: Math.max(0, Math.trunc(docData.expiredCount || 0)),
    firesExtinguished: Math.max(0, Math.trunc(docData.firesExtinguished || 0)),
  };
}

/**
 * Creates a fresh authoritative `KitchenWorldSyncDoc` for a brand-new shift or synchronized Host rematch.
 * `startedAt` is set to `nowMs + 2100` so all 1-4 clients enter `'playing'` simultaneously!
 */
export function createInitialKitchenWorldSyncDoc(params: {
  matchId: string;
  actingHostId: string;
  playerIds: readonly string[];
  map: KitchenMapDef;
  nowMs?: number;
  rng?: () => number;
}): KitchenWorldSyncDoc {
  const safeNow = Math.max(1, Math.trunc(params.nowMs ?? Date.now()));
  const startedAt = safeNow + Math.round(KITCHEN_READY_COUNTDOWN_SEC * 1000);
  const world = createInitialKitchenState(params.map, {
    ordersEnabled: true,
    skipCountdown: false,
    playerCount: Math.max(1, Math.min(4, params.playerIds.length)),
    playerIds: params.playerIds,
    rng: params.rng,
  });

  return serializeKitchenWorldToSyncDoc({
    matchId: params.matchId,
    mapId: params.map.id,
    startedAt,
    actingHostId: params.actingHostId,
    world,
    lastEventSeq: 0,
    lastEventType: 'none',
    lastEventPayload: null,
    nowMs: safeNow,
  });
}

/**
 * Computes synchronized ready countdown & shift remaining time from shared `startedAt` epoch timestamp.
 */
export function computeSyncedKitchenTiming(
  startedAt: number,
  nowMs: number,
  shiftDurationSec: number = KITCHEN_SHIFT_DURATION_SEC,
): {
  phase: KitchenMatchPhase;
  readyCountdownSec: number;
  shiftTimeLeftSec: number;
} {
  const diffSec = (startedAt - nowMs) / 1000;
  if (diffSec > 0) {
    return {
      phase: 'ready',
      readyCountdownSec: Math.min(KITCHEN_READY_COUNTDOWN_SEC, diffSec),
      shiftTimeLeftSec: shiftDurationSec,
    };
  }
  const elapsedPlaying = -diffSec;
  const remaining = Math.max(0, shiftDurationSec - elapsedPlaying);
  return {
    phase: remaining <= 0 ? 'ended' : 'playing',
    readyCountdownSec: 0,
    shiftTimeLeftSec: remaining,
  };
}

/**
 * Tracks processed `(playerId, interactSeq)` intents on the Acting Host so each remote
 * `✋` interaction is executed AT MOST ONCE — mathematically preventing item duplication.
 */
export class KitchenInteractDedupTracker {
  private lastSeqByPlayer = new Map<string, number>();

  public reset(): void {
    this.lastSeqByPlayer.clear();
  }

  public shouldProcess(playerId: string, interactSeq: number): boolean {
    if (!Number.isFinite(interactSeq) || interactSeq <= 0) return false;
    const prev = this.lastSeqByPlayer.get(playerId) ?? 0;
    if (interactSeq <= prev) return false;
    this.lastSeqByPlayer.set(playerId, interactSeq);
    return true;
  }

  public seedCurrent(playerId: string, interactSeq: number): void {
    if (Number.isFinite(interactSeq) && interactSeq > 0) {
      this.lastSeqByPlayer.set(playerId, interactSeq);
    }
  }
}

/**
 * Enforces smart per-chef Firestore write throttling:
 * - Immediate write on `interactSeq` increment or `isWorking` toggle
 * - Throttled to `~75ms` (~13 Hz) ONLY while moving/turning
 * - Strictly 0 writes when standing idle!
 */
export class KitchenMoveThrottle {
  private lastWriteMs = 0;
  private lastX = Number.NaN;
  private lastZ = Number.NaN;
  private lastRotY = Number.NaN;
  private lastMoving = false;
  private lastWorking: KitchenWorkContext = 'none';
  private lastInteractSeq = -1;

  public reset(): void {
    this.lastWriteMs = 0;
    this.lastX = Number.NaN;
    this.lastZ = Number.NaN;
    this.lastRotY = Number.NaN;
    this.lastMoving = false;
    this.lastWorking = 'none';
    this.lastInteractSeq = -1;
  }

  public shouldPublish(
    sample: {
      x: number;
      z: number;
      rotY: number;
      isMoving: boolean;
      isWorking: KitchenWorkContext;
      interactSeq: number;
    },
    nowMs: number,
    throttleMs: number = KITCHEN_CHEF_MOVE_THROTTLE_MS,
  ): boolean {
    // Immediate flush on discrete interaction or work mode change or stopping movement
    const isFirst = !Number.isFinite(this.lastX);
    const discreteChanged =
      isFirst ||
      sample.interactSeq !== this.lastInteractSeq ||
      sample.isWorking !== this.lastWorking ||
      (this.lastMoving && !sample.isMoving);

    if (discreteChanged) {
      this.commit(sample, nowMs);
      return true;
    }

    // Zero writes when standing idle or micro-jittering below 0.04 world units!
    const movedPos = Math.hypot(sample.x - this.lastX, sample.z - this.lastZ) > 0.04;
    let dYaw = Math.abs(sample.rotY - this.lastRotY);
    if (dYaw > Math.PI) dYaw = Math.abs(Math.PI * 2 - dYaw);
    const turned = dYaw > 0.04;

    if (!sample.isMoving && !movedPos && !turned) {
      return false;
    }

    if (nowMs - this.lastWriteMs >= throttleMs) {
      this.commit(sample, nowMs);
      return true;
    }

    return false;
  }

  private commit(
    sample: {
      x: number;
      z: number;
      rotY: number;
      isMoving: boolean;
      isWorking: KitchenWorkContext;
      interactSeq: number;
    },
    nowMs: number,
  ): void {
    this.lastWriteMs = nowMs;
    this.lastX = sample.x;
    this.lastZ = sample.z;
    this.lastRotY = sample.rotY;
    this.lastMoving = sample.isMoving;
    this.lastWorking = sample.isWorking;
    this.lastInteractSeq = sample.interactSeq;
  }
}

/**
 * Smart Host `kitchenWorld` publish scheduler:
 * - Discrete events (grab/place/plate/serve/order/fire/phase) flush within `~60ms` debounce
 * - Continuous progress (cooking/chopping/washing/fire/clock) heartbeats every `~220ms`
 */
export class KitchenWorldPublishScheduler {
  private lastPublishMs = 0;
  private discretePending = false;

  public reset(): void {
    this.lastPublishMs = 0;
    this.discretePending = false;
  }

  public markDiscrete(): void {
    this.discretePending = true;
  }

  public shouldPublish(
    nowMs: number,
    hasContinuousActivity: boolean,
    discreteDebounceMs: number = KITCHEN_WORLD_DISCRETE_DEBOUNCE_MS,
    heartbeatMs: number = KITCHEN_WORLD_HEARTBEAT_MS,
  ): boolean {
    const elapsed = nowMs - this.lastPublishMs;
    if (this.lastPublishMs === 0) {
      this.lastPublishMs = nowMs;
      this.discretePending = false;
      return true;
    }
    if (this.discretePending && elapsed >= discreteDebounceMs) {
      this.lastPublishMs = nowMs;
      this.discretePending = false;
      return true;
    }
    if (hasContinuousActivity && elapsed >= heartbeatMs) {
      this.lastPublishMs = nowMs;
      this.discretePending = false;
      return true;
    }
    return false;
  }
}

/**
 * Shortest-angle yaw interpolation in radians (zero wrap-around spin jumps).
 */
export function shortestAngleLerp(currentYaw: number, targetYaw: number, alpha: number): number {
  let delta = targetYaw - currentYaw;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  const clamped = Math.max(0, Math.min(1, alpha));
  return currentYaw + delta * clamped;
}

/**
 * Compact player display label for the floating overhead chef name pills.
 */
export function getShortChefLabel(
  name: string,
  maxChars: number = 10,
  fallback: string = 'Chef',
): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return fallback;
  const firstWord = cleaned.split(/\s+/)[0] || cleaned;
  if (firstWord.length <= maxChars) return firstWord;
  return `${firstWord.slice(0, Math.max(1, maxChars - 1))}…`;
}
