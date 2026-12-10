import type { DishId, IngredientId, LocalizedText } from './kitchenRecipes';

export type KitchenMapId = 'riad_kitchen' | 'jemaa_night' | 'royal_wedding';
export type KitchenMapChoice = 'random' | KitchenMapId;
export type KitchenMapTheme = 'riad' | 'jemaa_night' | 'royal_wedding';

export type KitchenTileKind =
  | 'floor'
  | 'counter'
  | 'majmar_stove'
  | 'couscous_pot'
  | 'griddle_pan'
  | 'tea_burner'
  | 'pizza_oven'
  | 'crate_meat'
  | 'crate_chicken'
  | 'crate_veggies'
  | 'crate_dough'
  | 'crate_mint_tea'
  | 'crate_tea_seeds'
  | 'crate_sugar'
  | 'crate_sauce'
  | 'crate_cheese'
  | 'trash_bin'
  | 'serving_pass'
  | 'plate_stack'
  | 'wash_sink'
  | 'cutting_board';

export type CarryableItemKind =
  | 'ingredient'
  | 'plate'
  | 'tagine_pot'
  | 'couscoussier'
  | 'berrad_teapot'
  | 'fire_extinguisher';

export type KitchenCookStatus = 'raw' | 'cooking' | 'ready' | 'burning' | 'burnt';

export interface KitchenCarryItem {
  id: string;
  kind: CarryableItemKind;
  ingredientId?: IngredientId;
  /** 0..1 chopping progress on cutting boards for meat, chicken, veggies. */
  chopProgress?: number;
  chopped?: boolean;
  /** Ingredients loaded inside a cooking vessel (tagine_pot, couscoussier, berrad_teapot). */
  contents?: IngredientId[];
  /** Target dish being cooked or ready inside a vessel or directly on the griddle. */
  cookedDishId?: DishId | null;
  cookElapsedSec?: number;
  cookDurationSec?: number;
  burnElapsedSec?: number;
  burnGraceSec?: number | null;
  cookStatus?: KitchenCookStatus;
  /** Finished Moroccan dish plated onto a ceramic plate. */
  platedDishId?: DishId | null;
  /** True when plate returned dirty from serving pass and needs washing in sink. */
  dirty?: boolean;
  /** True when overcooked past burn grace; must be dumped in trash bin. */
  burnt?: boolean;
}

export interface KitchenTileCoord {
  readonly col: number;
  readonly row: number;
}

/** Riad Kitchen (Map #1) East counter tile where dirty plates return. Kept for backward compatibility. */
export const KITCHEN_DIRTY_RETURN_TILE: KitchenTileCoord = { col: 13, row: 6 } as const;
/** Riad Kitchen (Map #1) East Clean Plates Stack tile. Kept for backward compatibility. */
export const KITCHEN_PLATE_STACK_TILE: KitchenTileCoord = { col: 13, row: 2 } as const;
/** Riad Kitchen (Map #1) East Wash Sink tile. Kept for backward compatibility. */
export const KITCHEN_WASH_SINK_TILE: KitchenTileCoord = { col: 13, row: 7 } as const;

export interface KitchenTileDef {
  col: number;
  row: number;
  kind: KitchenTileKind;
  /** Optional initial carryable item resting on this counter at match start. */
  initialItem?: KitchenCarryItem;
  /** Initial plate count for plate_stack tiles. */
  initialPlateCount?: number;
}

export interface KitchenSpawnPoint {
  col: number;
  row: number;
  yaw: number;
}

export interface KitchenMapDef {
  id: KitchenMapId;
  icon: string;
  theme: KitchenMapTheme;
  cols: number;
  rows: number;
  tileSize: number;
  name: LocalizedText;
  /** Counter tile where served dirty plates return after 3.5s. */
  dirtyReturnTile: KitchenTileCoord;
  /** Clean plates stack tile where freshly washed plates reappear. */
  plateStackTile: KitchenTileCoord;
  /** Ceramic wash sink tile. */
  washSinkTile: KitchenTileCoord;
  /** Counter tile where the CO2 fire extinguisher starts. */
  extinguisherHomeTile: KitchenTileCoord;
  /** Primary spawn position in tile coordinates (col, row) and initial facing yaw (radians). */
  spawn: KitchenSpawnPoint;
  /** 4 spacious non-overlapping floor spawn tiles for 1-4P Co-op. */
  spawns: readonly KitchenSpawnPoint[];
  tiles: readonly KitchenTileDef[];
}

export const KITCHEN_GRID_COLS = 14;
export const KITCHEN_GRID_ROWS = 10;
export const KITCHEN_TILE_SIZE = 1.4;
export const KITCHEN_CHEF_RADIUS = 0.42;
export const KITCHEN_CHEF_SOFT_SEP_RADIUS = 0.38;

export function tileKey(col: number, row: number): string {
  return `${col},${row}`;
}

export function tileToWorld(
  col: number,
  row: number,
  cols = KITCHEN_GRID_COLS,
  rows = KITCHEN_GRID_ROWS,
  tileSize = KITCHEN_TILE_SIZE,
): { x: number; z: number } {
  return {
    x: (col - (cols - 1) / 2) * tileSize,
    z: (row - (rows - 1) / 2) * tileSize,
  };
}

export function worldToTile(
  x: number,
  z: number,
  cols = KITCHEN_GRID_COLS,
  rows = KITCHEN_GRID_ROWS,
  tileSize = KITCHEN_TILE_SIZE,
): { col: number; row: number } {
  return {
    col: Math.round(x / tileSize + (cols - 1) / 2),
    row: Math.round(z / tileSize + (rows - 1) / 2),
  };
}

export function isWalkableTileKind(kind: KitchenTileKind): boolean {
  return kind === 'floor';
}

export function crateIngredientForTile(kind: KitchenTileKind): IngredientId | null {
  switch (kind) {
    case 'crate_meat':
      return 'meat';
    case 'crate_chicken':
      return 'chicken';
    case 'crate_veggies':
      return 'veggies';
    case 'crate_dough':
      return 'dough';
    case 'crate_mint_tea':
      return 'mint_tea';
    case 'crate_tea_seeds':
      return 'tea_seeds';
    case 'crate_sugar':
      return 'sugar';
    case 'crate_sauce':
      return 'sauce';
    case 'crate_cheese':
      return 'cheese';
    default:
      return null;
  }
}

function buildRiadKitchenTiles(): KitchenTileDef[] {
  const tiles: KitchenTileDef[] = [];

  for (let row = 0; row < KITCHEN_GRID_ROWS; row++) {
    for (let col = 0; col < KITCHEN_GRID_COLS; col++) {
      let kind: KitchenTileKind = 'floor';
      let initialItem: KitchenCarryItem | undefined;
      let initialPlateCount: number | undefined;

      // Perimeter walls/counters
      if (row === 0) {
        // North Counter Wall: Pizza Oven (1), 2 Majmar Stoves (2,4), Couscous (6), Griddle (8), Tea Burner (10), Tea Seeds (11), Sugar (12)
        kind = 'counter';
        if (col === 1) {
          kind = 'pizza_oven';
        } else if (col === 2) {
          kind = 'majmar_stove';
          initialItem = { id: 'init-tagine-1', kind: 'tagine_pot' };
        } else if (col === 4) {
          kind = 'majmar_stove';
          initialItem = { id: 'init-tagine-2', kind: 'tagine_pot' };
        } else if (col === 6) {
          kind = 'couscous_pot';
          initialItem = { id: 'init-couscoussier', kind: 'couscoussier' };
        } else if (col === 8) {
          kind = 'griddle_pan';
        } else if (col === 10) {
          kind = 'tea_burner';
          initialItem = { id: 'init-berrad', kind: 'berrad_teapot' };
        } else if (col === 11) {
          kind = 'crate_tea_seeds';
        } else if (col === 12) {
          kind = 'crate_sugar';
        }
      } else if (col === 0 && row >= 1 && row <= 8) {
        // West Counter Wall: Fresh Ingredient Crates (Meat, Chicken, Veggies, Cheese, Dough, Fresh Mint, Sauce Caddy) + Trash Bin
        kind = 'counter';
        if (row === 1) kind = 'crate_meat';
        else if (row === 2) kind = 'crate_chicken';
        else if (row === 3) kind = 'crate_veggies';
        else if (row === 4) kind = 'crate_cheese';
        else if (row === 5) kind = 'crate_dough';
        else if (row === 6) kind = 'crate_mint_tea';
        else if (row === 7) kind = 'crate_sauce';
        else if (row === 8) kind = 'trash_bin';
      } else if (col === KITCHEN_GRID_COLS - 1 && row >= 1 && row <= 8) {
        // East Counter Wall: Clean Plates Stack (4), 2-Tile Serving Pass Window, Ceramic Wash Sink
        kind = 'counter';
        if (row === 2) {
          kind = 'plate_stack';
          initialPlateCount = 4;
        } else if (row === 4 || row === 5) {
          kind = 'serving_pass';
        } else if (row === 7) {
          kind = 'wash_sink';
        }
      } else if (row === KITCHEN_GRID_ROWS - 1) {
        // South Counter Wall: 2 Wooden Cutting Boards, Open Prep Counters, Red Fire Extinguisher
        kind = 'counter';
        if (col === 2 || col === 5) {
          kind = 'cutting_board';
        } else if (col === 9) {
          initialItem = { id: 'init-extinguisher', kind: 'fire_extinguisher' };
        }
      } else if ((col === 6 || col === 7) && (row === 4 || row === 5)) {
        // Central Prep Island (2x2): 1 extra Cutting Board + 3 empty pass-through worktops
        // Leaves 5-tile aisles West & East and 3-tile aisles North & South (>= 3 tiles everywhere!)
        kind = col === 6 && row === 4 ? 'cutting_board' : 'counter';
      }

      tiles.push({
        col,
        row,
        kind,
        ...(initialItem ? { initialItem } : {}),
        ...(typeof initialPlateCount === 'number' ? { initialPlateCount } : {}),
      });
    }
  }

  return tiles;
}

function buildJemaaNightTiles(): KitchenTileDef[] {
  const tiles: KitchenTileDef[] = [];

  for (let row = 0; row < KITCHEN_GRID_ROWS; row++) {
    for (let col = 0; col < KITCHEN_GRID_COLS; col++) {
      let kind: KitchenTileKind = 'floor';
      let initialItem: KitchenCarryItem | undefined;
      let initialPlateCount: number | undefined;

      if (row === 0) {
        // North Hot-Grill Bazaar Row: Pizza Oven (1), 2 Majmar Stoves (3,5), Couscoussier (7), Griddle (9), Tea Seeds (10), Tea Burner (11), Sugar (12)
        kind = 'counter';
        if (col === 1) {
          kind = 'pizza_oven';
        } else if (col === 3) {
          kind = 'majmar_stove';
          initialItem = { id: 'init-tagine-1', kind: 'tagine_pot' };
        } else if (col === 5) {
          kind = 'majmar_stove';
          initialItem = { id: 'init-tagine-2', kind: 'tagine_pot' };
        } else if (col === 7) {
          kind = 'couscous_pot';
          initialItem = { id: 'init-couscoussier', kind: 'couscoussier' };
        } else if (col === 9) {
          kind = 'griddle_pan';
        } else if (col === 10) {
          kind = 'crate_tea_seeds';
        } else if (col === 11) {
          kind = 'tea_burner';
          initialItem = { id: 'init-berrad', kind: 'berrad_teapot' };
        } else if (col === 12) {
          kind = 'crate_sugar';
        }
      } else if (col === 0 && row >= 1 && row <= 8) {
        // West Market Pantry: 6 Crates (rows 1..6), Cutting Board (row 7), Trash Bin (row 8)
        kind = 'counter';
        if (row === 1) kind = 'crate_meat';
        else if (row === 2) kind = 'crate_chicken';
        else if (row === 3) kind = 'crate_veggies';
        else if (row === 4) kind = 'crate_dough';
        else if (row === 5) kind = 'crate_mint_tea';
        else if (row === 6) kind = 'crate_cheese';
        else if (row === 7) kind = 'cutting_board';
        else if (row === 8) kind = 'trash_bin';
      } else if (col === KITCHEN_GRID_COLS - 1 && row >= 1 && row <= 8) {
        // East Night-Stall Service Window: Serving Pass (rows 2,3), Dirty Return (row 4), Plate Stack (row 5), Wash Sink (row 7)
        kind = 'counter';
        if (row === 2 || row === 3) {
          kind = 'serving_pass';
        } else if (row === 5) {
          kind = 'plate_stack';
          initialPlateCount = 4;
        } else if (row === 7) {
          kind = 'wash_sink';
        }
      } else if (row === KITCHEN_GRID_ROWS - 1) {
        // South Street-Food Serving Edge: Sauce Caddy (col 4), CO2 Extinguisher (col 6)
        kind = 'counter';
        if (col === 4) {
          kind = 'crate_sauce';
        } else if (col === 6) {
          initialItem = { id: 'init-extinguisher', kind: 'fire_extinguisher' };
        }
      } else if (row === 3 && (col === 4 || col === 5)) {
        // NW Staggered Mid-Stall Island: Cutting Board (4,3) + Counter (5,3)
        kind = col === 4 ? 'cutting_board' : 'counter';
      } else if (row === 6 && (col === 8 || col === 9)) {
        // SE Staggered Mid-Stall Island: Counter (8,6) + Cutting Board (9,6)
        kind = col === 9 ? 'cutting_board' : 'counter';
      }

      tiles.push({
        col,
        row,
        kind,
        ...(initialItem ? { initialItem } : {}),
        ...(typeof initialPlateCount === 'number' ? { initialPlateCount } : {}),
      });
    }
  }

  return tiles;
}

function buildRoyalWeddingTiles(): KitchenTileDef[] {
  const tiles: KitchenTileDef[] = [];

  for (let row = 0; row < KITCHEN_GRID_ROWS; row++) {
    for (let col = 0; col < KITCHEN_GRID_COLS; col++) {
      let kind: KitchenTileKind = 'floor';
      let initialItem: KitchenCarryItem | undefined;
      let initialPlateCount: number | undefined;

      if (row === 0) {
        // North Banquet Wall: West Cutting Board (3), Pizza Oven (5), East Majmar Stoves (7,9) & Couscoussier (11)
        kind = 'counter';
        if (col === 3) {
          kind = 'cutting_board';
        } else if (col === 5) {
          kind = 'pizza_oven';
        } else if (col === 7) {
          kind = 'majmar_stove';
          initialItem = { id: 'init-tagine-1', kind: 'tagine_pot' };
        } else if (col === 9) {
          kind = 'majmar_stove';
          initialItem = { id: 'init-tagine-2', kind: 'tagine_pot' };
        } else if (col === 11) {
          kind = 'couscous_pot';
          initialItem = { id: 'init-couscoussier', kind: 'couscoussier' };
        }
      } else if (col === 0 && row >= 1 && row <= 8) {
        // West Prep & Pantry Wing: Cheese (1), Crates (2..6), Sauce Caddy (7), Trash Bin (8)
        kind = 'counter';
        if (row === 1) kind = 'crate_cheese';
        else if (row === 2) kind = 'crate_meat';
        else if (row === 3) kind = 'crate_chicken';
        else if (row === 4) kind = 'crate_veggies';
        else if (row === 5) kind = 'crate_dough';
        else if (row === 6) kind = 'crate_mint_tea';
        else if (row === 7) kind = 'crate_sauce';
        else if (row === 8) kind = 'trash_bin';
      } else if (col === KITCHEN_GRID_COLS - 1 && row >= 1 && row <= 8) {
        // East Banquet Service Wing: Serving Pass (rows 3,4), Dirty Return (row 5), Plate Stack (row 6), Wash Sink (row 8)
        kind = 'counter';
        if (row === 3 || row === 4) {
          kind = 'serving_pass';
        } else if (row === 6) {
          kind = 'plate_stack';
          initialPlateCount = 4;
        } else if (row === 8) {
          kind = 'wash_sink';
        }
      } else if (row === KITCHEN_GRID_ROWS - 1) {
        // South Banquet Wall: Extinguisher (4), Griddle (8), Tea Seeds (9), Tea Burner (10), Sugar (11)
        kind = 'counter';
        if (col === 4) {
          initialItem = { id: 'init-extinguisher', kind: 'fire_extinguisher' };
        } else if (col === 8) {
          kind = 'griddle_pan';
        } else if (col === 9) {
          kind = 'crate_tea_seeds';
        } else if (col === 10) {
          kind = 'tea_burner';
          initialItem = { id: 'init-berrad', kind: 'berrad_teapot' };
        } else if (col === 11) {
          kind = 'crate_sugar';
        }
      } else if (col === 6 && row >= 3 && row <= 6) {
        // Central Vertical Marble Pass-Through Spine (col 6, rows 3..6)
        // Leaves 2-tile wide archways North (rows 1..2) & South (rows 7..8) for effortless flow
        kind = row === 3 || row === 6 ? 'cutting_board' : 'counter';
      }

      tiles.push({
        col,
        row,
        kind,
        ...(initialItem ? { initialItem } : {}),
        ...(typeof initialPlateCount === 'number' ? { initialPlateCount } : {}),
      });
    }
  }

  return tiles;
}

export const RIAD_KITCHEN_MAP: KitchenMapDef = {
  id: 'riad_kitchen',
  icon: '🍲',
  theme: 'riad',
  cols: KITCHEN_GRID_COLS,
  rows: KITCHEN_GRID_ROWS,
  tileSize: KITCHEN_TILE_SIZE,
  name: {
    fr: 'Cuisine du Riad',
    en: 'Riad Kitchen',
    ar: 'مطبخ الرياض',
  },
  dirtyReturnTile: KITCHEN_DIRTY_RETURN_TILE,
  plateStackTile: KITCHEN_PLATE_STACK_TILE,
  washSinkTile: KITCHEN_WASH_SINK_TILE,
  extinguisherHomeTile: { col: 9, row: 9 },
  // Open West-Central avenue (col 3, row 4.5), facing East toward the island & stoves
  spawn: { col: 3, row: 4.5, yaw: Math.PI / 2 },
  // 4 spacious non-overlapping floor positions around the central 2x2 prep island (6..7, 4..5)
  spawns: [
    { col: 3.5, row: 3.5, yaw: Math.PI * 0.5 },
    { col: 9.5, row: 3.5, yaw: -Math.PI * 0.5 },
    { col: 3.5, row: 6.5, yaw: Math.PI * 0.5 },
    { col: 9.5, row: 6.5, yaw: -Math.PI * 0.5 },
  ],
  tiles: buildRiadKitchenTiles(),
};

export const JEMAA_NIGHT_MAP: KitchenMapDef = {
  id: 'jemaa_night',
  icon: '🏮',
  theme: 'jemaa_night',
  cols: KITCHEN_GRID_COLS,
  rows: KITCHEN_GRID_ROWS,
  tileSize: KITCHEN_TILE_SIZE,
  name: {
    fr: 'Jemaa el-Fna (Nuit)',
    en: 'Jemaa el-Fna Night',
    ar: 'ساحة جامع الفنا ليلاً',
  },
  dirtyReturnTile: { col: 13, row: 4 },
  plateStackTile: { col: 13, row: 5 },
  washSinkTile: { col: 13, row: 7 },
  extinguisherHomeTile: { col: 6, row: 9 },
  spawn: { col: 2, row: 2, yaw: Math.PI * 0.5 },
  spawns: [
    { col: 2, row: 2, yaw: Math.PI * 0.5 },
    { col: 11, row: 2, yaw: -Math.PI * 0.5 },
    { col: 2, row: 7, yaw: Math.PI * 0.5 },
    { col: 11, row: 7, yaw: -Math.PI * 0.5 },
  ],
  tiles: buildJemaaNightTiles(),
};

export const ROYAL_WEDDING_MAP: KitchenMapDef = {
  id: 'royal_wedding',
  icon: '👑',
  theme: 'royal_wedding',
  cols: KITCHEN_GRID_COLS,
  rows: KITCHEN_GRID_ROWS,
  tileSize: KITCHEN_TILE_SIZE,
  name: {
    fr: 'Mariage Royal',
    en: 'Royal Wedding',
    ar: 'مطبخ العرس الملكي',
  },
  dirtyReturnTile: { col: 13, row: 5 },
  plateStackTile: { col: 13, row: 6 },
  washSinkTile: { col: 13, row: 8 },
  extinguisherHomeTile: { col: 4, row: 9 },
  spawn: { col: 3, row: 3, yaw: Math.PI * 0.5 },
  spawns: [
    { col: 3, row: 3, yaw: Math.PI * 0.5 },
    { col: 3, row: 6, yaw: Math.PI * 0.5 },
    { col: 10, row: 3, yaw: -Math.PI * 0.5 },
    { col: 10, row: 6, yaw: -Math.PI * 0.5 },
  ],
  tiles: buildRoyalWeddingTiles(),
};

export const KITCHEN_MAPS: Record<KitchenMapId, KitchenMapDef> = {
  riad_kitchen: RIAD_KITCHEN_MAP,
  jemaa_night: JEMAA_NIGHT_MAP,
  royal_wedding: ROYAL_WEDDING_MAP,
};

export const KITCHEN_MAP_LIST: readonly KitchenMapDef[] = [
  RIAD_KITCHEN_MAP,
  JEMAA_NIGHT_MAP,
  ROYAL_WEDDING_MAP,
];

export function isValidKitchenMapId(id: unknown): id is KitchenMapId {
  return typeof id === 'string' && Object.prototype.hasOwnProperty.call(KITCHEN_MAPS, id);
}

export function getKitchenMap(id?: unknown): KitchenMapDef {
  if (isValidKitchenMapId(id)) {
    return KITCHEN_MAPS[id];
  }
  return RIAD_KITCHEN_MAP;
}

export function getKitchenSpawnForSlot(
  map: KitchenMapDef,
  slotIndex: number,
  totalPlayers: number = 1,
): KitchenSpawnPoint {
  if (totalPlayers <= 1 || !map.spawns || map.spawns.length === 0) {
    return map.spawn;
  }
  const safeIdx = ((Math.trunc(slotIndex) % map.spawns.length) + map.spawns.length) % map.spawns.length;
  return map.spawns[safeIdx];
}

export interface SolidCounterRect {
  col: number;
  row: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function buildSolidCounterRects(map: KitchenMapDef): SolidCounterRect[] {
  const half = map.tileSize * 0.5;
  const rects: SolidCounterRect[] = [];
  for (const tile of map.tiles) {
    if (isWalkableTileKind(tile.kind)) continue;
    const { x, z } = tileToWorld(tile.col, tile.row, map.cols, map.rows, map.tileSize);
    rects.push({
      col: tile.col,
      row: tile.row,
      minX: x - half,
      maxX: x + half,
      minZ: z - half,
      maxZ: z + half,
    });
  }
  return rects;
}

/**
 * Resolves smooth circle-vs-AABB collision with axis-sliding so the chef glides
 * naturally along counters and around central island corners without snagging.
 */
export function resolveKitchenMovement(
  currentX: number,
  currentZ: number,
  desiredX: number,
  desiredZ: number,
  radius: number,
  solids: readonly SolidCounterRect[],
  map: KitchenMapDef = RIAD_KITCHEN_MAP,
): { x: number; z: number } {
  const halfTile = map.tileSize * 0.5;
  const minPlayableX = tileToWorld(0, 0, map.cols, map.rows, map.tileSize).x + halfTile + radius;
  const maxPlayableX =
    tileToWorld(map.cols - 1, 0, map.cols, map.rows, map.tileSize).x - halfTile - radius;
  const minPlayableZ = tileToWorld(0, 0, map.cols, map.rows, map.tileSize).z + halfTile + radius;
  const maxPlayableZ =
    tileToWorld(0, map.rows - 1, map.cols, map.rows, map.tileSize).z - halfTile - radius;

  let x = Math.max(minPlayableX, Math.min(maxPlayableX, desiredX));
  let z = Math.max(minPlayableZ, Math.min(maxPlayableZ, desiredZ));

  // Iterative circle-vs-AABB push-out (2 passes handles concave corners cleanly)
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < solids.length; i++) {
      const box = solids[i];
      const closestX = Math.max(box.minX, Math.min(x, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
      const dx = x - closestX;
      const dz = z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          x += (dx / dist) * overlap;
          z += (dz / dist) * overlap;
        } else {
          // Center fell inside AABB; push out along shortest axis
          const penLeft = Math.abs(x - box.minX);
          const penRight = Math.abs(box.maxX - x);
          const penTop = Math.abs(z - box.minZ);
          const penBottom = Math.abs(box.maxZ - z);
          const minPen = Math.min(penLeft, penRight, penTop, penBottom);
          if (minPen === penLeft) x = box.minX - radius;
          else if (minPen === penRight) x = box.maxX + radius;
          else if (minPen === penTop) z = box.minZ - radius;
          else z = box.maxZ + radius;
        }
      }
    }
    x = Math.max(minPlayableX, Math.min(maxPlayableX, x));
    z = Math.max(minPlayableZ, Math.min(maxPlayableZ, z));
  }

  // Safety guard against NaN
  if (!Number.isFinite(x) || !Number.isFinite(z)) {
    return { x: currentX, z: currentZ };
  }
  return { x, z };
}

/**
 * Applies gentle anti-trap soft separation against teammates so chefs never clip inside
 * each other while guaranteeing they can NEVER hard-block a colleague in a kitchen aisle.
 */
export function applySoftChefSeparation(
  x: number,
  z: number,
  otherChefs: ReadonlyArray<{ x: number; z: number }>,
  solids: readonly SolidCounterRect[],
  map: KitchenMapDef = RIAD_KITCHEN_MAP,
  softRadius: number = KITCHEN_CHEF_SOFT_SEP_RADIUS,
): { x: number; z: number } {
  if (otherChefs.length === 0) return { x, z };
  const minDist = softRadius * 2;
  let pushX = 0;
  let pushZ = 0;

  for (let i = 0; i < otherChefs.length; i++) {
    const other = otherChefs[i];
    const dx = x - other.x;
    const dz = z - other.z;
    const distSq = dx * dx + dz * dz;
    if (distSq >= minDist * minDist) continue;
    const dist = Math.sqrt(distSq);
    // Soft fractional push (0.32 factor) keeps aisles smooth & non-trapping
    const overlap = (minDist - dist) * 0.32;
    if (dist > 1e-4) {
      pushX += (dx / dist) * overlap;
      pushZ += (dz / dist) * overlap;
    } else {
      // Deterministic tiny lateral nudge if perfectly stacked
      pushX += (i % 2 === 0 ? 1 : -1) * 0.08;
      pushZ += (i % 2 === 0 ? -1 : 1) * 0.06;
    }
  }

  if (Math.abs(pushX) < 1e-5 && Math.abs(pushZ) < 1e-5) {
    return { x, z };
  }

  return resolveKitchenMovement(
    x,
    z,
    x + pushX,
    z + pushZ,
    KITCHEN_CHEF_RADIUS,
    solids,
    map,
  );
}

/**
 * Finds the exact counter tile directly in front of the chef (based on position + facing yaw)
 * so counter highlighting and Take/Place interactions feel effortless and accurate on phones.
 */
export function findTargetedCounterTile(
  chefX: number,
  chefZ: number,
  chefYaw: number,
  map: KitchenMapDef,
  tileLookup: ReadonlyMap<string, KitchenTileDef>,
): KitchenTileDef | null {
  const dirX = Math.sin(chefYaw);
  const dirZ = Math.cos(chefYaw);
  const reachDist = map.tileSize * 0.72;

  // Primary probe directly in front of the chef's outstretched hands
  const probeX = chefX + dirX * reachDist;
  const probeZ = chefZ + dirZ * reachDist;
  const primary = worldToTile(probeX, probeZ, map.cols, map.rows, map.tileSize);
  const primaryTile = tileLookup.get(tileKey(primary.col, primary.row));
  if (primaryTile && !isWalkableTileKind(primaryTile.kind)) {
    return primaryTile;
  }

  // Secondary forgiveness cone: nearest adjacent solid counter within comfortable arm reach
  const maxReach = map.tileSize * 1.15;
  let bestTile: KitchenTileDef | null = null;
  let bestScore = -Infinity;

  const base = worldToTile(chefX, chefZ, map.cols, map.rows, map.tileSize);
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dc === 0 && dr === 0) continue;
      const cand = tileLookup.get(tileKey(base.col + dc, base.row + dr));
      if (!cand || isWalkableTileKind(cand.kind)) continue;
      const pos = tileToWorld(cand.col, cand.row, map.cols, map.rows, map.tileSize);
      const vx = pos.x - chefX;
      const vz = pos.z - chefZ;
      const dist = Math.hypot(vx, vz);
      if (dist > maxReach || dist < 1e-4) continue;
      const alignment = (vx * dirX + vz * dirZ) / dist;
      if (alignment < 0.35) continue;
      const score = alignment * 1.6 - dist / map.tileSize;
      if (score > bestScore) {
        bestScore = score;
        bestTile = cand;
      }
    }
  }

  return bestTile;
}
