import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_GEAR_PREFS,
  parseGearPrefs,
  sanitizeDiceSkinPref,
  sanitizeMirageMaskPref,
  sanitizePoolCueSkinPref,
} from './gearPrefs';

test('gearPrefs sanitizes dice, pool cue, and mirage mask skins with clean fallbacks', () => {
  assert.equal(sanitizeDiceSkinPref('girly'), 'girly');
  assert.equal(sanitizeDiceSkinPref('golden'), 'golden');
  assert.equal(sanitizeDiceSkinPref('unknown'), 'simple');

  assert.equal(sanitizePoolCueSkinPref('golden'), 'golden');
  assert.equal(sanitizePoolCueSkinPref('girly'), 'girly');
  assert.equal(sanitizePoolCueSkinPref('invalid'), 'classic');

  assert.equal(sanitizeMirageMaskPref('cobra'), 'cobra');
  assert.equal(sanitizeMirageMaskPref('phoenix'), 'phoenix');
  assert.equal(sanitizeMirageMaskPref('invalid'), 'falcon');

  assert.deepEqual(parseGearPrefs(null), DEFAULT_GEAR_PREFS);
  assert.deepEqual(parseGearPrefs('{bad-json'), DEFAULT_GEAR_PREFS);
  assert.deepEqual(
    parseGearPrefs(JSON.stringify({ diceSkin: 'golden', poolCueSkin: 'girly' })),
    { diceSkin: 'golden', poolCueSkin: 'girly', mirageMask: 'falcon' },
  );
  assert.deepEqual(
    parseGearPrefs(JSON.stringify({ diceSkin: 'golden', poolCueSkin: 'girly', mirageMask: 'lion' })),
    { diceSkin: 'golden', poolCueSkin: 'girly', mirageMask: 'lion' },
  );
});
