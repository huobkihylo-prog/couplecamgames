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
  attachAudioOrRecvOnly,
  buildVoiceIceServers,
  deriveVoiceConnectionStatus,
  extractInboundAudioStats,
  generateVoiceSessionId,
  parseRoomVoiceField,
  parseVoiceCandidate,
  serializeVoiceCandidate,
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

const STATS_POLL_INTERVAL_MS = 1500;
const ICE_BATCH_FLUSH_MS = 120;
const MAX_CANDIDATES_PER_SIDE = 75;

/**
 * Clean, isolated audio-only WebRTC hook (`useVoiceCall`).
 *
 * Strict architectural invariants:
 * 1. Stores ALL voice signaling directly on `rooms/{code}.voice` via `updateDoc` + `arrayUnion`
 *    (`sessionId`, `offer`, `answer`, `hostCandidates`, `guestCandidates`) — ZERO nested subcollections.
 * 2. Mounted ONCE at the root RoomProvider in App.tsx. The main WebRTC `useEffect` depends ONLY on
 *    `[roomCode, role, bothPlayersPresent, inDuoRoom, retryNonce]` — NEVER on `roomData`, `gameState`,
 *    `monopolyState`, or `chat`, so game/chat updates NEVER reset or duplicate the voice connection.
 * 3. Acquires microphone with echoCancellation/noiseSuppression/autoGainControl (`video: false`),
 *    attaches local audio track(s) (or `recvonly` transceiver if denied) strictly BEFORE `createOffer` / `createAnswer`.
 * 4. Plays remote audio directly on the single persistent `<audio ref={remoteAudioRef} autoPlay playsInline />`
 *    with NEVER using `AudioContext.createMediaElementSource()` (safe for iOS Safari & Android Chrome).
 * 5. Reports live diagnostic stages confirmed via `pc.getStats()` inbound audio `bytesReceived`.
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
  const [retryNonce, setRetryNonce] = useState<number>(0);

  // Mutable WebRTC state strictly in refs so React StrictMode & Firestore game updates never reset the call
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const processedCandidatesRef = useRef<Set<string>>(new Set());
  const localIceBatchRef = useRef<string[]>([]);
  const localIceSentCountRef = useRef<number>(0);
  const localIceFlushTimerRef = useRef<number | null>(null);
  const voiceDocReadyRef = useRef<boolean>(false);

  const activeSessionIdRef = useRef<string>('');
  const appliedOfferSessionRef = useRef<string>('');
  const appliedAnswerSessionRef = useRef<string>('');
  const hasRemoteDescriptionRef = useRef<boolean>(false);
  const attachedOutboundAudioRef = useRef<boolean>(false);

  const statsTimerRef = useRef<number | null>(null);
  const prevBytesReceivedRef = useRef<number>(0);
  const hasEverReceivedAudioRef = useRef<boolean>(false);
  const connectedSinceMsRef = useRef<number | null>(null);

  // Stable callback refs so they NEVER appear in the WebRTC effect dependency array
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

  /**
   * Plays `remoteAudioRef.current` directly inside a user gesture ("🔊 Tap to Enable Sound")
   * and disappears once playback succeeds.
   */
  const unlockRemoteAudio = useCallback(async (): Promise<void> => {
    const audioEl = remoteAudioRef.current;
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
      setAudioAutoplayBlocked(audioEl.paused);
    } catch {
      setAudioAutoplayBlocked(true);
    }
  }, [remoteAudioRef]);

  /**
   * Clean one-tap retry: Host starts a fresh `voice.sessionId` immediately;
   * Guest requests Host to generate a fresh `voice.sessionId` (and also bumps local nonce).
   */
  const retryVoiceCall = useCallback((): void => {
    void unlockRemoteAudio();
    if (!bothPlayersRef.current) return;
    if (roleRef.current === 'host') {
      setRetryNonce((n) => n + 1);
    } else {
      setVoiceStatus('negotiating');
      onRequestHostRenegotiateRef.current?.();
    }
  }, [unlockRemoteAudio]);

  const handleHostRenegotiationRequest = useCallback((): void => {
    if (roleRef.current === 'host' && bothPlayersRef.current) {
      setRetryNonce((n) => n + 1);
    }
  }, []);

  /**
   * Called when user grants microphone permission AFTER initially joining in `recvonly` mode.
   * Cleanly renegotiates so outbound audio track is added to a fresh offer/answer.
   */
  const notifyLocalMicGranted = useCallback((): void => {
    if (!bothPlayersRef.current) return;
    if (!pcRef.current) return;
    if (attachedOutboundAudioRef.current) return;

    if (roleRef.current === 'host') {
      setRetryNonce((n) => n + 1);
    } else {
      onRequestHostRenegotiateRef.current?.();
    }
  }, []);

  // Re-attempt audio.play() seamlessly on any user tap if mobile autoplay was blocked
  useEffect(() => {
    if (!audioAutoplayBlocked) return;
    const onPointerDown = () => {
      const el = remoteAudioRef.current;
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
  }, [audioAutoplayBlocked, remoteAudioRef]);

  // Core isolated WebRTC lifecycle — depends ONLY on roomCode, role, bothPlayersPresent, inDuoRoom, retryNonce!
  useEffect(() => {
    let cancelled = false;
    let unsubRoom: Unsubscribe | null = null;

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

    const teardownPeerConnection = () => {
      clearLocalIceTimer();
      clearStatsTimer();
      pendingCandidatesRef.current = [];
      processedCandidatesRef.current.clear();
      localIceBatchRef.current = [];
      localIceSentCountRef.current = 0;
      voiceDocReadyRef.current = false;
      hasRemoteDescriptionRef.current = false;
      attachedOutboundAudioRef.current = false;
      prevBytesReceivedRef.current = 0;
      hasEverReceivedAudioRef.current = false;
      connectedSinceMsRef.current = null;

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

      const audioEl = remoteAudioRef.current;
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
      appliedOfferSessionRef.current = '';
      appliedAnswerSessionRef.current = '';
      setVoiceStatus('idle');
      return () => {
        cancelled = true;
      };
    }

    // Case 2: In a Duo room, waiting for partner to join
    if (!bothPlayersPresent) {
      teardownPeerConnection();
      activeSessionIdRef.current = '';
      appliedOfferSessionRef.current = '';
      appliedAnswerSessionRef.current = '';
      setVoiceStatus('waiting-partner');
      return () => {
        cancelled = true;
      };
    }

    // Case 3: Both Host and Guest are present -> isolated audio-only WebRTC handshake on `rooms/{code}.voice`
    if (typeof RTCPeerConnection === 'undefined') {
      setVoiceStatus('blocked-failed');
      return () => {
        cancelled = true;
      };
    }

    const roomRef = doc(db, 'rooms', roomCode);
    const localCandidateField =
      role === 'host' ? 'voice.hostCandidates' : 'voice.guestCandidates';

    const flushLocalCandidatesToFirestore = async (expectedSessionId: string) => {
      clearLocalIceTimer();
      if (cancelled || !voiceDocReadyRef.current) return;
      if (activeSessionIdRef.current !== expectedSessionId) return;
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

    const scheduleLocalCandidateFlush = (expectedSessionId: string) => {
      if (localIceFlushTimerRef.current !== null) return;
      localIceFlushTimerRef.current = window.setTimeout(() => {
        void flushLocalCandidatesToFirestore(expectedSessionId);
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
        if (processedCandidatesRef.current.has(rawStr)) continue;
        processedCandidatesRef.current.add(rawStr);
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
      });
      setVoiceStatus(next);
    };

    const startStatsPolling = (pc: RTCPeerConnection) => {
      clearStatsTimer();
      statsTimerRef.current = window.setInterval(() => {
        if (cancelled || pcRef.current !== pc) {
          clearStatsTimer();
          return;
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

    const createFreshPeerConnection = (sessionId: string): RTCPeerConnection => {
      teardownPeerConnection();
      activeSessionIdRef.current = sessionId;

      const pc = new RTCPeerConnection({
        iceServers: buildVoiceIceServers(),
        iceCandidatePoolSize: 6,
      });
      pcRef.current = pc;

      pc.onicecandidate = (event) => {
        if (cancelled || pcRef.current !== pc || !event.candidate) return;
        const json = serializeVoiceCandidate(event.candidate);
        if (!json) return;
        localIceBatchRef.current.push(json);
        if (voiceDocReadyRef.current) {
          scheduleLocalCandidateFlush(sessionId);
        }
      };

      pc.ontrack = (event) => {
        if (cancelled || pcRef.current !== pc) return;
        if (event.track && event.track.kind !== 'audio') return;

        // Build remote MediaStream and attach directly to persistent root <audio> (NEVER AudioContext!)
        const stream =
          event.streams?.[0] ||
          (typeof MediaStream !== 'undefined' && event.track ? new MediaStream([event.track]) : null);
        if (!stream) return;

        setRemoteStream(stream);
        const audioEl = remoteAudioRef.current;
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
                setAudioAutoplayBlocked(audioEl.paused);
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
          if (connectedSinceMsRef.current === null) {
            connectedSinceMsRef.current = Date.now();
          }
        } else if (ice === 'failed' || ice === 'disconnected' || ice === 'closed') {
          connectedSinceMsRef.current = null;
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
      appliedAnswerSessionRef.current = '';

      // 1. Acquire mic FIRST before creating offer (no silent SDP!)
      const stream = (await ensureLocalAudioRef.current()) ?? localStreamRef.current;
      if (cancelled) return;

      const pc = createFreshPeerConnection(sessionId);
      const hasOutboundAudio = attachAudioOrRecvOnly(pc, stream, micMutedRef.current);
      attachedOutboundAudioRef.current = hasOutboundAudio;

      try {
        const offer = await pc.createOffer();
        if (cancelled || pcRef.current !== pc || !offer.sdp) return;
        await pc.setLocalDescription(offer);
        if (cancelled || pcRef.current !== pc) return;

        // Include any ICE candidates gathered immediately during setLocalDescription
        const initialCandidates = localIceBatchRef.current.splice(0, MAX_CANDIDATES_PER_SIDE);
        localIceSentCountRef.current = initialCandidates.length;

        await updateDoc(roomRef, {
          voice: {
            sessionId,
            offer: {
              type: 'offer',
              sdp: offer.sdp.slice(0, 20000),
            },
            answer: null,
            hostCandidates: initialCandidates,
            guestCandidates: [],
          },
          hostHasAudio: hasOutboundAudio,
          hostMicMuted: micMutedRef.current,
          updatedAt: serverTimestamp(),
        });
        if (cancelled || pcRef.current !== pc) return;

        voiceDocReadyRef.current = true;
        if (localIceBatchRef.current.length > 0) {
          void flushLocalCandidatesToFirestore(sessionId);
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
      offer: { type: 'offer'; sdp: string },
      initialHostCandidates: string[],
    ) => {
      appliedOfferSessionRef.current = sessionId;
      setVoiceStatus('negotiating');

      // 1. Acquire mic FIRST before creating answer (no silent SDP!)
      const stream = (await ensureLocalAudioRef.current()) ?? localStreamRef.current;
      if (cancelled || appliedOfferSessionRef.current !== sessionId) return;

      const pc = createFreshPeerConnection(sessionId);
      voiceDocReadyRef.current = true; // Full `voice` map already exists on `rooms/{code}`!
      const hasOutboundAudio = attachAudioOrRecvOnly(pc, stream, micMutedRef.current);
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

        // 4. Create & set local answer, then publish `voice.answer` via updateDoc
        const answer = await pc.createAnswer();
        if (cancelled || pcRef.current !== pc || !answer.sdp) return;
        await pc.setLocalDescription(answer);
        if (cancelled || pcRef.current !== pc) return;

        setVoiceStatus('connecting-ice');
        await updateDoc(roomRef, {
          'voice.answer': {
            type: 'answer',
            sdp: answer.sdp.slice(0, 20000),
          },
          guestHasAudio: hasOutboundAudio,
          guestMicMuted: micMutedRef.current,
          updatedAt: serverTimestamp(),
        });
        if (cancelled || pcRef.current !== pc) return;

        if (localIceBatchRef.current.length > 0) {
          void flushLocalCandidatesToFirestore(sessionId);
        }
      } catch (err) {
        console.warn('[useVoiceCall][Guest] Answer creation/write failed:', err);
        if (!cancelled) {
          setVoiceStatus('blocked-failed');
        }
      }
    };

    // Dedicated lightweight Firestore listener that ONLY inspects `rooms/{code}.voice`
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
          // Only process signaling belonging to Host's current active sessionId
          if (!activeSessionIdRef.current || voice.sessionId !== activeSessionIdRef.current) {
            return;
          }
          const pc = pcRef.current;
          if (!pc) return;

          // Apply Guest's SDP answer strictly once when signalingState === 'have-local-offer'
          if (
            voice.answer &&
            appliedAnswerSessionRef.current !== voice.sessionId &&
            pc.signalingState === 'have-local-offer'
          ) {
            appliedAnswerSessionRef.current = voice.sessionId;
            setVoiceStatus('connecting-ice');
            void pc
              .setRemoteDescription(new RTCSessionDescription(voice.answer))
              .then(async () => {
                if (cancelled || pcRef.current !== pc) return;
                hasRemoteDescriptionRef.current = true;
                ingestRemoteCandidateStrings(pc, voice.guestCandidates);
                await flushPendingRemoteCandidates(pc);
              })
              .catch((err) => {
                console.warn('[useVoiceCall][Host] Failed to apply answer:', err);
                if (!cancelled) setVoiceStatus('blocked-failed');
              });
            return;
          }

          // Ingest any new guest ICE candidates (deduplicated via processedCandidatesRef)
          if (voice.guestCandidates.length > 0) {
            ingestRemoteCandidateStrings(pc, voice.guestCandidates);
          }
        } else {
          // Guest: react to a new Host offer (`voice.sessionId`)
          if (voice.offer && appliedOfferSessionRef.current !== voice.sessionId) {
            void handleGuestOffer(voice.sessionId, voice.offer, voice.hostCandidates);
            return;
          }

          // Ingest any new host ICE candidates for current session
          const pc = pcRef.current;
          if (pc && activeSessionIdRef.current === voice.sessionId && voice.hostCandidates.length > 0) {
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
  }, [roomCode, role, bothPlayersPresent, inDuoRoom, retryNonce, remoteAudioRef, localStreamRef, micMutedRef]);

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
