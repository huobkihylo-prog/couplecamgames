import type { ReactNode } from 'react';
import { Maximize2, Minimize2, RotateCw } from 'lucide-react';
import { LandscapeModeContext, useLandscapeMode } from '../hooks/useLandscapeMode';
import { useI18n } from '../i18n/LanguageContext';

interface LandscapeGameContainerProps {
  gameId: 'pool' | 'kitchen' | 'onebody';
  children: ReactNode;
  /**
   * When true, renders a compact non-blocking floating Rotate / Fullscreen button in a safe corner.
   * Set to false when the wrapped game renders its own integrated HUD toggle (e.g. 8-Ball Pool).
   */
  showFloatingToggle?: boolean;
  /** Optional backdrop color while CSS 90° rotated */
  backdropColor?: string;
}

/**
 * Reusable Big-Screen Landscape Rotation Container for 8-Ball Pool, La Cuisine en Feu, and La Galère.
 * - On Desktop or phones already held in Landscape: renders full `100% × 100%` with zero CSS rotation.
 * - On Mobile Portrait (`width < height && width < 900`): automatically activates a crisp 90° rotated
 *   widescreen viewport (`100dvh × 100dvw`) with native Fullscreen + Orientation Lock on supported Android
 *   browsers and seamless CSS fallback on iOS Safari / portrait-locked devices.
 * - Exposes `LandscapeModeContext` so child canvases, power sliders, spin dials, and virtual joysticks
 *   remap pointer coordinates cleanly without ever inverting touch axes.
 */
export function LandscapeGameContainer({
  gameId,
  children,
  showFloatingToggle = true,
  backdropColor = '#0A1320',
}: LandscapeGameContainerProps) {
  const { t } = useI18n();
  const landscape = useLandscapeMode({
    active: true,
    autoEnterOnMobilePortrait: true,
  });

  const {
    isCssRotated90,
    isMobilePortraitViewport,
    isNativeFullscreen,
    isLandscapeBigScreen,
    viewportWidth,
    viewportHeight,
    viewportOffsetTop,
    viewportOffsetLeft,
    toggleLandscapeMode,
  } = landscape;

  const toggleLabel = isMobilePortraitViewport
    ? isCssRotated90
      ? t.landscapeExitRotate
      : t.landscapeEnterRotate
    : isNativeFullscreen
      ? t.poolFullscreenExit
      : t.poolFullscreenEnter;

  return (
    <LandscapeModeContext.Provider value={landscape}>
      <div
        data-testid={`landscape-container-${gameId}`}
        data-css-rotated={isCssRotated90 ? 'true' : 'false'}
        data-landscape-active={isLandscapeBigScreen ? 'true' : 'false'}
        className={
          isCssRotated90
            ? 'fixed z-30 overflow-hidden game-surface-lock'
            : 'relative flex-1 min-h-0 w-full h-full flex flex-col overflow-hidden game-surface-lock'
        }
        style={
          isCssRotated90
            ? {
                backgroundColor: backdropColor,
                top: `${viewportOffsetTop}px`,
                left: `${viewportOffsetLeft}px`,
                width: `${viewportWidth}px`,
                height: `${viewportHeight}px`,
              }
            : undefined
        }
      >
        <div
          data-testid={`landscape-stage-${gameId}`}
          className={
            isCssRotated90
              ? 'flex flex-col overflow-hidden game-surface-lock box-border'
              : 'relative flex-1 min-h-0 w-full h-full flex flex-col overflow-hidden game-surface-lock pwa-safe-x'
          }
          style={
            isCssRotated90
              ? {
                  width: `${viewportHeight}px`,
                  height: `${viewportWidth}px`,
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -50%) rotate(90deg)',
                  transformOrigin: 'center center',
                  overflow: 'hidden',
                  paddingLeft: 'env(safe-area-inset-top, 0px)',
                  paddingRight: 'env(safe-area-inset-bottom, 0px)',
                  paddingTop: 'env(safe-area-inset-right, 0px)',
                  paddingBottom: 'env(safe-area-inset-left, 0px)',
                }
              : undefined
          }
        >
          {children}

          {showFloatingToggle && (
            <button
              type="button"
              data-testid={`landscape-toggle-btn-${gameId}`}
              onClick={() => void toggleLandscapeMode()}
              aria-label={toggleLabel}
              title={toggleLabel}
              className="absolute top-2.5 right-2.5 z-[38] min-w-[40px] min-h-[40px] w-10 h-10 rounded-full bg-[#0F1D2F]/88 hover:bg-[#172A42] active:scale-95 border border-[#D4A43C]/65 text-[#F8E2A6] shadow-[0_6px_18px_rgba(4,10,18,0.45)] inline-flex items-center justify-center cursor-pointer transition-transform touch-manipulation"
            >
              {isMobilePortraitViewport ? (
                <RotateCw
                  className={`w-4 h-4 transition-transform duration-200 ${
                    isCssRotated90 ? 'rotate-90 text-[#F5C451]' : 'text-[#F8E2A6]'
                  }`}
                />
              ) : isNativeFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>
          )}
        </div>
      </div>
    </LandscapeModeContext.Provider>
  );
}
