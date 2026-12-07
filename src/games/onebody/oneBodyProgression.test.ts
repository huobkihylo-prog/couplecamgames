import test from 'node:test';
import assert from 'node:assert/strict';
import { ONEBODY_MAP_LIST, type OneBodyMapId } from './oneBodyMap';
import {
  ONEBODY_COMPLETED_MAPS_STORAGE_KEY,
  getCompletedOneBodyMaps,
  getNextLockedMapAfter,
  getNextUnlockedMapAfter,
  getRequiredPreviousMap,
  getUnlockedOneBodyMaps,
  isOneBodyMapUnlocked,
  markOneBodyMapCompleted,
  resolveUnlockedOneBodyMapId,
  sanitizeOneBodyMapChoice,
} from './oneBodyProgression';

function createMemoryStorage(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    getItem(key: string): string | null {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string): void {
      store.set(key, value);
    },
    dump(): Record<string, string> {
      return Object.fromEntries(store.entries());
    },
  };
}

test('default progression unlocks only Map #1 (museum) and locks maps #2..#5 sequentially', () => {
  const completed: OneBodyMapId[] = [];
  assert.equal(isOneBodyMapUnlocked('museum', completed), true);
  assert.equal(isOneBodyMapUnlocked('bank', completed), false);
  assert.equal(isOneBodyMapUnlocked('lab', completed), false);
  assert.equal(isOneBodyMapUnlocked('penthouse', completed), false);
  assert.equal(isOneBodyMapUnlocked('riad', completed), false);

  const unlocked = getUnlockedOneBodyMaps(completed);
  assert.deepEqual(
    unlocked.map((m) => m.id),
    ['museum']
  );
  assert.equal(getRequiredPreviousMap('museum'), null);
  assert.equal(getRequiredPreviousMap('bank')?.id, 'museum');
  assert.equal(getRequiredPreviousMap('lab')?.id, 'bank');
  assert.equal(getRequiredPreviousMap('penthouse')?.id, 'lab');
  assert.equal(getRequiredPreviousMap('riad')?.id, 'penthouse');
});

test('sequential victories unlock each next map once through Map #5 (riad) and remain idempotent on replay', () => {
  const storage = createMemoryStorage();
  assert.deepEqual(getCompletedOneBodyMaps(storage), []);

  // Beat Map #1 (museum) -> unlocks Map #2 (bank)
  const r1 = markOneBodyMapCompleted('museum', storage);
  assert.deepEqual(r1.updated, ['museum']);
  assert.equal(r1.newlyUnlocked?.id, 'bank');
  assert.equal(isOneBodyMapUnlocked('bank', r1.updated), true);
  assert.equal(isOneBodyMapUnlocked('lab', r1.updated), false);

  // Beating museum a second time does NOT re-trigger newlyUnlocked
  const r1Repeat = markOneBodyMapCompleted('museum', storage);
  assert.deepEqual(r1Repeat.updated, ['museum']);
  assert.equal(r1Repeat.newlyUnlocked, null);

  // Beat Map #2 (bank) -> unlocks Map #3 (lab)
  const r2 = markOneBodyMapCompleted('bank', storage);
  assert.deepEqual(r2.updated, ['museum', 'bank']);
  assert.equal(r2.newlyUnlocked?.id, 'lab');
  assert.equal(isOneBodyMapUnlocked('lab', r2.updated), true);
  assert.equal(isOneBodyMapUnlocked('penthouse', r2.updated), false);

  // Beat Map #3 (lab) -> unlocks Map #4 (penthouse)
  const r3 = markOneBodyMapCompleted('lab', storage);
  assert.deepEqual(r3.updated, ['museum', 'bank', 'lab']);
  assert.equal(r3.newlyUnlocked?.id, 'penthouse');
  assert.equal(isOneBodyMapUnlocked('penthouse', r3.updated), true);
  assert.equal(isOneBodyMapUnlocked('riad', r3.updated), false);

  // Beat Map #4 (penthouse) -> unlocks Map #5 (riad)
  const r4 = markOneBodyMapCompleted('penthouse', storage);
  assert.deepEqual(r4.updated, ['museum', 'bank', 'lab', 'penthouse']);
  assert.equal(r4.newlyUnlocked?.id, 'riad');
  assert.equal(isOneBodyMapUnlocked('riad', r4.updated), true);

  // Beat final Map #5 (riad) -> all 5 completed, no next map
  const r5 = markOneBodyMapCompleted('riad', storage);
  assert.deepEqual(r5.updated, ONEBODY_MAP_LIST.map((m) => m.id));
  assert.equal(r5.newlyUnlocked, null);
  assert.equal(getNextLockedMapAfter('riad'), null);

  // Persisted under exact storage key
  const rawStored = storage.getItem(ONEBODY_COMPLETED_MAPS_STORAGE_KEY);
  assert.ok(rawStored);
  assert.deepEqual(JSON.parse(rawStored), ['museum', 'bank', 'lab', 'penthouse', 'riad']);
});

test('getNextUnlockedMapAfter returns next map only once unlocked', () => {
  assert.equal(getNextUnlockedMapAfter('museum', []), null);
  assert.equal(getNextUnlockedMapAfter('museum', ['museum'])?.id, 'bank');
  assert.equal(getNextUnlockedMapAfter('bank', ['museum']), null);
  assert.equal(getNextUnlockedMapAfter('bank', ['museum', 'bank'])?.id, 'lab');
  assert.equal(getNextUnlockedMapAfter('penthouse', ['museum', 'bank', 'lab', 'penthouse'])?.id, 'riad');
  assert.equal(getNextUnlockedMapAfter('riad', ['museum', 'bank', 'lab', 'penthouse', 'riad']), null);
});

test('sanitizeOneBodyMapChoice defaults to museum when only 1 map unlocked and blocks locked picks', () => {
  assert.equal(sanitizeOneBodyMapChoice('random', []), 'museum');
  assert.equal(sanitizeOneBodyMapChoice('bank', []), 'museum');
  assert.equal(sanitizeOneBodyMapChoice('penthouse', ['museum']), 'museum');

  // Once 2 maps are unlocked (museum completed -> museum + bank unlocked), random & bank are valid
  assert.equal(sanitizeOneBodyMapChoice('random', ['museum']), 'random');
  assert.equal(sanitizeOneBodyMapChoice('bank', ['museum']), 'bank');
  assert.equal(sanitizeOneBodyMapChoice('lab', ['museum']), 'museum');
});

test('resolveUnlockedOneBodyMapId never launches a locked map directly or via random', () => {
  // Only museum unlocked: even asking for penthouse or random must resolve strictly to museum
  assert.equal(resolveUnlockedOneBodyMapId('penthouse', [], null, () => 0.99), 'museum');
  assert.equal(resolveUnlockedOneBodyMapId('bank', [], null, () => 0.99), 'museum');
  assert.equal(resolveUnlockedOneBodyMapId('random', [], 'museum', () => 0.99), 'museum');

  // Museum + Bank unlocked: random strictly picks from [museum, bank] and avoids repeating previous
  const unlockedTwo: OneBodyMapId[] = ['museum'];
  for (const r of [0, 0.25, 0.5, 0.75, 0.99]) {
    const pickedFromMuseum = resolveUnlockedOneBodyMapId('random', unlockedTwo, 'museum', () => r);
    assert.equal(pickedFromMuseum, 'bank');
    const pickedFromBank = resolveUnlockedOneBodyMapId('random', unlockedTwo, 'bank', () => r);
    assert.equal(pickedFromBank, 'museum');
  }
  // Explicitly requesting locked lab still cannot launch lab
  const blockedLab = resolveUnlockedOneBodyMapId('lab', unlockedTwo, null, () => 0.99);
  assert.ok(blockedLab === 'museum' || blockedLab === 'bank');
});

test('corrupted localStorage values degrade cleanly to empty array', () => {
  const broken = createMemoryStorage({
    [ONEBODY_COMPLETED_MAPS_STORAGE_KEY]: '{not valid json',
  });
  assert.deepEqual(getCompletedOneBodyMaps(broken), []);

  const polluted = createMemoryStorage({
    [ONEBODY_COMPLETED_MAPS_STORAGE_KEY]: JSON.stringify(['unknown_map', 'bank', 'bank', 42]),
  });
  assert.deepEqual(getCompletedOneBodyMaps(polluted), ['bank']);
});
