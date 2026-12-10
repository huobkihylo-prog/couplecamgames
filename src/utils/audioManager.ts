/**
 * Unified Master Audio Manager for TitritGames.
 *
 * - Single shared `AudioContext` singleton across all 5 games & UI sound effects.
 * - Master bus: DynamicsCompressorNode -> Master GainNode capped strictly at <= 0.30
 *   so game SFX never clip, distort, overpower voices, or trigger mobile AEC ducking.
 * - Automatically unlocks & resumes suspended/interrupted iOS/Android AudioContext on
 *   `pointerdown`, `touchstart`, `keydown`, and `visibilitychange` -> `visible`.
 * - Persists user preferences in `localStorage` under `titrit_audio_prefs_v1`.
 * - Strictly isolated from WebRTC remote `<audio>` elements and local mic streams.
 */

export const AUDIO_PREFS_STORAGE_KEY = 'titrit_audio_prefs_v1';
export const AUDIO_MAX_MASTER_GAIN = 0.3;

export interface AudioStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?: (key: string) => void;
}

export interface AudioPreferences {
  sfxVolume: number;
  sfxMuted: boolean;
  voiceVolume: number;
  voiceMuted: boolean;
  micMuted: boolean;
  selectedMicId: string;
}

export const DEFAULT_AUDIO_PREFS: Readonly<AudioPreferences> = Object.freeze({
  sfxVolume: 0.75,
  sfxMuted: false,
  voiceVolume: 1.0,
  voiceMuted: false,
  micMuted: false,
  selectedMicId: '',
});

export function clampUnitVolume(value: unknown, fallback: number): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(1, Math.round(num * 100) / 100));
}

export function computeEffectiveSfxGain(sfxVolume: number, sfxMuted: boolean): number {
  if (sfxMuted) return 0;
  const vol = clampUnitVolume(sfxVolume, DEFAULT_AUDIO_PREFS.sfxVolume);
  if (vol <= 0) return 0;
  return Math.min(AUDIO_MAX_MASTER_GAIN, vol * AUDIO_MAX_MASTER_GAIN);
}

export function sanitizeAudioPreferences(raw: unknown): AudioPreferences {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_AUDIO_PREFS };
  }
  const obj = raw as Record<string, unknown>;
  return {
    sfxVolume: clampUnitVolume(obj.sfxVolume, DEFAULT_AUDIO_PREFS.sfxVolume),
    sfxMuted: typeof obj.sfxMuted === 'boolean' ? obj.sfxMuted : DEFAULT_AUDIO_PREFS.sfxMuted,
    voiceVolume: clampUnitVolume(obj.voiceVolume, DEFAULT_AUDIO_PREFS.voiceVolume),
    voiceMuted:
      typeof obj.voiceMuted === 'boolean' ? obj.voiceMuted : DEFAULT_AUDIO_PREFS.voiceMuted,
    micMuted: typeof obj.micMuted === 'boolean' ? obj.micMuted : DEFAULT_AUDIO_PREFS.micMuted,
    selectedMicId:
      typeof obj.selectedMicId === 'string' ? obj.selectedMicId.trim().slice(0, 160) : '',
  };
}

function getDefaultStorage(): AudioStorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadAudioPreferences(
  storage: AudioStorageLike | null = getDefaultStorage(),
): AudioPreferences {
  if (!storage) return { ...DEFAULT_AUDIO_PREFS };
  try {
    const raw = storage.getItem(AUDIO_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_AUDIO_PREFS };
    return sanitizeAudioPreferences(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_AUDIO_PREFS };
  }
}

export function saveAudioPreferences(
  prefs: AudioPreferences,
  storage: AudioStorageLike | null = getDefaultStorage(),
): AudioPreferences {
  const clean = sanitizeAudioPreferences(prefs);
  if (!storage) return clean;
  try {
    storage.setItem(AUDIO_PREFS_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore private-mode / quota errors
  }
  return clean;
}

export interface SharedSfxBus {
  ctx: AudioContext;
  destination: AudioNode;
  noiseBuffer: AudioBuffer | null;
}

type AudioPrefsListener = (prefs: AudioPreferences) => void;

class TitritAudioManager {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private prefs: AudioPreferences = loadAudioPreferences();
  private listeners = new Set<AudioPrefsListener>();
  private unlockListenersBound = false;
  private voiceSessionActive = false;

  constructor() {
    this.bindGlobalUnlockListeners();
  }

  private bindGlobalUnlockListeners(): void {
    if (this.unlockListenersBound || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }
    this.unlockListenersBound = true;

    const handleGestureUnlock = () => {
      this.resumeIfNeeded();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        this.resumeIfNeeded();
      }
    };

    window.addEventListener('pointerdown', handleGestureUnlock, { passive: true });
    window.addEventListener('touchstart', handleGestureUnlock, { passive: true });
    window.addEventListener('click', handleGestureUnlock, { passive: true });
    window.addEventListener('keydown', handleGestureUnlock, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }

  private isContextInterruptedOrSuspended(ctx: AudioContext): boolean {
    const state = ctx.state as string;
    return state === 'suspended' || state === 'interrupted';
  }

  private applyMasterGain(): void {
    if (!this.ctx || !this.masterGain) return;
    const targetGain = computeEffectiveSfxGain(this.prefs.sfxVolume, this.prefs.sfxMuted);
    try {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(targetGain, now, 0.015);
    } catch {
      try {
        this.masterGain.gain.value = targetGain;
      } catch {
        // Ignore in headless/stub environments
      }
    }
  }

  private ensureNoiseBuffer(ctx: AudioContext): AudioBuffer | null {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    if (typeof ctx.createBuffer !== 'function') return null;
    try {
      const length = Math.max(1, Math.floor(ctx.sampleRate * 1.6));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
      return buffer;
    } catch {
      return null;
    }
  }

  public getPrefs(): AudioPreferences {
    return { ...this.prefs };
  }

  public isSfxAudible(localMuted = false): boolean {
    if (localMuted) return false;
    return computeEffectiveSfxGain(this.prefs.sfxVolume, this.prefs.sfxMuted) > 0;
  }

  public setVoiceSessionActive(active: boolean): void {
    this.voiceSessionActive = Boolean(active);
  }

  public isVoiceSessionActive(): boolean {
    return this.voiceSessionActive;
  }

  public updatePrefs(patch: Partial<AudioPreferences>): AudioPreferences {
    const next = saveAudioPreferences({ ...this.prefs, ...patch });
    this.prefs = next;
    this.applyMasterGain();
    this.listeners.forEach((listener) => {
      try {
        listener({ ...next });
      } catch {
        // Ignore listener errors
      }
    });
    return { ...next };
  }

  public subscribe(listener: AudioPrefsListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getBus(localMuted = false): SharedSfxBus | null {
    if (localMuted || !this.isSfxAudible(localMuted)) return null;
    if (typeof window === 'undefined') return null;

    if (this.ctx && this.ctx.state !== 'closed' && this.compressor && this.masterGain) {
      if (this.isContextInterruptedOrSuspended(this.ctx)) {
        void this.ctx.resume().catch(() => {});
      }
      return {
        ctx: this.ctx,
        destination: this.compressor,
        noiseBuffer: this.ensureNoiseBuffer(this.ctx),
      };
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    try {
      const ctx = new AudioCtx();

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-12, ctx.currentTime);
      compressor.knee.setValueAtTime(14, ctx.currentTime);
      compressor.ratio.setValueAtTime(5.5, ctx.currentTime);
      compressor.attack.setValueAtTime(0.002, ctx.currentTime);
      compressor.release.setValueAtTime(0.06, ctx.currentTime);

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(
        computeEffectiveSfxGain(this.prefs.sfxVolume, this.prefs.sfxMuted),
        ctx.currentTime,
      );

      compressor.connect(masterGain);
      masterGain.connect(ctx.destination);

      this.ctx = ctx;
      this.compressor = compressor;
      this.masterGain = masterGain;
      this.noiseBuffer = null;

      if (this.isContextInterruptedOrSuspended(ctx)) {
        void ctx.resume().catch(() => {});
      }

      return {
        ctx,
        destination: compressor,
        noiseBuffer: this.ensureNoiseBuffer(ctx),
      };
    } catch {
      return null;
    }
  }

  public resumeIfNeeded(): void {
    if (!this.ctx || this.ctx.state === 'closed') return;
    if (this.isContextInterruptedOrSuspended(this.ctx)) {
      void this.ctx.resume().catch(() => {});
    }
  }

  public unlock(): void {
    if (this.ctx && this.ctx.state !== 'closed') {
      this.resumeIfNeeded();
      return;
    }
    // Create & warm the shared graph on user interaction even if currently muted
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    try {
      if (!this.ctx || this.ctx.state === 'closed') {
        const ctx = new AudioCtx();
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.setValueAtTime(-12, ctx.currentTime);
        compressor.knee.setValueAtTime(14, ctx.currentTime);
        compressor.ratio.setValueAtTime(5.5, ctx.currentTime);
        compressor.attack.setValueAtTime(0.002, ctx.currentTime);
        compressor.release.setValueAtTime(0.06, ctx.currentTime);

        const masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(
          computeEffectiveSfxGain(this.prefs.sfxVolume, this.prefs.sfxMuted),
          ctx.currentTime,
        );

        compressor.connect(masterGain);
        masterGain.connect(ctx.destination);

        this.ctx = ctx;
        this.compressor = compressor;
        this.masterGain = masterGain;
        this.noiseBuffer = null;
      }
      this.resumeIfNeeded();
    } catch {
      // Ignore locked device errors
    }
  }

  /**
   * Safely resumes the shared AudioContext (or recreates if browser closed it).
   * Called by the "Refresh Audio" button in AudioSettingsPopover.
   */
  public async refreshAudioContext(): Promise<void> {
    if (typeof window === 'undefined') return;
    if (!this.ctx || this.ctx.state === 'closed') {
      this.unlock();
      return;
    }
    try {
      if (this.isContextInterruptedOrSuspended(this.ctx)) {
        await this.ctx.resume();
      }
      this.applyMasterGain();
    } catch {
      // Ignore autoplay errors
    }
  }

  /**
   * Subtle, warm Riad Royal ceramic tick played when releasing the SFX Volume slider.
   */
  public playTestTick(): void {
    const bus = this.getBus();
    if (!bus) return;
    try {
      const { ctx, destination } = bus;
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.045);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.55, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

      osc.connect(gain);
      gain.connect(destination);
      osc.start(now);
      osc.stop(now + 0.065);
    } catch {
      // Ignore locked audio errors
    }
  }

  /** For deterministic unit testing only. */
  public resetForTests(): void {
    this.ctx = null;
    this.compressor = null;
    this.masterGain = null;
    this.noiseBuffer = null;
    this.voiceSessionActive = false;
    this.prefs = { ...DEFAULT_AUDIO_PREFS };
  }
}

export const audioManager = new TitritAudioManager();
