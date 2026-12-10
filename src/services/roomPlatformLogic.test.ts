import test from 'node:test';
import assert from 'node:assert/strict';
import type { RoomPlayerSlot } from '../types/duoplay';
import {
  PLAYER_OFFLINE_THRESHOLD_MS,
  applyAtomicSessionScoreAward,
  computeLobbyReadiness,
  evaluateHostFailover,
  isPlayerOnline,
  isTurnPlayerOffline,
  resolvePoolAimAgreement,
} from './roomPlatformLogic';

function makeSlot(
  seat: 0 | 1 | 2 | 3,
  playerId: string,
  name: string,
  overrides: Partial<RoomPlayerSlot> = {},
): RoomPlayerSlot {
  return {
    seat,
    playerId,
    name,
    color: (['coral', 'sage', 'sky', 'gold'] as const)[seat],
    hasAudio: true,
    micMuted: false,
    diceSkin: 'simple',
    isHost: seat === 0,
    ...overrides,
  };
}

test('computeLobbyReadiness bypasses gate in Solo / AI mode and enforces 100% online human readiness in multiplayer', () => {
  const now = 100_000;
  const players = [
    makeSlot(0, 'host-1', 'Youssef'),
    makeSlot(1, 'guest-1', 'Sara'),
    makeSlot(2, 'guest-2', 'Karim'),
  ];
  const presence = { 'host-1': now - 2000, 'guest-1': now - 1000, 'guest-2': now - 3000 };

  const solo = computeLobbyReadiness({
    players: [players[0]],
    readyMap: {},
    presence,
    activeHostId: 'host-1',
    nowMs: now,
    isSoloOrAi: true,
  });
  assert.equal(solo.requiresReadyGate, false);
  assert.equal(solo.allReady, true);

  const partial = computeLobbyReadiness({
    players,
    readyMap: { 'guest-1': true, 'guest-2': false },
    presence,
    activeHostId: 'host-1',
    nowMs: now,
    isSoloOrAi: false,
  });
  assert.equal(partial.requiresReadyGate, true);
  assert.equal(partial.allReady, false);
  assert.equal(partial.readyCount, 2);
  assert.equal(partial.totalOnlineHumans, 3);
  assert.deepEqual(partial.pendingPlayerIds, ['guest-2']);

  const allReady = computeLobbyReadiness({
    players,
    readyMap: { 'guest-1': true, 'guest-2': true },
    presence,
    activeHostId: 'host-1',
    nowMs: now,
    isSoloOrAi: false,
  });
  assert.equal(allReady.allReady, true);
  assert.equal(allReady.readyCount, 3);
  assert.equal(allReady.totalOnlineHumans, 3);
});

test('computeLobbyReadiness does not permanently deadlock when an offline player misses heartbeats', () => {
  const now = 200_000;
  const players = [
    makeSlot(0, 'host-1', 'Youssef'),
    makeSlot(1, 'guest-1', 'Sara'),
    makeSlot(2, 'guest-2', 'Karim'),
  ];
  const presence = {
    'host-1': now - 1000,
    'guest-1': now - 2000,
    'guest-2': now - (PLAYER_OFFLINE_THRESHOLD_MS + 5000),
  };

  const result = computeLobbyReadiness({
    players,
    readyMap: { 'guest-1': true, 'guest-2': false },
    presence,
    activeHostId: 'host-1',
    nowMs: now,
    isSoloOrAi: false,
  });
  assert.equal(result.totalOnlineHumans, 2);
  assert.equal(result.readyCount, 2);
  assert.equal(result.allReady, true);
});

test('resolvePoolAimAgreement requires strict 2/2 mutual agreement in 2P online and direct toggle in 1P vs AI', () => {
  const players = [makeSlot(0, 'p0', 'Host'), makeSlot(1, 'p1', 'Guest')];

  const soloOn = resolvePoolAimAgreement({
    players: [players[0]],
    poolAimVotes: { p0: true },
    localPlayerId: 'p0',
    localFallbackVote: false,
    isSoloOrAi: true,
  });
  assert.equal(soloOn.agreed, true);
  assert.equal(soloOn.isTwoPlayerOnline, false);

  const oneOfTwo = resolvePoolAimAgreement({
    players,
    poolAimVotes: { p0: true, p1: false },
    localPlayerId: 'p0',
    localFallbackVote: true,
    isSoloOrAi: false,
  });
  assert.equal(oneOfTwo.isTwoPlayerOnline, true);
  assert.equal(oneOfTwo.yesVotes, 1);
  assert.equal(oneOfTwo.requiredVotes, 2);
  assert.equal(oneOfTwo.agreed, false);

  const twoOfTwo = resolvePoolAimAgreement({
    players,
    poolAimVotes: { p0: true, p1: true },
    localPlayerId: 'p0',
    localFallbackVote: true,
    isSoloOrAi: false,
  });
  assert.equal(twoOfTwo.yesVotes, 2);
  assert.equal(twoOfTwo.agreed, true);
});

test('evaluateHostFailover promotes lowest online seat when host disconnects > 12s and restores original admin on return', () => {
  const now = 500_000;
  const players = [
    makeSlot(0, 'orig-admin', 'Amine'),
    makeSlot(1, 'p1', 'Salma'),
    makeSlot(2, 'p2', 'Omar'),
  ];

  // Original host offline > 20s mobile grace, seat 1 online -> seat 1 promotes, seat 2 stands down
  const offlinePresence = {
    'orig-admin': now - (PLAYER_OFFLINE_THRESHOLD_MS + 3_000),
    p1: now - 1_500,
    p2: now - 1_200,
  };

  const decSeat1 = evaluateHostFailover({
    originalHostId: 'orig-admin',
    activeHostId: 'orig-admin',
    players,
    presence: offlinePresence,
    localPlayerId: 'p1',
    nowMs: now,
  });
  assert.deepEqual(decSeat1, { action: 'promote', targetHostId: 'p1', targetName: 'Salma' });

  const decSeat2 = evaluateHostFailover({
    originalHostId: 'orig-admin',
    activeHostId: 'orig-admin',
    players,
    presence: offlinePresence,
    localPlayerId: 'p2',
    nowMs: now,
  });
  assert.deepEqual(decSeat2, { action: 'none' });

  // Original host comes back online while p1 is acting host -> orig-admin cleanly restores itself
  const returnedPresence = {
    'orig-admin': now - 500,
    p1: now - 1_500,
    p2: now - 1_200,
  };
  const decOrig = evaluateHostFailover({
    originalHostId: 'orig-admin',
    activeHostId: 'p1',
    players,
    presence: returnedPresence,
    localPlayerId: 'orig-admin',
    nowMs: now,
  });
  assert.deepEqual(decOrig, { action: 'restore', targetHostId: 'orig-admin', targetName: 'Amine' });
});

test('applyAtomicSessionScoreAward prevents double-scoring the same matchId and accumulates identically across matches', () => {
  const first = applyAtomicSessionScoreAward({
    sessionScores: { p0: 0, p1: 0 },
    scoredMatchIds: [],
    matchId: 'pool-match-1',
    deltasByPlayerId: { p0: 3, p1: 1 },
  });
  assert.equal(first.applied, true);
  assert.deepEqual(first.sessionScores, { p0: 3, p1: 1 });
  assert.deepEqual(first.scoredMatchIds, ['pool-match-1']);

  // Duplicate retry of the exact same matchId MUST be ignored
  const dup = applyAtomicSessionScoreAward({
    sessionScores: first.sessionScores,
    scoredMatchIds: first.scoredMatchIds,
    matchId: 'pool-match-1',
    deltasByPlayerId: { p0: 3, p1: 1 },
  });
  assert.equal(dup.applied, false);
  assert.deepEqual(dup.sessionScores, { p0: 3, p1: 1 });

  // Second match accumulates cleanly
  const second = applyAtomicSessionScoreAward({
    sessionScores: dup.sessionScores,
    scoredMatchIds: dup.scoredMatchIds,
    matchId: 'hez2-match-2',
    deltasByPlayerId: { p0: 1, p1: 3 },
  });
  assert.equal(second.applied, true);
  assert.deepEqual(second.sessionScores, { p0: 4, p1: 4 });
});

test('isPlayerOnline & isTurnPlayerOffline detect offline human turn seats accurately', () => {
  const now = 300_000;
  const p0 = makeSlot(0, 'p0', 'Host');
  const p1 = makeSlot(1, 'p1', 'Guest');
  const presence = { p0: now - 2000, p1: now - (PLAYER_OFFLINE_THRESHOLD_MS + 4_000) };

  assert.equal(isPlayerOnline(p0, presence, now), true);
  assert.equal(isPlayerOnline(p1, presence, now), false);
  assert.equal(
    isTurnPlayerOffline({
      turnSeat: 1,
      players: [p0, p1],
      presence,
      nowMs: now,
      isSoloOrAi: false,
    }),
    true,
  );
  assert.equal(
    isTurnPlayerOffline({
      turnSeat: 1,
      players: [p0, p1],
      presence,
      nowMs: now,
      isSoloOrAi: true,
    }),
    false,
  );
});
