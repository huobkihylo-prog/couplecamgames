import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ChefSpeechTracker,
  getChefSpeechPriority,
  pickChefSpeechLine,
} from './kitchenSpeech';

test('ChefSpeechTracker provides localized FR/EN/AR lines with zero bilingual slashes', () => {
  const kinds = [
    'fire_panic',
    'burn_warning',
    'served_combo',
    'angry_customer',
    'action_tea',
    'action_tacos',
    'action_pizza',
  ] as const;

  for (const kind of kinds) {
    for (const lang of ['fr', 'en', 'ar'] as const) {
      const line = pickChefSpeechLine(kind, lang, 0);
      assert.ok(line.trim().length > 0, `${kind}.${lang} non-empty`);
      assert.equal(line.includes(' / '), false, `${kind}.${lang} pure single-language`);
    }
  }
});

test('fire_panic overrides calmer active speech bubbles and enforces cooldown rate limiting', () => {
  const tracker = new ChefSpeechTracker();

  const calm = tracker.trigger('seat-0', 'served_combo', 'fr', 10.0, { seed: 1 });
  assert.ok(calm);
  assert.equal(calm?.urgent, false);

  // Lower-priority action cannot overwrite active served_combo
  const blocked = tracker.trigger('seat-0', 'action_pizza', 'fr', 10.4);
  assert.equal(blocked, null);

  // Higher-priority 🔥 Fire Panic immediately overrides calm line!
  assert.ok(getChefSpeechPriority('fire_panic') > getChefSpeechPriority('served_combo'));
  const panic = tracker.trigger('seat-0', 'fire_panic', 'fr', 10.5, { seed: 2 });
  assert.ok(panic);
  assert.equal(panic?.urgent, true);
  assert.equal(panic?.kind, 'fire_panic');

  // Immediate repeat fire_panic is rate-limited
  const spam = tracker.trigger('seat-0', 'fire_panic', 'fr', 11.0);
  assert.equal(spam, null);

  // Expires cleanly after its duration
  assert.equal(tracker.getActiveBubbles(11.5).length, 1);
  assert.equal(tracker.getActiveBubbles(14.0).length, 0);
});
