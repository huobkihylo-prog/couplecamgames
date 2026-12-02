import type { RoomSeatColor, RoomSeatIndex } from '../types/duoplay';

/**
 * Traditional 4-suit Moroccan Carta deck:
 * - dheb: Coins / Oros (Gold)
 * - kbas: Cups / Copas (Coral / Red)
 * - sif: Swords / Espadas (Sapphire Blue)
 * - zrawet: Clubs / Bastos (Emerald Green)
 */
export type Hez2Suit = 'dheb' | 'kbas' | 'sif' | 'zrawet';

export const HEZ2_SUITS: readonly Hez2Suit[] = ['dheb', 'kbas', 'sif', 'zrawet'];

/**
 * 10 ranks per suit = 40 cards total (no 8s, no 9s).
 * Special cards:
 * - 7: Hez 2 (+2 stackable)
 * - 6: Hez 1 (+1 stackable)
 * - 2: Skip next active player
 * - 11: Wish / Change Suit (playable on normal turn only)
 */
export type Hez2Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 10 | 11 | 12;

export const HEZ2_RANKS: readonly Hez2Rank[] = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];

export const HEZ2_SPECIAL_RANKS: readonly Hez2Rank[] = [2, 6, 7, 11];

export interface Hez2Card {
  /** Stable unique card ID e.g. "dheb-7", "sif-11" */
  id: string;
  suit: Hez2Suit;
  rank: Hez2Rank;
}

export interface Hez2PlayerInfo {
  /** Stable player ID e.g. "seat-0", "seat-1" */
  id: string;
  seat: RoomSeatIndex;
  name: string;
  color: RoomSeatColor;
  isAi: boolean;
}

export type Hez2ToastKind =
  | 'attack_7'
  | 'attack_6'
  | 'draw_penalty'
  | 'draw_one'
  | 'skip_2'
  | 'wish_suit'
  | 'player_finished'
  | 'deck_reshuffled'
  | 'round_over';

export interface Hez2ActionToast {
  seq: number;
  kind: Hez2ToastKind;
  actorSeat: RoomSeatIndex;
  actorName: string;
  targetSeat?: RoomSeatIndex;
  targetName?: string;
  amount?: number;
  suit?: Hez2Suit;
  rank?: Hez2Rank;
  place?: number;
}

export interface Hez2LastMove {
  seq: number;
  type: 'play' | 'draw' | 'suit';
  actorSeat: RoomSeatIndex;
  actorId: string;
  card?: Hez2Card;
  drawCount?: number;
  suit?: Hez2Suit;
}

export interface Hez2State {
  matchId: string;
  stateVersion: number;
  /** 2–4 players in fixed clockwise turn order */
  players: Hez2PlayerInfo[];
  /** Face-down draw pile (index 0 is the next card drawn) */
  deck: Hez2Card[];
  /** Face-up discard pile (last element is the current top card) */
  discardPile: Hez2Card[];
  /** Each player's current hand keyed by player.id */
  hands: Record<string, Hez2Card[]>;
  /** Currently active suit (matches top discard or wished suit after 11) */
  activeSuit: Hez2Suit;
  /** Accumulated penalty cards to draw (2/4/6/8 for 7-stack; 1/2/3/4 for 6-stack; 0 otherwise) */
  pendingDrawCount: number;
  /** Strict attack rank separation: 7 can only be countered by 7; 6 can only be countered by 6 */
  pendingAttackRank: 6 | 7 | null;
  /** Index into players[] of the active turn holder */
  currentPlayerIndex: number;
  /** Non-null when a player played 11 and must pick a new activeSuit before turn advances */
  awaitingSuitPlayerId: string | null;
  /** Ordered list of player IDs who have emptied their hands (1st, 2nd, 3rd, 4th) */
  finishedOrder: string[];
  lastMove: Hez2LastMove | null;
  lastActionToast: Hez2ActionToast | null;
  isRoundOver: boolean;
  rngSeed: number;
  updatedAt: number;
}

export type Hez2Action =
  | { type: 'PLAY_CARD'; cardId: string }
  | { type: 'CHOOSE_SUIT'; suit: Hez2Suit }
  | { type: 'DRAW_CARD' }
  | { type: 'REMATCH' };

export interface Hez2ParticipantInput {
  seat: RoomSeatIndex;
  name: string;
  color: RoomSeatColor;
  isAi?: boolean;
}
