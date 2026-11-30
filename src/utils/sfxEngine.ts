import type { SoundboardItemId, ThrowableItemId } from '../types/duoplay';

export const REACTION_SFX_MUTE_STORAGE_KEY = 'titritgames_reaction_sfx_muted_v1';

/**
 * Standalone Pure Web Audio API Comedy Soundboard & Reaction SFX Engine.
 *
 * CRITICAL VOICE SAFETY:
 * - Uses its own isolated AudioContext strictly for synthesized short tones/noise.
 * - NEVER touches `remoteAudioRef`, NEVER attaches to WebRTC `MediaStream`,
 *   and caps master gain strictly at `<= 0.25` so voice calls stay crystal clear.
 */
const MAX_MASTER_GAIN = 0.22;

let sharedCtx: AudioContext | null = null;
let noiseBufferCache: AudioBuffer | null = null;

export function loadReactionSfxMuted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(REACTION_SFX_MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveReactionSfxMuted(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(REACTION_SFX_MUTE_STORAGE_KEY, muted ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (loadReactionSfxMuted()) return null;

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  try {
    if (!sharedCtx || sharedCtx.state === 'closed') {
      sharedCtx = new AudioCtx();
      noiseBufferCache = null;
    }
    if (sharedCtx.state === 'suspended') {
      void sharedCtx.resume().catch(() => {});
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBufferCache && noiseBufferCache.sampleRate === ctx.sampleRate) {
    return noiseBufferCache;
  }
  const length = Math.floor(ctx.sampleRate * 1.4);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBufferCache = buffer;
  return buffer;
}

/**
 * 1. Drumroll: rapid crescendo filtered snare hits ending with a crisp cymbal crash.
 */
function synthDrumroll(ctx: AudioContext): void {
  const now = ctx.currentTime;
  const noise = getNoiseBuffer(ctx);
  const hits = 14;
  for (let i = 0; i < hits; i += 1) {
    const t = now + i * 0.065;
    const progress = i / (hits - 1);
    const src = ctx.createBufferSource();
    src.buffer = noise;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100 + progress * 450, t);
    filter.Q.setValueAtTime(1.6, t);

    const gain = ctx.createGain();
    const peak = Math.min(MAX_MASTER_GAIN, 0.05 + progress * 0.13);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.058);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t);
    src.stop(t + 0.065);
  }

  // Final soft crash accent
  const endT = now + hits * 0.065;
  const crash = ctx.createBufferSource();
  crash.buffer = noise;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(3400, endT);
  const crashGain = ctx.createGain();
  crashGain.gain.setValueAtTime(0.0001, endT);
  crashGain.gain.exponentialRampToValueAtTime(0.18, endT + 0.015);
  crashGain.gain.exponentialRampToValueAtTime(0.0001, endT + 0.45);
  crash.connect(hp);
  hp.connect(crashGain);
  crashGain.connect(ctx.destination);
  crash.start(endT);
  crash.stop(endT + 0.48);
}

/**
 * 2. Sad Trombone: classic descending "wah-wah-wah-waaaah" with brassy lowpass & vibrato.
 */
function synthTrombone(ctx: AudioContext): void {
  const now = ctx.currentTime;
  const notes = [
    { start: 0.0, dur: 0.28, freq: 311.13, endFreq: 304 }, // Eb4
    { start: 0.3, dur: 0.28, freq: 293.66, endFreq: 287 }, // D4
    { start: 0.6, dur: 0.28, freq: 277.18, endFreq: 270 }, // Db4
    { start: 0.9, dur: 0.68, freq: 261.63, endFreq: 233.08 }, // C4 sliding down to Bb3
  ];

  notes.forEach((n, idx) => {
    const t = now + n.start;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(n.freq, t);
    osc.frequency.linearRampToValueAtTime(n.endFreq, t + n.dur);

    // Subtle comedic vibrato on the final drawn-out note
    if (idx === notes.length - 1) {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(6.2, t);
      lfoGain.gain.setValueAtTime(4.5, t);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(t + 0.12);
      lfo.stop(t + n.dur);
    }

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(980, t);
    filter.frequency.exponentialRampToValueAtTime(420, t + n.dur);
    filter.Q.setValueAtTime(3.2, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.16, t + 0.04);
    gain.gain.setValueAtTime(0.15, t + n.dur * 0.72);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + n.dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + n.dur + 0.03);
  });
}

/**
 * 3. Applause: warm staggered filtered clap bursts.
 */
function synthApplause(ctx: AudioContext): void {
  const now = ctx.currentTime;
  const noise = getNoiseBuffer(ctx);
  const clapCount = 16;

  for (let i = 0; i < clapCount; i += 1) {
    const t = now + i * 0.072 + (i % 3) * 0.015;
    const envelope = Math.sin(((i + 1) / (clapCount + 1)) * Math.PI);
    const src = ctx.createBufferSource();
    src.buffer = noise;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1150 + (i % 4) * 260, t);
    bp.Q.setValueAtTime(1.4, t);

    const gain = ctx.createGain();
    const peak = Math.min(MAX_MASTER_GAIN, Math.max(0.04, envelope * 0.17));
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    src.start(t);
    src.stop(t + 0.11);
  }
}

/**
 * 4. Cha-Ching: mechanical cash drawer click + bright dual metallic bell chime.
 */
function synthChaChing(ctx: AudioContext): void {
  const now = ctx.currentTime;
  const noise = getNoiseBuffer(ctx);

  // Brief mechanical drawer click
  const click = ctx.createBufferSource();
  click.buffer = noise;
  const clickFilter = ctx.createBiquadFilter();
  clickFilter.type = 'bandpass';
  clickFilter.frequency.setValueAtTime(2400, now);
  const clickGain = ctx.createGain();
  clickGain.gain.setValueAtTime(0.0001, now);
  clickGain.gain.exponentialRampToValueAtTime(0.14, now + 0.006);
  clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
  click.connect(clickFilter);
  clickFilter.connect(clickGain);
  clickGain.connect(ctx.destination);
  click.start(now);
  click.stop(now + 0.05);

  // Bright twin bell partials
  const bells = [
    { start: 0.05, freq: 1567.98, dur: 0.35, vol: 0.13 }, // G6
    { start: 0.13, freq: 2093.0, dur: 0.62, vol: 0.17 }, // C7
    { start: 0.13, freq: 4186.01, dur: 0.42, vol: 0.07 }, // C8 shimmer
  ];

  for (const b of bells) {
    const t = now + b.start;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(b.freq, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(Math.min(MAX_MASTER_GAIN, b.vol), t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + b.dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + b.dur + 0.02);
  }
}

/**
 * 5. Evil Laugh: playful cartoon staccato synth bounce ("mua-ha-ha-ha!").
 */
function synthEvilLaugh(ctx: AudioContext): void {
  const now = ctx.currentTime;
  const syllables = [
    { start: 0.0, freq: 392, endFreq: 330, dur: 0.11 },
    { start: 0.14, freq: 370, endFreq: 311, dur: 0.11 },
    { start: 0.28, freq: 349, endFreq: 294, dur: 0.11 },
    { start: 0.42, freq: 330, endFreq: 262, dur: 0.12 },
    { start: 0.57, freq: 311, endFreq: 220, dur: 0.18 },
  ];

  for (const s of syllables) {
    const t = now + s.start;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(s.freq, t);
    osc.frequency.exponentialRampToValueAtTime(s.endFreq, t + s.dur);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(780, t);
    filter.Q.setValueAtTime(2.2, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.18, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + s.dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + s.dur + 0.02);
  }
}

/**
 * Soft whoosh/pop when a throwable impacts an opponent avatar pill.
 */
export function playThrowableImpactSfx(item: ThrowableItemId): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    if (item === 'tomato') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.14);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    } else if (item === 'crown' || item === 'rose') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.16);
      gain.gain.setValueAtTime(0.13, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.11);
      gain.gain.setValueAtTime(0.13, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    }
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  } catch {
    // Ignore synth errors on locked audio devices
  }
}

/**
 * Plays one of the 5 comedy soundboard effects (volume strictly capped <= 0.25).
 */
export function playSoundboardSfx(item: SoundboardItemId): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    switch (item) {
      case 'drumroll':
        synthDrumroll(ctx);
        break;
      case 'trombone':
        synthTrombone(ctx);
        break;
      case 'applause':
        synthApplause(ctx);
        break;
      case 'chaching':
        synthChaChing(ctx);
        break;
      case 'evillaugh':
        synthEvilLaugh(ctx);
        break;
    }
  } catch {
    // Ignore audio context edge errors
  }
}
