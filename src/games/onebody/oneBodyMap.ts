export type OneBodyRole = 'eyes' | 'legs' | 'hands';

export type OneBodyStationId =
  | 'laser_box'
  | 'keypad'
  | 'vault_lock'
  | 'diamond_case';

export interface WallAABB {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  /** Decorative pedestal colliders are shorter and excluded from full-height wall mesh generation */
  kind?: 'perimeter' | 'interior' | 'vault' | 'pedestal';
}

export interface StationDef {
  id: OneBodyStationId;
  x: number;
  z: number;
  /** World Y height of the focal target for macro close-up camera */
  focusY: number;
  /** Unit normal direction the front of the station faces (XZ plane) */
  normalX: number;
  normalZ: number;
  /** Facing Y rotation in radians (0 = +Z) */
  rotationY: number;
  /** Distance from station center to place the Hands macro camera along the station normal */
  cameraDist: number;
  /** Camera Y height for macro close-up */
  cameraY: number;
  /** Subtle lateral offset for dramatic 3/4 macro framing */
  cameraSideOffset: number;
  accentHex: number;
}

export interface ExitZoneDef {
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface AgentSpawnDef {
  x: number;
  z: number;
  /** Radians: 0 = +Z, Math.PI = -Z (facing north toward the vault) */
  yaw: number;
}

export interface AgentMoveResult {
  x: number;
  z: number;
  vx: number;
  vz: number;
  bumped: boolean;
  bumpNormalX: number;
  bumpNormalZ: number;
  bumpedWallId: string | null;
}

export interface StationProximityResult {
  station: StationDef;
  distance: number;
}

export interface SurveillanceCameraParams {
  fov: number;
  x: number;
  y: number;
  z: number;
  lookX: number;
  lookY: number;
  lookZ: number;
}

export const MAP_WIDTH = 24;
export const MAP_DEPTH = 18;
export const WALL_HEIGHT = 3.2;
export const AGENT_RADIUS = 0.46;
export const STATION_INTERACT_RADIUS = 2.5;
export const AGENT_MAX_SPEED = 5.4;

export const AGENT_SPAWN: AgentSpawnDef = {
  x: 0,
  z: 3.8,
  yaw: Math.PI, // Facing north (-Z) straight toward the central diamond vault
};

export const EXIT_ZONE: ExitZoneDef = {
  x: 0,
  z: 6.85,
  w: 3.6,
  d: 2.1,
};

/**
 * Single source of truth for the 24x18 Neon Museum layout.
 * All corridors are >= 2.8 units wide so the blind Legs player can slide
 * smoothly along every wall without snagging.
 */
export const MUSEUM_WALLS: readonly WallAABB[] = [
  // Outer perimeter walls (24 x 18 footprint: x in [-12, 12], z in [-9, 9])
  { id: 'wall_north', x: 0, z: -8.7, w: 24, d: 0.6, h: WALL_HEIGHT, kind: 'perimeter' },
  { id: 'wall_south', x: 0, z: 8.7, w: 24, d: 0.6, h: WALL_HEIGHT, kind: 'perimeter' },
  { id: 'wall_west', x: -11.7, z: 0, w: 0.6, d: 18, h: WALL_HEIGHT, kind: 'perimeter' },
  { id: 'wall_east', x: 11.7, z: 0, w: 0.6, d: 18, h: WALL_HEIGHT, kind: 'perimeter' },

  // Central Vault Chamber (recessed against the North perimeter, grand 2.9-unit south doorway)
  { id: 'vault_west', x: -4.25, z: -5.1, w: 0.56, d: 6.6, h: WALL_HEIGHT, kind: 'vault' },
  { id: 'vault_east', x: 4.25, z: -5.1, w: 0.56, d: 6.6, h: WALL_HEIGHT, kind: 'vault' },
  { id: 'vault_front_left', x: -2.95, z: -1.8, w: 3.0, d: 0.56, h: WALL_HEIGHT, kind: 'vault' },
  { id: 'vault_front_right', x: 2.95, z: -1.8, w: 3.0, d: 0.56, h: WALL_HEIGHT, kind: 'vault' },

  // West & East Gallery Partitions (wide 3.0+ unit flanking corridors)
  { id: 'gallery_west_div', x: -7.8, z: -2.4, w: 0.56, d: 4.4, h: 2.85, kind: 'interior' },
  { id: 'gallery_east_div', x: 7.8, z: -2.4, w: 0.56, d: 4.4, h: 2.85, kind: 'interior' },

  // South Foyer Architectural Partitions (framing the central runway & extraction pad)
  { id: 'foyer_sw', x: -5.6, z: 4.6, w: 3.4, d: 0.56, h: 2.65, kind: 'interior' },
  { id: 'foyer_se', x: 5.6, z: 4.6, w: 3.4, d: 0.56, h: 2.65, kind: 'interior' },

  // Central Diamond Pedestal collision footprint (prevents walking through the glass vitrine)
  { id: 'pedestal_diamond', x: 0, z: -5.3, w: 1.7, d: 1.7, h: 1.25, kind: 'pedestal' },
];

/**
 * Dynamic armored blast door sealing the Vault doorway (x in [-1.45, 1.45], z = -1.8)
 * until BOTH `keypad` and `vault_lock` stations are solved in Step 3.
 */
export const VAULT_DOOR_WALL: WallAABB = {
  id: 'vault_door',
  x: 0,
  z: -1.8,
  w: 2.9,
  d: 0.44,
  h: WALL_HEIGHT - 0.52,
  kind: 'vault',
};

const WALLS_WITH_CLOSED_VAULT: readonly WallAABB[] = [...MUSEUM_WALLS, VAULT_DOOR_WALL];

/**
 * Zero-allocation lookup returning the active museum collision & occlusion walls
 * depending on whether the Vault Blast Door is currently open.
 */
export function getActiveMuseumWalls(vaultDoorOpen: boolean): readonly WallAABB[] {
  return vaultDoorOpen ? MUSEUM_WALLS : WALLS_WITH_CLOSED_VAULT;
}

export const MUSEUM_STATIONS: readonly StationDef[] = [
  {
    id: 'laser_box',
    x: -11.12,
    z: -2.4,
    focusY: 1.55,
    normalX: 1,
    normalZ: 0,
    rotationY: Math.PI / 2,
    cameraDist: 1.78,
    cameraY: 1.62,
    cameraSideOffset: 0.28,
    accentHex: 0xff7a1a,
  },
  {
    id: 'keypad',
    x: 2.55,
    z: -1.36,
    focusY: 1.48,
    normalX: 0,
    normalZ: 1,
    rotationY: 0,
    cameraDist: 1.55,
    cameraY: 1.54,
    cameraSideOffset: 0.24,
    accentHex: 0x22d3ee,
  },
  {
    id: 'vault_lock',
    x: -2.55,
    z: -1.36,
    focusY: 1.48,
    normalX: 0,
    normalZ: 1,
    rotationY: 0,
    cameraDist: 1.75,
    cameraY: 1.52,
    cameraSideOffset: -0.28,
    accentHex: 0xf59e0b,
  },
  {
    id: 'diamond_case',
    x: 0,
    z: -5.3,
    focusY: 1.62,
    normalX: 0,
    normalZ: 1,
    rotationY: 0,
    cameraDist: 2.45,
    cameraY: 2.02,
    cameraSideOffset: 0.55,
    accentHex: 0x38bdf8,
  },
];

/**
 * Checks whether a circle at (cx, cz) with given radius overlaps a wall AABB.
 */
export function circleIntersectsWall(
  cx: number,
  cz: number,
  radius: number,
  wall: WallAABB
): boolean {
  const halfW = wall.w * 0.5;
  const halfD = wall.d * 0.5;
  const closestX = Math.max(wall.x - halfW, Math.min(cx, wall.x + halfW));
  const closestZ = Math.max(wall.z - halfD, Math.min(cz, wall.z + halfD));
  const dx = cx - closestX;
  const dz = cz - closestZ;
  return dx * dx + dz * dz < radius * radius;
}

/**
 * Resolves circle-vs-AABB penetration for a single circle against all walls.
 */
function resolveCircleAgainstWalls(
  x: number,
  z: number,
  radius: number,
  walls: readonly WallAABB[]
): {
  x: number;
  z: number;
  hit: boolean;
  normalX: number;
  normalZ: number;
  wallId: string | null;
} {
  let rx = x;
  let rz = z;
  let hit = false;
  let normalX = 0;
  let normalZ = 0;
  let wallId: string | null = null;

  for (const wall of walls) {
    const halfW = wall.w * 0.5;
    const halfD = wall.d * 0.5;
    const minX = wall.x - halfW;
    const maxX = wall.x + halfW;
    const minZ = wall.z - halfD;
    const maxZ = wall.z + halfD;

    const closestX = Math.max(minX, Math.min(rx, maxX));
    const closestZ = Math.max(minZ, Math.min(rz, maxZ));
    const dx = rx - closestX;
    const dz = rz - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      hit = true;
      wallId = wall.id;
      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;
        const push = radius - dist + 1e-4;
        rx += nx * push;
        rz += nz * push;
        normalX += nx;
        normalZ += nz;
      } else {
        // Center is inside the box — push out along shallowest axis
        const penLeft = Math.abs(rx - minX);
        const penRight = Math.abs(maxX - rx);
        const penTop = Math.abs(rz - minZ);
        const penBottom = Math.abs(maxZ - rz);
        const minPen = Math.min(penLeft, penRight, penTop, penBottom);
        if (minPen === penLeft) {
          rx = minX - radius - 1e-4;
          normalX -= 1;
        } else if (minPen === penRight) {
          rx = maxX + radius + 1e-4;
          normalX += 1;
        } else if (minPen === penTop) {
          rz = minZ - radius - 1e-4;
          normalZ -= 1;
        } else {
          rz = maxZ + radius + 1e-4;
          normalZ += 1;
        }
      }
    }
  }

  if (hit) {
    const len = Math.hypot(normalX, normalZ);
    if (len > 1e-6) {
      normalX /= len;
      normalZ /= len;
    }
  }

  return { x: rx, z: rz, hit, normalX, normalZ, wallId };
}

/**
 * Independent X then Z wall-sliding movement against museum AABBs.
 * Guarantees smooth corner gliding and exact impact normal for blind wall-bump FX.
 */
export function moveAgentWithWallSlide(
  x: number,
  z: number,
  vx: number,
  vz: number,
  dt: number,
  radius: number = AGENT_RADIUS,
  walls: readonly WallAABB[] = MUSEUM_WALLS
): AgentMoveResult {
  const safeDt = Math.max(0, Math.min(dt, 0.05));
  let nextX = x;
  let nextZ = z;
  let nextVx = vx;
  let nextVz = vz;
  let bumped = false;
  let bumpNormalX = 0;
  let bumpNormalZ = 0;
  let bumpedWallId: string | null = null;

  // Step 1: Resolve X axis independently
  if (Math.abs(vx) > 1e-6) {
    const resX = resolveCircleAgainstWalls(nextX + vx * safeDt, nextZ, radius, walls);
    nextX = resX.x;
    nextZ = resX.z;
    if (resX.hit) {
      bumped = true;
      bumpNormalX += resX.normalX;
      bumpNormalZ += resX.normalZ;
      bumpedWallId = resX.wallId;
      if (resX.normalX * vx < 0) {
        nextVx = 0;
      }
    }
  }

  // Step 2: Resolve Z axis independently
  if (Math.abs(vz) > 1e-6) {
    const resZ = resolveCircleAgainstWalls(nextX, nextZ + vz * safeDt, radius, walls);
    nextX = resZ.x;
    nextZ = resZ.z;
    if (resZ.hit) {
      bumped = true;
      bumpNormalX += resZ.normalX;
      bumpNormalZ += resZ.normalZ;
      bumpedWallId = resZ.wallId ?? bumpedWallId;
      if (resZ.normalZ * vz < 0) {
        nextVz = 0;
      }
    }
  }

  // Final safety pass in case of compound corner overlap
  const finalCheck = resolveCircleAgainstWalls(nextX, nextZ, radius, walls);
  if (finalCheck.hit) {
    nextX = finalCheck.x;
    nextZ = finalCheck.z;
    bumped = true;
    bumpNormalX += finalCheck.normalX;
    bumpNormalZ += finalCheck.normalZ;
    bumpedWallId = finalCheck.wallId ?? bumpedWallId;
  }

  if (bumped) {
    const len = Math.hypot(bumpNormalX, bumpNormalZ);
    if (len > 1e-6) {
      bumpNormalX /= len;
      bumpNormalZ /= len;
    }
  }

  // Clamp strictly inside outer museum floor bounds
  const boundX = MAP_WIDTH * 0.5 - 0.6 - radius;
  const boundZ = MAP_DEPTH * 0.5 - 0.6 - radius;
  nextX = Math.max(-boundX, Math.min(boundX, nextX));
  nextZ = Math.max(-boundZ, Math.min(boundZ, nextZ));

  return {
    x: nextX,
    z: nextZ,
    vx: nextVx,
    vz: nextVz,
    bumped,
    bumpNormalX,
    bumpNormalZ,
    bumpedWallId,
  };
}

/**
 * Finds the nearest interactive station within `maxDistance` (default 2.5 units).
 */
export function findNearestStation(
  x: number,
  z: number,
  stations: readonly StationDef[] = MUSEUM_STATIONS,
  maxDistance: number = STATION_INTERACT_RADIUS
): StationProximityResult | null {
  let best: StationProximityResult | null = null;
  for (const station of stations) {
    const dist = Math.hypot(x - station.x, z - station.z);
    if (dist <= maxDistance && (!best || dist < best.distance)) {
      best = { station, distance: dist };
    }
  }
  return best;
}

/**
 * Computes aspect-adaptive elevated 3D surveillance camera parameters for "Les Yeux"
 * so the ENTIRE 24x18 museum stays framed cleanly on both desktop widescreen and portrait mobile.
 */
export function computeSurveillanceCameraParams(
  aspect: number,
  mapW: number = MAP_WIDTH,
  mapD: number = MAP_DEPTH
): SurveillanceCameraParams {
  const safeAspect = Math.max(0.38, Math.min(aspect, 2.8));
  const isPortrait = safeAspect < 0.88;
  const fov = isPortrait ? 46 : 40;
  const vFovRad = (fov * Math.PI) / 180;
  const tanHalfV = Math.tan(vFovRad * 0.5);
  const tanHalfH = tanHalfV * safeAspect;

  // Pitch from horizontal: slightly steeper on portrait so the full width fills nicely without top/bottom HUD clash
  const pitchRad = isPortrait ? (64 * Math.PI) / 180 : (58 * Math.PI) / 180;

  // Add breathing room for outer glowing cornices and top/bottom HUD overlays
  const paddedW = mapW + (isPortrait ? 3.2 : 4.2);
  const paddedD = mapD + (isPortrait ? 5.6 : 5.8);

  // Projected vertical span from a tilted overhead camera
  const projectedVerticalHalf =
    paddedD * 0.5 * Math.sin(pitchRad) + WALL_HEIGHT * 0.55 * Math.cos(pitchRad);

  const distForHeight = projectedVerticalHalf / tanHalfV;
  // Perspective foreshortening on the closer south edge needs a small safety multiplier
  const distForWidth = (paddedW * 0.54) / tanHalfH;
  const distance = Math.max(distForHeight, distForWidth);

  const lookZ = isPortrait ? -0.25 : -0.35;
  const y = distance * Math.sin(pitchRad);
  const z = lookZ + distance * Math.cos(pitchRad);

  return {
    fov,
    x: 0,
    y,
    z,
    lookX: 0,
    lookY: 0,
    lookZ,
  };
}
