import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FirestoreRoomService,
  type FirestoreCandidateDoc,
  type FirestoreChatDoc,
  type FirestoreRoomDoc,
  type FirestoreRoomMessageDoc,
  type FirestoreTransportAdapter,
  type RoomSnapshotMeta,
  type RoomStateSummary,
} from './firestoreRoomService';
import {
  clearPersistedRoomSession,
  loadPersistedRoomSession,
  savePersistedRoomSession,
  type StorageLike,
} from '../utils/roomSessionStorage';
import type { PeerMessage, RoomChatMessage } from '../types/duoplay';
import { rollParchisiDice, startParchisiMatch } from '../game/parchisiLogic';
import { createInitialPoolState } from '../game/poolRules';
import { applyMirageAction, createInitialMirageState } from '../game/mirageEngine';
import { createInitialOneBodyState } from '../games/onebody/oneBodySync';

/**
 * Deterministic in-memory Firestore adapter for testing the complete Host/Guest lifecycle:
 * - Host creates room -> immediately enters Room Menu (`activeGame: null`)
 * - Guest joins -> immediately enters Room Menu (Parcheesi does NOT auto-start!)
 * - Host toggles 1-Dice / 2-Dice -> synced live to Guest
 * - Live Chat & Quick Reactions (`rooms/{code}/chat`) persist across screens
 * - Host clicks Start Parcheesi -> BOTH enter Parcheesi simultaneously
 * - Host clicks Back to Room Menu -> BOTH return smoothly without closing room
 * - Page refresh Auto-Reconnect (`sessionStorage` + `resumeSession`) restores active room & game
 * - Explicit Leave Room sets `status: 'closed'` and exits cleanly
 */
class InMemoryFirestoreHub {
  public rooms = new Map<string, FirestoreRoomDoc>();
  public chats = new Map<string, { id: string; doc: FirestoreChatDoc }[]>();
  public messages = new Map<string, { id: string; doc: FirestoreRoomMessageDoc }[]>();
  public candidates = new Map<string, { id: string; doc: FirestoreCandidateDoc }[]>();
  private roomSubs = new Map<string, Set<(room: FirestoreRoomDoc | null, meta?: RoomSnapshotMeta) => void>>();
  private chatSubs = new Map<string, Set<(id: string, doc: FirestoreChatDoc) => void>>();
  private msgSubs = new Map<string, Set<(id: string, doc: FirestoreRoomMessageDoc) => void>>();
  private candSubs = new Map<string, Set<(id: string, doc: FirestoreCandidateDoc) => void>>();
  private seq = 1;

  public createAdapter(): FirestoreTransportAdapter {
    return {
      getRoom: async (code) => {
        const found = this.rooms.get(code);
        return found ? structuredClone(found) : null;
      },
      createRoom: async (code, data) => {
        const cloned = structuredClone(data);
        this.rooms.set(code, cloned);
        this.emitRoom(code, cloned);
      },
      updateRoom: async (code, patch) => {
        const existing = this.rooms.get(code);
        if (!existing) throw new Error(`Room ${code} missing`);
        const next = structuredClone(existing) as unknown as Record<string, unknown>;
        for (const [k, v] of Object.entries(structuredClone(patch))) {
          if (k.includes('.')) {
            const parts = k.split('.');
            let cursor = next;
            for (let i = 0; i < parts.length - 1; i += 1) {
              const part = parts[i];
              if (!cursor[part] || typeof cursor[part] !== 'object') {
                cursor[part] = {};
              }
              cursor = cursor[part] as Record<string, unknown>;
            }
            cursor[parts[parts.length - 1]] = v;
          } else {
            next[k] = v;
          }
        }
        const typedNext = next as unknown as FirestoreRoomDoc;
        this.rooms.set(code, typedNext);
        this.emitRoom(code, typedNext);
      },
      runRoomTransaction: async (code, updater) => {
        const current = this.rooms.get(code);
        const decision = updater(current ? structuredClone(current) : null);
        if (decision.abort) {
          return decision.result;
        }
        const existing = this.rooms.get(code);
        if (!existing) throw new Error(`Room ${code} missing`);
        const next = { ...structuredClone(existing), ...structuredClone(decision.patch) } as FirestoreRoomDoc;
        this.rooms.set(code, next);
        this.emitRoom(code, next);
        return decision.result;
      },
      subscribeRoom: (code, onData) => {
        const set = this.roomSubs.get(code) ?? new Set();
        set.add(onData);
        this.roomSubs.set(code, set);
        const cur = this.rooms.get(code);
        if (cur) queueMicrotask(() => onData(structuredClone(cur), { hasPendingWrites: false }));
        return () => {
          set.delete(onData);
        };
      },
      addChat: async (code, data) => {
        const id = `chat-${this.seq++}`;
        const list = this.chats.get(code) ?? [];
        const cloned = structuredClone(data);
        list.push({ id, doc: cloned });
        this.chats.set(code, list);
        for (const cb of this.chatSubs.get(code) ?? []) {
          cb(id, structuredClone(cloned));
        }
      },
      subscribeChat: (code, onAdded) => {
        const set = this.chatSubs.get(code) ?? new Set();
        set.add(onAdded);
        this.chatSubs.set(code, set);
        for (const item of this.chats.get(code) ?? []) {
          onAdded(item.id, structuredClone(item.doc));
        }
        return () => {
          set.delete(onAdded);
        };
      },
      addMessage: async (code, data) => {
        const id = `msg-${this.seq++}`;
        const list = this.messages.get(code) ?? [];
        const cloned = structuredClone(data);
        list.push({ id, doc: cloned });
        this.messages.set(code, list);
        for (const cb of this.msgSubs.get(code) ?? []) {
          cb(id, structuredClone(cloned));
        }
      },
      subscribeMessages: (code, onAdded) => {
        const set = this.msgSubs.get(code) ?? new Set();
        set.add(onAdded);
        this.msgSubs.set(code, set);
        for (const item of this.messages.get(code) ?? []) {
          onAdded(item.id, structuredClone(item.doc));
        }
        return () => {
          set.delete(onAdded);
        };
      },
      addCandidate: async (code, data) => {
        const id = `cand-${this.seq++}`;
        const list = this.candidates.get(code) ?? [];
        const cloned = structuredClone(data);
        list.push({ id, doc: cloned });
        this.candidates.set(code, list);
        for (const cb of this.candSubs.get(code) ?? []) {
          cb(id, structuredClone(cloned));
        }
      },
      subscribeCandidates: (code, onAdded) => {
        const set = this.candSubs.get(code) ?? new Set();
        set.add(onAdded);
        this.candSubs.set(code, set);
        for (const item of this.candidates.get(code) ?? []) {
          onAdded(item.id, structuredClone(item.doc));
        }
        return () => {
          set.delete(onAdded);
        };
      },
      serverNow: () => Date.now(),
    };
  }

  public emitRoom(code: string, room: FirestoreRoomDoc | null, meta: RoomSnapshotMeta = { hasPendingWrites: false }): void {
    for (const cb of this.roomSubs.get(code) ?? []) {
      cb(room ? structuredClone(room) : null, meta);
    }
  }
}

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('Host and Guest land in Room Menu (activeGame: null); Parcheesi ONLY starts when Host clicks Play, and Return to Room Menu preserves room + chat', async () => {
  const hub = new InMemoryFirestoreHub();
  const hostStatuses: string[] = [];
  const guestStatuses: string[] = [];
  let hostSummary: RoomStateSummary | null = null;
  let guestSummary: RoomStateSummary | null = null;
  const hostChats: RoomChatMessage[] = [];
  const guestChats: RoomChatMessage[] = [];
  const guestMessages: PeerMessage[] = [];

  const host = new FirestoreRoomService(
    {
      onStatusChange: (s) => hostStatuses.push(s),
      onRoomState: (sum) => {
        hostSummary = sum;
      },
      onRemoteStream: () => {},
      onMessage: () => {},
      onChatMessage: (msg) => hostChats.push(msg),
    },
    { adapter: hub.createAdapter() },
  );

  const guest = new FirestoreRoomService(
    {
      onStatusChange: (s) => guestStatuses.push(s),
      onRoomState: (sum) => {
        guestSummary = sum;
      },
      onRemoteStream: () => {},
      onMessage: (m) => guestMessages.push(m),
      onChatMessage: (msg) => guestChats.push(msg),
    },
    { adapter: hub.createAdapter() },
  );

  // 1. Host creates room -> immediately enters Room Menu (`activeGame: null`, `status: 'waiting'`)
  const createdCode = await host.createHostRoom('A7K4', 'Alex', null, false, 2);
  assert.equal(createdCode, 'A7K4');
  assert.equal(host.isConnected(), true);
  assert.equal(hostStatuses.includes('waiting'), true);
  assert.equal(hostSummary!.activeGame, null);
  assert.equal(hostSummary!.diceCount, 2);

  // 2. Guest joins room -> lands directly in Room Menu (activeGame stays null; Parcheesi does NOT auto-start!)
  const joined = await guest.joinGuestRoom('a7k4', 'Nadia', null, false);
  assert.equal(joined, true);
  assert.equal(guest.isConnected(), true);
  assert.equal(guestSummary!.activeGame, null);
  assert.equal(guestSummary!.hostName, 'Alex');
  assert.equal(guestSummary!.guestName, 'Nadia');
  assert.equal(hostSummary!.guestName, 'Nadia');
  assert.equal(hostSummary!.activeGame, null);

  // 3. Host toggles 1-Dice in Room Menu -> synced live to Guest
  host.syncDiceCount(1);
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(guestSummary!.diceCount, 1);

  // 4. Live Chat & Quick Reactions work in Room Menu
  await host.sendChatMessage('Coucou Nadia !', 'text');
  await guest.sendChatMessage('❤️', 'reaction');
  assert.equal(hostChats.length, 2);
  assert.equal(guestChats.length, 2);
  assert.equal(guestChats[0].text, 'Coucou Nadia !');
  assert.equal(hostChats[1].kind, 'reaction');

  // 5. Host explicitly starts Parcheesi with initial authoritative gameState -> BOTH enter Parcheesi simultaneously
  const initialGs = startParchisiMatch('1v1', 1000, 1, 'match-room-test');
  await host.startParcheesi(1, '1v1', initialGs);
  assert.equal(hostSummary!.activeGame, 'parcheesi');
  assert.equal(hostSummary!.status, 'playing');
  assert.equal(guestSummary!.activeGame, 'parcheesi');
  assert.equal(guestSummary!.status, 'playing');
  assert.equal(guestSummary!.gameState?.matchId, 'match-room-test');
  assert.equal(guestSummary!.gameState?.diceCount, 1);

  // Mid-game lock: attempting to change diceCount or gameMode while activeGame === 'parcheesi' is strictly ignored!
  host.syncDiceCount(2);
  host.syncGameMode('4p');
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(hostSummary!.diceCount, 1);
  assert.equal(guestSummary!.diceCount, 1);
  assert.equal(guestSummary!.gameMode, '1v1');

  // Authoritative gameState update propagates live to Guest via room doc
  const rolledGs = rollParchisiDice(initialGs, [5], Math.random, 1100);
  await host.updateGameState(rolledGs, { red: 1 });
  assert.equal(guestSummary!.gameState?.stateVersion, 2);
  assert.deepEqual(guestSummary!.gameState?.dice, [5]);
  assert.equal(guestSummary!.scores.red, 1);

  // Parcheesi event relay works cleanly
  host.sendEvent({ type: 'PARCHISI_START', mode: '1v1', diceCount: 1 });
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(guestMessages.some((m) => m.type === 'PARCHISI_START'), true);

  // 6. Transient local pending write or null doc NEVER kicks players out
  hub.emitRoom('A7K4', null, { hasPendingWrites: false });
  hub.emitRoom('A7K4', { ...hub.rooms.get('A7K4')!, status: 'closed' }, { hasPendingWrites: true });
  assert.equal(host.isConnected(), true);
  assert.equal(guest.isConnected(), true);

  // 7. Host returns to Room Menu -> BOTH return smoothly without closing room or losing chat, AND settings unlock again!
  await host.returnToRoomMenu();
  assert.equal(hostSummary!.gameState, null);
  assert.equal(guestSummary!.gameState, null);
  host.syncDiceCount(2);
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(guestSummary!.diceCount, 2);
  assert.equal(hostSummary!.activeGame, null);
  assert.equal(hostSummary!.status, 'connected');
  assert.equal(guestSummary!.activeGame, null);
  assert.equal(guestSummary!.status, 'connected');
  assert.equal(host.isConnected(), true);
  assert.equal(guest.isConnected(), true);

  // 8. Explicit Leave Room closes room cleanly for both
  host.destroy({ closeRemoteDoc: true });
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(hub.rooms.get('A7K4')?.status, 'closed');
  assert.equal(guestStatuses.includes('disconnected'), true);
});

test('Auto-Reconnect restores exact active Parcheesi game & chat history from sessionStorage after refresh', async () => {
  const hub = new InMemoryFirestoreHub();
  const storage = createMemoryStorage();

  const host = new FirestoreRoomService(
    { onStatusChange: () => {}, onRemoteStream: () => {}, onMessage: () => {} },
    { adapter: hub.createAdapter() },
  );
  await host.createHostRoom('B9Q2', 'Alex', null, false, 2);
  await host.sendChatMessage('On joue !', 'text');

  const guest1 = new FirestoreRoomService(
    { onStatusChange: () => {}, onRemoteStream: () => {}, onMessage: () => {} },
    { adapter: hub.createAdapter() },
  );
  await guest1.joinGuestRoom('B9Q2', 'Nadia', null, false);
  savePersistedRoomSession({ roomCode: 'B9Q2', role: 'guest', playerName: 'Nadia' }, storage);

  const liveGs = rollParchisiDice(startParchisiMatch('1v1', 1000, 2, 'match-rejoin'), [5, 3], Math.random, 1200);
  await host.startParcheesi(2, '1v1', liveGs);

  // Simulate Guest browser refresh: destroy local listeners WITHOUT closing remote doc
  guest1.destroy({ closeRemoteDoc: false });
  const saved = loadPersistedRoomSession(storage);
  assert.ok(saved);
  assert.equal(saved.roomCode, 'B9Q2');
  assert.equal(saved.role, 'guest');

  let restoredSummary: RoomStateSummary | null = null;
  const restoredChats: RoomChatMessage[] = [];
  const guest2 = new FirestoreRoomService(
    {
      onStatusChange: () => {},
      onRoomState: (s) => {
        restoredSummary = s;
      },
      onRemoteStream: () => {},
      onMessage: () => {},
      onChatMessage: (m) => restoredChats.push(m),
    },
    { adapter: hub.createAdapter() },
  );

  const ok = await guest2.resumeSession(saved.roomCode, saved.role, saved.playerName, null, false);
  assert.equal(ok, true);
  assert.equal(restoredSummary!.activeGame, 'parcheesi');
  assert.equal(restoredSummary!.hostName, 'Alex');
  assert.equal(restoredSummary!.gameState?.matchId, 'match-rejoin');
  assert.equal(restoredSummary!.gameState?.stateVersion, 2);
  assert.equal(restoredChats.some((c) => c.text === 'On joue !'), true);

  // Explicit Leave clears storage
  clearPersistedRoomSession(storage);
  assert.equal(loadPersistedRoomSession(storage), null);
});

test('Anti-1s-auto-quit: atomic Pool/Mirage launch sets matchId/startedAt/matchEnded, ignores stale activeGame:null snapshots, isolates presence heartbeats, and supports syncLatestRoomSnapshot', async () => {
  const hub = new InMemoryFirestoreHub();
  const state = {
    hostSummary: null as RoomStateSummary | null,
    guestSummary: null as RoomStateSummary | null,
  };

  const host = new FirestoreRoomService(
    {
      onStatusChange: () => {},
      onRoomState: (s) => {
        state.hostSummary = s;
      },
      onRemoteStream: () => {},
      onMessage: () => {},
    },
    { adapter: hub.createAdapter() },
  );
  const guest = new FirestoreRoomService(
    {
      onStatusChange: () => {},
      onRoomState: (s) => {
        state.guestSummary = s;
      },
      onRemoteStream: () => {},
      onMessage: () => {},
    },
    { adapter: hub.createAdapter() },
  );

  await host.createHostRoom('P8K9', 'Host1', null, false, 2, 0, 'simple', 1000, 0, 'pid-host-1');
  await guest.joinGuestRoom('P8K9', 'Guest2', null, false, 'golden', undefined, 1000, 'pid-guest-2');

  // Verify isolated presence heartbeats write ONLY under presence.<playerId> without clobbering players
  host.sendPresenceHeartbeat('pid-host-1', 1_700_000_001_000);
  guest.sendPresenceHeartbeat('pid-guest-2', 1_700_000_002_000);
  await new Promise((r) => setTimeout(r, 10));
  const rawRoom = hub.rooms.get('P8K9');
  assert.equal(rawRoom?.presence?.['pid-host-1'], 1_700_000_001_000);
  assert.equal(rawRoom?.presence?.['pid-guest-2'], 1_700_000_002_000);
  assert.equal(state.hostSummary?.players.length, 2);

  // Atomic 8-Ball Pool launch (with all 31 PoolState keys)
  const poolState = createInitialPoolState(
    [
      { seat: 0, name: 'Host1' },
      { seat: 1, name: 'Guest2' },
    ],
    {
      guideEnabled: true,
      tableSkin: 'classic',
      shotClockEnabled: true,
      callPocketEnabled: false,
      playerSeats: [0, 1],
      queue: [],
    },
    1_700_000_005_000,
  );
  const poolLaunched = await host.startPool(poolState, null);
  assert.equal(poolLaunched, true);
  assert.equal(state.hostSummary?.activeGame, 'pool');
  assert.equal(state.guestSummary?.activeGame, 'pool');
  assert.equal(state.guestSummary?.status, 'playing');
  assert.equal(state.guestSummary?.matchEnded, false);
  assert.ok(state.guestSummary?.matchId);
  assert.ok(state.guestSummary?.startedAt);

  // Simulate a stale pre-launch server snapshot arriving 200ms after launch with activeGame: null
  // Host MUST NOT be kicked back to lobby!
  const staleLobbySnapshot: FirestoreRoomDoc = {
    ...structuredClone(hub.rooms.get('P8K9')!),
    status: 'connected',
    activeGame: null,
    poolState: null,
  };
  hub.emitRoom('P8K9', staleLobbySnapshot, { hasPendingWrites: false });
  assert.equal(state.hostSummary?.activeGame, 'pool');

  // Atomic KEDBA : Mirage launch & turnVersion-guarded transaction
  await host.returnToRoomMenu();
  const mirageState = createInitialMirageState(
    [
      { seat: 0, name: 'Host1', color: 'coral', isAi: false },
      { seat: 1, name: 'Guest2', color: 'sky', isAi: false },
    ],
    1_700_000_010_000,
  );
  const mirageLaunched = await host.startMirage(mirageState, null);
  assert.equal(mirageLaunched, true);
  assert.equal(state.guestSummary?.activeGame, 'mirage');
  assert.equal(state.guestSummary?.mirageState?.matchId, mirageState.matchId);
  assert.equal(state.guestSummary?.mirageState?.phase, 'pre_match');

  const confirmed = await host.transactMirageState(
    mirageState.matchId,
    mirageState.turnVersion,
    (cur) =>
      applyMirageAction(cur, 0, { type: 'CONFIRM_PRE_MATCH', mask: 'cobra' }, { isHostOrAi: true, nowMs: 1_700_000_012_000 }),
  );
  assert.equal(confirmed?.phase, 'round_intro');
  assert.equal(state.guestSummary?.mirageState?.phase, 'round_intro');

  // Stale turnVersion transaction is safely rejected without mutating state
  const staleRes = await host.transactMirageState(
    mirageState.matchId,
    mirageState.turnVersion, // stale version 1 (now at 2)
    (cur) => applyMirageAction(cur, 0, { type: 'ADVANCE_ROUND_INTRO' }, { nowMs: 1_700_000_015_000 }),
  );
  assert.equal(staleRes?.phase, 'round_intro');

  // syncLatestRoomSnapshot() pulls authoritative state cleanly after reconnect
  const synced = await guest.syncLatestRoomSnapshot();
  assert.equal(synced, true);
  assert.equal(state.guestSummary?.activeGame, 'mirage');
});

test('FirestoreRoomService atomic startKitchen & startOneBody (royal_riad) survive stale pre-launch snapshots and honor startedAtOverride', async () => {
  const hub = new InMemoryFirestoreHub();
  const state = {
    hostSummary: null as RoomStateSummary | null,
    guestSummary: null as RoomStateSummary | null,
  };
  const host = new FirestoreRoomService(
    {
      onStatusChange: () => {},
      onRoomState: (s) => {
        state.hostSummary = s;
      },
      onRemoteStream: () => {},
      onMessage: () => {},
    },
    { adapter: hub.createAdapter() },
  );
  const guest = new FirestoreRoomService(
    {
      onStatusChange: () => {},
      onRoomState: (s) => {
        state.guestSummary = s;
      },
      onRemoteStream: () => {},
      onMessage: () => {},
    },
    { adapter: hub.createAdapter() },
  );

  await host.createHostRoom('K7M2', 'ChefHost', null, false, 2, 0, 'simple', 1000, 0, 'pid-chef-host');
  await guest.joinGuestRoom('K7M2', 'ChefGuest', null, false, 'golden', undefined, 1000, 'pid-chef-guest');

  const syncedStartEpoch = 1_700_000_050_000;
  const kitchenMatchId = 'kitchen_match_atomic_1';
  host.armPendingLaunch('kitchen', kitchenMatchId, 8000);
  const kitchenLaunched = await host.startKitchen(
    kitchenMatchId,
    null,
    null,
    null,
    'jemaa_night',
    syncedStartEpoch,
  );
  assert.equal(kitchenLaunched, true);
  assert.equal(state.hostSummary?.status, 'playing');
  assert.equal(state.hostSummary?.activeGame, 'kitchen');
  assert.equal(state.hostSummary?.matchId, kitchenMatchId);
  assert.equal(state.hostSummary?.startedAt, syncedStartEpoch);
  assert.equal(state.hostSummary?.matchEnded, false);
  assert.equal(state.hostSummary?.kitchenState?.mapId, 'jemaa_night');
  assert.equal(state.guestSummary?.status, 'playing');
  assert.equal(state.guestSummary?.activeGame, 'kitchen');
  assert.equal(state.guestSummary?.matchId, kitchenMatchId);
  assert.equal(state.guestSummary?.startedAt, syncedStartEpoch);
  assert.equal(state.guestSummary?.kitchenState?.mapId, 'jemaa_night');

  // Stale activeGame: null snapshot arriving after launch MUST be ignored while guard is armed
  hub.emitRoom(
    'K7M2',
    {
      ...structuredClone(hub.rooms.get('K7M2')!),
      status: 'connected',
      activeGame: null,
      matchId: null,
      kitchenState: null,
    },
    { hasPendingWrites: false },
  );
  assert.equal(state.hostSummary?.activeGame, 'kitchen');
  assert.equal(state.hostSummary?.matchId, kitchenMatchId);

  // Stale previous-match snapshot MUST also be ignored while guard is armed
  hub.emitRoom(
    'K7M2',
    {
      ...structuredClone(hub.rooms.get('K7M2')!),
      status: 'playing',
      activeGame: 'kitchen',
      matchId: 'old_ended_match_0',
      matchEnded: true,
    },
    { hasPendingWrites: false },
  );
  assert.equal(state.hostSummary?.matchId, kitchenMatchId);

  // Explicit returnToRoomMenu() clears launch guard immediately and returns both to Salon
  await host.returnToRoomMenu();
  assert.equal(state.hostSummary?.activeGame, null);
  assert.equal(state.guestSummary?.activeGame, null);

  // Atomic OneBody launch with Map #5 ('riad') succeeds and syncs cleanly to Guest
  const obInitial = createInitialOneBodyState(['seat-0', 'seat-1'], 1_700_000_060_000, () => 0.42, 'riad');
  host.armPendingLaunch('onebody', obInitial.matchId, 8000);
  const obLaunched = await host.startOneBody(obInitial, null, null);
  assert.equal(obLaunched, true);
  assert.equal(state.hostSummary?.activeGame, 'onebody');
  assert.equal(state.hostSummary?.onebodyState?.mapId, 'riad');
  assert.equal(state.guestSummary?.activeGame, 'onebody');
  assert.equal(state.guestSummary?.onebodyState?.mapId, 'riad');
});


