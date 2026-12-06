import {
  AGENT_RADIUS,
  MUSEUM_WALLS,
  type WallAABB,
  moveAgentWithWallSlide,
} from './oneBodyMap';

export type LaserMode = 'sweep' | 'pulse';
export type LaserStatus = 'active' | 'warning' | 'offline';
export type GuardAIState = 'patrol' | 'investigate' | 'alert';
export type SecurityAlertKind = 'laser' | 'guard';

export interface LaserDef {
  id: string;
  mode: LaserMode;
  /** Base endpoints in XZ world coordinates (anchored flush on opposing walls) */
  ax: number;
  az: number;
  bx: number;
  bz: number;
  /** Beam height above floor */
  y: number;
  /** Sweeping laser parameters */
  sweepAxis?: 'x' | 'z';
  sweepAmplitude?: number;
  sweepSpeed?: number;
  sweepPhase?: number;
  /** Pulsing laser parameters (seconds) */
  activeDuration?: number;
  offlineDuration?: number;
  warningDuration?: number;
  phaseOffset?: number;
}

export interface EvaluatedLaser {
  id: string;
  mode: LaserMode;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  y: number;
  status: LaserStatus;
  active: boolean;
  /** 0..1 flicker phase while in warning state */
  warningPhase: number;
}

export interface GuardWaypoint {
  x: number;
  z: number;
}

export interface GuardDef {
  id: string;
  waypoints: readonly GuardWaypoint[];
  startX: number;
  startZ: number;
  startYaw: number;
  startWaypointIndex: number;
  visionRange: number;
  visionFovDeg: number;
  patrolSpeed: number;
  investigateSpeed: number;
}

export interface GuardRuntimeState {
  id: string;
  x: number;
  z: number;
  yaw: number;
  state: GuardAIState;
  waypoints: readonly GuardWaypoint[];
  waypointIndex: number;
  pauseTimer: number;
  scanBaseYaw: number;
  investigateTarget: GuardWaypoint | null;
  investigateReached: boolean;
  investigateTimer: number;
  stuckTimer: number;
  alertTimer: number;
  visionRange: number;
  visionHalfAngleRad: number;
  patrolSpeed: number;
  investigateSpeed: number;
  stridePhase: number;
  speedNorm: number;
}

export const GUARD_RADIUS = 0.46;
export const GUARD_VISION_RANGE = 5.5;
export const GUARD_VISION_FOV_DEG = 55;
export const GUARD_PAUSE_DURATION = 1.2;
export const GUARD_INVESTIGATE_SCAN_DURATION = 4.0;
export const GUARD_ALERT_RESET_DURATION = 1.5;
export const COUGH_LURE_RADIUS = 10.5;
export const COUGH_COOLDOWN_MS = 4000;
export const ALERT_IMMUNITY_MS = 1600;
export const LASER_HIT_RADIUS = AGENT_RADIUS * 0.85;

/**
 * 5 strategic low-poly neon lasers anchored flush on real museum walls.
 * Spawn (0, 3.8) is strictly clear of every beam at all times.
 */
export const MUSEUM_LASERS: readonly LaserDef[] = [
  {
    id: 'laser_vault_door',
    mode: 'pulse',
    ax: -1.45,
    az: -1.8,
    bx: 1.45,
    bz: -1.8,
    y: 0.96,
    activeDuration: 2.4,
    offlineDuration: 1.7,
    warningDuration: 0.5,
    phaseOffset: 0.0,
  },
  {
    id: 'laser_vault_sweep',
    mode: 'sweep',
    ax: -3.97,
    az: -3.65,
    bx: 3.97,
    bz: -3.65,
    y: 1.08,
    sweepAxis: 'z',
    sweepAmplitude: 0.52,
    sweepSpeed: 1.15,
    sweepPhase: 0.4,
  },
  {
    id: 'laser_west_sweep',
    mode: 'sweep',
    ax: -7.52,
    az: -2.4,
    bx: -4.53,
    bz: -2.4,
    y: 0.92,
    sweepAxis: 'z',
    sweepAmplitude: 1.65,
    sweepSpeed: 0.95,
    sweepPhase: 0.2,
  },
  {
    id: 'laser_east_sweep',
    mode: 'sweep',
    ax: 4.53,
    az: -2.4,
    bx: 7.52,
    bz: -2.4,
    y: 0.92,
    sweepAxis: 'z',
    sweepAmplitude: 1.65,
    sweepSpeed: 0.95,
    sweepPhase: 2.5,
  },
  {
    id: 'laser_west_box_gate',
    mode: 'pulse',
    ax: -11.4,
    az: -0.55,
    bx: -8.08,
    bz: -0.55,
    y: 0.94,
    activeDuration: 2.1,
    offlineDuration: 1.6,
    warningDuration: 0.5,
    phaseOffset: 1.6,
  },
];

/**
 * 2 patrolling 3D security guards covering the West and East galleries.
 * Both stay safely outside vision range of spawn (0, 3.8) during normal patrol,
 * yet remain within the 10.5-unit Cough lure radius so Eyes can immediately lure them.
 */
export const MUSEUM_GUARDS: readonly GuardDef[] = [
  {
    id: 'guard_west',
    waypoints: [
      { x: -6.0, z: 2.2 },
      { x: -9.6, z: 2.2 },
      { x: -9.6, z: -5.8 },
      { x: -6.0, z: -5.8 },
    ],
    startX: -6.0,
    startZ: 0.6,
    startYaw: 0, // Walking south (+Z) toward (-6.0, 2.2)
    startWaypointIndex: 0,
    visionRange: GUARD_VISION_RANGE,
    visionFovDeg: GUARD_VISION_FOV_DEG,
    patrolSpeed: 2.15,
    investigateSpeed: 2.85,
  },
  {
    id: 'guard_east',
    waypoints: [
      { x: 6.0, z: -5.8 },
      { x: 9.6, z: -5.8 },
      { x: 9.6, z: 2.2 },
      { x: 6.0, z: 2.2 },
    ],
    startX: 6.0,
    startZ: -2.2,
    startYaw: Math.PI, // Walking north (-Z) toward (6.0, -5.8)
    startWaypointIndex: 0,
    visionRange: GUARD_VISION_RANGE,
    visionFovDeg: GUARD_VISION_FOV_DEG,
    patrolSpeed: 2.15,
    investigateSpeed: 2.85,
  },
];

export function createInitialGuardStates(
  defs: readonly GuardDef[] = MUSEUM_GUARDS
): GuardRuntimeState[] {
  return defs.map((def) => ({
    id: def.id,
    x: def.startX,
    z: def.startZ,
    yaw: def.startYaw,
    state: 'patrol',
    waypoints: def.waypoints,
    waypointIndex: def.startWaypointIndex,
    pauseTimer: 0,
    scanBaseYaw: def.startYaw,
    investigateTarget: null,
    investigateReached: false,
    investigateTimer: 0,
    stuckTimer: 0,
    alertTimer: 0,
    visionRange: def.visionRange,
    visionHalfAngleRad: ((def.visionFovDeg * Math.PI) / 180) * 0.5,
    patrolSpeed: def.patrolSpeed,
    investigateSpeed: def.investigateSpeed,
    stridePhase: 0,
    speedNorm: 0,
  }));
}

/**
 * Normalizes an angle delta into [-PI, PI].
 */
export function normalizeAngleDelta(delta: number): number {
  let d = delta;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Evaluates a laser's live position and active/warning/offline status at `elapsedSec`.
 */
export function evaluateLaserState(
  def: LaserDef,
  elapsedSec: number,
  lasersDisabled: boolean
): EvaluatedLaser {
  let ax = def.ax;
  let az = def.az;
  let bx = def.bx;
  let bz = def.bz;

  if (def.mode === 'sweep') {
    const amp = def.sweepAmplitude ?? 0;
    const speed = def.sweepSpeed ?? 1;
    const phase = def.sweepPhase ?? 0;
    const offset = Math.sin(elapsedSec * speed + phase) * amp;
    if (def.sweepAxis === 'x') {
      ax += offset;
      bx += offset;
    } else {
      az += offset;
      bz += offset;
    }
  }

  if (lasersDisabled) {
    return {
      id: def.id,
      mode: def.mode,
      ax,
      az,
      bx,
      bz,
      y: def.y,
      status: 'offline',
      active: false,
      warningPhase: 0,
    };
  }

  if (def.mode === 'sweep') {
    return {
      id: def.id,
      mode: def.mode,
      ax,
      az,
      bx,
      bz,
      y: def.y,
      status: 'active',
      active: true,
      warningPhase: 0,
    };
  }

  // Rhythmic pulsing cycle: [0 .. activeDur) = active, [activeDur .. activeDur + offlineDur) = offline,
  // final `warningDur` (0.5s) before reactivating = warning flicker
  const activeDur = def.activeDuration ?? 2.2;
  const offlineDur = def.offlineDuration ?? 1.6;
  const warningDur = def.warningDuration ?? 0.5;
  const period = activeDur + offlineDur + warningDur;
  const rawPhase = (elapsedSec + (def.phaseOffset ?? 0)) % period;
  const t = rawPhase < 0 ? rawPhase + period : rawPhase;

  if (t < activeDur) {
    return {
      id: def.id,
      mode: def.mode,
      ax,
      az,
      bx,
      bz,
      y: def.y,
      status: 'active',
      active: true,
      warningPhase: 0,
    };
  }
  if (t < activeDur + offlineDur) {
    return {
      id: def.id,
      mode: def.mode,
      ax,
      az,
      bx,
      bz,
      y: def.y,
      status: 'offline',
      active: false,
      warningPhase: 0,
    };
  }
  const warningProgress = warningDur > 0 ? (t - (activeDur + offlineDur)) / warningDur : 1;
  return {
    id: def.id,
    mode: def.mode,
    ax,
    az,
    bx,
    bz,
    y: def.y,
    status: 'warning',
    active: false,
    warningPhase: Math.max(0, Math.min(1, warningProgress)),
  };
}

/**
 * Exact 2D squared distance from point (px, pz) to line segment (ax, az)-(bx, bz).
 */
export function pointToSegmentDistanceSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const abx = bx - ax;
  const abz = bz - az;
  const abLenSq = abx * abx + abz * abz;
  if (abLenSq <= 1e-10) {
    const dx = px - ax;
    const dz = pz - az;
    return dx * dx + dz * dz;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / abLenSq));
  const closestX = ax + t * abx;
  const closestZ = az + t * abz;
  const dx = px - closestX;
  const dz = pz - closestZ;
  return dx * dx + dz * dz;
}

/**
 * Checks whether the agent circle hits any currently active laser beam.
 */
export function findTrippedLaser(
  agentX: number,
  agentZ: number,
  lasers: readonly EvaluatedLaser[],
  hitRadius: number = LASER_HIT_RADIUS
): EvaluatedLaser | null {
  const rSq = hitRadius * hitRadius;
  for (const laser of lasers) {
    if (!laser.active) continue;
    const distSq = pointToSegmentDistanceSq(
      agentX,
      agentZ,
      laser.ax,
      laser.az,
      laser.bx,
      laser.bz
    );
    if (distSq <= rSq) {
      return laser;
    }
  }
  return null;
}

/**
 * Fast 2D slab-method segment-vs-AABB intersection test for t in [0, 1].
 */
export function segmentIntersectsWallAABB(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  wall: WallAABB
): boolean {
  const minX = wall.x - wall.w * 0.5;
  const maxX = wall.x + wall.w * 0.5;
  const minZ = wall.z - wall.d * 0.5;
  const maxZ = wall.z + wall.d * 0.5;

  const dx = x2 - x1;
  const dz = z2 - z1;

  let tMin = 0;
  let tMax = 1;

  if (Math.abs(dx) < 1e-8) {
    if (x1 < minX || x1 > maxX) return false;
  } else {
    const invD = 1 / dx;
    let t1 = (minX - x1) * invD;
    let t2 = (maxX - x1) * invD;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  if (Math.abs(dz) < 1e-8) {
    if (z1 < minZ || z1 > maxZ) return false;
  } else {
    const invD = 1 / dz;
    let t1 = (minZ - z1) * invD;
    let t2 = (maxZ - z1) * invD;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  return tMax >= 0 && tMin <= 1;
}

/**
 * Fast 2D slab-method ray-vs-AABB hit distance along unit direction (dirX, dirZ)
 * up to `maxDist`. Returns exact clipped distance in [0, maxDist] against all
 * full-height occluding walls so 3D volumetric vision cones stop flush at walls.
 */
export function raycastWalls2D(
  originX: number,
  originZ: number,
  dirX: number,
  dirZ: number,
  maxDist: number,
  walls: readonly WallAABB[] = MUSEUM_WALLS
): number {
  let closest = maxDist;

  for (const wall of walls) {
    if (wall.kind === 'pedestal' || wall.h < 2.0) continue;

    const minX = wall.x - wall.w * 0.5;
    const maxX = wall.x + wall.w * 0.5;
    const minZ = wall.z - wall.d * 0.5;
    const maxZ = wall.z + wall.d * 0.5;

    let tMin = 0;
    let tMax = closest;

    if (Math.abs(dirX) < 1e-8) {
      if (originX < minX || originX > maxX) continue;
    } else {
      const invD = 1 / dirX;
      let t1 = (minX - originX) * invD;
      let t2 = (maxX - originX) * invD;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) continue;
    }

    if (Math.abs(dirZ) < 1e-8) {
      if (originZ < minZ || originZ > maxZ) continue;
    } else {
      const invD = 1 / dirZ;
      let t1 = (minZ - originZ) * invD;
      let t2 = (maxZ - originZ) * invD;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) continue;
    }

    if (tMin >= 0 && tMin < closest) {
      closest = tMin;
    }
  }

  return closest;
}

/**
 * Returns true if there is an unobstructed line of sight between (x1, z1) and (x2, z2)
 * against all full-height museum walls (excluding low pedestals < 2.0m).
 */
export function hasUnobstructedLineOfSight(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  walls: readonly WallAABB[] = MUSEUM_WALLS
): boolean {
  for (const wall of walls) {
    if (wall.kind === 'pedestal' || wall.h < 2.0) continue;
    if (segmentIntersectsWallAABB(x1, z1, x2, z2, wall)) {
      return false;
    }
  }
  return true;
}

/**
 * Checks whether the agent at (agentX, agentZ) is spotted by a guard's volumetric vision cone
 * with true wall-occluded line-of-sight verification.
 */
export function isAgentSpottedByGuard(
  guard: Pick<GuardRuntimeState, 'x' | 'z' | 'yaw' | 'visionRange' | 'visionHalfAngleRad'>,
  agentX: number,
  agentZ: number,
  walls: readonly WallAABB[] = MUSEUM_WALLS
): boolean {
  const dx = agentX - guard.x;
  const dz = agentZ - guard.z;
  const distSq = dx * dx + dz * dz;
  if (distSq > guard.visionRange * guard.visionRange) {
    return false;
  }
  if (distSq < 1e-6) {
    return true;
  }

  const dist = Math.sqrt(distSq);
  const fwdX = Math.sin(guard.yaw);
  const fwdZ = Math.cos(guard.yaw);
  const dot = (dx * fwdX + dz * fwdZ) / dist;
  const cosLimit = Math.cos(guard.visionHalfAngleRad);
  if (dot < cosLimit) {
    return false;
  }

  return hasUnobstructedLineOfSight(guard.x, guard.z, agentX, agentZ, walls);
}

/**
 * Alerts any non-alert guards within `lureRadius` (10.5 units) of a cough sound
 * to snap into 'investigate' mode and march directly toward the cough origin.
 * Returns the list of lured guard IDs.
 */
export function triggerCoughLure(
  guards: GuardRuntimeState[],
  coughX: number,
  coughZ: number,
  lureRadius: number = COUGH_LURE_RADIUS
): string[] {
  const luredIds: string[] = [];
  const rSq = lureRadius * lureRadius;
  for (const guard of guards) {
    if (guard.state === 'alert') continue;
    const dx = coughX - guard.x;
    const dz = coughZ - guard.z;
    if (dx * dx + dz * dz <= rSq) {
      guard.state = 'investigate';
      guard.investigateTarget = { x: coughX, z: coughZ };
      guard.investigateReached = false;
      guard.investigateTimer = 0;
      guard.stuckTimer = 0;
      guard.pauseTimer = 0;
      if (dx * dx + dz * dz > 1e-4) {
        guard.yaw = Math.atan2(dx, dz);
        guard.scanBaseYaw = guard.yaw;
      }
      luredIds.push(guard.id);
    }
  }
  return luredIds;
}

/**
 * Advances all guard AI state machines (patrol, investigate, alert) with wall-sliding movement
 * and returns the first guard that spots the agent (if `canDetectAgent` is true).
 */
export function stepGuardsAI(
  guards: GuardRuntimeState[],
  dt: number,
  agentX: number,
  agentZ: number,
  canDetectAgent: boolean,
  walls: readonly WallAABB[] = MUSEUM_WALLS
): GuardRuntimeState | null {
  const safeDt = Math.max(0, Math.min(dt, 0.05));
  let spottingGuard: GuardRuntimeState | null = null;

  for (const guard of guards) {
    let moveSpeed = 0;

    if (guard.state === 'alert') {
      guard.alertTimer = Math.max(0, guard.alertTimer - safeDt);
      // Face the agent briefly during alert stun
      const dx = agentX - guard.x;
      const dz = agentZ - guard.z;
      if (dx * dx + dz * dz > 1e-4) {
        const targetYaw = Math.atan2(dx, dz);
        guard.yaw += normalizeAngleDelta(targetYaw - guard.yaw) * (1 - Math.exp(-10 * safeDt));
      }
      if (guard.alertTimer <= 0) {
        guard.state = 'patrol';
        guard.investigateTarget = null;
        guard.investigateReached = false;
        guard.pauseTimer = 0.25;
        guard.scanBaseYaw = guard.yaw;
      }
    } else if (guard.state === 'investigate' && guard.investigateTarget) {
      if (!guard.investigateReached) {
        const dx = guard.investigateTarget.x - guard.x;
        const dz = guard.investigateTarget.z - guard.z;
        const dist = Math.hypot(dx, dz);

        if (dist <= 0.78) {
          guard.investigateReached = true;
          guard.investigateTimer = GUARD_INVESTIGATE_SCAN_DURATION;
          guard.scanBaseYaw = guard.yaw;
        } else {
          const desiredYaw = Math.atan2(dx, dz);
          guard.yaw += normalizeAngleDelta(desiredYaw - guard.yaw) * (1 - Math.exp(-9 * safeDt));
          const vx = (dx / dist) * guard.investigateSpeed;
          const vz = (dz / dist) * guard.investigateSpeed;
          const prevX = guard.x;
          const prevZ = guard.z;
          const moved = moveAgentWithWallSlide(
            guard.x,
            guard.z,
            vx,
            vz,
            safeDt,
            GUARD_RADIUS,
            walls
          );
          guard.x = moved.x;
          guard.z = moved.z;
          const stepDist = Math.hypot(guard.x - prevX, guard.z - prevZ);
          moveSpeed = safeDt > 1e-5 ? stepDist / safeDt : 0;

          // If blocked by a wall around a corner for > 0.85s, stop and look around suspiciously
          if (moved.bumped && stepDist < guard.investigateSpeed * safeDt * 0.22) {
            guard.stuckTimer += safeDt;
            if (guard.stuckTimer >= 0.85) {
              guard.investigateReached = true;
              guard.investigateTimer = GUARD_INVESTIGATE_SCAN_DURATION;
              guard.scanBaseYaw = desiredYaw;
            }
          } else {
            guard.stuckTimer = Math.max(0, guard.stuckTimer - safeDt * 0.5);
          }
        }
      } else {
        // Suspiciously look left & right for 4 seconds, then resume patrol
        guard.investigateTimer -= safeDt;
        const scanElapsed = GUARD_INVESTIGATE_SCAN_DURATION - guard.investigateTimer;
        const desiredYaw = guard.scanBaseYaw + Math.sin(scanElapsed * 2.15) * 0.95;
        guard.yaw += normalizeAngleDelta(desiredYaw - guard.yaw) * (1 - Math.exp(-7 * safeDt));

        if (guard.investigateTimer <= 0) {
          guard.state = 'patrol';
          guard.investigateTarget = null;
          guard.investigateReached = false;
          // Pick closest patrol waypoint so guard returns smoothly without backtracking awkwardly
          let bestIdx = 0;
          let bestDistSq = Infinity;
          guard.waypoints.forEach((wp, idx) => {
            const dSq = (wp.x - guard.x) ** 2 + (wp.z - guard.z) ** 2;
            if (dSq < bestDistSq) {
              bestDistSq = dSq;
              bestIdx = idx;
            }
          });
          guard.waypointIndex = bestIdx;
          guard.pauseTimer = 0;
        }
      }
    } else {
      // Patrol along closed waypoints with 1.2s corner scan pauses
      const wp = guard.waypoints[guard.waypointIndex];
      if (guard.pauseTimer > 0) {
        guard.pauseTimer = Math.max(0, guard.pauseTimer - safeDt);
        const scanProgress = GUARD_PAUSE_DURATION - guard.pauseTimer;
        const desiredYaw = guard.scanBaseYaw + Math.sin(scanProgress * 3.1) * 0.58;
        guard.yaw += normalizeAngleDelta(desiredYaw - guard.yaw) * (1 - Math.exp(-6.5 * safeDt));
      } else if (wp) {
        const dx = wp.x - guard.x;
        const dz = wp.z - guard.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= 0.25) {
          guard.waypointIndex = (guard.waypointIndex + 1) % guard.waypoints.length;
          guard.pauseTimer = GUARD_PAUSE_DURATION;
          guard.scanBaseYaw = guard.yaw;
        } else {
          const desiredYaw = Math.atan2(dx, dz);
          guard.yaw += normalizeAngleDelta(desiredYaw - guard.yaw) * (1 - Math.exp(-7.5 * safeDt));
          const vx = (dx / dist) * guard.patrolSpeed;
          const vz = (dz / dist) * guard.patrolSpeed;
          const prevX = guard.x;
          const prevZ = guard.z;
          const moved = moveAgentWithWallSlide(
            guard.x,
            guard.z,
            vx,
            vz,
            safeDt,
            GUARD_RADIUS,
            walls
          );
          guard.x = moved.x;
          guard.z = moved.z;
          const stepDist = Math.hypot(guard.x - prevX, guard.z - prevZ);
          moveSpeed = safeDt > 1e-5 ? stepDist / safeDt : 0;
        }
      }
    }

    // Smooth stride animation parameters
    const targetNorm = Math.min(1, moveSpeed / guard.investigateSpeed);
    guard.speedNorm += (targetNorm - guard.speedNorm) * (1 - Math.exp(-10 * safeDt));
    if (guard.speedNorm > 0.04) {
      guard.stridePhase += safeDt * (6.2 + guard.speedNorm * 4.4);
    }

    // Vision cone check against agent (true wall-occluded LOS)
    if (
      canDetectAgent &&
      !spottingGuard &&
      guard.state !== 'alert' &&
      isAgentSpottedByGuard(guard, agentX, agentZ, walls)
    ) {
      guard.state = 'alert';
      guard.alertTimer = GUARD_ALERT_RESET_DURATION;
      guard.investigateTarget = null;
      guard.investigateReached = false;
      spottingGuard = guard;
    }
  }

  return spottingGuard;
}
