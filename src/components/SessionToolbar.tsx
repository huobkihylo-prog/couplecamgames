import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  Handshake,
  LogOut,
  Mic,
  MicOff,
  RefreshCw,
  Settings,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ConnectionMode, ScreenView, VoiceConnectionStatus } from '../types/duoplay';
import { copyTextToClipboard } from '../utils/clipboard';
import { useI18n } from '../i18n/LanguageContext';
import { CoupleCamLogo } from './CoupleCamLogo';
import { LanguageSwitcher } from './LanguageSwitcher';
import { LocalSpeakingBars, VoiceStatusBadge } from './VoiceStatusBadge';

interface SessionToolbarProps {
  screen: ScreenView;
  connectionMode: ConnectionMode;
  roomCode: string;
  isHostOrAi: boolean;
  micMuted: boolean;
  hasLocalMic: boolean;
  localAudioLevel: number;
  voiceStatus: VoiceConnectionStatus;
  sfxMuted: boolean;
  onToggleMic: () => void;
  onRetryVoiceCall: () => void;
  onToggleSfx: () => void;
  onOpenRules?: () => void;
  onOpenTrade?: () => void;
  canOpenTrade?: boolean;
  onReturnToRoomMenu: () => void;
  onRequestLeaveRoom: () => void;
  onNotify?: (message: string, tone?: 'success' | 'info' | 'accent') => void;
}

function getInlineVoiceMeta(status: VoiceConnectionStatus): {
  dot: string;
  label: string;
  shortLabel: string;
  toneClass: string;
  isBlocked: boolean;
} {
  if (status === 'voice-live-relay') {
    return {
      dot: '🟢',
      label: 'Voice (4G)',
      shortLabel: 'Voice 4G',
      toneClass: 'text-[#15803D]',
      isBlocked: false,
    };
  }
  if (status === 'voice-live') {
    return {
      dot: '🟢',
      label: 'Voice Live',
      shortLabel: 'Live',
      toneClass: 'text-[#15803D]',
      isBlocked: false,
    };
  }
  if (status === 'blocked-failed') {
    return {
      dot: '🔴',
      label: 'Retry',
      shortLabel: 'Retry',
      toneClass: 'text-[#DC2626]',
      isBlocked: true,
    };
  }
  if (status === 'reconnecting') {
    return {
      dot: '🟡',
      label: 'Reconnecting…',
      shortLabel: 'Sync…',
      toneClass: 'text-[#B45309]',
      isBlocked: false,
    };
  }
  return {
    dot: '🟡',
    label: 'Voice…',
    shortLabel: 'Voice…',
    toneClass: 'text-[#B45309]',
    isBlocked: false,
  };
}

export function SessionToolbar({
  screen,
  connectionMode,
  roomCode,
  isHostOrAi,
  micMuted,
  hasLocalMic,
  localAudioLevel,
  voiceStatus,
  sfxMuted,
  onToggleMic,
  onRetryVoiceCall,
  onToggleSfx,
  onOpenRules,
  onOpenTrade,
  canOpenTrade = false,
  onReturnToRoomMenu,
  onRequestLeaveRoom,
  onNotify,
}: SessionToolbarProps) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!settingsOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [settingsOpen]);

  const handleCopyCode = async () => {
    if (!roomCode) return;
    const ok = await copyTextToClipboard(roomCode);
    if (ok) {
      setCopied(true);
      onNotify?.(t.toastCodeCopied, 'success');
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const isInGame = screen === 'parcheesi' || screen === 'monopoly';
  const isMonopoly = screen === 'monopoly';

  // IN-GAME ZERO-CLUTTER TOP BAR: Strictly NO room code (#XXXX), NO AI pill, 3 clean zones!
  if (isInGame) {
    const voiceMeta = getInlineVoiceMeta(voiceStatus);
    const showDuoVoiceStatus = connectionMode !== 'solo' && voiceStatus !== 'idle';

    return (
      <header
        data-testid="in-game-top-bar"
        className="sticky top-0 z-30 shrink-0 w-full border-b border-[#EAE4DC] bg-[#FAF7F2]/95 backdrop-blur-xl px-2 sm:px-4 py-1.5"
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-1.5 sm:gap-2">
          {/* LEFT: Discreet "← Salon" Button */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              data-testid="toolbar-back-room-menu"
              onClick={isHostOrAi ? onReturnToRoomMenu : onRequestLeaveRoom}
              title={isHostOrAi ? 'Retour au Salon' : t.leaveRoom}
              aria-label={isHostOrAi ? 'Retour au Salon' : t.leaveRoom}
              className="min-h-[34px] inline-flex items-center justify-center gap-1 px-2.5 sm:px-3 py-1 rounded-full text-xs font-extrabold bg-white text-[#1F242D] border border-[#EAE4DC] hover:bg-[#FFFDF9] hover:border-[#FF6B57]/40 shadow-2xs transition-all whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#FF6B57] shrink-0 rtl:rotate-180" />
              <span>Salon</span>
            </button>
          </div>

          {/* CENTER: Discreet "🟢 Voice Live • 🎙️ Micro" Badge */}
          <div
            data-testid="toolbar-voice-center"
            className="min-w-0 flex items-center justify-center"
          >
            <div className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 min-h-[34px] rounded-full bg-white border border-[#EAE4DC] shadow-2xs text-[11px] sm:text-xs font-bold">
              {showDuoVoiceStatus && (
                <>
                  {voiceMeta.isBlocked ? (
                    <button
                      type="button"
                      data-testid="voice-status-badge"
                      data-voice-status={voiceStatus}
                      onClick={onRetryVoiceCall}
                      title="Voice Blocked — Tap to Retry"
                      className="inline-flex items-center gap-1 text-[#DC2626] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      <span aria-hidden="true">{voiceMeta.dot}</span>
                      <span>{voiceMeta.shortLabel}</span>
                      <RefreshCw className="w-3 h-3 shrink-0" />
                    </button>
                  ) : (
                    <span
                      data-testid="voice-status-badge"
                      data-voice-status={voiceStatus}
                      className={`inline-flex items-center gap-1 whitespace-nowrap ${voiceMeta.toneClass}`}
                    >
                      <span aria-hidden="true">{voiceMeta.dot}</span>
                      <span className="hidden sm:inline">{voiceMeta.label}</span>
                      <span className="sm:hidden">{voiceMeta.shortLabel}</span>
                    </span>
                  )}
                  <span className="text-[#D6CBBB]" aria-hidden="true">
                    •
                  </span>
                </>
              )}

              <button
                type="button"
                data-testid="toolbar-mic-btn"
                onClick={onToggleMic}
                title={micMuted ? t.micMuted : t.micActive}
                aria-label={micMuted ? t.micMuted : t.micActive}
                aria-pressed={micMuted}
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                  micMuted
                    ? 'bg-[#FEE2E2] text-[#DC2626]'
                    : 'text-[#1F242D] hover:bg-[#FAF7F2]'
                }`}
              >
                {micMuted ? (
                  <MicOff className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Mic className="w-3.5 h-3.5 text-[#FF6B57] shrink-0" />
                )}
                <span>Micro</span>
                <LocalSpeakingBars level={localAudioLevel} muted={micMuted} hasMic={hasLocalMic} />
              </button>
            </div>
          </div>

          {/* RIGHT: Compact "📖 Règles" (+ "🤝 Échange" for Monopoly) */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {onOpenRules && (
              <button
                type="button"
                data-testid="toolbar-rules-btn"
                onClick={onOpenRules}
                aria-label="Règles"
                className="min-h-[34px] inline-flex items-center justify-center gap-1 px-2.5 sm:px-3 py-1 rounded-full bg-white hover:bg-[#FFFDF9] border border-[#EAE4DC] text-xs font-extrabold text-[#1F242D] shadow-2xs transition-colors whitespace-nowrap cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#FF6B57] shrink-0" />
                <span className={isMonopoly ? 'hidden sm:inline' : 'inline'}>Règles</span>
              </button>
            )}

            {isMonopoly && onOpenTrade && (
              <button
                type="button"
                data-testid="toolbar-trade-btn"
                disabled={!canOpenTrade}
                onClick={onOpenTrade}
                aria-label="Échange"
                className={`min-h-[34px] inline-flex items-center justify-center gap-1 px-2.5 sm:px-3 py-1 rounded-full border text-xs font-extrabold shadow-2xs transition-colors whitespace-nowrap ${
                  canOpenTrade
                    ? 'bg-white hover:bg-[#E6F6EF] border-[#EAE4DC] text-[#1F242D] cursor-pointer'
                    : 'bg-[#F5F2EC] border-[#EAE4DC] text-[#9CA3AF] cursor-not-allowed'
                }`}
              >
                <Handshake className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                <span className="hidden sm:inline">Échange</span>
              </button>
            )}
          </div>
        </div>
      </header>
    );
  }

  // ROOM MENU HEADER (Preserved cleanly with Logo, Room Code Pill, Voice, Mic & Settings)
  return (
    <header className="sticky top-0 z-30 shrink-0 w-full border-b border-[#EAE4DC] bg-[#FAF7F2]/94 backdrop-blur-xl shadow-[0_2px_12px_rgba(31,36,45,0.04)] px-2.5 sm:px-6 py-1.5 sm:py-2">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-1.5 sm:gap-2">
        {/* Left: Brand Logo + Room Code Pill */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <CoupleCamLogo size="sm" />

          {connectionMode === 'solo' ? (
            <span
              data-testid="toolbar-status-pill"
              className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 py-1 rounded-full bg-white border border-[#EAE4DC] text-[11px] sm:text-xs font-bold text-[#1F242D] shadow-sm whitespace-nowrap shrink-0"
            >
              <span aria-hidden="true">🤖</span>
              <span className="sm:hidden">{t.toolbarAiShort}</span>
              <span className="hidden sm:inline">{t.toolbarAiMode}</span>
            </span>
          ) : (
            roomCode && (
              <button
                type="button"
                data-testid="toolbar-copy-code"
                onClick={handleCopyCode}
                title={t.copyCodeBtn}
                aria-label={`${t.roomLabel} #${roomCode} — ${t.copyCodeBtn}`}
                className="min-h-[34px] inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-white border border-[#EAE4DC] hover:border-[#FF6B57]/45 text-[11px] sm:text-xs font-bold text-[#1F242D] shadow-sm transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="w-2 h-2 rounded-full bg-[#16A34A] shrink-0" />
                <span className="hidden sm:inline text-[#6B7280] font-semibold">
                  {t.toolbarLivePrefix}
                </span>
                <span
                  dir="ltr"
                  data-testid="toolbar-room-code"
                  className="font-mono font-extrabold text-[#1F242D] tabular-nums tracking-wider"
                >
                  #{roomCode}
                </span>
                {copied ? (
                  <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#16A34A] shrink-0" />
                ) : (
                  <Copy className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#6B7280] shrink-0" />
                )}
              </button>
            )
          )}
        </div>

        {/* Right: Voice Status Badge + Mic Toggle + Settings */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {connectionMode !== 'solo' && (
            <VoiceStatusBadge
              status={voiceStatus}
              onRetry={onRetryVoiceCall}
              compact
            />
          )}

          <button
            type="button"
            data-testid="toolbar-mic-btn"
            onClick={onToggleMic}
            title={micMuted ? t.micMuted : t.micActive}
            aria-label={micMuted ? t.micMuted : t.micActive}
            aria-pressed={micMuted}
            className={`h-9 px-2.5 inline-flex items-center justify-center gap-1.5 rounded-full border transition-all shrink-0 shadow-sm cursor-pointer ${
              micMuted
                ? 'bg-[#FEE2E2] text-[#DC2626] border-[#FCA5A5]'
                : 'bg-white text-[#1F242D] border-[#EAE4DC] hover:bg-[#FFFDF9]'
            }`}
          >
            {micMuted ? <MicOff className="w-4 h-4 shrink-0" /> : <Mic className="w-4 h-4 shrink-0" />}
            <LocalSpeakingBars level={localAudioLevel} muted={micMuted} hasMic={hasLocalMic} />
          </button>

          {/* Settings Popover */}
          <div ref={settingsRef} className="relative">
            <button
              type="button"
              data-testid="toolbar-settings-btn"
              onClick={() => setSettingsOpen((prev) => !prev)}
              title={t.toolbarSettingsLabel}
              aria-label={t.toolbarSettingsLabel}
              aria-expanded={settingsOpen}
              className={`w-9 h-9 inline-flex items-center justify-center rounded-full border transition-all shrink-0 shadow-sm cursor-pointer ${
                settingsOpen
                  ? 'bg-[#FF6B57] text-white border-[#FF6B57]'
                  : 'bg-white text-[#1F242D] border-[#EAE4DC] hover:bg-[#FFFDF9]'
              }`}
            >
              <Settings className="w-4 h-4 shrink-0" />
            </button>

            {settingsOpen && (
              <div
                data-testid="toolbar-settings-menu"
                className="absolute end-0 mt-2 w-64 rounded-2xl bg-white border border-[#EAE4DC] shadow-[0_12px_36px_rgba(31,36,45,0.14)] p-3 space-y-3 z-50"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#6B7280]">{t.toolbarLanguageLabel}</span>
                  <LanguageSwitcher />
                </div>

                <button
                  type="button"
                  onClick={onToggleSfx}
                  className="w-full min-h-[42px] flex items-center justify-between px-3 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#F3EEE6] border border-[#EAE4DC] text-xs font-bold text-[#1F242D] transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    {sfxMuted ? (
                      <VolumeX className="w-4 h-4 text-[#6B7280]" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-[#FF6B57]" />
                    )}
                    <span>{t.toolbarSfxLabel}</span>
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      sfxMuted ? 'bg-[#EAE4DC] text-[#6B7280]' : 'bg-[#E6F6EF] text-[#15803D]'
                    }`}
                  >
                    {sfxMuted ? 'OFF' : 'ON'}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="toolbar-leave-btn"
                  onClick={() => {
                    setSettingsOpen(false);
                    onRequestLeaveRoom();
                  }}
                  className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-bold bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA] hover:bg-[#FEE2E2] transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>{t.leaveRoom}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
