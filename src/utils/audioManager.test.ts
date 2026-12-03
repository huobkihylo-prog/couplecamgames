import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AUDIO_MAX_MASTER_GAIN,
  AUDIO_PREFS_STORAGE_KEY,
  clampUnitVolume,
  computeEffectiveSfxGain,
  DEFAULT_AUDIO_PREFS,
  loadAudioPreferences,
  sanitizeAudioPreferences,
  saveAudioPreferences,
  type AudioStorageLike,
} from './audioManager';

function createMemoryStorage(): AudioStorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

test('computeEffectiveSfxGain caps output strictly at <= 0.30 and returns 0 when muted or zero volume', () => {
  assert.equal(AUDIO_MAX_MASTER_GAIN, 0.3);
  assert.equal(computeEffectiveSfxGain(1.0, false), 0.3);
  assert.equal(computeEffectiveSfxGain(2.5, false), 0.3);
  assert.equal(computeEffectiveSfxGain(0.5, false), 0.15);
  assert.equal(computeEffectiveSfxGain(0.75, true), 0);
  assert.equal(computeEffectiveSfxGain(0, false), 0);
  assert.equal(computeEffectiveSfxGain(-0.4, false), 0);
});

test('loadAudioPreferences and saveAudioPreferences round-trip under titrit_audio_prefs_v1 with safe defaults', () => {
  assert.equal(AUDIO_PREFS_STORAGE_KEY, 'titrit_audio_prefs_v1');
  const storage = createMemoryStorage();

  // Defaults when empty
  assert.deepEqual(loadAudioPreferences(storage), DEFAULT_AUDIO_PREFS);

  // Persists clean preferences
  const saved = saveAudioPreferences(
    {
      sfxVolume: 0.42,
      sfxMuted: true,
      voiceVolume: 0.85,
      voiceMuted: false,
      micMuted: true,
      selectedMicId: 'mic-usb-01',
    },
    storage,
  );
  assert.equal(saved.sfxVolume, 0.42);
  assert.equal(saved.sfxMuted, true);
  assert.equal(saved.voiceVolume, 0.85);
  assert.equal(saved.micMuted, true);
  assert.equal(saved.selectedMicId, 'mic-usb-01');

  const reloaded = loadAudioPreferences(storage);
  assert.deepEqual(reloaded, saved);
});

test('sanitizeAudioPreferences handles malformed JSON, out-of-range volumes, and non-boolean fields gracefully', () => {
  const storage = createMemoryStorage();
  storage.setItem(AUDIO_PREFS_STORAGE_KEY, '{broken-json');
  assert.deepEqual(loadAudioPreferences(storage), DEFAULT_AUDIO_PREFS);

  const sanitized = sanitizeAudioPreferences({
    sfxVolume: 99,
    sfxMuted: 'yes',
    voiceVolume: -3,
    voiceMuted: true,
    micMuted: null,
    selectedMicId: '  mic-123  ',
  });
  assert.equal(sanitized.sfxVolume, 1);
  assert.equal(sanitized.sfxMuted, false);
  assert.equal(sanitized.voiceVolume, 0);
  assert.equal(sanitized.voiceMuted, true);
  assert.equal(sanitized.micMuted, false);
  assert.equal(sanitized.selectedMicId, 'mic-123');
  assert.equal(clampUnitVolume(Number.NaN, 0.75), 0.75);
});
