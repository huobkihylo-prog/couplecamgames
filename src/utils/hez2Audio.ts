import { audioManager } from './audioManager';

/**
 * Professional studio Web Audio SFX engine for Moroccan "Hez 2".
 * - Routed through the unified TitritGames `audioManager` DynamicsCompressorNode + master GainNode (<= 0.30).
 * - Dry, warm tactile acoustic envelopes with subtle ±3% organic pitch variance (zero harsh beeps).
 * - iOS Safari touch-unlock safe, respects global SFX volume & mute, 100% isolated from WebRTC voice tracks.
 */

class Hez2AudioEngine {
  private noiseBuffer: AudioBuffer | null = null;
  public muted = false;

  private jitter(spread = 0.03): number {
    return 1 + (Math.random() * 2 - 1) * spread;
  }

  private ensureGraph(): { ctx: AudioContext; out: AudioNode } | null {
    const bus = audioManager.getBus(this.muted);
    if (!bus) return null;
    return { ctx: bus.ctx, out: bus.destination };
  }

  /** Call on first touch/pointer gesture to cleanly unlock iOS Safari AudioContext */
  public unlock(): void {
    audioManager.unlock();
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 0.3);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Warm pink-tinted cardstock noise
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.996 * b0 + white * 0.032;
      b1 = 0.984 * b1 + white * 0.036;
      b2 = 0.948 * b2 + white * 0.052;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.34) * 1.35));
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  /** Internal helper: 45ms high-passed cardstock slide (1.8kHz -> 4.2kHz) + subtle edge flick */
  private scheduleCardSlide(
    ctx: AudioContext,
    out: AudioNode,
    startTime: number,
    gainPeak = 0.58,
    pitchMult = 1,
  ): void {
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1800 * pitchMult, startTime);
    hp.frequency.exponentialRampToValueAtTime(4200 * pitchMult, startTime + 0.045);
    hp.Q.value = 0.9;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gainPeak, startTime + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.052);

    src.connect(hp);
    hp.connect(env);
    env.connect(out);
    src.start(startTime);
    src.stop(startTime + 0.06);

    // Subtle crisp paper flick at release
    const flick = ctx.createBufferSource();
    flick.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(3400 * pitchMult, startTime + 0.028);
    bp.Q.value = 2.2;

    const fEnv = ctx.createGain();
    fEnv.gain.setValueAtTime(0.0001, startTime + 0.028);
    fEnv.gain.linearRampToValueAtTime(gainPeak * 0.45, startTime + 0.032);
    fEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.048);

    flick.connect(bp);
    bp.connect(fEnv);
    fEnv.connect(out);
    flick.start(startTime + 0.028);
    flick.stop(startTime + 0.054);
  }

  /** Internal helper: tactile felt slap (16ms warm 140Hz->75Hz body + 12ms 2.6kHz paper snap) */
  private scheduleFeltSlap(
    ctx: AudioContext,
    out: AudioNode,
    startTime: number,
    gainPeak = 0.72,
    pitchMult = 1,
  ): void {
    // Warm table/felt low body
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140 * pitchMult, startTime);
    osc.frequency.exponentialRampToValueAtTime(75 * pitchMult, startTime + 0.016);

    const bodyEnv = ctx.createGain();
    bodyEnv.gain.setValueAtTime(0.0001, startTime);
    bodyEnv.gain.linearRampToValueAtTime(gainPeak, startTime + 0.003);
    bodyEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.044);

    osc.connect(bodyEnv);
    bodyEnv.connect(out);
    osc.start(startTime);
    osc.stop(startTime + 0.05);

    // Crisp 12ms dry paper snap at 2.6kHz
    const snap = ctx.createBufferSource();
    snap.buffer = this.getNoiseBuffer(ctx);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2600 * pitchMult, startTime);
    bp.Q.value = 1.5;

    const snapEnv = ctx.createGain();
    snapEnv.gain.setValueAtTime(0.0001, startTime);
    snapEnv.gain.linearRampToValueAtTime(gainPeak * 0.78, startTime + 0.002);
    snapEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.015);

    snap.connect(bp);
    bp.connect(snapEnv);
    snapEnv.connect(out);
    snap.start(startTime);
    snap.stop(startTime + 0.022);
  }

  /** Internal helper: warm wooden/acoustic plucked tone (marimba / kalimba / bell) */
  private scheduleAcousticTone(
    ctx: AudioContext,
    out: AudioNode,
    startTime: number,
    freq: number,
    duration: number,
    gainPeak: number,
    type: OscillatorType = 'triangle',
    overtoneRatio = 2.0,
    overtoneGain = 0.22,
  ): void {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gainPeak, startTime + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(env);
    env.connect(out);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);

    if (overtoneGain > 0) {
      const ov = ctx.createOscillator();
      ov.type = 'sine';
      ov.frequency.setValueAtTime(freq * overtoneRatio, startTime);

      const ovEnv = ctx.createGain();
      ovEnv.gain.setValueAtTime(0.0001, startTime);
      ovEnv.gain.linearRampToValueAtTime(gainPeak * overtoneGain, startTime + 0.005);
      ovEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + duration * 0.45);

      ov.connect(ovEnv);
      ovEnv.connect(out);
      ov.start(startTime);
      ov.stop(startTime + duration * 0.5 + 0.01);
    }
  }

  /** 1. Card Draw: Crisp dry cardstock slide (45ms high-passed sweep 1.8kHz -> 4.2kHz + flick) */
  public playCardDraw(count = 1): void {
    if (count > 1) {
      this.playPenaltyDraw(count);
      return;
    }
    const graph = this.ensureGraph();
    if (!graph) return;
    this.scheduleCardSlide(graph.ctx, graph.out, graph.ctx.currentTime, 0.56, this.jitter(0.03));
  }

  /** 2. Card Play: Realistic card slap onto velvet felt */
  public playCardPlay(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    this.scheduleFeltSlap(graph.ctx, graph.out, graph.ctx.currentTime, 0.72, this.jitter(0.03));
  }

  /** 3. Deck Auto-Reshuffle: Rapid cascading riffle burst (7 cardstock ticks over 260ms) */
  public playDeckShuffle(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, out } = graph;
    const now = ctx.currentTime;
    const ticks = 7;
    for (let i = 0; i < ticks; i += 1) {
      const t = now + i * 0.038;
      const pitch = (0.92 + i * 0.035) * this.jitter(0.025);
      this.scheduleCardSlide(ctx, out, t, 0.36 + (i / ticks) * 0.16, pitch);
    }
  }

  /** 4. Skip Turn — Card 2: Downward filtered air-swipe (1.6kHz->420Hz, 90ms) + dry woodblock stop (340Hz) */
  public playSkip(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, out } = graph;
    const now = ctx.currentTime;
    const pitch = this.jitter(0.03);

    // Card slap landing
    this.scheduleFeltSlap(ctx, out, now, 0.62, pitch);

    // Tight downward filtered air-swipe (1.6kHz -> 420Hz over 90ms)
    const swipe = ctx.createBufferSource();
    swipe.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1600 * pitch, now + 0.01);
    bp.frequency.exponentialRampToValueAtTime(420 * pitch, now + 0.1);
    bp.Q.value = 2.0;

    const swipeEnv = ctx.createGain();
    swipeEnv.gain.setValueAtTime(0.0001, now + 0.01);
    swipeEnv.gain.linearRampToValueAtTime(0.42, now + 0.028);
    swipeEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.105);

    swipe.connect(bp);
    bp.connect(swipeEnv);
    swipeEnv.connect(out);
    swipe.start(now + 0.01);
    swipe.stop(now + 0.115);

    // Dry percussive woodblock stop at 340Hz
    const wb = ctx.createOscillator();
    wb.type = 'sine';
    wb.frequency.setValueAtTime(340 * pitch, now + 0.088);
    wb.frequency.exponentialRampToValueAtTime(295 * pitch, now + 0.135);

    const wbEnv = ctx.createGain();
    wbEnv.gain.setValueAtTime(0.0001, now + 0.088);
    wbEnv.gain.linearRampToValueAtTime(0.46, now + 0.092);
    wbEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.145);

    wb.connect(wbEnv);
    wbEnv.connect(out);
    wb.start(now + 0.088);
    wb.stop(now + 0.155);
  }

  /** 5. Attack +1 — Card 6: Punchy warm double-tap marimba/wood accent pitching higher with stackTotal */
  public playAttackPlusOne(stackTotal = 1): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, out } = graph;
    const now = ctx.currentTime;
    const step = Math.min(4, Math.max(1, stackTotal)) - 1;
    const climb = Math.pow(1.075, step) * this.jitter(0.025);

    this.scheduleFeltSlap(ctx, out, now, 0.68, climb);
    // Double-tap warm marimba accent
    this.scheduleAcousticTone(ctx, out, now + 0.012, 330 * climb, 0.11, 0.34, 'triangle', 3.0, 0.18);
    this.scheduleAcousticTone(ctx, out, now + 0.082, 415 * climb, 0.15, 0.42, 'triangle', 3.0, 0.2);
  }

  /** 6. Attack +2 — Card 7: Weighty dramatic da-DUM felt slam + rising harmonic power hit */
  public playAttackPlusTwo(stackTotal = 2): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, out } = graph;
    const now = ctx.currentTime;
    const level = Math.min(4, Math.max(1, Math.round(stackTotal / 2))) - 1;
    const climb = Math.pow(1.08, level) * this.jitter(0.025);

    // Dramatic da-DUM double felt slam
    this.scheduleFeltSlap(ctx, out, now, 0.7, 0.94 * climb);
    this.scheduleFeltSlap(ctx, out, now + 0.078, 0.92, 1.08 * climb);

    // Assertive rising harmonic power chord hit
    const root = 220 * climb;
    this.scheduleAcousticTone(ctx, out, now + 0.078, root, 0.24, 0.44, 'triangle', 2.0, 0.25);
    this.scheduleAcousticTone(ctx, out, now + 0.086, root * 1.498, 0.26, 0.36, 'triangle', 2.0, 0.22);
    if (level >= 1) {
      // Intensified upper octave punch on stacked +4 / +6 / +8
      this.scheduleAcousticTone(ctx, out, now + 0.095, root * 2.0, 0.28, 0.28 + level * 0.05, 'sine', 1.5, 0.15);
    }
  }

  /** 7. Penalty Draw: Rapid rhythmic cascade of `count` card-slide sounds (70ms apart) */
  public playPenaltyDraw(count = 2): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, out } = graph;
    const now = ctx.currentTime;
    const cards = Math.min(8, Math.max(1, count));
    for (let i = 0; i < cards; i += 1) {
      const pitch = (0.95 + (i % 4) * 0.04) * this.jitter(0.025);
      this.scheduleCardSlide(ctx, out, now + i * 0.07, 0.54, pitch);
    }
  }

  /** 8a. Wish / Suit Change Open — Card 11: Silky rising acoustic harp/kalimba shimmer */
  public playWishOpen(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, out } = graph;
    const now = ctx.currentTime;
    const pitch = this.jitter(0.02);

    this.scheduleFeltSlap(ctx, out, now, 0.62, pitch);
    const notes = [392.0, 493.88, 587.33, 783.99]; // G4 - B4 - D5 - G5 harp arpeggio
    notes.forEach((f, idx) => {
      this.scheduleAcousticTone(ctx, out, now + 0.025 + idx * 0.042, f * pitch, 0.26, 0.26, 'sine', 2.0, 0.28);
    });
  }

  /** Internal helper: crisp metallic 24K coin clink (dual inharmonic partials + bright transient) */
  private scheduleCoinClink(
    ctx: AudioContext,
    out: AudioNode,
    startTime: number,
    baseFreq = 2480,
    gainPeak = 0.22,
    duration = 0.14,
  ): void {
    const p1 = ctx.createOscillator();
    p1.type = 'sine';
    p1.frequency.setValueAtTime(baseFreq, startTime);

    const p2 = ctx.createOscillator();
    p2.type = 'triangle';
    p2.frequency.setValueAtTime(baseFreq * 1.414, startTime);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gainPeak, startTime + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    const env2 = ctx.createGain();
    env2.gain.setValueAtTime(0.0001, startTime);
    env2.gain.linearRampToValueAtTime(gainPeak * 0.48, startTime + 0.003);
    env2.gain.exponentialRampToValueAtTime(0.0001, startTime + duration * 0.65);

    p1.connect(env);
    p2.connect(env2);
    env.connect(out);
    env2.connect(out);

    p1.start(startTime);
    p2.start(startTime);
    p1.stop(startTime + duration + 0.02);
    p2.stop(startTime + duration * 0.7 + 0.02);
  }

  /** 8b. Wish Suit Chosen: Crisp warm royal bell-chime + tactile lock tick */
  public playWishSelect(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, out } = graph;
    const now = ctx.currentTime;
    const pitch = this.jitter(0.02);

    this.scheduleFeltSlap(ctx, out, now, 0.34, 1.15 * pitch);
    this.scheduleAcousticTone(ctx, out, now + 0.01, 587.33 * pitch, 0.28, 0.34, 'sine', 2.0, 0.34);
    this.scheduleAcousticTone(ctx, out, now + 0.062, 880.0 * pitch, 0.36, 0.38, 'sine', 2.0, 0.28);
    this.scheduleCoinClink(ctx, out, now + 0.095, 2640 * pitch, 0.14, 0.16);
  }

  public playSuitChosen(): void {
    this.playWishSelect();
  }

  /** 8c. Escalating Penalty Stack (+2/+3/+4/+6/+8): deep felt drum thump + ascending tension chord */
  public playPenaltyStack(stackCount = 2): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, out } = graph;
    const now = ctx.currentTime;
    const tier = Math.min(6, Math.max(1, stackCount));
    const climb = Math.pow(1.065, tier - 1) * this.jitter(0.02);

    // Weighty bass thump on the felt
    const bass = ctx.createOscillator();
    bass.type = 'triangle';
    bass.frequency.setValueAtTime(128 * climb, now);
    bass.frequency.exponentialRampToValueAtTime(52, now + 0.14);

    const bEnv = ctx.createGain();
    bEnv.gain.setValueAtTime(0.0001, now);
    bEnv.gain.linearRampToValueAtTime(0.56, now + 0.008);
    bEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    bass.connect(bEnv);
    bEnv.connect(out);
    bass.start(now);
    bass.stop(now + 0.18);

    this.scheduleFeltSlap(ctx, out, now, 0.74, climb);
    this.scheduleAcousticTone(ctx, out, now + 0.055, 246.94 * climb, 0.22, 0.38, 'triangle', 2.0, 0.25);
    this.scheduleAcousticTone(ctx, out, now + 0.085, 369.99 * climb, 0.26, 0.34, 'triangle', 2.0, 0.22);
    if (tier >= 3) {
      this.scheduleAcousticTone(ctx, out, now + 0.11, 493.88 * climb, 0.28, 0.28, 'sine', 1.5, 0.18);
    }
  }

  /** 8d. Match-Start Stake Ante-In: staggered chip clinks per player + warm gold pot lock chime */
  public playStakeAnte(playerCount = 2): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, out } = graph;
    const now = ctx.currentTime;
    const players = Math.max(2, Math.min(4, Math.floor(playerCount)));
    const clinks = players * 2;

    for (let i = 0; i < clinks; i += 1) {
      const t = now + i * 0.058;
      const freq = (2120 + (i % 3) * 260 + i * 55) * this.jitter(0.03);
      this.scheduleCoinClink(ctx, out, t, freq, 0.2, 0.12);
    }

    // Warm golden pot lock chime as stack lands in center pot
    const lockTime = now + clinks * 0.058 + 0.08;
    this.scheduleAcousticTone(ctx, out, lockTime, 523.25, 0.28, 0.28, 'triangle', 2.0, 0.24);
    this.scheduleAcousticTone(ctx, out, lockTime + 0.05, 783.99, 0.36, 0.32, 'sine', 2.0, 0.26);
    this.scheduleCoinClink(ctx, out, lockTime + 0.06, 2960, 0.18, 0.2);
  }

  /** 9a. Podium Placement: Uplifting arpeggio for 1st, classy two-note warm chime for 2nd/3rd */
  public playPodiumPlace(rank: number): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, out } = graph;
    const now = ctx.currentTime;

    if (rank === 1) {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => {
        this.scheduleAcousticTone(ctx, out, now + idx * 0.062, f, 0.42, 0.36, 'triangle', 2.0, 0.24);
      });
    } else {
      // Classy warm two-note chime for 2nd / 3rd while remaining players continue
      this.scheduleAcousticTone(ctx, out, now, 523.25, 0.26, 0.32, 'triangle', 2.0, 0.2);
      this.scheduleAcousticTone(ctx, out, now + 0.085, 659.25, 0.34, 0.36, 'triangle', 2.0, 0.22);
    }
  }

  /** 9b. Round Victory: Rich warm acoustic fanfare on final Podium Ranking Card */
  public playRoundVictory(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, out } = graph;
    const now = ctx.currentTime;

    const fanfare = [
      { f: 392.0, t: 0.0, d: 0.32, g: 0.3 },
      { f: 523.25, t: 0.075, d: 0.36, g: 0.34 },
      { f: 659.25, t: 0.15, d: 0.4, g: 0.36 },
      { f: 783.99, t: 0.225, d: 0.46, g: 0.38 },
      { f: 1046.5, t: 0.31, d: 0.62, g: 0.42 },
    ];
    fanfare.forEach(({ f, t, d, g }) => {
      this.scheduleAcousticTone(ctx, out, now + t, f, d, g, 'triangle', 2.0, 0.26);
    });
  }

  /** 9c. Winner Coin Cascade: sparkling 24K coin shower + celebratory royal chord fanfare */
  public playCoinWinCascade(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, out } = graph;
    const now = ctx.currentTime;

    // 14 cascading metallic gold coin clinks accelerating then shimmering out
    const clinkFreqs = [
      2217, 2489, 2793, 2349, 2637, 2960, 3136,
      2489, 2793, 3322, 2960, 3520, 3136, 3951,
    ];
    clinkFreqs.forEach((f, idx) => {
      const t = now + 0.03 + idx * 0.048 + (idx % 2) * 0.012;
      this.scheduleCoinClink(ctx, out, t, f * this.jitter(0.025), 0.17, 0.16);
    });

    // Warm celebratory royal major-9th triad fanfare underneath
    const chord = [
      { f: 392.0, t: 0.0, d: 0.42, g: 0.28 },
      { f: 523.25, t: 0.07, d: 0.48, g: 0.34 },
      { f: 659.25, t: 0.14, d: 0.54, g: 0.36 },
      { f: 783.99, t: 0.22, d: 0.62, g: 0.38 },
      { f: 1046.5, t: 0.32, d: 0.78, g: 0.42 },
      { f: 1174.66, t: 0.42, d: 0.85, g: 0.28 },
    ];
    chord.forEach(({ f, t, d, g }) => {
      this.scheduleAcousticTone(ctx, out, now + t, f, d, g, 'triangle', 2.0, 0.28);
    });
  }

  // ---- Backwards-compatible aliases ----
  public playAttackStack(stackAmount = 2): void {
    if (stackAmount === 1) {
      this.playAttackPlusOne(1);
    } else {
      this.playAttackPlusTwo(stackAmount);
    }
  }

  public playSkipFlick(): void {
    this.playSkip();
  }

  public playSuitWishChime(): void {
    this.playWishSelect();
  }

  public playPodiumChime(isRoundOver = false): void {
    if (isRoundOver) {
      this.playRoundVictory();
    } else {
      this.playPodiumPlace(1);
    }
  }
}

export const hez2Audio = new Hez2AudioEngine();
