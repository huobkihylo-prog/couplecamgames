/**
 * Shared mobile runtime helpers for iOS Safari/Chrome & Android performance,
 * pixel-ratio capping, iOS audio routing awareness, and rapid double-tap guards.
 */

export interface MobileEnvLike {
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
  coarsePointer?: boolean;
  devicePixelRatio?: number;
}

export function detectMobileFromEnv(env: MobileEnvLike): boolean {
  if (env.coarsePointer) return true;
  const ua = env.userAgent ?? '';
  if (/iPhone|iPad|iPod|Android|Mobile/i.test(ua)) return true;
  // iPadOS Safari reports "Macintosh" in UA with maxTouchPoints > 1
  if (/Macintosh/i.test(ua) && (env.maxTouchPoints ?? 0) > 1) return true;
  return false;
}

export function detectIosFromEnv(env: MobileEnvLike): boolean {
  const ua = env.userAgent ?? '';
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  if (/Macintosh/i.test(ua) && (env.maxTouchPoints ?? 0) > 1) return true;
  if (env.platform === 'MacIntel' && (env.maxTouchPoints ?? 0) > 1) return true;
  return false;
}

export function computeOptimalCanvasDpr(
  rawDpr: number,
  isMobile: boolean,
  isSoftwareGl = false
): number {
  if (isSoftwareGl) return 1;
  const safeDpr = Number.isFinite(rawDpr) && rawDpr > 0 ? rawDpr : 1;
  const maxDpr = isMobile ? 1.5 : 2;
  return Math.min(safeDpr, maxDpr);
}

function readBrowserEnv(): MobileEnvLike {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {};
  }
  let coarsePointer = false;
  try {
    coarsePointer = Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  } catch {
    coarsePointer = false;
  }
  return {
    userAgent: navigator.userAgent,
    platform: navigator.platform,
    maxTouchPoints: navigator.maxTouchPoints,
    coarsePointer,
    devicePixelRatio: window.devicePixelRatio,
  };
}

export function isMobileDevice(): boolean {
  return detectMobileFromEnv(readBrowserEnv());
}

export function isIosDevice(): boolean {
  return detectIosFromEnv(readBrowserEnv());
}

export function getOptimalCanvasDpr(isSoftwareGl = false): number {
  const env = readBrowserEnv();
  const mobile = detectMobileFromEnv(env);
  return computeOptimalCanvasDpr(env.devicePixelRatio ?? 1, mobile, isSoftwareGl);
}

export interface ActionTapGuard {
  tryAcquire: (now?: number) => boolean;
  allow: (key?: string, now?: number) => boolean;
  reset: () => void;
}

/**
 * Pure timestamp-based debounce guard to prevent rapid double-taps on mobile
 * turn-based action buttons (dice roll, card play, draw, etc.).
 */
export function createActionTapGuard(windowMs = 280): ActionTapGuard {
  let lastTriggerAt = -Infinity;
  const lastByKey = new Map<string, number>();
  return {
    tryAcquire(now: number = Date.now()): boolean {
      if (now - lastTriggerAt < windowMs) {
        return false;
      }
      lastTriggerAt = now;
      return true;
    },
    allow(key = '__default__', now: number = Date.now()): boolean {
      const prev = lastByKey.get(key) ?? -Infinity;
      if (now - prev < windowMs) {
        return false;
      }
      lastByKey.set(key, now);
      return true;
    },
    reset(): void {
      lastTriggerAt = -Infinity;
      lastByKey.clear();
    },
  };
}
