import type { DiceSkin } from '../types/duoplay';
import type { PoolTableSkin } from '../game/poolTypes';
import type { MirageMaskId } from '../game/mirageTypes';
import type { ImpostorCharId } from '../game/impostorTypes';

export const GEAR_PREFS_STORAGE_KEY = 'titrit_gear_prefs_v1';

export interface GearPrefs {
  diceSkin: DiceSkin;
  poolCueSkin: PoolTableSkin;
  mirageMask: MirageMaskId;
  impostorChar: ImpostorCharId;
}

export const DEFAULT_GEAR_PREFS: GearPrefs = {
  diceSkin: 'simple',
  poolCueSkin: 'classic',
  mirageMask: 'falcon',
  impostorChar: 'moustache',
};

export function sanitizeDiceSkinPref(value: unknown): DiceSkin {
  return value === 'girly' || value === 'golden' || value === 'simple' ? value : 'simple';
}

export function sanitizePoolCueSkinPref(value: unknown): PoolTableSkin {
  return value === 'girly' || value === 'golden' || value === 'classic' ? value : 'classic';
}

export function sanitizeMirageMaskPref(value: unknown): MirageMaskId {
  if (value === 'falcon' || value === 'fennec') return 'falcon';
  if (value === 'cobra' || value === 'cat') return 'cobra';
  if (value === 'lion') return 'lion';
  if (value === 'phoenix' || value === 'owl' || value === 'jackal') return 'phoenix';
  return 'falcon';
}

export function sanitizeImpostorCharPref(value: unknown): ImpostorCharId {
  if (value === 'moustache' || value === 'bandit' || value === 'carnival' || value === 'ninja') {
    return value;
  }
  return 'moustache';
}

export function parseGearPrefs(raw: string | null): GearPrefs {
  if (!raw) return { ...DEFAULT_GEAR_PREFS };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_GEAR_PREFS };
    const obj = parsed as Partial<GearPrefs>;
    return {
      diceSkin: sanitizeDiceSkinPref(obj.diceSkin),
      poolCueSkin: sanitizePoolCueSkinPref(obj.poolCueSkin),
      mirageMask: sanitizeMirageMaskPref(obj.mirageMask),
      impostorChar: sanitizeImpostorCharPref(obj.impostorChar),
    };
  } catch {
    return { ...DEFAULT_GEAR_PREFS };
  }
}

export function loadGearPrefs(): GearPrefs {
  if (typeof window === 'undefined') return { ...DEFAULT_GEAR_PREFS };
  try {
    return parseGearPrefs(window.localStorage.getItem(GEAR_PREFS_STORAGE_KEY));
  } catch {
    return { ...DEFAULT_GEAR_PREFS };
  }
}

export function saveGearPrefs(partial: Partial<GearPrefs>): GearPrefs {
  const current = loadGearPrefs();
  const next: GearPrefs = {
    diceSkin:
      partial.diceSkin !== undefined ? sanitizeDiceSkinPref(partial.diceSkin) : current.diceSkin,
    poolCueSkin:
      partial.poolCueSkin !== undefined
        ? sanitizePoolCueSkinPref(partial.poolCueSkin)
        : current.poolCueSkin,
    mirageMask:
      partial.mirageMask !== undefined
        ? sanitizeMirageMaskPref(partial.mirageMask)
        : current.mirageMask,
    impostorChar:
      partial.impostorChar !== undefined
        ? sanitizeImpostorCharPref(partial.impostorChar)
        : current.impostorChar,
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(GEAR_PREFS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore private-mode / quota storage failures
    }
  }
  return next;
}
