import type { ParchisiColor, ParchisiState } from '../types/duoplay';
import type { MonopolyPlayerId, MonopolyState } from './monopolyTypes';
import type { MirageState } from './mirageTypes';
import { getMiragePodiumSeats } from './mirageEngine';
import type { PoolState } from './poolTypes';
import type { Hez2State } from './hez2Types';
import type { ImpostorState } from './impostorTypes';
import type { OneBodyMultiplayerState } from '../games/onebody/oneBodySync';
import {
  HEIST_DURATION_SEC,
  computeHeistGrade,
  type HeistGrade,
} from '../games/onebody/oneBodyHeistLogic';

export const WALLET_STORAGE_KEY = 'titrit_wallet_v1';
export const INITIAL_WALLET_COINS = 1000;
export const REFILL_THRESHOLD = 250;
export const REFILL_AMOUNT = 500;
export const MAX_LEDGER_HISTORY = 32;

export const STAKE_TIERS = [0, 50, 100, 250, 500] as const;
export type StakeTier = (typeof STAKE_TIERS)[number];

export type CasinoGameKey =
  | 'parcheesi'
  | 'monopoly'
  | 'mirage'
  | 'pool'
  | 'hez2'
  | 'impostor'
  | 'onebody'
  | 'kitchen';

/** Co-op games that strictly never use Coin Betting / stakes */
export const COOP_GAMES = new Set<CasinoGameKey>(['kitchen', 'onebody']);

export function isCoopGame(gameKey: string | null | undefined): boolean {
  return Boolean(gameKey && COOP_GAMES.has(gameKey as CasinoGameKey));
}

export type KitchenStarRating = 0 | 1 | 2 | 3;

export const ONEBODY_GRADE_MULTIPLIERS: Record<HeistGrade, number> = {
  S: 2.0,
  A: 1.75,
  B: 1.5,
  C: 1.25,
};

export const ONEBODY_FREE_MODE_BONUS: Record<HeistGrade, number> = {
  S: 40,
  A: 30,
  B: 20,
  C: 15,
};

export const KITCHEN_STAR_MULTIPLIERS: Record<1 | 2 | 3, number> = {
  3: 2.0,
  2: 1.5,
  1: 1.15,
};

export const KITCHEN_FREE_MODE_BONUS: Record<1 | 2 | 3, number> = {
  3: 45,
  2: 30,
  1: 15,
};

export interface ActiveMatchStake {
  matchId: string;
  gameKey: CasinoGameKey;
  entryBet: number; // 0, 50, 100, 250, or 500
  potTotal: number; // entryBet * participantIds.length
  participantIds: string[]; // Players who bought into this match (e.g. "seat-0", "seat-1")
  debitedMatchIds: string[]; // Prevents double-deduction on refresh
  settledMatchIds: string[]; // Prevents double-payout on refresh
  payouts?: Record<string, number>;
}

export interface PersistedWalletState {
  coins: number;
  debitedMatchIds: string[];
  settledMatchIds: string[];
}

export interface MatchOutcomeSnapshot {
  matchId: string;
  gameKey: CasinoGameKey;
  isOver: boolean;
  participantIds: string[];
  /** Ranked winners: [1st, 2nd?, 3rd?...] using canonical "seat-N" IDs */
  rankedWinnerIds: string[];
  /** Optional co-op heist metadata for 'onebody' */
  heistGrade?: HeistGrade | null;
  heistTimeLeftSec?: number | null;
}

export function seatToPlayerId(seat: number): string {
  const safe = Math.max(0, Math.min(3, Math.trunc(seat)));
  return `seat-${safe}`;
}

export function isValidStakeTier(value: unknown): value is StakeTier {
  return typeof value === 'number' && (STAKE_TIERS as readonly number[]).includes(value);
}

export function normalizeStakeTier(value: unknown, fallback: StakeTier = 0): StakeTier {
  if (isValidStakeTier(value)) return value;
  const num = Number(value);
  if (isValidStakeTier(num)) return num;
  return fallback;
}

export function sanitizeCoinBalance(value: unknown, fallback = INITIAL_WALLET_COINS): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(10_000_000, Math.round(value)));
}

function capLedgerIds(ids: readonly string[] | undefined): string[] {
  if (!Array.isArray(ids)) return [];
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const raw of ids) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim().slice(0, 80);
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    clean.push(trimmed);
  }
  return clean.slice(-MAX_LEDGER_HISTORY);
}

export function createDefaultWalletState(): PersistedWalletState {
  return {
    coins: INITIAL_WALLET_COINS,
    debitedMatchIds: [],
    settledMatchIds: [],
  };
}

export function parsePersistedWallet(raw: string | null): PersistedWalletState {
  if (!raw) return createDefaultWalletState();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === 'number' && Number.isFinite(parsed)) {
      return {
        coins: sanitizeCoinBalance(parsed),
        debitedMatchIds: [],
        settledMatchIds: [],
      };
    }
    if (parsed && typeof parsed === 'object') {
      const obj = parsed as Partial<PersistedWalletState>;
      return {
        coins: sanitizeCoinBalance(obj.coins, INITIAL_WALLET_COINS),
        debitedMatchIds: capLedgerIds(obj.debitedMatchIds),
        settledMatchIds: capLedgerIds(obj.settledMatchIds),
      };
    }
  } catch {
    // Ignore malformed localStorage entries and recover cleanly
  }
  return createDefaultWalletState();
}

export function loadPersistedWallet(): PersistedWalletState {
  if (typeof window === 'undefined') return createDefaultWalletState();
  try {
    return parsePersistedWallet(window.localStorage.getItem(WALLET_STORAGE_KEY));
  } catch {
    return createDefaultWalletState();
  }
}

export function savePersistedWallet(wallet: PersistedWalletState): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: PersistedWalletState = {
      coins: sanitizeCoinBalance(wallet.coins),
      debitedMatchIds: capLedgerIds(wallet.debitedMatchIds),
      settledMatchIds: capLedgerIds(wallet.settledMatchIds),
    };
    window.localStorage.setItem(WALLET_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota / private mode storage errors
  }
}

export function canClaimFreeRefill(coins: number): boolean {
  return sanitizeCoinBalance(coins, 0) < REFILL_THRESHOLD;
}

export function claimFreeRefill(wallet: PersistedWalletState): {
  wallet: PersistedWalletState;
  refilled: boolean;
  delta: number;
} {
  const safeCoins = sanitizeCoinBalance(wallet.coins, 0);
  if (!canClaimFreeRefill(safeCoins)) {
    return { wallet: { ...wallet, coins: safeCoins }, refilled: false, delta: 0 };
  }
  return {
    wallet: {
      ...wallet,
      coins: safeCoins + REFILL_AMOUNT,
    },
    refilled: true,
    delta: REFILL_AMOUNT,
  };
}

/**
 * Atomically credits `+100` reward coins from the explicit user-clicked Smartlink refill flow.
 * Safe across all balances while preserving existing `claimFreeRefill` emergency-threshold rules.
 */
export function creditSmartlinkReward(
  wallet: PersistedWalletState,
  amount = 100,
): {
  wallet: PersistedWalletState;
  credited: boolean;
  delta: number;
} {
  const safeCoins = sanitizeCoinBalance(wallet.coins, 0);
  const safeAmount = Math.max(0, Math.min(10_000, Math.round(Number.isFinite(amount) ? amount : 0)));
  if (safeAmount <= 0) {
    return { wallet: { ...wallet, coins: safeCoins }, credited: false, delta: 0 };
  }
  const nextCoins = sanitizeCoinBalance(safeCoins + safeAmount, safeCoins);
  const actualDelta = Math.max(0, nextCoins - safeCoins);
  return {
    wallet: {
      ...wallet,
      coins: nextCoins,
    },
    credited: actualDelta > 0,
    delta: actualDelta,
  };
}

export function canAffordStake(coins: number, stake: number): boolean {
  if (stake <= 0) return true;
  return sanitizeCoinBalance(coins, 0) >= stake;
}

export function getMaxAffordableStake(coins: number): StakeTier {
  const safeCoins = sanitizeCoinBalance(coins, 0);
  let best: StakeTier = 0;
  for (const tier of STAKE_TIERS) {
    if (safeCoins >= tier) {
      best = tier;
    }
  }
  return best;
}

export function clampStakeToAffordable(requestedStake: StakeTier, coins: number): StakeTier {
  if (canAffordStake(coins, requestedStake)) return requestedStake;
  return getMaxAffordableStake(coins);
}

/**
 * Computes the effective affordable stake across all human participants in a room.
 * In Solo AI mode, AI bots automatically match the human player's chosen tier.
 */
export function resolveRoomAffordableStake(
  requestedStake: StakeTier,
  participantBalances: readonly number[],
): StakeTier {
  if (requestedStake === 0) return 0;
  if (participantBalances.length === 0) return requestedStake;
  const minBalance = participantBalances.reduce(
    (acc, bal) => Math.min(acc, sanitizeCoinBalance(bal, INITIAL_WALLET_COINS)),
    Number.POSITIVE_INFINITY,
  );
  if (!Number.isFinite(minBalance)) return requestedStake;
  return clampStakeToAffordable(requestedStake, minBalance);
}

export function createActiveMatchStake(params: {
  matchId: string;
  gameKey: CasinoGameKey;
  entryBet: number;
  participantIds: readonly string[];
  prevDebitedMatchIds?: readonly string[];
  prevSettledMatchIds?: readonly string[];
}): ActiveMatchStake {
  const entryBet = normalizeStakeTier(params.entryBet, 0);
  const uniqueParticipants: string[] = [];
  const seen = new Set<string>();
  for (const id of params.participantIds) {
    const clean = id.trim().slice(0, 24);
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      uniqueParticipants.push(clean);
    }
  }
  const potTotal = entryBet * uniqueParticipants.length;
  const debitedMatchIds =
    entryBet > 0
      ? capLedgerIds([...(params.prevDebitedMatchIds ?? []), params.matchId])
      : capLedgerIds(params.prevDebitedMatchIds);

  return {
    matchId: params.matchId.trim().slice(0, 80),
    gameKey: params.gameKey,
    entryBet,
    potTotal,
    participantIds: uniqueParticipants,
    debitedMatchIds,
    settledMatchIds: capLedgerIds(params.prevSettledMatchIds),
  };
}

/**
 * Idempotently deducts the match buy-in from the local player's wallet ONCE per matchId.
 * Safe across page refreshes, reconnects, and duplicate snapshots.
 */
export function debitMatchEntryForPlayer(
  wallet: PersistedWalletState,
  stake: ActiveMatchStake | null | undefined,
  localPlayerId: string,
): { wallet: PersistedWalletState; debited: boolean; amount: number } {
  if (!stake || stake.entryBet <= 0 || !stake.matchId || isCoopGame(stake.gameKey)) {
    return { wallet, debited: false, amount: 0 };
  }
  if (!stake.participantIds.includes(localPlayerId)) {
    return { wallet, debited: false, amount: 0 };
  }
  if (wallet.debitedMatchIds.includes(stake.matchId)) {
    return { wallet, debited: false, amount: 0 };
  }
  const currentCoins = sanitizeCoinBalance(wallet.coins, 0);
  const actualDebit = Math.min(currentCoins, stake.entryBet);
  return {
    wallet: {
      coins: currentCoins - actualDebit,
      debitedMatchIds: capLedgerIds([...wallet.debitedMatchIds, stake.matchId]),
      settledMatchIds: wallet.settledMatchIds,
    },
    debited: actualDebit > 0,
    amount: actualDebit,
  };
}

export function getOneBodyPaidStorageKey(matchId: string): string {
  return `titrit_onebody_paid_${matchId.trim()}`;
}

export function hasOneBodyMatchBeenPaid(matchId: string): boolean {
  const clean = matchId.trim();
  if (!clean || typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(getOneBodyPaidStorageKey(clean)) === '1';
  } catch {
    return false;
  }
}

export function markOneBodyMatchPaid(matchId: string): void {
  const clean = matchId.trim();
  if (!clean || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getOneBodyPaidStorageKey(clean), '1');
  } catch {
    // Ignore storage failures
  }
}

/**
 * Pure co-op heist payout calculator for La Galère / Agent 404 ('onebody'):
 * - Defeat (`isVictory === false`): 0 coins (staked buy-in lost cleanly to the Museum Vault; 0 lost in Free Mode).
 * - Staked Victory (`entryBet > 0`): each surviving teammate receives `Math.round(entryBet * multiplier)`
 *   where S = 2.0×, A = 1.75×, B = 1.5×, C = 1.25×.
 * - Free Mode Victory (`entryBet === 0`): celebratory Vault Diamond Bonus (S: +40, A: +30, B: +20, C: +15).
 */
export function computeOneBodyCoopPayout(
  entryBet: number,
  grade: HeistGrade | null | undefined,
  isVictory: boolean,
): number {
  if (!isVictory) return 0;
  const safeGrade: HeistGrade =
    grade === 'S' || grade === 'A' || grade === 'B' || grade === 'C' ? grade : 'C';
  const safeBet = Math.max(0, Math.round(Number.isFinite(entryBet) ? entryBet : 0));
  if (safeBet > 0) {
    return Math.round(safeBet * ONEBODY_GRADE_MULTIPLIERS[safeGrade]);
  }
  return ONEBODY_FREE_MODE_BONUS[safeGrade];
}

export function getKitchenPaidStorageKey(matchId: string): string {
  return `titrit_kitchen_paid_${matchId.trim()}`;
}

export function hasKitchenMatchBeenPaid(matchId: string): boolean {
  const clean = matchId.trim();
  if (!clean || typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(getKitchenPaidStorageKey(clean)) === '1';
  } catch {
    return false;
  }
}

export function markKitchenMatchPaid(matchId: string): void {
  const clean = matchId.trim();
  if (!clean || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getKitchenPaidStorageKey(clean), '1');
  } catch {
    // Ignore storage failures
  }
}

/**
 * Pure co-op shift payout calculator for La Cuisine en Feu / Tagine Chaos ('kitchen'):
 * - 0★ Shift Failed: 0 coins (staked buy-in lost cleanly; 0 lost in Free Mode).
 * - Staked Shift (`entryBet > 0`): each seated chef receives `Math.round(entryBet * multiplier)`
 *   where 3★ = 2.0×, 2★ = 1.5×, 1★ = 1.15×.
 * - Free Mode (`entryBet === 0`): Kitchen Tip Bonus (3★: +45, 2★: +30, 1★: +15).
 */
export function computeKitchenCoopPayout(
  entryBet: number,
  starsEarned: KitchenStarRating | null | undefined,
): number {
  if (starsEarned !== 1 && starsEarned !== 2 && starsEarned !== 3) return 0;
  const safeBet = Math.max(0, Math.round(Number.isFinite(entryBet) ? entryBet : 0));
  if (safeBet > 0) {
    const pct = Math.round(KITCHEN_STAR_MULTIPLIERS[starsEarned] * 100);
    return Math.round((safeBet * pct) / 100);
  }
  return KITCHEN_FREE_MODE_BONUS[starsEarned];
}

/**
 * Computes exact integer payouts summing to `stake.potTotal` with zero coin leakage
 * (plus grade-scaled co-op Vault Diamond rewards for 'onebody' and star-scaled shift rewards for 'kitchen').
 * - 1v1 / 2-player matches and single-winner games: 100% winner takes all.
 * - 3–4 player podium games (e.g. Hez 2 with >= 2 ranked winners): 75% to 1st, 25% to 2nd.
 * - La Galère / Agent 404 ('onebody'): every surviving teammate wins stake × grade multiplier (or free-mode Diamond bonus).
 * - La Cuisine en Feu / Tagine Chaos ('kitchen'): every seated chef wins stake × star multiplier (or free-mode Kitchen Tip bonus).
 */
export function computeMatchPayouts(
  stake: ActiveMatchStake,
  rankedWinnerIds: readonly string[],
  options?: { heistGrade?: HeistGrade | null; kitchenStars?: KitchenStarRating | null },
): Record<string, number> {
  const validRanked = rankedWinnerIds.filter((id) => stake.participantIds.includes(id));

  if (stake.gameKey === 'onebody') {
    if (validRanked.length === 0) return {};
    const perTeammate = computeOneBodyCoopPayout(stake.entryBet, options?.heistGrade, true);
    if (perTeammate <= 0) return {};
    const payouts: Record<string, number> = {};
    for (const id of validRanked) {
      payouts[id] = perTeammate;
    }
    return payouts;
  }

  if (stake.gameKey === 'kitchen') {
    if (validRanked.length === 0) return {};
    const perChef = computeKitchenCoopPayout(stake.entryBet, options?.kitchenStars);
    if (perChef <= 0) return {};
    const payouts: Record<string, number> = {};
    for (const id of validRanked) {
      payouts[id] = perChef;
    }
    return payouts;
  }

  if (stake.entryBet <= 0 || stake.potTotal <= 0) return {};
  if (validRanked.length === 0) return {};

  if (stake.gameKey === 'impostor' && validRanked.length >= 2) {
    const share = Math.floor(stake.potTotal / validRanked.length);
    const remainder = stake.potTotal - share * validRanked.length;
    const payouts: Record<string, number> = {};
    validRanked.forEach((id, idx) => {
      payouts[id] = share + (idx < remainder ? 1 : 0);
    });
    return payouts;
  }

  if (stake.participantIds.length >= 3 && validRanked.length >= 2) {
    const secondShare = Math.floor(stake.potTotal * 0.25);
    const firstShare = stake.potTotal - secondShare;
    return {
      [validRanked[0]]: firstShare,
      [validRanked[1]]: secondShare,
    };
  }

  return {
    [validRanked[0]]: stake.potTotal,
  };
}

/**
 * Idempotently settles an `ActiveMatchStake` ONCE per `matchId`.
 * Repeated calls for an already settled match return `settledNow: false` and preserve original payouts.
 */
export function settleActiveMatchStake(
  stake: ActiveMatchStake,
  rankedWinnerIds: readonly string[],
  options?: { heistGrade?: HeistGrade | null; kitchenStars?: KitchenStarRating | null },
): { stake: ActiveMatchStake; settledNow: boolean; payouts: Record<string, number> } {
  if (stake.settledMatchIds.includes(stake.matchId)) {
    return {
      stake,
      settledNow: false,
      payouts: stake.payouts ?? {},
    };
  }

  const payouts = computeMatchPayouts(stake, rankedWinnerIds, options);
  const nextStake: ActiveMatchStake = {
    ...stake,
    settledMatchIds: capLedgerIds([...stake.settledMatchIds, stake.matchId]),
    payouts,
  };

  return {
    stake: nextStake,
    settledNow: true,
    payouts,
  };
}

/**
 * Idempotently credits the local player's payout from a settled `ActiveMatchStake` ONCE per matchId.
 */
export function creditMatchPayoutForPlayer(
  wallet: PersistedWalletState,
  stake: ActiveMatchStake | null | undefined,
  localPlayerId: string,
): { wallet: PersistedWalletState; credited: boolean; amount: number } {
  if (!stake || !stake.matchId || !stake.settledMatchIds.includes(stake.matchId)) {
    return { wallet, credited: false, amount: 0 };
  }
  if (wallet.settledMatchIds.includes(stake.matchId)) {
    return { wallet, credited: false, amount: 0 };
  }
  if (stake.gameKey === 'onebody' && hasOneBodyMatchBeenPaid(stake.matchId)) {
    return {
      wallet: {
        ...wallet,
        settledMatchIds: capLedgerIds([...wallet.settledMatchIds, stake.matchId]),
      },
      credited: false,
      amount: 0,
    };
  }
  if (stake.gameKey === 'kitchen' && hasKitchenMatchBeenPaid(stake.matchId)) {
    return {
      wallet: {
        ...wallet,
        settledMatchIds: capLedgerIds([...wallet.settledMatchIds, stake.matchId]),
      },
      credited: false,
      amount: 0,
    };
  }

  const payout = Math.max(0, Math.round(stake.payouts?.[localPlayerId] ?? 0));
  const nextWallet: PersistedWalletState = {
    coins: sanitizeCoinBalance(wallet.coins, 0) + payout,
    debitedMatchIds: wallet.debitedMatchIds,
    settledMatchIds: capLedgerIds([...wallet.settledMatchIds, stake.matchId]),
  };

  if (stake.gameKey === 'onebody') {
    markOneBodyMatchPaid(stake.matchId);
  } else if (stake.gameKey === 'kitchen') {
    markKitchenMatchPaid(stake.matchId);
  }

  return {
    wallet: nextWallet,
    credited: payout > 0,
    amount: payout,
  };
}

export function parseActiveMatchStake(raw: unknown): ActiveMatchStake | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const matchId = typeof obj.matchId === 'string' ? obj.matchId.trim() : '';
  const gameKey = obj.gameKey;
  if (
    !matchId ||
    (gameKey !== 'parcheesi' &&
      gameKey !== 'monopoly' &&
      gameKey !== 'mirage' &&
      gameKey !== 'pool' &&
      gameKey !== 'hez2' &&
      gameKey !== 'impostor' &&
      gameKey !== 'onebody' &&
      gameKey !== 'kitchen')
  ) {
    return null;
  }
  const entryBet = normalizeStakeTier(obj.entryBet, 0);
  const participantIds = Array.isArray(obj.participantIds)
    ? obj.participantIds.filter((id): id is string => typeof id === 'string' && id.length > 0).slice(0, 4)
    : [];
  const potTotal =
    typeof obj.potTotal === 'number' && Number.isFinite(obj.potTotal) && obj.potTotal >= 0
      ? Math.round(obj.potTotal)
      : entryBet * participantIds.length;

  let payouts: Record<string, number> | undefined;
  if (obj.payouts && typeof obj.payouts === 'object' && !Array.isArray(obj.payouts)) {
    const cleanPayouts: Record<string, number> = {};
    for (const [k, v] of Object.entries(obj.payouts as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        cleanPayouts[k] = Math.round(v);
      }
    }
    payouts = cleanPayouts;
  }

  return {
    matchId,
    gameKey,
    entryBet,
    potTotal,
    participantIds,
    debitedMatchIds: capLedgerIds(obj.debitedMatchIds as string[] | undefined),
    settledMatchIds: capLedgerIds(obj.settledMatchIds as string[] | undefined),
    ...(payouts ? { payouts } : {}),
  };
}

const MONOPOLY_ID_TO_SEAT: Record<MonopolyPlayerId, number> = {
  host: 0,
  guest: 1,
  p2: 2,
  p3: 3,
};

/**
 * Pure outcome extractor unifying all 7 TitritGames engines without altering any game rules.
 */
export function extractMatchOutcome(
  gameKey: CasinoGameKey,
  state:
    | ParchisiState
    | MonopolyState
    | MirageState
    | PoolState
    | Hez2State
    | ImpostorState
    | OneBodyMultiplayerState
    | null
    | undefined,
): MatchOutcomeSnapshot | null {
  if (!state) return null;

  if (gameKey === 'parcheesi') {
    const ps = state as ParchisiState;
    const participantIds = ps.activeColors.map((_, idx) => seatToPlayerId(idx));
    const winnerIdx = ps.winner ? ps.activeColors.indexOf(ps.winner as ParchisiColor) : -1;
    const isOver = ps.phase === 'GAME_OVER' && winnerIdx >= 0;
    return {
      matchId: ps.matchId,
      gameKey,
      isOver,
      participantIds,
      rankedWinnerIds: isOver ? [seatToPlayerId(winnerIdx)] : [],
    };
  }

  if (gameKey === 'monopoly') {
    const ms = state as MonopolyState;
    const order: MonopolyPlayerId[] =
      Array.isArray(ms.playerOrder) && ms.playerOrder.length > 0
        ? ms.playerOrder
        : (Object.keys(ms.players) as MonopolyPlayerId[]);
    const participantIds = order.map((pid) => seatToPlayerId(MONOPOLY_ID_TO_SEAT[pid] ?? 0));
    const isOver = ms.phase === 'GAME_OVER' && Boolean(ms.winner);
    const winnerSeat = ms.winner ? (MONOPOLY_ID_TO_SEAT[ms.winner] ?? 0) : -1;
    return {
      matchId: ms.matchId,
      gameKey,
      isOver,
      participantIds,
      rankedWinnerIds: isOver && winnerSeat >= 0 ? [seatToPlayerId(winnerSeat)] : [],
    };
  }

  if (gameKey === 'mirage') {
    const mr = state as MirageState;
    const participantIds = mr.players.map((p) => seatToPlayerId(p.seat));
    const isOver = mr.phase === 'game_over' && mr.winnerSeat !== null;
    return {
      matchId: mr.matchId,
      gameKey,
      isOver,
      participantIds,
      rankedWinnerIds: isOver ? getMiragePodiumSeats(mr).map((seat) => seatToPlayerId(seat)) : [],
    };
  }

  if (gameKey === 'pool') {
    const pl = state as PoolState;
    const participantIds = pl.playerSeats.map((seat) => seatToPlayerId(seat));
    const isOver = pl.phase === 'GAME_OVER' && pl.winnerSeat !== null;
    return {
      matchId: pl.matchId,
      gameKey,
      isOver,
      participantIds,
      rankedWinnerIds: isOver && pl.winnerSeat !== null ? [seatToPlayerId(pl.winnerSeat)] : [],
    };
  }

  if (gameKey === 'hez2') {
    const hz = state as Hez2State;
    const participantIds = hz.players.map((p) => p.id);
    const isOver = Boolean(hz.isRoundOver && hz.finishedOrder.length > 0);
    return {
      matchId: hz.matchId,
      gameKey,
      isOver,
      participantIds,
      rankedWinnerIds: isOver ? [...hz.finishedOrder] : [],
    };
  }

  if (gameKey === 'impostor') {
    const imp = state as ImpostorState;
    const participantIds = imp.players.map((p) => seatToPlayerId(p.seat));
    const isOver = imp.phase === 'game_over' && imp.winnerSeats.length > 0;
    return {
      matchId: imp.matchId,
      gameKey,
      isOver,
      participantIds,
      rankedWinnerIds: isOver ? imp.winnerSeats.map((seat) => seatToPlayerId(seat)) : [],
    };
  }

  if (gameKey === 'onebody') {
    const ob = state as OneBodyMultiplayerState;
    const participantIds =
      Array.isArray(ob.roleOrder) && ob.roleOrder.length > 0
        ? [...ob.roleOrder]
        : Object.keys(ob.roleAssignments ?? {});
    const isVictory = ob.matchPhase === 'victory' && Boolean(ob.extracted);
    const isDefeat = ob.matchPhase === 'defeat';
    const isOver = isVictory || isDefeat;
    const fallbackRemaining = Math.max(
      0,
      Math.round(
        HEIST_DURATION_SEC -
          (Math.max(0, (ob.updatedAt - ob.startedAt) / 1000) + Math.max(0, ob.timePenaltySec)),
      ),
    );
    const heistTimeLeftSec =
      typeof ob.finalTimeLeftSec === 'number' && Number.isFinite(ob.finalTimeLeftSec)
        ? Math.max(0, Math.round(ob.finalTimeLeftSec))
        : isVictory
          ? fallbackRemaining
          : 0;
    const heistGrade: HeistGrade | null = isVictory
      ? ob.finalGrade === 'S' || ob.finalGrade === 'A' || ob.finalGrade === 'B' || ob.finalGrade === 'C'
        ? ob.finalGrade
        : computeHeistGrade(heistTimeLeftSec, ob.alertsCount)
      : null;

    return {
      matchId: ob.matchId,
      gameKey,
      isOver,
      participantIds,
      rankedWinnerIds: isVictory ? participantIds : [],
      heistGrade,
      heistTimeLeftSec: isOver ? heistTimeLeftSec : null,
    };
  }

  return null;
}
