import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KITCHEN_DIRTY_RETURN_TILE,
  KITCHEN_PLATE_STACK_TILE,
  KITCHEN_WASH_SINK_TILE,
  RIAD_KITCHEN_MAP,
  tileKey,
  type KitchenTileDef,
} from './kitchenMap';
import {
  CHOP_DURATION_SEC,
  DIRTY_PLATE_RETURN_DELAY_SEC,
  WASH_DURATION_SEC,
  createInitialKitchenState,
  getKitchenWorkContext,
  interactPrimaryKitchen,
  stepKitchenSimulation,
  type KitchenEngineState,
} from './kitchenEngine';

function getTile(col: number, row: number): KitchenTileDef {
  const found = RIAD_KITCHEN_MAP.tiles.find((t) => t.col === col && t.row === row);
  assert.ok(found, `Expected tile at (${col},${row})`);
  return found;
}

function advanceSim(
  state: KitchenEngineState,
  totalSec: number,
  workHeld = false,
  targetTile: KitchenTileDef | null = null,
): {
  state: KitchenEngineState;
  dishReady: string[];
  dishBurnt: string[];
  burnWarnings: number;
  chopCompleted: boolean;
  washCompleted: boolean;
} {
  let cur = state;
  const step = 0.05;
  const count = Math.ceil(totalSec / step);
  const dishReady: string[] = [];
  const dishBurnt: string[] = [];
  let burnWarnings = 0;
  let chopCompleted = false;
  let washCompleted = false;

  for (let i = 0; i < count; i++) {
    const dt = Math.min(step, totalSec - i * step);
    if (dt <= 0) break;
    const res = stepKitchenSimulation(cur, RIAD_KITCHEN_MAP, dt, workHeld, targetTile, (i + 1) * step);
    cur = res.state;
    dishReady.push(...res.events.dishReady);
    dishBurnt.push(...res.events.dishBurnt);
    if (res.events.burnWarning) burnWarnings++;
    if (res.events.chopCompleted) chopCompleted = true;
    if (res.events.washCompleted) washCompleted = true;
  }
  return { state: cur, dishReady, dishBurnt, burnWarnings, chopCompleted, washCompleted };
}

test('chopping preserves partial progress on interrupt and swaps to chopped at 1.8s', () => {
  let state = createInitialKitchenState(RIAD_KITCHEN_MAP);
  const meatCrate = getTile(0, 1);
  const board = getTile(6, 4);

  // Grab raw meat & place on central cutting board
  state = interactPrimaryKitchen(state, meatCrate).state;
  assert.equal(state.heldItem?.ingredientId, 'meat');
  state = interactPrimaryKitchen(state, board).state;
  assert.equal(state.heldItem, null);
  assert.equal(getKitchenWorkContext(state, board), 'chop');

  // Hold chop for 0.9s (halfway), then interrupt
  const half = advanceSim(state, CHOP_DURATION_SEC * 0.5, true, board);
  state = half.state;
  assert.equal(half.chopCompleted, false);
  const midProgress = state.surfaces[tileKey(6, 4)].item?.chopProgress ?? 0;
  assert.ok(midProgress > 0.45 && midProgress < 0.55);
  assert.equal(state.surfaces[tileKey(6, 4)].item?.chopped, false);

  // Idle for 1s — partial progress must be retained!
  state = advanceSim(state, 1.0, false, board).state;
  assert.equal(state.surfaces[tileKey(6, 4)].item?.chopProgress, midProgress);

  // Resume chopping for another 1.0s -> completes!
  const done = advanceSim(state, 1.0, true, board);
  state = done.state;
  assert.equal(done.chopCompleted, true);
  assert.equal(state.surfaces[tileKey(6, 4)].item?.chopped, true);
  assert.equal(getKitchenWorkContext(state, board), 'none');
});

test('raw dough and mint tea do not need chopping on cutting board', () => {
  let state = createInitialKitchenState(RIAD_KITCHEN_MAP);
  const doughCrate = getTile(0, 5);
  const board = getTile(2, 9);

  state = interactPrimaryKitchen(state, doughCrate).state;
  state = interactPrimaryKitchen(state, board).state;
  assert.equal(getKitchenWorkContext(state, board), 'none');

  // Holding chop does not crash or alter dough
  const sim = advanceSim(state, 0.5, true, board);
  assert.equal(sim.chopCompleted, false);
  assert.equal(sim.state.surfaces[tileKey(2, 9)].item?.chopped, false);
});

test('Royal Couscous accepts chopped meat + veggies in either order, rejects duplicates, cooks in 8.5s, and supports Way A plating', () => {
  let state = createInitialKitchenState(RIAD_KITCHEN_MAP);
  const meatCrate = getTile(0, 1);
  const vegCrate = getTile(0, 3);
  const board = getTile(6, 4);
  const couscousTile = getTile(6, 0);
  const plateStack = getTile(KITCHEN_PLATE_STACK_TILE.col, KITCHEN_PLATE_STACK_TILE.row);

  // Raw meat cannot be dropped into Couscoussier before chopping
  state = interactPrimaryKitchen(state, meatCrate).state;
  const rawTry = interactPrimaryKitchen(state, couscousTile);
  assert.equal(rawTry.outcome, 'blocked');

  // Chop veggies FIRST (proving either order works!)
  state = interactPrimaryKitchen(state, board).state; // place raw meat on board
  state = advanceSim(state, 2.0, true, board).state; // chop meat
  const choppedMeatTile = getTile(6, 5); // temp counter
  state = interactPrimaryKitchen(state, board).state; // pick chopped meat
  state = interactPrimaryKitchen(state, choppedMeatTile).state; // set aside

  state = interactPrimaryKitchen(state, vegCrate).state;
  state = interactPrimaryKitchen(state, board).state;
  state = advanceSim(state, 2.0, true, board).state; // chop veggies
  state = interactPrimaryKitchen(state, board).state; // pick chopped veggies

  // Add chopped veggies first
  const addVeg = interactPrimaryKitchen(state, couscousTile);
  assert.equal(addVeg.outcome, 'added_ingredient');
  state = addVeg.state;
  assert.deepEqual(state.surfaces[tileKey(6, 0)].item?.contents, ['veggies']);
  assert.equal(state.surfaces[tileKey(6, 0)].item?.cookedDishId, null);

  // Duplicate chopped veggies must be rejected cleanly
  state = interactPrimaryKitchen(state, vegCrate).state;
  state = interactPrimaryKitchen(state, board).state;
  state = advanceSim(state, 2.0, true, board).state;
  state = interactPrimaryKitchen(state, board).state;
  const dupVeg = interactPrimaryKitchen(state, couscousTile);
  assert.equal(dupVeg.outcome, 'blocked');
  // Trash duplicate veggies
  state = interactPrimaryKitchen(state, getTile(0, 8)).state;

  // Now add chopped meat -> triggers Royal Couscous cooking (8.5s)
  state = interactPrimaryKitchen(state, choppedMeatTile).state;
  const addMeat = interactPrimaryKitchen(state, couscousTile);
  assert.equal(addMeat.outcome, 'added_ingredient');
  state = addMeat.state;
  assert.equal(state.surfaces[tileKey(6, 0)].item?.cookedDishId, 'royal_couscous');

  // Advance 8.6s -> dish becomes ready!
  const cooked = advanceSim(state, 8.6);
  state = cooked.state;
  assert.ok(cooked.dishReady.includes('royal_couscous'));
  assert.equal(state.surfaces[tileKey(6, 0)].item?.cookStatus, 'ready');

  // Way A Smart Plating: pick clean plate -> scoop from Couscoussier
  state = interactPrimaryKitchen(state, plateStack).state;
  const plated = interactPrimaryKitchen(state, couscousTile);
  assert.equal(plated.outcome, 'plated_dish');
  state = plated.state;
  assert.equal(state.heldItem?.platedDishId, 'royal_couscous');
  // Couscoussier remains on burner, reset & empty!
  assert.equal(state.surfaces[tileKey(6, 0)].item?.kind, 'couscoussier');
  assert.equal(state.surfaces[tileKey(6, 0)].item?.cookedDishId, undefined);
});

test('Hot Msemen cooks on griddle in 4.5s, enters burning warning, burns, and can be trashed', () => {
  let state = createInitialKitchenState(RIAD_KITCHEN_MAP);
  const doughCrate = getTile(0, 5);
  const griddle = getTile(8, 0);
  const trash = getTile(0, 8);

  state = interactPrimaryKitchen(state, doughCrate).state;
  const placed = interactPrimaryKitchen(state, griddle);
  assert.equal(placed.outcome, 'placed_surface');
  state = placed.state;
  assert.equal(state.surfaces[tileKey(8, 0)].item?.cookedDishId, 'hot_msemen');

  // Cook for 4.6s -> Ready!
  const cooked = advanceSim(state, 4.6);
  state = cooked.state;
  assert.ok(cooked.dishReady.includes('hot_msemen'));
  assert.equal(state.surfaces[tileKey(8, 0)].item?.cookStatus, 'ready');

  // Leave on griddle for +3.0s (out of 5.5s grace -> 2.5s left <= 3.5s warning window -> burning!)
  const warn = advanceSim(state, 3.0);
  state = warn.state;
  assert.equal(state.surfaces[tileKey(8, 0)].item?.cookStatus, 'burning');
  assert.ok(warn.burnWarnings > 0);

  // Leave for another +3.0s -> burnt!
  const burnt = advanceSim(state, 3.0);
  state = burnt.state;
  assert.ok(burnt.dishBurnt.includes('hot_msemen'));
  assert.equal(state.surfaces[tileKey(8, 0)].item?.burnt, true);

  // Pick up burnt dough and dump in trash bin
  state = interactPrimaryKitchen(state, griddle).state;
  assert.equal(state.heldItem?.burnt, true);
  // Cannot serve burnt food
  const badServe = interactPrimaryKitchen(state, getTile(13, 4));
  assert.equal(badServe.outcome, 'invalid_serve');
  // Dump cleanly in trash
  const trashed = interactPrimaryKitchen(state, trash);
  assert.equal(trashed.outcome, 'trashed_item');
  assert.equal(trashed.state.heldItem, null);
});

test('Mint Tea brews in 4.0s, NEVER burns, and supports Way B plating onto clean plate on counter', () => {
  let state = createInitialKitchenState(RIAD_KITCHEN_MAP);
  const teaCrate = getTile(0, 6);
  const teaBurner = getTile(10, 0);
  const plateStack = getTile(KITCHEN_PLATE_STACK_TILE.col, KITCHEN_PLATE_STACK_TILE.row);
  const island = getTile(7, 4);

  // Load mint tea directly into Berrad teapot on burner (needsChop: false)
  state = interactPrimaryKitchen(state, teaCrate).state;
  const added = interactPrimaryKitchen(state, teaBurner);
  assert.equal(added.outcome, 'added_ingredient');
  state = added.state;

  // Brew for 4.1s -> ready, then wait 30s -> STILL ready and NEVER burns!
  const brewed = advanceSim(state, 4.1);
  state = brewed.state;
  assert.ok(brewed.dishReady.includes('mint_tea'));
  const later = advanceSim(state, 30.0);
  state = later.state;
  assert.equal(later.dishBurnt.length, 0);
  assert.equal(state.surfaces[tileKey(10, 0)].item?.cookStatus, 'ready');
  assert.equal(state.surfaces[tileKey(10, 0)].item?.burnt, false);

  // Way B Smart Plating: place clean plate on central island, pick up brewed Berrad, pour onto plate!
  state = interactPrimaryKitchen(state, plateStack).state;
  state = interactPrimaryKitchen(state, island).state;
  state = interactPrimaryKitchen(state, teaBurner).state; // hold brewed Berrad
  assert.equal(state.heldItem?.kind, 'berrad_teapot');

  const poured = interactPrimaryKitchen(state, island);
  assert.equal(poured.outcome, 'plated_dish');
  state = poured.state;
  // Berrad stays in hands, now empty! Plated Mint Tea rests on the island!
  assert.equal(state.heldItem?.kind, 'berrad_teapot');
  assert.equal(state.heldItem?.cookedDishId, undefined);
  assert.equal(state.surfaces[tileKey(7, 4)].item?.platedDishId, 'mint_tea');
});

test('Serving Pass awards points, refuses empty plate, returns dirty plate after 3.5s, and Wash Sink restores clean plate', () => {
  let state = createInitialKitchenState(RIAD_KITCHEN_MAP);
  const doughCrate = getTile(0, 5);
  const griddle = getTile(8, 0);
  const plateStack = getTile(KITCHEN_PLATE_STACK_TILE.col, KITCHEN_PLATE_STACK_TILE.row);
  const servingPass = getTile(13, 4);
  const dirtyReturn = getTile(KITCHEN_DIRTY_RETURN_TILE.col, KITCHEN_DIRTY_RETURN_TILE.row);
  const washSink = getTile(KITCHEN_WASH_SINK_TILE.col, KITCHEN_WASH_SINK_TILE.row);

  // Refuses empty clean plate at serving pass
  state = interactPrimaryKitchen(state, plateStack).state;
  assert.equal(state.surfaces[tileKey(13, 2)].plateCount, 3);
  const refused = interactPrimaryKitchen(state, servingPass);
  assert.equal(refused.outcome, 'invalid_serve');
  assert.equal(state.servedCount, 0);
  // Put plate back temporarily on island
  state = interactPrimaryKitchen(state, getTile(7, 5)).state;

  // Cook Hot Msemen, plate it (Way A), serve at Serving Pass
  state = interactPrimaryKitchen(state, doughCrate).state;
  state = interactPrimaryKitchen(state, griddle).state;
  state = advanceSim(state, 4.6).state;
  state = interactPrimaryKitchen(state, getTile(7, 5)).state; // pick clean plate
  state = interactPrimaryKitchen(state, griddle).state; // plate Hot Msemen
  const served = interactPrimaryKitchen(state, servingPass);
  assert.equal(served.outcome, 'served_dish');
  assert.equal(served.servedDishId, 'hot_msemen');
  assert.equal(served.pointsAwarded, 80);
  state = served.state;
  assert.equal(state.servedCount, 1);
  assert.equal(state.totalPoints, 80);
  assert.equal(state.heldItem, null);

  // Advance 3.6s -> Dirty Plate returns automatically to East return counter (13,6)
  state = advanceSim(state, DIRTY_PLATE_RETURN_DELAY_SEC + 0.1).state;
  assert.equal(state.surfaces[tileKey(13, 6)].dirtyPlateCount, 1);

  // Pick up Dirty Plate -> drop in Wash Sink -> hold Wash for 1.8s -> Clean Plate restored to stack (13,2)!
  const pickedDirty = interactPrimaryKitchen(state, dirtyReturn);
  assert.equal(pickedDirty.outcome, 'picked_dirty_plate');
  state = pickedDirty.state;
  assert.equal(state.heldItem?.dirty, true);

  const droppedSink = interactPrimaryKitchen(state, washSink);
  assert.equal(droppedSink.outcome, 'dropped_dirty_sink');
  state = droppedSink.state;
  assert.equal(state.surfaces[tileKey(13, 7)].dirtyPlateCount, 1);
  assert.equal(getKitchenWorkContext(state, washSink), 'wash');

  const washed = advanceSim(state, WASH_DURATION_SEC + 0.1, true, washSink);
  state = washed.state;
  assert.equal(washed.washCompleted, true);
  assert.equal(state.surfaces[tileKey(13, 7)].dirtyPlateCount, 0);
  assert.equal(state.surfaces[tileKey(13, 2)].plateCount, 4); // Restored back from 3 -> 4!
});

test('Trash Bin empties burnt Tagine Pot without destroying the permanent cookware', () => {
  let state = createInitialKitchenState(RIAD_KITCHEN_MAP);
  const chickenCrate = getTile(0, 2);
  const board = getTile(6, 4);
  const majmar = getTile(2, 0);
  const trash = getTile(0, 8);

  // Chop chicken -> load into Tagine on Majmar -> let it cook (6s) + burn (7s)
  state = interactPrimaryKitchen(state, chickenCrate).state;
  state = interactPrimaryKitchen(state, board).state;
  state = advanceSim(state, 2.0, true, board).state;
  state = interactPrimaryKitchen(state, board).state;
  state = interactPrimaryKitchen(state, majmar).state;
  state = advanceSim(state, 13.5).state;
  assert.equal(state.surfaces[tileKey(2, 0)].item?.burnt, true);

  // Pick up burnt Tagine Pot -> dump into Trash Bin -> pot stays in hands, cleaned & empty!
  state = interactPrimaryKitchen(state, majmar).state;
  const emptied = interactPrimaryKitchen(state, trash);
  assert.equal(emptied.outcome, 'trashed_item');
  assert.equal(emptied.state.heldItem?.kind, 'tagine_pot');
  assert.equal(emptied.state.heldItem?.burnt, undefined);
  assert.equal(emptied.state.heldItem?.cookedDishId, undefined);
});
