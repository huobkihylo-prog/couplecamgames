import {
  ALL_CARDS_BY_ID,
  CHANCE_CARDS,
  COLOR_GROUP_META,
  COMMUNITY_CHEST_CARDS,
  isOwnableSpace,
  MONOPOLY_BOARD_SIZE,
  MONOPOLY_GO_SALARY,
  MONOPOLY_JAIL_FINE,
  MONOPOLY_JAIL_SPACE,
  MONOPOLY_SPACES,
  MONOPOLY_STARTING_CASH,
  RAILROAD_SPACES,
  UTILITY_SPACES,
} from './monopolyData';
import {
  MONOPOLY_SEAT_IDS,
  MONOPOLY_TOKEN_ORDER,
  type MonopolyAction,
  type MonopolyCard,
  type MonopolyColorGroup,
  type MonopolyPlayerId,
  type MonopolyPlayerState,
  type MonopolySpace,
  type MonopolyState,
  type MonopolyTokenId,
} from './monopolyTypes';

export function getPlayerOrder(state: MonopolyState): MonopolyPlayerId[] {
  if (Array.isArray(state.playerOrder) && state.playerOrder.length >= 2) {
    return state.playerOrder;
  }
  return Object.keys(state.players) as MonopolyPlayerId[];
}

export function getActiveMonopolyPlayers(state: MonopolyState): MonopolyPlayerId[] {
  return getPlayerOrder(state).filter((id) => Boolean(state.players[id] && !state.players[id].bankrupt));
}

export function getActiveOpponents(
  state: MonopolyState,
  playerId: MonopolyPlayerId,
): MonopolyPlayerId[] {
  return getActiveMonopolyPlayers(state).filter((id) => id !== playerId);
}

export function getNextActivePlayer(
  state: MonopolyState,
  currentId: MonopolyPlayerId,
): MonopolyPlayerId {
  const order = getPlayerOrder(state);
  const startIdx = order.indexOf(currentId);
  if (startIdx === -1) {
    return getActiveMonopolyPlayers(state)[0] ?? order[0] ?? 'host';
  }
  for (let offset = 1; offset <= order.length; offset += 1) {
    const candidate = order[(startIdx + offset) % order.length];
    if (state.players[candidate] && !state.players[candidate].bankrupt) {
      return candidate;
    }
  }
  return currentId;
}

export function getOpponent(
  playerId: MonopolyPlayerId,
  state?: MonopolyState,
): MonopolyPlayerId {
  if (state) {
    return getNextActivePlayer(state, playerId);
  }
  return playerId === 'host' ? 'guest' : 'host';
}

function seededShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let s = (seed >>> 0) || 123456789;
  for (let i = arr.length - 1; i > 0; i -= 1) {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export interface MonopolyParticipantInit {
  id?: MonopolyPlayerId;
  name: string;
  token?: MonopolyTokenId;
}

/**
 * Creates a classic Monopoly match for 2, 3, or 4 players.
 * Every player begins on GO (index 0) with $1,500 and a unique 3D token.
 */
export function createInitialMonopolyStateForPlayers(
  participants: MonopolyParticipantInit[],
  seed: number = Date.now(),
): MonopolyState {
  const clamped = participants.slice(0, 4);
  const safeList: MonopolyParticipantInit[] =
    clamped.length >= 2
      ? clamped
      : [
          clamped[0] ?? { id: 'host', name: 'Player 1', token: 'hat' },
          { id: 'guest', name: 'Player 2', token: 'car' },
        ];

  const usedTokens = new Set<MonopolyTokenId>();
  const playerOrder: MonopolyPlayerId[] = [];
  const players: Record<string, MonopolyPlayerState> = {};

  safeList.forEach((p, idx) => {
    const id: MonopolyPlayerId = p.id ?? MONOPOLY_SEAT_IDS[idx] ?? 'host';
    let token: MonopolyTokenId = p.token ?? MONOPOLY_TOKEN_ORDER[idx % MONOPOLY_TOKEN_ORDER.length];
    if (usedTokens.has(token)) {
      token = MONOPOLY_TOKEN_ORDER.find((t) => !usedTokens.has(t)) ?? token;
    }
    usedTokens.add(token);

    const cleanName = p.name.trim().slice(0, 24) || `Player ${idx + 1}`;
    playerOrder.push(id);
    players[id] = {
      id,
      name: cleanName,
      token,
      cash: MONOPOLY_STARTING_CASH,
      position: 0,
      inJail: false,
      jailTurns: 0,
      getOutOfJailCards: 0,
      bankrupt: false,
    };
  });

  const chanceDeck = seededShuffle(
    CHANCE_CARDS.map((c) => c.id),
    seed ^ 0x9e3779b9,
  );
  const chestDeck = seededShuffle(
    COMMUNITY_CHEST_CARDS.map((c) => c.id),
    seed ^ 0x85ebca6b,
  );

  const firstId = playerOrder[0];
  const namesSummary = playerOrder.map((id) => players[id].name).join(' · ');

  return {
    matchId: `mono-${seed}-${Math.random().toString(36).slice(2, 7)}`,
    stateVersion: 1,
    playerOrder,
    turn: firstId,
    phase: 'WAIT_ROLL',
    dice: null,
    diceRollSeq: 0,
    doublesCount: 0,
    hasRolledThisTurn: false,
    extraRollPending: false,
    players,
    ownership: {},
    houses: {},
    mortgaged: {},
    chanceDeck,
    chestDeck,
    pendingSpaceIndex: null,
    auction: null,
    trade: null,
    debt: null,
    lastCard: null,
    lastMoveAnim: null,
    lastEventText: `${players[firstId].name} — GO ($1,500)`,
    eventLog: [`${namesSummary} ($1,500)`],
    winner: null,
    winReason: null,
    turnCount: 1,
    updatedAt: Date.now(),
  };
}

export function createInitialMonopolyState(
  hostName: string,
  guestName: string,
  hostToken: MonopolyTokenId = 'hat',
  guestToken: MonopolyTokenId = 'car',
  seed: number = Date.now(),
): MonopolyState {
  return createInitialMonopolyStateForPlayers(
    [
      { id: 'host', name: hostName.trim().slice(0, 24) || 'Host', token: hostToken },
      { id: 'guest', name: guestName.trim().slice(0, 24) || 'Guest', token: guestToken },
    ],
    seed,
  );
}

export function shouldAcceptIncomingMonopolyState(
  local: MonopolyState | null,
  incoming: MonopolyState | null,
): boolean {
  if (!incoming) return false;
  if (!local) return true;
  if (incoming.matchId !== local.matchId) return true;
  return incoming.stateVersion > local.stateVersion;
}

export function getSpace(index: number): MonopolySpace {
  const safe = ((index % MONOPOLY_BOARD_SIZE) + MONOPOLY_BOARD_SIZE) % MONOPOLY_BOARD_SIZE;
  return MONOPOLY_SPACES[safe];
}

export function getOwnedSpaces(state: MonopolyState, playerId: MonopolyPlayerId): number[] {
  const res: number[] = [];
  for (const [k, owner] of Object.entries(state.ownership)) {
    if (owner === playerId) {
      res.push(Number(k));
    }
  }
  return res.sort((a, b) => a - b);
}

export function ownsFullColorGroup(
  state: MonopolyState,
  playerId: MonopolyPlayerId,
  group: MonopolyColorGroup,
): boolean {
  const spaces = COLOR_GROUP_META[group].spaces;
  return spaces.every((idx) => state.ownership[String(idx)] === playerId);
}

export function colorGroupHasAnyHouses(
  state: MonopolyState,
  group: MonopolyColorGroup,
): boolean {
  return COLOR_GROUP_META[group].spaces.some((idx) => (state.houses[String(idx)] ?? 0) > 0);
}

export function colorGroupHasAnyMortgaged(
  state: MonopolyState,
  group: MonopolyColorGroup,
): boolean {
  return COLOR_GROUP_META[group].spaces.some((idx) => Boolean(state.mortgaged[String(idx)]));
}

export function getUnmortgageCost(space: MonopolySpace): number {
  const base = space.mortgageValue ?? 0;
  return Math.ceil((base * 11) / 10);
}

export function calculateRent(
  state: MonopolyState,
  spaceIndex: number,
  diceTotal: number,
  options?: { railroadMultiplier?: number; utilityMultiplier?: number },
): number {
  const space = getSpace(spaceIndex);
  const key = String(space.index);
  const owner = state.ownership[key];
  if (!owner) return 0;
  if (state.mortgaged[key]) return 0;

  if (space.type === 'street' && space.rents && space.colorGroup) {
    const houseCount = Math.min(5, Math.max(0, state.houses[key] ?? 0));
    if (houseCount > 0) {
      return space.rents[houseCount];
    }
    const hasMonopoly = ownsFullColorGroup(state, owner, space.colorGroup);
    return hasMonopoly ? space.rents[0] * 2 : space.rents[0];
  }

  if (space.type === 'railroad') {
    const count = RAILROAD_SPACES.filter((idx) => state.ownership[String(idx)] === owner).length;
    const base = 25 * Math.pow(2, Math.max(0, count - 1));
    return base * (options?.railroadMultiplier ?? 1);
  }

  if (space.type === 'utility') {
    const count = UTILITY_SPACES.filter((idx) => state.ownership[String(idx)] === owner).length;
    const mult = options?.utilityMultiplier ?? (count >= 2 ? 10 : 4);
    return Math.max(1, diceTotal) * mult;
  }

  return 0;
}

export function canBuildHouse(
  state: MonopolyState,
  playerId: MonopolyPlayerId,
  spaceIndex: number,
): boolean {
  if (state.phase === 'GAME_OVER') return false;
  const player = state.players[playerId];
  if (!player || player.bankrupt) return false;
  const space = getSpace(spaceIndex);
  if (space.type !== 'street' || !space.colorGroup || !space.houseCost) return false;
  const key = String(spaceIndex);
  if (state.ownership[key] !== playerId) return false;
  if (!ownsFullColorGroup(state, playerId, space.colorGroup)) return false;
  if (colorGroupHasAnyMortgaged(state, space.colorGroup)) return false;

  const currentHouses = state.houses[key] ?? 0;
  if (currentHouses >= 5) return false;

  const groupSpaces = COLOR_GROUP_META[space.colorGroup].spaces;
  const minHouses = Math.min(...groupSpaces.map((idx) => state.houses[String(idx)] ?? 0));
  if (currentHouses > minHouses) return false;

  return player.cash >= space.houseCost;
}

export function canSellHouse(
  state: MonopolyState,
  playerId: MonopolyPlayerId,
  spaceIndex: number,
): boolean {
  if (state.phase === 'GAME_OVER') return false;
  const player = state.players[playerId];
  if (!player || player.bankrupt) return false;
  const space = getSpace(spaceIndex);
  if (space.type !== 'street' || !space.colorGroup || !space.houseCost) return false;
  const key = String(spaceIndex);
  if (state.ownership[key] !== playerId) return false;

  const currentHouses = state.houses[key] ?? 0;
  if (currentHouses <= 0) return false;

  const groupSpaces = COLOR_GROUP_META[space.colorGroup].spaces;
  const maxHouses = Math.max(...groupSpaces.map((idx) => state.houses[String(idx)] ?? 0));
  return currentHouses === maxHouses;
}

export function canMortgageProperty(
  state: MonopolyState,
  playerId: MonopolyPlayerId,
  spaceIndex: number,
): boolean {
  if (state.phase === 'GAME_OVER') return false;
  const player = state.players[playerId];
  if (!player || player.bankrupt) return false;
  const space = getSpace(spaceIndex);
  if (!isOwnableSpace(space)) return false;
  const key = String(spaceIndex);
  if (state.ownership[key] !== playerId) return false;
  if (state.mortgaged[key]) return false;
  if (space.type === 'street' && space.colorGroup && colorGroupHasAnyHouses(state, space.colorGroup)) {
    return false;
  }
  return true;
}

export function canUnmortgageProperty(
  state: MonopolyState,
  playerId: MonopolyPlayerId,
  spaceIndex: number,
): boolean {
  if (state.phase === 'GAME_OVER') return false;
  const player = state.players[playerId];
  if (!player || player.bankrupt) return false;
  const space = getSpace(spaceIndex);
  if (!isOwnableSpace(space)) return false;
  const key = String(spaceIndex);
  if (state.ownership[key] !== playerId) return false;
  if (!state.mortgaged[key]) return false;
  return player.cash >= getUnmortgageCost(space);
}

export function isPropertyTradeable(
  state: MonopolyState,
  ownerId: MonopolyPlayerId,
  spaceIndex: number,
): boolean {
  const player = state.players[ownerId];
  if (!player || player.bankrupt) return false;
  const space = getSpace(spaceIndex);
  if (!isOwnableSpace(space)) return false;
  if (state.ownership[String(spaceIndex)] !== ownerId) return false;
  if (space.type === 'street' && space.colorGroup && colorGroupHasAnyHouses(state, space.colorGroup)) {
    return false;
  }
  return true;
}

export function calculatePlayerNetWorth(state: MonopolyState, playerId: MonopolyPlayerId): number {
  const player = state.players[playerId];
  if (!player) return 0;
  let total = player.cash;
  for (const idx of getOwnedSpaces(state, playerId)) {
    const space = getSpace(idx);
    const key = String(idx);
    if (state.mortgaged[key]) {
      total += space.mortgageValue ?? 0;
    } else {
      total += space.price ?? 0;
    }
    const h = state.houses[key] ?? 0;
    if (h > 0 && space.houseCost) {
      total += h * space.houseCost;
    }
  }
  return total;
}

export function calculateMaxLiquidationCash(
  state: MonopolyState,
  playerId: MonopolyPlayerId,
): number {
  const player = state.players[playerId];
  if (!player) return 0;
  let cash = player.cash;
  for (const idx of getOwnedSpaces(state, playerId)) {
    const space = getSpace(idx);
    const key = String(idx);
    const h = state.houses[key] ?? 0;
    if (h > 0 && space.houseCost) {
      cash += h * Math.floor(space.houseCost / 2);
    }
    if (!state.mortgaged[key]) {
      cash += space.mortgageValue ?? 0;
    }
  }
  return cash;
}

function cloneState(state: MonopolyState): MonopolyState {
  const clonedPlayers: Record<string, MonopolyPlayerState> = {};
  for (const [k, p] of Object.entries(state.players)) {
    clonedPlayers[k] = { ...p };
  }
  return {
    ...state,
    playerOrder: [...getPlayerOrder(state)],
    players: clonedPlayers,
    ownership: { ...state.ownership },
    houses: { ...state.houses },
    mortgaged: { ...state.mortgaged },
    chanceDeck: [...state.chanceDeck],
    chestDeck: [...state.chestDeck],
    auction: state.auction
      ? { ...state.auction, passed: [...state.auction.passed] }
      : null,
    trade: state.trade
      ? {
          ...state.trade,
          offerSpaces: [...state.trade.offerSpaces],
          requestSpaces: [...state.trade.requestSpaces],
        }
      : null,
    debt: state.debt ? { ...state.debt } : null,
    lastCard: state.lastCard ? { ...state.lastCard } : null,
    lastMoveAnim: state.lastMoveAnim
      ? {
          ...state.lastMoveAnim,
          steps: [...state.lastMoveAnim.steps],
          ...(state.lastMoveAnim.secondarySteps
            ? { secondarySteps: [...state.lastMoveAnim.secondarySteps] }
            : {}),
        }
      : null,
    eventLog: [...state.eventLog],
  };
}

function appendLog(state: MonopolyState, text: string): void {
  const clean = text.slice(0, 190);
  state.lastEventText = clean;
  state.eventLog = [clean, ...state.eventLog].slice(0, 18);
}

function bumpVersion(state: MonopolyState): MonopolyState {
  state.stateVersion += 1;
  state.updatedAt = Date.now();
  return state;
}

function getNextPhaseAfterAction(state: MonopolyState): 'WAIT_ROLL' | 'MANAGE_TURN' {
  return state.extraRollPending && !state.players[state.turn]?.inJail ? 'WAIT_ROLL' : 'MANAGE_TURN';
}

function buildForwardSteps(from: number, to: number): { steps: number[]; passedGo: boolean } {
  const steps: number[] = [];
  let cur = from;
  let passedGo = false;
  let guard = 0;
  while (cur !== to && guard < MONOPOLY_BOARD_SIZE) {
    cur = (cur + 1) % MONOPOLY_BOARD_SIZE;
    steps.push(cur);
    if (cur === 0) passedGo = true;
    guard += 1;
  }
  return { steps, passedGo };
}

function attachSecondaryMoveAnim(
  state: MonopolyState,
  playerId: MonopolyPlayerId,
  steps: number[],
  isTeleport?: boolean,
): void {
  if (steps.length === 0) return;
  const existing = state.lastMoveAnim;
  if (existing && existing.playerId === playerId && existing.steps.length > 0 && !existing.isTeleport) {
    if (isTeleport) {
      state.lastMoveAnim = {
        ...existing,
        secondarySteps: [...steps],
        secondaryIsTeleport: true,
      };
    } else {
      const merged = existing.secondarySteps ? [...existing.secondarySteps, ...steps] : [...steps];
      state.lastMoveAnim = {
        ...existing,
        secondarySteps: merged,
      };
    }
    return;
  }

  state.lastMoveAnim = {
    id: (existing?.id ?? 0) + 1,
    playerId,
    steps: [...steps],
    ...(isTeleport ? { isTeleport: true } : {}),
  };
}

function sendPlayerToJail(
  state: MonopolyState,
  playerId: MonopolyPlayerId,
  reason: string,
  preservePrimaryAnim = false,
): void {
  const player = state.players[playerId];
  player.position = MONOPOLY_JAIL_SPACE;
  player.inJail = true;
  player.jailTurns = 0;
  state.extraRollPending = false;
  state.doublesCount = 0;
  state.pendingSpaceIndex = null;
  if (preservePrimaryAnim) {
    attachSecondaryMoveAnim(state, playerId, [MONOPOLY_JAIL_SPACE], true);
  } else {
    state.lastMoveAnim = {
      id: (state.lastMoveAnim?.id ?? 0) + 1,
      playerId,
      steps: [MONOPOLY_JAIL_SPACE],
      isTeleport: true,
    };
  }
  state.phase = 'MANAGE_TURN';
  appendLog(state, reason);
}

function chargePlayer(
  state: MonopolyState,
  debtorId: MonopolyPlayerId,
  creditor: MonopolyPlayerId | 'bank',
  amount: number,
  reason: string,
  nextPhaseAfterPaid: 'WAIT_ROLL' | 'MANAGE_TURN',
): void {
  if (amount <= 0) {
    state.phase = nextPhaseAfterPaid;
    return;
  }
  const debtor = state.players[debtorId];
  if (debtor.cash >= amount) {
    debtor.cash -= amount;
    if (creditor !== 'bank' && state.players[creditor]) {
      state.players[creditor].cash += amount;
    }
    state.debt = null;
    state.phase = nextPhaseAfterPaid;
    appendLog(state, reason);
  } else {
    state.debt = {
      debtor: debtorId,
      creditor,
      amount,
      reason,
      nextPhaseAfterPaid,
    };
    state.phase = 'RAISE_FUNDS';
    appendLog(state, `${debtor.name} (-$${amount})`);
  }
}

function drawCard(state: MonopolyState, deck: 'chance' | 'community_chest'): MonopolyCard {
  const list = deck === 'chance' ? state.chanceDeck : state.chestDeck;
  if (list.length === 0) {
    const fallback = (deck === 'chance' ? CHANCE_CARDS : COMMUNITY_CHEST_CARDS).map((c) => c.id);
    list.push(...fallback);
  }
  const cardId = list.shift()!;
  const card = ALL_CARDS_BY_ID[cardId] ?? (deck === 'chance' ? CHANCE_CARDS[0] : COMMUNITY_CHEST_CARDS[0]);
  if (card.effect !== 'get_out_of_jail_free') {
    list.push(card.id);
  }
  return card;
}

function resolveLandedSpace(
  state: MonopolyState,
  playerId: MonopolyPlayerId,
  diceTotal: number,
  options?: { railroadMultiplier?: number; utilityMultiplier?: number },
): void {
  const player = state.players[playerId];
  const space = getSpace(player.position);
  const nextPhase = getNextPhaseAfterAction(state);

  if (space.type === 'go') {
    state.phase = nextPhase;
    appendLog(state, `${player.name} → GO (+$${MONOPOLY_GO_SALARY})`);
    return;
  }

  if (space.type === 'jail') {
    state.phase = nextPhase;
    appendLog(state, `${player.name} → ${space.name}`);
    return;
  }

  if (space.type === 'free_parking') {
    state.phase = nextPhase;
    appendLog(state, `${player.name} → ${space.name}`);
    return;
  }

  if (space.type === 'go_to_jail') {
    sendPlayerToJail(state, playerId, `${player.name} → Jail!`, true);
    return;
  }

  if (space.type === 'tax') {
    const tax = space.taxAmount ?? 100;
    chargePlayer(state, playerId, 'bank', tax, `${player.name} -$${tax} (${space.name})`, nextPhase);
    return;
  }

  if (space.type === 'chance' || space.type === 'community_chest') {
    const card = drawCard(state, space.type);
    state.lastCard = {
      id: (state.lastCard?.id ?? 0) + 1,
      cardId: card.id,
      deck: card.deck,
      title: card.title,
      description: card.description,
      playerId,
    };
    applyDrawnCard(state, playerId, card, diceTotal);
    return;
  }

  const key = String(space.index);
  const owner = state.ownership[key];

  if (!owner) {
    state.pendingSpaceIndex = space.index;
    state.phase = 'BUY_OR_AUCTION';
    appendLog(state, `${player.name} → ${space.name} ($${space.price})`);
    return;
  }

  if (owner === playerId) {
    state.phase = nextPhase;
    appendLog(state, `${player.name} → ${space.name}`);
    return;
  }

  if (state.mortgaged[key]) {
    state.phase = nextPhase;
    appendLog(state, `${space.name} ($0)`);
    return;
  }

  const rent = calculateRent(state, space.index, diceTotal, options);
  const ownerName = state.players[owner]?.name ?? owner;
  chargePlayer(
    state,
    playerId,
    owner,
    rent,
    `${player.name} -$${rent} → ${ownerName} (${space.name})`,
    nextPhase,
  );
}

function applyDrawnCard(
  state: MonopolyState,
  playerId: MonopolyPlayerId,
  card: MonopolyCard,
  diceTotal: number,
): void {
  const player = state.players[playerId];
  const opponents = getActiveOpponents(state, playerId);
  const nextPhase = getNextPhaseAfterAction(state);

  switch (card.effect) {
    case 'collect': {
      const amt = card.amount ?? 50;
      player.cash += amt;
      state.phase = nextPhase;
      appendLog(state, `${player.name} +$${amt}`);
      return;
    }
    case 'pay': {
      const amt = card.amount ?? 50;
      chargePlayer(state, playerId, 'bank', amt, `${player.name} -$${amt}`, nextPhase);
      return;
    }
    case 'pay_opponent': {
      const amtPerOpp = card.amount ?? 50;
      const total = amtPerOpp * Math.max(1, opponents.length);
      if (player.cash >= total) {
        player.cash -= total;
        for (const oppId of opponents) {
          state.players[oppId].cash += amtPerOpp;
        }
        state.phase = nextPhase;
        appendLog(state, `${player.name} -$${total}`);
      } else {
        const primaryCreditor = opponents.length === 1 ? opponents[0] : 'bank';
        chargePlayer(state, playerId, primaryCreditor, total, `${player.name} -$${total}`, nextPhase);
      }
      return;
    }
    case 'collect_from_opponent': {
      const amt = card.amount ?? 10;
      let totalCollected = 0;
      for (const oppId of opponents) {
        const opp = state.players[oppId];
        const paid = Math.min(amt, Math.max(0, opp.cash));
        opp.cash -= paid;
        player.cash += paid;
        totalCollected += paid;
      }
      state.phase = nextPhase;
      appendLog(state, `${player.name} +$${totalCollected}`);
      return;
    }
    case 'get_out_of_jail_free': {
      player.getOutOfJailCards += 1;
      state.phase = nextPhase;
      appendLog(state, `${player.name} +1 Jail Card`);
      return;
    }
    case 'go_to_jail': {
      sendPlayerToJail(state, playerId, `${player.name} → Jail!`, true);
      return;
    }
    case 'repairs': {
      let housesCount = 0;
      let hotelsCount = 0;
      for (const idx of getOwnedSpaces(state, playerId)) {
        const h = state.houses[String(idx)] ?? 0;
        if (h === 5) hotelsCount += 1;
        else if (h > 0) housesCount += h;
      }
      const total =
        housesCount * (card.houseRepairCost ?? 25) + hotelsCount * (card.hotelRepairCost ?? 100);
      if (total === 0) {
        state.phase = nextPhase;
        appendLog(state, `${player.name} $0`);
      } else {
        chargePlayer(state, playerId, 'bank', total, `${player.name} -$${total}`, nextPhase);
      }
      return;
    }
    case 'advance_to': {
      const target = card.targetSpace ?? 0;
      const { steps, passedGo } = buildForwardSteps(player.position, target);
      if (passedGo) {
        player.cash += MONOPOLY_GO_SALARY;
      }
      player.position = target;
      attachSecondaryMoveAnim(state, playerId, steps.length > 0 ? steps : [target]);
      resolveLandedSpace(state, playerId, diceTotal);
      return;
    }
    case 'advance_nearest_railroad': {
      const nextRR =
        RAILROAD_SPACES.find((rr) => rr > player.position) ?? RAILROAD_SPACES[0];
      const { steps, passedGo } = buildForwardSteps(player.position, nextRR);
      if (passedGo) {
        player.cash += MONOPOLY_GO_SALARY;
      }
      player.position = nextRR;
      attachSecondaryMoveAnim(state, playerId, steps);
      resolveLandedSpace(state, playerId, diceTotal, {
        railroadMultiplier: card.railroadMultiplier ?? 2,
      });
      return;
    }
    case 'advance_nearest_utility': {
      const nextUtil =
        UTILITY_SPACES.find((u) => u > player.position) ?? UTILITY_SPACES[0];
      const { steps, passedGo } = buildForwardSteps(player.position, nextUtil);
      if (passedGo) {
        player.cash += MONOPOLY_GO_SALARY;
      }
      player.position = nextUtil;
      attachSecondaryMoveAnim(state, playerId, steps);
      resolveLandedSpace(state, playerId, diceTotal, {
        utilityMultiplier: card.utilityMultiplier ?? 10,
      });
      return;
    }
    case 'go_back': {
      const back = card.amount ?? 3;
      const steps: number[] = [];
      let cur = player.position;
      for (let i = 0; i < back; i += 1) {
        cur = (cur - 1 + MONOPOLY_BOARD_SIZE) % MONOPOLY_BOARD_SIZE;
        steps.push(cur);
      }
      player.position = cur;
      attachSecondaryMoveAnim(state, playerId, steps);
      resolveLandedSpace(state, playerId, diceTotal);
      return;
    }
  }
}

function rollRandomDice(): [number, number] {
  const d1 = Math.floor(Math.random() * 6) + 1;
  const d2 = Math.floor(Math.random() * 6) + 1;
  return [d1, d2];
}

export function rollDiceAndResolve(
  prevState: MonopolyState,
  actorId: MonopolyPlayerId,
  forcedDice?: [number, number],
): MonopolyState {
  if (prevState.phase !== 'WAIT_ROLL' || prevState.turn !== actorId) return prevState;
  if (!prevState.players[actorId] || prevState.players[actorId].bankrupt) return prevState;

  const state = cloneState(prevState);
  const player = state.players[actorId];
  const dice: [number, number] = forcedDice
    ? [Math.min(6, Math.max(1, forcedDice[0])), Math.min(6, Math.max(1, forcedDice[1]))]
    : rollRandomDice();
  const total = dice[0] + dice[1];
  const isDoubles = dice[0] === dice[1];

  state.dice = dice;
  state.diceRollSeq += 1;
  state.hasRolledThisTurn = true;
  state.lastCard = null;
  state.pendingSpaceIndex = null;

  if (player.inJail) {
    if (isDoubles) {
      player.inJail = false;
      player.jailTurns = 0;
      state.doublesCount = 0;
      state.extraRollPending = false;
      const steps: number[] = [];
      let cur = player.position;
      for (let i = 0; i < total; i += 1) {
        cur = (cur + 1) % MONOPOLY_BOARD_SIZE;
        steps.push(cur);
      }
      player.position = cur;
      state.lastMoveAnim = {
        id: (state.lastMoveAnim?.id ?? 0) + 1,
        playerId: actorId,
        steps,
      };
      appendLog(state, `${player.name} (${dice[0]}+${dice[1]})`);
      resolveLandedSpace(state, actorId, total);
      return bumpVersion(state);
    }

    if (player.jailTurns < 2) {
      player.jailTurns += 1;
      state.extraRollPending = false;
      state.phase = 'MANAGE_TURN';
      appendLog(state, `${player.name} (${dice[0]}+${dice[1]}) • ${player.jailTurns}/3`);
      return bumpVersion(state);
    }

    player.inJail = false;
    player.jailTurns = 0;
    state.extraRollPending = false;
    const steps: number[] = [];
    let cur = player.position;
    for (let i = 0; i < total; i += 1) {
      cur = (cur + 1) % MONOPOLY_BOARD_SIZE;
      steps.push(cur);
    }
    player.position = cur;
    state.lastMoveAnim = {
      id: (state.lastMoveAnim?.id ?? 0) + 1,
      playerId: actorId,
      steps,
    };

    if (player.cash >= MONOPOLY_JAIL_FINE) {
      player.cash -= MONOPOLY_JAIL_FINE;
      appendLog(state, `${player.name} -$${MONOPOLY_JAIL_FINE}`);
      resolveLandedSpace(state, actorId, total);
    } else {
      chargePlayer(
        state,
        actorId,
        'bank',
        MONOPOLY_JAIL_FINE,
        `-$${MONOPOLY_JAIL_FINE}`,
        'MANAGE_TURN',
      );
    }
    return bumpVersion(state);
  }

  if (isDoubles) {
    state.doublesCount += 1;
    if (state.doublesCount >= 3) {
      sendPlayerToJail(state, actorId, `${player.name} ×3 (${dice[0]}+${dice[1]}) → Jail!`);
      return bumpVersion(state);
    }
    state.extraRollPending = true;
  } else {
    state.doublesCount = 0;
    state.extraRollPending = false;
  }

  const steps: number[] = [];
  let cur = player.position;
  let passedGo = false;
  for (let i = 0; i < total; i += 1) {
    cur = (cur + 1) % MONOPOLY_BOARD_SIZE;
    steps.push(cur);
    if (cur === 0) passedGo = true;
  }

  player.position = cur;
  if (passedGo) {
    player.cash += MONOPOLY_GO_SALARY;
  }

  state.lastMoveAnim = {
    id: (state.lastMoveAnim?.id ?? 0) + 1,
    playerId: actorId,
    steps,
  };

  if (passedGo && cur !== 0) {
    appendLog(state, `${player.name} +$${MONOPOLY_GO_SALARY} (GO)`);
  }

  resolveLandedSpace(state, actorId, total);
  return bumpVersion(state);
}

export function buyCurrentProperty(
  prevState: MonopolyState,
  actorId: MonopolyPlayerId,
): MonopolyState {
  if (
    prevState.phase !== 'BUY_OR_AUCTION' ||
    prevState.turn !== actorId ||
    prevState.pendingSpaceIndex === null
  ) {
    return prevState;
  }

  const space = getSpace(prevState.pendingSpaceIndex);
  const price = space.price ?? 0;
  if (!prevState.players[actorId] || prevState.players[actorId].cash < price) return prevState;

  const state = cloneState(prevState);
  const player = state.players[actorId];
  player.cash -= price;
  state.ownership[String(space.index)] = actorId;
  state.pendingSpaceIndex = null;
  state.phase = getNextPhaseAfterAction(state);
  appendLog(state, `${player.name} → ${space.name} (-$${price})`);
  return bumpVersion(state);
}

function getNextAuctionBidder(
  state: MonopolyState,
  currentBidder: MonopolyPlayerId,
  passed: MonopolyPlayerId[],
): MonopolyPlayerId | null {
  const order = getPlayerOrder(state);
  const startIdx = order.indexOf(currentBidder);
  const baseIdx = startIdx === -1 ? 0 : startIdx;
  for (let offset = 1; offset <= order.length; offset += 1) {
    const candidate = order[(baseIdx + offset) % order.length];
    if (
      state.players[candidate] &&
      !state.players[candidate].bankrupt &&
      !passed.includes(candidate)
    ) {
      return candidate;
    }
  }
  return null;
}

export function declinePropertyToAuction(
  prevState: MonopolyState,
  actorId: MonopolyPlayerId,
): MonopolyState {
  if (
    prevState.phase !== 'BUY_OR_AUCTION' ||
    prevState.turn !== actorId ||
    prevState.pendingSpaceIndex === null
  ) {
    return prevState;
  }

  const state = cloneState(prevState);
  const space = getSpace(prevState.pendingSpaceIndex);
  const firstBidder = getNextActivePlayer(state, actorId);
  state.phase = 'AUCTION';
  state.auction = {
    spaceIndex: space.index,
    currentBid: 0,
    highestBidder: null,
    activeBidder: firstBidder,
    passed: [],
    minIncrement: 10,
  };
  appendLog(state, `${space.name} — $10+`);
  return bumpVersion(state);
}

export function placeAuctionBid(
  prevState: MonopolyState,
  actorId: MonopolyPlayerId,
  amount: number,
): MonopolyState {
  if (prevState.phase !== 'AUCTION' || !prevState.auction) return prevState;
  const auction = prevState.auction;
  if (auction.activeBidder !== actorId) return prevState;
  if (auction.passed.includes(actorId)) return prevState;
  if (!prevState.players[actorId] || prevState.players[actorId].bankrupt) return prevState;

  const minAllowed = auction.highestBidder ? auction.currentBid + auction.minIncrement : 10;
  const bid = Math.floor(amount);
  if (bid < minAllowed) return prevState;
  if (prevState.players[actorId].cash < bid) return prevState;

  const state = cloneState(prevState);
  const space = getSpace(auction.spaceIndex);

  state.auction!.currentBid = bid;
  state.auction!.highestBidder = actorId;

  const remainingActive = getActiveMonopolyPlayers(state).filter(
    (id) => !state.auction!.passed.includes(id),
  );

  // If no other eligible bidders remain, actorId wins immediately!
  if (remainingActive.length <= 1) {
    state.players[actorId].cash -= bid;
    state.ownership[String(space.index)] = actorId;
    state.auction = null;
    state.pendingSpaceIndex = null;
    state.phase = getNextPhaseAfterAction(state);
    appendLog(state, `${state.players[actorId].name} → ${space.name} ($${bid})`);
  } else {
    const nextBidder = getNextAuctionBidder(state, actorId, state.auction!.passed);
    state.auction!.activeBidder = nextBidder ?? actorId;
    appendLog(state, `${state.players[actorId].name} $${bid} (${space.name})`);
  }

  return bumpVersion(state);
}

export function passAuction(
  prevState: MonopolyState,
  actorId: MonopolyPlayerId,
): MonopolyState {
  if (prevState.phase !== 'AUCTION' || !prevState.auction) return prevState;
  const auction = prevState.auction;
  if (auction.activeBidder !== actorId) return prevState;

  const state = cloneState(prevState);
  const space = getSpace(auction.spaceIndex);

  if (!state.auction!.passed.includes(actorId)) {
    state.auction!.passed.push(actorId);
  }

  const remainingActive = getActiveMonopolyPlayers(state).filter(
    (id) => !state.auction!.passed.includes(id),
  );

  // If only the current highest bidder remains -> they win immediately!
  if (
    state.auction!.highestBidder &&
    remainingActive.length <= 1 &&
    (remainingActive.length === 0 || remainingActive[0] === state.auction!.highestBidder)
  ) {
    const winnerId = state.auction!.highestBidder;
    const winningBid = state.auction!.currentBid;
    state.players[winnerId].cash -= winningBid;
    state.ownership[String(space.index)] = winnerId;
    state.auction = null;
    state.pendingSpaceIndex = null;
    state.phase = getNextPhaseAfterAction(state);
    appendLog(state, `${state.players[winnerId].name} → ${space.name} ($${winningBid})`);
    return bumpVersion(state);
  }

  // Nobody bid and everyone passed -> property stays with Bank
  if (remainingActive.length === 0) {
    state.auction = null;
    state.pendingSpaceIndex = null;
    state.phase = getNextPhaseAfterAction(state);
    appendLog(state, `${space.name} — Bank`);
    return bumpVersion(state);
  }

  // Advance to the next non-passed active bidder
  const nextBidder = getNextAuctionBidder(state, actorId, state.auction!.passed);
  state.auction!.activeBidder = nextBidder ?? remainingActive[0];
  appendLog(state, `${state.players[actorId].name} — pass`);
  return bumpVersion(state);
}

export function buildHouse(
  prevState: MonopolyState,
  actorId: MonopolyPlayerId,
  spaceIndex: number,
): MonopolyState {
  if (!canBuildHouse(prevState, actorId, spaceIndex)) return prevState;
  if (prevState.turn !== actorId && prevState.phase !== 'RAISE_FUNDS') return prevState;
  if (prevState.phase === 'AUCTION' || prevState.phase === 'TRADE_PENDING') return prevState;

  const state = cloneState(prevState);
  const space = getSpace(spaceIndex);
  const key = String(spaceIndex);
  const cost = space.houseCost!;
  const nextCount = (state.houses[key] ?? 0) + 1;

  state.players[actorId].cash -= cost;
  state.houses[key] = nextCount;
  appendLog(state, `${state.players[actorId].name} +${nextCount === 5 ? 'H' : nextCount} (${space.name})`);
  return bumpVersion(state);
}

export function sellHouse(
  prevState: MonopolyState,
  actorId: MonopolyPlayerId,
  spaceIndex: number,
): MonopolyState {
  if (!canSellHouse(prevState, actorId, spaceIndex)) return prevState;
  if (
    prevState.turn !== actorId &&
    !(prevState.phase === 'RAISE_FUNDS' && prevState.debt?.debtor === actorId)
  ) {
    return prevState;
  }

  const state = cloneState(prevState);
  const space = getSpace(spaceIndex);
  const key = String(spaceIndex);
  const refund = Math.floor(space.houseCost! / 2);
  const prevCount = state.houses[key] ?? 0;

  state.players[actorId].cash += refund;
  if (prevCount <= 1) {
    delete state.houses[key];
  } else {
    state.houses[key] = prevCount - 1;
  }
  appendLog(state, `${state.players[actorId].name} +$${refund} (${space.name})`);
  return bumpVersion(state);
}

export function mortgageProperty(
  prevState: MonopolyState,
  actorId: MonopolyPlayerId,
  spaceIndex: number,
): MonopolyState {
  if (!canMortgageProperty(prevState, actorId, spaceIndex)) return prevState;
  if (
    prevState.turn !== actorId &&
    !(prevState.phase === 'RAISE_FUNDS' && prevState.debt?.debtor === actorId)
  ) {
    return prevState;
  }

  const state = cloneState(prevState);
  const space = getSpace(spaceIndex);
  const key = String(spaceIndex);
  const payout = space.mortgageValue ?? 0;

  state.mortgaged[key] = true;
  state.players[actorId].cash += payout;
  appendLog(state, `${state.players[actorId].name} +$${payout} (${space.name})`);
  return bumpVersion(state);
}

export function unmortgageProperty(
  prevState: MonopolyState,
  actorId: MonopolyPlayerId,
  spaceIndex: number,
): MonopolyState {
  if (!canUnmortgageProperty(prevState, actorId, spaceIndex)) return prevState;
  if (prevState.turn !== actorId) return prevState;
  if (prevState.phase === 'AUCTION' || prevState.phase === 'TRADE_PENDING') return prevState;

  const state = cloneState(prevState);
  const space = getSpace(spaceIndex);
  const key = String(spaceIndex);
  const cost = getUnmortgageCost(space);

  delete state.mortgaged[key];
  state.players[actorId].cash -= cost;
  appendLog(state, `${state.players[actorId].name} -$${cost} (${space.name})`);
  return bumpVersion(state);
}

export function payJailFine(
  prevState: MonopolyState,
  actorId: MonopolyPlayerId,
): MonopolyState {
  if (prevState.phase !== 'WAIT_ROLL' || prevState.turn !== actorId) return prevState;
  const player = prevState.players[actorId];
  if (!player || !player.inJail || player.cash < MONOPOLY_JAIL_FINE) return prevState;

  const state = cloneState(prevState);
  state.players[actorId].cash -= MONOPOLY_JAIL_FINE;
  state.players[actorId].inJail = false;
  state.players[actorId].jailTurns = 0;
  appendLog(state, `${state.players[actorId].name} -$${MONOPOLY_JAIL_FINE}`);
  return bumpVersion(state);
}

export function useJailFreeCard(
  prevState: MonopolyState,
  actorId: MonopolyPlayerId,
): MonopolyState {
  if (prevState.phase !== 'WAIT_ROLL' || prevState.turn !== actorId) return prevState;
  const player = prevState.players[actorId];
  if (!player || !player.inJail || player.getOutOfJailCards <= 0) return prevState;

  const state = cloneState(prevState);
  state.players[actorId].getOutOfJailCards -= 1;
  state.players[actorId].inJail = false;
  state.players[actorId].jailTurns = 0;
  state.chanceDeck.push('ch_gojf');
  appendLog(state, `${state.players[actorId].name} — Jail Card`);
  return bumpVersion(state);
}

function validateTradeAssets(
  state: MonopolyState,
  fromId: MonopolyPlayerId,
  toId: MonopolyPlayerId,
  offerCash: number,
  requestCash: number,
  offerSpaces: number[],
  requestSpaces: number[],
  offerJailCards: number,
  requestJailCards: number,
): boolean {
  if (fromId === toId) return false;
  const from = state.players[fromId];
  const to = state.players[toId];
  if (!from || !to || from.bankrupt || to.bankrupt) return false;
  if (offerCash < 0 || requestCash < 0) return false;
  if (offerCash > from.cash || requestCash > to.cash) return false;
  if (offerJailCards < 0 || requestJailCards < 0) return false;
  if (offerJailCards > from.getOutOfJailCards || requestJailCards > to.getOutOfJailCards) {
    return false;
  }
  const hasAnything =
    offerCash > 0 ||
    requestCash > 0 ||
    offerSpaces.length > 0 ||
    requestSpaces.length > 0 ||
    offerJailCards > 0 ||
    requestJailCards > 0;
  if (!hasAnything) return false;

  for (const idx of offerSpaces) {
    if (!isPropertyTradeable(state, fromId, idx)) return false;
  }
  for (const idx of requestSpaces) {
    if (!isPropertyTradeable(state, toId, idx)) return false;
  }
  return true;
}

export function proposeTrade(
  prevState: MonopolyState,
  actorId: MonopolyPlayerId,
  payload: {
    targetPlayerId?: MonopolyPlayerId;
    offerCash: number;
    requestCash: number;
    offerSpaces: number[];
    requestSpaces: number[];
    offerJailCards: number;
    requestJailCards: number;
  },
): MonopolyState {
  if (
    prevState.phase !== 'WAIT_ROLL' &&
    prevState.phase !== 'MANAGE_TURN' &&
    prevState.phase !== 'RAISE_FUNDS'
  ) {
    return prevState;
  }
  if (prevState.turn !== actorId && prevState.debt?.debtor !== actorId) return prevState;

  const oppId =
    payload.targetPlayerId &&
    payload.targetPlayerId !== actorId &&
    prevState.players[payload.targetPlayerId] &&
    !prevState.players[payload.targetPlayerId].bankrupt
      ? payload.targetPlayerId
      : getNextActivePlayer(prevState, actorId);

  if (oppId === actorId) return prevState;

  const offerCash = Math.max(0, Math.floor(payload.offerCash));
  const requestCash = Math.max(0, Math.floor(payload.requestCash));
  const offerSpaces = Array.from(new Set(payload.offerSpaces));
  const requestSpaces = Array.from(new Set(payload.requestSpaces));
  const offerJailCards = Math.max(0, Math.floor(payload.offerJailCards));
  const requestJailCards = Math.max(0, Math.floor(payload.requestJailCards));

  if (
    !validateTradeAssets(
      prevState,
      actorId,
      oppId,
      offerCash,
      requestCash,
      offerSpaces,
      requestSpaces,
      offerJailCards,
      requestJailCards,
    )
  ) {
    return prevState;
  }

  const state = cloneState(prevState);
  state.trade = {
    id: `tr-${Date.now()}-${state.stateVersion}`,
    from: actorId,
    to: oppId,
    offerCash,
    requestCash,
    offerSpaces,
    requestSpaces,
    offerJailCards,
    requestJailCards,
    returnPhase: prevState.phase,
  };
  state.phase = 'TRADE_PENDING';
  appendLog(state, `${state.players[actorId].name} ⇄ ${state.players[oppId].name}`);
  return bumpVersion(state);
}

export function respondToTrade(
  prevState: MonopolyState,
  actorId: MonopolyPlayerId,
  decision: 'accept' | 'decline' | 'counter',
  counterPayload?: {
    offerCash: number;
    requestCash: number;
    offerSpaces: number[];
    requestSpaces: number[];
    offerJailCards: number;
    requestJailCards: number;
  },
): MonopolyState {
  if (prevState.phase !== 'TRADE_PENDING' || !prevState.trade) return prevState;
  const trade = prevState.trade;
  if (trade.to !== actorId) return prevState;

  if (decision === 'decline') {
    const state = cloneState(prevState);
    const returnPhase = trade.returnPhase;
    state.trade = null;
    state.phase = returnPhase;
    appendLog(state, `${state.players[actorId].name} ✕`);
    return bumpVersion(state);
  }

  if (decision === 'counter' && counterPayload) {
    const oppId = trade.from;
    const offerCash = Math.max(0, Math.floor(counterPayload.offerCash));
    const requestCash = Math.max(0, Math.floor(counterPayload.requestCash));
    const offerSpaces = Array.from(new Set(counterPayload.offerSpaces));
    const requestSpaces = Array.from(new Set(counterPayload.requestSpaces));
    const offerJailCards = Math.max(0, Math.floor(counterPayload.offerJailCards));
    const requestJailCards = Math.max(0, Math.floor(counterPayload.requestJailCards));

    if (
      !validateTradeAssets(
        prevState,
        actorId,
        oppId,
        offerCash,
        requestCash,
        offerSpaces,
        requestSpaces,
        offerJailCards,
        requestJailCards,
      )
    ) {
      return prevState;
    }

    const state = cloneState(prevState);
    state.trade = {
      id: `tr-${Date.now()}-${state.stateVersion}`,
      from: actorId,
      to: oppId,
      offerCash,
      requestCash,
      offerSpaces,
      requestSpaces,
      offerJailCards,
      requestJailCards,
      returnPhase: trade.returnPhase,
    };
    appendLog(state, `${state.players[actorId].name} ⇄ ${state.players[oppId].name}`);
    return bumpVersion(state);
  }

  if (
    !validateTradeAssets(
      prevState,
      trade.from,
      trade.to,
      trade.offerCash,
      trade.requestCash,
      trade.offerSpaces,
      trade.requestSpaces,
      trade.offerJailCards,
      trade.requestJailCards,
    )
  ) {
    const state = cloneState(prevState);
    state.trade = null;
    state.phase = trade.returnPhase;
    return bumpVersion(state);
  }

  const state = cloneState(prevState);
  const fromPlayer = state.players[trade.from];
  const toPlayer = state.players[trade.to];

  fromPlayer.cash = fromPlayer.cash - trade.offerCash + trade.requestCash;
  toPlayer.cash = toPlayer.cash - trade.requestCash + trade.offerCash;

  fromPlayer.getOutOfJailCards =
    fromPlayer.getOutOfJailCards - trade.offerJailCards + trade.requestJailCards;
  toPlayer.getOutOfJailCards =
    toPlayer.getOutOfJailCards - trade.requestJailCards + trade.offerJailCards;

  for (const idx of trade.offerSpaces) {
    state.ownership[String(idx)] = trade.to;
  }
  for (const idx of trade.requestSpaces) {
    state.ownership[String(idx)] = trade.from;
  }

  const returnPhase = trade.returnPhase;
  state.trade = null;
  state.phase = returnPhase;
  appendLog(state, `${fromPlayer.name} ⇄ ${toPlayer.name} ✓`);
  return bumpVersion(state);
}

export function resolveDebtIfPaid(
  prevState: MonopolyState,
  actorId: MonopolyPlayerId,
): MonopolyState {
  if (prevState.phase !== 'RAISE_FUNDS' || !prevState.debt) return prevState;
  const debt = prevState.debt;
  if (debt.debtor !== actorId) return prevState;
  if (!prevState.players[actorId] || prevState.players[actorId].cash < debt.amount) return prevState;

  const state = cloneState(prevState);
  state.players[actorId].cash -= debt.amount;
  if (debt.creditor !== 'bank' && state.players[debt.creditor]) {
    state.players[debt.creditor].cash += debt.amount;
  }
  state.debt = null;
  state.phase = debt.nextPhaseAfterPaid;
  appendLog(state, `${state.players[actorId].name} -$${debt.amount} ✓`);
  return bumpVersion(state);
}

export function declareBankruptcy(
  prevState: MonopolyState,
  actorId: MonopolyPlayerId,
): MonopolyState {
  if (prevState.phase === 'GAME_OVER') return prevState;
  if (prevState.phase === 'RAISE_FUNDS' && prevState.debt?.debtor !== actorId) return prevState;
  if (!prevState.players[actorId] || prevState.players[actorId].bankrupt) return prevState;

  const state = cloneState(prevState);
  const loser = state.players[actorId];
  const creditor = state.debt?.creditor ?? 'bank';

  if (creditor !== 'bank' && state.players[creditor] && !state.players[creditor].bankrupt) {
    const recipient = state.players[creditor];
    recipient.cash += Math.max(0, loser.cash);
    recipient.getOutOfJailCards += loser.getOutOfJailCards;
    for (const idx of getOwnedSpaces(state, actorId)) {
      const key = String(idx);
      const h = state.houses[key] ?? 0;
      const space = getSpace(idx);
      if (h > 0 && space.houseCost) {
        recipient.cash += h * Math.floor(space.houseCost / 2);
        delete state.houses[key];
      }
      state.ownership[key] = creditor;
    }
  } else {
    for (const idx of getOwnedSpaces(state, actorId)) {
      const key = String(idx);
      delete state.ownership[key];
      delete state.houses[key];
      delete state.mortgaged[key];
    }
  }

  loser.cash = 0;
  loser.getOutOfJailCards = 0;
  loser.bankrupt = true;
  state.debt = null;
  state.auction = null;
  state.trade = null;
  state.pendingSpaceIndex = null;

  const remaining = getActiveMonopolyPlayers(state);
  if (remaining.length <= 1) {
    const winnerId = remaining[0] ?? getNextActivePlayer(state, actorId);
    state.phase = 'GAME_OVER';
    state.winner = winnerId;
    state.winReason = `${state.players[winnerId]?.name ?? winnerId}`;
    appendLog(state, `${loser.name} ✕ → ${state.winReason} 🏆`);
    return bumpVersion(state);
  }

  // 3–4 Player Game continues cleanly with bankrupt player removed from turn rotation!
  if (state.turn === actorId) {
    state.turn = getNextActivePlayer(state, actorId);
    state.phase = 'WAIT_ROLL';
    state.doublesCount = 0;
    state.hasRolledThisTurn = false;
    state.extraRollPending = false;
    state.turnCount += 1;
  } else {
    state.phase = 'MANAGE_TURN';
  }
  appendLog(state, `${loser.name} ✕`);
  return bumpVersion(state);
}

export function endTurn(
  prevState: MonopolyState,
  actorId: MonopolyPlayerId,
): MonopolyState {
  if (prevState.phase !== 'MANAGE_TURN' || prevState.turn !== actorId) return prevState;

  const state = cloneState(prevState);
  const nextPlayer = getNextActivePlayer(state, actorId);
  state.turn = nextPlayer;
  state.phase = 'WAIT_ROLL';
  state.doublesCount = 0;
  state.hasRolledThisTurn = false;
  state.extraRollPending = false;
  state.pendingSpaceIndex = null;
  state.turnCount += 1;
  appendLog(state, `${state.players[nextPlayer].name}`);
  return bumpVersion(state);
}

export function applyMonopolyAction(
  state: MonopolyState,
  actorId: MonopolyPlayerId,
  action: MonopolyAction,
): MonopolyState {
  if (state.phase === 'GAME_OVER') return state;

  switch (action.type) {
    case 'ROLL_DICE':
      return rollDiceAndResolve(state, actorId, action.forcedDice);
    case 'BUY_PROPERTY':
      return buyCurrentProperty(state, actorId);
    case 'DECLINE_PROPERTY':
      return declinePropertyToAuction(state, actorId);
    case 'PLACE_BID':
      return placeAuctionBid(state, actorId, action.amount);
    case 'PASS_AUCTION':
      return passAuction(state, actorId);
    case 'END_TURN':
      return endTurn(state, actorId);
    case 'BUILD_HOUSE':
      return buildHouse(state, actorId, action.spaceIndex);
    case 'SELL_HOUSE':
      return sellHouse(state, actorId, action.spaceIndex);
    case 'MORTGAGE_PROPERTY':
      return mortgageProperty(state, actorId, action.spaceIndex);
    case 'UNMORTGAGE_PROPERTY':
      return unmortgageProperty(state, actorId, action.spaceIndex);
    case 'PAY_JAIL_FINE':
      return payJailFine(state, actorId);
    case 'USE_JAIL_CARD':
      return useJailFreeCard(state, actorId);
    case 'PROPOSE_TRADE':
      return proposeTrade(state, actorId, action);
    case 'ACCEPT_TRADE':
      return respondToTrade(state, actorId, 'accept');
    case 'DECLINE_TRADE':
      return respondToTrade(state, actorId, 'decline');
    case 'COUNTER_TRADE':
      return respondToTrade(state, actorId, 'counter', action);
    case 'PAY_DEBT':
      return resolveDebtIfPaid(state, actorId);
    case 'DECLARE_BANKRUPTCY':
      return declareBankruptcy(state, actorId);
    default:
      return state;
  }
}
