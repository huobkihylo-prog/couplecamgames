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
import { TitritLogo3D } from './TitritLogo3D';
import { LanguageSwitcher } from './LanguageSwitcher';
import { LocalSpeakingBars, VoiceStatusBadge } from './VoiceStatusBadge';
import { GameFullscreenButton } from './GameFullscreenIcon';
import type { ActiveMatchStake } from '../game/coinsEngine';
import { LivePotBadge } from './CasinoBettingUI';
import { AudioSettingsPopover } from './AudioSettingsPopover';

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
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  activeStake?: ActiveMatchStake | null;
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
  isFullscreen = false,
  onToggleFullscreen,
  activeStake = null,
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

  const isInGame = screen === 'parcheesi' || screen === 'monopoly' || screen === 'mirage';
  const isMonopoly = screen === 'monopoly';

  // ULTRA-CLEAN IN-GAME MINIMAL TOP BAR: ZERO room code (#XXXX), ZERO logo banner, pure single-language!
  if (isInGame) {
    const showDuoVoiceStatus = connectionMode !== 'solo' && voiceStatus !== 'idle';
    const isBlocked = voiceStatus === 'blocked-failed';
    const isLive = voiceStatus === 'voice-live' || voiceStatus === 'voice-live-relay';
    const voiceDot = isBlocked ? '🔴' : isLive ? '🟢' : '🟡';
    const voiceShortText = isBlocked
      ? t.voiceStatusRetryShort
      : voiceStatus === 'voice-live-relay'
        ? t.voiceStatusLive4g
        : isLive
          ? t.voiceStatusLive
          : t.voiceStatusConnecting;
    const voiceToneClass = isBlocked
      ? 'text-[#DC2626]'
      : isLive
        ? 'text-[#15803D]'
        : 'text-[#B45309]';

    return (
      <header
        data-testid="in-game-top-bar"
        className="pwa-safe-top pwa-safe-x sticky top-0 z-30 shrink-0 w-full border-b border-[#EAE4DC] bg-[#FAF7F2]/95 backdrop-blur-xl px-2 sm:px-4 py-1"
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
          {/* LEFT: Compact "← Lobby" button + Live Pot Indicator when playing for coins */}
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              data-testid="toolbar-back-room-menu"
              onClick={isHostOrAi ? onReturnToRoomMenu : onRequestLeaveRoom}
              title={isHostOrAi ? t.backToRoomMenu : t.leaveRoom}
              aria-label={isHostOrAi ? t.backToRoomMenu : t.leaveRoom}
              className="min-h-[38px] min-w-[40px] inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-white text-[#1F242D] border border-[#EAE4DC] border-b-2 border-b-[#DDD3C5] hover:bg-[#FFFDF9] hover:border-[#FF6B57]/40 transition-all whitespace-nowrap cursor-pointer shrink-0 touch-manipulation"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#FF6B57] shrink-0 rtl:rotate-180" />
              <span>{t.lobbyShort}</span>
            </button>
            <LivePotBadge activeStake={activeStake} compact />
          </div>

          {/* CENTER (MIRAGE ONLY): Compact TitritGames + small MIRAGE sub-pill (ZERO room code) */}
          {screen === 'mirage' && (
            <div
              data-testid="mirage-topbar-brand"
              className="hidden sm:flex items-center justify-center gap-1.5 min-w-0"
            >
              <span className="font-extrabold tracking-tight text-sm sm:text-[15px] text-[#1F242D] whitespace-nowrap">
                Titrit<span className="text-[#FF6B57]">Games</span>
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#FFE8E2] border border-[#FFC7BC] text-[10px] font-black tracking-wider text-[#C83B28] whitespace-nowrap">
                MIRAGE
              </span>
            </div>
          )}

          {/* RIGHT: Compact Voice/Mute pill + Rules (+ Monopoly Trade) icon pills */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <div
              data-testid="toolbar-voice-center"
              className="inline-flex items-center gap-1 px-2 py-0.5 min-h-[32px] rounded-full bg-white border border-[#EAE4DC] border-b-2 border-b-[#DDD3C5] text-[11px] font-bold"
            >
              {showDuoVoiceStatus && (
                <>
                  {isBlocked ? (
                    <button
                      type="button"
                      data-testid="voice-status-badge"
                      data-voice-status={voiceStatus}
                      onClick={onRetryVoiceCall}
                      title={t.voiceStatusBlocked}
                      className="inline-flex items-center gap-1 text-[#DC2626] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      <span aria-hidden="true">{voiceDot}</span>
                      <span>{voiceShortText}</span>
                      <RefreshCw className="w-3 h-3 shrink-0" />
                    </button>
                  ) : (
                    <span
                      data-testid="voice-status-badge"
                      data-voice-status={voiceStatus}
                      className={`inline-flex items-center gap-1 whitespace-nowrap ${voiceToneClass}`}
                    >
                      <span aria-hidden="true">{voiceDot}</span>
                      <span className="hidden sm:inline">{voiceShortText}</span>
                    </span>
                  )}
                  <span className="text-[#D6CBBB]" aria-hidden="true">
                    ·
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
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full transition-all whitespace-nowrap cursor-pointer touch-manipulation ${
                  micMuted
                    ? 'bg-[#FEE2E2] text-[#DC2626]'
                    : localAudioLevel > 0.12
                      ? 'bg-[#ECFDF5] text-[#15803D] ring-2 ring-[#22C55E]/40'
                      : 'text-[#1F242D] hover:bg-[#FAF7F2]'
                }`}
              >
                {micMuted ? (
                  <MicOff className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Mic className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                )}
                <span className="hidden sm:inline">{t.micShort}</span>
                <LocalSpeakingBars level={localAudioLevel} muted={micMuted} hasMic={hasLocalMic} />
              </button>
            </div>

            <AudioSettingsPopover triggerTestId="toolbar-audio-btn" size="sm" />

            {onOpenRules && (
              <button
                type="button"
                data-testid="toolbar-rules-btn"
                onClick={onOpenRules}
                title={t.rulesShort}
                aria-label={t.rulesShort}
                className="min-h-[32px] inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-full bg-white hover:bg-[#FFFDF9] border border-[#EAE4DC] border-b-2 border-b-[#DDD3C5] text-xs font-extrabold text-[#1F242D] transition-colors whitespace-nowrap cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#FF6B57] shrink-0" />
                <span className="hidden sm:inline">{t.rulesShort}</span>
              </button>
            )}

            {isMonopoly && onOpenTrade && (
              <button
                type="button"
                data-testid="toolbar-trade-btn"
                disabled={!canOpenTrade}
                onClick={onOpenTrade}
                title={t.tradeShort}
                aria-label={t.tradeShort}
                className={`min-h-[32px] inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-full border text-xs font-extrabold transition-colors whitespace-nowrap ${
                  canOpenTrade
                    ? 'bg-white hover:bg-[#E6F6EF] border-[#EAE4DC] border-b-2 border-b-[#DDD3C5] text-[#1F242D] cursor-pointer'
                    : 'bg-[#F5F2EC] border-[#EAE4DC] text-[#9CA3AF] cursor-not-allowed'
                }`}
              >
                <Handshake className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                <span className="hidden sm:inline">{t.tradeShort}</span>
              </button>
            )}

            {onToggleFullscreen && (
              <GameFullscreenButton
                isFullscreen={isFullscreen}
                onToggle={onToggleFullscreen}
                testId="toolbar-fullscreen-btn"
                size="sm"
              />
            )}
          </div>
        </div>
      </header>
    );
  }

  // ROOM MENU HEADER: TitritGames 3D logo, room code pill, FR|EN|AR switcher, voice, mic & settings
  return (
    <header className="pwa-safe-top pwa-safe-x sticky top-0 z-30 shrink-0 w-full border-b border-[#EAE4DC] bg-[#FAF7F2]/94 backdrop-blur-xl shadow-[0_2px_12px_rgba(31,36,45,0.04)] px-2.5 sm:px-6 py-1.5 sm:py-2">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-1.5 sm:gap-2">
        {/* Left: 3D TitritGames Logo + Room Code Pill */}
        <div className="flex items-center gap-2 min-w-0">
          <TitritLogo3D size="sm" />

          {connectionMode === 'solo' ? (
            <span
              data-testid="toolbar-status-pill"
              className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 py-1 rounded-full bg-white border border-[#EAE4DC] text-[11px] sm:text-xs font-bold text-[#1F242D] shadow-2xs whitespace-nowrap shrink-0"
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
                aria-label={`${t.roomLabel} #${roomCode}`}
                className="min-h-[34px] inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-white border border-[#EAE4DC] hover:border-[#FF6B57]/45 text-[11px] sm:text-xs font-bold text-[#1F242D] shadow-2xs transition-all whitespace-nowrap shrink-0 cursor-pointer"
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

        {/* Right: Language Switcher + Voice Status + Mic + Settings */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden sm:block">
            <LanguageSwitcher />
          </div>

          {connectionMode !== 'solo' && (
            <VoiceStatusBadge status={voiceStatus} onRetry={onRetryVoiceCall} compact />
          )}

          <button
            type="button"
            data-testid="toolbar-mic-btn"
            onClick={onToggleMic}
            title={micMuted ? t.micMuted : t.micActive}
            aria-label={micMuted ? t.micMuted : t.micActive}
            aria-pressed={micMuted}
            className={`min-w-[40px] min-h-[40px] h-10 px-2.5 inline-flex items-center justify-center gap-1.5 rounded-full border transition-all shrink-0 shadow-2xs cursor-pointer touch-manipulation ${
              micMuted
                ? 'bg-[#FEE2E2] text-[#DC2626] border-[#FCA5A5]'
                : localAudioLevel > 0.12
                  ? 'bg-[#ECFDF5] text-[#15803D] border-[#22C55E] ring-2 ring-[#22C55E]/40'
                  : 'bg-white text-[#1F242D] border-[#EAE4DC] hover:bg-[#FFFDF9]'
            }`}
          >
            {micMuted ? <MicOff className="w-4 h-4 shrink-0" /> : <Mic className="w-4 h-4 shrink-0" />}
            <LocalSpeakingBars level={localAudioLevel} muted={micMuted} hasMic={hasLocalMic} />
          </button>

          <AudioSettingsPopover triggerTestId="toolbar-audio-btn" size="md" />

          {/* Settings Popover */}
          <div ref={settingsRef} className="relative">
            <button
              type="button"
              data-testid="toolbar-settings-btn"
              onClick={() => setSettingsOpen((prev) => !prev)}
              title={t.toolbarSettingsLabel}
              aria-label={t.toolbarSettingsLabel}
              aria-expanded={settingsOpen}
              className={`min-w-[40px] min-h-[40px] w-10 h-10 inline-flex items-center justify-center rounded-full border transition-all shrink-0 shadow-2xs cursor-pointer touch-manipulation ${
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
                    {sfxMuted ? t.sfxOff : t.sfxOn}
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
