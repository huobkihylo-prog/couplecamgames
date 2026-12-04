import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_GEAR_PREFS,
  parseGearPrefs,
  sanitizeDiceSkinPref,
  sanitizeImpostorCharPref,
  sanitizeMirageMaskPref,
  sanitizePoolCueSkinPref,
} from './gearPrefs';

test('gearPrefs sanitizes dice, pool cue, mirage mask, and impostor character prefs with clean fallbacks', () => {
  assert.equal(sanitizeDiceSkinPref('girly'), 'girly');
  assert.equal(sanitizeDiceSkinPref('golden'), 'golden');
  assert.equal(sanitizeDiceSkinPref('unknown'), 'simple');

  assert.equal(sanitizePoolCueSkinPref('golden'), 'golden');
  assert.equal(sanitizePoolCueSkinPref('girly'), 'girly');
  assert.equal(sanitizePoolCueSkinPref('invalid'), 'classic');

  assert.equal(sanitizeMirageMaskPref('cobra'), 'cobra');
  assert.equal(sanitizeMirageMaskPref('phoenix'), 'phoenix');
  assert.equal(sanitizeMirageMaskPref('invalid'), 'falcon');

  assert.equal(sanitizeImpostorCharPref('bandit'), 'bandit');
  assert.equal(sanitizeImpostorCharPref('ninja'), 'ninja');
  assert.equal(sanitizeImpostorCharPref('invalid'), 'moustache');

  assert.deepEqual(parseGearPrefs(null), DEFAULT_GEAR_PREFS);
  assert.deepEqual(parseGearPrefs('{bad-json'), DEFAULT_GEAR_PREFS);
  assert.deepEqual(
    parseGearPrefs(JSON.stringify({ diceSkin: 'golden', poolCueSkin: 'girly' })),
    { diceSkin: 'golden', poolCueSkin: 'girly', mirageMask: 'falcon', impostorChar: 'moustache' },
  );
  assert.deepEqual(
    parseGearPrefs(
      JSON.stringify({
        diceSkin: 'golden',
        poolCueSkin: 'girly',
        mirageMask: 'lion',
        impostorChar: 'carnival',
      }),
    ),
    { diceSkin: 'golden', poolCueSkin: 'girly', mirageMask: 'lion', impostorChar: 'carnival' },
  );
});
