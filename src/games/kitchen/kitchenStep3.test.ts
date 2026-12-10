import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RIAD_KITCHEN_MAP,
  tileKey,
  tileToWorld,
  type KitchenTileDef,
} from './kitchenMap';
import {
  EXTINGUISH_DURATION_SEC,
  FIRE_IGNITION_AFTER_BURNT_SEC,
  FIRE_MAX_BURNING_TILES,
  FIRE_SPREAD_INTERVAL_SEC,
  KITCHEN_EXTINGUISHER_HOME_TILE,
  KITCHEN_MAX_COMBO,
  KITCHEN_READY_COUNTDOWN_SEC,
  KITCHEN_SHIFT_DURATION_SEC,
  ORDER_EMPTY_RESPAWN_SEC,
  ORDER_EXPIRE_PENALTY_PTS,
  ORDER_PATIENCE_COUSCOUS_SEC,
  ORDER_PATIENCE_STANDARD_SEC,
  computeKitchenStars,
  createInitialKitchenState,
  getBurningTileKeys,
  getKitchenWorkContext,
  getOrderMaxPatienceSec,
  interactPrimaryKitchen,
  stepKitchenSimulation,
  type KitchenChefPose,
  type KitchenEngineState,
  type KitchenTickEvents,
} from './kitchenEngine';
import { KITCHEN_RECIPES, type DishId } from './kitchenRecipes';

function findTile(col: number, row: number): KitchenTileDef {
  const found = RIAD_KITCHEN_MAP.tiles.find((t) => t.col === col && t.row === row);
  assert.ok(found, `Expected tile at (${col},${row})`);
  return found;
}

function advanceSeconds(
  initialState: KitchenEngineState,
  seconds: number,
  options?: {
    workHeld?: boolean;
    targetTile?: KitchenTileDef | null;
    chefPose?: KitchenChefPose;
    maxOrders?: number;
    rng?: () => number;
    stepDt?: number;
  },
): { state: KitchenEngineState; events: KitchenTickEvents[] } {
  const stepDt = options?.stepDt ?? 0.05;
  const steps = Math.round(seconds / stepDt);
  let state = initialState;
  const allEvents: KitchenTickEvents[] = [];
  let elapsed = 0;

  for (let i = 0; i < steps; i++) {
    elapsed += stepDt;
    const res = stepKitchenSimulation(
      state,
      RIAD_KITCHEN_MAP,
      stepDt,
      options?.workHeld ?? false,
      options?.targetTile ?? null,
      elapsed,
      options?.chefPose,
      {
        maxOrders: options?.maxOrders ?? 5,
        rng: options?.rng ?? (() => 0.25),
      },
    );
    state = res.state;
    allEvents.push(res.events);
  }
  return { state, events: allEvents };
}

function makePlatedDish(id: string, dishId: DishId) {
  return {
    id,
    kind: 'plate' as const,
    platedDishId: dishId,
    dirty: false,
    burnt: false,
  };
}

test('Step 3 shift starts in ready countdown (2.1s), seeds 2 gentle tickets, and blocks interaction until playing', () => {
  const rng = () => 0.1;
  const initial = createInitialKitchenState(RIAD_KITCHEN_MAP, {
    ordersEnabled: true,
    maxOrders: 5,
    rng,
  });

  assert.equal(initial.ordersEnabled, true);
  assert.equal(initial.matchPhase, 'ready');
  assert.equal(initial.readyCountdownSec, KITCHEN_READY_COUNTDOWN_SEC);
  assert.equal(initial.shiftTimeLeftSec, KITCHEN_SHIFT_DURATION_SEC);
  assert.equal(initial.orders.length, 2);
  assert.equal(initial.comboStreak, 1);

  for (const ord of initial.orders) {
    assert.ok(
      ord.dishId === 'mint_tea' || ord.dishId === 'tagine_veggies' || ord.dishId === 'hot_msemen',
      `Opening ticket should be gentle dish, got ${ord.dishId}`,
    );
    assert.equal(ord.patienceSec, getOrderMaxPatienceSec(ord.dishId));
  }

  // Primary interaction is blocked during ready countdown
  const crateTile = findTile(0, 1);
  const blocked = interactPrimaryKitchen(initial, crateTile);
  assert.equal(blocked.outcome, 'blocked');
  assert.equal(blocked.state.heldItem, null);

  // Advance through 2.1s countdown
  const { state: playingState, events } = advanceSeconds(initial, 2.2, { rng });
  assert.equal(playingState.matchPhase, 'playing');
  assert.equal(playingState.readyCountdownSec, 0);
  assert.ok(events.some((e) => e.shiftStarted), 'Expected shiftStarted event');

  // Interaction now works normally
  const picked = interactPrimaryKitchen(playingState, crateTile);
  assert.equal(picked.outcome, 'picked_crate');
  assert.ok(picked.state.heldItem);
});

test('FIFO smart matching, Fast-Service Tip Bonus (>60% => +30, >30% => +15, <=30% => 0), and Combo Streak (x1 -> x4)', () => {
  const base = createInitialKitchenState(RIAD_KITCHEN_MAP, {
    ordersEnabled: true,
    skipCountdown: true,
  });
  const serveTile = findTile(13, 4);

  // Seed 5 orders: two mint_tea (oldest at 18% patience, newer at 91%), hot_msemen (45%), tagine_veggies (91%), tagine_chicken (91%)
  let state: KitchenEngineState = {
    ...base,
    orders: [
      { id: 'ord-old-tea', dishId: 'mint_tea', patienceSec: 10, maxPatienceSec: 55 }, // 18% -> 0 tip
      { id: 'ord-new-tea', dishId: 'mint_tea', patienceSec: 50, maxPatienceSec: 55 }, // 91% -> +30 tip
      { id: 'ord-msemen', dishId: 'hot_msemen', patienceSec: 25, maxPatienceSec: 55 }, // 45% -> +15 tip
      { id: 'ord-veggies', dishId: 'tagine_veggies', patienceSec: 50, maxPatienceSec: 55 }, // 91% -> +30 tip
      { id: 'ord-chicken', dishId: 'tagine_chicken', patienceSec: 50, maxPatienceSec: 55 }, // 91% -> +30 tip
    ],
    comboStreak: 1,
    score: 0,
    totalPoints: 0,
  };

  // Serve #1: mint_tea matches OLDEST mint_tea (ord-old-tea, 18% patience -> 0 tip, combo x1 -> next combo x2)
  state = { ...state, heldItem: makePlatedDish('p1', 'mint_tea') };
  const s1 = interactPrimaryKitchen(state, serveTile);
  assert.equal(s1.outcome, 'served_dish');
  assert.equal(s1.fulfilledOrderId, 'ord-old-tea');
  assert.equal(s1.tipBonus, 0);
  assert.equal(s1.comboUsed, 1);
  assert.equal(s1.pointsAwarded, KITCHEN_RECIPES.mint_tea.basePoints);
  assert.equal(s1.state.comboStreak, 2);
  assert.equal(s1.state.orders.some((o) => o.id === 'ord-new-tea'), true);

  // Serve #2: hot_msemen (45% patience -> +15 tip, combo x2 -> +30 tip total, next combo x3)
  state = { ...s1.state, heldItem: makePlatedDish('p2', 'hot_msemen') };
  const s2 = interactPrimaryKitchen(state, serveTile);
  assert.equal(s2.outcome, 'served_dish');
  assert.equal(s2.tipBonus, 15 * 2);
  assert.equal(s2.comboUsed, 2);
  assert.equal(s2.pointsAwarded, KITCHEN_RECIPES.hot_msemen.basePoints + 30);
  assert.equal(s2.state.comboStreak, 3);

  // Serve #3: tagine_veggies (91% patience -> +30 tip, combo x3 -> +90 tip, next combo x4)
  state = { ...s2.state, heldItem: makePlatedDish('p3', 'tagine_veggies') };
  const s3 = interactPrimaryKitchen(state, serveTile);
  assert.equal(s3.outcome, 'served_dish');
  assert.equal(s3.tipBonus, 30 * 3);
  assert.equal(s3.comboUsed, 3);
  assert.equal(s3.state.comboStreak, KITCHEN_MAX_COMBO);

  // Serve #4: tagine_chicken (91% patience -> +30 tip, combo x4 -> +120 tip, stays capped at x4)
  state = { ...s3.state, heldItem: makePlatedDish('p4', 'tagine_chicken') };
  const s4 = interactPrimaryKitchen(state, serveTile);
  assert.equal(s4.outcome, 'served_dish');
  assert.equal(s4.tipBonus, 30 * KITCHEN_MAX_COMBO);
  assert.equal(s4.comboUsed, KITCHEN_MAX_COMBO);
  assert.equal(s4.state.comboStreak, KITCHEN_MAX_COMBO);
});

test('Wrong-Dish serving clears plate, returns dirty plate after 3.5s, awards 0 pts, and returns wrong_dish outcome', () => {
  const base = createInitialKitchenState(RIAD_KITCHEN_MAP, {
    ordersEnabled: true,
    skipCountdown: true,
  });
  const serveTile = findTile(13, 4);

  const state: KitchenEngineState = {
    ...base,
    orders: [{ id: 'ord-1', dishId: 'mint_tea', patienceSec: 50, maxPatienceSec: 55 }],
    heldItem: makePlatedDish('wrong-plate', 'royal_couscous'),
    score: 100,
    totalPoints: 100,
    comboStreak: 3,
  };

  const res = interactPrimaryKitchen(state, serveTile);
  assert.equal(res.outcome, 'wrong_dish');
  assert.equal(res.pointsAwarded, 0);
  assert.equal(res.state.heldItem, null);
  assert.equal(res.state.score, 100);
  assert.equal(res.state.orders.length, 1);
  assert.equal(res.state.pendingDirtyReturns.length, 1);
});

test('Expired order deducts -30 pts (clamped >= 0), resets combo to x1, increments expiredCount, and empty queue respawns in 2.0s', () => {
  const base = createInitialKitchenState(RIAD_KITCHEN_MAP, {
    ordersEnabled: true,
    skipCountdown: true,
  });

  const state: KitchenEngineState = {
    ...base,
    orders: [{ id: 'ord-exp', dishId: 'mint_tea', patienceSec: 0.2, maxPatienceSec: 55 }],
    nextOrderSpawnSec: 12.0,
    score: 20,
    totalPoints: 20,
    comboStreak: 4,
    expiredCount: 0,
  };

  const { state: afterExpire, events: expEvents } = advanceSeconds(state, 0.35);
  assert.ok(expEvents.some((e) => e.orderExpired));
  assert.equal(afterExpire.orders.length, 0);
  assert.equal(afterExpire.score, Math.max(0, 20 - ORDER_EXPIRE_PENALTY_PTS));
  assert.equal(afterExpire.comboStreak, 1);
  assert.equal(afterExpire.expiredCount, 1);
  assert.ok(
    afterExpire.nextOrderSpawnSec <= ORDER_EMPTY_RESPAWN_SEC,
    `Expected fast respawn timer <= ${ORDER_EMPTY_RESPAWN_SEC}s, got ${afterExpire.nextOrderSpawnSec}`,
  );

  // Within 2.1s a new ticket spawns automatically
  const { state: afterRespawn, events: spawnEvents } = advanceSeconds(afterExpire, 2.1);
  assert.ok(spawnEvents.some((e) => e.orderArrived));
  assert.equal(afterRespawn.orders.length, 1);
});

test('Order queue respects maxOrders cap (4 on mobile, 5 on desktop) and Royal Couscous gets 70s patience', () => {
  const base = createInitialKitchenState(RIAD_KITCHEN_MAP, {
    ordersEnabled: true,
    skipCountdown: true,
    maxOrders: 4,
  });

  const { state: mobileFull } = advanceSeconds(
    { ...base, shiftTimeLeftSec: 120, nextOrderSpawnSec: 0.1 },
    45,
    { maxOrders: 4, rng: () => 0.99 },
  );
  assert.equal(mobileFull.orders.length, 4);

  // At elapsed > 42s, rng 0.99 selects royal_couscous when not yet active -> 70s patience
  const couscousTicket = mobileFull.orders.find((o) => o.dishId === 'royal_couscous');
  assert.ok(couscousTicket, 'Expected royal_couscous in late-shift pool');
  assert.equal(couscousTicket.maxPatienceSec, ORDER_PATIENCE_COUSCOUS_SEC);
});

test('Burnt dish on active griddle ignites after 3.5s, blocks interactions, and Mint Tea NEVER burns or ignites', () => {
  const base = createInitialKitchenState(RIAD_KITCHEN_MAP, {
    ordersEnabled: true,
    skipCountdown: true,
  });

  const griddleKey = tileKey(8, 0); // Flat Iron Griddle (8, 0)
  const griddleTile = findTile(8, 0);
  const teaKey = tileKey(10, 0); // Tea Burner (10, 0)

  const state: KitchenEngineState = {
    ...base,
    surfaces: {
      ...base.surfaces,
      [griddleKey]: {
        ...base.surfaces[griddleKey],
        item: {
          id: 'burnt-msemen',
          kind: 'ingredient',
          ingredientId: 'dough',
          cookedDishId: 'hot_msemen',
          cookStatus: 'burnt',
          burnt: true,
          cookElapsedSec: 10,
          cookDurationSec: 5,
        },
        burntHeatElapsedSec: 0,
      },
      [teaKey]: {
        ...base.surfaces[teaKey],
        item: {
          id: 'berrad-tea',
          kind: 'berrad_teapot',
          contents: ['mint_tea'],
          cookedDishId: 'mint_tea',
          cookStatus: 'ready',
          burnt: false,
          cookElapsedSec: 5,
          cookDurationSec: 5,
          burnElapsedSec: 0,
          burnGraceSec: null,
        },
      },
    },
  };

  // Advance 3.6s -> burnt griddle ignites, while tea NEVER burns or ignites
  const { state: ignited, events } = advanceSeconds(state, FIRE_IGNITION_AFTER_BURNT_SEC + 0.15);
  assert.ok(events.some((e) => e.fireIgnited.includes(griddleKey)));
  assert.equal(ignited.surfaces[griddleKey].fireIntensity, 1);
  assert.equal(ignited.surfaces[teaKey].item?.burnt, false);
  assert.equal(ignited.surfaces[teaKey].fireIntensity, 0);

  // Burning tile blocks picking up or plating on it
  const blockedPickup = interactPrimaryKitchen(ignited, griddleTile);
  assert.equal(blockedPickup.outcome, 'blocked');
});

test('Fire spreads orthogonally every 9.0s, caps at 6 burning tiles, and NEVER ignites extinguisher home tile (9,9) while extinguisher rests there', () => {
  const base = createInitialKitchenState(RIAD_KITCHEN_MAP, {
    ordersEnabled: true,
    skipCountdown: true,
  });

  // Start fire directly adjacent to extinguisher home tile (9,9) at (8,9)
  const adjacentKey = tileKey(8, 9);
  const extHomeKey = tileKey(
    KITCHEN_EXTINGUISHER_HOME_TILE.col,
    KITCHEN_EXTINGUISHER_HOME_TILE.row,
  );
  assert.equal(base.surfaces[extHomeKey].item?.kind, 'fire_extinguisher');

  const state: KitchenEngineState = {
    ...base,
    surfaces: {
      ...base.surfaces,
      [adjacentKey]: {
        ...base.surfaces[adjacentKey],
        fireIntensity: 1,
        fireSpreadTimerSec: 0,
      },
    },
  };

  // Advance through 7.5 spread cycles (~67.5s) to hit cap
  const { state: spreadState, events } = advanceSeconds(state, FIRE_SPREAD_INTERVAL_SEC * 7.5, {
    rng: () => 0.0,
  });

  const burning = getBurningTileKeys(spreadState);
  assert.ok(events.some((e) => e.fireSpread.length > 0), 'Expected fire spread events');
  assert.ok(
    burning.length <= FIRE_MAX_BURNING_TILES,
    `Burning tiles must never exceed ${FIRE_MAX_BURNING_TILES}, got ${burning.length}`,
  );
  assert.equal(
    spreadState.surfaces[extHomeKey].fireIntensity,
    0,
    'Extinguisher home tile (9,9) must NEVER ignite while extinguisher rests on it',
  );
});

test('CO2 Extinguisher spray cone extinguishes fire in ~1.6s, increments firesExtinguished, and unlocks burnt pot pickup', () => {
  const base = createInitialKitchenState(RIAD_KITCHEN_MAP, {
    ordersEnabled: true,
    skipCountdown: true,
  });

  const stoveKey = tileKey(2, 0); // Majmar Stove (2, 0)
  const stoveTile = findTile(2, 0);
  const extTile = findTile(
    KITCHEN_EXTINGUISHER_HOME_TILE.col,
    KITCHEN_EXTINGUISHER_HOME_TILE.row,
  );

  // Pick up the fire extinguisher
  const pickedExt = interactPrimaryKitchen(base, extTile);
  assert.equal(pickedExt.outcome, 'picked_surface');
  assert.equal(pickedExt.state.heldItem?.kind, 'fire_extinguisher');

  // Verify Work context switches to 'extinguish' when holding extinguisher
  assert.equal(getKitchenWorkContext(pickedExt.state, stoveTile), 'extinguish');

  // Ignite stove (2,0) with a burnt tagine pot
  const burningState: KitchenEngineState = {
    ...pickedExt.state,
    surfaces: {
      ...pickedExt.state.surfaces,
      [stoveKey]: {
        ...pickedExt.state.surfaces[stoveKey],
        item: {
          id: 'burnt-pot',
          kind: 'tagine_pot',
          contents: ['veggies'],
          cookedDishId: 'tagine_veggies',
          cookStatus: 'burnt',
          burnt: true,
          cookElapsedSec: 12,
          cookDurationSec: 8,
        },
        fireIntensity: 1,
        fireSpreadTimerSec: 0,
      },
    },
  };

  // Position chef right in front of stove (2,0) at tile (2,1) facing North (yaw = PI => sin=0, cos=-1 -> -Z)
  const standWorld = tileToWorld(2, 1);
  const chefPose: KitchenChefPose = {
    x: standWorld.x,
    z: standWorld.z,
    yaw: Math.PI,
  };

  // Spray for EXTINGUISH_DURATION_SEC + buffer (1.75s)
  const { state: afterSpray, events } = advanceSeconds(
    burningState,
    EXTINGUISH_DURATION_SEC + 0.15,
    {
      workHeld: true,
      targetTile: stoveTile,
      chefPose,
    },
  );

  assert.ok(events.some((e) => e.extinguisherSpraying));
  assert.ok(events.some((e) => e.firesExtinguishedKeys.includes(stoveKey)));
  assert.equal(afterSpray.surfaces[stoveKey].fireIntensity, 0);
  assert.equal(afterSpray.firesExtinguished, 1);

  // Put extinguisher down on (9,9) and pick up the burnt pot to prove the tile is unlocked
  const placedExt = interactPrimaryKitchen(afterSpray, extTile);
  assert.equal(placedExt.outcome, 'placed_surface');

  const pickedBurntPot = interactPrimaryKitchen(placedExt.state, stoveTile);
  assert.equal(pickedBurntPot.outcome, 'picked_surface');
  assert.equal(pickedBurntPot.state.heldItem?.burnt, true);
});

test('180s Rush Clock triggers final30sTriggered at 30s, ends shift at 0s (freezing simulation), and Solo star thresholds match 220/480/780', () => {
  assert.equal(computeKitchenStars(0, 1), 0);
  assert.equal(computeKitchenStars(219, 1), 0);
  assert.equal(computeKitchenStars(220, 1), 1);
  assert.equal(computeKitchenStars(479, 1), 1);
  assert.equal(computeKitchenStars(480, 1), 2);
  assert.equal(computeKitchenStars(779, 1), 2);
  assert.equal(computeKitchenStars(780, 1), 3);
  assert.equal(computeKitchenStars(1450, 1), 3);

  const base = createInitialKitchenState(RIAD_KITCHEN_MAP, {
    ordersEnabled: true,
    skipCountdown: true,
  });

  // Jump near 30.2s left -> verify final30sTriggered and rushTick
  const near30: KitchenEngineState = { ...base, shiftTimeLeftSec: 30.2 };
  const { state: below30, events: events30 } = advanceSeconds(near30, 0.5);
  assert.ok(events30.some((e) => e.final30sTriggered));
  assert.ok(events30.some((e) => e.rushTick));

  // Jump near 0.2s left -> verify shiftEnded and simulation freeze
  const nearEnd: KitchenEngineState = { ...below30, shiftTimeLeftSec: 0.2 };
  const { state: ended, events: eventsEnd } = advanceSeconds(nearEnd, 0.4);
  assert.ok(eventsEnd.some((e) => e.shiftEnded));
  assert.equal(ended.matchPhase, 'ended');
  assert.equal(ended.shiftTimeLeftSec, 0);

  // Further ticking while ended does not mutate state
  const afterFreeze = stepKitchenSimulation(ended, RIAD_KITCHEN_MAP, 0.05, false, null, 200);
  assert.equal(afterFreeze.state, ended);
});
