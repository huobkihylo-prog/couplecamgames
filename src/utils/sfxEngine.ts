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
export const MAX_REACTION_MASTER_GAIN = 0.22;
const MAX_MASTER_GAIN = MAX_REACTION_MASTER_GAIN;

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
 * Realistic, wet, comical 3-stage 3D cartoon TOMATO SPLAT synthesized via Web Audio API
 * (strictly capped <= 0.25 gain, completely isolated from WebRTC voice audio, respects mute).
 *
 * 1. Attack / Slap (0–15ms): low-mid thud (220 Hz bandpass noise + pitch-dropped sine 260 -> 80 Hz)
 * 2. Wet Burst & Splat (15–220ms): juicy squelch (FM-modulated bandpass noise 600–1800 Hz + pulpy tear)
 * 3. Droplet Scatter (100–350ms): 7 randomized high-frequency popping micro-droplets (2000–3500 Hz)
 */
export function playTomatoSplat(overrideCtx?: AudioContext): void {
  const ctx = overrideCtx ?? getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const noise = getNoiseBuffer(ctx);
    const master = createMasterBus(ctx);

    // 1) ATTACK / SLAP (0–15ms): Percussive low-mid slap + meaty fruit impact thud
    const slapNoise = ctx.createBufferSource();
    slapNoise.buffer = noise;
    const slapBp = ctx.createBiquadFilter();
    slapBp.type = 'bandpass';
    slapBp.frequency.setValueAtTime(220, now);
    slapBp.Q.setValueAtTime(1.5, now);

    const slapNoiseGain = ctx.createGain();
    slapNoiseGain.gain.setValueAtTime(0.0001, now);
    slapNoiseGain.gain.linearRampToValueAtTime(0.95, now + 0.003);
    slapNoiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);

    slapNoise.connect(slapBp);
    slapBp.connect(slapNoiseGain);
    slapNoiseGain.connect(master);
    slapNoise.start(now, 0.02, 0.03);

    const thudOsc = ctx.createOscillator();
    thudOsc.type = 'sine';
    thudOsc.frequency.setValueAtTime(260, now);
    thudOsc.frequency.exponentialRampToValueAtTime(80, now + 0.048);

    const thudGain = ctx.createGain();
    thudGain.gain.setValueAtTime(0.0001, now);
    thudGain.gain.linearRampToValueAtTime(0.92, now + 0.004);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

    thudOsc.connect(thudGain);
    thudGain.connect(master);
    thudOsc.start(now);
    thudOsc.stop(now + 0.06);

    // 2) WET BURST & SPLAT (15–220ms): Juicy FM-modulated squelch tearing open ripe pulp
    const wetStart = now + 0.015;
    const wetEnd = now + 0.22;

    const wetNoise = ctx.createBufferSource();
    wetNoise.buffer = noise;

    const wetBp = ctx.createBiquadFilter();
    wetBp.type = 'bandpass';
    wetBp.frequency.setValueAtTime(1650, wetStart);
    wetBp.frequency.exponentialRampToValueAtTime(720, wetStart + 0.065);
    wetBp.frequency.exponentialRampToValueAtTime(1420, wetStart + 0.12);
    wetBp.frequency.exponentialRampToValueAtTime(600, wetEnd);
    wetBp.Q.setValueAtTime(3.1, wetStart);

    // Rapid liquid squelch FM modulation on the bandpass center frequency
    const squelchLfo = ctx.createOscillator();
    squelchLfo.type = 'sine';
    squelchLfo.frequency.setValueAtTime(38, wetStart);
    squelchLfo.frequency.exponentialRampToValueAtTime(19, wetEnd);
    const squelchLfoDepth = ctx.createGain();
    squelchLfoDepth.gain.setValueAtTime(420, wetStart);
    squelchLfoDepth.gain.exponentialRampToValueAtTime(95, wetEnd);
    squelchLfo.connect(squelchLfoDepth);
    squelchLfoDepth.connect(wetBp.frequency);

    const wetGain = ctx.createGain();
    wetGain.gain.setValueAtTime(0.0001, wetStart);
    wetGain.gain.linearRampToValueAtTime(0.95, wetStart + 0.018);
    wetGain.gain.setValueAtTime(0.76, wetStart + 0.085);
    wetGain.gain.exponentialRampToValueAtTime(0.0001, wetEnd + 0.025);

    wetNoise.connect(wetBp);
    wetBp.connect(wetGain);
    wetGain.connect(master);

    squelchLfo.start(wetStart);
    wetNoise.start(wetStart, 0.14, 0.24);
    squelchLfo.stop(wetEnd + 0.03);

    // Secondary wet skin-rip harmonic layer (600–1800 Hz sticky burst)
    const tearNoise = ctx.createBufferSource();
    tearNoise.buffer = noise;
    const tearBp = ctx.createBiquadFilter();
    tearBp.type = 'bandpass';
    tearBp.frequency.setValueAtTime(920, wetStart + 0.01);
    tearBp.frequency.exponentialRampToValueAtTime(1780, wetStart + 0.075);
    tearBp.frequency.exponentialRampToValueAtTime(640, wetEnd);
    tearBp.Q.setValueAtTime(4.2, wetStart);

    const tearGain = ctx.createGain();
    tearGain.gain.setValueAtTime(0.0001, wetStart + 0.008);
    tearGain.gain.linearRampToValueAtTime(0.55, wetStart + 0.032);
    tearGain.gain.exponentialRampToValueAtTime(0.0001, wetEnd);

    tearNoise.connect(tearBp);
    tearBp.connect(tearGain);
    tearGain.connect(master);
    tearNoise.start(wetStart + 0.008, 0.42, 0.21);

    // 3) DROPLET SCATTER (100–350ms): Randomized high-frequency wet splatter micro-pops (2000–3500 Hz)
    const dropletOffsets = [0.1, 0.132, 0.168, 0.205, 0.242, 0.285, 0.326];
    dropletOffsets.forEach((baseOffset, idx) => {
      const jitter = (Math.random() - 0.5) * 0.014;
      const t = now + Math.max(0.1, Math.min(0.34, baseOffset + jitter));
      const freq = 2050 + Math.random() * 1400; // 2050–3450 Hz
      const fadeProgress = idx / (dropletOffsets.length - 1);
      const peak = (0.42 - fadeProgress * 0.26) * (0.85 + Math.random() * 0.3);

      // Tiny crisp wet splatter noise pop
      const dropSrc = ctx.createBufferSource();
      dropSrc.buffer = noise;
      const dropBp = ctx.createBiquadFilter();
      dropBp.type = 'bandpass';
      dropBp.frequency.setValueAtTime(freq, t);
      dropBp.Q.setValueAtTime(5.4, t);

      const dropGain = ctx.createGain();
      dropGain.gain.setValueAtTime(0.0001, t);
      dropGain.gain.exponentialRampToValueAtTime(Math.max(0.06, peak), t + 0.004);
      dropGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.022);

      dropSrc.connect(dropBp);
      dropBp.connect(dropGain);
      dropGain.connect(master);
      dropSrc.start(t, (idx * 0.11) % 0.9, 0.028);

      // Micro bubble-blip accent on alternating droplets for juicy comic realism
      if (idx % 2 === 0) {
        const blip = ctx.createOscillator();
        blip.type = 'sine';
        blip.frequency.setValueAtTime(freq * 0.72, t);
        blip.frequency.exponentialRampToValueAtTime(Math.min(3500, freq * 0.96), t + 0.016);
        const blipGain = ctx.createGain();
        blipGain.gain.setValueAtTime(0.0001, t);
        blipGain.gain.exponentialRampToValueAtTime(Math.max(0.04, peak * 0.55), t + 0.003);
        blipGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.018);
        blip.connect(blipGain);
        blipGain.connect(master);
        blip.start(t);
        blip.stop(t + 0.022);
      }
    });
  } catch {
    // Ignore synth errors on locked audio devices
  }
}

/**
 * Soft whoosh/pop when a throwable impacts an opponent avatar pill.
 * Tomato uses the full realistic 3-stage wet squish synthesis (`playTomatoSplat`).
 */
export function playThrowableImpactSfx(item: ThrowableItemId): void {
  if (item === 'tomato') {
    playTomatoSplat();
    return;
  }

  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    if (item === 'crown' || item === 'rose') {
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

/**
 * Helper for billiards audio context that respects local game SFX mute (passed in)
 * while staying strictly isolated from WebRTC remoteAudioRef and capped <= 0.22.
 */
function getPoolAudioContext(muted: boolean): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;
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

/** Soft leather cue-tip strike scaled by normalized shot power (0..1). */
export function playPoolCueStrike(power: number, muted = false): void {
  const ctx = getPoolAudioContext(muted);
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const p = Math.max(0.08, Math.min(1, power));
    const master = ctx.createGain();
    master.gain.setValueAtTime(Math.min(MAX_MASTER_GAIN, 0.08 + p * 0.13), now);
    master.connect(ctx.destination);

    // Crisp woody leather transient
    const noise = ctx.createBufferSource();
    noise.buffer = getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(920 + p * 520, now);
    bp.Q.setValueAtTime(2.6, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, now);
    ng.gain.exponentialRampToValueAtTime(0.85, now + 0.003);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);
    noise.connect(bp);
    bp.connect(ng);
    ng.connect(master);
    noise.start(now, 0.02, 0.055);

    // Warm shaft thump
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210 + p * 85, now);
    osc.frequency.exponentialRampToValueAtTime(86, now + 0.055);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, now);
    og.gain.exponentialRampToValueAtTime(0.6, now + 0.004);
    og.gain.exponentialRampToValueAtTime(0.0001, now + 0.062);
    osc.connect(og);
    og.connect(master);
    osc.start(now);
    osc.stop(now + 0.07);
  } catch {
    // Ignore locked audio context errors
  }
}

let lastClackAtMs = 0;

/** Crisp ivory ball-to-ball clack with pitch & loudness dynamically scaled by collision velocity. */
export function playPoolBallClack(speed: number, muted = false): void {
  const ctx = getPoolAudioContext(muted);
  if (!ctx) return;
  const nowMs = Date.now();
  if (nowMs - lastClackAtMs < 18) return;
  lastClackAtMs = nowMs;

  try {
    const now = ctx.currentTime;
    const norm = Math.max(0.06, Math.min(1, speed / 900));
    const master = ctx.createGain();
    master.gain.setValueAtTime(Math.min(MAX_MASTER_GAIN, 0.03 + norm * 0.18), now);
    master.connect(ctx.destination);

    // High resonant phenolic/ivory click harmonic pair
    const freqs = [2450 + norm * 720, 4120 + norm * 940];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, now + 0.028);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(idx === 0 ? 0.85 : 0.45, now + 0.0015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
      osc.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + 0.036);
    });

    // Micro impact crack noise burst
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(3100, now);
    hp.Q.setValueAtTime(1.8, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, now);
    ng.gain.exponentialRampToValueAtTime(0.55, now + 0.0015);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);
    src.connect(hp);
    hp.connect(ng);
    ng.connect(master);
    src.start(now, (nowMs % 100) * 0.005, 0.025);
  } catch {
    // Ignore locked audio errors
  }
}

let lastCushionAtMs = 0;

/** Dull muted rubber cushion bounce scaled by impact speed. */
export function playPoolCushionThud(speed: number, muted = false): void {
  const ctx = getPoolAudioContext(muted);
  if (!ctx) return;
  const nowMs = Date.now();
  if (nowMs - lastCushionAtMs < 32) return;
  lastCushionAtMs = nowMs;

  try {
    const now = ctx.currentTime;
    const norm = Math.max(0.06, Math.min(1, speed / 820));
    const master = ctx.createGain();
    master.gain.setValueAtTime(Math.min(MAX_MASTER_GAIN, 0.025 + norm * 0.14), now);
    master.connect(ctx.destination);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(132 + norm * 42, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.065);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.9, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + 0.085);
  } catch {
    // Ignore locked audio errors
  }
}

let lastJawAtMs = 0;

/** Crisp pocket jaw knuckle knock when a ball rattles off the rounded rail entry jaws. */
export function playPoolJawRattle(speed: number, muted = false): void {
  const ctx = getPoolAudioContext(muted);
  if (!ctx) return;
  const nowMs = Date.now();
  if (nowMs - lastJawAtMs < 24) return;
  lastJawAtMs = nowMs;

  try {
    const now = ctx.currentTime;
    const norm = Math.max(0.08, Math.min(1, speed / 760));
    const master = ctx.createGain();
    master.gain.setValueAtTime(Math.min(MAX_MASTER_GAIN, 0.04 + norm * 0.16), now);
    master.connect(ctx.destination);

    // Dense rubber-backed hardwood jaw knock
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(265 + norm * 95, now);
    osc.frequency.exponentialRampToValueAtTime(98, now + 0.048);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, now);
    og.gain.exponentialRampToValueAtTime(0.88, now + 0.003);
    og.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(og);
    og.connect(master);
    osc.start(now);
    osc.stop(now + 0.06);

    // Crisp rim click transient
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1450 + norm * 500, now);
    bp.Q.setValueAtTime(2.6, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, now);
    ng.gain.exponentialRampToValueAtTime(0.55, now + 0.002);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.026);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(master);
    src.start(now, (nowMs % 70) * 0.007, 0.032);
  } catch {
    // Ignore locked audio errors
  }
}

/**
 * Lifelike 3-stage pocket drop sequence (strictly capped <= 0.22 gain, isolated from WebRTC):
 * 1. 0ms: Soft wood/rubber pocket rim knock as the ball tips over the slate lip
 * 2. ~140ms: Muffled leather-net thud as it hits the pocket cup
 * 3. ~260ms: Subtle hollow wooden return-rail rattle taps
 */
export function playPoolPocketDrop(muted = false, entrySpeed = 360): void {
  const ctx = getPoolAudioContext(muted);
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const norm = Math.max(0.25, Math.min(1, entrySpeed / 700));
    const master = ctx.createGain();
    master.gain.setValueAtTime(Math.min(MAX_MASTER_GAIN, 0.14 + norm * 0.08), now);
    master.connect(ctx.destination);

    // 1) 0ms: Soft wood/rubber pocket rim knock
    const rimNoise = ctx.createBufferSource();
    rimNoise.buffer = getNoiseBuffer(ctx);
    const rimBp = ctx.createBiquadFilter();
    rimBp.type = 'bandpass';
    rimBp.frequency.setValueAtTime(860 + norm * 240, now);
    rimBp.Q.setValueAtTime(2.1, now);
    const rimNg = ctx.createGain();
    rimNg.gain.setValueAtTime(0.0001, now);
    rimNg.gain.exponentialRampToValueAtTime(0.62, now + 0.003);
    rimNg.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);
    rimNoise.connect(rimBp);
    rimBp.connect(rimNg);
    rimNg.connect(master);
    rimNoise.start(now, 0.05, 0.05);

    const rimOsc = ctx.createOscillator();
    rimOsc.type = 'triangle';
    rimOsc.frequency.setValueAtTime(240 + norm * 45, now);
    rimOsc.frequency.exponentialRampToValueAtTime(118, now + 0.045);
    const rimOg = ctx.createGain();
    rimOg.gain.setValueAtTime(0.0001, now);
    rimOg.gain.exponentialRampToValueAtTime(0.54, now + 0.004);
    rimOg.gain.exponentialRampToValueAtTime(0.0001, now + 0.052);
    rimOsc.connect(rimOg);
    rimOg.connect(master);
    rimOsc.start(now);
    rimOsc.stop(now + 0.06);

    // 2) ~140ms: Muffled leather-net cup thud
    const netT = now + 0.14;
    const cup = ctx.createOscillator();
    cup.type = 'sine';
    cup.frequency.setValueAtTime(148 + norm * 24, netT);
    cup.frequency.exponentialRampToValueAtTime(56, netT + 0.115);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.0001, netT);
    cg.gain.exponentialRampToValueAtTime(0.92, netT + 0.008);
    cg.gain.exponentialRampToValueAtTime(0.0001, netT + 0.13);
    cup.connect(cg);
    cg.connect(master);
    cup.start(netT);
    cup.stop(netT + 0.14);

    const leatherNoise = ctx.createBufferSource();
    leatherNoise.buffer = getNoiseBuffer(ctx);
    const leatherLp = ctx.createBiquadFilter();
    leatherLp.type = 'lowpass';
    leatherLp.frequency.setValueAtTime(480, netT);
    const lng = ctx.createGain();
    lng.gain.setValueAtTime(0.0001, netT);
    lng.gain.exponentialRampToValueAtTime(0.55, netT + 0.006);
    lng.gain.exponentialRampToValueAtTime(0.0001, netT + 0.075);
    leatherNoise.connect(leatherLp);
    leatherLp.connect(lng);
    lng.connect(master);
    leatherNoise.start(netT, 0.22, 0.09);

    // 3) ~260ms: Hollow wooden drop & return-rail rattle taps
    [
      { offset: 0.26, f0: 440, f1: 210, vol: 0.46 },
      { offset: 0.345, f0: 350, f1: 180, vol: 0.32 },
    ].forEach(({ offset, f0, f1, vol }) => {
      const t = now + offset;
      const tap = ctx.createOscillator();
      tap.type = 'triangle';
      tap.frequency.setValueAtTime(f0, t);
      tap.frequency.exponentialRampToValueAtTime(f1, t + 0.048);
      const tg = ctx.createGain();
      tg.gain.setValueAtTime(0.0001, t);
      tg.gain.exponentialRampToValueAtTime(vol, t + 0.004);
      tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.056);
      tap.connect(tg);
      tg.connect(master);
      tap.start(t);
      tap.stop(t + 0.062);
    });
  } catch {
    // Ignore locked audio errors
  }
}


