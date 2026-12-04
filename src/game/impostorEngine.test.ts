import test from 'node:test';
import assert from 'node:assert/strict';
import { IMPOSTOR_CATEGORY_ORDER, IMPOSTOR_CHAR_ORDER } from './impostorTypes';
import {
  buildLastChanceOptions,
  getWordPairById,
  getWordPairsByCategory,
  IMPOSTOR_WORD_BANK,
} from './impostorWords';
import {
  applyImpostorAction,
  computeBotClue,
  computeBotLastChanceGuess,
  computeBotVote,
  createInitialImpostorState,
  getImpostorWordForSeat,
} from './impostorEngine';

test('IMPOSTOR_WORD_BANK covers all 6 categories with complete FR/EN/AR localized pairs and >= 8 pairs each', () => {
  for (const cat of IMPOSTOR_CATEGORY_ORDER) {
    const pairs = getWordPairsByCategory(cat);
    assert.ok(pairs.length >= 8, `Category ${cat} should have at least 8 word pairs`);
    for (const pair of pairs) {
      assert.ok(pair.secret.fr.length > 0 && pair.secret.en.length > 0 && pair.secret.ar.length > 0);
      assert.ok(
        pair.intruder.fr.length > 0 && pair.intruder.en.length > 0 && pair.intruder.ar.length > 0,
      );
      assert.notEqual(pair.secret.en, pair.intruder.en);
      assert.equal(pair.crewClues.fr.length, 2);
      assert.equal(pair.crewClues.en.length, 2);
      assert.equal(pair.crewClues.ar.length, 2);
    }
  }
  assert.ok(IMPOSTOR_WORD_BANK.length >= 56);
});

test('buildLastChanceOptions always returns 6 unique options from the same category including the secret word', () => {
  for (const cat of IMPOSTOR_CATEGORY_ORDER) {
    const pairs = getWordPairsByCategory(cat);
    const target = pairs[0];
    const { optionIds } = buildLastChanceOptions(cat, target.id, 4242);
    assert.equal(optionIds.length, 6);
    assert.equal(new Set(optionIds).size, 6);
    assert.ok(optionIds.includes(target.id));
    for (const id of optionIds) {
      assert.equal(getWordPairById(id).categoryId, cat);
    }
  }
});

test('createInitialImpostorState auto-fills solo/2P rooms up to 4 players with unique comic characters', () => {
  const solo = createInitialImpostorState(
    [{ seat: 0, name: 'Amira', isAi: false, character: 'carnival' }],
    1000,
    { mode: 'barra', selectedCategory: 'food', lang: 'fr', seed: 99 },
  );
  assert.equal(solo.phase, 'pre_match');
  assert.equal(solo.players.length, 4);
  assert.equal(solo.players[0].character, 'carnival');
  assert.equal(new Set(solo.players.map((p) => p.character)).size, 4);
  assert.equal(solo.players.filter((p) => p.isAi).length, 3);
  assert.equal(solo.players.filter((p) => p.role === 'impostor').length, 1);

  const threeHuman = createInitialImpostorState(
    [
      { seat: 0, name: 'A', isAi: false },
      { seat: 1, name: 'B', isAi: false },
      { seat: 2, name: 'C', isAi: false },
    ],
    2000,
    { mode: 'undercover', selectedCategory: 'jobs', seed: 77 },
  );
  assert.equal(threeHuman.players.length, 3);
  assert.equal(threeHuman.players.filter((p) => p.role === 'intruder').length, 1);
  assert.equal(threeHuman.players.filter((p) => p.role === 'crew').length, 2);
});

test('Full Barra Salfa lifecycle: caught Impostor gets Last Chance and steals victory on correct guess', () => {
  let state = createInitialImpostorState(
    [
      { seat: 0, name: 'Host', isAi: false },
      { seat: 1, name: 'Guest1', isAi: false },
      { seat: 2, name: 'Guest2', isAi: false },
      { seat: 3, name: 'Guest3', isAi: false },
    ],
    5000,
    { mode: 'barra', selectedCategory: 'places', seed: 12345 },
  );

  // Pre-match character switch & start
  state = applyImpostorAction(
    state,
    0,
    { type: 'SET_CHARACTER', character: IMPOSTOR_CHAR_ORDER[3] },
    { isHostOrAi: true, nowMs: 5100 },
  );
  assert.equal(state.players[0].character, 'ninja');

  state = applyImpostorAction(
    state,
    0,
    { type: 'CONFIRM_PRE_MATCH' },
    { isHostOrAi: true, nowMs: 5200 },
  );
  assert.equal(state.phase, 'role_reveal');

  // Verify Barra Salfa secret word assignment: impostor gets null, crew gets localized word
  const impWord = getImpostorWordForSeat(state, state.impostorSeat, 'en');
  assert.equal(impWord.role, 'impostor');
  assert.equal(impWord.word, null);
  const crewSeat = state.players.find((p) => p.seat !== state.impostorSeat)!.seat;
  const crewWord = getImpostorWordForSeat(state, crewSeat, 'en');
  assert.equal(crewWord.role, 'crew');
  assert.ok(crewWord.word && crewWord.word.length > 0);

  // All 4 humans mark ready -> advances immediately to clue_round 1
  for (const p of state.players) {
    state = applyImpostorAction(state, p.seat, { type: 'MARK_READY' }, { isHostOrAi: p.seat === 0, nowMs: 5300 });
  }
  assert.equal(state.phase, 'clue_round');
  assert.equal(state.clueRoundNumber, 1);

  // Complete all 2 clue rounds (4 players × 2 rounds = 8 turns)
  for (let i = 0; i < 8; i += 1) {
    const speaker = state.players[state.activeClueOrderIndex];
    const clue = computeBotClue(state, speaker.seat, 'fr');
    state = applyImpostorAction(
      state,
      speaker.seat,
      { type: 'SUBMIT_CLUE', text: clue },
      { isHostOrAi: speaker.seat === 0, nowMs: 6000 + i * 100 },
    );
  }
  assert.equal(state.phase, 'debate');

  // Majority (3 of 4 humans) taps Vote Now -> advances immediately to voting
  state = applyImpostorAction(state, 0, { type: 'TOGGLE_VOTE_NOW' }, { isHostOrAi: true, nowMs: 7000 });
  state = applyImpostorAction(state, 1, { type: 'TOGGLE_VOTE_NOW' }, { isHostOrAi: false, nowMs: 7050 });
  assert.equal(state.phase, 'debate');
  state = applyImpostorAction(state, 2, { type: 'TOGGLE_VOTE_NOW' }, { isHostOrAi: false, nowMs: 7100 });
  assert.equal(state.phase, 'voting');

  // Self-vote must be rejected
  const beforeSelf = state.turnVersion;
  state = applyImpostorAction(
    state,
    0,
    { type: 'CAST_VOTE', targetSeat: 0 },
    { isHostOrAi: true, nowMs: 7200 },
  );
  assert.equal(state.turnVersion, beforeSelf);

  // Everyone votes for the Impostor (Impostor votes for crewSeat)
  for (const p of state.players) {
    const target = p.seat === state.impostorSeat ? crewSeat : state.impostorSeat;
    state = applyImpostorAction(
      state,
      p.seat,
      { type: 'CAST_VOTE', targetSeat: target },
      { isHostOrAi: p.seat === 0, nowMs: 7300 + p.seat * 10 },
    );
  }
  assert.equal(state.phase, 'vote_reveal');
  assert.equal(state.accusedSeat, state.impostorSeat);
  assert.equal(state.voteTally[String(state.impostorSeat)], 3);

  // Advance vote reveal -> Barra Salfa Last Chance!
  state = applyImpostorAction(
    state,
    0,
    { type: 'ADVANCE_VOTE_REVEAL' },
    { isHostOrAi: true, nowMs: 11000 },
  );
  assert.equal(state.phase, 'impostor_last_chance');

  // Impostor guesses the exact secret word -> steals victory!
  state = applyImpostorAction(
    state,
    state.impostorSeat,
    { type: 'SUBMIT_LAST_CHANCE_GUESS', wordPairId: state.wordPairId },
    { isHostOrAi: state.impostorSeat === 0, nowMs: 12000 },
  );
  assert.equal(state.phase, 'game_over');
  assert.equal(state.winnerSide, 'impostor');
  assert.deepEqual(state.winnerSeats, [state.impostorSeat]);
  assert.equal(state.endReason, 'impostor_guessed_word');
});

test('Barra Salfa: caught Impostor failing Last Chance awards victory to all Crew seats', () => {
  let state = createInitialImpostorState(
    [
      { seat: 0, name: 'Host', isAi: false },
      { seat: 1, name: 'Bot1', isAi: true },
      { seat: 2, name: 'Bot2', isAi: true },
      { seat: 3, name: 'Bot3', isAi: true },
    ],
    9000,
    { mode: 'barra', selectedCategory: 'music', seed: 555 },
  );

  state = applyImpostorAction(state, 0, { type: 'CONFIRM_PRE_MATCH' }, { isHostOrAi: true, nowMs: 9100 });
  state = applyImpostorAction(state, 0, { type: 'ADVANCE_ROLE_REVEAL' }, { isHostOrAi: true, nowMs: 9200 });
  for (let i = 0; i < 8; i += 1) {
    state = applyImpostorAction(state, 0, { type: 'ADVANCE_CLUE_TURN' }, { isHostOrAi: true, nowMs: 9300 + i });
  }
  // Single human tapping Vote Now in Solo skips debate immediately!
  state = applyImpostorAction(state, 0, { type: 'TOGGLE_VOTE_NOW' }, { isHostOrAi: true, nowMs: 9500 });
  assert.equal(state.phase, 'voting');

  const crewSeat = state.players.find((p) => p.seat !== state.impostorSeat)!.seat;
  for (const p of state.players) {
    const target = p.seat === state.impostorSeat ? crewSeat : state.impostorSeat;
    state = applyImpostorAction(state, p.seat, { type: 'CAST_VOTE', targetSeat: target }, { isHostOrAi: true, nowMs: 9600 });
  }
  state = applyImpostorAction(state, 0, { type: 'ADVANCE_VOTE_REVEAL' }, { isHostOrAi: true, nowMs: 13000 });
  assert.equal(state.phase, 'impostor_last_chance');

  const wrongId = state.lastChanceOptionIds.find((id) => id !== state.wordPairId)!;
  state = applyImpostorAction(
    state,
    state.impostorSeat,
    { type: 'SUBMIT_LAST_CHANCE_GUESS', wordPairId: wrongId },
    { isHostOrAi: true, nowMs: 14000 },
  );

  assert.equal(state.phase, 'game_over');
  assert.equal(state.winnerSide, 'crew');
  assert.equal(state.endReason, 'impostor_failed_guess');
  assert.equal(state.winnerSeats.length, 3);
  assert.ok(!state.winnerSeats.includes(state.impostorSeat));
});

test('Undercover mode gives Intruder a close decoy word and catching Intruder immediately wins for Crew', () => {
  let state = createInitialImpostorState(
    [
      { seat: 0, name: 'A', isAi: false },
      { seat: 1, name: 'B', isAi: false },
      { seat: 2, name: 'C', isAi: false },
    ],
    15000,
    { mode: 'undercover', selectedCategory: 'living', seed: 303 },
  );

  state = applyImpostorAction(state, 0, { type: 'CONFIRM_PRE_MATCH' }, { isHostOrAi: true, nowMs: 15100 });
  const intr = getImpostorWordForSeat(state, state.impostorSeat, 'ar');
  const crewSeat = state.players.find((p) => p.seat !== state.impostorSeat)!.seat;
  const crew = getImpostorWordForSeat(state, crewSeat, 'ar');

  assert.equal(intr.role, 'intruder');
  assert.ok(intr.word && crew.word);
  assert.notEqual(intr.word, crew.word);

  state = applyImpostorAction(state, 0, { type: 'ADVANCE_ROLE_REVEAL' }, { isHostOrAi: true, nowMs: 15200 });
  for (let i = 0; i < 6; i += 1) {
    state = applyImpostorAction(state, 0, { type: 'ADVANCE_CLUE_TURN' }, { isHostOrAi: true, nowMs: 15300 + i });
  }
  state = applyImpostorAction(state, 0, { type: 'ADVANCE_TO_VOTING' }, { isHostOrAi: true, nowMs: 15400 });

  for (const p of state.players) {
    const target = p.seat === state.impostorSeat ? crewSeat : state.impostorSeat;
    state = applyImpostorAction(state, p.seat, { type: 'CAST_VOTE', targetSeat: target }, { isHostOrAi: true, nowMs: 15500 });
  }
  state = applyImpostorAction(state, 0, { type: 'ADVANCE_VOTE_REVEAL' }, { isHostOrAi: true, nowMs: 19000 });

  assert.equal(state.phase, 'game_over');
  assert.equal(state.winnerSide, 'crew');
  assert.equal(state.endReason, 'impostor_caught_undercover');
  assert.equal(state.winnerSeats.length, 2);
});

test('Tie vote lets Impostor survive and bot helpers never self-vote or return invalid guesses', () => {
  let state = createInitialImpostorState(
    [
      { seat: 0, name: 'A', isAi: false },
      { seat: 1, name: 'B', isAi: true },
      { seat: 2, name: 'C', isAi: true },
      { seat: 3, name: 'D', isAi: true },
    ],
    20000,
    { mode: 'barra', selectedCategory: 'roles', seed: 808 },
  );

  for (const p of state.players) {
    const botVote = computeBotVote(state, p.seat);
    assert.notEqual(botVote, p.seat);
  }
  const botGuess = computeBotLastChanceGuess(state);
  assert.ok(state.lastChanceOptionIds.includes(botGuess));

  state = applyImpostorAction(state, 0, { type: 'CONFIRM_PRE_MATCH' }, { isHostOrAi: true, nowMs: 20100 });
  state = applyImpostorAction(state, 0, { type: 'ADVANCE_ROLE_REVEAL' }, { isHostOrAi: true, nowMs: 20200 });
  for (let i = 0; i < 8; i += 1) {
    state = applyImpostorAction(state, 0, { type: 'ADVANCE_CLUE_TURN' }, { isHostOrAi: true, nowMs: 20300 + i });
  }
  state = applyImpostorAction(state, 0, { type: 'ADVANCE_TO_VOTING' }, { isHostOrAi: true, nowMs: 20400 });

  // 2 vs 2 tie
  state = applyImpostorAction(state, 0, { type: 'CAST_VOTE', targetSeat: 1 }, { isHostOrAi: true, nowMs: 20500 });
  state = applyImpostorAction(state, 2, { type: 'CAST_VOTE', targetSeat: 1 }, { isHostOrAi: true, nowMs: 20510 });
  state = applyImpostorAction(state, 1, { type: 'CAST_VOTE', targetSeat: 0 }, { isHostOrAi: true, nowMs: 20520 });
  state = applyImpostorAction(state, 3, { type: 'CAST_VOTE', targetSeat: 0 }, { isHostOrAi: true, nowMs: 20530 });

  assert.equal(state.phase, 'vote_reveal');
  assert.equal(state.accusedSeat, null);

  state = applyImpostorAction(state, 0, { type: 'ADVANCE_VOTE_REVEAL' }, { isHostOrAi: true, nowMs: 24000 });
  assert.equal(state.phase, 'game_over');
  assert.equal(state.winnerSide, 'impostor');
  assert.equal(state.endReason, 'impostor_survived_tie');
});
