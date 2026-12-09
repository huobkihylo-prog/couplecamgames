import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  POOL_CUES,
  getPoolCueById,
  isValidPoolCueId,
} from './poolCues';
import {
  getLocalPointerCoords,
  remapJoystickDelta,
  shouldAutoCssRotateLandscape,
} from '../hooks/useLandscapeMode';
import { TRANSLATIONS } from '../i18n/i18n';

describe('Pool 5-Cue Luxury Catalog', () => {
  it('provides exactly 5 distinct handcrafted cues with pure FR/EN/AR metadata', () => {
    assert.equal(POOL_CUES.length, 5);
    const ids = new Set(POOL_CUES.map((c) => c.id));
    assert.equal(ids.size, 5);

    const latinRegex = /[A-Za-z]/;
    for (const cue of POOL_CUES) {
      assert.equal(isValidPoolCueId(cue.id), true);
      assert.ok(cue.names.fr.length > 0);
      assert.ok(cue.names.en.length > 0);
      assert.ok(cue.names.ar.length > 0);
      assert.equal(latinRegex.test(cue.names.ar), false, `Arabic cue name leaked Latin: ${cue.names.ar}`);
      assert.equal(latinRegex.test(cue.subtitles.ar), false, `Arabic cue subtitle leaked Latin: ${cue.subtitles.ar}`);
    }
  });

  it('resolves valid cue IDs and safely falls back to classic_mahogany for unknown IDs', () => {
    assert.equal(getPoolCueById('pro_carbon').id, 'pro_carbon');
    assert.equal(getPoolCueById('royal_riad').id, 'royal_riad');
    assert.equal(getPoolCueById('unknown_cue' as never).id, 'classic_mahogany');
    assert.equal(isValidPoolCueId('bogus'), false);
  });
});

describe('Landscape Big-Screen Coordinate Remapping', () => {
  it('detects mobile portrait viewports cleanly and leaves desktop/landscape untouched', () => {
    assert.equal(shouldAutoCssRotateLandscape(390, 844, true), true);
    assert.equal(shouldAutoCssRotateLandscape(412, 915, true), true);
    assert.equal(shouldAutoCssRotateLandscape(390, 844, false), false);
    assert.equal(shouldAutoCssRotateLandscape(844, 390, true), false);
    assert.equal(shouldAutoCssRotateLandscape(1440, 900, true), false);
    assert.equal(shouldAutoCssRotateLandscape(1024, 1366, true), false);
  });

  it('maps unrotated local pointer coordinates directly', () => {
    const rect = { left: 100, top: 50, width: 800, height: 400 };
    const pt = getLocalPointerCoords(250, 175, rect, false);
    assert.deepEqual(pt, { x: 150, y: 125 });
  });

  it('maps clockwise 90-degree CSS-rotated pointer coordinates accurately across all 4 corners', () => {
    // Logical 844x390 element rotated +90deg occupies 390px wide x 844px tall on screen at (0, 0)
    const rect = { left: 0, top: 0, width: 390, height: 844 };
    // Visual top-left of rotated element is physical top-right (clientX=390, clientY=0) -> logical (0, 0)
    assert.deepEqual(getLocalPointerCoords(390, 0, rect, true), { x: 0, y: 0 });
    // Visual top-right of rotated element is physical bottom-right (clientX=390, clientY=844) -> logical (844, 0)
    assert.deepEqual(getLocalPointerCoords(390, 844, rect, true), { x: 844, y: 0 });
    // Visual bottom-left of rotated element is physical top-left (clientX=0, clientY=0) -> logical (0, 390)
    assert.deepEqual(getLocalPointerCoords(0, 0, rect, true), { x: 0, y: 390 });
    // Visual center (clientX=195, clientY=422) -> logical (422, 195)
    assert.deepEqual(getLocalPointerCoords(195, 422, rect, true), { x: 422, y: 195 });
  });

  it('remaps virtual joystick deltas accurately in both unrotated and 90-degree rotated modes', () => {
    assert.deepEqual(remapJoystickDelta(20, -10, false), { dx: 20, dy: -10 });
    // In 90deg clockwise rotation: dragging physically DOWN (+dy) moves visually RIGHT (+dx)
    assert.deepEqual(remapJoystickDelta(0, 30, true), { dx: 30, dy: -0 });
    // Dragging physically RIGHT (+dx) moves visually UP (-dy)
    assert.deepEqual(remapJoystickDelta(25, 0, true), { dx: 0, dy: -25 });
    // Dragging physically LEFT (-dx) moves visually DOWN (+dy)
    assert.deepEqual(remapJoystickDelta(-25, 0, true), { dx: 0, dy: 25 });
  });
});

describe('Pure FR / EN / AR Translations for Pool Cue Selector & Landscape Toggle', () => {
  it('defines all new keys cleanly with zero Latin leakage in Arabic', () => {
    const keys = [
      'poolCueSelectorBtn',
      'poolCueSelectorTitle',
      'poolCueSelectorSubtitle',
      'landscapeEnterRotate',
      'landscapeExitRotate',
    ] as const;

    const latinRegex = /[A-Za-z]/;
    for (const key of keys) {
      assert.ok(TRANSLATIONS.fr[key].length > 0, `Missing fr.${key}`);
      assert.ok(TRANSLATIONS.en[key].length > 0, `Missing en.${key}`);
      assert.ok(TRANSLATIONS.ar[key].length > 0, `Missing ar.${key}`);
      assert.equal(latinRegex.test(TRANSLATIONS.ar[key]), false, `Arabic ${key} leaked Latin`);
    }
  });
});
