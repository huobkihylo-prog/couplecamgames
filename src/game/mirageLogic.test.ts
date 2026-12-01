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
  getPlayerVisionLayer,
  getPlayerVisionLayers,
  getValidXRayTiles,
  getVisibleTileForPlayer,
  isPinALie,
  MIRAGE_CROWNS_TO_WIN,
  MIRAGE_TILE_COUNT,
} from './mirageLogic';
import { getIsoDiamondBounds, projectIsoTileCenter } from './mirageIso';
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

test('createInitialMirageState builds a valid 5x5 island with 4 Traps, 4 Treasures, center Crown, and 2 Truth Coins', () => {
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
  assert.equal(counts.trap, 4);
  assert.equal(counts.treasure, 4);
  assert.equal(counts.empty, 17);
});

test('Simplified 2-layer Split-Vision assigns Coral Traps / Gold Treasures cleanly for 2P, 3P, 4P and swaps on Mirage Flip', () => {
  // 2P: P1 sees trap, P2 sees treasure; swaps on visionOffset=1
  assert.equal(getPlayerVisionLayer(0, 0), 'trap');
  assert.equal(getPlayerVisionLayer(1, 0), 'treasure');
  assert.equal(getPlayerVisionLayer(0, 1), 'treasure');
  assert.equal(getPlayerVisionLayer(1, 1), 'trap');
  assert.deepEqual(getPlayerVisionLayers(2, 0, 1, 0), ['trap']);
  assert.deepEqual(getPlayerVisionLayers(2, 1, 1, 0), ['treasure']);

  // 4P: half see Coral Traps (0, 2), half see Gold Treasures (1, 3)
  assert.deepEqual(
    [0, 1, 2, 3].map((i) => getPlayerVisionLayer(i, 0)),
    ['trap', 'treasure', 'trap', 'treasure'],
  );
  assert.deepEqual(
    [0, 1, 2, 3].map((i) => getPlayerVisionLayer(i, 1)),
    ['treasure', 'trap', 'treasure', 'trap'],
  );

  // Privacy filter hides non-vision tiles unless revealed
  const state = createInitialMirageState(TWO_PLAYERS, 1000, 99);
  const treasureIdx = state.tiles.indexOf('treasure');
  assert.ok(treasureIdx >= 0);
  assert.equal(getVisibleTileForPlayer(state, 0, treasureIdx, null), 'empty');
  assert.equal(getVisibleTileForPlayer(state, 1, treasureIdx, null), 'treasure');
  assert.equal(getVisibleTileForPlayer(state, 0, treasureIdx, treasureIdx), 'treasure');
});

test('Secret tile effects: Trap bounces back to corner (unless Shielded) and Treasure grants an instant free bonus move', () => {
  const base = createInitialMirageState(TWO_PLAYERS, 2000, 123);
  const clearTiles = () => new Array(25).fill('empty') as MirageState['tiles'];

  // 1. Trap without shield bounces figurine back to starting corner (0)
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
  assert.equal(afterTrap.currentTurnIndex, 1);

  // 2. Trap WITH Shield absorbs hit and keeps figurine on tile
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
  assert.equal(afterShield.currentTurnIndex, 1);

  // 3. Gold Treasure grants an instant free bonus move (same player keeps turn!)
  const treasureState: MirageState = {
    ...base,
    crownTile: 12,
    tiles: clearTiles(),
    players: [
      { ...base.players[0], position: 0 },
      { ...base.players[1], position: 24 },
    ],
  };
  treasureState.tiles[1] = 'treasure';
  const afterTreasure = applyMirageMove(treasureState, 0, 1, 2300);
  assert.equal(afterTreasure.players[0].position, 1);
  assert.equal(afterTreasure.lastReveal?.tileType, 'treasure');
  assert.equal(afterTreasure.lastEvent.kind, 'treasure');
  assert.equal(afterTreasure.currentTurnIndex, 0);
  assert.equal(afterTreasure.extraMovePending, true);

  // Taking the bonus move onto an empty tile advances turn cleanly to Player 1
  const afterBonus = applyMirageMove(afterTreasure, 0, 2, 2350);
  assert.equal(afterBonus.players[0].position, 2);
  assert.equal(afterBonus.currentTurnIndex, 1);
  assert.equal(afterBonus.extraMovePending, false);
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

test('Promise Pins & X-Ray: full-board scan, catching bluffs bounces liar back 2 + free bonus move, honest pin grants Shield', () => {
  const base = createInitialMirageState(TWO_PLAYERS, 4000, 77);
  const emptyTiles = new Array(25).fill('empty') as MirageState['tiles'];
  emptyTiles[6] = 'trap';
  emptyTiles[8] = 'treasure';

  let state: MirageState = {
    ...base,
    tiles: emptyTiles,
    currentTurnIndex: 0,
    players: [
      { ...base.players[0], position: 5, truthCoins: 2 },
      { ...base.players[1], position: 12, startTile: 24, truthCoins: 2 },
    ],
  };

  assert.equal(getValidXRayTiles(state, 0).length, 25);

  // Pin lie matrix
  assert.equal(isPinALie('safe', 'trap'), true);
  assert.equal(isPinALie('safe', 'empty'), false);
  assert.equal(isPinALie('safe', 'treasure'), false);
  assert.equal(isPinALie('danger', 'trap'), false);
  assert.equal(isPinALie('danger', 'empty'), true);
  assert.equal(isPinALie('danger', 'treasure'), true);

  // Player 1 drops a bluff pin ('safe' on a 'trap') off-turn
  state = applyMiragePin(state, 1, 6, 'safe', 4020);
  assert.equal(state.pins.length, 1);

  // Player 0 uses X-Ray on tile 6 -> Bluff Caught!
  const afterLiar = applyMirageXRay(state, 0, 6, 4050);
  assert.equal(afterLiar.lastXRay?.verdict, 'caught_lying');
  assert.equal(afterLiar.pins.length, 0); // pin shattered
  assert.equal(afterLiar.extraMovePending, true);
  assert.equal(afterLiar.bonusMovesQueued, 1);
  assert.equal(afterLiar.players[0].truthCoins, 2); // Truth Coin kept on bluff catch
  // Liar bounced 2 steps from tile 12 toward corner 24
  assert.equal(
    Math.abs(Math.floor(afterLiar.players[1].position / 5) - 4) +
      Math.abs((afterLiar.players[1].position % 5) - 4),
    2,
  );

  // First move stays on Player 0's turn due to bonus move
  const afterMove1 = applyMirageMove(afterLiar, 0, 0, 4060);
  assert.equal(afterMove1.currentTurnIndex, 0);
  assert.equal(afterMove1.extraMovePending, true);
  assert.equal(afterMove1.bonusMovesQueued, 0);

  // Second move finishes bonus and advances to Player 1
  const afterMove2 = applyMirageMove(afterMove1, 0, 1, 4070);
  assert.equal(afterMove2.currentTurnIndex, 1);
  assert.equal(afterMove2.extraMovePending, false);

  // Honest pin test: Player 1 truthfully marks tile 6 as 'danger'
  const truthBase = applyMiragePin(state, 1, 6, 'danger', 4100);
  const afterTruth = applyMirageXRay(truthBase, 0, 6, 4120);
  assert.equal(afterTruth.lastXRay?.verdict, 'told_truth');
  assert.equal(afterTruth.players[0].truthCoins, 1);
  assert.equal(afterTruth.players[1].shieldTurns, 1);
});

test('Mirage Flip triggers every 4 full rounds and swaps Trap <-> Treasure vision', () => {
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

test('chooseMirageAiDecision produces legal moves with simplified 2-layer rules', () => {
  const state = createInitialMirageState(FOUR_PLAYERS, 6000, 321);
  const decision = chooseMirageAiDecision(state, 0);
  assert.ok(decision);
  assert.ok(getAdjacentTiles(state.players[0].position).includes(decision.moveTile));

  const next = applyMirageAction(state, 0, { type: 'MOVE', tileIndex: decision.moveTile }, 6100);
  assert.ok(next.stateVersion > state.stateVersion);
});

test('Isometric projection aligns diamond corners and depth ordering accurately', () => {
  const center = projectIsoTileCenter(2, 2, 300, 8);
  assert.equal(Math.round(center.x), 0);
  assert.equal(Math.round(center.y), 0);
  assert.equal(center.depth, 4);

  const topCorner = projectIsoTileCenter(0, 4, 300, 8);
  const bottomCorner = projectIsoTileCenter(4, 0, 300, 8);
  const leftCorner = projectIsoTileCenter(0, 0, 300, 8);
  const rightCorner = projectIsoTileCenter(4, 4, 300, 8);

  assert.equal(Math.round(topCorner.x), 0);
  assert.ok(topCorner.y < 0);
  assert.equal(topCorner.depth, 0);

  assert.equal(Math.round(bottomCorner.x), 0);
  assert.ok(bottomCorner.y > 0);
  assert.equal(bottomCorner.depth, 8);

  assert.ok(leftCorner.x < 0);
  assert.equal(Math.round(leftCorner.y), 0);
  assert.ok(rightCorner.x > 0);
  assert.equal(Math.round(rightCorner.y), 0);

  const bounds = getIsoDiamondBounds(300);
  assert.ok(bounds.width > 420 && bounds.width < 430);
  assert.ok(bounds.height > 240 && bounds.height < 250);
});
