import {
  ONEBODY_MAP_LIST,
  isValidOneBodyMapId,
  type OneBodyMapChoice,
  type OneBodyMapDef,
  type OneBodyMapId,
} from './oneBodyMap';

export type OneBodyMapConfig = OneBodyMapDef;

export const ONEBODY_COMPLETED_MAPS_STORAGE_KEY = 'titrit_onebody_completed_maps';
export const ONEBODY_PROGRESSION_EVENT = 'titrit-onebody-progression-updated';

interface StorageReader {
  getItem(key: string): string | null;
}

interface StorageWriter {
  setItem(key: string, value: string): void;
}

type StorageLike = StorageReader & Partial<StorageWriter>;

function getDefaultStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore storage access errors in private/restricted iframes
  }
  return null;
}

/**
 * Deduplicates and filters any raw value into valid `OneBodyMapId[]` ordered by `ONEBODY_MAP_LIST`.
 */
export function sanitizeCompletedOneBodyMaps(raw: unknown): OneBodyMapId[] {
  if (!Array.isArray(raw)) return [];
  const validSet = new Set<OneBodyMapId>();
  for (const item of raw) {
    if (typeof item === 'string' && isValidOneBodyMapId(item)) {
      validSet.add(item);
    }
  }
  return ONEBODY_MAP_LIST.map((m) => m.id).filter((id) => validSet.has(id));
}

/**
 * Reads completed map IDs from `localStorage` (`titrit_onebody_completed_maps`).
 */
export function getCompletedOneBodyMaps(storage?: StorageReader | null): OneBodyMapId[] {
  const store = storage === undefined ? getDefaultStorage() : storage;
  if (!store) return [];
  try {
    const raw = store.getItem(ONEBODY_COMPLETED_MAPS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return sanitizeCompletedOneBodyMaps(parsed);
  } catch {
    return [];
  }
}

/**
 * Persists completed map IDs to `localStorage` and broadcasts a local update event.
 */
export function saveCompletedOneBodyMaps(
  completedMaps: readonly OneBodyMapId[],
  storage?: StorageWriter | null
): OneBodyMapId[] {
  const sanitized = sanitizeCompletedOneBodyMaps([...completedMaps]);
  const store = storage === undefined ? getDefaultStorage() : storage;
  if (store) {
    try {
      store.setItem(ONEBODY_COMPLETED_MAPS_STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
      // Ignore quota / security errors
    }
  }
  if (storage === undefined && typeof window !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent(ONEBODY_PROGRESSION_EVENT, { detail: sanitized }));
    } catch {
      // Ignore event dispatch failure
    }
  }
  return sanitized;
}

/**
 * Sequential unlock rule dynamically tied to `ONEBODY_MAP_LIST`:
 * - Index 0 (`museum`) is ALWAYS unlocked by default.
 * - Index `i > 0` requires `ONEBODY_MAP_LIST[i - 1].id` to be in `completedMaps`.
 * Automatically scales when Map #5+ is appended to `ONEBODY_MAP_LIST`.
 */
export function isOneBodyMapUnlocked(
  mapId: OneBodyMapId,
  completedMaps: readonly OneBodyMapId[]
): boolean {
  const idx = ONEBODY_MAP_LIST.findIndex((m) => m.id === mapId);
  if (idx < 0) return false;
  if (idx === 0) return true;
  const requiredPrev = ONEBODY_MAP_LIST[idx - 1];
  return completedMaps.includes(requiredPrev.id);
}

/**
 * Returns all currently unlocked maps in canonical progression order.
 */
export function getUnlockedOneBodyMaps(
  completedMaps: readonly OneBodyMapId[]
): OneBodyMapConfig[] {
  return ONEBODY_MAP_LIST.filter((m) => isOneBodyMapUnlocked(m.id, completedMaps));
}

/**
 * Returns the prerequisite map required to unlock `mapId` (or `null` for Map #1).
 */
export function getRequiredPreviousMap(mapId: OneBodyMapId): OneBodyMapConfig | null {
  const idx = ONEBODY_MAP_LIST.findIndex((m) => m.id === mapId);
  if (idx <= 0) return null;
  return ONEBODY_MAP_LIST[idx - 1] ?? null;
}

/**
 * Returns the next sequential map immediately following `mapId` in `ONEBODY_MAP_LIST`
 * (or `null` if `mapId` is the final map).
 */
export function getNextLockedMapAfter(mapId: OneBodyMapId): OneBodyMapConfig | null {
  const idx = ONEBODY_MAP_LIST.findIndex((m) => m.id === mapId);
  if (idx < 0 || idx + 1 >= ONEBODY_MAP_LIST.length) return null;
  return ONEBODY_MAP_LIST[idx + 1] ?? null;
}

/**
 * Returns the next sequential map after `mapId` ONLY if it is currently unlocked.
 */
export function getNextUnlockedMapAfter(
  mapId: OneBodyMapId,
  completedMaps: readonly OneBodyMapId[]
): OneBodyMapConfig | null {
  const next = getNextLockedMapAfter(mapId);
  if (!next) return null;
  return isOneBodyMapUnlocked(next.id, completedMaps) ? next : null;
}

/**
 * Marks `mapId` as completed (idempotent) and returns `{ updated, newlyUnlocked }`.
 * `newlyUnlocked` is non-null ONLY the first time this victory unlocks the next map.
 */
export function markOneBodyMapCompleted(
  mapId: OneBodyMapId,
  storage?: StorageLike | null
): { updated: OneBodyMapId[]; newlyUnlocked: OneBodyMapConfig | null } {
  const current = getCompletedOneBodyMaps(storage);
  if (!isValidOneBodyMapId(mapId)) {
    return { updated: current, newlyUnlocked: null };
  }

  const nextCandidate = getNextLockedMapAfter(mapId);
  const wasNextUnlocked = nextCandidate
    ? isOneBodyMapUnlocked(nextCandidate.id, current)
    : false;

  const alreadyCompleted = current.includes(mapId);
  const updated = alreadyCompleted
    ? current
    : saveCompletedOneBodyMaps(
        [...current, mapId],
        storage === undefined ? undefined : (storage as StorageWriter | null)
      );

  const newlyUnlocked =
    nextCandidate && !wasNextUnlocked && isOneBodyMapUnlocked(nextCandidate.id, updated)
      ? nextCandidate
      : null;

  return { updated, newlyUnlocked };
}

/**
 * Returns a valid default/sanitized selector choice given the Host's unlocked maps:
 * - If only 1 map is unlocked, `'random'` is disabled -> defaults to Map #1 (`'museum'`).
 * - If `currentChoice` is locked, falls back safely to Map #1 (or `'random'` if >= 2 unlocked).
 */
export function sanitizeOneBodyMapChoice(
  choice: OneBodyMapChoice | undefined,
  completedMaps: readonly OneBodyMapId[]
): OneBodyMapChoice {
  const unlocked = getUnlockedOneBodyMaps(completedMaps);
  const canUseRandom = unlocked.length >= 2;

  if (choice === 'random') {
    return canUseRandom ? 'random' : (unlocked[0]?.id ?? 'museum');
  }
  if (choice && isValidOneBodyMapId(choice) && isOneBodyMapUnlocked(choice, completedMaps)) {
    return choice;
  }
  return unlocked[0]?.id ?? 'museum';
}

/**
 * Strictly resolves a Host map launch choice into an UNLOCKED `OneBodyMapId`.
 * Guarantees a locked map can NEVER be launched directly or via `'random'`.
 */
export function resolveUnlockedOneBodyMapId(
  choice: OneBodyMapChoice | string | null | undefined,
  completedMaps: readonly OneBodyMapId[],
  previousMapId?: OneBodyMapId | null,
  rng: () => number = Math.random
): OneBodyMapId {
  const unlocked = getUnlockedOneBodyMaps(completedMaps);
  const safeUnlocked = unlocked.length > 0 ? unlocked : [ONEBODY_MAP_LIST[0]];

  if (choice && isValidOneBodyMapId(choice) && isOneBodyMapUnlocked(choice, completedMaps)) {
    return choice;
  }

  const pool =
    previousMapId && safeUnlocked.length > 1
      ? safeUnlocked.filter((m) => m.id !== previousMapId)
      : safeUnlocked;
  const idx = Math.floor(Math.max(0, Math.min(0.999999, rng())) * pool.length);
  return pool[idx]?.id ?? 'museum';
}
