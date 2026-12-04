import { audioManager } from './audioManager';

/**
 * Pure Web Audio synthesizer for KEDBA : Mirage.
 * Strictly routed through `audioManager.getBus()` (DynamicsCompressor + Master Gain <= 0.30)
 * so every SFX respects global SFX mute/volume and never clips voice chat.
 */
class MirageAudioEngine {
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

  /** Crisp 5-card silk riffle deal across the royal emerald table */
  public playMirageDeal(): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, destination, noiseBuffer } = bus;
    const now = ctx.currentTime;

    for (let i = 0; i < 5; i += 1) {
      const t = now + i * 0.055;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1600 + i * 180, t);
      filter.Q.setValueAtTime(2.4, t);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.24, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(destination);
      src.start(t);
      src.stop(t + 0.065);
    }
  }

  /** Tactile luxury card click / lift sound */
  public playMirageCardSelect(): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, destination } = bus;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.045);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

    osc.connect(gain);
    gain.connect(destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  /** Heavy velvet-felt card placement thud (1 to 3 staggered drops) */
  public playMiragePlaceCards(count: number): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, destination, noiseBuffer } = bus;
    const now = ctx.currentTime;
    const drops = Math.max(1, Math.min(3, Math.trunc(count)));

    for (let i = 0; i < drops; i += 1) {
      const t = now + i * 0.075;

      // Low felt body thud
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(165 - i * 10, t);
      osc.frequency.exponentialRampToValueAtTime(62, t + 0.085);

      const thudGain = ctx.createGain();
      thudGain.gain.setValueAtTime(0.0001, t);
      thudGain.gain.linearRampToValueAtTime(0.32, t + 0.008);
      thudGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);

      osc.connect(thudGain);
      thudGain.connect(destination);
      osc.start(t);
      osc.stop(t + 0.11);

      // Card snap transient
      const snap = ctx.createBufferSource();
      snap.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2200, t);
      bp.Q.setValueAtTime(1.8, t);

      const snapGain = ctx.createGain();
      snapGain.gain.setValueAtTime(0.0001, t);
      snapGain.gain.linearRampToValueAtTime(0.16, t + 0.005);
      snapGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);

      snap.connect(bp);
      bp.connect(snapGain);
      snapGain.connect(destination);
      snap.start(t);
      snap.stop(t + 0.05);
    }
  }

  /** Dramatic "KEDBA !" accusation gong & tension sting */
  public playMirageAccuse(): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, destination } = bus;
    const now = ctx.currentTime;

    const partials = [
      { freq: 146.83, amp: 0.34, dur: 0.65, type: 'sawtooth' as OscillatorType },
      { freq: 220, amp: 0.24, dur: 0.55, type: 'triangle' as OscillatorType },
      { freq: 311.13, amp: 0.18, dur: 0.45, type: 'sine' as OscillatorType },
    ];

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400, now);
    lp.frequency.exponentialRampToValueAtTime(380, now + 0.62);
    lp.connect(destination);

    for (const p of partials) {
      const osc = ctx.createOscillator();
      osc.type = p.type;
      osc.frequency.setValueAtTime(p.freq, now);
      osc.frequency.exponentialRampToValueAtTime(p.freq * 0.96, now + p.dur);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(p.amp, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + p.dur);

      osc.connect(g);
      g.connect(lp);
      osc.start(now);
      osc.stop(now + p.dur + 0.03);
    }
  }

  /** 3D card reveal flip chime — shimmering gold chord if matching relic, tense muted tritone if bluff */
  public playMirageCardFlip(isMatch: boolean): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, destination } = bus;
    const now = ctx.currentTime;

    const freqs = isMatch ? [587.33, 880] : [277.18, 261.63];
    freqs.forEach((f, idx) => {
      const t = now + idx * 0.04;
      const osc = ctx.createOscillator();
      osc.type = isMatch ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(f, t);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(isMatch ? 2600 : 880, t);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(isMatch ? 0.2 : 0.16, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);

      osc.connect(filter);
      filter.connect(g);
      g.connect(destination);
      osc.start(t);
      osc.stop(t + 0.31);
    });
  }

  /** Crystal Royal Seal shatter impact + glassy crystalline chimes */
  public playMirageSealShatter(): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, destination, noiseBuffer } = bus;
    const now = ctx.currentTime;

    // Impact burst
    const burst = ctx.createBufferSource();
    burst.buffer = noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1900, now);

    const burstGain = ctx.createGain();
    burstGain.gain.setValueAtTime(0.0001, now);
    burstGain.gain.linearRampToValueAtTime(0.3, now + 0.008);
    burstGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

    burst.connect(hp);
    hp.connect(burstGain);
    burstGain.connect(destination);
    burst.start(now);
    burst.stop(now + 0.26);

    // Shimmering crystalline shards
    const shardFreqs = [1318.5, 1760, 2093, 2637];
    shardFreqs.forEach((freq, idx) => {
      const t = now + 0.02 + idx * 0.032;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.88, t + 0.18);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);

      osc.connect(g);
      g.connect(destination);
      osc.start(t);
      osc.stop(t + 0.22);
    });
  }

  /** Royal golden fanfare arpeggio for final survivor victory */
  public playMirageVictory(): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, destination } = bus;
    const now = ctx.currentTime;

    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const t = now + i * 0.095;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.22, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);

      osc.connect(g);
      g.connect(destination);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }
}

export const mirageAudio = new MirageAudioEngine();
