import type { DiceSkin, KitchenChefGender } from '../types/duoplay';
import type { PoolTableSkin } from '../game/poolTypes';
import type { MirageMaskId } from '../game/mirageTypes';
import type { ImpostorCharId } from '../game/impostorTypes';

export const GEAR_PREFS_STORAGE_KEY = 'titrit_gear_prefs_v1';
export const KITCHEN_CHEF_GENDER_STORAGE_KEY = 'titrit_kitchen_chef_gender';

export interface GearPrefs {
  diceSkin: DiceSkin;
  poolCueSkin: PoolTableSkin;
  mirageMask: MirageMaskId;
  impostorChar: ImpostorCharId;
  kitchenChefGender: KitchenChefGender;
}

export const DEFAULT_GEAR_PREFS: GearPrefs = {
  diceSkin: 'simple',
  poolCueSkin: 'classic',
  mirageMask: 'falcon',
  impostorChar: 'moustache',
  kitchenChefGender: 'boy',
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

export function sanitizeKitchenChefGender(value: unknown): KitchenChefGender {
  return value === 'girl' ? 'girl' : 'boy';
}

export function loadKitchenChefGender(): KitchenChefGender {
  if (typeof window === 'undefined') return 'boy';
  try {
    const queryChef = new URLSearchParams(window.location.search).get('chef');
    if (queryChef === 'girl' || queryChef === 'boy') return queryChef;
    const direct = window.localStorage.getItem(KITCHEN_CHEF_GENDER_STORAGE_KEY);
    if (direct === 'girl' || direct === 'boy') return direct;
    return loadGearPrefs().kitchenChefGender;
  } catch {
    return 'boy';
  }
}

export function saveKitchenChefGender(gender: KitchenChefGender): KitchenChefGender {
  const safe = sanitizeKitchenChefGender(gender);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(KITCHEN_CHEF_GENDER_STORAGE_KEY, safe);
    } catch {
      // Ignore private-mode / quota storage failures
    }
  }
  saveGearPrefs({ kitchenChefGender: safe });
  return safe;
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
      kitchenChefGender: sanitizeKitchenChefGender(obj.kitchenChefGender),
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
    kitchenChefGender:
      partial.kitchenChefGender !== undefined
        ? sanitizeKitchenChefGender(partial.kitchenChefGender)
        : current.kitchenChefGender,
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
