import {
  POOL_TABLE_H,
  POOL_TABLE_W,
  type PoolCanvasProjection,
  canvasToTablePoint,
} from './poolPhysics';

/** Outer hardwood rail + brass corner casting margin around the inner playing felt (logical px) */
export const POOL_FRAME_MARGIN = 52;

/** Full logical outer cabinet dimensions (inner felt + all 4 wooden rails & brass corners) */
export const POOL_FULL_LOGICAL_W = POOL_TABLE_W + POOL_FRAME_MARGIN * 2; // 1024
export const POOL_FULL_LOGICAL_H = POOL_TABLE_H + POOL_FRAME_MARGIN * 2; // 564

/** Exact outer table aspect ratio in horizontal landscape orientation (~1.8156) */
export const POOL_TABLE_ASPECT = POOL_FULL_LOGICAL_W / POOL_FULL_LOGICAL_H;

/** Visual shadow bleed margin baked into static table cache so rounded rails never clip at canvas edges */
export const POOL_FIT_INNER_PAD_PX = 4;

export interface VisualViewportStageBounds {
  /** Visible viewport width in physical screen CSS px */
  viewportW: number;
  /** Visible viewport height in physical screen CSS px */
  viewportH: number;
  /** Visual viewport vertical offset (e.g., iOS Chrome/Safari toolbar shift) */
  offsetTop: number;
  /** Visual viewport horizontal offset */
  offsetLeft: number;
  /** Logical width after accounting for optional CSS 90° rotation */
  logicalW: number;
  /** Logical height after accounting for optional CSS 90° rotation */
  logicalH: number;
}

/**
 * Resolves exact visible viewport bounds preferring `window.visualViewport` over `innerWidth/innerHeight`
 * so iOS Chrome/Safari top address bars & bottom navigation toolbars never push rotated game rails off-screen.
 */
export function computeVisualViewportStageBounds(
  innerW: number,
  innerH: number,
  vvWidth: number | null | undefined,
  vvHeight: number | null | undefined,
  vvOffsetTop: number | null | undefined,
  vvOffsetLeft: number | null | undefined,
  isCssRotated90: boolean,
): VisualViewportStageBounds {
  const safeInnerW = Math.max(1, Math.floor(Number.isFinite(innerW) ? innerW : 1280));
  const safeInnerH = Math.max(1, Math.floor(Number.isFinite(innerH) ? innerH : 800));

  const viewportW =
    typeof vvWidth === 'number' && Number.isFinite(vvWidth) && vvWidth >= 160
      ? Math.floor(vvWidth)
      : safeInnerW;
  const viewportH =
    typeof vvHeight === 'number' && Number.isFinite(vvHeight) && vvHeight >= 160
      ? Math.floor(vvHeight)
      : safeInnerH;

  const offsetTop =
    typeof vvOffsetTop === 'number' && Number.isFinite(vvOffsetTop)
      ? Math.max(0, Math.round(vvOffsetTop))
      : 0;
  const offsetLeft =
    typeof vvOffsetLeft === 'number' && Number.isFinite(vvOffsetLeft)
      ? Math.max(0, Math.round(vvOffsetLeft))
      : 0;

  return {
    viewportW,
    viewportH,
    offsetTop,
    offsetLeft,
    logicalW: isCssRotated90 ? viewportH : viewportW,
    logicalH: isCssRotated90 ? viewportW : viewportH,
  };
}

export interface FittedPoolCanvasLayout {
  /** Explicit CSS width applied to `<canvas>` (strictly <= available container width) */
  fittedW: number;
  /** Explicit CSS height applied to `<canvas>` (strictly <= available container height) */
  fittedH: number;
  /** Scale mapping full logical outer cabinet into `(fittedW - 2*innerPad, fittedH - 2*innerPad)` */
  scale: number;
  /** Logical outer cabinet width (`1024` landscape, `564` portrait) */
  logicalW: number;
  /** Logical outer cabinet height (`564` landscape, `1024` portrait) */
  logicalH: number;
  /** Centered X offset inside `<canvas>` where the outer cabinet begins */
  offsetX: number;
  /** Centered Y offset inside `<canvas>` where the outer cabinet begins */
  offsetY: number;
  /** Whether the table is rendered vertically rotated inside canvas (unrotated portrait fallback) */
  isPortrait: boolean;
}

/**
 * Computes the exact aspect-ratio `contain` fit for the `<canvas>` inside its center flex container.
 * Uses unrotated logical `availW` and `availH` (`container.clientWidth`, `container.clientHeight`)
 * so 100% of all 4 wooden rails, brass corner castings, and all 6 pockets fit strictly inside the
 * visible canvas with zero cropping on every iPhone, Android, and Desktop screen.
 */
export function computeFittedPoolCanvasSize(
  availW: number,
  availH: number,
  isPortrait: boolean,
  safetyMarginPx = 4,
): FittedPoolCanvasLayout {
  const safeAvailW = Math.max(120, Math.floor(Number.isFinite(availW) ? availW : 120));
  const safeAvailH = Math.max(80, Math.floor(Number.isFinite(availH) ? availH : 80));

  const margin = Math.max(0, Math.floor(safetyMarginPx));
  const maxW = Math.max(100, safeAvailW - margin * 2);
  const maxH = Math.max(72, safeAvailH - margin * 2);

  const logicalW = isPortrait ? POOL_FULL_LOGICAL_H : POOL_FULL_LOGICAL_W;
  const logicalH = isPortrait ? POOL_FULL_LOGICAL_W : POOL_FULL_LOGICAL_H;
  const aspect = logicalW / logicalH;

  // Aspect-ratio `contain` fit guaranteeing fittedW <= maxW && fittedH <= maxH
  let fittedW = maxW;
  let fittedH = fittedW / aspect;
  if (fittedH > maxH) {
    fittedH = maxH;
    fittedW = fittedH * aspect;
  }

  fittedW = Math.max(80, Math.floor(fittedW));
  fittedH = Math.max(60, Math.floor(fittedH));

  // Keep a tiny 2px inner bleed pad inside canvas so rounded wooden rails & outer highlights never clip
  const innerPad = Math.min(2, Math.floor(Math.min(fittedW, fittedH) * 0.01));
  const usableW = Math.max(60, fittedW - innerPad * 2);
  const usableH = Math.max(48, fittedH - innerPad * 2);
  const scale = Math.min(usableW / logicalW, usableH / logicalH);
  const drawW = logicalW * scale;
  const drawH = logicalH * scale;
  const offsetX = (fittedW - drawW) / 2;
  const offsetY = (fittedH - drawH) / 2;

  return {
    fittedW,
    fittedH,
    scale,
    logicalW,
    logicalH,
    offsetX,
    offsetY,
    isPortrait,
  };
}

export interface CanvasClientRectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Converts pointer `(clientX, clientY)` into normalized `[0..1]` canvas coordinates `(nx, ny)`
 * matching the `<canvas>` backing buffer regardless of CSS `rotate(90deg)` clockwise transform:
 * - Normal (unrotated):
 *     `nx = (clientX - rect.left) / rect.width`
 *     `ny = (clientY - rect.top) / rect.height`
 * - CSS `rotate(90deg)` clockwise:
 *     `nx = (clientY - rect.top) / rect.height`
 *     `ny = 1 - (clientX - rect.left) / rect.width`
 */
export function mapPointerClientToNormalizedCanvas(
  clientX: number,
  clientY: number,
  rect: CanvasClientRectLike,
  isCssRotated90: boolean,
): { nx: number; ny: number } {
  const safeW = rect.width > 0 ? rect.width : 1;
  const safeH = rect.height > 0 ? rect.height : 1;

  if (!isCssRotated90) {
    return {
      nx: (clientX - rect.left) / safeW,
      ny: (clientY - rect.top) / safeH,
    };
  }

  return {
    nx: (clientY - rect.top) / safeH,
    ny: 1 - (clientX - rect.left) / safeW,
  };
}

/**
 * Maps normalized `[0..1]` canvas coordinates `(nx, ny)` into canonical pool table felt coordinates
 * `(x in [0..920], y in [0..460])`, supporting both horizontal landscape and unrotated portrait layouts.
 */
export function mapNormalizedCanvasToTablePoint(
  nx: number,
  ny: number,
  fittedW: number,
  fittedH: number,
  proj: PoolCanvasProjection,
  liftY = 0,
): { x: number; y: number } {
  const localX = nx * fittedW;
  const localY = ny * fittedH - liftY;
  return canvasToTablePoint(localX, localY, proj);
}
