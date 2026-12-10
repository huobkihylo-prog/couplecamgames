import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeOptimalCanvasDpr,
  createActionTapGuard,
  detectIosFromEnv,
  detectMobileFromEnv,
} from './mobileRuntime.ts';

test('detectMobileFromEnv identifies iPhone, Android, iPadOS, and coarse pointers', () => {
  assert.equal(
    detectMobileFromEnv({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X)' }),
    true
  );
  assert.equal(
    detectMobileFromEnv({ userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8)' }),
    true
  );
  assert.equal(
    detectMobileFromEnv({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', maxTouchPoints: 5 }),
    true
  );
  assert.equal(
    detectMobileFromEnv({ userAgent: 'Mozilla/5.0 (X11; Linux x86_64)', coarsePointer: true }),
    true
  );
  assert.equal(
    detectMobileFromEnv({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', maxTouchPoints: 0, coarsePointer: false }),
    false
  );
});

test('detectIosFromEnv distinguishes iOS/iPadOS from Android and Desktop', () => {
  assert.equal(detectIosFromEnv({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' }), true);
  assert.equal(detectIosFromEnv({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X)', maxTouchPoints: 5 }), true);
  assert.equal(detectIosFromEnv({ userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-S918B)', maxTouchPoints: 5 }), false);
  assert.equal(detectIosFromEnv({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X)', maxTouchPoints: 0 }), false);
});

test('computeOptimalCanvasDpr caps at 1.5 on mobile, 2 on desktop, 1 on software GL', () => {
  assert.equal(computeOptimalCanvasDpr(3, true, false), 1.5);
  assert.equal(computeOptimalCanvasDpr(1.25, true, false), 1.25);
  assert.equal(computeOptimalCanvasDpr(3, false, false), 2);
  assert.equal(computeOptimalCanvasDpr(1, false, false), 1);
  assert.equal(computeOptimalCanvasDpr(3, true, true), 1);
  assert.equal(computeOptimalCanvasDpr(2, false, true), 1);
});

test('createActionTapGuard blocks rapid double taps within window and allows subsequent taps', () => {
  const guard = createActionTapGuard(280);
  assert.equal(guard.tryAcquire(1000), true);
  assert.equal(guard.tryAcquire(1050), false);
  assert.equal(guard.tryAcquire(1279), false);
  assert.equal(guard.tryAcquire(1280), true);
  assert.equal(guard.tryAcquire(1300), false);
  guard.reset();
  assert.equal(guard.tryAcquire(1305), true);
});
