import {
  addDoc,
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  ROOM_SEAT_COLOR_ORDER,
  type ActiveGame,
  type DiceSkin,
  type KitchenChefGender,
  type ParchisiDiceCount,
  type ParchisiMode,
  type ParchisiState,
  type PeerMessage,
  type RoomChatMessage,
  type RoomPlayerSlot,
  type RoomReactionEvent,
  type RoomRole,
  type RoomSeatIndex,
} from '../types/duoplay';
import { loadKitchenChefGender } from '../utils/gearPrefs';
import { parseLatestReaction } from '../utils/reactionsLogic';
import type { MonopolyState } from '../game/monopolyTypes';
import type { MirageState } from '../game/mirageTypes';
import type { PoolState } from '../game/poolTypes';
import type { Hez2State } from '../game/hez2Types';
import type { ImpostorState } from '../game/impostorTypes';
import type {
  OneBodyAgentLiveDoc,
  OneBodyMultiplayerState,
} from '../games/onebody/oneBodySync';
import {
  writeKitchenChefLive,
  writeKitchenWorldLive,
  type KitchenChefLiveDoc,
  type KitchenWorldSyncDoc,
} from '../games/kitchen/kitchenSync';
import { getKitchenMap, type KitchenMapId } from '../games/kitchen/kitchenMap';
import {
  INITIAL_WALLET_COINS,
  normalizeStakeTier,
  parseActiveMatchStake,
  sanitizeCoinBalance,
  type ActiveMatchStake,
  type StakeTier,
} from '../game/coinsEngine';
import {
  db,
  ensureAnonymousAuth,
  formatUserFriendlyFirestoreError,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  buildIceServers,
  ERR_ROOM_NOT_FOUND,
  generateRoomCode,
  normalizeRoomCode,
  sanitizeIceCandidate,
  sanitizePlayerName,
  stripUndefinedDeep,
} from '../utils/roomCode';
import {
  applyAtomicSessionScoreAward,
  getCanonicalPlayerKey,
  isPlayerOnline,
} from './roomPlatformLogic';

export type { RoomRole };

export interface SdpPayload {
  type: 'offer' | 'answer';
  sdp: string;
}

export interface FirestoreRoomDoc {
  hostName: string;
  guestName: string;
  originalHostId?: string;
  hostId?: string;
  players?: Record<string, RoomPlayerSlot>;
  presence?: Record<string, number>;
  readyMap?: Record<string, boolean>;
  selectedLobbyGame?: Exclude<ActiveGame, null>;
  poolAimVotes?: Record<string, boolean>;
  sessionScores?: Record<string, number>;
  scoredMatchIds?: string[];
  status: 'waiting' | 'connected' | 'playing' | 'closed';
  activeGame: ActiveGame;
  matchId?: string | null;
  startedAt?: number | null;
  matchEnded?: boolean;
  scores: Record<string, number>;
  diceCount: ParchisiDiceCount;
  gameMode?: ParchisiMode;
  gameState?: ParchisiState | null;
  monopolyState?: MonopolyState | null;
  mirageState?: MirageState | null;
  poolState?: PoolState | null;
  hez2State?: Hez2State | null;
  impostorState?: ImpostorState | null;
  onebodyState?: OneBodyMultiplayerState | null;
  kitchenState?: { mapId: KitchenMapId } | null;
  selectedStake?: StakeTier;
  activeStake?: ActiveMatchStake | null;
  latestReaction?: RoomReactionEvent | null;
  offer?: SdpPayload | null;
  answer?: SdpPayload | null;
  webrtcGen: number;
  hostHasAudio: boolean;
  guestHasAudio: boolean;
  hostMicMuted: boolean;
  guestMicMuted: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FirestoreChatDoc {
  sender: RoomRole;
  senderSeat?: RoomSeatIndex;
  senderName: string;
  text: string;
  kind: 'text' | 'reaction';
  createdAt?: unknown;
}

export interface FirestoreRoomMessageDoc {
  sender: RoomRole;
  senderSeat?: RoomSeatIndex;
  payload: PeerMessage;
  createdAt?: unknown;
}

export interface FirestoreCandidateDoc {
  sender: RoomRole;
  webrtcGen: number;
  candidate: {
    candidate: string;
    sdpMid: string | null;
    sdpMLineIndex: number | null;
    usernameFragment?: string | null;
  };
  createdAt?: unknown;
}

export interface RoomStateSummary {
  code: string;
  hostName: string;
  guestName: string;
  originalHostId: string;
  hostId: string;
  players: RoomPlayerSlot[];
  presence: Record<string, number>;
  readyMap: Record<string, boolean>;
  selectedLobbyGame: Exclude<ActiveGame, null>;
  poolAimVotes: Record<string, boolean>;
  sessionScores: Record<string, number>;
  scoredMatchIds: string[];
  status: FirestoreRoomDoc['status'];
  activeGame: ActiveGame;
  matchId: string | null;
  startedAt: number | null;
  matchEnded: boolean;
  diceCount: ParchisiDiceCount;
  gameMode: ParchisiMode;
  gameState: ParchisiState | null;
  monopolyState: MonopolyState | null;
  mirageState: MirageState | null;
  poolState: PoolState | null;
  hez2State: Hez2State | null;
  impostorState: ImpostorState | null;
  onebodyState: OneBodyMultiplayerState | null;
  kitchenState: { mapId: KitchenMapId } | null;
  selectedStake: StakeTier;
  activeStake: ActiveMatchStake | null;
  latestReaction: RoomReactionEvent | null;
  scores: Record<string, number>;
  hostHasAudio: boolean;
  guestHasAudio: boolean;
  hostMicMuted: boolean;
  guestMicMuted: boolean;
}

export interface FirestoreRoomCallbacks {
  onStatusChange: (
    status: 'creating' | 'waiting' | 'connecting' | 'connected' | 'disconnected' | 'error',
    message?: string,
  ) => void;
  onRoomCodeChange?: (code: string) => void;
  onRoomState?: (summary: RoomStateSummary) => void;
  onRemoteStream: (stream: MediaStream | null) => void;
  onMessage: (msg: PeerMessage) => void;
  onChatMessage?: (msg: RoomChatMessage, isFromRemote: boolean, isInitialHistory: boolean) => void;
  onVoiceRenegotiateRequested?: (pairKey?: string) => void;
}

export interface RoomSnapshotMeta {
  hasPendingWrites?: boolean;
  fromCache?: boolean;
}

export type RoomTransactionDecision<T> =
  | { abort: true; result: T }
  | { abort?: false; patch: Record<string, unknown>; result: T };

export interface FirestoreTransportAdapter {
  getRoom: (code: string) => Promise<FirestoreRoomDoc | null>;
  createRoom: (code: string, data: FirestoreRoomDoc) => Promise<void>;
  updateRoom: (code: string, patch: Record<string, unknown>) => Promise<void>;
  runRoomTransaction?: <T>(
    code: string,
    updater: (current: FirestoreRoomDoc | null) => RoomTransactionDecision<T>,
  ) => Promise<T>;
  subscribeRoom: (
    code: string,
    onData: (room: FirestoreRoomDoc | null, meta?: RoomSnapshotMeta) => void,
    onError: (err: unknown) => void,
  ) => Unsubscribe;
  addChat: (code: string, data: FirestoreChatDoc) => Promise<void>;
  subscribeChat: (
    code: string,
    onAdded: (id: string, msg: FirestoreChatDoc) => void,
    onError: (err: unknown) => void,
  ) => Unsubscribe;
  addMessage: (code: string, data: FirestoreRoomMessageDoc) => Promise<void>;
  subscribeMessages: (
    code: string,
    onAdded: (id: string, msg: FirestoreRoomMessageDoc) => void,
    onError: (err: unknown) => void,
  ) => Unsubscribe;
  addCandidate: (code: string, data: FirestoreCandidateDoc) => Promise<void>;
  subscribeCandidates: (
    code: string,
    onAdded: (id: string, cand: FirestoreCandidateDoc) => void,
    onError: (err: unknown) => void,
  ) => Unsubscribe;
  serverNow: () => unknown;
}

function timestampToMs(ts: unknown): number {
  if (typeof ts === 'number' && Number.isFinite(ts)) return ts;
  if (ts && typeof ts === 'object' && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    try {
      return (ts as { toMillis: () => number }).toMillis();
    } catch {
      return Date.now();
    }
  }
  return Date.now();
}

const DEFAULT_FIRESTORE_ADAPTER: FirestoreTransportAdapter = {
  async getRoom(code) {
    const path = `rooms/${code}`;
    await ensureAnonymousAuth();
    try {
      const snap = await getDoc(doc(db, 'rooms', code));
      return snap.exists() ? (snap.data() as FirestoreRoomDoc) : null;
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, path);
    }
  },
  async createRoom(code, data) {
    const path = `rooms/${code}`;
    await ensureAnonymousAuth();
    try {
      await setDoc(doc(db, 'rooms', code), data);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },
  async updateRoom(code, patch) {
    const path = `rooms/${code}`;
    try {
      // Strictly use updateDoc (partial merge) so hostName, guestName, activeGame, offer & answer are never overwritten
      const cleanPatch: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(patch)) {
        if (v !== undefined) {
          cleanPatch[k] = v;
        }
      }
      await updateDoc(doc(db, 'rooms', code), cleanPatch);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },
  async runRoomTransaction(code, updater) {
    const path = `rooms/${code}`;
    await ensureAnonymousAuth();
    try {
      const ref = doc(db, 'rooms', code);
      return await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        const current = snap.exists() ? (snap.data() as FirestoreRoomDoc) : null;
        const decision = updater(current);
        if (decision.abort) {
          return decision.result;
        }
        const cleanPatch: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(decision.patch)) {
          if (v !== undefined) {
            cleanPatch[k] = v;
          }
        }
        tx.update(ref, cleanPatch);
        return decision.result;
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },
  subscribeRoom(code, onData, onError) {
    const path = `rooms/${code}`;
    return onSnapshot(
      doc(db, 'rooms', code),
      (snap) => {
        onData(snap.exists() ? (snap.data() as FirestoreRoomDoc) : null, {
          hasPendingWrites: snap.metadata.hasPendingWrites,
          fromCache: snap.metadata.fromCache,
        });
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
  async addChat(code, data) {
    const path = `rooms/${code}/chat`;
    try {
      await addDoc(collection(db, 'rooms', code, 'chat'), data);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },
  subscribeChat(code, onAdded, onError) {
    const path = `rooms/${code}/chat`;
    const q = query(collection(db, 'rooms', code, 'chat'), orderBy('createdAt', 'asc'));
    return onSnapshot(
      q,
      (snapshot) => {
        for (const change of snapshot.docChanges()) {
          if (change.type === 'added') {
            onAdded(change.doc.id, change.doc.data() as FirestoreChatDoc);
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
  async addMessage(code, data) {
    const path = `rooms/${code}/messages`;
    try {
      await addDoc(collection(db, 'rooms', code, 'messages'), data);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },
  subscribeMessages(code, onAdded, onError) {
    const path = `rooms/${code}/messages`;
    const q = query(collection(db, 'rooms', code, 'messages'), orderBy('createdAt', 'asc'));
    return onSnapshot(
      q,
      (snapshot) => {
        for (const change of snapshot.docChanges()) {
          if (change.type === 'added') {
            onAdded(change.doc.id, change.doc.data() as FirestoreRoomMessageDoc);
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
  async addCandidate(code, data) {
    const path = `rooms/${code}/candidates`;
    try {
      await addDoc(collection(db, 'rooms', code, 'candidates'), data);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },
  subscribeCandidates(code, onAdded, onError) {
    const path = `rooms/${code}/candidates`;
    const q = query(collection(db, 'rooms', code, 'candidates'), orderBy('createdAt', 'asc'));
    return onSnapshot(
      q,
      (snapshot) => {
        for (const change of snapshot.docChanges()) {
          if (change.type === 'added') {
            onAdded(change.doc.id, change.doc.data() as FirestoreCandidateDoc);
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
  serverNow() {
    return serverTimestamp();
  },
};

const ICE_DISCONNECT_RESTART_MS = 3500;

/**
 * Unbreakable Cloud Firestore + Audio-Only Native WebRTC (`RTCPeerConnection`) Room Manager.
 *
 * - Zero video tracks, zero video transceivers, zero MediaPipe.
 * - Both Host (immediately after creating) and Guest (after joining) land directly in the
 *   Room Menu (`activeGame: null`). Parcheesi NEVER auto-starts when Guest joins.
 * - Host explicitly controls `activeGame` (`null` <-> `'parcheesi'`) and `diceCount` (`1 | 2`)
 *   via non-destructive `updateDoc()`.
 * - Live Chat & Quick Reactions persist in `rooms/{code}/chat` across Room Menu & Parcheesi.
 * - Supports `resumeSession()` for automatic reconnect after page refresh / mobile hiccups.
 */
export class FirestoreRoomService {
  private callbacks: FirestoreRoomCallbacks;
  private adapter: FirestoreTransportAdapter;
  private peerConnectionFactory: (config: RTCConfiguration) => RTCPeerConnection;

  private sessionGen = 0;
  private role: RoomRole = 'host';
  private seatIndex: RoomSeatIndex = 0;
  private localPlayerId = '';
  private activeHostId = '';
  private diceSkin: DiceSkin = 'simple';
  private chefGender: KitchenChefGender = loadKitchenChefGender();
  private activeRoomCode = '';
  private localName = 'Player 1';
  private localStream: MediaStream | null = null;
  private remoteStream: MediaStream | null = null;
  private localMicMuted = false;
  private hasEnteredRoom = false;
  private guestJoinedNotified = false;
  private latestRoom: FirestoreRoomDoc | null = null;

  // Firestore listeners & resilient recovery
  private unsubRoom: Unsubscribe | null = null;
  private unsubChat: Unsubscribe | null = null;
  private unsubMessages: Unsubscribe | null = null;
  private unsubCandidates: Unsubscribe | null = null;
  private roomResubscribeTimer: ReturnType<typeof setTimeout> | null = null;
  private roomResubscribeAttempt = 0;
  private seenChatIds = new Set<string>();
  private seenMessageIds = new Set<string>();
  private seenCandidateIds = new Set<string>();
  private initialChatHydrated = false;
  private initialMessagesHydrated = false;

  // In-flight Host match launch guard (prevents stale pre-launch server snapshots from kicking back to lobby)
  private pendingLaunchGame: ActiveGame = null;
  private pendingLaunchMatchId: string | null = null;
  private pendingLaunchUntilMs = 0;

  // Audio-only Native WebRTC state
  private pc: RTCPeerConnection | null = null;
  private webrtcGen = 0;
  private appliedOfferGen = -1;
  private appliedAnswerGen = -1;
  private hasRemoteDescription = false;
  private pendingRemoteCandidates: RTCIceCandidateInit[] = [];
  private iceRestartTimer: ReturnType<typeof setTimeout> | null = null;
  private lastKnownGuestHasAudio = false;

  constructor(
    callbacks: FirestoreRoomCallbacks,
    options?: {
      adapter?: FirestoreTransportAdapter;
      peerConnectionFactory?: (config: RTCConfiguration) => RTCPeerConnection;
    },
  ) {
    this.callbacks = callbacks;
    this.adapter = options?.adapter ?? DEFAULT_FIRESTORE_ADAPTER;
    this.peerConnectionFactory =
      options?.peerConnectionFactory ?? ((cfg) => new RTCPeerConnection(cfg));
  }

  public isConnected(): boolean {
    return this.hasEnteredRoom;
  }

  public getRole(): RoomRole {
    return this.role;
  }

  public getSeatIndex(): RoomSeatIndex {
    return this.seatIndex;
  }

  public getRoomCode(): string {
    return this.activeRoomCode;
  }

  public getLocalPlayerId(): string {
    return this.localPlayerId || `seat_${this.seatIndex}`;
  }

  public getActiveHostId(): string {
    return this.activeHostId;
  }

  /**
   * True when this client is the current acting host (either original creator or dynamically
   * promoted online player after host failover). Falls back to `role === 'host'` for legacy docs.
   */
  public isActingHost(): boolean {
    const localKey = this.getLocalPlayerId();
    if (this.activeHostId && localKey) {
      return this.activeHostId === localKey;
    }
    return this.role === 'host';
  }

  private normalizePresenceMap(raw: unknown): Record<string, number> {
    const out: Record<string, number> = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        out[k] = v;
      }
    }
    return out;
  }

  private sanitizePresenceKey(playerId?: string): string {
    const cleaned = (playerId ?? '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
    return cleaned || `seat_${this.seatIndex}`;
  }

  private normalizeBooleanMap(raw: unknown): Record<string, boolean> {
    const out: Record<string, boolean> = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      if (typeof v === 'boolean' && k.trim().length > 0) {
        out[k.trim()] = v;
      }
    }
    return out;
  }

  private normalizeSessionScoresMap(raw: unknown): Record<string, number> {
    const out: Record<string, number> = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v) && k.trim().length > 0) {
        out[k.trim()] = Math.max(0, Math.min(999999, Math.trunc(v)));
      }
    }
    return out;
  }

  private normalizeLobbyGame(raw: unknown): Exclude<ActiveGame, null> {
    if (
      raw === 'parcheesi' ||
      raw === 'monopoly' ||
      raw === 'mirage' ||
      raw === 'pool' ||
      raw === 'hez2' ||
      raw === 'impostor' ||
      raw === 'onebody' ||
      raw === 'kitchen'
    ) {
      return raw;
    }
    return 'hez2';
  }

  private normalizePlayersFromDoc(room: FirestoreRoomDoc): RoomPlayerSlot[] {
    const out: RoomPlayerSlot[] = [];
    const presence = this.normalizePresenceMap(room.presence);
    const readyMap = this.normalizeBooleanMap(room.readyMap);
    const sessionScores = this.normalizeSessionScoresMap(room.sessionScores);
    const rawMap = room.players;
    const seat0Key =
      rawMap?.['0'] && typeof rawMap['0'].playerId === 'string' && rawMap['0'].playerId.trim()
        ? rawMap['0'].playerId.trim()
        : 'seat_0';
    const originalHostId =
      typeof room.originalHostId === 'string' && room.originalHostId.trim()
        ? room.originalHostId.trim()
        : seat0Key;
    const effectiveHostId =
      typeof room.hostId === 'string' && room.hostId.trim()
        ? room.hostId.trim()
        : originalHostId;

    if (rawMap && typeof rawMap === 'object') {
      for (const seat of [0, 1, 2, 3] as RoomSeatIndex[]) {
        const slot = rawMap[String(seat)];
        if (slot && typeof slot.name === 'string' && slot.name.trim().length > 0) {
          const cleanPid =
            typeof slot.playerId === 'string' && slot.playerId.trim().length > 0
              ? slot.playerId.trim()
              : undefined;
          const canonicalKey = cleanPid || `seat_${seat}`;
          const presenceTs =
            (cleanPid ? presence[cleanPid] : undefined) ?? presence[`seat_${seat}`];
          const slotLastSeen =
            typeof slot.lastSeen === 'number' && Number.isFinite(slot.lastSeen)
              ? slot.lastSeen
              : 0;
          const mergedLastSeen = Math.max(slotLastSeen, presenceTs ?? 0);
          const resolvedPoints =
            sessionScores[canonicalKey] ??
            sessionScores[`seat_${seat}`] ??
            (typeof slot.points === 'number' && Number.isFinite(slot.points) ? Math.max(0, Math.trunc(slot.points)) : 0);
          const resolvedReady = Boolean(readyMap[canonicalKey] ?? readyMap[`seat_${seat}`]);

          out.push({
            seat,
            name: slot.name,
            color: ROOM_SEAT_COLOR_ORDER[seat],
            hasAudio: Boolean(slot.hasAudio),
            micMuted: Boolean(slot.micMuted),
            diceSkin:
              slot.diceSkin === 'girly' || slot.diceSkin === 'golden' ? slot.diceSkin : 'simple',
            chefGender: slot.chefGender === 'girl' ? 'girl' : 'boy',
            ...(typeof slot.coins === 'number' && Number.isFinite(slot.coins)
              ? { coins: sanitizeCoinBalance(slot.coins) }
              : {}),
            ...(cleanPid ? { playerId: cleanPid } : {}),
            ...(mergedLastSeen > 0 ? { lastSeen: mergedLastSeen } : {}),
            isHost: canonicalKey === effectiveHostId || (!room.hostId && seat === 0),
            isOriginalHost: canonicalKey === originalHostId || (!room.originalHostId && seat === 0),
            isReady: resolvedReady,
            points: resolvedPoints,
          });
        }
      }
    }

    if (out.length === 0) {
      if (room.hostName) {
        const hostPresence = presence['seat_0'];
        out.push({
          seat: 0,
          name: room.hostName,
          color: ROOM_SEAT_COLOR_ORDER[0],
          hasAudio: Boolean(room.hostHasAudio),
          micMuted: Boolean(room.hostMicMuted),
          diceSkin: 'simple',
          ...(hostPresence ? { lastSeen: hostPresence } : {}),
          isHost: effectiveHostId === 'seat_0' || !room.hostId,
          isOriginalHost: true,
          isReady: Boolean(readyMap['seat_0']),
          points: sessionScores['seat_0'] ?? 0,
        });
      }
      if (room.guestName) {
        const guestPresence = presence['seat_1'];
        out.push({
          seat: 1,
          name: room.guestName,
          color: ROOM_SEAT_COLOR_ORDER[1],
          hasAudio: Boolean(room.guestHasAudio),
          micMuted: Boolean(room.guestMicMuted),
          diceSkin: 'simple',
          ...(guestPresence ? { lastSeen: guestPresence } : {}),
          isHost: effectiveHostId === 'seat_1',
          isOriginalHost: false,
          isReady: Boolean(readyMap['seat_1']),
          points: sessionScores['seat_1'] ?? 0,
        });
      }
    }
    return out;
  }

  private normalizeGameMode(mode: unknown): ParchisiMode {
    if (mode === '2p' || mode === '3p' || mode === '4p' || mode === '1v1') {
      return mode;
    }
    return '1v1';
  }

  private emitRoomSummary(code: string, room: FirestoreRoomDoc): void {
    this.latestRoom = room;
    const players = this.normalizePlayersFromDoc(room);
    const presence = this.normalizePresenceMap(room.presence);
    const readyMap = this.normalizeBooleanMap(room.readyMap);
    const poolAimVotes = this.normalizeBooleanMap(room.poolAimVotes);
    const sessionScores = this.normalizeSessionScoresMap(room.sessionScores);
    const scoredMatchIds = Array.isArray(room.scoredMatchIds)
      ? room.scoredMatchIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0).slice(-50)
      : [];
    const seat0Key = players.find((p) => p.seat === 0)
      ? getCanonicalPlayerKey(players.find((p) => p.seat === 0)!)
      : 'seat_0';
    const originalHostId =
      typeof room.originalHostId === 'string' && room.originalHostId.trim()
        ? room.originalHostId.trim()
        : seat0Key;
    const hostId =
      typeof room.hostId === 'string' && room.hostId.trim()
        ? room.hostId.trim()
        : originalHostId;
    this.activeHostId = hostId;

    this.callbacks.onRoomState?.({
      code,
      hostName: room.hostName || 'Player 1',
      guestName: room.guestName || '',
      originalHostId,
      hostId,
      players,
      presence,
      readyMap,
      selectedLobbyGame: this.normalizeLobbyGame(room.selectedLobbyGame),
      poolAimVotes,
      sessionScores,
      scoredMatchIds,
      status: room.status,
      activeGame:
        room.activeGame === 'parcheesi'
          ? 'parcheesi'
          : room.activeGame === 'monopoly'
            ? 'monopoly'
            : room.activeGame === 'mirage'
              ? 'mirage'
              : room.activeGame === 'pool'
                ? 'pool'
                  : room.activeGame === 'hez2'
                    ? 'hez2'
                    : room.activeGame === 'impostor'
                      ? 'impostor'
                      : room.activeGame === 'onebody'
                        ? 'onebody'
                        : room.activeGame === 'kitchen'
                          ? 'kitchen'
                          : null,
      matchId: typeof room.matchId === 'string' && room.matchId.trim() ? room.matchId : null,
      startedAt: typeof room.startedAt === 'number' && Number.isFinite(room.startedAt) ? room.startedAt : null,
      matchEnded: Boolean(room.matchEnded),
      diceCount: room.diceCount === 1 ? 1 : 2,
      gameMode: this.normalizeGameMode(room.gameMode),
      gameState: room.gameState ?? null,
      monopolyState: room.monopolyState ?? null,
      mirageState: room.mirageState ?? null,
      poolState: room.poolState ?? null,
      hez2State: room.hez2State ?? null,
      impostorState: room.impostorState ?? null,
      onebodyState: room.onebodyState ?? null,
      kitchenState: room.kitchenState?.mapId
        ? { mapId: getKitchenMap(room.kitchenState.mapId).id }
        : null,
      selectedStake: normalizeStakeTier(room.selectedStake, 0),
      activeStake: parseActiveMatchStake(room.activeStake),
      latestReaction: parseLatestReaction(room.latestReaction),
      scores: room.scores ?? {},
      hostHasAudio: Boolean(room.hostHasAudio),
      guestHasAudio: Boolean(room.guestHasAudio),
      hostMicMuted: Boolean(room.hostMicMuted),
      guestMicMuted: Boolean(room.guestMicMuted),
    });
  }

  private async executeRoomTransaction<T>(
    code: string,
    updater: (current: FirestoreRoomDoc | null) => RoomTransactionDecision<T>,
  ): Promise<T> {
    if (this.adapter.runRoomTransaction) {
      return this.adapter.runRoomTransaction(code, updater);
    }
    const current = await this.adapter.getRoom(code);
    const decision = updater(current);
    if (decision.abort) {
      return decision.result;
    }
    await this.adapter.updateRoom(code, decision.patch);
    return decision.result;
  }

  private clearIceRestartTimer(): void {
    if (this.iceRestartTimer !== null) {
      clearTimeout(this.iceRestartTimer);
      this.iceRestartTimer = null;
    }
  }

  private clearRoomResubscribeTimer(): void {
    if (this.roomResubscribeTimer !== null) {
      clearTimeout(this.roomResubscribeTimer);
      this.roomResubscribeTimer = null;
    }
  }

  /**
   * Arms the launch guard BEFORE optimistic UI transitions so concurrent presence/audio snapshots
   * carrying `activeGame: null` can never kick the Host back to the Salon while the atomic launch commits.
   */
  public armPendingLaunch(
    game: Exclude<ActiveGame, null>,
    matchId: string | null = null,
    durationMs = 8000,
  ): void {
    this.pendingLaunchGame = game;
    this.pendingLaunchMatchId = matchId;
    this.pendingLaunchUntilMs = Date.now() + Math.max(1500, durationMs);
  }

  public clearPendingLaunchGuard(): void {
    this.pendingLaunchGame = null;
    this.pendingLaunchMatchId = null;
    this.pendingLaunchUntilMs = 0;
  }

  private closePeerConnection(): void {
    this.clearIceRestartTimer();
    this.hasRemoteDescription = false;
    this.pendingRemoteCandidates = [];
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
  }

  private unsubscribeAll(): void {
    this.clearRoomResubscribeTimer();
    for (const unsub of [this.unsubRoom, this.unsubChat, this.unsubMessages, this.unsubCandidates]) {
      if (unsub) {
        try {
          unsub();
        } catch {
          // Ignore
        }
      }
    }
    this.unsubRoom = null;
    this.unsubChat = null;
    this.unsubMessages = null;
    this.unsubCandidates = null;
  }

  /**
   * Host creates `rooms/{code}` in Room Menu (`activeGame: null`, `status: 'waiting'`)
   * and enters the Room Menu IMMEDIATELY so they see the code, mic, chat, dice selector, and Parcheesi card.
   */
  public async createHostRoom(
    code: string,
    hostName: string,
    audioStream: MediaStream | null,
    micMuted = false,
    diceCount: ParchisiDiceCount = 2,
    attempt = 0,
    diceSkin: DiceSkin = 'simple',
    initialCoins = INITIAL_WALLET_COINS,
    selectedStake: StakeTier = 0,
    playerId?: string,
  ): Promise<string | null> {
    this.destroy({ closeRemoteDoc: false });
    const gen = this.sessionGen;
    const cleanCode = normalizeRoomCode(code) || generateRoomCode();
    const cleanHostName = sanitizePlayerName(hostName, 'Player 1');

    this.role = 'host';
    this.seatIndex = 0;
    this.diceSkin = diceSkin;
    this.activeRoomCode = cleanCode;
    this.localName = cleanHostName;
    this.localStream = audioStream;
    this.localMicMuted = micMuted;
    this.hasEnteredRoom = false;
    this.guestJoinedNotified = false;
    this.webrtcGen = 0;
    this.appliedOfferGen = -1;
    this.appliedAnswerGen = -1;
    this.lastKnownGuestHasAudio = false;

    this.callbacks.onStatusChange('creating', `Room ${cleanCode}...`);

    try {
      const existing = await this.adapter.getRoom(cleanCode);
      if (gen !== this.sessionGen) return null;

      if (existing && attempt < 3) {
        const freshCode = generateRoomCode();
        this.callbacks.onRoomCodeChange?.(freshCode);
        return this.createHostRoom(
          freshCode,
          cleanHostName,
          audioStream,
          micMuted,
          diceCount,
          attempt + 1,
          diceSkin,
          initialCoins,
          selectedStake,
          playerId,
        );
      }

      const hasAudio = Boolean(audioStream && audioStream.getAudioTracks().length > 0);
      const safeCoins = sanitizeCoinBalance(initialCoins, INITIAL_WALLET_COINS);
      const safeStake = normalizeStakeTier(selectedStake, 0);
      const nowMs = Date.now();
      const presenceKey = this.sanitizePresenceKey(playerId);
      this.localPlayerId = presenceKey;
      this.activeHostId = presenceKey;
      const hostSlot: RoomPlayerSlot = {
        seat: 0,
        name: cleanHostName,
        color: ROOM_SEAT_COLOR_ORDER[0],
        hasAudio,
        micMuted,
        diceSkin,
        chefGender: this.chefGender,
        coins: safeCoins,
        isHost: true,
        isOriginalHost: true,
        isReady: false,
        points: 0,
        ...(playerId && playerId.trim() ? { playerId: presenceKey } : {}),
        lastSeen: nowMs,
      };

      const roomDoc: FirestoreRoomDoc = {
        hostName: cleanHostName,
        guestName: '',
        originalHostId: presenceKey,
        hostId: presenceKey,
        players: { '0': hostSlot },
        presence: { [presenceKey]: nowMs },
        readyMap: {},
        selectedLobbyGame: 'hez2',
        poolAimVotes: {},
        sessionScores: { [presenceKey]: 0 },
        scoredMatchIds: [],
        status: 'waiting',
        activeGame: null,
        matchId: null,
        startedAt: null,
        matchEnded: false,
        scores: {},
        diceCount: diceCount === 1 ? 1 : 2,
        gameMode: '1v1',
        gameState: null,
        monopolyState: null,
        mirageState: null,
        poolState: null,
        hez2State: null,
        impostorState: null,
        onebodyState: null,
        kitchenState: null,
        selectedStake: safeStake,
        activeStake: null,
        offer: null,
        answer: null,
        webrtcGen: 0,
        hostHasAudio: hasAudio,
        guestHasAudio: false,
        hostMicMuted: micMuted,
        guestMicMuted: false,
        createdAt: this.adapter.serverNow(),
        updatedAt: this.adapter.serverNow(),
      };

      await this.adapter.createRoom(cleanCode, roomDoc);
      if (gen !== this.sessionGen) return null;

      this.callbacks.onRoomCodeChange?.(cleanCode);
      this.emitRoomSummary(cleanCode, roomDoc);
      this.enterRoomSession(cleanCode, gen, 'waiting');
      this.attachRoomListener(cleanCode, gen);
      return cleanCode;
    } catch (err) {
      if (gen !== this.sessionGen) return null;
      this.destroy({ closeRemoteDoc: false });
      this.callbacks.onStatusChange('error', formatUserFriendlyFirestoreError(err));
      return null;
    }
  }

  /**
   * Guest atomically claims the first available seat (1, 2, or 3) via `runTransaction`
   * so concurrent joins NEVER overwrite each other or mutate `activeGame` / room settings.
   */
  public async joinGuestRoom(
    code: string,
    guestName: string,
    audioStream: MediaStream | null,
    micMuted = false,
    diceSkin: DiceSkin = 'simple',
    seatNameResolver?: (seat: RoomSeatIndex) => string,
    initialCoins = INITIAL_WALLET_COINS,
    playerId?: string,
  ): Promise<boolean> {
    this.destroy({ closeRemoteDoc: false });
    const gen = this.sessionGen;
    const cleanCode = normalizeRoomCode(code);

    if (cleanCode.length !== 4) {
      this.callbacks.onStatusChange('error', ERR_ROOM_NOT_FOUND);
      return false;
    }

    this.role = 'guest';
    this.diceSkin = diceSkin;
    this.activeRoomCode = cleanCode;
    this.localStream = audioStream;
    this.localMicMuted = micMuted;
    this.hasEnteredRoom = false;
    this.webrtcGen = 0;
    this.appliedOfferGen = -1;
    this.appliedAnswerGen = -1;

    this.callbacks.onStatusChange('connecting', `Room ${cleanCode}...`);

    try {
      const hasAudio = Boolean(audioStream && audioStream.getAudioTracks().length > 0);
      const nowMs = Date.now();
      const safeCoins = sanitizeCoinBalance(initialCoins, INITIAL_WALLET_COINS);

      type JoinOutcome =
        | { ok: false; reason: 'NOT_FOUND' | 'ROOM_FULL' }
        | {
            ok: true;
            seat: RoomSeatIndex;
            name: string;
            updatedRoom: FirestoreRoomDoc;
          };

      const outcome = await this.executeRoomTransaction<JoinOutcome>(cleanCode, (room) => {
        if (!room || room.status === 'closed') {
          return { abort: true, result: { ok: false, reason: 'NOT_FOUND' } };
        }

        const existingSlots = this.normalizePlayersFromDoc(room);
        const cleanPid =
          playerId && playerId.trim()
            ? playerId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48)
            : '';

        // Reclaim existing seat if the same playerId is rejoining
        const existingOwnSlot = cleanPid
          ? existingSlots.find((s) => s.seat !== 0 && s.playerId === cleanPid)
          : undefined;
        const occupiedSeats = new Set<RoomSeatIndex>(existingSlots.map((s) => s.seat));
        const freeSeat =
          existingOwnSlot?.seat ??
          ([1, 2, 3] as RoomSeatIndex[]).find((s) => !occupiedSeats.has(s));

        if (freeSeat === undefined) {
          return { abort: true, result: { ok: false, reason: 'ROOM_FULL' } };
        }

        const resolvedName = sanitizePlayerName(
          guestName.trim() ||
            (seatNameResolver ? seatNameResolver(freeSeat) : `Player ${freeSeat + 1}`),
          `Player ${freeSeat + 1}`,
        );

        const nextStatus: FirestoreRoomDoc['status'] =
          room.activeGame === 'parcheesi' ||
          room.activeGame === 'monopoly' ||
          room.activeGame === 'mirage' ||
          room.activeGame === 'pool' ||
          room.activeGame === 'hez2' ||
          room.activeGame === 'impostor' ||
          room.activeGame === 'onebody' ||
          room.activeGame === 'kitchen'
            ? 'playing'
            : 'connected';

        const presenceKey = cleanPid || `seat_${freeSeat}`;
        const existingScores = this.normalizeSessionScoresMap(room.sessionScores);
        const existingReady = this.normalizeBooleanMap(room.readyMap);
        const preservedPoints = existingScores[presenceKey] ?? existingScores[`seat_${freeSeat}`] ?? 0;
        const newSlot: RoomPlayerSlot = {
          seat: freeSeat,
          name: resolvedName,
          color: ROOM_SEAT_COLOR_ORDER[freeSeat],
          hasAudio,
          micMuted,
          diceSkin,
          chefGender: this.chefGender,
          coins: safeCoins,
          isHost: false,
          isOriginalHost: false,
          isReady: false,
          points: preservedPoints,
          ...(cleanPid ? { playerId: cleanPid } : {}),
          lastSeen: nowMs,
        };

        const nextPlayersMap: Record<string, RoomPlayerSlot> = {};
        for (const slot of existingSlots) {
          nextPlayersMap[String(slot.seat)] = slot;
        }
        nextPlayersMap[String(freeSeat)] = newSlot;

        const nextPresence: Record<string, number> = {
          ...this.normalizePresenceMap(room.presence),
          [presenceKey]: nowMs,
        };
        const nextSessionScores: Record<string, number> = {
          ...existingScores,
          [presenceKey]: preservedPoints,
        };
        const nextReadyMap: Record<string, boolean> = {
          ...existingReady,
          [presenceKey]: false,
        };

        const patch: Record<string, unknown> = {
          players: nextPlayersMap,
          presence: nextPresence,
          sessionScores: nextSessionScores,
          readyMap: nextReadyMap,
          status: nextStatus,
          updatedAt: this.adapter.serverNow(),
        };
        if (freeSeat === 1 || !room.guestName) {
          patch.guestName = resolvedName;
          patch.guestHasAudio = hasAudio;
          patch.guestMicMuted = micMuted;
        }

        const updatedRoom: FirestoreRoomDoc = {
          ...room,
          players: nextPlayersMap,
          presence: nextPresence,
          sessionScores: nextSessionScores,
          readyMap: nextReadyMap,
          guestName: freeSeat === 1 || !room.guestName ? resolvedName : room.guestName,
          status: nextStatus,
          guestHasAudio: freeSeat === 1 ? hasAudio : room.guestHasAudio,
          guestMicMuted: freeSeat === 1 ? micMuted : room.guestMicMuted,
        };

        return {
          patch,
          result: { ok: true, seat: freeSeat, name: resolvedName, updatedRoom },
        };
      });

      if (gen !== this.sessionGen) return false;

      if (!outcome.ok) {
        this.destroy({ closeRemoteDoc: false });
        this.callbacks.onStatusChange(
          'error',
          outcome.reason === 'ROOM_FULL' ? 'ROOM_FULL' : ERR_ROOM_NOT_FOUND,
        );
        return false;
      }

      this.seatIndex = outcome.seat;
      this.localName = outcome.name;
      this.localPlayerId = this.sanitizePresenceKey(playerId);

      this.callbacks.onRoomCodeChange?.(cleanCode);
      this.emitRoomSummary(cleanCode, outcome.updatedRoom);
      this.enterRoomSession(cleanCode, gen, 'connected');
      this.attachRoomListener(cleanCode, gen);
      return true;
    } catch (err) {
      if (gen !== this.sessionGen) return false;
      this.destroy({ closeRemoteDoc: false });
      this.callbacks.onStatusChange('error', formatUserFriendlyFirestoreError(err));
      return false;
    }
  }

  /**
   * Auto-reconnect helper used after page refresh or brief mobile hiccup (`sessionStorage` / `localStorage`).
   * Uses `runTransaction` so rejoining never overwrites other players or active match state.
   * Returns `'restored'` on success, `'closed'` ONLY when the room is confirmed missing/closed,
   * and `'transient_error'` when offline or facing a temporary network hiccup (so caller preserves session).
   */
  public async resumeSessionWithStatus(
    code: string,
    role: RoomRole,
    playerName: string,
    audioStream: MediaStream | null,
    micMuted = false,
    seatIndex?: RoomSeatIndex,
    diceSkin: DiceSkin = 'simple',
    initialCoins = INITIAL_WALLET_COINS,
    playerId?: string,
  ): Promise<'restored' | 'closed' | 'transient_error'> {
    this.destroy({ closeRemoteDoc: false });
    const gen = this.sessionGen;
    const cleanCode = normalizeRoomCode(code);
    if (cleanCode.length !== 4) return 'closed';

    const assignedSeat: RoomSeatIndex = seatIndex ?? (role === 'host' ? 0 : 1);
    const cleanName = sanitizePlayerName(playerName, `Player ${assignedSeat + 1}`);
    this.role = role;
    this.seatIndex = assignedSeat;
    this.diceSkin = diceSkin;
    this.activeRoomCode = cleanCode;
    this.localName = cleanName;
    this.localStream = audioStream;
    this.localMicMuted = micMuted;
    this.hasEnteredRoom = false;
    this.webrtcGen = 0;
    this.appliedOfferGen = -1;
    this.appliedAnswerGen = -1;

    try {
      const hasAudio = Boolean(audioStream && audioStream.getAudioTracks().length > 0);
      const nowMs = Date.now();
      const safeCoins = sanitizeCoinBalance(initialCoins, INITIAL_WALLET_COINS);
      const cleanPid =
        playerId && playerId.trim()
          ? playerId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48)
          : '';
      const presenceKey = cleanPid || `seat_${assignedSeat}`;
      this.localPlayerId = presenceKey;

      type ResumeOutcome =
        | { ok: false; reason: 'closed' }
        | { ok: true; restoredRoom: FirestoreRoomDoc; hadMultiplePlayers: boolean };

      const outcome = await this.executeRoomTransaction<ResumeOutcome>(cleanCode, (room) => {
        if (!room || room.status === 'closed') {
          return { abort: true, result: { ok: false, reason: 'closed' } };
        }

        const existingSlots = this.normalizePlayersFromDoc(room);
        const nextPlayersMap: Record<string, RoomPlayerSlot> = {};
        for (const slot of existingSlots) {
          nextPlayersMap[String(slot.seat)] = slot;
        }
        const existingOwnSlot = nextPlayersMap[String(assignedSeat)];
        nextPlayersMap[String(assignedSeat)] = {
          ...(existingOwnSlot ?? {}),
          seat: assignedSeat,
          name: cleanName,
          color: ROOM_SEAT_COLOR_ORDER[assignedSeat],
          hasAudio,
          micMuted,
          diceSkin,
          chefGender: existingOwnSlot?.chefGender ?? this.chefGender,
          coins: safeCoins,
          isHost: existingOwnSlot?.isHost ?? assignedSeat === 0,
          isOriginalHost: existingOwnSlot?.isOriginalHost ?? assignedSeat === 0,
          isReady: existingOwnSlot?.isReady ?? false,
          ...(typeof existingOwnSlot?.points === 'number'
            ? { points: existingOwnSlot.points }
            : {}),
          ...(cleanPid ? { playerId: cleanPid } : existingOwnSlot?.playerId ? { playerId: existingOwnSlot.playerId } : {}),
          lastSeen: nowMs,
        };

        const nextPresence: Record<string, number> = {
          ...this.normalizePresenceMap(room.presence),
          [presenceKey]: nowMs,
        };

        const nextGuestStatus: FirestoreRoomDoc['status'] =
          room.activeGame === 'parcheesi' ||
          room.activeGame === 'monopoly' ||
          room.activeGame === 'mirage' ||
          room.activeGame === 'pool' ||
          room.activeGame === 'hez2' ||
          room.activeGame === 'impostor' ||
          room.activeGame === 'onebody' ||
          room.activeGame === 'kitchen'
            ? 'playing'
            : 'connected';

        const patch: Record<string, unknown> =
          role === 'host'
            ? {
                players: nextPlayersMap,
                presence: nextPresence,
                hostHasAudio: hasAudio,
                hostMicMuted: micMuted,
                updatedAt: this.adapter.serverNow(),
              }
            : {
                players: nextPlayersMap,
                presence: nextPresence,
                ...(assignedSeat === 1 || !room.guestName
                  ? {
                      guestName: cleanName,
                      guestHasAudio: hasAudio,
                      guestMicMuted: micMuted,
                    }
                  : {}),
                status: nextGuestStatus,
                updatedAt: this.adapter.serverNow(),
              };

        const restoredRoom: FirestoreRoomDoc = {
          ...room,
          players: nextPlayersMap,
          presence: nextPresence,
          ...(role === 'host'
            ? { hostHasAudio: hasAudio, hostMicMuted: micMuted }
            : {
                guestName: assignedSeat === 1 || !room.guestName ? cleanName : room.guestName,
                status: nextGuestStatus,
                guestHasAudio: assignedSeat === 1 ? hasAudio : room.guestHasAudio,
                guestMicMuted: assignedSeat === 1 ? micMuted : room.guestMicMuted,
              }),
        };

        return {
          patch,
          result: {
            ok: true,
            restoredRoom,
            hadMultiplePlayers: existingSlots.length >= 2 || Boolean(restoredRoom.guestName),
          },
        };
      });

      if (gen !== this.sessionGen) return 'transient_error';
      if (!outcome.ok) {
        this.destroy({ closeRemoteDoc: false });
        return 'closed';
      }

      const { restoredRoom, hadMultiplePlayers } = outcome;
      this.webrtcGen = typeof restoredRoom.webrtcGen === 'number' ? restoredRoom.webrtcGen : 0;
      this.guestJoinedNotified = hadMultiplePlayers;
      this.lastKnownGuestHasAudio = Boolean(restoredRoom.guestHasAudio);

      this.callbacks.onRoomCodeChange?.(cleanCode);
      this.emitRoomSummary(cleanCode, restoredRoom);
      this.enterRoomSession(
        cleanCode,
        gen,
        role === 'host' && !hadMultiplePlayers ? 'waiting' : 'connected',
      );
      this.attachRoomListener(cleanCode, gen);
      return 'restored';
    } catch {
      if (gen !== this.sessionGen) return 'transient_error';
      this.destroy({ closeRemoteDoc: false });
      return 'transient_error';
    }
  }

  public async resumeSession(
    code: string,
    role: RoomRole,
    playerName: string,
    audioStream: MediaStream | null,
    micMuted = false,
    seatIndex?: RoomSeatIndex,
    diceSkin: DiceSkin = 'simple',
    initialCoins = INITIAL_WALLET_COINS,
    playerId?: string,
  ): Promise<boolean> {
    const status = await this.resumeSessionWithStatus(
      code,
      role,
      playerName,
      audioStream,
      micMuted,
      seatIndex,
      diceSkin,
      initialCoins,
      playerId,
    );
    return status === 'restored';
  }

  private enterRoomSession(
    code: string,
    gen: number,
    initialStatus: 'waiting' | 'connected',
  ): void {
    if (gen !== this.sessionGen || this.hasEnteredRoom) return;
    this.hasEnteredRoom = true;
    this.roomResubscribeAttempt = 0;
    this.seenChatIds.clear();
    this.seenMessageIds.clear();
    this.seenCandidateIds.clear();
    this.initialChatHydrated = false;
    this.initialMessagesHydrated = false;

    this.attachChatListener(code, gen);
    this.attachMessagesListener(code, gen);

    this.callbacks.onStatusChange(initialStatus);
  }

  /**
   * Pulls the latest room snapshot immediately on `online` or `visibilitychange` -> `visible`
   * so mobile/PC clients never stay out of sync after brief offline blips or tab switches.
   */
  public async syncLatestRoomSnapshot(): Promise<boolean> {
    if (!this.hasEnteredRoom || !this.activeRoomCode) return false;
    const code = this.activeRoomCode;
    const gen = this.sessionGen;
    try {
      const latest = await this.adapter.getRoom(code);
      if (gen !== this.sessionGen || !latest) return false;
      if (latest.status === 'closed') {
        if (this.hasEnteredRoom) {
          this.hasEnteredRoom = false;
          this.closePeerConnection();
          this.remoteStream = null;
          this.callbacks.onRemoteStream(null);
          this.callbacks.onStatusChange('disconnected', 'Ton/ta partenaire a quitté le salon.');
        }
        return true;
      }
      // Respect in-flight Host launch guard on manual pull as well
      if (
        this.pendingLaunchGame &&
        Date.now() < this.pendingLaunchUntilMs &&
        latest.activeGame === null
      ) {
        return true;
      }
      this.emitRoomSummary(code, latest);
      return true;
    } catch {
      // Never eject player on transient fetch failure
      return false;
    }
  }

  private attachRoomListener(code: string, gen: number): void {
    this.clearRoomResubscribeTimer();
    if (this.unsubRoom) {
      try {
        this.unsubRoom();
      } catch {
        // Ignore
      }
      this.unsubRoom = null;
    }

    this.unsubRoom = this.adapter.subscribeRoom(
      code,
      (room, meta) => {
        if (gen !== this.sessionGen) return;
        this.roomResubscribeAttempt = 0;
        // Ignore latency-compensated local writes and transient null snapshots -> zero accidental disconnects
        if (meta?.hasPendingWrites) return;
        if (!room) return;

        // ONLY exit room when `status === 'closed'` is explicitly confirmed by Firestore
        if (room.status === 'closed') {
          if (this.hasEnteredRoom) {
            this.hasEnteredRoom = false;
            this.clearPendingLaunchGuard();
            this.closePeerConnection();
            this.remoteStream = null;
            this.callbacks.onRemoteStream(null);
            this.callbacks.onStatusChange('disconnected', 'Ton/ta partenaire a quitté le salon.');
          }
          return;
        }

        // Guard against stale pre-launch snapshots arriving while Host's atomic Start Game transaction is settling!
        // Note: `returnToRoomMenu()` explicitly clears `pendingLaunchGame`, so intentional returns are always immediate.
        if (this.pendingLaunchGame) {
          const now = Date.now();
          if (now >= this.pendingLaunchUntilMs) {
            this.clearPendingLaunchGuard();
          } else {
            const confirmedLaunch =
              room.activeGame === this.pendingLaunchGame &&
              (!this.pendingLaunchMatchId || room.matchId === this.pendingLaunchMatchId);
            if (
              !confirmedLaunch &&
              (room.activeGame === null ||
                (this.pendingLaunchMatchId && room.matchId !== this.pendingLaunchMatchId))
            ) {
              return;
            }
          }
        }

        this.emitRoomSummary(code, room);

        if (this.role === 'host') {
          const hasGuest =
            Boolean(room.guestName) && (room.status === 'connected' || room.status === 'playing');
          if (hasGuest && !this.guestJoinedNotified) {
            this.guestJoinedNotified = true;
            this.lastKnownGuestHasAudio = Boolean(room.guestHasAudio);
            this.callbacks.onStatusChange('connected');
            return;
          }

          if (this.guestJoinedNotified) {
            this.lastKnownGuestHasAudio = Boolean(room.guestHasAudio);
          }
        }
      },
      (err) => {
        if (gen !== this.sessionGen) return;
        // Once inside an active room, NEVER eject players back to Home on transient listener errors;
        // instead re-attach the listener gracefully with exponential backoff.
        if (this.hasEnteredRoom) {
          console.warn('[TitritGames Firestore] Transient room listener error (auto-recovering):', err);
          if (this.roomResubscribeTimer === null) {
            const backoffMs = Math.min(8000, 1500 * Math.pow(2, this.roomResubscribeAttempt));
            this.roomResubscribeAttempt = Math.min(4, this.roomResubscribeAttempt + 1);
            this.roomResubscribeTimer = setTimeout(() => {
              this.roomResubscribeTimer = null;
              if (gen === this.sessionGen && this.hasEnteredRoom && this.activeRoomCode === code) {
                this.attachRoomListener(code, gen);
                void this.syncLatestRoomSnapshot();
              }
            }, backoffMs);
          }
          return;
        }
        this.callbacks.onStatusChange('error', formatUserFriendlyFirestoreError(err));
      },
    );
  }

  private attachChatListener(code: string, gen: number): void {
    this.unsubChat = this.adapter.subscribeChat(
      code,
      (id, chatDoc) => {
        if (gen !== this.sessionGen) return;
        if (this.seenChatIds.has(id)) return;
        this.seenChatIds.add(id);

        const msg: RoomChatMessage = {
          id,
          sender: chatDoc.sender === 'guest' ? 'guest' : 'host',
          senderSeat:
            typeof chatDoc.senderSeat === 'number' && chatDoc.senderSeat >= 0 && chatDoc.senderSeat <= 3
              ? (chatDoc.senderSeat as RoomSeatIndex)
              : chatDoc.sender === 'guest'
                ? 1
                : 0,
          senderName: chatDoc.senderName || (chatDoc.sender === 'guest' ? 'Player 2' : 'Player 1'),
          text: String(chatDoc.text ?? ''),
          kind: chatDoc.kind === 'reaction' ? 'reaction' : 'text',
          createdAtMs: timestampToMs(chatDoc.createdAt),
        };
        const isFromRemote =
          typeof chatDoc.senderSeat === 'number'
            ? chatDoc.senderSeat !== this.seatIndex
            : msg.sender !== this.role;
        this.callbacks.onChatMessage?.(msg, isFromRemote, !this.initialChatHydrated);
      },
      (err) => {
        if (gen !== this.sessionGen) return;
        console.warn('[Parcheesi Firestore] Chat listener error:', err);
      },
    );
    setTimeout(() => {
      if (gen === this.sessionGen) {
        this.initialChatHydrated = true;
      }
    }, 650);
  }

  private attachMessagesListener(code: string, gen: number): void {
    const joinedAtMs = Date.now() - 15_000;
    this.unsubMessages = this.adapter.subscribeMessages(
      code,
      (id, msgDoc) => {
        if (gen !== this.sessionGen) return;
        if (this.seenMessageIds.has(id)) return;
        this.seenMessageIds.add(id);

        const isSelf =
          typeof msgDoc.senderSeat === 'number'
            ? msgDoc.senderSeat === this.seatIndex
            : msgDoc.sender === this.role;
        if (isSelf) return;

        if (!this.initialMessagesHydrated) {
          const ms = timestampToMs(msgDoc.createdAt);
          if (ms < joinedAtMs) {
            if (msgDoc.payload?.type !== 'PARCHISI_STATE') {
              return;
            }
          }
        }

        const payload = msgDoc.payload;
        if (payload && typeof payload === 'object' && 'type' in payload) {
          if (payload.type === 'ICE_RESTART_REQ') {
            this.callbacks.onVoiceRenegotiateRequested?.(payload.pairKey);
            return;
          }
          this.callbacks.onMessage(payload);
        }
      },
      (err) => {
        if (gen !== this.sessionGen) return;
        console.warn('[Parcheesi Firestore] Messages listener error:', err);
      },
    );
    setTimeout(() => {
      if (gen === this.sessionGen) {
        this.initialMessagesHydrated = true;
      }
    }, 800);
  }

  private attachCandidatesListener(code: string, gen: number): void {
    this.unsubCandidates = this.adapter.subscribeCandidates(
      code,
      (id, candDoc) => {
        if (gen !== this.sessionGen) return;
        if (this.seenCandidateIds.has(id)) return;
        this.seenCandidateIds.add(id);
        if (candDoc.sender === this.role) return;
        if (candDoc.webrtcGen !== this.webrtcGen) return;

        const init: RTCIceCandidateInit = {
          candidate: candDoc.candidate.candidate,
          sdpMid: candDoc.candidate.sdpMid ?? undefined,
          sdpMLineIndex: candDoc.candidate.sdpMLineIndex ?? undefined,
          usernameFragment: candDoc.candidate.usernameFragment ?? undefined,
        };

        if (this.pc && this.hasRemoteDescription) {
          void this.pc.addIceCandidate(init).catch(() => {});
        } else {
          this.pendingRemoteCandidates.push(init);
        }
      },
      (err) => {
        if (gen !== this.sessionGen) return;
        console.warn('[Parcheesi Firestore] Candidates listener error:', err);
      },
    );
  }

  private createConfiguredPeerConnection(
    code: string,
    gen: number,
    negotiationGen: number,
  ): RTCPeerConnection | null {
    if (typeof RTCPeerConnection === 'undefined') {
      return null;
    }

    const pc = this.peerConnectionFactory({
      iceServers: buildIceServers(),
      iceCandidatePoolSize: 6,
    });

    pc.onicecandidate = (event) => {
      if (gen !== this.sessionGen || this.pc !== pc || !event.candidate) return;
      const serialized = sanitizeIceCandidate(
        typeof event.candidate.toJSON === 'function' ? event.candidate.toJSON() : event.candidate,
      );
      void this.adapter
        .addCandidate(code, {
          sender: this.role,
          webrtcGen: negotiationGen,
          candidate: serialized,
          createdAt: this.adapter.serverNow(),
        })
        .catch(() => {});
    };

    pc.ontrack = (event) => {
      if (gen !== this.sessionGen || this.pc !== pc) return;
      // Strictly audio-only: ignore any non-audio track
      if (event.track && event.track.kind !== 'audio') return;
      const incomingStream = event.streams?.[0] ?? null;
      if (incomingStream) {
        this.remoteStream = incomingStream;
        this.callbacks.onRemoteStream(incomingStream);
      } else if (event.track) {
        if (!this.remoteStream && typeof MediaStream !== 'undefined') {
          this.remoteStream = new MediaStream();
        }
        if (this.remoteStream) {
          this.remoteStream.addTrack(event.track);
          this.callbacks.onRemoteStream(this.remoteStream);
        }
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (gen !== this.sessionGen || this.pc !== pc) return;
      const state = pc.iceConnectionState;
      if (state === 'connected' || state === 'completed') {
        this.clearIceRestartTimer();
        return;
      }
      if (state === 'failed') {
        this.clearIceRestartTimer();
        this.triggerIceRestart(code, gen);
      } else if (state === 'disconnected') {
        if (this.iceRestartTimer === null) {
          this.iceRestartTimer = setTimeout(() => {
            this.iceRestartTimer = null;
            if (gen !== this.sessionGen || this.pc !== pc) return;
            if (pc.iceConnectionState === 'disconnected' || pc.iceConnectionState === 'failed') {
              this.triggerIceRestart(code, gen);
            }
          }, ICE_DISCONNECT_RESTART_MS);
        }
      }
    };

    return pc;
  }

  /**
   * Audio-only track synchronization. Never attaches video tracks or video transceivers.
   */
  private syncAudioTrackOntoPeerConnection(pc: RTCPeerConnection, isOfferer: boolean): void {
    const stream = this.localStream;
    const audioTrack = stream?.getAudioTracks()[0] ?? null;

    if (typeof pc.getTransceivers === 'function' && pc.getTransceivers().length > 0) {
      const audioTr = pc
        .getTransceivers()
        .find((t) => t.receiver?.track?.kind === 'audio' || t.sender?.track?.kind === 'audio');
      if (audioTr) {
        if (audioTrack) {
          audioTr.direction = 'sendrecv';
          void audioTr.sender.replaceTrack(audioTrack).catch(() => {});
        } else {
          audioTr.direction = 'recvonly';
        }
        return;
      }
    }

    if (audioTrack && stream) {
      pc.addTrack(audioTrack, stream);
    } else if (isOfferer && typeof pc.addTransceiver === 'function') {
      pc.addTransceiver('audio', { direction: 'recvonly' });
    }
  }

  private async flushPendingCandidates(pc: RTCPeerConnection, gen: number): Promise<void> {
    const queued = this.pendingRemoteCandidates;
    this.pendingRemoteCandidates = [];
    for (const cand of queued) {
      if (gen !== this.sessionGen || this.pc !== pc) return;
      try {
        await pc.addIceCandidate(cand);
      } catch {
        // Ignore stale candidate
      }
    }
  }

  private async startHostWebRtcOffer(
    code: string,
    gen: number,
    iceRestart: boolean,
  ): Promise<void> {
    if (gen !== this.sessionGen || this.role !== 'host' || !this.hasEnteredRoom) return;
    if (typeof RTCPeerConnection === 'undefined') return;

    const nextGen = this.webrtcGen + 1;
    this.webrtcGen = nextGen;
    this.hasRemoteDescription = false;
    this.pendingRemoteCandidates = [];

    if (!this.pc || !iceRestart) {
      this.closePeerConnection();
      const pc = this.createConfiguredPeerConnection(code, gen, nextGen);
      if (!pc) return;
      this.pc = pc;
      this.syncAudioTrackOntoPeerConnection(pc, true);
    } else {
      this.syncAudioTrackOntoPeerConnection(this.pc, true);
    }

    const pc = this.pc;
    if (!pc) return;

    try {
      if (iceRestart && typeof pc.restartIce === 'function') {
        pc.restartIce();
      }
      const offer = await pc.createOffer(iceRestart ? { iceRestart: true } : undefined);
      if (gen !== this.sessionGen || this.pc !== pc) return;
      await pc.setLocalDescription(offer);
      if (gen !== this.sessionGen || this.pc !== pc || !offer.sdp) return;

      await this.adapter.updateRoom(code, {
        offer: { type: 'offer', sdp: offer.sdp.slice(0, 20000) },
        answer: null,
        webrtcGen: nextGen,
        hostHasAudio: Boolean(this.localStream && this.localStream.getAudioTracks().length > 0),
        hostMicMuted: this.localMicMuted,
        updatedAt: this.adapter.serverNow(),
      });
    } catch (err) {
      console.warn('[Parcheesi WebRTC][Host] Audio offer failed (non-blocking):', err);
    }
  }

  private async handleHostIncomingAnswer(answer: SdpPayload, gen: number): Promise<void> {
    if (gen !== this.sessionGen || !this.pc) return;
    const pc = this.pc;
    try {
      await pc.setRemoteDescription({ type: 'answer', sdp: answer.sdp });
      if (gen !== this.sessionGen || this.pc !== pc) return;
      this.hasRemoteDescription = true;
      await this.flushPendingCandidates(pc, gen);
    } catch (err) {
      console.warn('[Parcheesi WebRTC][Host] Failed to apply audio answer:', err);
    }
  }

  private async handleGuestIncomingOffer(
    code: string,
    offer: SdpPayload,
    offerGen: number,
    gen: number,
  ): Promise<void> {
    if (gen !== this.sessionGen || this.role !== 'guest' || !this.hasEnteredRoom) return;
    if (typeof RTCPeerConnection === 'undefined') return;

    this.appliedOfferGen = offerGen;
    this.webrtcGen = offerGen;
    this.hasRemoteDescription = false;
    this.pendingRemoteCandidates = [];

    this.closePeerConnection();
    const pc = this.createConfiguredPeerConnection(code, gen, offerGen);
    if (!pc) return;
    this.pc = pc;

    try {
      await pc.setRemoteDescription({ type: 'offer', sdp: offer.sdp });
      if (gen !== this.sessionGen || this.pc !== pc) return;
      this.hasRemoteDescription = true;

      this.syncAudioTrackOntoPeerConnection(pc, false);

      const answer = await pc.createAnswer();
      if (gen !== this.sessionGen || this.pc !== pc) return;
      await pc.setLocalDescription(answer);
      if (gen !== this.sessionGen || this.pc !== pc || !answer.sdp) return;

      await this.adapter.updateRoom(code, {
        answer: { type: 'answer', sdp: answer.sdp.slice(0, 20000) },
        guestHasAudio: Boolean(this.localStream && this.localStream.getAudioTracks().length > 0),
        guestMicMuted: this.localMicMuted,
        updatedAt: this.adapter.serverNow(),
      });

      await this.flushPendingCandidates(pc, gen);
    } catch (err) {
      console.warn('[Parcheesi WebRTC][Guest] Audio answer failed (non-blocking):', err);
    }
  }

  public triggerIceRestart(code = this.activeRoomCode, gen = this.sessionGen): void {
    if (gen !== this.sessionGen || !this.hasEnteredRoom || !this.pc) return;
    if (typeof this.pc.restartIce === 'function') {
      try {
        this.pc.restartIce();
      } catch {
        // Ignore
      }
    }
    if (this.role === 'host') {
      void this.startHostWebRtcOffer(code, gen, true);
    } else if (this.role === 'guest') {
      // Signal Host to publish a fresh ICE-restart SDP offer
      this.sendEvent({ type: 'ICE_RESTART_REQ' });
    }
  }

  /**
   * Syncs local audio availability & mute state to Firestore room presence indicators.
   * Actual WebRTC track attachment & renegotiation is owned exclusively by VoiceCallManager.
   */
  public setLocalAudioStream(stream: MediaStream | null, micMuted = this.localMicMuted): void {
    this.localStream = stream;
    this.localMicMuted = micMuted;
    if (!this.hasEnteredRoom || !this.activeRoomCode) return;

    const code = this.activeRoomCode;
    const hasAudio = Boolean(stream && stream.getAudioTracks().length > 0);
    const patch: Record<string, unknown> = {
      [`players.${this.seatIndex}.hasAudio`]: hasAudio,
      [`players.${this.seatIndex}.micMuted`]: micMuted,
      updatedAt: this.adapter.serverNow(),
    };
    if (this.seatIndex === 0) {
      patch.hostHasAudio = hasAudio;
      patch.hostMicMuted = micMuted;
    } else if (this.seatIndex === 1) {
      patch.guestHasAudio = hasAudio;
      patch.guestMicMuted = micMuted;
    }

    void this.adapter.updateRoom(code, patch).catch(() => {});
  }

  /**
   * Syncs local mute indicator to Firestore so player voice badges reflect mute state live.
   */
  public syncMicMuted(muted: boolean): void {
    this.localMicMuted = muted;
    if (!this.hasEnteredRoom || !this.activeRoomCode) return;
    const patch: Record<string, unknown> = {
      [`players.${this.seatIndex}.micMuted`]: muted,
      updatedAt: this.adapter.serverNow(),
    };
    if (this.seatIndex === 0) {
      patch.hostMicMuted = muted;
    } else if (this.seatIndex === 1) {
      patch.guestMicMuted = muted;
    }
    void this.adapter.updateRoom(this.activeRoomCode, patch).catch(() => {});
  }

  /**
   * Syncs this player's selected 3D dice skin (`simple` | `girly` | `golden`) so everyone sees it live.
   */
  public syncDiceSkin(skin: DiceSkin): void {
    this.diceSkin = skin;
    if (!this.hasEnteredRoom || !this.activeRoomCode) return;
    void this.adapter
      .updateRoom(this.activeRoomCode, {
        [`players.${this.seatIndex}.diceSkin`]: skin,
        updatedAt: this.adapter.serverNow(),
      })
      .catch(() => {});
  }

  /**
   * Syncs this player's selected 3D Kitchen chef character (`boy` | `girl`) onto `players[seat].chefGender`.
   */
  public syncChefGender(gender: KitchenChefGender): void {
    this.chefGender = gender === 'girl' ? 'girl' : 'boy';
    if (!this.hasEnteredRoom || !this.activeRoomCode) return;
    void this.adapter
      .updateRoom(this.activeRoomCode, {
        [`players.${this.seatIndex}.chefGender`]: this.chefGender,
        updatedAt: this.adapter.serverNow(),
      })
      .catch(() => {});
  }

  /**
   * Syncs this player's live virtual coin balance onto `players[seat].coins` so everyone sees it live.
   */
  public syncLocalCoins(coins: number): void {
    if (!this.hasEnteredRoom || !this.activeRoomCode) return;
    const safeCoins = sanitizeCoinBalance(coins, INITIAL_WALLET_COINS);
    void this.adapter
      .updateRoom(this.activeRoomCode, {
        [`players.${this.seatIndex}.coins`]: safeCoins,
        updatedAt: this.adapter.serverNow(),
      })
      .catch(() => {});
  }

  /**
   * Isolated 15s forgiving presence heartbeat stored strictly under `presence.{playerId}`.
   * NEVER writes to `players` or `gameState`, so heartbeats can never race with match launches or joins.
   */
  public sendPresenceHeartbeat(playerId?: string, nowMs = Date.now()): void {
    if (!this.hasEnteredRoom || !this.activeRoomCode) return;
    const key = this.sanitizePresenceKey(playerId);
    void this.adapter
      .updateRoom(this.activeRoomCode, {
        [`presence.${key}`]: nowMs,
        updatedAt: this.adapter.serverNow(),
      })
      .catch(() => {});
  }

  /**
   * Host-only: syncs the selected VIP casino stake tier (`0 | 50 | 100 | 250 | 500`) in Room Menu.
   */
  public syncSelectedStake(stake: StakeTier): void {
    if (!this.hasEnteredRoom || !this.activeRoomCode || !this.isActingHost()) return;
    if (this.latestRoom?.activeGame !== null && this.latestRoom?.activeGame !== undefined) return;
    const safeStake = normalizeStakeTier(stake, 0);
    if (this.latestRoom) {
      this.latestRoom = { ...this.latestRoom, selectedStake: safeStake };
    }
    void this.adapter
      .updateRoom(this.activeRoomCode, {
        selectedStake: safeStake,
        updatedAt: this.adapter.serverNow(),
      })
      .catch(() => {});
  }

  /**
   * Host-only: syncs the active match stake & payout settlement onto `rooms/{code}.activeStake`.
   */
  public async syncActiveStake(stake: ActiveMatchStake | null): Promise<void> {
    if (!this.hasEnteredRoom || !this.activeRoomCode || !this.isActingHost()) return;
    const cleanStake = stake ? stripUndefinedDeep(stake) : null;
    if (this.latestRoom) {
      this.latestRoom = { ...this.latestRoom, activeStake: cleanStake };
    }
    await this.adapter.updateRoom(this.activeRoomCode, {
      activeStake: cleanStake,
      updatedAt: this.adapter.serverNow(),
    });
  }

  /**
   * Any seated player: toggles their own readiness flag inside `rooms/{code}.readyMap`.
   */
  public async togglePlayerReady(playerId: string, ready: boolean): Promise<boolean> {
    if (!this.hasEnteredRoom || !this.activeRoomCode) return false;
    const key = this.sanitizePresenceKey(playerId);
    const nextVal = Boolean(ready);
    if (this.latestRoom) {
      this.latestRoom = {
        ...this.latestRoom,
        readyMap: {
          ...this.normalizeBooleanMap(this.latestRoom.readyMap),
          [key]: nextVal,
        },
      };
    }
    await this.adapter.updateRoom(this.activeRoomCode, {
      [`readyMap.${key}`]: nextVal,
      updatedAt: this.adapter.serverNow(),
    });
    return true;
  }

  /**
   * Acting host: updates the selected lobby game AND automatically resets `readyMap = {}`
   * so all players must re-confirm Ready when the host switches games.
   */
  public async syncSelectedLobbyGame(game: Exclude<ActiveGame, null>): Promise<void> {
    if (!this.hasEnteredRoom || !this.activeRoomCode || !this.isActingHost()) return;
    if (this.latestRoom?.activeGame !== null && this.latestRoom?.activeGame !== undefined) return;
    const safeGame = this.normalizeLobbyGame(game);
    if (this.latestRoom) {
      this.latestRoom = {
        ...this.latestRoom,
        selectedLobbyGame: safeGame,
        readyMap: {},
      };
    }
    await this.adapter.updateRoom(this.activeRoomCode, {
      selectedLobbyGame: safeGame,
      readyMap: {},
      updatedAt: this.adapter.serverNow(),
    });
  }

  /**
   * Any seated player: toggles their mutual-agreement vote for the 8-Ball Pool Precision Aim Guide
   * inside `rooms/{code}.poolAimVotes`.
   */
  public async togglePoolAimVote(playerId: string, vote: boolean): Promise<boolean> {
    if (!this.hasEnteredRoom || !this.activeRoomCode) return false;
    const key = this.sanitizePresenceKey(playerId);
    const nextVal = Boolean(vote);
    if (this.latestRoom) {
      this.latestRoom = {
        ...this.latestRoom,
        poolAimVotes: {
          ...this.normalizeBooleanMap(this.latestRoom.poolAimVotes),
          [key]: nextVal,
        },
      };
    }
    await this.adapter.updateRoom(this.activeRoomCode, {
      [`poolAimVotes.${key}`]: nextVal,
      updatedAt: this.adapter.serverNow(),
    });
    return true;
  }

  /**
   * Dynamic Admin Failover: promotes the lowest-seat online player to acting `hostId` via
   * atomic `runTransaction` when the current acting host has been offline > 12s.
   * NEVER modifies immutable `originalHostId` or disrupts an active match.
   */
  public async tryPromoteActingHost(
    candidatePlayerId: string,
    nowMs = Date.now(),
  ): Promise<boolean> {
    if (!this.hasEnteredRoom || !this.activeRoomCode) return false;
    const cleanCandidate = this.sanitizePresenceKey(candidatePlayerId);
    return this.executeRoomTransaction<boolean>(this.activeRoomCode, (current) => {
      if (!current || current.status === 'closed') {
        return { abort: true, result: false };
      }
      const players = this.normalizePlayersFromDoc(current);
      const presence = this.normalizePresenceMap(current.presence);
      const seat0 = players.find((p) => p.seat === 0);
      const origHost =
        typeof current.originalHostId === 'string' && current.originalHostId.trim()
          ? current.originalHostId.trim()
          : seat0
            ? getCanonicalPlayerKey(seat0)
            : 'seat_0';
      const activeHost =
        typeof current.hostId === 'string' && current.hostId.trim()
          ? current.hostId.trim()
          : origHost;
      if (activeHost === cleanCandidate) {
        return { abort: true, result: false };
      }
      const activeHostSlot = players.find((p) => getCanonicalPlayerKey(p) === activeHost);
      if (activeHostSlot && isPlayerOnline(activeHostSlot, presence, nowMs)) {
        return { abort: true, result: false };
      }
      const onlineHumans = players
        .filter((p) => !p.isAi && isPlayerOnline(p, presence, nowMs))
        .sort((a, b) => a.seat - b.seat);
      if (onlineHumans.length === 0 || getCanonicalPlayerKey(onlineHumans[0]) !== cleanCandidate) {
        return { abort: true, result: false };
      }
      return {
        patch: {
          hostId: cleanCandidate,
          updatedAt: this.adapter.serverNow(),
        },
        result: true,
      };
    });
  }

  /**
   * Automatic Admin Restoration: when the original creator (`originalHostId`) comes back online,
   * restores `hostId = originalHostId` atomically WITHOUT interrupting any active match.
   */
  public async tryRestoreOriginalHost(originalHostId: string): Promise<boolean> {
    if (!this.hasEnteredRoom || !this.activeRoomCode) return false;
    const cleanOrig = this.sanitizePresenceKey(originalHostId);
    return this.executeRoomTransaction<boolean>(this.activeRoomCode, (current) => {
      if (!current || current.status === 'closed') {
        return { abort: true, result: false };
      }
      const storedOrig =
        typeof current.originalHostId === 'string' && current.originalHostId.trim()
          ? current.originalHostId.trim()
          : '';
      if (!storedOrig || storedOrig !== cleanOrig) {
        return { abort: true, result: false };
      }
      if (current.hostId === cleanOrig) {
        return { abort: true, result: false };
      }
      return {
        patch: {
          hostId: cleanOrig,
          updatedAt: this.adapter.serverNow(),
        },
        result: true,
      };
    });
  }

  /**
   * Single-writer atomic match-end score transaction executed ONLY by the acting host.
   * Guarded by `scoredMatchIds` so duplicate callbacks can NEVER double-award points.
   */
  public async awardMatchSessionPoints(
    matchId: string,
    deltasByPlayerId: Record<string, number>,
  ): Promise<boolean> {
    if (!this.hasEnteredRoom || !this.activeRoomCode || !this.isActingHost()) return false;
    const cleanMatchId = matchId.trim();
    if (!cleanMatchId) return false;

    return this.executeRoomTransaction<boolean>(this.activeRoomCode, (current) => {
      if (!current || current.status === 'closed') {
        return { abort: true, result: false };
      }
      const existingScores = this.normalizeSessionScoresMap(current.sessionScores);
      const existingIds = Array.isArray(current.scoredMatchIds)
        ? current.scoredMatchIds.filter((id): id is string => typeof id === 'string')
        : [];
      const outcome = applyAtomicSessionScoreAward({
        sessionScores: existingScores,
        scoredMatchIds: existingIds,
        matchId: cleanMatchId,
        deltasByPlayerId,
      });
      if (!outcome.applied) {
        return { abort: true, result: false };
      }
      return {
        patch: {
          sessionScores: outcome.sessionScores,
          scoredMatchIds: outcome.scoredMatchIds,
          updatedAt: this.adapter.serverNow(),
        },
        result: true,
      };
    });
  }

  /**
   * Acting host: resets cumulative session points for all seated players to 0.
   */
  public async resetSessionScores(): Promise<void> {
    if (!this.hasEnteredRoom || !this.activeRoomCode || !this.isActingHost()) return;
    await this.executeRoomTransaction<boolean>(this.activeRoomCode, (current) => {
      if (!current || current.status === 'closed') {
        return { abort: true, result: false };
      }
      const players = this.normalizePlayersFromDoc(current);
      const zeroed: Record<string, number> = {};
      for (const slot of players) {
        zeroed[getCanonicalPlayerKey(slot)] = 0;
      }
      return {
        patch: {
          sessionScores: zeroed,
          scoredMatchIds: [],
          updatedAt: this.adapter.serverNow(),
        },
        result: true,
      };
    });
  }

  /**
   * Internal helper: executes ONE atomic Firestore transaction to transition a room from
   * Lobby -> Playing with `{ status: 'playing', activeGame, matchId, startedAt, matchEnded: false, <game>State, activeStake, updatedAt }`.
   * Protects against concurrent heartbeat/join writes, retry contention, and stale pre-launch server snapshots.
   */
  private async atomicLaunchMatch(
    game: Exclude<ActiveGame, null>,
    matchId: string,
    patchFields: Record<string, unknown>,
    startedAtOverride?: number | null,
  ): Promise<boolean> {
    if (!this.hasEnteredRoom || !this.activeRoomCode || !this.isActingHost()) return false;
    const code = this.activeRoomCode;
    const startedAt =
      typeof startedAtOverride === 'number' && Number.isFinite(startedAtOverride) && startedAtOverride > 0
        ? Math.trunc(startedAtOverride)
        : Date.now();
    this.armPendingLaunch(game, matchId, 8000);

    const fullPatch: Record<string, unknown> = {
      status: 'playing',
      activeGame: game,
      matchId,
      startedAt,
      matchEnded: false,
      ...patchFields,
      updatedAt: this.adapter.serverNow(),
    };

    const committed = await this.executeRoomTransaction<boolean>(code, (current) => {
      if (!current || current.status === 'closed') {
        return { abort: true, result: false };
      }
      // Idempotent retry protection: if an earlier attempt already committed this exact match, succeed!
      if (
        current.status === 'playing' &&
        current.activeGame === game &&
        current.matchId === matchId
      ) {
        return { abort: true, result: true };
      }
      return {
        patch: fullPatch,
        result: true,
      };
    });
    if (!committed) {
      this.clearPendingLaunchGuard();
      return false;
    }
    if (this.latestRoom) {
      this.latestRoom = {
        ...this.latestRoom,
        status: 'playing',
        activeGame: game,
        matchId,
        startedAt,
        matchEnded: false,
        ...(patchFields as Partial<FirestoreRoomDoc>),
      };
    }
    return true;
  }

  /**
   * Host-only: atomically launches Parcheesi for all seated players in a single transaction.
   */
  public async startParcheesi(
    diceCount: ParchisiDiceCount,
    gameMode: ParchisiMode = '1v1',
    initialGameState: ParchisiState | null = null,
    initialStake: ActiveMatchStake | null = null,
  ): Promise<boolean> {
    if (!this.hasEnteredRoom || !this.activeRoomCode || !this.isActingHost()) return false;
    const safeDice: ParchisiDiceCount = diceCount === 1 ? 1 : 2;
    const safeMode: ParchisiMode = this.normalizeGameMode(gameMode);
    const cleanState = initialGameState ? stripUndefinedDeep(initialGameState) : null;
    const cleanStake = initialStake ? stripUndefinedDeep(initialStake) : null;
    const matchId = cleanState?.matchId || `parcheesi-${Date.now()}`;
    return this.atomicLaunchMatch('parcheesi', matchId, {
      diceCount: safeDice,
      gameMode: safeMode,
      gameState: cleanState,
      activeStake: cleanStake,
    });
  }

  /**
   * Host-only: persists authoritative Parcheesi `gameState` (and optional `scores`) onto `rooms/{code}`
   * via non-destructive `updateDoc()`. Never mutates locked `diceCount` or `gameMode`.
   */
  public async updateGameState(
    state: ParchisiState,
    scores?: Record<string, number>,
  ): Promise<void> {
    if (!this.hasEnteredRoom || !this.activeRoomCode || !this.isActingHost()) return;
    const cleanState = stripUndefinedDeep(state);
    const patch: Record<string, unknown> = {
      gameState: cleanState,
      matchId: cleanState.matchId,
      matchEnded: cleanState.phase === 'GAME_OVER',
      updatedAt: this.adapter.serverNow(),
    };
    if (scores) {
      patch.scores = scores;
    }
    await this.adapter.updateRoom(this.activeRoomCode, patch);
  }

  /**
   * Host-only: atomically launches Monopoly for all seated players in a single transaction.
   */
  public async startMonopoly(
    initialMonopolyState: MonopolyState,
    initialStake: ActiveMatchStake | null = null,
  ): Promise<boolean> {
    if (!this.hasEnteredRoom || !this.activeRoomCode || !this.isActingHost()) return false;
    const cleanState = stripUndefinedDeep(initialMonopolyState);
    const cleanStake = initialStake ? stripUndefinedDeep(initialStake) : null;
    const matchId = cleanState.matchId || `monopoly-${Date.now()}`;
    return this.atomicLaunchMatch('monopoly', matchId, {
      monopolyState: cleanState,
      activeStake: cleanStake,
    });
  }

  /**
   * Host-only: persists authoritative Monopoly `monopolyState` (and optional `scores`) onto `rooms/{code}`.
   */
  public async updateMonopolyState(
    state: MonopolyState,
    scores?: Record<string, number>,
  ): Promise<void> {
    if (!this.hasEnteredRoom || !this.activeRoomCode || !this.isActingHost()) return;
    const cleanState = stripUndefinedDeep(state);
    const patch: Record<string, unknown> = {
      monopolyState: cleanState,
      matchId: cleanState.matchId,
      matchEnded: cleanState.phase === 'GAME_OVER',
      updatedAt: this.adapter.serverNow(),
    };
    if (scores) {
      patch.scores = scores;
    }
    await this.adapter.updateRoom(this.activeRoomCode, patch);
  }

  /**
   * Host-only: atomically launches MIRAGE for all seated players in a single transaction.
   */
  public async startMirage(
    initialMirageState: MirageState,
    initialStake: ActiveMatchStake | null = null,
  ): Promise<boolean> {
    if (!this.hasEnteredRoom || !this.activeRoomCode || !this.isActingHost()) return false;
    const cleanState = stripUndefinedDeep(initialMirageState);
    const cleanStake = initialStake ? stripUndefinedDeep(initialStake) : null;
    const matchId = cleanState.matchId || `mirage-${Date.now()}`;
    return this.atomicLaunchMatch('mirage', matchId, {
      mirageState: cleanState,
      activeStake: cleanStake,
    });
  }

  /**
   * Host-only: persists authoritative KEDBA : Mirage `mirageState` (and optional `scores`) onto `rooms/{code}`.
   */
  public async updateMirageState(
    state: MirageState,
    scores?: Record<string, number>,
  ): Promise<void> {
    if (!this.hasEnteredRoom || !this.activeRoomCode || !this.isActingHost()) return;
    const cleanState = stripUndefinedDeep(state);
    const patch: Record<string, unknown> = {
      mirageState: cleanState,
      matchId: cleanState.matchId,
      matchEnded: cleanState.phase === 'game_over',
      updatedAt: this.adapter.serverNow(),
    };
    if (scores) {
      patch.scores = scores;
    }
    await this.adapter.updateRoom(this.activeRoomCode, patch);
  }

  /**
   * Atomic turnVersion-guarded transaction for KEDBA : Mirage state updates.
   * Prevents concurrent clicks, KEDBA! accusations, or 25s AFK timeouts from double-deducting Royal Seals.
   */
  public async transactMirageState(
    expectedMatchId: string,
    expectedTurnVersion: number,
    computeNext: (current: MirageState) => MirageState | null,
    scores?: Record<string, number>,
  ): Promise<MirageState | null> {
    if (!this.hasEnteredRoom || !this.activeRoomCode || !this.isActingHost()) return null;
    if (this.adapter.runRoomTransaction) {
      return this.adapter.runRoomTransaction<MirageState | null>(this.activeRoomCode, (current) => {
        if (!current || current.status === 'closed' || current.activeGame !== 'mirage') {
          return { abort: true, result: null };
        }
        const existingMirage = current.mirageState;
        if (!existingMirage) {
          return { abort: true, result: null };
        }
        if (
          existingMirage.matchId !== expectedMatchId ||
          existingMirage.turnVersion !== expectedTurnVersion
        ) {
          return { abort: true, result: existingMirage };
        }
        const next = computeNext(existingMirage);
        if (!next || next === existingMirage) {
          return { abort: true, result: existingMirage };
        }
        const cleanState = stripUndefinedDeep(next);
        const patch: Record<string, unknown> = {
          mirageState: cleanState,
          matchId: cleanState.matchId,
          matchEnded: cleanState.phase === 'game_over',
          updatedAt: this.adapter.serverNow(),
        };
        if (scores) {
          patch.scores = scores;
        }
        return {
          abort: false,
          patch,
          result: cleanState,
        };
      });
    }

    const current = await this.adapter.getRoom(this.activeRoomCode);
    if (!current || current.status === 'closed' || current.activeGame !== 'mirage') {
      return null;
    }
    const existingMirage = current.mirageState;
    if (!existingMirage) return null;
    if (
      existingMirage.matchId !== expectedMatchId ||
      existingMirage.turnVersion !== expectedTurnVersion
    ) {
      return existingMirage;
    }
    const next = computeNext(existingMirage);
    if (!next || next === existingMirage) {
      return existingMirage;
    }
    const cleanState = stripUndefinedDeep(next);
    const patch: Record<string, unknown> = {
      mirageState: cleanState,
      matchId: cleanState.matchId,
      matchEnded: cleanState.phase === 'game_over',
      updatedAt: this.adapter.serverNow(),
    };
    if (scores) {
      patch.scores = scores;
    }
    await this.adapter.updateRoom(this.activeRoomCode, patch);
    return cleanState;
  }

  /**
   * Host-only: atomically launches CHKOUN ? : L'Intrus for all seated players in a single transaction.
   */
  public async startImpostor(
    initialImpostorState: ImpostorState,
    initialStake: ActiveMatchStake | null = null,
  ): Promise<boolean> {
    if (!this.hasEnteredRoom || !this.activeRoomCode || !this.isActingHost()) return false;
    const cleanState = stripUndefinedDeep(initialImpostorState);
    const cleanStake = initialStake ? stripUndefinedDeep(initialStake) : null;
    const matchId = cleanState.matchId || `impostor-${Date.now()}`;
    return this.atomicLaunchMatch('impostor', matchId, {
      impostorState: cleanState,
      activeStake: cleanStake,
    });
  }

  /**
   * Host-only: atomically launches La Galère / Agent 404 for all seated players in a single transaction
   * and initializes the isolated `rooms/{code}/liveSync/onebodyAgent` spawn document BEFORE flipping room status.
   */
  public async startOneBody(
    initialOneBodyState?: OneBodyMultiplayerState | null,
    initialAgentDoc?: OneBodyAgentLiveDoc | null,
    activeStake?: ActiveMatchStake | null,
  ): Promise<boolean> {
    if (!this.hasEnteredRoom || !this.activeRoomCode || !this.isActingHost()) return false;
    const code = this.activeRoomCode;
    const cleanState = initialOneBodyState ? stripUndefinedDeep(initialOneBodyState) : null;
    const cleanStake = activeStake ? stripUndefinedDeep(activeStake) : null;
    const matchId = cleanState?.matchId || `onebody-${Date.now()}`;
    this.armPendingLaunch('onebody', matchId, 8000);
    if (initialAgentDoc && code) {
      await writeOneBodyAgentLive(code, initialAgentDoc).catch((err) => {
        console.warn('[TitritGames Firestore] Pre-launch onebodyAgent write failed (non-blocking):', err);
      });
    }
    return this.atomicLaunchMatch(
      'onebody',
      matchId,
      {
        ...(cleanState ? { onebodyState: cleanState } : {}),
        activeStake: cleanStake,
      },
      cleanState?.startedAt ?? null,
    );
  }

  /**
   * Any seated room member (Eyes Cough, Hands Mini-Game solves, Host alerts/swaps/victory):
   * writes granular dot-notation fields directly into `rooms/{code}.onebodyState.*`
   * without touching player slots, voice signaling, or unrelated game keys.
   */
  public async patchOneBodyState(
    fields: Record<string, unknown>,
    matchEnded?: boolean,
  ): Promise<void> {
    if (!this.hasEnteredRoom || !this.activeRoomCode) return;
    const dotPatch: Record<string, unknown> = {
      'onebodyState.updatedAt': Date.now(),
      updatedAt: this.adapter.serverNow(),
    };
    for (const [key, value] of Object.entries(fields)) {
      if (value === undefined) continue;
      dotPatch[`onebodyState.${key}`] = stripUndefinedDeep(value);
    }
    if (typeof matchEnded === 'boolean') {
      dotPatch.matchEnded = matchEnded;
    }
    await this.adapter.updateRoom(this.activeRoomCode, dotPatch);
  }

  /**
   * Host-only: atomically starts a fresh La Galère / Agent 404 rematch for all players
   * and resets `rooms/{code}/liveSync/onebodyAgent` back to spawn.
   */
  public async rematchOneBody(
    nextState: OneBodyMultiplayerState,
    initialAgentDoc: OneBodyAgentLiveDoc,
    activeStake?: ActiveMatchStake | null,
  ): Promise<void> {
    if (!this.hasEnteredRoom || !this.activeRoomCode || !this.isActingHost()) return;
    const cleanState = stripUndefinedDeep(nextState);
    const cleanStake = activeStake ? stripUndefinedDeep(activeStake) : null;
    await this.adapter.updateRoom(this.activeRoomCode, {
      onebodyState: cleanState,
      activeStake: cleanStake,
      matchId: cleanState.matchId,
      startedAt: cleanState.startedAt,
      matchEnded: false,
      updatedAt: this.adapter.serverNow(),
    });
    void writeOneBodyAgentLive(this.activeRoomCode, initialAgentDoc).catch(() => {});
  }

  /**
   * Host-only: atomically launches La Cuisine en Feu / Tagine Chaos (`'kitchen'`) for 1-4 seated players.
   * Pre-writes fresh `kitchenWorld` (`matchPhase: 'ready'`, `shiftTimeLeftSec: 180`, `score: 0`) and `kitchenChef_*`
   * docs into isolated `rooms/{code}/liveSync/` BEFORE setting `room.status = 'playing'` when 2+ players are seated,
   * so non-host clients never see a stale previous shift doc on mount.
   */
  public async startKitchen(
    matchId: string,
    initialWorldDoc?: KitchenWorldSyncDoc | null,
    initialChefDocs?: readonly KitchenChefLiveDoc[] | null,
    activeStake?: ActiveMatchStake | null,
    mapId: KitchenMapId = 'riad_kitchen',
    startedAtOverride?: number | null,
  ): Promise<boolean> {
    if (!this.hasEnteredRoom || !this.activeRoomCode || !this.isActingHost()) return false;
    const code = this.activeRoomCode;
    const safeMapId = getKitchenMap(mapId).id;
    const syncedStartedAt =
      typeof startedAtOverride === 'number' && Number.isFinite(startedAtOverride) && startedAtOverride > 0
        ? Math.trunc(startedAtOverride)
        : initialWorldDoc?.startedAt ?? null;
    this.armPendingLaunch('kitchen', matchId, 8000);

    if (initialWorldDoc && code) {
      const results = await Promise.allSettled([
        writeKitchenWorldLive(code, initialWorldDoc),
        ...(initialChefDocs ?? []).map((chefDoc) => writeKitchenChefLive(code, chefDoc)),
      ]);
      for (const r of results) {
        if (r.status === 'rejected') {
          console.warn('[TitritGames Firestore] Pre-launch kitchen liveSync write warning:', r.reason);
        }
      }
    }

    return this.atomicLaunchMatch(
      'kitchen',
      matchId,
      {
        kitchenState: { mapId: safeMapId },
        activeStake: activeStake ? stripUndefinedDeep(activeStake) : null,
      },
      syncedStartedAt,
    );
  }

  /**
   * Host-only: atomically triggers a synchronized Co-op Rematch for `'kitchen'` without interrupting WebRTC voice.
   * Updates `rooms/{code}` with the new `matchId`/`startedAt`/`kitchenState`/`activeStake` and resets isolated `liveSync` docs.
   */
  public async rematchKitchen(
    matchId: string,
    startedAt: number,
    nextWorldDoc?: KitchenWorldSyncDoc | null,
    nextChefDocs?: readonly KitchenChefLiveDoc[] | null,
    nextStake?: ActiveMatchStake | null,
    mapId: KitchenMapId = 'riad_kitchen',
  ): Promise<void> {
    if (!this.hasEnteredRoom || !this.activeRoomCode || !this.isActingHost()) return;
    const code = this.activeRoomCode;
    const safeMapId = getKitchenMap(mapId).id;
    if (nextWorldDoc) {
      await Promise.allSettled([
        writeKitchenWorldLive(code, nextWorldDoc),
        ...(nextChefDocs ?? []).map((chefDoc) => writeKitchenChefLive(code, chefDoc)),
      ]);
    }
    const cleanStake = nextStake ? stripUndefinedDeep(nextStake) : null;
    const nextKitchenState = { mapId: safeMapId };
    if (this.latestRoom) {
      this.latestRoom = {
        ...this.latestRoom,
        matchId,
        startedAt,
        matchEnded: false,
        kitchenState: nextKitchenState,
        activeStake: cleanStake,
      };
    }
    await this.adapter.updateRoom(code, {
      matchId,
      startedAt,
      matchEnded: false,
      kitchenState: nextKitchenState,
      activeStake: cleanStake,
      updatedAt: this.adapter.serverNow(),
    });
  }

  /**
   * Host-only: marks the active kitchen shift ended and syncs the settled VIP coin stake in a single updateDoc call.
   */
  public async finishKitchenShift(settledStake?: ActiveMatchStake | null): Promise<void> {
    if (!this.hasEnteredRoom || !this.activeRoomCode || !this.isActingHost()) return;
    const cleanStake = settledStake ? stripUndefinedDeep(settledStake) : null;
    if (this.latestRoom) {
      this.latestRoom = {
        ...this.latestRoom,
        matchEnded: true,
        ...(cleanStake ? { activeStake: cleanStake } : {}),
      };
    }
    await this.adapter.updateRoom(this.activeRoomCode, {
      matchEnded: true,
      ...(cleanStake ? { activeStake: cleanStake } : {}),
      updatedAt: this.adapter.serverNow(),
    });
  }

  /**
   * Host-only: persists authoritative CHKOUN ? `impostorState` (and optional `scores`) onto `rooms/{code}`.
   */
  public async updateImpostorState(
    state: ImpostorState,
    scores?: Record<string, number>,
  ): Promise<void> {
    if (!this.hasEnteredRoom || !this.activeRoomCode || !this.isActingHost()) return;
    const cleanState = stripUndefinedDeep(state);
    const patch: Record<string, unknown> = {
      impostorState: cleanState,
      matchId: cleanState.matchId,
      matchEnded: cleanState.phase === 'game_over',
      updatedAt: this.adapter.serverNow(),
    };
    if (scores) {
      patch.scores = scores;
    }
    await this.adapter.updateRoom(this.activeRoomCode, patch);
  }

  /**
   * Atomic turnVersion-guarded transaction for CHKOUN ? : L'Intrus state updates.
   * Prevents concurrent votes, clue submissions, or phase deadlines from colliding.
   */
  public async transactImpostorState(
    expectedMatchId: string,
    expectedTurnVersion: number,
    computeNext: (current: ImpostorState) => ImpostorState | null,
    scores?: Record<string, number>,
  ): Promise<ImpostorState | null> {
    if (!this.hasEnteredRoom || !this.activeRoomCode || !this.isActingHost()) return null;
    if (this.adapter.runRoomTransaction) {
      return this.adapter.runRoomTransaction<ImpostorState | null>(
        this.activeRoomCode,
        (current) => {
          if (!current || current.status === 'closed' || current.activeGame !== 'impostor') {
            return { abort: true, result: null };
          }
          const existing = current.impostorState;
          if (!existing) {
            return { abort: true, result: null };
          }
          if (
            existing.matchId !== expectedMatchId ||
            existing.turnVersion !== expectedTurnVersion
          ) {
            return { abort: true, result: existing };
          }
          const next = computeNext(existing);
          if (!next || next === existing) {
            return { abort: true, result: existing };
          }
          const cleanState = stripUndefinedDeep(next);
          const patch: Record<string, unknown> = {
            impostorState: cleanState,
            matchId: cleanState.matchId,
            matchEnded: cleanState.phase === 'game_over',
            updatedAt: this.adapter.serverNow(),
          };
          if (scores) {
            patch.scores = scores;
          }
          return {
            abort: false,
            patch,
            result: cleanState,
          };
        },
      );
    }

    const current = await this.adapter.getRoom(this.activeRoomCode);
    if (!current || current.status === 'closed' || current.activeGame !== 'impostor') {
      return null;
    }
    const existing = current.impostorState;
    if (!existing) return null;
    if (existing.matchId !== expectedMatchId || existing.turnVersion !== expectedTurnVersion) {
      return existing;
    }
    const next = computeNext(existing);
    if (!next || next === existing) {
      return existing;
    }
    const cleanState = stripUndefinedDeep(next);
    const patch: Record<string, unknown> = {
      impostorState: cleanState,
      matchId: cleanState.matchId,
      matchEnded: cleanState.phase === 'game_over',
      updatedAt: this.adapter.serverNow(),
    };
    if (scores) {
      patch.scores = scores;
    }
    await this.adapter.updateRoom(this.activeRoomCode, patch);
    return cleanState;
  }

  /**
   * Host-only: atomically launches 8-Ball Pool for all seated players in a single transaction.
   */
  public async startPool(
    initialPoolState: PoolState,
    initialStake: ActiveMatchStake | null = null,
  ): Promise<boolean> {
    if (!this.hasEnteredRoom || !this.activeRoomCode || !this.isActingHost()) return false;
    const cleanState = stripUndefinedDeep(initialPoolState);
    const cleanStake = initialStake ? stripUndefinedDeep(initialStake) : null;
    const matchId = cleanState.matchId || `pool-${Date.now()}`;
    return this.atomicLaunchMatch('pool', matchId, {
      poolState: cleanState,
      activeStake: cleanStake,
    });
  }

  /**
   * Active-shooter / Host authoritative commit: persists monotonic 8-Ball Pool `poolState`
   * (and optional `scores`) onto `rooms/{code}` using a transaction guard when available so
   * stale snapshots can never overwrite a newer shot or turn transition.
   */
  public async updatePoolState(
    state: PoolState,
    scores?: Record<string, number>,
  ): Promise<void> {
    if (!this.hasEnteredRoom || !this.activeRoomCode) return;
    const cleanState = stripUndefinedDeep(state);
    const buildPatch = (): Record<string, unknown> => {
      const patch: Record<string, unknown> = {
        poolState: cleanState,
        matchId: cleanState.matchId,
        matchEnded: cleanState.phase === 'GAME_OVER',
        updatedAt: this.adapter.serverNow(),
      };
      if (scores) {
        patch.scores = scores;
      }
      return patch;
    };

    if (this.adapter.runRoomTransaction) {
      await this.adapter.runRoomTransaction<boolean>(this.activeRoomCode, (current) => {
        if (!current || current.status === 'closed' || current.activeGame !== 'pool') {
          return { abort: true, result: false };
        }
        const existing = current.poolState;
        if (existing && existing.matchId === cleanState.matchId) {
          if (cleanState.stateVersion < existing.stateVersion) {
            return { abort: true, result: false };
          }
          if (
            cleanState.stateVersion === existing.stateVersion &&
            cleanState.shotCount < existing.shotCount
          ) {
            return { abort: true, result: false };
          }
        }
        return {
          abort: false,
          patch: buildPatch(),
          result: true,
        };
      });
      return;
    }

    await this.adapter.updateRoom(this.activeRoomCode, buildPatch());
  }

  /**
   * Host-only: atomically launches Hez 2 (Moroccan Carta) for all seated players in a single transaction.
   */
  public async startHez2(
    initialHez2State: Hez2State,
    initialStake: ActiveMatchStake | null = null,
  ): Promise<boolean> {
    if (!this.hasEnteredRoom || !this.activeRoomCode || !this.isActingHost()) return false;
    const cleanState = stripUndefinedDeep(initialHez2State);
    const cleanStake = initialStake ? stripUndefinedDeep(initialStake) : null;
    const matchId = cleanState.matchId || `hez2-${Date.now()}`;
    return this.atomicLaunchMatch('hez2', matchId, {
      hez2State: cleanState,
      activeStake: cleanStake,
    });
  }

  /**
   * Host-only: persists authoritative Hez 2 `hez2State` (and optional `scores`) onto `rooms/{code}`.
   */
  public async updateHez2State(
    state: Hez2State,
    scores?: Record<string, number>,
  ): Promise<void> {
    if (!this.hasEnteredRoom || !this.activeRoomCode || !this.isActingHost()) return;
    const cleanState = stripUndefinedDeep(state);
    const patch: Record<string, unknown> = {
      hez2State: cleanState,
      matchId: cleanState.matchId,
      matchEnded: Boolean(cleanState.isRoundOver),
      updatedAt: this.adapter.serverNow(),
    };
    if (scores) {
      patch.scores = scores;
    }
    await this.adapter.updateRoom(this.activeRoomCode, patch);
  }

  /**
   * Host-only: returns all players smoothly to the Room Menu WITHOUT closing the room or voice call.
   * Automatically resets `readyMap = {}` so all players confirm Ready before the next match.
   */
  public async returnToRoomMenu(): Promise<void> {
    if (!this.hasEnteredRoom || !this.activeRoomCode || !this.isActingHost()) return;
    this.clearPendingLaunchGuard();
    const hasGuest = Boolean(this.latestRoom?.guestName) || this.guestJoinedNotified;
    if (this.latestRoom) {
      this.latestRoom = {
        ...this.latestRoom,
        activeGame: null,
        matchId: null,
        startedAt: null,
        matchEnded: false,
        readyMap: {},
        gameState: null,
        monopolyState: null,
        mirageState: null,
        poolState: null,
        hez2State: null,
        impostorState: null,
        onebodyState: null,
        kitchenState: null,
        activeStake: null,
        status: hasGuest ? 'connected' : 'waiting',
      };
    }
    await this.adapter.updateRoom(this.activeRoomCode, {
      activeGame: null,
      matchId: null,
      startedAt: null,
      matchEnded: false,
      readyMap: {},
      gameState: null,
      monopolyState: null,
      mirageState: null,
      poolState: null,
      hez2State: null,
      impostorState: null,
      onebodyState: null,
      kitchenState: null,
      activeStake: null,
      status: hasGuest ? 'connected' : 'waiting',
      updatedAt: this.adapter.serverNow(),
    });
  }

  /**
   * Host-only: updates Parcheesi 1-Dice / 2-Dice preference ONLY while in Room Menu (`activeGame === null`).
   * Strictly ignored once a match has started (`activeGame === 'parcheesi'`).
   */
  public syncDiceCount(diceCount: ParchisiDiceCount): void {
    if (!this.hasEnteredRoom || !this.activeRoomCode || !this.isActingHost()) return;
    if (this.latestRoom?.activeGame === 'parcheesi') return;
    const safeDice: ParchisiDiceCount = diceCount === 1 ? 1 : 2;
    void this.adapter
      .updateRoom(this.activeRoomCode, {
        diceCount: safeDice,
        updatedAt: this.adapter.serverNow(),
      })
      .catch(() => {});
  }

  /**
   * Host-only: updates Parcheesi 1v1 / 4P mode preference ONLY while in Room Menu (`activeGame === null`).
   * Strictly ignored once a match has started (`activeGame === 'parcheesi'`).
   */
  public syncGameMode(gameMode: ParchisiMode): void {
    if (!this.hasEnteredRoom || !this.activeRoomCode || !this.isActingHost()) return;
    if (this.latestRoom?.activeGame === 'parcheesi') return;
    const safeMode: ParchisiMode = this.normalizeGameMode(gameMode);
    void this.adapter
      .updateRoom(this.activeRoomCode, {
        gameMode: safeMode,
        updatedAt: this.adapter.serverNow(),
      })
      .catch(() => {});
  }

  /**
   * Appends a Live Chat message or Quick Reaction into `rooms/{code}/chat`.
   */
  public async sendChatMessage(
    text: string,
    kind: 'text' | 'reaction' = 'text',
  ): Promise<void> {
    if (!this.hasEnteredRoom || !this.activeRoomCode) return;
    const trimmed = text.trim().slice(0, 280);
    if (!trimmed) return;
    await this.adapter.addChat(this.activeRoomCode, {
      sender: this.role,
      senderSeat: this.seatIndex,
      senderName: sanitizePlayerName(this.localName, `Player ${this.seatIndex + 1}`),
      text: trimmed,
      kind,
      createdAt: this.adapter.serverNow(),
    });
  }

  /**
   * Publishes a lightweight ephemeral reaction event (`throw` | `trail` | `sfx`) directly onto
   * `rooms/{code}.latestReaction` via non-destructive `updateDoc`.
   */
  public async sendRoomReaction(event: RoomReactionEvent): Promise<void> {
    if (!this.hasEnteredRoom || !this.activeRoomCode) return;
    const clean = stripUndefinedDeep(event);
    await this.adapter.updateRoom(this.activeRoomCode, {
      latestReaction: clean,
      updatedAt: this.adapter.serverNow(),
    });
  }

  /**
   * Sends a game action / taunt / ICE-restart event via `rooms/{code}/messages`.
   */
  public sendEvent(msg: PeerMessage): void {
    if (!this.hasEnteredRoom || !this.activeRoomCode) return;
    const cleanPayload = stripUndefinedDeep(msg);

    void this.adapter
      .addMessage(this.activeRoomCode, {
        sender: this.role,
        senderSeat: this.seatIndex,
        payload: cleanPayload,
        createdAt: this.adapter.serverNow(),
      })
      .catch((err) => {
        console.warn('[Parcheesi Firestore] Failed to send Parcheesi event:', err);
      });
  }

  public sendData(msg: PeerMessage): void {
    this.sendEvent(msg);
  }

  /**
   * Cleanly destroys listeners, closes audio RTCPeerConnection, and ONLY closes remote doc
   * when `closeRemoteDoc: true` (explicit confirmed Leave Room).
   */
  public destroy(options?: { closeRemoteDoc?: boolean }): void {
    const prevCode = this.activeRoomCode;
    const shouldCloseRemote = Boolean(options?.closeRemoteDoc && prevCode);

    this.sessionGen += 1;
    this.hasEnteredRoom = false;
    this.guestJoinedNotified = false;
    this.activeRoomCode = '';
    this.activeHostId = '';
    this.latestRoom = null;
    this.clearPendingLaunchGuard();
    this.seenChatIds.clear();
    this.seenMessageIds.clear();
    this.seenCandidateIds.clear();
    this.unsubscribeAll();
    this.closePeerConnection();
    this.remoteStream = null;

    if (shouldCloseRemote) {
      void this.adapter
        .updateRoom(prevCode, {
          status: 'closed',
          activeGame: null,
          matchId: null,
          startedAt: null,
          matchEnded: false,
          gameState: null,
          monopolyState: null,
          mirageState: null,
          poolState: null,
          hez2State: null,
          impostorState: null,
          onebodyState: null,
          kitchenState: null,
          activeStake: null,
          updatedAt: this.adapter.serverNow(),
        })
        .catch(() => {});
    }
  }
}

/**
 * Isolated high-frequency movement writer for La Galère / Agent 404.
 * Targets ONLY `rooms/{roomCode}/liveSync/onebodyAgent` (never touches `rooms/{roomCode}`).
 */
export async function writeOneBodyAgentLive(
  roomCode: string,
  agentDoc: OneBodyAgentLiveDoc,
): Promise<void> {
  const cleanCode = normalizeRoomCode(roomCode);
  if (!cleanCode) return;
  const ref = doc(db, 'rooms', cleanCode, 'liveSync', 'onebodyAgent');
  await setDoc(ref, stripUndefinedDeep(agentDoc), { merge: false });
}

/**
 * Isolated high-frequency movement subscriber for La Galère / Agent 404.
 * Subscribes ONLY to `rooms/{roomCode}/liveSync/onebodyAgent` and returns its unsubscribe handle.
 */
export function subscribeOneBodyAgentLive(
  roomCode: string,
  onData: (agentDoc: OneBodyAgentLiveDoc | null) => void,
): Unsubscribe {
  const cleanCode = normalizeRoomCode(roomCode);
  if (!cleanCode) {
    return () => {};
  }
  const ref = doc(db, 'rooms', cleanCode, 'liveSync', 'onebodyAgent');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data() as Partial<OneBodyAgentLiveDoc> | undefined;
      if (
        !data ||
        typeof data.matchId !== 'string' ||
        typeof data.x !== 'number' ||
        typeof data.z !== 'number' ||
        typeof data.rotY !== 'number'
      ) {
        return;
      }
      onData({
        matchId: data.matchId,
        x: data.x,
        z: data.z,
        rotY: data.rotY,
        moving: Boolean(data.moving),
        bumpDir:
          data.bumpDir === 'N' ||
          data.bumpDir === 'S' ||
          data.bumpDir === 'E' ||
          data.bumpDir === 'W'
            ? data.bumpDir
            : null,
        bumpAt: typeof data.bumpAt === 'number' ? data.bumpAt : 0,
        updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : '',
        updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : Date.now(),
      });
    },
    (err) => {
      console.warn('[OneBody LiveSync] agent listener error:', err);
    },
  );
}

