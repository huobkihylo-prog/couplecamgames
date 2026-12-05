import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialHez2State, playHez2Card, chooseHez2Suit } from '../../game/hez2Rules';
import type { Hez2State } from '../../game/hez2Types';
import {
  canTapHez2HandCard,
  computeHandOverflowState,
  getHez2WishSuitShortLabel,
  isHez2WishSuitActive,
  shouldShowHez2PotPill,
} from './hez2TableLayout';

function makeBaseState(): Hez2State {
  return createInitialHez2State(
    [
      { seat: 0, name: 'Amine', color: 'coral', isAi: false },
      { seat: 1, name: 'Nadia', color: 'sage', isAi: true },
    ],
    42_000,
  );
}

test('isHez2WishSuitActive is false on normal turns and true only after a Wish suit is selected', () => {
  const base = makeBaseState();
  // Normal initial starter card (never 11) -> wish suit NOT active
  assert.equal(isHez2WishSuitActive(base), false);

  // Inject an 11 card into player 0 hand and play it -> awaiting suit choice -> still false
  const withWishCard: Hez2State = {
    ...base,
    hands: {
      ...base.hands,
      'seat-0': [{ id: 'dheb-11', suit: 'dheb', rank: 11 }, ...base.hands['seat-0']],
    },
  };
  const awaiting = playHez2Card(withWishCard, 'seat-0', 'dheb-11', 42_100);
  assert.equal(awaiting.awaitingSuitPlayerId, 'seat-0');
  assert.equal(isHez2WishSuitActive(awaiting), false);

  // Choose 'sif' -> wish suit IS active!
  const wished = chooseHez2Suit(awaiting, 'seat-0', 'sif', 42_200);
  assert.equal(wished.awaitingSuitPlayerId, null);
  assert.equal(wished.activeSuit, 'sif');
  assert.equal(isHez2WishSuitActive(wished), true);

  // Even if player wished the SAME suit as the 11 card ('dheb'), top card is 11 -> still active
  const wishedSame = chooseHez2Suit(awaiting, 'seat-0', 'dheb', 42_200);
  assert.equal(isHez2WishSuitActive(wishedSame), true);

  // Once next player plays a normal card of the wished suit -> wish badge hides again
  const withFollowCard: Hez2State = {
    ...wished,
    hands: {
      ...wished.hands,
      'seat-1': [{ id: 'sif-4', suit: 'sif', rank: 4 }, ...wished.hands['seat-1']],
    },
  };
  const afterFollow = playHez2Card(withFollowCard, 'seat-1', 'sif-4', 42_300);
  assert.equal(isHez2WishSuitActive(afterFollow), false);
});

test('shouldShowHez2PotPill hides pot on Free matches and shows on staked matches', () => {
  assert.equal(shouldShowHez2PotPill({ isStaked: false, potTotal: 0 }), false);
  assert.equal(shouldShowHez2PotPill({ isStaked: false, potTotal: 200 }), false);
  assert.equal(shouldShowHez2PotPill({ isStaked: true, potTotal: 0 }), false);
  assert.equal(shouldShowHez2PotPill({ isStaked: true, potTotal: 400 }), true);
});

test('canTapHez2HandCard blocks accidental card plays while floating Wish Picker is open', () => {
  assert.equal(canTapHez2HandCard({ isMyTurn: true, isAwaitingMySuit: false }), true);
  assert.equal(canTapHez2HandCard({ isMyTurn: false, isAwaitingMySuit: false }), false);
  assert.equal(canTapHez2HandCard({ isMyTurn: true, isAwaitingMySuit: true }), false);
  assert.equal(canTapHez2HandCard({ isMyTurn: false, isAwaitingMySuit: true }), false);
});

test('getHez2WishSuitShortLabel returns exact pure single-line suit names in FR, EN, and AR', () => {
  assert.equal(getHez2WishSuitShortLabel('dheb', 'en'), 'Dheb');
  assert.equal(getHez2WishSuitShortLabel('zrawet', 'en'), 'Hrawa');
  assert.equal(getHez2WishSuitShortLabel('sif', 'en'), 'Syoufa');
  assert.equal(getHez2WishSuitShortLabel('kbas', 'en'), 'Koubass');

  assert.equal(getHez2WishSuitShortLabel('dheb', 'fr'), 'Dheb');
  assert.equal(getHez2WishSuitShortLabel('zrawet', 'fr'), 'Hrawa');
  assert.equal(getHez2WishSuitShortLabel('sif', 'fr'), 'Syoufa');
  assert.equal(getHez2WishSuitShortLabel('kbas', 'fr'), 'Koubass');

  assert.equal(getHez2WishSuitShortLabel('dheb', 'ar'), 'الذهب');
  assert.equal(getHez2WishSuitShortLabel('zrawet', 'ar'), 'الهراوة');
  assert.equal(getHez2WishSuitShortLabel('sif', 'ar'), 'السيوف');
  assert.equal(getHez2WishSuitShortLabel('kbas', 'ar'), 'الكباس');
});

test('computeHandOverflowState detects centered non-overflow vs left/mid/right scroll states cleanly', () => {
  assert.deepEqual(
    computeHandOverflowState({ scrollWidth: 300, clientWidth: 360, scrollLeft: 0 }),
    { isOverflowing: false, canScrollLeft: false, canScrollRight: false },
  );
  assert.deepEqual(
    computeHandOverflowState({ scrollWidth: 361, clientWidth: 360, scrollLeft: 0 }),
    { isOverflowing: false, canScrollLeft: false, canScrollRight: false },
  );
  assert.deepEqual(
    computeHandOverflowState({ scrollWidth: 640, clientWidth: 360, scrollLeft: 0 }),
    { isOverflowing: true, canScrollLeft: false, canScrollRight: true },
  );
  assert.deepEqual(
    computeHandOverflowState({ scrollWidth: 640, clientWidth: 360, scrollLeft: 140 }),
    { isOverflowing: true, canScrollLeft: true, canScrollRight: true },
  );
  assert.deepEqual(
    computeHandOverflowState({ scrollWidth: 640, clientWidth: 360, scrollLeft: 280 }),
    { isOverflowing: true, canScrollLeft: true, canScrollRight: false },
  );
});
