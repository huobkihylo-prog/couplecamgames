import {
  type OneBodyMapId,
  type OneBodyRole,
  getOneBodyMap,
} from './oneBodyMap';
import {
  COURT_CIRCUIT_INTERVAL_SEC,
  COURT_CIRCUIT_WARNING_SEC,
  HEIST_DURATION_SEC,
  type HeistGrade,
  type HeistState,
  type WireColorId,
  generateSafeTumblerTargets,
  generateSecretCode,
  generateWireCutSequence,
} from './oneBodyHeistLogic';

export type OneBodySyncMode = 'solo' | 'duo' | 'trio';
export type OneBodyAssignedRole = 'eyes' | 'legs' | 'hands' | 'eyes_hands' | 'copilot';
export type OneBodyBumpDir = 'N' | 'S' | 'E' | 'W' | null;

export interface OneBodyCoughEvent {
  id: string;
  x: number;
  z: number;
  at: number;
}

export interface OneBodyAlertEvent {
  id: string;
  reason: 'laser' | 'guard';
  at: number;
}

/**
 * Isolated high-frequency movement document stored at `rooms/{roomCode}/liveSync/onebodyAgent`.
 * Written ONLY by the active `'legs'` player at ~12 Hz while moving (plus immediate stop/bump).
 */
export interface OneBodyAgentLiveDoc {
  matchId: string;
  x: number;
  z: number;
  rotY: number;
  moving: boolean;
  bumpDir: OneBodyBumpDir;
  bumpAt: number;
  updatedBy: string;
  updatedAt: number;
}

/**
 * Authoritative low-frequency heist state stored in `rooms/{roomCode}.onebodyState`.
 * Zero 1-second clock writes and zero per-frame agent coordinate writes.
 */
export interface OneBodyMultiplayerState {
  matchId: string;
  mapId?: OneBodyMapId;
  mode: OneBodySyncMode;
  startedAt: number;
  timePenaltySec: number;
  swapIndex: number;
  roleOrder: string[];
  roleAssignments: Record<string, OneBodyAssignedRole>;
  secretCode: string;
  wireOrder: WireColorId[];
  tumblerTargets: [number, number, number];
  lasersDisabled: boolean;
  keypadSolved: boolean;
  vaultLockSolved: boolean;
  vaultDoorOpen: boolean;
  hasDiamond: boolean;
  extracted: boolean;
  cutterProgress: number;
  alertsCount: number;
  matchPhase: 'playing' | 'victory' | 'defeat';
  finalTimeLeftSec?: number | null;
  finalGrade?: HeistGrade | null;
  lastCough: OneBodyCoughEvent | null;
  lastAlert: OneBodyAlertEvent | null;
  updatedAt: number;
}

export const ONE_BODY_AGENT_SYNC_INTERVAL_MS = 85; // ~12 Hz throttled movement updates

/**
 * Stable canonical player ID key derived from a room seat index (`0..3`).
 */
export function getOneBodySeatKey(seat: number): string {
  return `seat-${Math.max(0, Math.min(3, Math.trunc(seat)))}`;
}

/**
 * Automatic mode detection from connected room player count:
 * - 1 player  -> 'solo'
 * - 2 players -> 'duo'
 * - 3-4 players -> 'trio' (4th player becomes rotating Co-Pilot — zero kicks!)
 */
export function detectOneBodyMode(playerCount: number): OneBodySyncMode {
  if (playerCount <= 1) return 'solo';
  if (playerCount === 2) return 'duo';
  return 'trio';
}

/**
 * Assigns initial deterministic roles based on connected players:
 * - 1P (solo): [eyes]
 * - 2P (duo):  [eyes_hands, legs]
 * - 3P (trio): [eyes, legs, hands]
 * - 4P (trio): [eyes, legs, hands, copilot]
 */
export function buildInitialRoleAssignments(playerIds: readonly string[]): {
  mode: OneBodySyncMode;
  roleOrder: string[];
  roleAssignments: Record<string, OneBodyAssignedRole>;
} {
  const deduped = Array.from(new Set(playerIds.filter((id) => id.trim().length > 0))).slice(0, 4);
  const roleOrder = deduped.length > 0 ? deduped : [getOneBodySeatKey(0)];
  const mode = detectOneBodyMode(roleOrder.length);
  const roleAssignments: Record<string, OneBodyAssignedRole> = {};

  if (mode === 'solo') {
    roleAssignments[roleOrder[0]] = 'eyes';
  } else if (mode === 'duo') {
    roleAssignments[roleOrder[0]] = 'eyes_hands';
    roleAssignments[roleOrder[1]] = 'legs';
  } else if (roleOrder.length === 3) {
    roleAssignments[roleOrder[0]] = 'eyes';
    roleAssignments[roleOrder[1]] = 'legs';
    roleAssignments[roleOrder[2]] = 'hands';
  } else {
    roleAssignments[roleOrder[0]] = 'eyes';
    roleAssignments[roleOrder[1]] = 'legs';
    roleAssignments[roleOrder[2]] = 'hands';
    roleAssignments[roleOrder[3]] = 'copilot';
  }

  return { mode, roleOrder, roleAssignments };
}

/**
 * Deterministic Court-Circuit role rotation every 25 seconds:
 * - Duo (2P):  eyes_hands <-> legs
 * - Trio (3P): eyes -> legs -> hands -> eyes
 * - 4P Co-Pilot: eyes -> legs -> hands -> copilot -> eyes
 */
export function rotateRoleAssignments(
  mode: OneBodySyncMode,
  roleOrder: readonly string[],
  current: Record<string, OneBodyAssignedRole>
): Record<string, OneBodyAssignedRole> {
  const next: Record<string, OneBodyAssignedRole> = {};

  if (mode === 'duo') {
    for (const id of roleOrder) {
      const prev = current[id] ?? 'eyes_hands';
      next[id] = prev === 'legs' ? 'eyes_hands' : 'legs';
    }
    return next;
  }

  if (mode === 'trio') {
    const cycle: readonly OneBodyAssignedRole[] =
      roleOrder.length >= 4
        ? ['eyes', 'legs', 'hands', 'copilot']
        : ['eyes', 'legs', 'hands'];

    for (let i = 0; i < roleOrder.length; i++) {
      const id = roleOrder[i];
      const prev = current[id] ?? cycle[i % cycle.length];
      const idx = cycle.indexOf(prev);
      next[id] = cycle[(idx >= 0 ? idx + 1 : i + 1) % cycle.length];
    }
    return next;
  }

  // Solo fallback rotation
  const soloCycle: readonly OneBodyAssignedRole[] = ['eyes', 'legs', 'hands'];
  for (const id of roleOrder) {
    const prev = current[id] ?? 'eyes';
    const idx = soloCycle.indexOf(prev);
    next[id] = soloCycle[(idx >= 0 ? idx + 1 : 0) % soloCycle.length];
  }
  return next;
}

/**
 * Creates a fresh authoritative OneBodyMultiplayerState for a new match or Host rematch.
 */
export function createInitialOneBodyState(
  playerIds: readonly string[],
  nowMs: number = Date.now(),
  rng: () => number = Math.random,
  mapId: OneBodyMapId = 'museum'
): OneBodyMultiplayerState {
  const safeNow = Math.max(1, Math.trunc(nowMs));
  const { mode, roleOrder, roleAssignments } = buildInitialRoleAssignments(playerIds);
  const randSuffix = Math.floor(Math.max(0, Math.min(0.999999, rng())) * 1_000_000)
    .toString(36)
    .padStart(4, '0');
  const resolvedMap = getOneBodyMap(mapId);

  return {
    matchId: `onebody-${safeNow}-${randSuffix}`,
    mapId: resolvedMap.id,
    mode,
    startedAt: safeNow,
    timePenaltySec: 0,
    swapIndex: 0,
    roleOrder,
    roleAssignments,
    secretCode: generateSecretCode(rng),
    wireOrder: generateWireCutSequence(rng),
    tumblerTargets: generateSafeTumblerTargets(rng),
    lasersDisabled: false,
    keypadSolved: false,
    vaultLockSolved: false,
    vaultDoorOpen: false,
    hasDiamond: false,
    extracted: false,
    cutterProgress: 0,
    alertsCount: 0,
    matchPhase: 'playing',
    finalTimeLeftSec: null,
    finalGrade: null,
    lastCough: null,
    lastAlert: null,
    updatedAt: safeNow,
  };
}

/**
 * Creates the initial spawn document for `rooms/{roomCode}/liveSync/onebodyAgent`.
 */
export function createInitialAgentLiveDoc(
  matchId: string,
  updatedBy: string,
  nowMs: number = Date.now(),
  mapId: OneBodyMapId = 'museum'
): OneBodyAgentLiveDoc {
  const safeNow = Math.max(1, Math.trunc(nowMs));
  const spawn = getOneBodyMap(mapId).spawn;
  return {
    matchId,
    x: spawn.x,
    z: spawn.z,
    rotY: spawn.yaw,
    moving: false,
    bumpDir: null,
    bumpAt: 0,
    updatedBy: updatedBy || getOneBodySeatKey(0),
    updatedAt: safeNow,
  };
}

export interface SyncedHeistClock {
  elapsedSec: number;
  timeLeftSec: number;
  expectedSwapIndex: number;
  swapRemainingSec: number;
  swapWarningStep: 3 | 2 | 1 | null;
}

/**
 * Computes exact shared 120s heist clock and 25s Court-circuit schedule locally at 60fps
 * from `startedAt` and `timePenaltySec` with ZERO 1-second Firestore writes.
 */
export function computeSyncedHeistClock(
  startedAt: number,
  timePenaltySec: number,
  nowMs: number,
  heistDurationSec: number = HEIST_DURATION_SEC,
  swapIntervalSec: number = COURT_CIRCUIT_INTERVAL_SEC
): SyncedHeistClock {
  const safeElapsed = Math.max(0, (nowMs - startedAt) / 1000);
  const safePenalty = Math.max(0, timePenaltySec);
  const timeLeftSec = Math.max(0, heistDurationSec - safeElapsed - safePenalty);
  const safeSwapInterval = Math.max(2, swapIntervalSec);
  const expectedSwapIndex = Math.floor(safeElapsed / safeSwapInterval);
  const remInCycle = safeElapsed % safeSwapInterval;
  const swapRemainingSec =
    remInCycle < 1e-6 ? safeSwapInterval : Math.max(0, safeSwapInterval - remInCycle);

  const swapWarningStep: 3 | 2 | 1 | null =
    timeLeftSec > 0 && swapRemainingSec <= COURT_CIRCUIT_WARNING_SEC
      ? (Math.min(3, Math.max(1, Math.ceil(swapRemainingSec))) as 3 | 2 | 1)
      : null;

  return {
    elapsedSec: safeElapsed,
    timeLeftSec,
    expectedSwapIndex,
    swapRemainingSec,
    swapWarningStep,
  };
}

/**
 * Resolves the strictly locked 3D camera role for the local player:
 * - Solo: uses `soloRole` from the Prototype Switcher Bar.
 * - Duo / Trio:
 *   - 'legs'       -> strictly 'legs' (zero map, zero code, zero switcher)
 *   - 'hands'      -> strictly 'hands'
 *   - 'eyes'       -> strictly 'eyes'
 *   - 'copilot'    -> strictly 'eyes'
 *   - 'eyes_hands' -> compact 2-tab switch ('eyes' | 'hands')
 */
export function resolveVisibleCameraRole(
  mode: OneBodySyncMode,
  assignedRole: OneBodyAssignedRole | null,
  soloRole: OneBodyRole,
  duoSubTab: 'eyes' | 'hands'
): OneBodyRole {
  if (mode === 'solo') return soloRole;
  if (assignedRole === 'legs') return 'legs';
  if (assignedRole === 'hands') return 'hands';
  if (assignedRole === 'eyes_hands') return duoSubTab;
  return 'eyes'; // 'eyes' or 'copilot'
}

export function canControlLegs(
  mode: OneBodySyncMode,
  assignedRole: OneBodyAssignedRole | null,
  activeCameraRole: OneBodyRole
): boolean {
  if (mode === 'solo') return activeCameraRole === 'legs';
  return assignedRole === 'legs';
}

export function canUseHands(
  mode: OneBodySyncMode,
  assignedRole: OneBodyAssignedRole | null,
  activeCameraRole: OneBodyRole
): boolean {
  if (mode === 'solo') return activeCameraRole === 'hands';
  return (assignedRole === 'hands' || assignedRole === 'eyes_hands') && activeCameraRole === 'hands';
}

export function canTriggerCough(
  mode: OneBodySyncMode,
  assignedRole: OneBodyAssignedRole | null,
  activeCameraRole: OneBodyRole
): boolean {
  if (mode === 'solo') return activeCameraRole === 'eyes';
  return (
    (assignedRole === 'eyes' || assignedRole === 'eyes_hands' || assignedRole === 'copilot') &&
    activeCameraRole === 'eyes'
  );
}

/**
 * Strict Secret-Code Access Security:
 * The 4-digit Vault PIN (`CODE: XXXX`) is rendered ONLY when the local player actively holds
 * Eyes / Eyes+Hands / Co-Pilot (or Solo Eyes view). Never shown to Legs or Hands.
 */
export function canViewSecretCode(
  mode: OneBodySyncMode,
  assignedRole: OneBodyAssignedRole | null,
  activeCameraRole: OneBodyRole
): boolean {
  if (activeCameraRole !== 'eyes') return false;
  if (mode === 'solo') return true;
  return assignedRole === 'eyes' || assignedRole === 'eyes_hands' || assignedRole === 'copilot';
}

/**
 * Maps a wall-slide surface normal into a cardinal bump direction ('N' | 'S' | 'E' | 'W').
 */
export function computeBumpDirection(normalX: number, normalZ: number): OneBodyBumpDir {
  const ax = Math.abs(normalX);
  const az = Math.abs(normalZ);
  if (ax < 1e-4 && az < 1e-4) return null;
  if (ax >= az) {
    // Normal points away from the wall; wall face is in the opposite direction
    return normalX > 0 ? 'W' : 'E';
  }
  return normalZ > 0 ? 'N' : 'S';
}

/**
 * Converts a cardinal bump direction back into the world angle pointing toward the wall face.
 */
export function bumpDirToWorldAngle(bumpDir: OneBodyBumpDir): number | null {
  switch (bumpDir) {
    case 'N':
      return Math.PI; // -Z
    case 'S':
      return 0; // +Z
    case 'E':
      return Math.PI * 0.5; // +X
    case 'W':
      return -Math.PI * 0.5; // -X
    default:
      return null;
  }
}

/**
 * Smooth shortest-angle yaw interpolation in radians (zero wrap-around spin jumps).
 */
export function shortestAngleLerp(currentYaw: number, targetYaw: number, alpha: number): number {
  let delta = targetYaw - currentYaw;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  const clampedAlpha = Math.max(0, Math.min(1, alpha));
  return currentYaw + delta * clampedAlpha;
}

/**
 * Extracts the core HeistState projection from an authoritative OneBodyMultiplayerState.
 */
export function toHeistState(state: OneBodyMultiplayerState): HeistState {
  return {
    secretCode: state.secretCode,
    lasersDisabled: state.lasersDisabled,
    keypadSolved: state.keypadSolved,
    vaultLockSolved: state.vaultLockSolved,
    vaultDoorOpen: state.vaultDoorOpen,
    hasDiamond: state.hasDiamond,
    extracted: state.extracted,
  };
}

/**
 * Compact player display label for the non-blocking Team Roles Strip.
 */
export function getShortPlayerLabel(
  name: string,
  maxChars: number = 10,
  fallback: string = 'P1'
): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return fallback;
  const firstWord = cleaned.split(/\s+/)[0] || cleaned;
  if (firstWord.length <= maxChars) return firstWord;
  return `${firstWord.slice(0, Math.max(1, maxChars - 1))}…`;
}
