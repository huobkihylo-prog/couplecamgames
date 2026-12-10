import {
  crateIngredientForTile,
  isWalkableTileKind,
  tileKey,
  type KitchenCarryItem,
  type KitchenMapDef,
  type KitchenTileDef,
  type KitchenTileKind,
} from './kitchenMap';

export interface KitchenSurfaceState {
  /** Single item resting on top of this counter/appliance/board. */
  item: KitchenCarryItem | null;
  /** Number of clean ceramic plates available when tile is `plate_stack`. */
  plateCount: number;
}

export interface KitchenCarryWorldState {
  heldItem: KitchenCarryItem | null;
  surfaces: Record<string, KitchenSurfaceState>;
  nextItemSeq: number;
}

export type KitchenInteractOutcome =
  | 'picked_crate'
  | 'picked_plate'
  | 'returned_plate'
  | 'picked_surface'
  | 'placed_surface'
  | 'swapped_surface'
  | 'trashed_item'
  | 'blocked';

export interface KitchenInteractResult {
  state: KitchenCarryWorldState;
  outcome: KitchenInteractOutcome;
  affectedItem: KitchenCarryItem | null;
}

export function createInitialKitchenCarryState(map: KitchenMapDef): KitchenCarryWorldState {
  const surfaces: Record<string, KitchenSurfaceState> = {};
  for (const tile of map.tiles) {
    if (isWalkableTileKind(tile.kind)) continue;
    surfaces[tileKey(tile.col, tile.row)] = {
      item: tile.initialItem ? { ...tile.initialItem } : null,
      plateCount: tile.kind === 'plate_stack' ? (tile.initialPlateCount ?? 4) : 0,
    };
  }
  return {
    heldItem: null,
    surfaces,
    nextItemSeq: 1,
  };
}

function canPlaceOnTileKind(kind: KitchenTileKind, item: KitchenCarryItem): boolean {
  switch (kind) {
    case 'counter':
    case 'cutting_board':
    case 'serving_pass':
      return true;
    case 'majmar_stove':
      return item.kind === 'tagine_pot' || item.kind === 'ingredient';
    case 'couscous_pot':
      return item.kind === 'couscoussier' || item.kind === 'ingredient';
    case 'griddle_pan':
    case 'pizza_oven':
      return item.kind === 'ingredient';
    case 'tea_burner':
      return item.kind === 'berrad_teapot' || item.kind === 'ingredient';
    case 'wash_sink':
      return item.kind === 'plate';
    default:
      return false;
  }
}

function isDisposableInTrash(item: KitchenCarryItem): boolean {
  // Ingredients can always be discarded into the trash bin; permanent cookware & fire extinguisher stay safe.
  return item.kind === 'ingredient';
}

/**
 * Pure Step 1 Pick-Up / Place / Swap / Trash interaction handler for the tile directly in front of the chef.
 */
export function interactWithKitchenTile(
  world: KitchenCarryWorldState,
  tile: KitchenTileDef | null,
): KitchenInteractResult {
  if (!tile || isWalkableTileKind(tile.kind)) {
    return { state: world, outcome: 'blocked', affectedItem: null };
  }

  const key = tileKey(tile.col, tile.row);
  const surface = world.surfaces[key] ?? { item: null, plateCount: 0 };
  const held = world.heldItem;

  // 1. Trash Bin: discard held ingredient cleanly
  if (tile.kind === 'trash_bin') {
    if (held && isDisposableInTrash(held)) {
      return {
        state: {
          ...world,
          heldItem: null,
        },
        outcome: 'trashed_item',
        affectedItem: held,
      };
    }
    return { state: world, outcome: 'blocked', affectedItem: null };
  }

  // 2. Clean Plates Stack: take a clean plate when empty-handed, or return a held plate back to the stack
  if (tile.kind === 'plate_stack') {
    if (!held && surface.plateCount > 0) {
      const plateItem: KitchenCarryItem = {
        id: `plate-${world.nextItemSeq}`,
        kind: 'plate',
      };
      return {
        state: {
          heldItem: plateItem,
          surfaces: {
            ...world.surfaces,
            [key]: { ...surface, plateCount: surface.plateCount - 1 },
          },
          nextItemSeq: world.nextItemSeq + 1,
        },
        outcome: 'picked_plate',
        affectedItem: plateItem,
      };
    }
    if (held && held.kind === 'plate' && surface.plateCount < 6) {
      return {
        state: {
          heldItem: null,
          surfaces: {
            ...world.surfaces,
            [key]: { ...surface, plateCount: surface.plateCount + 1 },
          },
          nextItemSeq: world.nextItemSeq,
        },
        outcome: 'returned_plate',
        affectedItem: held,
      };
    }
    return { state: world, outcome: 'blocked', affectedItem: null };
  }

  // 3. Raw Ingredient Crates: spawn fresh ingredient when empty-handed, or pick up / place temporary item on crate lid
  const crateIngredient = crateIngredientForTile(tile.kind);
  if (crateIngredient) {
    if (!held) {
      if (surface.item) {
        const picked = surface.item;
        return {
          state: {
            heldItem: picked,
            surfaces: {
              ...world.surfaces,
              [key]: { ...surface, item: null },
            },
            nextItemSeq: world.nextItemSeq,
          },
          outcome: 'picked_surface',
          affectedItem: picked,
        };
      }
      const fresh: KitchenCarryItem = {
        id: `ing-${crateIngredient}-${world.nextItemSeq}`,
        kind: 'ingredient',
        ingredientId: crateIngredient,
      };
      return {
        state: {
          heldItem: fresh,
          surfaces: world.surfaces,
          nextItemSeq: world.nextItemSeq + 1,
        },
        outcome: 'picked_crate',
        affectedItem: fresh,
      };
    }
    // Holding an item near a crate: allow placing onto the crate lid if empty
    if (!surface.item) {
      return {
        state: {
          heldItem: null,
          surfaces: {
            ...world.surfaces,
            [key]: { ...surface, item: held },
          },
          nextItemSeq: world.nextItemSeq,
        },
        outcome: 'placed_surface',
        affectedItem: held,
      };
    }
    return { state: world, outcome: 'blocked', affectedItem: null };
  }

  // 4. General Counters, Cutting Boards, Central Island, Stoves, Burners, Sink, Serving Pass
  if (!held && surface.item) {
    const picked = surface.item;
    return {
      state: {
        heldItem: picked,
        surfaces: {
          ...world.surfaces,
          [key]: { ...surface, item: null },
        },
        nextItemSeq: world.nextItemSeq,
      },
      outcome: 'picked_surface',
      affectedItem: picked,
    };
  }

  if (held && !surface.item) {
    if (!canPlaceOnTileKind(tile.kind, held)) {
      return { state: world, outcome: 'blocked', affectedItem: null };
    }
    return {
      state: {
        heldItem: null,
        surfaces: {
          ...world.surfaces,
          [key]: { ...surface, item: held },
        },
        nextItemSeq: world.nextItemSeq,
      },
      outcome: 'placed_surface',
      affectedItem: held,
    };
  }

  // Smooth 1-tap swap when holding an item and targeting a counter that already holds another item
  if (held && surface.item && canPlaceOnTileKind(tile.kind, held)) {
    const previousSurfaceItem = surface.item;
    return {
      state: {
        heldItem: previousSurfaceItem,
        surfaces: {
          ...world.surfaces,
          [key]: { ...surface, item: held },
        },
        nextItemSeq: world.nextItemSeq,
      },
      outcome: 'swapped_surface',
      affectedItem: previousSurfaceItem,
    };
  }

  return { state: world, outcome: 'blocked', affectedItem: null };
}
