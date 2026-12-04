import type { RoomSeatColor, RoomSeatIndex } from '../types/duoplay';

export type MirageRelicType = 'sun' | 'moon' | 'star';
export type MirageCardType = MirageRelicType | 'crown';
export type MirageMaskId = 'falcon' | 'cobra' | 'lion' | 'phoenix';
export type MiragePhase =
  | 'pre_match'
  | 'round_intro'
  | 'playing'
  | 'accusation_reveal'
  | 'game_over';

export const MIRAGE_RELICS: readonly MirageRelicType[] = ['sun', 'moon', 'star'];
export const MIRAGE_MASKS: readonly MirageMaskId[] = ['falcon', 'cobra', 'lion', 'phoenix'];
export const MIRAGE_STARTING_SEALS = 3;
export const MIRAGE_HAND_SIZE = 5;
export const MIRAGE_MAX_PLAY_CARDS = 3;
export const MIRAGE_TURN_DURATION_MS = 25_000;
export const MIRAGE_ROUND_INTRO_MS = 2_100;
export const MIRAGE_ACCUSATION_REVEAL_MS = 3_800;

export interface MirageCard {
  id: string;
  type: MirageCardType;
}

export interface MirageParticipantInit {
  seat: RoomSeatIndex;
  name: string;
  color: RoomSeatColor;
  isAi: boolean;
  mask?: MirageMaskId;
}

export interface MiragePlayerState {
  seat: RoomSeatIndex;
  id: string;
  name: string;
  color: RoomSeatColor;
  mask: MirageMaskId;
  isAi: boolean;
  seals: number;
  eliminated: boolean;
  safeThisRound: boolean;
  ready: boolean;
  hand: MirageCard[];
}

export interface MirageLastPlay {
  playerSeat: RoomSeatIndex;
  playerId: string;
  playerName: string;
  cards: MirageCard[];
  count: number;
  declaredRelic: MirageRelicType;
}

export interface MirageAccusationState {
  accuserSeat: RoomSeatIndex;
  accuserId: string;
  accuserName: string;
  accusedSeat: RoomSeatIndex;
  accusedId: string;
  accusedName: string;
  cards: MirageCard[];
  targetRelic: MirageRelicType;
  isTruth: boolean;
  loserSeat: RoomSeatIndex;
  loserId: string;
  loserName: string;
  loserSealsAfter: number;
  loserEliminated: boolean;
}

export interface MirageState {
  matchId: string;
  stateVersion: number;
  turnVersion: number;
  phase: MiragePhase;
  round: number;
  targetRelic: MirageRelicType;
  players: MiragePlayerState[];
  currentTurnIndex: number;
  roundStarterIndex: number;
  lastPlay: MirageLastPlay | null;
  tablePileCount: number;
  accusation: MirageAccusationState | null;
  eliminationOrder: number[];
  winnerSeat: RoomSeatIndex | null;
  turnDeadline: number;
  phaseDeadline: number;
  rngSeed: number;
  updatedAt: number;
}

export type MirageAction =
  | { type: 'SELECT_MASK'; mask: MirageMaskId }
  | { type: 'CONFIRM_PRE_MATCH'; mask?: MirageMaskId }
  | { type: 'ADVANCE_ROUND_INTRO' }
  | { type: 'PLAY_CARDS'; cardIds: string[] }
  | { type: 'CALL_KEDBA' }
  | { type: 'ADVANCE_AFTER_ACCUSATION' }
  | { type: 'TIMEOUT_FALLBACK' }
  | { type: 'REMATCH' };
