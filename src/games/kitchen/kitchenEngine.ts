import {
  RIAD_KITCHEN_MAP,
  crateIngredientForTile,
  isWalkableTileKind,
  tileKey,
  tileToWorld,
  type KitchenCarryItem,
  type KitchenMapDef,
  type KitchenTileDef,
  type KitchenTileKind,
} from './kitchenMap';
import {
  KITCHEN_RECIPES,
  ingredientNeedsChop,
  matchDishRecipe,
  type DishId,
  type IngredientId,
} from './kitchenRecipes';

export const CHOP_DURATION_SEC = 1.8;
export const WASH_DURATION_SEC = 1.8;
export const BURN_WARNING_WINDOW_SEC = 3.5;
export const DIRTY_PLATE_RETURN_DELAY_SEC = 3.5;
export const MAX_PLATE_STACK = 6;
export const MAX_DIRTY_STACK = 4;

// Step 3 & Step 4: Rush Clock, Order Tickets, Co-op Scaling, Combos, Fires & CO₂ Extinguisher constants
export const KITCHEN_SHIFT_DURATION_SEC = 180;
export const KITCHEN_READY_COUNTDOWN_SEC = 2.1;
export const ORDER_PATIENCE_STANDARD_SEC = 55;
export const ORDER_PATIENCE_COUSCOUS_SEC = 70;
export const ORDER_EXPIRE_PENALTY_PTS = 30;
export const ORDER_EMPTY_RESPAWN_SEC = 2.0;
export const ORDER_SPAWN_START_INTERVAL_SEC = 15.0;
export const ORDER_SPAWN_END_INTERVAL_SEC = 11.5;
export const KITCHEN_MAX_COMBO = 4;

export interface KitchenCoopScaling {
  playerCount: number;
  orderStartIntervalSec: number;
  orderEndIntervalSec: number;
  starThresholds: readonly [number, number, number];
}

export const KITCHEN_COOP_SCALING: Record<
  'solo' | 'duo' | 'squad',
  Omit<KitchenCoopScaling, 'playerCount'>
> = {
  solo: {
    orderStartIntervalSec: 15.0,
    orderEndIntervalSec: 11.5,
    starThresholds: [220, 480, 780],
  },
  duo: {
    orderStartIntervalSec: 12.5,
    orderEndIntervalSec: 9.5,
    starThresholds: [300, 650, 1050],
  },
  squad: {
    orderStartIntervalSec: 10.0,
    orderEndIntervalSec: 7.5,
    starThresholds: [380, 820, 1300],
  },
};

export const KITCHEN_STAR_THRESHOLDS = KITCHEN_COOP_SCALING.solo.starThresholds;

export const FIRE_IGNITION_AFTER_BURNT_SEC = 3.5;
export const FIRE_SPREAD_INTERVAL_SEC = 9.0;
export const FIRE_MAX_BURNING_TILES = 6;
export const EXTINGUISH_DURATION_SEC = 1.6;
export const EXTINGUISHER_SPRAY_RANGE = 2.6;
export const KITCHEN_EXTINGUISHER_HOME_TILE = { col: 9, row: 9 } as const;

export type KitchenMatchPhase = 'ready' | 'playing' | 'ended';

export interface KitchenOrderTicket {
  id: string;
  dishId: DishId;
  patienceSec: number;
  maxPatienceSec: number;
}

export interface KitchenEngineSurface {
  item: KitchenCarryItem | null;
  /** Clean plates stacked on `plate_stack`. */
  plateCount: number;
  /** Dirty plates stacked on dirty-return slot `(13,6)` or submerged in `wash_sink` `(13,7)`. */
  dirtyPlateCount: number;
  /** 0..1 scrubbing progress for the current dirty plate in `wash_sink`. */
  washProgress: number;
  /** Seconds a burnt dish has remained on an active heat source (ignites at 3.5s). */
  burntHeatElapsedSec: number;
  /** 0 = no fire; 0..1 active fire intensity on this counter tile. */
  fireIntensity: number;
  /** Seconds elapsed toward next orthogonal fire spread (9.0s). */
  fireSpreadTimerSec: number;
}

export interface KitchenEngineState {
  heldItem: KitchenCarryItem | null;
  /** Step 4 Multi-Chef held items keyed by canonical playerId (e.g. 'seat-0'..'seat-3' or 'local'). */
  chefsHeldItems: Record<string, KitchenCarryItem | null>;
  /** Number of seated chefs (1..4) governing order cadence and star thresholds. */
  playerCount: number;
  surfaces: Record<string, KitchenEngineSurface>;
  nextItemSeq: number;
  servedCount: number;
  /** Alias kept in sync with `score` for Step 2 backward compatibility. */
  totalPoints: number;
  /** Countdown timers (seconds) for dirty plates returning after serving dishes. */
  pendingDirtyReturns: number[];
  /** Step 3 Rush Shift & Order Queue state. */
  ordersEnabled: boolean;
  matchPhase: KitchenMatchPhase;
  readyCountdownSec: number;
  shiftTimeLeftSec: number;
  orders: KitchenOrderTicket[];
  nextOrderSeq: number;
  nextOrderSpawnSec: number;
  comboStreak: number;
  score: number;
  expiredCount: number;
  firesExtinguished: number;
}

export interface CreateKitchenStateOptions {
  ordersEnabled?: boolean;
  maxOrders?: number;
  skipCountdown?: boolean;
  playerCount?: number;
  playerIds?: readonly string[];
  rng?: () => number;
}

export interface KitchenChefPose {
  x: number;
  z: number;
  yaw: number;
}

export interface KitchenChefWorkerInput {
  playerId: string;
  x: number;
  z: number;
  yaw: number;
  workHeld: boolean;
  targetTile: KitchenTileDef | null;
}

export interface KitchenSimulationOptions {
  maxOrders?: number;
  rng?: () => number;
  /** Step 4: simultaneous worker inputs for all 1-4 seated chefs (chopping, washing, spraying CO₂). */
  activeWorkers?: readonly KitchenChefWorkerInput[];
}

export type KitchenPrimaryOutcome =
  | 'picked_crate'
  | 'picked_plate'
  | 'picked_dirty_plate'
  | 'returned_plate'
  | 'dropped_dirty_sink'
  | 'picked_surface'
  | 'placed_surface'
  | 'swapped_surface'
  | 'added_ingredient'
  | 'plated_dish'
  | 'served_dish'
  | 'wrong_dish'
  | 'trashed_item'
  | 'invalid_serve'
  | 'blocked';

export interface KitchenPrimaryResult {
  state: KitchenEngineState;
  outcome: KitchenPrimaryOutcome;
  affectedItem: KitchenCarryItem | null;
  servedDishId?: DishId;
  pointsAwarded?: number;
  basePoints?: number;
  tipBonus?: number;
  comboUsed?: number;
  fulfilledOrderId?: string;
}

export interface KitchenTickEvents {
  chopTick: boolean;
  chopCompleted: boolean;
  washTick: boolean;
  washCompleted: boolean;
  sizzleTick: boolean;
  dishReady: DishId[];
  burnWarning: boolean;
  dishBurnt: DishId[];
  dirtyPlateReturned: boolean;
  /** Tile keys where chop flecks or soap bubbles are actively emitting. */
  activeChopTileKey: string | null;
  activeWashTileKey: string | null;
  /** Step 4 Multi-Chef active chop/wash/CO₂ spray lists. */
  activeChopTileKeys: string[];
  activeWashTileKeys: string[];
  extinguishingPlayerIds: string[];
  /** Step 3 Order, Fire, Extinguisher & Rush Clock events. */
  orderArrived: boolean;
  orderExpired: boolean;
  fireIgnited: string[];
  fireSpread: string[];
  fireCrackleTick: boolean;
  extinguisherSpraying: boolean;
  firesExtinguishedKeys: string[];
  countdownTick: boolean;
  shiftStarted: boolean;
  final30sTriggered: boolean;
  rushTick: boolean;
  rushTickUrgent: boolean;
  shiftEnded: boolean;
}

export type KitchenWorkContext = 'chop' | 'wash' | 'extinguish' | 'none';

export function getKitchenCoopScaling(playerCount: number = 1): KitchenCoopScaling {
  const safeCount = Math.max(1, Math.min(4, Math.trunc(playerCount || 1)));
  if (safeCount >= 3) {
    return { playerCount: safeCount, ...KITCHEN_COOP_SCALING.squad };
  }
  if (safeCount === 2) {
    return { playerCount: 2, ...KITCHEN_COOP_SCALING.duo };
  }
  return { playerCount: 1, ...KITCHEN_COOP_SCALING.solo };
}

export function getKitchenStarThresholds(
  playerCount: number = 1,
): readonly [number, number, number] {
  return getKitchenCoopScaling(playerCount).starThresholds;
}

export function computeKitchenStars(score: number, playerCount: number = 1): 0 | 1 | 2 | 3 {
  const thresholds = getKitchenStarThresholds(playerCount);
  if (score >= thresholds[2]) return 3;
  if (score >= thresholds[1]) return 2;
  if (score >= thresholds[0]) return 1;
  return 0;
}

export function getBurningTileKeys(world: KitchenEngineState): string[] {
  const burning: string[] = [];
  for (const [key, surf] of Object.entries(world.surfaces)) {
    if (surf.fireIntensity > 0) {
      burning.push(key);
    }
  }
  return burning;
}

const GENTLE_OPENING_DISHES: readonly DishId[] = ['mint_tea', 'tagine_veggies', 'hot_msemen'];
const EARLY_SHIFT_DISHES: readonly DishId[] = [
  'mint_tea',
  'tagine_veggies',
  'hot_msemen',
  'tagine_chicken',
  'tagine_meat',
  'moroccan_tacos',
  'wood_pizza',
];
const ALL_SHIFT_DISHES: readonly DishId[] = [
  'mint_tea',
  'tagine_veggies',
  'hot_msemen',
  'tagine_chicken',
  'tagine_meat',
  'moroccan_tacos',
  'wood_pizza',
  'royal_couscous',
];

export function getOrderMaxPatienceSec(dishId: DishId): number {
  if (dishId === 'royal_couscous') return ORDER_PATIENCE_COUSCOUS_SEC;
  if (dishId === 'moroccan_tacos' || dishId === 'wood_pizza' || dishId === 'mint_tea') {
    return 65;
  }
  return ORDER_PATIENCE_STANDARD_SEC;
}

export function pickNextOrderDish(
  shiftElapsedSec: number,
  existingOrders: readonly KitchenOrderTicket[],
  rng: () => number = Math.random,
): DishId {
  const pool =
    shiftElapsedSec < 12
      ? GENTLE_OPENING_DISHES
      : shiftElapsedSec < 42
        ? EARLY_SHIFT_DISHES
        : ALL_SHIFT_DISHES;

  // Prefer variety so the strip doesn't duplicate the exact same dish back-to-back unless forced
  const activeDishIds = new Set(existingOrders.map((o) => o.dishId));
  const freshPool = pool.filter((d) => !activeDishIds.has(d));
  const candidates = freshPool.length > 0 ? freshPool : pool;
  const idx = Math.floor(Math.max(0, Math.min(0.999999, rng())) * candidates.length);
  return candidates[idx];
}

export function computeOrderSpawnIntervalSec(
  shiftElapsedSec: number,
  playerCount: number = 1,
): number {
  const scaling = getKitchenCoopScaling(playerCount);
  const progress = Math.max(0, Math.min(1, shiftElapsedSec / KITCHEN_SHIFT_DURATION_SEC));
  return (
    scaling.orderStartIntervalSec -
    (scaling.orderStartIntervalSec - scaling.orderEndIntervalSec) * progress
  );
}

export function isCookwareKind(kind: KitchenCarryItem['kind']): boolean {
  return kind === 'tagine_pot' || kind === 'couscoussier' || kind === 'berrad_teapot';
}

export function isCleanEmptyPlate(item: KitchenCarryItem | null | undefined): boolean {
  return Boolean(item && item.kind === 'plate' && !item.dirty && !item.platedDishId && !item.burnt);
}

export function isDirtyPlate(item: KitchenCarryItem | null | undefined): boolean {
  return Boolean(item && item.kind === 'plate' && item.dirty);
}

export function isPlatedCookedDish(item: KitchenCarryItem | null | undefined): boolean {
  return Boolean(item && item.kind === 'plate' && item.platedDishId && !item.dirty && !item.burnt);
}

export function isReadyToPlateItem(item: KitchenCarryItem | null | undefined): boolean {
  if (!item || item.burnt || !item.cookedDishId) return false;
  return item.cookStatus === 'ready' || item.cookStatus === 'burning';
}

export function getItemVisualSignature(item: KitchenCarryItem | null | undefined): string {
  if (!item) return 'empty';
  const contentsKey = item.contents ? item.contents.join('+') : '';
  return [
    item.id,
    item.kind,
    item.ingredientId ?? '',
    item.chopped ? '1' : '0',
    contentsKey,
    item.cookedDishId ?? '',
    item.cookStatus ?? '',
    item.burnt ? '1' : '0',
    item.platedDishId ?? '',
    item.dirty ? '1' : '0',
  ].join('|');
}

export function resetCookwareEmpty(vessel: KitchenCarryItem): KitchenCarryItem {
  return {
    id: vessel.id,
    kind: vessel.kind,
  };
}

export function createInitialKitchenState(
  map: KitchenMapDef,
  options?: CreateKitchenStateOptions,
): KitchenEngineState {
  const surfaces: Record<string, KitchenEngineSurface> = {};
  for (const tile of map.tiles) {
    if (isWalkableTileKind(tile.kind)) continue;
    surfaces[tileKey(tile.col, tile.row)] = {
      item: tile.initialItem ? { ...tile.initialItem } : null,
      plateCount: tile.kind === 'plate_stack' ? (tile.initialPlateCount ?? 4) : 0,
      dirtyPlateCount: 0,
      washProgress: 0,
      burntHeatElapsedSec: 0,
      fireIntensity: 0,
      fireSpreadTimerSec: 0,
    };
  }

  const ordersEnabled = Boolean(options?.ordersEnabled);
  const rng = options?.rng ?? Math.random;
  const initialOrders: KitchenOrderTicket[] = [];
  let nextOrderSeq = 1;

  if (ordersEnabled) {
    // Start shift immediately with 2 gentle accessible tickets
    for (let i = 0; i < 2; i++) {
      const dishId = pickNextOrderDish(0, initialOrders, rng);
      const maxPatienceSec = getOrderMaxPatienceSec(dishId);
      initialOrders.push({
        id: `ord-${nextOrderSeq}`,
        dishId,
        patienceSec: maxPatienceSec,
        maxPatienceSec,
      });
      nextOrderSeq += 1;
    }
  }

  const skipCountdown = options?.skipCountdown ?? !ordersEnabled;
  const derivedCount = options?.playerIds?.length
    ? options.playerIds.length
    : (options?.playerCount ?? 1);
  const playerCount = Math.max(1, Math.min(4, Math.trunc(derivedCount || 1)));
  const scaling = getKitchenCoopScaling(playerCount);
  const chefsHeldItems: Record<string, KitchenCarryItem | null> = {};
  if (options?.playerIds && options.playerIds.length > 0) {
    for (const pid of options.playerIds) {
      chefsHeldItems[pid] = null;
    }
  } else {
    chefsHeldItems.local = null;
  }

  return {
    heldItem: null,
    chefsHeldItems,
    playerCount,
    surfaces,
    nextItemSeq: 1,
    servedCount: 0,
    totalPoints: 0,
    pendingDirtyReturns: [],
    ordersEnabled,
    matchPhase: skipCountdown ? 'playing' : 'ready',
    readyCountdownSec: skipCountdown ? 0 : KITCHEN_READY_COUNTDOWN_SEC,
    shiftTimeLeftSec: KITCHEN_SHIFT_DURATION_SEC,
    orders: initialOrders,
    nextOrderSeq,
    nextOrderSpawnSec: scaling.orderStartIntervalSec,
    comboStreak: 1,
    score: 0,
    expiredCount: 0,
    firesExtinguished: 0,
  };
}

/**
 * Attempts to load an ingredient into a cooking vessel (tagine_pot, couscoussier, berrad_teapot).
 * Returns the updated vessel if valid, or null if rejected.
 */
export function tryLoadIngredientIntoVessel(
  vessel: KitchenCarryItem,
  ingredientItem: KitchenCarryItem,
): KitchenCarryItem | null {
  if (ingredientItem.kind !== 'ingredient' || !ingredientItem.ingredientId || ingredientItem.burnt) {
    return null;
  }
  if (vessel.burnt) return null;
  // Cannot add more ingredients once a dish is already finished/burning
  if (vessel.cookStatus === 'ready' || vessel.cookStatus === 'burning') {
    return null;
  }

  const ingId = ingredientItem.ingredientId;
  const needsChop = ingredientNeedsChop(ingId);
  if (needsChop && !ingredientItem.chopped) {
    return null;
  }

  const existing: IngredientId[] = vessel.contents ? [...vessel.contents] : [];

  if (vessel.kind === 'tagine_pot') {
    if (existing.length > 0) return null;
    if (ingId !== 'meat' && ingId !== 'chicken' && ingId !== 'veggies') return null;
    const recipe = matchDishRecipe('majmar_stove', [ingId]);
    if (!recipe) return null;
    return {
      ...vessel,
      contents: [ingId],
      cookedDishId: recipe.id,
      cookElapsedSec: 0,
      cookDurationSec: recipe.cookDurationSec,
      burnElapsedSec: 0,
      burnGraceSec: recipe.burnGraceSec,
      cookStatus: 'raw',
      burnt: false,
    };
  }

  if (vessel.kind === 'couscoussier') {
    if (ingId !== 'meat' && ingId !== 'veggies') return null;
    if (existing.includes(ingId)) return null; // Reject duplicate cleanly
    const nextContents = [...existing, ingId];
    const recipe = matchDishRecipe('couscous_pot', nextContents);
    if (recipe) {
      return {
        ...vessel,
        contents: nextContents,
        cookedDishId: recipe.id,
        cookElapsedSec: 0,
        cookDurationSec: recipe.cookDurationSec,
        burnElapsedSec: 0,
        burnGraceSec: recipe.burnGraceSec,
        cookStatus: 'raw',
        burnt: false,
      };
    }
    // Partial (1 of 2 ingredients loaded; waits for the second)
    return {
      ...vessel,
      contents: nextContents,
      cookedDishId: null,
      cookElapsedSec: 0,
      cookDurationSec: undefined,
      burnElapsedSec: 0,
      burnGraceSec: null,
      cookStatus: 'raw',
      burnt: false,
    };
  }

  if (vessel.kind === 'berrad_teapot') {
    if (ingId !== 'mint_tea' && ingId !== 'tea_seeds' && ingId !== 'sugar') return null;
    if (existing.includes(ingId)) return null; // Reject duplicate cleanly
    const nextContents = [...existing, ingId];
    const recipe = matchDishRecipe('tea_burner', nextContents);
    if (recipe) {
      return {
        ...vessel,
        contents: nextContents,
        cookedDishId: recipe.id,
        cookElapsedSec: 0,
        cookDurationSec: recipe.cookDurationSec,
        burnElapsedSec: 0,
        burnGraceSec: recipe.burnGraceSec, // null — Mint Tea NEVER burns!
        cookStatus: 'raw',
        burnt: false,
      };
    }
    // Partial (1 or 2 of 3 tea ingredients loaded; waits for remaining mint/tea_seeds/sugar)
    return {
      ...vessel,
      contents: nextContents,
      cookedDishId: null,
      cookElapsedSec: 0,
      cookDurationSec: undefined,
      burnElapsedSec: 0,
      burnGraceSec: null,
      cookStatus: 'raw',
      burnt: false,
    };
  }

  return null;
}

const TACOS_MEAT_SET: readonly IngredientId[] = ['dough', 'meat', 'sauce'];
const TACOS_CHICKEN_SET: readonly IngredientId[] = ['dough', 'chicken', 'sauce'];
const PIZZA_SET: readonly IngredientId[] = ['dough', 'sauce', 'cheese'];

function isSubsetOf(items: readonly IngredientId[], target: readonly IngredientId[]): boolean {
  return items.every((ing) => target.includes(ing));
}

function getEffectiveAssemblyContents(item: KitchenCarryItem): IngredientId[] | null {
  if (item.kind !== 'ingredient' || item.burnt) return null;
  if (item.contents && item.contents.length > 0) {
    return [...item.contents];
  }
  if (!item.ingredientId) return null;
  // Protein must be chopped before entering Tacos assembly!
  if ((item.ingredientId === 'meat' || item.ingredientId === 'chicken') && !item.chopped) {
    return null;
  }
  return [item.ingredientId];
}

export function isValidTacosAssembly(contents: readonly IngredientId[]): boolean {
  if (contents.length === 0 || contents.length > 3) return false;
  if (new Set(contents).size !== contents.length) return false;
  return isSubsetOf(contents, TACOS_MEAT_SET) || isSubsetOf(contents, TACOS_CHICKEN_SET);
}

export function isValidPizzaAssembly(contents: readonly IngredientId[]): boolean {
  if (contents.length === 0 || contents.length > 3) return false;
  if (new Set(contents).size !== contents.length) return false;
  return isSubsetOf(contents, PIZZA_SET);
}

/**
 * Combines two ingredient/assembly items on a counter, griddle, or inside the Wood-Fired Pizza Oven
 * to build Moroccan Tacos (`dough + chopped meat/chicken + sauce`) or Wood-Fired Pizza (`dough + sauce + cheese`).
 */
export function tryCombineAssemblyItems(
  baseItem: KitchenCarryItem,
  addedItem: KitchenCarryItem,
  tileKind: KitchenTileKind,
): KitchenCarryItem | null {
  if (baseItem.kind !== 'ingredient' || addedItem.kind !== 'ingredient') return null;
  if (baseItem.burnt || addedItem.burnt) return null;
  // Cannot add raw ingredients onto an already finished or burning dish
  if (baseItem.cookStatus === 'ready' || baseItem.cookStatus === 'burning') return null;
  if (addedItem.cookStatus === 'ready' || addedItem.cookStatus === 'burning') return null;

  const baseList = getEffectiveAssemblyContents(baseItem);
  const addedList = getEffectiveAssemblyContents(addedItem);
  if (!baseList || !addedList) return null;

  // Reject duplicates cleanly
  for (const ing of addedList) {
    if (baseList.includes(ing)) return null;
  }
  const merged = [...baseList, ...addedList];
  if (merged.length > 3) return null;

  const validForTile =
    tileKind === 'griddle_pan'
      ? isValidTacosAssembly(merged)
      : tileKind === 'pizza_oven'
        ? isValidPizzaAssembly(merged)
        : isValidTacosAssembly(merged) || isValidPizzaAssembly(merged);

  if (!validForTile) return null;

  const primaryIng: IngredientId = merged.includes('dough') ? 'dough' : merged[0];

  // Auto-arm cooking immediately if placed on the matching appliance and all 3 ingredients are present!
  if (tileKind === 'griddle_pan') {
    const tacosRecipe = matchDishRecipe('griddle_pan', merged);
    if (tacosRecipe) {
      return {
        ...baseItem,
        ingredientId: primaryIng,
        contents: merged,
        chopped: true,
        cookedDishId: tacosRecipe.id,
        cookElapsedSec: 0,
        cookDurationSec: tacosRecipe.cookDurationSec,
        burnElapsedSec: 0,
        burnGraceSec: tacosRecipe.burnGraceSec,
        cookStatus: 'cooking',
        burnt: false,
      };
    }
  } else if (tileKind === 'pizza_oven') {
    const pizzaRecipe = matchDishRecipe('pizza_oven', merged);
    if (pizzaRecipe) {
      return {
        ...baseItem,
        ingredientId: primaryIng,
        contents: merged,
        chopped: true,
        cookedDishId: pizzaRecipe.id,
        cookElapsedSec: 0,
        cookDurationSec: pizzaRecipe.cookDurationSec,
        burnElapsedSec: 0,
        burnGraceSec: pizzaRecipe.burnGraceSec,
        cookStatus: 'cooking',
        burnt: false,
      };
    }
  }

  // Partial or counter-assembled raw Tacos/Pizza ready to carry to Griddle or Pizza Oven
  return {
    ...baseItem,
    ingredientId: primaryIng,
    contents: merged,
    chopped: true,
    cookedDishId: null,
    cookElapsedSec: 0,
    cookDurationSec: undefined,
    burnElapsedSec: 0,
    burnGraceSec: null,
    cookStatus: 'raw',
    burnt: false,
  };
}

function prepareIngredientForGriddle(ingredientItem: KitchenCarryItem): KitchenCarryItem | null {
  if (ingredientItem.kind !== 'ingredient' || ingredientItem.burnt) return null;
  // Already cooking or ready Msemen / Moroccan Tacos being returned to griddle
  if (
    ingredientItem.cookedDishId === 'hot_msemen' ||
    ingredientItem.cookedDishId === 'moroccan_tacos'
  ) {
    return { ...ingredientItem };
  }

  const contents = getEffectiveAssemblyContents(ingredientItem);
  if (!contents || !isValidTacosAssembly(contents)) return null;

  // Complete 3-ingredient Moroccan Tacos -> start grilling!
  const tacosRecipe = matchDishRecipe('griddle_pan', contents);
  if (tacosRecipe) {
    return {
      ...ingredientItem,
      ingredientId: 'dough',
      contents,
      cookedDishId: tacosRecipe.id,
      cookElapsedSec: ingredientItem.cookElapsedSec ?? 0,
      cookDurationSec: tacosRecipe.cookDurationSec,
      burnElapsedSec: ingredientItem.burnElapsedSec ?? 0,
      burnGraceSec: tacosRecipe.burnGraceSec,
      cookStatus: 'cooking',
      burnt: false,
    };
  }

  // Single raw dough -> starts Hot Msemen immediately (can still be upgraded into Tacos by adding meat/chicken or sauce!)
  if (contents.length === 1 && contents[0] === 'dough') {
    const recipe = KITCHEN_RECIPES.hot_msemen;
    return {
      ...ingredientItem,
      cookedDishId: recipe.id,
      cookElapsedSec: ingredientItem.cookElapsedSec ?? 0,
      cookDurationSec: recipe.cookDurationSec,
      burnElapsedSec: ingredientItem.burnElapsedSec ?? 0,
      burnGraceSec: recipe.burnGraceSec,
      cookStatus: 'cooking',
      burnt: false,
    };
  }

  // Partial Tacos prep placed on griddle (e.g., dough+sauce or chopped meat waiting for dough+sauce)
  return {
    ...ingredientItem,
    contents,
    cookedDishId: null,
    cookElapsedSec: 0,
    cookDurationSec: undefined,
    burnElapsedSec: 0,
    burnGraceSec: null,
    cookStatus: 'raw',
    burnt: false,
  };
}

function prepareIngredientForPizzaOven(ingredientItem: KitchenCarryItem): KitchenCarryItem | null {
  if (ingredientItem.kind !== 'ingredient' || ingredientItem.burnt) return null;
  if (ingredientItem.cookedDishId === 'wood_pizza') {
    return { ...ingredientItem };
  }

  const contents = getEffectiveAssemblyContents(ingredientItem);
  if (!contents || !isValidPizzaAssembly(contents)) return null;

  const pizzaRecipe = matchDishRecipe('pizza_oven', contents);
  if (pizzaRecipe) {
    return {
      ...ingredientItem,
      ingredientId: 'dough',
      contents,
      cookedDishId: pizzaRecipe.id,
      cookElapsedSec: ingredientItem.cookElapsedSec ?? 0,
      cookDurationSec: pizzaRecipe.cookDurationSec,
      burnElapsedSec: ingredientItem.burnElapsedSec ?? 0,
      burnGraceSec: pizzaRecipe.burnGraceSec,
      cookStatus: 'cooking',
      burnt: false,
    };
  }

  // Partial Pizza prep (1 or 2 of dough/sauce/cheese) waiting inside oven hearth for remaining toppings
  return {
    ...ingredientItem,
    contents,
    cookedDishId: null,
    cookElapsedSec: 0,
    cookDurationSec: undefined,
    burnElapsedSec: 0,
    burnGraceSec: null,
    cookStatus: 'raw',
    burnt: false,
  };
}

function canPlaceOnTile(kind: KitchenTileKind, item: KitchenCarryItem): boolean {
  switch (kind) {
    case 'counter':
    case 'cutting_board':
      return true;
    case 'majmar_stove':
      return item.kind === 'tagine_pot';
    case 'couscous_pot':
      return item.kind === 'couscoussier';
    case 'griddle_pan': {
      if (item.kind !== 'ingredient' || item.burnt) return false;
      if (item.cookedDishId === 'hot_msemen' || item.cookedDishId === 'moroccan_tacos') return true;
      const contents = getEffectiveAssemblyContents(item);
      return Boolean(contents && isValidTacosAssembly(contents));
    }
    case 'pizza_oven': {
      if (item.kind !== 'ingredient' || item.burnt) return false;
      if (item.cookedDishId === 'wood_pizza') return true;
      const contents = getEffectiveAssemblyContents(item);
      return Boolean(contents && isValidPizzaAssembly(contents));
    }
    case 'tea_burner':
      return item.kind === 'berrad_teapot';
    case 'wash_sink':
      return isDirtyPlate(item);
    default:
      return false;
  }
}

/**
 * Determines whether the secondary contextual Work button (`🔪 / 🫧 / 🧯`) is currently active
 * for the targeted tile (or holding the Fire Extinguisher anywhere) for a specific player.
 */
export function getKitchenWorkContextForPlayer(
  world: KitchenEngineState,
  tile: KitchenTileDef | null,
  playerId?: string,
): KitchenWorkContext {
  const held =
    playerId && Object.prototype.hasOwnProperty.call(world.chefsHeldItems, playerId)
      ? world.chefsHeldItems[playerId]
      : playerId
        ? null
        : world.heldItem;

  if (held?.kind === 'fire_extinguisher') {
    return 'extinguish';
  }
  if (!tile || held) return 'none';
  const key = tileKey(tile.col, tile.row);
  const surface = world.surfaces[key];
  if (!surface || surface.fireIntensity > 0) return 'none';

  if (
    tile.kind === 'cutting_board' &&
    surface.item &&
    surface.item.kind === 'ingredient' &&
    surface.item.ingredientId &&
    ingredientNeedsChop(surface.item.ingredientId) &&
    !surface.item.chopped &&
    !surface.item.burnt
  ) {
    return 'chop';
  }

  if (tile.kind === 'wash_sink' && surface.dirtyPlateCount > 0) {
    return 'wash';
  }

  return 'none';
}

export function getKitchenWorkContext(
  world: KitchenEngineState,
  tile: KitchenTileDef | null,
): KitchenWorkContext {
  return getKitchenWorkContextForPlayer(world, tile);
}

/**
 * Authoritative multi-chef Take / Place / Smart-Plate / Load / Serve / Trash interaction
 * scoped to a specific `playerId` so concurrent grabs from 2-4 chefs can NEVER duplicate items.
 */
export function interactPrimaryKitchenForPlayer(
  world: KitchenEngineState,
  tile: KitchenTileDef | null,
  playerId: string,
  localPlayerId?: string,
  map: KitchenMapDef = RIAD_KITCHEN_MAP,
): KitchenPrimaryResult {
  const playerHeld = world.chefsHeldItems[playerId] ?? null;
  const projectedWorld: KitchenEngineState = {
    ...world,
    heldItem: playerHeld,
  };
  const result = interactPrimaryKitchen(projectedWorld, tile, map);
  if (result.outcome === 'blocked' && result.state === projectedWorld) {
    return { ...result, state: world };
  }
  const nextChefsHeld: Record<string, KitchenCarryItem | null> = {
    ...world.chefsHeldItems,
    [playerId]: result.state.heldItem,
  };
  const localKey = localPlayerId ?? playerId;
  const nextLocalHeld =
    localKey === playerId
      ? result.state.heldItem
      : Object.prototype.hasOwnProperty.call(nextChefsHeld, localKey)
        ? nextChefsHeld[localKey]
        : world.heldItem;
  return {
    ...result,
    state: {
      ...result.state,
      chefsHeldItems: nextChefsHeld,
      heldItem: nextLocalHeld,
    },
  };
}

/**
 * Primary Take / Place / Smart-Plate / Load / Serve / Trash interaction (`✋` / `Space` / `E`).
 */
export function interactPrimaryKitchen(
  world: KitchenEngineState,
  tile: KitchenTileDef | null,
  map: KitchenMapDef = RIAD_KITCHEN_MAP,
): KitchenPrimaryResult {
  if (world.matchPhase !== 'playing') {
    return { state: world, outcome: 'blocked', affectedItem: null };
  }
  if (!tile || isWalkableTileKind(tile.kind)) {
    return { state: world, outcome: 'blocked', affectedItem: null };
  }

  const key = tileKey(tile.col, tile.row);
  const surface = world.surfaces[key] ?? {
    item: null,
    plateCount: 0,
    dirtyPlateCount: 0,
    washProgress: 0,
    burntHeatElapsedSec: 0,
    fireIntensity: 0,
    fireSpreadTimerSec: 0,
  };

  // Burning counter tiles cannot be used for cooking, chopping, plating, pickup, or serving until put out!
  if (surface.fireIntensity > 0) {
    return { state: world, outcome: 'blocked', affectedItem: null };
  }

  const held = world.heldItem;
  const dirtyReturnKey = tileKey(map.dirtyReturnTile.col, map.dirtyReturnTile.row);

  // 1. Trash Bin: discard held ingredient OR empty burnt/loaded pot or plated food cleanly
  if (tile.kind === 'trash_bin') {
    if (!held) return { state: world, outcome: 'blocked', affectedItem: null };

    if (held.kind === 'ingredient') {
      return {
        state: { ...world, heldItem: null },
        outcome: 'trashed_item',
        affectedItem: held,
      };
    }

    if (isCookwareKind(held.kind)) {
      const hasAnything = Boolean(
        (held.contents && held.contents.length > 0) || held.cookedDishId || held.burnt,
      );
      if (hasAnything) {
        const cleaned = resetCookwareEmpty(held);
        return {
          state: { ...world, heldItem: cleaned },
          outcome: 'trashed_item',
          affectedItem: cleaned,
        };
      }
      return { state: world, outcome: 'blocked', affectedItem: null };
    }

    if (held.kind === 'plate' && (held.platedDishId || held.burnt)) {
      const cleanedPlate: KitchenCarryItem = {
        id: held.id,
        kind: 'plate',
        dirty: held.dirty ?? false,
      };
      return {
        state: { ...world, heldItem: cleanedPlate },
        outcome: 'trashed_item',
        affectedItem: cleanedPlate,
      };
    }

    return { state: world, outcome: 'blocked', affectedItem: null };
  }

  // 2. East Serving Pass Window (🛎️): accepts ONLY plated cooked dishes; FIFO ticket matching & tip combos!
  if (tile.kind === 'serving_pass') {
    if (isPlatedCookedDish(held) && held?.platedDishId) {
      const dishId = held.platedDishId;
      const recipe = KITCHEN_RECIPES[dishId];

      if (world.ordersEnabled) {
        // FIFO Smart Match: fulfill the oldest (most urgent) matching active ticket
        const matchIdx = world.orders.findIndex((o) => o.dishId === dishId);
        if (matchIdx === -1) {
          // Wrong dish: clears plate, returns dirty plate after 3.5s, awards 0 pts
          return {
            state: {
              ...world,
              heldItem: null,
              pendingDirtyReturns: [...world.pendingDirtyReturns, DIRTY_PLATE_RETURN_DELAY_SEC],
            },
            outcome: 'wrong_dish',
            affectedItem: held,
            servedDishId: dishId,
            pointsAwarded: 0,
          };
        }

        const matchedOrder = world.orders[matchIdx];
        const patienceRatio =
          matchedOrder.maxPatienceSec > 0
            ? matchedOrder.patienceSec / matchedOrder.maxPatienceSec
            : 0;
        const baseTip = patienceRatio > 0.6 ? 30 : patienceRatio > 0.3 ? 15 : 0;
        const comboUsed = Math.max(1, Math.min(KITCHEN_MAX_COMBO, world.comboStreak));
        const tipBonus = baseTip * comboUsed;
        const basePoints = recipe.basePoints;
        const pointsAwarded = basePoints + tipBonus;
        const nextScore = world.score + pointsAwarded;
        const nextOrders = world.orders.filter((_, idx) => idx !== matchIdx);
        const nextSpawn =
          nextOrders.length === 0
            ? Math.min(world.nextOrderSpawnSec, ORDER_EMPTY_RESPAWN_SEC)
            : world.nextOrderSpawnSec;

        return {
          state: {
            ...world,
            heldItem: null,
            servedCount: world.servedCount + 1,
            score: nextScore,
            totalPoints: nextScore,
            comboStreak: Math.min(KITCHEN_MAX_COMBO, comboUsed + 1),
            orders: nextOrders,
            nextOrderSpawnSec: nextSpawn,
            pendingDirtyReturns: [...world.pendingDirtyReturns, DIRTY_PLATE_RETURN_DELAY_SEC],
          },
          outcome: 'served_dish',
          affectedItem: held,
          servedDishId: dishId,
          pointsAwarded,
          basePoints,
          tipBonus,
          comboUsed,
          fulfilledOrderId: matchedOrder.id,
        };
      }

      const nextScore = world.score + recipe.basePoints;
      return {
        state: {
          ...world,
          heldItem: null,
          servedCount: world.servedCount + 1,
          score: nextScore,
          totalPoints: nextScore,
          pendingDirtyReturns: [...world.pendingDirtyReturns, DIRTY_PLATE_RETURN_DELAY_SEC],
        },
        outcome: 'served_dish',
        affectedItem: held,
        servedDishId: dishId,
        pointsAwarded: recipe.basePoints,
        basePoints: recipe.basePoints,
        tipBonus: 0,
        comboUsed: 1,
      };
    }
    if (held) {
      return { state: world, outcome: 'invalid_serve', affectedItem: held };
    }
    return { state: world, outcome: 'blocked', affectedItem: null };
  }

  // 3. Wash Sink (🚰): drop held dirty plate into sink (stacks up to MAX_DIRTY_STACK)
  if (tile.kind === 'wash_sink') {
    if (isDirtyPlate(held) && surface.dirtyPlateCount < MAX_DIRTY_STACK) {
      return {
        state: {
          ...world,
          heldItem: null,
          surfaces: {
            ...world.surfaces,
            [key]: {
              ...surface,
              dirtyPlateCount: surface.dirtyPlateCount + 1,
            },
          },
        },
        outcome: 'dropped_dirty_sink',
        affectedItem: held,
      };
    }
    return { state: world, outcome: 'blocked', affectedItem: null };
  }

  // 4. Clean Plates Stack (🍽️): take clean plate, return clean empty plate, OR Way-B plate directly from held cooked vessel!
  if (tile.kind === 'plate_stack') {
    // If there is a plated dish resting on top of the stack (from Way B), pick it up first
    if (!held && surface.item) {
      const picked = surface.item;
      return {
        state: {
          ...world,
          heldItem: picked,
          surfaces: {
            ...world.surfaces,
            [key]: { ...surface, item: null },
          },
        },
        outcome: 'picked_surface',
        affectedItem: picked,
      };
    }

    if (!held && surface.plateCount > 0) {
      const plateItem: KitchenCarryItem = {
        id: `plate-${world.nextItemSeq}`,
        kind: 'plate',
        dirty: false,
      };
      return {
        state: {
          ...world,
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

    // Return a clean empty plate back onto the stack
    if (isCleanEmptyPlate(held) && !surface.item && surface.plateCount < MAX_PLATE_STACK) {
      return {
        state: {
          ...world,
          heldItem: null,
          surfaces: {
            ...world.surfaces,
            [key]: { ...surface, plateCount: surface.plateCount + 1 },
          },
        },
        outcome: 'returned_plate',
        affectedItem: held,
      };
    }

    // Way B Smart Plating: holding a cooked vessel or cooked griddle/oven dish -> plate directly onto top clean plate of the stack!
    if (
      held &&
      (isCookwareKind(held.kind) || held.kind === 'ingredient') &&
      isReadyToPlateItem(held) &&
      held.cookedDishId &&
      !surface.item &&
      surface.plateCount > 0
    ) {
      const platedDish: KitchenCarryItem = {
        id: `plate-${world.nextItemSeq}`,
        kind: 'plate',
        dirty: false,
        platedDishId: held.cookedDishId,
      };
      return {
        state: {
          ...world,
          heldItem: isCookwareKind(held.kind) ? resetCookwareEmpty(held) : null,
          surfaces: {
            ...world.surfaces,
            [key]: {
              ...surface,
              plateCount: surface.plateCount - 1,
              item: platedDish,
            },
          },
          nextItemSeq: world.nextItemSeq + 1,
        },
        outcome: 'plated_dish',
        affectedItem: platedDish,
      };
    }

    return { state: world, outcome: 'blocked', affectedItem: null };
  }

  // 5. Dirty Plate Return Counter (13,6): pick up a stacked dirty plate when empty-handed
  if (key === dirtyReturnKey && !held && !surface.item && surface.dirtyPlateCount > 0) {
    const dirtyPlate: KitchenCarryItem = {
      id: `dirty-plate-${world.nextItemSeq}`,
      kind: 'plate',
      dirty: true,
    };
    return {
      state: {
        ...world,
        heldItem: dirtyPlate,
        surfaces: {
          ...world.surfaces,
          [key]: {
            ...surface,
            dirtyPlateCount: surface.dirtyPlateCount - 1,
          },
        },
        nextItemSeq: world.nextItemSeq + 1,
      },
      outcome: 'picked_dirty_plate',
      affectedItem: dirtyPlate,
    };
  }

  // 6. Two-Way Smart Plating on any counter / stove / griddle / burner
  // Way A: Holding a Clean Empty Plate -> scoop finished dish from pot/berma/berrad/griddle
  if (isCleanEmptyPlate(held) && surface.item && isReadyToPlateItem(surface.item) && surface.item.cookedDishId) {
    const dishId = surface.item.cookedDishId;
    const platedHeld: KitchenCarryItem = {
      ...held!,
      dirty: false,
      platedDishId: dishId,
    };
    const nextSurfaceItem = isCookwareKind(surface.item.kind)
      ? resetCookwareEmpty(surface.item)
      : null; // Griddle msemen leaves griddle empty!
    return {
      state: {
        ...world,
        heldItem: platedHeld,
        surfaces: {
          ...world.surfaces,
          [key]: { ...surface, item: nextSurfaceItem },
        },
      },
      outcome: 'plated_dish',
      affectedItem: platedHeld,
    };
  }

  // Way B: Holding a Cooked Vessel OR Cooked Griddle/Oven Dish -> plate onto a Clean Empty Plate on counter
  if (
    held &&
    (isCookwareKind(held.kind) || held.kind === 'ingredient') &&
    isReadyToPlateItem(held) &&
    held.cookedDishId &&
    isCleanEmptyPlate(surface.item)
  ) {
    const platedOnCounter: KitchenCarryItem = {
      ...surface.item!,
      dirty: false,
      platedDishId: held.cookedDishId,
    };
    return {
      state: {
        ...world,
        heldItem: isCookwareKind(held.kind) ? resetCookwareEmpty(held) : null,
        surfaces: {
          ...world.surfaces,
          [key]: { ...surface, item: platedOnCounter },
        },
      },
      outcome: 'plated_dish',
      affectedItem: platedOnCounter,
    };
  }

  // 7c. Multi-Ingredient Assembly (Moroccan Tacos & Wood-Fired Pizza) on Counters, Cutting Boards, Griddle, or Pizza Oven
  if (
    held &&
    held.kind === 'ingredient' &&
    surface.item &&
    surface.item.kind === 'ingredient' &&
    (tile.kind === 'counter' ||
      tile.kind === 'cutting_board' ||
      tile.kind === 'griddle_pan' ||
      tile.kind === 'pizza_oven')
  ) {
    const combined = tryCombineAssemblyItems(surface.item, held, tile.kind);
    if (combined) {
      return {
        state: {
          ...world,
          heldItem: null,
          surfaces: {
            ...world.surfaces,
            [key]: { ...surface, item: combined },
          },
        },
        outcome: 'added_ingredient',
        affectedItem: combined,
      };
    }
  }

  // 7. Smart Ingredient Loading into Cookware (both directions!)
  // 7a. Holding an ingredient -> drop into a vessel resting on stove or counter
  if (held && held.kind === 'ingredient' && surface.item && isCookwareKind(surface.item.kind)) {
    const loaded = tryLoadIngredientIntoVessel(surface.item, held);
    if (loaded) {
      return {
        state: {
          ...world,
          heldItem: null,
          surfaces: {
            ...world.surfaces,
            [key]: { ...surface, item: loaded },
          },
        },
        outcome: 'added_ingredient',
        affectedItem: loaded,
      };
    }
    return { state: world, outcome: 'blocked', affectedItem: null };
  }

  // 7b. Holding a vessel -> scoop a prepared ingredient sitting on a cutting board/counter straight in
  if (held && isCookwareKind(held.kind) && surface.item && surface.item.kind === 'ingredient') {
    const loaded = tryLoadIngredientIntoVessel(held, surface.item);
    if (loaded) {
      return {
        state: {
          ...world,
          heldItem: loaded,
          surfaces: {
            ...world.surfaces,
            [key]: { ...surface, item: null },
          },
        },
        outcome: 'added_ingredient',
        affectedItem: loaded,
      };
    }
  }

  // 8. Raw Ingredient Crates
  const crateIngredient = crateIngredientForTile(tile.kind);
  if (crateIngredient) {
    if (!held) {
      if (surface.item) {
        const picked = surface.item;
        return {
          state: {
            ...world,
            heldItem: picked,
            surfaces: {
              ...world.surfaces,
              [key]: { ...surface, item: null },
            },
          },
          outcome: 'picked_surface',
          affectedItem: picked,
        };
      }
      const fresh: KitchenCarryItem = {
        id: `ing-${crateIngredient}-${world.nextItemSeq}`,
        kind: 'ingredient',
        ingredientId: crateIngredient,
        chopProgress: 0,
        chopped: false,
      };
      return {
        state: {
          ...world,
          heldItem: fresh,
          nextItemSeq: world.nextItemSeq + 1,
        },
        outcome: 'picked_crate',
        affectedItem: fresh,
      };
    }
    if (!surface.item) {
      return {
        state: {
          ...world,
          heldItem: null,
          surfaces: {
            ...world.surfaces,
            [key]: { ...surface, item: held },
          },
        },
        outcome: 'placed_surface',
        affectedItem: held,
      };
    }
    return { state: world, outcome: 'blocked', affectedItem: null };
  }

  // 9. General Counters, Cutting Boards, Central Island, Stoves, Griddle, Burners
  if (!held && surface.item) {
    const picked = surface.item;
    return {
      state: {
        ...world,
        heldItem: picked,
        surfaces: {
          ...world.surfaces,
          [key]: { ...surface, item: null },
        },
      },
      outcome: 'picked_surface',
      affectedItem: picked,
    };
  }

  if (held && !surface.item) {
    // Prevent placing items directly onto dirty-return stack if dirty plates occupy it
    if (key === dirtyReturnKey && surface.dirtyPlateCount > 0) {
      return { state: world, outcome: 'blocked', affectedItem: null };
    }
    if (!canPlaceOnTile(tile.kind, held)) {
      return { state: world, outcome: 'blocked', affectedItem: null };
    }

    let itemToPlace = held;
    if (tile.kind === 'griddle_pan') {
      const prepared = prepareIngredientForGriddle(held);
      if (!prepared) return { state: world, outcome: 'blocked', affectedItem: null };
      itemToPlace = prepared;
    } else if (tile.kind === 'pizza_oven') {
      const prepared = prepareIngredientForPizzaOven(held);
      if (!prepared) return { state: world, outcome: 'blocked', affectedItem: null };
      itemToPlace = prepared;
    }

    return {
      state: {
        ...world,
        heldItem: null,
        surfaces: {
          ...world.surfaces,
          [key]: { ...surface, item: itemToPlace },
        },
      },
      outcome: 'placed_surface',
      affectedItem: itemToPlace,
    };
  }

  // Smooth 1-tap swap on open counters/boards when neither Smart Plating nor Loading matched
  if (
    held &&
    surface.item &&
    canPlaceOnTile(tile.kind, held) &&
    tile.kind !== 'griddle_pan' &&
    tile.kind !== 'pizza_oven'
  ) {
    const prevItem = surface.item;
    return {
      state: {
        ...world,
        heldItem: prevItem,
        surfaces: {
          ...world.surfaces,
          [key]: { ...surface, item: held },
        },
      },
      outcome: 'swapped_surface',
      affectedItem: prevItem,
    };
  }

  return { state: world, outcome: 'blocked', affectedItem: null };
}

/**
 * Advances active cooking on all heating stations, handles dirty-plate return timers,
 * order tickets, rush clock, kitchen fire ignition/spread, CO₂ extinguisher spraying,
 * and chopping / dishwashing when the player holds the Work (`🔪 / 🫧 / 🧯`) action.
 * Pure deterministic function — safe to run inside 60fps loop with `dt <= 0.05`.
 */
export function stepKitchenSimulation(
  world: KitchenEngineState,
  map: KitchenMapDef,
  dt: number,
  workHeld: boolean,
  targetTile: KitchenTileDef | null,
  elapsedSec: number,
  chefPose?: KitchenChefPose,
  simOptions?: KitchenSimulationOptions,
): { state: KitchenEngineState; events: KitchenTickEvents } {
  const safeDt = Math.max(0, Math.min(dt, 0.05));
  const events: KitchenTickEvents = {
    chopTick: false,
    chopCompleted: false,
    washTick: false,
    washCompleted: false,
    sizzleTick: false,
    dishReady: [],
    burnWarning: false,
    dishBurnt: [],
    dirtyPlateReturned: false,
    activeChopTileKey: null,
    activeWashTileKey: null,
    activeChopTileKeys: [],
    activeWashTileKeys: [],
    extinguishingPlayerIds: [],
    orderArrived: false,
    orderExpired: false,
    fireIgnited: [],
    fireSpread: [],
    fireCrackleTick: false,
    extinguisherSpraying: false,
    firesExtinguishedKeys: [],
    countdownTick: false,
    shiftStarted: false,
    final30sTriggered: false,
    rushTick: false,
    rushTickUrgent: false,
    shiftEnded: false,
  };

  // Shift ended -> freeze simulation cleanly
  if (world.matchPhase === 'ended') {
    return { state: world, events };
  }

  // Launch countdown ('ready' -> 'playing' after 2.1s)
  if (world.matchPhase === 'ready') {
    const prevStep = Math.ceil((world.readyCountdownSec / KITCHEN_READY_COUNTDOWN_SEC) * 3);
    const nextReady = Math.max(0, world.readyCountdownSec - safeDt);
    const nextStep = Math.ceil((nextReady / KITCHEN_READY_COUNTDOWN_SEC) * 3);
    if (nextStep < prevStep && nextReady > 0) {
      events.countdownTick = true;
    }
    if (nextReady <= 0) {
      events.shiftStarted = true;
      return {
        state: {
          ...world,
          matchPhase: 'playing',
          readyCountdownSec: 0,
        },
        events,
      };
    }
    return {
      state: {
        ...world,
        readyCountdownSec: nextReady,
      },
      events,
    };
  }

  const rng = simOptions?.rng ?? Math.random;
  const maxOrders = simOptions?.maxOrders ?? 5;

  let surfacesChanged = false;
  let nextSurfaces: Record<string, KitchenEngineSurface> = world.surfaces;

  const ensureMutableSurfaces = () => {
    if (!surfacesChanged) {
      nextSurfaces = { ...world.surfaces };
      surfacesChanged = true;
    }
  };

  // Helper to count active burning tiles quickly
  const countBurningTiles = (): number => {
    let count = 0;
    for (const s of Object.values(nextSurfaces)) {
      if (s.fireIntensity > 0) count++;
    }
    return count;
  };

  // Tile lookup for orthogonal fire spread
  const tileMap = new Map<string, KitchenTileDef>();
  for (const t of map.tiles) {
    tileMap.set(tileKey(t.col, t.row), t);
  }

  let anyActivelyCooking = false;
  let anyBurningWarning = false;

  // 1. Advance active cooking & burnt-to-fire ignition on all heating stations
  for (const tile of map.tiles) {
    if (
      tile.kind !== 'majmar_stove' &&
      tile.kind !== 'couscous_pot' &&
      tile.kind !== 'griddle_pan' &&
      tile.kind !== 'tea_burner' &&
      tile.kind !== 'pizza_oven'
    ) {
      continue;
    }

    const key = tileKey(tile.col, tile.row);
    const surface = nextSurfaces[key];
    if (!surface) continue;

    // If this station is already on fire, cooking is halted until put out
    if (surface.fireIntensity > 0) continue;

    const item = surface.item;
    if (!item || !item.cookedDishId) {
      if (surface.burntHeatElapsedSec > 0) {
        ensureMutableSurfaces();
        nextSurfaces[key] = { ...surface, burntHeatElapsedSec: 0 };
      }
      continue;
    }

    // Verify matching cookware sits on matching heat source
    const validHeatMatch =
      (tile.kind === 'majmar_stove' && item.kind === 'tagine_pot') ||
      (tile.kind === 'couscous_pot' && item.kind === 'couscoussier') ||
      (tile.kind === 'griddle_pan' &&
        item.kind === 'ingredient' &&
        (item.cookedDishId === 'hot_msemen' || item.cookedDishId === 'moroccan_tacos')) ||
      (tile.kind === 'pizza_oven' &&
        item.kind === 'ingredient' &&
        item.cookedDishId === 'wood_pizza') ||
      (tile.kind === 'tea_burner' && item.kind === 'berrad_teapot');

    if (!validHeatMatch) {
      if (surface.burntHeatElapsedSec > 0) {
        ensureMutableSurfaces();
        nextSurfaces[key] = { ...surface, burntHeatElapsedSec: 0 };
      }
      continue;
    }

    // Step 3 Fire Ignition: burnt Tagine, Couscous Berma, or Msemen left on stove for 3.5s erupts into FIRE!
    // (Mint Tea never becomes burnt, so tea_burner NEVER ignites.)
    if (item.burnt) {
      const nextBurntHeat = surface.burntHeatElapsedSec + safeDt;
      ensureMutableSurfaces();
      if (nextBurntHeat >= FIRE_IGNITION_AFTER_BURNT_SEC) {
        if (countBurningTiles() < FIRE_MAX_BURNING_TILES) {
          nextSurfaces[key] = {
            ...surface,
            burntHeatElapsedSec: 0,
            fireIntensity: 1.0,
            fireSpreadTimerSec: 0,
          };
          events.fireIgnited.push(key);
        } else {
          nextSurfaces[key] = {
            ...surface,
            burntHeatElapsedSec: FIRE_IGNITION_AFTER_BURNT_SEC,
          };
        }
      } else {
        nextSurfaces[key] = {
          ...surface,
          burntHeatElapsedSec: nextBurntHeat,
        };
      }
      continue;
    }

    const recipe = KITCHEN_RECIPES[item.cookedDishId];
    const cookDur = item.cookDurationSec ?? recipe.cookDurationSec;
    const burnGrace = item.burnGraceSec !== undefined ? item.burnGraceSec : recipe.burnGraceSec;
    let cookElapsed = item.cookElapsedSec ?? 0;
    let burnElapsed = item.burnElapsedSec ?? 0;
    let status = item.cookStatus ?? 'raw';
    let burnt = Boolean(item.burnt);

    if (cookElapsed < cookDur) {
      anyActivelyCooking = true;
      cookElapsed = Math.min(cookDur, cookElapsed + safeDt);
      if (cookElapsed >= cookDur) {
        status = 'ready';
        events.dishReady.push(item.cookedDishId);
      } else {
        status = 'cooking';
      }
    } else if (burnGrace !== null && burnGrace > 0) {
      // Cooked dish resting on active heat -> count down burn timer
      anyActivelyCooking = true;
      burnElapsed = Math.min(burnGrace, burnElapsed + safeDt);
      const remainingBurn = burnGrace - burnElapsed;
      if (burnElapsed >= burnGrace) {
        status = 'burnt';
        burnt = true;
        events.dishBurnt.push(item.cookedDishId);
      } else if (remainingBurn <= BURN_WARNING_WINDOW_SEC) {
        status = 'burning';
        anyBurningWarning = true;
      } else {
        status = 'ready';
      }
    } else {
      // Mint Tea (burnGrace === null): stays steaming hot and ready forever!
      status = 'ready';
    }

    if (
      cookElapsed !== (item.cookElapsedSec ?? 0) ||
      burnElapsed !== (item.burnElapsedSec ?? 0) ||
      status !== item.cookStatus ||
      burnt !== Boolean(item.burnt)
    ) {
      ensureMutableSurfaces();
      nextSurfaces[key] = {
        ...surface,
        burntHeatElapsedSec: 0,
        item: {
          ...item,
          cookElapsedSec: cookElapsed,
          cookDurationSec: cookDur,
          burnElapsedSec: burnElapsed,
          burnGraceSec: burnGrace,
          cookStatus: status,
          burnt,
        },
      };
    }
  }

  // 1b. Controlled Fire Spread (every 9.0s -> 1 orthogonal N/S/E/W counter tile, max 6 burning, anti-softlock)
  const burningKeysBeforeSpread: string[] = [];
  for (const [k, s] of Object.entries(nextSurfaces)) {
    if (s.fireIntensity > 0) {
      burningKeysBeforeSpread.push(k);
    }
  }

  if (burningKeysBeforeSpread.length > 0) {
    let totalBurning = burningKeysBeforeSpread.length;
    const dirs: ReadonlyArray<[number, number]> = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    for (const bKey of burningKeysBeforeSpread) {
      const bSurf = nextSurfaces[bKey];
      if (!bSurf || bSurf.fireIntensity <= 0) continue;
      const nextSpreadTimer = bSurf.fireSpreadTimerSec + safeDt;
      ensureMutableSurfaces();

      if (nextSpreadTimer >= FIRE_SPREAD_INTERVAL_SEC) {
        nextSurfaces[bKey] = { ...bSurf, fireSpreadTimerSec: 0 };
        if (totalBurning < FIRE_MAX_BURNING_TILES) {
          const bTile = tileMap.get(bKey);
          if (bTile) {
            const validNeighbors: string[] = [];
            for (const [dc, dr] of dirs) {
              const nKey = tileKey(bTile.col + dc, bTile.row + dr);
              const nTile = tileMap.get(nKey);
              const nSurf = nextSurfaces[nKey];
              if (!nTile || !nSurf || isWalkableTileKind(nTile.kind)) continue;
              if (nSurf.fireIntensity > 0) continue;
              // Anti-softlock: NEVER ignite any tile where the Fire Extinguisher currently rests (including home (9,9))!
              if (nSurf.item?.kind === 'fire_extinguisher') continue;
              validNeighbors.push(nKey);
            }
            if (validNeighbors.length > 0) {
              const pickIdx = Math.floor(
                Math.max(0, Math.min(0.999999, rng())) * validNeighbors.length,
              );
              const targetSpreadKey = validNeighbors[pickIdx];
              const targetSurf = nextSurfaces[targetSpreadKey];
              nextSurfaces[targetSpreadKey] = {
                ...targetSurf,
                fireIntensity: 1.0,
                fireSpreadTimerSec: 0,
              };
              totalBurning += 1;
              events.fireSpread.push(targetSpreadKey);
            }
          }
        }
      } else {
        nextSurfaces[bKey] = { ...bSurf, fireSpreadTimerSec: nextSpreadTimer };
      }
    }
  }

  // Build unified worker list (1-4P online co-op OR single local chef fallback)
  const resolvedWorkers: Array<{
    playerId: string;
    x: number;
    z: number;
    yaw: number;
    workHeld: boolean;
    targetTile: KitchenTileDef | null;
    heldItem: KitchenCarryItem | null;
    hasPose: boolean;
  }> =
    simOptions?.activeWorkers && simOptions.activeWorkers.length > 0
      ? simOptions.activeWorkers.map((w) => ({
          playerId: w.playerId,
          x: w.x,
          z: w.z,
          yaw: w.yaw,
          workHeld: w.workHeld,
          targetTile: w.targetTile,
          heldItem: Object.prototype.hasOwnProperty.call(world.chefsHeldItems, w.playerId)
            ? world.chefsHeldItems[w.playerId]
            : null,
          hasPose: true,
        }))
      : [
          {
            playerId: 'local',
            x: chefPose?.x ?? 0,
            z: chefPose?.z ?? 0,
            yaw: chefPose?.yaw ?? 0,
            workHeld,
            targetTile,
            heldItem: world.heldItem,
            hasPose: Boolean(chefPose),
          },
        ];

  // 1c. CO₂ Fire Extinguisher Spray Cone (any chef holding Work while carrying fire_extinguisher)
  let nextFiresExtinguished = world.firesExtinguished;
  for (let wi = 0; wi < resolvedWorkers.length; wi++) {
    const worker = resolvedWorkers[wi];
    if (!worker.workHeld || worker.heldItem?.kind !== 'fire_extinguisher') continue;
    events.extinguisherSpraying = true;
    events.extinguishingPlayerIds.push(worker.playerId);

    if (worker.hasPose) {
      const fx = Math.sin(worker.yaw);
      const fz = Math.cos(worker.yaw);
      const nozzleX = worker.x + fx * 0.45;
      const nozzleZ = worker.z + fz * 0.45;
      const maxReach = EXTINGUISHER_SPRAY_RANGE + map.tileSize * 0.45;

      for (const [fKey, fSurf] of Object.entries(nextSurfaces)) {
        if (fSurf.fireIntensity <= 0) continue;
        const fTile = tileMap.get(fKey);
        if (!fTile) continue;
        const { x: tx, z: tz } = tileToWorld(
          fTile.col,
          fTile.row,
          map.cols,
          map.rows,
          map.tileSize,
        );
        const dx = tx - nozzleX;
        const dz = tz - nozzleZ;
        const dist = Math.hypot(dx, dz);
        const proj = dx * fx + dz * fz;
        const perp = Math.abs(dx * fz - dz * fx);

        // Generous conical spray beam (~2.6 world units forward)
        if (dist <= maxReach && proj >= -0.25 && perp <= 0.72 + Math.max(0, proj) * 0.38) {
          ensureMutableSurfaces();
          const nextIntensity = Math.max(0, fSurf.fireIntensity - safeDt / EXTINGUISH_DURATION_SEC);
          if (nextIntensity <= 0) {
            nextSurfaces[fKey] = {
              ...fSurf,
              fireIntensity: 0,
              fireSpreadTimerSec: 0,
              burntHeatElapsedSec: 0,
            };
            nextFiresExtinguished += 1;
            events.firesExtinguishedKeys.push(fKey);
          } else {
            nextSurfaces[fKey] = {
              ...fSurf,
              fireIntensity: nextIntensity,
            };
          }
        }
      }
    }
  }

  // Periodic cooking sizzle, burn warning & fire crackle audio triggers
  const prevStep = Math.floor((elapsedSec - safeDt) / 0.9);
  const currStep = Math.floor(elapsedSec / 0.9);
  if (anyActivelyCooking && currStep > prevStep) {
    events.sizzleTick = true;
  }

  const prevWarnStep = Math.floor((elapsedSec - safeDt) / 0.72);
  const currWarnStep = Math.floor(elapsedSec / 0.72);
  if (anyBurningWarning && currWarnStep > prevWarnStep) {
    events.burnWarning = true;
  }

  const prevCrackleStep = Math.floor((elapsedSec - safeDt) / 0.42);
  const currCrackleStep = Math.floor(elapsedSec / 0.42);
  if (countBurningTiles() > 0 && currCrackleStep > prevCrackleStep) {
    events.fireCrackleTick = true;
  }

  // 2. Advance Work Action (Chopping on Cutting Board OR Washing at Sink) across all active workers
  const processedWorkTiles = new Set<string>();
  for (let wi = 0; wi < resolvedWorkers.length; wi++) {
    const worker = resolvedWorkers[wi];
    if (!worker.workHeld || !worker.targetTile || worker.heldItem) continue;

    const wTile = worker.targetTile;
    const tKey = tileKey(wTile.col, wTile.row);
    if (processedWorkTiles.has(tKey)) continue;
    const surface = nextSurfaces[tKey];

    // Block chopping/washing on any tile currently on fire
    if (surface && surface.fireIntensity <= 0) {
      // 2a. Chopping (~1.8s hold, preserves partial progress if interrupted)
      if (
        wTile.kind === 'cutting_board' &&
        surface.item &&
        surface.item.kind === 'ingredient' &&
        surface.item.ingredientId &&
        ingredientNeedsChop(surface.item.ingredientId) &&
        !surface.item.chopped &&
        !surface.item.burnt
      ) {
        processedWorkTiles.add(tKey);
        if (!events.activeChopTileKey) events.activeChopTileKey = tKey;
        events.activeChopTileKeys.push(tKey);
        const prevProgress = surface.item.chopProgress ?? 0;
        const nextProgress = Math.min(1, prevProgress + safeDt / CHOP_DURATION_SEC);
        const completed = nextProgress >= 1;

        const prevChopBeat = Math.floor((prevProgress * CHOP_DURATION_SEC) / 0.28);
        const nextChopBeat = Math.floor((nextProgress * CHOP_DURATION_SEC) / 0.28);
        if (nextChopBeat > prevChopBeat || (prevProgress === 0 && nextProgress > 0)) {
          events.chopTick = true;
        }
        if (completed) {
          events.chopCompleted = true;
        }

        ensureMutableSurfaces();
        nextSurfaces[tKey] = {
          ...surface,
          item: {
            ...surface.item,
            chopProgress: nextProgress,
            chopped: completed,
          },
        };
      }

      // 2b. Dishwashing at Wash Sink (~1.8s hold, preserves partial progress if interrupted)
      if (wTile.kind === 'wash_sink' && surface.dirtyPlateCount > 0) {
        processedWorkTiles.add(tKey);
        if (!events.activeWashTileKey) events.activeWashTileKey = tKey;
        events.activeWashTileKeys.push(tKey);
        const prevWash = surface.washProgress;
        const nextWash = Math.min(1, prevWash + safeDt / WASH_DURATION_SEC);

        const prevWashBeat = Math.floor((prevWash * WASH_DURATION_SEC) / 0.34);
        const nextWashBeat = Math.floor((nextWash * WASH_DURATION_SEC) / 0.34);
        if (nextWashBeat > prevWashBeat || (prevWash === 0 && nextWash > 0)) {
          events.washTick = true;
        }

        ensureMutableSurfaces();
        if (nextWash >= 1) {
          events.washCompleted = true;
          nextSurfaces[tKey] = {
            ...surface,
            dirtyPlateCount: Math.max(0, surface.dirtyPlateCount - 1),
            washProgress: 0,
          };
          // Pop sparkling Clean Plate straight back onto the active map's Clean Plates Stack
          const plateStackKey = tileKey(map.plateStackTile.col, map.plateStackTile.row);
          const stackSurface = nextSurfaces[plateStackKey];
          if (stackSurface) {
            nextSurfaces[plateStackKey] = {
              ...stackSurface,
              plateCount: Math.min(MAX_PLATE_STACK, stackSurface.plateCount + 1),
            };
          }
        } else {
          nextSurfaces[tKey] = {
            ...surface,
            washProgress: nextWash,
          };
        }
      }
    }
  }

  // 3. Advance Dirty Plate Return Timers (3.5s after serving -> stacks on active map's dirty-return counter)
  let nextPending = world.pendingDirtyReturns;
  if (world.pendingDirtyReturns.length > 0) {
    const remaining: number[] = [];
    let spawnedDirty = 0;
    for (let i = 0; i < world.pendingDirtyReturns.length; i++) {
      const t = world.pendingDirtyReturns[i] - safeDt;
      if (t <= 0) {
        spawnedDirty++;
      } else {
        remaining.push(t);
      }
    }
    nextPending = remaining;
    if (spawnedDirty > 0) {
      const returnKey = tileKey(map.dirtyReturnTile.col, map.dirtyReturnTile.row);
      const retSurface = nextSurfaces[returnKey];
      if (retSurface) {
        ensureMutableSurfaces();
        nextSurfaces[returnKey] = {
          ...retSurface,
          dirtyPlateCount: Math.min(MAX_DIRTY_STACK, retSurface.dirtyPlateCount + spawnedDirty),
        };
        events.dirtyPlateReturned = true;
      }
    }
  }

  // 4. Advance Step 3 Order Tickets & 180s Shift Rush Clock (when ordersEnabled)
  let nextShiftTime = world.shiftTimeLeftSec;
  let nextMatchPhase: KitchenMatchPhase = world.matchPhase;
  let nextOrders = world.orders;
  let nextOrderSeq = world.nextOrderSeq;
  let nextOrderSpawnSec = world.nextOrderSpawnSec;
  let nextCombo = world.comboStreak;
  let nextScore = world.score;
  let nextExpiredCount = world.expiredCount;
  let rushChanged = false;

  if (world.ordersEnabled) {
    rushChanged = true;
    const prevSecCeil = Math.ceil(world.shiftTimeLeftSec);
    nextShiftTime = Math.max(0, world.shiftTimeLeftSec - safeDt);
    const currSecCeil = Math.ceil(nextShiftTime);

    if (world.shiftTimeLeftSec > 30 && nextShiftTime <= 30) {
      events.final30sTriggered = true;
    }
    if (nextShiftTime <= 30 && nextShiftTime > 0 && currSecCeil < prevSecCeil) {
      events.rushTick = true;
      events.rushTickUrgent = nextShiftTime <= 10;
    }

    // Tick down order patience bars & handle expired tickets
    const survivingOrders: KitchenOrderTicket[] = [];
    for (let i = 0; i < world.orders.length; i++) {
      const ord = world.orders[i];
      const nextPatience = ord.patienceSec - safeDt;
      if (nextPatience <= 0) {
        nextCombo = 1;
        nextScore = Math.max(0, nextScore - ORDER_EXPIRE_PENALTY_PTS);
        nextExpiredCount += 1;
        events.orderExpired = true;
      } else {
        survivingOrders.push({
          ...ord,
          patienceSec: nextPatience,
        });
      }
    }
    nextOrders = survivingOrders;

    // Dynamic ticket spawning (14s -> 10s across shift, or 2s if queue hits 0)
    const shiftElapsedSec = KITCHEN_SHIFT_DURATION_SEC - nextShiftTime;
    if (nextOrders.length < maxOrders) {
      if (nextOrders.length === 0) {
        nextOrderSpawnSec = Math.min(nextOrderSpawnSec, ORDER_EMPTY_RESPAWN_SEC);
      }
      nextOrderSpawnSec -= safeDt;
      if (nextOrderSpawnSec <= 0) {
        const dishId = pickNextOrderDish(shiftElapsedSec, nextOrders, rng);
        const maxPatienceSec = getOrderMaxPatienceSec(dishId);
        nextOrders = [
          ...nextOrders,
          {
            id: `ord-${nextOrderSeq}`,
            dishId,
            patienceSec: maxPatienceSec,
            maxPatienceSec,
          },
        ];
        nextOrderSeq += 1;
        nextOrderSpawnSec = computeOrderSpawnIntervalSec(shiftElapsedSec, world.playerCount);
        events.orderArrived = true;
      }
    }

    if (nextShiftTime <= 0) {
      nextMatchPhase = 'ended';
      events.shiftEnded = true;
    }
  }

  if (
    !surfacesChanged &&
    nextPending === world.pendingDirtyReturns &&
    !rushChanged &&
    nextFiresExtinguished === world.firesExtinguished
  ) {
    return { state: world, events };
  }

  return {
    state: {
      ...world,
      surfaces: nextSurfaces,
      pendingDirtyReturns: nextPending,
      matchPhase: nextMatchPhase,
      shiftTimeLeftSec: nextShiftTime,
      orders: nextOrders,
      nextOrderSeq,
      nextOrderSpawnSec,
      comboStreak: nextCombo,
      score: nextScore,
      totalPoints: nextScore,
      expiredCount: nextExpiredCount,
      firesExtinguished: nextFiresExtinguished,
    },
    events,
  };
}
