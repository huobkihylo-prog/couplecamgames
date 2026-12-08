import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KITCHEN_FREE_MODE_BONUS,
  KITCHEN_STAR_MULTIPLIERS,
  computeKitchenCoopPayout,
  createActiveMatchStake,
  createDefaultWalletState,
  creditMatchPayoutForPlayer,
  debitMatchEntryForPlayer,
  getKitchenPaidStorageKey,
  parseActiveMatchStake,
  settleActiveMatchStake,
} from '../../game/coinsEngine';
import {
  SCOREBOARD_GAMES,
  buildLeaderboardRows,
  createEmptyScoreboardStore,
  parseScoreboardStore,
  recordMatchScoreboardResult,
} from '../../game/scoreboard';
import { TRANSLATIONS } from '../../i18n/i18n';

test('kitchen VIP coin payouts scale by star rating in Staked and Free Modes', () => {
  assert.equal(KITCHEN_STAR_MULTIPLIERS[1], 1.15);
  assert.equal(KITCHEN_STAR_MULTIPLIERS[2], 1.5);
  assert.equal(KITCHEN_STAR_MULTIPLIERS[3], 2.0);
  assert.equal(KITCHEN_FREE_MODE_BONUS[1], 15);
  assert.equal(KITCHEN_FREE_MODE_BONUS[2], 30);
  assert.equal(KITCHEN_FREE_MODE_BONUS[3], 45);

  // Staked 100 coins
  assert.equal(computeKitchenCoopPayout(100, 0), 0);
  assert.equal(computeKitchenCoopPayout(100, 1), 115);
  assert.equal(computeKitchenCoopPayout(100, 2), 150);
  assert.equal(computeKitchenCoopPayout(100, 3), 200);

  // Staked 50 coins (rounded integer)
  assert.equal(computeKitchenCoopPayout(50, 1), 58);
  assert.equal(computeKitchenCoopPayout(50, 2), 75);
  assert.equal(computeKitchenCoopPayout(50, 3), 100);

  // Free Mode (entryBet === 0)
  assert.equal(computeKitchenCoopPayout(0, 0), 0);
  assert.equal(computeKitchenCoopPayout(0, 1), 15);
  assert.equal(computeKitchenCoopPayout(0, 2), 30);
  assert.equal(computeKitchenCoopPayout(0, 3), 45);
});

test('kitchen co-op activeStake settles for all seated chefs and guards double payout per matchId', () => {
  assert.equal(getKitchenPaidStorageKey('kitchen-42'), 'titrit_kitchen_paid_kitchen-42');

  const stake = createActiveMatchStake({
    matchId: 'kitchen-staked-1',
    gameKey: 'kitchen',
    entryBet: 100,
    participantIds: ['seat-0', 'seat-1', 'seat-2'],
  });
  assert.equal(stake.potTotal, 300);

  let wallet0 = createDefaultWalletState();
  const debited = debitMatchEntryForPlayer(wallet0, stake, 'seat-0');
  assert.equal(debited.debited, true);
  assert.equal(debited.wallet.coins, 900);
  wallet0 = debited.wallet;

  // Duplicate debit is ignored
  const debitedAgain = debitMatchEntryForPlayer(wallet0, stake, 'seat-0');
  assert.equal(debitedAgain.debited, false);
  assert.equal(debitedAgain.wallet.coins, 900);

  // Settle 2★ shift -> each chef receives 150 coins
  const settled = settleActiveMatchStake(stake, ['seat-0', 'seat-1', 'seat-2'], {
    kitchenStars: 2,
  });
  assert.equal(settled.settledNow, true);
  assert.deepEqual(settled.payouts, {
    'seat-0': 150,
    'seat-1': 150,
    'seat-2': 150,
  });

  // Duplicate settlement returns settledNow: false
  const settledAgain = settleActiveMatchStake(settled.stake, ['seat-0', 'seat-1', 'seat-2'], {
    kitchenStars: 3,
  });
  assert.equal(settledAgain.settledNow, false);
  assert.equal(settledAgain.payouts['seat-0'], 150);

  // Credit player 0 once
  const credited = creditMatchPayoutForPlayer(wallet0, settled.stake, 'seat-0');
  assert.equal(credited.credited, true);
  assert.equal(credited.amount, 150);
  assert.equal(credited.wallet.coins, 1050);

  // Duplicate credit for same matchId is strictly blocked
  const creditedAgain = creditMatchPayoutForPlayer(credited.wallet, settled.stake, 'seat-0');
  assert.equal(creditedAgain.credited, false);
  assert.equal(creditedAgain.amount, 0);
  assert.equal(creditedAgain.wallet.coins, 1050);

  // Free Mode 3★ shift awards +45 coins to every seated chef
  const freeStake = createActiveMatchStake({
    matchId: 'kitchen-free-1',
    gameKey: 'kitchen',
    entryBet: 0,
    participantIds: ['seat-0', 'seat-1'],
  });
  const settledFree = settleActiveMatchStake(freeStake, ['seat-0', 'seat-1'], {
    kitchenStars: 3,
  });
  assert.deepEqual(settledFree.payouts, { 'seat-0': 45, 'seat-1': 45 });

  // 0★ defeat pays 0 (stake lost)
  const failStake = createActiveMatchStake({
    matchId: 'kitchen-fail-1',
    gameKey: 'kitchen',
    entryBet: 250,
    participantIds: ['seat-0'],
  });
  const settledFail = settleActiveMatchStake(failStake, [], { kitchenStars: 0 });
  assert.deepEqual(settledFail.payouts, {});

  // parseActiveMatchStake accepts 'kitchen'
  const parsed = parseActiveMatchStake(settled.stake);
  assert.ok(parsed);
  assert.equal(parsed.gameKey, 'kitchen');
  assert.equal(parsed.payouts?.['seat-1'], 150);
});

test('scoreboard supports kitchen as 8th game with idempotent co-op recording, bestStars, bestScore, and totalDishesServed', () => {
  assert.ok(SCOREBOARD_GAMES.includes('kitchen'));
  assert.equal(SCOREBOARD_GAMES.length, 8);

  const squad = [
    { id: 'seat-0', seat: 0, name: 'Amine' },
    { id: 'seat-1', seat: 1, name: 'Salma' },
  ];

  let store = createEmptyScoreboardStore();

  // Shift 1: 2★ win (420 pts, 4 dishes)
  const r1 = recordMatchScoreboardResult(store, {
    matchId: 'kitchen-shift-1',
    gameKey: 'kitchen',
    participants: squad,
    winnerIds: ['seat-0', 'seat-1'],
    kitchenMeta: { stars: 2, score: 420, dishesServed: 4 },
  });
  assert.equal(r1.recorded, true);
  store = r1.store;

  // Duplicate matchId must be ignored
  const r1Dup = recordMatchScoreboardResult(store, {
    matchId: 'kitchen-shift-1',
    gameKey: 'kitchen',
    participants: squad,
    winnerIds: ['seat-0', 'seat-1'],
    kitchenMeta: { stars: 3, score: 999, dishesServed: 99 },
  });
  assert.equal(r1Dup.recorded, false);

  // Shift 2: 0★ loss (140 pts, 1 dish) -> played increments, wins unchanged, dishes accumulate
  const r2 = recordMatchScoreboardResult(store, {
    matchId: 'kitchen-shift-2',
    gameKey: 'kitchen',
    participants: squad,
    winnerIds: [],
    kitchenMeta: { stars: 0, score: 140, dishesServed: 1 },
  });
  assert.equal(r2.recorded, true);
  store = r2.store;

  // Shift 3: 3★ win (680 pts, 6 dishes) -> bestStars=3, bestScore=680, totalDishesServed=11
  const r3 = recordMatchScoreboardResult(store, {
    matchId: 'kitchen-shift-3',
    gameKey: 'kitchen',
    participants: squad,
    winnerIds: ['seat-0', 'seat-1'],
    kitchenMeta: { stars: 3, score: 680, dishesServed: 6 },
  });
  assert.equal(r3.recorded, true);
  store = r3.store;

  const rows = buildLeaderboardRows(store, 'kitchen');
  assert.equal(rows.length, 2);
  for (const row of rows) {
    assert.equal(row.wins, 2);
    assert.equal(row.played, 3);
    assert.equal(row.bestStars, 3);
    assert.equal(row.bestScore, 680);
    assert.equal(row.totalDishesServed, 11);
  }

  // Persistence round-trip preserves all kitchen metadata
  const reloaded = parseScoreboardStore(JSON.stringify(store));
  const reloadedRows = buildLeaderboardRows(reloaded, 'kitchen');
  assert.equal(reloadedRows[0].bestStars, 3);
  assert.equal(reloadedRows[0].bestScore, 680);
  assert.equal(reloadedRows[0].totalDishesServed, 11);
});

test('Step 5 kitchen i18n keys are pure single-language in FR, EN, and AR', () => {
  const keys = [
    'kitchenPreMatchTitle',
    'kitchenPreMatchSub',
    'kitchenStakePayoutPreview',
    'kitchenFreeTipPreview',
    'kitchenCoinRewardLabel',
    'kitchenCoinLostStakeLabel',
    'kitchenJoystickAria',
    'kitchenScoreboardBestScore',
    'kitchenScoreboardDishes',
    'kitchenEndSubtitleFailPrefix',
    'kitchenEndSubtitleFailSuffix',
    'kitchenWebglRecovering',
  ] as const;

  for (const lang of ['fr', 'en', 'ar'] as const) {
    const dict = TRANSLATIONS[lang];
    for (const k of keys) {
      const val = dict[k];
      assert.equal(typeof val, 'string');
      assert.ok(val.trim().length > 0, `${lang}.${k} should be non-empty`);
      assert.ok(!val.includes(' / '), `${lang}.${k} should not contain bilingual slash`);
    }
  }
});
