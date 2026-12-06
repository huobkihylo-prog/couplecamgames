import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLeaderboardRows,
  calculateWinRate,
  createEmptyScoreboardStore,
  getTopThreePodium,
  parseScoreboardStore,
  POINTS_PER_PLAY,
  POINTS_PER_WIN,
  recordMatchScoreboardResult,
} from './scoreboard';

test('recordMatchScoreboardResult awards points cleanly and stays idempotent per matchId', () => {
  let store = createEmptyScoreboardStore();
  const participants = [
    { id: 'seat-0', seat: 0, name: 'Amira' },
    { id: 'seat-1', seat: 1, name: 'Youssef' },
  ];

  const first = recordMatchScoreboardResult(store, {
    matchId: 'match-1',
    gameKey: 'hez2',
    participants,
    winnerIds: ['seat-0'],
  });
  assert.equal(first.recorded, true);
  store = first.store;

  const duplicate = recordMatchScoreboardResult(store, {
    matchId: 'match-1',
    gameKey: 'hez2',
    participants,
    winnerIds: ['seat-0'],
  });
  assert.equal(duplicate.recorded, false);

  const rows = buildLeaderboardRows(store, 'overall');
  assert.equal(rows.length, 2);
  assert.equal(rows[0].id, 'seat-0');
  assert.equal(rows[0].wins, 1);
  assert.equal(rows[0].played, 1);
  assert.equal(rows[0].points, POINTS_PER_WIN + POINTS_PER_PLAY);
  assert.equal(rows[0].winRate, 100);

  assert.equal(rows[1].id, 'seat-1');
  assert.equal(rows[1].wins, 0);
  assert.equal(rows[1].played, 1);
  assert.equal(rows[1].points, POINTS_PER_PLAY);
  assert.equal(rows[1].winRate, 0);
});

test('buildLeaderboardRows aggregates across all 5 games, sorts by points then wins then winRate', () => {
  let store = createEmptyScoreboardStore();
  const players = [
    { id: 'seat-0', seat: 0, name: 'Sami' },
    { id: 'seat-1', seat: 1, name: 'Lina' },
    { id: 'seat-2', seat: 2, name: 'Omar' },
  ];

  store = recordMatchScoreboardResult(store, {
    matchId: 'm-pool-1',
    gameKey: 'pool',
    participants: players,
    winnerIds: ['seat-1'],
  }).store;

  store = recordMatchScoreboardResult(store, {
    matchId: 'm-hez2-1',
    gameKey: 'hez2',
    participants: players,
    winnerIds: ['seat-1'],
  }).store;

  store = recordMatchScoreboardResult(store, {
    matchId: 'm-parchisi-1',
    gameKey: 'parcheesi',
    participants: players,
    winnerIds: ['seat-2'],
  }).store;

  const overall = buildLeaderboardRows(store, 'overall');
  assert.equal(overall[0].id, 'seat-1');
  assert.equal(overall[1].id, 'seat-2');
  assert.equal(overall[2].id, 'seat-0');
  assert.equal(overall[0].wins, 2);
  assert.equal(overall[0].played, 3);
  assert.equal(overall[0].winRate, calculateWinRate(2, 3));

  const poolOnly = buildLeaderboardRows(store, 'pool');
  assert.equal(poolOnly[0].id, 'seat-1');
  assert.equal(poolOnly[0].wins, 1);
  assert.equal(poolOnly[1].wins, 0);

  const podium = getTopThreePodium(overall);
  assert.equal(podium.first?.id, 'seat-1');
  assert.equal(podium.second?.id, 'seat-2');
  assert.equal(podium.third?.id, 'seat-0');
});

test('parseScoreboardStore recovers safely from malformed JSON and builds empty podium before matches', () => {
  const recovered = parseScoreboardStore('{broken-json');
  assert.deepEqual(recovered.recordedMatchIds, []);
  const rows = buildLeaderboardRows(recovered, 'overall', [
    { id: 'seat-0', seat: 0, name: 'Host', coins: 1000 },
  ]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].points, 0);
  const podium = getTopThreePodium(rows);
  assert.equal(podium.first, null);
});

test('onebody co-op scoreboard records team victories, defeats, bestGrade, and bestTimeLeftSec idempotently', () => {
  let store = createEmptyScoreboardStore();
  const team = [
    { id: 'seat-0', seat: 0, name: 'Amine' },
    { id: 'seat-1', seat: 1, name: 'Sara' },
    { id: 'seat-2', seat: 2, name: 'Yassine' },
  ];

  // Match 1: Grade B victory with 22s remaining -> all 3 teammates win
  const win1 = recordMatchScoreboardResult(store, {
    matchId: 'onebody-1',
    gameKey: 'onebody',
    participants: team,
    winnerIds: ['seat-0', 'seat-1', 'seat-2'],
    heistMeta: { grade: 'B', timeLeftSec: 22 },
  });
  assert.equal(win1.recorded, true);
  store = win1.store;

  // Duplicate matchId is ignored
  const dup = recordMatchScoreboardResult(store, {
    matchId: 'onebody-1',
    gameKey: 'onebody',
    participants: team,
    winnerIds: ['seat-0', 'seat-1', 'seat-2'],
    heistMeta: { grade: 'S', timeLeftSec: 90 },
  });
  assert.equal(dup.recorded, false);

  // Match 2: Defeat -> played increments, wins & bestGrade/bestTime remain intact
  const loss1 = recordMatchScoreboardResult(store, {
    matchId: 'onebody-2',
    gameKey: 'onebody',
    participants: team,
    winnerIds: [],
    heistMeta: { grade: null, timeLeftSec: 0 },
  });
  assert.equal(loss1.recorded, true);
  store = loss1.store;

  // Match 3: Grade S victory with 54s remaining -> upgrades bestGrade to S & bestTimeLeftSec to 54
  const win2 = recordMatchScoreboardResult(store, {
    matchId: 'onebody-3',
    gameKey: 'onebody',
    participants: team,
    winnerIds: ['seat-0', 'seat-1', 'seat-2'],
    heistMeta: { grade: 'S', timeLeftSec: 54 },
  });
  assert.equal(win2.recorded, true);
  store = win2.store;

  const oneBodyRows = buildLeaderboardRows(store, 'onebody');
  assert.equal(oneBodyRows.length, 3);
  for (const row of oneBodyRows) {
    assert.equal(row.wins, 2);
    assert.equal(row.played, 3);
    assert.equal(row.bestGrade, 'S');
    assert.equal(row.bestTimeLeftSec, 54);
  }

  // Round-trip persistence preserves bestGrade & bestTimeLeftSec
  const reloaded = parseScoreboardStore(JSON.stringify(store));
  const reloadedRows = buildLeaderboardRows(reloaded, 'onebody');
  assert.equal(reloadedRows[0].bestGrade, 'S');
  assert.equal(reloadedRows[0].bestTimeLeftSec, 54);
});

