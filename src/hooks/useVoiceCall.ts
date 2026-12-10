import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import {
  arrayUnion,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import { audioManager } from '../utils/audioManager';
import type { RoomRole, RoomSeatIndex, VoiceConnectionStatus } from '../types/duoplay';
import {
  aggregateMeshVoiceStatus,
  applyAudioSenderTuning,
  areSpeakingMapsEqual,
  attachAudioOrRecvOnly,
  AUDIO_MAX_BITRATE_BPS,
  deriveVoiceConnectionStatus,
  DISCONNECT_GRACE_MS,
  extractInboundAudioStats,
  getLocalSignalSlot,
  getVoiceSignalPairKey,
  ICE_CANDIDATE_POOL_SIZE,
  IceRestartLimiter,
  isFreshVoiceSignal,
  isPolitePeer,
  parseVoiceCandidate,
  parseVoiceSignalPairDoc,
  PEER_HARD_RECREATE_MS,
  resolveVoiceIceServers,
  sanitizeVoicePeerId,
  serializeVoiceCandidate,
  tuneOpusSdp,
  type VoiceSignalDesc,
} from '../services/voiceCallLogic';

export interface VoiceRemotePeer {
  id: string;
  seat: RoomSeatIndex;
}

export interface UseVoiceCallOptions {
  roomCode: string;
  role: RoomRole;
  localPlayerId?: string;
  localSeat?: RoomSeatIndex;
  remotePeers?: VoiceRemotePeer[];
  remoteSeats?: RoomSeatIndex[];
  inDuoRoom: boolean;
  voiceEnabled?: boolean;
  bothPlayersPresent: boolean;
  remoteAudioRef: RefObject<HTMLAudioElement | null>;
  remoteAudioRefs?: RefObject<Record<number, HTMLAudioElement | null>>;
  localStreamRef: RefObject<MediaStream | null>;
  micMutedRef: RefObject<boolean>;
  voiceVolume?: number;
  voiceMuted?: boolean;
  ensureLocalAudio: () => Promise<MediaStream | null>;
  onRequestHostRenegotiate?: (pairKey?: string) => void;
}

export interface UseVoiceCallResult {
  voiceStatus: VoiceConnectionStatus;
  connectedPeerCount: number;
  totalPeerCount: number;
  remoteStream: MediaStream | null;
  remoteSpeaking: boolean;
  remoteSpeakingBySeat: Record<number, boolean>;
  audioAutoplayBlocked: boolean;
  unlockRemoteAudio: () => Promise<void>;
  retryVoiceCall: () => void;
  reconnectVoice: () => Promise<void>;
  refreshVoiceAudio: () => Promise<void>;
  replaceLocalAudioTrack: (newTrack: MediaStreamTrack, stream: MediaStream) => Promise<void>;
  handleHostRenegotiationRequest: (pairKey?: string) => void;
  notifyLocalMicGranted: () => void;
}

interface ScreenWakeLockSentinel {
  released?: boolean;
  release: () => Promise<void>;
}

interface PeerMeshEntry {
  pairKey: string;
  remotePeerId: string;
  remoteSeat: RoomSeatIndex;
  polite: boolean;
  localSlot: 'A' | 'B';
  pc: RTCPeerConnection | null;
  unsubSignal: Unsubscribe | null;
  remoteStream: MediaStream | null;
  minSessionTs: number;
  makingOffer: boolean;
  ignoreOffer: boolean;
  isSettingRemoteAnswerPending: boolean;
  lastAppliedRemoteDescTs: number;
  pendingCandidates: RTCIceCandidateInit[];
  seenCandidates: Set<string>;
  localIceBatch: string[];
  localIceSentCount: number;
  localIceFlushTimer: number | null;
  initialOfferTimer: number | null;
  hasRemoteDescription: boolean;
  attachedOutboundAudio: boolean;
  disconnectGraceTimer: number | null;
  hardRecreateTimer: number | null;
  cooldownRetryTimer: number | null;
  restartLimiter: IceRestartLimiter;
  iceRestartInFlight: boolean;
  isReconnecting: boolean;
  disconnectedSinceMs: number | null;
  prevBytesReceived: number;
  hasEverReceivedAudio: boolean;
  connectedSinceMs: number | null;
  isRelay: boolean;
  status: VoiceConnectionStatus;
  speaking: boolean;
}

const STATS_POLL_INTERVAL_MS = 1500;
const ICE_BATCH_FLUSH_MS = 110;
const MAX_CANDIDATES_PER_SIDE = 80;

function hasLiveAudioTrack(stream: MediaStream | MediaProvider | null | undefined): boolean {
  if (!stream || typeof (stream as MediaStream).getAudioTracks !== 'function') {
    return false;
  }
  return (stream as MediaStream)
    .getAudioTracks()
    .some((track) => track.readyState === 'live');
}

function createEmptyPeerEntry(
  pairKey: string,
  remotePeerId: string,
  remoteSeat: RoomSeatIndex,
  polite: boolean,
  localSlot: 'A' | 'B',
  minSessionTs: number,
): PeerMeshEntry {
  return {
    pairKey,
    remotePeerId,
    remoteSeat,
    polite,
    localSlot,
    pc: null,
    unsubSignal: null,
    remoteStream: null,
    minSessionTs,
    makingOffer: false,
    ignoreOffer: false,
    isSettingRemoteAnswerPending: false,
    lastAppliedRemoteDescTs: 0,
    pendingCandidates: [],
    seenCandidates: new Set<string>(),
    localIceBatch: [],
    localIceSentCount: 0,
    localIceFlushTimer: null,
    initialOfferTimer: null,
    hasRemoteDescription: false,
    attachedOutboundAudio: false,
    disconnectGraceTimer: null,
    hardRecreateTimer: null,
    cooldownRetryTimer: null,
    restartLimiter: new IceRestartLimiter(),
    iceRestartInFlight: false,
    isReconnecting: false,
    disconnectedSinceMs: null,
    prevBytesReceived: 0,
    hasEverReceivedAudio: false,
    connectedSinceMs: null,
    isRelay: false,
    status: 'negotiating',
    speaking: false,
  };
}

/**
 * Isolated, root-mounted 2–4 player audio-only P2P WebRTC voice mesh hook (`useVoiceCall`).
 *
 * Architectural guarantees:
 * 1. Mounted ONCE at the root RoomProvider alongside persistent hidden `<audio>` elements.
 *    Main lifecycle `useEffect` depends STRICTLY on `[roomCode, effectiveLocalPlayerId, effectiveVoiceEnabled]` —
 *    NEVER reacts to `room.status`, `activeGame`, `gameState`, coins, chat, or UI animations!
 * 2. Uses official **Perfect Negotiation** (`polite = localId < remoteId`, `makingOffer`, `ignoreOffer`,
 *    mandatory `pendingCandidates` queue flushed right after `setRemoteDescription`) over isolated
 *    per-pair Firestore subcollection documents `/rooms/{code}/voiceSignals/{pairKey}`.
 * 3. Incremental peer reconciliation depends ONLY on the memoized primitive sorted `peerIdsKey` string,
 *    adding/removing only changed peers without interrupting existing live voice connections.
 * 4. Hardened for PC + mobile 4G/5G: Google/Cloudflare/Twilio STUN + Metered/static TURN, Opus FEC+DTX,
 *    28kbps cap, automatic ICE restart with 2s/4s/8s backoff, `track.onended` compatibility, `pointerdown` +
 *    `touchstart` autoplay unlock, and `online`/`visibilitychange` auto-recovery.
 */
export function useVoiceCall({
  roomCode,
  role,
  localPlayerId,
  localSeat,
  remotePeers,
  remoteSeats,
  inDuoRoom,
  voiceEnabled,
  bothPlayersPresent,
  remoteAudioRef,
  remoteAudioRefs,
  localStreamRef,
  micMutedRef,
  voiceVolume = 1,
  voiceMuted = false,
  ensureLocalAudio,
  onRequestHostRenegotiate,
}: UseVoiceCallOptions): UseVoiceCallResult {
  const effectiveLocalSeat: RoomSeatIndex = localSeat ?? (role === 'host' ? 0 : 1);
  const effectiveLocalPlayerId = sanitizeVoicePeerId(
    localPlayerId && localPlayerId.trim().length > 0
      ? localPlayerId
      : `seat_${effectiveLocalSeat}`,
  );
  const effectiveVoiceEnabled = Boolean(voiceEnabled ?? inDuoRoom);

  const effectiveRemotePeers = useMemo<VoiceRemotePeer[]>(() => {
    if (Array.isArray(remotePeers)) {
      const seen = new Set<string>();
      const normalized: VoiceRemotePeer[] = [];
      for (const peer of remotePeers) {
        if (!peer || peer.seat === effectiveLocalSeat) continue;
        if (peer.seat < 0 || peer.seat > 3) continue;
        const cleanId = sanitizeVoicePeerId(peer.id || `seat_${peer.seat}`);
        if (cleanId === effectiveLocalPlayerId || seen.has(cleanId)) continue;
        seen.add(cleanId);
        normalized.push({ id: cleanId, seat: peer.seat });
      }
      return normalized.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : a.seat - b.seat));
    }

    if (Array.isArray(remoteSeats)) {
      return [...new Set(remoteSeats)]
        .filter((s): s is RoomSeatIndex => s !== effectiveLocalSeat && s >= 0 && s <= 3)
        .sort((a, b) => a - b)
        .map((seat) => ({ id: sanitizeVoicePeerId(`seat_${seat}`), seat }));
    }

    if (bothPlayersPresent) {
      const fallbackSeat: RoomSeatIndex = effectiveLocalSeat === 0 ? 1 : 0;
      return [{ id: sanitizeVoicePeerId(`seat_${fallbackSeat}`), seat: fallbackSeat }];
    }

    return [];
  }, [remotePeers, remoteSeats, bothPlayersPresent, effectiveLocalSeat, effectiveLocalPlayerId]);

  // Primitive sorted key so React NEVER tears down or reconciles on fresh array identities
  const peerIdsKey = useMemo(
    () => effectiveRemotePeers.map((p) => `${p.id}:${p.seat}`).join(','),
    [effectiveRemotePeers],
  );

  const [voiceStatus, setVoiceStatus] = useState<VoiceConnectionStatus>('idle');
  const [connectedPeerCount, setConnectedPeerCount] = useState<number>(0);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [remoteSpeaking, setRemoteSpeaking] = useState<boolean>(false);
  const [remoteSpeakingBySeat, setRemoteSpeakingBySeat] = useState<Record<number, boolean>>({});
  const [audioAutoplayBlocked, setAudioAutoplayBlocked] = useState<boolean>(false);

  // Core mutable WebRTC mesh state strictly in refs
  const peersRef = useRef<Map<string, PeerMeshEntry>>(new Map());
  const iceServersCacheRef = useRef<RTCIceServer[] | null>(null);
  const wakeLockRef = useRef<ScreenWakeLockSentinel | null>(null);

  // Stable refs for callbacks & dynamic values so they NEVER trigger peer teardown
  const ensureLocalAudioRef = useRef(ensureLocalAudio);
  ensureLocalAudioRef.current = ensureLocalAudio;
  const onRequestHostRenegotiateRef = useRef(onRequestHostRenegotiate);
  onRequestHostRenegotiateRef.current = onRequestHostRenegotiate;
  const localSeatRef = useRef<RoomSeatIndex>(effectiveLocalSeat);
  localSeatRef.current = effectiveLocalSeat;
  const remotePeersRef = useRef<VoiceRemotePeer[]>(effectiveRemotePeers);
  remotePeersRef.current = effectiveRemotePeers;
  const voiceEnabledRef = useRef<boolean>(effectiveVoiceEnabled);
  voiceEnabledRef.current = effectiveVoiceEnabled;
  const remoteAudioElRef = useRef(remoteAudioRef);
  remoteAudioElRef.current = remoteAudioRef;
  const remoteAudioMapRef = useRef(remoteAudioRefs);
  remoteAudioMapRef.current = remoteAudioRefs;
  const localStreamHolderRef = useRef(localStreamRef);
  localStreamHolderRef.current = localStreamRef;
  const micMutedHolderRef = useRef(micMutedRef);
  micMutedHolderRef.current = micMutedRef;
  const voiceVolumeRef = useRef<number>(
    Math.max(0, Math.min(1, Number.isFinite(voiceVolume) ? voiceVolume : 1)),
  );
  voiceVolumeRef.current = Math.max(0, Math.min(1, Number.isFinite(voiceVolume) ? voiceVolume : 1));
  const voiceMutedRef = useRef<boolean>(Boolean(voiceMuted));
  voiceMutedRef.current = Boolean(voiceMuted);

  // Actions bound inside active room effect (never cause effect restarts)
  const reconcilePeersRef = useRef<(peers: VoiceRemotePeer[]) => void>(() => {});
  const triggerPeerRestartRef = useRef<
    (pairKey: string | null, reason: string, forceIgnoreLimit?: boolean) => void
  >(() => {});
  const fullReconnectMeshRef = useRef<() => Promise<void>>(async () => {});
  const syncLocalTrackToAllPeersRef = useRef<(stream: MediaStream) => Promise<void>>(async () => {});
  const replaceLocalTrackHotRef = useRef<
    (newTrack: MediaStreamTrack, stream: MediaStream) => Promise<void>
  >(async () => {});

  const getAudioElementForSeat = useCallback((seat: RoomSeatIndex): HTMLAudioElement | null => {
    const map = remoteAudioMapRef.current?.current;
    if (map && map[seat]) {
      return map[seat];
    }
    return remoteAudioElRef.current.current;
  }, []);

  const getAllAudioElements = useCallback((): HTMLAudioElement[] => {
    const els: HTMLAudioElement[] = [];
    const seen = new Set<HTMLAudioElement>();
    const map = remoteAudioMapRef.current?.current;
    if (map) {
      for (const el of Object.values(map)) {
        if (el && !seen.has(el)) {
          seen.add(el);
          els.push(el);
        }
      }
    }
    const fallback = remoteAudioElRef.current.current;
    if (fallback && !seen.has(fallback)) {
      els.push(fallback);
    }
    return els;
  }, []);

  const applyVoiceGainToElement = useCallback((audioEl: HTMLAudioElement): void => {
    const vol = voiceVolumeRef.current;
    const muted = voiceMutedRef.current || vol <= 0;
    audioEl.muted = muted;
    audioEl.volume = muted ? 0 : vol;
  }, []);

  // Live-apply Voice Volume & Voice Mute directly onto persistent remote `<audio>` tags (ZERO PC teardown)
  useEffect(() => {
    const elements = getAllAudioElements();
    for (const el of elements) {
      applyVoiceGainToElement(el);
    }
  }, [voiceVolume, voiceMuted, getAllAudioElements, applyVoiceGainToElement]);

  /**
   * Unlocks all persistent remote `<audio>` elements synchronously inside user gestures
   * (Create Room, Join Room, Mic click, or "Tap to enable voice").
   */
  const unlockRemoteAudio = useCallback(async (): Promise<void> => {
    audioManager.resumeIfNeeded();
    const elements = getAllAudioElements();
    if (elements.length === 0) {
      setAudioAutoplayBlocked(false);
      return;
    }

    let anyStillBlocked = false;
    for (const audioEl of elements) {
      applyVoiceGainToElement(audioEl);
      if (!audioEl.srcObject) {
        try {
          const warm = audioEl.play();
          if (warm && typeof warm.catch === 'function') {
            warm.catch(() => {});
          }
        } catch {
          // Ignore empty-src warm-up
        }
        continue;
      }
      try {
        await audioEl.play();
        if (audioEl.paused && hasLiveAudioTrack(audioEl.srcObject)) {
          anyStillBlocked = true;
        }
      } catch {
        anyStillBlocked = true;
      }
    }
    setAudioAutoplayBlocked(anyStillBlocked);
  }, [getAllAudioElements, applyVoiceGainToElement]);

  /**
   * Manual "Reconnect Voice" action: unlocks audio, clears cached ICE servers,
   * resets restart budgets, and cleanly renegotiates/rebuilds all peer connections.
   */
  const reconnectVoice = useCallback(async (): Promise<void> => {
    await unlockRemoteAudio();
    if (remotePeersRef.current.length === 0) return;
    iceServersCacheRef.current = null;
    setVoiceStatus('reconnecting');
    await fullReconnectMeshRef.current();
  }, [unlockRemoteAudio]);

  /**
   * Backwards-compatible retry alias used by Voice status badges.
   */
  const retryVoiceCall = useCallback((): void => {
    void reconnectVoice();
  }, [reconnectVoice]);

  /**
   * Soft "Refresh Audio" action: resumes remote `<audio>` tags and restarts ICE ONLY
   * for stalled/failed peers, never dropping healthy live calls.
   */
  const refreshVoiceAudio = useCallback(async (): Promise<void> => {
    await unlockRemoteAudio();
    if (remotePeersRef.current.length === 0) return;
    iceServersCacheRef.current = null;

    for (const entry of peersRef.current.values()) {
      const pc = entry.pc;
      const stalled =
        !pc ||
        pc.iceConnectionState === 'disconnected' ||
        pc.iceConnectionState === 'failed' ||
        pc.iceConnectionState === 'closed' ||
        pc.connectionState === 'disconnected' ||
        pc.connectionState === 'failed' ||
        pc.connectionState === 'closed';
      if (stalled) {
        entry.restartLimiter.reset();
        triggerPeerRestartRef.current(entry.pairKey, 'refresh-audio', true);
      }
    }
  }, [unlockRemoteAudio]);

  /**
   * Seamlessly hot-swaps the active microphone track across all open peer connections using
   * `RTCRtpSender.replaceTrack(newTrack)` without dropping or tearing down live calls.
   */
  const replaceLocalAudioTrack = useCallback(
    async (newTrack: MediaStreamTrack, stream: MediaStream): Promise<void> => {
      if (remotePeersRef.current.length === 0) return;
      await replaceLocalTrackHotRef.current(newTrack, stream);
    },
    [],
  );

  /**
   * Invoked when a remote peer sends `ICE_RESTART_REQ` over the room event channel.
   */
  const handleHostRenegotiationRequest = useCallback((pairKey?: string): void => {
    if (remotePeersRef.current.length === 0) return;
    triggerPeerRestartRef.current(pairKey ?? null, 'remote-requested', true);
  }, []);

  /**
   * Called when user grants microphone permission AFTER joining in `recvonly` mode
   * OR when a mobile OS ended track is auto-reacquired.
   */
  const notifyLocalMicGranted = useCallback((): void => {
    if (remotePeersRef.current.length === 0) return;
    const stream = localStreamHolderRef.current.current;
    if (!stream || !hasLiveAudioTrack(stream)) return;
    void syncLocalTrackToAllPeersRef.current(stream);
  }, []);

  // Automatically clear autoplay blocked state when all active `<audio>` elements resume playing
  useEffect(() => {
    const elements = getAllAudioElements();
    if (elements.length === 0) return;

    const recomputeBlocked = () => {
      const blocked = elements.some(
        (el) => Boolean(el.srcObject) && hasLiveAudioTrack(el.srcObject) && el.paused,
      );
      setAudioAutoplayBlocked(blocked);
    };

    for (const el of elements) {
      el.addEventListener('playing', recomputeBlocked);
      el.addEventListener('pause', recomputeBlocked);
    }
    return () => {
      for (const el of elements) {
        el.removeEventListener('playing', recomputeBlocked);
        el.removeEventListener('pause', recomputeBlocked);
      }
    };
  }, [effectiveVoiceEnabled, getAllAudioElements]);

  // Re-attempt audio.play() seamlessly on ANY user gesture (pointer, touch, or keydown)
  // whenever autoplay is blocked OR any remote `<audio>` track is paused in a live room.
  useEffect(() => {
    if (!effectiveVoiceEnabled || typeof window === 'undefined') return;
    const onUserGesture = () => {
      if (
        audioAutoplayBlocked ||
        getAllAudioElements().some(
          (el) => Boolean(el.srcObject) && hasLiveAudioTrack(el.srcObject) && el.paused,
        )
      ) {
        void unlockRemoteAudio();
      }
    };
    window.addEventListener('pointerdown', onUserGesture, { passive: true });
    window.addEventListener('touchstart', onUserGesture, { passive: true });
    window.addEventListener('click', onUserGesture, { passive: true });
    window.addEventListener('keydown', onUserGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', onUserGesture);
      window.removeEventListener('touchstart', onUserGesture);
      window.removeEventListener('click', onUserGesture);
      window.removeEventListener('keydown', onUserGesture);
    };
  }, [effectiveVoiceEnabled, audioAutoplayBlocked, getAllAudioElements, unlockRemoteAudio]);

  // Screen Wake Lock + `online` / `visibilitychange` mobile recovery while in a multiplayer room
  useEffect(() => {
    if (!effectiveVoiceEnabled || typeof window === 'undefined') return;
    let active = true;

    const acquireWakeLock = async () => {
      try {
        const nav = navigator as Navigator & {
          wakeLock?: { request: (type: 'screen') => Promise<ScreenWakeLockSentinel> };
        };
        if (!nav.wakeLock || typeof nav.wakeLock.request !== 'function') return;
        if (wakeLockRef.current && !wakeLockRef.current.released) return;
        const sentinel = await nav.wakeLock.request('screen');
        if (!active) {
          void sentinel.release().catch(() => {});
          return;
        }
        wakeLockRef.current = sentinel;
      } catch {
        // Optional API
      }
    };

    const releaseWakeLock = () => {
      const current = wakeLockRef.current;
      wakeLockRef.current = null;
      if (current) {
        void current.release().catch(() => {});
      }
    };

    const recoverOnNetworkOrForeground = async (reason: string) => {
      if (!active || !voiceEnabledRef.current) return;
      audioManager.resumeIfNeeded();

      const currentStream = localStreamHolderRef.current.current;
      const hadTrackThatEnded =
        currentStream !== null &&
        currentStream.getAudioTracks().length > 0 &&
        !hasLiveAudioTrack(currentStream);

      if (hadTrackThatEnded) {
        const freshStream = await ensureLocalAudioRef.current();
        if (active && freshStream && hasLiveAudioTrack(freshStream)) {
          await syncLocalTrackToAllPeersRef.current(freshStream);
        }
      }

      // Resume paused remote audio elements respecting live voiceVolume/voiceMuted
      for (const audioEl of getAllAudioElements()) {
        if (audioEl.srcObject && hasLiveAudioTrack(audioEl.srcObject)) {
          applyVoiceGainToElement(audioEl);
          if (audioEl.paused) {
            audioEl
              .play()
              .then(() => {
                if (active && !audioEl.paused) {
                  const stillBlocked = getAllAudioElements().some(
                    (el) => Boolean(el.srcObject) && hasLiveAudioTrack(el.srcObject) && el.paused,
                  );
                  setAudioAutoplayBlocked(stillBlocked);
                }
              })
              .catch(() => {
                if (active) setAudioAutoplayBlocked(true);
              });
          }
        }
      }

      // Trigger automatic ICE restart for any unhealthy peer
      for (const entry of peersRef.current.values()) {
        const pc = entry.pc;
        if (
          pc &&
          (pc.iceConnectionState === 'disconnected' ||
            pc.iceConnectionState === 'failed' ||
            pc.iceConnectionState === 'closed' ||
            pc.connectionState === 'disconnected' ||
            pc.connectionState === 'failed')
        ) {
          triggerPeerRestartRef.current(entry.pairKey, reason, false);
        }
      }
    };

    const handleOnline = () => {
      void recoverOnNetworkOrForeground('network-online');
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void acquireWakeLock();
        void recoverOnNetworkOrForeground('visibility-visible');
      }
    };

    void acquireWakeLock();
    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      active = false;
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      releaseWakeLock();
    };
  }, [effectiveVoiceEnabled, getAllAudioElements, applyVoiceGainToElement]);

  // Core room-scoped mesh lifecycle — STRICTLY depends ONLY on [roomCode, effectiveLocalPlayerId, effectiveVoiceEnabled]
  useEffect(() => {
    let cancelled = false;
    let statsInterval: number | null = null;

    const clearEntryTimers = (entry: PeerMeshEntry) => {
      if (entry.localIceFlushTimer !== null) {
        window.clearTimeout(entry.localIceFlushTimer);
        entry.localIceFlushTimer = null;
      }
      if (entry.initialOfferTimer !== null) {
        window.clearTimeout(entry.initialOfferTimer);
        entry.initialOfferTimer = null;
      }
      if (entry.disconnectGraceTimer !== null) {
        window.clearTimeout(entry.disconnectGraceTimer);
        entry.disconnectGraceTimer = null;
      }
      if (entry.hardRecreateTimer !== null) {
        window.clearTimeout(entry.hardRecreateTimer);
        entry.hardRecreateTimer = null;
      }
      if (entry.cooldownRetryTimer !== null) {
        window.clearTimeout(entry.cooldownRetryTimer);
        entry.cooldownRetryTimer = null;
      }
    };

    const closePeerEntryPc = (entry: PeerMeshEntry) => {
      clearEntryTimers(entry);
      entry.pendingCandidates = [];
      entry.seenCandidates.clear();
      entry.localIceBatch = [];
      entry.localIceSentCount = 0;
      entry.makingOffer = false;
      entry.ignoreOffer = false;
      entry.isSettingRemoteAnswerPending = false;
      entry.hasRemoteDescription = false;
      entry.attachedOutboundAudio = false;
      entry.iceRestartInFlight = false;
      entry.isReconnecting = false;
      entry.disconnectedSinceMs = null;
      entry.prevBytesReceived = 0;
      entry.hasEverReceivedAudio = false;
      entry.connectedSinceMs = null;
      entry.isRelay = false;
      entry.speaking = false;

      const pc = entry.pc;
      entry.pc = null;
      if (pc) {
        try {
          pc.onicecandidate = null;
          pc.ontrack = null;
          pc.onnegotiationneeded = null;
          pc.oniceconnectionstatechange = null;
          pc.onconnectionstatechange = null;
          pc.close();
        } catch {
          // Ignore close errors
        }
      }

      entry.remoteStream = null;
      const audioEl = getAudioElementForSeat(entry.remoteSeat);
      if (audioEl) {
        audioEl.srcObject = null;
      }
    };

    const teardownSinglePeer = (entry: PeerMeshEntry) => {
      if (entry.unsubSignal) {
        try {
          entry.unsubSignal();
        } catch {
          // Ignore unsubscribe errors
        }
        entry.unsubSignal = null;
      }
      closePeerEntryPc(entry);
    };

    const syncAggregateReactState = () => {
      if (cancelled) return;
      const entries = [...peersRef.current.values()];
      const hasRemotes = remotePeersRef.current.length > 0;
      const nextStatus = aggregateMeshVoiceStatus(
        entries.map((e) => e.status),
        voiceEnabledRef.current,
        hasRemotes,
      );
      setVoiceStatus((prev) => (prev === nextStatus ? prev : nextStatus));

      let liveCount = 0;
      for (const e of entries) {
        const iceConnected =
          e.pc?.iceConnectionState === 'connected' || e.pc?.iceConnectionState === 'completed';
        if (e.status === 'voice-live' || e.status === 'voice-live-relay' || iceConnected) {
          liveCount += 1;
        }
      }
      setConnectedPeerCount((prev) => (prev === liveCount ? prev : liveCount));

      const firstStream = entries.find((e) => e.remoteStream !== null)?.remoteStream ?? null;
      setRemoteStream((prev) => (prev === firstStream ? prev : firstStream));

      const speakingMap: Record<number, boolean> = {};
      let anySpeaking = false;
      for (const e of entries) {
        speakingMap[e.remoteSeat] = e.speaking;
        if (e.speaking) anySpeaking = true;
      }
      setRemoteSpeaking((prev) => (prev === anySpeaking ? prev : anySpeaking));
      setRemoteSpeakingBySeat((prev) => (areSpeakingMapsEqual(prev, speakingMap) ? prev : speakingMap));
    };

    const teardownAllPeers = () => {
      for (const entry of peersRef.current.values()) {
        teardownSinglePeer(entry);
      }
      peersRef.current.clear();
      setConnectedPeerCount(0);
      setRemoteStream(null);
      setRemoteSpeaking(false);
      setRemoteSpeakingBySeat({});
      setAudioAutoplayBlocked(false);
    };

    // Case 1: Not in a multiplayer room (Lobby or Solo AI)
    if (!effectiveVoiceEnabled || !roomCode) {
      teardownAllPeers();
      iceServersCacheRef.current = null;
      reconcilePeersRef.current = () => {};
      triggerPeerRestartRef.current = () => {};
      fullReconnectMeshRef.current = async () => {};
      syncLocalTrackToAllPeersRef.current = async () => {};
      replaceLocalTrackHotRef.current = async () => {};
      setVoiceStatus('idle');
      return () => {
        cancelled = true;
      };
    }

    if (typeof RTCPeerConnection === 'undefined') {
      setVoiceStatus('blocked-failed');
      return () => {
        cancelled = true;
      };
    }

    const getResolvedIceServers = async (): Promise<RTCIceServer[]> => {
      if (iceServersCacheRef.current && iceServersCacheRef.current.length > 0) {
        return iceServersCacheRef.current;
      }
      const servers = await resolveVoiceIceServers();
      if (!cancelled) {
        iceServersCacheRef.current = servers;
      }
      return servers;
    };

    const getSignalDocRef = (pairKey: string) =>
      doc(db, 'rooms', roomCode, 'voiceSignals', pairKey);

    const updateEntryDerivedStatus = (
      entry: PeerMeshEntry,
      bytesReceived: number,
      prevBytes: number,
    ) => {
      if (cancelled) return;
      const iceState: RTCIceConnectionState | 'idle' = entry.pc
        ? entry.pc.iceConnectionState
        : 'idle';
      const peerPresent = remotePeersRef.current.some((p) => p.id === entry.remotePeerId);
      entry.status = deriveVoiceConnectionStatus({
        inDuoRoom: voiceEnabledRef.current,
        bothPlayersPresent: peerPresent,
        hasRemoteDescription: entry.hasRemoteDescription,
        iceState,
        bytesReceived,
        prevBytesReceived: prevBytes,
        hasEverReceivedAudio: entry.hasEverReceivedAudio,
        connectedSinceMs: entry.connectedSinceMs,
        nowMs: Date.now(),
        isRelay: entry.isRelay,
        isReconnecting: entry.isReconnecting,
        disconnectedSinceMs: entry.disconnectedSinceMs,
        restartExhausted: entry.restartLimiter.isExhausted(),
      });
      syncAggregateReactState();
    };

    const flushEntryLocalCandidates = async (entry: PeerMeshEntry, expectedPc: RTCPeerConnection) => {
      if (entry.localIceFlushTimer !== null) {
        window.clearTimeout(entry.localIceFlushTimer);
        entry.localIceFlushTimer = null;
      }
      if (cancelled || entry.pc !== expectedPc) return;
      if (entry.localIceBatch.length === 0) return;

      const remaining = Math.max(0, MAX_CANDIDATES_PER_SIDE - entry.localIceSentCount);
      if (remaining <= 0) {
        entry.localIceBatch = [];
        return;
      }
      const batch = entry.localIceBatch.splice(0, remaining);
      entry.localIceSentCount += batch.length;
      if (batch.length === 0) return;

      const candsField = entry.localSlot === 'A' ? 'candsA' : 'candsB';
      try {
        await setDoc(
          getSignalDocRef(entry.pairKey),
          {
            pairKey: entry.pairKey,
            [candsField]: arrayUnion(...batch),
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        );
      } catch (err) {
        console.warn(`[useVoiceCall][${entry.pairKey}] Failed to write ICE candidates:`, err);
      }
    };

    const scheduleEntryLocalCandidateFlush = (
      entry: PeerMeshEntry,
      expectedPc: RTCPeerConnection,
    ) => {
      if (entry.localIceFlushTimer !== null) return;
      entry.localIceFlushTimer = window.setTimeout(() => {
        void flushEntryLocalCandidates(entry, expectedPc);
      }, ICE_BATCH_FLUSH_MS);
    };

    const flushEntryPendingRemoteCandidates = async (
      entry: PeerMeshEntry,
      pc: RTCPeerConnection,
    ) => {
      const queued = entry.pendingCandidates;
      entry.pendingCandidates = [];
      for (const cand of queued) {
        if (cancelled || entry.pc !== pc) return;
        try {
          await pc.addIceCandidate(cand);
        } catch {
          // Ignore individual stale/incompatible candidate while continuing flush
        }
      }
    };

    const ingestEntryRemoteCandidates = (
      entry: PeerMeshEntry,
      pc: RTCPeerConnection,
      candidateStrings: string[],
    ) => {
      if (entry.ignoreOffer) return;
      for (const rawStr of candidateStrings) {
        if (entry.seenCandidates.has(rawStr)) continue;
        entry.seenCandidates.add(rawStr);
        const parsed = parseVoiceCandidate(rawStr);
        if (!parsed) continue;
        if (entry.hasRemoteDescription && pc.remoteDescription) {
          void pc.addIceCandidate(parsed).catch(() => {});
        } else {
          entry.pendingCandidates.push(parsed);
        }
      }
    };

    const attachOrReplaceLiveTrackOnPc = async (
      entry: PeerMeshEntry,
      pc: RTCPeerConnection,
      stream: MediaStream,
    ): Promise<boolean> => {
      const liveTrack = stream.getAudioTracks().find((t) => t.readyState === 'live');
      if (!liveTrack) return false;
      liveTrack.enabled = !micMutedHolderRef.current.current;

      const senders = typeof pc.getSenders === 'function' ? pc.getSenders() : [];
      const audioSender = senders.find((s) => s.track?.kind === 'audio');
      if (audioSender && typeof audioSender.replaceTrack === 'function') {
        try {
          await audioSender.replaceTrack(liveTrack);
          entry.attachedOutboundAudio = true;
          await applyAudioSenderTuning(pc, AUDIO_MAX_BITRATE_BPS);
          return false;
        } catch {
          // Fall through to transceiver upgrade
        }
      }

      const transceivers = typeof pc.getTransceivers === 'function' ? pc.getTransceivers() : [];
      const audioTransceiver = transceivers.find(
        (tr) => tr.receiver?.track?.kind === 'audio' || tr.sender?.track?.kind === 'audio',
      );
      if (audioTransceiver) {
        try {
          audioTransceiver.direction = 'sendrecv';
          if (typeof audioTransceiver.sender?.replaceTrack === 'function') {
            await audioTransceiver.sender.replaceTrack(liveTrack);
            entry.attachedOutboundAudio = true;
            await applyAudioSenderTuning(pc, AUDIO_MAX_BITRATE_BPS);
            return true;
          }
        } catch {
          // Fall through to addTrack
        }
      }

      pc.addTrack(liveTrack, stream);
      entry.attachedOutboundAudio = true;
      await applyAudioSenderTuning(pc, AUDIO_MAX_BITRATE_BPS);
      return true;
    };

    /**
     * Publishes a local SDP offer (normal or ICE restart) onto this peer's exclusive slot
     * (`descA` or `descB`) inside `/rooms/{code}/voiceSignals/{pairKey}`.
     */
    const sendLocalOffer = async (
      entry: PeerMeshEntry,
      pc: RTCPeerConnection,
      iceRestart: boolean,
    ) => {
      if (cancelled || entry.pc !== pc || pc.signalingState === 'closed') return;
      if (entry.makingOffer) return;

      entry.makingOffer = true;
      if (iceRestart) {
        entry.iceRestartInFlight = true;
        entry.isReconnecting = true;
        entry.status = 'reconnecting';
        syncAggregateReactState();
      }

      try {
        if (iceRestart) {
          const currentStream = localStreamHolderRef.current.current;
          if (!hasLiveAudioTrack(currentStream)) {
            const freshStream = await ensureLocalAudioRef.current();
            if (cancelled || entry.pc !== pc) return;
            if (freshStream && hasLiveAudioTrack(freshStream)) {
              await attachOrReplaceLiveTrackOnPc(entry, pc, freshStream);
            }
          }
          if (pc.signalingState === 'have-local-offer') {
            try {
              await pc.setLocalDescription({ type: 'rollback' });
            } catch {
              // Some browsers accept direct re-offer
            }
          }
          if (cancelled || entry.pc !== pc) return;
          if (entry.localIceFlushTimer !== null) {
            window.clearTimeout(entry.localIceFlushTimer);
            entry.localIceFlushTimer = null;
          }
          entry.localIceBatch = [];
          entry.localIceSentCount = 0;
          entry.pendingCandidates = [];
          entry.seenCandidates.clear();
        }

        if (iceRestart) {
          try {
            (pc as RTCPeerConnection & { restartIce?: () => void }).restartIce?.();
          } catch {
            // Safe fallback when browser handles ICE restart via createOffer options only
          }
        }
        const offer = await pc.createOffer(iceRestart ? { iceRestart: true } : undefined);
        if (cancelled || entry.pc !== pc || !offer.sdp) return;

        // Guard against race if remote offer arrived mid-createOffer
        if (pc.signalingState !== 'stable' && !iceRestart) {
          return;
        }

        const tunedSdp = tuneOpusSdp(offer.sdp);
        await pc.setLocalDescription({ type: 'offer', sdp: tunedSdp });
        if (cancelled || entry.pc !== pc) return;

        await applyAudioSenderTuning(pc, AUDIO_MAX_BITRATE_BPS);

        const descField = entry.localSlot === 'A' ? 'descA' : 'descB';
        const candsField = entry.localSlot === 'A' ? 'candsA' : 'candsB';
        const initialCandidates = entry.localIceBatch.splice(0, MAX_CANDIDATES_PER_SIDE);
        entry.localIceSentCount = initialCandidates.length;

        const nowTs = Date.now();
        const descPayload: VoiceSignalDesc = {
          type: 'offer',
          sdp: tunedSdp.slice(0, 20000),
          ts: nowTs,
          from: effectiveLocalPlayerId,
          ...(iceRestart ? { iceRestart: true } : {}),
        };

        await setDoc(
          getSignalDocRef(entry.pairKey),
          {
            pairKey: entry.pairKey,
            sessionTs: nowTs,
            [descField]: descPayload,
            [candsField]: initialCandidates,
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        );

        if (!cancelled && entry.pc === pc && entry.localIceBatch.length > 0) {
          void flushEntryLocalCandidates(entry, pc);
        }
      } catch (err) {
        console.warn(`[useVoiceCall][${entry.pairKey}] Offer send failed:`, err);
        if (!cancelled && peersRef.current.get(entry.pairKey) === entry && iceRestart) {
          entry.isReconnecting = false;
          updateEntryDerivedStatus(entry, entry.prevBytesReceived, entry.prevBytesReceived);
        }
      } finally {
        entry.makingOffer = false;
        if (iceRestart) {
          entry.iceRestartInFlight = false;
        }
      }
    };

    /**
     * Official W3C Perfect Negotiation handler for an incoming remote SDP description (`offer` or `answer`).
     */
    const handleRemoteDescription = async (
      entry: PeerMeshEntry,
      remoteDesc: VoiceSignalDesc,
      remoteCands: string[],
    ) => {
      const pc = entry.pc;
      if (cancelled || !pc || pc.signalingState === 'closed') return;
      if (remoteDesc.from === effectiveLocalPlayerId) return;
      if (remoteDesc.ts <= entry.lastAppliedRemoteDescTs) return;
      if (!isFreshVoiceSignal(remoteDesc.ts, entry.minSessionTs)) return;

      const readyForOffer =
        !entry.makingOffer &&
        (pc.signalingState === 'stable' || entry.isSettingRemoteAnswerPending);
      const offerCollision = remoteDesc.type === 'offer' && !readyForOffer;

      entry.ignoreOffer = !entry.polite && offerCollision;
      if (entry.ignoreOffer) {
        return;
      }

      if (remoteDesc.type === 'answer' && pc.signalingState !== 'have-local-offer') {
        return;
      }

      entry.lastAppliedRemoteDescTs = remoteDesc.ts;

      if (remoteDesc.type === 'offer' && remoteDesc.iceRestart) {
        entry.isReconnecting = true;
        entry.status = 'reconnecting';
        entry.seenCandidates.clear();
        entry.pendingCandidates = [];
        entry.localIceBatch = [];
        entry.localIceSentCount = 0;
        syncAggregateReactState();
      }

      try {
        entry.isSettingRemoteAnswerPending = remoteDesc.type === 'answer';

        if (remoteDesc.type === 'offer' && pc.signalingState !== 'stable') {
          try {
            await pc.setLocalDescription({ type: 'rollback' });
          } catch {
            // Modern browsers perform implicit rollback during setRemoteDescription(offer)
          }
        }

        await pc.setRemoteDescription(
          new RTCSessionDescription({ type: remoteDesc.type, sdp: remoteDesc.sdp }),
        );
        entry.isSettingRemoteAnswerPending = false;
        if (cancelled || entry.pc !== pc) return;

        entry.hasRemoteDescription = true;

        // Immediately ingest and flush queued remote ICE candidates in FIFO order
        ingestEntryRemoteCandidates(entry, pc, remoteCands);
        await flushEntryPendingRemoteCandidates(entry, pc);
        if (cancelled || entry.pc !== pc) return;

        if (remoteDesc.type === 'offer') {
          const curStream = localStreamHolderRef.current.current;
          if (!hasLiveAudioTrack(curStream)) {
            const freshStream = await ensureLocalAudioRef.current();
            if (cancelled || entry.pc !== pc) return;
            if (freshStream && hasLiveAudioTrack(freshStream)) {
              await attachOrReplaceLiveTrackOnPc(entry, pc, freshStream);
            }
          }

          const answer = await pc.createAnswer();
          if (cancelled || entry.pc !== pc || !answer.sdp) return;
          const tunedSdp = tuneOpusSdp(answer.sdp);
          await pc.setLocalDescription({ type: 'answer', sdp: tunedSdp });
          if (cancelled || entry.pc !== pc) return;

          await applyAudioSenderTuning(pc, AUDIO_MAX_BITRATE_BPS);

          const descField = entry.localSlot === 'A' ? 'descA' : 'descB';
          const candsField = entry.localSlot === 'A' ? 'candsA' : 'candsB';
          const initialCandidates = entry.localIceBatch.splice(0, MAX_CANDIDATES_PER_SIDE);
          entry.localIceSentCount = initialCandidates.length;

          const answerPayload: VoiceSignalDesc = {
            type: 'answer',
            sdp: tunedSdp.slice(0, 20000),
            ts: Date.now(),
            from: effectiveLocalPlayerId,
          };

          await setDoc(
            getSignalDocRef(entry.pairKey),
            {
              pairKey: entry.pairKey,
              [descField]: answerPayload,
              ...(remoteDesc.iceRestart
                ? { [candsField]: initialCandidates }
                : initialCandidates.length > 0
                  ? { [candsField]: arrayUnion(...initialCandidates) }
                  : {}),
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          );
        }

        if (!cancelled && entry.pc === pc && entry.localIceBatch.length > 0) {
          void flushEntryLocalCandidates(entry, pc);
        }
        updateEntryDerivedStatus(entry, entry.prevBytesReceived, entry.prevBytesReceived);
      } catch (err) {
        entry.isSettingRemoteAnswerPending = false;
        console.warn(`[useVoiceCall][${entry.pairKey}] Perfect Negotiation failed:`, err);
      }
    };

    const triggerSinglePeerRestart = (
      entry: PeerMeshEntry,
      reason: string,
      forceIgnoreLimit = false,
    ) => {
      if (cancelled || peersRef.current.get(entry.pairKey) !== entry) return;
      const now = Date.now();

      if (!forceIgnoreLimit) {
        if (entry.restartLimiter.isExhausted()) {
          entry.isReconnecting = false;
          updateEntryDerivedStatus(entry, entry.prevBytesReceived, entry.prevBytesReceived);
          return;
        }
        const waitMs = entry.restartLimiter.msUntilNextAllowed(now);
        if (waitMs > 0) {
          entry.isReconnecting = true;
          entry.status = 'reconnecting';
          syncAggregateReactState();
          if (entry.cooldownRetryTimer === null) {
            entry.cooldownRetryTimer = window.setTimeout(() => {
              entry.cooldownRetryTimer = null;
              if (cancelled || peersRef.current.get(entry.pairKey) !== entry) return;
              const currentPc = entry.pc;
              if (
                currentPc &&
                (currentPc.iceConnectionState === 'disconnected' ||
                  currentPc.iceConnectionState === 'failed' ||
                  currentPc.iceConnectionState === 'closed')
              ) {
                triggerSinglePeerRestart(entry, `${reason}-after-cooldown`, false);
              }
            }, waitMs + 50);
          }
          return;
        }
        entry.restartLimiter.recordAttempt(now);
      }

      entry.isReconnecting = true;
      entry.status = 'reconnecting';
      syncAggregateReactState();

      const pc = entry.pc;
      if (!pc || pc.signalingState === 'closed') {
        void initializePeerPc(entry);
        return;
      }

      if (!entry.polite) {
        void sendLocalOffer(entry, pc, true);
      } else {
        // Nudge impolite peer AND also initiate Perfect Negotiation ICE restart directly if needed
        onRequestHostRenegotiateRef.current?.(entry.pairKey);
        void sendLocalOffer(entry, pc, true);
      }
    };

    const createFreshPcForEntry = (
      entry: PeerMeshEntry,
      iceServers: RTCIceServer[],
    ): RTCPeerConnection => {
      closePeerEntryPc(entry);

      const pc = new RTCPeerConnection({
        iceServers,
        iceCandidatePoolSize: ICE_CANDIDATE_POOL_SIZE,
      });
      entry.pc = pc;

      pc.onnegotiationneeded = () => {
        if (cancelled || entry.pc !== pc) return;
        // Impolite peer initiates offers immediately; polite peer also negotiates cleanly on track upgrade
        if (!entry.polite || entry.hasRemoteDescription) {
          void sendLocalOffer(entry, pc, false);
        }
      };

      pc.onicecandidate = (event) => {
        if (cancelled || entry.pc !== pc || !event.candidate) return;
        const json = serializeVoiceCandidate(event.candidate);
        if (!json) return;
        entry.localIceBatch.push(json);
        scheduleEntryLocalCandidateFlush(entry, pc);
      };

      pc.ontrack = (event) => {
        if (cancelled || entry.pc !== pc) return;
        if (event.track && event.track.kind !== 'audio') return;
        const stream =
          event.streams?.[0] ||
          (typeof MediaStream !== 'undefined' && event.track
            ? new MediaStream([event.track])
            : null);
        if (!stream) return;

        entry.remoteStream = stream;
        const audioEl = getAudioElementForSeat(entry.remoteSeat);
        const attemptAudioPlay = () => {
          if (!audioEl || cancelled || entry.pc !== pc) return;
          if (audioEl.srcObject !== stream) {
            audioEl.srcObject = stream;
          }
          applyVoiceGainToElement(audioEl);
          audioEl
            .play()
            .then(() => {
              if (!cancelled) {
                const blocked = getAllAudioElements().some(
                  (el) => Boolean(el.srcObject) && hasLiveAudioTrack(el.srcObject) && el.paused,
                );
                setAudioAutoplayBlocked(blocked);
              }
            })
            .catch(() => {
              if (!cancelled) setAudioAutoplayBlocked(true);
            });
        };

        if (audioEl) {
          attemptAudioPlay();
        }
        if (event.track) {
          event.track.onunmute = () => {
            attemptAudioPlay();
          };
        }
        syncAggregateReactState();
      };

      const scheduleSinglePeerHardRecreate = () => {
        if (entry.hardRecreateTimer !== null) return;
        entry.hardRecreateTimer = window.setTimeout(() => {
          entry.hardRecreateTimer = null;
          if (cancelled || entry.pc !== pc || peersRef.current.get(entry.pairKey) !== entry) return;
          const stillUnhealthy =
            pc.iceConnectionState === 'disconnected' ||
            pc.iceConnectionState === 'failed' ||
            pc.iceConnectionState === 'closed' ||
            pc.connectionState === 'disconnected' ||
            pc.connectionState === 'failed' ||
            pc.connectionState === 'closed';
          if (stillUnhealthy) {
            entry.restartLimiter.reset();
            entry.minSessionTs = Date.now() - 1_000;
            entry.isReconnecting = true;
            entry.status = 'reconnecting';
            syncAggregateReactState();
            void initializePeerPc(entry);
          }
        }, PEER_HARD_RECREATE_MS);
      };

      pc.oniceconnectionstatechange = () => {
        if (cancelled || entry.pc !== pc) return;
        const ice = pc.iceConnectionState;

        if (ice === 'connected' || ice === 'completed') {
          if (entry.disconnectGraceTimer !== null) {
            window.clearTimeout(entry.disconnectGraceTimer);
            entry.disconnectGraceTimer = null;
          }
          if (entry.hardRecreateTimer !== null) {
            window.clearTimeout(entry.hardRecreateTimer);
            entry.hardRecreateTimer = null;
          }
          if (entry.cooldownRetryTimer !== null) {
            window.clearTimeout(entry.cooldownRetryTimer);
            entry.cooldownRetryTimer = null;
          }
          entry.disconnectedSinceMs = null;
          entry.isReconnecting = false;
          entry.restartLimiter.reset();
          if (entry.connectedSinceMs === null) {
            entry.connectedSinceMs = Date.now();
          }
          void applyAudioSenderTuning(pc, AUDIO_MAX_BITRATE_BPS);

          const audioEl = getAudioElementForSeat(entry.remoteSeat);
          if (
            audioEl &&
            audioEl.srcObject &&
            hasLiveAudioTrack(audioEl.srcObject) &&
            audioEl.paused
          ) {
            applyVoiceGainToElement(audioEl);
            audioEl
              .play()
              .then(() => {
                if (!cancelled) {
                  const blocked = getAllAudioElements().some(
                    (el) => Boolean(el.srcObject) && hasLiveAudioTrack(el.srcObject) && el.paused,
                  );
                  setAudioAutoplayBlocked(blocked);
                }
              })
              .catch(() => {
                if (!cancelled) setAudioAutoplayBlocked(true);
              });
          }
        } else if (ice === 'disconnected') {
          entry.connectedSinceMs = null;
          entry.speaking = false;
          if (entry.disconnectedSinceMs === null) {
            entry.disconnectedSinceMs = Date.now();
          }
          if (entry.disconnectGraceTimer === null) {
            entry.disconnectGraceTimer = window.setTimeout(() => {
              entry.disconnectGraceTimer = null;
              if (cancelled || entry.pc !== pc) return;
              if (
                pc.iceConnectionState === 'disconnected' ||
                pc.iceConnectionState === 'failed' ||
                pc.connectionState === 'disconnected' ||
                pc.connectionState === 'failed'
              ) {
                triggerSinglePeerRestart(entry, 'disconnected-grace-expired', false);
              }
            }, DISCONNECT_GRACE_MS);
          }
          scheduleSinglePeerHardRecreate();
        } else if (ice === 'failed') {
          if (entry.disconnectGraceTimer !== null) {
            window.clearTimeout(entry.disconnectGraceTimer);
            entry.disconnectGraceTimer = null;
          }
          entry.connectedSinceMs = null;
          entry.speaking = false;
          triggerSinglePeerRestart(entry, 'ice-failed', false);
          scheduleSinglePeerHardRecreate();
        } else if (ice === 'closed') {
          if (entry.disconnectGraceTimer !== null) {
            window.clearTimeout(entry.disconnectGraceTimer);
            entry.disconnectGraceTimer = null;
          }
          if (entry.hardRecreateTimer !== null) {
            window.clearTimeout(entry.hardRecreateTimer);
            entry.hardRecreateTimer = null;
          }
          entry.connectedSinceMs = null;
          entry.isReconnecting = false;
          entry.speaking = false;
        }

        updateEntryDerivedStatus(entry, entry.prevBytesReceived, entry.prevBytesReceived);
      };

      pc.onconnectionstatechange = () => {
        if (cancelled || entry.pc !== pc) return;
        const conn = pc.connectionState;
        if (conn === 'connected') {
          if (entry.hardRecreateTimer !== null) {
            window.clearTimeout(entry.hardRecreateTimer);
            entry.hardRecreateTimer = null;
          }
        } else if (conn === 'failed') {
          if (entry.disconnectGraceTimer !== null) {
            window.clearTimeout(entry.disconnectGraceTimer);
            entry.disconnectGraceTimer = null;
          }
          entry.connectedSinceMs = null;
          entry.speaking = false;
          triggerSinglePeerRestart(entry, 'pc-connection-failed', false);
          scheduleSinglePeerHardRecreate();
        } else if (conn === 'disconnected') {
          if (entry.disconnectedSinceMs === null) {
            entry.disconnectedSinceMs = Date.now();
          }
          if (entry.disconnectGraceTimer === null) {
            entry.disconnectGraceTimer = window.setTimeout(() => {
              entry.disconnectGraceTimer = null;
              if (cancelled || entry.pc !== pc) return;
              if (
                pc.connectionState === 'disconnected' ||
                pc.connectionState === 'failed' ||
                pc.iceConnectionState === 'disconnected' ||
                pc.iceConnectionState === 'failed'
              ) {
                triggerSinglePeerRestart(entry, 'pc-disconnected-grace-expired', false);
              }
            }, DISCONNECT_GRACE_MS);
          }
          scheduleSinglePeerHardRecreate();
        }
      };

      return pc;
    };

    const initializePeerPc = async (entry: PeerMeshEntry) => {
      entry.status = 'negotiating';
      syncAggregateReactState();

      const [iceServers, acquiredStream] = await Promise.all([
        getResolvedIceServers(),
        ensureLocalAudioRef.current(),
      ]);
      const stream = acquiredStream ?? localStreamHolderRef.current.current;
      if (cancelled || peersRef.current.get(entry.pairKey) !== entry) return;

      const pc = createFreshPcForEntry(entry, iceServers);
      const hasOutboundAudio = attachAudioOrRecvOnly(pc, stream, micMutedHolderRef.current.current);
      entry.attachedOutboundAudio = hasOutboundAudio;

      // Impolite peer guarantees an initial offer even if addTransceiver doesn't fire onnegotiationneeded
      if (!entry.polite) {
        entry.initialOfferTimer = window.setTimeout(() => {
          entry.initialOfferTimer = null;
          if (cancelled || entry.pc !== pc) return;
          if (pc.signalingState === 'stable' && !entry.makingOffer && !entry.hasRemoteDescription) {
            void sendLocalOffer(entry, pc, false);
          }
        }, 60);
      }

      // Attach isolated per-pair Firestore listener ONCE per peer entry
      if (!entry.unsubSignal) {
        entry.unsubSignal = onSnapshot(
          getSignalDocRef(entry.pairKey),
          (snap) => {
            if (cancelled || peersRef.current.get(entry.pairKey) !== entry) return;
            if (!snap.exists()) return;
            const parsed = parseVoiceSignalPairDoc(snap.data());
            if (!parsed) return;

            const remoteDesc = entry.localSlot === 'A' ? parsed.descB : parsed.descA;
            const remoteCands = entry.localSlot === 'A' ? parsed.candsB : parsed.candsA;

            if (remoteDesc) {
              void handleRemoteDescription(entry, remoteDesc, remoteCands);
            } else if (entry.pc && remoteCands.length > 0) {
              ingestEntryRemoteCandidates(entry, entry.pc, remoteCands);
            }
          },
          (err) => {
            console.warn(`[useVoiceCall][${entry.pairKey}] Signal listener warning:`, err);
          },
        );
      }
    };

    triggerPeerRestartRef.current = (pairKey, reason, forceIgnoreLimit = false) => {
      if (pairKey) {
        const target = peersRef.current.get(pairKey);
        if (target) {
          triggerSinglePeerRestart(target, reason, forceIgnoreLimit);
        }
        return;
      }
      for (const entry of peersRef.current.values()) {
        triggerSinglePeerRestart(entry, reason, forceIgnoreLimit);
      }
    };

    fullReconnectMeshRef.current = async () => {
      if (cancelled) return;
      iceServersCacheRef.current = null;
      const now = Date.now();
      const entries = [...peersRef.current.values()];
      if (entries.length === 0) {
        reconcilePeersRef.current(remotePeersRef.current);
        return;
      }
      for (const entry of entries) {
        entry.restartLimiter.reset();
        entry.minSessionTs = now;
        entry.isReconnecting = true;
        entry.status = 'reconnecting';
      }
      syncAggregateReactState();
      for (const entry of entries) {
        const pc = entry.pc;
        if (!pc || pc.signalingState === 'closed') {
          void initializePeerPc(entry);
        } else {
          void sendLocalOffer(entry, pc, true);
        }
      }
    };

    syncLocalTrackToAllPeersRef.current = async (stream: MediaStream) => {
      if (cancelled || !hasLiveAudioTrack(stream)) return;
      for (const entry of peersRef.current.values()) {
        const pc = entry.pc;
        if (!pc || pc.signalingState === 'closed') continue;
        const needsRenegotiation = await attachOrReplaceLiveTrackOnPc(entry, pc, stream);
        if (needsRenegotiation) {
          void sendLocalOffer(entry, pc, false);
        }
      }
    };

    replaceLocalTrackHotRef.current = async (newTrack: MediaStreamTrack, stream: MediaStream) => {
      if (cancelled || newTrack.readyState !== 'live') return;
      newTrack.enabled = !micMutedHolderRef.current.current;
      for (const entry of peersRef.current.values()) {
        const pc = entry.pc;
        if (!pc || pc.signalingState === 'closed') continue;
        const senders = typeof pc.getSenders === 'function' ? pc.getSenders() : [];
        const audioSender = senders.find((s) => s.track?.kind === 'audio');
        if (audioSender && typeof audioSender.replaceTrack === 'function') {
          try {
            await audioSender.replaceTrack(newTrack);
            entry.attachedOutboundAudio = true;
            await applyAudioSenderTuning(pc, AUDIO_MAX_BITRATE_BPS);
            continue;
          } catch {
            // Fall back to full track sync below
          }
        }
        const needsRenegotiation = await attachOrReplaceLiveTrackOnPc(entry, pc, stream);
        if (needsRenegotiation) {
          void sendLocalOffer(entry, pc, false);
        }
      }
    };

    /**
     * Incremental mesh reconciliation:
     * - Keeps existing healthy PeerConnections 100% untouched when new players join!
     * - Closes ONLY peers that left the room.
     * - Initializes ONLY newly joined peers.
     */
    const reconcilePeers = (peers: VoiceRemotePeer[]) => {
      if (cancelled) return;
      const desiredPairKeys = new Set<string>();

      for (const remotePeer of peers) {
        if (remotePeer.id === effectiveLocalPlayerId) continue;
        const pairKey = getVoiceSignalPairKey(effectiveLocalPlayerId, remotePeer.id);
        desiredPairKeys.add(pairKey);

        const existing = peersRef.current.get(pairKey);
        if (existing) {
          // Keep live PeerConnection untouched; update seat metadata if needed
          existing.remoteSeat = remotePeer.seat;
          continue;
        }

        const polite = isPolitePeer(effectiveLocalPlayerId, remotePeer.id);
        const localSlot = getLocalSignalSlot(effectiveLocalPlayerId, remotePeer.id);
        const entry = createEmptyPeerEntry(
          pairKey,
          remotePeer.id,
          remotePeer.seat,
          polite,
          localSlot,
          Date.now(),
        );
        peersRef.current.set(pairKey, entry);
        void initializePeerPc(entry);
      }

      for (const [pairKey, entry] of [...peersRef.current.entries()]) {
        if (!desiredPairKeys.has(pairKey)) {
          teardownSinglePeer(entry);
          peersRef.current.delete(pairKey);
        }
      }

      syncAggregateReactState();
    };

    reconcilePeersRef.current = reconcilePeers;

    // Initial peer reconciliation
    reconcilePeers(remotePeersRef.current);

    // Poll `pc.getStats()` every 1.5s across all active peers for inbound audio verification & speaking indicators
    statsInterval = window.setInterval(() => {
      if (cancelled) return;
      for (const entry of peersRef.current.values()) {
        const pc = entry.pc;
        if (!pc || pc.signalingState === 'closed') continue;
        void pc
          .getStats()
          .then((report) => {
            if (cancelled || entry.pc !== pc) return;
            const stats = extractInboundAudioStats(report);
            const prevBytes = entry.prevBytesReceived;
            if (stats.bytesReceived > prevBytes && stats.bytesReceived > 0) {
              entry.hasEverReceivedAudio = true;
            }
            entry.prevBytesReceived = stats.bytesReceived;
            entry.isRelay = stats.isRelay;
            entry.speaking = stats.audioLevel > 0.025;
            updateEntryDerivedStatus(entry, stats.bytesReceived, prevBytes);
          })
          .catch(() => {});
      }
    }, STATS_POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      if (statsInterval !== null) {
        window.clearInterval(statsInterval);
      }
      teardownAllPeers();
      reconcilePeersRef.current = () => {};
      triggerPeerRestartRef.current = () => {};
      fullReconnectMeshRef.current = async () => {};
      syncLocalTrackToAllPeersRef.current = async () => {};
      replaceLocalTrackHotRef.current = async () => {};
    };
    // STRICTLY [roomCode, effectiveLocalPlayerId, effectiveVoiceEnabled] — ZERO game/UI dependencies!
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomCode, effectiveLocalPlayerId, effectiveVoiceEnabled]);

  // Incremental peer reconciliation ONLY when sorted `peerIdsKey` actually changes
  useEffect(() => {
    if (!effectiveVoiceEnabled || !roomCode) return;
    reconcilePeersRef.current(remotePeersRef.current);
  }, [roomCode, effectiveLocalPlayerId, effectiveVoiceEnabled, peerIdsKey]);

  return {
    voiceStatus,
    connectedPeerCount,
    totalPeerCount: effectiveRemotePeers.length,
    remoteStream,
    remoteSpeaking,
    remoteSpeakingBySeat,
    audioAutoplayBlocked,
    unlockRemoteAudio,
    retryVoiceCall,
    reconnectVoice,
    refreshVoiceAudio,
    replaceLocalAudioTrack,
    handleHostRenegotiationRequest,
    notifyLocalMicGranted,
  };
}
