import {
  REWARD_COIN_AMOUNT,
  REWARD_COOLDOWN_MS,
  isValidSmartlinkUrl,
} from './adConfig';

export { REWARD_COIN_AMOUNT, REWARD_COOLDOWN_MS };

export const REWARD_COOLDOWN_STORAGE_KEY = 'titrit_reward_cooldown_until';
/** Delay before swapping the native `<a>` into a disabled claiming button so iOS/Android launch the tab cleanly. */
export const REWARD_UI_SWITCH_DELAY_MS = 150;
/** Minimum elapsed time before a `window.focus` event alone counts as returning from the Smartlink tab. */
export const REWARD_RETURN_MIN_DELAY_MS = 500;
/** Safety fallback timer for desktop background tabs or split-screen browsing. */
export const REWARD_FALLBACK_TIMEOUT_MS = 4_000;

export interface RewardStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?: (key: string) => void;
}

export type RewardButtonMode = 'link' | 'claiming' | 'cooldown' | 'disabled';

function getDefaultStorage(): RewardStorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Loads the persisted reward cooldown expiration timestamp (epoch ms) from storage.
 * Returns `0` when absent, malformed, or already expired relative to `nowMs`.
 */
export function loadRewardCooldownUntil(
  storage: RewardStorageLike | null = getDefaultStorage(),
  nowMs = Date.now(),
): number {
  if (!storage) return 0;
  try {
    const raw = storage.getItem(REWARD_COOLDOWN_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= nowMs) {
      return 0;
    }
    // Cap against corrupted far-future clocks (> 24h)
    const maxAllowed = nowMs + 24 * 60 * 60 * 1000;
    return Math.min(Math.round(parsed), maxAllowed);
  } catch {
    return 0;
  }
}

export function saveRewardCooldownUntil(
  untilMs: number,
  storage: RewardStorageLike | null = getDefaultStorage(),
): number {
  const safeUntil = Number.isFinite(untilMs) && untilMs > 0 ? Math.round(untilMs) : 0;
  if (!storage) return safeUntil;
  try {
    if (safeUntil > 0) {
      storage.setItem(REWARD_COOLDOWN_STORAGE_KEY, String(safeUntil));
    } else {
      storage.removeItem?.(REWARD_COOLDOWN_STORAGE_KEY);
    }
  } catch {
    // Ignore private-mode / quota errors
  }
  return safeUntil;
}

export function getRewardCooldownRemainingMs(untilMs: number, nowMs = Date.now()): number {
  if (!Number.isFinite(untilMs) || untilMs <= nowMs) return 0;
  return Math.max(0, untilMs - nowMs);
}

export function getRewardCooldownRemainingSeconds(untilMs: number, nowMs = Date.now()): number {
  const remainingMs = getRewardCooldownRemainingMs(untilMs, nowMs);
  if (remainingMs <= 0) return 0;
  return Math.ceil(remainingMs / 1000);
}

/**
 * Formats a remaining cooldown duration in seconds as clean zero-padded `MM:SS`
 * (e.g. `300` -> `05:00`, `299` -> `04:59`, `65` -> `01:05`, `9` -> `00:09`).
 */
export function formatRewardCooldownMMSS(totalSeconds: number): string {
  const safe = Number.isFinite(totalSeconds) ? Math.max(0, Math.floor(totalSeconds)) : 0;
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Determines whether a tab-return event (`visibilitychange` -> `visible` or `window.focus`)
 * should finalize and credit the pending Smartlink reward.
 */
export function shouldCreditOnReturnEvent(params: {
  pending: boolean;
  hiddenSeen: boolean;
  startedAtMs: number;
  nowMs: number;
}): boolean {
  if (!params.pending) return false;
  if (params.hiddenSeen) return true;
  return params.nowMs - params.startedAtMs >= REWARD_RETURN_MIN_DELAY_MS;
}

/**
 * Pure UI mode resolver for the `+100 Free` reward control.
 * Ensures a native `<a>` is ONLY rendered when eligible, not claiming, not on cooldown,
 * and backed by a validated `https://` Smartlink URL.
 */
export function resolveRewardButtonMode(params: {
  smartlinkUrl: unknown;
  isClaiming: boolean;
  cooldownSeconds: number;
  eligible?: boolean;
}): RewardButtonMode {
  if (params.isClaiming) return 'claiming';
  if (params.cooldownSeconds > 0) return 'cooldown';
  if (params.eligible === false) return 'disabled';
  if (!isValidSmartlinkUrl(params.smartlinkUrl)) return 'disabled';
  return 'link';
}
