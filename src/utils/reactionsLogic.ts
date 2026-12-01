import type {
  RoomReactionEvent,
  RoomReactionKind,
  SoundboardItemId,
  ThrowableItemId,
  TrailReactionEmoji,
} from '../types/duoplay';

export const THROWABLE_ITEMS: readonly ThrowableItemId[] = [
  'rose',
  'confetti',
  'pillow',
  'crown',
  'tomato',
];

export const TRAIL_REACTION_EMOJIS: readonly TrailReactionEmoji[] = [
  '😂',
  '🔥',
  '❤️',
  '😭',
  '😈',
  '👏',
];

export const SOUNDBOARD_ITEMS: readonly SoundboardItemId[] = [
  'drumroll',
  'sad_trombone',
  'applause',
  'cha_ching',
  'evil_laugh',
];

export const SOUNDBOARD_EMOJI_MAP: Record<SoundboardItemId, string> = {
  drumroll: '🥁',
  sad_trombone: '🎺',
  applause: '👏',
  cha_ching: '💰',
  evil_laugh: '😈',
};

export const REACTION_FRESH_WINDOW_MS = 4000;
export const REACTION_COOLDOWN_MS = 1500;

export function isValidThrowableId(item: string): item is ThrowableItemId {
  return (THROWABLE_ITEMS as readonly string[]).includes(item);
}

export function isValidTrailEmoji(item: string): item is TrailReactionEmoji {
  return (TRAIL_REACTION_EMOJIS as readonly string[]).includes(item);
}

export function isValidSoundboardId(item: string): item is SoundboardItemId {
  return (SOUNDBOARD_ITEMS as readonly string[]).includes(item);
}

export function isValidReactionItemForKind(kind: RoomReactionKind, item: string): boolean {
  if (kind === 'throw') return isValidThrowableId(item);
  if (kind === 'trail') return isValidTrailEmoji(item);
  if (kind === 'sfx') return isValidSoundboardId(item);
  return false;
}

/**
 * Ignores stale reactions older than 4000ms on mount/refresh so old animations never replay.
 */
export function isFreshReaction(
  timestamp: number,
  nowMs: number = Date.now(),
  maxAgeMs: number = REACTION_FRESH_WINDOW_MS,
): boolean {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return false;
  const age = nowMs - timestamp;
  // Allow slight client clock skew up to 30s ahead, reject anything older than maxAgeMs
  return age <= maxAgeMs && age >= -30_000;
}

/**
 * Client-side spam guard enforcing a 1.5s cooldown between sent reactions.
 */
export function getCooldownRemainingMs(
  lastSentAtMs: number,
  nowMs: number = Date.now(),
  cooldownMs: number = REACTION_COOLDOWN_MS,
): number {
  if (lastSentAtMs <= 0) return 0;
  const elapsed = nowMs - lastSentAtMs;
  if (elapsed < 0 || elapsed >= cooldownMs) return 0;
  return cooldownMs - elapsed;
}

export function canSendReactionNow(
  lastSentAtMs: number,
  nowMs: number = Date.now(),
  cooldownMs: number = REACTION_COOLDOWN_MS,
): boolean {
  return getCooldownRemainingMs(lastSentAtMs, nowMs, cooldownMs) === 0;
}

/**
 * Safely parses and validates a `latestReaction` object coming from Firestore.
 */
export function parseLatestReaction(raw: unknown): RoomReactionEvent | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' ? obj.id.trim() : '';
  const kind = obj.kind;
  const item = typeof obj.item === 'string' ? obj.item : '';
  const fromPlayerId = typeof obj.fromPlayerId === 'string' ? obj.fromPlayerId.trim() : '';
  const targetPlayerId =
    typeof obj.targetPlayerId === 'string' && obj.targetPlayerId.trim().length > 0
      ? obj.targetPlayerId.trim()
      : undefined;
  const timestamp = typeof obj.timestamp === 'number' ? obj.timestamp : NaN;

  if (!id || id.length > 64) return null;
  if (kind !== 'throw' && kind !== 'trail' && kind !== 'sfx') return null;
  if (!isValidReactionItemForKind(kind, item)) return null;
  if (!fromPlayerId || fromPlayerId.length > 24) return null;
  if (!Number.isFinite(timestamp) || timestamp <= 0) return null;
  if (kind === 'throw' && !targetPlayerId) return null;

  return {
    id,
    kind,
    item,
    fromPlayerId,
    ...(targetPlayerId ? { targetPlayerId } : {}),
    timestamp,
  };
}

/**
 * Extracts a seat index (0..3) from a player ID string like "seat-1" or "1".
 */
export function parseSeatFromPlayerId(playerId: string | undefined): number | null {
  if (!playerId) return null;
  const match = playerId.match(/(\d)$/);
  if (!match) return null;
  const seat = Number(match[1]);
  return seat >= 0 && seat <= 3 ? seat : null;
}

/**
 * Builds a unique lightweight reaction event payload ready for Firestore `updateDoc`.
 */
export function createReactionEvent(params: {
  kind: RoomReactionKind;
  item: string;
  fromSeat: number;
  targetSeat?: number;
  nowMs?: number;
}): RoomReactionEvent {
  const now = params.nowMs ?? Date.now();
  const nonce = Math.random().toString(36).slice(2, 7);
  return {
    id: `rx-${now}-${nonce}`,
    kind: params.kind,
    item: params.item,
    fromPlayerId: `seat-${params.fromSeat}`,
    ...(params.targetSeat !== undefined ? { targetPlayerId: `seat-${params.targetSeat}` } : {}),
    timestamp: now,
  };
}
