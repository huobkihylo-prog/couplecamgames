import { useCallback, useEffect, useRef, useState } from 'react';
import {
  isNativeFullscreenActive,
  safeExitDocumentFullscreen,
  safeLockLandscape,
  safeRequestDocumentFullscreen,
  safeUnlockOrientation,
  shouldLockLandscapeForGame,
  type FullscreenDocumentLike,
  type ScreenLike,
} from '../game/gameFullscreen';

export interface UseGameFullscreenOptions {
  /**
   * When true (8-Ball Pool), attempts `screen.orientation.lock('landscape')` on
   * supported mobile touch devices. When false (Parcheesi, Monopoly, MIRAGE),
   * preserves the player's current portrait or landscape orientation naturally.
   */
  lockLandscape?: boolean;
  /**
   * When false, the hook ignores native `fullscreenchange` events and automatically
   * exits fullscreen if transitioning from active -> inactive (e.g., returning to Lobby).
   */
  active?: boolean;
}

export interface GameFullscreenController {
  isFullscreen: boolean;
  enterFullscreen: () => Promise<void>;
  exitFullscreen: () => Promise<void>;
  toggleFullscreen: () => Promise<void>;
}

/**
 * Shared YouTube-style Fullscreen hook for all TitritGames games:
 * - Targets `document.documentElement` so the draggable Floating Chat Head,
 *   Avatar Throwables / Tomato Splat, modals, and root WebRTC audio stay 100%
 *   visible and active above the fullscreen game stage.
 * - Supports optional landscape orientation lock (`lockLandscape: true` for 8-Ball Pool).
 * - Seamlessly activates edge-to-edge immersive mode on iPhone / iOS Safari or
 *   restricted iframes where native Fullscreen API is unavailable.
 * - Syncs with browser `fullscreenchange` / `webkitfullscreenchange` (Esc / Android Back)
 *   and automatically exits fullscreen & unlocks orientation on unmount or deactivation.
 */
export function useGameFullscreen({
  lockLandscape = false,
  active = true,
}: UseGameFullscreenOptions = {}): GameFullscreenController {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const isFullscreenRef = useRef(false);
  const nativeActiveRef = useRef(false);
  const orientationLockedRef = useRef(false);
  const activeRef = useRef(active);

  isFullscreenRef.current = isFullscreen;
  activeRef.current = active;

  const enterFullscreen = useCallback(async () => {
    if (!activeRef.current) return;

    setIsFullscreen(true);
    isFullscreenRef.current = true;

    if (typeof document === 'undefined' || typeof window === 'undefined') {
      return;
    }

    const doc = document as unknown as FullscreenDocumentLike;
    const scr = window.screen as unknown as ScreenLike;

    const mode = await safeRequestDocumentFullscreen(doc);
    if (mode === 'native') {
      nativeActiveRef.current = true;
      if (shouldLockLandscapeForGame(lockLandscape, window)) {
        const locked = await safeLockLandscape(scr);
        if (locked) {
          orientationLockedRef.current = true;
        }
      }
    } else {
      // iOS Safari or restricted iframe fallback -> stay cleanly in immersive CSS fullscreen
      nativeActiveRef.current = false;
    }
  }, [lockLandscape]);

  const exitFullscreen = useCallback(async () => {
    const wasLocked = orientationLockedRef.current || lockLandscape;
    setIsFullscreen(false);
    isFullscreenRef.current = false;
    nativeActiveRef.current = false;
    orientationLockedRef.current = false;

    if (typeof document === 'undefined' || typeof window === 'undefined') {
      return;
    }

    const doc = document as unknown as FullscreenDocumentLike;
    const scr = window.screen as unknown as ScreenLike;
    if (wasLocked) {
      safeUnlockOrientation(scr);
    }
    await safeExitDocumentFullscreen(doc);
  }, [lockLandscape]);

  const toggleFullscreen = useCallback(async () => {
    if (isFullscreenRef.current) {
      await exitFullscreen();
    } else {
      await enterFullscreen();
    }
  }, [enterFullscreen, exitFullscreen]);

  // Auto-exit cleanly when returning to Room Lobby / switching away from an active game
  useEffect(() => {
    if (!active && (isFullscreenRef.current || nativeActiveRef.current)) {
      void exitFullscreen();
    }
  }, [active, exitFullscreen]);

  // Listen for native fullscreen exit (Desktop Esc key / Android Back gesture)
  useEffect(() => {
    if (!active) return;
    if (typeof document === 'undefined' || typeof window === 'undefined') return;

    const doc = document as unknown as FullscreenDocumentLike;
    const scr = window.screen as unknown as ScreenLike;

    const handleFullscreenChange = () => {
      if (!activeRef.current) return;
      const activeNow = isNativeFullscreenActive(doc);
      if (activeNow) {
        nativeActiveRef.current = true;
        if (!isFullscreenRef.current) {
          setIsFullscreen(true);
        }
      } else if (nativeActiveRef.current) {
        nativeActiveRef.current = false;
        setIsFullscreen(false);
        if (orientationLockedRef.current || lockLandscape) {
          orientationLockedRef.current = false;
          safeUnlockOrientation(scr);
        }
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!activeRef.current) return;
      // Allow Escape to cleanly exit immersive fallback fullscreen too
      if (e.key === 'Escape' && isFullscreenRef.current && !isNativeFullscreenActive(doc)) {
        void exitFullscreen();
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [active, exitFullscreen, lockLandscape]);

  // Auto-cleanup when unmounting the active game
  useEffect(() => {
    return () => {
      if (typeof document === 'undefined' || typeof window === 'undefined') return;
      const doc = document as unknown as FullscreenDocumentLike;
      const scr = window.screen as unknown as ScreenLike;
      if (nativeActiveRef.current || isNativeFullscreenActive(doc) || isFullscreenRef.current) {
        if (orientationLockedRef.current || lockLandscape) {
          safeUnlockOrientation(scr);
        }
        void safeExitDocumentFullscreen(doc);
      }
    };
  }, [lockLandscape]);

  return {
    isFullscreen,
    enterFullscreen,
    exitFullscreen,
    toggleFullscreen,
  };
}
