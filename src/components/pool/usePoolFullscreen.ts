import { useGameFullscreen } from '../../hooks/useGameFullscreen';

export interface PoolFullscreenController {
  isPoolFullscreen: boolean;
  enterPoolFullscreen: () => Promise<void>;
  exitPoolFullscreen: () => Promise<void>;
  togglePoolFullscreen: () => Promise<void>;
}

/**
 * 8-Ball Pool fullscreen wrapper delegating to the shared `useGameFullscreen` hook
 * with `lockLandscape: true` so mobile touch devices auto-lock into wide landscape.
 */
export function usePoolFullscreen(): PoolFullscreenController {
  const { isFullscreen, enterFullscreen, exitFullscreen, toggleFullscreen } = useGameFullscreen({
    lockLandscape: true,
  });

  return {
    isPoolFullscreen: isFullscreen,
    enterPoolFullscreen: enterFullscreen,
    exitPoolFullscreen: exitFullscreen,
    togglePoolFullscreen: toggleFullscreen,
  };
}
