import type { RoomPlayerSlot, RoomSeatIndex } from '../types/duoplay';

/**
 * Pure, decoupled platform stability & multiplayer coordination helpers:
 * 1. Forgiving presence classification (`> 20s` = offline for mobile 4G/5G resilience, NEVER kicks players)
 * 2. Strict "All Players Ready" Salon gate (with Solo / 1-human+AI bypass)
 * 3. 8-Ball Pool mutual-agreement Precision Aiming Arrow (`2/2` required online)
 * 4. Dynamic Host Failover & Original Admin automatic restoration
 * 5. Idempotent single-writer cumulative session score awarding
 */

export const PLAYER_OFFLINE_THRESHOLD_MS = 20_000;
export const MAX_SCORED_MATCH_IDS = 50;

export type RawPresenceValue =
  | number
  | { online?: boolean; lastSeen?: number }
  | null
  | undefined;

export function getCanonicalPlayerKey(slot: Pick<RoomPlayerSlot, 'seat' | 'playerId'>): string {
  const cleaned =
    typeof slot.playerId === 'string'
      ? slot.playerId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48)
      : '';
  return cleaned || `seat_${slot.seat}`;
}

export function extractPresenceTimestamp(value: RawPresenceValue): number {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return value;
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    if (value.online === false) return 0;
    if (typeof value.lastSeen === 'number' && Number.isFinite(value.lastSeen) && value.lastSeen > 0) {
      return value.lastSeen;
    }
  }
  return 0;
}

export function resolveSlotLastSeen(
  slot: Pick<RoomPlayerSlot, 'seat' | 'playerId' | 'lastSeen'>,
  presence: Record<string, RawPresenceValue> | undefined,
): number {
  const key = getCanonicalPlayerKey(slot);
  const fromKey = presence ? extractPresenceTimestamp(presence[key]) : 0;
  const fromSeat = presence ? extractPresenceTimestamp(presence[`seat_${slot.seat}`]) : 0;
  const fromSlot =
    typeof slot.lastSeen === 'number' && Number.isFinite(slot.lastSeen) && slot.lastSeen > 0
      ? slot.lastSeen
      : 0;
  return Math.max(fromKey, fromSeat, fromSlot);
}

/**
 * Returns true if a seated human player has sent a heartbeat within `offlineThresholdMs`.
 * If no timestamp has ever been recorded yet (legacy room or brand-new join), defaults to online.
 */
export function isPlayerOnline(
  slot: Pick<RoomPlayerSlot, 'seat' | 'playerId' | 'lastSeen' | 'isAi'>,
  presence: Record<string, RawPresenceValue> | undefined,
  nowMs: number,
  offlineThresholdMs = PLAYER_OFFLINE_THRESHOLD_MS,
): boolean {
  if (slot.isAi) return true;
  const key = getCanonicalPlayerKey(slot);
  const rawEntry = presence?.[key] ?? presence?.[`seat_${slot.seat}`];
  if (rawEntry && typeof rawEntry === 'object' && !Array.isArray(rawEntry) && rawEntry.online === false) {
    return false;
  }
  const lastSeen = resolveSlotLastSeen(slot, presence);
  if (lastSeen <= 0) return true;
  return nowMs - lastSeen <= offlineThresholdMs;
}

export interface LobbyReadinessResult {
  requiresReadyGate: boolean;
  allReady: boolean;
  readyCount: number;
  totalOnlineHumans: number;
  pendingPlayerIds: string[];
  readyByPlayerId: Record<string, boolean>;
}

/**
 * Evaluates the strict "All Players Ready" launch gate:
 * - Solo / 1 human + AI (or <= 1 online human): `requiresReadyGate = false`, `allReady = true`.
 * - >= 2 online humans: EVERY seated online human player must be Ready before Host can start.
 *   The active Host counts as Ready automatically once initiating (or if toggled true), while
 *   every seated online non-host human player MUST explicitly click Ready (`readyMap[pid] === true`).
 */
export function computeLobbyReadiness(params: {
  players: readonly RoomPlayerSlot[];
  readyMap: Record<string, boolean> | undefined;
  presence: Record<string, RawPresenceValue> | undefined;
  activeHostId: string | null;
  nowMs: number;
  isSoloOrAi: boolean;
  offlineThresholdMs?: number;
}): LobbyReadinessResult {
  const {
    players,
    readyMap = {},
    presence,
    activeHostId,
    nowMs,
    isSoloOrAi,
    offlineThresholdMs = PLAYER_OFFLINE_THRESHOLD_MS,
  } = params;

  if (isSoloOrAi) {
    return {
      requiresReadyGate: false,
      allReady: true,
      readyCount: 1,
      totalOnlineHumans: 1,
      pendingPlayerIds: [],
      readyByPlayerId: {},
    };
  }

  const humans = players.filter((p) => !p.isAi).sort((a, b) => a.seat - b.seat);
  const onlineHumans = humans.filter((p) =>
    isPlayerOnline(p, presence, nowMs, offlineThresholdMs),
  );

  const readyByPlayerId: Record<string, boolean> = {};
  const effectiveHostKey =
    (activeHostId && activeHostId.trim()) ||
    (humans[0] ? getCanonicalPlayerKey(humans[0]) : '');

  for (const p of humans) {
    const key = getCanonicalPlayerKey(p);
    const isThisHost = key === effectiveHostKey || (!activeHostId && p.isHost);
    readyByPlayerId[key] = isThisHost ? true : Boolean(readyMap[key] ?? readyMap[`seat_${p.seat}`]);
  }

  if (onlineHumans.length < 2) {
    return {
      requiresReadyGate: false,
      allReady: true,
      readyCount: onlineHumans.length,
      totalOnlineHumans: onlineHumans.length,
      pendingPlayerIds: [],
      readyByPlayerId,
    };
  }

  const pendingPlayerIds: string[] = [];
  let readyCount = 0;

  for (const p of onlineHumans) {
    const key = getCanonicalPlayerKey(p);
    if (readyByPlayerId[key]) {
      readyCount += 1;
    } else {
      pendingPlayerIds.push(key);
    }
  }

  return {
    requiresReadyGate: true,
    allReady: pendingPlayerIds.length === 0 && readyCount === onlineHumans.length,
    readyCount,
    totalOnlineHumans: onlineHumans.length,
    pendingPlayerIds,
    readyByPlayerId,
  };
}

export interface PoolAimAgreementResult {
  isTwoPlayerOnline: boolean;
  participantKeys: string[];
  yesVotes: number;
  requiredVotes: number;
  agreed: boolean;
  votesByKey: Record<string, boolean>;
}

/**
 * Resolves the 8-Ball Pool Mutual-Agreement Precision Aiming Arrow rule:
 * - Solo / 1P vs AI: Local player's toggle directly controls `agreed`.
 * - 2P+ Online: Inspects the 2 active pool seats (first 2 seated human players).
 *   `agreed === true` IF AND ONLY IF BOTH seated players voted ON (`2/2`).
 */
export function resolvePoolAimAgreement(params: {
  players: readonly RoomPlayerSlot[];
  poolAimVotes: Record<string, boolean> | undefined;
  localPlayerId: string;
  localFallbackVote: boolean;
  isSoloOrAi: boolean;
}): PoolAimAgreementResult {
  const { players, poolAimVotes = {}, localPlayerId, localFallbackVote, isSoloOrAi } = params;

  if (isSoloOrAi) {
    const key = localPlayerId || 'seat_0';
    const voted =
      typeof poolAimVotes[key] === 'boolean' ? poolAimVotes[key] : Boolean(localFallbackVote);
    return {
      isTwoPlayerOnline: false,
      participantKeys: [key],
      yesVotes: voted ? 1 : 0,
      requiredVotes: 1,
      agreed: voted,
      votesByKey: { [key]: voted },
    };
  }

  const humans = players.filter((p) => !p.isAi).sort((a, b) => a.seat - b.seat);
  if (humans.length < 2) {
    const key = humans[0] ? getCanonicalPlayerKey(humans[0]) : localPlayerId || 'seat_0';
    const voted =
      typeof poolAimVotes[key] === 'boolean' ? poolAimVotes[key] : Boolean(localFallbackVote);
    return {
      isTwoPlayerOnline: false,
      participantKeys: [key],
      yesVotes: voted ? 1 : 0,
      requiredVotes: 1,
      agreed: voted,
      votesByKey: { [key]: voted },
    };
  }

  const activeTwo = humans.slice(0, 2);
  const participantKeys = activeTwo.map((p) => getCanonicalPlayerKey(p));
  const votesByKey: Record<string, boolean> = {};
  let yesVotes = 0;

  for (let i = 0; i < activeTwo.length; i += 1) {
    const p = activeTwo[i];
    const key = participantKeys[i];
    const vote = Boolean(poolAimVotes[key] ?? poolAimVotes[`seat_${p.seat}`]);
    votesByKey[key] = vote;
    if (vote) yesVotes += 1;
  }

  return {
    isTwoPlayerOnline: true,
    participantKeys,
    yesVotes,
    requiredVotes: 2,
    agreed: yesVotes === 2,
    votesByKey,
  };
}

export type HostFailoverDecision =
  | { action: 'none' }
  | { action: 'promote'; targetHostId: string; targetName: string }
  | { action: 'restore'; targetHostId: string; targetName: string };

/**
 * Evaluates whether the local client should atomically promote themselves to acting `hostId`
 * (because the current `hostId` has been offline > 12s and local is the lowest-seat online human)
 * OR restore `hostId = originalHostId` (because the original creator came back online).
 * NEVER modifies `originalHostId`.
 */
export function evaluateHostFailover(params: {
  originalHostId: string | null;
  activeHostId: string | null;
  players: readonly RoomPlayerSlot[];
  presence: Record<string, RawPresenceValue> | undefined;
  localPlayerId: string;
  nowMs: number;
  offlineThresholdMs?: number;
}): HostFailoverDecision {
  const {
    originalHostId,
    activeHostId,
    players,
    presence,
    localPlayerId,
    nowMs,
    offlineThresholdMs = PLAYER_OFFLINE_THRESHOLD_MS,
  } = params;

  const cleanLocal = localPlayerId.trim();
  if (!cleanLocal) return { action: 'none' };

  const humans = players.filter((p) => !p.isAi).sort((a, b) => a.seat - b.seat);
  if (humans.length === 0) return { action: 'none' };

  const effectiveOriginal =
    (originalHostId && originalHostId.trim()) || getCanonicalPlayerKey(humans[0]);
  const effectiveActive = (activeHostId && activeHostId.trim()) || effectiveOriginal;

  // 1. Automatic Original Admin Restoration:
  // If we ARE the original creator and someone else is currently acting as host, restore cleanly!
  if (cleanLocal === effectiveOriginal && effectiveActive !== effectiveOriginal) {
    const origSlot = humans.find((p) => getCanonicalPlayerKey(p) === effectiveOriginal);
    return {
      action: 'restore',
      targetHostId: effectiveOriginal,
      targetName: origSlot?.name || 'Admin',
    };
  }

  // 2. Dynamic Acting Host Failover:
  // If the current active host is offline > 12s, the lowest-seat ONLINE human promotes themselves.
  const activeHostSlot = humans.find((p) => getCanonicalPlayerKey(p) === effectiveActive);
  const activeHostOnline = activeHostSlot
    ? isPlayerOnline(activeHostSlot, presence, nowMs, offlineThresholdMs)
    : false;

  if (activeHostOnline) {
    return { action: 'none' };
  }

  const onlineCandidates = humans.filter((p) =>
    isPlayerOnline(p, presence, nowMs, offlineThresholdMs),
  );
  if (onlineCandidates.length === 0) {
    return { action: 'none' };
  }

  const lowestOnline = onlineCandidates[0];
  const lowestKey = getCanonicalPlayerKey(lowestOnline);

  if (lowestKey === cleanLocal && lowestKey !== effectiveActive) {
    return {
      action: 'promote',
      targetHostId: lowestKey,
      targetName: lowestOnline.name || `Player ${lowestOnline.seat + 1}`,
    };
  }

  return { action: 'none' };
}

export interface AtomicSessionScoreResult {
  applied: boolean;
  sessionScores: Record<string, number>;
  scoredMatchIds: string[];
}

/**
 * Pure idempotent cumulative session score accumulator for Firestore `runTransaction`.
 * Strictly guarded by `!scoredMatchIds.includes(matchId)` so a match can NEVER be double-scored
 * across reconnects, host failovers, or retries.
 */
export function applyAtomicSessionScoreAward(params: {
  sessionScores: Record<string, number> | undefined;
  scoredMatchIds: readonly string[] | undefined;
  matchId: string;
  deltasByPlayerId: Record<string, number>;
}): AtomicSessionScoreResult {
  const { sessionScores = {}, scoredMatchIds = [], matchId, deltasByPlayerId } = params;
  const cleanMatchId = matchId.trim();
  const baseScores: Record<string, number> = {};
  for (const [k, v] of Object.entries(sessionScores)) {
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      baseScores[k] = Math.trunc(v);
    }
  }
  const cleanIds = scoredMatchIds.filter(
    (id): id is string => typeof id === 'string' && id.trim().length > 0,
  );

  if (!cleanMatchId || cleanIds.includes(cleanMatchId)) {
    return {
      applied: false,
      sessionScores: baseScores,
      scoredMatchIds: cleanIds.slice(-MAX_SCORED_MATCH_IDS),
    };
  }

  const nextScores: Record<string, number> = { ...baseScores };
  for (const [pid, delta] of Object.entries(deltasByPlayerId)) {
    const cleanPid = pid.trim();
    if (!cleanPid || typeof delta !== 'number' || !Number.isFinite(delta)) continue;
    const safeDelta = Math.max(0, Math.trunc(delta));
    nextScores[cleanPid] = (nextScores[cleanPid] ?? 0) + safeDelta;
  }

  const nextScoredIds = [...cleanIds, cleanMatchId].slice(-MAX_SCORED_MATCH_IDS);
  return {
    applied: true,
    sessionScores: nextScores,
    scoredMatchIds: nextScoredIds,
  };
}

/**
 * Returns true if the current turn belongs to a human player who is confirmed offline (> 12s)
 * in a multiplayer room, enabling the acting Host to auto-pass / play a safe legal fallback move
 * so online players are never frozen waiting on a disconnected teammate.
 */
export function isTurnPlayerOffline(params: {
  turnSeat: RoomSeatIndex;
  players: readonly RoomPlayerSlot[];
  presence: Record<string, RawPresenceValue> | undefined;
  nowMs: number;
  isSoloOrAi: boolean;
  offlineThresholdMs?: number;
}): boolean {
  const {
    turnSeat,
    players,
    presence,
    nowMs,
    isSoloOrAi,
    offlineThresholdMs = PLAYER_OFFLINE_THRESHOLD_MS,
  } = params;
  if (isSoloOrAi) return false;
  const slot = players.find((p) => p.seat === turnSeat);
  if (!slot || slot.isAi) return false;
  return !isPlayerOnline(slot, presence, nowMs, offlineThresholdMs);
}
