import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COOP_GAMES,
  createActiveMatchStake,
  createDefaultWalletState,
  debitMatchEntryForPlayer,
  isCoopGame,
  type CasinoGameKey,
} from './coinsEngine';
import { buildPoolGroupPill } from './poolHudHelpers';
import { parseGearPrefs, sanitizeKitchenChefGender } from '../utils/gearPrefs';

test('COOP_GAMES contains strictly kitchen and onebody only', () => {
  assert.equal(COOP_GAMES.size, 2);
  assert.equal(isCoopGame('kitchen'), true);
  assert.equal(isCoopGame('onebody'), true);

  const competitiveGames: CasinoGameKey[] = [
    'hez2',
    'pool',
    'parcheesi',
    'monopoly',
    'mirage',
    'impostor',
  ];
  for (const game of competitiveGames) {
    assert.equal(
      isCoopGame(game),
      false,
      `Expected ${game} to remain competitive with VIP coin betting`,
    );
  }
  assert.equal(isCoopGame(null), false);
  assert.equal(isCoopGame(undefined), false);
});

test('debitMatchEntryForPlayer refuses to debit coins for co-op games', () => {
  const wallet = createDefaultWalletState();
  const kitchenStake = createActiveMatchStake({
    matchId: 'kitchen-test-1',
    gameKey: 'kitchen',
    entryBet: 250,
    participantIds: ['p1', 'p2'],
  });
  const oneBodyStake = createActiveMatchStake({
    matchId: 'onebody-test-1',
    gameKey: 'onebody',
    entryBet: 250,
    participantIds: ['p1', 'p2'],
  });

  const resKitchen = debitMatchEntryForPlayer(wallet, kitchenStake, 'p1');
  assert.equal(resKitchen.debited, false);
  assert.equal(resKitchen.amount, 0);
  assert.equal(resKitchen.wallet.coins, 1000);

  const resOneBody = debitMatchEntryForPlayer(wallet, oneBodyStake, 'p1');
  assert.equal(resOneBody.debited, false);
  assert.equal(resOneBody.amount, 0);
  assert.equal(resOneBody.wallet.coins, 1000);

  const poolStake = createActiveMatchStake({
    matchId: 'pool-test-1',
    gameKey: 'pool',
    entryBet: 250,
    participantIds: ['p1', 'p2'],
  });
  const resPool = debitMatchEntryForPlayer(wallet, poolStake, 'p1');
  assert.equal(resPool.debited, true);
  assert.equal(resPool.amount, 250);
  assert.equal(resPool.wallet.coins, 750);
});

test('buildPoolGroupPill formats clean localized group pills in FR, EN, and AR', () => {
  assert.equal(buildPoolGroupPill(null, 7, 'fr').label, 'Table ouverte');
  assert.equal(buildPoolGroupPill(null, 7, 'en').label, 'Open Table');
  assert.equal(buildPoolGroupPill(null, 7, 'ar').label, 'طاولة مفتوحة');

  assert.equal(buildPoolGroupPill('solids', 5, 'fr').label, 'Pleines (5)');
  assert.equal(buildPoolGroupPill('stripes', 3, 'en').label, 'Stripes (3)');
  assert.equal(buildPoolGroupPill('solids', 4, 'ar').label, 'كاملة (4)');
  assert.equal(buildPoolGroupPill('stripes', 2, 'ar').label, 'مخططة (2)');

  assert.equal(buildPoolGroupPill('solids', 0, 'fr').label, 'Bille 8 ⚫');
  assert.equal(buildPoolGroupPill('stripes', 0, 'en').label, '8-Ball ⚫');
  assert.equal(buildPoolGroupPill('solids', 0, 'ar').label, 'الكرة 8 ⚫');
  assert.equal(buildPoolGroupPill('solids', 0, 'en').kind, 'eight');
});

test('Kitchen Chef gender sanitization and gearPrefs persistence work cleanly', () => {
  assert.equal(sanitizeKitchenChefGender('boy'), 'boy');
  assert.equal(sanitizeKitchenChefGender('girl'), 'girl');
  assert.equal(sanitizeKitchenChefGender('invalid'), 'boy');
  assert.equal(sanitizeKitchenChefGender(undefined), 'boy');

  const parsedGirl = parseGearPrefs(JSON.stringify({ kitchenChefGender: 'girl' }));
  assert.equal(parsedGirl.kitchenChefGender, 'girl');

  const parsedFallback = parseGearPrefs(JSON.stringify({ kitchenChefGender: 'chef_x' }));
  assert.equal(parsedFallback.kitchenChefGender, 'boy');
});
