import { doc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../../firebase';
import {
  KITCHEN_MAP_LIST,
  isValidKitchenMapId,
  type KitchenMapChoice,
  type KitchenMapDef,
  type KitchenMapId,
} from './kitchenMap';

export const KITCHEN_PROGRESSION_STORAGE_KEY = 'titrit_kitchen_progression';
export const KITCHEN_PROGRESSION_EVENT = 'titrit-kitchen-progression-changed';

export interface KitchenProgressionState {
  completedMaps: KitchenMapId[];
  bestStars: Partial<Record<KitchenMapId, number>>;
}

export interface KitchenProgressionRecordResult {
  progression: KitchenProgressionState;
  newlyUnlocked: KitchenMapDef | null;
  allMastered: boolean;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore storage access errors in private browsing or SSR
  }
  return null;
}

function sanitizeStars(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(3, Math.trunc(value)));
}

export function normalizeKitchenProgression(raw: unknown): KitchenProgressionState {
  const seen = new Set<KitchenMapId>();
  const completedMaps: KitchenMapId[] = [];
  const bestStars: Partial<Record<KitchenMapId, number>> = {};

  if (raw && typeof raw === 'object') {
    const record = raw as Record<string, unknown>;
    if (Array.isArray(record.completedMaps)) {
      for (const entry of record.completedMaps) {
        if (isValidKitchenMapId(entry) && !seen.has(entry)) {
          seen.add(entry);
          completedMaps.push(entry);
        }
      }
    }
    if (record.bestStars && typeof record.bestStars === 'object') {
      const starsRecord = record.bestStars as Record<string, unknown>;
      for (const map of KITCHEN_MAP_LIST) {
        const s = sanitizeStars(starsRecord[map.id]);
        if (s >= 1) {
          bestStars[map.id] = s;
          if (!seen.has(map.id)) {
            seen.add(map.id);
            completedMaps.push(map.id);
          }
        }
      }
    }
    // Ensure every completed map has at least 1 star recorded
    for (const id of completedMaps) {
      if (!bestStars[id] || (bestStars[id] ?? 0) < 1) {
        bestStars[id] = 1;
      }
    }
  }

  return { completedMaps, bestStars };
}

export function getKitchenProgression(storage?: StorageLike | null): KitchenProgressionState {
  const target = storage === undefined ? getDefaultStorage() : storage;
  if (!target) return { completedMaps: [], bestStars: {} };
  try {
    const raw = target.getItem(KITCHEN_PROGRESSION_STORAGE_KEY);
    if (!raw) return { completedMaps: [], bestStars: {} };
    return normalizeKitchenProgression(JSON.parse(raw));
  } catch {
    return { completedMaps: [], bestStars: {} };
  }
}

export function saveKitchenProgression(
  progression: KitchenProgressionState,
  storage?: StorageLike | null,
): KitchenProgressionState {
  const normalized = normalizeKitchenProgression(progression);
  const target = storage === undefined ? getDefaultStorage() : storage;
  if (target) {
    try {
      target.setItem(KITCHEN_PROGRESSION_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // Ignore storage quota errors
    }
  }
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(
        new CustomEvent<KitchenProgressionState>(KITCHEN_PROGRESSION_EVENT, {
          detail: normalized,
        }),
      );
    } catch {
      // Ignore event dispatch failures
    }
  }
  return normalized;
}

/**
 * Returns the map index in `KITCHEN_MAP_LIST` (0 = riad_kitchen, 1 = jemaa_night, 2 = royal_wedding).
 */
export function getKitchenMapOrderIndex(mapId: KitchenMapId): number {
  const idx = KITCHEN_MAP_LIST.findIndex((m) => m.id === mapId);
  return idx >= 0 ? idx : 0;
}

/**
 * Sequential Kitchen Unlock Gate:
 * - Map #1 (`riad_kitchen`): ALWAYS unlocked.
 * - Map #N (`N > 0`): unlocked strictly when Map #(N-1) has been completed with >= 1 star.
 */
export function isKitchenMapUnlocked(
  mapId: KitchenMapId,
  progression: KitchenProgressionState,
): boolean {
  const idx = getKitchenMapOrderIndex(mapId);
  if (idx <= 0) return true;
  const requiredPrev = KITCHEN_MAP_LIST[idx - 1];
  return (
    progression.completedMaps.includes(requiredPrev.id) ||
    (progression.bestStars[requiredPrev.id] ?? 0) >= 1
  );
}

export function getUnlockedKitchenMaps(
  progression: KitchenProgressionState,
): KitchenMapDef[] {
  return KITCHEN_MAP_LIST.filter((m) => isKitchenMapUnlocked(m.id, progression));
}

export function getRequiredPreviousKitchenMap(mapId: KitchenMapId): KitchenMapDef | null {
  const idx = getKitchenMapOrderIndex(mapId);
  if (idx <= 0) return null;
  return KITCHEN_MAP_LIST[idx - 1] ?? null;
}

export function getNextKitchenMapAfter(mapId: KitchenMapId): KitchenMapDef | null {
  const idx = getKitchenMapOrderIndex(mapId);
  if (idx < 0 || idx + 1 >= KITCHEN_MAP_LIST.length) return null;
  return KITCHEN_MAP_LIST[idx + 1] ?? null;
}

export function getNextUnlockedKitchenMapAfter(
  mapId: KitchenMapId,
  progression: KitchenProgressionState,
): KitchenMapDef | null {
  const next = getNextKitchenMapAfter(mapId);
  if (!next) return null;
  return isKitchenMapUnlocked(next.id, progression) ? next : null;
}

export function getBestStarsForKitchenMap(
  mapId: KitchenMapId,
  progression: KitchenProgressionState,
): number {
  return sanitizeStars(progression.bestStars[mapId] ?? 0);
}

/**
 * Records a completed shift result (`starsEarned` 0..3).
 * - If `starsEarned < 1`: does NOT unlock anything or overwrite bestStars.
 * - If `starsEarned >= 1`: marks `mapId` completed, monotonically updates `bestStars[mapId]`,
 *   computes whether the next sequential kitchen was newly unlocked, and detects all-3 mastery.
 */
export function recordKitchenShiftProgression(
  mapId: KitchenMapId,
  starsEarned: number,
  storage?: StorageLike | null,
): KitchenProgressionRecordResult {
  const current = getKitchenProgression(storage);
  const clampedStars = sanitizeStars(starsEarned);

  if (clampedStars < 1) {
    return {
      progression: current,
      newlyUnlocked: null,
      allMastered: false,
    };
  }

  const nextMap = getNextKitchenMapAfter(mapId);
  const wasNextUnlocked = nextMap ? isKitchenMapUnlocked(nextMap.id, current) : false;

  const prevBest = current.bestStars[mapId] ?? 0;
  const nextBest = Math.max(prevBest, clampedStars);
  const completedMaps = current.completedMaps.includes(mapId)
    ? [...current.completedMaps]
    : [...current.completedMaps, mapId];

  const updated = saveKitchenProgression(
    {
      completedMaps,
      bestStars: {
        ...current.bestStars,
        [mapId]: nextBest,
      },
    },
    storage,
  );

  const newlyUnlocked =
    nextMap && !wasNextUnlocked && isKitchenMapUnlocked(nextMap.id, updated)
      ? nextMap
      : null;

  const lastMapId = KITCHEN_MAP_LIST[KITCHEN_MAP_LIST.length - 1]?.id;
  const allMastered =
    mapId === lastMapId &&
    KITCHEN_MAP_LIST.every((m) => (updated.bestStars[m.id] ?? 0) >= 1);

  return {
    progression: updated,
    newlyUnlocked,
    allMastered,
  };
}

/**
 * Safely merges Kitchen star progression into the logged-in user's Firestore profile
 * using granular dot-notation `updateDoc` (NEVER `setDoc`, NEVER touches unrelated fields).
 * Silently no-ops if unauthenticated, offline, or the user profile document does not exist.
 */
export async function syncKitchenProgressionToUserProfile(
  progression: KitchenProgressionState,
): Promise<boolean> {
  try {
    const uid = auth.currentUser?.uid;
    if (!uid) return false;
    const normalized = normalizeKitchenProgression(progression);
    const userRef = doc(db, 'users', uid);
    await updateDoc(userRef, {
      'kitchenProgression.completedMaps': normalized.completedMaps,
      'kitchenProgression.bestStars': normalized.bestStars,
    });
    return true;
  } catch {
    // Graceful fallback: localStorage remains the instant source of truth
    return false;
  }
}

/**
 * Sanitizes any map choice against current progression so locked maps or `<2` random
 * can never remain selected.
 */
export function sanitizeKitchenMapChoice(
  choice: KitchenMapChoice,
  progression: KitchenProgressionState,
): KitchenMapChoice {
  const unlocked = getUnlockedKitchenMaps(progression);
  if (choice === 'random') {
    return unlocked.length >= 2 ? 'random' : 'riad_kitchen';
  }
  if (isValidKitchenMapId(choice) && isKitchenMapUnlocked(choice, progression)) {
    return choice;
  }
  return 'riad_kitchen';
}

/**
 * Resolves a Host's `KitchenMapChoice` into an authoritative unlocked `KitchenMapId`.
 * Locked maps can NEVER be launched unless `bypassLockForTest` is explicitly set.
 */
export function resolveUnlockedKitchenMapId(
  choice: KitchenMapChoice,
  progression: KitchenProgressionState,
  options?: {
    avoidRepeatOf?: KitchenMapId | null;
    rng?: () => number;
    bypassLockForTest?: boolean;
  },
): KitchenMapId {
  if (options?.bypassLockForTest && choice !== 'random' && isValidKitchenMapId(choice)) {
    return choice;
  }

  const unlocked = getUnlockedKitchenMaps(progression);
  if (choice !== 'random') {
    if (isValidKitchenMapId(choice) && isKitchenMapUnlocked(choice, progression)) {
      return choice;
    }
    return 'riad_kitchen';
  }

  if (unlocked.length <= 1) {
    return unlocked[0]?.id ?? 'riad_kitchen';
  }

  const avoid = options?.avoidRepeatOf ?? null;
  const pool =
    avoid && unlocked.length >= 2
      ? unlocked.filter((m) => m.id !== avoid)
      : unlocked;
  const candidates = pool.length > 0 ? pool : unlocked;
  const roll = Math.max(0, Math.min(0.999999, (options?.rng ?? Math.random)()));
  const idx = Math.floor(roll * candidates.length);
  return candidates[idx]?.id ?? 'riad_kitchen';
}
