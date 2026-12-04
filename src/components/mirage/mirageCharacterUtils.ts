import type { MirageMaskId, MirageState } from '../../game/mirageTypes';
import type { RoomSeatIndex } from '../../types/duoplay';

export type MirageCharacterId = 'fennec' | 'cat' | 'lion' | 'owl';

export type MirageCharacterMood =
  | 'idle'
  | 'thinking'
  | 'smug'
  | 'shocked'
  | 'eliminated';

export const MIRAGE_CHARACTER_IDS: readonly MirageCharacterId[] = [
  'fennec',
  'cat',
  'lion',
  'owl',
];

export interface MirageCharacterTheme {
  id: MirageCharacterId;
  engineMaskId: MirageMaskId;
  primary: string;
  secondary: string;
  rimLight: string;
  rimDark: string;
  bgInner: string;
  bgOuter: string;
  cardBgLight: string;
  cardBgDark: string;
  cardBorder: string;
  glowRgba: string;
  badgeText: string;
}

export const MIRAGE_CHARACTER_THEMES: Record<MirageCharacterId, MirageCharacterTheme> = {
  fennec: {
    id: 'fennec',
    engineMaskId: 'falcon',
    primary: '#2563EB',
    secondary: '#38BDF8',
    rimLight: '#BAE6FD',
    rimDark: '#1D4ED8',
    bgInner: '#38BDF8',
    bgOuter: '#1E3A8A',
    cardBgLight: 'linear-gradient(180deg, #EFF8FF 0%, #DBEAFE 100%)',
    cardBgDark: 'linear-gradient(180deg, #1E40AF 0%, #0F2559 100%)',
    cardBorder: '#38BDF8',
    glowRgba: 'rgba(56, 189, 248, 0.72)',
    badgeText: '#1D4ED8',
  },
  cat: {
    id: 'cat',
    engineMaskId: 'cobra',
    primary: '#10B981',
    secondary: '#34D399',
    rimLight: '#A7F3D0',
    rimDark: '#047857',
    bgInner: '#34D399',
    bgOuter: '#065F46',
    cardBgLight: 'linear-gradient(180deg, #ECFDF5 0%, #D1FAE5 100%)',
    cardBgDark: 'linear-gradient(180deg, #047857 0%, #063F30 100%)',
    cardBorder: '#34D399',
    glowRgba: 'rgba(52, 211, 153, 0.72)',
    badgeText: '#047857',
  },
  lion: {
    id: 'lion',
    engineMaskId: 'lion',
    primary: '#EF4444',
    secondary: '#FBBF24',
    rimLight: '#FDE68A',
    rimDark: '#B91C1C',
    bgInner: '#FB923C',
    bgOuter: '#991B1B',
    cardBgLight: 'linear-gradient(180deg, #FFF7ED 0%, #FEE2E2 100%)',
    cardBgDark: 'linear-gradient(180deg, #B91C1C 0%, #5B1212 100%)',
    cardBorder: '#FBBF24',
    glowRgba: 'rgba(251, 191, 36, 0.74)',
    badgeText: '#B91C1C',
  },
  owl: {
    id: 'owl',
    engineMaskId: 'phoenix',
    primary: '#9333EA',
    secondary: '#C084FC',
    rimLight: '#E9D5FF',
    rimDark: '#6B21A8',
    bgInner: '#C084FC',
    bgOuter: '#4C1D95',
    cardBgLight: 'linear-gradient(180deg, #FAF5FF 0%, #F3E8FF 100%)',
    cardBgDark: 'linear-gradient(180deg, #6B21A8 0%, #34105B 100%)',
    cardBorder: '#C084FC',
    glowRgba: 'rgba(192, 132, 252, 0.72)',
    badgeText: '#7E22CE',
  },
};

/**
 * Backward-compatible resolver mapping legacy mask IDs ('falcon', 'cobra', 'phoenix', 'jackal')
 * and new character IDs ('fennec', 'cat', 'lion', 'owl') cleanly to the 4 comic characters.
 */
export function resolveMirageCharacterId(raw: unknown): MirageCharacterId {
  if (raw === 'fennec' || raw === 'falcon') return 'fennec';
  if (raw === 'cat' || raw === 'cobra') return 'cat';
  if (raw === 'lion') return 'lion';
  if (raw === 'owl' || raw === 'phoenix' || raw === 'jackal') return 'owl';
  return 'fennec';
}

/**
 * Converts either a new character ID or legacy mask ID into the canonical MirageMaskId
 * stored in mirageEngine.ts & Firestore rooms without altering engine state contracts.
 */
export function toEngineMaskId(raw: unknown): MirageMaskId {
  return MIRAGE_CHARACTER_THEMES[resolveMirageCharacterId(raw)].engineMaskId;
}

/**
 * Computes a player's live reactive comic expression from the authoritative MirageState.
 */
export function resolvePlayerCharacterMood(
  state: MirageState,
  seat: RoomSeatIndex,
  showAccusationOutcome: boolean,
): MirageCharacterMood {
  const player = state.players.find((p) => p.seat === seat);
  if (!player) return 'idle';

  if (player.eliminated || player.seals <= 0) {
    return 'eliminated';
  }

  if (state.phase === 'game_over') {
    return state.winnerSeat === seat ? 'smug' : 'eliminated';
  }

  if (state.phase === 'accusation_reveal' && state.accusation) {
    const acc = state.accusation;
    if (showAccusationOutcome) {
      if (acc.loserSeat === seat) return 'shocked';
      // Winner of the accusation showdown celebrates smugly!
      if (acc.isTruth && acc.accusedSeat === seat) return 'smug';
      if (!acc.isTruth && acc.accuserSeat === seat) return 'smug';
      return 'idle';
    }
    // Suspense moment while cards are flipping: accused sweats!
    if (acc.accusedSeat === seat) return 'shocked';
    if (acc.accuserSeat === seat) return 'thinking';
    return 'idle';
  }

  if (state.phase === 'playing') {
    const activeSeat = state.players[state.currentTurnIndex]?.seat;
    if (activeSeat === seat) return 'thinking';
    if (state.lastPlay && state.lastPlay.playerSeat === seat) return 'smug';
  }

  return 'idle';
}
