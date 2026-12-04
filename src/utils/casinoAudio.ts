import type { StakeTier } from '../game/coinsEngine';
import { audioManager } from './audioManager';

/**
 * Studio-quality procedural Web Audio synthesizer for TitritGames VIP Casino betting.
 * Routed through the unified `audioManager` singleton bus (shared AudioContext +
 * DynamicsCompressorNode + capped master GainNode, strictly isolated from WebRTC voice).
 */
class CasinoAudioEngine {
  public muted = false;

  private ensureBus(): { ctx: AudioContext; out: AudioNode; noiseBuffer: AudioBuffer | null } | null {
    const bus = audioManager.getBus(this.muted);
    if (!bus) return null;
    const subGain = bus.ctx.createGain();
    subGain.gain.setValueAtTime(2.4, bus.ctx.currentTime);
    subGain.connect(bus.destination);
    return { ctx: bus.ctx, out: subGain, noiseBuffer: bus.noiseBuffer };
  }

  private getNoiseBuffer(ctx: AudioContext, shared: AudioBuffer | null): AudioBuffer {
    if (shared) return shared;
    const len = Math.floor(ctx.sampleRate * 0.25);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  /**
   * Synthesizes a single heavy clay/ceramic casino chip clink at time `t`.
   */
  private triggerCeramicClink(
    ctx: AudioContext,
    out: AudioNode,
    noiseBuffer: AudioBuffer | null,
    t: number,
    pitchScale = 1,
    gainScale = 1,
  ): void {
    // 1. High-Q dual ceramic partials (authentic Monte Carlo clay chip ring)
    const freqs = [2420 * pitchScale, 4680 * pitchScale, 6950 * pitchScale];
    const gains = [0.16 * gainScale, 0.11 * gainScale, 0.05 * gainScale];
    const decays = [0.052, 0.038, 0.026];

    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.96, t + decays[idx]);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(gains[idx], t + 0.0022);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + decays[idx]);

      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + decays[idx] + 0.01);
    });

    // 2. Crisp tactile impact transient (bandpass-filtered micro burst)
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx, noiseBuffer);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(3400 * pitchScale, t);
    filter.Q.setValueAtTime(2.6, t);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, t);
    nGain.gain.linearRampToValueAtTime(0.14 * gainScale, t + 0.0018);
    nGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.018);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(out);
    noise.start(t);
    noise.stop(t + 0.024);
  }

  /**
   * Tactile clay chip clink when selecting a stake tier (`0 | 50 | 100 | 250 | 500`).
   */
  public playChipSelect(tier: StakeTier): void {
    const bus = this.ensureBus();
    if (!bus) return;
    const { ctx, out, noiseBuffer } = bus;
    const now = ctx.currentTime;
    const pitchMap: Record<StakeTier, number> = {
      0: 0.88,
      50: 0.96,
      100: 1.03,
      250: 1.11,
      500: 1.2,
    };
    const pitch = pitchMap[tier] ?? 1;
    this.triggerCeramicClink(ctx, out, noiseBuffer, now, pitch, 0.88);
    if (tier >= 250) {
      // Subtle double-tap shimmer for high-roller Ruby/Gold tiers
      this.triggerCeramicClink(ctx, out, noiseBuffer, now + 0.042, pitch * 1.06, 0.45);
    }
  }

  /**
   * Luxurious felt slide + staggered ceramic chip stack drop when a paid match starts.
   */
  public playAnteStack(playerCount = 2): void {
    const bus = this.ensureBus();
    if (!bus) return;
    const { ctx, out, noiseBuffer } = bus;
    const now = ctx.currentTime;
    const count = Math.max(2, Math.min(4, Math.round(playerCount)));

    // Soft velvet felt slide swish
    const swish = ctx.createBufferSource();
    swish.buffer = this.getNoiseBuffer(ctx, noiseBuffer);
    const lp = ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.setValueAtTime(950, now);
    lp.frequency.exponentialRampToValueAtTime(1650, now + 0.14);
    lp.Q.setValueAtTime(1.2, now);

    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.0001, now);
    sGain.gain.linearRampToValueAtTime(0.055, now + 0.04);
    sGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    swish.connect(lp);
    lp.connect(sGain);
    sGain.connect(out);
    swish.start(now);
    swish.stop(now + 0.18);

    // Staggered ceramic chip landings
    for (let i = 0; i < count; i += 1) {
      const offset = 0.055 + i * 0.068;
      this.triggerCeramicClink(ctx, out, noiseBuffer, now + offset, 0.94 + i * 0.055, 0.82);
    }
  }

  /**
   * Golden coin cascade + warm VIP fanfare chord when winning a pot.
   */
  public playPotWinCascade(potTotal = 200): void {
    const bus = this.ensureBus();
    if (!bus) return;
    const { ctx, out, noiseBuffer } = bus;
    const now = ctx.currentTime;

    // 1. Cascading metallic gold coins (6 to 10 rapid sparkles)
    const coinCount = potTotal >= 1000 ? 10 : potTotal >= 400 ? 8 : 6;
    for (let i = 0; i < coinCount; i += 1) {
      const t = now + i * 0.052;
      const basePitch = 1.05 + (i % 4) * 0.09 + i * 0.025;
      this.triggerCeramicClink(ctx, out, noiseBuffer, t, basePitch, 0.56);

      // Metallic coin shimmer overtone
      const chime = ctx.createOscillator();
      const cGain = ctx.createGain();
      chime.type = 'sine';
      const f = 1567.98 * (1 + i * 0.075);
      chime.frequency.setValueAtTime(f, t);
      cGain.gain.setValueAtTime(0.0001, t);
      cGain.gain.linearRampToValueAtTime(0.048, t + 0.006);
      cGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);
      chime.connect(cGain);
      cGain.connect(out);
      chime.start(t);
      chime.stop(t + 0.21);
    }

    // 2. Warm VIP triumph triad (G4 - B4 - D5 - G5)
    const chord = [392.0, 493.88, 587.33, 783.99];
    chord.forEach((freq, idx) => {
      const t = now + 0.04 + idx * 0.06;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.068, t + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.52);

      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.55);
    });
  }

  /**
   * Crisp triple-coin metallic clink + warm burnished-gold reward chime when crediting +500 coins.
   */
  public playFreeRefillChime(): void {
    const bus = this.ensureBus();
    if (!bus) return;
    const { ctx, out, noiseBuffer } = bus;
    const now = ctx.currentTime;

    // 1. Signature triple gold-coin clink (3 ascending bright metallic coin strikes)
    const coinPitches = [1.04, 1.16, 1.3];
    coinPitches.forEach((pitch, idx) => {
      const t = now + idx * 0.082;
      this.triggerCeramicClink(ctx, out, noiseBuffer, t, pitch, 0.72);
    });

    // 2. Warm ascending golden sparkle triad (C5 - E5 - G5 - C6)
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const t = now + 0.03 + idx * 0.068;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.088, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);

      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  }

  /** Alias for reward coin refill audio cue. */
  public playCoinRefill(): void {
    this.playFreeRefillChime();
  }
}

export const casinoAudio = new CasinoAudioEngine();

