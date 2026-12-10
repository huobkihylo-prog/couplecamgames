import type { Language } from '../types/duoplay';
import type { PoolBallGroup } from './poolTypes';

export type PoolGroupPillKind = 'open' | 'solids' | 'stripes' | 'eight';

export interface PoolGroupPillModel {
  kind: PoolGroupPillKind;
  remainingCount: number;
  label: string;
}

const GROUP_PILL_STRINGS: Record<
  Language,
  { open: string; solids: string; stripes: string; eight: string }
> = {
  fr: {
    open: 'Table ouverte',
    solids: 'Pleines',
    stripes: 'Rayées',
    eight: 'Bille 8 ⚫',
  },
  en: {
    open: 'Open Table',
    solids: 'Solids',
    stripes: 'Stripes',
    eight: '8-Ball ⚫',
  },
  ar: {
    open: 'طاولة مفتوحة',
    solids: 'كاملة',
    stripes: 'مخططة',
    eight: 'الكرة 8 ⚫',
  },
};

/**
 * Pure formatter for the compact 8-Ball Pool top HUD group pill.
 * Keeps top player cards clean and non-overflowing across FR/EN/AR.
 */
export function buildPoolGroupPill(
  group: PoolBallGroup | null,
  remainingCount: number,
  lang: Language,
): PoolGroupPillModel {
  const dict = GROUP_PILL_STRINGS[lang] ?? GROUP_PILL_STRINGS.en;
  if (!group) {
    return {
      kind: 'open',
      remainingCount: 7,
      label: dict.open,
    };
  }
  const safeRemaining = Math.max(0, Math.min(7, Math.trunc(remainingCount)));
  if (safeRemaining === 0) {
    return {
      kind: 'eight',
      remainingCount: 0,
      label: dict.eight,
    };
  }
  if (group === 'solids') {
    return {
      kind: 'solids',
      remainingCount: safeRemaining,
      label: `${dict.solids} (${safeRemaining})`,
    };
  }
  return {
    kind: 'stripes',
    remainingCount: safeRemaining,
    label: `${dict.stripes} (${safeRemaining})`,
  };
}
