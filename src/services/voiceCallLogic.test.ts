import test from 'node:test';
import assert from 'node:assert/strict';
import {
  attachAudioOrRecvOnly,
  buildVoiceIceServers,
  deriveVoiceConnectionStatus,
  extractInboundAudioStats,
  generateVoiceSessionId,
  ICE_SERVERS,
  IceCandidateQueue,
  NO_AUDIO_PACKETS_GRACE_MS,
  parseRoomVoiceField,
  parseVoiceCandidate,
  serializeVoiceCandidate,
} from './voiceCallLogic';

test('ICE_SERVERS includes Google & Twilio STUN defaults and buildVoiceIceServers appends optional TURN credentials', () => {
  const urls = ICE_SERVERS.map((s) => s.urls);
  assert.deepEqual(urls, [
    'stun:stun.l.google.com:19302',
    'stun:stun1.l.google.com:19302',
    'stun:global.stun.twilio.com:3478',
  ]);

  const withoutTurn = buildVoiceIceServers({});
  assert.equal(withoutTurn.length, 3);

  const withTurn = buildVoiceIceServers({
    VITE_TURN_URL: 'turn:relay.example.com:3478',
    VITE_TURN_USERNAME: 'duo-user',
    VITE_TURN_CREDENTIAL: 'duo-secret',
  });
  assert.equal(withTurn.length, 4);
  assert.deepEqual(withTurn[3], {
    urls: 'turn:relay.example.com:3478',
    username: 'duo-user',
    credential: 'duo-secret',
  });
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

test('parseRoomVoiceField extracts rooms/{code}.voice cleanly and ignores missing/invalid shapes', () => {
  assert.equal(parseRoomVoiceField(null), null);
  assert.equal(parseRoomVoiceField({}), null);

  const parsed = parseRoomVoiceField({
    sessionId: 'v-123-abc',
    offer: { type: 'offer', sdp: 'v=0\r\nm=audio 9\r\n' },
    answer: { type: 'answer', sdp: 'v=0\r\nm=audio 9\r\n' },
    hostCandidates: ['{"candidate":"c1"}', 42],
    guestCandidates: ['{"candidate":"c2"}'],
  });
  assert.deepEqual(parsed, {
    sessionId: 'v-123-abc',
    offer: { type: 'offer', sdp: 'v=0\r\nm=audio 9\r\n' },
    answer: { type: 'answer', sdp: 'v=0\r\nm=audio 9\r\n' },
    hostCandidates: ['{"candidate":"c1"}'],
    guestCandidates: ['{"candidate":"c2"}'],
  });
});

test('extractInboundAudioStats sums inbound-rtp audio stats and ignores non-audio reports', () => {
  const report = new Map<string, unknown>([
    ['s1', { type: 'outbound-rtp', kind: 'audio', bytesReceived: 9999 }],
    ['s2', { type: 'inbound-rtp', kind: 'video', bytesReceived: 8888, packetsReceived: 50 }],
    ['s3', { type: 'inbound-rtp', kind: 'audio', bytesReceived: 4096, packetsReceived: 42, audioLevel: 0.14 }],
  ]);

  const stats = extractInboundAudioStats(report);
  assert.equal(stats.bytesReceived, 4096);
  assert.equal(stats.packetsReceived, 42);
  assert.equal(stats.audioLevel, 0.14);
});

test('deriveVoiceConnectionStatus classifies all 6 diagnostic voice stages accurately', () => {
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

  // 5. ICE connected & inbound bytes increasing -> voice-live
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
    }),
    'voice-live',
  );

  // 6a. ICE connected with 0 bytes past grace window -> blocked-failed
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

  // 6b. ICE failed or disconnected -> blocked-failed
  assert.equal(
    deriveVoiceConnectionStatus({
      inDuoRoom: true,
      bothPlayersPresent: true,
      hasRemoteDescription: true,
      iceState: 'failed',
      bytesReceived: 2400,
      prevBytesReceived: 2400,
      hasEverReceivedAudio: true,
      connectedSinceMs: 1000,
      nowMs: 5000,
    }),
    'blocked-failed',
  );
  assert.equal(
    deriveVoiceConnectionStatus({
      inDuoRoom: true,
      bothPlayersPresent: true,
      hasRemoteDescription: true,
      iceState: 'disconnected',
      bytesReceived: 2400,
      prevBytesReceived: 2400,
      hasEverReceivedAudio: true,
      connectedSinceMs: 1000,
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

test('attachAudioOrRecvOnly attaches enabled local audio track OR falls back to recvonly transceiver when mic denied', () => {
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

  const track = { id: 'mic-1', kind: 'audio', enabled: false };
  const stream = { getAudioTracks: () => [track] } as unknown as MediaStream;

  // Unmuted mic -> track.enabled forced to true and added via addTrack
  const attached = attachAudioOrRecvOnly(mockPc, stream, false);
  assert.equal(attached, true);
  assert.equal(track.enabled, true);
  assert.equal(addedTracks.length, 1);
  assert.equal(transceivers.length, 0);

  // Mic denied (null stream) -> adds recvonly audio transceiver
  const fallback = attachAudioOrRecvOnly(mockPc, null, false);
  assert.equal(fallback, false);
  assert.deepEqual(transceivers, [{ kind: 'audio', direction: 'recvonly' }]);
});
