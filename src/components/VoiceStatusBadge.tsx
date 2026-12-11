import { RefreshCw } from 'lucide-react';
import type { VoiceConnectionStatus } from '../types/duoplay';
import { useI18n } from '../i18n/LanguageContext';

interface LocalSpeakingBarsProps {
  level: number;
  muted: boolean;
  hasMic: boolean;
}

/**
 * Tiny animated 3-bar speaking meter driven purely by `localStream` RMS audio level.
 */
export function LocalSpeakingBars({ level, muted, hasMic }: LocalSpeakingBarsProps) {
  const active = hasMic && !muted;
  const clamped = active ? Math.max(0, Math.min(1, level)) : 0;
  const bar1 = active ? Math.max(24, Math.min(100, Math.round(24 + clamped * 95))) : 22;
  const bar2 = active ? Math.max(30, Math.min(100, Math.round(30 + clamped * 125))) : 22;
  const bar3 = active ? Math.max(24, Math.min(100, Math.round(24 + clamped * 85))) : 22;
  const isLoud = active && clamped > 0.08;

  return (
    <span
      data-testid="local-mic-level-bars"
      data-speaking={isLoud ? 'true' : 'false'}
      aria-hidden="true"
      className="inline-flex items-end gap-[2px] h-3.5 w-3 shrink-0"
    >
      <span
        style={{ height: `${bar1}%` }}
        className={`w-[3px] rounded-full transition-[height] duration-75 ${
          !active ? 'bg-[#CBD5E1]' : isLoud ? 'bg-[#16A34A]' : 'bg-[#FF6B57]/70'
        }`}
      />
      <span
        style={{ height: `${bar2}%` }}
        className={`w-[3px] rounded-full transition-[height] duration-75 ${
          !active ? 'bg-[#CBD5E1]' : isLoud ? 'bg-[#16A34A]' : 'bg-[#FF6B57]/85'
        }`}
      />
      <span
        style={{ height: `${bar3}%` }}
        className={`w-[3px] rounded-full transition-[height] duration-75 ${
          !active ? 'bg-[#CBD5E1]' : isLoud ? 'bg-[#16A34A]' : 'bg-[#FF6B57]/70'
        }`}
      />
    </span>
  );
}

interface VoiceStatusBadgeProps {
  status: VoiceConnectionStatus;
  onRetry: () => void;
  compact?: boolean;
  nativeCompact?: boolean;
}

/**
 * Compact localized live voice status indicator displayed next to the Mic button or Players bar.
 */
export function VoiceStatusBadge({
  status,
  onRetry,
  compact = false,
  nativeCompact = false,
}: VoiceStatusBadgeProps) {
  const { t } = useI18n();
  if (status === 'idle') return null;

  if (nativeCompact) {
    if (
      status === 'waiting-partner' ||
      status === 'negotiating' ||
      status === 'connecting-ice' ||
      status === 'reconnecting'
    ) {
      const fullTitle =
        status === 'reconnecting' ? t.voiceStatusReconnecting : t.voiceStatusConnecting;
      return (
        <span
          data-testid="voice-status-badge"
          data-voice-status={status}
          title={fullTitle}
          aria-label={fullTitle}
          className="h-8 px-2.5 rounded-full bg-[#FEF6DC] border border-[#F5D67B] text-[#92400E] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-[0_1px_3px_rgba(18,52,40,0.05)]"
        >
          <span
            aria-hidden="true"
            className="w-2 h-2 rounded-full bg-[#F59E0B] animate-pulse shrink-0"
          />
          <span>Audio…</span>
        </span>
      );
    }

    if (status === 'voice-live' || status === 'voice-live-relay') {
      const fullTitle =
        status === 'voice-live-relay' ? t.voiceStatusLive4g : t.voiceStatusLive;
      return (
        <span
          data-testid="voice-status-badge"
          data-voice-status={status}
          title={fullTitle}
          aria-label={fullTitle}
          className="h-8 px-2.5 rounded-full bg-[#E6F6EF] border border-[#86EFAC] text-[#15803D] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-[0_1px_3px_rgba(18,52,40,0.05)]"
        >
          <span aria-hidden="true" className="w-2 h-2 rounded-full bg-[#16A34A] shrink-0" />
          <span>{status === 'voice-live-relay' ? 'Audio 4G' : 'Audio OK'}</span>
        </span>
      );
    }

    return (
      <button
        type="button"
        data-testid="voice-status-badge"
        data-voice-status={status}
        onClick={onRetry}
        title={t.voiceStatusBlocked}
        aria-label={t.voiceStatusBlocked}
        className="h-8 px-2.5 rounded-full bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FCA5A5] text-[#DC2626] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-[0_1px_3px_rgba(18,52,40,0.05)] active:scale-95 transition-all cursor-pointer"
      >
        <span aria-hidden="true" className="w-2 h-2 rounded-full bg-[#EF4444] shrink-0" />
        <span>Audio</span>
        <RefreshCw className="w-3 h-3 shrink-0" />
      </button>
    );
  }

  if (
    status === 'waiting-partner' ||
    status === 'negotiating' ||
    status === 'connecting-ice'
  ) {
    return (
      <span
        data-testid="voice-status-badge"
        data-voice-status={status}
        title={t.voiceStatusConnecting}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FEF6DC] border border-[#FDE68A] text-[#92400E] text-[10px] sm:text-[11px] font-bold whitespace-nowrap shrink-0"
      >
        <span aria-hidden="true">🟡</span>
        <span className={compact ? 'hidden md:inline' : 'inline'}>{t.voiceStatusConnecting}</span>
      </span>
    );
  }

  if (status === 'reconnecting') {
    return (
      <span
        data-testid="voice-status-badge"
        data-voice-status={status}
        title={t.voiceStatusReconnecting}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FEF6DC] border border-[#FDE68A] text-[#92400E] text-[10px] sm:text-[11px] font-bold whitespace-nowrap shrink-0"
      >
        <span aria-hidden="true">🟡</span>
        <span className={compact ? 'hidden sm:inline' : 'inline'}>{t.voiceStatusReconnecting}</span>
      </span>
    );
  }

  if (status === 'voice-live' || status === 'voice-live-relay') {
    const label = status === 'voice-live-relay' ? t.voiceStatusLive4g : t.voiceStatusLive;
    return (
      <span
        data-testid="voice-status-badge"
        data-voice-status={status}
        title={label}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E6F6EF] border border-[#BBF7D0] text-[#15803D] text-[10px] sm:text-[11px] font-bold whitespace-nowrap shrink-0"
      >
        <span aria-hidden="true">🟢</span>
        <span className={compact ? 'hidden sm:inline' : 'inline'}>{label}</span>
      </span>
    );
  }

  return (
    <button
      type="button"
      data-testid="voice-status-badge"
      data-voice-status={status}
      onClick={onRetry}
      title={t.voiceStatusBlocked}
      aria-label={t.voiceStatusBlocked}
      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FCA5A5] text-[#DC2626] text-[10px] sm:text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
    >
      <span aria-hidden="true">🔴</span>
      <span className={compact ? 'hidden sm:inline' : 'inline'}>{t.voiceStatusBlocked}</span>
      <RefreshCw className="w-3 h-3 shrink-0" />
    </button>
  );
}
