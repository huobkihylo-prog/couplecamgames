import { audioManager } from '../../utils/audioManager';

/**
 * Dedicated Studio-Grade Spy Audio Engine for "La Galère / Agent 404 / تلاتة فواحد".
 *
 * - Strictly routed through the unified Master SFX bus (`audioManager.getBus`) ->
 *   `DynamicsCompressorNode` -> capped Master `GainNode` (<= 0.30).
 * - Respects both global SFX volume/mute preferences and local mute toggle.
 * - NEVER touches, ducks, or interrupts `useVoiceCall.ts` WebRTC streams.
 * - Guarantees immediate silence & node disposal for continuous tones (Laser Cutter hum)
 *   on pointer release, role swap, match end, or component unmount.
 */
function getSfxBus(muted: boolean) {
  return audioManager.getBus(muted);
}

// --- Continuous Laser Glass-Cutter Hum State (leak-free single voice) ---
interface ActiveCutterHum {
  oscA: OscillatorNode;
  oscB: OscillatorNode;
  filter: BiquadFilterNode;
  gain: GainNode;
  ctx: AudioContext;
}

let activeCutterHum: ActiveCutterHum | null = null;

/**
 * Starts or modulates a smooth continuous plasma glass-cutter hum (`heatRatio` in 0..1).
 * Always call `stopCutterHum()` on release, role swap, match end, or unmount.
 */
export function playCutterHum(muted: boolean, heatRatio: number): void {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(heatRatio) ? heatRatio : 0));
  const bus = getSfxBus(muted);
  if (!bus) {
    stopCutterHum();
    return;
  }
  const { ctx, destination } = bus;

  try {
    const now = ctx.currentTime;
    const baseFreq = 195 + clamped * 240;
    const filterFreq = 720 + clamped * 1650;

    if (activeCutterHum && activeCutterHum.ctx === ctx) {
      activeCutterHum.oscA.frequency.setTargetAtTime(baseFreq, now, 0.035);
      activeCutterHum.oscB.frequency.setTargetAtTime(baseFreq * 1.504, now, 0.035);
      activeCutterHum.filter.frequency.setTargetAtTime(filterFreq, now, 0.04);
      activeCutterHum.gain.gain.setTargetAtTime(0.14 + clamped * 0.1, now, 0.03);
      return;
    }

    stopCutterHum();

    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    oscA.type = 'sawtooth';
    oscB.type = 'triangle';
    oscA.frequency.setValueAtTime(baseFreq, now);
    oscB.frequency.setValueAtTime(baseFreq * 1.504, now);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(3.2, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.14 + clamped * 0.1, now + 0.04);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain);
    gain.connect(destination);

    oscA.start(now);
    oscB.start(now);

    activeCutterHum = { oscA, oscB, filter, gain, ctx };
  } catch {
    stopCutterHum();
  }
}

/**
 * Immediately silences and cleans up the continuous laser glass-cutter hum.
 */
export function stopCutterHum(): void {
  const hum = activeCutterHum;
  activeCutterHum = null;
  if (!hum) return;

  try {
    const now = hum.ctx.currentTime;
    hum.gain.gain.cancelScheduledValues(now);
    hum.gain.gain.setTargetAtTime(0.0001, now, 0.015);
    const stopAt = now + 0.06;
    hum.oscA.stop(stopAt);
    hum.oscB.stop(stopAt);
    window.setTimeout(() => {
      try {
        hum.oscA.disconnect();
        hum.oscB.disconnect();
        hum.filter.disconnect();
        hum.gain.disconnect();
      } catch {
        // Already disconnected
      }
    }, 90);
  } catch {
    try {
      hum.oscA.disconnect();
      hum.oscB.disconnect();
      hum.filter.disconnect();
      hum.gain.disconnect();
    } catch {
      // Ignore cleanup errors
    }
  }
}

/**
 * Guaranteed audio cleanup entry point for role swaps, victory/defeat, and component unmount.
 */
export function stopAllOneBodyContinuousAudio(): void {
  stopCutterHum();
}

/**
 * Soft muffled tactical thud when Les Jambes collides blindly with a museum wall.
 */
export function playWallBump(muted: boolean): void {
  const bus = getSfxBus(muted);
  if (!bus) return;
  const { ctx, destination } = bus;

  try {
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.14);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.75, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(destination);
    osc.start(now);
    osc.stop(now + 0.17);

    const ping = ctx.createOscillator();
    const pingGain = ctx.createGain();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(290, now);
    ping.frequency.exponentialRampToValueAtTime(92, now + 0.075);

    pingGain.gain.setValueAtTime(0.28, now);
    pingGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    ping.connect(pingGain);
    pingGain.connect(destination);
    ping.start(now);
    ping.stop(now + 0.085);
  } catch {
    // Ignore locked audio context errors
  }
}

export function playOneBodyRoleSwitch(muted: boolean): void {
  const bus = getSfxBus(muted);
  if (!bus) return;
  const { ctx, destination } = bus;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.085);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.26, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    osc.connect(gain);
    gain.connect(destination);
    osc.start(now);
    osc.stop(now + 0.1);
  } catch {
    // Ignore locked audio context errors
  }
}

export function playOneBodyStationLock(muted: boolean): void {
  const bus = getSfxBus(muted);
  if (!bus) return;
  const { ctx, destination } = bus;

  try {
    const now = ctx.currentTime;
    const notes = [520, 780];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t0 = now + idx * 0.055;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.24, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);
      osc.connect(gain);
      gain.connect(destination);
      osc.start(t0);
      osc.stop(t0 + 0.12);
    });
  } catch {
    // Ignore locked audio context errors
  }
}

/**
 * Comical muffled double-cough (*koff-koff!*) when Les Yeux presses the Cough trap button.
 */
export function playCough(muted: boolean): void {
  const bus = getSfxBus(muted);
  if (!bus) return;
  const { ctx, destination, noiseBuffer } = bus;

  try {
    const now = ctx.currentTime;
    const puffs = [
      { offset: 0.0, dur: 0.11, fStart: 720, fEnd: 420, chestStart: 165, vol: 0.85 },
      { offset: 0.145, dur: 0.135, fStart: 640, fEnd: 360, chestStart: 148, vol: 0.95 },
    ];

    for (const puff of puffs) {
      const t = now + puff.offset;

      if (noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(puff.fStart, t);
        bp.frequency.exponentialRampToValueAtTime(puff.fEnd, t + puff.dur);
        bp.Q.setValueAtTime(2.6, t);

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1650, t);

        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, t);
        ng.gain.linearRampToValueAtTime(puff.vol, t + 0.016);
        ng.gain.exponentialRampToValueAtTime(0.0001, t + puff.dur);

        src.connect(bp);
        bp.connect(lp);
        lp.connect(ng);
        ng.connect(destination);
        src.start(t, puff.offset * 0.7, puff.dur + 0.02);
      }

      const chest = ctx.createOscillator();
      chest.type = 'triangle';
      chest.frequency.setValueAtTime(puff.chestStart, t);
      chest.frequency.exponentialRampToValueAtTime(84, t + puff.dur * 0.85);

      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.0001, t);
      cg.gain.linearRampToValueAtTime(puff.vol * 0.45, t + 0.012);
      cg.gain.exponentialRampToValueAtTime(0.0001, t + puff.dur * 0.9);

      chest.connect(cg);
      cg.connect(destination);
      chest.start(t);
      chest.stop(t + puff.dur);
    }
  } catch {
    // Ignore locked audio context errors
  }
}

/**
 * Distinct inquisitive rising synth chime when a patrolling guard enters `?` Investigate state.
 */
export function playGuardSuspicious(muted: boolean): void {
  const bus = getSfxBus(muted);
  if (!bus) return;
  const { ctx, destination } = bus;

  try {
    const now = ctx.currentTime;
    const notes = [
      { t: 0, f0: 440, f1: 587.33, dur: 0.11 },
      { t: 0.095, f0: 587.33, f1: 783.99, dur: 0.15 },
    ];
    for (const n of notes) {
      const t0 = now + n.t;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.f0, t0);
      osc.frequency.exponentialRampToValueAtTime(n.f1, t0 + n.dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.34, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.dur);
      osc.connect(g);
      g.connect(destination);
      osc.start(t0);
      osc.stop(t0 + n.dur + 0.02);
    }
  } catch {
    // Ignore locked audio context errors
  }
}

/**
 * Sharp dual-tone heist siren chirp on Laser trip or Guard detection (-10s penalty).
 */
export function playSecurityAlarm(muted: boolean, source: 'laser' | 'guard' = 'guard'): void {
  const bus = getSfxBus(muted);
  if (!bus) return;
  const { ctx, destination } = bus;

  try {
    const now = ctx.currentTime;

    if (source === 'laser') {
      const zap = ctx.createOscillator();
      const zapGain = ctx.createGain();
      zap.type = 'sawtooth';
      zap.frequency.setValueAtTime(1480, now);
      zap.frequency.exponentialRampToValueAtTime(220, now + 0.14);
      zapGain.gain.setValueAtTime(0.0001, now);
      zapGain.gain.linearRampToValueAtTime(0.65, now + 0.008);
      zapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
      zap.connect(zapGain);
      zapGain.connect(destination);
      zap.start(now);
      zap.stop(now + 0.16);
    }

    const chirps =
      source === 'guard'
        ? [
            { t: 0.0, f0: 880, f1: 1180, dur: 0.11 },
            { t: 0.13, f0: 980, f1: 1320, dur: 0.16 },
          ]
        : [
            { t: 0.09, f0: 760, f1: 520, dur: 0.12 },
            { t: 0.24, f0: 760, f1: 520, dur: 0.14 },
          ];

    for (const c of chirps) {
      const t0 = now + c.t;
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(c.f0, t0);
      osc.frequency.exponentialRampToValueAtTime(c.f1, t0 + c.dur);

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2200, t0);

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.55, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + c.dur);

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(destination);
      osc.start(t0);
      osc.stop(t0 + c.dur + 0.02);
    }
  } catch {
    // Ignore locked audio context errors
  }
}

/**
 * Crisp metallic wire-cutter snip + electric discharge pop for the Laser Box mini-game.
 */
export function playWireSnip(muted: boolean, stepIndex: number = 0): void {
  const bus = getSfxBus(muted);
  if (!bus) return;
  const { ctx, destination, noiseBuffer } = bus;

  try {
    const now = ctx.currentTime;
    if (noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1900, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.linearRampToValueAtTime(0.55, now + 0.006);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
      src.connect(hp);
      hp.connect(ng);
      ng.connect(destination);
      src.start(now, 0.05, 0.08);
    }
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = 460 + stepIndex * 110;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.42, now + 0.085);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
    osc.connect(g);
    g.connect(destination);
    osc.start(now);
    osc.stop(now + 0.1);
  } catch {
    // Ignore locked audio context errors
  }
}

/**
 * Clean sci-fi keypad digit beep for the 4-digit Vault PIN mini-game.
 */
export function playMiniGameBeep(muted: boolean, digitValue: number): void {
  const bus = getSfxBus(muted);
  if (!bus) return;
  const { ctx, destination } = bus;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    const freq = 520 + (Math.abs(digitValue) % 10) * 42;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    osc.connect(g);
    g.connect(destination);
    osc.start(now);
    osc.stop(now + 0.085);
  } catch {
    // Ignore locked audio context errors
  }
}

/**
 * Tactile mechanical safe-dial ratchet click (resonant chime when inside sweet spot / locked).
 */
export function playLockTick(muted: boolean, success: boolean): void {
  const bus = getSfxBus(muted);
  if (!bus) return;
  const { ctx, destination } = bus;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = success ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(success ? 1120 : 640, now);
    osc.frequency.exponentialRampToValueAtTime(success ? 820 : 280, now + 0.045);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(success ? 0.34 : 0.16, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
    osc.connect(g);
    g.connect(destination);
    osc.start(now);
    osc.stop(now + 0.055);
  } catch {
    // Ignore locked audio context errors
  }
}

export function playOneBodyPlasmaTick(muted: boolean, progress01: number): void {
  const bus = getSfxBus(muted);
  if (!bus) return;
  const { ctx, destination } = bus;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1600, now);
    const freq = 340 + progress01 * 520;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(lp);
    lp.connect(g);
    g.connect(destination);
    osc.start(now);
    osc.stop(now + 0.06);
  } catch {
    // Ignore locked audio context errors
  }
}

/**
 * Bright rising emerald triad chord when a mini-game station is solved.
 */
export function playOneBodyStationSuccess(muted: boolean): void {
  const bus = getSfxBus(muted);
  if (!bus) return;
  const { ctx, destination } = bus;

  try {
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const t0 = now + idx * 0.058;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.32, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
      osc.connect(g);
      g.connect(destination);
      osc.start(t0);
      osc.stop(t0 + 0.24);
    });
  } catch {
    // Ignore locked audio context errors
  }
}

/**
 * Short unmistakable low buzzer on wrong wire, wrong PIN, or missed tumbler.
 */
export function playMiniGameError(muted: boolean): void {
  const bus = getSfxBus(muted);
  if (!bus) return;
  const { ctx, destination } = bus;

  try {
    const now = ctx.currentTime;
    const notes = [210, 155];
    notes.forEach((freq, idx) => {
      const t0 = now + idx * 0.095;
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t0);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(880, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.36, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.11);
      osc.connect(lp);
      lp.connect(g);
      g.connect(destination);
      osc.start(t0);
      osc.stop(t0 + 0.12);
    });
  } catch {
    // Ignore locked audio context errors
  }
}

/**
 * Heavy futuristic hydraulic slide + sub-bass rumble when the 3D Vault Door opens.
 */
export function playVaultDoorOpen(muted: boolean): void {
  const bus = getSfxBus(muted);
  if (!bus) return;
  const { ctx, destination, noiseBuffer } = bus;

  try {
    const now = ctx.currentTime;
    const rumble = ctx.createOscillator();
    const rg = ctx.createGain();
    rumble.type = 'triangle';
    rumble.frequency.setValueAtTime(92, now);
    rumble.frequency.exponentialRampToValueAtTime(48, now + 0.65);
    rg.gain.setValueAtTime(0.0001, now);
    rg.gain.linearRampToValueAtTime(0.58, now + 0.06);
    rg.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
    rumble.connect(rg);
    rg.connect(destination);
    rumble.start(now);
    rumble.stop(now + 0.74);

    if (noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1100, now);
      bp.frequency.exponentialRampToValueAtTime(420, now + 0.55);
      bp.Q.setValueAtTime(1.4, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.linearRampToValueAtTime(0.38, now + 0.05);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(destination);
      src.start(now, 0, 0.65);
    }

    const chime = ctx.createOscillator();
    const cg = ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(880, now + 0.14);
    chime.frequency.exponentialRampToValueAtTime(1318.5, now + 0.34);
    cg.gain.setValueAtTime(0.0001, now + 0.14);
    cg.gain.linearRampToValueAtTime(0.28, now + 0.17);
    cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
    chime.connect(cg);
    cg.connect(destination);
    chime.start(now + 0.14);
    chime.stop(now + 0.5);
  } catch {
    // Ignore locked audio context errors
  }
}

/**
 * Shimmering crystalline arpeggio played when the Hero Diamond is lifted from the Vault.
 */
export function playDiamondStolen(muted: boolean): void {
  const bus = getSfxBus(muted);
  if (!bus) return;
  const { ctx, destination } = bus;

  try {
    const now = ctx.currentTime;
    const notes = [880, 1108.73, 1318.51, 1760, 2217.46];
    notes.forEach((freq, idx) => {
      const t0 = now + idx * 0.052;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.28, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);
      osc.connect(g);
      g.connect(destination);
      osc.start(t0);
      osc.stop(t0 + 0.3);
    });
  } catch {
    // Ignore locked audio context errors
  }
}

/**
 * Subtle spy wooden/digital clock tick during the final 20 seconds (intensifies when urgent).
 */
export function playHeistTick(muted: boolean, urgent: boolean): void {
  const bus = getSfxBus(muted);
  if (!bus) return;
  const { ctx, destination } = bus;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = urgent ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(urgent ? 1280 : 940, now);
    osc.frequency.exponentialRampToValueAtTime(urgent ? 640 : 480, now + 0.045);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(urgent ? 0.34 : 0.2, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

    osc.connect(g);
    g.connect(destination);
    osc.start(now);
    osc.stop(now + 0.06);

    if (urgent) {
      // Subtle heartbeat sub-pulse on final 10 seconds
      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(110, now);
      sub.frequency.exponentialRampToValueAtTime(52, now + 0.09);
      sg.gain.setValueAtTime(0.0001, now);
      sg.gain.linearRampToValueAtTime(0.28, now + 0.008);
      sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
      sub.connect(sg);
      sg.connect(destination);
      sub.start(now);
      sub.stop(now + 0.1);
    }
  } catch {
    // Ignore locked audio context errors
  }
}

/**
 * Rising electric-charge crackle beep on Court-circuit countdown steps 3 -> 2 -> 1.
 */
export function playShortCircuitWarning(muted: boolean, countdown: 3 | 2 | 1): void {
  const bus = getSfxBus(muted);
  if (!bus) return;
  const { ctx, destination, noiseBuffer } = bus;

  try {
    const now = ctx.currentTime;
    // Higher pitch & energy as countdown nears 1
    const pitchMap: Record<3 | 2 | 1, number> = { 3: 540, 2: 720, 1: 960 };
    const f0 = pitchMap[countdown];

    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f0 * 1.28, now + 0.13);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2400, now);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    osc.connect(lp);
    lp.connect(g);
    g.connect(destination);
    osc.start(now);
    osc.stop(now + 0.15);

    if (noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(2800, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.linearRampToValueAtTime(0.24, now + 0.006);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
      src.connect(hp);
      hp.connect(ng);
      ng.connect(destination);
      src.start(now, (3 - countdown) * 0.15, 0.09);
    }
  } catch {
    // Ignore locked audio context errors
  }
}

/**
 * Dramatic high-voltage neon power-surge glitch zap on Court-circuit role swap!
 */
export function playShortCircuitZap(muted: boolean): void {
  const bus = getSfxBus(muted);
  if (!bus) return;
  const { ctx, destination, noiseBuffer } = bus;

  try {
    const now = ctx.currentTime;

    // Electric plasma noise crackle burst
    if (noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2600, now);
      bp.frequency.exponentialRampToValueAtTime(520, now + 0.28);
      bp.Q.setValueAtTime(1.8, now);

      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.linearRampToValueAtTime(0.72, now + 0.012);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);

      src.connect(bp);
      bp.connect(ng);
      ng.connect(destination);
      src.start(now, 0.12, 0.32);
    }

    // Dramatic descending cybernetic voltage sweep
    const sweep = ctx.createOscillator();
    const sg = ctx.createGain();
    sweep.type = 'sawtooth';
    sweep.frequency.setValueAtTime(1680, now);
    sweep.frequency.exponentialRampToValueAtTime(180, now + 0.24);
    sg.gain.setValueAtTime(0.0001, now);
    sg.gain.linearRampToValueAtTime(0.42, now + 0.01);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    sweep.connect(sg);
    sg.connect(destination);
    sweep.start(now);
    sweep.stop(now + 0.28);

    // Snappy new-role power-on chime right after zap
    const chime = ctx.createOscillator();
    const cg = ctx.createGain();
    chime.type = 'triangle';
    chime.frequency.setValueAtTime(660, now + 0.14);
    chime.frequency.exponentialRampToValueAtTime(1180, now + 0.29);
    cg.gain.setValueAtTime(0.0001, now + 0.14);
    cg.gain.linearRampToValueAtTime(0.32, now + 0.16);
    cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
    chime.connect(cg);
    cg.connect(destination);
    chime.start(now + 0.14);
    chime.stop(now + 0.36);
  } catch {
    // Ignore locked audio context errors
  }
}

/**
 * Triumphant spy heist victory fanfare (rich multi-voice brass/chime chord progression).
 */
export function playHeistVictory(muted: boolean): void {
  stopAllOneBodyContinuousAudio();
  const bus = getSfxBus(muted);
  if (!bus) return;
  const { ctx, destination } = bus;

  try {
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    notes.forEach((freq, idx) => {
      const t0 = now + idx * 0.072;
      const isFinal = idx === notes.length - 1;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = isFinal ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(isFinal ? 0.38 : 0.3, t0 + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + (isFinal ? 0.72 : 0.26));
      osc.connect(g);
      g.connect(destination);
      osc.start(t0);
      osc.stop(t0 + (isFinal ? 0.76 : 0.28));
    });
  } catch {
    // Ignore locked audio context errors
  }
}

/**
 * Dramatic crimson museum lockdown power-down sting when time hits 00:00.
 */
export function playHeistDefeat(muted: boolean): void {
  stopAllOneBodyContinuousAudio();
  const bus = getSfxBus(muted);
  if (!bus) return;
  const { ctx, destination } = bus;

  try {
    const now = ctx.currentTime;
    const drops = [
      { t: 0.0, f0: 440, f1: 311.13, dur: 0.24 },
      { t: 0.22, f0: 311.13, f1: 220, dur: 0.28 },
      { t: 0.46, f0: 220, f1: 98, dur: 0.56 },
    ];
    for (const d of drops) {
      const t0 = now + d.t;
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(d.f0, t0);
      osc.frequency.exponentialRampToValueAtTime(d.f1, t0 + d.dur);

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1100, t0);
      lp.frequency.exponentialRampToValueAtTime(260, t0 + d.dur);

      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.42, t0 + 0.016);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + d.dur);

      osc.connect(lp);
      lp.connect(g);
      g.connect(destination);
      osc.start(t0);
      osc.stop(t0 + d.dur + 0.03);
    }
  } catch {
    // Ignore locked audio context errors
  }
}

// Backwards-compatible aliases used across Steps 1-3 (zero side effects)
export const playOneBodyWallBump = playWallBump;
export const playOneBodyCough = playCough;
export const playOneBodyAlarm = playSecurityAlarm;
export const playOneBodyWireSnip = playWireSnip;
export const playOneBodyKeyBeep = playMiniGameBeep;
export const playOneBodyDialTick = playLockTick;
export const playOneBodyStationError = playMiniGameError;
export const playOneBodyVaultDoorOpen = playVaultDoorOpen;
export const playOneBodyExtractedFanfare = playHeistVictory;
