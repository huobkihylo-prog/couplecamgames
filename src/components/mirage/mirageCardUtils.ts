import type { MirageCardType } from '../../game/mirageTypes';

export type MirageCardDisplaySide = 'back' | 'front';

export const MIRAGE_FLIP_STAGE1_MS = 200;
export const MIRAGE_FLIP_STAGE2_MS = 240;

/**
 * Pure zero-leak DOM guard for KEDBA : Mirage cards.
 *
 * Guarantees that whenever a card is `faceDown` (or still in Stage 1 of the two-stage 3D flip
 * before reaching 90deg), ONLY `'back'` is rendered in the DOM — zero front-face JSX, zero
 * `RelicIcon` SVGs, and zero real suit colors can ever leak through on iOS Safari or Android Chrome.
 */
export function resolveMirageCardRenderSide(
  faceDown: boolean,
  displaySide: MirageCardDisplaySide,
  type?: MirageCardType,
): MirageCardDisplaySide {
  if (faceDown || !type) {
    return 'back';
  }
  return displaySide === 'front' ? 'front' : 'back';
}
