import type { DiceSkin, KitchenChefGender } from '../types/duoplay';
import type { KitchenMapId } from '../games/kitchen/kitchenMap';
import type { OneBodyMapId } from '../games/onebody/oneBodyMap';
import type { PoolCueId } from '../game/poolCues';
import type { ScoreboardStore } from '../game/scoreboard';
import { SCOREBOARD_GAMES } from '../game/scoreboard';

export type AuthProviderKind = 'google' | 'password' | 'anonymous';

export interface UserProfileStats {
  gamesPlayed: number;
  wins: number;
  totalPoints: number;
}

export interface UserUnlockedMaps {
  kitchen: KitchenMapId[];
  onebody: OneBodyMapId[];
}

export interface UserKitchenProgression {
  completedMaps: KitchenMapId[];
  bestStars: Partial<Record<KitchenMapId, number>>;
}

export interface UserCloudProfile {
  uid: string;
  displayName: string;
  email: string | null;
  photoURL: string | null;
  provider: AuthProviderKind;
  avatar: DiceSkin;
  chefGender: KitchenChefGender;
  coins: number;
  unlockedMaps: UserUnlockedMaps;
  kitchenProgression: UserKitchenProgression;
  unlockedCues: PoolCueId[];
  selectedCue: PoolCueId;
  stats: UserProfileStats;
  createdAt: number;
  updatedAt: number;
}

export interface LocalProfileSnapshot {
  displayName: string;
  avatar: DiceSkin;
  chefGender: KitchenChefGender;
  coins: number;
  kitchenProgression: UserKitchenProgression;
  onebodyCompletedMaps: OneBodyMapId[];
  unlockedCues: PoolCueId[];
  selectedCue: PoolCueId;
  stats: UserProfileStats;
}

export type AuthErrorI18nKey =
  | 'authErrInvalidCredential'
  | 'authErrEmailInUse'
  | 'authErrWeakPassword'
  | 'authErrInvalidEmail'
  | 'authErrPopupClosed'
  | 'authErrPopupBlocked'
  | 'authErrProviderDisabled'
  | 'authErrNetwork'
  | 'authErrTooManyRequests'
  | 'authErrUnauthorizedDomain'
  | 'authErrGeneric';

export const PENDING_AUTH_INVITE_KEY = 'titrit_pending_auth_invite_v1';
export const LOCAL_PROFILE_STATS_KEY = 'titrit_profile_stats_v1';
export const CLOUD_PROFILE_SYNC_EVENT = 'titrit-cloud-profile-synced';

const VALID_KITCHEN_MAPS: readonly KitchenMapId[] = [
  'riad_kitchen',
  'jemaa_night',
  'royal_wedding',
];

const VALID_ONEBODY_MAPS: readonly OneBodyMapId[] = [
  'museum',
  'bank',
  'lab',
  'penthouse',
  'riad',
];

const VALID_POOL_CUES: readonly PoolCueId[] = [
  'classic_mahogany',
  'royal_riad',
  'pro_carbon',
  'imperial_sapphire',
  'marrakech_emerald',
];

const VALID_DICE_SKINS: readonly DiceSkin[] = ['simple', 'girly', 'golden'];

export const DEFAULT_UNLOCKED_CUES: readonly PoolCueId[] = [...VALID_POOL_CUES];

export function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

export function sanitizeDisplayName(raw: unknown, fallback = 'Joueur'): string {
  const cleaned = typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ') : '';
  if (!cleaned) return fallback.slice(0, 32);
  return cleaned.slice(0, 32);
}

export function sanitizeEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 254) return null;
  return trimmed;
}

export function sanitizePhotoUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1024 || !trimmed.startsWith('https://')) {
    return null;
  }
  return trimmed;
}

export function sanitizeDiceSkin(raw: unknown): DiceSkin {
  if (typeof raw === 'string' && (VALID_DICE_SKINS as readonly string[]).includes(raw)) {
    return raw as DiceSkin;
  }
  return 'simple';
}

export function sanitizeChefGender(raw: unknown): KitchenChefGender {
  return raw === 'girl' ? 'girl' : 'boy';
}

export function sanitizeCoins(raw: unknown, fallback = 1000): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return Math.max(0, Math.min(10_000_000, Math.round(fallback)));
  }
  return Math.max(0, Math.min(10_000_000, Math.round(raw)));
}

export function sanitizePoolCueId(raw: unknown): PoolCueId {
  if (typeof raw === 'string' && (VALID_POOL_CUES as readonly string[]).includes(raw)) {
    return raw as PoolCueId;
  }
  return 'classic_mahogany';
}

export function sanitizeKitchenMaps(raw: unknown): KitchenMapId[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<KitchenMapId>();
  for (const item of raw) {
    if (typeof item === 'string' && (VALID_KITCHEN_MAPS as readonly string[]).includes(item)) {
      seen.add(item as KitchenMapId);
    }
  }
  return VALID_KITCHEN_MAPS.filter((id) => seen.has(id));
}

export function sanitizeOneBodyMaps(raw: unknown): OneBodyMapId[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<OneBodyMapId>();
  for (const item of raw) {
    if (typeof item === 'string' && (VALID_ONEBODY_MAPS as readonly string[]).includes(item)) {
      seen.add(item as OneBodyMapId);
    }
  }
  return VALID_ONEBODY_MAPS.filter((id) => seen.has(id));
}

export function sanitizeCueList(raw: unknown): PoolCueId[] {
  if (!Array.isArray(raw)) return [...DEFAULT_UNLOCKED_CUES];
  const seen = new Set<PoolCueId>();
  for (const item of raw) {
    if (typeof item === 'string' && (VALID_POOL_CUES as readonly string[]).includes(item)) {
      seen.add(item as PoolCueId);
    }
  }
  if (seen.size === 0) return [...DEFAULT_UNLOCKED_CUES];
  return VALID_POOL_CUES.filter((id) => seen.has(id));
}

export function sanitizeKitchenProgression(raw: unknown): UserKitchenProgression {
  const completedSet = new Set<KitchenMapId>();
  const bestStars: Partial<Record<KitchenMapId, number>> = {};
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    for (const id of sanitizeKitchenMaps(obj.completedMaps)) {
      completedSet.add(id);
    }
    if (obj.bestStars && typeof obj.bestStars === 'object') {
      const starsMap = obj.bestStars as Record<string, unknown>;
      for (const id of VALID_KITCHEN_MAPS) {
        const val = starsMap[id];
        if (typeof val === 'number' && Number.isFinite(val)) {
          const clamped = Math.max(0, Math.min(3, Math.trunc(val)));
          if (clamped >= 1) {
            bestStars[id] = clamped;
            completedSet.add(id);
          }
        }
      }
    }
    for (const id of completedSet) {
      if (!bestStars[id] || (bestStars[id] ?? 0) < 1) {
        bestStars[id] = 1;
      }
    }
  }
  return {
    completedMaps: VALID_KITCHEN_MAPS.filter((id) => completedSet.has(id)),
    bestStars,
  };
}

export function sanitizeProfileStats(raw: unknown): UserProfileStats {
  if (!raw || typeof raw !== 'object') {
    return { gamesPlayed: 0, wins: 0, totalPoints: 0 };
  }
  const obj = raw as Record<string, unknown>;
  const wins =
    typeof obj.wins === 'number' && Number.isFinite(obj.wins)
      ? Math.max(0, Math.min(1_000_000, Math.round(obj.wins)))
      : 0;
  const rawPlayed =
    typeof obj.gamesPlayed === 'number' && Number.isFinite(obj.gamesPlayed)
      ? Math.max(0, Math.min(1_000_000, Math.round(obj.gamesPlayed)))
      : 0;
  const gamesPlayed = Math.max(wins, rawPlayed);
  const totalPoints =
    typeof obj.totalPoints === 'number' && Number.isFinite(obj.totalPoints)
      ? Math.max(0, Math.min(10_000_000, Math.round(obj.totalPoints)))
      : 0;
  return { gamesPlayed, wins, totalPoints };
}

export function mergeKitchenProgressions(
  cloud: UserKitchenProgression | null | undefined,
  local: UserKitchenProgression | null | undefined,
): UserKitchenProgression {
  const c = sanitizeKitchenProgression(cloud);
  const l = sanitizeKitchenProgression(local);
  const completedSet = new Set<KitchenMapId>([...c.completedMaps, ...l.completedMaps]);
  const bestStars: Partial<Record<KitchenMapId, number>> = {};
  for (const id of VALID_KITCHEN_MAPS) {
    const merged = Math.max(c.bestStars[id] ?? 0, l.bestStars[id] ?? 0);
    if (merged >= 1) {
      bestStars[id] = merged;
      completedSet.add(id);
    }
  }
  for (const id of completedSet) {
    if (!bestStars[id]) bestStars[id] = 1;
  }
  return {
    completedMaps: VALID_KITCHEN_MAPS.filter((id) => completedSet.has(id)),
    bestStars,
  };
}

export function mergeProfileStats(
  cloud: UserProfileStats | null | undefined,
  local: UserProfileStats | null | undefined,
): UserProfileStats {
  const c = sanitizeProfileStats(cloud);
  const l = sanitizeProfileStats(local);
  const wins = Math.max(c.wins, l.wins);
  const gamesPlayed = Math.max(wins, c.gamesPlayed, l.gamesPlayed);
  const totalPoints = Math.max(c.totalPoints, l.totalPoints);
  return { gamesPlayed, wins, totalPoints };
}

/**
 * Non-destructive cloud + local profile merge:
 * - Coins: Math.max(cloud, local) so a user never loses earned or refilled coins.
 * - Maps & Cues: union of unlocked/completed sets + max stars per Kitchen map.
 * - Stats: Math.max across gamesPlayed, wins, and totalPoints.
 * - Display name: preserves cloud/auth name if present, otherwise local name, otherwise fallback.
 */
export function mergeCloudAndLocalProfile(params: {
  uid: string;
  authDisplayName?: string | null;
  authEmail?: string | null;
  authPhotoURL?: string | null;
  provider: AuthProviderKind;
  cloud: Partial<UserCloudProfile> | null | undefined;
  local: LocalProfileSnapshot;
  nowMs?: number;
}): UserCloudProfile {
  const now = typeof params.nowMs === 'number' && Number.isFinite(params.nowMs)
    ? Math.max(0, Math.round(params.nowMs))
    : Date.now();
  const cloud = params.cloud ?? null;

  const cloudCoins = cloud && typeof cloud.coins === 'number' ? sanitizeCoins(cloud.coins, 0) : 0;
  const localCoins = sanitizeCoins(params.local.coins, 1000);
  const coins = Math.max(cloudCoins, localCoins);

  const cloudKitchenProg = sanitizeKitchenProgression(cloud?.kitchenProgression);
  const mergedKitchenProg = mergeKitchenProgressions(cloudKitchenProg, params.local.kitchenProgression);

  const mergedKitchenMaps = sanitizeKitchenMaps([
    ...(cloud?.unlockedMaps?.kitchen ?? []),
    ...mergedKitchenProg.completedMaps,
  ]);

  const mergedOneBodyMaps = sanitizeOneBodyMaps([
    ...(cloud?.unlockedMaps?.onebody ?? []),
    ...params.local.onebodyCompletedMaps,
  ]);

  const mergedCues = sanitizeCueList([
    ...(cloud?.unlockedCues ?? []),
    ...params.local.unlockedCues,
  ]);

  const selectedCue = cloud?.selectedCue
    ? sanitizePoolCueId(cloud.selectedCue)
    : sanitizePoolCueId(params.local.selectedCue);

  const stats = mergeProfileStats(cloud?.stats, params.local.stats);

  const candidateName =
    (typeof cloud?.displayName === 'string' && cloud.displayName.trim()) ||
    (typeof params.authDisplayName === 'string' && params.authDisplayName.trim()) ||
    (typeof params.local.displayName === 'string' && params.local.displayName.trim()) ||
    'Joueur';

  const avatar = cloud?.avatar
    ? sanitizeDiceSkin(cloud.avatar)
    : sanitizeDiceSkin(params.local.avatar);

  const chefGender = cloud?.chefGender
    ? sanitizeChefGender(cloud.chefGender)
    : sanitizeChefGender(params.local.chefGender);

  const createdAt =
    cloud && typeof cloud.createdAt === 'number' && Number.isFinite(cloud.createdAt) && cloud.createdAt > 0
      ? Math.round(cloud.createdAt)
      : now;

  return stripUndefinedDeep<UserCloudProfile>({
    uid: params.uid,
    displayName: sanitizeDisplayName(candidateName),
    email: sanitizeEmail(params.authEmail ?? cloud?.email ?? null),
    photoURL: sanitizePhotoUrl(params.authPhotoURL ?? cloud?.photoURL ?? null),
    provider: params.provider,
    avatar,
    chefGender,
    coins,
    unlockedMaps: {
      kitchen: mergedKitchenMaps,
      onebody: mergedOneBodyMaps,
    },
    kitchenProgression: mergedKitchenProg,
    unlockedCues: mergedCues,
    selectedCue,
    stats,
    createdAt,
    updatedAt: now,
  });
}

export function extractFirebaseAuthErrorCode(error: unknown): string {
  if (typeof error === 'string') return error;
  if (error && typeof error === 'object' && 'code' in error) {
    return String((error as { code?: unknown }).code ?? '');
  }
  return '';
}

export function shouldFallbackToRedirectAuth(error: unknown): boolean {
  const code = extractFirebaseAuthErrorCode(error);
  return (
    code === 'auth/popup-blocked' ||
    code === 'auth/operation-not-supported-in-this-environment'
  );
}

export function mapFirebaseAuthErrorToKey(error: unknown): AuthErrorI18nKey {
  const code = extractFirebaseAuthErrorCode(error);
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-login-credentials':
      return 'authErrInvalidCredential';
    case 'auth/email-already-in-use':
    case 'auth/credential-already-in-use':
    case 'auth/account-exists-with-different-credential':
      return 'authErrEmailInUse';
    case 'auth/weak-password':
      return 'authErrWeakPassword';
    case 'auth/invalid-email':
      return 'authErrInvalidEmail';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'authErrPopupClosed';
    case 'auth/popup-blocked':
      return 'authErrPopupBlocked';
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
      return 'authErrProviderDisabled';
    case 'auth/network-request-failed':
      return 'authErrNetwork';
    case 'auth/too-many-requests':
      return 'authErrTooManyRequests';
    case 'auth/unauthorized-domain':
      return 'authErrUnauthorizedDomain';
    default:
      return 'authErrGeneric';
  }
}

export function extractStatsFromScoreboard(
  store: ScoreboardStore,
  preferredPlayerId?: string | null,
): UserProfileStats {
  const candidate =
    (preferredPlayerId && store.players[preferredPlayerId]) ||
    store.players['seat-0'] ||
    Object.values(store.players)[0];
  if (!candidate) {
    return { gamesPlayed: 0, wins: 0, totalPoints: 0 };
  }
  let gamesPlayed = 0;
  let wins = 0;
  let totalPoints = 0;
  for (const gk of SCOREBOARD_GAMES) {
    const entry = candidate.games[gk];
    if (!entry) continue;
    gamesPlayed += entry.played;
    wins += entry.wins;
    totalPoints += entry.points;
  }
  return sanitizeProfileStats({ gamesPlayed, wins, totalPoints });
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function savePendingInviteRoomCode(
  code: string,
  storage?: StorageLike | null,
): void {
  const normalized = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
  if (normalized.length !== 4) return;
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.sessionStorage
        : null;
  if (!target) return;
  try {
    target.setItem(PENDING_AUTH_INVITE_KEY, normalized);
  } catch {
    // Ignore storage errors
  }
}

export function consumePendingInviteRoomCode(storage?: StorageLike | null): string {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.sessionStorage
        : null;
  if (!target) return '';
  try {
    const raw = target.getItem(PENDING_AUTH_INVITE_KEY) ?? '';
    if (raw) {
      target.removeItem(PENDING_AUTH_INVITE_KEY);
    }
    const normalized = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    return normalized.length === 4 ? normalized : '';
  } catch {
    return '';
  }
}

export function loadPersistedProfileStats(): UserProfileStats {
  if (typeof window === 'undefined') return { gamesPlayed: 0, wins: 0, totalPoints: 0 };
  try {
    const raw = window.localStorage.getItem(LOCAL_PROFILE_STATS_KEY);
    if (!raw) return { gamesPlayed: 0, wins: 0, totalPoints: 0 };
    return sanitizeProfileStats(JSON.parse(raw));
  } catch {
    return { gamesPlayed: 0, wins: 0, totalPoints: 0 };
  }
}

export function savePersistedProfileStats(stats: UserProfileStats): UserProfileStats {
  const clean = sanitizeProfileStats(stats);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LOCAL_PROFILE_STATS_KEY, JSON.stringify(clean));
    } catch {
      // Ignore storage errors
    }
  }
  return clean;
}
