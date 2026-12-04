import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceAfterAccusation,
  advanceRoundIntroToPlaying,
  applyCallKedba,
  applyMirageAction,
  applyPlayCards,
  applyTurnTimeoutFallback,
  canCallKedba,
  chooseMirageAiAction,
  confirmMiragePreMatch,
  createInitialMirageState,
  createRoyalRelicDeck,
  getMiragePodiumSeats,
  isCardMatchingRelic,
  isMustCallKedba,
  selectMirageMask,
} from './mirageEngine';
import {
  MIRAGE_HAND_SIZE,
  MIRAGE_STARTING_SEALS,
  type MirageParticipantInit,
} from './mirageTypes';

const TWO_PLAYERS: MirageParticipantInit[] = [
  { seat: 0, name: 'Amine', color: 'coral', isAi: false },
  { seat: 1, name: 'Yasmine', color: 'sage', isAi: true },
];

const FOUR_PLAYERS: MirageParticipantInit[] = [
  { seat: 0, name: 'Amine', color: 'coral', isAi: false },
  { seat: 1, name: 'Yasmine', color: 'sage', isAi: true },
  { seat: 2, name: 'Karim', color: 'sky', isAi: true },
  { seat: 3, name: 'Salma', color: 'gold', isAi: true },
];

test('createRoyalRelicDeck produces exact 20-card Royal Relic composition (6 sun, 6 moon, 6 star, 2 crown)', () => {
  const deck = createRoyalRelicDeck(12345, 1);
  assert.equal(deck.length, 20);
  assert.equal(deck.filter((c) => c.type === 'sun').length, 6);
  assert.equal(deck.filter((c) => c.type === 'moon').length, 6);
  assert.equal(deck.filter((c) => c.type === 'star').length, 6);
  assert.equal(deck.filter((c) => c.type === 'crown').length, 2);
  assert.equal(new Set(deck.map((c) => c.id)).size, 20);
});

test('createInitialMirageState deals 5 cards and 3 seals to every player (2P and 4P)', () => {
  const s4 = createInitialMirageState(FOUR_PLAYERS, 1000, { seed: 42 });
  assert.equal(s4.phase, 'pre_match');
  assert.equal(s4.players.length, 4);
  for (const p of s4.players) {
    assert.equal(p.seals, MIRAGE_STARTING_SEALS);
    assert.equal(p.hand.length, MIRAGE_HAND_SIZE);
    assert.equal(p.eliminated, false);
  }
  const allIds = s4.players.flatMap((p) => p.hand.map((c) => c.id));
  assert.equal(new Set(allIds).size, 20);
});

test('pre_match mask selection and confirmation transition smoothly to round_intro -> playing', () => {
  let state = createInitialMirageState(TWO_PLAYERS, 1000, { seed: 99 });
  assert.equal(state.phase, 'pre_match');

  state = selectMirageMask(state, 0, 'phoenix', 1100);
  assert.equal(state.players[0].mask, 'phoenix');

  state = confirmMiragePreMatch(state, 0, { mask: 'cobra', forceStart: true }, 1200);
  assert.equal(state.players[0].mask, 'cobra');
  assert.equal(state.phase, 'round_intro');
  assert.ok(state.phaseDeadline > 1200);

  state = advanceRoundIntroToPlaying(state, 3500);
  assert.equal(state.phase, 'playing');
  assert.ok(state.turnDeadline > 3500);
});

test('truthful play with Royal Crown wildcard causes accuser to lose 1 Royal Seal', () => {
  let state = createInitialMirageState(TWO_PLAYERS, 1000, { skipPreMatch: true, seed: 7 });
  state = advanceRoundIntroToPlaying(state, 3200);
  state = {
    ...state,
    targetRelic: 'sun',
    players: state.players.map((p, i) =>
      i === 0
        ? {
            ...p,
            hand: [
              { id: 'c1', type: 'sun' },
              { id: 'c2', type: 'crown' },
              { id: 'c3', type: 'moon' },
            ],
          }
        : p,
    ),
  };

  assert.equal(isCardMatchingRelic({ id: 'c2', type: 'crown' }, 'sun'), true);
  state = applyPlayCards(state, 0, ['c1', 'c2'], 4000);
  assert.equal(state.lastPlay?.count, 2);
  assert.equal(state.currentTurnIndex, 1);
  assert.equal(canCallKedba(state, 1), true);

  state = applyCallKedba(state, 1, 5000);
  assert.equal(state.phase, 'accusation_reveal');
  assert.equal(state.accusation?.isTruth, true);
  assert.equal(state.accusation?.loserSeat, 1);
  assert.equal(state.players[1].seals, 2);
  assert.equal(state.players[0].seals, 3);
});

test('bluffing play caught by KEDBA! shatters accused player seal and tracks elimination order', () => {
  let state = createInitialMirageState(TWO_PLAYERS, 1000, { skipPreMatch: true, seed: 11 });
  state = advanceRoundIntroToPlaying(state, 3200);
  state = {
    ...state,
    targetRelic: 'moon',
    players: state.players.map((p, i) =>
      i === 0
        ? {
            ...p,
            seals: 1,
            hand: [
              { id: 'b1', type: 'moon' },
              { id: 'b2', type: 'star' }, // bluff!
              { id: 'b3', type: 'sun' },
            ],
          }
        : p,
    ),
  };

  state = applyPlayCards(state, 0, ['b1', 'b2'], 4000);
  state = applyCallKedba(state, 1, 4500);
  assert.equal(state.accusation?.isTruth, false);
  assert.equal(state.accusation?.loserSeat, 0);
  assert.equal(state.accusation?.loserEliminated, true);
  assert.equal(state.players[0].eliminated, true);
  assert.deepEqual(state.eliminationOrder, [0]);

  state = advanceAfterAccusation(state, 9000);
  assert.equal(state.phase, 'game_over');
  assert.equal(state.winnerSeat, 1);
  assert.deepEqual(getMiragePodiumSeats(state), [1, 0]);
});

test('zero-deadlock rule forces KEDBA! when last opponent empties their hand', () => {
  let state = createInitialMirageState(TWO_PLAYERS, 1000, { skipPreMatch: true, seed: 19 });
  state = advanceRoundIntroToPlaying(state, 3200);
  state = {
    ...state,
    targetRelic: 'star',
    players: state.players.map((p, i) =>
      i === 0
        ? { ...p, hand: [{ id: 'last-1', type: 'star' }] }
        : { ...p, hand: [{ id: 'opp-1', type: 'sun' }, { id: 'opp-2', type: 'moon' }] },
    ),
  };

  state = applyPlayCards(state, 0, ['last-1'], 4000);
  assert.equal(state.players[0].hand.length, 0);
  assert.equal(state.players[0].safeThisRound, true);
  assert.equal(state.currentTurnIndex, 1);
  assert.equal(isMustCallKedba(state, 1), true);

  // Attempting to play cards instead of calling KEDBA is rejected
  const blocked = applyPlayCards(state, 1, ['opp-1'], 4500);
  assert.equal(blocked.turnVersion, state.turnVersion);

  // Timeout fallback automatically calls KEDBA!
  const timedOut = applyTurnTimeoutFallback(state, 30000);
  assert.equal(timedOut.phase, 'accusation_reveal');
  assert.equal(timedOut.accusation?.isTruth, true);
});

test('full 4-player AI-simulated match always terminates cleanly to game_over with valid 4-seat podium', () => {
  let state = createInitialMirageState(FOUR_PLAYERS, 1000, { skipPreMatch: true, seed: 777 });
  let clock = 4000;
  let guard = 0;

  while (state.phase !== 'game_over' && guard < 400) {
    guard += 1;
    clock += 1000;
    if (state.phase === 'round_intro') {
      state = applyMirageAction(state, 0, { type: 'ADVANCE_ROUND_INTRO' }, { nowMs: clock });
      continue;
    }
    if (state.phase === 'accusation_reveal') {
      state = applyMirageAction(state, 0, { type: 'ADVANCE_AFTER_ACCUSATION' }, { nowMs: clock });
      continue;
    }
    if (state.phase === 'playing') {
      const current = state.players[state.currentTurnIndex];
      const aiAction = chooseMirageAiAction(state, current.seat);
      assert.ok(aiAction, 'AI must always produce a valid action');
      const next = applyMirageAction(state, current.seat, aiAction, { nowMs: clock });
      assert.ok(next.turnVersion > state.turnVersion, 'Action must advance turnVersion');
      state = next;
    }
  }

  assert.equal(state.phase, 'game_over', '4-player game must terminate cleanly');
  assert.ok(state.winnerSeat !== null);
  const podium = getMiragePodiumSeats(state);
  assert.equal(podium.length, 4);
  assert.equal(new Set(podium).size, 4);
  assert.equal(podium[0], state.winnerSeat);
});
