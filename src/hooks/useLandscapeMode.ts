import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  isNativeFullscreenActive,
  safeExitDocumentFullscreen,
  safeLockLandscape,
  safeRequestDocumentFullscreen,
  safeUnlockOrientation,
  type FullscreenDocumentLike,
  type ScreenLike,
} from '../game/gameFullscreen';
import { computeVisualViewportStageBounds } from '../game/poolViewportFit';

export interface ElementRectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Pure coordinate remapper for elements inside a CSS `rotate(90deg)` (clockwise) container.
 *
 * When a container is rotated clockwise 90° around its center:
 * - Visual `rect.width` equals the element's unrotated local height (`localH`).
 * - Visual `rect.height` equals the element's unrotated local width (`localW`).
 * - Local `+X` points visually DOWN (`+clientY`), so `localX = clientY - rect.top`.
 * - Local `+Y` points visually LEFT (`-clientX`), so `localY = (rect.left + rect.width) - clientX`.
 */
export function getLocalPointerCoords(
  clientX: number,
  clientY: number,
  rectOrEl: ElementRectLike | { getBoundingClientRect: () => ElementRectLike },
  isCssRotated90: boolean,
): { x: number; y: number } {
  const rect =
    typeof (rectOrEl as { getBoundingClientRect?: unknown }).getBoundingClientRect === 'function'
      ? (rectOrEl as { getBoundingClientRect: () => ElementRectLike }).getBoundingClientRect()
      : (rectOrEl as ElementRectLike);

  if (!isCssRotated90) {
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  }

  return {
    x: clientY - rect.top,
    y: rect.left + rect.width - clientX,
  };
}

/**
 * Pure joystick delta remapper from physical screen-space `(rawDx, rawDy)` to rotated
 * landscape game-space `(dx, dy)` under CSS `rotate(90deg)` clockwise transform.
 *
 * Pushing thumb toward the visually RIGHT side of the rotated screen moves `+clientY` (`rawDy > 0`) -> `dx = +rawDy`.
 * Pushing thumb toward the visually TOP side of the rotated screen moves `+clientX` (`rawDx > 0`) -> `dy = -rawDx`.
 */
export function remapJoystickDelta(
  rawDx: number,
  rawDy: number,
  isCssRotated90: boolean,
): { dx: number; dy: number } {
  if (!isCssRotated90) {
    return { dx: rawDx, dy: rawDy };
  }
  return {
    dx: rawDy,
    dy: -rawDx,
  };
}

/**
 * Determines whether the CSS 90° landscape fallback should activate on narrow portrait phones
 * (iOS Safari, portrait-locked mobile browsers, or mobile viewports < 900px wide).
 */
export function shouldAutoCssRotateLandscape(
  viewportW: number,
  viewportH: number,
  preferLandscape: boolean,
): boolean {
  return preferLandscape && viewportH > viewportW && viewportW < 900;
}

export interface LandscapeModeContextValue {
  /** True when CSS `rotate(90deg)` big-screen fallback is actively applied */
  isCssRotated90: boolean;
  /** True when viewport is physically narrow portrait (`height > width && width < 900`) */
  isMobilePortraitViewport: boolean;
  /** True when user is in landscape big-screen mode (native fullscreen OR CSS 90° rotated) */
  isLandscapeBigScreen: boolean;
  /** True when browser native fullscreen is active */
  isNativeFullscreen: boolean;
  /** Live visible physical viewport width in px (prefers window.visualViewport) */
  viewportWidth: number;
  /** Live visible physical viewport height in px (prefers window.visualViewport) */
  viewportHeight: number;
  /** Live visualViewport top offset in px */
  viewportOffsetTop: number;
  /** Live visualViewport left offset in px */
  viewportOffsetLeft: number;
  /** Logical stage width in px (swapped when CSS 90° rotated) */
  logicalWidth: number;
  /** Logical stage height in px (swapped when CSS 90° rotated) */
  logicalHeight: number;
  /** Toggle landscape big-screen / fullscreen mode */
  toggleLandscapeMode: () => Promise<void>;
  /** Enter landscape big-screen / fullscreen mode */
  enterLandscapeMode: () => Promise<void>;
  /** Exit landscape big-screen / fullscreen mode cleanly */
  exitLandscapeMode: () => Promise<void>;
}

const DEFAULT_LANDSCAPE_CONTEXT: LandscapeModeContextValue = {
  isCssRotated90: false,
  isMobilePortraitViewport: false,
  isLandscapeBigScreen: false,
  isNativeFullscreen: false,
  viewportWidth: 1280,
  viewportHeight: 800,
  viewportOffsetTop: 0,
  viewportOffsetLeft: 0,
  logicalWidth: 1280,
  logicalHeight: 800,
  toggleLandscapeMode: async () => {},
  enterLandscapeMode: async () => {},
  exitLandscapeMode: async () => {},
};

export const LandscapeModeContext = createContext<LandscapeModeContextValue>(
  DEFAULT_LANDSCAPE_CONTEXT,
);

export function useLandscapeModeContext(): LandscapeModeContextValue {
  return useContext(LandscapeModeContext);
}

export interface UseLandscapeModeOptions {
  /** Active only while inside `pool`, `kitchen`, or `onebody` */
  active?: boolean;
  /** Automatically enter Landscape Big-Screen on mobile portrait screens (`< 900px`) */
  autoEnterOnMobilePortrait?: boolean;
}

function readLiveVisualViewport(): {
  w: number;
  h: number;
  offsetTop: number;
  offsetLeft: number;
} {
  if (typeof window === 'undefined') {
    return { w: 1280, h: 800, offsetTop: 0, offsetLeft: 0 };
  }
  const vv = window.visualViewport;
  const bounds = computeVisualViewportStageBounds(
    window.innerWidth,
    window.innerHeight,
    vv?.width,
    vv?.height,
    vv?.offsetTop,
    vv?.offsetLeft,
    false,
  );
  return {
    w: bounds.viewportW,
    h: bounds.viewportH,
    offsetTop: bounds.offsetTop,
    offsetLeft: bounds.offsetLeft,
  };
}

export function useLandscapeMode({
  active = true,
  autoEnterOnMobilePortrait = true,
}: UseLandscapeModeOptions = {}): LandscapeModeContextValue {
  const [viewport, setViewport] = useState<{
    w: number;
    h: number;
    offsetTop: number;
    offsetLeft: number;
  }>(() => readLiveVisualViewport());

  const [preferLandscape, setPreferLandscape] = useState<boolean>(autoEnterOnMobilePortrait);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState<boolean>(false);
  const orientationLockedRef = useRef(false);
  const activeRef = useRef(active);
  activeRef.current = active;

  // Keep viewport metrics synced with window.visualViewport (Chrome/Safari mobile toolbars) + resize/orientationchange
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafHandle = 0;
    const syncViewport = () => {
      const next = readLiveVisualViewport();
      setViewport((prev) =>
        prev.w === next.w &&
        prev.h === next.h &&
        prev.offsetTop === next.offsetTop &&
        prev.offsetLeft === next.offsetLeft
          ? prev
          : next,
      );
    };
    const scheduleSync = () => {
      if (rafHandle !== 0) cancelAnimationFrame(rafHandle);
      rafHandle = requestAnimationFrame(() => {
        rafHandle = 0;
        syncViewport();
      });
    };

    syncViewport();
    window.addEventListener('resize', scheduleSync, { passive: true });
    window.addEventListener('orientationchange', scheduleSync, { passive: true });
    const vv = window.visualViewport;
    vv?.addEventListener('resize', scheduleSync, { passive: true });
    vv?.addEventListener('scroll', scheduleSync, { passive: true });
    return () => {
      if (rafHandle !== 0) cancelAnimationFrame(rafHandle);
      window.removeEventListener('resize', scheduleSync);
      window.removeEventListener('orientationchange', scheduleSync);
      vv?.removeEventListener('resize', scheduleSync);
      vv?.removeEventListener('scroll', scheduleSync);
    };
  }, []);

  // Track native fullscreen changes (Escape key, Android Back gesture)
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const doc = document as unknown as FullscreenDocumentLike;
    const scr = window.screen as unknown as ScreenLike;

    const handleFsChange = () => {
      const nowFs = isNativeFullscreenActive(doc);
      setIsNativeFullscreen(nowFs);
      if (!nowFs && orientationLockedRef.current) {
        orientationLockedRef.current = false;
        safeUnlockOrientation(scr);
      }
    };

    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
    };
  }, []);

  const isMobilePortraitViewport = viewport.h > viewport.w && viewport.w < 900;
  const isCssRotated90 =
    active && shouldAutoCssRotateLandscape(viewport.w, viewport.h, preferLandscape);
  const isLandscapeBigScreen = active && (isCssRotated90 || isNativeFullscreen);
  const logicalWidth = isCssRotated90 ? viewport.h : viewport.w;
  const logicalHeight = isCssRotated90 ? viewport.w : viewport.h;

  const enterLandscapeMode = useCallback(async () => {
    if (!activeRef.current) return;
    setPreferLandscape(true);
    if (typeof document === 'undefined' || typeof window === 'undefined') return;

    const doc = document as unknown as FullscreenDocumentLike;
    const scr = window.screen as unknown as ScreenLike;
    const mode = await safeRequestDocumentFullscreen(doc);
    if (mode === 'native') {
      setIsNativeFullscreen(true);
      if (window.innerHeight > window.innerWidth && window.innerWidth < 900) {
        const locked = await safeLockLandscape(scr);
        if (locked) {
          orientationLockedRef.current = true;
        }
      }
    }
  }, []);

  const exitLandscapeMode = useCallback(async () => {
    setPreferLandscape(false);
    if (typeof document === 'undefined' || typeof window === 'undefined') return;

    const doc = document as unknown as FullscreenDocumentLike;
    const scr = window.screen as unknown as ScreenLike;
    if (orientationLockedRef.current) {
      orientationLockedRef.current = false;
      safeUnlockOrientation(scr);
    } else {
      safeUnlockOrientation(scr);
    }
    if (isNativeFullscreenActive(doc)) {
      await safeExitDocumentFullscreen(doc);
      setIsNativeFullscreen(false);
    }
  }, []);

  const toggleLandscapeMode = useCallback(async () => {
    if (isMobilePortraitViewport) {
      if (preferLandscape) {
        await exitLandscapeMode();
      } else {
        await enterLandscapeMode();
      }
      return;
    }

    // Desktop or physically landscape phone -> toggle native fullscreen cleanly
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const doc = document as unknown as FullscreenDocumentLike;
    if (isNativeFullscreenActive(doc) || isNativeFullscreen) {
      await exitLandscapeMode();
    } else {
      await enterLandscapeMode();
    }
  }, [
    isMobilePortraitViewport,
    preferLandscape,
    isNativeFullscreen,
    enterLandscapeMode,
    exitLandscapeMode,
  ]);

  // Automatically release fullscreen & orientation lock when exiting game back to Salon
  useEffect(() => {
    return () => {
      if (typeof document === 'undefined' || typeof window === 'undefined') return;
      const doc = document as unknown as FullscreenDocumentLike;
      const scr = window.screen as unknown as ScreenLike;
      try {
        safeUnlockOrientation(scr);
      } catch {
        // Ignore unsupported orientation API
      }
      if (isNativeFullscreenActive(doc)) {
        void safeExitDocumentFullscreen(doc);
      }
    };
  }, []);

  return {
    isCssRotated90,
    isMobilePortraitViewport,
    isLandscapeBigScreen,
    isNativeFullscreen,
    viewportWidth: viewport.w,
    viewportHeight: viewport.h,
    viewportOffsetTop: viewport.offsetTop,
    viewportOffsetLeft: viewport.offsetLeft,
    logicalWidth,
    logicalHeight,
    toggleLandscapeMode,
    enterLandscapeMode,
    exitLandscapeMode,
  };
}
