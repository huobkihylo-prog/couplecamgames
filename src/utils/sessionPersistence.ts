import type { DiceSkin, KitchenChefGender, RoomRole, RoomSeatIndex } from '../types/duoplay';
import { normalizeRoomCode } from './roomCode';

/**
 * Zero-Logout Persistent Session & Forgiving Presence helpers for TitritGames.
 *
 * - Persists stable `playerId` UUID (generated once), `playerName`, `avatar` (diceSkin),
 *   `chefGender`, `activeRoomCode`, `role`, `seatIndex`, and `lastJoinedAt` in `localStorage` under `titrit_session_v1`.
 * - NEVER clears `activeRoomCode` on transient disconnects, tab switches, or page reloads.
 * - Only clears `activeRoomCode` on explicit Leave Room or confirmed missing/closed room.
 * - Forgiving presence: `5s` heartbeat with `20s` mobile offline grace window; slots with `lastSeen`
 *   between 25s and 60s old render a subtle non-destructive "Reconnecting…" indicator and are NEVER kicked.
 */

export const TITRIT_SESSION_STORAGE_KEY = 'titrit_session_v1';
export const PRESENCE_HEARTBEAT_INTERVAL_MS = 5_000;
export const PRESENCE_RECONNECTING_MIN_MS = 25_000;
export const PRESENCE_RECONNECTING_MAX_MS = 60_000;

export interface SessionStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface TitritSessionData {
  playerId: string;
  playerName: string;
  avatar: DiceSkin;
  chefGender: KitchenChefGender;
  activeRoomCode: string;
  role: RoomRole;
  seatIndex: RoomSeatIndex;
  lastJoinedAt: number;
  savedAt: number;
}

function getDefaultLocalStorage(): SessionStorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore restricted storage environments
  }
  return null;
}

export function generateStablePlayerId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // Fall through to deterministic RFC4122-v4-style fallback
  }
  const seg = (len: number) =>
    Array.from({ length: len }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  return `${seg(8)}-${seg(4)}-4${seg(3)}-${(8 + Math.floor(Math.random() * 4)).toString(16)}${seg(3)}-${seg(12)}`;
}

function sanitizeAvatar(raw: unknown): DiceSkin {
  return raw === 'girly' || raw === 'golden' ? raw : 'simple';
}

function sanitizeChefGender(raw: unknown): KitchenChefGender {
  return raw === 'girl' ? 'girl' : 'boy';
}

function sanitizeSeat(raw: unknown, role: RoomRole): RoomSeatIndex {
  if (raw === 0 || raw === 1 || raw === 2 || raw === 3) return raw;
  return role === 'guest' ? 1 : 0;
}

export function loadTitritSession(
  storage: SessionStorageLike | null = getDefaultLocalStorage(),
): TitritSessionData {
  const now = Date.now();
  const fallback: TitritSessionData = {
    playerId: generateStablePlayerId(),
    playerName: '',
    avatar: 'simple',
    chefGender: 'boy',
    activeRoomCode: '',
    role: 'host',
    seatIndex: 0,
    lastJoinedAt: 0,
    savedAt: now,
  };

  if (!storage) return fallback;

  try {
    const raw = storage.getItem(TITRIT_SESSION_STORAGE_KEY);
    if (!raw) {
      storage.setItem(TITRIT_SESSION_STORAGE_KEY, JSON.stringify(fallback));
      return fallback;
    }
    const parsed = JSON.parse(raw) as Partial<TitritSessionData>;
    const playerId =
      typeof parsed.playerId === 'string' && parsed.playerId.trim().length >= 8
        ? parsed.playerId.trim().slice(0, 64)
        : fallback.playerId;
    const role: RoomRole = parsed.role === 'guest' ? 'guest' : 'host';
    const cleanCode = normalizeRoomCode(String(parsed.activeRoomCode ?? ''));
    const session: TitritSessionData = {
      playerId,
      playerName:
        typeof parsed.playerName === 'string' ? parsed.playerName.trim().slice(0, 32) : '',
      avatar: sanitizeAvatar(parsed.avatar),
      chefGender: sanitizeChefGender(parsed.chefGender),
      activeRoomCode: cleanCode.length === 4 ? cleanCode : '',
      role,
      seatIndex: sanitizeSeat(parsed.seatIndex, role),
      lastJoinedAt:
        typeof parsed.lastJoinedAt === 'number' && Number.isFinite(parsed.lastJoinedAt)
          ? parsed.lastJoinedAt
          : cleanCode.length === 4 && typeof parsed.savedAt === 'number'
            ? parsed.savedAt
            : 0,
      savedAt: typeof parsed.savedAt === 'number' && Number.isFinite(parsed.savedAt)
        ? parsed.savedAt
        : now,
    };
    if (playerId !== parsed.playerId) {
      storage.setItem(TITRIT_SESSION_STORAGE_KEY, JSON.stringify(session));
    }
    return session;
  } catch {
    try {
      storage.setItem(TITRIT_SESSION_STORAGE_KEY, JSON.stringify(fallback));
    } catch {
      // Ignore write failures
    }
    return fallback;
  }
}

export function getOrCreateStablePlayerId(
  storage: SessionStorageLike | null = getDefaultLocalStorage(),
): string {
  return loadTitritSession(storage).playerId;
}

export function saveTitritSessionPatch(
  patch: Partial<Omit<TitritSessionData, 'playerId'>>,
  storage: SessionStorageLike | null = getDefaultLocalStorage(),
): TitritSessionData {
  const current = loadTitritSession(storage);
  const now = Date.now();
  const nextRole: RoomRole =
    patch.role === 'guest' ? 'guest' : patch.role === 'host' ? 'host' : current.role;
  const nextRoomCode =
    patch.activeRoomCode !== undefined
      ? (() => {
          const clean = normalizeRoomCode(patch.activeRoomCode);
          return clean.length === 4 ? clean : '';
        })()
      : current.activeRoomCode;
  const nextLastJoinedAt =
    patch.lastJoinedAt !== undefined
      ? patch.lastJoinedAt
      : nextRoomCode.length === 4 && patch.activeRoomCode !== undefined
        ? now
        : current.lastJoinedAt;
  const next: TitritSessionData = {
    playerId: current.playerId,
    playerName:
      patch.playerName !== undefined
        ? patch.playerName.trim().slice(0, 32)
        : current.playerName,
    avatar: patch.avatar !== undefined ? sanitizeAvatar(patch.avatar) : current.avatar,
    chefGender:
      patch.chefGender !== undefined ? sanitizeChefGender(patch.chefGender) : current.chefGender,
    activeRoomCode: nextRoomCode,
    role: nextRole,
    seatIndex:
      patch.seatIndex !== undefined
        ? sanitizeSeat(patch.seatIndex, nextRole)
        : current.seatIndex,
    lastJoinedAt: nextLastJoinedAt,
    savedAt: now,
  };

  if (storage) {
    try {
      storage.setItem(TITRIT_SESSION_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }
  return next;
}

/**
 * Clears ONLY `activeRoomCode` while preserving stable `playerId`, `playerName`, `avatar`, and `chefGender`.
 * Must ONLY be called when the user explicitly clicks Leave Room or when the room is confirmed
 * deleted / closed in Firestore.
 */
export function clearActiveRoomInSession(
  storage: SessionStorageLike | null = getDefaultLocalStorage(),
): TitritSessionData {
  return saveTitritSessionPatch(
    {
      activeRoomCode: '',
      role: 'host',
      seatIndex: 0,
    },
    storage,
  );
}

/**
 * Returns true if a remote seat's `lastSeen` timestamp indicates a brief (< 60s) offline
 * hiccup (e.g., player briefly switched apps or toggled Wi-Fi -> 4G), so the UI can show
 * a subtle non-destructive "Reconnecting…" pill without ever kicking them.
 */
export function isSeatBrieflyReconnecting(
  lastSeenMs: number | undefined,
  nowMs = Date.now(),
): boolean {
  if (typeof lastSeenMs !== 'number' || !Number.isFinite(lastSeenMs) || lastSeenMs <= 0) {
    return false;
  }
  const elapsed = nowMs - lastSeenMs;
  return elapsed >= PRESENCE_RECONNECTING_MIN_MS && elapsed <= PRESENCE_RECONNECTING_MAX_MS;
}
