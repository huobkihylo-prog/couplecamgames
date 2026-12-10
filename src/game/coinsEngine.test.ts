import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_WALLET_COINS,
  REFILL_AMOUNT,
  REFILL_THRESHOLD,
  STAKE_TIERS,
  canAffordStake,
  canClaimFreeRefill,
  claimFreeRefill,
  clampStakeToAffordable,
  computeMatchPayouts,
  computeOneBodyCoopPayout,
  createActiveMatchStake,
  createDefaultWalletState,
  creditMatchPayoutForPlayer,
  debitMatchEntryForPlayer,
  extractMatchOutcome,
  getMaxAffordableStake,
  parseActiveMatchStake,
  parsePersistedWallet,
  resolveRoomAffordableStake,
  settleActiveMatchStake,
} from './coinsEngine';
import { casinoAudio } from '../utils/casinoAudio';
import { startParchisiMatch } from './parchisiLogic';
import { createInitialMonopolyStateForPlayers } from './monopolyLogic';
import { createInitialMirageState } from './mirageEngine';
import { createInitialPoolState } from './poolRules';
import { createInitialHez2State } from './hez2Rules';
import { createInitialImpostorState } from './impostorEngine';
import { createInitialOneBodyState } from '../games/onebody/oneBodySync';

test('default wallet starts at 1,000 virtual coins with 5 exact stake tiers', () => {
  const wallet = createDefaultWalletState();
  assert.equal(wallet.coins, INITIAL_WALLET_COINS);
  assert.equal(wallet.coins, 1000);
  assert.deepEqual([...STAKE_TIERS], [0, 50, 100, 250, 500]);
  assert.equal(canClaimFreeRefill(wallet.coins), false);
});

test('free emergency refill triggers strictly below 250 coins and adds +500', () => {
  assert.equal(REFILL_THRESHOLD, 250);
  assert.equal(REFILL_AMOUNT, 500);
  assert.equal(canClaimFreeRefill(250), false);
  assert.equal(canClaimFreeRefill(249), true);
  assert.equal(canClaimFreeRefill(0), true);

  const rich = claimFreeRefill({ coins: 250, debitedMatchIds: [], settledMatchIds: [] });
  assert.equal(rich.refilled, false);
  assert.equal(rich.wallet.coins, 250);

  const low = claimFreeRefill({ coins: 200, debitedMatchIds: [], settledMatchIds: [] });
  assert.equal(low.refilled, true);
  assert.equal(low.delta, 500);
  assert.equal(low.wallet.coins, 700);
  assert.equal(canClaimFreeRefill(low.wallet.coins), false);
});

test('stake affordability and room balance clamping work cleanly', () => {
  assert.equal(canAffordStake(0, 0), true);
  assert.equal(canAffordStake(99, 100), false);
  assert.equal(canAffordStake(100, 100), true);
  assert.equal(getMaxAffordableStake(49), 0);
  assert.equal(getMaxAffordableStake(249), 100);
  assert.equal(getMaxAffordableStake(500), 500);
  assert.equal(clampStakeToAffordable(500, 220), 100);
  assert.equal(resolveRoomAffordableStake(250, [1000, 180]), 100);
  assert.equal(resolveRoomAffordableStake(500, [1000, 800, 600]), 500);
});

test('idempotent buy-in debit prevents double deduction on refresh', () => {
  const wallet = createDefaultWalletState();
  const stake = createActiveMatchStake({
    matchId: 'match-hez2-1',
    gameKey: 'hez2',
    entryBet: 250,
    participantIds: ['seat-0', 'seat-1', 'seat-2'],
  });
  assert.equal(stake.potTotal, 750);
  assert.deepEqual(stake.debitedMatchIds, ['match-hez2-1']);

  const first = debitMatchEntryForPlayer(wallet, stake, 'seat-0');
  assert.equal(first.debited, true);
  assert.equal(first.amount, 250);
  assert.equal(first.wallet.coins, 750);

  // Simulating refresh / duplicate snapshot for same matchId
  const second = debitMatchEntryForPlayer(first.wallet, stake, 'seat-0');
  assert.equal(second.debited, false);
  assert.equal(second.amount, 0);
  assert.equal(second.wallet.coins, 750);

  // Non-participating spectator (e.g. Pool seat-2) is never debited
  const spectator = debitMatchEntryForPlayer(wallet, stake, 'seat-3');
  assert.equal(spectator.debited, false);
  assert.equal(spectator.wallet.coins, 1000);
});

test('settlement awards 100% winner-takes-all in 2P and 75%/25% podium split in 3-4P, idempotently', () => {
  // 2P winner-takes-all
  const stake2p = createActiveMatchStake({
    matchId: 'pool-1',
    gameKey: 'pool',
    entryBet: 100,
    participantIds: ['seat-0', 'seat-1'],
  });
  const settled2p = settleActiveMatchStake(stake2p, ['seat-1']);
  assert.equal(settled2p.settledNow, true);
  assert.deepEqual(settled2p.payouts, { 'seat-1': 200 });

  // Duplicate settlement for same matchId is a strict no-op
  const repeat2p = settleActiveMatchStake(settled2p.stake, ['seat-0']);
  assert.equal(repeat2p.settledNow, false);
  assert.deepEqual(repeat2p.payouts, { 'seat-1': 200 });

  // 4P Hez 2 podium split (75% / 25%) summing strictly to potTotal
  const stake4p = createActiveMatchStake({
    matchId: 'hez2-4p-1',
    gameKey: 'hez2',
    entryBet: 100,
    participantIds: ['seat-0', 'seat-1', 'seat-2', 'seat-3'],
  });
  assert.equal(stake4p.potTotal, 400);
  const payouts4p = computeMatchPayouts(stake4p, ['seat-2', 'seat-0', 'seat-1']);
  assert.deepEqual(payouts4p, { 'seat-2': 300, 'seat-0': 100 });
  assert.equal(payouts4p['seat-2'] + payouts4p['seat-0'], stake4p.potTotal);

  // Local player payout credit is strictly idempotent across refresh
  const walletAfterBuyIn = { coins: 900, debitedMatchIds: ['hez2-4p-1'], settledMatchIds: [] };
  const settled4p = settleActiveMatchStake(stake4p, ['seat-2', 'seat-0']);
  const credit1 = creditMatchPayoutForPlayer(walletAfterBuyIn, settled4p.stake, 'seat-0');
  assert.equal(credit1.credited, true);
  assert.equal(credit1.amount, 100);
  assert.equal(credit1.wallet.coins, 1000);

  const credit2 = creditMatchPayoutForPlayer(credit1.wallet, settled4p.stake, 'seat-0');
  assert.equal(credit2.credited, false);
  assert.equal(credit2.wallet.coins, 1000);
});

test('free friendly matches (entryBet === 0) never debit or credit coins', () => {
  const wallet = createDefaultWalletState();
  const freeStake = createActiveMatchStake({
    matchId: 'friendly-1',
    gameKey: 'mirage',
    entryBet: 0,
    participantIds: ['seat-0', 'seat-1'],
  });
  assert.equal(freeStake.potTotal, 0);
  const deb = debitMatchEntryForPlayer(wallet, freeStake, 'seat-0');
  assert.equal(deb.debited, false);
  assert.equal(deb.wallet.coins, 1000);
  const settled = settleActiveMatchStake(freeStake, ['seat-0']);
  assert.deepEqual(settled.payouts, {});
  const cred = creditMatchPayoutForPlayer(deb.wallet, settled.stake, 'seat-0');
  assert.equal(cred.credited, false);
  assert.equal(cred.wallet.coins, 1000);
});

test('persisted wallet and Firestore ActiveMatchStake parsing round-trip cleanly', () => {
  const parsedRawNumber = parsePersistedWallet('650');
  assert.equal(parsedRawNumber.coins, 650);

  const parsedJson = parsePersistedWallet(
    JSON.stringify({ coins: 1250, debitedMatchIds: ['m1'], settledMatchIds: ['m1'] }),
  );
  assert.equal(parsedJson.coins, 1250);
  assert.deepEqual(parsedJson.debitedMatchIds, ['m1']);

  const corrupted = parsePersistedWallet('{not-json');
  assert.equal(corrupted.coins, 1000);

  const parsedStake = parseActiveMatchStake({
    matchId: 'm-99',
    gameKey: 'pool',
    entryBet: 250,
    potTotal: 500,
    participantIds: ['seat-0', 'seat-1'],
    debitedMatchIds: ['m-99'],
    settledMatchIds: [],
  });
  assert.ok(parsedStake);
  assert.equal(parsedStake.potTotal, 500);
});

test('extractMatchOutcome resolves winners across all 5 games uniformly', () => {
  // 1. Parcheesi
  const ps = { ...startParchisiMatch('1v1', 1000, 2), phase: 'GAME_OVER' as const, winner: 'red' as const };
  const psOut = extractMatchOutcome('parcheesi', ps);
  assert.equal(psOut?.isOver, true);
  assert.deepEqual(psOut?.rankedWinnerIds, ['seat-0']);

  // 2. Monopoly
  const ms = {
    ...createInitialMonopolyStateForPlayers(
      [
        { id: 'host', name: 'A', token: 'hat' },
        { id: 'guest', name: 'B', token: 'car' },
      ],
      1000,
    ),
    phase: 'GAME_OVER' as const,
    winner: 'guest' as const,
  };
  const msOut = extractMatchOutcome('monopoly', ms);
  assert.equal(msOut?.isOver, true);
  assert.deepEqual(msOut?.rankedWinnerIds, ['seat-1']);

  // 3. KEDBA : Mirage (game_over + podium ranking)
  const mr = {
    ...createInitialMirageState(
      [
        { seat: 0, name: 'A', color: 'coral', isAi: false },
        { seat: 1, name: 'B', color: 'sage', isAi: true },
        { seat: 2, name: 'C', color: 'sky', isAi: true },
      ],
      1000,
    ),
    phase: 'game_over' as const,
    eliminationOrder: [2, 0],
    winnerSeat: 1 as const,
  };
  const mrOut = extractMatchOutcome('mirage', mr);
  assert.equal(mrOut?.isOver, true);
  assert.deepEqual(mrOut?.rankedWinnerIds, ['seat-1', 'seat-0', 'seat-2']);

  // 4. 8-Ball Pool (only the 2 active seats participate)
  const pl = {
    ...createInitialPoolState(
      [
        { seat: 0, name: 'A', isAi: false },
        { seat: 2, name: 'C', isAi: false },
      ],
      { guideEnabled: true, tableSkin: 'classic', playerSeats: [0, 2], queue: ['1'] },
      1000,
    ),
    phase: 'GAME_OVER' as const,
    winnerSeat: 2 as const,
  };
  const plOut = extractMatchOutcome('pool', pl);
  assert.equal(plOut?.isOver, true);
  assert.deepEqual(plOut?.participantIds, ['seat-0', 'seat-2']);
  assert.deepEqual(plOut?.rankedWinnerIds, ['seat-2']);

  // 5. Hez 2 (podium finishedOrder)
  const hz = {
    ...createInitialHez2State(
      [
        { seat: 0, name: 'A', color: 'coral', isAi: false },
        { seat: 1, name: 'B', color: 'sage', isAi: true },
        { seat: 2, name: 'C', color: 'sky', isAi: true },
      ],
      1000,
    ),
    isRoundOver: true,
    finishedOrder: ['seat-1', 'seat-0', 'seat-2'],
  };
  const hzOut = extractMatchOutcome('hez2', hz);
  assert.equal(hzOut?.isOver, true);
  assert.deepEqual(hzOut?.rankedWinnerIds, ['seat-1', 'seat-0', 'seat-2']);

  // 6. CHKOUN ? : L'Intrus — Crew splits pot evenly with zero coin leakage, Impostor takes 100%
  const impBase = createInitialImpostorState(
    [
      { seat: 0, name: 'A', isAi: false },
      { seat: 1, name: 'B', isAi: false },
      { seat: 2, name: 'C', isAi: false },
      { seat: 3, name: 'D', isAi: false },
    ],
    1000,
  );
  const impCrewWin = {
    ...impBase,
    phase: 'game_over' as const,
    winnerSide: 'crew' as const,
    winnerSeats: [0, 1, 2] as (0 | 1 | 2 | 3)[],
  };
  const impCrewOut = extractMatchOutcome('impostor', impCrewWin);
  assert.equal(impCrewOut?.isOver, true);
  assert.deepEqual(impCrewOut?.rankedWinnerIds, ['seat-0', 'seat-1', 'seat-2']);

  const impStake = createActiveMatchStake({
    matchId: impBase.matchId,
    gameKey: 'impostor',
    entryBet: 100,
    participantIds: ['seat-0', 'seat-1', 'seat-2', 'seat-3'],
  });
  const crewPayouts = computeMatchPayouts(impStake, impCrewOut!.rankedWinnerIds);
  const crewTotal = Object.values(crewPayouts).reduce((a, b) => a + b, 0);
  assert.equal(crewTotal, 400);
  assert.equal(Object.keys(crewPayouts).length, 3);

  const soloPayouts = computeMatchPayouts(impStake, ['seat-3']);
  assert.deepEqual(soloPayouts, { 'seat-3': 400 });
});

test('casinoAudio methods are completely safe in Node/headless environment', () => {
  assert.doesNotThrow(() => {
    casinoAudio.playChipSelect(100);
    casinoAudio.playAnteStack(4);
    casinoAudio.playPotWinCascade(400);
    casinoAudio.playFreeRefillChime();
  });
});

test('onebody co-op VIP coin payouts scale by heist grade (staked & free mode), lose stake on defeat, and guard double-payout', () => {
  // Staked multipliers: S=2.0x, A=1.75x, B=1.5x, C=1.25x
  assert.equal(computeOneBodyCoopPayout(100, 'S', true), 200);
  assert.equal(computeOneBodyCoopPayout(100, 'A', true), 175);
  assert.equal(computeOneBodyCoopPayout(100, 'B', true), 150);
  assert.equal(computeOneBodyCoopPayout(100, 'C', true), 125);
  assert.equal(computeOneBodyCoopPayout(100, 'S', false), 0);

  // Free mode celebratory Diamond Bonus: S=+40, A=+30, B=+20, C=+15
  assert.equal(computeOneBodyCoopPayout(0, 'S', true), 40);
  assert.equal(computeOneBodyCoopPayout(0, 'A', true), 30);
  assert.equal(computeOneBodyCoopPayout(0, 'B', true), 20);
  assert.equal(computeOneBodyCoopPayout(0, 'C', true), 15);
  assert.equal(computeOneBodyCoopPayout(0, 'S', false), 0);

  // Staked 3P Victory extraction & settlement
  const baseOb = createInitialOneBodyState(['seat-0', 'seat-1', 'seat-2'], 10_000);
  const victoryOb = {
    ...baseOb,
    extracted: true,
    matchPhase: 'victory' as const,
    finalTimeLeftSec: 54,
    finalGrade: 'S' as const,
  };
  const outWin = extractMatchOutcome('onebody', victoryOb);
  assert.equal(outWin?.isOver, true);
  assert.equal(outWin?.heistGrade, 'S');
  assert.equal(outWin?.heistTimeLeftSec, 54);
  assert.deepEqual(outWin?.rankedWinnerIds, ['seat-0', 'seat-1', 'seat-2']);

  const staked = createActiveMatchStake({
    matchId: victoryOb.matchId,
    gameKey: 'onebody',
    entryBet: 100,
    participantIds: ['seat-0', 'seat-1', 'seat-2'],
  });
  const settledWin = settleActiveMatchStake(staked, outWin!.rankedWinnerIds, {
    heistGrade: outWin!.heistGrade,
  });
  assert.equal(settledWin.settledNow, true);
  assert.deepEqual(settledWin.payouts, { 'seat-0': 200, 'seat-1': 200, 'seat-2': 200 });

  // Co-op games (onebody) never debit VIP coin buy-ins; double credit guard still protects same matchId
  const afterBuyIn = debitMatchEntryForPlayer(createDefaultWalletState(), staked, 'seat-0');
  assert.equal(afterBuyIn.debited, false);
  assert.equal(afterBuyIn.wallet.coins, 1000);
  const firstCredit = creditMatchPayoutForPlayer(afterBuyIn.wallet, settledWin.stake, 'seat-0');
  assert.equal(firstCredit.credited, true);
  assert.equal(firstCredit.amount, 200);
  assert.equal(firstCredit.wallet.coins, 1200);
  const secondCredit = creditMatchPayoutForPlayer(firstCredit.wallet, settledWin.stake, 'seat-0');
  assert.equal(secondCredit.credited, false);
  assert.equal(secondCredit.wallet.coins, 1200);

  // Free Mode Victory grants +30 for Grade A to all teammates
  const freeStake = createActiveMatchStake({
    matchId: 'onebody-free-1',
    gameKey: 'onebody',
    entryBet: 0,
    participantIds: ['seat-0', 'seat-1'],
  });
  const settledFree = settleActiveMatchStake(freeStake, ['seat-0', 'seat-1'], {
    heistGrade: 'A',
  });
  assert.deepEqual(settledFree.payouts, { 'seat-0': 30, 'seat-1': 30 });

  // Defeat grants 0 payout
  const defeatOb = {
    ...baseOb,
    matchId: 'onebody-defeat-1',
    matchPhase: 'defeat' as const,
    finalTimeLeftSec: 0,
    finalGrade: null,
  };
  const outLoss = extractMatchOutcome('onebody', defeatOb);
  assert.equal(outLoss?.isOver, true);
  assert.deepEqual(outLoss?.rankedWinnerIds, []);
  const lossStake = createActiveMatchStake({
    matchId: defeatOb.matchId,
    gameKey: 'onebody',
    entryBet: 100,
    participantIds: ['seat-0', 'seat-1', 'seat-2'],
  });
  const settledLoss = settleActiveMatchStake(lossStake, outLoss!.rankedWinnerIds, {
    heistGrade: outLoss!.heistGrade,
  });
  assert.deepEqual(settledLoss.payouts, {});

  // parseActiveMatchStake supports 'onebody'
  const parsed = parseActiveMatchStake(settledWin.stake);
  assert.ok(parsed);
  assert.equal(parsed.gameKey, 'onebody');
  assert.deepEqual(parsed.payouts, { 'seat-0': 200, 'seat-1': 200, 'seat-2': 200 });
});

