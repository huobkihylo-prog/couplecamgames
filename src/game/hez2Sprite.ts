import type { Hez2Rank, Hez2Suit } from './hez2Types';

/**
 * Authentic Moroccan Ronda / Carta 12×4 sprite sheet geometry (`/carta-sheet.webp`).
 *
 * Grid layout (4 rows × 12 columns):
 * - Row 0: dheb (Coins / Oros)
 * - Row 1: sif (Swords / Espadas)
 * - Row 2: kbas (Cups / Copas)
 * - Row 3: zrawet (Clubs / Bastos)
 *
 * Columns (0..11, skipping 8 & 9 for our 40-card Hez 2 deck):
 * - Ranks 1..7  -> col = rank - 1 (0..6)
 * - Ranks 10..12 -> col = rank - 1 (9..11)
 */
export const CARTA_SPRITE_URL = '/carta-sheet.webp';
export const CARTA_SPRITE_COLS = 12;
export const CARTA_SPRITE_ROWS = 4;

/** ~2.5% per-cell over-scale cleanly crops out any beige table gaps between cards in the photo */
export const CARTA_CELL_ZOOM = 1.025;

export const CARTA_SUIT_ROW: Record<Hez2Suit, number> = {
  dheb: 0,
  sif: 1,
  kbas: 2,
  zrawet: 3,
};

export interface CartaSpriteCoords {
  row: number;
  col: number;
  backgroundSize: string;
  backgroundPosition: string;
}

/**
 * Computes exact CSS `background-size` and `background-position` percentages so that
 * cell `(col, row)` of a `cols × rows` sprite sheet is centered cleanly inside its
 * viewport with an optional `zoom` factor (> 1 crops outer cell margins cleanly).
 */
export function computeSpriteCellStyle(
  col: number,
  row: number,
  zoomX = CARTA_CELL_ZOOM,
  zoomY = CARTA_CELL_ZOOM,
): CartaSpriteCoords {
  const sizeX = CARTA_SPRITE_COLS * zoomX * 100;
  const sizeY = CARTA_SPRITE_ROWS * zoomY * 100;

  const denomX = CARTA_SPRITE_COLS * zoomX - 1;
  const denomY = CARTA_SPRITE_ROWS * zoomY - 1;

  const posX = (((col + 0.5) * zoomX - 0.5) / denomX) * 100;
  const posY = (((row + 0.5) * zoomY - 0.5) / denomY) * 100;

  return {
    row,
    col,
    backgroundSize: `${sizeX.toFixed(2)}% ${sizeY.toFixed(2)}%`,
    backgroundPosition: `${posX.toFixed(4)}% ${posY.toFixed(4)}%`,
  };
}

/** Exact 12×4 sprite coordinates for any of the 40 Moroccan Hez 2 cards. */
export function getCartaCardSprite(suit: Hez2Suit, rank: Hez2Rank): CartaSpriteCoords {
  const row = CARTA_SUIT_ROW[suit];
  const col = rank - 1; // 1..7 -> 0..6, 10..12 -> 9..11
  return computeSpriteCellStyle(col, row, CARTA_CELL_ZOOM, CARTA_CELL_ZOOM);
}

/**
 * Zoomed circular crop of the Ace (`rank = 1`, `col = 0`) of each suit
 * for the `11` Wish Suit Picker modal and tabletop Active Suit Pill.
 */
export function getCartaAceCropSprite(suit: Hez2Suit): CartaSpriteCoords {
  const row = CARTA_SUIT_ROW[suit];
  // Zoom slightly deeper onto the central ornate Ace emblem inside cell (0, row)
  return computeSpriteCellStyle(0, row, 1.56, 1.44);
}
