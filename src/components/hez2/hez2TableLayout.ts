import type { Language } from '../../types/duoplay';
import type { Hez2State, Hez2Suit } from '../../game/hez2Types';
import { getTopDiscardCard } from '../../game/hez2Rules';
import type { Hez2PotSummary } from './hez2CoinFx';

export interface HandScrollOverflowState {
  isOverflowing: boolean;
  canScrollLeft: boolean;
  canScrollRight: boolean;
}

const OVERFLOW_EPSILON_PX = 2;

/**
 * Determines whether an explicit Wished Suit badge should be shown on the center felt.
 * Strictly hidden during normal turns (when top card's suit naturally matches activeSuit)
 * and while a player is still choosing a suit; shown ONLY when a Wish suit is actively demanded.
 */
export function isHez2WishSuitActive(state: Hez2State): boolean {
  if (state.isRoundOver) return false;
  if (state.awaitingSuitPlayerId !== null) return false;
  const top = getTopDiscardCard(state);
  if (!top) return false;
  return top.rank === 11 || state.activeSuit !== top.suit;
}

/**
 * Pot pill is strictly shown ONLY on staked matches where `potTotal > 0`,
 * and completely hidden on Free / Friendly matches.
 */
export function shouldShowHez2PotPill(potSummary: Pick<Hez2PotSummary, 'isStaked' | 'potTotal'>): boolean {
  return potSummary.isStaked && Number.isFinite(potSummary.potTotal) && potSummary.potTotal > 0;
}

/**
 * Strategy-safe hand tap gate:
 * Hand cards can be inspected & scrolled while the floating Wish Picker is open,
 * but tapping a card MUST be ignored while `isAwaitingMySuit` is true.
 */
export function canTapHez2HandCard(params: {
  isMyTurn: boolean;
  isAwaitingMySuit: boolean;
}): boolean {
  if (params.isAwaitingMySuit) return false;
  return params.isMyTurn;
}

/**
 * Pure single-line Moroccan Carta suit names for the 4-column horizontal Wish Picker
 * and compact Wished Suit mini-card.
 */
export function getHez2WishSuitShortLabel(suit: Hez2Suit, lang: Language): string {
  if (lang === 'ar') {
    switch (suit) {
      case 'dheb':
        return 'الذهب';
      case 'zrawet':
        return 'الهراوة';
      case 'sif':
        return 'السيوف';
      case 'kbas':
        return 'الكباس';
    }
  }
  switch (suit) {
    case 'dheb':
      return 'Dheb';
    case 'zrawet':
      return 'Hrawa';
    case 'sif':
      return 'Syoufa';
    case 'kbas':
      return 'Koubass';
  }
}

/**
 * Computes whether the bottom player hand strip currently overflows horizontally
 * and whether left/right scroll chevrons should be displayed.
 */
export function computeHandOverflowState(metrics: {
  scrollWidth: number;
  clientWidth: number;
  scrollLeft: number;
}): HandScrollOverflowState {
  const scrollWidth = Math.max(0, Number.isFinite(metrics.scrollWidth) ? metrics.scrollWidth : 0);
  const clientWidth = Math.max(0, Number.isFinite(metrics.clientWidth) ? metrics.clientWidth : 0);
  const scrollLeft = Math.max(0, Number.isFinite(metrics.scrollLeft) ? metrics.scrollLeft : 0);

  const maxScroll = Math.max(0, scrollWidth - clientWidth);
  const isOverflowing = maxScroll > OVERFLOW_EPSILON_PX;
  if (!isOverflowing) {
    return {
      isOverflowing: false,
      canScrollLeft: false,
      canScrollRight: false,
    };
  }
  return {
    isOverflowing: true,
    canScrollLeft: scrollLeft > OVERFLOW_EPSILON_PX,
    canScrollRight: scrollLeft < maxScroll - OVERFLOW_EPSILON_PX,
  };
}
