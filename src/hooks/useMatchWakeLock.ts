import { useEffect } from 'react';

interface WakeLockSentinelLike {
  released?: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

type WakeLockNavigator = {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
};

/**
 * Automatically acquires the Screen Wake Lock API while the player is inside
 * any active match (Solo or Multiplayer), re-acquires when returning from
 * background/notifications, and releases cleanly on match exit.
 */
export function useMatchWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || typeof navigator === 'undefined' || typeof document === 'undefined') {
      return;
    }

    const nav = navigator as unknown as WakeLockNavigator;
    if (!nav.wakeLock?.request) return;

    let cancelled = false;
    let sentinel: WakeLockSentinelLike | null = null;

    const releaseCurrent = () => {
      const current = sentinel;
      sentinel = null;
      if (current && !current.released) {
        current.release().catch(() => {});
      }
    };

    const requestLock = async () => {
      if (cancelled || document.hidden) return;
      if (sentinel && !sentinel.released) return;
      try {
        const next = await nav.wakeLock!.request('screen');
        if (cancelled) {
          next.release().catch(() => {});
          return;
        }
        sentinel = next;
      } catch {
        // Silently ignore (low battery, unsupported policy, or backgrounded tab)
      }
    };

    void requestLock();

    const handleVisibilityChange = () => {
      if (document.hidden) {
        releaseCurrent();
      } else {
        void requestLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleVisibilityChange);
      releaseCurrent();
    };
  }, [active]);
}
