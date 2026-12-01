export const PWA_INSTALL_DISMISSED_KEY = 'titrit_install_dismissed_at';
export const PWA_DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export const SW_BYPASS_PATTERNS: readonly string[] = [
  'firestore.googleapis.com',
  'firebase',
  'googleapis.com',
  'metered.live',
  '/turn/',
  '/api/',
];

/**
 * Pure check mirroring public/sw.js bypass rules so Firebase/Firestore, WebRTC/TURN,
 * API calls, non-GET requests, and cross-origin URLs are NEVER intercepted or cached.
 */
export function shouldServiceWorkerBypassUrl(
  urlString: string,
  method: string,
  origin: string,
): boolean {
  if (method.toUpperCase() !== 'GET') return true;
  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch {
    return true;
  }
  if (parsed.origin !== origin) return true;

  const lowerHref = parsed.href.toLowerCase();
  const lowerPath = parsed.pathname.toLowerCase();
  for (const pattern of SW_BYPASS_PATTERNS) {
    if (lowerHref.includes(pattern) || lowerPath.includes(pattern)) {
      return true;
    }
  }
  return false;
}

/**
 * Detects if the app is currently running as an installed standalone PWA
 * across Android Chrome, Desktop Chromium, and iOS Safari.
 */
export function isStandalonePwa(win: Window | undefined = typeof window !== 'undefined' ? window : undefined): boolean {
  if (!win) return false;
  try {
    const mediaMatch =
      typeof win.matchMedia === 'function' &&
      win.matchMedia('(display-mode: standalone)').matches;
    const iosStandalone =
      (win.navigator as Navigator & { standalone?: boolean } | undefined)?.standalone === true;
    return Boolean(mediaMatch || iosStandalone);
  } catch {
    return false;
  }
}

/**
 * Detects iPhone / iPad Safari (excluding Chromium/Firefox/Edge iOS wrappers that cannot add to home screen directly).
 */
export function isIosSafariUserAgent(userAgent: string, maxTouchPoints = 0): boolean {
  const ua = userAgent.toLowerCase();
  const isIosDevice =
    /iphone|ipad|ipod/.test(ua) || (/macintosh/.test(ua) && maxTouchPoints > 1);
  if (!isIosDevice) return false;
  const isSafari = /safari/.test(ua) && !/crios|fxios|edgios|opios|fban|fbav/.test(ua);
  return isSafari;
}

/**
 * Returns true if the user dismissed the install banner within the last 7 days.
 */
export function isInstallBannerDismissed(
  storage: Pick<Storage, 'getItem'> | null | undefined,
  nowMs: number = Date.now(),
): boolean {
  if (!storage) return false;
  try {
    const raw = storage.getItem(PWA_INSTALL_DISMISSED_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    if (!Number.isFinite(ts) || ts <= 0) return false;
    return nowMs - ts < PWA_DISMISS_TTL_MS;
  } catch {
    return false;
  }
}

/**
 * Records dismissal timestamp in localStorage for 7-day snooze.
 */
export function markInstallBannerDismissed(
  storage: Pick<Storage, 'setItem'> | null | undefined,
  nowMs: number = Date.now(),
): void {
  if (!storage) return;
  try {
    storage.setItem(PWA_INSTALL_DISMISSED_KEY, String(nowMs));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

/**
 * Removes the ?room= query parameter from a URL while preserving pathname, other params, and hash.
 */
export function stripRoomParamFromHref(href: string): string {
  try {
    const url = new URL(href);
    if (!url.searchParams.has('room')) return href;
    url.searchParams.delete('room');
    const search = url.searchParams.toString();
    return `${url.pathname}${search ? `?${search}` : ''}${url.hash}`;
  } catch {
    return href;
  }
}

/**
 * Safely clears ?room= from the browser address bar using history.replaceState without reloading.
 */
export function clearRoomQueryParamInBrowser(): void {
  if (typeof window === 'undefined' || !window.history?.replaceState) return;
  try {
    const params = new URLSearchParams(window.location.search);
    if (!params.has('room')) return;
    const cleaned = stripRoomParamFromHref(window.location.href);
    window.history.replaceState(null, '', cleaned);
  } catch {
    // Ignore history API restrictions
  }
}
