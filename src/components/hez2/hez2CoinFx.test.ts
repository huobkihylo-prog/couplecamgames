import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createActiveMatchStake, settleActiveMatchStake } from '../../game/coinsEngine';
import {
  buildAnteCoinFlights,
  buildVictorySparkles,
  buildWinnerCoinShower,
  resolveHez2PotSummary,
  resolveSeatAnchorForPlayer,
} from './hez2CoinFx';

describe('Hez 2 Coin Stake Resolver & FX Builders', () => {
  it('safely handles null, free, and non-hez2 stakes with zero NaN', () => {
    const none = resolveHez2PotSummary(null, 'm1', ['seat-0', 'seat-1'], [], false);
    assert.equal(none.isStaked, false);
    assert.equal(none.entryBet, 0);
    assert.equal(none.potTotal, 0);
    assert.deepEqual(none.payoutsByPlayerId, {});

    const wrongGame = createActiveMatchStake({
      matchId: 'p1',
      gameKey: 'pool',
      entryBet: 100,
      participantIds: ['seat-0', 'seat-1'],
    });
    const ignored = resolveHez2PotSummary(wrongGame, 'm1', ['seat-0', 'seat-1'], [], false);
    assert.equal(ignored.isStaked, false);
    assert.equal(ignored.potTotal, 0);

    const free = createActiveMatchStake({
      matchId: 'h-free',
      gameKey: 'hez2',
      entryBet: 0,
      participantIds: ['seat-0', 'seat-1'],
    });
    const freeRes = resolveHez2PotSummary(free, 'h-free', ['seat-0', 'seat-1'], ['seat-0', 'seat-1'], true);
    assert.equal(freeRes.isStaked, false);
    assert.equal(freeRes.potTotal, 0);
  });

  it('computes exact 2P and 4P pot totals and instant podium payouts without NaN', () => {
    const stake4p = createActiveMatchStake({
      matchId: 'hez2-4p',
      gameKey: 'hez2',
      entryBet: 100,
      participantIds: ['seat-0', 'seat-1', 'seat-2', 'seat-3'],
    });
    // Mid-match before round over
    const live = resolveHez2PotSummary(
      stake4p,
      'hez2-4p',
      ['seat-0', 'seat-1', 'seat-2', 'seat-3'],
      [],
      false,
    );
    assert.equal(live.isStaked, true);
    assert.equal(live.entryBet, 100);
    assert.equal(live.potTotal, 400);
    assert.deepEqual(live.payoutsByPlayerId, {});

    // Round over before Firestore settlement arrives -> deterministic preview matches settlement
    const instantEnd = resolveHez2PotSummary(
      stake4p,
      'hez2-4p',
      ['seat-0', 'seat-1', 'seat-2', 'seat-3'],
      ['seat-2', 'seat-0', 'seat-1', 'seat-3'],
      true,
    );
    assert.equal(instantEnd.isSettled, true);
    assert.deepEqual(instantEnd.payoutsByPlayerId, { 'seat-2': 300, 'seat-0': 100 });

    // After authoritative settlement
    const settled = settleActiveMatchStake(stake4p, ['seat-2', 'seat-0', 'seat-1', 'seat-3']);
    const afterSettle = resolveHez2PotSummary(
      settled.stake,
      'hez2-4p',
      ['seat-0', 'seat-1', 'seat-2', 'seat-3'],
      ['seat-2', 'seat-0', 'seat-1', 'seat-3'],
      true,
    );
    assert.deepEqual(afterSettle.payoutsByPlayerId, { 'seat-2': 300, 'seat-0': 100 });

    // Corrupted potTotal falls back cleanly to entryBet * participantCount
    const corruptedPot = { ...stake4p, potTotal: Number.NaN };
    const recovered = resolveHez2PotSummary(
      corruptedPot,
      'hez2-4p',
      ['seat-0', 'seat-1', 'seat-2', 'seat-3'],
      [],
      false,
    );
    assert.equal(recovered.potTotal, 400);
  });

  it('builds 3 ante-in coins per player and 18–24 winner shower coins deterministically', () => {
    const seats4 = [
      { playerId: 'seat-0', anchor: 'bottom' as const },
      { playerId: 'seat-1', anchor: 'left' as const },
      { playerId: 'seat-2', anchor: 'top' as const },
      { playerId: 'seat-3', anchor: 'right' as const },
    ];
    const anteFlights = buildAnteCoinFlights(seats4);
    assert.equal(anteFlights.length, 12);
    for (const f of anteFlights) {
      assert.ok(Number.isFinite(f.startX));
      assert.ok(Number.isFinite(f.startY));
      assert.ok(f.delayMs >= 0);
    }

    const shower = buildWinnerCoinShower('bottom', 20);
    assert.equal(shower.length, 20);
    // Clamping checks
    assert.equal(buildWinnerCoinShower('top', 5).length, 18);
    assert.equal(buildWinnerCoinShower('top', 40).length, 24);

    const sparkles = buildVictorySparkles(16);
    assert.equal(sparkles.length, 16);
  });

  it('maps 2P, 3P, and 4P player IDs to accurate seat anchors', () => {
    assert.equal(resolveSeatAnchorForPlayer('seat-0', 'seat-0', ['seat-1']), 'bottom');
    assert.equal(resolveSeatAnchorForPlayer('seat-1', 'seat-0', ['seat-1']), 'top');
    assert.equal(resolveSeatAnchorForPlayer('seat-1', 'seat-0', ['seat-1', 'seat-2']), 'top-left');
    assert.equal(resolveSeatAnchorForPlayer('seat-2', 'seat-0', ['seat-1', 'seat-2']), 'top-right');
    assert.equal(
      resolveSeatAnchorForPlayer('seat-1', 'seat-0', ['seat-1', 'seat-2', 'seat-3']),
      'left',
    );
    assert.equal(
      resolveSeatAnchorForPlayer('seat-2', 'seat-0', ['seat-1', 'seat-2', 'seat-3']),
      'top',
    );
    assert.equal(
      resolveSeatAnchorForPlayer('seat-3', 'seat-0', ['seat-1', 'seat-2', 'seat-3']),
      'right',
    );
  });

  it('exposes upgraded hez2Audio stake/wish/penalty/coin-win SFX safely in Node', async () => {
    const { hez2Audio } = await import('../../utils/hez2Audio');
    const { getLocalizedHez2CartaSuitLabel, TRANSLATIONS } = await import('../../i18n/i18n');

    for (const muted of [true, false]) {
      hez2Audio.muted = muted;
      assert.doesNotThrow(() => {
        hez2Audio.playStakeAnte(4);
        hez2Audio.playWishOpen();
        hez2Audio.playWishSelect();
        hez2Audio.playPenaltyStack(4);
        hez2Audio.playCoinWinCascade();
      });
    }
    hez2Audio.muted = false;

    assert.equal(getLocalizedHez2CartaSuitLabel('dheb', 'en'), 'Dheb • Coins');
    assert.equal(getLocalizedHez2CartaSuitLabel('zrawet', 'en'), 'Hrawa • Clubs');
    assert.equal(getLocalizedHez2CartaSuitLabel('sif', 'en'), 'Syoufa • Swords');
    assert.equal(getLocalizedHez2CartaSuitLabel('kbas', 'en'), 'Koubass • Cups');

    assert.equal(getLocalizedHez2CartaSuitLabel('dheb', 'fr'), 'Dheb • Or');
    assert.equal(getLocalizedHez2CartaSuitLabel('zrawet', 'fr'), 'Hrawa • Bâtons');
    assert.equal(getLocalizedHez2CartaSuitLabel('sif', 'fr'), 'Syoufa • Épées');
    assert.equal(getLocalizedHez2CartaSuitLabel('kbas', 'fr'), 'Koubass • Coupes');

    assert.equal(getLocalizedHez2CartaSuitLabel('dheb', 'ar'), 'الذهب');
    assert.equal(getLocalizedHez2CartaSuitLabel('zrawet', 'ar'), 'الهراوة');
    assert.equal(getLocalizedHez2CartaSuitLabel('sif', 'ar'), 'السيوف');
    assert.equal(getLocalizedHez2CartaSuitLabel('kbas', 'ar'), 'الكباس');

    assert.equal(TRANSLATIONS.en.hez2TablePotLabel, 'Pot');
    assert.equal(TRANSLATIONS.fr.hez2TablePotLabel, 'Cagnotte');
    assert.equal(TRANSLATIONS.ar.hez2TablePotLabel, 'المجموع');
  });
});
