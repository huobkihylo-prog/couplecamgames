import { audioManager } from './audioManager';
import type { ImpostorReactionId } from '../game/impostorTypes';

/**
 * Studio-grade procedural Web Audio engine for "CHKOUN ? : L'Intrus".
 * Routed strictly through `audioManager.getBus()` (DynamicsCompressor + capped Master Gain)
 * so every sound stays crisp, punchy, respects global SFX mute/volume, and never clips WebRTC voice.
 */
class ImpostorAudioEngine {
  private muted = false;

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private getBus() {
    return audioManager.getBus(this.muted);
  }

  /** Silky secret-card flip & slide when player holds to peek */
  public playImpostorCardPeek(): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, destination, noiseBuffer } = bus;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, now);
    bp.frequency.exponentialRampToValueAtTime(2800, now + 0.08);
    bp.Q.setValueAtTime(2.2, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, now);
    nGain.gain.linearRampToValueAtTime(0.2, now + 0.012);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

    src.connect(bp);
    bp.connect(nGain);
    nGain.connect(destination);
    src.start(now);
    src.stop(now + 0.11);

    const chime = ctx.createOscillator();
    chime.type = 'triangle';
    chime.frequency.setValueAtTime(660, now);
    chime.frequency.exponentialRampToValueAtTime(987.77, now + 0.09);

    const cGain = ctx.createGain();
    cGain.gain.setValueAtTime(0.0001, now);
    cGain.gain.linearRampToValueAtTime(0.14, now + 0.01);
    cGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    chime.connect(cGain);
    cGain.connect(destination);
    chime.start(now);
    chime.stop(now + 0.16);
  }

  /** Role reveal sting — playful bright triad for Crew vs mischievous mystery chord for Impostor */
  public playImpostorRoleReveal(isImpostor: boolean): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, destination } = bus;
    const now = ctx.currentTime;

    const freqs = isImpostor ? [220, 261.63, 311.13, 207.65] : [523.25, 659.25, 783.99];
    freqs.forEach((freq, i) => {
      const t = now + i * (isImpostor ? 0.08 : 0.065);
      const osc = ctx.createOscillator();
      osc.type = isImpostor ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(isImpostor ? 950 : 2800, t);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(isImpostor ? 0.16 : 0.2, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);

      osc.connect(filter);
      filter.connect(g);
      g.connect(destination);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  /** Warm studio spotlight sweep & ding when a new speaker takes the stage */
  public playImpostorSpotlight(): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, destination } = bus;
    const now = ctx.currentTime;

    const bell = ctx.createOscillator();
    bell.type = 'sine';
    bell.frequency.setValueAtTime(880, now);
    bell.frequency.exponentialRampToValueAtTime(1174.66, now + 0.12);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.2, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    bell.connect(g);
    g.connect(destination);
    bell.start(now);
    bell.stop(now + 0.3);
  }

  /** Crisp studio clock tick (urgent = double high tick in last 4 seconds) */
  public playImpostorTick(urgent: boolean): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, destination } = bus;
    const now = ctx.currentTime;

    const hits = urgent ? [0, 0.09] : [0];
    hits.forEach((offset, idx) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(urgent ? 1120 + idx * 180 : 760, t);
      osc.frequency.exponentialRampToValueAtTime(urgent ? 520 : 340, t + 0.035);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(urgent ? 0.18 : 0.11, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);

      osc.connect(g);
      g.connect(destination);
      osc.start(t);
      osc.stop(t + 0.055);
    });
  }

  /** Punchy rubber-stamp thump when locking a secret vote */
  public playImpostorVoteCast(): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, destination, noiseBuffer } = bus;
    const now = ctx.currentTime;

    const thud = ctx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(190, now);
    thud.frequency.exponentialRampToValueAtTime(58, now + 0.11);

    const tGain = ctx.createGain();
    tGain.gain.setValueAtTime(0.0001, now);
    tGain.gain.linearRampToValueAtTime(0.34, now + 0.008);
    tGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);

    thud.connect(tGain);
    tGain.connect(destination);
    thud.start(now);
    thud.stop(now + 0.15);

    const snap = ctx.createBufferSource();
    snap.buffer = noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(2100, now);
    hp.Q.setValueAtTime(1.8, now);

    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.0001, now);
    sGain.gain.linearRampToValueAtTime(0.18, now + 0.005);
    sGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

    snap.connect(hp);
    hp.connect(sGain);
    sGain.connect(destination);
    snap.start(now);
    snap.stop(now + 0.06);
  }

  /** Deep lub-dub suspense heartbeat for vote reveal & Last Chance countdown */
  public playImpostorHeartbeat(): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, destination } = bus;
    const now = ctx.currentTime;

    const beats = [
      { offset: 0, startFreq: 112, peak: 0.34 },
      { offset: 0.18, startFreq: 96, peak: 0.24 },
    ];
    for (const b of beats) {
      const t = now + b.offset;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(b.startFreq, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.14);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(b.peak, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);

      osc.connect(g);
      g.connect(destination);
      osc.start(t);
      osc.stop(t + 0.18);
    }
  }

  /** Dramatic unmask reveal sting — bright brass pop if Impostor caught, comic wah-wah if Innocent */
  public playImpostorExposed(wasImpostor: boolean): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, destination } = bus;
    const now = ctx.currentTime;

    if (wasImpostor) {
      const notes = [392, 523.25, 659.25, 1046.5];
      notes.forEach((f, idx) => {
        const t = now + idx * 0.065;
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.24, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);

        osc.connect(g);
        g.connect(destination);
        osc.start(t);
        osc.stop(t + 0.45);
      });
      return;
    }

    // Playful comic trombone slide-down when an Innocent is wrongly blamed
    const slide = [349.23, 329.63, 311.13, 277.18];
    slide.forEach((f, idx) => {
      const t = now + idx * 0.13;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t);
      if (idx === slide.length - 1) {
        osc.frequency.exponentialRampToValueAtTime(f * 0.86, t + 0.28);
      }

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1100, t);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (idx === slide.length - 1 ? 0.34 : 0.12));

      osc.connect(lp);
      lp.connect(g);
      g.connect(destination);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  /** Playful pop sound for comic reaction stamps during Debate */
  public playImpostorReaction(kind: ImpostorReactionId): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, destination } = bus;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    if (kind === 'suspect') {
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(290, now + 0.14);
    } else if (kind === 'laugh') {
      osc.frequency.setValueAtTime(580, now);
      osc.frequency.exponentialRampToValueAtTime(860, now + 0.08);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.16);
    } else {
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.15);
    }

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

    osc.connect(g);
    g.connect(destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  /** Game-show victory fanfare */
  public playImpostorVictory(crewWon: boolean): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, destination } = bus;
    const now = ctx.currentTime;

    const notes = crewWon
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
      : [440, 523.25, 659.25, 880];
    notes.forEach((f, idx) => {
      const t = now + idx * 0.085;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.22, t + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);

      osc.connect(g);
      g.connect(destination);
      osc.start(t);
      osc.stop(t + 0.52);
    });
  }
}

export const impostorAudio = new ImpostorAudioEngine();
