import type { DishId, IngredientId, LocalizedText } from './kitchenRecipes';

export type KitchenMapId = 'riad_kitchen';

export type KitchenTileKind =
  | 'floor'
  | 'counter'
  | 'majmar_stove'
  | 'couscous_pot'
  | 'griddle_pan'
  | 'tea_burner'
  | 'crate_meat'
  | 'crate_chicken'
  | 'crate_veggies'
  | 'crate_dough'
  | 'crate_mint_tea'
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

/** East counter tile directly between the Serving Pass (13,5) and Wash Sink (13,7) where dirty plates return. */
export const KITCHEN_DIRTY_RETURN_TILE = { col: 13, row: 6 } as const;
/** East Clean Plates Stack tile. */
export const KITCHEN_PLATE_STACK_TILE = { col: 13, row: 2 } as const;
/** East Wash Sink tile. */
export const KITCHEN_WASH_SINK_TILE = { col: 13, row: 7 } as const;

export interface KitchenTileDef {
  col: number;
  row: number;
  kind: KitchenTileKind;
  /** Optional initial carryable item resting on this counter at match start. */
  initialItem?: KitchenCarryItem;
  /** Initial plate count for plate_stack tiles. */
  initialPlateCount?: number;
}

export interface KitchenMapDef {
  id: KitchenMapId;
  cols: number;
  rows: number;
  tileSize: number;
  name: LocalizedText;
  /** Spawn position in tile coordinates (col, row) and initial facing yaw (radians). */
  spawn: { col: number; row: number; yaw: number };
  tiles: readonly KitchenTileDef[];
}

export const KITCHEN_GRID_COLS = 14;
export const KITCHEN_GRID_ROWS = 10;
export const KITCHEN_TILE_SIZE = 1.4;
export const KITCHEN_CHEF_RADIUS = 0.42;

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
        // North Counter Wall: 2 Majmar Clay Stoves, 1 Couscous Steamer, 1 Flat Iron Griddle, 1 Tea Burner
        kind = 'counter';
        if (col === 2) {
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
        }
      } else if (col === 0 && row >= 1 && row <= 8) {
        // West Counter Wall: 5 Raw Ingredient Crates + Trash Bin in SW corner
        kind = 'counter';
        if (row === 1) kind = 'crate_meat';
        else if (row === 2) kind = 'crate_chicken';
        else if (row === 3) kind = 'crate_veggies';
        else if (row === 5) kind = 'crate_dough';
        else if (row === 6) kind = 'crate_mint_tea';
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

export const RIAD_KITCHEN_MAP: KitchenMapDef = {
  id: 'riad_kitchen',
  cols: KITCHEN_GRID_COLS,
  rows: KITCHEN_GRID_ROWS,
  tileSize: KITCHEN_TILE_SIZE,
  name: {
    fr: 'Cuisine du Riad',
    en: 'Riad Kitchen',
    ar: 'مطبخ الرياض',
  },
  // Open West-Central avenue (col 3, row 4.5), facing North-East / East toward the island & stoves
  spawn: { col: 3, row: 4.5, yaw: Math.PI / 2 },
  tiles: buildRiadKitchenTiles(),
};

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
