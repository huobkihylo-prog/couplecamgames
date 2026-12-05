import { useCallback, useEffect, useRef, useState } from 'react';
import { REWARD_SMARTLINK_URL, isValidSmartlinkUrl } from '../utils/adConfig';
import { audioManager } from '../utils/audioManager';
import {
  REWARD_COOLDOWN_MS,
  REWARD_FALLBACK_TIMEOUT_MS,
  REWARD_UI_SWITCH_DELAY_MS,
  getRewardCooldownRemainingSeconds,
  loadRewardCooldownUntil,
  resolveRewardButtonMode,
  saveRewardCooldownUntil,
  shouldCreditOnReturnEvent,
  type RewardButtonMode,
} from '../utils/coinRewardLogic';

interface SharedRewardSnapshot {
  isClaiming: boolean;
  cooldownUntilMs: number;
}

type SnapshotListener = (snapshot: SharedRewardSnapshot) => void;

/**
 * Module-level singleton controller so every `+100 Free` button across Home & Room Lobby stays
 * perfectly synchronized, and switching screens mid-claim never leaks, cancels, or double-credits.
 */
class CoinRewardController {
  private isClaiming = false;
  private cooldownUntilMs = loadRewardCooldownUntil();
  private rewardPending = false;
  private rewardStartedAtMs = 0;
  private hiddenSeen = false;
  private uiSwitchTimerId: number | null = null;
  private fallbackTimerId: number | null = null;
  private cleanupReturnListeners: (() => void) | null = null;
  private activeCreditCallback: (() => void) | null = null;
  private listeners = new Set<SnapshotListener>();

  public getSnapshot(): SharedRewardSnapshot {
    // Re-sync against localStorage in case another tab or external test updated the cooldown
    const persisted = loadRewardCooldownUntil();
    if (persisted !== this.cooldownUntilMs && !this.rewardPending) {
      this.cooldownUntilMs = persisted;
    }
    return {
      isClaiming: this.isClaiming,
      cooldownUntilMs: this.cooldownUntilMs,
    };
  }

  public subscribe(listener: SnapshotListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snap: SharedRewardSnapshot = {
      isClaiming: this.isClaiming,
      cooldownUntilMs: this.cooldownUntilMs,
    };
    this.listeners.forEach((listener) => {
      try {
        listener(snap);
      } catch {
        // Ignore subscriber errors
      }
    });
  }

  private clearPendingHandles(): void {
    if (this.uiSwitchTimerId !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.uiSwitchTimerId);
      this.uiSwitchTimerId = null;
    }
    if (this.fallbackTimerId !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.fallbackTimerId);
      this.fallbackTimerId = null;
    }
    if (this.cleanupReturnListeners) {
      this.cleanupReturnListeners();
      this.cleanupReturnListeners = null;
    }
  }

  private finalizeRewardOnce(): void {
    if (!this.rewardPending) return;
    this.rewardPending = false;
    this.clearPendingHandles();

    // Ensure shared AudioContext is awake before playing the triple-coin reward chime
    audioManager.unlock();
    audioManager.resumeIfNeeded();

    const untilMs = Date.now() + REWARD_COOLDOWN_MS;
    this.cooldownUntilMs = saveRewardCooldownUntil(untilMs);
    this.isClaiming = false;

    const cb = this.activeCreditCallback;
    this.activeCreditCallback = null;
    this.emit();

    if (cb) {
      try {
        cb();
      } catch {
        // Never crash UI on reward callback error
      }
    }
  }

  /**
   * Invoked from a genuine native `<a href={REWARD_SMARTLINK_URL} target="_blank" rel="noopener noreferrer">`.
   * NEVER calls `e.preventDefault()`, NEVER calls `window.open()`, and NEVER unmounts synchronously.
   */
  public startSmartlinkReward(onCreditReward: () => void): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (!isValidSmartlinkUrl(REWARD_SMARTLINK_URL)) return;

    // Refresh cooldown from storage in case it just expired or changed
    this.cooldownUntilMs = loadRewardCooldownUntil();
    if (this.rewardPending || getRewardCooldownRemainingSeconds(this.cooldownUntilMs) > 0) {
      this.emit();
      return;
    }

    // Unlock audio right inside the trusted user gesture for iOS Safari / Android Chrome
    audioManager.unlock();

    this.rewardPending = true;
    this.rewardStartedAtMs = Date.now();
    this.hiddenSeen = false;
    this.activeCreditCallback = onCreditReward;

    // 1. Delay swapping the `<a>` element by 150ms so the browser cleanly launches the new tab first!
    this.uiSwitchTimerId = window.setTimeout(() => {
      this.uiSwitchTimerId = null;
      if (!this.rewardPending) return;
      this.isClaiming = true;
      this.emit();
    }, REWARD_UI_SWITCH_DELAY_MS);

    // 2. Listen once for the player returning from the Smartlink tab
    const handleVisibilityChange = () => {
      if (!this.rewardPending) return;
      if (document.visibilityState === 'hidden') {
        this.hiddenSeen = true;
        return;
      }
      if (
        document.visibilityState === 'visible' &&
        shouldCreditOnReturnEvent({
          pending: this.rewardPending,
          hiddenSeen: this.hiddenSeen,
          startedAtMs: this.rewardStartedAtMs,
          nowMs: Date.now(),
        })
      ) {
        this.finalizeRewardOnce();
      }
    };

    const handleWindowFocus = () => {
      if (!this.rewardPending) return;
      if (
        shouldCreditOnReturnEvent({
          pending: this.rewardPending,
          hiddenSeen: this.hiddenSeen,
          startedAtMs: this.rewardStartedAtMs,
          nowMs: Date.now(),
        })
      ) {
        this.finalizeRewardOnce();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleWindowFocus);
    this.cleanupReturnListeners = () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleWindowFocus);
    };

    // 3. Safety fallback (4000ms) for desktop background tabs or split-screen browsing
    this.fallbackTimerId = window.setTimeout(() => {
      this.fallbackTimerId = null;
      this.finalizeRewardOnce();
    }, REWARD_FALLBACK_TIMEOUT_MS);
  }
}

const sharedCoinRewardController = new CoinRewardController();

export interface UseCoinRewardResult {
  mode: RewardButtonMode;
  smartlinkUrl: string;
  isClaiming: boolean;
  cooldownSeconds: number;
  handleSmartlinkClick: () => void;
}

/**
 * Bulletproof native `<a>` Smartlink reward hook with 150ms DOM-swap safety delay,
 * one-time tab-return + 4000ms fallback credit, and persisted 5-minute cooldown.
 */
export function useCoinReward({
  onCreditReward,
  eligible = true,
}: {
  onCreditReward: () => void;
  eligible?: boolean;
}): UseCoinRewardResult {
  const onCreditRef = useRef(onCreditReward);
  onCreditRef.current = onCreditReward;

  const [snapshot, setSnapshot] = useState<SharedRewardSnapshot>(() =>
    sharedCoinRewardController.getSnapshot(),
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const syncNow = () => {
      setSnapshot(sharedCoinRewardController.getSnapshot());
      setNowMs(Date.now());
    };

    const unsubscribe = sharedCoinRewardController.subscribe((next) => {
      setSnapshot(next);
      setNowMs(Date.now());
    });

    const handleStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === 'titrit_reward_cooldown_until') {
        syncNow();
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('storage', handleStorage);
    }

    return () => {
      unsubscribe();
      if (typeof window !== 'undefined') {
        window.removeEventListener('storage', handleStorage);
      }
    };
  }, []);

  const cooldownSeconds = getRewardCooldownRemainingSeconds(snapshot.cooldownUntilMs, nowMs);

  // Live 1-second countdown ticker while cooldown is active
  useEffect(() => {
    if (cooldownSeconds <= 0 || typeof window === 'undefined') return;
    const intervalId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 500);
    return () => {
      window.clearInterval(intervalId);
    };
  }, [cooldownSeconds > 0]);

  const mode = resolveRewardButtonMode({
    smartlinkUrl: REWARD_SMARTLINK_URL,
    isClaiming: snapshot.isClaiming,
    cooldownSeconds,
    eligible,
  });

  const handleSmartlinkClick = useCallback(() => {
    // Strictly NEVER calls preventDefault() or window.open() — lets native <a target="_blank"> navigate cleanly.
    sharedCoinRewardController.startSmartlinkReward(() => {
      onCreditRef.current();
    });
  }, []);

  return {
    mode,
    smartlinkUrl: REWARD_SMARTLINK_URL,
    isClaiming: snapshot.isClaiming,
    cooldownSeconds,
    handleSmartlinkClick,
  };
}
