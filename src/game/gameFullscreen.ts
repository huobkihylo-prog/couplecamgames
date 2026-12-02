/**
 * Pure, testable helpers for YouTube-style Fullscreen + optional orientation lock
 * shared across all TitritGames titles (8-Ball Pool, Parcheesi, Monopoly & MIRAGE).
 *
 * Always targets `document.documentElement` (never an isolated inner div) so the
 * draggable Floating Chat Head, Avatar Throwables / Tomato Splat, modals, and
 * root WebRTC audio remain 100% visible and uninterrupted in fullscreen mode.
 */

export interface FullscreenElementLike {
  requestFullscreen?: () => Promise<void> | void;
  webkitRequestFullscreen?: () => Promise<void> | void;
}

export interface FullscreenDocumentLike {
  fullscreenElement?: Element | null;
  webkitFullscreenElement?: Element | null;
  fullscreenEnabled?: boolean;
  webkitFullscreenEnabled?: boolean;
  documentElement?: FullscreenElementLike | null;
  exitFullscreen?: () => Promise<void> | void;
  webkitExitFullscreen?: () => Promise<void> | void;
}

export interface ScreenOrientationLike {
  lock?: (orientation: string) => Promise<void> | void;
  unlock?: () => void;
}

export interface ScreenLike {
  orientation?: ScreenOrientationLike;
}

export interface WindowViewportLike {
  innerWidth: number;
  innerHeight: number;
  navigator?: { maxTouchPoints?: number; userAgent?: string };
  matchMedia?: (query: string) => { matches: boolean };
}

export function isNativeFullscreenActive(doc: FullscreenDocumentLike | null | undefined): boolean {
  if (!doc) return false;
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}

export function canUseNativeFullscreen(doc: FullscreenDocumentLike | null | undefined): boolean {
  if (!doc || !doc.documentElement) return false;
  if (doc.fullscreenEnabled === false && doc.webkitFullscreenEnabled === false) {
    return false;
  }
  const el = doc.documentElement;
  return (
    typeof el.requestFullscreen === 'function' ||
    typeof el.webkitRequestFullscreen === 'function'
  );
}

export function isMobileTouchViewport(win: WindowViewportLike | null | undefined): boolean {
  if (!win) return false;
  const maxTouch = win.navigator?.maxTouchPoints ?? 0;
  const coarse = Boolean(win.matchMedia?.('(pointer: coarse)')?.matches);
  const smallestSide = Math.min(win.innerWidth, win.innerHeight);
  return (maxTouch > 0 || coarse) && smallestSide <= 900;
}

/**
 * Orientation intelligence:
 * - Only games with `lockLandscape: true` (e.g., 8-Ball Pool) auto-lock to landscape
 *   on mobile touch devices.
 * - Board/isometric games (`lockLandscape: false`, e.g., Parcheesi, Monopoly, MIRAGE)
 *   preserve the player's current natural orientation without squeezing the board.
 */
export function shouldLockLandscapeForGame(
  lockLandscape: boolean,
  win: WindowViewportLike | null | undefined,
): boolean {
  if (!lockLandscape) return false;
  return isMobileTouchViewport(win);
}

/**
 * Attempts native fullscreen on `document.documentElement`.
 * Returns `'native'` when the browser enters native fullscreen, or `'fallback'`
 * when unsupported or rejected (such as iOS Safari or restricted iframe environments).
 */
export async function safeRequestDocumentFullscreen(
  doc: FullscreenDocumentLike | null | undefined,
): Promise<'native' | 'fallback'> {
  if (!doc || !canUseNativeFullscreen(doc)) {
    return 'fallback';
  }
  if (isNativeFullscreenActive(doc)) {
    return 'native';
  }
  const el = doc.documentElement;
  if (!el) return 'fallback';

  try {
    if (typeof el.requestFullscreen === 'function') {
      await el.requestFullscreen();
      return 'native';
    }
    if (typeof el.webkitRequestFullscreen === 'function') {
      await el.webkitRequestFullscreen();
      return 'native';
    }
  } catch {
    return 'fallback';
  }
  return 'fallback';
}

export async function safeExitDocumentFullscreen(
  doc: FullscreenDocumentLike | null | undefined,
): Promise<boolean> {
  if (!doc || !isNativeFullscreenActive(doc)) {
    return false;
  }
  try {
    if (typeof doc.exitFullscreen === 'function') {
      await doc.exitFullscreen();
      return true;
    }
    if (typeof doc.webkitExitFullscreen === 'function') {
      await doc.webkitExitFullscreen();
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

export async function safeLockLandscape(scr: ScreenLike | null | undefined): Promise<boolean> {
  const lockFn = scr?.orientation?.lock;
  if (typeof lockFn !== 'function') return false;
  try {
    await lockFn.call(scr?.orientation, 'landscape');
    return true;
  } catch {
    return false;
  }
}

export function safeUnlockOrientation(scr: ScreenLike | null | undefined): boolean {
  const unlockFn = scr?.orientation?.unlock;
  if (typeof unlockFn !== 'function') return false;
  try {
    unlockFn.call(scr?.orientation);
    return true;
  } catch {
    return false;
  }
}
