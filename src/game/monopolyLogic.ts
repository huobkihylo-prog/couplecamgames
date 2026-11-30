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
import type {
  MonopolyAction,
  MonopolyCard,
  MonopolyColorGroup,
  MonopolyPlayerId,
  MonopolySpace,
  MonopolyState,
  MonopolyTokenId,
} from './monopolyTypes';

export function getOpponent(playerId: MonopolyPlayerId): MonopolyPlayerId {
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

export function createInitialMonopolyState(
  hostName: string,
  guestName: string,
  hostToken: MonopolyTokenId = 'hat',
  guestToken: MonopolyTokenId = 'car',
  seed: number = Date.now(),
): MonopolyState {
  const safeHostToken: MonopolyTokenId = hostToken;
  const safeGuestToken: MonopolyTokenId =
    guestToken === safeHostToken
      ? safeHostToken === 'hat'
        ? 'car'
        : 'hat'
      : guestToken;

  const chanceDeck = seededShuffle(
    CHANCE_CARDS.map((c) => c.id),
    seed ^ 0x9e3779b9,
  );
  const chestDeck = seededShuffle(
    COMMUNITY_CHEST_CARDS.map((c) => c.id),
    seed ^ 0x85ebca6b,
  );

  const cleanHost = hostName.trim().slice(0, 24) || 'Host';
  const cleanGuest = guestName.trim().slice(0, 24) || 'Guest';

  return {
    matchId: `mono-${seed}-${Math.random().toString(36).slice(2, 7)}`,
    stateVersion: 1,
    turn: 'host',
    phase: 'WAIT_ROLL',
    dice: null,
    diceRollSeq: 0,
    doublesCount: 0,
    hasRolledThisTurn: false,
    extraRollPending: false,
    players: {
      host: {
        id: 'host',
        name: cleanHost,
        token: safeHostToken,
        cash: MONOPOLY_STARTING_CASH,
        position: 0,
        inJail: false,
        jailTurns: 0,
        getOutOfJailCards: 0,
        bankrupt: false,
      },
      guest: {
        id: 'guest',
        name: cleanGuest,
        token: safeGuestToken,
        cash: MONOPOLY_STARTING_CASH,
        position: 0,
        inJail: false,
        jailTurns: 0,
        getOutOfJailCards: 0,
        bankrupt: false,
      },
    },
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
    lastEventText: `${cleanHost} starts on GO with $1,500. Roll the dice!`,
    eventLog: [`Game started! ${cleanHost} vs ${cleanGuest} ($1,500 each).`],
    winner: null,
    winReason: null,
    turnCount: 1,
    updatedAt: Date.now(),
  };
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
  const space = getSpace(spaceIndex);
  if (space.type !== 'street' || !space.colorGroup || !space.houseCost) return false;
  const key = String(spaceIndex);
  if (state.ownership[key] !== playerId) return false;
  if (!ownsFullColorGroup(state, playerId, space.colorGroup)) return false;
  if (colorGroupHasAnyMortgaged(state, space.colorGroup)) return false;

  const currentHouses = state.houses[key] ?? 0;
  if (currentHouses >= 5) return false;

  // Classic strict even-building rule: must build on the lowest-built tile(s) in the group
  const groupSpaces = COLOR_GROUP_META[space.colorGroup].spaces;
  const minHouses = Math.min(...groupSpaces.map((idx) => state.houses[String(idx)] ?? 0));
  if (currentHouses > minHouses) return false;

  return state.players[playerId].cash >= space.houseCost;
}

export function canSellHouse(
  state: MonopolyState,
  playerId: MonopolyPlayerId,
  spaceIndex: number,
): boolean {
  if (state.phase === 'GAME_OVER') return false;
  const space = getSpace(spaceIndex);
  if (space.type !== 'street' || !space.colorGroup || !space.houseCost) return false;
  const key = String(spaceIndex);
  if (state.ownership[key] !== playerId) return false;

  const currentHouses = state.houses[key] ?? 0;
  if (currentHouses <= 0) return false;

  // Classic strict even-selling rule: must sell from the highest-built tile(s) in the group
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
  const space = getSpace(spaceIndex);
  if (!isOwnableSpace(space)) return false;
  const key = String(spaceIndex);
  if (state.ownership[key] !== playerId) return false;
  if (!state.mortgaged[key]) return false;
  return state.players[playerId].cash >= getUnmortgageCost(space);
}

export function isPropertyTradeable(
  state: MonopolyState,
  ownerId: MonopolyPlayerId,
  spaceIndex: number,
): boolean {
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
  let cash = state.players[playerId].cash;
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
  return {
    ...state,
    players: {
      host: { ...state.players.host },
      guest: { ...state.players.guest },
    },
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
  return state.extraRollPending && !state.players[state.turn].inJail ? 'WAIT_ROLL' : 'MANAGE_TURN';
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
    if (creditor !== 'bank') {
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
    appendLog(
      state,
      `${debtor.name} owes $${amount} (${reason}) — raise funds or declare bankruptcy.`,
    );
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
  // Get Out of Jail Free stays with player until used; other cards go to bottom of deck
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
    appendLog(state, `${player.name} landed on GO! (+$${MONOPOLY_GO_SALARY})`);
    return;
  }

  if (space.type === 'jail') {
    state.phase = nextPhase;
    appendLog(state, `${player.name} is Just Visiting Jail.`);
    return;
  }

  if (space.type === 'free_parking') {
    state.phase = nextPhase;
    appendLog(state, `${player.name} rests safely at Free Parking.`);
    return;
  }

  if (space.type === 'go_to_jail') {
    sendPlayerToJail(state, playerId, `${player.name} landed on Go To Jail! Straight to Jail.`, true);
    return;
  }

  if (space.type === 'tax') {
    const tax = space.taxAmount ?? 100;
    chargePlayer(state, playerId, 'bank', tax, `${player.name} paid $${tax} for ${space.name}.`, nextPhase);
    return;
  }

  if (space.type === 'chance' || space.type === 'community_chest') {
    const card = drawCard(state, space.type);
    state.lastCard = {
      id: (state.lastCard?.id ?? 0) + 1,
      deck: card.deck,
      title: card.title,
      description: card.description,
      playerId,
    };
    applyDrawnCard(state, playerId, card, diceTotal);
    return;
  }

  // Ownable space: street, railroad, or utility
  const key = String(space.index);
  const owner = state.ownership[key];

  if (!owner) {
    state.pendingSpaceIndex = space.index;
    state.phase = 'BUY_OR_AUCTION';
    appendLog(
      state,
      `${player.name} landed on ${space.name} ($${space.price}). Buy or send to Auction!`,
    );
    return;
  }

  if (owner === playerId) {
    state.phase = nextPhase;
    appendLog(state, `${player.name} visited own property: ${space.name}.`);
    return;
  }

  if (state.mortgaged[key]) {
    state.phase = nextPhase;
    appendLog(state, `${space.name} is mortgaged — $0 rent due!`);
    return;
  }

  const rent = calculateRent(state, space.index, diceTotal, options);
  const ownerName = state.players[owner].name;
  chargePlayer(
    state,
    playerId,
    owner,
    rent,
    `${player.name} paid $${rent} rent to ${ownerName} for ${space.name}.`,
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
  const oppId = getOpponent(playerId);
  const opp = state.players[oppId];
  const nextPhase = getNextPhaseAfterAction(state);
  const deckLabel = card.deck === 'chance' ? 'Chance' : 'Community Chest';

  switch (card.effect) {
    case 'collect': {
      const amt = card.amount ?? 50;
      player.cash += amt;
      state.phase = nextPhase;
      appendLog(state, `${deckLabel}: ${card.title} — ${player.name} collects $${amt}!`);
      return;
    }
    case 'pay': {
      const amt = card.amount ?? 50;
      chargePlayer(
        state,
        playerId,
        'bank',
        amt,
        `${deckLabel}: ${card.title} ($${amt})`,
        nextPhase,
      );
      return;
    }
    case 'pay_opponent': {
      const amt = card.amount ?? 50;
      chargePlayer(
        state,
        playerId,
        oppId,
        amt,
        `${deckLabel}: ${card.title} — ${player.name} pays ${opp.name} $${amt}.`,
        nextPhase,
      );
      return;
    }
    case 'collect_from_opponent': {
      const amt = card.amount ?? 10;
      if (opp.cash >= amt) {
        opp.cash -= amt;
        player.cash += amt;
        state.phase = nextPhase;
        appendLog(state, `${deckLabel}: ${card.title} — ${player.name} collects $${amt} from ${opp.name}.`);
      } else {
        // Opponent pays whatever they can without interrupting active player's turn loop
        const paid = Math.max(0, opp.cash);
        opp.cash -= paid;
        player.cash += paid;
        state.phase = nextPhase;
        appendLog(state, `${deckLabel}: ${card.title} — ${player.name} collects $${paid} from ${opp.name}.`);
      }
      return;
    }
    case 'get_out_of_jail_free': {
      player.getOutOfJailCards += 1;
      state.phase = nextPhase;
      appendLog(state, `${deckLabel}: ${player.name} received a Get Out of Jail Free card!`);
      return;
    }
    case 'go_to_jail': {
      sendPlayerToJail(state, playerId, `${deckLabel}: ${player.name} goes directly to Jail!`, true);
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
        appendLog(state, `${deckLabel}: ${card.title} — $0 owed (no buildings).`);
      } else {
        chargePlayer(
          state,
          playerId,
          'bank',
          total,
          `${deckLabel}: Repairs ($${total} for ${housesCount} houses, ${hotelsCount} hotels).`,
          nextPhase,
        );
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

  // JAIL TURN RESOLUTION
  if (player.inJail) {
    if (isDoubles) {
      player.inJail = false;
      player.jailTurns = 0;
      state.doublesCount = 0;
      // Classic rule: rolling doubles out of Jail does NOT grant an extra roll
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
      appendLog(state, `${player.name} rolled doubles (${dice[0]}+${dice[1]}) and escaped Jail!`);
      resolveLandedSpace(state, actorId, total);
      return bumpVersion(state);
    }

    if (player.jailTurns < 2) {
      player.jailTurns += 1;
      state.extraRollPending = false;
      state.phase = 'MANAGE_TURN';
      appendLog(
        state,
        `${player.name} rolled ${dice[0]}+${dice[1]} (no doubles). Stays in Jail (${player.jailTurns}/3).`,
      );
      return bumpVersion(state);
    }

    // 3rd failed roll: must pay $50 fine and move using this dice roll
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
      appendLog(
        state,
        `${player.name} paid $${MONOPOLY_JAIL_FINE} mandatory Jail fine on 3rd turn and moved ${total}.`,
      );
      resolveLandedSpace(state, actorId, total);
    } else {
      chargePlayer(
        state,
        actorId,
        'bank',
        MONOPOLY_JAIL_FINE,
        `Mandatory $${MONOPOLY_JAIL_FINE} Jail fine (3rd turn)`,
        'MANAGE_TURN',
      );
    }
    return bumpVersion(state);
  }

  // NORMAL TURN: check 3 consecutive doubles -> Go To Jail!
  if (isDoubles) {
    state.doublesCount += 1;
    if (state.doublesCount >= 3) {
      sendPlayerToJail(
        state,
        actorId,
        `${player.name} rolled 3 consecutive doubles (${dice[0]}+${dice[1]}) — Go directly to Jail!`,
      );
      return bumpVersion(state);
    }
    state.extraRollPending = true;
  } else {
    state.doublesCount = 0;
    state.extraRollPending = false;
  }

  // Advance tile-by-tile and pay $200 if passing GO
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
    appendLog(state, `${player.name} passed GO (+$${MONOPOLY_GO_SALARY}) and moved ${total}.`);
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
  if (prevState.players[actorId].cash < price) return prevState;

  const state = cloneState(prevState);
  const player = state.players[actorId];
  player.cash -= price;
  state.ownership[String(space.index)] = actorId;
  state.pendingSpaceIndex = null;
  state.phase = getNextPhaseAfterAction(state);
  appendLog(state, `${player.name} bought ${space.name} for $${price}!`);
  return bumpVersion(state);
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
  const opponent = getOpponent(actorId);
  state.phase = 'AUCTION';
  state.auction = {
    spaceIndex: space.index,
    currentBid: 0,
    highestBidder: null,
    activeBidder: opponent,
    passed: [],
    minIncrement: 10,
  };
  appendLog(state, `Auction started for ${space.name}! Bidding opens at $10.`);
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

  const minAllowed = auction.highestBidder ? auction.currentBid + auction.minIncrement : 10;
  const bid = Math.floor(amount);
  if (bid < minAllowed) return prevState;
  if (prevState.players[actorId].cash < bid) return prevState;

  const state = cloneState(prevState);
  const opp = getOpponent(actorId);
  const space = getSpace(auction.spaceIndex);

  state.auction!.currentBid = bid;
  state.auction!.highestBidder = actorId;

  // If the opponent has already passed, the bidder wins immediately!
  if (state.auction!.passed.includes(opp)) {
    state.players[actorId].cash -= bid;
    state.ownership[String(space.index)] = actorId;
    state.auction = null;
    state.pendingSpaceIndex = null;
    state.phase = getNextPhaseAfterAction(state);
    appendLog(state, `${state.players[actorId].name} won ${space.name} at auction for $${bid}!`);
  } else {
    state.auction!.activeBidder = opp;
    appendLog(state, `${state.players[actorId].name} bid $${bid} for ${space.name}.`);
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
  const opp = getOpponent(actorId);
  const space = getSpace(auction.spaceIndex);

  if (!state.auction!.passed.includes(actorId)) {
    state.auction!.passed.push(actorId);
  }

  // If there is already a highest bidder (the opponent), opponent wins immediately
  if (state.auction!.highestBidder) {
    const winnerId = state.auction!.highestBidder;
    const winningBid = state.auction!.currentBid;
    state.players[winnerId].cash -= winningBid;
    state.ownership[String(space.index)] = winnerId;
    state.auction = null;
    state.pendingSpaceIndex = null;
    state.phase = getNextPhaseAfterAction(state);
    appendLog(
      state,
      `${state.players[winnerId].name} won ${space.name} at auction for $${winningBid}!`,
    );
    return bumpVersion(state);
  }

  // No bids yet: if both players passed, property remains unowned
  if (state.auction!.passed.includes(opp)) {
    state.auction = null;
    state.pendingSpaceIndex = null;
    state.phase = getNextPhaseAfterAction(state);
    appendLog(state, `No bids for ${space.name} — remains with the Bank.`);
    return bumpVersion(state);
  }

  // Otherwise give opponent a chance to bid at $10
  state.auction!.activeBidder = opp;
  appendLog(state, `${state.players[actorId].name} passed on ${space.name}.`);
  return bumpVersion(state);
}

export function buildHouse(
  prevState: MonopolyState,
  actorId: MonopolyPlayerId,
  spaceIndex: number,
): MonopolyState {
  if (!canBuildHouse(prevState, actorId, spaceIndex)) return prevState;
  // Building allowed on own turn (or while not in auction/trade)
  if (prevState.turn !== actorId && prevState.phase !== 'RAISE_FUNDS') return prevState;
  if (prevState.phase === 'AUCTION' || prevState.phase === 'TRADE_PENDING') return prevState;

  const state = cloneState(prevState);
  const space = getSpace(spaceIndex);
  const key = String(spaceIndex);
  const cost = space.houseCost!;
  const nextCount = (state.houses[key] ?? 0) + 1;

  state.players[actorId].cash -= cost;
  state.houses[key] = nextCount;
  appendLog(
    state,
    nextCount === 5
      ? `${state.players[actorId].name} built a Hotel on ${space.name} (-$${cost})!`
      : `${state.players[actorId].name} built House #${nextCount} on ${space.name} (-$${cost}).`,
  );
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
  appendLog(
    state,
    prevCount === 5
      ? `${state.players[actorId].name} sold Hotel on ${space.name} (+$${refund}).`
      : `${state.players[actorId].name} sold a house on ${space.name} (+$${refund}).`,
  );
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
  appendLog(state, `${state.players[actorId].name} mortgaged ${space.name} (+$${payout}).`);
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
  appendLog(state, `${state.players[actorId].name} unmortgaged ${space.name} (-$${cost}).`);
  return bumpVersion(state);
}

export function payJailFine(
  prevState: MonopolyState,
  actorId: MonopolyPlayerId,
): MonopolyState {
  if (prevState.phase !== 'WAIT_ROLL' || prevState.turn !== actorId) return prevState;
  const player = prevState.players[actorId];
  if (!player.inJail || player.cash < MONOPOLY_JAIL_FINE) return prevState;

  const state = cloneState(prevState);
  state.players[actorId].cash -= MONOPOLY_JAIL_FINE;
  state.players[actorId].inJail = false;
  state.players[actorId].jailTurns = 0;
  appendLog(
    state,
    `${state.players[actorId].name} paid $${MONOPOLY_JAIL_FINE} fine to leave Jail. Roll the dice!`,
  );
  return bumpVersion(state);
}

export function useJailFreeCard(
  prevState: MonopolyState,
  actorId: MonopolyPlayerId,
): MonopolyState {
  if (prevState.phase !== 'WAIT_ROLL' || prevState.turn !== actorId) return prevState;
  const player = prevState.players[actorId];
  if (!player.inJail || player.getOutOfJailCards <= 0) return prevState;

  const state = cloneState(prevState);
  state.players[actorId].getOutOfJailCards -= 1;
  state.players[actorId].inJail = false;
  state.players[actorId].jailTurns = 0;
  // Return card to bottom of Chance deck
  state.chanceDeck.push('ch_gojf');
  appendLog(
    state,
    `${state.players[actorId].name} used a Get Out of Jail Free card! Roll the dice!`,
  );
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
  const from = state.players[fromId];
  const to = state.players[toId];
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

  const oppId = getOpponent(actorId);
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
  appendLog(
    state,
    `${state.players[actorId].name} proposed a trade to ${state.players[oppId].name}.`,
  );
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
    appendLog(state, `${state.players[actorId].name} declined the trade offer.`);
    return bumpVersion(state);
  }

  if (decision === 'counter' && counterPayload) {
    const oppId = getOpponent(actorId);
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
    appendLog(
      state,
      `${state.players[actorId].name} sent a counter-offer to ${state.players[oppId].name}.`,
    );
    return bumpVersion(state);
  }

  // ACCEPT TRADE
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
  appendLog(state, `Trade accepted between ${fromPlayer.name} and ${toPlayer.name}!`);
  return bumpVersion(state);
}

export function resolveDebtIfPaid(
  prevState: MonopolyState,
  actorId: MonopolyPlayerId,
): MonopolyState {
  if (prevState.phase !== 'RAISE_FUNDS' || !prevState.debt) return prevState;
  const debt = prevState.debt;
  if (debt.debtor !== actorId) return prevState;
  if (prevState.players[actorId].cash < debt.amount) return prevState;

  const state = cloneState(prevState);
  state.players[actorId].cash -= debt.amount;
  if (debt.creditor !== 'bank') {
    state.players[debt.creditor].cash += debt.amount;
  }
  state.debt = null;
  state.phase = debt.nextPhaseAfterPaid;
  appendLog(
    state,
    `${state.players[actorId].name} paid off $${debt.amount} debt!`,
  );
  return bumpVersion(state);
}

export function declareBankruptcy(
  prevState: MonopolyState,
  actorId: MonopolyPlayerId,
): MonopolyState {
  if (prevState.phase === 'GAME_OVER') return prevState;
  if (prevState.phase === 'RAISE_FUNDS' && prevState.debt?.debtor !== actorId) return prevState;

  const state = cloneState(prevState);
  const loser = state.players[actorId];
  const winnerId = getOpponent(actorId);
  const winner = state.players[winnerId];
  const creditor = state.debt?.creditor ?? winnerId;

  // Transfer remaining assets
  if (creditor !== 'bank') {
    winner.cash += Math.max(0, loser.cash);
    winner.getOutOfJailCards += loser.getOutOfJailCards;
    for (const idx of getOwnedSpaces(state, actorId)) {
      const key = String(idx);
      const h = state.houses[key] ?? 0;
      const space = getSpace(idx);
      if (h > 0 && space.houseCost) {
        winner.cash += h * Math.floor(space.houseCost / 2);
        delete state.houses[key];
      }
      state.ownership[key] = winnerId;
    }
  } else {
    // Bank takes all properties back unmortgaged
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
  state.phase = 'GAME_OVER';
  state.winner = winnerId;
  state.winReason = `${loser.name} declared bankruptcy! ${winner.name} wins Monopoly!`;
  appendLog(state, state.winReason);
  return bumpVersion(state);
}

export function endTurn(
  prevState: MonopolyState,
  actorId: MonopolyPlayerId,
): MonopolyState {
  if (prevState.phase !== 'MANAGE_TURN' || prevState.turn !== actorId) return prevState;

  const state = cloneState(prevState);
  const nextPlayer = getOpponent(actorId);
  state.turn = nextPlayer;
  state.phase = 'WAIT_ROLL';
  state.doublesCount = 0;
  state.hasRolledThisTurn = false;
  state.extraRollPending = false;
  state.pendingSpaceIndex = null;
  state.turnCount += 1;
  appendLog(state, `${state.players[nextPlayer].name}'s turn — roll the dice!`);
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
