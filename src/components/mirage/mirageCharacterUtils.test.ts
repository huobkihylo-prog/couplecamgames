import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MIRAGE_CHARACTER_IDS,
  MIRAGE_CHARACTER_THEMES,
  resolveMirageCharacterId,
  resolvePlayerCharacterMood,
  toEngineMaskId,
} from './mirageCharacterUtils';
import {
  applyCallKedba,
  applyPlayCards,
  createInitialMirageState,
} from '../../game/mirageEngine';

test('resolveMirageCharacterId maps legacy and new character IDs with zero breakage', () => {
  assert.equal(resolveMirageCharacterId('falcon'), 'fennec');
  assert.equal(resolveMirageCharacterId('fennec'), 'fennec');
  assert.equal(resolveMirageCharacterId('cobra'), 'cat');
  assert.equal(resolveMirageCharacterId('cat'), 'cat');
  assert.equal(resolveMirageCharacterId('lion'), 'lion');
  assert.equal(resolveMirageCharacterId('phoenix'), 'owl');
  assert.equal(resolveMirageCharacterId('jackal'), 'owl');
  assert.equal(resolveMirageCharacterId('owl'), 'owl');
  assert.equal(resolveMirageCharacterId('unknown-legacy'), 'fennec');

  assert.equal(toEngineMaskId('fennec'), 'falcon');
  assert.equal(toEngineMaskId('cat'), 'cobra');
  assert.equal(toEngineMaskId('lion'), 'lion');
  assert.equal(toEngineMaskId('owl'), 'phoenix');
  assert.equal(toEngineMaskId('jackal'), 'phoenix');
});

test('all 4 comic characters have unique signature color families', () => {
  const primaries = new Set(MIRAGE_CHARACTER_IDS.map((id) => MIRAGE_CHARACTER_THEMES[id].primary));
  assert.equal(primaries.size, 4);
  assert.equal(MIRAGE_CHARACTER_THEMES.fennec.primary, '#2563EB');
  assert.equal(MIRAGE_CHARACTER_THEMES.cat.primary, '#10B981');
  assert.equal(MIRAGE_CHARACTER_THEMES.lion.primary, '#EF4444');
  assert.equal(MIRAGE_CHARACTER_THEMES.owl.primary, '#9333EA');
});

test('resolvePlayerCharacterMood reacts to active turn, bluff play, accusation, victory, and elimination', () => {
  let state = createInitialMirageState(
    [
      { seat: 0, name: 'Host', color: 'coral', isAi: false },
      { seat: 1, name: 'Bot', color: 'sage', isAi: true },
    ],
    1000,
    { skipPreMatch: true, seed: 42 },
  );
  state = { ...state, phase: 'playing', currentTurnIndex: 0 };

  assert.equal(resolvePlayerCharacterMood(state, 0, false), 'thinking');
  assert.equal(resolvePlayerCharacterMood(state, 1, false), 'idle');

  // Seat 0 plays a card -> Seat 0 looks smug, Seat 1 is now thinking
  const cardId = state.players[0].hand[0].id;
  state = applyPlayCards(state, 0, [cardId], 2000);
  assert.equal(resolvePlayerCharacterMood(state, 0, false), 'smug');
  assert.equal(resolvePlayerCharacterMood(state, 1, false), 'thinking');

  // Seat 1 calls KEDBA! -> Accused is shocked during reveal; loser stays shocked on outcome
  state = applyCallKedba(state, 1, 3000);
  assert.equal(resolvePlayerCharacterMood(state, 0, false), 'shocked');
  assert.equal(resolvePlayerCharacterMood(state, 1, false), 'thinking');

  const loserSeat = state.accusation!.loserSeat;
  const winnerOfShowdown = loserSeat === 0 ? 1 : 0;
  assert.equal(resolvePlayerCharacterMood(state, loserSeat, true), 'shocked');
  assert.equal(resolvePlayerCharacterMood(state, winnerOfShowdown, true), 'smug');

  // Eliminated player always renders eliminated mood
  const elimState = {
    ...state,
    phase: 'game_over' as const,
    winnerSeat: 0 as const,
    players: state.players.map((p) =>
      p.seat === 1 ? { ...p, seals: 0, eliminated: true } : p,
    ),
  };
  assert.equal(resolvePlayerCharacterMood(elimState, 0, true), 'smug');
  assert.equal(resolvePlayerCharacterMood(elimState, 1, true), 'eliminated');
});
