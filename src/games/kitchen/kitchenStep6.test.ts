import test from 'node:test';
import assert from 'node:assert/strict';
import {
  JEMAA_NIGHT_MAP,
  KITCHEN_MAPS,
  KITCHEN_MAP_LIST,
  RIAD_KITCHEN_MAP,
  ROYAL_WEDDING_MAP,
  buildSolidCounterRects,
  getKitchenMap,
  isValidKitchenMapId,
  tileKey,
  type KitchenMapDef,
  type KitchenMapId,
  type KitchenTileDef,
  type KitchenTileKind,
} from './kitchenMap';
import {
  DIRTY_PLATE_RETURN_DELAY_SEC,
  WASH_DURATION_SEC,
  createInitialKitchenState,
  interactPrimaryKitchen,
  stepKitchenSimulation,
} from './kitchenEngine';
import {
  getBestStarsForKitchenMap,
  getKitchenProgression,
  getNextUnlockedKitchenMapAfter,
  getRequiredPreviousKitchenMap,
  getUnlockedKitchenMaps,
  isKitchenMapUnlocked,
  recordKitchenShiftProgression,
  resolveUnlockedKitchenMapId,
  sanitizeKitchenMapChoice,
  type StorageLike,
} from './kitchenProgression';
import {
  applyKitchenWorldSyncDocToState,
  createInitialKitchenWorldSyncDoc,
  serializeKitchenWorldToSyncDoc,
} from './kitchenSyncLogic';
import { TRANSLATIONS } from '../../i18n/i18n';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem(key: string) {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

function countTileKind(map: KitchenMapDef, kind: KitchenTileKind): number {
  return map.tiles.filter((t) => t.kind === kind).length;
}

function getTileAt(map: KitchenMapDef, col: number, row: number): KitchenTileDef | undefined {
  return map.tiles.find((t) => t.col === col && t.row === row);
}

test('All 3 Moroccan kitchens are registered with valid 14x10 grids and complete station sets', () => {
  assert.equal(KITCHEN_MAP_LIST.length, 3);
  assert.deepEqual(
    KITCHEN_MAP_LIST.map((m) => m.id),
    ['riad_kitchen', 'jemaa_night', 'royal_wedding'],
  );
  assert.equal(isValidKitchenMapId('riad_kitchen'), true);
  assert.equal(isValidKitchenMapId('jemaa_night'), true);
  assert.equal(isValidKitchenMapId('royal_wedding'), true);
  assert.equal(isValidKitchenMapId('unknown_map'), false);
  assert.equal(getKitchenMap('unknown_map').id, 'riad_kitchen');
  assert.equal(getKitchenMap('jemaa_night'), JEMAA_NIGHT_MAP);
  assert.equal(getKitchenMap('royal_wedding'), ROYAL_WEDDING_MAP);
  assert.equal(getKitchenMap('riad_kitchen'), RIAD_KITCHEN_MAP);

  for (const map of KITCHEN_MAP_LIST) {
    assert.equal(map.cols, 14, `${map.id} cols`);
    assert.equal(map.rows, 10, `${map.id} rows`);
    assert.equal(map.tiles.length, 140, `${map.id} tile count`);

    // Complete mandatory station parity across all 3 kitchens
    assert.equal(countTileKind(map, 'crate_meat'), 1, `${map.id} crate_meat`);
    assert.equal(countTileKind(map, 'crate_chicken'), 1, `${map.id} crate_chicken`);
    assert.equal(countTileKind(map, 'crate_veggies'), 1, `${map.id} crate_veggies`);
    assert.equal(countTileKind(map, 'crate_dough'), 1, `${map.id} crate_dough`);
    assert.equal(countTileKind(map, 'crate_mint_tea'), 1, `${map.id} crate_mint_tea`);
    assert.equal(countTileKind(map, 'crate_tea_seeds'), 1, `${map.id} crate_tea_seeds`);
    assert.equal(countTileKind(map, 'crate_sugar'), 1, `${map.id} crate_sugar`);
    assert.equal(countTileKind(map, 'crate_sauce'), 1, `${map.id} crate_sauce`);
    assert.equal(countTileKind(map, 'crate_cheese'), 1, `${map.id} crate_cheese`);
    assert.ok(countTileKind(map, 'cutting_board') >= 2, `${map.id} cutting_board >= 2`);
    assert.equal(countTileKind(map, 'pizza_oven'), 1, `${map.id} pizza_oven`);
    assert.equal(
      map.tiles.find((t) => t.kind === 'pizza_oven')?.row,
      0,
      `${map.id} pizza_oven strictly on North Row 0`,
    );
    assert.equal(countTileKind(map, 'majmar_stove'), 2, `${map.id} majmar_stove`);
    assert.equal(countTileKind(map, 'couscous_pot'), 1, `${map.id} couscous_pot`);
    assert.equal(countTileKind(map, 'griddle_pan'), 1, `${map.id} griddle_pan`);
    assert.equal(countTileKind(map, 'tea_burner'), 1, `${map.id} tea_burner`);
    assert.equal(countTileKind(map, 'serving_pass'), 2, `${map.id} serving_pass`);
    assert.equal(countTileKind(map, 'wash_sink'), 1, `${map.id} wash_sink`);
    assert.equal(countTileKind(map, 'plate_stack'), 1, `${map.id} plate_stack`);
    assert.equal(countTileKind(map, 'trash_bin'), 1, `${map.id} trash_bin`);

    // Anchor tile metadata matches actual tile kinds on the grid
    const dirtyTile = getTileAt(map, map.dirtyReturnTile.col, map.dirtyReturnTile.row);
    const stackTile = getTileAt(map, map.plateStackTile.col, map.plateStackTile.row);
    const sinkTile = getTileAt(map, map.washSinkTile.col, map.washSinkTile.row);
    const extTile = getTileAt(map, map.extinguisherHomeTile.col, map.extinguisherHomeTile.row);
    assert.equal(dirtyTile?.kind, 'counter', `${map.id} dirtyReturnTile is counter`);
    assert.equal(stackTile?.kind, 'plate_stack', `${map.id} plateStackTile`);
    assert.equal(sinkTile?.kind, 'wash_sink', `${map.id} washSinkTile`);
    assert.equal(extTile?.kind, 'counter', `${map.id} extinguisherHomeTile`);

    // All 4 chef spawns must stand on walkable floor tiles
    assert.equal(map.spawns.length, 4, `${map.id} spawns`);
    for (const sp of map.spawns) {
      const tile = getTileAt(map, Math.floor(sp.col), Math.floor(sp.row));
      assert.equal(tile?.kind, 'floor', `${map.id} spawn (${sp.col},${sp.row}) must be floor`);
    }

    // Solid counter collider list is non-empty and matches non-floor tiles
    const rects = buildSolidCounterRects(map);
    const nonFloorCount = map.tiles.filter((t) => t.kind !== 'floor').length;
    assert.equal(rects.length, nonFloorCount, `${map.id} solid collider parity`);
  }

  // Verify Royal Wedding Banquet vertical palace spine has wide 2-tile archways at North & South
  assert.equal(getTileAt(ROYAL_WEDDING_MAP, 6, 1)?.kind, 'floor');
  assert.equal(getTileAt(ROYAL_WEDDING_MAP, 6, 2)?.kind, 'floor');
  assert.equal(getTileAt(ROYAL_WEDDING_MAP, 6, 7)?.kind, 'floor');
  assert.equal(getTileAt(ROYAL_WEDDING_MAP, 6, 8)?.kind, 'floor');
  assert.equal(getTileAt(ROYAL_WEDDING_MAP, 6, 4)?.kind, 'counter');
  assert.equal(getTileAt(ROYAL_WEDDING_MAP, 6, 5)?.kind, 'counter');
});

test('Dynamic serve -> dirty plate return -> wash sink -> clean plate stack loop works on Jemaa Night and Royal Wedding', () => {
  const targetMaps: KitchenMapId[] = ['jemaa_night', 'royal_wedding'];

  for (const mapId of targetMaps) {
    const map = KITCHEN_MAPS[mapId];
    let world = createInitialKitchenState(map, { skipCountdown: true, playerCount: 1 });
    world.orders = [
      {
        id: 'ord-test-tea',
        dishId: 'mint_tea',
        patienceSec: 50,
        maxPatienceSec: 55,
      },
    ];

    // Verify extinguisher starts at map.extinguisherHomeTile
    const extKey = tileKey(map.extinguisherHomeTile.col, map.extinguisherHomeTile.row);
    assert.equal(world.surfaces[extKey]?.item?.kind, 'fire_extinguisher', `${mapId} extinguisher spawn`);

    const mintCrate = map.tiles.find((t) => t.kind === 'crate_mint_tea')!;
    const seedsCrate = map.tiles.find((t) => t.kind === 'crate_tea_seeds')!;
    const sugarCrate = map.tiles.find((t) => t.kind === 'crate_sugar')!;
    const teaBurner = map.tiles.find((t) => t.kind === 'tea_burner')!;
    const plateStack = getTileAt(map, map.plateStackTile.col, map.plateStackTile.row)!;
    const servePass = map.tiles.find((t) => t.kind === 'serving_pass')!;
    const dirtyReturn = getTileAt(map, map.dirtyReturnTile.col, map.dirtyReturnTile.row)!;
    const washSink = getTileAt(map, map.washSinkTile.col, map.washSinkTile.row)!;

    // 1. Grab Fresh Mint + Tea Seeds + Sugar and load into Berrad teapot on tea_burner
    let res;
    for (const crate of [mintCrate, seedsCrate, sugarCrate]) {
      res = interactPrimaryKitchen(world, crate, map);
      assert.equal(res.outcome, 'picked_crate');
      world = res.state;

      res = interactPrimaryKitchen(world, teaBurner, map);
      assert.equal(res.outcome, 'added_ingredient');
      world = res.state;
    }

    // 2. Sim brew timer until tea is ready (5s)
    let elapsed = 0;
    for (let i = 0; i < 120; i++) {
      elapsed += 0.05;
      world = stepKitchenSimulation(world, map, 0.05, false, null, elapsed).state;
    }
    const teaVessel = world.surfaces[tileKey(teaBurner.col, teaBurner.row)]?.item;
    assert.equal(teaVessel?.cookedDishId, 'mint_tea', `${mapId} tea brewed`);

    // 3. Pick up clean plate from map's plateStackTile, scoop tea, serve on serving_pass
    res = interactPrimaryKitchen(world, plateStack, map);
    assert.equal(res.outcome, 'picked_plate');
    world = res.state;

    res = interactPrimaryKitchen(world, teaBurner, map);
    assert.equal(res.outcome, 'plated_dish');
    world = res.state;

    res = interactPrimaryKitchen(world, servePass, map);
    assert.equal(res.outcome, 'served_dish', `${mapId} dish served`);
    world = res.state;
    assert.ok(world.score > 0, `${mapId} score increased`);

    // 4. Advance past dirty plate return delay and confirm dirty plate lands on map.dirtyReturnTile
    const stepsForDirty = Math.ceil((DIRTY_PLATE_RETURN_DELAY_SEC + 0.5) / 0.05);
    for (let i = 0; i < stepsForDirty; i++) {
      elapsed += 0.05;
      world = stepKitchenSimulation(world, map, 0.05, false, null, elapsed).state;
    }
    const dirtySurf = world.surfaces[tileKey(dirtyReturn.col, dirtyReturn.row)];
    assert.equal(dirtySurf?.dirtyPlateCount, 1, `${mapId} dirty plate returned to dynamic dirtyReturnTile`);

    // 5. Pick up dirty plate, place in map.washSinkTile, wash until clean plate returns to map.plateStackTile
    const stackBefore = world.surfaces[tileKey(plateStack.col, plateStack.row)]?.plateCount ?? 0;
    res = interactPrimaryKitchen(world, dirtyReturn, map);
    assert.equal(res.outcome, 'picked_dirty_plate');
    world = res.state;

    res = interactPrimaryKitchen(world, washSink, map);
    assert.equal(res.outcome, 'dropped_dirty_sink');
    world = res.state;

    const washSteps = Math.ceil((WASH_DURATION_SEC + 0.4) / 0.05);
    for (let i = 0; i < washSteps; i++) {
      elapsed += 0.05;
      world = stepKitchenSimulation(world, map, 0.05, true, washSink, elapsed).state;
    }
    const stackAfter = world.surfaces[tileKey(plateStack.col, plateStack.row)]?.plateCount ?? 0;
    assert.equal(stackAfter, stackBefore + 1, `${mapId} washed plate returned to dynamic plateStackTile`);
  }
});

test('Sequential star progression locks Jemaa Night and Royal Wedding until prior kitchen earns >= 1 star', () => {
  const storage = createMemoryStorage();

  const initial = getKitchenProgression(storage);
  assert.equal(isKitchenMapUnlocked('riad_kitchen', initial), true);
  assert.equal(isKitchenMapUnlocked('jemaa_night', initial), false);
  assert.equal(isKitchenMapUnlocked('royal_wedding', initial), false);
  assert.equal(getUnlockedKitchenMaps(initial).length, 1);
  assert.equal(getRequiredPreviousKitchenMap('riad_kitchen'), null);
  assert.equal(getRequiredPreviousKitchenMap('jemaa_night')?.id, 'riad_kitchen');
  assert.equal(getRequiredPreviousKitchenMap('royal_wedding')?.id, 'jemaa_night');

  assert.equal(sanitizeKitchenMapChoice('jemaa_night', initial), 'riad_kitchen');
  assert.equal(sanitizeKitchenMapChoice('royal_wedding', initial), 'riad_kitchen');
  assert.equal(sanitizeKitchenMapChoice('random', initial), 'riad_kitchen');
  assert.equal(resolveUnlockedKitchenMapId('royal_wedding', initial), 'riad_kitchen');
  assert.equal(resolveUnlockedKitchenMapId('random', initial), 'riad_kitchen');
  assert.equal(
    resolveUnlockedKitchenMapId('royal_wedding', initial, { bypassLockForTest: true }),
    'royal_wedding',
  );

  // 0 stars unlocks nothing
  const zeroRes = recordKitchenShiftProgression('riad_kitchen', 0, storage);
  assert.equal(zeroRes.newlyUnlocked, null);
  assert.equal(zeroRes.allMastered, false);
  assert.equal(isKitchenMapUnlocked('jemaa_night', zeroRes.progression), false);
  assert.equal(getBestStarsForKitchenMap('riad_kitchen', zeroRes.progression), 0);

  // 1 star on Map #1 unlocks Map #2 (Jemaa Night), NOT Map #3
  const unlock2 = recordKitchenShiftProgression('riad_kitchen', 1, storage);
  assert.equal(unlock2.newlyUnlocked?.id, 'jemaa_night');
  assert.equal(unlock2.allMastered, false);
  assert.equal(isKitchenMapUnlocked('jemaa_night', unlock2.progression), true);
  assert.equal(isKitchenMapUnlocked('royal_wedding', unlock2.progression), false);
  assert.equal(getBestStarsForKitchenMap('riad_kitchen', unlock2.progression), 1);
  assert.equal(getNextUnlockedKitchenMapAfter('riad_kitchen', unlock2.progression)?.id, 'jemaa_night');

  // Monotonic bestStars & no duplicate newlyUnlocked
  const upgrade1 = recordKitchenShiftProgression('riad_kitchen', 3, storage);
  assert.equal(upgrade1.newlyUnlocked, null);
  assert.equal(getBestStarsForKitchenMap('riad_kitchen', upgrade1.progression), 3);
  const lower1 = recordKitchenShiftProgression('riad_kitchen', 1, storage);
  assert.equal(getBestStarsForKitchenMap('riad_kitchen', lower1.progression), 3);

  // Random strictly unlocked & avoids repeating previous map
  assert.equal(sanitizeKitchenMapChoice('random', upgrade1.progression), 'random');
  assert.equal(
    resolveUnlockedKitchenMapId('random', upgrade1.progression, { avoidRepeatOf: 'riad_kitchen' }),
    'jemaa_night',
  );
  assert.equal(
    resolveUnlockedKitchenMapId('random', upgrade1.progression, { avoidRepeatOf: 'jemaa_night' }),
    'riad_kitchen',
  );

  // 2 stars on Map #2 unlocks Map #3
  const unlock3 = recordKitchenShiftProgression('jemaa_night', 2, storage);
  assert.equal(unlock3.newlyUnlocked?.id, 'royal_wedding');
  assert.equal(unlock3.allMastered, false);
  assert.equal(isKitchenMapUnlocked('royal_wedding', unlock3.progression), true);
  assert.equal(getBestStarsForKitchenMap('jemaa_night', unlock3.progression), 2);

  // 1 star on Map #3 triggers allMastered
  const master = recordKitchenShiftProgression('royal_wedding', 1, storage);
  assert.equal(master.newlyUnlocked, null);
  assert.equal(master.allMastered, true);
  assert.equal(getUnlockedKitchenMaps(master.progression).length, 3);
});

test('KitchenWorldSyncDoc preserves authoritative mapId across serialization and hydration', () => {
  for (const mapId of ['riad_kitchen', 'jemaa_night', 'royal_wedding'] as KitchenMapId[]) {
    const map = KITCHEN_MAPS[mapId];
    const initialDoc = createInitialKitchenWorldSyncDoc({
      matchId: 'k-test-1',
      actingHostId: 'seat-0',
      playerIds: ['seat-0', 'seat-1'],
      map,
      nowMs: 1700000000000,
    });
    assert.equal(initialDoc.mapId, mapId);

    const world = createInitialKitchenState(map, {
      skipCountdown: false,
      playerCount: 2,
      playerIds: ['seat-0', 'seat-1'],
    });
    const serialized = serializeKitchenWorldToSyncDoc({
      matchId: 'k-test-1',
      mapId,
      startedAt: 1700000002100,
      actingHostId: 'seat-0',
      world,
      lastEventSeq: 0,
      lastEventType: 'none',
      lastEventPayload: null,
      nowMs: 1700000000500,
    });
    assert.equal(serialized.mapId, mapId);

    const hydrated = applyKitchenWorldSyncDocToState(serialized, map, 'seat-1');
    assert.equal(hydrated.score, world.score);
    assert.equal(hydrated.matchPhase, world.matchPhase);
    assert.equal(hydrated.playerCount, 2);
  }
});

test('All Step 6 i18n keys and map names are pure single-language FR/EN/AR with zero bilingual slashes', () => {
  const newKeys = [
    'kitchenMapSelectorLabel',
    'kitchenMapRandom',
    'kitchenMapLockedHint',
    'kitchenMapRandomUnlockBadge',
    'kitchenMapRandomLockedHint',
    'kitchenMapUnlockedBanner',
    'kitchenAllMapsMasteredBanner',
    'kitchenNextMapBtn',
  ] as const;

  for (const lang of ['fr', 'en', 'ar'] as const) {
    for (const key of newKeys) {
      const val = TRANSLATIONS[lang][key];
      assert.equal(typeof val, 'string', `${lang}.${key} must be string`);
      assert.ok(val.trim().length > 0, `${lang}.${key} must be non-empty`);
      assert.equal(val.includes(' / '), false, `${lang}.${key} must not contain bilingual slash: ${val}`);
    }
    for (const map of KITCHEN_MAP_LIST) {
      const name = map.name[lang];
      assert.ok(name.trim().length > 0, `${map.id}.name.${lang} non-empty`);
      assert.equal(name.includes(' / '), false, `${map.id}.name.${lang} no slash`);
    }
  }
});
