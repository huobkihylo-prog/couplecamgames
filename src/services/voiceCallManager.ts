import {
  addDoc,
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import type { RoomRole, VoiceConnectionStatus } from '../types/duoplay';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { sanitizeIceCandidate } from '../utils/roomCode';
import {
  buildVoiceIceServers,
  deriveVoiceConnectionStatus,
  extractInboundAudioStats,
  generateVoiceSessionId,
  IceCandidateQueue,
} from './voiceCallLogic';

export interface VoiceSdpPayload {
  type: 'offer' | 'answer';
  sdp: string;
}

export interface FirestoreVoiceSessionDoc {
  offer: VoiceSdpPayload;
  answer: VoiceSdpPayload | null;
  hostHasAudio: boolean;
  guestHasAudio: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FirestoreVoiceCandidateDoc {
  sender: RoomRole;
  candidate: {
    candidate: string;
    sdpMid: string | null;
    sdpMLineIndex: number | null;
    usernameFragment?: string | null;
  };
  createdAt?: unknown;
}

export interface VoiceSignalingAdapter {
  createVoiceSession: (
    roomCode: string,
    sessionId: string,
    data: FirestoreVoiceSessionDoc,
  ) => Promise<void>;
  updateVoiceAnswer: (
    roomCode: string,
    sessionId: string,
    patch: { answer: VoiceSdpPayload; guestHasAudio: boolean; updatedAt: unknown },
  ) => Promise<void>;
  subscribeVoiceSession: (
    roomCode: string,
    sessionId: string,
    onData: (docData: FirestoreVoiceSessionDoc | null) => void,
    onError: (err: unknown) => void,
  ) => Unsubscribe;
  subscribeLatestVoiceSession: (
    roomCode: string,
    onSession: (sessionId: string, docData: FirestoreVoiceSessionDoc) => void,
    onError: (err: unknown) => void,
  ) => Unsubscribe;
  addVoiceCandidate: (
    roomCode: string,
    sessionId: string,
    data: FirestoreVoiceCandidateDoc,
  ) => Promise<void>;
  subscribeVoiceCandidates: (
    roomCode: string,
    sessionId: string,
    onAdded: (id: string, cand: FirestoreVoiceCandidateDoc) => void,
    onError: (err: unknown) => void,
  ) => Unsubscribe;
  serverNow: () => unknown;
}

const DEFAULT_VOICE_SIGNALING_ADAPTER: VoiceSignalingAdapter = {
  async createVoiceSession(roomCode, sessionId, data) {
    const path = `rooms/${roomCode}/voice/${sessionId}`;
    try {
      await setDoc(doc(db, 'rooms', roomCode, 'voice', sessionId), data);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },
  async updateVoiceAnswer(roomCode, sessionId, patch) {
    const path = `rooms/${roomCode}/voice/${sessionId}`;
    try {
      await updateDoc(doc(db, 'rooms', roomCode, 'voice', sessionId), patch);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },
  subscribeVoiceSession(roomCode, sessionId, onData, onError) {
    const path = `rooms/${roomCode}/voice/${sessionId}`;
    return onSnapshot(
      doc(db, 'rooms', roomCode, 'voice', sessionId),
      (snap) => {
        onData(snap.exists() ? (snap.data() as FirestoreVoiceSessionDoc) : null);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, path);
        } catch (wrapped) {
          onError(wrapped);
        }
      },
    );
  },
  subscribeLatestVoiceSession(roomCode, onSession, onError) {
    const path = `rooms/${roomCode}/voice`;
    const q = query(
      collection(db, 'rooms', roomCode, 'voice'),
      orderBy('createdAt', 'desc'),
      limit(1),
    );
    return onSnapshot(
      q,
      (snapshot) => {
        const latestDoc = snapshot.docs[0];
        if (!latestDoc) return;
        const data = latestDoc.data() as FirestoreVoiceSessionDoc;
        if (data?.offer?.sdp) {
          onSession(latestDoc.id, data);
        }
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped);
        }
      },
    );
  },
  async addVoiceCandidate(roomCode, sessionId, data) {
    const path = `rooms/${roomCode}/voice/${sessionId}/candidates`;
    try {
      await addDoc(collection(db, 'rooms', roomCode, 'voice', sessionId, 'candidates'), data);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },
  subscribeVoiceCandidates(roomCode, sessionId, onAdded, onError) {
    const path = `rooms/${roomCode}/voice/${sessionId}/candidates`;
    const q = query(
      collection(db, 'rooms', roomCode, 'voice', sessionId, 'candidates'),
      orderBy('createdAt', 'asc'),
    );
    return onSnapshot(
      q,
      (snapshot) => {
        // Strictly read ONLY 'added' docChanges so ICE candidates are never added twice
        for (const change of snapshot.docChanges()) {
          if (change.type === 'added') {
            onAdded(change.doc.id, change.doc.data() as FirestoreVoiceCandidateDoc);
          }
        }
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (wrapped) {
          onError(wrapped);
        }
      },
    );
  },
  serverNow: () => serverTimestamp(),
};

export interface VoiceCallManagerCallbacks {
  ensureLocalAudioStream: () => Promise<MediaStream | null>;
  getLocalMicMuted: () => boolean;
  getRemoteAudioElement: () => HTMLAudioElement | null;
  onVoiceStatusChange: (status: VoiceConnectionStatus) => void;
  onRemoteStreamChange: (stream: MediaStream | null) => void;
  onRemoteSpeakingChange: (speaking: boolean) => void;
  onAutoplayBlockedChange: (blocked: boolean) => void;
  onRequestHostRenegotiate: () => void;
}

const VOICE_STATS_POLL_MS = 2000;

/**
 * Isolated two-way audio-only WebRTC Voice Call Manager.
 * - Acquires microphone & attaches audio track BEFORE createOffer() / createAnswer() (zero silent SDP).
 * - Uses isolated per-handshake Firestore docs `rooms/{code}/voice/{sessionId}` + `/candidates`.
 * - Queues incoming ICE candidates until `pc.remoteDescription` is set, then flushes in FIFO order.
 * - Binds remote audio directly to a single persistent root `<audio autoPlay playsInline />` element
 *   (NEVER connecting remoteStream to AudioContext).
 * - Polls `pc.getStats()` every 2s for `inbound-rtp` audio packets to drive live status & retry.
 */
export class VoiceCallManager {
  private readonly callbacks: VoiceCallManagerCallbacks;
  private readonly adapter: VoiceSignalingAdapter;
  private readonly peerConnectionFactory: (config: RTCConfiguration) => RTCPeerConnection;

  private pc: RTCPeerConnection | null = null;
  private remoteStream: MediaStream | null = null;
  private candidateQueue = new IceCandidateQueue();
  private seenCandidateIds = new Set<string>();

  private activeRoomCode = '';
  private activeRole: RoomRole | null = null;
  private activeSessionId = '';
  private handledGuestSessionId = '';
  private hasAttachedLocalTrack = false;
  private opGen = 0;

  private unsubVoiceList: Unsubscribe | null = null;
  private unsubVoiceSession: Unsubscribe | null = null;
  private unsubVoiceCandidates: Unsubscribe | null = null;

  private statsTimer: ReturnType<typeof setInterval> | null = null;
  private connectedSinceMs: number | null = null;
  private lastBytesReceived = 0;
  private lastStatus: VoiceConnectionStatus = 'idle';

  constructor(
    callbacks: VoiceCallManagerCallbacks,
    options?: {
      adapter?: VoiceSignalingAdapter;
      peerConnectionFactory?: (config: RTCConfiguration) => RTCPeerConnection;
    },
  ) {
    this.callbacks = callbacks;
    this.adapter = options?.adapter ?? DEFAULT_VOICE_SIGNALING_ADAPTER;
    this.peerConnectionFactory =
      options?.peerConnectionFactory ?? ((cfg) => new RTCPeerConnection(cfg));
  }

  public getActiveSessionId(): string {
    return this.activeSessionId;
  }

  public getPeerConnection(): RTCPeerConnection | null {
    return this.pc;
  }

  public hasOutboundAudioTrack(): boolean {
    return this.hasAttachedLocalTrack;
  }

  private emitStatus(next: VoiceConnectionStatus): void {
    if (this.lastStatus !== next) {
      this.lastStatus = next;
      this.callbacks.onVoiceStatusChange(next);
    }
  }

  /**
   * Starts voice signaling ONLY once both `hostName` and `guestName` exist in the room.
   * Safe to call repeatedly across React renders: no-ops if already bound to the same room+role.
   */
  public start(roomCode: string, role: RoomRole): void {
    if (!roomCode) return;
    if (this.activeRoomCode === roomCode && this.activeRole === role && this.opGen > 0) {
      return;
    }

    this.stop();
    this.activeRoomCode = roomCode;
    this.activeRole = role;
    this.handledGuestSessionId = '';
    const gen = ++this.opGen;

    if (role === 'host') {
      void this.initiateHostHandshake(roomCode, gen);
    } else {
      this.listenForHostOffers(roomCode, gen);
    }
  }

  /**
   * Cleanly tears down peer connection, timers, and Firestore voice listeners.
   */
  public stop(): void {
    this.opGen += 1;
    this.activeRoomCode = '';
    this.activeRole = null;
    this.activeSessionId = '';
    this.handledGuestSessionId = '';
    this.closeHandshakeOnly();
    this.clearVoiceListSubscription();
    this.emitStatus('idle');
    this.callbacks.onRemoteSpeakingChange(false);
    this.callbacks.onAutoplayBlockedChange(false);
  }

  /**
   * Triggered when the user taps the status pill to retry/reconnect, or when Host receives
   * a renegotiation request from Guest (e.g. after Guest enables mic or recovers from ICE failure).
   */
  public retryConnection(): void {
    if (!this.activeRoomCode || !this.activeRole) return;
    const roomCode = this.activeRoomCode;
    const role = this.activeRole;

    if (role === 'host') {
      const gen = ++this.opGen;
      void this.initiateHostHandshake(roomCode, gen);
    } else {
      // Guest asks Host to open a clean new voice/{sessionId} handshake
      this.emitStatus('connecting');
      this.callbacks.onRequestHostRenegotiate();
    }
  }

  /**
   * Called by Host when Guest sends `ICE_RESTART_REQ` (retry or late mic grant).
   */
  public handleRenegotiationRequest(): void {
    if (!this.activeRoomCode || this.activeRole !== 'host') return;
    const gen = ++this.opGen;
    void this.initiateHostHandshake(this.activeRoomCode, gen);
  }

  /**
   * If a player initially connected without a mic (`recvonly`) and grants mic permission later,
   * triggers clean renegotiation so both peers switch to full two-way `sendrecv` audio.
   * When an outbound audio track is ALREADY attached, Mute/Unmute ONLY toggles `track.enabled`
   * and NEVER calls `renegotiate` or `pc.close()`.
   */
  public notifyLocalStreamUpdated(stream: MediaStream | null): void {
    const audioTrack = stream?.getAudioTracks()[0] ?? null;
    if (!audioTrack || !this.activeRoomCode || !this.activeRole) return;

    if (this.hasAttachedLocalTrack && this.pc) {
      // Track already attached in SDP — simply swap track cleanly if it's a different MediaStreamTrack
      const sender = this.pc
        .getSenders()
        .find((s) => s.track?.kind === 'audio');
      if (sender && sender.track !== audioTrack) {
        void sender.replaceTrack(audioTrack).catch(() => {});
      }
      return;
    }

    // Previously connected in `recvonly` mode (no outbound audio track in SDP) -> renegotiate cleanly!
    if (this.pc && !this.hasAttachedLocalTrack) {
      this.retryConnection();
    }
  }

  /**
   * Directly unlocks / resumes playback on the persistent root `<audio>` element.
   * Must be called inside user click handlers (Create Room, Join Room, Mic, Tap to Hear Partner).
   */
  public async unlockRemoteAudioPlayback(): Promise<boolean> {
    const audioEl = this.callbacks.getRemoteAudioElement();
    if (!audioEl) return false;
    audioEl.muted = false;
    audioEl.volume = 1;

    if (!audioEl.srcObject) {
      // Gently bless the <audio> element during a user gesture on iOS Safari without throwing
      try {
        const playAttempt = audioEl.play();
        if (playAttempt && typeof playAttempt.catch === 'function') {
          playAttempt.catch(() => {});
        }
      } catch {
        // Ignore empty-src play rejection during warm-up
      }
      this.callbacks.onAutoplayBlockedChange(false);
      return true;
    }

    try {
      await audioEl.play();
      const blocked = audioEl.paused && this.hasLiveRemoteAudioTrack();
      this.callbacks.onAutoplayBlockedChange(blocked);
      return !blocked;
    } catch {
      this.callbacks.onAutoplayBlockedChange(true);
      return false;
    }
  }

  private hasLiveRemoteAudioTrack(): boolean {
    if (!this.remoteStream) return false;
    return this.remoteStream
      .getAudioTracks()
      .some((track) => track.readyState === 'live');
  }

  private clearVoiceListSubscription(): void {
    if (this.unsubVoiceList) {
      try {
        this.unsubVoiceList();
      } catch {
        // Ignore
      }
      this.unsubVoiceList = null;
    }
  }

  private clearSessionSubscriptions(): void {
    if (this.unsubVoiceSession) {
      try {
        this.unsubVoiceSession();
      } catch {
        // Ignore
      }
      this.unsubVoiceSession = null;
    }
    if (this.unsubVoiceCandidates) {
      try {
        this.unsubVoiceCandidates();
      } catch {
        // Ignore
      }
      this.unsubVoiceCandidates = null;
    }
  }

  private stopStatsPolling(): void {
    if (this.statsTimer !== null) {
      clearInterval(this.statsTimer);
      this.statsTimer = null;
    }
    this.connectedSinceMs = null;
    this.lastBytesReceived = 0;
  }

  private closeHandshakeOnly(): void {
    this.stopStatsPolling();
    this.clearSessionSubscriptions();
    this.candidateQueue.clear();
    this.seenCandidateIds.clear();
    this.hasAttachedLocalTrack = false;

    if (this.pc) {
      try {
        this.pc.onicecandidate = null;
        this.pc.ontrack = null;
        this.pc.oniceconnectionstatechange = null;
        this.pc.onconnectionstatechange = null;
        this.pc.close();
      } catch {
        // Ignore close errors
      }
      this.pc = null;
    }

    this.remoteStream = null;
    this.callbacks.onRemoteStreamChange(null);
    const audioEl = this.callbacks.getRemoteAudioElement();
    if (audioEl) {
      audioEl.srcObject = null;
    }
  }

  private attachLocalAudioOrRecvOnly(
    pc: RTCPeerConnection,
    localStream: MediaStream | null,
  ): boolean {
    const audioTracks = localStream?.getAudioTracks().filter((t) => t.readyState === 'live') ?? [];
    if (audioTracks.length > 0 && localStream) {
      const muted = this.callbacks.getLocalMicMuted();
      for (const track of audioTracks) {
        track.enabled = !muted;
        pc.addTrack(track, localStream);
      }
      this.hasAttachedLocalTrack = true;
      return true;
    }

    // Mic denied or unavailable: still receive remote partner audio via recvonly transceiver
    if (typeof pc.addTransceiver === 'function') {
      pc.addTransceiver('audio', { direction: 'recvonly' });
    }
    this.hasAttachedLocalTrack = false;
    return false;
  }

  private createPeerConnection(
    roomCode: string,
    sessionId: string,
    role: RoomRole,
    gen: number,
  ): RTCPeerConnection | null {
    if (typeof RTCPeerConnection === 'undefined') {
      return null;
    }

    const pc = this.peerConnectionFactory({
      iceServers: buildVoiceIceServers(),
      iceCandidatePoolSize: 4,
    });

    pc.onicecandidate = (event) => {
      if (gen !== this.opGen || this.pc !== pc || !event.candidate) return;
      const serialized = sanitizeIceCandidate(
        typeof event.candidate.toJSON === 'function' ? event.candidate.toJSON() : event.candidate,
      );
      if (!serialized.candidate) return;

      void this.adapter
        .addVoiceCandidate(roomCode, sessionId, {
          sender: role,
          candidate: serialized,
          createdAt: this.adapter.serverNow(),
        })
        .catch(() => {});
    };

    pc.ontrack = (event) => {
      if (gen !== this.opGen || this.pc !== pc) return;
      if (event.track && event.track.kind !== 'audio') return;

      // Build stream reliably even when event.streams is empty on Safari/Firefox
      const stream =
        event.streams && event.streams.length > 0
          ? event.streams[0]
          : new MediaStream([event.track]);

      this.remoteStream = stream;
      this.callbacks.onRemoteStreamChange(stream);

      const audioEl = this.callbacks.getRemoteAudioElement();
      if (audioEl) {
        if (audioEl.srcObject !== stream) {
          audioEl.srcObject = stream;
        }
        audioEl.muted = false;
        audioEl.volume = 1;
        const playPromise = audioEl.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise
            .then(() => {
              if (gen !== this.opGen) return;
              const blocked = audioEl.paused && this.hasLiveRemoteAudioTrack();
              this.callbacks.onAutoplayBlockedChange(blocked);
            })
            .catch(() => {
              if (gen !== this.opGen) return;
              this.callbacks.onAutoplayBlockedChange(true);
            });
        }
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (gen !== this.opGen || this.pc !== pc) return;
      const iceState = pc.iceConnectionState;
      if (iceState === 'connected' || iceState === 'completed') {
        if (this.connectedSinceMs === null) {
          this.connectedSinceMs = Date.now();
        }
      } else {
        this.connectedSinceMs = null;
      }

      const nextStatus = deriveVoiceConnectionStatus({
        hasPeerConnection: true,
        iceState,
        bytesReceived: this.lastBytesReceived,
        prevBytesReceived: this.lastBytesReceived,
        connectedSinceMs: this.connectedSinceMs,
        nowMs: Date.now(),
      });
      this.emitStatus(nextStatus);
    };

    return pc;
  }

  private subscribeCandidatesForSession(
    roomCode: string,
    sessionId: string,
    role: RoomRole,
    pc: RTCPeerConnection,
    gen: number,
  ): void {
    this.unsubVoiceCandidates = this.adapter.subscribeVoiceCandidates(
      roomCode,
      sessionId,
      (id, candDoc) => {
        if (gen !== this.opGen || this.pc !== pc) return;
        if (this.seenCandidateIds.has(id)) return;
        this.seenCandidateIds.add(id);
        if (candDoc.sender === role) return;

        const init: RTCIceCandidateInit = {
          candidate: candDoc.candidate.candidate,
          sdpMid: candDoc.candidate.sdpMid ?? undefined,
          sdpMLineIndex: candDoc.candidate.sdpMLineIndex ?? undefined,
          usernameFragment: candDoc.candidate.usernameFragment ?? undefined,
        };

        void this.candidateQueue
          .enqueueOrApply(init, async (c) => {
            if (gen !== this.opGen || this.pc !== pc) return;
            await pc.addIceCandidate(c);
          })
          .catch(() => {});
      },
      (err) => {
        if (gen !== this.opGen) return;
        console.warn('[Parcheesi Voice] Candidate listener error:', err);
      },
    );
  }

  private startStatsPolling(pc: RTCPeerConnection, gen: number): void {
    this.stopStatsPolling();
    this.statsTimer = setInterval(() => {
      if (gen !== this.opGen || this.pc !== pc) {
        this.stopStatsPolling();
        return;
      }

      if (typeof pc.getStats !== 'function') return;

      void pc
        .getStats()
        .then((report) => {
          if (gen !== this.opGen || this.pc !== pc) return;

          const inbound = extractInboundAudioStats(report);
          const prevBytes = this.lastBytesReceived;
          this.lastBytesReceived = inbound.bytesReceived;

          const iceState = pc.iceConnectionState;
          if ((iceState === 'connected' || iceState === 'completed') && this.connectedSinceMs === null) {
            this.connectedSinceMs = Date.now();
          }

          const nextStatus = deriveVoiceConnectionStatus({
            hasPeerConnection: true,
            iceState,
            bytesReceived: inbound.bytesReceived,
            prevBytesReceived: prevBytes,
            connectedSinceMs: this.connectedSinceMs,
            nowMs: Date.now(),
          });
          this.emitStatus(nextStatus);

          // Remote speaking indicator derived cleanly from WebRTC RTP stats (ZERO AudioContext on remoteStream!)
          const remoteIsTalking =
            inbound.audioLevel > 0.025 ||
            (inbound.bytesReceived > prevBytes && inbound.audioLevel > 0.012);
          this.callbacks.onRemoteSpeakingChange(remoteIsTalking);

          // Also detect silent paused <audio> element on mobile browsers while remote audio track is live
          const audioEl = this.callbacks.getRemoteAudioElement();
          if (audioEl && audioEl.srcObject && this.hasLiveRemoteAudioTrack() && audioEl.paused) {
            this.callbacks.onAutoplayBlockedChange(true);
          }
        })
        .catch(() => {});
    }, VOICE_STATS_POLL_MS);
  }

  /**
   * HOST ONLY:
   * 1. Acquire local microphone FIRST (or fallback cleanly to recvonly).
   * 2. Attach audio track BEFORE pc.createOffer().
   * 3. Write fresh `rooms/{code}/voice/{sessionId}` with offer.
   * 4. Listen ONLY to that sessionId for Guest answer (ignoring unless signalingState === 'have-local-offer').
   */
  private async initiateHostHandshake(roomCode: string, gen: number): Promise<void> {
    this.closeHandshakeOnly();
    this.emitStatus('connecting');

    // Step 1: Acquire mic BEFORE creating offer (never send silent SDP when mic is available)
    const localStream = await this.callbacks.ensureLocalAudioStream();
    if (gen !== this.opGen || this.activeRoomCode !== roomCode || this.activeRole !== 'host') {
      return;
    }

    const sessionId = generateVoiceSessionId();
    this.activeSessionId = sessionId;

    const pc = this.createPeerConnection(roomCode, sessionId, 'host', gen);
    if (!pc) return;
    this.pc = pc;

    // Step 2: Attach local audio track (or recvonly transceiver) BEFORE createOffer()
    const hostHasAudio = this.attachLocalAudioOrRecvOnly(pc, localStream);

    // Subscribe to remote ICE candidates for this fresh sessionId
    this.subscribeCandidatesForSession(roomCode, sessionId, 'host', pc, gen);
    this.startStatsPolling(pc, gen);

    try {
      const offer = await pc.createOffer();
      if (gen !== this.opGen || this.pc !== pc) return;
      await pc.setLocalDescription(offer);
      if (gen !== this.opGen || this.pc !== pc || !offer.sdp) return;

      await this.adapter.createVoiceSession(roomCode, sessionId, {
        offer: { type: 'offer', sdp: offer.sdp.slice(0, 20000) },
        answer: null,
        hostHasAudio,
        guestHasAudio: false,
        createdAt: this.adapter.serverNow(),
        updatedAt: this.adapter.serverNow(),
      });
      if (gen !== this.opGen || this.pc !== pc) return;

      // Listen strictly for Guest answer on this exact sessionId
      this.unsubVoiceSession = this.adapter.subscribeVoiceSession(
        roomCode,
        sessionId,
        (sessionDoc) => {
          if (gen !== this.opGen || this.pc !== pc) return;
          if (!sessionDoc?.answer?.sdp) return;
          // Guard: ignore duplicate or late answers unless awaiting a local offer answer
          if (pc.signalingState !== 'have-local-offer') return;

          void (async () => {
            try {
              await pc.setRemoteDescription({ type: 'answer', sdp: sessionDoc.answer!.sdp });
              if (gen !== this.opGen || this.pc !== pc) return;
              await this.candidateQueue.flush(async (c) => {
                if (gen !== this.opGen || this.pc !== pc) return;
                await pc.addIceCandidate(c);
              });
            } catch (err) {
              console.warn('[Parcheesi Voice][Host] Failed to apply remote answer:', err);
            }
          })();
        },
        (err) => {
          if (gen !== this.opGen) return;
          console.warn('[Parcheesi Voice][Host] Voice session listener error:', err);
        },
      );
    } catch (err) {
      if (gen !== this.opGen) return;
      console.warn('[Parcheesi Voice][Host] Handshake setup failed:', err);
      this.emitStatus('failed');
    }
  }

  /**
   * GUEST ONLY:
   * Watches `rooms/{code}/voice` for the latest Host offer (`sessionId`).
   */
  private listenForHostOffers(roomCode: string, gen: number): void {
    this.clearVoiceListSubscription();
    this.emitStatus('connecting');

    this.unsubVoiceList = this.adapter.subscribeLatestVoiceSession(
      roomCode,
      (sessionId, sessionDoc) => {
        if (gen !== this.opGen || this.activeRoomCode !== roomCode || this.activeRole !== 'guest') {
          return;
        }
        if (!sessionDoc?.offer?.sdp) return;
        // Never re-answer a sessionId we already answered
        if (sessionId === this.handledGuestSessionId) return;

        // If the latest session already has an answer (e.g., Guest refreshed the page),
        // ask Host to open a brand-new session rather than attempting to overwrite the answered doc.
        if (sessionDoc.answer !== null) {
          this.handledGuestSessionId = sessionId;
          this.callbacks.onRequestHostRenegotiate();
          return;
        }

        this.handledGuestSessionId = sessionId;
        const answerGen = ++this.opGen;
        // Keep voice list listener alive across renegotiations by storing latest opGen
        this.listenForHostOffersKeepAlive(roomCode, sessionId, sessionDoc.offer, answerGen);
      },
      (err) => {
        if (gen !== this.opGen) return;
        console.warn('[Parcheesi Voice][Guest] Voice list listener error:', err);
      },
    );
  }

  private listenForHostOffersKeepAlive(
    roomCode: string,
    sessionId: string,
    offer: VoiceSdpPayload,
    gen: number,
  ): void {
    // Re-bind the list listener to the current opGen so future Host renegotiations are received
    this.clearVoiceListSubscription();
    this.unsubVoiceList = this.adapter.subscribeLatestVoiceSession(
      roomCode,
      (nextSessionId, nextDoc) => {
        if (this.activeRoomCode !== roomCode || this.activeRole !== 'guest') return;
        if (!nextDoc?.offer?.sdp) return;
        if (nextSessionId === this.handledGuestSessionId) return;
        if (nextDoc.answer !== null) {
          this.handledGuestSessionId = nextSessionId;
          return;
        }
        this.handledGuestSessionId = nextSessionId;
        const nextGen = ++this.opGen;
        void this.answerHostOffer(roomCode, nextSessionId, nextDoc.offer, nextGen);
      },
      (err) => {
        console.warn('[Parcheesi Voice][Guest] Voice list listener error:', err);
      },
    );

    void this.answerHostOffer(roomCode, sessionId, offer, gen);
  }

  /**
   * GUEST ONLY:
   * 1. Acquire local microphone FIRST (or fallback cleanly to recvonly).
   * 2. Attach audio track BEFORE pc.createAnswer().
   * 3. Set remoteDescription(offer), flush queued remote ICE candidates.
   * 4. Create answer, setLocalDescription(answer), write answer to `rooms/{code}/voice/{sessionId}`.
   */
  private async answerHostOffer(
    roomCode: string,
    sessionId: string,
    offer: VoiceSdpPayload,
    gen: number,
  ): Promise<void> {
    this.closeHandshakeOnly();
    this.activeSessionId = sessionId;
    this.emitStatus('connecting');

    // Step 1: Acquire mic BEFORE creating answer (no silent SDP)
    const localStream = await this.callbacks.ensureLocalAudioStream();
    if (gen !== this.opGen || this.activeRoomCode !== roomCode || this.activeRole !== 'guest') {
      return;
    }

    const pc = this.createPeerConnection(roomCode, sessionId, 'guest', gen);
    if (!pc) return;
    this.pc = pc;

    // Subscribe to Host's ICE candidates for this exact sessionId (buffered until remoteDescription set)
    this.subscribeCandidatesForSession(roomCode, sessionId, 'guest', pc, gen);
    this.startStatsPolling(pc, gen);

    try {
      // Step 2: Apply Host's offer FIRST so Unified Plan creates the exact matching audio transceiver
      await pc.setRemoteDescription({ type: 'offer', sdp: offer.sdp });
      if (gen !== this.opGen || this.pc !== pc) return;

      // Step 3: Attach local audio track BEFORE pc.createAnswer() (never silent SDP!)
      // If mic was denied, keep the existing audio transceiver in recvonly without spawning a duplicate m-line
      let guestHasAudio = false;
      const audioTracks = localStream?.getAudioTracks().filter((t) => t.readyState === 'live') ?? [];
      if (audioTracks.length > 0 && localStream) {
        const muted = this.callbacks.getLocalMicMuted();
        for (const track of audioTracks) {
          track.enabled = !muted;
          pc.addTrack(track, localStream);
        }
        this.hasAttachedLocalTrack = true;
        guestHasAudio = true;
      } else {
        const existingTransceiver =
          typeof pc.getTransceivers === 'function'
            ? pc.getTransceivers().find((t) => t.receiver?.track?.kind === 'audio' || t.sender?.track?.kind === 'audio')
            : undefined;
        if (existingTransceiver) {
          existingTransceiver.direction = 'recvonly';
        } else if (typeof pc.addTransceiver === 'function') {
          pc.addTransceiver('audio', { direction: 'recvonly' });
        }
        this.hasAttachedLocalTrack = false;
      }

      // Flush any ICE candidates that arrived before remoteDescription completed
      await this.candidateQueue.flush(async (c) => {
        if (gen !== this.opGen || this.pc !== pc) return;
        await pc.addIceCandidate(c);
      });

      const answer = await pc.createAnswer();
      if (gen !== this.opGen || this.pc !== pc) return;
      await pc.setLocalDescription(answer);
      if (gen !== this.opGen || this.pc !== pc || !answer.sdp) return;

      await this.adapter.updateVoiceAnswer(roomCode, sessionId, {
        answer: { type: 'answer', sdp: answer.sdp.slice(0, 20000) },
        guestHasAudio,
        updatedAt: this.adapter.serverNow(),
      });
    } catch (err) {
      if (gen !== this.opGen) return;
      console.warn('[Parcheesi Voice][Guest] Answering offer failed:', err);
      this.emitStatus('failed');
    }
  }
}
