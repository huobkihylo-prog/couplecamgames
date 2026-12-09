import type {
  RoomVoicePairs,
  RoomVoiceSignaling,
  VoiceConnectionStatus,
} from '../types/duoplay';

/**
 * Default public STUN servers (Google + Twilio) for direct P2P voice NAT traversal.
 * Dynamic Metered TURN credentials (`VITE_METERED_API_URL`) and optional static TURN
 * credentials (`VITE_TURN_URL` / `VITE_TURN_USERNAME` / `VITE_TURN_CREDENTIAL`)
 * are appended automatically by `resolveVoiceIceServers()` for restrictive 4G/5G/carrier NATs.
 */
export const ICE_SERVERS: readonly RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun3.l.google.com:19302' },
  { urls: 'stun:stun4.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:global.stun.twilio.com:3478' },
];

export const ICE_CANDIDATE_POOL_SIZE = 4;
export const METERED_FETCH_TIMEOUT_MS = 4000;
export const DISCONNECT_GRACE_MS = 3500;
export const PEER_HARD_RECREATE_MS = 7000;
export const ICE_RESTART_COOLDOWN_MS = 6000;
export const ICE_RESTART_BACKOFF_MS: readonly number[] = [2000, 4000, 8000, 8000];
export const ICE_RESTART_MAX_ATTEMPTS = 4;
export const AUDIO_MAX_BITRATE_BPS = 28000;
export const NO_AUDIO_PACKETS_GRACE_MS = 6000;

/**
 * High-quality voice microphone constraints tuned for zero-echo mobile & desktop voice chat.
 * Optionally targets a specific input `deviceId` using `{ ideal }` so disconnected headsets
 * gracefully fall back to the OS default mic instead of throwing OverconstrainedError.
 */
export function getMicAudioConstraints(selectedMicId?: string): MediaTrackConstraints {
  const cleanId = typeof selectedMicId === 'string' ? selectedMicId.trim() : '';
  return {
    channelCount: 1,
    sampleRate: { ideal: 48000 },
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
    ...(cleanId ? { deviceId: { ideal: cleanId } } : {}),
  };
}

export interface TurnEnvSource {
  VITE_METERED_API_URL?: string;
  VITE_TURN_URL?: string;
  VITE_TURN_USERNAME?: string;
  VITE_TURN_CREDENTIAL?: string;
  VITE_TURN_USER?: string;
  VITE_TURN_PASS?: string;
}

function readTurnEnv(envOverride?: TurnEnvSource): TurnEnvSource {
  return (
    envOverride ??
    ((import.meta as unknown as { env?: TurnEnvSource }).env ?? {})
  );
}

/**
 * Returns the synchronous RTCIceServer array combining `ICE_SERVERS` with an optional static TURN relay
 * configured via Vite environment variables (Cloudflare Pages / `.env`).
 */
export function buildVoiceIceServers(envOverride?: TurnEnvSource): RTCIceServer[] {
  const servers: RTCIceServer[] = ICE_SERVERS.map((server) => ({ ...server }));
  const env = readTurnEnv(envOverride);

  const turnUrl = typeof env.VITE_TURN_URL === 'string' ? env.VITE_TURN_URL.trim() : '';
  if (turnUrl) {
    const username =
      (typeof env.VITE_TURN_USERNAME === 'string' && env.VITE_TURN_USERNAME.trim()) ||
      (typeof env.VITE_TURN_USER === 'string' && env.VITE_TURN_USER.trim()) ||
      undefined;
    const credential =
      (typeof env.VITE_TURN_CREDENTIAL === 'string' && env.VITE_TURN_CREDENTIAL.trim()) ||
      (typeof env.VITE_TURN_PASS === 'string' && env.VITE_TURN_PASS.trim()) ||
      undefined;

    const turnEntry: RTCIceServer = { urls: turnUrl };
    if (username) turnEntry.username = username;
    if (credential) turnEntry.credential = credential;
    servers.push(turnEntry);
  }

  return servers;
}

/**
 * Validates and extracts `turn:` / `turns:` relay entries (including port 443)
 * returned by a Metered TURN credentials endpoint.
 */
export function parseMeteredTurnServers(payload: unknown): RTCIceServer[] {
  if (!Array.isArray(payload)) return [];
  const results: RTCIceServer[] = [];

  for (const raw of payload) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
    const item = raw as Record<string, unknown>;
    const rawUrls = item.urls;

    let validUrls: string[] = [];
    if (typeof rawUrls === 'string') {
      const trimmed = rawUrls.trim();
      if (/^turns?:/i.test(trimmed)) {
        validUrls = [trimmed];
      }
    } else if (Array.isArray(rawUrls)) {
      validUrls = rawUrls
        .filter((u): u is string => typeof u === 'string')
        .map((u) => u.trim())
        .filter((u) => /^turns?:/i.test(u));
    }

    if (validUrls.length === 0) continue;

    const entry: RTCIceServer = {
      urls: validUrls.length === 1 ? validUrls[0] : validUrls,
    };
    if (typeof item.username === 'string' && item.username.trim().length > 0) {
      entry.username = item.username.trim();
    }
    if (typeof item.credential === 'string' && item.credential.trim().length > 0) {
      entry.credential = item.credential.trim();
    }
    results.push(entry);
  }

  return results;
}

/**
 * Fetches dynamic TURN/TURNS credentials (including port 443 for 4G/5G carrier firewalls)
 * from `VITE_METERED_API_URL` with a strict 4000ms AbortController timeout.
 * Never throws: returns `[]` on timeout, network error, or invalid payload.
 */
export async function fetchMeteredTurnServers(
  apiUrl: string,
  timeoutMs = METERED_FETCH_TIMEOUT_MS,
  fetchFn: typeof fetch | undefined = typeof globalThis.fetch === 'function'
    ? globalThis.fetch.bind(globalThis)
    : undefined,
): Promise<RTCIceServer[]> {
  const cleanUrl = apiUrl.trim();
  if (!cleanUrl || !fetchFn) return [];

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer =
    controller && timeoutMs > 0
      ? setTimeout(() => {
          controller.abort();
        }, timeoutMs)
      : null;

  try {
    const response = await fetchFn(cleanUrl, {
      method: 'GET',
      signal: controller?.signal,
    });
    if (!response.ok) return [];
    const data: unknown = await response.json();
    return parseMeteredTurnServers(data);
  } catch {
    return [];
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}

/**
 * Resolves the complete RTCIceServer list before creating `RTCPeerConnection`:
 * - Always includes Google + Twilio STUN defaults and any static `VITE_TURN_*` fallback.
 * - When `VITE_METERED_API_URL` is configured, fetches dynamic TURN/TURNS credentials
 *   within a 4000ms timeout and appends all unique `turn:` / `turns:` entries.
 */
export async function resolveVoiceIceServers(
  envOverride?: TurnEnvSource,
  fetchFn?: typeof fetch,
): Promise<RTCIceServer[]> {
  const baseServers = buildVoiceIceServers(envOverride);
  const env = readTurnEnv(envOverride);
  const meteredUrl =
    typeof env.VITE_METERED_API_URL === 'string' ? env.VITE_METERED_API_URL.trim() : '';

  if (!meteredUrl) {
    return baseServers;
  }

  const dynamicTurnServers = await fetchMeteredTurnServers(
    meteredUrl,
    METERED_FETCH_TIMEOUT_MS,
    fetchFn,
  );
  if (dynamicTurnServers.length === 0) {
    return baseServers;
  }

  const seenKeys = new Set<string>(
    baseServers.map((s) => `${JSON.stringify(s.urls)}|${s.username ?? ''}`),
  );
  const merged: RTCIceServer[] = [...baseServers];
  for (const srv of dynamicTurnServers) {
    const key = `${JSON.stringify(srv.urls)}|${srv.username ?? ''}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      merged.push(srv);
    }
  }
  return merged;
}

/**
 * Munges the Opus `a=fmtp` line in an SDP offer/answer to enable:
 * - Forward Error Correction (`useinbandfec=1`) for 4G/5G packet loss resilience
 * - Discontinuous Transmission (`usedtx=1`) to save mobile bandwidth during silence
 *
 * Pure, idempotent, preserves CRLF/LF line endings, and leaves non-Opus SDPs untouched.
 */
export function tuneOpusSdp(sdp: string): string {
  if (!sdp || typeof sdp !== 'string') return sdp;

  const lineEnding = sdp.includes('\r\n') ? '\r\n' : '\n';
  const lines = sdp.split(/\r?\n/);

  // Locate Opus payload type (e.g. `a=rtpmap:111 opus/48000/2`)
  let opusPt: string | null = null;
  let opusRtpmapIdx = -1;
  for (let i = 0; i < lines.length; i += 1) {
    const match = /^a=rtpmap:(\d+)\s+opus\/48000/i.exec(lines[i]);
    if (match) {
      opusPt = match[1];
      opusRtpmapIdx = i;
      break;
    }
  }

  if (!opusPt || opusRtpmapIdx === -1) {
    return sdp;
  }

  const fmtpPrefix = `a=fmtp:${opusPt} `;
  let fmtpIdx = -1;
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].startsWith(fmtpPrefix)) {
      fmtpIdx = i;
      break;
    }
  }

  const ensureParam = (paramStr: string, key: string, value: string): string => {
    const regex = new RegExp(`(^|;\\s*)${key}=[^;\\s]+`, 'i');
    if (regex.test(paramStr)) {
      return paramStr.replace(regex, `$1${key}=${value}`);
    }
    const clean = paramStr.trim().replace(/;+$/, '');
    return clean.length > 0 ? `${clean};${key}=${value}` : `${key}=${value}`;
  };

  if (fmtpIdx !== -1) {
    let params = lines[fmtpIdx].slice(fmtpPrefix.length);
    params = ensureParam(params, 'useinbandfec', '1');
    params = ensureParam(params, 'usedtx', '1');
    lines[fmtpIdx] = `${fmtpPrefix}${params}`;
  } else {
    lines.splice(opusRtpmapIdx + 1, 0, `${fmtpPrefix}minptime=10;useinbandfec=1;usedtx=1`);
  }

  return lines.join(lineEnding);
}

interface ExtendedAudioEncoding extends RTCRtpEncodingParameters {
  networkPriority?: 'very-low' | 'low' | 'medium' | 'high';
}

/**
 * Caps outgoing audio sender `maxBitrate` to 28kbps (`28000` bps) and requests
 * `networkPriority: 'high'` where supported so voice remains crisp on congested 4G/5G links.
 * Safe no-op on browsers that restrict `setParameters`.
 */
export async function applyAudioSenderTuning(
  pc: RTCPeerConnection | null | undefined,
  maxBitrate = AUDIO_MAX_BITRATE_BPS,
): Promise<boolean> {
  if (!pc || typeof pc.getSenders !== 'function') return false;
  let tunedAny = false;

  for (const sender of pc.getSenders()) {
    if (!sender || sender.track?.kind !== 'audio') continue;
    if (typeof sender.getParameters !== 'function' || typeof sender.setParameters !== 'function') {
      continue;
    }
    try {
      const params = sender.getParameters();
      const encodings: ExtendedAudioEncoding[] =
        Array.isArray(params.encodings) && params.encodings.length > 0
          ? params.encodings.map((enc) => ({ ...enc }))
          : [{}];

      encodings[0] = {
        ...encodings[0],
        maxBitrate,
        networkPriority: 'high',
      };

      try {
        await sender.setParameters({ ...params, encodings });
        tunedAny = true;
      } catch {
        // Fallback without `networkPriority` on Safari/browsers that reject unknown encoding keys
        const fallbackEncodings: RTCRtpEncodingParameters[] = encodings.map((enc) => {
          const copy = { ...enc };
          delete copy.networkPriority;
          return copy;
        });
        await sender.setParameters({ ...params, encodings: fallbackEncodings });
        tunedAny = true;
      }
    } catch {
      // Ignore browser-specific setParameters errors
    }
  }

  return tunedAny;
}

/**
 * Generates a unique, Firestore-safe voice handshake session ID (`^[a-zA-Z0-9_-]+$`).
 */
export function generateVoiceSessionId(nowMs = Date.now(), randomSuffix?: string): string {
  const suffix =
    randomSuffix ??
    Math.random()
      .toString(36)
      .slice(2, 8)
      .replace(/[^a-zA-Z0-9]/g, 'x');
  return `v-${Math.floor(nowMs)}-${suffix || '0000'}`;
}

/**
 * Serializes an RTCIceCandidate into a compact JSON string bounded to <= 2048 chars
 * for safe storage inside `rooms/{code}.voice.hostCandidates` / `guestCandidates`.
 */
export function serializeVoiceCandidate(
  candidate: RTCIceCandidate | RTCIceCandidateInit | null | undefined,
): string | null {
  if (!candidate) return null;
  const raw =
    typeof (candidate as RTCIceCandidate).toJSON === 'function'
      ? (candidate as RTCIceCandidate).toJSON()
      : candidate;
  if (!raw || typeof raw.candidate !== 'string' || raw.candidate.length === 0) {
    return null;
  }
  const clean: RTCIceCandidateInit = {
    candidate: raw.candidate.slice(0, 1500),
    sdpMid: typeof raw.sdpMid === 'string' ? raw.sdpMid.slice(0, 64) : null,
    sdpMLineIndex:
      typeof raw.sdpMLineIndex === 'number' && Number.isInteger(raw.sdpMLineIndex)
        ? raw.sdpMLineIndex
        : null,
  };
  if (typeof raw.usernameFragment === 'string' && raw.usernameFragment.length > 0) {
    clean.usernameFragment = raw.usernameFragment.slice(0, 128);
  }
  const json = JSON.stringify(clean);
  return json.length <= 2048 ? json : null;
}

/**
 * Safely parses a JSON-stringified ICE candidate read from `rooms/{code}.voice`.
 */
export function parseVoiceCandidate(raw: unknown): RTCIceCandidateInit | null {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 2048) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.candidate !== 'string') {
      return null;
    }
    const init: RTCIceCandidateInit = {
      candidate: parsed.candidate,
    };
    if (typeof parsed.sdpMid === 'string') init.sdpMid = parsed.sdpMid;
    if (typeof parsed.sdpMLineIndex === 'number' && Number.isInteger(parsed.sdpMLineIndex)) {
      init.sdpMLineIndex = parsed.sdpMLineIndex;
    }
    if (typeof parsed.usernameFragment === 'string') {
      init.usernameFragment = parsed.usernameFragment;
    }
    return init;
  } catch {
    return null;
  }
}

/**
 * Normalizes and validates the `voice` field from a `rooms/{code}` Firestore snapshot.
 */
export function parseRoomVoiceField(raw: unknown): RoomVoiceSignaling | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const rec = raw as Record<string, unknown>;
  if (typeof rec.sessionId !== 'string' || rec.sessionId.trim().length === 0) {
    return null;
  }

  const restartNonce =
    typeof rec.restartNonce === 'number' &&
    Number.isInteger(rec.restartNonce) &&
    rec.restartNonce >= 0
      ? rec.restartNonce
      : 0;

  const rawOffer = rec.offer as Record<string, unknown> | null | undefined;
  const offer =
    rawOffer &&
    typeof rawOffer === 'object' &&
    rawOffer.type === 'offer' &&
    typeof rawOffer.sdp === 'string' &&
    rawOffer.sdp.length > 0
      ? { type: 'offer' as const, sdp: rawOffer.sdp }
      : null;

  const rawAnswer = rec.answer as Record<string, unknown> | null | undefined;
  const answer =
    rawAnswer &&
    typeof rawAnswer === 'object' &&
    rawAnswer.type === 'answer' &&
    typeof rawAnswer.sdp === 'string' &&
    rawAnswer.sdp.length > 0
      ? { type: 'answer' as const, sdp: rawAnswer.sdp }
      : null;

  const hostCandidates = Array.isArray(rec.hostCandidates)
    ? rec.hostCandidates.filter((c): c is string => typeof c === 'string')
    : [];
  const guestCandidates = Array.isArray(rec.guestCandidates)
    ? rec.guestCandidates.filter((c): c is string => typeof c === 'string')
    : [];

  return {
    sessionId: rec.sessionId,
    restartNonce,
    offer,
    answer,
    hostCandidates,
    guestCandidates,
  };
}

export interface InboundAudioStats {
  bytesReceived: number;
  packetsReceived: number;
  audioLevel: number;
  isRelay: boolean;
}

interface RawStatEntry {
  id?: string;
  type?: string;
  kind?: string;
  mediaType?: string;
  bytesReceived?: number;
  packetsReceived?: number;
  audioLevel?: number;
  selectedCandidatePairId?: string;
  state?: string;
  nominated?: boolean;
  selected?: boolean;
  localCandidateId?: string;
  remoteCandidateId?: string;
  candidateType?: string;
}

/**
 * Extracts inbound audio RTP metrics AND active TURN `relay` candidate pair detection
 * from `RTCPeerConnection.getStats()`.
 */
export function extractInboundAudioStats(
  report: Iterable<unknown> | Map<string, unknown> | null | undefined,
): InboundAudioStats {
  let bytesReceived = 0;
  let packetsReceived = 0;
  let audioLevel = 0;
  let isRelay = false;

  if (!report) {
    return { bytesReceived, packetsReceived, audioLevel, isRelay };
  }

  const values: Iterable<unknown> =
    typeof (report as Map<string, unknown>).values === 'function'
      ? (report as Map<string, unknown>).values()
      : report;

  const candidateTypes = new Map<string, string>();
  const candidatePairs: RawStatEntry[] = [];
  const selectedPairIds = new Set<string>();

  for (const item of values) {
    if (!item || typeof item !== 'object') continue;
    const stat = item as RawStatEntry;
    const mediaKind = stat.kind ?? stat.mediaType;

    if (stat.type === 'inbound-rtp' && mediaKind === 'audio') {
      if (typeof stat.bytesReceived === 'number' && Number.isFinite(stat.bytesReceived)) {
        bytesReceived += Math.max(0, stat.bytesReceived);
      }
      if (typeof stat.packetsReceived === 'number' && Number.isFinite(stat.packetsReceived)) {
        packetsReceived += Math.max(0, stat.packetsReceived);
      }
      if (typeof stat.audioLevel === 'number' && Number.isFinite(stat.audioLevel)) {
        audioLevel = Math.max(audioLevel, stat.audioLevel);
      }
    } else if (
      (stat.type === 'local-candidate' || stat.type === 'remote-candidate') &&
      typeof stat.id === 'string' &&
      typeof stat.candidateType === 'string'
    ) {
      candidateTypes.set(stat.id, stat.candidateType);
    } else if (stat.type === 'transport' && typeof stat.selectedCandidatePairId === 'string') {
      selectedPairIds.add(stat.selectedCandidatePairId);
    } else if (stat.type === 'candidate-pair') {
      candidatePairs.push(stat);
    }
  }

  // Determine whether the active succeeded/selected candidate pair uses a TURN relay
  const activePair =
    candidatePairs.find((p) => typeof p.id === 'string' && selectedPairIds.has(p.id)) ??
    candidatePairs.find((p) => p.state === 'succeeded' && (p.nominated || p.selected)) ??
    candidatePairs.find((p) => p.state === 'succeeded');

  if (activePair) {
    const localType = activePair.localCandidateId
      ? candidateTypes.get(activePair.localCandidateId)
      : undefined;
    const remoteType = activePair.remoteCandidateId
      ? candidateTypes.get(activePair.remoteCandidateId)
      : undefined;
    if (localType === 'relay' || remoteType === 'relay') {
      isRelay = true;
    }
  }

  return { bytesReceived, packetsReceived, audioLevel, isRelay };
}

/**
 * Rate-limiter for automatic silent ICE restarts with exponential backoff:
 * - Default backoff schedule: `2s`, `4s`, `8s` (up to `maxAttempts = 4` automatic attempts)
 * - Resets cleanly whenever ICE reconnects (`connected` / `completed`) or user taps Refresh Audio / Retry
 */
export class IceRestartLimiter {
  private attempts = 0;
  private lastAttemptMs: number | null = null;

  public constructor(
    private readonly backoffScheduleMs: readonly number[] | number = ICE_RESTART_BACKOFF_MS,
    private readonly maxAttempts = ICE_RESTART_MAX_ATTEMPTS,
  ) {}

  public getAttempts(): number {
    return this.attempts;
  }

  public isExhausted(): boolean {
    return this.attempts >= this.maxAttempts;
  }

  public getCurrentBackoffMs(): number {
    if (typeof this.backoffScheduleMs === 'number') {
      return Math.max(0, this.backoffScheduleMs);
    }
    if (this.backoffScheduleMs.length === 0) return ICE_RESTART_COOLDOWN_MS;
    const idx = Math.max(0, Math.min(this.attempts - 1, this.backoffScheduleMs.length - 1));
    return this.backoffScheduleMs[idx];
  }

  public msUntilNextAllowed(nowMs = Date.now()): number {
    if (this.isExhausted()) return Number.POSITIVE_INFINITY;
    if (this.lastAttemptMs === null) return 0;
    const wait = this.getCurrentBackoffMs();
    return Math.max(0, wait - (nowMs - this.lastAttemptMs));
  }

  public canAttempt(nowMs = Date.now()): boolean {
    return !this.isExhausted() && this.msUntilNextAllowed(nowMs) === 0;
  }

  public recordAttempt(nowMs = Date.now()): number {
    this.attempts += 1;
    this.lastAttemptMs = nowMs;
    return this.attempts;
  }

  public reset(): void {
    this.attempts = 0;
    this.lastAttemptMs = null;
  }
}

export interface VoiceStatusInput {
  inDuoRoom: boolean;
  bothPlayersPresent: boolean;
  hasRemoteDescription: boolean;
  iceState: RTCIceConnectionState | 'idle';
  bytesReceived: number;
  prevBytesReceived: number;
  hasEverReceivedAudio: boolean;
  connectedSinceMs: number | null;
  nowMs: number;
  isRelay?: boolean;
  isReconnecting?: boolean;
  disconnectedSinceMs?: number | null;
  restartExhausted?: boolean;
}

/**
 * Deterministic diagnostic voice stage classifier:
 * - 'idle': not in a Duo room
 * - 'waiting-partner': Host waiting in Room Menu for Guest to join
 * - 'negotiating': Waiting for Offer/Answer SDP exchange to complete
 * - 'connecting-ice': SDP negotiated; ICE checking/connecting or waiting for first inbound audio bytes
 * - 'reconnecting': Transient 4G/5G disconnect (< 2500ms grace) OR active automatic silent ICE restart
 * - 'voice-live': ICE connected AND `pc.getStats()` confirms inbound audio `bytesReceived` increasing (direct P2P)
 * - 'voice-live-relay': ICE connected AND inbound audio confirmed over TURN relay (`candidateType === 'relay'`)
 * - 'blocked-failed': ICE failed/closed/disconnected past grace window with restarts exhausted, or zero inbound packets past grace window
 */
export function deriveVoiceConnectionStatus(input: VoiceStatusInput): VoiceConnectionStatus {
  if (!input.inDuoRoom) {
    return 'idle';
  }

  if (!input.bothPlayersPresent) {
    return 'waiting-partner';
  }

  if (input.iceState === 'connected' || input.iceState === 'completed') {
    const bytesIncreased = input.bytesReceived > input.prevBytesReceived;
    if (bytesIncreased || (input.hasEverReceivedAudio && input.bytesReceived > 0)) {
      return input.isRelay ? 'voice-live-relay' : 'voice-live';
    }
    if (
      input.connectedSinceMs !== null &&
      input.nowMs - input.connectedSinceMs >= NO_AUDIO_PACKETS_GRACE_MS
    ) {
      return 'blocked-failed';
    }
    return input.isReconnecting ? 'reconnecting' : 'connecting-ice';
  }

  if (input.isReconnecting && !input.restartExhausted) {
    return 'reconnecting';
  }

  if (input.iceState === 'disconnected') {
    if (
      !input.restartExhausted &&
      input.disconnectedSinceMs !== null &&
      input.disconnectedSinceMs !== undefined &&
      input.nowMs - input.disconnectedSinceMs < DISCONNECT_GRACE_MS
    ) {
      return 'reconnecting';
    }
    return 'blocked-failed';
  }

  if (input.iceState === 'failed' || input.iceState === 'closed') {
    return 'blocked-failed';
  }

  if (!input.hasRemoteDescription) {
    return 'negotiating';
  }

  // 'new' | 'checking' | 'idle' after SDP negotiation
  return 'connecting-ice';
}

/**
 * Buffers remote ICE candidates until `pc.remoteDescription` is set, then flushes them strictly in FIFO order.
 */
export class IceCandidateQueue {
  private queued: RTCIceCandidateInit[] = [];
  private remoteDescriptionReady = false;

  public setRemoteDescriptionReady(ready: boolean): void {
    this.remoteDescriptionReady = ready;
  }

  public isReady(): boolean {
    return this.remoteDescriptionReady;
  }

  public pendingCount(): number {
    return this.queued.length;
  }

  public async enqueueOrApply(
    candidate: RTCIceCandidateInit,
    applyFn: (c: RTCIceCandidateInit) => Promise<void>,
  ): Promise<boolean> {
    if (!this.remoteDescriptionReady) {
      this.queued.push(candidate);
      return false;
    }
    await applyFn(candidate);
    return true;
  }

  public async flush(applyFn: (c: RTCIceCandidateInit) => Promise<void>): Promise<number> {
    this.remoteDescriptionReady = true;
    const items = this.queued;
    this.queued = [];
    let applied = 0;
    for (const candidate of items) {
      try {
        await applyFn(candidate);
        applied += 1;
      } catch {
        // Ignore stale or malformed individual candidate while continuing flush
      }
    }
    return applied;
  }

  public clear(): void {
    this.queued = [];
    this.remoteDescriptionReady = false;
  }
}

/**
 * Attaches live local audio track(s) strictly BEFORE createOffer/createAnswer,
 * or adds a `recvonly` audio transceiver if the microphone was denied/unavailable/ended.
 */
export function attachAudioOrRecvOnly(
  pc: RTCPeerConnection,
  localStream: MediaStream | null,
  micMuted: boolean,
): boolean {
  const audioTracks = (localStream?.getAudioTracks() ?? []).filter(
    (track) => track.readyState !== 'ended',
  );
  if (localStream && audioTracks.length > 0) {
    for (const track of audioTracks) {
      track.enabled = !micMuted;
      pc.addTrack(track, localStream);
    }
    return true;
  }
  if (typeof pc.addTransceiver === 'function') {
    pc.addTransceiver('audio', { direction: 'recvonly' });
  }
  return false;
}

export const VALID_VOICE_PAIR_KEYS = ['0_1', '0_2', '0_3', '1_2', '1_3', '2_3'] as const;
export type ValidVoicePairKey = (typeof VALID_VOICE_PAIR_KEYS)[number];

/**
 * Returns the canonical sorted signaling pair key for any two distinct room seats (0..3),
 * e.g. `(2, 0) -> "0_2"`. Lower seat is ALWAYS the WebRTC offerer, higher seat answers.
 */
export function getVoicePairKey(seatA: number, seatB: number): string {
  const low = Math.min(seatA, seatB);
  const high = Math.max(seatA, seatB);
  return `${low}_${high}`;
}

/**
 * Deterministic offer/answer role assignment for a 2–4 player P2P voice mesh:
 * the lower seat index ALWAYS creates the SDP offer and the higher seat answers.
 */
export function isPairOfferer(localSeat: number, remoteSeat: number): boolean {
  return localSeat < remoteSeat;
}

/**
 * Parses and validates the `voicePairs` map stored on `rooms/{code}`, supporting
 * up to 6 simultaneous pairwise handshakes for a 4-player mesh (`0_1` .. `2_3`).
 */
export function parseRoomVoicePairs(raw: unknown): RoomVoicePairs {
  const result: RoomVoicePairs = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return result;
  }
  const rec = raw as Record<string, unknown>;
  for (const pairKey of VALID_VOICE_PAIR_KEYS) {
    const parsed = parseRoomVoiceField(rec[pairKey]);
    if (parsed) {
      result[pairKey] = parsed;
    }
  }
  return result;
}

/**
 * Aggregates per-peer connection statuses across a 2–4 player voice mesh into a single
 * clean badge status. For a single remote peer (2P), returns that peer's exact status.
 */
export function aggregateMeshVoiceStatus(
  statuses: readonly VoiceConnectionStatus[],
  inDuoRoom: boolean,
  hasAnyRemotePeer: boolean,
): VoiceConnectionStatus {
  if (!inDuoRoom) return 'idle';
  if (!hasAnyRemotePeer) return 'waiting-partner';
  if (statuses.length === 0) return 'negotiating';
  if (statuses.length === 1) return statuses[0];

  const hasLiveDirect = statuses.includes('voice-live');
  const hasLiveRelay = statuses.includes('voice-live-relay');
  if (hasLiveDirect && !hasLiveRelay) return 'voice-live';
  if (hasLiveRelay && !hasLiveDirect) return 'voice-live-relay';
  if (hasLiveDirect && hasLiveRelay) return 'voice-live';

  if (statuses.includes('reconnecting')) return 'reconnecting';
  if (statuses.includes('connecting-ice')) return 'connecting-ice';
  if (statuses.includes('negotiating')) return 'negotiating';
  if (statuses.every((s) => s === 'blocked-failed')) return 'blocked-failed';
  return statuses[0];
}

// ============================================================================
// Perfect Negotiation Signaling Helpers (`/rooms/{code}/voiceSignals/{pairKey}`)
// ============================================================================

export interface VoiceSignalDesc {
  type: 'offer' | 'answer';
  sdp: string;
  ts: number;
  from: string;
  iceRestart?: boolean;
}

export interface VoiceSignalPairDoc {
  pairKey: string;
  sessionTs: number;
  descA: VoiceSignalDesc | null;
  descB: VoiceSignalDesc | null;
  candsA: string[];
  candsB: string[];
}

/**
 * Sanitizes a peer ID into a Firestore document-ID-safe token (`^[a-zA-Z0-9_-]{1,56}$`).
 */
export function sanitizeVoicePeerId(id: string): string {
  const clean = typeof id === 'string' ? id.trim().replace(/[^a-zA-Z0-9_-]/g, '') : '';
  return (clean || 'peer').slice(0, 56);
}

/**
 * Computes the canonical, order-independent `/rooms/{code}/voiceSignals/{pairKey}` document ID
 * for any two peers: lexicographically sorted `${low}__${high}` (always `<= 128` chars).
 */
export function getVoiceSignalPairKey(peerIdA: string, peerIdB: string): string {
  const a = sanitizeVoicePeerId(peerIdA);
  const b = sanitizeVoicePeerId(peerIdB);
  return a <= b ? `${a}__${b}` : `${b}__${a}`;
}

/**
 * Official WebRTC Perfect Negotiation tie-breaker:
 * The lexicographically lower peerId is the polite peer (rolls back on glare);
 * the higher peerId is the impolite peer (ignores colliding offers and initiates offers/restarts).
 */
export function isPolitePeer(localId: string, remoteId: string): boolean {
  return sanitizeVoicePeerId(localId) < sanitizeVoicePeerId(remoteId);
}

/**
 * Returns which slot (`'A'` or `'B'`) the local peer owns inside `/voiceSignals/{pairKey}`:
 * - Slot `'A'` (lower ID) writes ONLY `descA` and `candsA`
 * - Slot `'B'` (higher ID) writes ONLY `descB` and `candsB`
 * Zero write contention between peers!
 */
export function getLocalSignalSlot(localId: string, remoteId: string): 'A' | 'B' {
  return sanitizeVoicePeerId(localId) < sanitizeVoicePeerId(remoteId) ? 'A' : 'B';
}

/**
 * Safely parses a `descA` or `descB` SDP payload from `/rooms/{code}/voiceSignals/{pairKey}`.
 */
export function parseVoiceSignalDesc(raw: unknown): VoiceSignalDesc | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const rec = raw as Record<string, unknown>;
  if (rec.type !== 'offer' && rec.type !== 'answer') return null;
  if (typeof rec.sdp !== 'string' || rec.sdp.length === 0 || rec.sdp.length > 20000) return null;
  if (typeof rec.ts !== 'number' || !Number.isFinite(rec.ts) || rec.ts < 0) return null;
  if (typeof rec.from !== 'string' || rec.from.trim().length === 0) return null;
  return {
    type: rec.type,
    sdp: rec.sdp,
    ts: rec.ts,
    from: rec.from.trim(),
    ...(typeof rec.iceRestart === 'boolean' ? { iceRestart: rec.iceRestart } : {}),
  };
}

/**
 * Safely parses a `/rooms/{code}/voiceSignals/{pairKey}` Firestore document.
 */
export function parseVoiceSignalPairDoc(raw: unknown): VoiceSignalPairDoc | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const rec = raw as Record<string, unknown>;
  if (typeof rec.pairKey !== 'string' || rec.pairKey.trim().length === 0) return null;
  const sessionTs =
    typeof rec.sessionTs === 'number' && Number.isFinite(rec.sessionTs) && rec.sessionTs >= 0
      ? rec.sessionTs
      : 0;
  const candsA = Array.isArray(rec.candsA)
    ? rec.candsA.filter((c): c is string => typeof c === 'string' && c.length > 0)
    : [];
  const candsB = Array.isArray(rec.candsB)
    ? rec.candsB.filter((c): c is string => typeof c === 'string' && c.length > 0)
    : [];
  return {
    pairKey: rec.pairKey.trim(),
    sessionTs,
    descA: parseVoiceSignalDesc(rec.descA),
    descB: parseVoiceSignalDesc(rec.descB),
    candsA,
    candsB,
  };
}

/**
 * Guards against replaying stale signaling descriptions left over from a previous session
 * while allowing reasonable client clock skew (`5000ms` default).
 */
export function isFreshVoiceSignal(
  ts: number,
  minSessionTs: number,
  skewToleranceMs = 5000,
): boolean {
  if (!Number.isFinite(ts) || !Number.isFinite(minSessionTs)) return false;
  return ts >= minSessionTs - Math.max(0, skewToleranceMs);
}

/**
 * Shallow equality check for per-seat speaking maps so WebRTC stats polling
 * only updates React state when a peer's speaking boolean actually changes.
 */
export function areSpeakingMapsEqual(
  prev: Readonly<Record<number, boolean>>,
  next: Readonly<Record<number, boolean>>,
): boolean {
  const prevKeys = Object.keys(prev);
  const nextKeys = Object.keys(next);
  if (prevKeys.length !== nextKeys.length) return false;
  for (const key of nextKeys) {
    const k = Number(key);
    if (Boolean(prev[k]) !== Boolean(next[k])) return false;
  }
  return true;
}


