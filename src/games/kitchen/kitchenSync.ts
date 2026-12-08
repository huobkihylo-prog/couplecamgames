import { doc, onSnapshot, setDoc, type Unsubscribe } from 'firebase/firestore';
import { db } from '../../firebase';
import { normalizeRoomCode } from '../../utils/roomCode';
import {
  getKitchenChefDocId,
  type KitchenChefLiveDoc,
  type KitchenWorldSyncDoc,
} from './kitchenSyncLogic';

export * from './kitchenSyncLogic';

function stripUndefinedDeep<T>(value: T): T {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue;
      out[k] = stripUndefinedDeep(v);
    }
    return out as T;
  }
  return value;
}

/**
 * Writes the authoritative Kitchen world state exclusively to:
 * `rooms/{roomCode}/liveSync/kitchenWorld`
 * Never touches the root `rooms/{roomCode}` document!
 */
export async function writeKitchenWorldLive(
  roomCode: string,
  worldDoc: KitchenWorldSyncDoc,
): Promise<void> {
  const cleanCode = normalizeRoomCode(roomCode);
  if (!cleanCode) return;
  const ref = doc(db, 'rooms', cleanCode, 'liveSync', 'kitchenWorld');
  await setDoc(ref, stripUndefinedDeep(worldDoc), { merge: false });
}

/**
 * Subscribes exclusively to `rooms/{roomCode}/liveSync/kitchenWorld`.
 * When `expectedMatchId` is provided, any stale snapshot from a previous shift (`data.matchId !== expectedMatchId`)
 * is strictly ignored so non-host clients never hydrate a previous match's `ended` state.
 * Returns a clean unsubscribe handle for unmount teardown.
 */
export function subscribeKitchenWorldLive(
  roomCode: string,
  onData: (worldDoc: KitchenWorldSyncDoc | null) => void,
  expectedMatchId?: string | null,
): Unsubscribe {
  const cleanCode = normalizeRoomCode(roomCode);
  if (!cleanCode) return () => {};
  const cleanExpectedMatchId =
    typeof expectedMatchId === 'string' && expectedMatchId.trim().length > 0
      ? expectedMatchId.trim()
      : null;
  const ref = doc(db, 'rooms', cleanCode, 'liveSync', 'kitchenWorld');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data() as Partial<KitchenWorldSyncDoc> | undefined;
      if (
        !data ||
        typeof data.matchId !== 'string' ||
        typeof data.startedAt !== 'number' ||
        typeof data.matchPhase !== 'string'
      ) {
        return;
      }
      if (cleanExpectedMatchId && data.matchId !== cleanExpectedMatchId) {
        return;
      }
      onData(data as KitchenWorldSyncDoc);
    },
    (err) => {
      console.warn('[TitritGames KitchenSync] kitchenWorld listener error:', err);
    },
  );
}

/**
 * Writes a single seated player's own lightweight chef presence & action intent exclusively to:
 * `rooms/{roomCode}/liveSync/kitchenChef_${playerId}`
 * Zero write contention between players!
 */
export async function writeKitchenChefLive(
  roomCode: string,
  chefDoc: KitchenChefLiveDoc,
): Promise<void> {
  const cleanCode = normalizeRoomCode(roomCode);
  if (!cleanCode) return;
  const docId = getKitchenChefDocId(chefDoc.playerId);
  const ref = doc(db, 'rooms', cleanCode, 'liveSync', docId);
  await setDoc(ref, stripUndefinedDeep(chefDoc), { merge: false });
}

/**
 * Subscribes to all seated players' individual `kitchenChef_${playerId}` documents
 * under `rooms/{roomCode}/liveSync/` and returns a single combined unsubscribe handle.
 * When `expectedMatchId` is provided, stale snapshots from prior shifts are strictly ignored.
 */
export function subscribeKitchenChefsLive(
  roomCode: string,
  playerIds: readonly string[],
  onChefUpdate: (playerId: string, chefDoc: KitchenChefLiveDoc | null) => void,
  expectedMatchId?: string | null,
): Unsubscribe {
  const cleanCode = normalizeRoomCode(roomCode);
  if (!cleanCode || playerIds.length === 0) return () => {};
  const cleanExpectedMatchId =
    typeof expectedMatchId === 'string' && expectedMatchId.trim().length > 0
      ? expectedMatchId.trim()
      : null;

  const unsubs: Unsubscribe[] = [];
  const uniqueIds = Array.from(new Set(playerIds));

  for (const playerId of uniqueIds) {
    const docId = getKitchenChefDocId(playerId);
    const ref = doc(db, 'rooms', cleanCode, 'liveSync', docId);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) {
          onChefUpdate(playerId, null);
          return;
        }
        const data = snap.data() as Partial<KitchenChefLiveDoc> | undefined;
        if (
          !data ||
          typeof data.matchId !== 'string' ||
          typeof data.x !== 'number' ||
          typeof data.z !== 'number' ||
          typeof data.rotY !== 'number'
        ) {
          return;
        }
        if (cleanExpectedMatchId && data.matchId !== cleanExpectedMatchId) {
          return;
        }
        onChefUpdate(playerId, {
          matchId: data.matchId,
          playerId: typeof data.playerId === 'string' ? data.playerId : playerId,
          seat: typeof data.seat === 'number' ? data.seat : 0,
          x: data.x,
          z: data.z,
          rotY: data.rotY,
          isMoving: Boolean(data.isMoving),
          isWorking:
            data.isWorking === 'chop' ||
            data.isWorking === 'wash' ||
            data.isWorking === 'extinguish'
              ? data.isWorking
              : 'none',
          facingCol: typeof data.facingCol === 'number' ? data.facingCol : -1,
          facingRow: typeof data.facingRow === 'number' ? data.facingRow : -1,
          interactSeq: typeof data.interactSeq === 'number' ? data.interactSeq : 0,
          interactTile:
            data.interactTile &&
            typeof data.interactTile.col === 'number' &&
            typeof data.interactTile.row === 'number'
              ? { col: data.interactTile.col, row: data.interactTile.row }
              : null,
          updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : Date.now(),
        });
      },
      (err) => {
        console.warn(`[TitritGames KitchenSync] ${docId} listener error:`, err);
      },
    );
    unsubs.push(unsub);
  }

  return () => {
    for (const u of unsubs) {
      try {
        u();
      } catch {
        // Ignore teardown errors
      }
    }
  };
}
