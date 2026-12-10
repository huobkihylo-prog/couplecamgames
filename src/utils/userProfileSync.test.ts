import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  consumePendingInviteRoomCode,
  extractStatsFromScoreboard,
  mapFirebaseAuthErrorToKey,
  mergeCloudAndLocalProfile,
  mergeKitchenProgressions,
  sanitizePhotoUrl,
  savePendingInviteRoomCode,
  shouldFallbackToRedirectAuth,
  stripUndefinedDeep,
  type LocalProfileSnapshot,
} from './userProfileSync.ts';
import { createEmptyScoreboardStore, recordMatchScoreboardResult } from '../game/scoreboard.ts';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };
}

describe('userProfileSync', () => {
  it('merges cloud and local profiles non-destructively (max coins, union maps & cues, max stars, max stats)', () => {
    const local: LocalProfileSnapshot = {
      displayName: 'Youssef',
      avatar: 'golden',
      chefGender: 'boy',
      coins: 1750,
      kitchenProgression: {
        completedMaps: ['riad_kitchen'],
        bestStars: { riad_kitchen: 3 },
      },
      onebodyCompletedMaps: ['museum', 'bank'],
      unlockedCues: ['classic_mahogany', 'royal_riad'],
      selectedCue: 'royal_riad',
      stats: { gamesPlayed: 5, wins: 3, totalPoints: 40 },
    };

    const merged = mergeCloudAndLocalProfile({
      uid: 'uid_abc123',
      authDisplayName: 'Youssef Google',
      authEmail: 'youssef@example.com',
      authPhotoURL: 'https://lh3.googleusercontent.com/avatar.jpg',
      provider: 'google',
      cloud: {
        uid: 'uid_abc123',
        displayName: 'RiadKing',
        coins: 1200,
        avatar: 'girly',
        chefGender: 'girl',
        unlockedMaps: {
          kitchen: ['jemaa_night'],
          onebody: ['lab'],
        },
        kitchenProgression: {
          completedMaps: ['riad_kitchen', 'jemaa_night'],
          bestStars: { riad_kitchen: 2, jemaa_night: 3 },
        },
        unlockedCues: ['pro_carbon'],
        selectedCue: 'pro_carbon',
        stats: { gamesPlayed: 9, wins: 2, totalPoints: 65 },
        createdAt: 1700000000000,
      },
      local,
      nowMs: 1710000000000,
    });

    assert.equal(merged.coins, 1750);
    assert.equal(merged.displayName, 'RiadKing');
    assert.equal(merged.email, 'youssef@example.com');
    assert.equal(merged.photoURL, 'https://lh3.googleusercontent.com/avatar.jpg');
    assert.deepEqual(merged.unlockedMaps.kitchen, ['riad_kitchen', 'jemaa_night']);
    assert.deepEqual(merged.unlockedMaps.onebody, ['museum', 'bank', 'lab']);
    assert.deepEqual(merged.kitchenProgression.bestStars, {
      riad_kitchen: 3,
      jemaa_night: 3,
    });
    assert.deepEqual(merged.unlockedCues, ['classic_mahogany', 'royal_riad', 'pro_carbon']);
    assert.equal(merged.selectedCue, 'pro_carbon');
    assert.deepEqual(merged.stats, { gamesPlayed: 9, wins: 3, totalPoints: 65 });
    assert.equal(merged.createdAt, 1700000000000);
    assert.equal(merged.updatedAt, 1710000000000);
  });

  it('strips undefined values deeply and rejects non-https photoURLs', () => {
    const cleaned = stripUndefinedDeep({
      a: 1,
      b: undefined,
      nested: { x: 'ok', y: undefined },
      list: [1, undefined, 2],
    });
    assert.deepEqual(cleaned, { a: 1, nested: { x: 'ok' }, list: [1, 2] });
    assert.equal(sanitizePhotoUrl('http://insecure.example.com/a.png'), null);
    assert.equal(sanitizePhotoUrl('javascript:alert(1)'), null);
    assert.equal(
      sanitizePhotoUrl('https://lh3.googleusercontent.com/a/photo.png'),
      'https://lh3.googleusercontent.com/a/photo.png',
    );
  });

  it('merges Kitchen progressions taking max stars and union of maps', () => {
    const merged = mergeKitchenProgressions(
      { completedMaps: ['riad_kitchen'], bestStars: { riad_kitchen: 2 } },
      { completedMaps: ['jemaa_night'], bestStars: { riad_kitchen: 3, jemaa_night: 1 } },
    );
    assert.deepEqual(merged.completedMaps, ['riad_kitchen', 'jemaa_night']);
    assert.deepEqual(merged.bestStars, { riad_kitchen: 3, jemaa_night: 1 });
  });

  it('maps Firebase Auth error codes to localized i18n keys and detects redirect fallback', () => {
    assert.equal(mapFirebaseAuthErrorToKey({ code: 'auth/invalid-credential' }), 'authErrInvalidCredential');
    assert.equal(mapFirebaseAuthErrorToKey({ code: 'auth/wrong-password' }), 'authErrInvalidCredential');
    assert.equal(mapFirebaseAuthErrorToKey({ code: 'auth/email-already-in-use' }), 'authErrEmailInUse');
    assert.equal(mapFirebaseAuthErrorToKey({ code: 'auth/weak-password' }), 'authErrWeakPassword');
    assert.equal(mapFirebaseAuthErrorToKey({ code: 'auth/invalid-email' }), 'authErrInvalidEmail');
    assert.equal(mapFirebaseAuthErrorToKey({ code: 'auth/popup-closed-by-user' }), 'authErrPopupClosed');
    assert.equal(mapFirebaseAuthErrorToKey({ code: 'auth/popup-blocked' }), 'authErrPopupBlocked');
    assert.equal(mapFirebaseAuthErrorToKey({ code: 'auth/operation-not-allowed' }), 'authErrProviderDisabled');
    assert.equal(mapFirebaseAuthErrorToKey({ code: 'auth/admin-restricted-operation' }), 'authErrProviderDisabled');
    assert.equal(mapFirebaseAuthErrorToKey({ code: 'auth/network-request-failed' }), 'authErrNetwork');
    assert.equal(mapFirebaseAuthErrorToKey({ code: 'auth/too-many-requests' }), 'authErrTooManyRequests');
    assert.equal(mapFirebaseAuthErrorToKey({ code: 'auth/unknown' }), 'authErrGeneric');

    assert.equal(shouldFallbackToRedirectAuth({ code: 'auth/popup-blocked' }), true);
    assert.equal(shouldFallbackToRedirectAuth({ code: 'auth/popup-closed-by-user' }), false);
  });

  it('preserves and consumes ?room=XXXX invite code across Google redirect sign-in', () => {
    const storage = createMemoryStorage();
    savePendingInviteRoomCode('a7k4', storage);
    assert.equal(consumePendingInviteRoomCode(storage), 'A7K4');
    assert.equal(consumePendingInviteRoomCode(storage), '');
  });

  it('extracts cumulative player stats from ScoreboardStore', () => {
    const initial = createEmptyScoreboardStore();
    const { store } = recordMatchScoreboardResult(initial, {
      matchId: 'm-1',
      gameKey: 'pool',
      participants: [
        { id: 'seat-0', seat: 0, name: 'Amine' },
        { id: 'seat-1', seat: 1, name: 'Sara' },
      ],
      winnerIds: ['seat-0'],
    });
    const stats = extractStatsFromScoreboard(store, 'seat-0');
    assert.deepEqual(stats, { gamesPlayed: 1, wins: 1, totalPoints: 12 });
  });
});
