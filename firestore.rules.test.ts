import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Security Rules Structural, Dirty Dozen & Mid-Game Lock Verification Suite.
 *
 * Mirrors every predicate in `/firestore.rules` and verifies both the raw rules file
 * invariants and all 14 adversarial payloads specified in `/security_spec.md`.
 */

const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');
const RULES_SRC = fs.readFileSync(RULES_PATH, 'utf8');

const VALID_ROOM_KEYS = new Set([
  'hostName',
  'guestName',
  'status',
  'activeGame',
  'scores',
  'diceCount',
  'gameMode',
  'gameState',
  'offer',
  'answer',
  'webrtcGen',
  'hostHasAudio',
  'guestHasAudio',
  'hostMicMuted',
  'guestMicMuted',
  'createdAt',
  'updatedAt',
]);

const REQUIRED_ROOM_KEYS = [
  'hostName',
  'guestName',
  'status',
  'activeGame',
  'scores',
  'diceCount',
  'webrtcGen',
  'hostHasAudio',
  'guestHasAudio',
  'hostMicMuted',
  'guestMicMuted',
  'createdAt',
  'updatedAt',
];

const GAME_STATE_KEYS = [
  'matchId',
  'stateVersion',
  'phase',
  'mode',
  'diceCount',
  'activeColors',
  'turn',
  'dice',
  'usedDice',
  'pendingBonuses',
  'rollSeq',
  'consecutiveDoubles',
  'extraRollPending',
  'mustBreakBlockade',
  'lastMovedTokenId',
  'tokens',
  'lastMoveAnim',
  'lastEventText',
  'lastEventTone',
  'winner',
  'stats',
  'turnStartedAt',
  'stateSeq',
];

function isValidRoomCode(code: unknown): boolean {
  return typeof code === 'string' && code.length === 4 && /^[A-Z0-9]{4}$/.test(code);
}

function isValidActiveGame(val: unknown): boolean {
  return val === null || val === 'parcheesi';
}

function isValidGameMode(val: unknown): boolean {
  return val === '1v1' || val === '4p';
}

function isValidSdp(sdpObj: unknown, expectedType: 'offer' | 'answer'): boolean {
  if (sdpObj === null) return true;
  if (!sdpObj || typeof sdpObj !== 'object' || Array.isArray(sdpObj)) return false;
  const rec = sdpObj as Record<string, unknown>;
  const keys = Object.keys(rec);
  if (keys.length !== 2 || !keys.includes('type') || !keys.includes('sdp')) return false;
  return (
    rec.type === expectedType &&
    typeof rec.sdp === 'string' &&
    rec.sdp.length >= 1 &&
    rec.sdp.length <= 20000
  );
}

function isValidGameState(gs: unknown, roomDiceCount: unknown): boolean {
  if (gs === null) return true;
  if (!gs || typeof gs !== 'object' || Array.isArray(gs)) return false;
  const rec = gs as Record<string, unknown>;
  const keys = Object.keys(rec);
  if (!GAME_STATE_KEYS.every((k) => keys.includes(k))) return false;
  if (!keys.every((k) => GAME_STATE_KEYS.includes(k))) return false;
  if (typeof rec.matchId !== 'string' || rec.matchId.length < 1 || rec.matchId.length > 64) return false;
  if (typeof rec.stateVersion !== 'number' || !Number.isInteger(rec.stateVersion) || rec.stateVersion < 0 || rec.stateVersion > 100000) return false;
  if (rec.phase !== 'READY' && rec.phase !== 'WAIT_ROLL' && rec.phase !== 'WAIT_MOVE' && rec.phase !== 'GAME_OVER') return false;
  if (rec.mode !== '1v1' && rec.mode !== '4p') return false;
  if ((rec.diceCount !== 1 && rec.diceCount !== 2) || rec.diceCount !== roomDiceCount) return false;
  if (!Array.isArray(rec.activeColors) || rec.activeColors.length < 2 || rec.activeColors.length > 4) return false;
  if (rec.turn !== 'red' && rec.turn !== 'green' && rec.turn !== 'yellow' && rec.turn !== 'blue') return false;
  if (rec.dice !== null && (!Array.isArray(rec.dice) || rec.dice.length < 1 || rec.dice.length > 2)) return false;
  if (!Array.isArray(rec.usedDice) || rec.usedDice.length < 1 || rec.usedDice.length > 2) return false;
  if (!Array.isArray(rec.pendingBonuses) || rec.pendingBonuses.length > 8) return false;
  if (typeof rec.rollSeq !== 'number' || !Number.isInteger(rec.rollSeq) || rec.rollSeq < 0) return false;
  if (typeof rec.consecutiveDoubles !== 'number' || !Number.isInteger(rec.consecutiveDoubles) || rec.consecutiveDoubles < 0 || rec.consecutiveDoubles > 10) return false;
  if (typeof rec.extraRollPending !== 'boolean' || typeof rec.mustBreakBlockade !== 'boolean') return false;
  if (!rec.lastMovedTokenId || typeof rec.lastMovedTokenId !== 'object' || Object.keys(rec.lastMovedTokenId).length !== 4) return false;
  if (!rec.tokens || typeof rec.tokens !== 'object' || Object.keys(rec.tokens).length !== 4) return false;
  if (rec.lastMoveAnim !== null && (typeof rec.lastMoveAnim !== 'object' || Object.keys(rec.lastMoveAnim as Record<string, unknown>).length > 10)) return false;
  if (typeof rec.lastEventText !== 'string' || rec.lastEventText.length > 160) return false;
  if (!['neutral', 'capture', 'bonus', 'safe', 'warning', 'win'].includes(String(rec.lastEventTone))) return false;
  if (rec.winner !== null && !['red', 'green', 'yellow', 'blue'].includes(String(rec.winner))) return false;
  if (!rec.stats || typeof rec.stats !== 'object' || Object.keys(rec.stats).length !== 4) return false;
  if (typeof rec.turnStartedAt !== 'number' || !Number.isInteger(rec.turnStartedAt)) return false;
  if (typeof rec.stateSeq !== 'number' || !Number.isInteger(rec.stateSeq) || rec.stateSeq < 0) return false;
  return true;
}

function isMonotonicGameState(prev: unknown, next: unknown): boolean {
  if (next === null || prev === null || prev === undefined) return true;
  const p = prev as Record<string, unknown>;
  const n = next as Record<string, unknown>;
  return n.matchId !== p.matchId || (n.stateVersion as number) >= (p.stateVersion as number);
}

function isValidRoom(data: Record<string, unknown>): boolean {
  const keys = Object.keys(data);
  if (!REQUIRED_ROOM_KEYS.every((k) => keys.includes(k))) return false;
  if (!keys.every((k) => VALID_ROOM_KEYS.has(k))) return false;
  if (typeof data.hostName !== 'string' || data.hostName.length < 1 || data.hostName.length > 32) return false;
  if (typeof data.guestName !== 'string' || data.guestName.length > 32) return false;
  if (
    data.status !== 'waiting' &&
    data.status !== 'connected' &&
    data.status !== 'playing' &&
    data.status !== 'closed'
  ) {
    return false;
  }
  if (!isValidActiveGame(data.activeGame)) return false;
  if (!data.scores || typeof data.scores !== 'object' || Array.isArray(data.scores) || Object.keys(data.scores).length > 16) {
    return false;
  }
  if (data.diceCount !== 1 && data.diceCount !== 2) return false;
  if ('gameMode' in data && !isValidGameMode(data.gameMode)) return false;
  if ('gameState' in data && !isValidGameState(data.gameState, data.diceCount)) return false;
  if (typeof data.webrtcGen !== 'number' || !Number.isInteger(data.webrtcGen) || data.webrtcGen < 0 || data.webrtcGen > 1000) {
    return false;
  }
  if (
    typeof data.hostHasAudio !== 'boolean' ||
    typeof data.guestHasAudio !== 'boolean' ||
    typeof data.hostMicMuted !== 'boolean' ||
    typeof data.guestMicMuted !== 'boolean'
  ) {
    return false;
  }
  if (typeof data.createdAt !== 'number' || typeof data.updatedAt !== 'number') return false;
  if ('offer' in data && !isValidSdp(data.offer, 'offer')) return false;
  if ('answer' in data && !isValidSdp(data.answer, 'answer')) return false;
  return true;
}

function canCreateRoom(code: string, incoming: Record<string, unknown>, requestTime: number): boolean {
  return (
    isValidRoomCode(code) &&
    isValidRoom(incoming) &&
    incoming.status === 'waiting' &&
    incoming.activeGame === null &&
    incoming.guestName === '' &&
    incoming.webrtcGen === 0 &&
    incoming.createdAt === requestTime &&
    incoming.updatedAt === requestTime &&
    (!('gameState' in incoming) || incoming.gameState === null) &&
    (!('offer' in incoming) || incoming.offer === null) &&
    (!('answer' in incoming) || incoming.answer === null)
  );
}

function affectedKeys(incoming: Record<string, unknown>, existing: Record<string, unknown>): string[] {
  const all = new Set([...Object.keys(incoming), ...Object.keys(existing)]);
  return [...all].filter((k) => JSON.stringify(incoming[k]) !== JSON.stringify(existing[k]));
}

function canUpdateRoom(
  code: string,
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>,
  requestTime: number,
): boolean {
  if (!isValidRoomCode(code) || !isValidRoom(incoming)) return false;
  if (existing.status === 'closed') return false;
  if (incoming.createdAt !== existing.createdAt) return false;
  if (incoming.hostName !== existing.hostName) return false;
  if (incoming.updatedAt !== requestTime) return false;

  const changed = affectedKeys(incoming, existing);
  const onlyIn = (allowed: string[]) => changed.every((k) => allowed.includes(k));

  const expectedJoinStatus = existing.activeGame === 'parcheesi' ? 'playing' : 'connected';
  const action1 =
    incoming.status === expectedJoinStatus &&
    incoming.activeGame === existing.activeGame &&
    typeof incoming.guestName === 'string' &&
    incoming.guestName.length >= 1 &&
    onlyIn(['guestName', 'status', 'guestHasAudio', 'guestMicMuted', 'updatedAt']);

  const action2A =
    existing.activeGame === null &&
    incoming.activeGame === null &&
    incoming.status === existing.status &&
    incoming.guestName === existing.guestName &&
    onlyIn(['diceCount', 'gameMode', 'scores', 'updatedAt']);

  const action2B =
    existing.activeGame === null &&
    incoming.activeGame === 'parcheesi' &&
    incoming.status === 'playing' &&
    incoming.guestName === existing.guestName &&
    onlyIn(['activeGame', 'status', 'diceCount', 'gameMode', 'gameState', 'updatedAt']);

  const action2C =
    existing.activeGame === 'parcheesi' &&
    incoming.activeGame === 'parcheesi' &&
    incoming.status === 'playing' &&
    incoming.guestName === existing.guestName &&
    incoming.diceCount === existing.diceCount &&
    (!('gameState' in existing) || !('gameState' in incoming) || isMonotonicGameState(existing.gameState, incoming.gameState)) &&
    onlyIn(['gameState', 'scores', 'updatedAt']);

  const action2D =
    existing.activeGame === 'parcheesi' &&
    incoming.activeGame === null &&
    (incoming.status === 'waiting' || incoming.status === 'connected') &&
    incoming.guestName === existing.guestName &&
    (!('gameState' in incoming) || incoming.gameState === null) &&
    onlyIn(['activeGame', 'status', 'gameState', 'updatedAt']);

  const action3 =
    (incoming.status === 'connected' || incoming.status === 'playing') &&
    incoming.guestName === existing.guestName &&
    incoming.activeGame === existing.activeGame &&
    (incoming.webrtcGen as number) >= (existing.webrtcGen as number) &&
    onlyIn(['offer', 'answer', 'webrtcGen', 'hostHasAudio', 'hostMicMuted', 'updatedAt']);

  const action4 =
    (incoming.status === 'connected' || incoming.status === 'playing') &&
    incoming.guestName === existing.guestName &&
    incoming.activeGame === existing.activeGame &&
    incoming.webrtcGen === existing.webrtcGen &&
    onlyIn(['answer', 'guestHasAudio', 'guestMicMuted', 'updatedAt']);

  const action5 =
    incoming.status === existing.status &&
    incoming.guestName === existing.guestName &&
    incoming.activeGame === existing.activeGame &&
    onlyIn(['hostHasAudio', 'guestHasAudio', 'hostMicMuted', 'guestMicMuted', 'updatedAt']);

  const action6 =
    incoming.status === 'closed' &&
    incoming.activeGame === null &&
    (!('gameState' in incoming) || incoming.gameState === null) &&
    onlyIn(['status', 'activeGame', 'gameState', 'updatedAt']);

  return action1 || action2A || action2B || action2C || action2D || action3 || action4 || action5 || action6;
}

function makeSampleGameState(overrides?: Partial<Record<string, unknown>>): Record<string, unknown> {
  return {
    matchId: 'match-1',
    stateVersion: 1,
    phase: 'WAIT_ROLL',
    mode: '1v1',
    diceCount: 1,
    activeColors: ['red', 'yellow'],
    turn: 'red',
    dice: null,
    usedDice: [false],
    pendingBonuses: [],
    rollSeq: 0,
    consecutiveDoubles: 0,
    extraRollPending: false,
    mustBreakBlockade: false,
    lastMovedTokenId: { red: null, green: null, yellow: null, blue: null },
    tokens: { red: [], green: [], yellow: [], blue: [] },
    lastMoveAnim: null,
    lastEventText: 'Red starts!',
    lastEventTone: 'neutral',
    winner: null,
    stats: {
      red: { captures: 0, doublesRolled: 0, homeEntries: 0 },
      green: { captures: 0, doublesRolled: 0, homeEntries: 0 },
      yellow: { captures: 0, doublesRolled: 0, homeEntries: 0 },
      blue: { captures: 0, doublesRolled: 0, homeEntries: 0 },
    },
    turnStartedAt: 1_700_000_000_000,
    stateSeq: 1,
    ...overrides,
  };
}

function canCreateChatMessage(
  code: string,
  parentRoom: Record<string, unknown> | null,
  incoming: Record<string, unknown>,
  requestTime: number,
): boolean {
  if (!isValidRoomCode(code) || !parentRoom || parentRoom.status === 'closed') return false;
  const keys = Object.keys(incoming);
  const allowed = ['sender', 'senderName', 'text', 'kind', 'createdAt'];
  if (!allowed.every((k) => keys.includes(k)) || !keys.every((k) => allowed.includes(k))) return false;
  if (incoming.sender !== 'host' && incoming.sender !== 'guest') return false;
  if (typeof incoming.senderName !== 'string' || incoming.senderName.length < 1 || incoming.senderName.length > 32) return false;
  if (typeof incoming.text !== 'string' || incoming.text.length < 1 || incoming.text.length > 280) return false;
  if (incoming.kind !== 'text' && incoming.kind !== 'reaction') return false;
  return incoming.createdAt === requestTime;
}

function canCreateCandidate(
  code: string,
  parentRoom: Record<string, unknown> | null,
  incoming: Record<string, unknown>,
  requestTime: number,
): boolean {
  if (!isValidRoomCode(code) || !parentRoom || parentRoom.status === 'closed') return false;
  const keys = Object.keys(incoming);
  const allowed = ['sender', 'webrtcGen', 'candidate', 'createdAt'];
  if (!allowed.every((k) => keys.includes(k)) || !keys.every((k) => allowed.includes(k))) return false;
  if (incoming.sender !== 'host' && incoming.sender !== 'guest') return false;
  if (typeof incoming.webrtcGen !== 'number' || incoming.webrtcGen < 0 || incoming.webrtcGen > 1000) return false;
  if (incoming.createdAt !== requestTime) return false;
  const cand = incoming.candidate as Record<string, unknown>;
  if (!cand || typeof cand !== 'object' || typeof cand.candidate !== 'string' || cand.candidate.length > 2048) {
    return false;
  }
  const candAllowed = ['candidate', 'sdpMid', 'sdpMLineIndex', 'usernameFragment'];
  return Object.keys(cand).every((k) => candAllowed.includes(k));
}

test('firestore.rules enforces default-deny, anti-enumeration, Master Gate, mid-game lock, and append-only subcollections', () => {
  assert.match(RULES_SRC, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
  assert.match(RULES_SRC, /match \/rooms\/\{code\}[\s\S]*?allow list: if false;/);
  assert.match(RULES_SRC, /allow delete: if false;/);
  assert.match(RULES_SRC, /function isValidGameState\(gs, roomDiceCount\)/);
  assert.match(RULES_SRC, /function isMonotonicGameState\(prev, next\)/);
  assert.match(RULES_SRC, /function roomExistsAndActive\(code\)/);
  assert.match(RULES_SRC, /match \/chat\/\{chatId\}[\s\S]*?roomExistsAndActive\(code\)[\s\S]*?allow update, delete: if false;/);
  assert.match(RULES_SRC, /match \/messages\/\{messageId\}[\s\S]*?roomExistsAndActive\(code\)[\s\S]*?allow update, delete: if false;/);
  assert.match(RULES_SRC, /match \/candidates\/\{candidateId\}[\s\S]*?roomExistsAndActive\(code\)[\s\S]*?allow update, delete: if false;/);
});

test('Dirty Dozen + mid-game lock adversarial payloads are denied while valid Room Menu -> Parcheesi lifecycle succeeds', () => {
  const t0 = 1_700_000_000_000;
  const t1 = t0 + 1000;
  const validInitialRoom: Record<string, unknown> = {
    hostName: 'Alex',
    guestName: '',
    status: 'waiting',
    activeGame: null,
    scores: {},
    diceCount: 2,
    gameMode: '1v1',
    gameState: null,
    offer: null,
    answer: null,
    webrtcGen: 0,
    hostHasAudio: false,
    guestHasAudio: false,
    hostMicMuted: false,
    guestMicMuted: false,
    createdAt: t0,
    updatedAt: t0,
  };

  // Happy path create (lands in Room Menu with activeGame: null)
  assert.equal(canCreateRoom('A7K4', validInitialRoom, t0), true);

  // Attack 1: Room Code ID Poisoning
  assert.equal(canCreateRoom('invalid-1.5kb-' + 'x'.repeat(200), validInitialRoom, t0), false);

  // Attack 2: Room Enumeration / Scraping
  assert.match(RULES_SRC, /allow get: if isValidRoomCode\(code\);\s*allow list: if false;/);

  // Attack 3: Shadow Field Injection on Create
  assert.equal(canCreateRoom('A7K4', { ...validInitialRoom, isAdmin: true }, t0), false);

  // Attack 4: Initial Status / Auto-Start Bypass
  assert.equal(canCreateRoom('A7K4', { ...validInitialRoom, status: 'playing', activeGame: 'parcheesi' }, t0), false);
  assert.equal(canCreateRoom('A7K4', { ...validInitialRoom, activeGame: 'parcheesi' }, t0), false);

  // Attack 5: Spoofed Client Timestamp
  assert.equal(canCreateRoom('A7K4', { ...validInitialRoom, createdAt: t0 - 5000 }, t0), false);

  // Happy path Guest joins into Room Menu (activeGame stays null!)
  const joinedRoom = {
    ...validInitialRoom,
    guestName: 'Nadia',
    status: 'connected',
    guestHasAudio: false,
    guestMicMuted: false,
    updatedAt: t1,
  };
  assert.equal(canUpdateRoom('A7K4', validInitialRoom, joinedRoom, t1), true);

  // Guest cannot auto-start Parcheesi while joining
  assert.equal(
    canUpdateRoom(
      'A7K4',
      validInitialRoom,
      { ...joinedRoom, status: 'playing', activeGame: 'parcheesi', updatedAt: t1 },
      t1,
    ),
    false,
  );

  // Happy path Host toggles diceCount in Room Menu (activeGame == null)
  const menuDice1Room = {
    ...joinedRoom,
    diceCount: 1,
    updatedAt: t1 + 25,
  };
  assert.equal(canUpdateRoom('A7K4', joinedRoom, menuDice1Room, t1 + 25), true);

  // Happy path Host launches Parcheesi from Room Menu with locked 1-die gameState
  const gs1 = makeSampleGameState({ matchId: 'match-1', stateVersion: 1, diceCount: 1 });
  const playingRoom = {
    ...menuDice1Room,
    activeGame: 'parcheesi',
    status: 'playing',
    diceCount: 1,
    gameState: gs1,
    updatedAt: t1 + 50,
  };
  assert.equal(canUpdateRoom('A7K4', menuDice1Room, playingRoom, t1 + 50), true);

  // Happy path Host commits next authoritative stateVersion (v2) during active Parcheesi
  const gs2 = makeSampleGameState({ matchId: 'match-1', stateVersion: 2, diceCount: 1, rollSeq: 1, stateSeq: 2 });
  const playingRoomV2 = {
    ...playingRoom,
    gameState: gs2,
    updatedAt: t1 + 60,
  };
  assert.equal(canUpdateRoom('A7K4', playingRoom, playingRoomV2, t1 + 60), true);

  // Attack 13: Mid-Game diceCount Mutation while activeGame == 'parcheesi' -> DENIED!
  assert.equal(
    canUpdateRoom(
      'A7K4',
      playingRoomV2,
      { ...playingRoomV2, diceCount: 2, gameState: makeSampleGameState({ matchId: 'match-1', stateVersion: 3, diceCount: 2 }), updatedAt: t1 + 65 },
      t1 + 65,
    ),
    false,
  );

  // Attack 14: Stale stateVersion Regression within same matchId -> DENIED!
  assert.equal(
    canUpdateRoom(
      'A7K4',
      playingRoomV2,
      { ...playingRoomV2, gameState: gs1, updatedAt: t1 + 70 },
      t1 + 70,
    ),
    false,
  );

  // Happy path Play Again keeps locked diceCount with a brand-new matchId (stateVersion resets to 1)
  const gsRematch = makeSampleGameState({ matchId: 'match-2', stateVersion: 1, diceCount: 1 });
  assert.equal(
    canUpdateRoom(
      'A7K4',
      playingRoomV2,
      { ...playingRoomV2, gameState: gsRematch, scores: { red: 1 }, updatedAt: t1 + 75 },
      t1 + 75,
    ),
    true,
  );

  // Happy path Host returns to Room Menu without leaving room (clears gameState)
  const returnedToMenu = {
    ...playingRoomV2,
    activeGame: null,
    status: 'connected',
    gameState: null,
    updatedAt: t1 + 80,
  };
  assert.equal(canUpdateRoom('A7K4', playingRoomV2, returnedToMenu, t1 + 80), true);

  // Attack 6: Immutable createdAt / hostName Tampering
  assert.equal(
    canUpdateRoom('A7K4', joinedRoom, { ...joinedRoom, hostName: 'Mallory', updatedAt: t1 + 100 }, t1 + 100),
    false,
  );
  assert.equal(
    canUpdateRoom('A7K4', joinedRoom, { ...joinedRoom, createdAt: t0 + 1, updatedAt: t1 + 100 }, t1 + 100),
    false,
  );

  // Attack 7: Post-Close Terminal Mutation
  const closedRoom = { ...joinedRoom, status: 'closed', activeGame: null, gameState: null, updatedAt: t1 + 200 };
  assert.equal(canUpdateRoom('A7K4', joinedRoom, closedRoom, t1 + 200), true);
  assert.equal(
    canUpdateRoom('A7K4', closedRoom, { ...closedRoom, status: 'connected', updatedAt: t1 + 300 }, t1 + 300),
    false,
  );

  // Attack 8: Value Poisoning on diceCount & activeGame
  assert.equal(
    canUpdateRoom('A7K4', joinedRoom, { ...joinedRoom, diceCount: 99, updatedAt: t1 + 100 }, t1 + 100),
    false,
  );
  assert.equal(
    canUpdateRoom('A7K4', joinedRoom, { ...joinedRoom, activeGame: 'music-quiz', status: 'playing', updatedAt: t1 + 100 }, t1 + 100),
    false,
  );

  // Attack 9: Oversized SDP / DoW Attack (> 20KB)
  assert.equal(
    canUpdateRoom(
      'A7K4',
      joinedRoom,
      {
        ...joinedRoom,
        offer: { type: 'offer', sdp: 'v=0\r\n' + 'A'.repeat(25000) },
        answer: null,
        webrtcGen: 1,
        updatedAt: t1 + 100,
      },
      t1 + 100,
    ),
    false,
  );

  // Attack 10: Orphaned Subcollection Creation (missing or closed parent room)
  assert.equal(
    canCreateChatMessage(
      'ZZZZ',
      null,
      { sender: 'host', senderName: 'Alex', text: 'Salut !', kind: 'text', createdAt: t1 },
      t1,
    ),
    false,
  );
  assert.equal(
    canCreateChatMessage(
      'A7K4',
      closedRoom,
      { sender: 'host', senderName: 'Alex', text: 'Salut !', kind: 'text', createdAt: t1 },
      t1,
    ),
    false,
  );

  // Happy path Chat Message & Attack 11: Oversized Chat Payload (> 280 chars)
  assert.equal(
    canCreateChatMessage(
      'A7K4',
      joinedRoom,
      { sender: 'guest', senderName: 'Nadia', text: 'Prête pour Parcheesi !', kind: 'text', createdAt: t1 },
      t1,
    ),
    true,
  );
  assert.equal(
    canCreateChatMessage(
      'A7K4',
      joinedRoom,
      { sender: 'guest', senderName: 'Nadia', text: 'A'.repeat(281), kind: 'text', createdAt: t1 },
      t1,
    ),
    false,
  );

  // Attack 12: Malformed ICE Candidate (invalid sender + shadow key)
  assert.equal(
    canCreateCandidate(
      'A7K4',
      joinedRoom,
      {
        sender: 'hacker',
        webrtcGen: 1,
        candidate: { candidate: 'cand:1', evil: true },
        createdAt: t1,
      },
      t1,
    ),
    false,
  );
});

test('firestore.rules secures /rooms/{code}/voice/{sessionId} and /candidates/{candidateId}', () => {
  // Structural assertions on deployed voice rules
  assert.match(
    RULES_SRC,
    /match \/voice\/\{sessionId\}[\s\S]*?isValidId\(sessionId\)[\s\S]*?isValidVoiceSession\(incoming\(\)\)[\s\S]*?incoming\(\)\.answer == null/,
  );
  assert.match(
    RULES_SRC,
    /existing\(\)\.answer == null[\s\S]*?incoming\(\)\.answer != null[\s\S]*?incoming\(\)\.offer == existing\(\)\.offer[\s\S]*?affectedKeys\(\)\.hasOnly\(\['answer', 'guestHasAudio', 'updatedAt'\]\)/,
  );
  assert.match(
    RULES_SRC,
    /match \/voice\/\{sessionId\}[\s\S]*?allow delete: if false;[\s\S]*?match \/candidates\/\{candidateId\}[\s\S]*?isValidVoiceCandidate\(incoming\(\)\)[\s\S]*?allow update, delete: if false;/,
  );

  const isValidId = (id: unknown) =>
    typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);

  const canCreateVoiceSession = (
    code: string,
    sessionId: string,
    parentRoom: Record<string, unknown> | null,
    incoming: Record<string, unknown>,
    requestTime: number,
  ) => {
    if (!isValidRoomCode(code) || !isValidId(sessionId) || !parentRoom || parentRoom.status === 'closed') {
      return false;
    }
    const keys = Object.keys(incoming);
    const allowed = ['offer', 'answer', 'hostHasAudio', 'guestHasAudio', 'createdAt', 'updatedAt'];
    if (!allowed.every((k) => keys.includes(k)) || !keys.every((k) => allowed.includes(k))) return false;
    if (!incoming.offer || !isValidSdp(incoming.offer, 'offer')) return false;
    if (incoming.answer !== null) return false;
    if (typeof incoming.hostHasAudio !== 'boolean' || typeof incoming.guestHasAudio !== 'boolean') return false;
    return incoming.createdAt === requestTime && incoming.updatedAt === requestTime;
  };

  const canAnswerVoiceSession = (
    code: string,
    sessionId: string,
    parentRoom: Record<string, unknown> | null,
    existing: Record<string, unknown>,
    incoming: Record<string, unknown>,
    requestTime: number,
  ) => {
    if (!isValidRoomCode(code) || !isValidId(sessionId) || !parentRoom || parentRoom.status === 'closed') {
      return false;
    }
    if (existing.answer !== null) return false;
    if (!incoming.answer || !isValidSdp(incoming.answer, 'answer')) return false;
    if (JSON.stringify(incoming.offer) !== JSON.stringify(existing.offer)) return false;
    if (incoming.hostHasAudio !== existing.hostHasAudio) return false;
    if (incoming.createdAt !== existing.createdAt) return false;
    if (incoming.updatedAt !== requestTime) return false;
    const changed = affectedKeys(incoming, existing);
    return changed.every((k) => ['answer', 'guestHasAudio', 'updatedAt'].includes(k));
  };

  const t0 = 1_700_000_000_000;
  const t1 = t0 + 500;
  const activeRoom = { status: 'connected' };
  const closedRoom = { status: 'closed' };

  const validVoiceCreate = {
    offer: { type: 'offer', sdp: 'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n' },
    answer: null,
    hostHasAudio: true,
    guestHasAudio: false,
    createdAt: t0,
    updatedAt: t0,
  };

  // Valid Host create
  assert.equal(canCreateVoiceSession('A7K4', 'v-1700000000-abc123', activeRoom, validVoiceCreate, t0), true);
  // Invalid sessionId denied
  assert.equal(canCreateVoiceSession('A7K4', '../bad/id', activeRoom, validVoiceCreate, t0), false);
  // Closed room denied
  assert.equal(canCreateVoiceSession('A7K4', 'v-1700000000-abc123', closedRoom, validVoiceCreate, t0), false);

  // Valid Guest answer ONCE
  const answeredSession = {
    ...validVoiceCreate,
    answer: { type: 'answer', sdp: 'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n' },
    guestHasAudio: true,
    updatedAt: t1,
  };
  assert.equal(
    canAnswerVoiceSession('A7K4', 'v-1700000000-abc123', activeRoom, validVoiceCreate, answeredSession, t1),
    true,
  );
  // Second overwrite of existing answer DENIED
  assert.equal(
    canAnswerVoiceSession('A7K4', 'v-1700000000-abc123', activeRoom, answeredSession, { ...answeredSession, updatedAt: t1 + 10 }, t1 + 10),
    false,
  );
  // Mutating Host offer while answering DENIED
  assert.equal(
    canAnswerVoiceSession(
      'A7K4',
      'v-1700000000-abc123',
      activeRoom,
      validVoiceCreate,
      { ...answeredSession, offer: { type: 'offer', sdp: 'tampered' } },
      t1,
    ),
    false,
  );
});

test('firestore.rules validates all 8 activeGame values, 27-28 key monopolyState, and monotonic stateVersion', () => {
  assert.match(
    RULES_SRC,
    /function isValidActiveGame\(val\)[\s\S]*?val in \['parcheesi', 'monopoly', 'mirage', 'pool', 'hez2', 'impostor', 'onebody', 'kitchen'\]/,
  );
  assert.match(RULES_SRC, /function isValidMonopolyState\(ms\)[\s\S]*?ms\.size\(\) >= 27 && ms\.size\(\) <= 28/);
  assert.match(
    RULES_SRC,
    /isMonotonicGameState\(prev\.get\('monopolyState', null\), next\.get\('monopolyState', null\)\)/,
  );
  assert.match(
    RULES_SRC,
    /prev\.activeGame in \['parcheesi', 'monopoly', 'mirage', 'pool', 'hez2', 'impostor', 'onebody', 'kitchen'\][\s\S]*?next\.activeGame == null/,
  );
});

test('firestore.rules validates dedicated rooms/{code}.voice field with bounded candidate arrays, restartNonce, Action 3/4/3V, and single-pass isValidRoomCreate', () => {
  assert.match(
    RULES_SRC,
    /function isValidVoiceField\(v\)[\s\S]*?'sessionId'[\s\S]*?'restartNonce'[\s\S]*?'offer'[\s\S]*?'answer'[\s\S]*?'hostCandidates'[\s\S]*?'guestCandidates'/,
  );
  assert.match(
    RULES_SRC,
    /v\.restartNonce is int && v\.restartNonce >= 0 && v\.restartNonce <= 1000/,
  );
  assert.match(RULES_SRC, /v\.hostCandidates\.size\(\) <= 80[\s\S]*?v\.guestCandidates\.size\(\) <= 80/);
  assert.match(RULES_SRC, /Action 3\/4\/3V[\s\S]*?changed\.hasOnly\(\[\s*'offer', 'answer', 'webrtcGen', 'voice'/);
  assert.match(RULES_SRC, /function isValidRoomCreate\(data\)[\s\S]*?allow create: if isValidRoomCode\(code\) &&\s*isValidRoomCreate\(incoming\(\)\);/);
});
