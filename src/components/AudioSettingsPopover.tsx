import { useEffect, useRef, useState } from 'react';
import {
  Headphones,
  Mic,
  MicOff,
  RefreshCw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';
import { useRoom } from '../context/RoomContext';
import { audioManager } from '../utils/audioManager';

export interface MicControlButtonProps {
  testId?: string;
  size?: 'sm' | 'md' | 'nav';
  showLabel?: boolean;
  className?: string;
}

/**
 * Consistent single-tap Microphone toggle button across Home, Room Menu & all 5 games:
 * - Instant mute toggle (`track.enabled` ONLY — never drops WebRTC calls)
 * - Emerald speaking pulse ring when active & talking
 * - Muted coral slash state when muted
 */
export function MicControlButton({
  testId = 'mic-control-btn',
  size = 'md',
  showLabel = false,
  className = '',
}: MicControlButtonProps) {
  const { t } = useI18n();
  const { micMuted, localSpeaking, toggleMic } = useRoom();

  const isSpeakingLive = !micMuted && localSpeaking;
  const isNav = size === 'nav';
  const sizeClass = isNav
    ? 'w-9 h-9'
    : size === 'sm'
      ? showLabel
        ? 'h-8 px-2 text-[11px]'
        : 'w-8 h-8'
      : showLabel
        ? 'h-9 sm:h-10 px-2.5 text-xs'
        : 'w-9 h-9 sm:w-10 sm:h-10';
  const iconClass = isNav ? 'w-4 h-4 shrink-0' : size === 'sm' ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0';

  const stateClass = isNav
    ? micMuted
      ? 'bg-[#FEF2F2] text-[#DC2626] border border-[#FCA5A5] shadow-[0_1px_4px_rgba(220,38,38,0.10)] hover:bg-[#FEE2E2]'
      : isSpeakingLive
        ? 'bg-[#DCFCE7] text-[#15803D] border border-[#22C55E] ring-2 ring-[#22C55E]/35 shadow-[0_1px_6px_rgba(22,163,74,0.18)]'
        : 'bg-[#ECFDF5] text-[#15803D] border border-[#86EFAC] shadow-[0_1px_4px_rgba(21,128,61,0.10)] hover:bg-[#DCFCE7]'
    : micMuted
      ? 'border border-b-2 bg-[#FEE2E2] text-[#DC2626] border-[#FCA5A5] border-b-[#F87171]'
      : isSpeakingLive
        ? 'border border-b-2 bg-[#ECFDF5] text-[#15803D] border-[#22C55E] border-b-[#16A34A] ring-2 ring-[#22C55E]/40'
        : 'border border-b-2 bg-white/95 text-[#143D3B] border-[#E4DDD0] border-b-[#D5CBB9] hover:bg-white hover:border-[#E5B53B]/65';

  return (
    <button
      type="button"
      data-testid={testId}
      onClick={toggleMic}
      title={micMuted ? t.micMuted : t.micActive}
      aria-label={micMuted ? t.micMuted : t.micActive}
      aria-pressed={micMuted}
      className={`relative inline-flex items-center justify-center gap-1 rounded-full transition-all active:scale-95 cursor-pointer shrink-0 touch-manipulation ${sizeClass} ${stateClass} ${className}`}
    >
      {isSpeakingLive && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full ring-2 ring-[#22C55E]/50 animate-ping"
        />
      )}
      {micMuted ? <MicOff className={iconClass} /> : <Mic className={iconClass} />}
      {showLabel && !isNav && <span className="hidden sm:inline font-bold">{t.micShort}</span>}
    </button>
  );
}

export interface AudioSettingsPopoverProps {
  triggerTestId?: string;
  size?: 'sm' | 'md' | 'nav';
  variant?: 'speaker' | 'mixer';
  align?: 'end' | 'start';
  className?: string;
}

/**
 * Sleek "Riad Royal" Audio & Mic Settings Popover:
 * - Glass-ivory surface (`#FAF7F2/96`) with 24K gold hairline border (`#E5B53B/55`)
 * - 1. Game Sounds (SFX) volume slider + mute toggle + subtle test tick on release
 * - 2. Voice Volume slider + mute all voices toggle (live-updates remote `<audio>` tags)
 * - 3. Microphone selector dropdown + live green activity level meter (`AnalyserNode`)
 * - 4. Connection Status pill (`Connected` / `Reconnecting…` / `Mic Off`) + "Refresh Audio" button
 */
export function AudioSettingsPopover({
  triggerTestId = 'audio-settings-btn',
  size = 'md',
  variant = 'speaker',
  align = 'end',
  className = '',
}: AudioSettingsPopoverProps) {
  const { t } = useI18n();
  const {
    inRoom,
    isAIMode,
    voiceStatus,
    connectedPeerCount,
    totalPeerCount,
    micMuted,
    micStatus,
    localAudioLevel,
    sfxVolume,
    sfxMuted,
    setSfxVolume,
    toggleSfxMuted,
    voiceVolume,
    voiceMuted,
    setVoiceVolume,
    toggleVoiceMuted,
    selectedMicId,
    availableMics,
    selectMicDevice,
    refreshMicDevices,
    refreshAudio,
  } = useRoom();

  const [open, setOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    void refreshMicDevices();

    const handlePointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, refreshMicDevices]);

  const sfxPercent = Math.round((sfxMuted ? 0 : sfxVolume) * 100);
  const voicePercent = Math.round((voiceMuted ? 0 : voiceVolume) * 100);
  const micMeterPct = micMuted ? 0 : Math.max(0, Math.min(100, Math.round(localAudioLevel * 100)));

  // Determine compact connection status pill
  const statusPill = (() => {
    if (micMuted || micStatus === 'denied' || micStatus === 'unavailable') {
      return {
        label: t.audioStatusMicOff,
        dot: 'bg-[#DC2626]',
        cls: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
      };
    }
    if (
      inRoom &&
      !isAIMode &&
      (voiceStatus === 'reconnecting' ||
        voiceStatus === 'connecting-ice' ||
        voiceStatus === 'negotiating' ||
        voiceStatus === 'blocked-failed')
    ) {
      return {
        label: t.audioStatusReconnecting,
        dot: 'bg-[#D97706] animate-pulse',
        cls: 'bg-[#FEF6DC] text-[#92400E] border-[#F5DF98]',
      };
    }
    return {
      label: t.audioStatusConnected,
      dot: 'bg-[#16A34A]',
      cls: 'bg-[#ECFDF5] text-[#15803D] border-[#A7F3D0]',
    };
  })();

  const isMultiplayerVoice = inRoom && !isAIMode;

  const micDiagnosticBadge = (() => {
    if (micStatus === 'denied' || micStatus === 'unavailable') {
      return {
        label: t.micStatusDenied,
        dot: 'bg-[#DC2626]',
        cls: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
      };
    }
    if (micMuted) {
      return {
        label: t.micStatusMuted,
        dot: 'bg-[#D97706]',
        cls: 'bg-[#FEF6DC] text-[#92400E] border-[#F5DF98]',
      };
    }
    return {
      label: t.micStatusActive,
      dot: 'bg-[#16A34A]',
      cls: 'bg-[#ECFDF5] text-[#15803D] border-[#A7F3D0]',
    };
  })();

  const voicePeersLabel = t.voicePeersConnected
    .replace('{connected}', String(connectedPeerCount))
    .replace('{total}', String(totalPeerCount));

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await refreshAudio();
      audioManager.playTestTick();
    } finally {
      window.setTimeout(() => setRefreshing(false), 550);
    }
  };

  const isNav = size === 'nav';
  const triggerSizeClass = isNav
    ? 'w-9 h-9'
    : size === 'sm'
      ? 'w-8 h-8'
      : 'w-9 h-9 sm:w-10 sm:h-10';
  const iconClass = isNav ? 'w-4 h-4 shrink-0' : size === 'sm' ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0';

  const alignClass = align === 'start' ? 'start-0' : 'end-0';

  return (
    <div ref={containerRef} className={`relative shrink-0 ${className}`}>
      <button
        type="button"
        data-testid={triggerTestId}
        onClick={() => {
          audioManager.unlock();
          setOpen((prev) => !prev);
        }}
        title={t.audioAndMicTitle}
        aria-label={t.audioAndMicTitle}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`inline-flex items-center justify-center rounded-full transition-all active:scale-95 cursor-pointer shrink-0 touch-manipulation ${triggerSizeClass} ${
          isNav
            ? open
              ? 'bg-[#143D3B] text-[#FFE082] border border-[#E5B53B] shadow-[0_4px_12px_rgba(20,61,59,0.22)]'
              : 'bg-white/95 text-[#143D3B] border border-[#DFD2B8] shadow-[0_1px_4px_rgba(18,52,40,0.06)] hover:bg-white hover:border-[#E5B53B]/75'
            : open
              ? 'border border-b-2 bg-[#143D3B] text-[#FFE082] border-[#E5B53B] border-b-[#0C2726] shadow-[0_6px_16px_rgba(20,61,59,0.28)]'
              : 'border border-b-2 bg-white/95 text-[#143D3B] border-[#E4DDD0] border-b-[#D5CBB9] hover:bg-white hover:border-[#E5B53B]/70'
        }`}
      >
        {variant === 'mixer' ? (
          <SlidersHorizontal className={iconClass} />
        ) : sfxMuted ? (
          <VolumeX className={`${iconClass} ${open ? 'text-[#FFE082]' : 'text-[#6B7280]'}`} />
        ) : (
          <Volume2 className={`${iconClass} ${open ? 'text-[#FFE082]' : 'text-[#FF5E4D]'}`} />
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t.audioAndMicTitle}
          data-testid="audio-settings-popover"
          className={`absolute ${alignClass} mt-2 w-[280px] sm:w-[300px] max-w-[calc(100vw-24px)] rounded-2xl bg-[#FAF7F2]/96 backdrop-blur-xl border border-[#E5B53B]/55 shadow-[0_18px_48px_rgba(20,61,59,0.22)] p-3.5 space-y-3.5 z-[70] text-[#143D3B] touch-manipulation`}
        >
          {/* Subtle 24K Gold Top Hairline */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-6 top-0 h-[2px] rounded-full bg-gradient-to-r from-transparent via-[#E5B53B]/80 to-transparent"
          />

          {/* Popover Header + Connection Status Pill */}
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 min-w-0">
              <span className="w-6 h-6 rounded-full bg-[#143D3B] text-[#FFE082] inline-flex items-center justify-center shrink-0">
                <SlidersHorizontal className="w-3.5 h-3.5" />
              </span>
              <span className="text-xs font-extrabold tracking-tight text-[#143D3B] truncate">
                {t.audioAndMicTitle}
              </span>
            </div>

            <span
              data-testid="audio-connection-pill"
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[10px] font-extrabold whitespace-nowrap shrink-0 ${statusPill.cls}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${statusPill.dot}`} />
              <span>{statusPill.label}</span>
            </span>
          </div>

          {/* Live Mic & Peer Diagnostics */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              data-testid="audio-diag-mic"
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg border text-[10px] font-extrabold whitespace-nowrap ${micDiagnosticBadge.cls}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${micDiagnosticBadge.dot}`} />
              <span>{micDiagnosticBadge.label}</span>
            </span>

            {isMultiplayerVoice && (
              <span
                data-testid="audio-diag-peers"
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg border text-[10px] font-extrabold whitespace-nowrap ${
                  connectedPeerCount > 0
                    ? 'bg-[#ECFDF5] text-[#15803D] border-[#A7F3D0]'
                    : 'bg-[#FAF7F2] text-[#5C6B68] border-[#E4DDD0]'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    connectedPeerCount > 0 ? 'bg-[#16A34A]' : 'bg-[#D97706]'
                  }`}
                />
                <span>{voicePeersLabel}</span>
              </span>
            )}
          </div>

          {/* 1. Game Sounds (SFX) Slider + Mute Toggle */}
          <div className="rounded-xl bg-white/90 border border-[#EAE4DC] px-3 py-2.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                data-testid="audio-sfx-mute-toggle"
                onClick={() => {
                  toggleSfxMuted();
                  if (sfxMuted) {
                    window.setTimeout(() => audioManager.playTestTick(), 30);
                  }
                }}
                aria-pressed={sfxMuted}
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#143D3B] hover:text-[#FF5E4D] transition-colors cursor-pointer"
              >
                {sfxMuted ? (
                  <VolumeX className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                ) : (
                  <Volume2 className="w-4 h-4 text-[#FF5E4D] shrink-0" />
                )}
                <span>{t.audioGameSounds}</span>
              </button>
              <span
                dir="ltr"
                data-testid="audio-sfx-percent"
                className="text-[11px] font-extrabold tabular-nums text-[#5C6B68]"
              >
                {sfxPercent}%
              </span>
            </div>

            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={sfxPercent}
              data-testid="audio-sfx-slider"
              aria-label={t.audioGameSounds}
              onChange={(e) => {
                setSfxVolume(Number(e.target.value) / 100);
              }}
              onPointerUp={() => {
                audioManager.playTestTick();
              }}
              onKeyUp={() => {
                audioManager.playTestTick();
              }}
              className="w-full h-2 rounded-full appearance-none bg-[#EAE4DC] accent-[#FF5E4D] cursor-pointer touch-manipulation"
            />
          </div>

          {/* 2. Voice Volume Slider + Mute All Voices Toggle */}
          <div className="rounded-xl bg-white/90 border border-[#EAE4DC] px-3 py-2.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                data-testid="audio-voice-mute-toggle"
                onClick={toggleVoiceMuted}
                aria-pressed={voiceMuted}
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#143D3B] hover:text-[#1C5752] transition-colors cursor-pointer"
              >
                {voiceMuted ? (
                  <VolumeX className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                ) : (
                  <Headphones className="w-4 h-4 text-[#143D3B] shrink-0" />
                )}
                <span>{t.audioVoiceVolume}</span>
              </button>
              <span
                dir="ltr"
                data-testid="audio-voice-percent"
                className="text-[11px] font-extrabold tabular-nums text-[#5C6B68]"
              >
                {voicePercent}%
              </span>
            </div>

            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={voicePercent}
              data-testid="audio-voice-slider"
              aria-label={t.audioVoiceVolume}
              onChange={(e) => {
                setVoiceVolume(Number(e.target.value) / 100);
              }}
              className="w-full h-2 rounded-full appearance-none bg-[#EAE4DC] accent-[#143D3B] cursor-pointer touch-manipulation"
            />
          </div>

          {/* 3. Microphone Selector + Live Green Activity Bar */}
          <div className="rounded-xl bg-white/90 border border-[#EAE4DC] px-3 py-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={`mic-select-${triggerTestId}`}
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#143D3B]"
              >
                <Mic className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                <span>{t.audioMicrophone}</span>
              </label>
              <span className="text-[10px] font-bold text-[#6B7A77]">{t.audioMicTest}</span>
            </div>

            {micStatus === 'denied' ? (
              <p
                data-testid="audio-mic-denied-hint"
                className="text-[11px] font-bold text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-2.5 py-1.5"
              >
                {t.micPermissionDenied}
              </p>
            ) : (
              <select
                id={`mic-select-${triggerTestId}`}
                data-testid="audio-mic-select"
                value={selectedMicId}
                onChange={(e) => {
                  void selectMicDevice(e.target.value);
                }}
                className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[16px] sm:text-xs font-bold text-[#143D3B] focus:border-[#E5B53B] focus:outline-none touch-manipulation"
              >
                <option value="">{t.audioDefaultMic}</option>
                {availableMics.map((dev) => (
                  <option key={dev.deviceId} value={dev.deviceId}>
                    {dev.label}
                  </option>
                ))}
              </select>
            )}

            {/* Smooth Live Green Mic Activity Meter */}
            <div
              data-testid="audio-mic-level-bar"
              aria-hidden="true"
              className="h-2 w-full rounded-full bg-[#EFE9DF] overflow-hidden p-[1px]"
            >
              <div
                className={`h-full rounded-full transition-[width] duration-75 ${
                  micMuted
                    ? 'bg-[#D1D5DB]'
                    : 'bg-gradient-to-r from-[#22C55E] via-[#16A34A] to-[#E5B53B]'
                }`}
                style={{ width: `${micMuted ? 0 : Math.max(4, micMeterPct)}%` }}
              />
            </div>
          </div>

          {/* 4. Compact "Reconnect Voice" / "Refresh Audio" Action Button */}
          <button
            type="button"
            data-testid="audio-refresh-btn"
            onClick={() => {
              void handleRefresh();
            }}
            className="w-full min-h-[38px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-gradient-to-r from-[#143D3B] to-[#1D5451] hover:from-[#1A4D4A] hover:to-[#22625E] text-[#FFE082] border border-[#E5B53B]/55 text-xs font-extrabold shadow-xs transition-all cursor-pointer touch-manipulation"
          >
            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{isMultiplayerVoice ? t.reconnectVoiceBtn : t.audioRefreshBtn}</span>
          </button>
        </div>
      )}
    </div>
  );
}
