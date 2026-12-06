import {
  EXIT_ZONE,
  type ExitZoneDef,
  type OneBodyRole,
  type OneBodyStationId,
} from './oneBodyMap';

export type WireColorId = 'cyan' | 'red' | 'amber' | 'emerald';

export interface HeistState {
  secretCode: string;       // Random 4-digit code generated per run (e.g., "4829")
  lasersDisabled: boolean;  // Solved via 'laser_box'
  keypadSolved: boolean;    // Solved via 'keypad'
  vaultLockSolved: boolean; // Solved via 'vault_lock'
  vaultDoorOpen: boolean;   // Automatically becomes true when keypadSolved && vaultLockSolved
  hasDiamond: boolean;      // Solved via 'diamond_case'
  extracted: boolean;       // True when agent enters 'exit_zone' with hasDiamond === true
}

export const ALL_WIRE_COLORS: readonly WireColorId[] = ['cyan', 'red', 'amber', 'emerald'];

/**
 * Generates a readable, non-trivial 4-digit secret vault code (e.g., "4829").
 * Guarantees at least 3 distinct digits so the code is fun to call out by voice.
 */
export function generateSecretCode(rng: () => number = Math.random): string {
  for (let attempt = 0; attempt < 24; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      const digit = Math.floor(Math.max(0, Math.min(0.999999, rng())) * 10);
      code += String(digit);
    }
    const distinct = new Set(code.split('')).size;
    if (distinct >= 3) {
      return code;
    }
  }
  return '4829';
}

/**
 * Generates a randomized 4-wire cut sequence for the Laser Box mini-game.
 */
export function generateWireCutSequence(rng: () => number = Math.random): WireColorId[] {
  const arr: WireColorId[] = [...ALL_WIRE_COLORS];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.max(0, Math.min(0.999999, rng())) * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Generates 3 well-separated target angles (in degrees, 0..359) for the Safe Dial mini-game.
 */
export function generateSafeTumblerTargets(rng: () => number = Math.random): [number, number, number] {
  const sectors: [number, number, number] = [35, 155, 275];
  const jitter = () => Math.floor((Math.max(0, Math.min(0.999999, rng())) - 0.5) * 60);
  return [
    (sectors[0] + jitter() + 360) % 360,
    (sectors[1] + jitter() + 360) % 360,
    (sectors[2] + jitter() + 360) % 360,
  ];
}

export function createInitialHeistState(rng: () => number = Math.random): HeistState {
  return {
    secretCode: generateSecretCode(rng),
    lasersDisabled: false,
    keypadSolved: false,
    vaultLockSolved: false,
    vaultDoorOpen: false,
    hasDiamond: false,
    extracted: false,
  };
}

/**
 * Returns whether a given station is currently solved.
 */
export function isStationSolved(state: HeistState, stationId: OneBodyStationId): boolean {
  switch (stationId) {
    case 'laser_box':
      return state.lasersDisabled;
    case 'keypad':
      return state.keypadSolved;
    case 'vault_lock':
      return state.vaultLockSolved;
    case 'diamond_case':
      return state.hasDiamond;
  }
}

/**
 * Pure state transition when "Les Mains" completes one of the 4 museum mini-games.
 * `vaultDoorOpen` automatically flips to `true` once BOTH `keypadSolved` and `vaultLockSolved`.
 */
export function applyStationSolved(state: HeistState, stationId: OneBodyStationId): HeistState {
  if (stationId === 'laser_box') {
    if (state.lasersDisabled) return state;
    return { ...state, lasersDisabled: true };
  }
  if (stationId === 'keypad') {
    if (state.keypadSolved) return state;
    const vaultDoorOpen = state.vaultLockSolved;
    return { ...state, keypadSolved: true, vaultDoorOpen };
  }
  if (stationId === 'vault_lock') {
    if (state.vaultLockSolved) return state;
    const vaultDoorOpen = state.keypadSolved;
    return { ...state, vaultLockSolved: true, vaultDoorOpen };
  }
  // diamond_case requires the vault door to be open
  if (!state.vaultDoorOpen || state.hasDiamond) return state;
  return { ...state, hasDiamond: true };
}

/**
 * Checks whether the agent is standing cleanly inside the Emerald Extraction Zone.
 */
export function isPointInExitZone(
  x: number,
  z: number,
  exitZone: ExitZoneDef = EXIT_ZONE
): boolean {
  const halfW = exitZone.w * 0.5;
  const halfD = exitZone.d * 0.5;
  return (
    x >= exitZone.x - halfW &&
    x <= exitZone.x + halfW &&
    z >= exitZone.z - halfD &&
    z <= exitZone.z + halfD
  );
}

/**
 * Checks whether the agent has reached the Extraction Zone while carrying the Diamond.
 */
export function evaluateExtraction(
  state: HeistState,
  agentX: number,
  agentZ: number,
  exitZone: ExitZoneDef = EXIT_ZONE
): HeistState {
  if (!state.hasDiamond || state.extracted) return state;
  if (isPointInExitZone(agentX, agentZ, exitZone)) {
    return { ...state, extracted: true };
  }
  return state;
}

/**
 * Shortest signed angular distance between two angles in degrees (-180..180].
 */
export function shortestAngleDegDelta(a: number, b: number): number {
  let d = ((a - b) % 360 + 540) % 360 - 180;
  if (d <= -180) d += 360;
  return d;
}

/**
 * Checks if a safe-dial angle (degrees) is within the sweet-spot tolerance of a target tumbler.
 */
export function isDialInSweetSpot(
  dialAngleDeg: number,
  targetAngleDeg: number,
  toleranceDeg: number = 14
): boolean {
  return Math.abs(shortestAngleDegDelta(dialAngleDeg, targetAngleDeg)) <= toleranceDeg;
}

/**
 * Counts how many of the 4 core heist milestones have been completed (0..4).
 */
export function countHeistMilestones(state: HeistState): number {
  let count = 0;
  if (state.lasersDisabled) count += 1;
  if (state.keypadSolved) count += 1;
  if (state.vaultLockSolved) count += 1;
  if (state.hasDiamond) count += 1;
  return count;
}

// --- Step 4: Match Phase, 120s Countdown, -10s Penalty, 25s Court-Circuit & Heist Grade ---

export type OneBodyMatchPhase = 'ready' | 'playing' | 'victory' | 'defeat';
export type HeistGrade = 'S' | 'A' | 'B' | 'C';
export type HeistClockUrgency = 'normal' | 'warning' | 'critical';

export const HEIST_DURATION_SEC = 120;
export const ALERT_TIME_PENALTY_SEC = 10;
export const COURT_CIRCUIT_INTERVAL_SEC = 25;
export const COURT_CIRCUIT_WARNING_SEC = 3;

/**
 * Formats remaining heist seconds cleanly as MM:SS (e.g. 120 -> "02:00", 54 -> "00:54", 0 -> "00:00").
 */
export function formatHeistClock(secondsLeft: number): string {
  const clamped = Math.max(0, Math.ceil(Number.isFinite(secondsLeft) ? secondsLeft : 0));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Maps remaining seconds to visual urgency tier:
 * > 40s: cyan ('normal'), 21s..40s: amber ('warning'), <= 20s: crimson ('critical').
 */
export function getHeistClockUrgency(secondsLeft: number): HeistClockUrgency {
  const displaySec = Math.max(0, Math.ceil(secondsLeft));
  if (displaySec > 40) return 'normal';
  if (displaySec > 20) return 'warning';
  return 'critical';
}

/**
 * Deducts the security alert time penalty (-10s) clamped safely at 0.
 */
export function applySecurityAlertPenalty(
  timeLeftSec: number,
  penaltySec: number = ALERT_TIME_PENALTY_SEC
): number {
  return Math.max(0, timeLeftSec - penaltySec);
}

/**
 * Deterministic role rotation on every 25s Court-circuit twist:
 * eyes -> legs -> hands -> eyes.
 */
export function getNextRotatedRole(currentRole: OneBodyRole): OneBodyRole {
  if (currentRole === 'eyes') return 'legs';
  if (currentRole === 'legs') return 'hands';
  return 'eyes';
}

export interface CourtCircuitStepResult {
  nextRemaining: number;
  warningStep: 3 | 2 | 1 | null;
  triggered: boolean;
}

/**
 * Advances the 25-second Court-circuit cycle cleanly using clamped simulation dt.
 */
export function stepCourtCircuitCycle(
  remainingSec: number,
  dt: number,
  autoEnabled: boolean,
  intervalSec: number = COURT_CIRCUIT_INTERVAL_SEC
): CourtCircuitStepResult {
  if (!autoEnabled) {
    return {
      nextRemaining: Math.max(0, remainingSec),
      warningStep: null,
      triggered: false,
    };
  }
  const next = remainingSec - Math.max(0, dt);
  if (next <= 0) {
    return {
      nextRemaining: intervalSec,
      warningStep: null,
      triggered: true,
    };
  }
  const warningStep: 3 | 2 | 1 | null =
    next <= COURT_CIRCUIT_WARNING_SEC
      ? (Math.min(3, Math.max(1, Math.ceil(next))) as 3 | 2 | 1)
      : null;
  return {
    nextRemaining: next,
    warningStep,
    triggered: false,
  };
}

/**
 * Computes the post-heist Victory Grade:
 * - S: >= 45s left & 0 alerts
 * - A: >= 25s left & <= 1 alert
 * - B: >= 10s left
 * - C: completed under the wire
 */
export function computeHeistGrade(timeLeftSec: number, alertsCount: number): HeistGrade {
  const sec = Math.max(0, Math.ceil(timeLeftSec));
  if (sec >= 45 && alertsCount === 0) return 'S';
  if (sec >= 25 && alertsCount <= 1) return 'A';
  if (sec >= 10) return 'B';
  return 'C';
}
