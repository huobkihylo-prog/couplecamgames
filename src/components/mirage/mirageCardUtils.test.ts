import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MIRAGE_FLIP_STAGE1_MS,
  MIRAGE_FLIP_STAGE2_MS,
  resolveMirageCardRenderSide,
} from './mirageCardUtils';
import {
  areSpeakingMapsEqual,
  getMicAudioConstraints,
} from '../../services/voiceCallLogic';

describe('MirageCard zero-DOM-leak guard', () => {
  it('strictly renders back-only whenever faceDown is true (even if type & displaySide=front)', () => {
    assert.equal(resolveMirageCardRenderSide(true, 'back', 'sun'), 'back');
    assert.equal(resolveMirageCardRenderSide(true, 'front', 'crown'), 'back');
    assert.equal(resolveMirageCardRenderSide(true, 'front', undefined), 'back');
  });

  it('strictly renders back-only whenever card type is omitted', () => {
    assert.equal(resolveMirageCardRenderSide(false, 'front', undefined), 'back');
    assert.equal(resolveMirageCardRenderSide(false, 'back', undefined), 'back');
  });

  it('keeps back mounted during Stage 1 of the two-stage 3D flip until 90deg midpoint swap', () => {
    assert.equal(resolveMirageCardRenderSide(false, 'back', 'moon'), 'back');
    assert.equal(resolveMirageCardRenderSide(false, 'front', 'moon'), 'front');
    assert.ok(MIRAGE_FLIP_STAGE1_MS >= 160 && MIRAGE_FLIP_STAGE1_MS <= 260);
    assert.ok(MIRAGE_FLIP_STAGE2_MS >= 200 && MIRAGE_FLIP_STAGE2_MS <= 320);
  });
});

describe('Voice zero-pause mic constraints & speaking map equality', () => {
  it('enables mono 48kHz echo/noise/gain cancellation constraints', () => {
    const c = getMicAudioConstraints();
    assert.equal(c.channelCount, 1);
    assert.deepEqual(c.sampleRate, { ideal: 48000 });
    assert.equal(c.echoCancellation, true);
    assert.equal(c.noiseSuppression, true);
    assert.equal(c.autoGainControl, true);
  });

  it('detects unchanged speaking maps to avoid redundant React re-renders', () => {
    assert.equal(areSpeakingMapsEqual({}, {}), true);
    assert.equal(areSpeakingMapsEqual({ 1: false, 2: true }, { 1: false, 2: true }), true);
    assert.equal(areSpeakingMapsEqual({ 1: false, 2: true }, { 1: true, 2: true }), false);
    assert.equal(areSpeakingMapsEqual({ 1: false }, { 1: false, 2: false }), false);
  });
});
