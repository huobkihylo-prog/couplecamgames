import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearActiveRoomInSession,
  getOrCreateStablePlayerId,
  isSeatBrieflyReconnecting,
  loadTitritSession,
  PRESENCE_HEARTBEAT_INTERVAL_MS,
  PRESENCE_RECONNECTING_MAX_MS,
  PRESENCE_RECONNECTING_MIN_MS,
  saveTitritSessionPatch,
  TITRIT_SESSION_STORAGE_KEY,
  type SessionStorageLike,
} from './sessionPersistence';

function createMemoryStorage(): SessionStorageLike {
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

test('loadTitritSession generates a stable playerId UUID once and persists across reloads', () => {
  const storage = createMemoryStorage();
  const firstId = getOrCreateStablePlayerId(storage);
  assert.ok(firstId.length >= 16);

  const secondId = getOrCreateStablePlayerId(storage);
  assert.equal(secondId, firstId);
  assert.ok(storage.getItem(TITRIT_SESSION_STORAGE_KEY)?.includes(firstId));
});

test('saveTitritSessionPatch preserves playerId while saving activeRoomCode, name, avatar, and seatIndex', () => {
  const storage = createMemoryStorage();
  const initial = loadTitritSession(storage);

  const updated = saveTitritSessionPatch(
    {
      playerName: '  Amine  ',
      avatar: 'golden',
      chefGender: 'girl',
      activeRoomCode: 'k7m2',
      role: 'guest',
      seatIndex: 2,
    },
    storage,
  );

  assert.equal(updated.playerId, initial.playerId);
  assert.equal(updated.playerName, 'Amine');
  assert.equal(updated.avatar, 'golden');
  assert.equal(updated.chefGender, 'girl');
  assert.equal(updated.activeRoomCode, 'K7M2');
  assert.equal(updated.role, 'guest');
  assert.equal(updated.seatIndex, 2);
  assert.ok(updated.lastJoinedAt > 0);

  // Explicit Leave Room clears ONLY activeRoomCode while keeping playerId, name, avatar, and chefGender
  const afterLeave = clearActiveRoomInSession(storage);
  assert.equal(afterLeave.playerId, initial.playerId);
  assert.equal(afterLeave.playerName, 'Amine');
  assert.equal(afterLeave.avatar, 'golden');
  assert.equal(afterLeave.chefGender, 'girl');
  assert.equal(afterLeave.activeRoomCode, '');
});

test('isSeatBrieflyReconnecting detects 25s..60s hiccups without kicking fresh or missing timestamps', () => {
  assert.equal(PRESENCE_HEARTBEAT_INTERVAL_MS, 5_000);
  const now = 1_000_000;

  assert.equal(isSeatBrieflyReconnecting(undefined, now), false);
  assert.equal(isSeatBrieflyReconnecting(now - 5_000, now), false);
  assert.equal(isSeatBrieflyReconnecting(now - (PRESENCE_RECONNECTING_MIN_MS - 1), now), false);
  assert.equal(isSeatBrieflyReconnecting(now - PRESENCE_RECONNECTING_MIN_MS, now), true);
  assert.equal(isSeatBrieflyReconnecting(now - 42_000, now), true);
  assert.equal(isSeatBrieflyReconnecting(now - PRESENCE_RECONNECTING_MAX_MS, now), true);
  assert.equal(isSeatBrieflyReconnecting(now - (PRESENCE_RECONNECTING_MAX_MS + 1), now), false);
});
