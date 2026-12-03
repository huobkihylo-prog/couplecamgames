import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import {
  arrayUnion,
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import type {
  RoomRole,
  RoomSeatIndex,
  RoomVoiceSignaling,
  VoiceConnectionStatus,
} from '../types/duoplay';
import {
  aggregateMeshVoiceStatus,
  applyAudioSenderTuning,
  attachAudioOrRecvOnly,
  AUDIO_MAX_BITRATE_BPS,
  deriveVoiceConnectionStatus,
  DISCONNECT_GRACE_MS,
  extractInboundAudioStats,
  generateVoiceSessionId,
  getVoicePairKey,
  ICE_CANDIDATE_POOL_SIZE,
  IceRestartLimiter,
  isPairOfferer,
  parseRoomVoiceField,
  parseRoomVoicePairs,
  parseVoiceCandidate,
  resolveVoiceIceServers,
  serializeVoiceCandidate,
  tuneOpusSdp,
} from '../services/voiceCallLogic';

export interface UseVoiceCallOptions {
  roomCode: string;
  role: RoomRole;
  localSeat?: RoomSeatIndex;
  remoteSeats?: RoomSeatIndex[];
  inDuoRoom: boolean;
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
  remoteStream: MediaStream | null;
  remoteSpeaking: boolean;
  remoteSpeakingBySeat: Record<number, boolean>;
  audioAutoplayBlocked: boolean;
  unlockRemoteAudio: () => Promise<void>;
  retryVoiceCall: () => void;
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
  remoteSeat: RoomSeatIndex;
  isOfferer: boolean;
  pc: RTCPeerConnection | null;
  remoteStream: MediaStream | null;
  pendingCandidates: RTCIceCandidateInit[];
  seenCandidates: Set<string>;
  localIceBatch: string[];
  localIceSentCount: number;
  localIceFlushTimer: number | null;
  voiceDocReady: boolean;
  activeSessionId: string;
  restartNonce: number;
  appliedOfferKey: string;
  appliedAnswerKey: string;
  hasRemoteDescription: boolean;
  attachedOutboundAudio: boolean;
  disconnectGraceTimer: number | null;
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
const ICE_BATCH_FLUSH_MS = 120;
const MAX_CANDIDATES_PER_SIDE = 75;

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
  remoteSeat: RoomSeatIndex,
  isOfferer: boolean,
): PeerMeshEntry {
  return {
    pairKey,
    remoteSeat,
    isOfferer,
    pc: null,
    remoteStream: null,
    pendingCandidates: [],
    seenCandidates: new Set<string>(),
    localIceBatch: [],
    localIceSentCount: 0,
    localIceFlushTimer: null,
    voiceDocReady: false,
    activeSessionId: '',
    restartNonce: 0,
    appliedOfferKey: '',
    appliedAnswerKey: '',
    hasRemoteDescription: false,
    attachedOutboundAudio: false,
    disconnectGraceTimer: null,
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
 * 1. Mounted ONCE at the root RoomProvider alongside persistent hidden `<audio>` elements
 *    (one per remote seat, max 3 simultaneous peer connections per device).
 *    NEVER reacts to `gameState`, `monopolyState`, `chat`, or the full `roomData` object.
 * 2. Adding a 3rd or 4th player reconciles ONLY the new pairwise peer connections without
 *    interrupting existing live voice connections!
 * 3. Stores pairwise signaling directly inside `rooms/{code}.voicePairs.{pairKey}` (keys
 *    `"0_1"`, `"0_2"`, `"0_3"`, `"1_2"`, `"1_3"`, `"2_3"`, lower seat creates offer, higher answers)
 *    via `updateDoc` + `arrayUnion`.
 * 4. Preserves all Wi-Fi & 4G/5G hardening: Metered TURN (`VITE_METERED_API_URL`, 4s timeout),
 *    `iceCandidatePoolSize: 4`, Opus FEC+DTX, 28kbps cap, 2500ms disconnect grace, silent in-place
 *    ICE restart, `online`/`visibilitychange` recovery, Screen Wake Lock, and autoplay unlock.
 */
export function useVoiceCall({
  roomCode,
  role,
  localSeat,
  remoteSeats,
  inDuoRoom,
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

  const effectiveRemoteSeats = useMemo<RoomSeatIndex[]>(() => {
    if (Array.isArray(remoteSeats)) {
      return [...new Set(remoteSeats)]
        .filter((s): s is RoomSeatIndex => s !== effectiveLocalSeat && s >= 0 && s <= 3)
        .sort((a, b) => a - b);
    }
    if (bothPlayersPresent) {
      return [effectiveLocalSeat === 0 ? 1 : 0];
    }
    return [];
  }, [remoteSeats, bothPlayersPresent, effectiveLocalSeat]);

  const remoteSeatsKey = effectiveRemoteSeats.join(',');

  const [voiceStatus, setVoiceStatus] = useState<VoiceConnectionStatus>('idle');
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [remoteSpeaking, setRemoteSpeaking] = useState<boolean>(false);
  const [remoteSpeakingBySeat, setRemoteSpeakingBySeat] = useState<Record<number, boolean>>({});
  const [audioAutoplayBlocked, setAudioAutoplayBlocked] = useState<boolean>(false);
  const [manualRetryNonce, setManualRetryNonce] = useState<number>(0);

  // Core mutable WebRTC mesh state strictly in refs
  const peersRef = useRef<Map<string, PeerMeshEntry>>(new Map());
  const latestVoicePairsRef = useRef<Record<string, RoomVoiceSignaling>>({});
  const iceServersCacheRef = useRef<RTCIceServer[] | null>(null);
  const wakeLockRef = useRef<ScreenWakeLockSentinel | null>(null);

  // Stable refs for callbacks & dynamic values so they NEVER trigger peer teardown
  const ensureLocalAudioRef = useRef(ensureLocalAudio);
  ensureLocalAudioRef.current = ensureLocalAudio;
  const onRequestHostRenegotiateRef = useRef(onRequestHostRenegotiate);
  onRequestHostRenegotiateRef.current = onRequestHostRenegotiate;
  const localSeatRef = useRef<RoomSeatIndex>(effectiveLocalSeat);
  localSeatRef.current = effectiveLocalSeat;
  const remoteSeatsRef = useRef<RoomSeatIndex[]>(effectiveRemoteSeats);
  remoteSeatsRef.current = effectiveRemoteSeats;
  const inDuoRoomRef = useRef<boolean>(inDuoRoom);
  inDuoRoomRef.current = inDuoRoom;
  const remoteAudioElRef = useRef(remoteAudioRef);
  remoteAudioElRef.current = remoteAudioRef;
  const remoteAudioMapRef = useRef(remoteAudioRefs);
  remoteAudioMapRef.current = remoteAudioRefs;
  const localStreamHolderRef = useRef(localStreamRef);
  localStreamHolderRef.current = localStreamRef;
  const micMutedHolderRef = useRef(micMutedRef);
  micMutedHolderRef.current = micMutedRef;
  const voiceVolumeRef = useRef<number>(Math.max(0, Math.min(1, Number.isFinite(voiceVolume) ? voiceVolume : 1)));
  voiceVolumeRef.current = Math.max(0, Math.min(1, Number.isFinite(voiceVolume) ? voiceVolume : 1));
  const voiceMutedRef = useRef<boolean>(Boolean(voiceMuted));
  voiceMutedRef.current = Boolean(voiceMuted);

  // Actions bound inside active room effect
  const reconcilePeersRef = useRef<(seats: RoomSeatIndex[]) => void>(() => {});
  const triggerPeerRestartRef = useRef<
    (pairKey: string | null, reason: string, forceIgnoreLimit?: boolean) => void
  >(() => {});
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
   * Manual retry on Voice Blocked: resets restart budgets, refreshes Metered TURN, unlocks audio,
   * and triggers clean reconnect across all active peers.
   */
  const retryVoiceCall = useCallback((): void => {
    void unlockRemoteAudio();
    if (remoteSeatsRef.current.length === 0) return;
    iceServersCacheRef.current = null;
    setVoiceStatus('reconnecting');

    if (peersRef.current.size === 0) {
      setManualRetryNonce((n) => n + 1);
      return;
    }

    for (const entry of peersRef.current.values()) {
      entry.restartLimiter.reset();
      entry.isReconnecting = true;
    }
    triggerPeerRestartRef.current(null, 'manual-retry', true);
  }, [unlockRemoteAudio]);

  /**
   * Soft "Refresh Audio" action from AudioSettingsPopover:
   * Resumes remote `<audio>` elements and triggers ICE restart ONLY for stalled/failed peers,
   * never dropping healthy live calls or kicking the player out of the room.
   */
  const refreshVoiceAudio = useCallback(async (): Promise<void> => {
    await unlockRemoteAudio();
    if (remoteSeatsRef.current.length === 0) return;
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
   * `RTCRtpSender.replaceTrack(newTrack)` without dropping or renegotiating live calls.
   */
  const replaceLocalAudioTrack = useCallback(
    async (newTrack: MediaStreamTrack, stream: MediaStream): Promise<void> => {
      if (remoteSeatsRef.current.length === 0) return;
      await replaceLocalTrackHotRef.current(newTrack, stream);
    },
    [],
  );

  /**
   * Invoked when a remote answerer sends `ICE_RESTART_REQ` (optionally scoped to `pairKey`).
   * Only the offerer of that pair performs the in-place ICE restart.
   */
  const handleHostRenegotiationRequest = useCallback((pairKey?: string): void => {
    if (remoteSeatsRef.current.length === 0) return;
    triggerPeerRestartRef.current(pairKey ?? null, 'remote-requested', true);
  }, []);

  /**
   * Called when user grants microphone permission AFTER joining in `recvonly` mode
   * OR when a mobile OS ended track is re-acquired.
   */
  const notifyLocalMicGranted = useCallback((): void => {
    if (remoteSeatsRef.current.length === 0) return;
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
  }, [inDuoRoom, getAllAudioElements]);

  // Re-attempt audio.play() seamlessly on any user tap while mobile autoplay is blocked
  useEffect(() => {
    if (!audioAutoplayBlocked) return;
    const onPointerDown = () => {
      void unlockRemoteAudio();
    };
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [audioAutoplayBlocked, unlockRemoteAudio]);

  // Screen Wake Lock + `online` / `visibilitychange` mobile recovery while in a multiplayer room
  useEffect(() => {
    if (!inDuoRoom || typeof window === 'undefined') return;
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
      if (!active || !inDuoRoomRef.current) return;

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

      // Trigger silent ICE restart for any unhealthy peer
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
  }, [inDuoRoom, getAllAudioElements]);

  // Core room-scoped mesh lifecycle (NEVER depends on gameState, monopolyState, chat, or roomData!)
  useEffect(() => {
    let cancelled = false;
    let unsubRoom: Unsubscribe | null = null;
    let statsInterval: number | null = null;

    const clearEntryTimers = (entry: PeerMeshEntry) => {
      if (entry.localIceFlushTimer !== null) {
        window.clearTimeout(entry.localIceFlushTimer);
        entry.localIceFlushTimer = null;
      }
      if (entry.disconnectGraceTimer !== null) {
        window.clearTimeout(entry.disconnectGraceTimer);
        entry.disconnectGraceTimer = null;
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
      entry.voiceDocReady = false;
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

    const syncAggregateReactState = () => {
      if (cancelled) return;
      const entries = [...peersRef.current.values()];
      const hasRemotes = remoteSeatsRef.current.length > 0;
      const nextStatus = aggregateMeshVoiceStatus(
        entries.map((e) => e.status),
        inDuoRoomRef.current,
        hasRemotes,
      );
      setVoiceStatus(nextStatus);

      const firstStream = entries.find((e) => e.remoteStream !== null)?.remoteStream ?? null;
      setRemoteStream(firstStream);

      const speakingMap: Record<number, boolean> = {};
      let anySpeaking = false;
      for (const e of entries) {
        speakingMap[e.remoteSeat] = e.speaking;
        if (e.speaking) anySpeaking = true;
      }
      setRemoteSpeaking(anySpeaking);
      setRemoteSpeakingBySeat(speakingMap);
    };

    const teardownAllPeers = () => {
      for (const entry of peersRef.current.values()) {
        closePeerEntryPc(entry);
      }
      peersRef.current.clear();
      latestVoicePairsRef.current = {};
      setRemoteStream(null);
      setRemoteSpeaking(false);
      setRemoteSpeakingBySeat({});
      setAudioAutoplayBlocked(false);
    };

    // Case 1: Not in a multiplayer room (Lobby or Solo AI)
    if (!inDuoRoom || !roomCode) {
      teardownAllPeers();
      iceServersCacheRef.current = null;
      reconcilePeersRef.current = () => {};
      triggerPeerRestartRef.current = () => {};
      syncLocalTrackToAllPeersRef.current = async () => {};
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

    const roomRef = doc(db, 'rooms', roomCode);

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

    const updateEntryDerivedStatus = (
      entry: PeerMeshEntry,
      bytesReceived: number,
      prevBytes: number,
    ) => {
      if (cancelled) return;
      const iceState: RTCIceConnectionState | 'idle' = entry.pc
        ? entry.pc.iceConnectionState
        : 'idle';
      entry.status = deriveVoiceConnectionStatus({
        inDuoRoom: inDuoRoomRef.current,
        bothPlayersPresent: remoteSeatsRef.current.includes(entry.remoteSeat),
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

    const flushEntryLocalCandidates = async (
      entry: PeerMeshEntry,
      expectedSessionId: string,
      expectedRestartNonce: number,
    ) => {
      if (entry.localIceFlushTimer !== null) {
        window.clearTimeout(entry.localIceFlushTimer);
        entry.localIceFlushTimer = null;
      }
      if (cancelled || !entry.voiceDocReady) return;
      if (
        entry.activeSessionId !== expectedSessionId ||
        entry.restartNonce !== expectedRestartNonce
      ) {
        return;
      }
      if (entry.localIceBatch.length === 0) return;

      const remaining = Math.max(0, MAX_CANDIDATES_PER_SIDE - entry.localIceSentCount);
      if (remaining <= 0) {
        entry.localIceBatch = [];
        return;
      }
      const batch = entry.localIceBatch.splice(0, remaining);
      entry.localIceSentCount += batch.length;
      if (batch.length === 0) return;

      const candSubfield = entry.isOfferer ? 'hostCandidates' : 'guestCandidates';
      try {
        await updateDoc(roomRef, {
          [`voicePairs.${entry.pairKey}.${candSubfield}`]: arrayUnion(...batch),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn(`[useVoiceCall][${entry.pairKey}] Failed to write ICE candidates:`, err);
      }
    };

    const scheduleEntryLocalCandidateFlush = (
      entry: PeerMeshEntry,
      expectedSessionId: string,
      expectedRestartNonce: number,
    ) => {
      if (entry.localIceFlushTimer !== null) return;
      entry.localIceFlushTimer = window.setTimeout(() => {
        void flushEntryLocalCandidates(entry, expectedSessionId, expectedRestartNonce);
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
          // Ignore individual stale/incompatible candidate
        }
      }
    };

    const ingestEntryRemoteCandidates = (
      entry: PeerMeshEntry,
      pc: RTCPeerConnection,
      candidateStrings: string[],
    ) => {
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

    const createFreshPcForEntry = (
      entry: PeerMeshEntry,
      sessionId: string,
      iceServers: RTCIceServer[],
    ): RTCPeerConnection => {
      closePeerEntryPc(entry);
      entry.activeSessionId = sessionId;
      entry.restartNonce = 0;

      const pc = new RTCPeerConnection({
        iceServers,
        iceCandidatePoolSize: ICE_CANDIDATE_POOL_SIZE,
      });
      entry.pc = pc;

      pc.onicecandidate = (event) => {
        if (cancelled || entry.pc !== pc || !event.candidate) return;
        const json = serializeVoiceCandidate(event.candidate);
        if (!json) return;
        entry.localIceBatch.push(json);
        if (entry.voiceDocReady) {
          scheduleEntryLocalCandidateFlush(entry, sessionId, entry.restartNonce);
        }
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
        if (audioEl) {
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
        }
        syncAggregateReactState();
      };

      pc.oniceconnectionstatechange = () => {
        if (cancelled || entry.pc !== pc) return;
        const ice = pc.iceConnectionState;

        if (ice === 'connected' || ice === 'completed') {
          if (entry.disconnectGraceTimer !== null) {
            window.clearTimeout(entry.disconnectGraceTimer);
            entry.disconnectGraceTimer = null;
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
          if (audioEl && audioEl.srcObject && hasLiveAudioTrack(audioEl.srcObject) && audioEl.paused) {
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
        } else if (ice === 'failed') {
          if (entry.disconnectGraceTimer !== null) {
            window.clearTimeout(entry.disconnectGraceTimer);
            entry.disconnectGraceTimer = null;
          }
          entry.connectedSinceMs = null;
          entry.speaking = false;
          triggerSinglePeerRestart(entry, 'ice-failed', false);
        } else if (ice === 'closed') {
          if (entry.disconnectGraceTimer !== null) {
            window.clearTimeout(entry.disconnectGraceTimer);
            entry.disconnectGraceTimer = null;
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
        if (conn === 'failed') {
          if (entry.disconnectGraceTimer !== null) {
            window.clearTimeout(entry.disconnectGraceTimer);
            entry.disconnectGraceTimer = null;
          }
          entry.connectedSinceMs = null;
          entry.speaking = false;
          triggerSinglePeerRestart(entry, 'pc-connection-failed', false);
        } else if (conn === 'disconnected' && entry.disconnectGraceTimer === null) {
          if (entry.disconnectedSinceMs === null) {
            entry.disconnectedSinceMs = Date.now();
          }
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
      };

      return pc;
    };

    const startOffererHandshake = async (entry: PeerMeshEntry) => {
      entry.status = 'negotiating';
      syncAggregateReactState();
      const sessionId = generateVoiceSessionId();
      entry.appliedAnswerKey = '';

      const [iceServers, acquiredStream] = await Promise.all([
        getResolvedIceServers(),
        ensureLocalAudioRef.current(),
      ]);
      const stream = acquiredStream ?? localStreamHolderRef.current.current;
      if (cancelled || peersRef.current.get(entry.pairKey) !== entry) return;

      const pc = createFreshPcForEntry(entry, sessionId, iceServers);
      const hasOutboundAudio = attachAudioOrRecvOnly(pc, stream, micMutedHolderRef.current.current);
      entry.attachedOutboundAudio = hasOutboundAudio;

      try {
        const offer = await pc.createOffer();
        if (cancelled || entry.pc !== pc || !offer.sdp) return;
        const tunedSdp = tuneOpusSdp(offer.sdp);
        await pc.setLocalDescription({ type: 'offer', sdp: tunedSdp });
        if (cancelled || entry.pc !== pc) return;

        await applyAudioSenderTuning(pc, AUDIO_MAX_BITRATE_BPS);

        const initialCandidates = entry.localIceBatch.splice(0, MAX_CANDIDATES_PER_SIDE);
        entry.localIceSentCount = initialCandidates.length;

        const patch: Record<string, unknown> = {
          [`voicePairs.${entry.pairKey}`]: {
            sessionId,
            restartNonce: 0,
            offer: {
              type: 'offer',
              sdp: tunedSdp.slice(0, 20000),
            },
            answer: null,
            hostCandidates: initialCandidates,
            guestCandidates: [],
          },
          updatedAt: serverTimestamp(),
        };
        if (localSeatRef.current === 0) {
          patch.hostHasAudio = hasOutboundAudio;
          patch.hostMicMuted = micMutedHolderRef.current.current;
        } else if (localSeatRef.current === 1) {
          patch.guestHasAudio = hasOutboundAudio;
          patch.guestMicMuted = micMutedHolderRef.current.current;
        }

        await updateDoc(roomRef, patch);
        if (cancelled || entry.pc !== pc) return;

        entry.voiceDocReady = true;
        if (entry.localIceBatch.length > 0) {
          void flushEntryLocalCandidates(entry, sessionId, 0);
        }
      } catch (err) {
        console.warn(`[useVoiceCall][${entry.pairKey}] Offer creation/write failed:`, err);
        if (!cancelled && peersRef.current.get(entry.pairKey) === entry) {
          entry.status = 'blocked-failed';
          syncAggregateReactState();
        }
      }
    };

    const performOffererInPlaceIceRestart = async (entry: PeerMeshEntry) => {
      if (cancelled || !entry.isOfferer || entry.iceRestartInFlight) return;
      const pc = entry.pc;
      const sessionId = entry.activeSessionId;
      if (!pc || pc.signalingState === 'closed' || !sessionId) {
        void startOffererHandshake(entry);
        return;
      }

      entry.iceRestartInFlight = true;
      entry.isReconnecting = true;
      entry.status = 'reconnecting';
      syncAggregateReactState();

      try {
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
            // Some browsers allow direct re-offer
          }
        }
        if (cancelled || entry.pc !== pc) return;

        if (entry.localIceFlushTimer !== null) {
          window.clearTimeout(entry.localIceFlushTimer);
          entry.localIceFlushTimer = null;
        }
        const nextRestartNonce = entry.restartNonce + 1;
        entry.restartNonce = nextRestartNonce;
        entry.voiceDocReady = false;
        entry.localIceBatch = [];
        entry.localIceSentCount = 0;
        entry.pendingCandidates = [];
        entry.seenCandidates.clear();

        const offer = await pc.createOffer({ iceRestart: true });
        if (cancelled || entry.pc !== pc || !offer.sdp) return;
        const tunedSdp = tuneOpusSdp(offer.sdp);
        await pc.setLocalDescription({ type: 'offer', sdp: tunedSdp });
        if (cancelled || entry.pc !== pc) return;

        await applyAudioSenderTuning(pc, AUDIO_MAX_BITRATE_BPS);

        const initialCandidates = entry.localIceBatch.splice(0, MAX_CANDIDATES_PER_SIDE);
        entry.localIceSentCount = initialCandidates.length;

        await updateDoc(roomRef, {
          [`voicePairs.${entry.pairKey}`]: {
            sessionId,
            restartNonce: nextRestartNonce,
            offer: {
              type: 'offer',
              sdp: tunedSdp.slice(0, 20000),
            },
            answer: null,
            hostCandidates: initialCandidates,
            guestCandidates: [],
          },
          updatedAt: serverTimestamp(),
        });
        if (cancelled || entry.pc !== pc) return;

        entry.voiceDocReady = true;
        if (entry.localIceBatch.length > 0) {
          void flushEntryLocalCandidates(entry, sessionId, nextRestartNonce);
        }
      } catch (err) {
        console.warn(`[useVoiceCall][${entry.pairKey}] In-place ICE restart failed:`, err);
        if (!cancelled && peersRef.current.get(entry.pairKey) === entry) {
          entry.isReconnecting = false;
          updateEntryDerivedStatus(entry, entry.prevBytesReceived, entry.prevBytesReceived);
        }
      } finally {
        entry.iceRestartInFlight = false;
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

      if (entry.isOfferer) {
        void performOffererInPlaceIceRestart(entry);
      } else {
        onRequestHostRenegotiateRef.current?.(entry.pairKey);
      }
    };

    triggerPeerRestartRef.current = (pairKey, reason, forceIgnoreLimit = false) => {
      if (pairKey) {
        const target = peersRef.current.get(pairKey);
        if (target && (target.isOfferer || reason !== 'remote-requested')) {
          triggerSinglePeerRestart(target, reason, forceIgnoreLimit);
        }
        return;
      }
      for (const entry of peersRef.current.values()) {
        if (reason === 'remote-requested' && !entry.isOfferer) continue;
        triggerSinglePeerRestart(entry, reason, forceIgnoreLimit);
      }
    };

    const handleAnswererOffer = async (
      entry: PeerMeshEntry,
      sessionId: string,
      restartNonce: number,
      offer: { type: 'offer'; sdp: string },
      initialOffererCandidates: string[],
    ) => {
      const offerKey = `${sessionId}:${restartNonce}`;
      entry.appliedOfferKey = offerKey;

      const existingPc = entry.pc;
      const isInPlaceIceRestart =
        entry.activeSessionId === sessionId &&
        restartNonce > entry.restartNonce &&
        existingPc !== null &&
        existingPc.signalingState !== 'closed';

      if (isInPlaceIceRestart && existingPc) {
        entry.isReconnecting = true;
        entry.status = 'reconnecting';
        syncAggregateReactState();
        if (entry.localIceFlushTimer !== null) {
          window.clearTimeout(entry.localIceFlushTimer);
          entry.localIceFlushTimer = null;
        }
        entry.restartNonce = restartNonce;
        entry.seenCandidates.clear();
        entry.pendingCandidates = [];
        entry.localIceBatch = [];
        entry.localIceSentCount = 0;
        entry.voiceDocReady = true;

        const curStream = localStreamHolderRef.current.current;
        if (!hasLiveAudioTrack(curStream)) {
          const freshStream = await ensureLocalAudioRef.current();
          if (cancelled || entry.appliedOfferKey !== offerKey) return;
          if (freshStream && hasLiveAudioTrack(freshStream)) {
            await attachOrReplaceLiveTrackOnPc(entry, existingPc, freshStream);
          }
        }

        try {
          if (existingPc.signalingState !== 'stable') {
            try {
              await existingPc.setLocalDescription({ type: 'rollback' });
            } catch {
              // Ignore rollback error if browser accepts offer directly
            }
          }
          await existingPc.setRemoteDescription(new RTCSessionDescription(offer));
          if (cancelled || entry.pc !== existingPc) return;
          entry.hasRemoteDescription = true;

          ingestEntryRemoteCandidates(entry, existingPc, initialOffererCandidates);
          await flushEntryPendingRemoteCandidates(entry, existingPc);
          if (cancelled || entry.pc !== existingPc) return;

          const answer = await existingPc.createAnswer();
          if (cancelled || entry.pc !== existingPc || !answer.sdp) return;
          const tunedSdp = tuneOpusSdp(answer.sdp);
          await existingPc.setLocalDescription({ type: 'answer', sdp: tunedSdp });
          if (cancelled || entry.pc !== existingPc) return;

          await applyAudioSenderTuning(existingPc, AUDIO_MAX_BITRATE_BPS);

          await updateDoc(roomRef, {
            [`voicePairs.${entry.pairKey}.answer`]: {
              type: 'answer',
              sdp: tunedSdp.slice(0, 20000),
            },
            updatedAt: serverTimestamp(),
          });
          if (cancelled || entry.pc !== existingPc) return;

          if (entry.localIceBatch.length > 0) {
            void flushEntryLocalCandidates(entry, sessionId, restartNonce);
          }
          return;
        } catch (err) {
          console.warn(`[useVoiceCall][${entry.pairKey}] In-place restart answer failed, falling back:`, err);
        }
      }

      // Brand-new sessionId
      entry.status = 'negotiating';
      syncAggregateReactState();

      const [iceServers, acquiredStream] = await Promise.all([
        getResolvedIceServers(),
        ensureLocalAudioRef.current(),
      ]);
      const stream = acquiredStream ?? localStreamHolderRef.current.current;
      if (cancelled || entry.appliedOfferKey !== offerKey || peersRef.current.get(entry.pairKey) !== entry) {
        return;
      }

      const pc = createFreshPcForEntry(entry, sessionId, iceServers);
      entry.restartNonce = restartNonce;
      entry.voiceDocReady = true;
      const hasOutboundAudio = attachAudioOrRecvOnly(pc, stream, micMutedHolderRef.current.current);
      entry.attachedOutboundAudio = hasOutboundAudio;

      try {
        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        if (cancelled || entry.pc !== pc) return;
        entry.hasRemoteDescription = true;

        ingestEntryRemoteCandidates(entry, pc, initialOffererCandidates);
        await flushEntryPendingRemoteCandidates(entry, pc);
        if (cancelled || entry.pc !== pc) return;

        const answer = await pc.createAnswer();
        if (cancelled || entry.pc !== pc || !answer.sdp) return;
        const tunedSdp = tuneOpusSdp(answer.sdp);
        await pc.setLocalDescription({ type: 'answer', sdp: tunedSdp });
        if (cancelled || entry.pc !== pc) return;

        await applyAudioSenderTuning(pc, AUDIO_MAX_BITRATE_BPS);

        const patch: Record<string, unknown> = {
          [`voicePairs.${entry.pairKey}.answer`]: {
            type: 'answer',
            sdp: tunedSdp.slice(0, 20000),
          },
          updatedAt: serverTimestamp(),
        };
        if (localSeatRef.current === 1) {
          patch.guestHasAudio = hasOutboundAudio;
          patch.guestMicMuted = micMutedHolderRef.current.current;
        }

        await updateDoc(roomRef, patch);
        if (cancelled || entry.pc !== pc) return;

        if (entry.localIceBatch.length > 0) {
          void flushEntryLocalCandidates(entry, sessionId, restartNonce);
        }
      } catch (err) {
        console.warn(`[useVoiceCall][${entry.pairKey}] Answer creation/write failed:`, err);
        if (!cancelled && peersRef.current.get(entry.pairKey) === entry) {
          entry.status = 'blocked-failed';
          syncAggregateReactState();
        }
      }
    };

    const handleOffererAnswer = async (
      entry: PeerMeshEntry,
      sessionId: string,
      restartNonce: number,
      answer: { type: 'answer'; sdp: string },
      remoteCandidates: string[],
    ) => {
      const pc = entry.pc;
      if (!pc || entry.activeSessionId !== sessionId || entry.restartNonce !== restartNonce) return;
      const answerKey = `${sessionId}:${restartNonce}:${answer.sdp.slice(0, 48)}`;
      if (entry.appliedAnswerKey === answerKey) return;
      if (pc.signalingState !== 'have-local-offer') return;

      entry.appliedAnswerKey = answerKey;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(answer));
        if (cancelled || entry.pc !== pc) return;
        entry.hasRemoteDescription = true;
        ingestEntryRemoteCandidates(entry, pc, remoteCandidates);
        await flushEntryPendingRemoteCandidates(entry, pc);
        if (cancelled || entry.pc !== pc) return;
        updateEntryDerivedStatus(entry, entry.prevBytesReceived, entry.prevBytesReceived);
      } catch (err) {
        console.warn(`[useVoiceCall][${entry.pairKey}] Failed to apply answer:`, err);
      }
    };

    const processPairSignal = (entry: PeerMeshEntry, voice: RoomVoiceSignaling | undefined) => {
      if (!voice) return;
      if (entry.isOfferer) {
        if (voice.sessionId !== entry.activeSessionId) return;
        const incomingRestart = voice.restartNonce ?? 0;
        if (incomingRestart !== entry.restartNonce) return;
        const pc = entry.pc;
        if (!pc) return;
        if (voice.answer) {
          void handleOffererAnswer(
            entry,
            voice.sessionId,
            incomingRestart,
            voice.answer,
            voice.guestCandidates,
          );
        }
        if (voice.guestCandidates.length > 0) {
          ingestEntryRemoteCandidates(entry, pc, voice.guestCandidates);
        }
      } else {
        const incomingRestart = voice.restartNonce ?? 0;
        const offerKey = `${voice.sessionId}:${incomingRestart}`;
        if (voice.offer && entry.appliedOfferKey !== offerKey) {
          void handleAnswererOffer(
            entry,
            voice.sessionId,
            incomingRestart,
            voice.offer,
            voice.hostCandidates,
          );
          return;
        }
        const pc = entry.pc;
        if (
          pc &&
          entry.activeSessionId === voice.sessionId &&
          entry.restartNonce === incomingRestart &&
          voice.hostCandidates.length > 0
        ) {
          ingestEntryRemoteCandidates(entry, pc, voice.hostCandidates);
        }
      }
    };

    const reconcilePeers = (seats: RoomSeatIndex[]) => {
      if (cancelled) return;
      const desiredPairKeys = new Set<string>();
      for (const remoteSeat of seats) {
        if (remoteSeat === effectiveLocalSeat) continue;
        const pairKey = getVoicePairKey(effectiveLocalSeat, remoteSeat);
        desiredPairKeys.add(pairKey);

        if (!peersRef.current.has(pairKey)) {
          const offerer = isPairOfferer(effectiveLocalSeat, remoteSeat);
          const entry = createEmptyPeerEntry(pairKey, remoteSeat, offerer);
          peersRef.current.set(pairKey, entry);

          if (offerer) {
            void startOffererHandshake(entry);
          } else {
            // Check if offer already arrived in latest room snapshot
            const existingSignal = latestVoicePairsRef.current[pairKey];
            if (existingSignal) {
              processPairSignal(entry, existingSignal);
            }
          }
        }
      }

      // Close & remove ONLY peers that left the room
      for (const [pairKey, entry] of peersRef.current.entries()) {
        if (!desiredPairKeys.has(pairKey)) {
          closePeerEntryPc(entry);
          peersRef.current.delete(pairKey);
        }
      }

      syncAggregateReactState();
    };

    reconcilePeersRef.current = reconcilePeers;

    syncLocalTrackToAllPeersRef.current = async (stream: MediaStream) => {
      if (cancelled) return;
      for (const entry of peersRef.current.values()) {
        const pc = entry.pc;
        if (!pc || pc.signalingState === 'closed') continue;
        const needsRenegotiation = await attachOrReplaceLiveTrackOnPc(entry, pc, stream);
        if (needsRenegotiation && !cancelled) {
          triggerSinglePeerRestart(entry, 'mic-enabled-upgrade', true);
        }
      }
    };

    replaceLocalTrackHotRef.current = async (newTrack: MediaStreamTrack, stream: MediaStream) => {
      if (cancelled) return;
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
            // Fall through to full attach helper
          }
        }
        const needsRenegotiation = await attachOrReplaceLiveTrackOnPc(entry, pc, stream);
        if (needsRenegotiation && !cancelled) {
          triggerSinglePeerRestart(entry, 'mic-hotswap-upgrade', true);
        }
      }
    };

    // Single room snapshot listener dedicated strictly to `voicePairs` (and legacy `voice` fallback for 0_1)
    unsubRoom = onSnapshot(
      roomRef,
      (snap) => {
        if (cancelled || !snap.exists()) return;
        const data = snap.data() as { voicePairs?: unknown; voice?: unknown };
        const parsedPairs = parseRoomVoicePairs(data.voicePairs);
        if (!parsedPairs['0_1'] && data.voice) {
          const legacy = parseRoomVoiceField(data.voice);
          if (legacy) {
            parsedPairs['0_1'] = legacy;
          }
        }
        latestVoicePairsRef.current = parsedPairs;

        for (const entry of peersRef.current.values()) {
          const signal = parsedPairs[entry.pairKey];
          if (signal) {
            processPairSignal(entry, signal);
          }
        }
      },
      (err) => {
        console.warn('[useVoiceCall] Room voice listener error:', err);
      },
    );

    // Unified 1.5s stats polling loop across all active mesh peers (max 3)
    statsInterval = window.setInterval(() => {
      if (cancelled) return;

      const blocked = getAllAudioElements().some(
        (el) => Boolean(el.srcObject) && hasLiveAudioTrack(el.srcObject) && el.paused,
      );
      setAudioAutoplayBlocked(blocked);

      for (const entry of peersRef.current.values()) {
        const pc = entry.pc;
        if (!pc) continue;
        const ice = pc.iceConnectionState;
        if (ice === 'connected' || ice === 'completed') {
          if (entry.connectedSinceMs === null) {
            entry.connectedSinceMs = Date.now();
          }
        } else {
          entry.connectedSinceMs = null;
        }

        if (typeof pc.getStats !== 'function') {
          updateEntryDerivedStatus(entry, entry.prevBytesReceived, entry.prevBytesReceived);
          continue;
        }

        void pc
          .getStats()
          .then((report) => {
            if (cancelled || entry.pc !== pc) return;
            const stats = extractInboundAudioStats(report);
            const prev = entry.prevBytesReceived;
            if (stats.bytesReceived > prev && stats.bytesReceived > 0) {
              entry.hasEverReceivedAudio = true;
            }
            entry.isRelay = stats.isRelay;
            entry.prevBytesReceived = stats.bytesReceived;
            entry.speaking = stats.audioLevel > 0.025;
            updateEntryDerivedStatus(entry, stats.bytesReceived, prev);
          })
          .catch(() => {
            if (cancelled || entry.pc !== pc) return;
            updateEntryDerivedStatus(entry, entry.prevBytesReceived, entry.prevBytesReceived);
          });
      }
    }, STATS_POLL_INTERVAL_MS);

    // Initial peer reconciliation
    reconcilePeers(remoteSeatsRef.current);

    return () => {
      cancelled = true;
      if (unsubRoom) {
        try {
          unsubRoom();
        } catch {
          // Ignore
        }
      }
      if (statsInterval !== null) {
        window.clearInterval(statsInterval);
      }
      teardownAllPeers();
    };
  }, [
    roomCode,
    effectiveLocalSeat,
    inDuoRoom,
    manualRetryNonce,
    getAudioElementForSeat,
    getAllAudioElements,
    applyVoiceGainToElement,
  ]);

  // Incremental peer reconciliation when 3rd or 4th players join/leave — NEVER drops existing live calls!
  useEffect(() => {
    if (!inDuoRoom || !roomCode) return;
    reconcilePeersRef.current(effectiveRemoteSeats);
  }, [inDuoRoom, roomCode, remoteSeatsKey, effectiveRemoteSeats]);

  return {
    voiceStatus,
    remoteStream,
    remoteSpeaking,
    remoteSpeakingBySeat,
    audioAutoplayBlocked,
    unlockRemoteAudio,
    retryVoiceCall,
    refreshVoiceAudio,
    replaceLocalAudioTrack,
    handleHostRenegotiationRequest,
    notifyLocalMicGranted,
  };
}
