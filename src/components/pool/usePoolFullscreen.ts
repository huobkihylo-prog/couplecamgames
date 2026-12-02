import { useCallback, useEffect, useRef, useState } from 'react';
import {
  isMobileTouchViewport,
  isNativeFullscreenActive,
  safeExitDocumentFullscreen,
  safeLockLandscape,
  safeRequestDocumentFullscreen,
  safeUnlockOrientation,
  type FullscreenDocumentLike,
  type ScreenLike,
} from '../../game/poolFullscreen';

export interface PoolFullscreenController {
  isPoolFullscreen: boolean;
  enterPoolFullscreen: () => Promise<void>;
  exitPoolFullscreen: () => Promise<void>;
  togglePoolFullscreen: () => Promise<void>;
}

/**
 * YouTube-style Fullscreen hook dedicated to 8-Ball Pool:
 * - Targets `document.documentElement` so Floating Chat Head, Throwables/Tomato Splat,
 *   and root WebRTC audio remain 100% visible & active on top of the fullscreen table.
 * - Auto-locks to wide landscape on supported mobile touch devices (Android Chrome/Edge).
 * - Seamlessly falls back to immersive edge-to-edge 100dvh x 100dvw mode on iOS Safari.
 * - Syncs with browser `fullscreenchange` / `webkitfullscreenchange` (Esc / Android Back)
 *   and automatically cleans up native fullscreen & orientation lock on unmount.
 */
export function usePoolFullscreen(): PoolFullscreenController {
  const [isPoolFullscreen, setIsPoolFullscreen] = useState(false);
  const isFullscreenRef = useRef(false);
  const nativeActiveRef = useRef(false);

  isFullscreenRef.current = isPoolFullscreen;

  const enterPoolFullscreen = useCallback(async () => {
    setIsPoolFullscreen(true);
    isFullscreenRef.current = true;

    if (typeof document === 'undefined' || typeof window === 'undefined') {
      return;
    }

    const doc = document as unknown as FullscreenDocumentLike;
    const scr = window.screen as unknown as ScreenLike;

    const mode = await safeRequestDocumentFullscreen(doc);
    if (mode === 'native') {
      nativeActiveRef.current = true;
      if (isMobileTouchViewport(window)) {
        await safeLockLandscape(scr);
      }
    } else {
      // iOS Safari or restricted iframe fallback -> stay cleanly in immersive CSS fullscreen
      nativeActiveRef.current = false;
    }
  }, []);

  const exitPoolFullscreen = useCallback(async () => {
    setIsPoolFullscreen(false);
    isFullscreenRef.current = false;
    nativeActiveRef.current = false;

    if (typeof document === 'undefined' || typeof window === 'undefined') {
      return;
    }

    const doc = document as unknown as FullscreenDocumentLike;
    const scr = window.screen as unknown as ScreenLike;
    safeUnlockOrientation(scr);
    await safeExitDocumentFullscreen(doc);
  }, []);

  const togglePoolFullscreen = useCallback(async () => {
    if (isFullscreenRef.current) {
      await exitPoolFullscreen();
    } else {
      await enterPoolFullscreen();
    }
  }, [enterPoolFullscreen, exitPoolFullscreen]);

  // Listen for native fullscreen exit (Desktop Esc key / Android Back gesture)
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;

    const doc = document as unknown as FullscreenDocumentLike;
    const scr = window.screen as unknown as ScreenLike;

    const handleFullscreenChange = () => {
      const activeNow = isNativeFullscreenActive(doc);
      if (activeNow) {
        nativeActiveRef.current = true;
        if (!isFullscreenRef.current) {
          setIsPoolFullscreen(true);
        }
      } else if (nativeActiveRef.current) {
        nativeActiveRef.current = false;
        setIsPoolFullscreen(false);
        safeUnlockOrientation(scr);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      // Allow Escape to cleanly exit immersive fallback fullscreen too
      if (e.key === 'Escape' && isFullscreenRef.current && !isNativeFullscreenActive(doc)) {
        void exitPoolFullscreen();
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
  }, [exitPoolFullscreen]);

  // Auto-cleanup when leaving 8-Ball Pool back to Room Lobby or unmounting
  useEffect(() => {
    return () => {
      if (typeof document === 'undefined' || typeof window === 'undefined') return;
      const doc = document as unknown as FullscreenDocumentLike;
      const scr = window.screen as unknown as ScreenLike;
      if (nativeActiveRef.current || isNativeFullscreenActive(doc) || isFullscreenRef.current) {
        safeUnlockOrientation(scr);
        void safeExitDocumentFullscreen(doc);
      }
    };
  }, []);

  return {
    isPoolFullscreen,
    enterPoolFullscreen,
    exitPoolFullscreen,
    togglePoolFullscreen,
  };
}
