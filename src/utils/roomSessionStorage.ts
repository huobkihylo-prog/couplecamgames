import type { DiceSkin, Language, RoomRole, RoomSeatIndex } from '../types/duoplay';
import { getDefaultPlayerName } from '../i18n/i18n';
import { normalizeRoomCode, sanitizePlayerName } from './roomCode';
import {
  clearActiveRoomInSession,
  loadTitritSession,
  saveTitritSessionPatch,
} from './sessionPersistence';

export const ROOM_SESSION_STORAGE_KEY = 'titritgames_room_session_v2';
export const PLAYER_NAME_STORAGE_KEY = 'titritgames_player_name_v2';
export const DICE_SKIN_STORAGE_KEY = 'titritgames_dice_skin_v1';

export const DEFAULT_HOST_PLAYER_NAME = 'Player 1';
export const DEFAULT_GUEST_PLAYER_NAME = 'Player 2';

export interface PersistedRoomSession {
  roomCode: string;
  role: RoomRole;
  seatIndex: RoomSeatIndex;
  playerName: string;
  savedAt: number;
}

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

function getDefaultSessionStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    // Ignore restricted storage environments
  }
  return null;
}

function getDefaultLocalStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore restricted storage environments
  }
  return null;
}

/**
 * Resolves the display name strictly applying the localized default seat naming rule:
 * - Empty or whitespace-only name -> localized seat name (`Joueur 1..4` / `Player 1..4` / `لاعب 1..4`)
 * - Otherwise trims and clamps to <= 32 chars.
 */
export function resolvePlayerNameForSeat(
  rawName: string,
  seatIndex: number,
  lang: Language = 'en',
): string {
  const fallback = getDefaultPlayerName(seatIndex, lang);
  return sanitizePlayerName(rawName, fallback);
}

/** Backwards-compatible role helper */
export function resolvePlayerNameForRole(
  rawName: string,
  role: RoomRole,
  lang: Language = 'en',
): string {
  return resolvePlayerNameForSeat(rawName, role === 'guest' ? 1 : 0, lang);
}

export function savePersistedDiceSkin(
  skin: DiceSkin,
  storage: StorageLike | null = getDefaultLocalStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(DICE_SKIN_STORAGE_KEY, skin);
  } catch {
    // Ignore storage errors
  }
}

export function loadPersistedDiceSkin(
  storage: StorageLike | null = getDefaultLocalStorage(),
): DiceSkin {
  if (!storage) return 'simple';
  try {
    const raw = storage.getItem(DICE_SKIN_STORAGE_KEY);
    if (raw === 'simple' || raw === 'girly' || raw === 'golden') {
      return raw;
    }
  } catch {
    // Ignore
  }
  return 'simple';
}

export function savePersistedPlayerName(
  name: string,
  storage?: StorageLike | null,
): void {
  const effectiveStorage = storage === undefined ? getDefaultSessionStorage() : storage;
  const clean = name.trim().slice(0, 32);
  if (effectiveStorage) {
    try {
      if (clean.length === 0) {
        effectiveStorage.removeItem(PLAYER_NAME_STORAGE_KEY);
      } else {
        effectiveStorage.setItem(PLAYER_NAME_STORAGE_KEY, clean);
      }
    } catch {
      // Ignore storage errors
    }
  }
  if (storage === undefined) {
    saveTitritSessionPatch({ playerName: clean });
  }
}

export function loadPersistedPlayerName(
  storage?: StorageLike | null,
): string {
  const effectiveStorage = storage === undefined ? getDefaultSessionStorage() : storage;
  if (effectiveStorage) {
    try {
      const raw = effectiveStorage.getItem(PLAYER_NAME_STORAGE_KEY);
      if (raw && raw.trim().length > 0) {
        return raw.trim().slice(0, 32);
      }
    } catch {
      // Fall through to localStorage session
    }
  }
  if (storage === undefined) {
    const persistent = loadTitritSession();
    if (persistent.playerName) return persistent.playerName;
  }
  return '';
}

export function savePersistedRoomSession(
  session: {
    roomCode: string;
    role: RoomRole;
    seatIndex?: RoomSeatIndex;
    playerName: string;
    avatar?: DiceSkin;
    chefGender?: 'boy' | 'girl';
    lastJoinedAt?: number;
  },
  storage?: StorageLike | null,
): void {
  const effectiveStorage = storage === undefined ? getDefaultSessionStorage() : storage;
  const cleanCode = normalizeRoomCode(session.roomCode);
  if (cleanCode.length !== 4) return;
  const role: RoomRole = session.role === 'guest' ? 'guest' : 'host';
  const seatIndex: RoomSeatIndex =
    session.seatIndex !== undefined &&
    session.seatIndex >= 0 &&
    session.seatIndex <= 3
      ? session.seatIndex
      : role === 'guest'
        ? 1
        : 0;
  const resolvedName = resolvePlayerNameForSeat(session.playerName, seatIndex, 'en');
  const now = typeof session.lastJoinedAt === 'number' && Number.isFinite(session.lastJoinedAt)
    ? session.lastJoinedAt
    : Date.now();
  const payload: PersistedRoomSession = {
    roomCode: cleanCode,
    role,
    seatIndex,
    playerName: resolvedName,
    savedAt: now,
  };
  if (effectiveStorage) {
    try {
      effectiveStorage.setItem(ROOM_SESSION_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }
  if (storage === undefined) {
    saveTitritSessionPatch({
      activeRoomCode: cleanCode,
      role,
      seatIndex,
      playerName: resolvedName,
      lastJoinedAt: now,
      ...(session.avatar ? { avatar: session.avatar } : {}),
      ...(session.chefGender ? { chefGender: session.chefGender } : {}),
    });
  }
}

export function loadPersistedRoomSession(
  storage?: StorageLike | null,
): PersistedRoomSession | null {
  const effectiveStorage = storage === undefined ? getDefaultSessionStorage() : storage;
  if (effectiveStorage) {
    try {
      const raw = effectiveStorage.getItem(ROOM_SESSION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedRoomSession>;
        const cleanCode = normalizeRoomCode(String(parsed.roomCode ?? ''));
        if (cleanCode.length === 4 && (parsed.role === 'host' || parsed.role === 'guest')) {
          const rawSeat = parsed.seatIndex;
          const seatIndex: RoomSeatIndex =
            rawSeat === 0 || rawSeat === 1 || rawSeat === 2 || rawSeat === 3
              ? rawSeat
              : parsed.role === 'guest'
                ? 1
                : 0;
          const playerName = resolvePlayerNameForSeat(
            String(parsed.playerName ?? ''),
            seatIndex,
            'en',
          );
          return {
            roomCode: cleanCode,
            role: parsed.role,
            seatIndex,
            playerName,
            savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
          };
        }
      }
    } catch {
      // Fall through to persistent localStorage session
    }
  }

  if (storage === undefined) {
    const persistent = loadTitritSession();
    if (persistent.activeRoomCode.length === 4) {
      return {
        roomCode: persistent.activeRoomCode,
        role: persistent.role,
        seatIndex: persistent.seatIndex,
        playerName: resolvePlayerNameForSeat(persistent.playerName, persistent.seatIndex, 'en'),
        savedAt: persistent.savedAt,
      };
    }
  }
  return null;
}

export function clearPersistedRoomSession(
  storage?: StorageLike | null,
): void {
  const effectiveStorage = storage === undefined ? getDefaultSessionStorage() : storage;
  if (effectiveStorage) {
    try {
      effectiveStorage.removeItem(ROOM_SESSION_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  if (storage === undefined) {
    clearActiveRoomInSession();
  }
}
