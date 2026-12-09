import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateMeshVoiceStatus,
  applyAudioSenderTuning,
  attachAudioOrRecvOnly,
  AUDIO_MAX_BITRATE_BPS,
  buildVoiceIceServers,
  deriveVoiceConnectionStatus,
  DISCONNECT_GRACE_MS,
  extractInboundAudioStats,
  fetchMeteredTurnServers,
  generateVoiceSessionId,
  getLocalSignalSlot,
  getMicAudioConstraints,
  getVoicePairKey,
  getVoiceSignalPairKey,
  ICE_CANDIDATE_POOL_SIZE,
  ICE_RESTART_BACKOFF_MS,
  ICE_RESTART_COOLDOWN_MS,
  ICE_RESTART_MAX_ATTEMPTS,
  ICE_SERVERS,
  IceCandidateQueue,
  IceRestartLimiter,
  isFreshVoiceSignal,
  isPairOfferer,
  isPolitePeer,
  NO_AUDIO_PACKETS_GRACE_MS,
  PEER_HARD_RECREATE_MS,
  parseMeteredTurnServers,
  parseRoomVoiceField,
  parseRoomVoicePairs,
  parseVoiceCandidate,
  parseVoiceSignalPairDoc,
  resolveVoiceIceServers,
  sanitizeVoicePeerId,
  serializeVoiceCandidate,
  tuneOpusSdp,
  VALID_VOICE_PAIR_KEYS,
} from './voiceCallLogic';

test('ICE_SERVERS includes Google, Cloudflare & Twilio STUN defaults, pool size is 4, and buildVoiceIceServers appends optional TURN credentials', () => {
  assert.equal(ICE_CANDIDATE_POOL_SIZE, 4);
  const urls = ICE_SERVERS.map((s) => s.urls);
  assert.deepEqual(urls, [
    'stun:stun.l.google.com:19302',
    'stun:stun1.l.google.com:19302',
    'stun:stun2.l.google.com:19302',
    'stun:stun3.l.google.com:19302',
    'stun:stun4.l.google.com:19302',
    'stun:stun.cloudflare.com:3478',
    'stun:global.stun.twilio.com:3478',
  ]);

  const withoutTurn = buildVoiceIceServers({});
  assert.equal(withoutTurn.length, 7);

  const withTurn = buildVoiceIceServers({
    VITE_TURN_URL: 'turn:relay.example.com:3478',
    VITE_TURN_USERNAME: 'duo-user',
    VITE_TURN_CREDENTIAL: 'duo-secret',
  });
  assert.equal(withTurn.length, 8);
  assert.deepEqual(withTurn[7], {
    urls: 'turn:relay.example.com:3478',
    username: 'duo-user',
    credential: 'duo-secret',
  });

  // High-quality mic constraints
  assert.deepEqual(getMicAudioConstraints(), {
    channelCount: 1,
    sampleRate: { ideal: 48000 },
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
  });
  assert.deepEqual(getMicAudioConstraints('mic-usb-1'), {
    channelCount: 1,
    sampleRate: { ideal: 48000 },
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
    deviceId: { ideal: 'mic-usb-1' },
  });
});

test('parseMeteredTurnServers & resolveVoiceIceServers append Metered TURN/TURNS (port 443) and gracefully survive fetch failures/timeouts', async () => {
  const meteredPayload = [
    { urls: 'stun:stun.relay.metered.ca:80' },
    {
      urls: 'turn:global.relay.metered.ca:80',
      username: 'u1',
      credential: 'p1',
    },
    {
      urls: 'turn:global.relay.metered.ca:443?transport=tcp',
      username: 'u1',
      credential: 'p1',
    },
    {
      urls: 'turns:global.relay.metered.ca:443?transport=tcp',
      username: 'u1',
      credential: 'p1',
    },
    { urls: 'invalid-entry' },
  ];

  const parsed = parseMeteredTurnServers(meteredPayload);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[2].urls, 'turns:global.relay.metered.ca:443?transport=tcp');

  const okFetch = (async () => ({
    ok: true,
    json: async () => meteredPayload,
  })) as unknown as typeof fetch;

  const resolved = await resolveVoiceIceServers(
    { VITE_METERED_API_URL: 'https://demo.metered.live/api/v1/turn/credentials?apiKey=test' },
    okFetch,
  );
  // 7 default STUN + 3 Metered TURN/TURNS entries
  assert.equal(resolved.length, 10);
  assert.ok(
    resolved.some(
      (s) => s.urls === 'turns:global.relay.metered.ca:443?transport=tcp' && s.username === 'u1',
    ),
  );

  // Network error falls back cleanly to STUN defaults without throwing
  const failingFetch = (async () => {
    throw new Error('offline');
  }) as unknown as typeof fetch;
  const fallback = await resolveVoiceIceServers(
    { VITE_METERED_API_URL: 'https://demo.metered.live/api/v1/turn/credentials?apiKey=test' },
    failingFetch,
  );
  assert.equal(fallback.length, 7);

  // Timeout aborts cleanly and returns []
  const slowFetch = (async (_url: string, init?: RequestInit) => {
    await new Promise((_, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
    });
    return { ok: true, json: async () => [] };
  }) as unknown as typeof fetch;
  const timedOut = await fetchMeteredTurnServers('https://demo.metered.live/turn', 25, slowFetch);
  assert.deepEqual(timedOut, []);
});

test('tuneOpusSdp enables useinbandfec=1 and usedtx=1 on existing or missing Opus fmtp lines idempotently', () => {
  const sdpWithFmtp = [
    'v=0',
    'm=audio 9 UDP/TLS/RTP/SAVPF 111 0',
    'a=rtpmap:111 opus/48000/2',
    'a=fmtp:111 minptime=10;useinbandfec=0',
    'a=rtpmap:0 PCMU/8000',
  ].join('\r\n');

  const tuned = tuneOpusSdp(sdpWithFmtp);
  assert.ok(tuned.includes('a=fmtp:111 minptime=10;useinbandfec=1;usedtx=1'));
  // Idempotent on second pass
  assert.equal(tuneOpusSdp(tuned), tuned);

  const sdpWithoutFmtp = [
    'v=0',
    'm=audio 9 UDP/TLS/RTP/SAVPF 111',
    'a=rtpmap:111 opus/48000/2',
    'a=sendrecv',
  ].join('\r\n');
  const tunedInserted = tuneOpusSdp(sdpWithoutFmtp);
  assert.ok(tunedInserted.includes('a=rtpmap:111 opus/48000/2\r\na=fmtp:111 minptime=10;useinbandfec=1;usedtx=1\r\na=sendrecv'));
});

test('applyAudioSenderTuning caps audio sender maxBitrate to 28000 bps and falls back if networkPriority is unsupported', async () => {
  assert.equal(AUDIO_MAX_BITRATE_BPS, 28000);

  let appliedParams: RTCRtpSendParameters | null = null;
  const modernPc = {
    getSenders: () => [
      {
        track: { kind: 'audio' },
        getParameters: () => ({ encodings: [{}] }),
        setParameters: async (p: RTCRtpSendParameters) => {
          appliedParams = p;
        },
      },
    ],
  } as unknown as RTCPeerConnection;

  assert.equal(await applyAudioSenderTuning(modernPc), true);
  assert.equal((appliedParams as unknown as { encodings: Array<{ maxBitrate?: number; networkPriority?: string }> }).encodings[0].maxBitrate, 28000);
  assert.equal((appliedParams as unknown as { encodings: Array<{ maxBitrate?: number; networkPriority?: string }> }).encodings[0].networkPriority, 'high');

  // Safari fallback: rejects networkPriority, succeeds with maxBitrate only
  let safariApplied: RTCRtpSendParameters | null = null;
  const safariPc = {
    getSenders: () => [
      {
        track: { kind: 'audio' },
        getParameters: () => ({ encodings: [{}] }),
        setParameters: async (p: RTCRtpSendParameters) => {
          if ('networkPriority' in (p.encodings?.[0] ?? {})) {
            throw new TypeError('unsupported networkPriority');
          }
          safariApplied = p;
        },
      },
    ],
  } as unknown as RTCPeerConnection;

  assert.equal(await applyAudioSenderTuning(safariPc), true);
  assert.equal((safariApplied as unknown as { encodings: Array<{ maxBitrate?: number }> }).encodings[0].maxBitrate, 28000);
});

test('generateVoiceSessionId creates Firestore-safe IDs matching ^[a-zA-Z0-9_-]+$', () => {
  const id = generateVoiceSessionId(1_700_000_000_000, 'abc123');
  assert.equal(id, 'v-1700000000000-abc123');
  assert.match(id, /^[a-zA-Z0-9_-]+$/);
});

test('serializeVoiceCandidate and parseVoiceCandidate round-trip safely and reject malformed strings', () => {
  const json = serializeVoiceCandidate({
    candidate: 'candidate:1 1 udp 2122260223 192.168.1.2 54321 typ host',
    sdpMid: '0',
    sdpMLineIndex: 0,
    usernameFragment: 'ufrag1',
  });
  assert.ok(json && json.length <= 2048);

  const parsed = parseVoiceCandidate(json);
  assert.deepEqual(parsed, {
    candidate: 'candidate:1 1 udp 2122260223 192.168.1.2 54321 typ host',
    sdpMid: '0',
    sdpMLineIndex: 0,
    usernameFragment: 'ufrag1',
  });

  assert.equal(parseVoiceCandidate('not-json'), null);
  assert.equal(parseVoiceCandidate('{"foo":1}'), null);
  assert.equal(serializeVoiceCandidate({ candidate: '' }), null);
});

test('parseRoomVoiceField extracts rooms/{code}.voice including restartNonce cleanly and ignores missing/invalid shapes', () => {
  assert.equal(parseRoomVoiceField(null), null);
  assert.equal(parseRoomVoiceField({}), null);

  const parsed = parseRoomVoiceField({
    sessionId: 'v-123-abc',
    restartNonce: 2,
    offer: { type: 'offer', sdp: 'v=0\r\nm=audio 9\r\n' },
    answer: { type: 'answer', sdp: 'v=0\r\nm=audio 9\r\n' },
    hostCandidates: ['{"candidate":"c1"}', 42],
    guestCandidates: ['{"candidate":"c2"}'],
  });
  assert.deepEqual(parsed, {
    sessionId: 'v-123-abc',
    restartNonce: 2,
    offer: { type: 'offer', sdp: 'v=0\r\nm=audio 9\r\n' },
    answer: { type: 'answer', sdp: 'v=0\r\nm=audio 9\r\n' },
    hostCandidates: ['{"candidate":"c1"}'],
    guestCandidates: ['{"candidate":"c2"}'],
  });

  // Legacy voice docs without restartNonce default cleanly to 0
  const legacy = parseRoomVoiceField({
    sessionId: 'v-legacy-1',
    offer: null,
    answer: null,
    hostCandidates: [],
    guestCandidates: [],
  });
  assert.equal(legacy?.restartNonce, 0);
});

test('extractInboundAudioStats sums inbound-rtp audio stats and detects TURN relay candidate pairs', () => {
  const directReport = new Map<string, unknown>([
    ['s1', { type: 'outbound-rtp', kind: 'audio', bytesReceived: 9999 }],
    ['s2', { type: 'inbound-rtp', kind: 'video', bytesReceived: 8888, packetsReceived: 50 }],
    ['s3', { type: 'inbound-rtp', kind: 'audio', bytesReceived: 4096, packetsReceived: 42, audioLevel: 0.14 }],
    ['lc1', { id: 'lc1', type: 'local-candidate', candidateType: 'srflx' }],
    ['rc1', { id: 'rc1', type: 'remote-candidate', candidateType: 'host' }],
    ['cp1', { id: 'cp1', type: 'candidate-pair', state: 'succeeded', nominated: true, localCandidateId: 'lc1', remoteCandidateId: 'rc1' }],
  ]);

  const directStats = extractInboundAudioStats(directReport);
  assert.equal(directStats.bytesReceived, 4096);
  assert.equal(directStats.packetsReceived, 42);
  assert.equal(directStats.audioLevel, 0.14);
  assert.equal(directStats.isRelay, false);

  const relayReport = new Map<string, unknown>([
    ['s3', { type: 'inbound-rtp', kind: 'audio', bytesReceived: 8192, packetsReceived: 90, audioLevel: 0.2 }],
    ['lc2', { id: 'lc2', type: 'local-candidate', candidateType: 'relay' }],
    ['rc2', { id: 'rc2', type: 'remote-candidate', candidateType: 'srflx' }],
    ['t1', { id: 't1', type: 'transport', selectedCandidatePairId: 'cp2' }],
    ['cp2', { id: 'cp2', type: 'candidate-pair', state: 'succeeded', nominated: true, localCandidateId: 'lc2', remoteCandidateId: 'rc2' }],
  ]);

  const relayStats = extractInboundAudioStats(relayReport);
  assert.equal(relayStats.isRelay, true);
  assert.equal(relayStats.bytesReceived, 8192);
});

test('IceRestartLimiter enforces exponential backoff (2s, 4s, 8s) up to 4 attempts and resets on reconnect', () => {
  assert.equal(ICE_RESTART_COOLDOWN_MS, 6000);
  assert.deepEqual(ICE_RESTART_BACKOFF_MS, [2000, 4000, 8000, 8000]);
  assert.equal(ICE_RESTART_MAX_ATTEMPTS, 4);

  const limiter = new IceRestartLimiter();
  assert.equal(limiter.canAttempt(10_000), true);
  assert.equal(limiter.recordAttempt(10_000), 1);

  // Blocked within 2000ms first backoff
  assert.equal(limiter.canAttempt(11_000), false);
  assert.equal(limiter.msUntilNextAllowed(11_000), 1000);

  // Allowed once 2000ms elapses -> 2nd attempt starts 4000ms backoff
  assert.equal(limiter.canAttempt(12_000), true);
  assert.equal(limiter.recordAttempt(12_000), 2);
  assert.equal(limiter.msUntilNextAllowed(14_000), 2000);
  assert.equal(limiter.canAttempt(16_000), true);

  // 3rd attempt starts 8000ms backoff
  assert.equal(limiter.recordAttempt(16_000), 3);
  assert.equal(limiter.msUntilNextAllowed(20_000), 4000);
  assert.equal(limiter.canAttempt(24_000), true);

  // 4th attempt exhausts limiter
  assert.equal(limiter.recordAttempt(24_000), 4);
  assert.equal(limiter.isExhausted(), true);
  assert.equal(limiter.canAttempt(100_000), false);

  // Reset restores full allowance
  limiter.reset();
  assert.equal(limiter.isExhausted(), false);
  assert.equal(limiter.canAttempt(100_000), true);
});

test('deriveVoiceConnectionStatus classifies direct live, 4G relay, 3500ms disconnect grace, reconnecting, and blocked-failed accurately', () => {
  assert.equal(DISCONNECT_GRACE_MS, 3500);
  assert.equal(PEER_HARD_RECREATE_MS, 7000);

  // 1. Not in Duo room -> idle
  assert.equal(
    deriveVoiceConnectionStatus({
      inDuoRoom: false,
      bothPlayersPresent: false,
      hasRemoteDescription: false,
      iceState: 'idle',
      bytesReceived: 0,
      prevBytesReceived: 0,
      hasEverReceivedAudio: false,
      connectedSinceMs: null,
      nowMs: 1000,
    }),
    'idle',
  );

  // 2. Host waiting for partner -> waiting-partner
  assert.equal(
    deriveVoiceConnectionStatus({
      inDuoRoom: true,
      bothPlayersPresent: false,
      hasRemoteDescription: false,
      iceState: 'idle',
      bytesReceived: 0,
      prevBytesReceived: 0,
      hasEverReceivedAudio: false,
      connectedSinceMs: null,
      nowMs: 1000,
    }),
    'waiting-partner',
  );

  // 3. Both present, Offer/Answer pending -> negotiating
  assert.equal(
    deriveVoiceConnectionStatus({
      inDuoRoom: true,
      bothPlayersPresent: true,
      hasRemoteDescription: false,
      iceState: 'new',
      bytesReceived: 0,
      prevBytesReceived: 0,
      hasEverReceivedAudio: false,
      connectedSinceMs: null,
      nowMs: 1500,
    }),
    'negotiating',
  );

  // 4. Remote SDP set, ICE checking -> connecting-ice
  assert.equal(
    deriveVoiceConnectionStatus({
      inDuoRoom: true,
      bothPlayersPresent: true,
      hasRemoteDescription: true,
      iceState: 'checking',
      bytesReceived: 0,
      prevBytesReceived: 0,
      hasEverReceivedAudio: false,
      connectedSinceMs: null,
      nowMs: 2000,
    }),
    'connecting-ice',
  );

  // 5a. ICE connected & inbound bytes increasing (direct P2P) -> voice-live
  assert.equal(
    deriveVoiceConnectionStatus({
      inDuoRoom: true,
      bothPlayersPresent: true,
      hasRemoteDescription: true,
      iceState: 'connected',
      bytesReceived: 2400,
      prevBytesReceived: 1200,
      hasEverReceivedAudio: true,
      connectedSinceMs: 1000,
      nowMs: 3500,
      isRelay: false,
    }),
    'voice-live',
  );

  // 5b. ICE connected & inbound bytes increasing over TURN relay -> voice-live-relay
  assert.equal(
    deriveVoiceConnectionStatus({
      inDuoRoom: true,
      bothPlayersPresent: true,
      hasRemoteDescription: true,
      iceState: 'connected',
      bytesReceived: 3600,
      prevBytesReceived: 2400,
      hasEverReceivedAudio: true,
      connectedSinceMs: 1000,
      nowMs: 5000,
      isRelay: true,
    }),
    'voice-live-relay',
  );

  // 6a. Transient 4G micro-blip (< 2500ms disconnected) -> reconnecting (NOT blocked-failed!)
  assert.equal(
    deriveVoiceConnectionStatus({
      inDuoRoom: true,
      bothPlayersPresent: true,
      hasRemoteDescription: true,
      iceState: 'disconnected',
      bytesReceived: 2400,
      prevBytesReceived: 2400,
      hasEverReceivedAudio: true,
      connectedSinceMs: null,
      disconnectedSinceMs: 4000,
      nowMs: 5500,
    }),
    'reconnecting',
  );

  // 6b. Active silent ICE restart while failed -> reconnecting
  assert.equal(
    deriveVoiceConnectionStatus({
      inDuoRoom: true,
      bothPlayersPresent: true,
      hasRemoteDescription: true,
      iceState: 'failed',
      bytesReceived: 2400,
      prevBytesReceived: 2400,
      hasEverReceivedAudio: true,
      connectedSinceMs: null,
      isReconnecting: true,
      restartExhausted: false,
      nowMs: 7000,
    }),
    'reconnecting',
  );

  // 7a. ICE connected with 0 bytes past grace window -> blocked-failed
  assert.equal(
    deriveVoiceConnectionStatus({
      inDuoRoom: true,
      bothPlayersPresent: true,
      hasRemoteDescription: true,
      iceState: 'connected',
      bytesReceived: 0,
      prevBytesReceived: 0,
      hasEverReceivedAudio: false,
      connectedSinceMs: 1000,
      nowMs: 1000 + NO_AUDIO_PACKETS_GRACE_MS + 100,
    }),
    'blocked-failed',
  );

  // 7b. ICE disconnected past 2500ms grace with restarts exhausted -> blocked-failed
  assert.equal(
    deriveVoiceConnectionStatus({
      inDuoRoom: true,
      bothPlayersPresent: true,
      hasRemoteDescription: true,
      iceState: 'disconnected',
      bytesReceived: 2400,
      prevBytesReceived: 2400,
      hasEverReceivedAudio: true,
      connectedSinceMs: null,
      disconnectedSinceMs: 1000,
      restartExhausted: true,
      nowMs: 5000,
    }),
    'blocked-failed',
  );
});

test('IceCandidateQueue buffers candidates until remoteDescription is ready and flushes in FIFO order', async () => {
  const queue = new IceCandidateQueue();
  const applied: string[] = [];
  const applyFn = async (c: RTCIceCandidateInit) => {
    applied.push(String(c.candidate));
  };

  assert.equal(await queue.enqueueOrApply({ candidate: 'cand-1' }, applyFn), false);
  assert.equal(await queue.enqueueOrApply({ candidate: 'cand-2' }, applyFn), false);
  assert.equal(queue.pendingCount(), 2);

  const flushed = await queue.flush(applyFn);
  assert.equal(flushed, 2);
  assert.deepEqual(applied, ['cand-1', 'cand-2']);

  assert.equal(await queue.enqueueOrApply({ candidate: 'cand-3' }, applyFn), true);
  assert.deepEqual(applied, ['cand-1', 'cand-2', 'cand-3']);
});

test('attachAudioOrRecvOnly attaches live enabled local audio track OR falls back to recvonly transceiver when mic denied or ended', () => {
  const addedTracks: Array<{ id: string; enabled: boolean }> = [];
  const transceivers: Array<{ kind: string; direction?: RTCRtpTransceiverDirection }> = [];

  const mockPc = {
    addTrack(track: { id: string; enabled: boolean }) {
      addedTracks.push({ id: track.id, enabled: track.enabled });
    },
    addTransceiver(kind: string, init?: { direction?: RTCRtpTransceiverDirection }) {
      transceivers.push({ kind, direction: init?.direction });
    },
  } as unknown as RTCPeerConnection;

  const liveTrack = { id: 'mic-1', kind: 'audio', enabled: false, readyState: 'live' };
  const liveStream = { getAudioTracks: () => [liveTrack] } as unknown as MediaStream;

  // Unmuted live mic -> track.enabled forced to true and added via addTrack
  const attached = attachAudioOrRecvOnly(mockPc, liveStream, false);
  assert.equal(attached, true);
  assert.equal(liveTrack.enabled, true);
  assert.equal(addedTracks.length, 1);
  assert.equal(transceivers.length, 0);

  // Ended track (e.g. mobile OS killed mic in background) -> falls back to recvonly
  const endedTrack = { id: 'mic-ended', kind: 'audio', enabled: true, readyState: 'ended' };
  const endedStream = { getAudioTracks: () => [endedTrack] } as unknown as MediaStream;
  const fallbackEnded = attachAudioOrRecvOnly(mockPc, endedStream, false);
  assert.equal(fallbackEnded, false);

  // Mic denied (null stream) -> adds recvonly audio transceiver
  const fallbackNull = attachAudioOrRecvOnly(mockPc, null, false);
  assert.equal(fallbackNull, false);
  assert.deepEqual(transceivers, [
    { kind: 'audio', direction: 'recvonly' },
    { kind: 'audio', direction: 'recvonly' },
  ]);
});

test('4-player audio mesh helpers normalize pair keys, deterministic offerer roles, voicePairs map, and aggregated status', () => {
  assert.equal(VALID_VOICE_PAIR_KEYS.length, 6);
  assert.equal(getVoicePairKey(0, 3), '0_3');
  assert.equal(getVoicePairKey(3, 0), '0_3');
  assert.equal(getVoicePairKey(2, 1), '1_2');

  assert.equal(isPairOfferer(0, 1), true);
  assert.equal(isPairOfferer(1, 0), false);
  assert.equal(isPairOfferer(1, 3), true);
  assert.equal(isPairOfferer(3, 2), false);

  const pairs = parseRoomVoicePairs({
    '0_1': { sessionId: 'v-1', offer: null, answer: null, hostCandidates: [], guestCandidates: [] },
    '1_3': { sessionId: 'v-2', offer: { type: 'offer', sdp: 'v=0' }, answer: null, hostCandidates: [], guestCandidates: [] },
    invalid_pair: { sessionId: 'v-bad' },
  });
  assert.deepEqual(Object.keys(pairs).sort(), ['0_1', '1_3']);
  assert.equal(pairs['1_3']?.offer?.type, 'offer');

  assert.equal(aggregateMeshVoiceStatus([], false, false), 'idle');
  assert.equal(aggregateMeshVoiceStatus([], true, false), 'waiting-partner');
  assert.equal(aggregateMeshVoiceStatus(['voice-live', 'reconnecting'], true, true), 'voice-live');
  assert.equal(aggregateMeshVoiceStatus(['voice-live-relay', 'connecting-ice'], true, true), 'voice-live-relay');
  assert.equal(aggregateMeshVoiceStatus(['blocked-failed', 'blocked-failed'], true, true), 'blocked-failed');
});

test('Perfect Negotiation voiceSignals helpers produce order-independent pairKeys, polite/impolite symmetry, isolated A/B slots, and stale signal filtering', () => {
  assert.equal(sanitizeVoicePeerId(' player-A!@# '), 'player-A');
  assert.equal(getVoiceSignalPairKey('p-beta', 'p-alpha'), 'p-alpha__p-beta');
  assert.equal(getVoiceSignalPairKey('p-alpha', 'p-beta'), 'p-alpha__p-beta');

  // Strict symmetry: exactly one peer is polite (slot A) and one is impolite (slot B)
  assert.equal(isPolitePeer('p-alpha', 'p-beta'), true);
  assert.equal(isPolitePeer('p-beta', 'p-alpha'), false);
  assert.equal(getLocalSignalSlot('p-alpha', 'p-beta'), 'A');
  assert.equal(getLocalSignalSlot('p-beta', 'p-alpha'), 'B');

  // Valid pair doc parsing
  const parsed = parseVoiceSignalPairDoc({
    pairKey: 'p-alpha__p-beta',
    sessionTs: 1_700_000_010_000,
    descA: { type: 'answer', sdp: 'v=0\r\nm=audio 9\r\n', ts: 1_700_000_012_000, from: 'p-alpha' },
    descB: {
      type: 'offer',
      sdp: 'v=0\r\nm=audio 9\r\n',
      ts: 1_700_000_011_000,
      from: 'p-beta',
      iceRestart: true,
    },
    candsA: ['{"candidate":"c1"}', 123],
    candsB: ['{"candidate":"c2"}'],
  });
  assert.ok(parsed);
  assert.equal(parsed?.pairKey, 'p-alpha__p-beta');
  assert.equal(parsed?.descA?.type, 'answer');
  assert.equal(parsed?.descB?.iceRestart, true);
  assert.deepEqual(parsed?.candsA, ['{"candidate":"c1"}']);
  assert.deepEqual(parsed?.candsB, ['{"candidate":"c2"}']);

  // Stale signal guard (5s skew tolerance)
  assert.equal(isFreshVoiceSignal(10_000, 14_000, 5000), true);
  assert.equal(isFreshVoiceSignal(8_000, 14_000, 5000), false);
});


