export const SPLASH_SEEN_STORAGE_KEY = 'titrit_splash_seen';

export const SPLASH_TIMING = {
  /** Smooth 0% -> 100% coral-to-gold progress bar fill duration. */
  fillDurationMs: 1400,
  /** Delay before triggering the smooth fade + subtle scale-down exit. */
  fadeStartMs: 1450,
  /** CSS transition duration for the exit fade-out. */
  fadeDurationMs: 300,
  /** Total time until SplashScreen unmounts cleanly from the DOM. */
  unmountMs: 1750,
} as const;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/**
 * Returns true if the URL query string carries an invite room code (?room=XXXX)
 * so invited friends bypass the splash intro with zero delay.
 */
export function hasInviteRoomParam(search: string): boolean {
  if (!search) return false;
  const trimmed = search.startsWith('?') ? search.slice(1) : search;
  if (!trimmed) return false;
  const params = new URLSearchParams(trimmed);
  const room = params.get('room');
  if (room !== null && room.trim().length > 0) return true;
  // Also recognize bare ?room= presence safely
  return /(?:^|&)room=/i.test(trimmed);
}

/**
 * Returns true if ?autostart=... is present (fast test/direct-entry bypass).
 */
export function hasAutostartParam(search: string): boolean {
  if (!search) return false;
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const auto = params.get('autostart');
  return Boolean(auto && auto.trim().length > 0);
}

/**
 * Pure decision function for whether the 3D Unisex Botanical Splash Screen
 * should play on initial mount:
 * - Never replays once `sessionStorage.getItem('titrit_splash_seen') === 'true'`.
 * - Immediately bypasses for invite links (`?room=XXXX`) or `?autostart=...`.
 */
export function shouldDisplaySplashScreen(
  search: string,
  sessionStorageRef?: StorageLike | null,
): boolean {
  if (hasInviteRoomParam(search) || hasAutostartParam(search)) {
    return false;
  }
  try {
    if (sessionStorageRef?.getItem(SPLASH_SEEN_STORAGE_KEY) === 'true') {
      return false;
    }
  } catch {
    // Ignore restricted browser storage contexts
  }
  return true;
}

/**
 * Marks the splash screen as already viewed for the remainder of the browser session.
 */
export function markSplashScreenSeen(sessionStorageRef?: StorageLike | null): void {
  try {
    sessionStorageRef?.setItem(SPLASH_SEEN_STORAGE_KEY, 'true');
  } catch {
    // Ignore restricted browser storage contexts
  }
}
