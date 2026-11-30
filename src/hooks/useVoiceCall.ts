import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import {
  arrayUnion,
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { RoomRole, VoiceConnectionStatus } from '../types/duoplay';
import {
  applyAudioSenderTuning,
  attachAudioOrRecvOnly,
  AUDIO_MAX_BITRATE_BPS,
  deriveVoiceConnectionStatus,
  DISCONNECT_GRACE_MS,
  extractInboundAudioStats,
  generateVoiceSessionId,
  ICE_CANDIDATE_POOL_SIZE,
  IceRestartLimiter,
  parseRoomVoiceField,
  parseVoiceCandidate,
  resolveVoiceIceServers,
  serializeVoiceCandidate,
  tuneOpusSdp,
} from '../services/voiceCallLogic';

export interface UseVoiceCallOptions {
  roomCode: string;
  role: RoomRole;
  inDuoRoom: boolean;
  bothPlayersPresent: boolean;
  remoteAudioRef: RefObject<HTMLAudioElement | null>;
  localStreamRef: RefObject<MediaStream | null>;
  micMutedRef: RefObject<boolean>;
  ensureLocalAudio: () => Promise<MediaStream | null>;
  onRequestHostRenegotiate?: () => void;
}

export interface UseVoiceCallResult {
  voiceStatus: VoiceConnectionStatus;
  remoteStream: MediaStream | null;
  remoteSpeaking: boolean;
  audioAutoplayBlocked: boolean;
  unlockRemoteAudio: () => Promise<void>;
  retryVoiceCall: () => void;
  handleHostRenegotiationRequest: () => void;
  notifyLocalMicGranted: () => void;
}

interface ScreenWakeLockSentinel {
  released?: boolean;
  release: () => Promise<void>;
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

/**
 * Isolated, root-mounted audio-only WebRTC voice call hook (`useVoiceCall`).
 *
 * Architectural guarantees:
 * 1. Mounted ONCE at the root RoomProvider in App.tsx alongside one persistent `<audio>` element.
 *    The core peer connection `useEffect` depends ONLY on `[roomCode, role, bothPlayersPresent, inDuoRoom, manualRetryNonce]`
 *    — NEVER on `roomData`, `gameState`, `monopolyState`, or `chat`.
 * 2. Stores ALL voice signaling directly in `rooms/{code}.voice` (`sessionId`, `restartNonce`,
 *    `offer`, `answer`, `hostCandidates`, `guestCandidates`) via `updateDoc` + `arrayUnion`.
 * 3. Acquires mono voice-optimized mic (`channelCount: 1`) and attaches track (or `recvonly` transceiver)
 *    strictly BEFORE `createOffer()` / `createAnswer()`, with Opus FEC+DTX SDP tuning and 28kbps cap.
 * 4. Dynamically fetches Metered TURN/TURNS (port 443, 4000ms timeout) when `VITE_METERED_API_URL` is set,
 *    with `iceCandidatePoolSize: 4`, 2500ms disconnect grace timer, silent in-place ICE restart (max 1/6s, up to 4),
 *    `online`/`visibilitychange` track & playback recovery, and Screen Wake Lock while in a Duo room.
 * 5. Plays remote audio directly on `remoteAudioRef.current` (NEVER `AudioContext.createMediaElementSource()`),
 *    detecting mobile autoplay blocks to surface `"🔊 Tap to Enable Sound"`.
 */
export function useVoiceCall({
  roomCode,
  role,
  inDuoRoom,
  bothPlayersPresent,
  remoteAudioRef,
  localStreamRef,
  micMutedRef,
  ensureLocalAudio,
  onRequestHostRenegotiate,
}: UseVoiceCallOptions): UseVoiceCallResult {
  const [voiceStatus, setVoiceStatus] = useState<VoiceConnectionStatus>('idle');
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [remoteSpeaking, setRemoteSpeaking] = useState<boolean>(false);
  const [audioAutoplayBlocked, setAudioAutoplayBlocked] = useState<boolean>(false);
  const [manualRetryNonce, setManualRetryNonce] = useState<number>(0);

  // Core mutable WebRTC state strictly in refs (StrictMode-safe & immune to game/chat renders)
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const seenCandidatesRef = useRef<Set<string>>(new Set());
  const isInitializedRef = useRef<boolean>(false);

  const localIceBatchRef = useRef<string[]>([]);
  const localIceSentCountRef = useRef<number>(0);
  const localIceFlushTimerRef = useRef<number | null>(null);
  const voiceDocReadyRef = useRef<boolean>(false);

  const activeSessionIdRef = useRef<string>('');
  const restartNonceRef = useRef<number>(0);
  const appliedOfferKeyRef = useRef<string>('');
  const appliedAnswerKeyRef = useRef<string>('');
  const hasRemoteDescriptionRef = useRef<boolean>(false);
  const attachedOutboundAudioRef = useRef<boolean>(false);

  const statsTimerRef = useRef<number | null>(null);
  const disconnectGraceTimerRef = useRef<number | null>(null);
  const cooldownRetryTimerRef = useRef<number | null>(null);
  const restartLimiterRef = useRef<IceRestartLimiter>(new IceRestartLimiter());
  const iceRestartInFlightRef = useRef<boolean>(false);
  const isReconnectingRef = useRef<boolean>(false);
  const disconnectedSinceMsRef = useRef<number | null>(null);
  const prevBytesReceivedRef = useRef<number>(0);
  const hasEverReceivedAudioRef = useRef<boolean>(false);
  const connectedSinceMsRef = useRef<number | null>(null);
  const isRelayRef = useRef<boolean>(false);
  const iceServersCacheRef = useRef<RTCIceServer[] | null>(null);
  const wakeLockRef = useRef<ScreenWakeLockSentinel | null>(null);

  // Ref-bound actions created inside the active room effect so external callbacks never destabilize deps
  const triggerSilentIceRestartRef = useRef<(reason: string, forceIgnoreLimit?: boolean) => void>(
    () => {},
  );
  const syncLocalTrackToPeerRef = useRef<(stream: MediaStream) => Promise<void>>(async () => {});

  // Stable refs for props so they NEVER appear in the WebRTC effect dependency array
  const ensureLocalAudioRef = useRef(ensureLocalAudio);
  ensureLocalAudioRef.current = ensureLocalAudio;
  const onRequestHostRenegotiateRef = useRef(onRequestHostRenegotiate);
  onRequestHostRenegotiateRef.current = onRequestHostRenegotiate;
  const roleRef = useRef<RoomRole>(role);
  roleRef.current = role;
  const bothPlayersRef = useRef<boolean>(bothPlayersPresent);
  bothPlayersRef.current = bothPlayersPresent;
  const inDuoRoomRef = useRef<boolean>(inDuoRoom);
  inDuoRoomRef.current = inDuoRoom;
  const remoteAudioElRef = useRef(remoteAudioRef);
  remoteAudioElRef.current = remoteAudioRef;
  const localStreamHolderRef = useRef(localStreamRef);
  localStreamHolderRef.current = localStreamRef;
  const micMutedHolderRef = useRef(micMutedRef);
  micMutedHolderRef.current = micMutedRef;

  /**
   * Unlocks persistent `<audio>` playback synchronously inside Create Room, Join Room,
   * 🎙️ Mic click, or `"🔊 Tap to Enable Sound"` tap (iOS Safari & Android Chrome).
   */
  const unlockRemoteAudio = useCallback(async (): Promise<void> => {
    const audioEl = remoteAudioElRef.current.current;
    if (!audioEl) {
      setAudioAutoplayBlocked(false);
      return;
    }
    audioEl.muted = false;
    audioEl.volume = 1;
    if (!audioEl.srcObject) {
      try {
        const warm = audioEl.play();
        if (warm && typeof warm.catch === 'function') {
          warm.catch(() => {});
        }
      } catch {
        // Ignore empty-src warm-up
      }
      setAudioAutoplayBlocked(false);
      return;
    }
    try {
      await audioEl.play();
      setAudioAutoplayBlocked(audioEl.paused && hasLiveAudioTrack(audioEl.srcObject));
    } catch {
      setAudioAutoplayBlocked(true);
    }
  }, []);

  /**
   * Manual tap on `🔴 Voice Blocked — Tap to Retry`:
   * Resets ICE restart budget, refreshes TURN credentials, unlocks audio, and triggers clean reconnect.
   */
  const retryVoiceCall = useCallback((): void => {
    void unlockRemoteAudio();
    if (!bothPlayersRef.current) return;
    restartLimiterRef.current.reset();
    iceServersCacheRef.current = null;
    isReconnectingRef.current = true;
    setVoiceStatus('reconnecting');

    if (roleRef.current === 'host') {
      const pc = pcRef.current;
      if (pc && pc.signalingState !== 'closed' && activeSessionIdRef.current) {
        triggerSilentIceRestartRef.current('manual-retry', true);
      } else {
        setManualRetryNonce((n) => n + 1);
      }
    } else {
      onRequestHostRenegotiateRef.current?.();
    }
  }, [unlockRemoteAudio]);

  /**
   * Invoked on Host when Guest sends `ICE_RESTART_REQ` (e.g., Guest network drop, manual retry, or mic upgrade).
   * Performs a silent in-place ICE restart when an open PC exists, or creates a fresh session if PC was closed.
   */
  const handleHostRenegotiationRequest = useCallback((): void => {
    if (roleRef.current !== 'host' || !bothPlayersRef.current) return;
    const pc = pcRef.current;
    if (pc && pc.signalingState !== 'closed' && activeSessionIdRef.current) {
      triggerSilentIceRestartRef.current('guest-requested', true);
    } else {
      setManualRetryNonce((n) => n + 1);
    }
  }, []);

  /**
   * Called when user grants microphone permission AFTER initially joining in `recvonly` mode
   * OR when a mobile ended track is re-acquired.
   * Prefers zero-interruption `replaceTrack()` when an outbound sender already exists;
   * otherwise upgrades transceiver to `sendrecv` and renegotiates cleanly in-place.
   */
  const notifyLocalMicGranted = useCallback((): void => {
    if (!bothPlayersRef.current) return;
    const stream = localStreamHolderRef.current.current;
    if (!stream || !hasLiveAudioTrack(stream)) return;
    if (!pcRef.current || pcRef.current.signalingState === 'closed') return;
    void syncLocalTrackToPeerRef.current(stream);
  }, []);

  // Automatically clear `"🔊 Tap to Enable Sound"` the instant `<audio>` starts playing
  useEffect(() => {
    const audioEl = remoteAudioElRef.current.current;
    if (!audioEl) return;

    const handlePlaying = () => {
      setAudioAutoplayBlocked(false);
    };
    const handlePause = () => {
      if (audioEl.srcObject && hasLiveAudioTrack(audioEl.srcObject)) {
        setAudioAutoplayBlocked(true);
      }
    };

    audioEl.addEventListener('playing', handlePlaying);
    audioEl.addEventListener('pause', handlePause);
    return () => {
      audioEl.removeEventListener('playing', handlePlaying);
      audioEl.removeEventListener('pause', handlePause);
    };
  }, [inDuoRoom]);

  // Re-attempt audio.play() seamlessly on any user tap while mobile autoplay is blocked
  useEffect(() => {
    if (!audioAutoplayBlocked) return;
    const onPointerDown = () => {
      const el = remoteAudioElRef.current.current;
      if (el && el.srcObject && el.paused) {
        el.muted = false;
        el.volume = 1;
        el.play()
          .then(() => {
            if (!el.paused) setAudioAutoplayBlocked(false);
          })
          .catch(() => {});
      }
    };
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [audioAutoplayBlocked]);

  // Screen Wake Lock + `online` / `visibilitychange` mobile recovery while in a Duo room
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
        // Wake Lock is optional; ignore unsupported or battery-saver rejections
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

      // 1. Re-acquire mic and swap track via replaceTrack() if mobile OS killed the audio track
      const currentStream = localStreamHolderRef.current.current;
      const hadTrackThatEnded =
        currentStream !== null &&
        currentStream.getAudioTracks().length > 0 &&
        !hasLiveAudioTrack(currentStream);

      if (hadTrackThatEnded) {
        const freshStream = await ensureLocalAudioRef.current();
        if (active && freshStream && hasLiveAudioTrack(freshStream)) {
          await syncLocalTrackToPeerRef.current(freshStream);
        }
      }

      // 2. Resume remote `<audio>` playback if mobile Safari/Chrome paused it in background
      const audioEl = remoteAudioElRef.current.current;
      if (audioEl && audioEl.srcObject && hasLiveAudioTrack(audioEl.srcObject) && audioEl.paused) {
        audioEl.muted = false;
        audioEl.volume = 1;
        audioEl
          .play()
          .then(() => {
            if (active && !audioEl.paused) setAudioAutoplayBlocked(false);
          })
          .catch(() => {
            if (active) setAudioAutoplayBlocked(true);
          });
      }

      // 3. Trigger silent ICE restart if ICE became unhealthy across Wi-Fi <-> 4G/5G switch or backgrounding
      const pc = pcRef.current;
      if (
        bothPlayersRef.current &&
        pc &&
        (pc.iceConnectionState === 'disconnected' ||
          pc.iceConnectionState === 'failed' ||
          pc.iceConnectionState === 'closed')
      ) {
        triggerSilentIceRestartRef.current(reason, false);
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
  }, [inDuoRoom]);

  // Core isolated WebRTC lifecycle — depends ONLY on roomCode, role, bothPlayersPresent, inDuoRoom, manualRetryNonce!
  useEffect(() => {
    let cancelled = false;
    let unsubRoom: Unsubscribe | null = null;
    isInitializedRef.current = true;

    const clearLocalIceTimer = () => {
      if (localIceFlushTimerRef.current !== null) {
        window.clearTimeout(localIceFlushTimerRef.current);
        localIceFlushTimerRef.current = null;
      }
    };

    const clearStatsTimer = () => {
      if (statsTimerRef.current !== null) {
        window.clearInterval(statsTimerRef.current);
        statsTimerRef.current = null;
      }
    };

    const clearDisconnectGraceTimer = () => {
      if (disconnectGraceTimerRef.current !== null) {
        window.clearTimeout(disconnectGraceTimerRef.current);
        disconnectGraceTimerRef.current = null;
      }
    };

    const clearCooldownRetryTimer = () => {
      if (cooldownRetryTimerRef.current !== null) {
        window.clearTimeout(cooldownRetryTimerRef.current);
        cooldownRetryTimerRef.current = null;
      }
    };

    const teardownPeerConnection = () => {
      clearLocalIceTimer();
      clearStatsTimer();
      clearDisconnectGraceTimer();
      clearCooldownRetryTimer();
      pendingCandidatesRef.current = [];
      seenCandidatesRef.current.clear();
      localIceBatchRef.current = [];
      localIceSentCountRef.current = 0;
      voiceDocReadyRef.current = false;
      hasRemoteDescriptionRef.current = false;
      attachedOutboundAudioRef.current = false;
      iceRestartInFlightRef.current = false;
      isReconnectingRef.current = false;
      disconnectedSinceMsRef.current = null;
      prevBytesReceivedRef.current = 0;
      hasEverReceivedAudioRef.current = false;
      connectedSinceMsRef.current = null;
      isRelayRef.current = false;

      const pc = pcRef.current;
      pcRef.current = null;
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

      const audioEl = remoteAudioElRef.current.current;
      if (audioEl) {
        audioEl.srcObject = null;
      }
      setRemoteStream(null);
      setRemoteSpeaking(false);
      setAudioAutoplayBlocked(false);
    };

    // Case 1: Not in a Duo room (Lobby or Solo AI)
    if (!inDuoRoom || !roomCode) {
      teardownPeerConnection();
      activeSessionIdRef.current = '';
      restartNonceRef.current = 0;
      appliedOfferKeyRef.current = '';
      appliedAnswerKeyRef.current = '';
      restartLimiterRef.current.reset();
      iceServersCacheRef.current = null;
      triggerSilentIceRestartRef.current = () => {};
      syncLocalTrackToPeerRef.current = async () => {};
      setVoiceStatus('idle');
      return () => {
        cancelled = true;
        isInitializedRef.current = false;
      };
    }

    // Case 2: In a Duo room, waiting for partner to join
    if (!bothPlayersPresent) {
      teardownPeerConnection();
      activeSessionIdRef.current = '';
      restartNonceRef.current = 0;
      appliedOfferKeyRef.current = '';
      appliedAnswerKeyRef.current = '';
      restartLimiterRef.current.reset();
      triggerSilentIceRestartRef.current = () => {};
      syncLocalTrackToPeerRef.current = async () => {};
      setVoiceStatus('waiting-partner');
      return () => {
        cancelled = true;
        isInitializedRef.current = false;
      };
    }

    // Case 3: Both Host and Guest are present -> isolated audio-only WebRTC handshake on `rooms/{code}.voice`
    if (typeof RTCPeerConnection === 'undefined') {
      setVoiceStatus('blocked-failed');
      return () => {
        cancelled = true;
        isInitializedRef.current = false;
      };
    }

    const roomRef = doc(db, 'rooms', roomCode);
    const localCandidateField =
      role === 'host' ? 'voice.hostCandidates' : 'voice.guestCandidates';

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

    const flushLocalCandidatesToFirestore = async (
      expectedSessionId: string,
      expectedRestartNonce: number,
    ) => {
      clearLocalIceTimer();
      if (cancelled || !voiceDocReadyRef.current) return;
      if (
        activeSessionIdRef.current !== expectedSessionId ||
        restartNonceRef.current !== expectedRestartNonce
      ) {
        return;
      }
      if (localIceBatchRef.current.length === 0) return;

      const remainingAllowance = Math.max(0, MAX_CANDIDATES_PER_SIDE - localIceSentCountRef.current);
      if (remainingAllowance <= 0) {
        localIceBatchRef.current = [];
        return;
      }

      const batch = localIceBatchRef.current.splice(0, remainingAllowance);
      localIceSentCountRef.current += batch.length;
      if (batch.length === 0) return;

      try {
        await updateDoc(roomRef, {
          [localCandidateField]: arrayUnion(...batch),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('[useVoiceCall] Failed to write ICE candidates:', err);
      }
    };

    const scheduleLocalCandidateFlush = (
      expectedSessionId: string,
      expectedRestartNonce: number,
    ) => {
      if (localIceFlushTimerRef.current !== null) return;
      localIceFlushTimerRef.current = window.setTimeout(() => {
        void flushLocalCandidatesToFirestore(expectedSessionId, expectedRestartNonce);
      }, ICE_BATCH_FLUSH_MS);
    };

    const flushPendingRemoteCandidates = async (pc: RTCPeerConnection) => {
      const queued = pendingCandidatesRef.current;
      pendingCandidatesRef.current = [];
      for (const cand of queued) {
        if (cancelled || pcRef.current !== pc) return;
        try {
          await pc.addIceCandidate(cand);
        } catch {
          // Ignore individual stale/incompatible candidate
        }
      }
    };

    const ingestRemoteCandidateStrings = (pc: RTCPeerConnection, candidateStrings: string[]) => {
      for (const rawStr of candidateStrings) {
        if (seenCandidatesRef.current.has(rawStr)) continue;
        seenCandidatesRef.current.add(rawStr);
        const parsed = parseVoiceCandidate(rawStr);
        if (!parsed) continue;

        if (hasRemoteDescriptionRef.current && pc.remoteDescription) {
          void pc.addIceCandidate(parsed).catch(() => {});
        } else {
          pendingCandidatesRef.current.push(parsed);
        }
      }
    };

    const updateDerivedStatus = (
      pc: RTCPeerConnection | null,
      bytesReceived: number,
      prevBytes: number,
    ) => {
      if (cancelled) return;
      const iceState: RTCIceConnectionState | 'idle' = pc ? pc.iceConnectionState : 'idle';
      const next = deriveVoiceConnectionStatus({
        inDuoRoom: inDuoRoomRef.current,
        bothPlayersPresent: bothPlayersRef.current,
        hasRemoteDescription: hasRemoteDescriptionRef.current,
        iceState,
        bytesReceived,
        prevBytesReceived: prevBytes,
        hasEverReceivedAudio: hasEverReceivedAudioRef.current,
        connectedSinceMs: connectedSinceMsRef.current,
        nowMs: Date.now(),
        isRelay: isRelayRef.current,
        isReconnecting: isReconnectingRef.current,
        disconnectedSinceMs: disconnectedSinceMsRef.current,
        restartExhausted: restartLimiterRef.current.isExhausted(),
      });
      setVoiceStatus(next);
    };

    /**
     * Silent in-place ICE Restart on Host (without stopping `localStream` or closing the room/PC).
     * Rate-limited to max 1 every 6s, up to 4 automatic attempts.
     */
    const performHostInPlaceIceRestart = async () => {
      if (cancelled || role !== 'host' || iceRestartInFlightRef.current) return;
      const pc = pcRef.current;
      const sessionId = activeSessionIdRef.current;
      if (!pc || pc.signalingState === 'closed' || !sessionId) {
        setManualRetryNonce((n) => n + 1);
        return;
      }

      iceRestartInFlightRef.current = true;
      isReconnectingRef.current = true;
      setVoiceStatus('reconnecting');

      try {
        // Ensure local audio track is still live before creating restart offer
        const currentStream = localStreamHolderRef.current.current;
        if (!hasLiveAudioTrack(currentStream)) {
          const freshStream = await ensureLocalAudioRef.current();
          if (cancelled || pcRef.current !== pc) return;
          if (freshStream && hasLiveAudioTrack(freshStream)) {
            await attachOrReplaceLiveTrack(pc, freshStream);
          }
        }

        // If a prior restart offer was never answered, rollback cleanly before issuing the next offer
        if (pc.signalingState === 'have-local-offer') {
          try {
            await pc.setLocalDescription({ type: 'rollback' });
          } catch {
            // Some browsers allow direct re-offer without explicit rollback
          }
        }
        if (cancelled || pcRef.current !== pc) return;

        // Prepare clean signaling buffers for the new ICE generation (same sessionId, bumped restartNonce)
        clearLocalIceTimer();
        const nextRestartNonce = restartNonceRef.current + 1;
        restartNonceRef.current = nextRestartNonce;
        voiceDocReadyRef.current = false;
        localIceBatchRef.current = [];
        localIceSentCountRef.current = 0;
        pendingCandidatesRef.current = [];
        seenCandidatesRef.current.clear();

        const offer = await pc.createOffer({ iceRestart: true });
        if (cancelled || pcRef.current !== pc || !offer.sdp) return;
        const tunedSdp = tuneOpusSdp(offer.sdp);
        await pc.setLocalDescription({ type: 'offer', sdp: tunedSdp });
        if (cancelled || pcRef.current !== pc) return;

        await applyAudioSenderTuning(pc, AUDIO_MAX_BITRATE_BPS);

        const initialCandidates = localIceBatchRef.current.splice(0, MAX_CANDIDATES_PER_SIDE);
        localIceSentCountRef.current = initialCandidates.length;

        await updateDoc(roomRef, {
          voice: {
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
          hostHasAudio: attachedOutboundAudioRef.current,
          hostMicMuted: micMutedHolderRef.current.current,
          updatedAt: serverTimestamp(),
        });
        if (cancelled || pcRef.current !== pc) return;

        voiceDocReadyRef.current = true;
        if (localIceBatchRef.current.length > 0) {
          void flushLocalCandidatesToFirestore(sessionId, nextRestartNonce);
        }
      } catch (err) {
        console.warn('[useVoiceCall][Host] In-place ICE restart failed:', err);
        if (!cancelled) {
          isReconnectingRef.current = false;
          updateDerivedStatus(pcRef.current, prevBytesReceivedRef.current, prevBytesReceivedRef.current);
        }
      } finally {
        iceRestartInFlightRef.current = false;
      }
    };

    const triggerSilentIceRestart = (reason: string, forceIgnoreLimit = false) => {
      if (cancelled || !bothPlayersRef.current) return;
      const now = Date.now();

      if (!forceIgnoreLimit) {
        if (restartLimiterRef.current.isExhausted()) {
          isReconnectingRef.current = false;
          updateDerivedStatus(pcRef.current, prevBytesReceivedRef.current, prevBytesReceivedRef.current);
          return;
        }
        const waitMs = restartLimiterRef.current.msUntilNextAllowed(now);
        if (waitMs > 0) {
          isReconnectingRef.current = true;
          setVoiceStatus('reconnecting');
          if (cooldownRetryTimerRef.current === null) {
            cooldownRetryTimerRef.current = window.setTimeout(() => {
              cooldownRetryTimerRef.current = null;
              if (cancelled) return;
              const currentPc = pcRef.current;
              if (
                currentPc &&
                (currentPc.iceConnectionState === 'disconnected' ||
                  currentPc.iceConnectionState === 'failed' ||
                  currentPc.iceConnectionState === 'closed')
              ) {
                triggerSilentIceRestart(`${reason}-after-cooldown`, false);
              }
            }, waitMs + 50);
          }
          return;
        }
        restartLimiterRef.current.recordAttempt(now);
      }

      isReconnectingRef.current = true;
      setVoiceStatus('reconnecting');

      if (role === 'host') {
        void performHostInPlaceIceRestart();
      } else {
        onRequestHostRenegotiateRef.current?.();
      }
    };
    triggerSilentIceRestartRef.current = triggerSilentIceRestart;

    /**
     * Swaps a live local mic track onto an existing audio sender via `replaceTrack()`,
     * or upgrades a `recvonly` audio transceiver to `sendrecv` and triggers renegotiation.
     */
    const attachOrReplaceLiveTrack = async (
      pc: RTCPeerConnection,
      stream: MediaStream,
    ): Promise<boolean> => {
      const liveTrack = stream.getAudioTracks().find((t) => t.readyState === 'live');
      if (!liveTrack) return false;
      liveTrack.enabled = !micMutedHolderRef.current.current;

      // 1. Try zero-signaling replaceTrack on an existing audio sender
      const senders = typeof pc.getSenders === 'function' ? pc.getSenders() : [];
      const audioSender = senders.find((s) => s.track?.kind === 'audio');
      if (audioSender && typeof audioSender.replaceTrack === 'function') {
        try {
          await audioSender.replaceTrack(liveTrack);
          attachedOutboundAudioRef.current = true;
          await applyAudioSenderTuning(pc, AUDIO_MAX_BITRATE_BPS);
          return false; // No renegotiation needed
        } catch {
          // Fall through to transceiver upgrade
        }
      }

      // 2. Upgrade recvonly audio transceiver to sendrecv (needs renegotiation)
      const transceivers = typeof pc.getTransceivers === 'function' ? pc.getTransceivers() : [];
      const audioTransceiver = transceivers.find(
        (tr) => tr.receiver?.track?.kind === 'audio' || tr.sender?.track?.kind === 'audio',
      );
      if (audioTransceiver) {
        try {
          audioTransceiver.direction = 'sendrecv';
          if (typeof audioTransceiver.sender?.replaceTrack === 'function') {
            await audioTransceiver.sender.replaceTrack(liveTrack);
            attachedOutboundAudioRef.current = true;
            await applyAudioSenderTuning(pc, AUDIO_MAX_BITRATE_BPS);
            return true; // Renegotiation needed to update SDP direction
          }
        } catch {
          // Fall through to addTrack
        }
      }

      pc.addTrack(liveTrack, stream);
      attachedOutboundAudioRef.current = true;
      await applyAudioSenderTuning(pc, AUDIO_MAX_BITRATE_BPS);
      return true;
    };

    syncLocalTrackToPeerRef.current = async (stream: MediaStream) => {
      const pc = pcRef.current;
      if (cancelled || !pc || pc.signalingState === 'closed') return;
      const needsRenegotiation = await attachOrReplaceLiveTrack(pc, stream);
      if (needsRenegotiation && !cancelled) {
        triggerSilentIceRestart('mic-enabled-upgrade', true);
      }
    };

    const startStatsPolling = (pc: RTCPeerConnection) => {
      clearStatsTimer();
      statsTimerRef.current = window.setInterval(() => {
        if (cancelled || pcRef.current !== pc) {
          clearStatsTimer();
          return;
        }

        // Continuously verify `<audio>` isn't silently paused on mobile Safari/Chrome while remote track is active
        const audioEl = remoteAudioElRef.current.current;
        if (audioEl && audioEl.srcObject && hasLiveAudioTrack(audioEl.srcObject)) {
          setAudioAutoplayBlocked(audioEl.paused);
        }

        const ice = pc.iceConnectionState;
        if (ice === 'connected' || ice === 'completed') {
          if (connectedSinceMsRef.current === null) {
            connectedSinceMsRef.current = Date.now();
          }
        } else {
          connectedSinceMsRef.current = null;
        }

        if (typeof pc.getStats !== 'function') {
          updateDerivedStatus(pc, prevBytesReceivedRef.current, prevBytesReceivedRef.current);
          return;
        }

        void pc
          .getStats()
          .then((report) => {
            if (cancelled || pcRef.current !== pc) return;
            const stats = extractInboundAudioStats(report);
            const prev = prevBytesReceivedRef.current;
            if (stats.bytesReceived > prev && stats.bytesReceived > 0) {
              hasEverReceivedAudioRef.current = true;
            }
            isRelayRef.current = stats.isRelay;
            prevBytesReceivedRef.current = stats.bytesReceived;
            setRemoteSpeaking(stats.audioLevel > 0.025);
            updateDerivedStatus(pc, stats.bytesReceived, prev);
          })
          .catch(() => {
            if (cancelled || pcRef.current !== pc) return;
            updateDerivedStatus(pc, prevBytesReceivedRef.current, prevBytesReceivedRef.current);
          });
      }, STATS_POLL_INTERVAL_MS);
    };

    const createFreshPeerConnection = (
      sessionId: string,
      iceServers: RTCIceServer[],
    ): RTCPeerConnection => {
      teardownPeerConnection();
      activeSessionIdRef.current = sessionId;
      restartNonceRef.current = 0;

      const pc = new RTCPeerConnection({
        iceServers,
        iceCandidatePoolSize: ICE_CANDIDATE_POOL_SIZE,
      });
      pcRef.current = pc;

      pc.onicecandidate = (event) => {
        if (cancelled || pcRef.current !== pc || !event.candidate) return;
        const json = serializeVoiceCandidate(event.candidate);
        if (!json) return;
        localIceBatchRef.current.push(json);
        if (voiceDocReadyRef.current) {
          scheduleLocalCandidateFlush(sessionId, restartNonceRef.current);
        }
      };

      pc.ontrack = (event) => {
        if (cancelled || pcRef.current !== pc) return;
        if (event.track && event.track.kind !== 'audio') return;

        // Build remote MediaStream and attach directly to persistent root `<audio>` (NEVER AudioContext!)
        const stream =
          event.streams?.[0] ||
          (typeof MediaStream !== 'undefined' && event.track
            ? new MediaStream([event.track])
            : null);
        if (!stream) return;

        setRemoteStream(stream);
        const audioEl = remoteAudioElRef.current.current;
        if (audioEl) {
          if (audioEl.srcObject !== stream) {
            audioEl.srcObject = stream;
          }
          audioEl.muted = false;
          audioEl.volume = 1;
          audioEl
            .play()
            .then(() => {
              if (!cancelled) {
                setAudioAutoplayBlocked(audioEl.paused && hasLiveAudioTrack(stream));
              }
            })
            .catch(() => {
              if (!cancelled) {
                setAudioAutoplayBlocked(true);
              }
            });
        }
      };

      pc.oniceconnectionstatechange = () => {
        if (cancelled || pcRef.current !== pc) return;
        const ice = pc.iceConnectionState;

        if (ice === 'connected' || ice === 'completed') {
          clearDisconnectGraceTimer();
          clearCooldownRetryTimer();
          disconnectedSinceMsRef.current = null;
          isReconnectingRef.current = false;
          restartLimiterRef.current.reset();
          if (connectedSinceMsRef.current === null) {
            connectedSinceMsRef.current = Date.now();
          }
          void applyAudioSenderTuning(pc, AUDIO_MAX_BITRATE_BPS);

          // Ensure remote audio resumes cleanly after an ICE restart
          const audioEl = remoteAudioElRef.current.current;
          if (audioEl && audioEl.srcObject && hasLiveAudioTrack(audioEl.srcObject) && audioEl.paused) {
            audioEl.muted = false;
            audioEl.volume = 1;
            audioEl
              .play()
              .then(() => {
                if (!cancelled) setAudioAutoplayBlocked(audioEl.paused);
              })
              .catch(() => {
                if (!cancelled) setAudioAutoplayBlocked(true);
              });
          }
        } else if (ice === 'disconnected') {
          connectedSinceMsRef.current = null;
          setRemoteSpeaking(false);
          if (disconnectedSinceMsRef.current === null) {
            disconnectedSinceMsRef.current = Date.now();
          }
          // Wait 2500ms first — 4G/5G micro-blips frequently self-recover without signaling
          if (disconnectGraceTimerRef.current === null) {
            disconnectGraceTimerRef.current = window.setTimeout(() => {
              disconnectGraceTimerRef.current = null;
              if (cancelled || pcRef.current !== pc) return;
              if (
                pc.iceConnectionState === 'disconnected' ||
                pc.iceConnectionState === 'failed'
              ) {
                triggerSilentIceRestart('disconnected-2500ms-grace-expired', false);
              }
            }, DISCONNECT_GRACE_MS);
          }
        } else if (ice === 'failed') {
          clearDisconnectGraceTimer();
          connectedSinceMsRef.current = null;
          setRemoteSpeaking(false);
          triggerSilentIceRestart('ice-failed', false);
        } else if (ice === 'closed') {
          clearDisconnectGraceTimer();
          connectedSinceMsRef.current = null;
          isReconnectingRef.current = false;
          setRemoteSpeaking(false);
        }

        updateDerivedStatus(pc, prevBytesReceivedRef.current, prevBytesReceivedRef.current);
      };

      startStatsPolling(pc);
      return pc;
    };

    const startHostHandshake = async () => {
      setVoiceStatus('negotiating');
      const sessionId = generateVoiceSessionId();
      appliedAnswerKeyRef.current = '';

      // 1. Fetch Metered TURN (4000ms timeout) & acquire mic in parallel BEFORE creating offer
      const [iceServers, acquiredStream] = await Promise.all([
        getResolvedIceServers(),
        ensureLocalAudioRef.current(),
      ]);
      const stream = acquiredStream ?? localStreamHolderRef.current.current;
      if (cancelled) return;

      const pc = createFreshPeerConnection(sessionId, iceServers);
      const hasOutboundAudio = attachAudioOrRecvOnly(pc, stream, micMutedHolderRef.current.current);
      attachedOutboundAudioRef.current = hasOutboundAudio;

      try {
        const offer = await pc.createOffer();
        if (cancelled || pcRef.current !== pc || !offer.sdp) return;
        const tunedSdp = tuneOpusSdp(offer.sdp);
        await pc.setLocalDescription({ type: 'offer', sdp: tunedSdp });
        if (cancelled || pcRef.current !== pc) return;

        await applyAudioSenderTuning(pc, AUDIO_MAX_BITRATE_BPS);

        const initialCandidates = localIceBatchRef.current.splice(0, MAX_CANDIDATES_PER_SIDE);
        localIceSentCountRef.current = initialCandidates.length;

        await updateDoc(roomRef, {
          voice: {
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
          hostHasAudio: hasOutboundAudio,
          hostMicMuted: micMutedHolderRef.current.current,
          updatedAt: serverTimestamp(),
        });
        if (cancelled || pcRef.current !== pc) return;

        voiceDocReadyRef.current = true;
        if (localIceBatchRef.current.length > 0) {
          void flushLocalCandidatesToFirestore(sessionId, 0);
        }
      } catch (err) {
        console.warn('[useVoiceCall][Host] Offer creation/write failed:', err);
        if (!cancelled) {
          setVoiceStatus('blocked-failed');
        }
      }
    };

    const handleGuestOffer = async (
      sessionId: string,
      restartNonce: number,
      offer: { type: 'offer'; sdp: string },
      initialHostCandidates: string[],
    ) => {
      const offerKey = `${sessionId}:${restartNonce}`;
      appliedOfferKeyRef.current = offerKey;

      const existingPc = pcRef.current;
      const isInPlaceIceRestart =
        activeSessionIdRef.current === sessionId &&
        restartNonce > restartNonceRef.current &&
        existingPc !== null &&
        existingPc.signalingState !== 'closed';

      if (isInPlaceIceRestart && existingPc) {
        // Silent in-place ICE restart answer on the EXISTING RTCPeerConnection (no stream/room drop!)
        isReconnectingRef.current = true;
        setVoiceStatus('reconnecting');
        clearLocalIceTimer();
        restartNonceRef.current = restartNonce;
        seenCandidatesRef.current.clear();
        pendingCandidatesRef.current = [];
        localIceBatchRef.current = [];
        localIceSentCountRef.current = 0;
        voiceDocReadyRef.current = true;

        // Ensure local mic track is live if user has granted mic
        const curStream = localStreamHolderRef.current.current;
        if (!hasLiveAudioTrack(curStream)) {
          const freshStream = await ensureLocalAudioRef.current();
          if (cancelled || appliedOfferKeyRef.current !== offerKey) return;
          if (freshStream && hasLiveAudioTrack(freshStream)) {
            await attachOrReplaceLiveTrack(existingPc, freshStream);
          }
        }

        try {
          await existingPc.setRemoteDescription(new RTCSessionDescription(offer));
          if (cancelled || pcRef.current !== existingPc) return;
          hasRemoteDescriptionRef.current = true;

          ingestRemoteCandidateStrings(existingPc, initialHostCandidates);
          await flushPendingRemoteCandidates(existingPc);
          if (cancelled || pcRef.current !== existingPc) return;

          const answer = await existingPc.createAnswer();
          if (cancelled || pcRef.current !== existingPc || !answer.sdp) return;
          const tunedSdp = tuneOpusSdp(answer.sdp);
          await existingPc.setLocalDescription({ type: 'answer', sdp: tunedSdp });
          if (cancelled || pcRef.current !== existingPc) return;

          await applyAudioSenderTuning(existingPc, AUDIO_MAX_BITRATE_BPS);

          await updateDoc(roomRef, {
            'voice.answer': {
              type: 'answer',
              sdp: tunedSdp.slice(0, 20000),
            },
            guestHasAudio: attachedOutboundAudioRef.current,
            guestMicMuted: micMutedHolderRef.current.current,
            updatedAt: serverTimestamp(),
          });
          if (cancelled || pcRef.current !== existingPc) return;

          if (localIceBatchRef.current.length > 0) {
            void flushLocalCandidatesToFirestore(sessionId, restartNonce);
          }
          return;
        } catch (err) {
          console.warn('[useVoiceCall][Guest] In-place ICE restart answer failed, falling back to fresh PC:', err);
          // Fall through cleanly to fresh PeerConnection path below
        }
      }

      // Brand-new sessionId (or fallback when existing PC cannot answer in-place)
      setVoiceStatus('negotiating');

      // 1. Resolve Metered TURN (4000ms timeout) & acquire mic BEFORE creating answer (no silent SDP!)
      const [iceServers, acquiredStream] = await Promise.all([
        getResolvedIceServers(),
        ensureLocalAudioRef.current(),
      ]);
      const stream = acquiredStream ?? localStreamHolderRef.current.current;
      if (cancelled || appliedOfferKeyRef.current !== offerKey) return;

      const pc = createFreshPeerConnection(sessionId, iceServers);
      restartNonceRef.current = restartNonce;
      voiceDocReadyRef.current = true; // Full `voice` map already exists on `rooms/{code}`
      const hasOutboundAudio = attachAudioOrRecvOnly(pc, stream, micMutedHolderRef.current.current);
      attachedOutboundAudioRef.current = hasOutboundAudio;

      try {
        // 2. Set Host's remote offer
        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        if (cancelled || pcRef.current !== pc) return;
        hasRemoteDescriptionRef.current = true;

        // 3. Flush queued + already-published host ICE candidates
        ingestRemoteCandidateStrings(pc, initialHostCandidates);
        await flushPendingRemoteCandidates(pc);
        if (cancelled || pcRef.current !== pc) return;

        // 4. Create & tune local answer, set local description, apply 28kbps cap, publish `voice.answer`
        const answer = await pc.createAnswer();
        if (cancelled || pcRef.current !== pc || !answer.sdp) return;
        const tunedSdp = tuneOpusSdp(answer.sdp);
        await pc.setLocalDescription({ type: 'answer', sdp: tunedSdp });
        if (cancelled || pcRef.current !== pc) return;

        await applyAudioSenderTuning(pc, AUDIO_MAX_BITRATE_BPS);

        setVoiceStatus('connecting-ice');
        await updateDoc(roomRef, {
          'voice.answer': {
            type: 'answer',
            sdp: tunedSdp.slice(0, 20000),
          },
          guestHasAudio: hasOutboundAudio,
          guestMicMuted: micMutedHolderRef.current.current,
          updatedAt: serverTimestamp(),
        });
        if (cancelled || pcRef.current !== pc) return;

        if (localIceBatchRef.current.length > 0) {
          void flushLocalCandidatesToFirestore(sessionId, restartNonce);
        }
      } catch (err) {
        console.warn('[useVoiceCall][Guest] Answer creation/write failed:', err);
        if (!cancelled) {
          setVoiceStatus('blocked-failed');
        }
      }
    };

    // Dedicated lightweight Firestore listener that ONLY inspects `rooms/{code}.voice`.
    // Game/chat updates become instant O(1) no-ops!
    unsubRoom = onSnapshot(
      roomRef,
      (snap) => {
        if (cancelled || !snap.exists()) return;
        const data = snap.data();
        if (!data || data.status === 'closed') return;

        const voice = parseRoomVoiceField(data.voice);
        if (!voice) return;

        if (role === 'host') {
          // Only process signaling belonging to Host's current active sessionId & restartNonce
          if (
            !activeSessionIdRef.current ||
            voice.sessionId !== activeSessionIdRef.current ||
            voice.restartNonce !== restartNonceRef.current
          ) {
            return;
          }
          const pc = pcRef.current;
          if (!pc) return;

          const answerKey = `${voice.sessionId}:${voice.restartNonce}`;
          // Apply Guest's SDP answer strictly once when signalingState === 'have-local-offer'
          if (
            voice.answer &&
            appliedAnswerKeyRef.current !== answerKey &&
            pc.signalingState === 'have-local-offer'
          ) {
            appliedAnswerKeyRef.current = answerKey;
            setVoiceStatus(isReconnectingRef.current ? 'reconnecting' : 'connecting-ice');
            void pc
              .setRemoteDescription(new RTCSessionDescription(voice.answer))
              .then(async () => {
                if (cancelled || pcRef.current !== pc) return;
                hasRemoteDescriptionRef.current = true;
                await applyAudioSenderTuning(pc, AUDIO_MAX_BITRATE_BPS);
                ingestRemoteCandidateStrings(pc, voice.guestCandidates);
                await flushPendingRemoteCandidates(pc);
              })
              .catch((err) => {
                console.warn('[useVoiceCall][Host] Failed to apply answer:', err);
                if (!cancelled) setVoiceStatus('blocked-failed');
              });
            return;
          }

          // Ingest any new guest ICE candidates (deduplicated via seenCandidatesRef)
          if (voice.guestCandidates.length > 0) {
            ingestRemoteCandidateStrings(pc, voice.guestCandidates);
          }
        } else {
          // Guest: react to a new Host offer (`sessionId:restartNonce`)
          const offerKey = `${voice.sessionId}:${voice.restartNonce}`;
          if (voice.offer && appliedOfferKeyRef.current !== offerKey) {
            void handleGuestOffer(
              voice.sessionId,
              voice.restartNonce,
              voice.offer,
              voice.hostCandidates,
            );
            return;
          }

          // Ingest any new host ICE candidates for current active session & restartNonce
          const pc = pcRef.current;
          if (
            pc &&
            activeSessionIdRef.current === voice.sessionId &&
            restartNonceRef.current === voice.restartNonce &&
            voice.hostCandidates.length > 0
          ) {
            ingestRemoteCandidateStrings(pc, voice.hostCandidates);
          }
        }
      },
      (err) => {
        console.warn('[useVoiceCall] Room voice listener error:', err);
      },
    );

    if (role === 'host') {
      void startHostHandshake();
    } else {
      setVoiceStatus('negotiating');
    }

    return () => {
      cancelled = true;
      isInitializedRef.current = false;
      triggerSilentIceRestartRef.current = () => {};
      syncLocalTrackToPeerRef.current = async () => {};
      if (unsubRoom) {
        try {
          unsubRoom();
        } catch {
          // Ignore unsubscribe errors
        }
        unsubRoom = null;
      }
      teardownPeerConnection();
    };
    // CRITICAL: NEVER add roomData, gameState, monopolyState, or chat here!
  }, [roomCode, role, bothPlayersPresent, inDuoRoom, manualRetryNonce]);

  return {
    voiceStatus,
    remoteStream,
    remoteSpeaking,
    audioAutoplayBlocked,
    unlockRemoteAudio,
    retryVoiceCall,
    handleHostRenegotiationRequest,
    notifyLocalMicGranted,
  };
}
