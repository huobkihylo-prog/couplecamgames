import { audioManager } from '../../utils/audioManager';
import { isIosDevice } from '../../utils/mobileRuntime';

/**
 * Procedural Kitchen SFX strictly routed through the unified Master SFX bus
 * (`audioManager.getBus`) — NEVER touches or ducks `useVoiceCall.ts` WebRTC streams.
 */
function playTone(
  muted: boolean,
  startHz: number,
  endHz: number,
  durationSec: number,
  gainPeak: number,
  type: OscillatorType = 'triangle',
  delaySec = 0,
): void {
  const bus = audioManager.getBus(muted);
  if (!bus) return;
  const { ctx, destination } = bus;

  try {
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    const jitter = 0.95 + Math.random() * 0.1;
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, startHz * jitter), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endHz * jitter), now + durationSec);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.014, durationSec * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  } catch {
    // Never crash gameplay on audio autoplay restrictions
  }
}

function playNoiseBurst(
  muted: boolean,
  durationSec: number,
  filterHz: number,
  filterType: BiquadFilterType,
  gainPeak: number,
  q = 1.5,
): void {
  const bus = audioManager.getBus(muted);
  if (!bus) return;
  const { ctx, destination } = bus;

  try {
    const sampleRate = ctx.sampleRate || 44100;
    const length = Math.max(64, Math.floor(sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterHz, ctx.currentTime);
    filter.Q.setValueAtTime(q, ctx.currentTime);

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.015, durationSec * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(destination);

    src.start(now);
    src.stop(now + durationSec + 0.02);
  } catch {
    // Ignore audio errors
  }
}

// Step 1 tactile grab/place/bump pops (preserved)
export function playKitchenPickupPop(muted: boolean): void {
  playTone(muted, 340, 620, 0.095, 0.22, 'triangle');
}

export function playKitchenPlacePop(muted: boolean): void {
  playTone(muted, 460, 230, 0.105, 0.22, 'triangle');
}

export function playKitchenTrashWhoosh(muted: boolean): void {
  playTrashDump(muted);
}

export function playKitchenBumpSoft(muted: boolean): void {
  playTone(muted, 175, 130, 0.075, 0.11, 'sine');
}

// Step 2 full procedural cooking SFX suite
export function playChop(muted: boolean): void {
  // Crisp rhythmic wooden cutting-board knife thwack
  playTone(muted, 240, 92, 0.055, 0.24, 'triangle');
  playNoiseBurst(muted, 0.045, 2200, 'bandpass', 0.16, 2.2);
}

export function playSizzleTick(muted: boolean): void {
  // Subtle warm pan/tagine cooking sizzle
  playNoiseBurst(muted, 0.16, 4200, 'highpass', 0.055, 1.0);
}

export function playDishReady(muted: boolean): void {
  // Bright celebratory 2-note "Dish Ready!" chime
  playTone(muted, 660, 660, 0.16, 0.2, 'sine', 0);
  playTone(muted, 880, 990, 0.24, 0.22, 'triangle', 0.09);
}

export function playBurnWarning(muted: boolean): void {
  // Urgent high-clarity double sizzle beep
  playTone(muted, 920, 740, 0.09, 0.19, 'square', 0);
  playNoiseBurst(muted, 0.09, 3600, 'highpass', 0.09, 1.2);
}

export function playBurntPoof(muted: boolean): void {
  // Smoky burnt poof + low descending fizzle
  playNoiseBurst(muted, 0.28, 900, 'lowpass', 0.24, 0.9);
  playTone(muted, 220, 75, 0.26, 0.2, 'sawtooth', 0);
}

export function playServeBell(muted: boolean): void {
  // Crisp Moroccan brass service bell ring ("Ding!" + harmonic shimmer)
  playTone(muted, 1568, 1568, 0.42, 0.24, 'sine', 0);
  playTone(muted, 3136, 3100, 0.26, 0.11, 'sine', 0);
  playTone(muted, 2093, 2093, 0.34, 0.14, 'triangle', 0.07);
}

export function playWashScrub(muted: boolean): void {
  // Cute bubbly water scrub sound
  playNoiseBurst(muted, 0.12, 1650, 'bandpass', 0.11, 2.4);
  playTone(muted, 420, 780, 0.085, 0.12, 'sine', 0.02);
}

export function playTrashDump(muted: boolean): void {
  playTone(muted, 290, 95, 0.16, 0.2, 'sine', 0);
  playNoiseBurst(muted, 0.11, 720, 'lowpass', 0.14, 1.1);
}

export function playInvalidBuzz(muted: boolean): void {
  // Soft low double buzz for refused serve / invalid action
  playTone(muted, 155, 128, 0.09, 0.18, 'sawtooth', 0);
  playTone(muted, 138, 110, 0.12, 0.16, 'sawtooth', 0.095);
}

// Step 3 expanded kitchen rush, fire & extinguisher soundscape (routed strictly via audioManager.getBus)
interface ActiveSprayLoop {
  src: AudioBufferSourceNode;
  gain: GainNode;
  ctx: AudioContext;
}

let activeSprayLoop: ActiveSprayLoop | null = null;

export function playOrderArrive(muted: boolean): void {
  // Crisp warm ticket-printer chime + brass ping
  playTone(muted, 784, 988, 0.085, 0.14, 'triangle', 0);
  playTone(muted, 1175, 1175, 0.14, 0.16, 'sine', 0.065);
}

export function playComboServe(muted: boolean, comboLevel: number): void {
  // Escalating joyful Moroccan brass bell + harmonic arpeggio scaled by combo (x1 -> x4)
  const clamped = Math.max(1, Math.min(4, Math.floor(comboLevel)));
  const rootShift = 1 + (clamped - 1) * 0.12;
  playServeBell(muted);
  playTone(muted, 659 * rootShift, 784 * rootShift, 0.14, 0.18, 'triangle', 0.05);
  if (clamped >= 2) {
    playTone(muted, 880 * rootShift, 1046 * rootShift, 0.18, 0.2, 'triangle', 0.12);
  }
  if (clamped >= 3) {
    playTone(muted, 1175 * rootShift, 1318 * rootShift, 0.22, 0.22, 'sine', 0.19);
  }
  if (clamped >= 4) {
    playTone(muted, 1568, 2093, 0.28, 0.24, 'triangle', 0.26);
  }
}

export function playOrderExpired(muted: boolean): void {
  // Sympathetic descending 3-note "customer left" sigh
  playTone(muted, 440, 392, 0.14, 0.18, 'sawtooth', 0);
  playTone(muted, 349, 294, 0.18, 0.17, 'triangle', 0.12);
  playTone(muted, 262, 196, 0.26, 0.18, 'triangle', 0.25);
}

export function playFireAlarm(muted: boolean): void {
  // Dramatic kitchen fire alert double-whoop + ignition flare
  playNoiseBurst(muted, 0.26, 1100, 'bandpass', 0.22, 1.1);
  playTone(muted, 740, 1046, 0.14, 0.2, 'square', 0);
  playTone(muted, 740, 1046, 0.16, 0.2, 'square', 0.18);
}

export function playFireCrackleTick(muted: boolean): void {
  // Subtle organic crackling ember pop
  playNoiseBurst(muted, 0.09, 2800 + Math.random() * 1400, 'bandpass', 0.09, 2.5);
  playTone(muted, 140, 88, 0.06, 0.07, 'triangle', 0);
}

export function playExtinguisherSpray(muted: boolean, active: boolean): void {
  if (!active || muted) {
    if (activeSprayLoop) {
      const loop = activeSprayLoop;
      activeSprayLoop = null;
      try {
        const now = loop.ctx.currentTime;
        loop.gain.gain.cancelScheduledValues(now);
        loop.gain.gain.setValueAtTime(Math.max(0.0001, loop.gain.gain.value), now);
        loop.gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
        loop.src.stop(now + 0.08);
      } catch {
        try {
          loop.src.stop();
        } catch {
          // Ignore already stopped source
        }
      }
    }
    return;
  }

  if (activeSprayLoop) return; // Already spraying cleanly

  const bus = audioManager.getBus(muted);
  if (!bus) return;
  const { ctx, destination } = bus;

  try {
    const sampleRate = ctx.sampleRate || 44100;
    const length = Math.max(4096, Math.floor(sampleRate * 0.9));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, ctx.currentTime);
    filter.Q.setValueAtTime(0.95, ctx.currentTime);

    const highShelf = ctx.createBiquadFilter();
    highShelf.type = 'highpass';
    highShelf.frequency.setValueAtTime(1100, ctx.currentTime);

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.06);

    src.connect(filter);
    filter.connect(highShelf);
    highShelf.connect(gain);
    gain.connect(destination);

    src.start(now);
    activeSprayLoop = { src, gain, ctx };
  } catch {
    activeSprayLoop = null;
  }
}

let lastSpeechSynthMs = 0;

function cancelChefSpeechSynthesis(): void {
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // Ignore browser speechSynthesis errors
  }
}

export function stopAllKitchenLoops(): void {
  playExtinguisherSpray(true, false);
  cancelChefSpeechSynthesis();
}

/**
 * Playful cartoon Web Audio vocal scream / gasp for kitchen fire panic & burn warnings.
 * Distinct pitch profile per chef slot (0..3) plus brighter higher pitch for Girl Chef (`female`).
 * Strictly routed through `audioManager.getBus(muted)` — NEVER touches `useVoiceCall.ts`.
 */
export function playChefVocalScream(
  muted: boolean,
  chefSlot: number,
  gender: 'male' | 'female' = 'male',
  intensity: 'panic' | 'warning' = 'panic',
): void {
  const bus = audioManager.getBus(muted);
  if (!bus) return;
  const { ctx, destination } = bus;

  try {
    const slotOffsets = [1.0, 1.12, 0.91, 1.21];
    const slotScale = slotOffsets[Math.abs(Math.trunc(chefSlot)) % slotOffsets.length];
    const genderScale = gender === 'female' ? 1.38 : 1.0;
    const baseHz = (intensity === 'panic' ? 380 : 320) * slotScale * genderScale;
    const peakHz = baseHz * (intensity === 'panic' ? 1.62 : 1.34);
    const dur = intensity === 'panic' ? 0.34 : 0.2;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(baseHz, now);
    osc.frequency.exponentialRampToValueAtTime(peakHz, now + dur * 0.35);
    osc.frequency.exponentialRampToValueAtTime(baseHz * 1.18, now + dur * 0.72);
    osc.frequency.exponentialRampToValueAtTime(baseHz * 0.86, now + dur);

    // Subtle cartoon vibrato
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.setValueAtTime(intensity === 'panic' ? 18 : 12, now);
    lfoGain.gain.setValueAtTime(intensity === 'panic' ? 24 : 10, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    // Dual vocal formant bandpass filters ("AAAH!" / "OH!")
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(gender === 'female' ? 1050 : 780, now);
    f1.Q.setValueAtTime(4.2, now);

    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.frequency.setValueAtTime(gender === 'female' ? 2300 : 1750, now);
    f2.Q.setValueAtTime(5.0, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(intensity === 'panic' ? 0.2 : 0.14, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(f1);
    osc.connect(f2);
    f1.connect(gain);
    f2.connect(gain);
    gain.connect(destination);

    osc.start(now);
    lfo.start(now);
    osc.stop(now + dur + 0.03);
    lfo.stop(now + dur + 0.03);

    // Smoke-alarm chirp accent on fire panic!
    if (intensity === 'panic') {
      playTone(muted, 2650, 2650, 0.075, 0.11, 'square', 0.04);
      playTone(muted, 2650, 2650, 0.075, 0.11, 'square', 0.16);
    }
  } catch {
    // Ignore audio errors
  }
}

/**
 * Cheerful short vocal chirp for served dishes or playful cooking callouts.
 */
export function playChefCalloutVocal(
  muted: boolean,
  chefSlot: number,
  gender: 'male' | 'female' = 'male',
  mood: 'happy' | 'hurry' = 'happy',
): void {
  const slotOffsets = [1.0, 1.1, 0.92, 1.18];
  const scale =
    slotOffsets[Math.abs(Math.trunc(chefSlot)) % slotOffsets.length] *
    (gender === 'female' ? 1.32 : 1.0);
  if (mood === 'happy') {
    playTone(muted, 340 * scale, 510 * scale, 0.11, 0.11, 'triangle', 0);
    playTone(muted, 480 * scale, 640 * scale, 0.12, 0.1, 'sine', 0.08);
  } else {
    playTone(muted, 420 * scale, 310 * scale, 0.11, 0.11, 'triangle', 0);
  }
}

/**
 * Optional, heavily rate-limited native browser SpeechSynthesis callout (max 1 line / 3.8s).
 * Strips emojis so voices pronounce cleanly in FR / EN / AR, cancels on mute, never touches WebRTC.
 */
export function speakChefLineOptional(
  muted: boolean,
  rawText: string,
  lang: 'fr' | 'en' | 'ar',
  gender: 'male' | 'female' = 'male',
  urgent: boolean = false,
): void {
  if (muted || (audioManager.isVoiceSessionActive() && isIosDevice())) {
    cancelChefSpeechSynthesis();
    return;
  }
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !window.speechSynthesis) {
    return;
  }
  const nowMs = Date.now();
  const minInterval = urgent ? 3200 : 4800;
  if (nowMs - lastSpeechSynthMs < minInterval) return;

  const cleanText = rawText.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').trim();
  if (!cleanText) return;

  try {
    const synth = window.speechSynthesis;
    if (synth.speaking && !urgent) return;
    if (urgent) synth.cancel();

    const utter = new SpeechSynthesisUtterance(cleanText);
    utter.lang = lang === 'ar' ? 'ar-SA' : lang === 'en' ? 'en-US' : 'fr-FR';
    utter.rate = urgent ? 1.22 : 1.1;
    utter.pitch = gender === 'female' ? (urgent ? 1.48 : 1.28) : urgent ? 1.18 : 0.98;
    utter.volume = urgent ? 0.55 : 0.4;
    lastSpeechSynthMs = nowMs;
    synth.speak(utter);
  } catch {
    // Graceful no-op on restricted browsers
  }
}

export function playFireOut(muted: boolean): void {
  // Satisfying "pssshh!" steam release + relieved chime
  playNoiseBurst(muted, 0.32, 3400, 'highpass', 0.18, 0.8);
  playTone(muted, 523, 784, 0.18, 0.17, 'sine', 0.06);
  playTone(muted, 784, 1046, 0.22, 0.16, 'triangle', 0.14);
}

export function playRushTick(muted: boolean, urgent: boolean): void {
  // Clean countdown / final-30s heartbeat tick
  if (urgent) {
    playTone(muted, 880, 660, 0.075, 0.17, 'triangle', 0);
    playTone(muted, 1175, 988, 0.055, 0.11, 'sine', 0.055);
  } else {
    playTone(muted, 660, 520, 0.06, 0.11, 'triangle', 0);
  }
}

export function playStarPop(muted: boolean, starIndex: number): void {
  // Ascending celebratory golden star chimes (starIndex = 0, 1, 2)
  const notes = [587.33, 783.99, 1046.5];
  const hz = notes[Math.max(0, Math.min(2, starIndex))];
  playTone(muted, hz, hz * 1.25, 0.24, 0.22, 'triangle', 0);
  playTone(muted, hz * 2, hz * 2, 0.18, 0.1, 'sine', 0.04);
}

export function playShiftEnd(muted: boolean, success: boolean): void {
  if (success) {
    // Festive Moroccan Riad service-complete brass flourish
    playTone(muted, 523.25, 523.25, 0.16, 0.2, 'triangle', 0);
    playTone(muted, 659.25, 659.25, 0.16, 0.2, 'triangle', 0.11);
    playTone(muted, 783.99, 783.99, 0.2, 0.22, 'triangle', 0.22);
    playTone(muted, 1046.5, 1046.5, 0.42, 0.24, 'sine', 0.34);
  } else {
    // Gentle comedic "Kitchen Closed" closing cadence
    playTone(muted, 392, 349, 0.2, 0.18, 'triangle', 0);
    playTone(muted, 330, 294, 0.22, 0.18, 'triangle', 0.18);
    playTone(muted, 262, 196, 0.42, 0.2, 'sawtooth', 0.36);
  }
}

