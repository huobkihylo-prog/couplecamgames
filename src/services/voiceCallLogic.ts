import type { VoiceConnectionStatus } from '../types/duoplay';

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

export const NO_AUDIO_PACKETS_GRACE_MS = 4000;

export interface VoiceStatusInput {
  hasPeerConnection: boolean;
  iceState: RTCIceConnectionState | 'idle';
  bytesReceived: number;
  prevBytesReceived: number;
  connectedSinceMs: number | null;
  nowMs: number;
}

/**
 * Deterministic voice status classifier driven by `pc.iceConnectionState` + 2s `inbound-rtp` stats.
 */
export function deriveVoiceConnectionStatus(input: VoiceStatusInput): VoiceConnectionStatus {
  if (!input.hasPeerConnection || input.iceState === 'idle') {
    return 'idle';
  }

  if (
    input.iceState === 'failed' ||
    input.iceState === 'disconnected' ||
    input.iceState === 'closed'
  ) {
    return 'failed';
  }

  if (input.iceState === 'connected' || input.iceState === 'completed') {
    const bytesIncreased = input.bytesReceived > input.prevBytesReceived;
    if (bytesIncreased || input.bytesReceived > 0) {
      return 'connected-active';
    }
    if (
      input.connectedSinceMs !== null &&
      input.nowMs - input.connectedSinceMs >= NO_AUDIO_PACKETS_GRACE_MS
    ) {
      return 'connected-no-packets';
    }
    return 'connecting';
  }

  // 'new' | 'checking'
  return 'connecting';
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
