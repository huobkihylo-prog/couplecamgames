import type { RoomVoiceSignaling, VoiceConnectionStatus } from '../types/duoplay';

/**
 * Default public STUN servers (Google + Twilio) for direct P2P voice NAT traversal.
 * Optional TURN credentials from VITE_TURN_URL / VITE_TURN_USERNAME / VITE_TURN_CREDENTIAL
 * are appended automatically by `buildVoiceIceServers()` for restrictive 4G/5G/corporate NATs.
 */
export const ICE_SERVERS: readonly RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:global.stun.twilio.com:3478' },
];

export interface TurnEnvSource {
  VITE_TURN_URL?: string;
  VITE_TURN_USERNAME?: string;
  VITE_TURN_CREDENTIAL?: string;
  VITE_TURN_USER?: string;
  VITE_TURN_PASS?: string;
}

/**
 * Returns the full RTCIceServer array combining `ICE_SERVERS` with an optional TURN relay
 * configured via Vite environment variables (Cloudflare Pages / `.env`).
 */
export function buildVoiceIceServers(envOverride?: TurnEnvSource): RTCIceServer[] {
  const servers: RTCIceServer[] = ICE_SERVERS.map((server) => ({ ...server }));
  const env: TurnEnvSource =
    envOverride ??
    ((import.meta as unknown as { env?: TurnEnvSource }).env ?? {});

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
}

interface RawStatEntry {
  type?: string;
  kind?: string;
  mediaType?: string;
  bytesReceived?: number;
  packetsReceived?: number;
  audioLevel?: number;
}

/**
 * Extracts inbound audio RTP metrics from `RTCPeerConnection.getStats()`.
 */
export function extractInboundAudioStats(
  report: Iterable<unknown> | Map<string, unknown> | null | undefined,
): InboundAudioStats {
  let bytesReceived = 0;
  let packetsReceived = 0;
  let audioLevel = 0;

  if (!report) {
    return { bytesReceived, packetsReceived, audioLevel };
  }

  const values: Iterable<unknown> =
    typeof (report as Map<string, unknown>).values === 'function'
      ? (report as Map<string, unknown>).values()
      : report;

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
    }
  }

  return { bytesReceived, packetsReceived, audioLevel };
}

export const NO_AUDIO_PACKETS_GRACE_MS = 6000;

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
}

/**
 * Deterministic diagnostic voice stage classifier:
 * - 'idle': not in a Duo room
 * - 'waiting-partner': Host waiting in Room Menu for Guest to join
 * - 'negotiating': Waiting for Offer/Answer SDP exchange to complete
 * - 'connecting-ice': SDP negotiated; ICE checking/connecting or waiting for first inbound audio bytes
 * - 'voice-live': ICE connected AND `pc.getStats()` confirms inbound audio `bytesReceived` increasing
 * - 'blocked-failed': ICE failed/disconnected/closed OR connected with zero inbound packets past grace window
 */
export function deriveVoiceConnectionStatus(input: VoiceStatusInput): VoiceConnectionStatus {
  if (!input.inDuoRoom) {
    return 'idle';
  }

  if (!input.bothPlayersPresent) {
    return 'waiting-partner';
  }

  if (
    input.iceState === 'failed' ||
    input.iceState === 'disconnected' ||
    input.iceState === 'closed'
  ) {
    return 'blocked-failed';
  }

  if (!input.hasRemoteDescription) {
    return 'negotiating';
  }

  if (input.iceState === 'connected' || input.iceState === 'completed') {
    const bytesIncreased = input.bytesReceived > input.prevBytesReceived;
    if (bytesIncreased || (input.hasEverReceivedAudio && input.bytesReceived > 0)) {
      return 'voice-live';
    }
    if (
      input.connectedSinceMs !== null &&
      input.nowMs - input.connectedSinceMs >= NO_AUDIO_PACKETS_GRACE_MS
    ) {
      return 'blocked-failed';
    }
    return 'connecting-ice';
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
 * Attaches local audio track(s) strictly BEFORE createOffer/createAnswer,
 * or adds a `recvonly` audio transceiver if the microphone was denied/unavailable.
 */
export function attachAudioOrRecvOnly(
  pc: RTCPeerConnection,
  localStream: MediaStream | null,
  micMuted: boolean,
): boolean {
  const audioTracks = localStream?.getAudioTracks() ?? [];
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
