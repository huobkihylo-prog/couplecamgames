import type { RoomSeatColor, RoomSeatIndex } from '../types/duoplay';

export type ImpostorCharId = 'moustache' | 'bandit' | 'carnival' | 'ninja';

export const IMPOSTOR_CHAR_ORDER: readonly ImpostorCharId[] = [
  'moustache',
  'bandit',
  'carnival',
  'ninja',
];

export type ImpostorMode = 'barra' | 'undercover';

export type ImpostorCategoryId = 'jobs' | 'music' | 'living' | 'roles' | 'food' | 'places';

export const IMPOSTOR_CATEGORY_ORDER: readonly ImpostorCategoryId[] = [
  'jobs',
  'music',
  'living',
  'roles',
  'food',
  'places',
];

export type ImpostorCategoryChoice = 'random' | ImpostorCategoryId;

export type ImpostorPhase =
  | 'pre_match'
  | 'role_reveal'
  | 'clue_round'
  | 'debate'
  | 'voting'
  | 'vote_reveal'
  | 'impostor_last_chance'
  | 'game_over';

export type ImpostorRole = 'crew' | 'impostor' | 'intruder';

export type ImpostorReactionId = 'suspect' | 'laugh' | 'innocent';

export type ImpostorWinnerSide = 'crew' | 'impostor' | null;

export type ImpostorEndReason =
  | 'impostor_caught_undercover'
  | 'impostor_failed_guess'
  | 'impostor_guessed_word'
  | 'impostor_survived_vote'
  | 'impostor_survived_tie'
  | null;

export const IMPOSTOR_ROLE_REVEAL_MS = 8000;
export const IMPOSTOR_CLUE_TURN_MS = 14000;
export const IMPOSTOR_DEBATE_MS = 35000;
export const IMPOSTOR_VOTING_MS = 20000;
export const IMPOSTOR_VOTE_REVEAL_MS = 3500;
export const IMPOSTOR_LAST_CHANCE_MS = 12000;

export interface ImpostorPlayer {
  seat: RoomSeatIndex;
  name: string;
  color: RoomSeatColor;
  isAi: boolean;
  character: ImpostorCharId;
  role: ImpostorRole;
  ready: boolean;
  votedFor: RoomSeatIndex | null;
  wantsVoteNow: boolean;
  clues: string[];
  lastReaction: ImpostorReactionId | null;
  lastReactionAt: number;
}

export interface ImpostorState {
  matchId: string;
  turnVersion: number;
  phase: ImpostorPhase;
  mode: ImpostorMode;
  selectedCategory: ImpostorCategoryChoice;
  categoryId: ImpostorCategoryId;
  wordPairId: string;
  players: ImpostorPlayer[];
  impostorSeat: RoomSeatIndex;
  clueRoundNumber: 1 | 2;
  activeClueOrderIndex: number;
  phaseStartedAt: number;
  phaseDeadline: number;
  accusedSeat: RoomSeatIndex | null;
  voteTally: Record<string, number>;
  lastChanceOptionIds: string[];
  lastChanceGuessId: string | null;
  winnerSide: ImpostorWinnerSide;
  winnerSeats: RoomSeatIndex[];
  endReason: ImpostorEndReason;
  mvpSeat: RoomSeatIndex | null;
  rngSeed: number;
  updatedAt: number;
}

export type ImpostorAction =
  | { type: 'SET_CHARACTER'; character: ImpostorCharId }
  | { type: 'SET_MODE'; mode: ImpostorMode }
  | { type: 'SET_CATEGORY'; category: ImpostorCategoryChoice }
  | { type: 'CONFIRM_PRE_MATCH' }
  | { type: 'MARK_READY' }
  | { type: 'ADVANCE_ROLE_REVEAL' }
  | { type: 'SUBMIT_CLUE'; text?: string }
  | { type: 'ADVANCE_CLUE_TURN' }
  | { type: 'SEND_COMIC_STAMP'; reaction: ImpostorReactionId }
  | { type: 'TOGGLE_VOTE_NOW' }
  | { type: 'ADVANCE_TO_VOTING' }
  | { type: 'CAST_VOTE'; targetSeat: RoomSeatIndex }
  | { type: 'RESOLVE_VOTING' }
  | { type: 'ADVANCE_VOTE_REVEAL' }
  | { type: 'SUBMIT_LAST_CHANCE_GUESS'; wordPairId: string }
  | { type: 'TIMEOUT_LAST_CHANCE' }
  | { type: 'REMATCH' };
