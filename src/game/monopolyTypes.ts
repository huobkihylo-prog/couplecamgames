export type MonopolyPlayerId = 'host' | 'guest' | 'p2' | 'p3';

export const MONOPOLY_SEAT_IDS: readonly MonopolyPlayerId[] = ['host', 'guest', 'p2', 'p3'];

export type MonopolyTokenId = 'hat' | 'car' | 'dog' | 'ship';

export const MONOPOLY_TOKEN_ORDER: readonly MonopolyTokenId[] = ['hat', 'car', 'dog', 'ship'];

export type MonopolyColorGroup =
  | 'brown'
  | 'light_blue'
  | 'pink'
  | 'orange'
  | 'red'
  | 'yellow'
  | 'green'
  | 'dark_blue';

export type MonopolySpaceType =
  | 'go'
  | 'street'
  | 'community_chest'
  | 'tax'
  | 'railroad'
  | 'chance'
  | 'jail'
  | 'utility'
  | 'free_parking'
  | 'go_to_jail';

export interface MonopolySpace {
  index: number;
  name: string;
  shortName: string;
  type: MonopolySpaceType;
  colorGroup?: MonopolyColorGroup;
  price?: number;
  mortgageValue?: number;
  houseCost?: number;
  /** [baseRent, 1House, 2Houses, 3Houses, 4Houses, Hotel] */
  rents?: [number, number, number, number, number, number];
  taxAmount?: number;
}

export type MonopolyCardDeck = 'chance' | 'community_chest';

export type MonopolyCardEffectType =
  | 'advance_to'
  | 'advance_nearest_railroad'
  | 'advance_nearest_utility'
  | 'go_back'
  | 'go_to_jail'
  | 'collect'
  | 'pay'
  | 'collect_from_opponent'
  | 'pay_opponent'
  | 'repairs'
  | 'get_out_of_jail_free';

export interface MonopolyCard {
  id: string;
  deck: MonopolyCardDeck;
  title: string;
  description: string;
  effect: MonopolyCardEffectType;
  targetSpace?: number;
  amount?: number;
  houseRepairCost?: number;
  hotelRepairCost?: number;
  railroadMultiplier?: number;
  utilityMultiplier?: number;
}

export type MonopolyPhase =
  | 'WAIT_ROLL'
  | 'BUY_OR_AUCTION'
  | 'AUCTION'
  | 'MANAGE_TURN'
  | 'RAISE_FUNDS'
  | 'TRADE_PENDING'
  | 'GAME_OVER';

export interface MonopolyPlayerState {
  id: MonopolyPlayerId;
  name: string;
  token: MonopolyTokenId;
  cash: number;
  position: number;
  inJail: boolean;
  jailTurns: number;
  getOutOfJailCards: number;
  bankrupt: boolean;
}

export interface MonopolyAuctionState {
  spaceIndex: number;
  currentBid: number;
  highestBidder: MonopolyPlayerId | null;
  activeBidder: MonopolyPlayerId;
  passed: MonopolyPlayerId[];
  minIncrement: number;
}

export interface MonopolyTradeOffer {
  id: string;
  from: MonopolyPlayerId;
  to: MonopolyPlayerId;
  offerCash: number;
  requestCash: number;
  offerSpaces: number[];
  requestSpaces: number[];
  offerJailCards: number;
  requestJailCards: number;
  returnPhase: 'WAIT_ROLL' | 'MANAGE_TURN' | 'RAISE_FUNDS';
}

export interface MonopolyDebtState {
  debtor: MonopolyPlayerId;
  creditor: MonopolyPlayerId | 'bank';
  amount: number;
  reason: string;
  nextPhaseAfterPaid: 'WAIT_ROLL' | 'MANAGE_TURN';
}

export interface MonopolyMoveAnim {
  id: number;
  playerId: MonopolyPlayerId;
  steps: number[];
  isTeleport?: boolean;
  secondarySteps?: number[];
  secondaryIsTeleport?: boolean;
}

export interface MonopolyLastCard {
  id: number;
  cardId?: string;
  deck: MonopolyCardDeck;
  title: string;
  description: string;
  playerId: MonopolyPlayerId;
}

export interface MonopolyState {
  matchId: string;
  stateVersion: number;
  /** Ordered list of 2 to 4 participating player IDs */
  playerOrder: MonopolyPlayerId[];
  turn: MonopolyPlayerId;
  phase: MonopolyPhase;
  dice: [number, number] | null;
  diceRollSeq: number;
  doublesCount: number;
  hasRolledThisTurn: boolean;
  extraRollPending: boolean;
  players: Record<string, MonopolyPlayerState>;
  /** Space index string ("1".."39") -> owner player id */
  ownership: Record<string, MonopolyPlayerId>;
  /** Space index string -> 0..5 (5 = hotel) */
  houses: Record<string, number>;
  /** Space index string -> true if mortgaged */
  mortgaged: Record<string, boolean>;
  chanceDeck: string[];
  chestDeck: string[];
  pendingSpaceIndex: number | null;
  auction: MonopolyAuctionState | null;
  trade: MonopolyTradeOffer | null;
  debt: MonopolyDebtState | null;
  lastCard: MonopolyLastCard | null;
  lastMoveAnim: MonopolyMoveAnim | null;
  lastEventText: string;
  eventLog: string[];
  winner: MonopolyPlayerId | null;
  winReason: string | null;
  turnCount: number;
  updatedAt: number;
}

export type MonopolyAction =
  | { type: 'ROLL_DICE'; forcedDice?: [number, number] }
  | { type: 'BUY_PROPERTY' }
  | { type: 'DECLINE_PROPERTY' }
  | { type: 'PLACE_BID'; amount: number }
  | { type: 'PASS_AUCTION' }
  | { type: 'END_TURN' }
  | { type: 'BUILD_HOUSE'; spaceIndex: number }
  | { type: 'SELL_HOUSE'; spaceIndex: number }
  | { type: 'MORTGAGE_PROPERTY'; spaceIndex: number }
  | { type: 'UNMORTGAGE_PROPERTY'; spaceIndex: number }
  | { type: 'PAY_JAIL_FINE' }
  | { type: 'USE_JAIL_CARD' }
  | {
      type: 'PROPOSE_TRADE';
      targetPlayerId?: MonopolyPlayerId;
      offerCash: number;
      requestCash: number;
      offerSpaces: number[];
      requestSpaces: number[];
      offerJailCards: number;
      requestJailCards: number;
    }
  | { type: 'ACCEPT_TRADE' }
  | { type: 'DECLINE_TRADE' }
  | {
      type: 'COUNTER_TRADE';
      offerCash: number;
      requestCash: number;
      offerSpaces: number[];
      requestSpaces: number[];
      offerJailCards: number;
      requestJailCards: number;
    }
  | { type: 'PAY_DEBT' }
  | { type: 'DECLARE_BANKRUPTCY' };
