import { POOL_TABLE_H, POOL_TABLE_W } from '../game/poolPhysics';
import { audioManager } from './audioManager';

/**
 * Real-world 8-Ball Pool procedural Web Audio sound engine (zero external audio files).
 * - STRICT ANTI-SYNTH DESIGN: zero melodic sine chimes, ringing oscillators, metallic buzzes,
 *   or long synth beeps on table collisions — every impact is ultra-dry, short, dense, & percussive.
 * - Completely isolated from WebRTC voice streams (`useVoiceCall.ts` / `remoteAudioRef`).
 * - Routed through the unified TitritGames `audioManager` DynamicsCompressorNode + master GainNode (<= 0.30).
 * - Stereo panning clamped smoothly into [-0.65, +0.65] for Landscape & Portrait orientations.
 */

export const POOL_AUDIO_MAX_GAIN = 0.28;
export const POOL_AUDIO_MAX_PAN = 0.65;
export const POOL_AUDIO_PAIR_THROTTLE_MS = 14;
export const POOL_AUDIO_SURFACE_THROTTLE_MS = 18;
export const POOL_AUDIO_COMPRESSOR_THRESHOLD_DB = -12;
export const POOL_AUDIO_COMPRESSOR_ATTACK_S = 0.002;
export const POOL_AUDIO_COMPRESSOR_RELEASE_S = 0.06;

interface PoolAudioBus {
  ctx: AudioContext;
  compressor: AudioNode;
  noiseBuffer: AudioBuffer | null;
}

// Smart per-pair / per-ball cooldown maps to keep dense rack breaks crisp & artifact-free
const lastBallPairHitAt = new Map<string, number>();
const lastCushionHitAt = new Map<number, number>();
const lastJawHitAt = new Map<number, number>();
const lastBackWallHitAt = new Map<number, number>();

/** Subtle organic ±4% pitch/filter multiplier to avoid robotic repetition */
export function organicVariance(rng: () => number = Math.random): number {
  return 0.96 + rng() * 0.08;
}

/**
 * Maps canonical table coordinates to stereo pan in [-0.65, +0.65]:
 * - Landscape: table X (0..POOL_TABLE_W) -> left (-0.65) to right (+0.65)
 * - Portrait (-90° rotated): table Y (0..POOL_TABLE_H) -> left (-0.65) to right (+0.65)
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
 * Returns true if the pair/ball is permitted to trigger audio at `nowMs` (>= minIntervalMs)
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
  lastBackWallHitAt.clear();
}

/** Resets cached audio bus (primarily useful for deterministic unit testing). */
export function resetPoolAudioBusForTests(): void {
  audioManager.resetForTests();
}

function getOrCreateAudioBus(): PoolAudioBus | null {
  const bus = audioManager.getBus();
  if (!bus) return null;
  return {
    ctx: bus.ctx,
    compressor: bus.destination,
    noiseBuffer: bus.noiseBuffer,
  };
}

/**
 * Unlocks / resumes the shared TitritGames AudioContext on first pointer/touch gesture (iOS Safari safe).
 */
export function unlockPoolAudio(): void {
  audioManager.unlock();
}

/** Routes a sound through a clamped StereoPannerNode ([-0.65, +0.65]) into the shared compressor bus */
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
 * 1. Phenolic Resin Ball-to-Ball Clack (`playBallHit`):
 *    100% oscillator-free, bone-dry 10ms–22ms click-clack:
 *    - 3ms high-passed white noise transient (2.8–7.5 kHz) for crisp phenolic resin contact
 *    - 2 tightly damped inharmonic bandpass noise bursts (~2150 Hz & ~4100 Hz, Q 8–12, 12–18ms decay)
 *    - Nonlinear velocity gain & brightness scaling with relative impact speed + >=14ms per-pair cooldown.
 */
export function playBallHit(
  relSpeed: number,
  pan = 0,
  muted = false,
  ballA?: number,
  ballB?: number,
  nowMs: number = performance.now(),
): boolean {
  if (muted || relSpeed < 12) return false;

  if (ballA !== undefined && ballB !== undefined) {
    const pairKey = makeBallPairKey(ballA, ballB);
    if (!shouldTriggerThrottledEvent(lastBallPairHitAt, pairKey, nowMs, POOL_AUDIO_PAIR_THROTTLE_MS)) {
      return false;
    }
  }

  const bus = getOrCreateAudioBus();
  if (!bus || !bus.noiseBuffer) return false;

  const { ctx, noiseBuffer } = bus;
  const now = ctx.currentTime;
  const normSpeed = Math.max(0.04, Math.min(1, relSpeed / 960));
  // Nonlinear acoustic loudness & upper-band brightness curve
  const gainCurve = Math.pow(normSpeed, 1.28);
  const v = organicVariance();
  const dest = createPannedInput(bus, pan);

  // Layer A: 3ms bone-dry high-passed white noise click (2.8–7.5 kHz)
  const clickSrc = ctx.createBufferSource();
  clickSrc.buffer = noiseBuffer;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime((2800 + normSpeed * 750) * v, now);
  const clickLp = ctx.createBiquadFilter();
  clickLp.type = 'lowpass';
  clickLp.frequency.setValueAtTime((6200 + normSpeed * 1300) * v, now);

  const clickGain = ctx.createGain();
  const clickPeak = 0.14 + gainCurve * 0.76;
  clickGain.gain.setValueAtTime(0.0001, now);
  clickGain.gain.linearRampToValueAtTime(clickPeak, now + 0.0006);
  clickGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.0036);

  clickSrc.connect(hp);
  hp.connect(clickLp);
  clickLp.connect(clickGain);
  clickGain.connect(dest);
  clickSrc.start(now, (v - 0.96) * 1.2);
  clickSrc.stop(now + 0.006);

  // Layer B: Tightly damped primary phenolic body bandpass burst (~2150 Hz, Q ~9, 12–18ms decay)
  const bodyDecay = 0.012 + normSpeed * 0.006; // 12..18ms
  const src1 = ctx.createBufferSource();
  src1.buffer = noiseBuffer;
  const bp1 = ctx.createBiquadFilter();
  bp1.type = 'bandpass';
  bp1.frequency.setValueAtTime((2120 + normSpeed * 140) * v, now);
  bp1.Q.setValueAtTime(9.0, now);

  const g1 = ctx.createGain();
  g1.gain.setValueAtTime(0.0001, now);
  g1.gain.linearRampToValueAtTime(0.18 + gainCurve * 0.68, now + 0.0009);
  g1.gain.exponentialRampToValueAtTime(0.0008, now + bodyDecay);

  src1.connect(bp1);
  bp1.connect(g1);
  g1.connect(dest);
  src1.start(now, 0.04);
  src1.stop(now + bodyDecay + 0.004);

  // Layer C: Tightly damped upper inharmonic phenolic crack (~4100 Hz, Q ~11.5, 10–15ms decay)
  const upperDecay = 0.01 + normSpeed * 0.005; // 10..15ms
  const src2 = ctx.createBufferSource();
  src2.buffer = noiseBuffer;
  const bp2 = ctx.createBiquadFilter();
  bp2.type = 'bandpass';
  bp2.frequency.setValueAtTime((4050 + normSpeed * 260) * v, now);
  bp2.Q.setValueAtTime(11.5, now);

  const g2 = ctx.createGain();
  g2.gain.setValueAtTime(0.0001, now);
  g2.gain.linearRampToValueAtTime(0.11 + gainCurve * 0.58, now + 0.0008);
  g2.gain.exponentialRampToValueAtTime(0.0008, now + upperDecay);

  src2.connect(bp2);
  bp2.connect(g2);
  g2.connect(dest);
  src2.start(now, 0.11);
  src2.stop(now + upperDecay + 0.004);

  return true;
}

/** Backward-compatible alias for `playBallHit` */
export const playBallClack = playBallHit;

/**
 * 2. Leather Cue-Tip Strike (`playCueStrike`):
 *    Ultra-dry ~28ms wooden shaft & chalked leather tip contact:
 *    - Short woody shaft/leather body thump (210 Hz -> 85 Hz in 24ms, lowpass 450 Hz)
 *    - 8ms dry chalked leather bandpass noise transient (1.6–2.6 kHz)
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

  // Layer A: Dry woody maple shaft / compressed leather body thump (210 -> 85 Hz in 24ms, LP 450 Hz)
  const osc = ctx.createOscillator();
  const lp = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime((195 + p * 30) * v, now);
  osc.frequency.exponentialRampToValueAtTime(85 * v, now + 0.024);

  lp.type = 'lowpass';
  lp.frequency.setValueAtTime((380 + p * 70) * v, now);

  const thumpPeak = 0.15 + Math.pow(p, 1.2) * 0.72;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(thumpPeak, now + 0.0018);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.027);

  osc.connect(lp);
  lp.connect(gain);
  gain.connect(dest);
  osc.start(now);
  osc.stop(now + 0.03);

  // Layer B: 8ms dry chalked leather tip bite (1.6–2.6 kHz bandpass noise)
  if (noiseBuffer) {
    const tipSrc = ctx.createBufferSource();
    tipSrc.buffer = noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime((1650 + p * 750 + spin * 180) * v, now);
    bp.Q.setValueAtTime(2.6, now);

    const tipGain = ctx.createGain();
    const tipPeak = 0.1 + p * 0.44 + spin * 0.07;
    tipGain.gain.setValueAtTime(0.0001, now);
    tipGain.gain.linearRampToValueAtTime(tipPeak, now + 0.001);
    tipGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.0085);

    tipSrc.connect(bp);
    bp.connect(tipGain);
    tipGain.connect(dest);
    tipSrc.start(now, 0.02);
    tipSrc.stop(now + 0.012);
  }
}

/**
 * 3. Felt & Rubber Cushion Bounce (`playCushionHit`):
 *    Deep, tight, muffled 45ms–65ms rail thud with ZERO high-frequency click:
 *    - Low rubber compression body (115 Hz -> 55 Hz in 45ms, lowpass 240 Hz)
 *    - Heavily low-passed felt compression noise (< 320 Hz)
 */
export function playCushionHit(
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
  const intensity = Math.max(0.06, Math.min(1, speed / 820));
  const gainCurve = Math.pow(intensity, 1.2);
  const v = organicVariance();
  const dest = createPannedInput(bus, pan);
  const dur = 0.045 + intensity * 0.018; // 45..63ms

  // Layer A: Deep rubber rail body (115 Hz -> 55 Hz in 45ms)
  const osc = ctx.createOscillator();
  const lp = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime((108 + intensity * 14) * v, now);
  osc.frequency.exponentialRampToValueAtTime(55 * v, now + 0.045);

  lp.type = 'lowpass';
  lp.frequency.setValueAtTime((200 + intensity * 75) * v, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.11 + gainCurve * 0.56, now + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

  osc.connect(lp);
  lp.connect(gain);
  gain.connect(dest);
  osc.start(now);
  osc.stop(now + dur + 0.008);

  // Layer B: Heavily low-passed felt/rubber thud noise (< 320 Hz, zero click)
  if (noiseBuffer) {
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = noiseBuffer;
    const nLp = ctx.createBiquadFilter();
    nLp.type = 'lowpass';
    nLp.frequency.setValueAtTime((240 + intensity * 70) * v, now); // strictly < 320 Hz

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, now);
    nGain.gain.linearRampToValueAtTime(0.08 + gainCurve * 0.34, now + 0.003);
    nGain.gain.exponentialRampToValueAtTime(0.0008, now + dur * 0.92);

    nSrc.connect(nLp);
    nLp.connect(nGain);
    nGain.connect(dest);
    nSrc.start(now, 0.07);
    nSrc.stop(now + dur + 0.008);
  }

  return true;
}

/** Backward-compatible alias for `playCushionHit` */
export const playCushionBounce = playCushionHit;

/**
 * 4a. Pocket Jaw Knuckle Tap (`playPocketJawKnock`):
 *     Played ONLY when a ball physically grazes a rubber jaw knuckle or angled facing
 *     (~280 Hz muted rubber-wood knock, ultra-short 22ms decay).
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

  const { ctx, noiseBuffer } = bus;
  const now = ctx.currentTime;
  const intensity = Math.max(0.1, Math.min(1, speed / 700));
  const v = organicVariance();
  const dest = createPannedInput(bus, pan);

  // Muted rubber-wood jaw knock (~280 Hz -> 125 Hz, 22ms decay)
  const osc = ctx.createOscillator();
  const lp = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime((265 + intensity * 35) * v, now);
  osc.frequency.exponentialRampToValueAtTime(125 * v, now + 0.022);

  lp.type = 'lowpass';
  lp.frequency.setValueAtTime((420 + intensity * 140) * v, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.09 + intensity * 0.34, now + 0.0018);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.024);

  osc.connect(lp);
  lp.connect(gain);
  gain.connect(dest);
  osc.start(now);
  osc.stop(now + 0.028);

  if (noiseBuffer) {
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(290 * v, now);
    bp.Q.setValueAtTime(2.2, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, now);
    nGain.gain.linearRampToValueAtTime(0.06 + intensity * 0.2, now + 0.0015);
    nGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.02);

    nSrc.connect(bp);
    bp.connect(nGain);
    nGain.connect(dest);
    nSrc.start(now, 0.14);
    nSrc.stop(now + 0.024);
  }

  return true;
}

/**
 * 4b. Curved Back-Wall Leather Thud (`playPocketBackWallThud`):
 *     Fired on the exact physics collision against the curved leather back pocket wall
 *     (or gently as a basket impact when a slow hanger drops straight down):
 *     95 Hz -> 50 Hz damped leather body + 180–420 Hz dark cavity noise (~75ms).
 */
export function playPocketBackWallThud(
  impactSpeed: number,
  pan = 0,
  muted = false,
  ballId?: number,
  nowMs: number = performance.now(),
  delaySeconds = 0,
): boolean {
  if (muted) return false;
  if (ballId !== undefined && delaySeconds === 0) {
    if (!shouldTriggerThrottledEvent(lastBackWallHitAt, ballId, nowMs, 90)) {
      return false;
    }
  }

  const bus = getOrCreateAudioBus();
  if (!bus) return false;

  const { ctx, noiseBuffer } = bus;
  const t0 = ctx.currentTime + Math.max(0, delaySeconds);
  const intensity = Math.max(0.18, Math.min(1, impactSpeed / 580));
  const v = organicVariance();
  const dest = createPannedInput(bus, pan);

  // Damped leather pocket back-wall thump (95 Hz -> 50 Hz, ~75ms)
  const osc = ctx.createOscillator();
  const lp = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime((92 + intensity * 12) * v, t0);
  osc.frequency.exponentialRampToValueAtTime(50 * v, t0 + 0.072);

  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(195 * v, t0);

  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(0.14 + intensity * 0.44, t0 + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.076);

  osc.connect(lp);
  lp.connect(gain);
  gain.connect(dest);
  osc.start(t0);
  osc.stop(t0 + 0.084);

  // Dark leather pocket cavity noise (180–420 Hz bandpass, ~72ms)
  if (noiseBuffer) {
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime((240 + intensity * 120) * v, t0);
    bp.Q.setValueAtTime(1.5, t0);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, t0);
    nGain.gain.linearRampToValueAtTime(0.12 + intensity * 0.34, t0 + 0.004);
    nGain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.074);

    nSrc.connect(bp);
    bp.connect(nGain);
    nGain.connect(dest);
    nSrc.start(t0, 0.16);
    nSrc.stop(t0 + 0.082);
  }

  return true;
}

/**
 * 4c. Signature Pocket Drop & Ball-Return Sequence (`playPocketDrop`):
 *   - Optional muted jaw tap ONLY if `grazedJaw` is true (~280 Hz, 22ms)
 *   - For soft drops that won't slam the back wall (`entrySpeed < 220`), schedules a gentle
 *     basket drop thud (~70ms) so quiet hangers still feel weighty; fast shots fire
 *     `playPocketBackWallThud` on their exact physical `pocket_backwall` event!
 *   - 150–260ms later: 1–2 soft distant hollow wood/resin ball-return settle clacks
 *     (~520 Hz & ~460 Hz bandpass noise bursts, 18ms decay, quiet gain ~0.18).
 */
export function playPocketDrop(
  entrySpeed: number,
  pan = 0,
  muted = false,
  grazedJaw = false,
): void {
  if (muted) return;
  const bus = getOrCreateAudioBus();
  if (!bus) return;

  const { ctx, noiseBuffer } = bus;
  const now = ctx.currentTime;
  const intensity = Math.max(0.22, Math.min(1, entrySpeed / 650));
  const v = organicVariance();
  const dest = createPannedInput(bus, pan);

  // 1. Muted jaw tap ONLY if the ball actually grazed a jaw knuckle on entry
  if (grazedJaw) {
    playPocketJawKnock(Math.max(120, entrySpeed * 0.55), pan, muted);
  }

  // 2. Soft basket drop thud for slow/straight drops that may not hit the back wall hard
  if (entrySpeed < 240) {
    playPocketBackWallThud(Math.max(140, entrySpeed), pan, muted, undefined, performance.now(), 0.068);
  }

  // 3. Distant hollow wood/resin ball-return channel settle clacks (~165ms & ~235ms, 18ms decay, gain ~0.18)
  if (noiseBuffer) {
    const settleClacks =
      entrySpeed > 220
        ? [
            { offset: 0.165, freq: 520 * v, peak: 0.18 },
            { offset: 0.238, freq: 460 * v, peak: 0.14 },
          ]
        : [{ offset: 0.195, freq: 495 * v, peak: 0.16 }];

    for (let i = 0; i < settleClacks.length; i += 1) {
      const clack = settleClacks[i];
      const t0 = now + clack.offset;

      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(clack.freq, t0);
      bp.Q.setValueAtTime(7.0, t0);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(clack.peak * (0.8 + intensity * 0.25), t0 + 0.0015);
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.018);

      src.connect(bp);
      bp.connect(g);
      g.connect(dest);
      src.start(t0, 0.05 * (i + 1));
      src.stop(t0 + 0.024);
    }
  }
}

/**
 * 5a. Subtle Dry Acoustic Double-Tap on Foul / Scratch (`playPoolFoulCue`):
 *     Two quiet, muted woody lowpass taps — zero harsh buzzer or melodic synth whine.
 */
export function playPoolFoulCue(muted = false): void {
  if (muted) return;
  const bus = getOrCreateAudioBus();
  if (!bus) return;

  const { ctx, noiseBuffer } = bus;
  const now = ctx.currentTime;
  const taps = [
    { offset: 0, freq: 240, peak: 0.2 },
    { offset: 0.095, freq: 185, peak: 0.17 },
  ];

  for (let i = 0; i < taps.length; i += 1) {
    const tap = taps[i];
    const t0 = now + tap.offset;

    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(tap.freq, t0);
    osc.frequency.exponentialRampToValueAtTime(tap.freq * 0.62, t0 + 0.028);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(360, t0);

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(tap.peak, t0 + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.03);

    osc.connect(lp);
    lp.connect(gain);
    gain.connect(bus.compressor);
    osc.start(t0);
    osc.stop(t0 + 0.034);

    if (noiseBuffer) {
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = noiseBuffer;
      const nBp = ctx.createBiquadFilter();
      nBp.type = 'bandpass';
      nBp.frequency.setValueAtTime(tap.freq * 1.3, t0);
      nBp.Q.setValueAtTime(3.2, t0);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, t0);
      nGain.gain.linearRampToValueAtTime(tap.peak * 0.45, t0 + 0.0015);
      nGain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.022);

      nSrc.connect(nBp);
      nBp.connect(nGain);
      nGain.connect(bus.compressor);
      nSrc.start(t0, 0.08 * i);
      nSrc.stop(t0 + 0.026);
    }
  }
}

/**
 * 5b. Tasteful Brief Warm Chord on Match Victory (`playPoolWinChime`):
 *     Soft, warm low-passed acoustic chord — brief and understated.
 */
export function playPoolWinChime(muted = false): void {
  if (muted) return;
  const bus = getOrCreateAudioBus();
  if (!bus) return;

  const { ctx } = bus;
  const now = ctx.currentTime;
  const notes = [392.0, 493.88, 587.33]; // Brief warm G major acoustic triad
  const pans = [-0.25, 0, 0.25];

  notes.forEach((freq, idx) => {
    const t0 = now + idx * 0.055;
    const dest = createPannedInput(bus, pans[idx]);
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t0);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400, t0);
    lp.frequency.exponentialRampToValueAtTime(520, t0 + 0.34);

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(0.18, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.36);

    osc.connect(lp);
    lp.connect(gain);
    gain.connect(dest);
    osc.start(t0);
    osc.stop(t0 + 0.38);
  });
}

/**
 * 5c. Soft Dry Wood Shot-Clock Tick (`playShotClockTick`):
 *     Ultra-brief 15ms dry wooden tick played only during the final 5 seconds of the 30s clock.
 *     Zero harsh alarms or synth beeps — stays calm and unobtrusive over voice chat.
 */
export function playShotClockTick(secondsLeft: number, muted = false): boolean {
  if (muted || secondsLeft > 5 || secondsLeft < 1) return false;
  const bus = getOrCreateAudioBus();
  if (!bus) return false;

  const { ctx, noiseBuffer } = bus;
  const now = ctx.currentTime;
  const urgency = secondsLeft <= 2 ? 1.18 : 1;
  const v = organicVariance();

  // Short dry hardwood click (14ms)
  const osc = ctx.createOscillator();
  const lp = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime((secondsLeft === 1 ? 660 : 540) * v, now);
  osc.frequency.exponentialRampToValueAtTime(220 * v, now + 0.014);

  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(980 * v, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.11 * urgency, now + 0.0012);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.015);

  osc.connect(lp);
  lp.connect(gain);
  gain.connect(bus.compressor);
  osc.start(now);
  osc.stop(now + 0.018);

  if (noiseBuffer) {
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1450 * v, now);
    bp.Q.setValueAtTime(4.0, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, now);
    nGain.gain.linearRampToValueAtTime(0.065 * urgency, now + 0.001);
    nGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.011);

    nSrc.connect(bp);
    bp.connect(nGain);
    nGain.connect(bus.compressor);
    nSrc.start(now, 0.03);
    nSrc.stop(now + 0.014);
  }

  return true;
}

/**
 * 5d. Hollow Metallic Ball-Return Tube Bump Clack (`playBallReturnClack`):
 *     Crisp phenolic ball-on-ball click + subtle hollow steel-track resonance when a rolling
 *     pocketed ball bumps and settles onto the bottom stack of the right-side Ball-Return Tube.
 */
export function playBallReturnClack(muted = false, stackDepth = 0): boolean {
  if (muted) return false;
  const bus = getOrCreateAudioBus();
  if (!bus) return false;

  const { ctx, noiseBuffer } = bus;
  const now = ctx.currentTime;
  const v = organicVariance();
  const dest = createPannedInput(bus, 0.52);

  // Phenolic resin clack transient
  const osc = ctx.createOscillator();
  const bp = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  const pitchShift = 1 + Math.min(8, stackDepth) * 0.014;

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1480 * pitchShift * v, now);
  osc.frequency.exponentialRampToValueAtTime(520 * v, now + 0.026);

  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(1250 * v, now);
  bp.Q.setValueAtTime(3.2, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.24, now + 0.0014);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.032);

  osc.connect(bp);
  bp.connect(gain);
  gain.connect(dest);
  osc.start(now);
  osc.stop(now + 0.036);

  // Subtle hollow brushed-steel track resonance
  if (noiseBuffer) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const trackBp = ctx.createBiquadFilter();
    trackBp.type = 'bandpass';
    trackBp.frequency.setValueAtTime(640 * v, now);
    trackBp.Q.setValueAtTime(6.5, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, now);
    nGain.gain.linearRampToValueAtTime(0.16, now + 0.0018);
    nGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.044);

    src.connect(trackBp);
    trackBp.connect(nGain);
    nGain.connect(dest);
    src.start(now, 0.08);
    src.stop(now + 0.05);
  }

  return true;
}

