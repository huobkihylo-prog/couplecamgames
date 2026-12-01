import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SPLASH_SEEN_STORAGE_KEY,
  SPLASH_TIMING,
  hasInviteRoomParam,
  markSplashScreenSeen,
  shouldDisplaySplashScreen,
  type StorageLike,
} from './splashScreenLogic';
import { TRANSLATIONS } from '../i18n/i18n';

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

test('splash screen timing matches 1.4s fill, 1.45s fade start, 300ms fade, and 1.75s clean unmount', () => {
  assert.equal(SPLASH_TIMING.fillDurationMs, 1400);
  assert.equal(SPLASH_TIMING.fadeStartMs, 1450);
  assert.equal(SPLASH_TIMING.fadeDurationMs, 300);
  assert.equal(SPLASH_TIMING.unmountMs, 1750);
  assert.equal(SPLASH_TIMING.fadeStartMs + SPLASH_TIMING.fadeDurationMs, SPLASH_TIMING.unmountMs);
});

test('shouldDisplaySplashScreen shows once per session and suppresses on reload after seen', () => {
  const storage = createMemoryStorage();
  assert.equal(shouldDisplaySplashScreen('', storage), true);

  markSplashScreenSeen(storage);
  assert.equal(storage.getItem(SPLASH_SEEN_STORAGE_KEY), 'true');
  assert.equal(shouldDisplaySplashScreen('', storage), false);
  assert.equal(shouldDisplaySplashScreen('?lang=en', storage), false);
});

test('shouldDisplaySplashScreen immediately bypasses on ?room=XXXX invite links and ?autostart', () => {
  const freshStorage = createMemoryStorage();

  assert.equal(hasInviteRoomParam('?room=AB12'), true);
  assert.equal(hasInviteRoomParam('?lang=fr&room=99XZ'), true);
  assert.equal(hasInviteRoomParam('?lang=en'), false);

  assert.equal(shouldDisplaySplashScreen('?room=AB12', freshStorage), false);
  assert.equal(shouldDisplaySplashScreen('?lang=ar&room=Z4K9', freshStorage), false);
  assert.equal(shouldDisplaySplashScreen('?autostart=parcheesi', freshStorage), false);
  assert.equal(shouldDisplaySplashScreen('?lang=en', freshStorage), true);
});

test('splash screen translations are 100% pure single-language and never mention game titles', () => {
  assert.equal(TRANSLATIONS.fr.splashPlayersBadge, '2 à 4 Joueurs');
  assert.equal(TRANSLATIONS.fr.splashLoading, 'Chargement...');

  assert.equal(TRANSLATIONS.en.splashPlayersBadge, '2–4 Players');
  assert.equal(TRANSLATIONS.en.splashLoading, 'Loading...');

  assert.equal(TRANSLATIONS.ar.splashPlayersBadge, '2–4 لاعبين');
  assert.equal(TRANSLATIONS.ar.splashLoading, 'جاري التحميل...');

  const forbiddenGameRegex = /parcheesi|parchisi|monopoly|mirage|بارشيسي|مونوبولي|ميراج/i;
  for (const lang of ['fr', 'en', 'ar'] as const) {
    assert.equal(forbiddenGameRegex.test(TRANSLATIONS[lang].splashPlayersBadge), false);
    assert.equal(forbiddenGameRegex.test(TRANSLATIONS[lang].splashLoading), false);
  }
});
