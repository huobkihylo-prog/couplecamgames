import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PWA_DISMISS_TTL_MS,
  PWA_INSTALL_DISMISSED_KEY,
  isInstallBannerDismissed,
  isIosSafariUserAgent,
  markInstallBannerDismissed,
  shouldServiceWorkerBypassUrl,
  stripRoomParamFromHref,
} from './pwaUtils';

test('shouldServiceWorkerBypassUrl strictly ignores Firebase, Firestore, TURN, API, non-GET, and cross-origin requests', () => {
  const origin = 'https://titritgames.pages.dev';

  // Must bypass Firebase / Firestore / Google APIs
  assert.equal(
    shouldServiceWorkerBypassUrl('https://firestore.googleapis.com/v1/projects/x', 'GET', origin),
    true,
  );
  assert.equal(
    shouldServiceWorkerBypassUrl('https://titritgames.pages.dev/firebase-auth/session', 'GET', origin),
    true,
  );
  assert.equal(
    shouldServiceWorkerBypassUrl('https://identitytoolkit.googleapis.com/v1/accounts', 'POST', origin),
    true,
  );

  // Must bypass WebRTC / TURN & API routes
  assert.equal(
    shouldServiceWorkerBypassUrl('https://titrit.metered.live/api/v1/turn/credentials', 'GET', origin),
    true,
  );
  assert.equal(
    shouldServiceWorkerBypassUrl('https://titritgames.pages.dev/turn/token', 'GET', origin),
    true,
  );
  assert.equal(
    shouldServiceWorkerBypassUrl('https://titritgames.pages.dev/api/health', 'GET', origin),
    true,
  );

  // Must bypass non-GET & cross-origin
  assert.equal(
    shouldServiceWorkerBypassUrl('https://titritgames.pages.dev/assets/app.js', 'POST', origin),
    true,
  );
  assert.equal(
    shouldServiceWorkerBypassUrl('https://cdn.example.com/icon.png', 'GET', origin),
    true,
  );

  // Same-origin navigation and static assets should NOT be bypassed
  assert.equal(
    shouldServiceWorkerBypassUrl('https://titritgames.pages.dev/', 'GET', origin),
    false,
  );
  assert.equal(
    shouldServiceWorkerBypassUrl('https://titritgames.pages.dev/assets/index-abc123.js', 'GET', origin),
    false,
  );
  assert.equal(
    shouldServiceWorkerBypassUrl('https://titritgames.pages.dev/icon-192.png', 'GET', origin),
    false,
  );
});

test('isIosSafariUserAgent detects iPhone/iPad Safari cleanly and excludes Android/Desktop/Chrome iOS', () => {
  const iphoneSafari =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
  const ipadOsSafari =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';
  const iphoneChrome =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/125.0.0.0 Mobile/15E148 Safari/604.1';
  const androidChrome =
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36';
  const desktopMacSafari =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';

  assert.equal(isIosSafariUserAgent(iphoneSafari, 5), true);
  assert.equal(isIosSafariUserAgent(ipadOsSafari, 5), true);
  assert.equal(isIosSafariUserAgent(desktopMacSafari, 0), false);
  assert.equal(isIosSafariUserAgent(iphoneChrome, 5), false);
  assert.equal(isIosSafariUserAgent(androidChrome, 5), false);
});

test('install banner 7-day dismissal stores timestamp and expires cleanly after 7 days', () => {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
  };

  const t0 = 1_700_000_000_000;
  assert.equal(isInstallBannerDismissed(mockStorage, t0), false);

  markInstallBannerDismissed(mockStorage, t0);
  assert.equal(store.get(PWA_INSTALL_DISMISSED_KEY), String(t0));
  assert.equal(isInstallBannerDismissed(mockStorage, t0 + 1000), true);
  assert.equal(isInstallBannerDismissed(mockStorage, t0 + PWA_DISMISS_TTL_MS - 1), true);
  assert.equal(isInstallBannerDismissed(mockStorage, t0 + PWA_DISMISS_TTL_MS), false);
});

test('stripRoomParamFromHref removes only ?room= while preserving pathname, other params, and hash', () => {
  assert.equal(stripRoomParamFromHref('https://titritgames.app/?room=A7K4'), '/');
  assert.equal(
    stripRoomParamFromHref('https://titritgames.app/?room=A7K4&lang=ar#top'),
    '/?lang=ar#top',
  );
  assert.equal(
    stripRoomParamFromHref('https://titritgames.app/?lang=en'),
    'https://titritgames.app/?lang=en',
  );
});
