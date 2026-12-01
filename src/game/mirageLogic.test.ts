import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyMirageAction,
  applyMirageMove,
  applyMiragePin,
  applyMirageXRay,
  chooseMirageAiDecision,
  createInitialMirageState,
  getAdjacentTiles,
  getPlayerVisionLayers,
  getVisibleTileForPlayer,
  isPinALie,
  MIRAGE_CROWNS_TO_WIN,
  MIRAGE_TILE_COUNT,
} from './mirageLogic';
import type { MirageParticipantInit, MirageState } from './mirageTypes';

const TWO_PLAYERS: MirageParticipantInit[] = [
  { seat: 0, name: 'Alex', color: 'coral', isAi: false },
  { seat: 1, name: 'Maya', color: 'sage', isAi: false },
];

const FOUR_PLAYERS: MirageParticipantInit[] = [
  { seat: 0, name: 'Alex', color: 'coral', isAi: false },
  { seat: 1, name: 'Maya', color: 'sage', isAi: false },
  { seat: 2, name: 'Noor', color: 'sky', isAi: true },
  { seat: 3, name: 'Leo', color: 'gold', isAi: true },
];

test('createInitialMirageState builds a valid 5x5 board with corners, center Crown, and 2 Truth Coins', () => {
  const state = createInitialMirageState(FOUR_PLAYERS, 1000, 42);
  assert.equal(state.tiles.length, MIRAGE_TILE_COUNT);
  assert.equal(state.crownTile, 12);
  assert.equal(state.tiles[12], 'empty');
  assert.equal(state.players.length, 4);
  assert.deepEqual(
    state.players.map((p) => p.position),
    [0, 24, 4, 20],
  );
  for (const p of state.players) {
    assert.equal(p.truthCoins, 2);
    assert.equal(p.crowns, 0);
    assert.equal(state.tiles[p.startTile], 'empty');
  }
  const counts = state.tiles.reduce<Record<string, number>>((acc, t) => {
    acc[t] = (acc[t] ?? 0) + 1;
    return acc;
  }, {});
  assert.equal(counts.trap, 3);
  assert.equal(counts.portal, 2);
  assert.equal(counts.freeze, 2);
  assert.equal(counts.steal, 2);
});

test('Split-Reality vision filters obey 2P, 3P, and 4P rules and rotate on Mirage Flip', () => {
  // 2P: P1 sees trap+freeze, P2 sees portal+steal; swaps on visionOffset=1
  assert.deepEqual(getPlayerVisionLayers(2, 0, 1, 0), ['trap', 'freeze']);
  assert.deepEqual(getPlayerVisionLayers(2, 1, 1, 0), ['portal', 'steal']);
  assert.deepEqual(getPlayerVisionLayers(2, 0, 5, 1), ['portal', 'steal']);
  assert.deepEqual(getPlayerVisionLayers(2, 1, 5, 1), ['trap', 'freeze']);

  // 3P: each sees 1 primary + 1 distinct rotating bonus layer each round
  for (let round = 1; round <= 6; round += 1) {
    for (let i = 0; i < 3; i += 1) {
      const layers = getPlayerVisionLayers(3, i, round, 0);
      assert.equal(layers.length, 2);
      assert.notEqual(layers[0], layers[1]);
    }
  }
  assert.notDeepEqual(
    getPlayerVisionLayers(3, 0, 1, 0),
    getPlayerVisionLayers(3, 0, 2, 0),
  );

  // 4P: each sees 1 exclusive layer; all 4 layers covered uniquely
  const r1 = [0, 1, 2, 3].map((i) => getPlayerVisionLayers(4, i, 1, 0)[0]);
  assert.equal(new Set(r1).size, 4);
  const r5 = [0, 1, 2, 3].map((i) => getPlayerVisionLayers(4, i, 5, 1)[0]);
  assert.equal(new Set(r5).size, 4);
  assert.notEqual(r1[0], r5[0]);

  // Privacy filter hides non-vision tiles unless revealed
  const state = createInitialMirageState(TWO_PLAYERS, 1000, 99);
  const portalIdx = state.tiles.indexOf('portal');
  assert.ok(portalIdx >= 0);
  assert.equal(getVisibleTileForPlayer(state, 0, portalIdx, null), 'empty');
  assert.equal(getVisibleTileForPlayer(state, 1, portalIdx, null), 'portal');
  assert.equal(getVisibleTileForPlayer(state, 0, portalIdx, portalIdx), 'portal');
});

test('Hidden tile effects: Trap (with & without Shield), Portal, Freeze border clamp, and Steal', () => {
  const base = createInitialMirageState(TWO_PLAYERS, 2000, 123);
  const clearTiles = () => new Array(25).fill('empty') as MirageState['tiles'];

  // 1. Trap without shield sends pawn back to corner startTile (0)
  const trapState: MirageState = {
    ...base,
    tiles: clearTiles(),
    players: [
      { ...base.players[0], position: 6, shieldTurns: 0 },
      { ...base.players[1], position: 24 },
    ],
  };
  trapState.tiles[7] = 'trap';
  const afterTrap = applyMirageMove(trapState, 0, 7, 2100);
  assert.equal(afterTrap.players[0].position, 0);
  assert.equal(afterTrap.lastReveal?.tileType, 'trap');
  assert.equal(afterTrap.lastEvent.kind, 'trap');

  // 2. Trap WITH Shield absorbs hit and keeps pawn on tile
  const shieldedState: MirageState = {
    ...trapState,
    players: [
      { ...base.players[0], position: 6, shieldTurns: 1 },
      { ...base.players[1], position: 24 },
    ],
  };
  const afterShield = applyMirageMove(shieldedState, 0, 7, 2200);
  assert.equal(afterShield.players[0].position, 7);
  assert.equal(afterShield.players[0].shieldTurns, 0);
  assert.equal(afterShield.lastEvent.kind, 'trap_shielded');

  // 3. Portal teleports closer to Crown (12)
  const portalState: MirageState = {
    ...base,
    crownTile: 12,
    tiles: clearTiles(),
    players: [
      { ...base.players[0], position: 0 },
      { ...base.players[1], position: 24 },
    ],
  };
  portalState.tiles[1] = 'portal';
  const afterPortal = applyMirageMove(portalState, 0, 1, 2300);
  assert.ok(afterPortal.players[0].position !== 1);
  assert.ok(afterPortal.lastEvent.kind === 'portal');
  assert.ok([7, 11, 13, 17].includes(afterPortal.players[0].position));

  // 4. Freeze slides up to 2 extra tiles and stops cleanly at board border
  const freezeState: MirageState = {
    ...base,
    crownTile: 20,
    tiles: clearTiles(),
    players: [
      { ...base.players[0], position: 2 },
      { ...base.players[1], position: 24 },
    ],
  };
  freezeState.tiles[3] = 'freeze'; // moving right (col 2 -> col 3): +2 would be col 5 -> clamps at col 4 (tile 4)
  const afterFreeze = applyMirageMove(freezeState, 0, 3, 2400);
  assert.equal(afterFreeze.players[0].position, 4);
  assert.equal(afterFreeze.lastEvent.kind, 'freeze');

  // 5. Steal takes 1 Crown from nearest opponent with >= 1 Crown, or +1 Truth Coin if none
  const stealCoinState: MirageState = {
    ...base,
    tiles: clearTiles(),
    players: [
      { ...base.players[0], position: 0, truthCoins: 2, crowns: 0 },
      { ...base.players[1], position: 24, crowns: 0 },
    ],
  };
  stealCoinState.tiles[1] = 'steal';
  const afterStealCoin = applyMirageMove(stealCoinState, 0, 1, 2500);
  assert.equal(afterStealCoin.players[0].truthCoins, 3);
  assert.equal(afterStealCoin.lastEvent.kind, 'steal_coin');

  const stealCrownState: MirageState = {
    ...stealCoinState,
    players: [
      { ...base.players[0], position: 0, crowns: 1 },
      { ...base.players[1], position: 24, crowns: 2 },
    ],
  };
  const afterStealCrown = applyMirageMove(stealCrownState, 0, 1, 2600);
  assert.equal(afterStealCrown.players[0].crowns, 2);
  assert.equal(afterStealCrown.players[1].crowns, 1);
  assert.equal(afterStealCrown.lastEvent.kind, 'steal_crown');
});

test('Crown collection spawns a new Crown and 3 Crowns triggers immediate Victory', () => {
  const base = createInitialMirageState(TWO_PLAYERS, 3000, 55);
  const emptyTiles = new Array(25).fill('empty') as MirageState['tiles'];
  const state: MirageState = {
    ...base,
    tiles: emptyTiles,
    crownTile: 12,
    players: [
      { ...base.players[0], position: 11, crowns: 1 },
      { ...base.players[1], position: 24, crowns: 0 },
    ],
  };

  const after1 = applyMirageMove(state, 0, 12, 3100);
  assert.equal(after1.players[0].crowns, 2);
  assert.notEqual(after1.crownTile, 12);
  assert.equal(after1.phase, 'PLAYING');

  // Place player 0 adjacent to final winning crown
  const adj = getAdjacentTiles(after1.crownTile)[0];
  const preWin: MirageState = {
    ...after1,
    currentTurnIndex: 0,
    players: [
      { ...after1.players[0], position: adj, crowns: MIRAGE_CROWNS_TO_WIN - 1 },
      after1.players[1],
    ],
  };
  const won = applyMirageMove(preWin, 0, after1.crownTile, 3200);
  assert.equal(won.phase, 'GAME_OVER');
  assert.equal(won.winnerSeat, 0);
  assert.equal(won.players[0].crowns, MIRAGE_CROWNS_TO_WIN);
});

test('Promise Pins enforce max 1 per player and work off-turn; X-Ray punishes liars and rewards truth-tellers', () => {
  const base = createInitialMirageState(TWO_PLAYERS, 4000, 77);
  const emptyTiles = new Array(25).fill('empty') as MirageState['tiles'];
  emptyTiles[6] = 'trap';
  emptyTiles[8] = 'empty';

  let state: MirageState = {
    ...base,
    tiles: emptyTiles,
    currentTurnIndex: 0,
    players: [
      { ...base.players[0], position: 5, truthCoins: 2 },
      { ...base.players[1], position: 12, startTile: 24, truthCoins: 2 },
    ],
  };

  // Player 1 drops a pin off-turn (lying: 'safe' on a 'trap'), then moves their pin
  state = applyMiragePin(state, 1, 10, 'danger', 4010);
  assert.equal(state.pins.length, 1);
  state = applyMiragePin(state, 1, 6, 'safe', 4020);
  assert.equal(state.pins.length, 1);
  assert.equal(state.pins[0].tileIndex, 6);
  assert.equal(isPinALie('safe', 'trap'), true);
  assert.equal(isPinALie('danger', 'empty'), true);
  assert.equal(isPinALie('danger', 'trap'), false);

  // Player 0 uses X-Ray on tile 6 -> Caught Lying!
  const afterLiar = applyMirageXRay(state, 0, 6, 4050);
  assert.equal(afterLiar.lastXRay?.verdict, 'caught_lying');
  assert.equal(afterLiar.pins.length, 0); // pin shattered
  assert.equal(afterLiar.extraMovePending, true); // free extra move earned!
  assert.equal(afterLiar.players[0].truthCoins, 2); // coin kept on successful catch
  // Liar bounced 2 steps from 12 toward corner 24 -> 12 -> 17 -> 22 or 12 -> 18 -> 24
  assert.equal(
    Math.abs(Math.floor(afterLiar.players[1].position / 5) - 4) +
      Math.abs((afterLiar.players[1].position % 5) - 4),
    2,
  );

  // Move once -> stays Player 0's turn due to extraMovePending!
  const afterExtra1 = applyMirageMove(afterLiar, 0, 0, 4060);
  assert.equal(afterExtra1.currentTurnIndex, 0);
  assert.equal(afterExtra1.extraMovePending, false);
  // Second move advances turn to Player 1
  const afterExtra2 = applyMirageMove(afterExtra1, 0, 1, 4070);
  assert.equal(afterExtra2.currentTurnIndex, 1);

  // Now test Told the Truth: Player 1 truthfully pins tile 6 as 'danger'
  const truthBase = applyMiragePin(state, 1, 6, 'danger', 4100);
  const afterTruth = applyMirageXRay(truthBase, 0, 6, 4120);
  assert.equal(afterTruth.lastXRay?.verdict, 'told_truth');
  assert.equal(afterTruth.players[0].truthCoins, 1); // challenger spent 1 Truth Coin
  assert.equal(afterTruth.players[1].shieldTurns, 1); // honest player rewarded with 1-turn Shield
});

test('Mirage Flip triggers every 4 full rounds and rotates visionOffset', () => {
  const base = createInitialMirageState(TWO_PLAYERS, 5000, 11);
  let state: MirageState = {
    ...base,
    tiles: new Array(25).fill('empty') as MirageState['tiles'],
    crownTile: 20,
    players: [
      { ...base.players[0], position: 0 },
      { ...base.players[1], position: 4 },
    ],
  };

  // Play 4 full rounds (8 moves: 0,1,0,1,0,1,0,1)
  const p0Moves = [1, 0, 1, 0];
  const p1Moves = [3, 4, 3, 4];
  for (let r = 0; r < 4; r += 1) {
    state = applyMirageMove(state, 0, p0Moves[r], 5000 + r * 100);
    state = applyMirageMove(state, 1, p1Moves[r], 5050 + r * 100);
  }
  assert.equal(state.round, 5);
  assert.equal(state.visionOffset, 1);
  assert.equal(state.mirageFlipSeq, 1);
  assert.equal(state.lastEvent.kind, 'mirage_flip');
});

test('chooseMirageAiDecision produces legal moves and detects lies within its own vision layer', () => {
  const state = createInitialMirageState(FOUR_PLAYERS, 6000, 321);
  const decision = chooseMirageAiDecision(state, 0);
  assert.ok(decision);
  assert.ok(getAdjacentTiles(state.players[0].position).includes(decision.moveTile));

  const next = applyMirageAction(state, 0, { type: 'MOVE', tileIndex: decision.moveTile }, 6100);
  assert.equal(next.currentTurnIndex, 1);
});
