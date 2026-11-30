import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearPersistedRoomSession,
  DEFAULT_GUEST_PLAYER_NAME,
  DEFAULT_HOST_PLAYER_NAME,
  loadPersistedPlayerName,
  loadPersistedRoomSession,
  resolvePlayerNameForRole,
  savePersistedPlayerName,
  savePersistedRoomSession,
  type StorageLike,
} from './roomSessionStorage';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

test('resolvePlayerNameForRole assigns Player 1 (host) and Player 2 (guest) when blank or whitespace', () => {
  assert.equal(DEFAULT_HOST_PLAYER_NAME, 'Player 1');
  assert.equal(DEFAULT_GUEST_PLAYER_NAME, 'Player 2');

  assert.equal(resolvePlayerNameForRole('', 'host'), 'Player 1');
  assert.equal(resolvePlayerNameForRole('   \t  ', 'host'), 'Player 1');
  assert.equal(resolvePlayerNameForRole('', 'guest'), 'Player 2');
  assert.equal(resolvePlayerNameForRole('   ', 'guest'), 'Player 2');

  assert.equal(resolvePlayerNameForRole('  Sarah  ', 'guest'), 'Sarah');
  assert.equal(resolvePlayerNameForRole('Alex', 'host'), 'Alex');
  assert.equal(resolvePlayerNameForRole('A'.repeat(50), 'host').length, 32);
});

test('savePersistedPlayerName and loadPersistedPlayerName round-trip and clear blank values', () => {
  const storage = createMemoryStorage();
  assert.equal(loadPersistedPlayerName(storage), '');

  savePersistedPlayerName('  Alex  ', storage);
  assert.equal(loadPersistedPlayerName(storage), 'Alex');

  savePersistedPlayerName('   ', storage);
  assert.equal(loadPersistedPlayerName(storage), '');
});

test('savePersistedRoomSession defaults blank names to Player 1 / Player 2 and restores cleanly', () => {
  const storage = createMemoryStorage();
  savePersistedRoomSession({ roomCode: 'a7k4', role: 'host', playerName: '   ' }, storage);
  const hostSession = loadPersistedRoomSession(storage);
  assert.equal(hostSession?.roomCode, 'A7K4');
  assert.equal(hostSession?.role, 'host');
  assert.equal(hostSession?.playerName, 'Player 1');

  savePersistedRoomSession({ roomCode: 'B9M2', role: 'guest', playerName: '' }, storage);
  const guestSession = loadPersistedRoomSession(storage);
  assert.equal(guestSession?.playerName, 'Player 2');

  clearPersistedRoomSession(storage);
  assert.equal(loadPersistedRoomSession(storage), null);
});
