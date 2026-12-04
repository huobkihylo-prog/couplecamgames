import type { RoomSeatIndex } from '../types/duoplay';
import {
  MIRAGE_ACCUSATION_REVEAL_MS,
  MIRAGE_HAND_SIZE,
  MIRAGE_MASKS,
  MIRAGE_MAX_PLAY_CARDS,
  MIRAGE_RELICS,
  MIRAGE_ROUND_INTRO_MS,
  MIRAGE_STARTING_SEALS,
  MIRAGE_TURN_DURATION_MS,
  type MirageAction,
  type MirageCard,
  type MirageCardType,
  type MirageMaskId,
  type MirageParticipantInit,
  type MiragePlayerState,
  type MirageRelicType,
  type MirageState,
} from './mirageTypes';

export const MIRAGE_DECK_SPEC: readonly { type: MirageCardType; count: number }[] = [
  { type: 'sun', count: 6 },
  { type: 'moon', count: 6 },
  { type: 'star', count: 6 },
  { type: 'crown', count: 2 },
];

export function makeMiragePlayerId(seat: number): string {
  const safe = Math.max(0, Math.min(3, Math.trunc(seat)));
  return `seat-${safe}`;
}

export function sanitizeMirageMask(value: unknown, fallbackIndex = 0): MirageMaskId {
  if (value === 'falcon' || value === 'cobra' || value === 'lion' || value === 'phoenix') {
    return value;
  }
  return MIRAGE_MASKS[Math.abs(fallbackIndex) % MIRAGE_MASKS.length];
}

/** Deterministic Mulberry32 PRNG */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Creates and shuffles the exact 20-card Royal Relic Deck:
 * 6x Gold Sun, 6x Silver Moon, 6x Emerald Star, 2x Royal Crown (Wildcard).
 */
export function createRoyalRelicDeck(seed: number, round = 1): MirageCard[] {
  const deck: MirageCard[] = [];
  let seq = 0;
  for (const spec of MIRAGE_DECK_SPEC) {
    for (let i = 0; i < spec.count; i += 1) {
      deck.push({
        id: `r${round}-${spec.type}-${seq++}`,
        type: spec.type,
      });
    }
  }
  const rng = mulberry32(seed ^ (round * 2654435761));
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  return deck;
}

export function pickTargetRelic(seed: number, round: number, prevRelic?: MirageRelicType): MirageRelicType {
  const rng = mulberry32((seed + round * 1013904223) >>> 0);
  const candidates = prevRelic
    ? MIRAGE_RELICS.filter((r) => r !== prevRelic)
    : MIRAGE_RELICS;
  const idx = Math.floor(rng() * candidates.length);
  return candidates[idx] ?? 'sun';
}

export function isCardMatchingRelic(card: MirageCard, targetRelic: MirageRelicType): boolean {
  return card.type === targetRelic || card.type === 'crown';
}

export function getAlivePlayers(state: MirageState): MiragePlayerState[] {
  return state.players.filter((p) => !p.eliminated && p.seals > 0);
}

export function findPlayerIndexBySeat(state: MirageState, seat: RoomSeatIndex): number {
  return state.players.findIndex((p) => p.seat === seat);
}

function dealRoundHands(
  players: MiragePlayerState[],
  seed: number,
  round: number,
): MiragePlayerState[] {
  const deck = createRoyalRelicDeck(seed, round);
  let cursor = 0;
  return players.map((p) => {
    if (p.eliminated || p.seals <= 0) {
      return {
        ...p,
        eliminated: true,
        seals: 0,
        safeThisRound: false,
        hand: [],
      };
    }
    const hand = deck.slice(cursor, cursor + MIRAGE_HAND_SIZE);
    cursor += MIRAGE_HAND_SIZE;
    return {
      ...p,
      safeThisRound: false,
      hand,
    };
  });
}

function findNextEligibleTurnIndex(
  players: MiragePlayerState[],
  fromIndex: number,
  requireCards: boolean,
): number {
  const total = players.length;
  for (let step = 1; step <= total; step += 1) {
    const idx = (fromIndex + step) % total;
    const candidate = players[idx];
    if (!candidate || candidate.eliminated || candidate.seals <= 0) continue;
    if (requireCards && (candidate.safeThisRound || candidate.hand.length === 0)) continue;
    return idx;
  }
  return -1;
}

export interface CreateMirageOptions {
  skipPreMatch?: boolean;
  seed?: number;
  matchId?: string;
}

export function createInitialMirageState(
  participants: readonly MirageParticipantInit[],
  nowMs = Date.now(),
  options: CreateMirageOptions = {},
): MirageState {
  const safeList: MirageParticipantInit[] =
    participants.length >= 2
      ? participants.slice(0, 4)
      : [
          { seat: 0, name: 'Player 1', color: 'coral', isAi: false },
          { seat: 1, name: 'AI', color: 'sage', isAi: true },
        ];

  const seed = options.seed ?? ((nowMs ^ (safeList.length * 0x9e3779b9)) >>> 0);
  const matchId = options.matchId ?? `mirage-${nowMs}-${(seed & 0xffff).toString(36)}`;
  const targetRelic = pickTargetRelic(seed, 1);

  const usedMasks = new Set<MirageMaskId>();
  const rawPlayers: MiragePlayerState[] = safeList.map((p, idx) => {
    let chosenMask = sanitizeMirageMask(p.mask, idx);
    if (usedMasks.has(chosenMask)) {
      chosenMask =
        MIRAGE_MASKS.find((m) => !usedMasks.has(m)) ?? chosenMask;
    }
    usedMasks.add(chosenMask);
    return {
      seat: p.seat,
      id: makeMiragePlayerId(p.seat),
      name: p.name.trim().slice(0, 24) || `Player ${idx + 1}`,
      color: p.color,
      mask: chosenMask,
      isAi: Boolean(p.isAi),
      seals: MIRAGE_STARTING_SEALS,
      eliminated: false,
      safeThisRound: false,
      ready: Boolean(p.isAi || options.skipPreMatch),
      hand: [],
    };
  });

  const dealtPlayers = dealRoundHands(rawPlayers, seed, 1);
  const phase = options.skipPreMatch ? 'round_intro' : 'pre_match';
  const phaseDeadline = options.skipPreMatch ? nowMs + MIRAGE_ROUND_INTRO_MS : 0;

  return {
    matchId,
    stateVersion: 1,
    turnVersion: 1,
    phase,
    round: 1,
    targetRelic,
    players: dealtPlayers,
    currentTurnIndex: 0,
    roundStarterIndex: 0,
    lastPlay: null,
    tablePileCount: 0,
    accusation: null,
    eliminationOrder: [],
    winnerSeat: null,
    turnDeadline: 0,
    phaseDeadline,
    rngSeed: seed,
    updatedAt: nowMs,
  };
}

function bumpVersion(state: MirageState, nowMs: number): {
  stateVersion: number;
  turnVersion: number;
  updatedAt: number;
} {
  const nextVer = Math.max(state.stateVersion, state.turnVersion) + 1;
  return {
    stateVersion: nextVer,
    turnVersion: nextVer,
    updatedAt: nowMs,
  };
}

/**
 * Updates a player's chosen Royal Mask Crest during `pre_match`.
 */
export function selectMirageMask(
  state: MirageState,
  seat: RoomSeatIndex,
  mask: MirageMaskId,
  nowMs = Date.now(),
): MirageState {
  if (state.phase !== 'pre_match') return state;
  const idx = findPlayerIndexBySeat(state, seat);
  if (idx < 0) return state;
  const cleanMask = sanitizeMirageMask(mask, idx);
  if (state.players[idx].mask === cleanMask) return state;

  const prevMask = state.players[idx].mask;
  const players = state.players.map((p, i) => {
    if (i === idx) return { ...p, mask: cleanMask };
    if (p.mask === cleanMask) return { ...p, mask: prevMask };
    return p;
  });
  return {
    ...state,
    ...bumpVersion(state, nowMs),
    players,
  };
}

/**
 * Confirms pre-match setup for a seat.
 * If host/solo confirms OR all human players are ready, transitions into `round_intro`.
 */
export function confirmMiragePreMatch(
  state: MirageState,
  seat: RoomSeatIndex,
  options: { mask?: MirageMaskId; forceStart?: boolean } = {},
  nowMs = Date.now(),
): MirageState {
  if (state.phase !== 'pre_match') return state;
  const idx = findPlayerIndexBySeat(state, seat);
  if (idx < 0) return state;

  const prevMask = state.players[idx].mask;
  const nextMask = options.mask ? sanitizeMirageMask(options.mask, idx) : prevMask;
  const players = state.players.map((p, i) => {
    if (i === idx) {
      return {
        ...p,
        mask: nextMask,
        ready: true,
      };
    }
    if (nextMask !== prevMask && p.mask === nextMask) {
      return {
        ...p,
        mask: prevMask,
      };
    }
    return p;
  });

  const allHumansReady = players.every((p) => p.isAi || p.ready);
  const shouldStart = Boolean(options.forceStart || allHumansReady);

  if (!shouldStart) {
    return {
      ...state,
      ...bumpVersion(state, nowMs),
      players,
    };
  }

  return {
    ...state,
    ...bumpVersion(state, nowMs),
    players: players.map((p) => ({ ...p, ready: true })),
    phase: 'round_intro',
    phaseDeadline: nowMs + MIRAGE_ROUND_INTRO_MS,
    turnDeadline: 0,
  };
}

/**
 * Transitions `round_intro` -> `playing` and starts the 25-second turn timer.
 */
export function advanceRoundIntroToPlaying(
  state: MirageState,
  nowMs = Date.now(),
): MirageState {
  if (state.phase !== 'round_intro') return state;
  return {
    ...state,
    ...bumpVersion(state, nowMs),
    phase: 'playing',
    phaseDeadline: 0,
    turnDeadline: nowMs + MIRAGE_TURN_DURATION_MS,
  };
}

/**
 * Zero-deadlock guarantee:
 * Returns `true` when the active player MUST call KEDBA ! on `lastPlay`
 * (either because they have 0 cards left, or because every other alive player has already emptied their hand).
 */
export function isMustCallKedba(state: MirageState, seat: RoomSeatIndex): boolean {
  if (state.phase !== 'playing' || !state.lastPlay) return false;
  const current = state.players[state.currentTurnIndex];
  if (!current || current.seat !== seat || current.eliminated) return false;
  if (state.lastPlay.playerSeat === seat) return false;

  if (current.hand.length === 0) return true;

  const aliveWithCards = state.players.filter(
    (p) => !p.eliminated && p.seals > 0 && p.hand.length > 0,
  );
  return aliveWithCards.length <= 1 && aliveWithCards[0]?.seat === seat;
}

export function canCallKedba(state: MirageState, seat: RoomSeatIndex): boolean {
  if (state.phase !== 'playing' || !state.lastPlay) return false;
  const current = state.players[state.currentTurnIndex];
  if (!current || current.seat !== seat || current.eliminated) return false;
  return state.lastPlay.playerSeat !== seat;
}

/**
 * Active player places 1–3 cards face-down, automatically declaring `state.targetRelic`.
 */
export function applyPlayCards(
  state: MirageState,
  actorSeat: RoomSeatIndex,
  cardIds: readonly string[],
  nowMs = Date.now(),
): MirageState {
  if (state.phase !== 'playing') return state;
  const actorIdx = state.currentTurnIndex;
  const actor = state.players[actorIdx];
  if (!actor || actor.seat !== actorSeat || actor.eliminated) return state;
  if (isMustCallKedba(state, actorSeat)) return state;

  const uniqueIds = Array.from(new Set(cardIds)).slice(0, MIRAGE_MAX_PLAY_CARDS);
  if (uniqueIds.length < 1 || uniqueIds.length > MIRAGE_MAX_PLAY_CARDS) return state;

  const playedCards: MirageCard[] = [];
  for (const cid of uniqueIds) {
    const found = actor.hand.find((c) => c.id === cid);
    if (!found) return state;
    playedCards.push(found);
  }

  const playedIdSet = new Set(uniqueIds);
  const remainingHand = actor.hand.filter((c) => !playedIdSet.has(c.id));
  const actorSafe = remainingHand.length === 0;

  const nextPlayers = state.players.map((p, i) =>
    i === actorIdx
      ? {
          ...p,
          hand: remainingHand,
          safeThisRound: actorSafe,
        }
      : p,
  );

  // Pick next alive player who still holds cards; if none remain (last player just emptied),
  // pick the next alive player in turn order so they can immediately challenge with KEDBA!
  let nextTurnIdx = findNextEligibleTurnIndex(nextPlayers, actorIdx, true);
  if (nextTurnIdx < 0) {
    nextTurnIdx = findNextEligibleTurnIndex(nextPlayers, actorIdx, false);
  }
  if (nextTurnIdx < 0) {
    nextTurnIdx = actorIdx;
  }

  return {
    ...state,
    ...bumpVersion(state, nowMs),
    players: nextPlayers,
    currentTurnIndex: nextTurnIdx,
    lastPlay: {
      playerSeat: actor.seat,
      playerId: actor.id,
      playerName: actor.name,
      cards: playedCards,
      count: playedCards.length,
      declaredRelic: state.targetRelic,
    },
    tablePileCount: state.tablePileCount + playedCards.length,
    turnDeadline: nowMs + MIRAGE_TURN_DURATION_MS,
  };
}

/**
 * Active player slams "KEDBA !" to expose the previous player's face-down cards.
 * Evaluates truth (`card.type === targetRelic || card.type === 'crown'`), shatters 1 Royal Seal
 * from the loser, records elimination if seals hit 0, and enters `accusation_reveal`.
 */
export function applyCallKedba(
  state: MirageState,
  accuserSeat: RoomSeatIndex,
  nowMs = Date.now(),
): MirageState {
  if (!canCallKedba(state, accuserSeat) || !state.lastPlay) return state;

  const accuserIdx = findPlayerIndexBySeat(state, accuserSeat);
  const accusedIdx = findPlayerIndexBySeat(state, state.lastPlay.playerSeat);
  if (accuserIdx < 0 || accusedIdx < 0) return state;

  const accuser = state.players[accuserIdx];
  const accused = state.players[accusedIdx];
  const isTruth = state.lastPlay.cards.every((c) =>
    isCardMatchingRelic(c, state.targetRelic),
  );

  const loserIdx = isTruth ? accuserIdx : accusedIdx;
  const loser = state.players[loserIdx];
  const nextSeals = Math.max(0, loser.seals - 1);
  const loserEliminated = nextSeals === 0;

  const nextPlayers = state.players.map((p, i) =>
    i === loserIdx
      ? {
          ...p,
          seals: nextSeals,
          eliminated: loserEliminated,
        }
      : p,
  );

  const nextEliminationOrder =
    loserEliminated && !state.eliminationOrder.includes(loser.seat)
      ? [...state.eliminationOrder, loser.seat]
      : state.eliminationOrder;

  return {
    ...state,
    ...bumpVersion(state, nowMs),
    phase: 'accusation_reveal',
    players: nextPlayers,
    eliminationOrder: nextEliminationOrder,
    accusation: {
      accuserSeat: accuser.seat,
      accuserId: accuser.id,
      accuserName: accuser.name,
      accusedSeat: accused.seat,
      accusedId: accused.id,
      accusedName: accused.name,
      cards: [...state.lastPlay.cards],
      targetRelic: state.targetRelic,
      isTruth,
      loserSeat: loser.seat,
      loserId: loser.id,
      loserName: loser.name,
      loserSealsAfter: nextSeals,
      loserEliminated,
    },
    turnDeadline: 0,
    phaseDeadline: nowMs + MIRAGE_ACCUSATION_REVEAL_MS,
  };
}

/**
 * Transitions `accusation_reveal` -> either `game_over` (when <= 1 survivor remains)
 * or starts the next round in `round_intro` with a freshly shuffled 20-card Royal Relic Deck.
 */
export function advanceAfterAccusation(
  state: MirageState,
  nowMs = Date.now(),
): MirageState {
  if (state.phase !== 'accusation_reveal') return state;

  const alive = getAlivePlayers(state);
  if (alive.length <= 1) {
    const winner = alive[0] ?? state.players[0];
    return {
      ...state,
      ...bumpVersion(state, nowMs),
      phase: 'game_over',
      winnerSeat: winner ? winner.seat : null,
      phaseDeadline: 0,
      turnDeadline: 0,
    };
  }

  const nextRound = state.round + 1;
  const nextRelic = pickTargetRelic(state.rngSeed, nextRound, state.targetRelic);
  const dealtPlayers = dealRoundHands(state.players, state.rngSeed, nextRound);

  // Winner of the showdown starts the next round if alive; otherwise next alive player after loser.
  let starterIdx = -1;
  if (state.accusation) {
    const preferredSeat = state.accusation.isTruth
      ? state.accusation.accusedSeat
      : state.accusation.accuserSeat;
    const preferredIdx = dealtPlayers.findIndex(
      (p) => p.seat === preferredSeat && !p.eliminated && p.seals > 0,
    );
    if (preferredIdx >= 0) {
      starterIdx = preferredIdx;
    } else {
      const loserIdx = dealtPlayers.findIndex((p) => p.seat === state.accusation?.loserSeat);
      starterIdx = findNextEligibleTurnIndex(dealtPlayers, Math.max(0, loserIdx), false);
    }
  }
  if (starterIdx < 0) {
    starterIdx = dealtPlayers.findIndex((p) => !p.eliminated && p.seals > 0);
  }
  if (starterIdx < 0) starterIdx = 0;

  return {
    ...state,
    ...bumpVersion(state, nowMs),
    phase: 'round_intro',
    round: nextRound,
    targetRelic: nextRelic,
    players: dealtPlayers,
    currentTurnIndex: starterIdx,
    roundStarterIndex: starterIdx,
    lastPlay: null,
    tablePileCount: 0,
    accusation: null,
    phaseDeadline: nowMs + MIRAGE_ROUND_INTRO_MS,
    turnDeadline: 0,
  };
}

/**
 * Deterministic 25-second AFK timeout fallback so matches never freeze.
 * Calls KEDBA! if mandatory, otherwise auto-plays 1 card (preferring a matching relic if available).
 */
export function applyTurnTimeoutFallback(
  state: MirageState,
  nowMs = Date.now(),
): MirageState {
  if (state.phase !== 'playing') return state;
  const actor = state.players[state.currentTurnIndex];
  if (!actor || actor.eliminated) return state;

  if (isMustCallKedba(state, actor.seat) || actor.hand.length === 0) {
    return applyCallKedba(state, actor.seat, nowMs);
  }

  const preferred =
    actor.hand.find((c) => isCardMatchingRelic(c, state.targetRelic)) ?? actor.hand[0];
  return applyPlayCards(state, actor.seat, [preferred.id], nowMs);
}

/**
 * Smart AI decision engine for Solo vs AI bots.
 * Plays believable 1–2 card truthful sets, executes ~28% calculated bluffs (or 100% when holding 0 matches),
 * and accurately calls KEDBA ! when counts or held relics make the opponent's declaration suspicious.
 */
export function chooseMirageAiAction(
  state: MirageState,
  aiSeat: RoomSeatIndex,
): Extract<MirageAction, { type: 'PLAY_CARDS' } | { type: 'CALL_KEDBA' }> | null {
  if (state.phase !== 'playing') return null;
  const actor = state.players[state.currentTurnIndex];
  if (!actor || actor.seat !== aiSeat || actor.eliminated) return null;

  if (isMustCallKedba(state, aiSeat)) {
    return { type: 'CALL_KEDBA' };
  }

  const rng = mulberry32((state.rngSeed ^ (state.turnVersion * 7919) ^ (aiSeat * 131)) >>> 0);
  const matching = actor.hand.filter((c) => isCardMatchingRelic(c, state.targetRelic));
  const nonMatching = actor.hand.filter((c) => !isCardMatchingRelic(c, state.targetRelic));

  // 1. Evaluate whether to slam KEDBA ! on the previous play
  if (state.lastPlay && state.lastPlay.playerSeat !== aiSeat) {
    let accuseChance = 0.14;
    if (state.lastPlay.count === 3) accuseChance += 0.34;
    else if (state.lastPlay.count === 2) accuseChance += 0.11;

    // Card counting: there are only 8 matching cards in the entire 20-card deck (6 relic + 2 crowns)
    const heldMatches = matching.length;
    if (heldMatches >= 4 && state.lastPlay.count >= 2) accuseChance += 0.45;
    else if (heldMatches >= 3 && state.lastPlay.count >= 2) accuseChance += 0.28;
    else if (heldMatches >= 3 && state.lastPlay.count === 3) accuseChance += 0.5;

    // If opponent just emptied their hand, challenge more aggressively
    const accused = state.players.find((p) => p.seat === state.lastPlay?.playerSeat);
    if (accused && accused.hand.length === 0) {
      accuseChance += 0.24;
    }

    // If AI has 0 matching cards and only 1 seal left, calling KEDBA can be smarter than reckless bluffing
    if (heldMatches === 0 && state.lastPlay.count >= 2) {
      accuseChance += 0.12;
    }

    const cappedChance = Math.min(0.88, accuseChance);
    if (rng() < cappedChance) {
      return { type: 'CALL_KEDBA' };
    }
  }

  if (actor.hand.length === 0) {
    return state.lastPlay ? { type: 'CALL_KEDBA' } : null;
  }

  // 2. Decide whether to play truthfully or execute a calculated bluff
  const regularMatches = matching.filter((c) => c.type === state.targetRelic);
  const crowns = matching.filter((c) => c.type === 'crown');
  const orderedMatches = [...regularMatches, ...crowns];

  const wantsBluff = orderedMatches.length === 0 || (nonMatching.length > 0 && rng() < 0.28);

  if (!wantsBluff && orderedMatches.length > 0) {
    // Truthful 1 or 2 card play (occasionally 3 if holding 3+ matches)
    const maxPlay = Math.min(orderedMatches.length, MIRAGE_MAX_PLAY_CARDS);
    let count = 1;
    if (maxPlay >= 2 && rng() < 0.52) count = 2;
    if (maxPlay === 3 && rng() < 0.22) count = 3;
    return {
      type: 'PLAY_CARDS',
      cardIds: orderedMatches.slice(0, count).map((c) => c.id),
    };
  }

  // Calculated bluff: 1 card most often, sometimes 2 cards mixing or pure bluff
  const bluffPool = nonMatching.length > 0 ? nonMatching : actor.hand;
  const chosen: MirageCard[] = [bluffPool[Math.floor(rng() * bluffPool.length)]];

  if (actor.hand.length >= 2 && rng() < 0.36) {
    const remaining = actor.hand.filter((c) => c.id !== chosen[0].id);
    if (remaining.length > 0) {
      // Mix in a second card to sell the bluff
      const second = remaining[Math.floor(rng() * remaining.length)];
      chosen.push(second);
    }
  }

  return {
    type: 'PLAY_CARDS',
    cardIds: chosen.map((c) => c.id),
  };
}

/**
 * Single authoritative action reducer used by both Solo mode and Multiplayer transactions.
 */
export function applyMirageAction(
  state: MirageState,
  actorSeat: RoomSeatIndex,
  action: MirageAction,
  options: { isHostOrAi?: boolean; nowMs?: number } = {},
): MirageState {
  const nowMs = options.nowMs ?? Date.now();
  switch (action.type) {
    case 'SELECT_MASK':
      return selectMirageMask(state, actorSeat, action.mask, nowMs);
    case 'CONFIRM_PRE_MATCH':
      return confirmMiragePreMatch(
        state,
        actorSeat,
        { mask: action.mask, forceStart: Boolean(options.isHostOrAi) },
        nowMs,
      );
    case 'ADVANCE_ROUND_INTRO':
      return advanceRoundIntroToPlaying(state, nowMs);
    case 'PLAY_CARDS':
      return applyPlayCards(state, actorSeat, action.cardIds, nowMs);
    case 'CALL_KEDBA':
      return applyCallKedba(state, actorSeat, nowMs);
    case 'ADVANCE_AFTER_ACCUSATION':
      return advanceAfterAccusation(state, nowMs);
    case 'TIMEOUT_FALLBACK':
      return applyTurnTimeoutFallback(state, nowMs);
    case 'REMATCH': {
      const participants: MirageParticipantInit[] = state.players.map((p) => ({
        seat: p.seat,
        name: p.name,
        color: p.color,
        isAi: p.isAi,
        mask: p.mask,
      }));
      return createInitialMirageState(participants, nowMs, {
        skipPreMatch: false,
      });
    }
    default:
      return state;
  }
}

/**
 * Returns ranked podium seats `[1st, 2nd, 3rd?, 4th?]` for Victory Modal, Scoreboard, and VIP Coins.
 */
export function getMiragePodiumSeats(state: MirageState): RoomSeatIndex[] {
  const ranked: RoomSeatIndex[] = [];
  if (state.winnerSeat !== null) {
    ranked.push(state.winnerSeat);
  }
  for (let i = state.eliminationOrder.length - 1; i >= 0; i -= 1) {
    const seat = state.eliminationOrder[i] as RoomSeatIndex;
    if (!ranked.includes(seat)) {
      ranked.push(seat);
    }
  }
  const leftovers = [...state.players]
    .filter((p) => !ranked.includes(p.seat))
    .sort((a, b) => b.seals - a.seals || a.seat - b.seat);
  for (const p of leftovers) {
    ranked.push(p.seat);
  }
  return ranked;
}
