import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KITCHEN_CHEF_RADIUS,
  KITCHEN_GRID_COLS,
  KITCHEN_GRID_ROWS,
  KITCHEN_TILE_SIZE,
  RIAD_KITCHEN_MAP,
  buildSolidCounterRects,
  findTargetedCounterTile,
  getKitchenMap,
  isWalkableTileKind,
  resolveKitchenMovement,
  tileKey,
  tileToWorld,
} from './kitchenMap';

test('Riad Kitchen is an exact 14x10 tile grid with all required stations and initial props', () => {
  assert.equal(RIAD_KITCHEN_MAP.cols, 14);
  assert.equal(RIAD_KITCHEN_MAP.rows, 10);
  assert.equal(RIAD_KITCHEN_MAP.tileSize, KITCHEN_TILE_SIZE);
  assert.equal(RIAD_KITCHEN_MAP.tiles.length, KITCHEN_GRID_COLS * KITCHEN_GRID_ROWS);

  const countKind = (kind: string) =>
    RIAD_KITCHEN_MAP.tiles.filter((t) => t.kind === kind).length;

  // North wall cooking appliances (including Brick Wood-Fired Pizza Oven strictly on Row 0)
  assert.equal(countKind('pizza_oven'), 1);
  assert.equal(RIAD_KITCHEN_MAP.tiles.find((t) => t.kind === 'pizza_oven')?.row, 0);
  assert.equal(countKind('majmar_stove'), 2);
  assert.equal(countKind('couscous_pot'), 1);
  assert.equal(countKind('griddle_pan'), 1);
  assert.equal(countKind('tea_burner'), 1);

  // Ingredient crates (9 total) + Trash Bin
  assert.equal(countKind('crate_meat'), 1);
  assert.equal(countKind('crate_chicken'), 1);
  assert.equal(countKind('crate_veggies'), 1);
  assert.equal(countKind('crate_dough'), 1);
  assert.equal(countKind('crate_mint_tea'), 1);
  assert.equal(countKind('crate_tea_seeds'), 1);
  assert.equal(countKind('crate_sugar'), 1);
  assert.equal(countKind('crate_sauce'), 1);
  assert.equal(countKind('crate_cheese'), 1);
  assert.equal(countKind('trash_bin'), 1);

  // East wall 2-tile serving pass, clean plate stack (4 plates), wash sink
  assert.equal(countKind('serving_pass'), 2);
  assert.equal(countKind('plate_stack'), 1);
  assert.equal(countKind('wash_sink'), 1);
  const plateStack = RIAD_KITCHEN_MAP.tiles.find((t) => t.kind === 'plate_stack');
  assert.equal(plateStack?.initialPlateCount, 4);

  // 3 total cutting boards (2 South wall + 1 Central 2x2 Island)
  assert.equal(countKind('cutting_board'), 3);

  // Initial carryable cookware & fire extinguisher placed on map
  const initialKinds = RIAD_KITCHEN_MAP.tiles
    .map((t) => t.initialItem?.kind)
    .filter((k): k is NonNullable<typeof k> => Boolean(k));
  assert.equal(initialKinds.filter((k) => k === 'tagine_pot').length, 2);
  assert.equal(initialKinds.filter((k) => k === 'couscoussier').length, 1);
  assert.equal(initialKinds.filter((k) => k === 'berrad_teapot').length, 1);
  assert.equal(initialKinds.filter((k) => k === 'fire_extinguisher').length, 1);
});

test('walking aisles around central 2x2 prep island are >= 3 tiles wide on all 4 sides and spawn is walkable', () => {
  const byKey = new Map(RIAD_KITCHEN_MAP.tiles.map((t) => [tileKey(t.col, t.row), t]));

  // Central island occupies cols 6..7, rows 4..5
  for (const col of [6, 7]) {
    for (const row of [4, 5]) {
      assert.equal(isWalkableTileKind(byKey.get(tileKey(col, row))!.kind), false);
    }
  }

  // North aisle (rows 1..3 = 3 tiles) & South aisle (rows 6..8 = 3 tiles)
  for (let col = 1; col <= 12; col++) {
    for (const row of [1, 2, 3, 6, 7, 8]) {
      assert.equal(isWalkableTileKind(byKey.get(tileKey(col, row))!.kind), true);
    }
  }

  // West aisle (cols 1..5 = 5 tiles) & East aisle (cols 8..12 = 5 tiles)
  for (const row of [4, 5]) {
    for (const col of [1, 2, 3, 4, 5, 8, 9, 10, 11, 12]) {
      assert.equal(isWalkableTileKind(byKey.get(tileKey(col, row))!.kind), true);
    }
  }

  // Spawn sits cleanly in walkable floor
  const spawnTile = byKey.get(
    tileKey(Math.round(RIAD_KITCHEN_MAP.spawn.col), Math.floor(RIAD_KITCHEN_MAP.spawn.row)),
  );
  assert.ok(spawnTile && isWalkableTileKind(spawnTile.kind));
});

test('resolveKitchenMovement prevents wall penetration and slides smoothly along counters', () => {
  const solids = buildSolidCounterRects(RIAD_KITCHEN_MAP);
  const westEdgeTile = tileToWorld(1, 2);
  const resolved = resolveKitchenMovement(
    westEdgeTile.x,
    westEdgeTile.z,
    westEdgeTile.x - 5.0,
    westEdgeTile.z + 0.35,
    KITCHEN_CHEF_RADIUS,
    solids,
  );

  // Chef stops cleanly flush against col 0 counter right edge, while sliding freely along Z
  const col0RightEdge = tileToWorld(0, 2).x + KITCHEN_TILE_SIZE * 0.5;
  assert.ok(resolved.x >= col0RightEdge + KITCHEN_CHEF_RADIUS - 1e-4);
  assert.ok(Math.abs(resolved.z - (westEdgeTile.z + 0.35)) < 1e-3);
});

test('findTargetedCounterTile highlights the exact counter directly in front of the chef', () => {
  const lookup = new Map(RIAD_KITCHEN_MAP.tiles.map((t) => [tileKey(t.col, t.row), t]));

  // Stand at col 1, row 1 facing West (-X => yaw = -PI/2) -> should target crate_meat at (0, 1)
  const standMeat = tileToWorld(1, 1);
  const targetMeat = findTargetedCounterTile(
    standMeat.x - 0.15,
    standMeat.z,
    -Math.PI / 2,
    RIAD_KITCHEN_MAP,
    lookup,
  );
  assert.equal(targetMeat?.kind, 'crate_meat');

  // Stand at col 5, row 4 facing East (+X => yaw = +PI/2) -> should target central island cutting_board (6, 4)
  const standIsland = tileToWorld(5, 4);
  const targetIsland = findTargetedCounterTile(
    standIsland.x + 0.15,
    standIsland.z,
    Math.PI / 2,
    RIAD_KITCHEN_MAP,
    lookup,
  );
  assert.equal(targetIsland?.col, 6);
  assert.equal(targetIsland?.row, 4);
  assert.equal(targetIsland?.kind, 'cutting_board');
});

test('getKitchenMap always returns a valid KitchenMapDef fallback for unknown, random, or non-string ids', () => {
  assert.equal(getKitchenMap('riad_kitchen').id, 'riad_kitchen');
  assert.equal(getKitchenMap('jemaa_night').id, 'jemaa_night');
  assert.equal(getKitchenMap('royal_wedding').id, 'royal_wedding');

  assert.equal(getKitchenMap('random').id, 'riad_kitchen');
  assert.equal(getKitchenMap(undefined).id, 'riad_kitchen');
  assert.equal(getKitchenMap(null).id, 'riad_kitchen');
  assert.equal(getKitchenMap('').id, 'riad_kitchen');
  assert.equal(getKitchenMap('nonexistent_map').id, 'riad_kitchen');
  assert.equal(getKitchenMap(42).id, 'riad_kitchen');
  assert.equal(getKitchenMap({}).id, 'riad_kitchen');
});

