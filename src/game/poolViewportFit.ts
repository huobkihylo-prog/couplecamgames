import {
  POOL_TABLE_H,
  POOL_TABLE_W,
  type PoolCanvasProjection,
  canvasToTablePoint,
} from './poolPhysics';

/** Outer hardwood rail + brass corner casting margin around the inner playing felt (logical px) */
export const POOL_FRAME_MARGIN = 52;

/** Full logical outer wooden cabinet dimensions (inner felt + all 4 wooden rails & brass corners) */
export const POOL_FULL_LOGICAL_W = POOL_TABLE_W + POOL_FRAME_MARGIN * 2; // 1024
export const POOL_FULL_LOGICAL_H = POOL_TABLE_H + POOL_FRAME_MARGIN * 2; // 564

/**
 * Extra outer world bleed (logical px) around the hardwood cabinet border so the 2px outer stroke,
 * brass corner castings, and ambient ground drop shadow NEVER touch or clip at the canvas edges.
 */
export const POOL_OUTER_BLEED = 12;

/** Exact outer world bounding box including ALL 4 wooden rails, brass corners, and shadow halo */
export const POOL_WORLD_MIN_X = -(POOL_FRAME_MARGIN + POOL_OUTER_BLEED); // -64
export const POOL_WORLD_MIN_Y = -(POOL_FRAME_MARGIN + POOL_OUTER_BLEED); // -64
export const POOL_WORLD_MAX_X = POOL_TABLE_W + POOL_FRAME_MARGIN + POOL_OUTER_BLEED; // 984
export const POOL_WORLD_MAX_Y = POOL_TABLE_H + POOL_FRAME_MARGIN + POOL_OUTER_BLEED; // 524
export const POOL_WORLD_W = POOL_WORLD_MAX_X - POOL_WORLD_MIN_X; // 1048
export const POOL_WORLD_H = POOL_WORLD_MAX_Y - POOL_WORLD_MIN_Y; // 588

/** Exact outer world aspect ratio in horizontal landscape orientation (~1.7823) */
export const POOL_TABLE_ASPECT = POOL_WORLD_W / POOL_WORLD_H;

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
  /** Uniform CSS scale mapping full world bounds (`POOL_WORLD_W × POOL_WORLD_H`) into `(fittedW, fittedH)` */
  scale: number;
  /** Logical world width (`1048` landscape, `588` portrait) */
  logicalW: number;
  /** Logical world height (`588` landscape, `1048` portrait) */
  logicalH: number;
  /** Centered X offset inside `<canvas>` CSS box where the hardwood cabinet (`-FRAME_MARGIN`) begins */
  offsetX: number;
  /** Centered Y offset inside `<canvas>` CSS box where the hardwood cabinet (`-FRAME_MARGIN`) begins */
  offsetY: number;
  /** Whether the table is rendered vertically rotated inside canvas (unrotated portrait fallback) */
  isPortrait: boolean;
}

/**
 * Computes the exact aspect-ratio `contain` CSS box for `<canvas>` inside its center flex wrapper.
 * Strictly consumes unrotated content-box dimensions (`availW`, `availH`) derived from
 * `wrapper.clientWidth` / `wrapper.clientHeight` minus wrapper padding (NEVER `getBoundingClientRect()`,
 * which swaps width/height under CSS `rotate(90deg)`).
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

  const worldW = isPortrait ? POOL_WORLD_H : POOL_WORLD_W;
  const worldH = isPortrait ? POOL_WORLD_W : POOL_WORLD_H;

  const fitScale = Math.min(maxW / worldW, maxH / worldH);
  const fittedW = Math.max(80, Math.floor(worldW * fitScale));
  const fittedH = Math.max(60, Math.floor(worldH * fitScale));

  const scale = Math.min(fittedW / worldW, fittedH / worldH);
  const drawWorldW = worldW * scale;
  const drawWorldH = worldH * scale;
  const bleedPx = POOL_OUTER_BLEED * scale;
  const offsetX = (fittedW - drawWorldW) / 2 + bleedPx;
  const offsetY = (fittedH - drawWorldH) / 2 + bleedPx;

  return {
    fittedW,
    fittedH,
    scale,
    logicalW: worldW,
    logicalH: worldH,
    offsetX,
    offsetY,
    isPortrait,
  };
}

/**
 * Single unified World-to-Canvas-Pixel affine transform (`ctx.setTransform(a, b, c, d, e, f)`).
 * Computed directly from live `canvas.width` and `canvas.height` backing pixels against
 * `POOL_WORLD_W × POOL_WORLD_H` (which includes ALL 4 wooden rails, brass corners, and shadow halo).
 * Zero `ctx.scale(dpr, dpr)` is ever stacked on top, making rail cropping or DPR double-scaling
 * mathematically impossible on every iPhone, Android, and Desktop display.
 */
export interface PoolCanvasRenderTransform {
  /** Uniform scale from world units to canvas backing pixels */
  renderScale: number;
  /** Affine matrix components for `ctx.setTransform(a, b, c, d, e, f)` */
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
  /** Alias for `e` (world-origin X in backing pixels) */
  offsetX: number;
  /** Alias for `f` (world-origin Y in backing pixels) */
  offsetY: number;
  /** Backing canvas width used for this transform */
  canvasWidth: number;
  /** Backing canvas height used for this transform */
  canvasHeight: number;
  /** True only in unrotated vertical portrait fallback */
  isPortrait: boolean;
}

/**
 * Computes the exact unified `ctx.setTransform(a, b, c, d, e, f)` mapping canonical pool world
 * coordinates (`x in [POOL_WORLD_MIN_X..POOL_WORLD_MAX_X]`, `y in [POOL_WORLD_MIN_Y..POOL_WORLD_MAX_Y]`)
 * strictly inside `[0, canvasWidth] × [0, canvasHeight]`.
 */
export function computePoolCanvasRenderTransform(
  canvasWidth: number,
  canvasHeight: number,
  isPortrait: boolean,
): PoolCanvasRenderTransform {
  const bufW = Math.max(1, Number.isFinite(canvasWidth) ? canvasWidth : 1);
  const bufH = Math.max(1, Number.isFinite(canvasHeight) ? canvasHeight : 1);

  if (!isPortrait) {
    const renderScale = Math.min(bufW / POOL_WORLD_W, bufH / POOL_WORLD_H);
    const offsetX = (bufW - POOL_WORLD_W * renderScale) / 2 - POOL_WORLD_MIN_X * renderScale;
    const offsetY = (bufH - POOL_WORLD_H * renderScale) / 2 - POOL_WORLD_MIN_Y * renderScale;
    return {
      renderScale,
      a: renderScale,
      b: 0,
      c: 0,
      d: renderScale,
      e: offsetX,
      f: offsetY,
      offsetX,
      offsetY,
      canvasWidth: bufW,
      canvasHeight: bufH,
      isPortrait: false,
    };
  }

  // Unrotated vertical portrait fallback (-90deg counter-clockwise inside canvas):
  // px = padX + (wy - POOL_WORLD_MIN_Y) * renderScale
  // py = padY + (POOL_WORLD_MAX_X - wx) * renderScale
  const renderScale = Math.min(bufW / POOL_WORLD_H, bufH / POOL_WORLD_W);
  const padX = (bufW - POOL_WORLD_H * renderScale) / 2;
  const padY = (bufH - POOL_WORLD_W * renderScale) / 2;
  const offsetX = padX - POOL_WORLD_MIN_Y * renderScale;
  const offsetY = padY + POOL_WORLD_MAX_X * renderScale;

  return {
    renderScale,
    a: 0,
    b: -renderScale,
    c: renderScale,
    d: 0,
    e: offsetX,
    f: offsetY,
    offsetX,
    offsetY,
    canvasWidth: bufW,
    canvasHeight: bufH,
    isPortrait: true,
  };
}

/**
 * Forward projection of any pool world point `(worldX, worldY)` into canvas backing pixels
 * using the exact affine matrix applied to `ctx.setTransform`.
 */
export function mapWorldPointToCanvasPx(
  worldX: number,
  worldY: number,
  transform: PoolCanvasRenderTransform,
): { x: number; y: number } {
  return {
    x: transform.a * worldX + transform.c * worldY + transform.e,
    y: transform.b * worldX + transform.d * worldY + transform.f,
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
 * Exact algebraic inverse of `computePoolCanvasRenderTransform`: converts normalized `[0..1]`
 * canvas coordinates `(nx, ny)` directly into canonical pool world coordinates `(worldX, worldY)`
 * using the exact backing `canvasWidth`, `canvasHeight`, `renderScale`, `offsetX`, and `offsetY`.
 */
export function mapNormalizedCanvasToWorldPoint(
  nx: number,
  ny: number,
  canvasWidth: number,
  canvasHeight: number,
  transform: PoolCanvasRenderTransform,
  liftCanvasPxY = 0,
): { x: number; y: number } {
  const safeScale = transform.renderScale > 0 ? transform.renderScale : 1;
  const canvasPxX = nx * canvasWidth;
  const canvasPxY = ny * canvasHeight - liftCanvasPxY;

  if (!transform.isPortrait) {
    return {
      x: (canvasPxX - transform.offsetX) / safeScale,
      y: (canvasPxY - transform.offsetY) / safeScale,
    };
  }

  return {
    x: (transform.offsetY - canvasPxY) / safeScale,
    y: (canvasPxX - transform.offsetX) / safeScale,
  };
}

/**
 * Legacy helper preserved for backwards compatibility with CSS-space projection callers.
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
