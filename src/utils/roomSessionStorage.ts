import type { RoomRole } from '../types/duoplay';
import { normalizeRoomCode, sanitizePlayerName } from './roomCode';

export const ROOM_SESSION_STORAGE_KEY = 'couplecam_parcheesi_room_session_v1';
export const PLAYER_NAME_STORAGE_KEY = 'couplecam_player_name_v1';

export const DEFAULT_HOST_PLAYER_NAME = 'Player 1';
export const DEFAULT_GUEST_PLAYER_NAME = 'Player 2';

export interface PersistedRoomSession {
  roomCode: string;
  role: RoomRole;
  playerName: string;
  savedAt: number;
}

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    // Ignore restricted storage environments
  }
  return null;
}

/**
 * Resolves the display name strictly applying the default naming rule:
 * - Empty or whitespace-only name -> "Player 1" for Host / Solo, "Player 2" for Guest.
 * - Otherwise trims and clamps to <= 32 chars.
 */
export function resolvePlayerNameForRole(rawName: string, role: RoomRole): string {
  const fallback = role === 'guest' ? DEFAULT_GUEST_PLAYER_NAME : DEFAULT_HOST_PLAYER_NAME;
  return sanitizePlayerName(rawName, fallback);
}

/**
 * Persists the user's nickname in `sessionStorage` so page refreshes keep it seamlessly.
 */
export function savePersistedPlayerName(
  name: string,
  storage: StorageLike | null = getDefaultStorage(),
): void {
  if (!storage) return;
  const clean = name.trim().slice(0, 32);
  try {
    if (clean.length === 0) {
      storage.removeItem(PLAYER_NAME_STORAGE_KEY);
    } else {
      storage.setItem(PLAYER_NAME_STORAGE_KEY, clean);
    }
  } catch {
    // Ignore storage errors
  }
}

/**
 * Loads the persisted nickname from `sessionStorage` (returns `''` when none saved).
 */
export function loadPersistedPlayerName(
  storage: StorageLike | null = getDefaultStorage(),
): string {
  if (!storage) return '';
  try {
    const raw = storage.getItem(PLAYER_NAME_STORAGE_KEY);
    if (!raw) return '';
    return raw.trim().slice(0, 32);
  } catch {
    return '';
  }
}

export function savePersistedRoomSession(
  session: { roomCode: string; role: RoomRole; playerName: string },
  storage: StorageLike | null = getDefaultStorage(),
): void {
  if (!storage) return;
  const cleanCode = normalizeRoomCode(session.roomCode);
  if (cleanCode.length !== 4) return;
  const role: RoomRole = session.role === 'guest' ? 'guest' : 'host';
  const payload: PersistedRoomSession = {
    roomCode: cleanCode,
    role,
    playerName: resolvePlayerNameForRole(session.playerName, role),
    savedAt: Date.now(),
  };
  try {
    storage.setItem(ROOM_SESSION_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota errors
  }
}

export function loadPersistedRoomSession(
  storage: StorageLike | null = getDefaultStorage(),
): PersistedRoomSession | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(ROOM_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedRoomSession>;
    const cleanCode = normalizeRoomCode(String(parsed.roomCode ?? ''));
    if (cleanCode.length !== 4) return null;
    if (parsed.role !== 'host' && parsed.role !== 'guest') return null;
    const playerName = resolvePlayerNameForRole(String(parsed.playerName ?? ''), parsed.role);
    return {
      roomCode: cleanCode,
      role: parsed.role,
      playerName,
      savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function clearPersistedRoomSession(
  storage: StorageLike | null = getDefaultStorage(),
): void {
  if (!storage) return;
  try {
    storage.removeItem(ROOM_SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
