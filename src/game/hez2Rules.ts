import {
  HEZ2_RANKS,
  HEZ2_SPECIAL_RANKS,
  HEZ2_SUITS,
  type Hez2Action,
  type Hez2ActionToast,
  type Hez2Card,
  type Hez2ParticipantInput,
  type Hez2PlayerInfo,
  type Hez2Rank,
  type Hez2State,
  type Hez2Suit,
} from './hez2Types';

export const HEZ2_INITIAL_HAND_SIZE = 4;

/** Deterministic seeded PRNG (Mulberry32) for reproducible shuffles and unit testing */
export function nextHez2Rng(seed: number): { value: number; nextSeed: number } {
  let s = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, nextSeed: s >>> 0 };
}

export function createMoroccanCartaDeck(): Hez2Card[] {
  const deck: Hez2Card[] = [];
  for (const suit of HEZ2_SUITS) {
    for (const rank of HEZ2_RANKS) {
      deck.push({
        id: `${suit}-${rank}`,
        suit,
        rank,
      });
    }
  }
  return deck;
}

export function isHez2SpecialRank(rank: Hez2Rank): boolean {
  return (HEZ2_SPECIAL_RANKS as readonly number[]).includes(rank);
}

export function shuffleHez2Cards(
  cards: readonly Hez2Card[],
  seed: number,
): { cards: Hez2Card[]; nextSeed: number } {
  const arr = [...cards];
  let curSeed = seed >>> 0;
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const step = nextHez2Rng(curSeed);
    curSeed = step.nextSeed;
    const j = Math.floor(step.value * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return { cards: arr, nextSeed: curSeed };
}

export function makeHez2PlayerId(seat: number): string {
  return `seat-${seat}`;
}

export function getTopDiscardCard(state: Hez2State): Hez2Card | null {
  return state.discardPile.length > 0 ? state.discardPile[state.discardPile.length - 1] : null;
}

export function isPlayerFinished(state: Hez2State, playerId: string): boolean {
  return state.finishedOrder.includes(playerId);
}

export function getActivePlayerIndices(
  players: readonly Hez2PlayerInfo[],
  finishedOrder: readonly string[],
): number[] {
  const out: number[] = [];
  for (let i = 0; i < players.length; i += 1) {
    if (!finishedOrder.includes(players[i].id)) {
      out.push(i);
    }
  }
  return out;
}

/**
 * Steps clockwise `steps` active (non-finished) seats from `fromIndex`.
 * Fixed clockwise order — there is NO reverse card in Moroccan Hez 2.
 */
export function getNextActivePlayerIndex(
  players: readonly Hez2PlayerInfo[],
  finishedOrder: readonly string[],
  fromIndex: number,
  steps = 1,
): number {
  const total = players.length;
  if (total === 0) return 0;
  const activeCount = getActivePlayerIndices(players, finishedOrder).length;
  if (activeCount === 0) return fromIndex % total;

  let cursor = ((fromIndex % total) + total) % total;
  let remainingSteps = Math.max(1, steps);
  let guard = 0;

  while (remainingSteps > 0 && guard < total * (steps + 2)) {
    cursor = (cursor + 1) % total;
    guard += 1;
    if (!finishedOrder.includes(players[cursor].id)) {
      remainingSteps -= 1;
    }
  }
  return cursor;
}

/**
 * Initializes a brand-new Moroccan "Hez 2" round for 2–4 players:
 * - Shuffles 40-card Moroccan Carta deck
 * - Deals 4 cards per player
 * - Flips the first NON-SPECIAL card (1, 3, 4, 5, 10, 12) face-up as starter
 *   (any special 2, 6, 7, 11 is returned to deck & reshuffled before flipping again)
 */
export function createInitialHez2State(
  participants: readonly Hez2ParticipantInput[],
  seed = Date.now(),
  nowMs = Date.now(),
): Hez2State {
  const clamped = participants.slice(0, 4);
  const players: Hez2PlayerInfo[] = clamped.map((p) => ({
    id: makeHez2PlayerId(p.seat),
    seat: p.seat,
    name: p.name.trim() || `Player ${p.seat + 1}`,
    color: p.color,
    isAi: Boolean(p.isAi),
  }));

  let curSeed = (seed >>> 0) || 1337;
  const initialShuffle = shuffleHez2Cards(createMoroccanCartaDeck(), curSeed);
  let deck = initialShuffle.cards;
  curSeed = initialShuffle.nextSeed;

  const hands: Record<string, Hez2Card[]> = {};
  for (const player of players) {
    hands[player.id] = [];
  }

  // Deal 4 cards per player in round-robin order
  for (let c = 0; c < HEZ2_INITIAL_HAND_SIZE; c += 1) {
    for (const player of players) {
      const drawn = deck.shift();
      if (drawn) {
        hands[player.id].push(drawn);
      }
    }
  }

  // Flip first non-special starter card; return any special (2, 6, 7, 11) and reshuffle
  let starter: Hez2Card | null = null;
  for (let attempts = 0; attempts < 32 && deck.length > 0; attempts += 1) {
    const candidate = deck.shift()!;
    if (!isHez2SpecialRank(candidate.rank)) {
      starter = candidate;
      break;
    }
    deck.push(candidate);
    const reshuffled = shuffleHez2Cards(deck, curSeed);
    deck = reshuffled.cards;
    curSeed = reshuffled.nextSeed;
  }

  // Defensive fallback if somehow all 32 attempts hit specials (pick first non-special deterministically)
  if (!starter) {
    const idx = deck.findIndex((card) => !isHez2SpecialRank(card.rank));
    if (idx >= 0) {
      starter = deck.splice(idx, 1)[0];
    } else {
      starter = deck.shift()!;
    }
  }

  return {
    matchId: `hz2-${nowMs.toString(36)}-${(curSeed % 9999).toString(36)}`,
    stateVersion: 1,
    players,
    deck,
    discardPile: [starter],
    hands,
    activeSuit: starter.suit,
    pendingDrawCount: 0,
    pendingAttackRank: null,
    currentPlayerIndex: 0,
    awaitingSuitPlayerId: null,
    finishedOrder: [],
    lastMove: null,
    lastActionToast: null,
    isRoundOver: false,
    rngSeed: curSeed,
    updatedAt: nowMs,
  };
}

/**
 * Checks whether `card` is legal to play right now by `playerId`:
 * - Under active `7` (+2) attack: any `7` (any suit) OR a `6` of the SAME `activeSuit` (+1 -> +3, etc.).
 * - Under active `6` (+1) attack: any `6` (any suit) OR a `7` of the SAME `activeSuit` (+2 -> +3, etc.).
 *   (Normal cards, `2`, `11`, and different-suit cross-counters can NEVER counter an attack.)
 * - Normal turn: matches `activeSuit`, OR matches top discard `rank`, OR is `11` (Wish).
 */
export function isHez2CardPlayable(
  state: Hez2State,
  playerId: string,
  card: Hez2Card,
): boolean {
  if (state.isRoundOver) return false;
  if (state.awaitingSuitPlayerId !== null) return false;
  const currentPlayer = state.players[state.currentPlayerIndex];
  if (!currentPlayer || currentPlayer.id !== playerId) return false;
  if (isPlayerFinished(state, playerId)) return false;

  // Active penalty stack: same rank (any suit) OR cross-stack 6/7 of the SAME activeSuit
  if (state.pendingDrawCount > 0 && state.pendingAttackRank === 7) {
    return card.rank === 7 || (card.rank === 6 && card.suit === state.activeSuit);
  }
  if (state.pendingDrawCount > 0 && state.pendingAttackRank === 6) {
    return card.rank === 6 || (card.rank === 7 && card.suit === state.activeSuit);
  }

  // Normal turn
  if (card.rank === 11) {
    return true;
  }
  if (card.suit === state.activeSuit) {
    return true;
  }
  const top = getTopDiscardCard(state);
  if (top && card.rank === top.rank) {
    return true;
  }
  return false;
}

export function getPlayableCardIds(state: Hez2State, playerId: string): string[] {
  const hand = state.hands[playerId] ?? [];
  return hand.filter((card) => isHez2CardPlayable(state, playerId, card)).map((c) => c.id);
}

/**
 * Draws `count` cards from `deck`, automatically reshuffling the discard pile
 * (keeping only the top card face-up) whenever the draw pile empties.
 */
export function drawFromHez2Deck(
  deck: readonly Hez2Card[],
  discardPile: readonly Hez2Card[],
  count: number,
  seed: number,
): {
  drawn: Hez2Card[];
  deck: Hez2Card[];
  discardPile: Hez2Card[];
  reshuffled: boolean;
  nextSeed: number;
} {
  let nextDeck = [...deck];
  let nextDiscard = [...discardPile];
  let curSeed = seed >>> 0;
  let reshuffled = false;
  const drawn: Hez2Card[] = [];

  for (let i = 0; i < count; i += 1) {
    if (nextDeck.length === 0) {
      if (nextDiscard.length <= 1) {
        // Every other card is currently held in hands; stop cleanly without error
        break;
      }
      const topCard = nextDiscard[nextDiscard.length - 1];
      const recyclable = nextDiscard.slice(0, -1);
      const shuffled = shuffleHez2Cards(recyclable, curSeed);
      nextDeck = shuffled.cards;
      curSeed = shuffled.nextSeed;
      nextDiscard = [topCard];
      reshuffled = true;
    }

    const card = nextDeck.shift();
    if (card) {
      drawn.push(card);
    }
  }

  return {
    drawn,
    deck: nextDeck,
    discardPile: nextDiscard,
    reshuffled,
    nextSeed: curSeed,
  };
}

/**
 * Plays a legal card from `playerId`'s hand.
 * Handles:
 * - Standard suit/rank matching & suit switching
 * - 7 (+2 stackable) and 6 (+1 stackable) with strict separation
 * - 2 (Skip next active player; in 2-active-player play, shooter plays again immediately)
 * - 11 (Wish / Change Suit -> opens Suit Picker Modal before passing turn)
 * - Finishing on ANY legal card (no "Karta!" button needed):
 *   - 2-Player / 1 remaining active player: ends round immediately (skips Suit Picker on 11)
 *   - 3–4 Player Podium Continuation ("Let Others Finish"): records finish place (1st/2nd),
 *     STILL resolves final special card (including opening Suit Picker on 11, passing 7/6 penalty,
 *     or applying 2 skip!), and keeps finished player at the table until only 1 active player remains.
 */
export function playHez2Card(
  state: Hez2State,
  playerId: string,
  cardId: string,
  nowMs = Date.now(),
): Hez2State {
  if (state.isRoundOver || state.awaitingSuitPlayerId !== null) return state;

  const actorIdx = state.currentPlayerIndex;
  const actor = state.players[actorIdx];
  if (!actor || actor.id !== playerId) return state;

  const currentHand = state.hands[playerId] ?? [];
  const cardIdx = currentHand.findIndex((c) => c.id === cardId);
  if (cardIdx < 0) return state;

  const card = currentHand[cardIdx];
  if (!isHez2CardPlayable(state, playerId, card)) return state;

  const nextHand = [...currentHand.slice(0, cardIdx), ...currentHand.slice(cardIdx + 1)];
  const nextHands: Record<string, Hez2Card[]> = {
    ...state.hands,
    [playerId]: nextHand,
  };
  const nextDiscardPile = [...state.discardPile, card];
  const nextVersion = state.stateVersion + 1;
  const justFinished = nextHand.length === 0;

  const nextFinishedOrder = justFinished
    ? [...state.finishedOrder, playerId]
    : [...state.finishedOrder];

  const remainingActive = getActivePlayerIndices(state.players, nextFinishedOrder);

  // If 1 or 0 active players remain, round ends immediately (auto-place final remaining player last)
  if (remainingActive.length <= 1) {
    const finalFinishedOrder = [...nextFinishedOrder];
    for (const idx of remainingActive) {
      finalFinishedOrder.push(state.players[idx].id);
    }

    const toast: Hez2ActionToast = {
      seq: nextVersion,
      kind: 'round_over',
      actorSeat: actor.seat,
      actorName: actor.name,
      place: nextFinishedOrder.length,
      rank: card.rank,
      suit: card.suit,
    };

    return {
      ...state,
      stateVersion: nextVersion,
      discardPile: nextDiscardPile,
      hands: nextHands,
      activeSuit: card.suit,
      pendingDrawCount: 0,
      pendingAttackRank: null,
      awaitingSuitPlayerId: null,
      finishedOrder: finalFinishedOrder,
      lastMove: {
        seq: nextVersion,
        type: 'play',
        actorSeat: actor.seat,
        actorId: actor.id,
        card,
      },
      lastActionToast: toast,
      isRoundOver: true,
      updatedAt: nowMs,
    };
  }

  // Round continues (either actor still has cards, OR 3–4P podium continuation with 2+ players still active)
  let nextActiveSuit: Hez2Suit = card.suit;
  let nextPendingDraw = state.pendingDrawCount;
  let nextPendingAttack = state.pendingAttackRank;
  let nextAwaitingSuit: string | null = null;
  let nextPlayerIndex = actorIdx;
  let toast: Hez2ActionToast | null = null;

  if (card.rank === 11) {
    // 11 (Wish / Change Suit): even if actor just finished in 3–4P, they STILL choose the wished suit!
    nextAwaitingSuit = playerId;
    nextPlayerIndex = actorIdx;
    if (justFinished) {
      toast = {
        seq: nextVersion,
        kind: 'player_finished',
        actorSeat: actor.seat,
        actorName: actor.name,
        place: nextFinishedOrder.length,
        rank: 11,
      };
    }
  } else if (card.rank === 7) {
    nextPendingAttack = 7;
    nextPendingDraw = state.pendingDrawCount + 2;
    nextPlayerIndex = getNextActivePlayerIndex(state.players, nextFinishedOrder, actorIdx, 1);
    toast = justFinished
      ? {
          seq: nextVersion,
          kind: 'player_finished',
          actorSeat: actor.seat,
          actorName: actor.name,
          place: nextFinishedOrder.length,
          rank: 7,
          amount: nextPendingDraw,
        }
      : {
          seq: nextVersion,
          kind: 'attack_7',
          actorSeat: actor.seat,
          actorName: actor.name,
          amount: nextPendingDraw,
          rank: 7,
          suit: card.suit,
        };
  } else if (card.rank === 6) {
    nextPendingAttack = 6;
    nextPendingDraw = state.pendingDrawCount + 1;
    nextPlayerIndex = getNextActivePlayerIndex(state.players, nextFinishedOrder, actorIdx, 1);
    toast = justFinished
      ? {
          seq: nextVersion,
          kind: 'player_finished',
          actorSeat: actor.seat,
          actorName: actor.name,
          place: nextFinishedOrder.length,
          rank: 6,
          amount: nextPendingDraw,
        }
      : {
          seq: nextVersion,
          kind: 'attack_6',
          actorSeat: actor.seat,
          actorName: actor.name,
          amount: nextPendingDraw,
          rank: 6,
          suit: card.suit,
        };
  } else if (card.rank === 2) {
    // Skip next active player clockwise.
    // Note: if actor did NOT finish and only 2 active players remain, stepping 2 lands back on actor!
    // If actor DID finish (3-4P, >=2 active remain), step 1 is the skipped player and step 2 is the player after them.
    const skippedIdx = getNextActivePlayerIndex(state.players, nextFinishedOrder, actorIdx, 1);
    const skippedPlayer = state.players[skippedIdx];
    nextPlayerIndex = getNextActivePlayerIndex(state.players, nextFinishedOrder, skippedIdx, 1);
    toast = justFinished
      ? {
          seq: nextVersion,
          kind: 'player_finished',
          actorSeat: actor.seat,
          actorName: actor.name,
          targetSeat: skippedPlayer?.seat,
          targetName: skippedPlayer?.name,
          place: nextFinishedOrder.length,
          rank: 2,
        }
      : {
          seq: nextVersion,
          kind: 'skip_2',
          actorSeat: actor.seat,
          actorName: actor.name,
          targetSeat: skippedPlayer?.seat,
          targetName: skippedPlayer?.name,
          rank: 2,
          suit: card.suit,
        };
  } else {
    // Normal card (1, 3, 4, 5, 10, 12)
    nextPlayerIndex = getNextActivePlayerIndex(state.players, nextFinishedOrder, actorIdx, 1);
    if (justFinished) {
      toast = {
        seq: nextVersion,
        kind: 'player_finished',
        actorSeat: actor.seat,
        actorName: actor.name,
        place: nextFinishedOrder.length,
        rank: card.rank,
        suit: card.suit,
      };
    }
  }

  return {
    ...state,
    stateVersion: nextVersion,
    discardPile: nextDiscardPile,
    hands: nextHands,
    activeSuit: nextActiveSuit,
    pendingDrawCount: nextPendingDraw,
    pendingAttackRank: nextPendingAttack,
    currentPlayerIndex: nextPlayerIndex,
    awaitingSuitPlayerId: nextAwaitingSuit,
    finishedOrder: nextFinishedOrder,
    lastMove: {
      seq: nextVersion,
      type: 'play',
      actorSeat: actor.seat,
      actorId: actor.id,
      card,
    },
    lastActionToast: toast,
    isRoundOver: false,
    updatedAt: nowMs,
  };
}

/**
 * Resolves the Suit Picker choice after playing an `11` (Wish / Change Suit).
 * Works both for normal turns AND when the player played `11` as their final card in 3–4P!
 */
export function chooseHez2Suit(
  state: Hez2State,
  playerId: string,
  chosenSuit: Hez2Suit,
  nowMs = Date.now(),
): Hez2State {
  if (state.isRoundOver) return state;
  if (state.awaitingSuitPlayerId !== playerId) return state;
  if (!HEZ2_SUITS.includes(chosenSuit)) return state;

  const actorIdx = state.players.findIndex((p) => p.id === playerId);
  if (actorIdx < 0) return state;
  const actor = state.players[actorIdx];
  const nextVersion = state.stateVersion + 1;
  const nextPlayerIndex = getNextActivePlayerIndex(
    state.players,
    state.finishedOrder,
    actorIdx,
    1,
  );

  return {
    ...state,
    stateVersion: nextVersion,
    activeSuit: chosenSuit,
    awaitingSuitPlayerId: null,
    currentPlayerIndex: nextPlayerIndex,
    lastMove: {
      seq: nextVersion,
      type: 'suit',
      actorSeat: actor.seat,
      actorId: actor.id,
      suit: chosenSuit,
    },
    lastActionToast: {
      seq: nextVersion,
      kind: 'wish_suit',
      actorSeat: actor.seat,
      actorName: actor.name,
      suit: chosenSuit,
      rank: 11,
    },
    updatedAt: nowMs,
  };
}

/**
 * Current active player taps the Draw Pile:
 * - Under active penalty (`pendingDrawCount > 0`): draws `pendingDrawCount` cards,
 *   clears the attack stack, and loses their turn.
 * - Normal turn: draws 1 card and immediately passes turn to next active player.
 * Automatically reshuffles discard pile (keeping top card) if deck empties.
 */
export function drawHez2Cards(
  state: Hez2State,
  playerId: string,
  nowMs = Date.now(),
): Hez2State {
  if (state.isRoundOver || state.awaitingSuitPlayerId !== null) return state;

  const actorIdx = state.currentPlayerIndex;
  const actor = state.players[actorIdx];
  if (!actor || actor.id !== playerId) return state;
  if (isPlayerFinished(state, playerId)) return state;

  const isPenalty = state.pendingDrawCount > 0 && state.pendingAttackRank !== null;
  const targetCount = isPenalty ? state.pendingDrawCount : 1;

  const drawRes = drawFromHez2Deck(state.deck, state.discardPile, targetCount, state.rngSeed);
  const currentHand = state.hands[playerId] ?? [];
  const nextHands: Record<string, Hez2Card[]> = {
    ...state.hands,
    [playerId]: [...currentHand, ...drawRes.drawn],
  };

  const nextVersion = state.stateVersion + 1;
  const nextPlayerIndex = getNextActivePlayerIndex(
    state.players,
    state.finishedOrder,
    actorIdx,
    1,
  );

  const toast: Hez2ActionToast = isPenalty
    ? {
        seq: nextVersion,
        kind: 'draw_penalty',
        actorSeat: actor.seat,
        actorName: actor.name,
        amount: drawRes.drawn.length,
        rank: state.pendingAttackRank ?? undefined,
      }
    : drawRes.reshuffled
      ? {
          seq: nextVersion,
          kind: 'deck_reshuffled',
          actorSeat: actor.seat,
          actorName: actor.name,
          amount: drawRes.drawn.length,
        }
      : {
          seq: nextVersion,
          kind: 'draw_one',
          actorSeat: actor.seat,
          actorName: actor.name,
          amount: drawRes.drawn.length,
        };

  return {
    ...state,
    stateVersion: nextVersion,
    deck: drawRes.deck,
    discardPile: drawRes.discardPile,
    hands: nextHands,
    pendingDrawCount: 0,
    pendingAttackRank: null,
    currentPlayerIndex: nextPlayerIndex,
    lastMove: {
      seq: nextVersion,
      type: 'draw',
      actorSeat: actor.seat,
      actorId: actor.id,
      drawCount: drawRes.drawn.length,
    },
    lastActionToast: toast,
    rngSeed: drawRes.nextSeed,
    updatedAt: nowMs,
  };
}

/**
 * Picks the smartest wished suit for an AI player after playing an `11`.
 */
export function chooseBestAiSuit(state: Hez2State, aiPlayerId: string): Hez2Suit {
  const hand = state.hands[aiPlayerId] ?? [];
  const counts: Record<Hez2Suit, number> = { dheb: 0, kbas: 0, sif: 0, zrawet: 0 };
  for (const card of hand) {
    if (card.rank !== 11) {
      counts[card.suit] += 1;
    }
  }

  let bestSuit: Hez2Suit = 'dheb';
  let bestScore = -1;
  for (const suit of HEZ2_SUITS) {
    if (counts[suit] > bestScore) {
      bestScore = counts[suit];
      bestSuit = suit;
    }
  }

  // If AI emptied its hand on 11 in 3–4P, pick a suit different from current activeSuit to keep action lively
  if (hand.length === 0) {
    const idx = HEZ2_SUITS.indexOf(state.activeSuit);
    return HEZ2_SUITS[(idx + 1) % HEZ2_SUITS.length];
  }

  return bestSuit;
}

/**
 * Smart Solo AI decision engine:
 * - Handles Suit Picker choice when `awaitingSuitPlayerId === aiPlayerId` (including final-card 11!).
 * - Always stacks `7` or `6` when under active attack if holding one.
 * - Immediately plays any legal winning/finishing final card.
 * - Tactically plays attack/skip specials when next active opponent is low on cards,
 *   and conserves `11` (Wish) unless needed or finishing.
 */
export function computeAiHez2Action(
  state: Hez2State,
  aiPlayerId: string,
): Hez2Action | null {
  if (state.isRoundOver) return null;

  if (state.awaitingSuitPlayerId === aiPlayerId) {
    return {
      type: 'CHOOSE_SUIT',
      suit: chooseBestAiSuit(state, aiPlayerId),
    };
  }

  const currentPlayer = state.players[state.currentPlayerIndex];
  if (!currentPlayer || currentPlayer.id !== aiPlayerId) return null;

  const hand = state.hands[aiPlayerId] ?? [];
  const playable = hand.filter((card) => isHez2CardPlayable(state, aiPlayerId, card));
  if (playable.length === 0) {
    return { type: 'DRAW_CARD' };
  }

  // Finish immediately if holding only 1 card
  if (hand.length === 1) {
    return { type: 'PLAY_CARD', cardId: playable[0].id };
  }

  // Under active attack: counter-stack immediately (including same-suit 6<->7 cross-counters)
  if (state.pendingDrawCount > 0 && state.pendingAttackRank !== null) {
    const suitCounts: Record<Hez2Suit, number> = { dheb: 0, kbas: 0, sif: 0, zrawet: 0 };
    for (const c of hand) suitCounts[c.suit] += 1;
    const bestStack = [...playable].sort((a, b) => {
      if (b.rank !== a.rank) return b.rank - a.rank;
      return suitCounts[b.suit] - suitCounts[a.suit];
    })[0];
    return { type: 'PLAY_CARD', cardId: bestStack.id };
  }

  // Normal turn heuristic
  const nextIdx = getNextActivePlayerIndex(
    state.players,
    state.finishedOrder,
    state.currentPlayerIndex,
    1,
  );
  const nextPlayer = state.players[nextIdx];
  const nextHandLen = nextPlayer ? (state.hands[nextPlayer.id]?.length ?? 4) : 4;
  const nextIsDanger = nextHandLen <= 2;

  const suitCounts: Record<Hez2Suit, number> = { dheb: 0, kbas: 0, sif: 0, zrawet: 0 };
  for (const c of hand) {
    if (c.rank !== 11) suitCounts[c.suit] += 1;
  }

  const scoreCard = (card: Hez2Card): number => {
    let score = 0;
    // Save 11 (Wish) as an escape trump unless no other option or hand is down to 2
    if (card.rank === 11) {
      return hand.length <= 2 ? 40 : -30;
    }

    // Prefer switching to / staying on a suit we have plenty of
    score += suitCounts[card.suit] * 8;

    if (nextIsDanger) {
      if (card.rank === 7) score += 50;
      else if (card.rank === 6) score += 35;
      else if (card.rank === 2) score += 30;
    } else {
      // Save 7 slightly for defense unless we have duplicates or many cards of that suit
      if (card.rank === 7) score += 6;
      else if (card.rank === 6) score += 12;
      else if (card.rank === 2) score += 16;
      else score += 18; // Dump regular cards first
    }

    // Slight preference for higher face cards first
    score += card.rank * 0.3;
    return score;
  };

  const best = [...playable].sort((a, b) => scoreCard(b) - scoreCard(a))[0];
  return { type: 'PLAY_CARD', cardId: best.id };
}
