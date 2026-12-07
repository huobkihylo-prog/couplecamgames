import test from 'node:test';
import assert from 'node:assert/strict';
import { RIAD_KITCHEN_MAP, tileKey } from './kitchenMap';
import { createInitialKitchenCarryState, interactWithKitchenTile } from './kitchenCarryLogic';

const byKey = new Map(RIAD_KITCHEN_MAP.tiles.map((t) => [tileKey(t.col, t.row), t]));

test('Step 1 carry loop: pick up all 5 raw ingredients from crates, place on island, pick back up, and discard in trash', () => {
  let world = createInitialKitchenCarryState(RIAD_KITCHEN_MAP);
  const islandCounter = byKey.get(tileKey(7, 4))!;
  const trashBin = byKey.get(tileKey(0, 8))!;

  const crateCoords: Array<[number, number, string]> = [
    [0, 1, 'meat'],
    [0, 2, 'chicken'],
    [0, 3, 'veggies'],
    [0, 5, 'dough'],
    [0, 6, 'mint_tea'],
  ];

  for (const [col, row, expectedIng] of crateCoords) {
    const crate = byKey.get(tileKey(col, row))!;
    // Grab from crate
    const grab = interactWithKitchenTile(world, crate);
    assert.equal(grab.outcome, 'picked_crate');
    assert.equal(grab.state.heldItem?.kind, 'ingredient');
    assert.equal(grab.state.heldItem?.ingredientId, expectedIng);
    world = grab.state;

    // Place onto empty central island counter
    const place = interactWithKitchenTile(world, islandCounter);
    assert.equal(place.outcome, 'placed_surface');
    assert.equal(place.state.heldItem, null);
    assert.equal(place.state.surfaces[tileKey(7, 4)]?.item?.ingredientId, expectedIng);
    world = place.state;

    // Pick back up from central island
    const repick = interactWithKitchenTile(world, islandCounter);
    assert.equal(repick.outcome, 'picked_surface');
    assert.equal(repick.state.heldItem?.ingredientId, expectedIng);
    world = repick.state;

    // Discard in SW Trash Bin
    const trash = interactWithKitchenTile(world, trashBin);
    assert.equal(trash.outcome, 'trashed_item');
    assert.equal(trash.state.heldItem, null);
    world = trash.state;
  }
});

test('can pick up and return clean plates, tagine pots, silver teapot, and red fire extinguisher (and trash protects permanent gear)', () => {
  let world = createInitialKitchenCarryState(RIAD_KITCHEN_MAP);
  const plateStack = byKey.get(tileKey(13, 2))!;
  const majmar1 = byKey.get(tileKey(2, 0))!;
  const teaBurner = byKey.get(tileKey(10, 0))!;
  const extCounter = byKey.get(tileKey(9, 9))!;
  const emptyCounter = byKey.get(tileKey(7, 5))!;
  const trashBin = byKey.get(tileKey(0, 8))!;

  // Clean plate stack starts with 4 plates
  const takePlate = interactWithKitchenTile(world, plateStack);
  assert.equal(takePlate.outcome, 'picked_plate');
  assert.equal(takePlate.state.heldItem?.kind, 'plate');
  assert.equal(takePlate.state.surfaces[tileKey(13, 2)]?.plateCount, 3);
  world = takePlate.state;

  // Return plate back to stack
  const returnPlate = interactWithKitchenTile(world, plateStack);
  assert.equal(returnPlate.outcome, 'returned_plate');
  assert.equal(returnPlate.state.heldItem, null);
  assert.equal(returnPlate.state.surfaces[tileKey(13, 2)]?.plateCount, 4);
  world = returnPlate.state;

  // Pick up Tagine pot from Majmar #1 and place on island
  const pickTagine = interactWithKitchenTile(world, majmar1);
  assert.equal(pickTagine.outcome, 'picked_surface');
  assert.equal(pickTagine.state.heldItem?.kind, 'tagine_pot');
  world = interactWithKitchenTile(pickTagine.state, emptyCounter).state;
  assert.equal(world.surfaces[tileKey(7, 5)]?.item?.kind, 'tagine_pot');

  // Pick up Silver Berrad teapot from Tea Burner
  const pickBerrad = interactWithKitchenTile(world, teaBurner);
  assert.equal(pickBerrad.outcome, 'picked_surface');
  assert.equal(pickBerrad.state.heldItem?.kind, 'berrad_teapot');
  // Put back on Tea Burner
  world = interactWithKitchenTile(pickBerrad.state, teaBurner).state;
  assert.equal(world.heldItem, null);

  // Pick up Red Fire Extinguisher and confirm Trash Bin refuses to destroy it
  const pickExt = interactWithKitchenTile(world, extCounter);
  assert.equal(pickExt.outcome, 'picked_surface');
  assert.equal(pickExt.state.heldItem?.kind, 'fire_extinguisher');
  const tryTrashExt = interactWithKitchenTile(pickExt.state, trashBin);
  assert.equal(tryTrashExt.outcome, 'blocked');
  assert.equal(tryTrashExt.state.heldItem?.kind, 'fire_extinguisher');
});
