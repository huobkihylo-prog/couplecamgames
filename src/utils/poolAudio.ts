import { POOL_TABLE_H, POOL_TABLE_W } from '../game/poolPhysics';

/**
 * Dedicated, zero-asset, pro-grade spatialized Web Audio synthesizer for 8-Ball Pool.
 * - Completely isolated from WebRTC voice streams (`useVoiceCall.ts` / `remoteAudioRef`).
 * - Master bus routes through a studio `DynamicsCompressorNode` limiter + `GainNode` capped <= 0.28
 *   so thunderous 15-ball breaks stay punchy, crisp, and never overpower live voice chat.
 * - Stereo panning maps canonical table coordinates smoothly into [-0.75, +0.75] in both
 *   Landscape 16:9 and 90°-rotated Portrait modes.
 */

export const POOL_AUDIO_MAX_GAIN = 0.28;
export const POOL_AUDIO_MAX_PAN = 0.75;
export const POOL_AUDIO_PAIR_THROTTLE_MS = 18;
export const POOL_AUDIO_SURFACE_THROTTLE_MS = 22;

interface PoolAudioBus {
  ctx: AudioContext;
  compressor: DynamicsCompressorNode;
  masterGain: GainNode;
  noiseBuffer: AudioBuffer | null;
}

let audioBus: PoolAudioBus | null = null;

// Smart per-pair / per-ball throttling maps to keep break scatters crisp & organic
const lastBallPairHitAt = new Map<string, number>();
const lastCushionHitAt = new Map<number, number>();
const lastJawHitAt = new Map<number, number>();

/** Organic ±5% pitch/filter multiplier to eliminate robotic repetition */
export function organicVariance(rng: () => number = Math.random): number {
  return 0.95 + rng() * 0.1;
}

/**
 * Maps canonical table coordinates to stereo pan in [-0.75, +0.75]:
 * - Landscape: table X (0..POOL_TABLE_W) -> left (-0.75) to right (+0.75)
 * - Portrait (-90° rotated): table Y (0..POOL_TABLE_H) -> left (-0.75) to right (+0.75)
 */
export function computePoolStereoPan(
  tableX: number,
  tableY: number,
  isPortrait: boolean,
): number {
  const norm = isPortrait
    ? (tableY / POOL_TABLE_H) * 2 - 1
    : (tableX / POOL_TABLE_W) * 2 - 1;
  return Math.max(-POOL_AUDIO_MAX_PAN, Math.min(POOL_AUDIO_MAX_PAN, norm * POOL_AUDIO_MAX_PAN));
}

/** Canonical unordered pair key for ball-to-ball collision throttling */
export function makeBallPairKey(ballA: number, ballB: number): string {
  return ballA < ballB ? `${ballA}:${ballB}` : `${ballB}:${ballA}`;
}

/**
 * Returns true if the pair is permitted to play a sound at `nowMs` (>= 18ms since last hit)
 * and updates the timestamp map.
 */
export function shouldTriggerThrottledEvent(
  map: Map<string | number, number>,
  key: string | number,
  nowMs: number,
  minIntervalMs: number,
): boolean {
  const prev = map.get(key);
  if (prev !== undefined && nowMs - prev < minIntervalMs) {
    return false;
  }
  map.set(key, nowMs);
  if (map.size > 128) {
    // Lightweight prune to keep memory bounded across long sessions
    for (const [k, ts] of map.entries()) {
      if (nowMs - ts > 1500) map.delete(k);
    }
  }
  return true;
}

export function resetPoolAudioThrottles(): void {
  lastBallPairHitAt.clear();
  lastCushionHitAt.clear();
  lastJawHitAt.clear();
}

function getOrCreateAudioBus(): PoolAudioBus | null {
  if (typeof window === 'undefined') return null;
  if (audioBus && audioBus.ctx.state !== 'closed') {
    if (audioBus.ctx.state === 'suspended') {
      void audioBus.ctx.resume().catch(() => {});
    }
    return audioBus;
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  try {
    const ctx = new AudioCtx();

    // Studio soft-knee dynamics limiter prevents break-shot clipping while keeping voice chat dominant
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-16, ctx.currentTime);
    compressor.knee.setValueAtTime(12, ctx.currentTime);
    compressor.ratio.setValueAtTime(6, ctx.currentTime);
    compressor.attack.setValueAtTime(0.002, ctx.currentTime);
    compressor.release.setValueAtTime(0.09, ctx.currentTime);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(POOL_AUDIO_MAX_GAIN, ctx.currentTime);

    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    // Pre-generate 0.35s white noise buffer once (zero per-impact buffer allocation)
    let noiseBuffer: AudioBuffer | null = null;
    if (typeof ctx.createBuffer === 'function') {
      const length = Math.max(1, Math.floor(ctx.sampleRate * 0.35));
      noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
    }

    audioBus = { ctx, compressor, masterGain, noiseBuffer };
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    return audioBus;
  } catch {
    return null;
  }
}

/**
 * Unlocks / resumes the dedicated Pool AudioContext on first touch/pointer gesture (iOS Safari safe).
 */
export function unlockPoolAudio(): void {
  const bus = getOrCreateAudioBus();
  if (!bus) return;
  if (bus.ctx.state === 'suspended') {
    void bus.ctx.resume().catch(() => {});
  }
}

/** Connects a source or gain node through a stereo panner into the studio compressor bus */
function createPannedInput(bus: PoolAudioBus, pan: number): AudioNode {
  const clampedPan = Math.max(-POOL_AUDIO_MAX_PAN, Math.min(POOL_AUDIO_MAX_PAN, pan));
  if (typeof bus.ctx.createStereoPanner === 'function') {
    const panner = bus.ctx.createStereoPanner();
    panner.pan.setValueAtTime(clampedPan, bus.ctx.currentTime);
    panner.connect(bus.compressor);
    return panner;
  }
  return bus.compressor;
}

/**
 * 1. Leather Cue-Tip Strike (`playCueStrike`):
 *    Compressed leather thump (180–340 Hz fast pitch-drop sine) layered with a crisp
 *    chalk-tip transient click (2.2–3.8 kHz short bandpass noise), dynamically scaled by power & spin.
 */
export function playCueStrike(
  power: number,
  spinMag = 0,
  pan = 0,
  muted = false,
): void {
  if (muted) return;
  const bus = getOrCreateAudioBus();
  if (!bus) return;

  const { ctx, noiseBuffer } = bus;
  const now = ctx.currentTime;
  const p = Math.max(0.06, Math.min(1, power));
  const spin = Math.max(0, Math.min(1.42, spinMag));
  const v = organicVariance();
  const dest = createPannedInput(bus, pan);

  // Layer A: Compressed leather-tip punch body (180–340 Hz pitch drop)
  const thumpOsc = ctx.createOscillator();
  const thumpGain = ctx.createGain();
  thumpOsc.type = 'sine';
  const startFreq = (180 + p * 160) * v;
  const endFreq = 56 * v;
  const thumpDur = 0.055 + p * 0.032;

  thumpOsc.frequency.setValueAtTime(startFreq, now);
  thumpOsc.frequency.exponentialRampToValueAtTime(endFreq, now + thumpDur);

  const thumpPeak = 0.14 + Math.pow(p, 1.15) * 0.72;
  thumpGain.gain.setValueAtTime(0.0001, now);
  thumpGain.gain.linearRampToValueAtTime(thumpPeak, now + 0.0025);
  thumpGain.gain.exponentialRampToValueAtTime(0.0008, now + thumpDur);

  thumpOsc.connect(thumpGain);
  thumpGain.connect(dest);
  thumpOsc.start(now);
  thumpOsc.stop(now + thumpDur + 0.01);

  // Layer B: Crisp chalk-tip transient click (2.2–3.8 kHz tight bandpass noise)
  if (noiseBuffer) {
    const clickSrc = ctx.createBufferSource();
    clickSrc.buffer = noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime((2200 + p * 1400 + spin * 220) * v, now);
    bp.Q.setValueAtTime(3.2, now);

    const clickGain = ctx.createGain();
    const clickPeak = 0.08 + p * 0.44 + spin * 0.08;
    const clickDur = 0.014 + p * 0.01;
    clickGain.gain.setValueAtTime(0.0001, now);
    clickGain.gain.linearRampToValueAtTime(clickPeak, now + 0.0015);
    clickGain.gain.exponentialRampToValueAtTime(0.0008, now + clickDur);

    clickSrc.connect(bp);
    bp.connect(clickGain);
    clickGain.connect(dest);
    clickSrc.start(now);
    clickSrc.stop(now + clickDur + 0.01);
  }
}

/**
 * 2 & 3. Phenolic Resin Ball-to-Ball Clack (`playBallClack`) & Break Shot Scatter:
 *    Dual high-Q resonant bandpass impulses (~2450 Hz and ~4750 Hz, 12–28ms decay) +
 *    sharp 4ms attack transient, velocity-scaled with ±5% organic variance & >= 18ms per-pair throttle.
 */
export function playBallClack(
  impactSpeed: number,
  pan = 0,
  muted = false,
  ballA?: number,
  ballB?: number,
  nowMs: number = performance.now(),
): boolean {
  if (muted || impactSpeed < 12) return false;

  if (ballA !== undefined && ballB !== undefined) {
    const pairKey = makeBallPairKey(ballA, ballB);
    if (!shouldTriggerThrottledEvent(lastBallPairHitAt, pairKey, nowMs, POOL_AUDIO_PAIR_THROTTLE_MS)) {
      return false;
    }
  }

  const bus = getOrCreateAudioBus();
  if (!bus) return false;

  const { ctx, noiseBuffer } = bus;
  const now = ctx.currentTime;
  const intensity = Math.max(0.05, Math.min(1, impactSpeed / 920));
  const v = organicVariance();
  const dest = createPannedInput(bus, pan);

  // Decay tightens slightly on crisp soft taps and rings ~26ms on heavy break collisions
  const decay = 0.012 + intensity * 0.016; // 12..28ms

  // Dual high-Q phenolic resin resonance modes (~2450 Hz & ~4750 Hz)
  if (noiseBuffer) {
    const noiseA = ctx.createBufferSource();
    noiseA.buffer = noiseBuffer;
    const bp1 = ctx.createBiquadFilter();
    bp1.type = 'bandpass';
    bp1.frequency.setValueAtTime((2450 + intensity * 180) * v, now);
    bp1.Q.setValueAtTime(8.5, now);

    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.0001, now);
    g1.gain.linearRampToValueAtTime(0.16 + intensity * 0.62, now + 0.0012);
    g1.gain.exponentialRampToValueAtTime(0.0008, now + decay);

    noiseA.connect(bp1);
    bp1.connect(g1);
    g1.connect(dest);
    noiseA.start(now);
    noiseA.stop(now + decay + 0.01);

    const noiseB = ctx.createBufferSource();
    noiseB.buffer = noiseBuffer;
    const bp2 = ctx.createBiquadFilter();
    bp2.type = 'bandpass';
    bp2.frequency.setValueAtTime((4750 + intensity * 320) * v, now);
    bp2.Q.setValueAtTime(11.5, now);

    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, now);
    g2.gain.linearRampToValueAtTime(0.11 + intensity * 0.5, now + 0.001);
    g2.gain.exponentialRampToValueAtTime(0.0008, now + decay * 0.85);

    noiseB.connect(bp2);
    bp2.connect(g2);
    g2.connect(dest);
    noiseB.start(now);
    noiseB.stop(now + decay + 0.01);
  }

  // Sharp 4ms glassy resin attack transient
  const clickOsc = ctx.createOscillator();
  const clickGain = ctx.createGain();
  clickOsc.type = 'triangle';
  clickOsc.frequency.setValueAtTime((3300 + intensity * 1100) * v, now);
  clickOsc.frequency.exponentialRampToValueAtTime(1850 * v, now + 0.0045);

  clickGain.gain.setValueAtTime(0.0001, now);
  clickGain.gain.linearRampToValueAtTime(0.12 + intensity * 0.56, now + 0.0008);
  clickGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.0055);

  clickOsc.connect(clickGain);
  clickGain.connect(dest);
  clickOsc.start(now);
  clickOsc.stop(now + 0.01);

  return true;
}

/**
 * 4. Rubber Cushion Bounce (`playCushionBounce`):
 *    Warm, dense muffled felt-and-rubber thud (110–240 Hz lowpass impulse + short noise body),
 *    scaled by perpendicular rebound speed.
 */
export function playCushionBounce(
  speed: number,
  pan = 0,
  muted = false,
  ballId?: number,
  nowMs: number = performance.now(),
): boolean {
  if (muted || speed < 18) return false;

  if (ballId !== undefined) {
    if (!shouldTriggerThrottledEvent(lastCushionHitAt, ballId, nowMs, POOL_AUDIO_SURFACE_THROTTLE_MS)) {
      return false;
    }
  }

  const bus = getOrCreateAudioBus();
  if (!bus) return false;

  const { ctx, noiseBuffer } = bus;
  const now = ctx.currentTime;
  const intensity = Math.max(0.08, Math.min(1, speed / 780));
  const v = organicVariance();
  const dest = createPannedInput(bus, pan);

  // Dense rubber-felt body (110–240 Hz lowpass impulse)
  const osc = ctx.createOscillator();
  const lp = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime((110 + intensity * 130) * v, now);
  osc.frequency.exponentialRampToValueAtTime(48 * v, now + 0.085);

  lp.type = 'lowpass';
  lp.frequency.setValueAtTime((240 + intensity * 220) * v, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.1 + intensity * 0.56, now + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.095);

  osc.connect(lp);
  lp.connect(gain);
  gain.connect(dest);
  osc.start(now);
  osc.stop(now + 0.11);

  // Soft felt compression puff
  if (noiseBuffer) {
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = noiseBuffer;
    const nLp = ctx.createBiquadFilter();
    nLp.type = 'lowpass';
    nLp.frequency.setValueAtTime((320 + intensity * 180) * v, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, now);
    nGain.gain.linearRampToValueAtTime(0.05 + intensity * 0.22, now + 0.003);
    nGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.042);

    nSrc.connect(nLp);
    nLp.connect(nGain);
    nGain.connect(dest);
    nSrc.start(now);
    nSrc.stop(now + 0.05);
  }

  return true;
}

/**
 * 5a. Pocket Jaw Knock (`playPocketJawKnock`):
 *     Subtle rubber-and-wood jaw knock when an angled ball rattles off a pocket knuckle.
 */
export function playPocketJawKnock(
  speed: number,
  pan = 0,
  muted = false,
  ballId?: number,
  nowMs: number = performance.now(),
): boolean {
  if (muted || speed < 18) return false;

  if (ballId !== undefined) {
    if (!shouldTriggerThrottledEvent(lastJawHitAt, ballId, nowMs, POOL_AUDIO_SURFACE_THROTTLE_MS)) {
      return false;
    }
  }

  const bus = getOrCreateAudioBus();
  if (!bus) return false;

  const { ctx } = bus;
  const now = ctx.currentTime;
  const intensity = Math.max(0.12, Math.min(1, speed / 680));
  const v = organicVariance();
  const dest = createPannedInput(bus, pan);

  const osc = ctx.createOscillator();
  const bp = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime((300 + intensity * 190) * v, now);
  osc.frequency.exponentialRampToValueAtTime(115 * v, now + 0.042);

  bp.type = 'bandpass';
  bp.frequency.setValueAtTime((480 + intensity * 260) * v, now);
  bp.Q.setValueAtTime(2.6, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.11 + intensity * 0.42, now + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.048);

  osc.connect(bp);
  bp.connect(gain);
  gain.connect(dest);
  osc.start(now);
  osc.stop(now + 0.06);

  return true;
}

/**
 * 5b. Multi-Stage Pocket Drop Sequence (`playPocketDrop`):
 *   - 0ms: Subtle rubber/wood lip knock if `includeLipKnock` is true
 *   - ~110ms: Deep, muffled leather pocket net thud (95–180 Hz damped lowpass body)
 *   - ~260ms: Gentle hollow wood return-rail rattle/clink (420–680 Hz soft double-tap decay)
 */
export function playPocketDrop(
  entrySpeed: number,
  pan = 0,
  muted = false,
  includeLipKnock = true,
): void {
  if (muted) return;
  const bus = getOrCreateAudioBus();
  if (!bus) return;

  const { ctx } = bus;
  const now = ctx.currentTime;
  const intensity = Math.max(0.28, Math.min(1, entrySpeed / 650));
  const v = organicVariance();
  const dest = createPannedInput(bus, pan);

  // Stage 1 (0ms): Subtle slate/rubber lip entry knock
  if (includeLipKnock) {
    const lipOsc = ctx.createOscillator();
    const lipGain = ctx.createGain();
    lipOsc.type = 'triangle';
    lipOsc.frequency.setValueAtTime((260 + intensity * 120) * v, now);
    lipOsc.frequency.exponentialRampToValueAtTime(110 * v, now + 0.036);

    lipGain.gain.setValueAtTime(0.0001, now);
    lipGain.gain.linearRampToValueAtTime(0.08 + intensity * 0.24, now + 0.0025);
    lipGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.04);

    lipOsc.connect(lipGain);
    lipGain.connect(dest);
    lipOsc.start(now);
    lipOsc.stop(now + 0.05);
  }

  // Stage 2 (~110ms): Deep, muffled leather pocket net thud (95–180 Hz damped lowpass body)
  const netTime = now + 0.11;
  const netOsc = ctx.createOscillator();
  const netLp = ctx.createBiquadFilter();
  const netGain = ctx.createGain();

  netOsc.type = 'sine';
  netOsc.frequency.setValueAtTime((95 + intensity * 85) * v, netTime);
  netOsc.frequency.exponentialRampToValueAtTime(42 * v, netTime + 0.13);

  netLp.type = 'lowpass';
  netLp.frequency.setValueAtTime(210 * v, netTime);

  netGain.gain.setValueAtTime(0.0001, netTime);
  netGain.gain.linearRampToValueAtTime(0.18 + intensity * 0.44, netTime + 0.006);
  netGain.gain.exponentialRampToValueAtTime(0.0008, netTime + 0.14);

  netOsc.connect(netLp);
  netLp.connect(netGain);
  netGain.connect(dest);
  netOsc.start(netTime);
  netOsc.stop(netTime + 0.155);

  // Stage 3 (~260ms & ~325ms): Gentle hollow wood return-rail rattle / double-tap clink (420–680 Hz)
  const railTaps = [
    { offset: 0.26, freq: (560 + intensity * 120) * v, peak: 0.16 + intensity * 0.18, dur: 0.055 },
    { offset: 0.325, freq: (420 + intensity * 90) * v, peak: 0.11 + intensity * 0.12, dur: 0.06 },
  ];

  for (const tap of railTaps) {
    const t0 = now + tap.offset;
    const rOsc = ctx.createOscillator();
    const rBp = ctx.createBiquadFilter();
    const rGain = ctx.createGain();

    rOsc.type = 'triangle';
    rOsc.frequency.setValueAtTime(tap.freq, t0);
    rOsc.frequency.exponentialRampToValueAtTime(tap.freq * 0.68, t0 + tap.dur);

    rBp.type = 'bandpass';
    rBp.frequency.setValueAtTime(tap.freq * 1.05, t0);
    rBp.Q.setValueAtTime(3.6, t0);

    rGain.gain.setValueAtTime(0.0001, t0);
    rGain.gain.linearRampToValueAtTime(tap.peak, t0 + 0.003);
    rGain.gain.exponentialRampToValueAtTime(0.0008, t0 + tap.dur);

    rOsc.connect(rBp);
    rBp.connect(rGain);
    rGain.connect(dest);
    rOsc.start(t0);
    rOsc.stop(t0 + tap.dur + 0.015);
  }
}

/**
 * 6a. Subtle Warm Acoustic Victory Chord Chime (`playPoolWinChime`):
 *     Played gently when winning the 8-Ball match.
 */
export function playPoolWinChime(muted = false): void {
  if (muted) return;
  const bus = getOrCreateAudioBus();
  if (!bus) return;

  const { ctx } = bus;
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 987.77]; // Warm acoustic Cmaj7 arpeggio
  const pans = [-0.3, -0.1, 0.12, 0.32];

  notes.forEach((freq, idx) => {
    const t0 = now + idx * 0.075;
    const dest = createPannedInput(bus, pans[idx]);
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t0);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2200, t0);
    lp.frequency.exponentialRampToValueAtTime(900, t0 + 0.55);

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(0.22, t0 + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.58);

    osc.connect(lp);
    lp.connect(gain);
    gain.connect(dest);
    osc.start(t0);
    osc.stop(t0 + 0.62);
  });
}

/**
 * 6b. Gentle Muted Low Double-Tone on Foul / Scratch (`playPoolFoulCue`):
 *     Soft, refined low-frequency cue — never harsh or loud.
 */
export function playPoolFoulCue(muted = false): void {
  if (muted) return;
  const bus = getOrCreateAudioBus();
  if (!bus) return;

  const { ctx } = bus;
  const now = ctx.currentTime;
  const tones = [
    { offset: 0, freq: 215, dur: 0.13 },
    { offset: 0.13, freq: 162, dur: 0.17 },
  ];

  for (const tone of tones) {
    const t0 = now + tone.offset;
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(tone.freq, t0);
    osc.frequency.exponentialRampToValueAtTime(tone.freq * 0.92, t0 + tone.dur);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, t0);

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(0.24, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, t0 + tone.dur);

    osc.connect(lp);
    lp.connect(gain);
    gain.connect(bus.compressor);
    osc.start(t0);
    osc.stop(t0 + tone.dur + 0.015);
  }
}
