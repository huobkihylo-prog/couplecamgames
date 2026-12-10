import test from 'node:test';
import assert from 'node:assert/strict';

import {
  KITCHEN_CHEF_RADIUS,
  KITCHEN_CHEF_SOFT_SEP_RADIUS,
  KITCHEN_WASH_SINK_TILE,
  RIAD_KITCHEN_MAP,
  applySoftChefSeparation,
  buildSolidCounterRects,
  getKitchenSpawnForSlot,
  isWalkableTileKind,
  tileKey,
  tileToWorld,
} from './kitchenMap';
import {
  CHOP_DURATION_SEC,
  EXTINGUISH_DURATION_SEC,
  KITCHEN_EXTINGUISHER_HOME_TILE,
  KITCHEN_SHIFT_DURATION_SEC,
  WASH_DURATION_SEC,
  computeKitchenStars,
  computeOrderSpawnIntervalSec,
  createInitialKitchenState,
  getKitchenCoopScaling,
  getKitchenStarThresholds,
  getKitchenWorkContextForPlayer,
  interactPrimaryKitchenForPlayer,
  stepKitchenSimulation,
  type KitchenEngineState,
} from './kitchenEngine';
import {
  KITCHEN_CHEF_MOVE_THROTTLE_MS,
  KITCHEN_WORLD_DISCRETE_DEBOUNCE_MS,
  KITCHEN_WORLD_HEARTBEAT_MS,
  KitchenInteractDedupTracker,
  KitchenMoveThrottle,
  KitchenWorldPublishScheduler,
  applyKitchenWorldSyncDocToState,
  computeSyncedKitchenTiming,
  createInitialKitchenChefDoc,
  createInitialKitchenWorldSyncDoc,
  createKitchenMatchId,
  getKitchenChefDocId,
  getKitchenSeatKey,
  getShortChefLabel,
  resolveActingKitchenHost,
  serializeKitchenWorldToSyncDoc,
  shortestAngleLerp,
  shouldUseKitchenLiveSync,
} from './kitchenSyncLogic';

const tileLookup = new Map(RIAD_KITCHEN_MAP.tiles.map((t) => [tileKey(t.col, t.row), t]));
const solidRects = buildSolidCounterRects(RIAD_KITCHEN_MAP);

function tileAt(col: number, row: number) {
  const t = tileLookup.get(tileKey(col, row));
  assert.ok(t, `Expected tile at (${col},${row})`);
  return t;
}

test('4 distinct non-overlapping spawn tiles are all walkable and well-separated, and soft chef separation prevents overlap without clipping into counters', () => {
  const spawns = [0, 1, 2, 3].map((slot) => getKitchenSpawnForSlot(RIAD_KITCHEN_MAP, slot, 4));
  assert.equal(spawns.length, 4);

  for (let i = 0; i < spawns.length; i++) {
    const sp = spawns[i];
    const colFloor = Math.floor(sp.col);
    const rowFloor = Math.floor(sp.row);
    const t = tileAt(colFloor, rowFloor);
    assert.ok(
      isWalkableTileKind(t.kind),
      `Spawn slot ${i} at (${sp.col},${sp.row}) must land on walkable floor, got ${t.kind}`,
    );

    for (let j = i + 1; j < spawns.length; j++) {
      const other = spawns[j];
      const tileDist = Math.hypot(sp.col - other.col, sp.row - other.row);
      assert.ok(
        tileDist >= 2.0,
        `Spawns ${i} and ${j} must be at least 2 tiles apart, got ${tileDist.toFixed(2)}`,
      );
    }
  }

  // Soft separation nudges overlapping chefs apart without clipping into solid counters
  const center = tileToWorld(3.5, 3.5);
  const sep = applySoftChefSeparation(
    center.x,
    center.z,
    [{ x: center.x + 0.05, z: center.z }],
    solidRects,
    RIAD_KITCHEN_MAP,
    KITCHEN_CHEF_SOFT_SEP_RADIUS,
  );
  assert.ok(sep.x < center.x, 'Soft separation should nudge overlapping chef away along -X');
  assert.ok(Number.isFinite(sep.x) && Number.isFinite(sep.z));

  // Verify no clipping against solid counter rects
  for (const rect of solidRects) {
    const closestX = Math.max(rect.minX, Math.min(sep.x, rect.maxX));
    const closestZ = Math.max(rect.minZ, Math.min(sep.z, rect.maxZ));
    const dist = Math.hypot(sep.x - closestX, sep.z - closestZ);
    assert.ok(dist >= KITCHEN_CHEF_RADIUS - 0.02, 'Separated chef must not clip into solid counters');
  }
});

test('Automatic Co-op Scaling adjusts order cadence and 1★/2★/3★ thresholds cleanly for 1P Solo, 2P Duo, and 3-4P Squad', () => {
  // 1P Solo: 15s -> 11.5s | 220 / 480 / 780
  const solo = getKitchenCoopScaling(1);
  assert.deepEqual(solo.starThresholds, [220, 480, 780]);
  assert.equal(computeOrderSpawnIntervalSec(0, 1), 15.0);
  assert.equal(computeOrderSpawnIntervalSec(KITCHEN_SHIFT_DURATION_SEC, 1), 11.5);
  assert.equal(computeKitchenStars(219, 1), 0);
  assert.equal(computeKitchenStars(220, 1), 1);
  assert.equal(computeKitchenStars(480, 1), 2);
  assert.equal(computeKitchenStars(780, 1), 3);

  // 2P Duo: 12.5s -> 9.5s | 300 / 650 / 1050
  const duo = getKitchenCoopScaling(2);
  assert.deepEqual(duo.starThresholds, [300, 650, 1050]);
  assert.equal(computeOrderSpawnIntervalSec(0, 2), 12.5);
  assert.equal(computeOrderSpawnIntervalSec(KITCHEN_SHIFT_DURATION_SEC, 2), 9.5);
  assert.equal(computeKitchenStars(299, 2), 0);
  assert.equal(computeKitchenStars(300, 2), 1);
  assert.equal(computeKitchenStars(650, 2), 2);
  assert.equal(computeKitchenStars(1050, 2), 3);

  // 3P & 4P Squad: 10s -> 7.5s | 380 / 820 / 1300
  for (const count of [3, 4]) {
    assert.deepEqual(getKitchenStarThresholds(count), [380, 820, 1300]);
    assert.equal(computeOrderSpawnIntervalSec(0, count), 10.0);
    assert.equal(computeOrderSpawnIntervalSec(KITCHEN_SHIFT_DURATION_SEC, count), 7.5);
    assert.equal(computeKitchenStars(379, count), 0);
    assert.equal(computeKitchenStars(380, count), 1);
    assert.equal(computeKitchenStars(820, count), 2);
    assert.equal(computeKitchenStars(1300, count), 3);
  }
});

test('Zero Item Duplication: two chefs grabbing the same surface item grants it ONLY to the first chef and KitchenInteractDedupTracker drops duplicate/stale interactSeq retries', () => {
  const world0 = createInitialKitchenState(RIAD_KITCHEN_MAP, {
    ordersEnabled: true,
    skipCountdown: true,
    playerCount: 2,
    playerIds: ['seat-0', 'seat-1'],
  });

  // Tagine pot starts on majmar_stove (2,0)
  const stoveTile = tileAt(2, 0);
  assert.equal(world0.surfaces[tileKey(2, 0)].item?.kind, 'tagine_pot');

  // Seat 0 grabs it first
  const grabA = interactPrimaryKitchenForPlayer(world0, stoveTile, 'seat-0', 'seat-0');
  assert.equal(grabA.outcome, 'picked_surface');
  assert.equal(grabA.state.chefsHeldItems['seat-0']?.kind, 'tagine_pot');
  assert.equal(grabA.state.surfaces[tileKey(2, 0)].item, null);

  // Seat 1 attempts to grab the exact same tile right after -> blocked, zero duplication!
  const grabB = interactPrimaryKitchenForPlayer(grabA.state, stoveTile, 'seat-1', 'seat-0');
  assert.equal(grabB.outcome, 'blocked');
  assert.equal(grabB.state.chefsHeldItems['seat-1'], null);
  assert.equal(grabB.state.chefsHeldItems['seat-0']?.kind, 'tagine_pot');

  // Dedup tracker ensures duplicate or out-of-order interactSeq payloads execute AT MOST ONCE
  const dedup = new KitchenInteractDedupTracker();
  assert.equal(dedup.shouldProcess('seat-1', 0), false);
  assert.equal(dedup.shouldProcess('seat-1', 1), true);
  assert.equal(dedup.shouldProcess('seat-1', 1), false);
  assert.equal(dedup.shouldProcess('seat-1', 2), true);
  assert.equal(dedup.shouldProcess('seat-1', 1), false);
  assert.equal(dedup.shouldProcess('seat-2', 1), true);
  dedup.seedCurrent('seat-3', 5);
  assert.equal(dedup.shouldProcess('seat-3', 5), false);
  assert.equal(dedup.shouldProcess('seat-3', 6), true);
});

test('Multi-chef simultaneous workers: Chef A chops, Chef B washes, and Chef C extinguishes a fire in the exact same tick', () => {
  let state = createInitialKitchenState(RIAD_KITCHEN_MAP, {
    ordersEnabled: true,
    skipCountdown: true,
    playerCount: 3,
    playerIds: ['seat-0', 'seat-1', 'seat-2'],
  });

  // Put raw meat on central cutting board (6,4)
  const boardTile = tileAt(6, 4);
  const sinkTile = tileAt(KITCHEN_WASH_SINK_TILE.col, KITCHEN_WASH_SINK_TILE.row);
  const extTile = tileAt(KITCHEN_EXTINGUISHER_HOME_TILE.col, KITCHEN_EXTINGUISHER_HOME_TILE.row);
  const burningStoveTile = tileAt(2, 0);
  const burningKey = tileKey(2, 0);

  // Seat 0 grabs raw meat from crate (0,1) and places on board (6,4)
  state = interactPrimaryKitchenForPlayer(state, tileAt(0, 1), 'seat-0', 'seat-0').state;
  state = interactPrimaryKitchenForPlayer(state, boardTile, 'seat-0', 'seat-0').state;
  assert.equal(getKitchenWorkContextForPlayer(state, boardTile, 'seat-0'), 'chop');

  // Seat 2 grabs CO₂ extinguisher from (9,9)
  state = interactPrimaryKitchenForPlayer(state, extTile, 'seat-2', 'seat-0').state;
  assert.equal(getKitchenWorkContextForPlayer(state, burningStoveTile, 'seat-2'), 'extinguish');

  // Inject dirty plate in sink and active fire on stove (2,0)
  const sinkKey = tileKey(sinkTile.col, sinkTile.row);
  state = {
    ...state,
    surfaces: {
      ...state.surfaces,
      [sinkKey]: {
        ...state.surfaces[sinkKey],
        dirtyPlateCount: 1,
        washProgress: 0,
      },
      [burningKey]: {
        ...state.surfaces[burningKey],
        fireIntensity: 1,
        fireSpreadTimerSec: 0,
      },
    },
  };
  assert.equal(getKitchenWorkContextForPlayer(state, sinkTile, 'seat-1'), 'wash');

  // Position Chef C in front of burning stove (2,0), facing North (-Z => yaw = Math.PI)
  const stoveWorld = tileToWorld(2, 0);
  const chefCPose = { x: stoveWorld.x, z: stoveWorld.z + 1.4, yaw: Math.PI };

  // Step simulation for 2.0s with all 3 chefs working simultaneously
  let sawChop = false;
  let sawWash = false;
  let sawSpray = false;
  let elapsed = 0;
  const maxDuration = Math.max(CHOP_DURATION_SEC, WASH_DURATION_SEC, EXTINGUISH_DURATION_SEC) + 0.25;
  while (elapsed < maxDuration) {
    elapsed += 0.05;
    const step = stepKitchenSimulation(
      state,
      RIAD_KITCHEN_MAP,
      0.05,
      false,
      null,
      elapsed,
      undefined,
      {
        activeWorkers: [
          { playerId: 'seat-0', x: 0, z: 0, yaw: 0, workHeld: true, targetTile: boardTile },
          { playerId: 'seat-1', x: 0, z: 0, yaw: 0, workHeld: true, targetTile: sinkTile },
          {
            playerId: 'seat-2',
            x: chefCPose.x,
            z: chefCPose.z,
            yaw: chefCPose.yaw,
            workHeld: true,
            targetTile: burningStoveTile,
          },
        ],
      },
    );
    state = step.state;
    if (step.events.activeChopTileKeys.includes(tileKey(6, 4))) sawChop = true;
    if (step.events.activeWashTileKeys.includes(sinkKey)) sawWash = true;
    if (step.events.extinguishingPlayerIds.includes('seat-2')) sawSpray = true;
  }

  assert.ok(sawChop, 'Chef A should actively emit chop work key');
  assert.ok(sawWash, 'Chef B should actively emit wash work key');
  assert.ok(sawSpray, 'Chef C should actively emit CO₂ spray playerId');
  assert.equal(state.surfaces[tileKey(6, 4)].item?.chopped, true);
  assert.equal(state.surfaces[sinkKey].dirtyPlateCount, 0);
  assert.equal(state.surfaces[burningKey].fireIntensity, 0);
  assert.equal(state.firesExtinguished, 1);
});

test('Isolated liveSync gate, automatic Acting Host failover, smart write throttles, lossless world round-trip, and synced timing', () => {
  // Solo & 1P bypass Firestore liveSync completely (ZERO reads/writes)
  assert.equal(shouldUseKitchenLiveSync(true, 'ABCD', 2), false);
  assert.equal(shouldUseKitchenLiveSync(false, '', 2), false);
  assert.equal(shouldUseKitchenLiveSync(false, 'ABCD', 1), false);
  assert.equal(shouldUseKitchenLiveSync(false, 'ABCD', 2), true);
  assert.equal(shouldUseKitchenLiveSync(false, 'ABCD', 4), true);

  // Canonical seat keys & doc IDs
  assert.equal(getKitchenSeatKey(0), 'seat-0');
  assert.equal(getKitchenSeatKey(3), 'seat-3');
  assert.equal(getKitchenChefDocId('seat-2'), 'kitchenChef_seat-2');
  assert.match(createKitchenMatchId(1700000000000, () => 0.42), /^kitchen-1700000000000-/);

  // Automatic Acting Host failover if seat-0 disconnects
  assert.equal(resolveActingKitchenHost(['seat-0', 'seat-1', 'seat-2'], 'seat-0'), 'seat-0');
  assert.equal(resolveActingKitchenHost(['seat-1', 'seat-2'], 'seat-0'), 'seat-1');
  assert.equal(
    resolveActingKitchenHost(
      ['seat-0', 'seat-1', 'seat-2'],
      'seat-0',
      new Set(['seat-1', 'seat-2']),
    ),
    'seat-1',
  );
  assert.equal(
    resolveActingKitchenHost(['seat-0', 'seat-2', 'seat-3'], 'seat-0', new Set(['seat-2'])),
    'seat-2',
  );

  // Per-chef move throttle: 0 writes while idle, ~75ms while moving, immediate on interactSeq or isWorking change
  const moveThrottle = new KitchenMoveThrottle();
  assert.equal(
    moveThrottle.shouldPublish(
      { x: 0, z: 0, rotY: 0, isMoving: false, isWorking: 'none', interactSeq: 0 },
      1000,
    ),
    true,
    'Initial publish succeeds',
  );
  assert.equal(
    moveThrottle.shouldPublish(
      { x: 0, z: 0, rotY: 0, isMoving: false, isWorking: 'none', interactSeq: 0 },
      5000,
    ),
    false,
    'Standing idle produces strictly 0 writes',
  );
  assert.equal(
    moveThrottle.shouldPublish(
      { x: 0.02, z: 0.01, rotY: 0.01, isMoving: false, isWorking: 'none', interactSeq: 0 },
      5100,
    ),
    false,
    'Sub-threshold micro-jitter (<= 0.04) when standing still produces 0 writes',
  );
  assert.equal(
    moveThrottle.shouldPublish(
      { x: 0.4, z: 0, rotY: 0.2, isMoving: true, isWorking: 'none', interactSeq: 0 },
      1000 + Math.floor(KITCHEN_CHEF_MOVE_THROTTLE_MS / 2),
      KITCHEN_CHEF_MOVE_THROTTLE_MS,
    ),
    false,
    'Moving faster than throttle window is suppressed',
  );
  assert.equal(
    moveThrottle.shouldPublish(
      { x: 0.8, z: 0, rotY: 0.2, isMoving: true, isWorking: 'none', interactSeq: 0 },
      1000 + KITCHEN_CHEF_MOVE_THROTTLE_MS + 5,
      KITCHEN_CHEF_MOVE_THROTTLE_MS,
    ),
    true,
    'Moving after throttle window publishes smoothly',
  );
  assert.equal(
    moveThrottle.shouldPublish(
      { x: 0.8, z: 0, rotY: 0.2, isMoving: true, isWorking: 'none', interactSeq: 1 },
      1000 + KITCHEN_CHEF_MOVE_THROTTLE_MS + 15,
      KITCHEN_CHEF_MOVE_THROTTLE_MS,
    ),
    true,
    'Interact press flushes immediately ignoring move throttle',
  );
  assert.equal(
    moveThrottle.shouldPublish(
      { x: 0.8, z: 0, rotY: 0.2, isMoving: false, isWorking: 'chop', interactSeq: 1 },
      1000 + KITCHEN_CHEF_MOVE_THROTTLE_MS + 20,
      KITCHEN_CHEF_MOVE_THROTTLE_MS,
    ),
    true,
    'Work mode toggle flushes immediately',
  );

  // World publish scheduler: ~60ms discrete debounce, ~220ms continuous heartbeat
  const worldSched = new KitchenWorldPublishScheduler();
  assert.equal(worldSched.shouldPublish(1000, true), true);
  assert.equal(worldSched.shouldPublish(1100, true), false);
  worldSched.markDiscrete();
  assert.equal(
    worldSched.shouldPublish(1000 + KITCHEN_WORLD_DISCRETE_DEBOUNCE_MS, true),
    true,
    'Discrete event publishes after 60ms debounce',
  );
  assert.equal(worldSched.shouldPublish(1200, true), false);
  assert.equal(
    worldSched.shouldPublish(1060 + KITCHEN_WORLD_HEARTBEAT_MS, true),
    true,
    'Continuous heartbeat publishes after 220ms',
  );

  // Lossless world sync doc creation, serialization & hydration round-trip
  const baseNow = 1_700_000_000_000;
  const worldDoc = createInitialKitchenWorldSyncDoc({
    matchId: 'kitchen-test-1',
    actingHostId: 'seat-0',
    playerIds: ['seat-0', 'seat-1', 'seat-2'],
    map: RIAD_KITCHEN_MAP,
    nowMs: baseNow,
    rng: () => 0.25,
  });
  assert.equal(worldDoc.playerCount, 3);
  assert.equal(worldDoc.startedAt, baseNow + 2100);
  assert.equal(worldDoc.matchPhase, 'ready');

  const hydrated: KitchenEngineState = applyKitchenWorldSyncDocToState(
    worldDoc,
    RIAD_KITCHEN_MAP,
    'seat-1',
  );
  assert.equal(hydrated.playerCount, 3);
  assert.equal(hydrated.orders.length, worldDoc.orders.length);
  assert.equal(hydrated.surfaces[tileKey(2, 0)].item?.kind, 'tagine_pot');
  assert.equal(hydrated.surfaces[tileKey(13, 2)].plateCount, 4);

  const reserialized = serializeKitchenWorldToSyncDoc({
    matchId: worldDoc.matchId,
    startedAt: worldDoc.startedAt,
    actingHostId: worldDoc.actingHostId,
    world: hydrated,
    lastEventSeq: 1,
    lastEventType: 'order_arrive',
    nowMs: baseNow + 100,
  });
  assert.equal(reserialized.score, hydrated.score);
  assert.equal(reserialized.orders.length, hydrated.orders.length);

  // Initial chef doc lands at spawn
  const chefDoc = createInitialKitchenChefDoc(
    'kitchen-test-1',
    'seat-2',
    2,
    RIAD_KITCHEN_MAP,
    3,
    baseNow,
  );
  assert.equal(chefDoc.seat, 2);
  assert.equal(chefDoc.interactSeq, 0);

  // Synchronized startedAt clock phases: ready -> playing -> ended
  const tReady = computeSyncedKitchenTiming(baseNow + 2100, baseNow + 600);
  assert.equal(tReady.phase, 'ready');
  assert.ok(Math.abs(tReady.readyCountdownSec - 1.5) < 0.001);

  const tPlaying = computeSyncedKitchenTiming(baseNow + 2100, baseNow + 12100);
  assert.equal(tPlaying.phase, 'playing');
  assert.equal(tPlaying.shiftTimeLeftSec, KITCHEN_SHIFT_DURATION_SEC - 10);

  const tEnded = computeSyncedKitchenTiming(baseNow + 2100, baseNow + 2100 + 185_000);
  assert.equal(tEnded.phase, 'ended');
  assert.equal(tEnded.shiftTimeLeftSec, 0);

  // Shortest-angle yaw wrap across ±π (no 360° spin jumps)
  const lerped = shortestAngleLerp(Math.PI - 0.1, -Math.PI + 0.1, 0.5);
  const deltaFromPi = Math.abs(Math.abs(lerped) - Math.PI);
  assert.ok(deltaFromPi < 0.05, `Expected shortest path across ±π, got ${lerped}`);

  // Short chef labels for floating overhead pills
  assert.equal(getShortChefLabel('Youssef Benali', 10, 'Chef'), 'Youssef');
  assert.equal(getShortChefLabel('Abderrahmane', 10, 'Chef'), 'Abderrahm…');
  assert.equal(getShortChefLabel('   ', 10, 'Chef 1'), 'Chef 1');
});
