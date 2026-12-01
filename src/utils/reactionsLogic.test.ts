import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canSendReactionNow,
  createReactionEvent,
  getCooldownRemainingMs,
  isFreshReaction,
  parseLatestReaction,
  parseSeatFromPlayerId,
  REACTION_COOLDOWN_MS,
  REACTION_FRESH_WINDOW_MS,
  SOUNDBOARD_EMOJI_MAP,
  SOUNDBOARD_ITEMS,
  THROWABLE_ITEMS,
  TRAIL_REACTION_EMOJIS,
} from './reactionsLogic';

test('reaction item catalogs contain the exact requested items and 1-for-1 soundboard emojis', () => {
  assert.deepEqual([...THROWABLE_ITEMS], ['rose', 'confetti', 'pillow', 'crown', 'tomato']);
  assert.deepEqual([...TRAIL_REACTION_EMOJIS], ['😂', '🔥', '❤️', '😭', '😈', '👏']);
  assert.deepEqual(
    [...SOUNDBOARD_ITEMS],
    ['drumroll', 'sad_trombone', 'applause', 'cha_ching', 'evil_laugh'],
  );
  assert.deepEqual(SOUNDBOARD_EMOJI_MAP, {
    drumroll: '🥁',
    sad_trombone: '🎺',
    applause: '👏',
    cha_ching: '💰',
    evil_laugh: '😈',
  });
});

test('isFreshReaction ignores reactions older than 4000ms so mount/refresh never replays stale ones', () => {
  const now = 1_700_000_000_000;
  assert.equal(isFreshReaction(now - 500, now), true);
  assert.equal(isFreshReaction(now - REACTION_FRESH_WINDOW_MS, now), true);
  assert.equal(isFreshReaction(now - REACTION_FRESH_WINDOW_MS - 1, now), false);
  assert.equal(isFreshReaction(0, now), false);
});

test('cooldown enforces strict 1500ms client rate limit per player', () => {
  const t0 = 10_000;
  assert.equal(canSendReactionNow(0, t0), true);
  assert.equal(canSendReactionNow(t0, t0 + 500), false);
  assert.equal(getCooldownRemainingMs(t0, t0 + 500), 1000);
  assert.equal(canSendReactionNow(t0, t0 + REACTION_COOLDOWN_MS - 1), false);
  assert.equal(canSendReactionNow(t0, t0 + REACTION_COOLDOWN_MS), true);
  assert.equal(getCooldownRemainingMs(t0, t0 + REACTION_COOLDOWN_MS), 0);
});

test('parseLatestReaction validates shape, item whitelist, and targetPlayerId for throwables', () => {
  const validThrow = createReactionEvent({
    kind: 'throw',
    item: 'rose',
    fromSeat: 0,
    targetSeat: 2,
    nowMs: 1_700_000_005_000,
  });
  const parsed = parseLatestReaction(validThrow);
  assert.deepEqual(parsed, validThrow);
  assert.equal(parseSeatFromPlayerId(parsed?.fromPlayerId), 0);
  assert.equal(parseSeatFromPlayerId(parsed?.targetPlayerId), 2);

  // Throw without targetPlayerId is rejected
  assert.equal(
    parseLatestReaction({
      id: 'rx-1',
      kind: 'throw',
      item: 'rose',
      fromPlayerId: 'seat-0',
      timestamp: 1_700_000_005_000,
    }),
    null,
  );

  // Invalid item for kind is rejected (including old non-canonical keys)
  assert.equal(
    parseLatestReaction({
      id: 'rx-2',
      kind: 'sfx',
      item: 'rose',
      fromPlayerId: 'seat-0',
      timestamp: 1_700_000_005_000,
    }),
    null,
  );
  assert.equal(
    parseLatestReaction({
      id: 'rx-legacy',
      kind: 'sfx',
      item: 'trombone',
      fromPlayerId: 'seat-0',
      timestamp: 1_700_000_005_000,
    }),
    null,
  );

  // Valid trail and all 5 exact soundboard keys pass
  assert.ok(
    parseLatestReaction({
      id: 'rx-3',
      kind: 'trail',
      item: '🔥',
      fromPlayerId: 'seat-1',
      timestamp: 1_700_000_005_000,
    }),
  );
  for (const sfxKey of ['drumroll', 'sad_trombone', 'applause', 'cha_ching', 'evil_laugh']) {
    assert.ok(
      parseLatestReaction({
        id: `rx-${sfxKey}`,
        kind: 'sfx',
        item: sfxKey,
        fromPlayerId: 'seat-3',
        timestamp: 1_700_000_005_000,
      }),
    );
  }
});
