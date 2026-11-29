import { COLOR_GROUP_META, MONOPOLY_JAIL_FINE, RAILROAD_SPACES } from './monopolyData';
import {
  canBuildHouse,
  canMortgageProperty,
  canSellHouse,
  canUnmortgageProperty,
  getOpponent,
  getOwnedSpaces,
  getSpace,
  getUnmortgageCost,
  ownsFullColorGroup,
} from './monopolyLogic';
import type { MonopolyAction, MonopolyColorGroup, MonopolyPlayerId, MonopolyState } from './monopolyTypes';

function evaluateSpaceStrategicValue(
  state: MonopolyState,
  aiId: MonopolyPlayerId,
  spaceIndex: number,
): number {
  const space = getSpace(spaceIndex);
  const basePrice = space.price ?? 100;
  const oppId = getOpponent(aiId);

  if (space.type === 'street' && space.colorGroup) {
    const groupSpaces = COLOR_GROUP_META[space.colorGroup].spaces;
    const aiOwned = groupSpaces.filter((idx) => state.ownership[String(idx)] === aiId).length;
    const oppOwned = groupSpaces.filter((idx) => state.ownership[String(idx)] === oppId).length;
    if (aiOwned === groupSpaces.length - 1) return Math.round(basePrice * 1.65); // Completes monopoly!
    if (oppOwned === groupSpaces.length - 1) return Math.round(basePrice * 1.45); // Blocks opponent monopoly!
    if (aiOwned > 0) return Math.round(basePrice * 1.2);
    return basePrice;
  }

  if (space.type === 'railroad') {
    const aiRR = RAILROAD_SPACES.filter((idx) => state.ownership[String(idx)] === aiId).length;
    return Math.round(basePrice * (1 + aiRR * 0.22));
  }

  return Math.round(basePrice * 0.9);
}

/**
 * Evaluates a trade offer sent TO the AI and decides whether to accept or decline.
 */
export function evaluateTradeForAI(
  state: MonopolyState,
  aiId: MonopolyPlayerId,
): 'ACCEPT_TRADE' | 'DECLINE_TRADE' {
  const trade = state.trade;
  if (!trade || trade.to !== aiId) return 'DECLINE_TRADE';

  // Value received by AI (what proposer offers)
  let aiGain = trade.offerCash + trade.offerJailCards * 55;
  for (const idx of trade.offerSpaces) {
    const space = getSpace(idx);
    const val = evaluateSpaceStrategicValue(state, aiId, idx);
    aiGain += state.mortgaged[String(idx)] ? Math.round(val * 0.55) : val;
  }

  // Value given up by AI (what proposer requests)
  let aiGive = trade.requestCash + trade.requestJailCards * 55;
  const oppId = getOpponent(aiId);
  for (const idx of trade.requestSpaces) {
    const space = getSpace(idx);
    let val = space.price ?? 100;
    // Protect monopolies and avoid handing opponent a completed monopoly cheaply
    if (space.type === 'street' && space.colorGroup) {
      const groupSpaces = COLOR_GROUP_META[space.colorGroup].spaces;
      const oppOwned = groupSpaces.filter((s) => state.ownership[String(s)] === oppId).length;
      if (ownsFullColorGroup(state, aiId, space.colorGroup)) {
        val = Math.round(val * 2.1);
      } else if (oppOwned === groupSpaces.length - 1) {
        val = Math.round(val * 1.75);
      }
    }
    aiGive += state.mortgaged[String(idx)] ? Math.round(val * 0.6) : val;
  }

  // Accept if fair or slightly favorable (within 95% threshold)
  return aiGain >= aiGive * 0.95 ? 'ACCEPT_TRADE' : 'DECLINE_TRADE';
}

/**
 * Computes the next single authoritative MonopolyAction for the AI player (`guest` in Solo AI mode).
 * Returns `null` when it is not the AI's turn to act.
 */
export function decideNextAIAction(
  state: MonopolyState,
  aiId: MonopolyPlayerId = 'guest',
): MonopolyAction | null {
  if (state.phase === 'GAME_OVER') return null;

  const ai = state.players[aiId];
  const oppId = getOpponent(aiId);

  // 1. Incoming Trade Offer -> Evaluate fair value
  if (state.phase === 'TRADE_PENDING' && state.trade?.to === aiId) {
    return { type: evaluateTradeForAI(state, aiId) };
  }

  // 2. Active Auction -> AI's turn to bid or pass
  if (state.phase === 'AUCTION' && state.auction?.activeBidder === aiId) {
    const auction = state.auction;
    const minBid = auction.highestBidder ? auction.currentBid + auction.minIncrement : 10;
    const maxWilling = Math.min(
      ai.cash - 120,
      evaluateSpaceStrategicValue(state, aiId, auction.spaceIndex),
    );
    if (minBid <= maxWilling && ai.cash >= minBid) {
      // Bid cleanly in sensible increments
      const bid = minBid;
      return { type: 'PLACE_BID', amount: bid };
    }
    return { type: 'PASS_AUCTION' };
  }

  // 3. Debt / Raise Funds -> Pay if covered, else mortgage non-monopolies, sell houses, or declare bankruptcy
  if (state.phase === 'RAISE_FUNDS' && state.debt?.debtor === aiId) {
    if (ai.cash >= state.debt.amount) {
      return { type: 'PAY_DEBT' };
    }

    // Step A: Mortgage unimproved properties NOT in a completed monopoly first
    const owned = getOwnedSpaces(state, aiId);
    const nonMonopolyMortgage = owned.find((idx) => {
      if (!canMortgageProperty(state, aiId, idx)) return false;
      const sp = getSpace(idx);
      return !(sp.type === 'street' && sp.colorGroup && ownsFullColorGroup(state, aiId, sp.colorGroup));
    });
    if (nonMonopolyMortgage !== undefined) {
      return { type: 'MORTGAGE_PROPERTY', spaceIndex: nonMonopolyMortgage };
    }

    // Step B: Sell houses evenly
    const sellable = owned.find((idx) => canSellHouse(state, aiId, idx));
    if (sellable !== undefined) {
      return { type: 'SELL_HOUSE', spaceIndex: sellable };
    }

    // Step C: Mortgage remaining properties
    const anyMortgage = owned.find((idx) => canMortgageProperty(state, aiId, idx));
    if (anyMortgage !== undefined) {
      return { type: 'MORTGAGE_PROPERTY', spaceIndex: anyMortgage };
    }

    // No way to cover debt -> Declare Bankruptcy
    return { type: 'DECLARE_BANKRUPTCY' };
  }

  // All remaining phases require it to be the AI's turn
  if (state.turn !== aiId) return null;

  // 4. BUY_OR_AUCTION
  if (state.phase === 'BUY_OR_AUCTION' && state.pendingSpaceIndex !== null) {
    const space = getSpace(state.pendingSpaceIndex);
    const price = space.price ?? 0;
    const strategicVal = evaluateSpaceStrategicValue(state, aiId, space.index);
    const safetyReserve = strategicVal > price * 1.3 ? 60 : 150;
    if (ai.cash >= price + safetyReserve || (ai.cash >= price && Object.keys(state.ownership).length < 10)) {
      return { type: 'BUY_PROPERTY' };
    }
    return { type: 'DECLINE_PROPERTY' };
  }

  // 5. WAIT_ROLL (including smart Jail exit decision)
  if (state.phase === 'WAIT_ROLL') {
    if (ai.inJail) {
      if (ai.getOutOfJailCards > 0) {
        return { type: 'USE_JAIL_CARD' };
      }
      // Early-to-mid game: pay $50 to buy properties; late game when opponent has built monopolies: stay & roll
      const oppHasDevelopedMonopoly = (Object.keys(COLOR_GROUP_META) as MonopolyColorGroup[]).some(
        (g) =>
          ownsFullColorGroup(state, oppId, g) &&
          COLOR_GROUP_META[g].spaces.some((idx) => (state.houses[String(idx)] ?? 0) >= 2),
      );
      if (!oppHasDevelopedMonopoly && ai.cash >= 350 && ai.cash >= MONOPOLY_JAIL_FINE) {
        return { type: 'PAY_JAIL_FINE' };
      }
    }
    return { type: 'ROLL_DICE' };
  }

  // 6. MANAGE_TURN: Unmortgage good properties, build houses evenly while keeping reserve, then end turn
  if (state.phase === 'MANAGE_TURN') {
    const owned = getOwnedSpaces(state, aiId);

    // Unmortgage if wealthy (> $550 reserve)
    for (const idx of owned) {
      const sp = getSpace(idx);
      if (canUnmortgageProperty(state, aiId, idx) && ai.cash - getUnmortgageCost(sp) >= 420) {
        return { type: 'UNMORTGAGE_PROPERTY', spaceIndex: idx };
      }
    }

    // Build houses evenly on completed monopolies while keeping >= $260 cash reserve
    for (const idx of owned) {
      const sp = getSpace(idx);
      if (canBuildHouse(state, aiId, idx) && sp.houseCost && ai.cash - sp.houseCost >= 260) {
        return { type: 'BUILD_HOUSE', spaceIndex: idx };
      }
    }

    return { type: 'END_TURN' };
  }

  return null;
}
