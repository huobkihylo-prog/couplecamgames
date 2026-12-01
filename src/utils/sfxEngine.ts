import type { SoundboardItemId, ThrowableItemId } from '../types/duoplay';

export const REACTION_SFX_MUTE_STORAGE_KEY = 'titritgames_reaction_sfx_muted_v1';

/**
 * Standalone Pure Web Audio API Comedy Soundboard & Reaction SFX Engine.
 *
 * CRITICAL VOICE SAFETY:
 * - Uses its own isolated AudioContext strictly for synthesized short tones/noise.
 * - NEVER touches `remoteAudioRef`, NEVER attaches to WebRTC `MediaStream`,
 *   and caps master gain strictly at `<= 0.25` (`MAX_MASTER_GAIN = 0.22`) so voice calls stay crystal clear.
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
  const length = Math.floor(ctx.sampleRate * 1.6);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBufferCache = buffer;
  return buffer;
}

function createMasterBus(ctx: AudioContext): GainNode {
  const master = ctx.createGain();
  master.gain.setValueAtTime(MAX_MASTER_GAIN, ctx.currentTime);
  master.connect(ctx.destination);
  return master;
}

/**
 * 1. 'drumroll' (🥁): Realistic rapid snare roll — 18 short bandpass-filtered white noise hits
 * around 1200 Hz rising in crescendo over 1.1s, ended by a crisp final hit + bright cymbal.
 */
function synthDrumroll(ctx: AudioContext): void {
  const now = ctx.currentTime;
  const noise = getNoiseBuffer(ctx);
  const master = createMasterBus(ctx);

  const hits = 18;
  const rollDuration = 1.1;
  const step = rollDuration / hits;

  for (let i = 0; i < hits; i += 1) {
    const t = now + i * step;
    const progress = i / (hits - 1);

    // Snare wire burst (bandpass around 1200 Hz)
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const offset = (i * 0.07) % 0.8;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1150 + progress * 160, t);
    filter.Q.setValueAtTime(1.8, t);

    const gain = ctx.createGain();
    const peak = 0.14 + Math.pow(progress, 1.35) * 0.72;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.052);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t, offset, 0.06);

    // Subtle snare drumhead body thump (alternating stick accent)
    const body = ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(i % 2 === 0 ? 195 : 182, t);
    body.frequency.exponentialRampToValueAtTime(115, t + 0.036);
    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(0.0001, t);
    bodyGain.gain.exponentialRampToValueAtTime(peak * 0.35, t + 0.004);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    body.connect(bodyGain);
    bodyGain.connect(master);
    body.start(t);
    body.stop(t + 0.045);
  }

  // Final crisp snare accent + bright cymbal crash at 1.12s
  const endT = now + rollDuration + 0.02;

  const finalSnare = ctx.createBufferSource();
  finalSnare.buffer = noise;
  const snareBp = ctx.createBiquadFilter();
  snareBp.type = 'bandpass';
  snareBp.frequency.setValueAtTime(1250, endT);
  snareBp.Q.setValueAtTime(1.2, endT);
  const finalSnareGain = ctx.createGain();
  finalSnareGain.gain.setValueAtTime(0.0001, endT);
  finalSnareGain.gain.exponentialRampToValueAtTime(0.95, endT + 0.006);
  finalSnareGain.gain.exponentialRampToValueAtTime(0.0001, endT + 0.14);
  finalSnare.connect(snareBp);
  snareBp.connect(finalSnareGain);
  finalSnareGain.connect(master);
  finalSnare.start(endT, 0.2, 0.16);

  const cymbal = ctx.createBufferSource();
  cymbal.buffer = noise;
  const cymbalHp = ctx.createBiquadFilter();
  cymbalHp.type = 'highpass';
  cymbalHp.frequency.setValueAtTime(4200, endT);
  const cymbalGain = ctx.createGain();
  cymbalGain.gain.setValueAtTime(0.0001, endT);
  cymbalGain.gain.exponentialRampToValueAtTime(0.75, endT + 0.012);
  cymbalGain.gain.exponentialRampToValueAtTime(0.0001, endT + 0.52);
  cymbal.connect(cymbalHp);
  cymbalHp.connect(cymbalGain);
  cymbalGain.connect(master);
  cymbal.start(endT, 0.4, 0.55);
}

/**
 * 2. 'sad_trombone' (🎺): Classic descending "wah-wah-wah-waaaah" — 4 brassy sawtooth notes
 * smoothed via 900 Hz lowpass on exact frequencies Bb3 (233) -> A3 (220) -> Ab3 (207) -> G3 (196),
 * with the 4th note longer, sliding downward slightly with comedic vibrato.
 */
function synthSadTrombone(ctx: AudioContext): void {
  const now = ctx.currentTime;
  const master = createMasterBus(ctx);

  const notes = [
    { start: 0.0, dur: 0.29, freq: 233, endFreq: 229 }, // Bb3
    { start: 0.32, dur: 0.29, freq: 220, endFreq: 216 }, // A3
    { start: 0.64, dur: 0.29, freq: 207, endFreq: 203 }, // Ab3
    { start: 0.96, dur: 0.72, freq: 196, endFreq: 182 }, // G3 sliding gently downward
  ];

  notes.forEach((n, idx) => {
    const t = now + n.start;
    const isLast = idx === notes.length - 1;

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(n.freq, t);
    if (isLast) {
      osc.frequency.setValueAtTime(n.freq, t + 0.14);
      osc.frequency.exponentialRampToValueAtTime(n.endFreq, t + n.dur);
    } else {
      osc.frequency.linearRampToValueAtTime(n.endFreq, t + n.dur);
    }

    // Subtle harmonic brass warmth
    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(n.freq * 2, t);
    osc2.frequency.linearRampToValueAtTime(n.endFreq * 2, t + n.dur);

    // Comedic vibrato on the drawn-out 4th note
    if (isLast) {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(5.6, t);
      lfoGain.gain.setValueAtTime(4.2, t);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(t + 0.12);
      lfo.stop(t + n.dur + 0.02);
    }

    // Brassy lowpass filter centered at 900 Hz ("wah" envelope)
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(460, t);
    filter.frequency.exponentialRampToValueAtTime(900, t + 0.07);
    filter.frequency.exponentialRampToValueAtTime(isLast ? 380 : 560, t + n.dur);
    filter.Q.setValueAtTime(2.6, t);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.22, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.88, t + 0.04);
    gain.gain.setValueAtTime(0.82, t + n.dur * 0.72);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + n.dur);

    osc.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(gain);
    gain.connect(master);

    osc.start(t);
    osc2.start(t);
    osc.stop(t + n.dur + 0.03);
    osc2.stop(t + n.dur + 0.03);
  });
}

/**
 * 3. 'applause' (👏): Realistic burst of applause — 22 brief ~35 ms claps of bandpass-filtered
 * noise (1500–2200 Hz) randomly staggered across 1.4s with smooth swell-in and fade-out envelope.
 */
function synthApplause(ctx: AudioContext): void {
  const now = ctx.currentTime;
  const noise = getNoiseBuffer(ctx);
  const master = createMasterBus(ctx);

  const clapCount = 22;
  const totalDuration = 1.4;
  // Deterministic-yet-organic jitter offsets so claps sound natural and never like continuous noise
  const jitterPattern = [0.0, 0.024, -0.016, 0.031, -0.011, 0.019, -0.022, 0.028];

  for (let i = 0; i < clapCount; i += 1) {
    const progress = i / (clapCount - 1);
    const baseTime = progress * (totalDuration - 0.06);
    const jitter = jitterPattern[i % jitterPattern.length] + (Math.random() - 0.5) * 0.018;
    const t = Math.max(now, now + baseTime + jitter);

    // Smooth bell swell-in & fade-out envelope across the 1.4s applause burst
    const swell = Math.sin(Math.pow(progress, 0.85) * Math.PI);
    const peak = Math.max(0.18, swell * 0.88);

    const src = ctx.createBufferSource();
    src.buffer = noise;
    const bufferOffset = (i * 0.061) % 1.1;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1500 + ((i * 173) % 700), t); // 1500–2200 Hz
    bp.Q.setValueAtTime(2.4, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(master);
    src.start(t, bufferOffset, 0.042);
  }
}

/**
 * 4. 'cha_ching' (💰): Crisp 40 ms metallic cash-drawer click immediately followed by a
 * crystalline double bell chime: B5 (987 Hz) then E6 (1318 Hz) in sine + bright harmonic over 0.7s.
 */
function synthChaChing(ctx: AudioContext): void {
  const now = ctx.currentTime;
  const noise = getNoiseBuffer(ctx);
  const master = createMasterBus(ctx);

  // 1) Dry 40 ms metallic cash-drawer click
  const click = ctx.createBufferSource();
  click.buffer = noise;
  const clickBp = ctx.createBiquadFilter();
  clickBp.type = 'bandpass';
  clickBp.frequency.setValueAtTime(2900, now);
  clickBp.Q.setValueAtTime(2.2, now);
  const clickGain = ctx.createGain();
  clickGain.gain.setValueAtTime(0.0001, now);
  clickGain.gain.exponentialRampToValueAtTime(0.75, now + 0.004);
  clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
  click.connect(clickBp);
  clickBp.connect(clickGain);
  clickGain.connect(master);
  click.start(now, 0, 0.045);

  // 2) Crystalline double bell ring: B5 (987 Hz) -> E6 (1318 Hz) + bright harmonic overtone
  const chimes = [
    { start: 0.045, freq: 987, dur: 0.28, vol: 0.78 }, // B5
    { start: 0.045, freq: 987 * 2, dur: 0.2, vol: 0.24 }, // B6 shimmer
    { start: 0.135, freq: 1318, dur: 0.565, vol: 0.92 }, // E6 (finishes smoothly at ~0.70s)
    { start: 0.135, freq: 1318 * 2, dur: 0.42, vol: 0.3 }, // E7 bright harmonic
    { start: 0.135, freq: 1318 * 3, dur: 0.25, vol: 0.12 }, // metallic bell overtone
  ];

  for (const c of chimes) {
    const t = now + c.start;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(c.freq, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(c.vol, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + c.dur);

    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + c.dur + 0.02);
  }
}

/**
 * 5. 'evil_laugh' (😈): Staccato mischievous laugh ("Mou-ha-ha-ha-ha!") — 5 descending staccato
 * syllables (360 -> 310 -> 270 -> 235 -> 195 Hz, 110 ms each) using triangle/sawtooth waves
 * shaped through a vocal formant filter with subtle vibrato.
 */
function synthEvilLaugh(ctx: AudioContext): void {
  const now = ctx.currentTime;
  const master = createMasterBus(ctx);

  const syllables = [
    { start: 0.0, freq: 360, endFreq: 335, dur: 0.11 },
    { start: 0.145, freq: 310, endFreq: 288, dur: 0.11 },
    { start: 0.29, freq: 270, endFreq: 250, dur: 0.11 },
    { start: 0.435, freq: 235, endFreq: 215, dur: 0.11 },
    { start: 0.58, freq: 195, endFreq: 175, dur: 0.14 },
  ];

  for (const s of syllables) {
    const t = now + s.start;

    // Layered triangle + sawtooth for expressive cartoon vocal edge
    const tri = ctx.createOscillator();
    tri.type = 'triangle';
    tri.frequency.setValueAtTime(s.freq, t);
    tri.frequency.exponentialRampToValueAtTime(s.endFreq, t + s.dur);

    const saw = ctx.createOscillator();
    saw.type = 'sawtooth';
    saw.frequency.setValueAtTime(s.freq, t);
    saw.frequency.exponentialRampToValueAtTime(s.endFreq, t + s.dur);

    const sawMix = ctx.createGain();
    sawMix.gain.setValueAtTime(0.42, t);

    // Subtle comedic vibrato per syllable
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.setValueAtTime(14, t);
    lfoGain.gain.setValueAtTime(6.5, t);
    lfo.connect(lfoGain);
    lfoGain.connect(tri.frequency);
    lfoGain.connect(saw.frequency);

    // Vocal "ha" formant filter
    const formant = ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(760, t);
    formant.frequency.exponentialRampToValueAtTime(640, t + s.dur);
    formant.Q.setValueAtTime(2.8, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.95, t + 0.016);
    gain.gain.setValueAtTime(0.72, t + s.dur * 0.6);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + s.dur);

    tri.connect(formant);
    saw.connect(sawMix);
    sawMix.connect(formant);
    formant.connect(gain);
    gain.connect(master);

    lfo.start(t);
    tri.start(t);
    saw.start(t);
    lfo.stop(t + s.dur + 0.02);
    tri.stop(t + s.dur + 0.02);
    saw.stop(t + s.dur + 0.02);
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
 * Plays one of the 5 comedy soundboard effects using strict 1-for-1 key matching
 * (volume strictly capped <= 0.25, isolated from WebRTC audio).
 */
export function playSoundboardSfx(item: SoundboardItemId): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    switch (item) {
      case 'drumroll':
        synthDrumroll(ctx);
        break;
      case 'sad_trombone':
        synthSadTrombone(ctx);
        break;
      case 'applause':
        synthApplause(ctx);
        break;
      case 'cha_ching':
        synthChaChing(ctx);
        break;
      case 'evil_laugh':
        synthEvilLaugh(ctx);
        break;
    }
  } catch {
    // Ignore audio context edge errors
  }
}
