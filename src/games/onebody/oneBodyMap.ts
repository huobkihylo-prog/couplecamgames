export type OneBodyRole = 'eyes' | 'legs' | 'hands';

export type OneBodyMapId = 'museum' | 'bank' | 'lab' | 'penthouse' | 'riad';
export type OneBodyMapChoice = 'random' | OneBodyMapId;

export type OneBodyStationId =
  | 'laser_box'
  | 'keypad'
  | 'vault_lock'
  | 'diamond_case';

export type LaserMode = 'sweep' | 'pulse';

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

export interface OneBodyMapTheme {
  architectureStyle: 'museum' | 'bank' | 'lab' | 'penthouse' | 'riad';
  bgHex: number;
  floorRoughness: number;
  floorMetalness: number;
  wallColorHex: number;
  vaultWallColorHex: number;
  baseboardColorHex: number;
  primaryNeonHex: number;
  secondaryNeonHex: number;
  vaultNeonHex: number;
  vaultDoorLightHex: number;
  diamondLightHex: number;
  dustPalette: readonly [number, number, number];
}

export interface OneBodyMapDef {
  id: OneBodyMapId;
  icon: string;
  names: {
    fr: string;
    en: string;
    ar: string;
  };
  width: number;
  depth: number;
  wallHeight: number;
  spawn: AgentSpawnDef;
  exitZone: ExitZoneDef;
  walls: readonly WallAABB[];
  vaultDoor: WallAABB;
  stations: readonly StationDef[];
  lasers: readonly LaserDef[];
  guards: readonly GuardDef[];
  theme: OneBodyMapTheme;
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

const DEFAULT_GUARD_VISION_RANGE = 5.5;
const DEFAULT_GUARD_VISION_FOV_DEG = 55;
const DEFAULT_GUARD_PATROL_SPEED = 2.15;
const DEFAULT_GUARD_INVESTIGATE_SPEED = 2.85;

// ============================================================================
// MAP #1 — NEON MUSEUM (100% unchanged geometry, lasers, guards & spawn)
// ============================================================================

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
    startYaw: 0,
    startWaypointIndex: 0,
    visionRange: DEFAULT_GUARD_VISION_RANGE,
    visionFovDeg: DEFAULT_GUARD_VISION_FOV_DEG,
    patrolSpeed: DEFAULT_GUARD_PATROL_SPEED,
    investigateSpeed: DEFAULT_GUARD_INVESTIGATE_SPEED,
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
    startYaw: Math.PI,
    startWaypointIndex: 0,
    visionRange: DEFAULT_GUARD_VISION_RANGE,
    visionFovDeg: DEFAULT_GUARD_VISION_FOV_DEG,
    patrolSpeed: DEFAULT_GUARD_PATROL_SPEED,
    investigateSpeed: DEFAULT_GUARD_INVESTIGATE_SPEED,
  },
];

// ============================================================================
// MAP #2 — CYBER BANK (Royal Sapphire Marble & 24K Gold Vault)
// ============================================================================

export const BANK_SPAWN: AgentSpawnDef = {
  x: -8.5,
  z: 6.8,
  yaw: Math.PI, // Facing north (-Z) cleanly inside the South-West lobby entry
};

export const BANK_EXIT_ZONE: ExitZoneDef = {
  x: 8.5,
  z: 6.8,
  w: 3.4,
  d: 2.0,
};

export const BANK_WALLS: readonly WallAABB[] = [
  // Outer perimeter walls (24 x 18 footprint: x in [-12, 12], z in [-9, 9])
  { id: 'wall_north', x: 0, z: -8.7, w: 24, d: 0.6, h: WALL_HEIGHT, kind: 'perimeter' },
  { id: 'wall_south', x: 0, z: 8.7, w: 24, d: 0.6, h: WALL_HEIGHT, kind: 'perimeter' },
  { id: 'wall_west', x: -11.7, z: 0, w: 0.6, d: 18, h: WALL_HEIGHT, kind: 'perimeter' },
  { id: 'wall_east', x: 11.7, z: 0, w: 0.6, d: 18, h: WALL_HEIGHT, kind: 'perimeter' },

  // North Armored Bank Vault (flush 2.4-unit doorway at x in [-1.2, +1.2], z = -2.7)
  { id: 'bank_vault_west', x: -4.5, z: -5.7, w: 0.6, d: 6.0, h: WALL_HEIGHT, kind: 'vault' },
  { id: 'bank_vault_east', x: 4.5, z: -5.7, w: 0.6, d: 6.0, h: WALL_HEIGHT, kind: 'vault' },
  { id: 'bank_vault_front_left', x: -3.0, z: -2.7, w: 3.6, d: 0.6, h: WALL_HEIGHT, kind: 'vault' },
  { id: 'bank_vault_front_right', x: 3.0, z: -2.7, w: 3.6, d: 0.6, h: WALL_HEIGHT, kind: 'vault' },

  // West & East Wing Dividers
  { id: 'bank_west_div', x: -5.2, z: 3.2, w: 0.7, d: 4.0, h: 2.9, kind: 'interior' },
  { id: 'bank_east_div', x: 5.2, z: 3.2, w: 0.7, d: 4.0, h: 2.9, kind: 'interior' },

  // Central Bank Security Island
  { id: 'bank_security_island', x: 0, z: 3.2, w: 3.2, d: 1.6, h: 2.75, kind: 'interior' },

  // Diamond Pedestal collider inside the Armored Bank Vault
  { id: 'pedestal_diamond', x: 0, z: -6.2, w: 1.7, d: 1.7, h: 1.25, kind: 'pedestal' },
];

export const BANK_VAULT_DOOR_WALL: WallAABB = {
  id: 'vault_door',
  x: 0,
  z: -2.7,
  w: 2.4,
  d: 0.5,
  h: WALL_HEIGHT - 0.52,
  kind: 'vault',
};

export const BANK_STATIONS: readonly StationDef[] = [
  {
    id: 'laser_box',
    x: -11.1,
    z: 2.6,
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
    x: 11.1,
    z: 2.6,
    focusY: 1.48,
    normalX: -1,
    normalZ: 0,
    rotationY: -Math.PI / 2,
    cameraDist: 1.55,
    cameraY: 1.54,
    cameraSideOffset: 0.24,
    accentHex: 0x22d3ee,
  },
  {
    id: 'vault_lock',
    x: 2.4,
    z: -2.0,
    focusY: 1.48,
    normalX: 0,
    normalZ: 1,
    rotationY: 0,
    cameraDist: 1.75,
    cameraY: 1.52,
    cameraSideOffset: -0.28,
    accentHex: 0xe5b53b,
  },
  {
    id: 'diamond_case',
    x: 0,
    z: -6.2,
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

export const BANK_LASERS: readonly LaserDef[] = [
  {
    id: 'bank_laser_west_entry',
    mode: 'pulse',
    ax: -11.4,
    az: 4.8,
    bx: -5.55,
    bz: 4.8,
    y: 0.96,
    activeDuration: 2.4,
    offlineDuration: 2.2,
    warningDuration: 0.5,
    phaseOffset: 0.0,
  },
  {
    id: 'bank_laser_east_entry',
    mode: 'pulse',
    ax: 5.55,
    az: 4.8,
    bx: 11.4,
    bz: 4.8,
    y: 0.96,
    activeDuration: 2.4,
    offlineDuration: 2.2,
    warningDuration: 0.5,
    phaseOffset: 2.3,
  },
  {
    id: 'bank_laser_center_left',
    mode: 'sweep',
    ax: -4.85,
    az: 3.2,
    bx: -1.6,
    bz: 3.2,
    y: 0.94,
    sweepAxis: 'z',
    sweepAmplitude: 1.0,
    sweepSpeed: 0.9,
    sweepPhase: 0.0,
  },
  {
    id: 'bank_laser_center_right',
    mode: 'sweep',
    ax: 1.6,
    az: 3.2,
    bx: 4.85,
    bz: 3.2,
    y: 0.94,
    sweepAxis: 'z',
    sweepAmplitude: 1.0,
    sweepSpeed: 0.9,
    sweepPhase: Math.PI,
  },
];

export const BANK_GUARDS: readonly GuardDef[] = [
  {
    id: 'bank_guard_west',
    waypoints: [
      { x: -9.4, z: -5.8 },
      { x: -7.0, z: -5.8 },
      { x: -7.0, z: 4.2 },
      { x: -9.4, z: 4.2 },
    ],
    startX: -9.4,
    startZ: -5.8,
    startYaw: Math.PI * 0.5, // Walking east toward (-7.0, -5.8)
    startWaypointIndex: 1,
    visionRange: DEFAULT_GUARD_VISION_RANGE,
    visionFovDeg: DEFAULT_GUARD_VISION_FOV_DEG,
    patrolSpeed: DEFAULT_GUARD_PATROL_SPEED,
    investigateSpeed: DEFAULT_GUARD_INVESTIGATE_SPEED,
  },
  {
    id: 'bank_guard_concourse',
    waypoints: [
      { x: -3.5, z: -1.2 },
      { x: 8.5, z: -1.2 },
      { x: 8.5, z: 0.2 },
      { x: -3.5, z: 0.2 },
    ],
    startX: 2.5,
    startZ: -1.2,
    startYaw: Math.PI * 0.5, // Walking east toward (8.5, -1.2)
    startWaypointIndex: 1,
    visionRange: DEFAULT_GUARD_VISION_RANGE,
    visionFovDeg: DEFAULT_GUARD_VISION_FOV_DEG,
    patrolSpeed: DEFAULT_GUARD_PATROL_SPEED,
    investigateSpeed: DEFAULT_GUARD_INVESTIGATE_SPEED,
  },
];

// ============================================================================
// MAP #3: SECRET LAB ("Labo Secret" / "Secret Lab" / "المختبر السري")
// Bio-cyber wrap-around laboratory with central glass Bio-Server Core & SE Vault
// ============================================================================

export const LAB_SPAWN: AgentSpawnDef = {
  x: -9.5,
  z: 6.2,
  yaw: Math.PI * 0.5, // Facing East out of the protected SW Entry Airlock
};

export const LAB_EXIT_ZONE: ExitZoneDef = {
  x: -9.4,
  z: -6.6,
  w: 3.0,
  d: 2.6,
};

export const LAB_WALLS: readonly WallAABB[] = [
  // Sealed 24 x 18 outer perimeter (thickness 0.6)
  { id: 'wall_north', x: 0, z: -8.7, w: 24, d: 0.6, h: WALL_HEIGHT, kind: 'perimeter' },
  { id: 'wall_south', x: 0, z: 8.7, w: 24, d: 0.6, h: WALL_HEIGHT, kind: 'perimeter' },
  { id: 'wall_west', x: -11.7, z: 0, w: 0.6, d: 18, h: WALL_HEIGHT, kind: 'perimeter' },
  { id: 'wall_east', x: 11.7, z: 0, w: 0.6, d: 18, h: WALL_HEIGHT, kind: 'perimeter' },

  // Central Bio-Server Core Island (solid AABB rendered as glass-walled holographic mainframe)
  { id: 'lab_bio_core', x: -2.2, z: -0.4, w: 6.8, d: 4.4, h: WALL_HEIGHT, kind: 'interior' },

  // South-East Containment Vault Walls (north wall + west front-top & front-bottom framing vertical Z-door)
  { id: 'lab_vault_north', x: 8.1, z: 1.2, w: 6.6, d: 0.6, h: WALL_HEIGHT, kind: 'vault' },
  { id: 'lab_vault_west_top', x: 4.8, z: 2.35, w: 0.6, d: 2.3, h: WALL_HEIGHT, kind: 'vault' },
  { id: 'lab_vault_west_bottom', x: 4.8, z: 7.25, w: 0.6, d: 2.3, h: WALL_HEIGHT, kind: 'vault' },

  // North-West Decontamination Wall (flush to north wall; 3.2-unit passage to core)
  { id: 'lab_nw_decon', x: -6.2, z: -7.25, w: 0.6, d: 2.9, h: WALL_HEIGHT, kind: 'interior' },

  // South-West Airlock Divider (flush to west wall; shields spawn with 3.3-unit passage to core)
  { id: 'lab_sw_airlock', x: -10.3, z: 2.4, w: 2.8, d: 0.6, h: WALL_HEIGHT, kind: 'interior' },

  // North-East Research Partition (flush to north wall; frames NE Research Bay)
  { id: 'lab_ne_partition', x: 4.8, z: -6.6, w: 0.6, d: 4.2, h: WALL_HEIGHT, kind: 'interior' },

  // South Cryo Divider (flush to south wall; 3.1-unit passage under core)
  { id: 'lab_south_cryo', x: -2.2, z: 6.8, w: 0.6, d: 3.8, h: WALL_HEIGHT, kind: 'interior' },
];

export const LAB_VAULT_DOOR_WALL: WallAABB = {
  id: 'vault_door',
  x: 4.8,
  z: 4.8,
  w: 0.5,
  d: 2.6,
  h: WALL_HEIGHT - 0.52,
  kind: 'vault',
};

export const LAB_STATIONS: readonly StationDef[] = [
  {
    id: 'laser_box',
    x: -2.2,
    z: -3.0,
    focusY: 1.55,
    normalX: 0,
    normalZ: -1,
    rotationY: Math.PI,
    cameraDist: 1.78,
    cameraY: 1.62,
    cameraSideOffset: 0.28,
    accentHex: 0xff7a1a,
  },
  {
    id: 'keypad',
    x: 10.9,
    z: -6.2,
    focusY: 1.48,
    normalX: -1,
    normalZ: 0,
    rotationY: -Math.PI / 2,
    cameraDist: 1.55,
    cameraY: 1.54,
    cameraSideOffset: 0.24,
    accentHex: 0x22d3ee,
  },
  {
    id: 'vault_lock',
    x: 4.2,
    z: 2.3,
    focusY: 1.48,
    normalX: -1,
    normalZ: 0,
    rotationY: -Math.PI / 2,
    cameraDist: 1.75,
    cameraY: 1.52,
    cameraSideOffset: -0.28,
    accentHex: 0xec4899,
  },
  {
    id: 'diamond_case',
    x: 8.4,
    z: 4.8,
    focusY: 1.62,
    normalX: -1,
    normalZ: 0,
    rotationY: -Math.PI / 2,
    cameraDist: 2.45,
    cameraY: 2.02,
    cameraSideOffset: 0.55,
    accentHex: 0x10b981,
  },
];

export const LAB_LASERS: readonly LaserDef[] = [
  {
    id: 'lab_laser_west_corridor',
    mode: 'pulse',
    ax: -11.4,
    az: -0.8,
    bx: -5.6,
    bz: -0.8,
    y: 0.96,
    activeDuration: 2.3,
    offlineDuration: 2.2,
    warningDuration: 0.5,
    phaseOffset: 0.0,
  },
  {
    id: 'lab_laser_south_cryo',
    mode: 'pulse',
    ax: -2.2,
    az: 1.8,
    bx: -2.2,
    bz: 4.9,
    y: 0.96,
    activeDuration: 2.3,
    offlineDuration: 2.2,
    warningDuration: 0.5,
    phaseOffset: 2.2,
  },
  {
    id: 'lab_laser_north_sweep',
    mode: 'sweep',
    ax: -1.3,
    az: -8.4,
    bx: -1.3,
    bz: -2.6,
    y: 0.94,
    sweepAxis: 'x',
    sweepAmplitude: 1.9,
    sweepSpeed: 0.72,
    sweepPhase: 0.0,
  },
  {
    id: 'lab_laser_ne_bay_sweep',
    mode: 'sweep',
    ax: 5.1,
    az: -6.1,
    bx: 11.4,
    bz: -6.1,
    y: 0.94,
    sweepAxis: 'z',
    sweepAmplitude: 1.1,
    sweepSpeed: 0.78,
    sweepPhase: 1.4,
  },
  {
    id: 'lab_laser_vault_gate',
    mode: 'pulse',
    ax: 1.2,
    az: 1.5,
    bx: 4.5,
    bz: 1.5,
    y: 0.96,
    activeDuration: 2.2,
    offlineDuration: 2.4,
    warningDuration: 0.5,
    phaseOffset: 1.1,
  },
];

export const LAB_GUARDS: readonly GuardDef[] = [
  {
    id: 'lab_guard_north',
    waypoints: [
      { x: -4.2, z: -4.0 },
      { x: 2.8, z: -4.0 },
      { x: 2.8, z: -6.8 },
      { x: -4.2, z: -6.8 },
    ],
    startX: -4.2,
    startZ: -4.0,
    startYaw: Math.PI * 0.5, // Walking east along north research corridor
    startWaypointIndex: 1,
    visionRange: DEFAULT_GUARD_VISION_RANGE,
    visionFovDeg: DEFAULT_GUARD_VISION_FOV_DEG,
    patrolSpeed: DEFAULT_GUARD_PATROL_SPEED,
    investigateSpeed: DEFAULT_GUARD_INVESTIGATE_SPEED,
  },
  {
    id: 'lab_guard_east',
    waypoints: [
      { x: 2.9, z: 6.6 },
      { x: 2.9, z: -1.6 },
      { x: 8.2, z: -1.6 },
      { x: 8.2, z: -4.8 },
      { x: 8.2, z: -1.6 },
      { x: 2.9, z: -1.6 },
    ],
    startX: 2.9,
    startZ: 6.6,
    startYaw: Math.PI, // Walking north along vault corridor
    startWaypointIndex: 1,
    visionRange: DEFAULT_GUARD_VISION_RANGE,
    visionFovDeg: DEFAULT_GUARD_VISION_FOV_DEG,
    patrolSpeed: DEFAULT_GUARD_PATROL_SPEED,
    investigateSpeed: DEFAULT_GUARD_INVESTIGATE_SPEED,
  },
];

// ============================================================================
// MAP #4: CYBER PENTHOUSE ("Le Penthouse" / "Cyber Penthouse" / "البنتهاوس")
// Luxury rooftop heist with Infinity Pool centerpiece, NW Vault & NE Helipad
// ============================================================================

export const PENTHOUSE_SPAWN: AgentSpawnDef = {
  x: 9.6,
  z: 6.8,
  yaw: -Math.PI * 0.5, // Facing West out of the sheltered SE Private Elevator Lobby
};

export const PENTHOUSE_EXIT_ZONE: ExitZoneDef = {
  x: 8.9,
  z: -6.2,
  w: 3.0,
  d: 2.6,
};

export const PENTHOUSE_WALLS: readonly WallAABB[] = [
  // Sealed 24 x 18 outer rooftop perimeter (thickness 0.6)
  { id: 'wall_north', x: 0, z: -8.7, w: 24, d: 0.6, h: WALL_HEIGHT, kind: 'perimeter' },
  { id: 'wall_south', x: 0, z: 8.7, w: 24, d: 0.6, h: WALL_HEIGHT, kind: 'perimeter' },
  { id: 'wall_west', x: -11.7, z: 0, w: 0.6, d: 18, h: WALL_HEIGHT, kind: 'perimeter' },
  { id: 'wall_east', x: 11.7, z: 0, w: 0.6, d: 18, h: WALL_HEIGHT, kind: 'perimeter' },

  // NW Master Vault Suite Walls (east wall + south-left & south-right framing horizontal X-door)
  { id: 'penthouse_vault_east', x: -4.0, z: -5.2, w: 0.6, d: 7.0, h: WALL_HEIGHT, kind: 'vault' },
  { id: 'penthouse_vault_south_left', x: -10.45, z: -1.7, w: 2.5, d: 0.6, h: WALL_HEIGHT, kind: 'vault' },
  { id: 'penthouse_vault_south_right', x: -5.25, z: -1.7, w: 3.1, d: 0.6, h: WALL_HEIGHT, kind: 'vault' },

  // Central Infinity Pool & Glass Fire-Pit Island (solid AABB rendered as sunken luxury infinity pool)
  { id: 'penthouse_infinity_pool', x: 1.6, z: 2.2, w: 4.8, d: 3.2, h: WALL_HEIGHT, kind: 'interior' },

  // Central Gallery Art Wall
  { id: 'penthouse_gallery_wall', x: 0.8, z: -5.0, w: 3.0, d: 0.6, h: WALL_HEIGHT, kind: 'interior' },

  // NE Rooftop Helipad Partition (flush to north perimeter)
  { id: 'penthouse_helipad_partition', x: 5.6, z: -6.2, w: 0.6, d: 5.0, h: WALL_HEIGHT, kind: 'interior' },

  // SE Private Elevator Partition (flush to east perimeter; shields spawn lobby cleanly)
  { id: 'penthouse_elevator_partition', x: 9.55, z: 3.2, w: 4.3, d: 0.6, h: WALL_HEIGHT, kind: 'interior' },

  // SW VIP Bar Lounge Divider (flush to south perimeter)
  { id: 'penthouse_vip_divider', x: -5.6, z: 6.3, w: 0.6, d: 4.8, h: WALL_HEIGHT, kind: 'interior' },

  // Diamond Pedestal collider centered inside the NW Master Vault Suite
  { id: 'pedestal_diamond', x: -8.0, z: -5.4, w: 1.7, d: 1.7, h: 1.25, kind: 'pedestal' },
];

export const PENTHOUSE_VAULT_DOOR_WALL: WallAABB = {
  id: 'vault_door',
  x: -8.0,
  z: -1.7,
  w: 2.4,
  d: 0.5,
  h: WALL_HEIGHT - 0.52,
  kind: 'vault',
};

export const PENTHOUSE_STATIONS: readonly StationDef[] = [
  {
    id: 'laser_box',
    x: -11.1,
    z: 5.8,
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
    x: 0.8,
    z: -5.6,
    focusY: 1.48,
    normalX: 0,
    normalZ: -1,
    rotationY: Math.PI,
    cameraDist: 1.55,
    cameraY: 1.54,
    cameraSideOffset: 0.24,
    accentHex: 0x22d3ee,
  },
  {
    id: 'vault_lock',
    x: -10.4,
    z: -1.1,
    focusY: 1.48,
    normalX: 0,
    normalZ: 1,
    rotationY: 0,
    cameraDist: 1.75,
    cameraY: 1.52,
    cameraSideOffset: -0.28,
    accentHex: 0xf43f5e,
  },
  {
    id: 'diamond_case',
    x: -8.0,
    z: -5.4,
    focusY: 1.62,
    normalX: 0,
    normalZ: 1,
    rotationY: 0,
    cameraDist: 2.45,
    cameraY: 2.02,
    cameraSideOffset: 0.55,
    accentHex: 0xf59e0b,
  },
];

export const PENTHOUSE_LASERS: readonly LaserDef[] = [
  {
    id: 'penthouse_laser_vip_bar',
    mode: 'pulse',
    ax: -11.4,
    az: 4.4,
    bx: -5.9,
    bz: 4.4,
    y: 0.96,
    activeDuration: 2.3,
    offlineDuration: 2.2,
    warningDuration: 0.5,
    phaseOffset: 0.0,
  },
  {
    id: 'penthouse_laser_west_vault',
    mode: 'pulse',
    ax: -5.6,
    az: -1.4,
    bx: -5.6,
    bz: 3.9,
    y: 0.96,
    activeDuration: 2.4,
    offlineDuration: 2.2,
    warningDuration: 0.5,
    phaseOffset: 1.6,
  },
  {
    id: 'penthouse_laser_east_pool',
    mode: 'pulse',
    ax: 4.0,
    az: 3.2,
    bx: 7.4,
    bz: 3.2,
    y: 0.96,
    activeDuration: 2.2,
    offlineDuration: 2.3,
    warningDuration: 0.5,
    phaseOffset: 0.8,
  },
  {
    id: 'penthouse_laser_south_sweep',
    mode: 'sweep',
    ax: 1.6,
    az: 3.8,
    bx: 1.6,
    bz: 8.4,
    y: 0.94,
    sweepAxis: 'x',
    sweepAmplitude: 1.8,
    sweepSpeed: 0.72,
    sweepPhase: 0.0,
  },
  {
    id: 'penthouse_laser_helipad',
    mode: 'pulse',
    ax: 5.9,
    az: -4.0,
    bx: 11.4,
    bz: -4.0,
    y: 0.96,
    activeDuration: 2.2,
    offlineDuration: 2.3,
    warningDuration: 0.5,
    phaseOffset: 2.1,
  },
];

export const PENTHOUSE_GUARDS: readonly GuardDef[] = [
  {
    id: 'penthouse_guard_pool',
    waypoints: [
      { x: -2.3, z: -1.6 },
      { x: 5.7, z: -1.6 },
      { x: 5.7, z: 5.4 },
      { x: -2.3, z: 5.4 },
    ],
    startX: -2.3,
    startZ: -1.6,
    startYaw: Math.PI * 0.5, // Walking east around the Infinity Pool perimeter
    startWaypointIndex: 1,
    visionRange: DEFAULT_GUARD_VISION_RANGE,
    visionFovDeg: DEFAULT_GUARD_VISION_FOV_DEG,
    patrolSpeed: DEFAULT_GUARD_PATROL_SPEED,
    investigateSpeed: DEFAULT_GUARD_INVESTIGATE_SPEED,
  },
  {
    id: 'penthouse_guard_gallery',
    waypoints: [
      { x: -2.2, z: -7.0 },
      { x: 3.8, z: -7.0 },
      { x: 3.8, z: -3.0 },
      { x: -2.2, z: -3.0 },
    ],
    startX: -2.2,
    startZ: -7.0,
    startYaw: Math.PI * 0.5, // Walking east through the North Art Gallery loop
    startWaypointIndex: 1,
    visionRange: DEFAULT_GUARD_VISION_RANGE,
    visionFovDeg: DEFAULT_GUARD_VISION_FOV_DEG,
    patrolSpeed: DEFAULT_GUARD_PATROL_SPEED,
    investigateSpeed: DEFAULT_GUARD_INVESTIGATE_SPEED,
  },
];

// ============================================================================
// MAP #5: ROYAL RIAD ("Le Riad Royal" / "Royal Riad" / "الرياض الملكي")
// Traditional warm Marrakech palace courtyard with central marble fountain,
// potted orange trees, SW Sultan's Treasury Vault & SE Royal Garden Gate
// ============================================================================

export const RIAD_SPAWN: AgentSpawnDef = {
  x: -9.2,
  z: -6.8,
  yaw: 0, // Facing South (+Z) out of the sheltered NW Entry Vestibule toward the courtyard
};

export const RIAD_EXIT_ZONE: ExitZoneDef = {
  x: 8.8,
  z: 6.4,
  w: 3.0,
  d: 2.6,
};

export const RIAD_WALLS: readonly WallAABB[] = [
  // Sealed 24 x 18 outer palace perimeter (thickness 0.6)
  { id: 'wall_north', x: 0, z: -8.7, w: 24, d: 0.6, h: WALL_HEIGHT, kind: 'perimeter' },
  { id: 'wall_south', x: 0, z: 8.7, w: 24, d: 0.6, h: WALL_HEIGHT, kind: 'perimeter' },
  { id: 'wall_west', x: -11.7, z: 0, w: 0.6, d: 18, h: WALL_HEIGHT, kind: 'perimeter' },
  { id: 'wall_east', x: 11.7, z: 0, w: 0.6, d: 18, h: WALL_HEIGHT, kind: 'perimeter' },

  // Central Moroccan Marble Courtyard Fountain & 4 Potted Orange Trees (solid AABB 4.0 x 3.4)
  { id: 'riad_fountain', x: 0, z: 0, w: 4.0, d: 3.4, h: 1.6, kind: 'interior' },

  // SW Sultan's Treasury Vault Walls (East wall + North-Left & North-Right framing horizontal X-gate)
  { id: 'riad_vault_east', x: -5.0, z: 5.45, w: 0.6, d: 6.5, h: WALL_HEIGHT, kind: 'vault' },
  { id: 'riad_vault_north_left', x: -10.1, z: 2.2, w: 3.2, d: 0.6, h: WALL_HEIGHT, kind: 'vault' },
  { id: 'riad_vault_north_right', x: -5.5, z: 2.2, w: 1.2, d: 0.6, h: WALL_HEIGHT, kind: 'vault' },

  // NW Entry Vestibule Arch Wall (shelters spawn cleanly)
  { id: 'riad_nw_vestibule', x: -5.8, z: -6.6, w: 0.6, d: 4.2, h: WALL_HEIGHT, kind: 'interior' },

  // NE Tea Salon Partition Wall
  { id: 'riad_ne_salon', x: 5.6, z: -5.8, w: 0.6, d: 5.8, h: WALL_HEIGHT, kind: 'interior' },

  // SE Royal Garden Partition Wall
  { id: 'riad_se_garden', x: 5.6, z: 5.8, w: 0.6, d: 5.8, h: WALL_HEIGHT, kind: 'interior' },

  // South Courtyard Divider Wall
  { id: 'riad_south_divider', x: 0.4, z: 7.0, w: 0.6, d: 3.4, h: WALL_HEIGHT, kind: 'interior' },

  // Diamond Pedestal collider centered inside the SW Sultan's Treasury Chamber
  { id: 'pedestal_diamond', x: -8.5, z: 5.8, w: 1.7, d: 1.7, h: 1.25, kind: 'pedestal' },
];

export const RIAD_VAULT_DOOR_WALL: WallAABB = {
  id: 'vault_door',
  x: -7.3,
  z: 2.2,
  w: 2.4,
  d: 0.5,
  h: WALL_HEIGHT - 0.52,
  kind: 'vault',
};

export const RIAD_STATIONS: readonly StationDef[] = [
  {
    id: 'laser_box',
    x: 11.0,
    z: -5.8,
    focusY: 1.55,
    normalX: -1,
    normalZ: 0,
    rotationY: -Math.PI / 2,
    cameraDist: 1.78,
    cameraY: 1.62,
    cameraSideOffset: 0.28,
    accentHex: 0xd97706,
  },
  {
    id: 'keypad',
    x: 0,
    z: -8.0,
    focusY: 1.48,
    normalX: 0,
    normalZ: 1,
    rotationY: 0,
    cameraDist: 1.55,
    cameraY: 1.54,
    cameraSideOffset: 0.24,
    accentHex: 0x0f766e,
  },
  {
    id: 'vault_lock',
    x: -10.1,
    z: 1.5,
    focusY: 1.48,
    normalX: 0,
    normalZ: -1,
    rotationY: Math.PI,
    cameraDist: 1.75,
    cameraY: 1.52,
    cameraSideOffset: -0.28,
    accentHex: 0xc89b3c,
  },
  {
    id: 'diamond_case',
    x: -8.5,
    z: 5.8,
    focusY: 1.62,
    normalX: 0,
    normalZ: -1,
    rotationY: Math.PI,
    cameraDist: 2.45,
    cameraY: 2.02,
    cameraSideOffset: 0.55,
    accentHex: 0x14b8a6,
  },
];

export const RIAD_LASERS: readonly LaserDef[] = [
  {
    id: 'riad_laser_west_colonnade',
    mode: 'pulse',
    ax: -11.4,
    az: -0.5,
    bx: -2.0,
    bz: -0.5,
    y: 0.96,
    activeDuration: 2.3,
    offlineDuration: 2.2,
    warningDuration: 0.5,
    phaseOffset: 0.0,
  },
  {
    id: 'riad_laser_west_threshold',
    mode: 'pulse',
    ax: -5.8,
    az: -4.5,
    bx: -5.8,
    bz: 1.9,
    y: 0.96,
    activeDuration: 2.3,
    offlineDuration: 2.2,
    warningDuration: 0.5,
    phaseOffset: 1.8,
  },
  {
    id: 'riad_laser_north_sweeper',
    mode: 'sweep',
    ax: 0,
    az: -8.4,
    bx: 0,
    bz: -1.7,
    y: 0.94,
    sweepAxis: 'x',
    sweepAmplitude: 1.5,
    sweepSpeed: 0.72,
    sweepPhase: 0.0,
  },
  {
    id: 'riad_laser_ne_salon',
    mode: 'pulse',
    ax: 5.9,
    az: -3.2,
    bx: 11.4,
    bz: -3.2,
    y: 0.96,
    activeDuration: 2.2,
    offlineDuration: 2.3,
    warningDuration: 0.5,
    phaseOffset: 0.9,
  },
  {
    id: 'riad_laser_se_garden',
    mode: 'pulse',
    ax: 5.9,
    az: 3.4,
    bx: 11.4,
    bz: 3.4,
    y: 0.96,
    activeDuration: 2.2,
    offlineDuration: 2.4,
    warningDuration: 0.5,
    phaseOffset: 2.1,
  },
];

export const RIAD_GUARDS: readonly GuardDef[] = [
  {
    id: 'riad_guard_courtyard',
    waypoints: [
      { x: -3.4, z: -3.4 },
      { x: 3.6, z: -3.4 },
      { x: 3.6, z: 3.4 },
      { x: -3.4, z: 3.4 },
    ],
    startX: -3.4,
    startZ: -3.4,
    startYaw: Math.PI * 0.5, // Walking east along the North Courtyard Colonnade
    startWaypointIndex: 1,
    visionRange: DEFAULT_GUARD_VISION_RANGE,
    visionFovDeg: DEFAULT_GUARD_VISION_FOV_DEG,
    patrolSpeed: DEFAULT_GUARD_PATROL_SPEED,
    investigateSpeed: DEFAULT_GUARD_INVESTIGATE_SPEED,
  },
  {
    id: 'riad_guard_east_salon',
    waypoints: [
      { x: 7.6, z: -6.4 },
      { x: 9.6, z: -6.4 },
      { x: 9.6, z: 2.2 },
      { x: 7.6, z: 2.2 },
    ],
    startX: 7.6,
    startZ: -6.4,
    startYaw: Math.PI * 0.5, // Walking east inside the NE Tea Salon
    startWaypointIndex: 1,
    visionRange: DEFAULT_GUARD_VISION_RANGE,
    visionFovDeg: DEFAULT_GUARD_VISION_FOV_DEG,
    patrolSpeed: DEFAULT_GUARD_PATROL_SPEED,
    investigateSpeed: DEFAULT_GUARD_INVESTIGATE_SPEED,
  },
];

// ============================================================================
// EXTENSIBLE MULTI-MAP REGISTRY (All 5 Heist Maps)
// ============================================================================

export const ONEBODY_MAPS: Record<OneBodyMapId, OneBodyMapDef> = {
  museum: {
    id: 'museum',
    icon: '🏛️',
    names: {
      fr: 'Musée Néon',
      en: 'Neon Museum',
      ar: 'متحف النيون',
    },
    width: MAP_WIDTH,
    depth: MAP_DEPTH,
    wallHeight: WALL_HEIGHT,
    spawn: AGENT_SPAWN,
    exitZone: EXIT_ZONE,
    walls: MUSEUM_WALLS,
    vaultDoor: VAULT_DOOR_WALL,
    stations: MUSEUM_STATIONS,
    lasers: MUSEUM_LASERS,
    guards: MUSEUM_GUARDS,
    theme: {
      architectureStyle: 'museum',
      bgHex: 0x060a14,
      floorRoughness: 0.3,
      floorMetalness: 0.35,
      wallColorHex: 0x162238,
      vaultWallColorHex: 0x1e2c48,
      baseboardColorHex: 0x0b1220,
      primaryNeonHex: 0x22d3ee,
      secondaryNeonHex: 0xd946ef,
      vaultNeonHex: 0xd946ef,
      vaultDoorLightHex: 0x22d3ee,
      diamondLightHex: 0x38bdf8,
      dustPalette: [0x38bdf8, 0x22d3ee, 0xe879f9],
    },
  },
  bank: {
    id: 'bank',
    icon: '🏦',
    names: {
      fr: 'Banque Cyber',
      en: 'Cyber Bank',
      ar: 'البنك السيبراني',
    },
    width: MAP_WIDTH,
    depth: MAP_DEPTH,
    wallHeight: WALL_HEIGHT,
    spawn: BANK_SPAWN,
    exitZone: BANK_EXIT_ZONE,
    walls: BANK_WALLS,
    vaultDoor: BANK_VAULT_DOOR_WALL,
    stations: BANK_STATIONS,
    lasers: BANK_LASERS,
    guards: BANK_GUARDS,
    theme: {
      architectureStyle: 'bank',
      bgHex: 0x050b1a,
      floorRoughness: 0.22,
      floorMetalness: 0.4,
      wallColorHex: 0x0e1a36,
      vaultWallColorHex: 0x15254a,
      baseboardColorHex: 0x070f22,
      primaryNeonHex: 0xe5b53b,
      secondaryNeonHex: 0x22d3ee,
      vaultNeonHex: 0xf5c84c,
      vaultDoorLightHex: 0xf59e0b,
      diamondLightHex: 0x67e8f9,
      dustPalette: [0xf5c84c, 0x22d3ee, 0xfbbf24],
    },
  },
  lab: {
    id: 'lab',
    icon: '🧬',
    names: {
      fr: 'Labo Secret',
      en: 'Secret Lab',
      ar: 'المختبر السري',
    },
    width: MAP_WIDTH,
    depth: MAP_DEPTH,
    wallHeight: WALL_HEIGHT,
    spawn: LAB_SPAWN,
    exitZone: LAB_EXIT_ZONE,
    walls: LAB_WALLS,
    vaultDoor: LAB_VAULT_DOOR_WALL,
    stations: LAB_STATIONS,
    lasers: LAB_LASERS,
    guards: LAB_GUARDS,
    theme: {
      architectureStyle: 'lab',
      bgHex: 0x050c10,
      floorRoughness: 0.24,
      floorMetalness: 0.42,
      wallColorHex: 0x0d1720,
      vaultWallColorHex: 0x131d2c,
      baseboardColorHex: 0x081018,
      primaryNeonHex: 0x10b981,
      secondaryNeonHex: 0xec4899,
      vaultNeonHex: 0xec4899,
      vaultDoorLightHex: 0xec4899,
      diamondLightHex: 0x34d399,
      dustPalette: [0x10b981, 0xec4899, 0x34d399],
    },
  },
  penthouse: {
    id: 'penthouse',
    icon: '🌆',
    names: {
      fr: 'Le Penthouse',
      en: 'Cyber Penthouse',
      ar: 'البنتهاوس',
    },
    width: MAP_WIDTH,
    depth: MAP_DEPTH,
    wallHeight: WALL_HEIGHT,
    spawn: PENTHOUSE_SPAWN,
    exitZone: PENTHOUSE_EXIT_ZONE,
    walls: PENTHOUSE_WALLS,
    vaultDoor: PENTHOUSE_VAULT_DOOR_WALL,
    stations: PENTHOUSE_STATIONS,
    lasers: PENTHOUSE_LASERS,
    guards: PENTHOUSE_GUARDS,
    theme: {
      architectureStyle: 'penthouse',
      bgHex: 0x0b0510,
      floorRoughness: 0.2,
      floorMetalness: 0.45,
      wallColorHex: 0x160d1e,
      vaultWallColorHex: 0x221024,
      baseboardColorHex: 0x1b1224,
      primaryNeonHex: 0xf43f5e,
      secondaryNeonHex: 0xf59e0b,
      vaultNeonHex: 0xf59e0b,
      vaultDoorLightHex: 0xf43f5e,
      diamondLightHex: 0xfbbf24,
      dustPalette: [0xf59e0b, 0xf43f5e, 0xfde68a],
    },
  },
  riad: {
    id: 'riad',
    icon: '👑',
    names: {
      fr: 'Le Riad Royal',
      en: 'Royal Riad',
      ar: 'الرياض الملكي',
    },
    width: MAP_WIDTH,
    depth: MAP_DEPTH,
    wallHeight: WALL_HEIGHT,
    spawn: RIAD_SPAWN,
    exitZone: RIAD_EXIT_ZONE,
    walls: RIAD_WALLS,
    vaultDoor: RIAD_VAULT_DOOR_WALL,
    stations: RIAD_STATIONS,
    lasers: RIAD_LASERS,
    guards: RIAD_GUARDS,
    theme: {
      architectureStyle: 'riad',
      bgHex: 0x241914,
      floorRoughness: 0.45,
      floorMetalness: 0.08,
      wallColorHex: 0xdfc8a7,
      vaultWallColorHex: 0xd4b68c,
      baseboardColorHex: 0x5a351e,
      primaryNeonHex: 0xc99a3b,
      secondaryNeonHex: 0x0f766e,
      vaultNeonHex: 0xc89b3c,
      vaultDoorLightHex: 0xf59e0b,
      diamondLightHex: 0xfde68a,
      dustPalette: [0xfde68a, 0xfef3c7, 0xf59e0b],
    },
  },
};

export const ONEBODY_MAP_LIST: readonly OneBodyMapDef[] = [
  ONEBODY_MAPS.museum,
  ONEBODY_MAPS.bank,
  ONEBODY_MAPS.lab,
  ONEBODY_MAPS.penthouse,
  ONEBODY_MAPS.riad,
];

export function isValidOneBodyMapId(id?: string | null): id is OneBodyMapId {
  return (
    id === 'museum' ||
    id === 'bank' ||
    id === 'lab' ||
    id === 'penthouse' ||
    id === 'riad'
  );
}

/**
 * Safe map registry lookup — always falls back cleanly to Map #1 (`museum`).
 */
export function getOneBodyMap(id?: string | null): OneBodyMapDef {
  if (id && isValidOneBodyMapId(id)) {
    return ONEBODY_MAPS[id];
  }
  return ONEBODY_MAPS.museum;
}

/**
 * Resolves a Host map choice (`'random'` or explicit map ID) into a concrete `OneBodyMapId`.
 * When `'random'` is selected, avoids repeating `previousMapId` back-to-back on rematch.
 */
export function resolveOneBodyMapId(
  choice: OneBodyMapChoice | string | null | undefined,
  previousMapId?: OneBodyMapId | null,
  rng: () => number = Math.random
): OneBodyMapId {
  if (choice && isValidOneBodyMapId(choice)) {
    return choice;
  }
  const pool =
    previousMapId && ONEBODY_MAP_LIST.length > 1
      ? ONEBODY_MAP_LIST.filter((m) => m.id !== previousMapId)
      : ONEBODY_MAP_LIST;
  const idx = Math.floor(Math.max(0, Math.min(0.999999, rng())) * pool.length);
  return pool[idx]?.id ?? 'museum';
}

const CLOSED_VAULT_WALLS_CACHE: Record<OneBodyMapId, readonly WallAABB[]> = {
  museum: [...MUSEUM_WALLS, VAULT_DOOR_WALL],
  bank: [...BANK_WALLS, BANK_VAULT_DOOR_WALL],
  lab: [...LAB_WALLS, LAB_VAULT_DOOR_WALL],
  penthouse: [...PENTHOUSE_WALLS, PENTHOUSE_VAULT_DOOR_WALL],
  riad: [...RIAD_WALLS, RIAD_VAULT_DOOR_WALL],
};

/**
 * Zero-allocation lookup returning the active collision & occlusion walls for any map
 * depending on whether the armored Vault Blast Door is currently open.
 */
export function getActiveMapWalls(
  mapDef: OneBodyMapDef,
  vaultDoorOpen: boolean
): readonly WallAABB[] {
  return vaultDoorOpen ? mapDef.walls : CLOSED_VAULT_WALLS_CACHE[mapDef.id];
}

/**
 * Backward-compatible zero-allocation wall lookup (defaults to Map #1 `museum`).
 */
export function getActiveMuseumWalls(
  vaultDoorOpen: boolean,
  mapId: OneBodyMapId = 'museum'
): readonly WallAABB[] {
  const mapDef = getOneBodyMap(mapId);
  return getActiveMapWalls(mapDef, vaultDoorOpen);
}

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
