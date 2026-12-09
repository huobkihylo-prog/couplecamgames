import test from 'node:test';
import assert from 'node:assert/strict';
import { getKitchenMap } from './kitchenMap';
import type { KitchenOrderTicket } from './kitchenEngine';
import {
  computeTerraceLayout,
  createInitialCustomerSimState,
  getCustomerMood,
  hashOrderIdToCustomerAppearance,
  stepKitchenCustomers,
} from './kitchenCustomers';

function makeOrder(id: string, dishId: KitchenOrderTicket['dishId'], patienceSec: number, maxPatienceSec = 60): KitchenOrderTicket {
  return {
    id,
    dishId,
    patienceSec,
    maxPatienceSec,
  };
}

test('deterministic customer appearance & mood thresholds (calm >50%, impatient 50-25%, furious <25%)', () => {
  const a1 = hashOrderIdToCustomerAppearance('order-101');
  const a2 = hashOrderIdToCustomerAppearance('order-101');
  assert.deepEqual(a1, a2);

  assert.equal(getCustomerMood(0.85), 'calm');
  assert.equal(getCustomerMood(0.51), 'calm');
  assert.equal(getCustomerMood(0.5), 'impatient');
  assert.equal(getCustomerMood(0.25), 'impatient');
  assert.equal(getCustomerMood(0.24), 'furious');
  assert.equal(getCustomerMood(0), 'furious');
});

test('customers walk in to distinct spaced queue spots, wave on arrival, and escalate calm -> impatient -> furious', () => {
  const map = getKitchenMap('riad_kitchen');
  const layout = computeTerraceLayout(map);
  let state = createInitialCustomerSimState();

  const orders = [
    makeOrder('o1', 'mint_tea', 55, 60),
    makeOrder('o2', 'hot_msemen', 55, 60),
    makeOrder('o3', 'tagine_meat', 55, 60),
  ];

  // Initial spawn
  state = stepKitchenCustomers(state, orders, 0, 0, layout, 0.05);
  assert.equal(state.actors.length, 3);
  assert.equal(state.actors[0].stage, 'walking_in');
  const slots = new Set(state.actors.map((a) => a.queueSlot));
  assert.equal(slots.size, 3, 'all 3 customers occupy distinct non-overlapping terrace queue slots');

  // Advance enough time for all 3 to arrive at the Serving Pass archway
  for (let i = 0; i < 120; i++) {
    state = stepKitchenCustomers(state, orders, 0, 0, layout, 0.05);
  }
  assert.ok(state.actors.every((a) => a.stage === 'waiting'));
  assert.ok(state.actors.every((a) => Math.abs(a.x - layout.terraceStandX) < 0.01));
  assert.equal(state.actors[0].mood, 'calm');

  // Escalate o1 to impatient (35%) and o2 to furious (15%)
  const lateOrders = [
    makeOrder('o1', 'mint_tea', 21, 60),
    makeOrder('o2', 'hot_msemen', 9, 60),
    makeOrder('o3', 'tagine_meat', 50, 60),
  ];
  state = stepKitchenCustomers(state, lateOrders, 0, 0, layout, 0.05);
  assert.equal(state.actors.find((a) => a.orderId === 'o1')?.mood, 'impatient');
  assert.equal(state.actors.find((a) => a.orderId === 'o2')?.mood, 'furious');
  assert.equal(state.actors.find((a) => a.orderId === 'o3')?.mood, 'calm');
});

test('served order triggers leaving_happy carrying dish and despawns; expired order triggers leaving_angry and despawns', () => {
  const map = getKitchenMap('jemaa_night');
  const layout = computeTerraceLayout(map);
  let state = createInitialCustomerSimState();

  const initialOrders = [
    makeOrder('o-serve', 'royal_couscous', 42, 60),
    makeOrder('o-expire', 'tagine_chicken', 2, 60),
  ];
  for (let i = 0; i < 120; i++) {
    state = stepKitchenCustomers(state, initialOrders, 0, 0, layout, 0.05);
  }
  assert.equal(state.actors.length, 2);

  // Serve o-serve
  state = stepKitchenCustomers(state, [initialOrders[1]], 1, 0, layout, 0.05);
  const servedActor = state.actors.find((a) => a.orderId === 'o-serve');
  assert.equal(servedActor?.stage, 'leaving_happy');
  assert.equal(servedActor?.dishId, 'royal_couscous');

  // Expire o-expire
  state = stepKitchenCustomers(state, [], 1, 1, layout, 0.05);
  const expiredActor = state.actors.find((a) => a.orderId === 'o-expire');
  assert.equal(expiredActor?.stage, 'leaving_angry');
  assert.equal(expiredActor?.mood, 'furious');

  // Advance until both leave the terrace and despawn cleanly
  for (let i = 0; i < 180; i++) {
    state = stepKitchenCustomers(state, [], 1, 1, layout, 0.05);
  }
  assert.equal(state.actors.length, 0);
});
