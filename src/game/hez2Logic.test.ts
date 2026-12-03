import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  chooseHez2Suit,
  computeAiHez2Action,
  createInitialHez2State,
  createMoroccanCartaDeck,
  drawHez2Cards,
  getPlayableCardIds,
  isHez2CardPlayable,
  isHez2SpecialRank,
  playHez2Card,
} from './hez2Rules';
import { HEZ2_RANKS, HEZ2_SUITS, type Hez2Card, type Hez2State } from './hez2Types';
import {
  CARTA_SPRITE_URL,
  CARTA_SUIT_ROW,
  getCartaAceCropSprite,
  getCartaCardSprite,
} from './hez2Sprite';
import { hez2Audio } from '../utils/hez2Audio';
import {
  formatHez2ActionToast,
  getLocalizedHez2PlaceBadge,
  getLocalizedHez2SuitName,
  TRANSLATIONS,
} from '../i18n/i18n';

const TWO_PLAYERS = [
  { seat: 0 as const, name: 'Amine', color: 'coral' as const, isAi: false },
  { seat: 1 as const, name: 'Camille AI', color: 'sage' as const, isAi: true },
];

const FOUR_PLAYERS = [
  { seat: 0 as const, name: 'Amine', color: 'coral' as const, isAi: false },
  { seat: 1 as const, name: 'Camille AI', color: 'sage' as const, isAi: true },
  { seat: 2 as const, name: 'Leo AI', color: 'sky' as const, isAi: true },
  { seat: 3 as const, name: 'Nora AI', color: 'gold' as const, isAi: true },
];

function card(suit: Hez2Card['suit'], rank: Hez2Card['rank']): Hez2Card {
  return { id: `${suit}-${rank}`, suit, rank };
}

function makeCustomState(overrides: Partial<Hez2State> = {}): Hez2State {
  const base = createInitialHez2State(FOUR_PLAYERS, 42, 1000);
  return {
    ...base,
    deck: [
      card('dheb', 1),
      card('kbas', 3),
      card('sif', 4),
      card('zrawet', 5),
      card('dheb', 10),
      card('kbas', 12),
      card('sif', 1),
      card('zrawet', 3),
      card('dheb', 4),
      card('kbas', 5),
    ],
    discardPile: [card('dheb', 5)],
    activeSuit: 'dheb',
    pendingDrawCount: 0,
    pendingAttackRank: null,
    currentPlayerIndex: 0,
    awaitingSuitPlayerId: null,
    finishedOrder: [],
    isRoundOver: false,
    hands: {
      'seat-0': [card('dheb', 7), card('kbas', 3)],
      'seat-1': [card('sif', 7), card('zrawet', 4)],
      'seat-2': [card('kbas', 7), card('dheb', 10)],
      'seat-3': [card('zrawet', 7), card('sif', 12)],
    },
    ...overrides,
  };
}

describe('Moroccan Hez 2 — Deck & Initial Deal', () => {
  it('builds a valid 40-card Moroccan Carta deck (4 suits × 10 ranks, no 8s or 9s)', () => {
    const deck = createMoroccanCartaDeck();
    assert.equal(deck.length, 40);
    const ids = new Set(deck.map((c) => c.id));
    assert.equal(ids.size, 40);
    assert.equal(deck.some((c) => (c.rank as number) === 8 || (c.rank as number) === 9), false);
  });

  it('deals 4 cards per player and guarantees a non-special starter card across seeds', () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const state = createInitialHez2State(FOUR_PLAYERS, seed * 997, 2000);
      for (const p of state.players) {
        assert.equal(state.hands[p.id].length, 4);
      }
      assert.equal(state.discardPile.length, 1);
      const starter = state.discardPile[0];
      assert.equal(isHez2SpecialRank(starter.rank), false);
      assert.equal(state.activeSuit, starter.suit);
      // Total cards preserved: 4*4 + 1 + deck = 40
      assert.equal(16 + 1 + state.deck.length, 40);
    }
  });
});

describe('Moroccan Hez 2 — Standard Matching, Draw & Auto-Reshuffle', () => {
  it('allows matching activeSuit, matching top discard rank (switches activeSuit), or playing 11', () => {
    const state = makeCustomState({
      discardPile: [card('dheb', 5)],
      activeSuit: 'dheb',
      hands: {
        'seat-0': [card('dheb', 3), card('kbas', 5), card('zrawet', 11), card('sif', 10)],
        'seat-1': [card('dheb', 1)],
        'seat-2': [card('kbas', 1)],
        'seat-3': [card('sif', 1)],
      },
    });
    const playable = getPlayableCardIds(state, 'seat-0');
    assert.deepEqual(playable.sort(), ['dheb-3', 'kbas-5', 'zrawet-11']);

    // Playing matching rank (kbas-5) switches activeSuit to kbas
    const after = playHez2Card(state, 'seat-0', 'kbas-5', 2000);
    assert.equal(after.activeSuit, 'kbas');
    assert.equal(after.currentPlayerIndex, 1);
  });

  it('draws 1 card and immediately passes turn on normal draw, auto-reshuffling discard pile when deck empties', () => {
    const state = makeCustomState({
      deck: [],
      discardPile: [card('kbas', 3), card('sif', 4), card('zrawet', 10), card('dheb', 5)],
      hands: {
        'seat-0': [card('sif', 12), card('zrawet', 1)],
        'seat-1': [card('dheb', 1)],
        'seat-2': [card('kbas', 1)],
        'seat-3': [card('sif', 1)],
      },
    });

    const after = drawHez2Cards(state, 'seat-0', 2100);
    assert.equal(after.hands['seat-0'].length, 3);
    assert.equal(after.discardPile.length, 1);
    assert.equal(after.discardPile[0].id, 'dheb-5');
    assert.equal(after.deck.length, 2); // 3 recycled minus 1 drawn
    assert.equal(after.currentPlayerIndex, 1);
    assert.equal(after.lastActionToast?.kind, 'deck_reshuffled');
  });
});

describe('Moroccan Hez 2 — Special Cards (7, 6, 2, 11) & Same-Suit 6/7 Cross-Stacking', () => {
  it('stacks 7 (+2 -> +4 -> +6 -> +8), allows same-suit 6 counter, and blocks off-suit 6 / 11 / 2 / normals', () => {
    let s = makeCustomState({
      hands: {
        'seat-0': [card('dheb', 7), card('dheb', 3)],
        'seat-1': [card('sif', 7), card('dheb', 6), card('kbas', 6), card('kbas', 11), card('dheb', 2), card('dheb', 10)],
        'seat-2': [card('kbas', 7), card('kbas', 10)],
        'seat-3': [card('zrawet', 7), card('zrawet', 12)],
      },
    });

    s = playHez2Card(s, 'seat-0', 'dheb-7', 100);
    assert.equal(s.pendingAttackRank, 7);
    assert.equal(s.pendingDrawCount, 2);
    assert.equal(s.currentPlayerIndex, 1);

    // Seat 1: any 7 (sif-7) OR same-suit 6 (dheb-6) are legal; off-suit 6, 11, 2, and 10 are blocked!
    assert.deepEqual(getPlayableCardIds(s, 'seat-1').sort(), ['dheb-6', 'sif-7']);
    assert.equal(isHez2CardPlayable(s, 'seat-1', card('dheb', 6)), true);
    assert.equal(isHez2CardPlayable(s, 'seat-1', card('kbas', 6)), false);
    assert.equal(isHez2CardPlayable(s, 'seat-1', card('kbas', 11)), false);
    assert.equal(isHez2CardPlayable(s, 'seat-1', card('dheb', 2)), false);
    assert.equal(isHez2CardPlayable(s, 'seat-1', card('dheb', 10)), false);

    s = playHez2Card(s, 'seat-1', 'sif-7', 200);
    assert.equal(s.pendingDrawCount, 4);
    assert.equal(s.currentPlayerIndex, 2);

    s = playHez2Card(s, 'seat-2', 'kbas-7', 300);
    assert.equal(s.pendingDrawCount, 6);
    assert.equal(s.currentPlayerIndex, 3);

    s = playHez2Card(s, 'seat-3', 'zrawet-7', 400);
    assert.equal(s.pendingDrawCount, 8);
    assert.equal(s.currentPlayerIndex, 0);

    // Seat 0 has no legal counter -> draws 8 cards, clears attack, loses turn -> turn moves to seat 1
    const handBefore = s.hands['seat-0'].length;
    s = drawHez2Cards(s, 'seat-0', 500);
    assert.equal(s.hands['seat-0'].length, handBefore + 8);
    assert.equal(s.pendingDrawCount, 0);
    assert.equal(s.pendingAttackRank, null);
    assert.equal(s.currentPlayerIndex, 1);
  });

  it('cross-stacks 7 (+2) -> same-suit 6 (+3) -> off-suit 6 (+4) -> same-suit 7 (+6) and resolves full penalty draw', () => {
    let s = makeCustomState({
      hands: {
        'seat-0': [card('dheb', 7), card('dheb', 3)],
        'seat-1': [card('dheb', 6), card('sif', 10)],
        'seat-2': [card('kbas', 6), card('dheb', 10)],
        'seat-3': [card('kbas', 7), card('zrawet', 12)],
      },
    });

    // Seat 0 plays dheb-7 -> +2 (attack 7, suit dheb)
    s = playHez2Card(s, 'seat-0', 'dheb-7', 100);
    assert.equal(s.pendingDrawCount, 2);
    assert.equal(s.pendingAttackRank, 7);
    assert.equal(s.activeSuit, 'dheb');

    // Seat 1 counters with same-suit dheb-6 -> +3 (attack 6, suit dheb)
    s = playHez2Card(s, 'seat-1', 'dheb-6', 200);
    assert.equal(s.pendingDrawCount, 3);
    assert.equal(s.pendingAttackRank, 6);
    assert.equal(s.activeSuit, 'dheb');
    assert.equal(s.lastActionToast?.kind, 'attack_6');
    assert.equal(s.lastActionToast?.amount, 3);

    // Seat 2 counters 6 with kbas-6 (any suit 6) -> +4 (attack 6, suit kbas)
    s = playHez2Card(s, 'seat-2', 'kbas-6', 300);
    assert.equal(s.pendingDrawCount, 4);
    assert.equal(s.pendingAttackRank, 6);
    assert.equal(s.activeSuit, 'kbas');

    // Seat 3 counters 6 of kbas with same-suit kbas-7 -> +6 (attack 7, suit kbas)
    s = playHez2Card(s, 'seat-3', 'kbas-7', 400);
    assert.equal(s.pendingDrawCount, 6);
    assert.equal(s.pendingAttackRank, 7);
    assert.equal(s.activeSuit, 'kbas');
    assert.equal(s.lastActionToast?.kind, 'attack_7');
    assert.equal(s.lastActionToast?.amount, 6);

    // Seat 0 cannot counter -> draws full 6 cards and clears attack
    const before = s.hands['seat-0'].length;
    s = drawHez2Cards(s, 'seat-0', 500);
    assert.equal(s.hands['seat-0'].length, before + 6);
    assert.equal(s.pendingDrawCount, 0);
    assert.equal(s.pendingAttackRank, null);
    assert.equal(s.currentPlayerIndex, 1);
  });

  it('stacks 6 (+1) -> same-suit 7 (+3) while strictly blocking off-suit 7 and 11 under a 6 attack', () => {
    let s = makeCustomState({
      hands: {
        'seat-0': [card('dheb', 6), card('dheb', 3)],
        'seat-1': [card('kbas', 6), card('dheb', 7), card('sif', 7), card('sif', 11)],
        'seat-2': [card('zrawet', 12), card('sif', 1)],
        'seat-3': [card('zrawet', 4), card('kbas', 1)],
      },
    });

    s = playHez2Card(s, 'seat-0', 'dheb-6', 100);
    assert.equal(s.pendingAttackRank, 6);
    assert.equal(s.pendingDrawCount, 1);
    assert.deepEqual(getPlayableCardIds(s, 'seat-1').sort(), ['dheb-7', 'kbas-6']);
    assert.equal(isHez2CardPlayable(s, 'seat-1', card('sif', 7)), false);
    assert.equal(isHez2CardPlayable(s, 'seat-1', card('sif', 11)), false);

    // Seat 1 counters dheb-6 with same-suit dheb-7 -> +3
    s = playHez2Card(s, 'seat-1', 'dheb-7', 200);
    assert.equal(s.pendingDrawCount, 3);
    assert.equal(s.pendingAttackRank, 7);
    assert.equal(s.activeSuit, 'dheb');
    assert.equal(s.currentPlayerIndex, 2);

    // Seat 2 draws 3 and loses turn -> moves to seat 3
    s = drawHez2Cards(s, 'seat-2', 300);
    assert.equal(s.hands['seat-2'].length, 5);
    assert.equal(s.pendingDrawCount, 0);
    assert.equal(s.pendingAttackRank, null);
    assert.equal(s.currentPlayerIndex, 3);
  });

  it('2 skips next active player (and lets shooter play again immediately in 2-player play)', () => {
    // 4-player skip: seat 0 plays 2 -> skips seat 1 -> seat 2's turn
    const s4 = makeCustomState({
      hands: {
        'seat-0': [card('dheb', 2), card('kbas', 4)],
        'seat-1': [card('dheb', 3)],
        'seat-2': [card('dheb', 4)],
        'seat-3': [card('dheb', 10)],
      },
    });
    const after4 = playHez2Card(s4, 'seat-0', 'dheb-2', 100);
    assert.equal(after4.currentPlayerIndex, 2);
    assert.equal(after4.lastActionToast?.kind, 'skip_2');
    assert.equal(after4.lastActionToast?.targetSeat, 1);

    // 2-player skip: seat 0 plays 2 -> skips seat 1 -> seat 0 plays again immediately!
    const s2 = createInitialHez2State(TWO_PLAYERS, 7, 1000);
    const custom2: Hez2State = {
      ...s2,
      discardPile: [card('dheb', 5)],
      activeSuit: 'dheb',
      currentPlayerIndex: 0,
      hands: {
        'seat-0': [card('dheb', 2), card('kbas', 10)],
        'seat-1': [card('dheb', 3), card('sif', 4)],
      },
    };
    const after2 = playHez2Card(custom2, 'seat-0', 'dheb-2', 200);
    assert.equal(after2.currentPlayerIndex, 0);
  });

  it('11 opens Suit Picker and updates activeSuit before passing turn', () => {
    const s = makeCustomState({
      hands: {
        'seat-0': [card('zrawet', 11), card('kbas', 3)],
        'seat-1': [card('sif', 4)],
        'seat-2': [card('kbas', 10)],
        'seat-3': [card('dheb', 12)],
      },
    });

    const awaiting = playHez2Card(s, 'seat-0', 'zrawet-11', 100);
    assert.equal(awaiting.awaitingSuitPlayerId, 'seat-0');
    assert.equal(awaiting.currentPlayerIndex, 0);

    const chosen = chooseHez2Suit(awaiting, 'seat-0', 'sif', 200);
    assert.equal(chosen.awaitingSuitPlayerId, null);
    assert.equal(chosen.activeSuit, 'sif');
    assert.equal(chosen.currentPlayerIndex, 1);
    assert.equal(chosen.lastActionToast?.kind, 'wish_suit');
  });
});

describe('Moroccan Hez 2 — Legal Final Card & 3–4P Podium Continuation', () => {
  it('ends immediately in 1v1 when finishing on 11 (skips Suit Picker)', () => {
    const base2 = createInitialHez2State(TWO_PLAYERS, 12, 1000);
    const s: Hez2State = {
      ...base2,
      discardPile: [card('dheb', 5)],
      activeSuit: 'dheb',
      currentPlayerIndex: 0,
      hands: {
        'seat-0': [card('sif', 11)],
        'seat-1': [card('dheb', 3), card('kbas', 4)],
      },
    };
    const done = playHez2Card(s, 'seat-0', 'sif-11', 200);
    assert.equal(done.isRoundOver, true);
    assert.equal(done.awaitingSuitPlayerId, null);
    assert.deepEqual(done.finishedOrder, ['seat-0', 'seat-1']);
  });

  it('continues in 4-player mode when 1st finishes on 11 (STILL opens Suit Picker!) and resolves 2nd finishing on 7 (+2)', () => {
    let s = makeCustomState({
      hands: {
        'seat-0': [card('sif', 11)], // Finishes 1st on 11!
        'seat-1': [card('kbas', 7)], // Finishes 2nd on 7 (+2)!
        'seat-2': [card('kbas', 3), card('dheb', 4)],
        'seat-3': [card('kbas', 10)], // Finishes 3rd -> auto-places seat-2 4th!
      },
    });

    // Seat 0 plays 11 as final card -> recorded 1st, round NOT over, Suit Picker opens for Seat 0!
    s = playHez2Card(s, 'seat-0', 'sif-11', 100);
    assert.equal(s.isRoundOver, false);
    assert.deepEqual(s.finishedOrder, ['seat-0']);
    assert.equal(s.awaitingSuitPlayerId, 'seat-0');

    // Seat 0 picks kbas -> turn advances to Seat 1
    s = chooseHez2Suit(s, 'seat-0', 'kbas', 200);
    assert.equal(s.activeSuit, 'kbas');
    assert.equal(s.awaitingSuitPlayerId, null);
    assert.equal(s.currentPlayerIndex, 1);

    // Seat 1 plays kbas-7 as final card -> recorded 2nd, +2 attack STILL passes to Seat 2!
    s = playHez2Card(s, 'seat-1', 'kbas-7', 300);
    assert.equal(s.isRoundOver, false);
    assert.deepEqual(s.finishedOrder, ['seat-0', 'seat-1']);
    assert.equal(s.pendingAttackRank, 7);
    assert.equal(s.pendingDrawCount, 2);
    assert.equal(s.currentPlayerIndex, 2);

    // Seat 2 cannot counter 7 -> draws 2 penalty cards, turn passes to Seat 3 (skipping finished seats 0 & 1)
    s = drawHez2Cards(s, 'seat-2', 400);
    assert.equal(s.hands['seat-2'].length, 4);
    assert.equal(s.currentPlayerIndex, 3);

    // Seat 3 plays kbas-10 as final card -> only Seat 2 left -> round over, full 4-player podium!
    s = playHez2Card(s, 'seat-3', 'kbas-10', 500);
    assert.equal(s.isRoundOver, true);
    assert.deepEqual(s.finishedOrder, ['seat-0', 'seat-1', 'seat-3', 'seat-2']);
  });

  it('resolves final card 2 (Skip) in 3–4P continuation so next active player is still skipped', () => {
    const s = makeCustomState({
      hands: {
        'seat-0': [card('dheb', 2)],
        'seat-1': [card('dheb', 3)],
        'seat-2': [card('dheb', 4)],
        'seat-3': [card('dheb', 10)],
      },
    });
    const after = playHez2Card(s, 'seat-0', 'dheb-2', 100);
    assert.equal(after.isRoundOver, false);
    assert.deepEqual(after.finishedOrder, ['seat-0']);
    // Seat 1 is skipped -> Seat 2 plays!
    assert.equal(after.currentPlayerIndex, 2);
  });
});

describe('Moroccan Hez 2 — Smart Solo AI, Audio Safety & Pure FR/EN/AR Localization', () => {
  it('AI detects same-suit 6/7 cross-counters under attack and picks suit after playing 11', () => {
    const s = makeCustomState({
      currentPlayerIndex: 1,
      activeSuit: 'dheb',
      pendingAttackRank: 7,
      pendingDrawCount: 2,
      hands: {
        'seat-0': [card('dheb', 3)],
        'seat-1': [card('dheb', 6), card('dheb', 11)],
        'seat-2': [card('sif', 4)],
        'seat-3': [card('zrawet', 5)],
      },
    });
    const act = computeAiHez2Action(s, 'seat-1');
    assert.deepEqual(act, { type: 'PLAY_CARD', cardId: 'dheb-6' });

    const s6 = makeCustomState({
      currentPlayerIndex: 1,
      activeSuit: 'sif',
      pendingAttackRank: 6,
      pendingDrawCount: 1,
      hands: {
        'seat-0': [card('dheb', 3)],
        'seat-1': [card('sif', 7), card('kbas', 4)],
        'seat-2': [card('sif', 4)],
        'seat-3': [card('zrawet', 5)],
      },
    });
    assert.deepEqual(computeAiHez2Action(s6, 'seat-1'), { type: 'PLAY_CARD', cardId: 'sif-7' });

    const suitState = makeCustomState({
      awaitingSuitPlayerId: 'seat-1',
      currentPlayerIndex: 1,
      hands: {
        'seat-0': [card('dheb', 3)],
        'seat-1': [card('zrawet', 4), card('zrawet', 10), card('dheb', 1)],
        'seat-2': [card('sif', 4)],
        'seat-3': [card('kbas', 5)],
      },
    });
    const suitAct = computeAiHez2Action(suitState, 'seat-1');
    assert.deepEqual(suitAct, { type: 'CHOOSE_SUIT', suit: 'zrawet' });
  });

  it('maps all 40 Moroccan Carta cards and 4 Ace crops to exact 12×4 /carta-sheet.webp cells', () => {
    assert.equal(CARTA_SPRITE_URL, '/carta-sheet.webp');
    assert.equal(CARTA_SUIT_ROW.dheb, 0);
    assert.equal(CARTA_SUIT_ROW.sif, 1);
    assert.equal(CARTA_SUIT_ROW.kbas, 2);
    assert.equal(CARTA_SUIT_ROW.zrawet, 3);

    const seenCells = new Set<string>();
    for (const suit of HEZ2_SUITS) {
      for (const rank of HEZ2_RANKS) {
        const coords = getCartaCardSprite(suit, rank);
        assert.equal(coords.row, CARTA_SUIT_ROW[suit]);
        assert.equal(coords.col, rank - 1);
        assert.notEqual(coords.col, 7, 'Column 7 (rank 8) must never appear in 40-card Hez 2');
        assert.notEqual(coords.col, 8, 'Column 8 (rank 9) must never appear in 40-card Hez 2');
        assert.equal(coords.backgroundSize, '1230.00% 410.00%');
        const [xStr, yStr] = coords.backgroundPosition.split(' ');
        const xVal = parseFloat(xStr);
        const yVal = parseFloat(yStr);
        assert.ok(xVal >= 0 && xVal <= 100, `x position out of range for ${suit}-${rank}: ${xVal}`);
        assert.ok(yVal >= 0 && yVal <= 100, `y position out of range for ${suit}-${rank}: ${yVal}`);
        seenCells.add(`${coords.row}:${coords.col}`);
      }

      const ace = getCartaAceCropSprite(suit);
      assert.equal(ace.row, CARTA_SUIT_ROW[suit]);
      assert.equal(ace.col, 0);
    }
    assert.equal(seenCells.size, 40);
  });

  it('studio audio engine exposes all 9 SFX methods safely in Node and respects muted flag', () => {
    for (const mutedFlag of [true, false]) {
      hez2Audio.muted = mutedFlag;
      assert.doesNotThrow(() => {
        hez2Audio.unlock();
        hez2Audio.playCardDraw(1);
        hez2Audio.playCardPlay();
        hez2Audio.playDeckShuffle();
        hez2Audio.playSkip();
        hez2Audio.playAttackPlusOne(2);
        hez2Audio.playAttackPlusTwo(4);
        hez2Audio.playPenaltyDraw(4);
        hez2Audio.playWishOpen();
        hez2Audio.playSuitChosen();
        hez2Audio.playPodiumPlace(1);
        hez2Audio.playPodiumPlace(2);
        hez2Audio.playRoundVictory();
      });
    }
    hez2Audio.muted = false;
  });

  it('provides 100% pure FR / EN / AR suit names, podium badges, and toast labels', () => {
    assert.equal(getLocalizedHez2SuitName('dheb', 'en'), 'Coins');
    assert.equal(getLocalizedHez2SuitName('kbas', 'en'), 'Cups');
    assert.equal(getLocalizedHez2SuitName('sif', 'en'), 'Swords');
    assert.equal(getLocalizedHez2SuitName('zrawet', 'en'), 'Clubs');

    assert.equal(getLocalizedHez2SuitName('dheb', 'fr'), 'Dheb (Or)');
    assert.equal(getLocalizedHez2SuitName('kbas', 'fr'), 'Kbas (Coupes)');
    assert.equal(getLocalizedHez2SuitName('sif', 'fr'), 'Sif (Épées)');
    assert.equal(getLocalizedHez2SuitName('zrawet', 'fr'), 'Zrawet (Bâtons)');

    assert.equal(getLocalizedHez2SuitName('dheb', 'ar'), 'ذهب');
    assert.equal(getLocalizedHez2SuitName('kbas', 'ar'), 'كباس');
    assert.equal(getLocalizedHez2SuitName('sif', 'ar'), 'سيف');
    assert.equal(getLocalizedHez2SuitName('zrawet', 'ar'), 'زراوط');

    assert.equal(getLocalizedHez2PlaceBadge(1, 'fr'), '🥇 1er');
    assert.equal(getLocalizedHez2PlaceBadge(1, 'en'), '🥇 1st');
    assert.equal(getLocalizedHez2PlaceBadge(1, 'ar'), '🥇 الأول');

    assert.equal(TRANSLATIONS.en.roomMenuHez2Title, 'Hez 2');
    assert.equal(TRANSLATIONS.fr.roomMenuHez2Title, 'Hez 2');
    assert.equal(TRANSLATIONS.ar.roomMenuHez2Title, 'هز 2');

    const toast = formatHez2ActionToast(
      { seq: 1, kind: 'attack_7', actorSeat: 1, actorName: 'Camille', amount: 4 },
      'en',
    );
    assert.equal(toast, 'Camille stacked +4!');
  });
});
