import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVoiceIceServers,
  deriveVoiceConnectionStatus,
  extractInboundAudioStats,
  generateVoiceSessionId,
  ICE_SERVERS,
  IceCandidateQueue,
  NO_AUDIO_PACKETS_GRACE_MS,
} from './voiceCallLogic';
import {
  VoiceCallManager,
  type FirestoreVoiceCandidateDoc,
  type FirestoreVoiceSessionDoc,
  type VoiceSignalingAdapter,
} from './voiceCallManager';

// ─── Pure Logic Tests ────────────────────────────────────────────────────────

test('ICE_SERVERS includes Google & Twilio STUN defaults and buildVoiceIceServers appends optional TURN credentials', () => {
  const defaultUrls = ICE_SERVERS.map((s) => s.urls);
  assert.deepEqual(defaultUrls, [
    'stun:stun.l.google.com:19302',
    'stun:stun1.l.google.com:19302',
    'stun:global.stun.twilio.com:3478',
  ]);

  const noTurn = buildVoiceIceServers({});
  assert.equal(noTurn.length, 3);

  const withTurn = buildVoiceIceServers({
    VITE_TURN_URL: 'turn:relay.example.com:3478',
    VITE_TURN_USERNAME: 'duoplay-user',
    VITE_TURN_CREDENTIAL: 'super-secret-pass',
  });
  assert.equal(withTurn.length, 4);
  assert.deepEqual(withTurn[3], {
    urls: 'turn:relay.example.com:3478',
    username: 'duoplay-user',
    credential: 'super-secret-pass',
  });
});

test('generateVoiceSessionId creates Firestore-safe IDs matching ^[a-zA-Z0-9_-]+$', () => {
  const id = generateVoiceSessionId(1700000000123, 'ab12cd');
  assert.equal(id, 'v-1700000000123-ab12cd');
  assert.match(id, /^[a-zA-Z0-9_-]+$/);
});

test('extractInboundAudioStats sums inbound-rtp audio stats and ignores non-audio reports', () => {
  const report = new Map<string, unknown>([
    ['s1', { type: 'inbound-rtp', kind: 'audio', bytesReceived: 1240, packetsReceived: 22, audioLevel: 0.14 }],
    ['s2', { type: 'outbound-rtp', kind: 'audio', bytesReceived: 9999, packetsReceived: 99, audioLevel: 0.99 }],
    ['s3', { type: 'inbound-rtp', kind: 'video', bytesReceived: 50000, packetsReceived: 100 }],
    ['s4', { type: 'inbound-rtp', mediaType: 'audio', bytesReceived: 360, packetsReceived: 8, audioLevel: 0.25 }],
  ]);

  const stats = extractInboundAudioStats(report);
  assert.deepEqual(stats, {
    bytesReceived: 1600,
    packetsReceived: 30,
    audioLevel: 0.25,
  });
});

test('deriveVoiceConnectionStatus classifies connecting, connected-active, connected-no-packets (>4s), and failed', () => {
  const t0 = 10_000;

  assert.equal(
    deriveVoiceConnectionStatus({
      hasPeerConnection: false,
      iceState: 'new',
      bytesReceived: 0,
      prevBytesReceived: 0,
      connectedSinceMs: null,
      nowMs: t0,
    }),
    'idle',
  );

  assert.equal(
    deriveVoiceConnectionStatus({
      hasPeerConnection: true,
      iceState: 'checking',
      bytesReceived: 0,
      prevBytesReceived: 0,
      connectedSinceMs: null,
      nowMs: t0,
    }),
    'connecting',
  );

  // Connected < 4s with 0 bytes stays in connecting grace period
  assert.equal(
    deriveVoiceConnectionStatus({
      hasPeerConnection: true,
      iceState: 'connected',
      bytesReceived: 0,
      prevBytesReceived: 0,
      connectedSinceMs: t0,
      nowMs: t0 + NO_AUDIO_PACKETS_GRACE_MS - 500,
    }),
    'connecting',
  );

  // Connected >= 4s with 0 bytes -> orange connected-no-packets warning
  assert.equal(
    deriveVoiceConnectionStatus({
      hasPeerConnection: true,
      iceState: 'connected',
      bytesReceived: 0,
      prevBytesReceived: 0,
      connectedSinceMs: t0,
      nowMs: t0 + NO_AUDIO_PACKETS_GRACE_MS + 100,
    }),
    'connected-no-packets',
  );

  // Connected with inbound audio bytes -> green connected-active
  assert.equal(
    deriveVoiceConnectionStatus({
      hasPeerConnection: true,
      iceState: 'connected',
      bytesReceived: 640,
      prevBytesReceived: 320,
      connectedSinceMs: t0,
      nowMs: t0 + 2000,
    }),
    'connected-active',
  );

  // Failed / disconnected ICE -> red failed
  assert.equal(
    deriveVoiceConnectionStatus({
      hasPeerConnection: true,
      iceState: 'failed',
      bytesReceived: 640,
      prevBytesReceived: 640,
      connectedSinceMs: t0,
      nowMs: t0 + 6000,
    }),
    'failed',
  );
});

test('IceCandidateQueue buffers candidates until remoteDescription is ready and flushes strictly in FIFO order', async () => {
  const queue = new IceCandidateQueue();
  const applied: string[] = [];
  const apply = async (c: RTCIceCandidateInit) => {
    applied.push(c.candidate ?? '');
  };

  assert.equal(await queue.enqueueOrApply({ candidate: 'cand-1' }, apply), false);
  assert.equal(await queue.enqueueOrApply({ candidate: 'cand-2' }, apply), false);
  assert.equal(await queue.enqueueOrApply({ candidate: 'cand-3' }, apply), false);
  assert.equal(applied.length, 0);
  assert.equal(queue.pendingCount(), 3);

  const flushed = await queue.flush(apply);
  assert.equal(flushed, 3);
  assert.deepEqual(applied, ['cand-1', 'cand-2', 'cand-3']);
  assert.equal(queue.pendingCount(), 0);

  // Subsequent candidates apply immediately
  assert.equal(await queue.enqueueOrApply({ candidate: 'cand-4' }, apply), true);
  assert.deepEqual(applied, ['cand-1', 'cand-2', 'cand-3', 'cand-4']);
});

// ─── End-to-End VoiceCallManager Handshake Order & Invariant Tests ───────────

interface FakeTrack {
  id: string;
  kind: 'audio';
  enabled: boolean;
  readyState: 'live' | 'ended';
}

interface FakeStream {
  id: string;
  tracks: FakeTrack[];
  getAudioTracks: () => FakeTrack[];
}

function makeFakeAudioStream(id = 'mic-stream-1'): FakeStream {
  const track: FakeTrack = { id: `${id}-track`, kind: 'audio', enabled: true, readyState: 'live' };
  return {
    id,
    tracks: [track],
    getAudioTracks: () => [track],
  };
}

class MockPeerConnection {
  public events: string[] = [];
  public iceConnectionState: RTCIceConnectionState = 'new';
  public signalingState: RTCSignalingState = 'stable';
  public addedTracks: FakeTrack[] = [];
  public transceivers: Array<{ kind: string; direction: string }> = [];
  public appliedIceCandidates: string[] = [];
  public remoteDescriptions: RTCSessionDescriptionInit[] = [];
  public onicecandidate: ((e: { candidate: RTCIceCandidate | null }) => void) | null = null;
  public ontrack: ((e: { track: FakeTrack; streams: FakeStream[] }) => void) | null = null;
  public oniceconnectionstatechange: (() => void) | null = null;
  public onconnectionstatechange: (() => void) | null = null;
  public closed = false;

  public addTrack(track: FakeTrack): void {
    this.events.push('addTrack');
    this.addedTracks.push(track);
  }

  public addTransceiver(kind: string, init?: { direction?: string }): void {
    this.events.push(`addTransceiver:${kind}:${init?.direction ?? 'sendrecv'}`);
    this.transceivers.push({ kind, direction: init?.direction ?? 'sendrecv' });
  }

  public getSenders(): Array<{ track: FakeTrack | null; replaceTrack: (t: FakeTrack) => Promise<void> }> {
    return this.addedTracks.map((track) => ({
      track,
      replaceTrack: async (next: FakeTrack) => {
        this.events.push(`replaceTrack:${next.id}`);
      },
    }));
  }

  public async createOffer(): Promise<RTCSessionDescriptionInit> {
    this.events.push('createOffer');
    return { type: 'offer', sdp: 'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\na=sendrecv\r\n' };
  }

  public async createAnswer(): Promise<RTCSessionDescriptionInit> {
    this.events.push('createAnswer');
    return { type: 'answer', sdp: 'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\na=sendrecv\r\n' };
  }

  public async setLocalDescription(desc: RTCSessionDescriptionInit): Promise<void> {
    this.events.push(`setLocalDescription:${desc.type}`);
    this.signalingState = desc.type === 'offer' ? 'have-local-offer' : 'stable';
  }

  public async setRemoteDescription(desc: RTCSessionDescriptionInit): Promise<void> {
    this.events.push(`setRemoteDescription:${desc.type}`);
    this.remoteDescriptions.push(desc);
    this.signalingState = desc.type === 'offer' ? 'have-remote-offer' : 'stable';
  }

  public async addIceCandidate(cand: RTCIceCandidateInit): Promise<void> {
    this.events.push(`addIceCandidate:${cand.candidate ?? ''}`);
    this.appliedIceCandidates.push(cand.candidate ?? '');
  }

  public async getStats(): Promise<Map<string, unknown>> {
    return new Map();
  }

  public close(): void {
    this.closed = true;
    this.signalingState = 'closed';
  }
}

class InMemoryVoiceAdapter implements VoiceSignalingAdapter {
  public sessions = new Map<string, FirestoreVoiceSessionDoc>();
  public sessionListeners = new Map<string, Array<(doc: FirestoreVoiceSessionDoc | null) => void>>();
  public listListeners: Array<(sessionId: string, doc: FirestoreVoiceSessionDoc) => void> = [];
  public candidateListeners = new Map<string, Array<(id: string, doc: FirestoreVoiceCandidateDoc) => void>>();
  public createdSessionIds: string[] = [];
  public answerUpdates = 0;

  async createVoiceSession(_roomCode: string, sessionId: string, data: FirestoreVoiceSessionDoc): Promise<void> {
    this.createdSessionIds.push(sessionId);
    this.sessions.set(sessionId, { ...data });
    for (const cb of this.listListeners) {
      cb(sessionId, { ...data });
    }
  }

  async updateVoiceAnswer(
    _roomCode: string,
    sessionId: string,
    patch: { answer: { type: 'offer' | 'answer'; sdp: string }; guestHasAudio: boolean; updatedAt: unknown },
  ): Promise<void> {
    this.answerUpdates += 1;
    const prev = this.sessions.get(sessionId);
    if (!prev) return;
    const next: FirestoreVoiceSessionDoc = {
      ...prev,
      answer: patch.answer,
      guestHasAudio: patch.guestHasAudio,
      updatedAt: patch.updatedAt,
    };
    this.sessions.set(sessionId, next);
    for (const cb of this.sessionListeners.get(sessionId) ?? []) {
      cb({ ...next });
    }
  }

  subscribeVoiceSession(
    _roomCode: string,
    sessionId: string,
    onData: (docData: FirestoreVoiceSessionDoc | null) => void,
  ): () => void {
    const arr = this.sessionListeners.get(sessionId) ?? [];
    arr.push(onData);
    this.sessionListeners.set(sessionId, arr);
    const current = this.sessions.get(sessionId);
    if (current) onData({ ...current });
    return () => {
      this.sessionListeners.set(
        sessionId,
        (this.sessionListeners.get(sessionId) ?? []).filter((fn) => fn !== onData),
      );
    };
  }

  subscribeLatestVoiceSession(
    _roomCode: string,
    onSession: (sessionId: string, docData: FirestoreVoiceSessionDoc) => void,
  ): () => void {
    this.listListeners.push(onSession);
    const latestId = this.createdSessionIds[this.createdSessionIds.length - 1];
    if (latestId) {
      const docData = this.sessions.get(latestId);
      if (docData) onSession(latestId, { ...docData });
    }
    return () => {
      this.listListeners = this.listListeners.filter((fn) => fn !== onSession);
    };
  }

  async addVoiceCandidate(_roomCode: string, sessionId: string, data: FirestoreVoiceCandidateDoc): Promise<void> {
    const id = `c-${Math.random().toString(36).slice(2, 8)}`;
    for (const cb of this.candidateListeners.get(sessionId) ?? []) {
      cb(id, data);
    }
  }

  subscribeVoiceCandidates(
    _roomCode: string,
    sessionId: string,
    onAdded: (id: string, cand: FirestoreVoiceCandidateDoc) => void,
  ): () => void {
    const arr = this.candidateListeners.get(sessionId) ?? [];
    arr.push(onAdded);
    this.candidateListeners.set(sessionId, arr);
    return () => {
      this.candidateListeners.set(
        sessionId,
        (this.candidateListeners.get(sessionId) ?? []).filter((fn) => fn !== onAdded),
      );
    };
  }

  serverNow(): unknown {
    return Date.now();
  }
}

async function flushMicrotasks(): Promise<void> {
  for (let i = 0; i < 8; i += 1) {
    await Promise.resolve();
  }
}

test('VoiceCallManager acquires mic & calls addTrack strictly BEFORE createOffer (Host) and createAnswer (Guest)', async () => {
  const prevRTC = (globalThis as Record<string, unknown>).RTCPeerConnection;
  (globalThis as Record<string, unknown>).RTCPeerConnection = MockPeerConnection;

  try {
    const adapter = new InMemoryVoiceAdapter();
    const hostPcs: MockPeerConnection[] = [];
    const guestPcs: MockPeerConnection[] = [];

    const hostStream = makeFakeAudioStream('host-mic');
    const guestStream = makeFakeAudioStream('guest-mic');

    let hostAutoplayBlocked = false;
    const fakeHostAudioEl = {
      srcObject: null as unknown,
      muted: true,
      volume: 0,
      paused: false,
      play: async () => undefined,
    };

    const hostMgr = new VoiceCallManager(
      {
        ensureLocalAudioStream: async () => hostStream as unknown as MediaStream,
        getLocalMicMuted: () => false,
        getRemoteAudioElement: () => fakeHostAudioEl as unknown as HTMLAudioElement,
        onVoiceStatusChange: () => {},
        onRemoteStreamChange: () => {},
        onRemoteSpeakingChange: () => {},
        onAutoplayBlockedChange: (b) => {
          hostAutoplayBlocked = b;
        },
        onRequestHostRenegotiate: () => {},
      },
      {
        adapter,
        peerConnectionFactory: () => {
          const pc = new MockPeerConnection();
          hostPcs.push(pc);
          return pc as unknown as RTCPeerConnection;
        },
      },
    );

    const guestMgr = new VoiceCallManager(
      {
        ensureLocalAudioStream: async () => guestStream as unknown as MediaStream,
        getLocalMicMuted: () => false,
        getRemoteAudioElement: () => null,
        onVoiceStatusChange: () => {},
        onRemoteStreamChange: () => {},
        onRemoteSpeakingChange: () => {},
        onAutoplayBlockedChange: () => {},
        onRequestHostRenegotiate: () => {},
      },
      {
        adapter,
        peerConnectionFactory: () => {
          const pc = new MockPeerConnection();
          guestPcs.push(pc);
          return pc as unknown as RTCPeerConnection;
        },
      },
    );

    guestMgr.start('A7K4', 'guest');
    hostMgr.start('A7K4', 'host');
    await flushMicrotasks();

    assert.equal(hostPcs.length, 1);
    assert.equal(guestPcs.length, 1);

    const hostPc = hostPcs[0];
    const guestPc = guestPcs[0];

    // Critical Invariant 1: addTrack runs strictly BEFORE createOffer on Host
    assert.ok(hostPc.events.indexOf('addTrack') >= 0);
    assert.ok(hostPc.events.indexOf('createOffer') > hostPc.events.indexOf('addTrack'));
    assert.equal(hostStream.tracks[0].enabled, true);

    // Critical Invariant 2: addTrack runs strictly BEFORE createAnswer on Guest
    assert.ok(guestPc.events.indexOf('addTrack') >= 0);
    assert.ok(guestPc.events.indexOf('createAnswer') > guestPc.events.indexOf('addTrack'));
    assert.equal(guestStream.tracks[0].enabled, true);

    // Critical Invariant 3: Host applied Guest's answer cleanly and ignores duplicate answer updates
    assert.equal(hostPc.remoteDescriptions.length, 1);
    assert.equal(hostPc.signalingState, 'stable');
    const sessionId = hostMgr.getActiveSessionId();
    for (const cb of adapter.sessionListeners.get(sessionId) ?? []) {
      cb(adapter.sessions.get(sessionId)!);
    }
    await flushMicrotasks();
    assert.equal(hostPc.remoteDescriptions.length, 1);

    // Critical Invariant 4: ontrack binds stream directly to root <audio> with muted=false & volume=1
    const remoteStream = makeFakeAudioStream('remote-partner');
    hostPc.ontrack?.({ track: remoteStream.tracks[0], streams: [remoteStream] });
    await flushMicrotasks();
    assert.equal(fakeHostAudioEl.srcObject, remoteStream);
    assert.equal(fakeHostAudioEl.muted, false);
    assert.equal(fakeHostAudioEl.volume, 1);
    assert.equal(hostAutoplayBlocked, false);

    hostMgr.stop();
    guestMgr.stop();
  } finally {
    (globalThis as Record<string, unknown>).RTCPeerConnection = prevRTC;
  }
});

test('VoiceCallManager uses recvonly transceiver when mic is denied and renegotiates when mic is granted later', async () => {
  const prevRTC = (globalThis as Record<string, unknown>).RTCPeerConnection;
  (globalThis as Record<string, unknown>).RTCPeerConnection = MockPeerConnection;

  try {
    const adapter = new InMemoryVoiceAdapter();
    const hostPcs: MockPeerConnection[] = [];
    let currentStream: FakeStream | null = null;

    const hostMgr = new VoiceCallManager(
      {
        ensureLocalAudioStream: async () => currentStream as unknown as MediaStream | null,
        getLocalMicMuted: () => false,
        getRemoteAudioElement: () => null,
        onVoiceStatusChange: () => {},
        onRemoteStreamChange: () => {},
        onRemoteSpeakingChange: () => {},
        onAutoplayBlockedChange: () => {},
        onRequestHostRenegotiate: () => {},
      },
      {
        adapter,
        peerConnectionFactory: () => {
          const pc = new MockPeerConnection();
          hostPcs.push(pc);
          return pc as unknown as RTCPeerConnection;
        },
      },
    );

    hostMgr.start('B9M2', 'host');
    await flushMicrotasks();

    assert.equal(hostPcs.length, 1);
    assert.deepEqual(hostPcs[0].transceivers, [{ kind: 'audio', direction: 'recvonly' }]);
    assert.equal(hostMgr.hasOutboundAudioTrack(), false);

    // Player enables mic later -> clean renegotiation opens a fresh sessionId with sendrecv track
    currentStream = makeFakeAudioStream('late-mic');
    hostMgr.notifyLocalStreamUpdated(currentStream as unknown as MediaStream);
    await flushMicrotasks();

    assert.equal(hostPcs.length, 2);
    assert.equal(hostPcs[0].closed, true);
    assert.equal(hostPcs[1].addedTracks.length, 1);
    assert.equal(hostMgr.hasOutboundAudioTrack(), true);
    assert.equal(adapter.createdSessionIds.length, 2);

    hostMgr.stop();
  } finally {
    (globalThis as Record<string, unknown>).RTCPeerConnection = prevRTC;
  }
});

test('VoiceCallManager triggers autoplay-blocked UI callback when root <audio>.play() rejects on mobile', async () => {
  const prevRTC = (globalThis as Record<string, unknown>).RTCPeerConnection;
  (globalThis as Record<string, unknown>).RTCPeerConnection = MockPeerConnection;

  try {
    const adapter = new InMemoryVoiceAdapter();
    const pcs: MockPeerConnection[] = [];
    let blocked = false;
    let shouldReject = true;
    const fakeAudioEl = {
      srcObject: null as unknown,
      muted: true,
      volume: 0,
      paused: true,
      play: async () => {
        if (shouldReject) {
          throw new Error('NotAllowedError');
        }
        fakeAudioEl.paused = false;
      },
    };

    const mgr = new VoiceCallManager(
      {
        ensureLocalAudioStream: async () => makeFakeAudioStream() as unknown as MediaStream,
        getLocalMicMuted: () => false,
        getRemoteAudioElement: () => fakeAudioEl as unknown as HTMLAudioElement,
        onVoiceStatusChange: () => {},
        onRemoteStreamChange: () => {},
        onRemoteSpeakingChange: () => {},
        onAutoplayBlockedChange: (val) => {
          blocked = val;
        },
        onRequestHostRenegotiate: () => {},
      },
      {
        adapter,
        peerConnectionFactory: () => {
          const pc = new MockPeerConnection();
          pcs.push(pc);
          return pc as unknown as RTCPeerConnection;
        },
      },
    );

    mgr.start('C4P8', 'host');
    await flushMicrotasks();

    const remoteStream = makeFakeAudioStream('partner-audio');
    pcs[0].ontrack?.({ track: remoteStream.tracks[0], streams: [remoteStream] });
    await flushMicrotasks();
    assert.equal(blocked, true);

    // User clicks "Tap to Hear Partner" -> play() succeeds and clears blocked state
    shouldReject = false;
    const unlocked = await mgr.unlockRemoteAudioPlayback();
    assert.equal(unlocked, true);
    assert.equal(blocked, false);

    mgr.stop();
  } finally {
    (globalThis as Record<string, unknown>).RTCPeerConnection = prevRTC;
  }
});
