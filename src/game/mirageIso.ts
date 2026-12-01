/**
 * Pure isometric projection helpers for the 5x5 MIRAGE floating island.
 * Matches CSS `transform: rotateX(55deg) rotateZ(-45deg)` with zero perspective drift
 * so upright 2D SVG chibi figurines, Golden Crown, and floating 3D pins align pixel-exact
 * over every isometric tile center.
 */

export const MIRAGE_ISO_TILT_DEG = 55;
export const MIRAGE_ISO_COS_TILT = Math.cos((MIRAGE_ISO_TILT_DEG * Math.PI) / 180);

export interface IsoScreenOffset {
  /** Horizontal offset in px from the board center (+right, -left) */
  x: number;
  /** Vertical offset in px from the board center (+down, -up) */
  y: number;
  /** Isometric painter's depth order: 0 (backmost top corner) to 8 (frontmost bottom corner) */
  depth: number;
}

/**
 * Projects a tile's (row, col) in a 5x5 grid onto screen offsets relative to the center tile (2, 2).
 * `gridSizePx` is the inner width/height of the square 5x5 grid (excluding outer slab padding).
 * `gapPx` is the CSS grid gap between adjacent tiles.
 */
export function projectIsoTileCenter(
  row: number,
  col: number,
  gridSizePx: number,
  gapPx: number,
): IsoScreenOffset {
  const tileSize = (gridSizePx - gapPx * 4) / 5;
  const pitch = tileSize + gapPx;

  const lx = (col - 2) * pitch;
  const ly = (row - 2) * pitch;

  // CSS rotateZ(-45deg):
  // x' = lx * cos(-45) - ly * sin(-45) = (lx + ly) * SQRT1_2
  // y' = lx * sin(-45) + ly * cos(-45) = (ly - lx) * SQRT1_2
  const rx = (lx + ly) * Math.SQRT1_2;
  const ry = (ly - lx) * Math.SQRT1_2;

  // CSS rotateX(55deg) orthographic foreshortening along Y
  const sx = rx;
  const sy = ry * MIRAGE_ISO_COS_TILT;

  // Painter's depth: top corner (row=0, col=4) is 0 (furthest); bottom corner (row=4, col=0) is 8 (closest)
  const depth = row + (4 - col);

  return { x: sx, y: sy, depth };
}

/**
 * Returns the full projected width & height of an isometric diamond of side `squareSizePx`.
 */
export function getIsoDiamondBounds(squareSizePx: number): { width: number; height: number } {
  const diag = squareSizePx * Math.SQRT2;
  return {
    width: diag,
    height: diag * MIRAGE_ISO_COS_TILT,
  };
}
