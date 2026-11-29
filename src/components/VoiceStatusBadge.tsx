import { RefreshCw } from 'lucide-react';
import type { VoiceConnectionStatus } from '../types/duoplay';

interface LocalSpeakingBarsProps {
  level: number;
  muted: boolean;
  hasMic: boolean;
}

/**
 * Tiny animated 3-bar speaking meter driven purely by `localStream` RMS audio level
 * so each player can visually confirm their microphone is picking up sound.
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
}

/**
 * Live diagnostic voice status pill displayed right next to the 🎙️ Mic button:
 * - 🟡 Waiting for partner...
 * - 🟡 Negotiating (Offer/Answer)...
 * - 🟡 Connecting (ICE)...
 * - 🟢 Voice Live (confirmed via pc.getStats() inbound audio bytesReceived increasing)
 * - 🔴 Blocked by Network — Tap to Retry
 */
export function VoiceStatusBadge({ status, onRetry, compact = false }: VoiceStatusBadgeProps) {
  if (status === 'idle') return null;

  if (status === 'waiting-partner') {
    return (
      <span
        data-testid="voice-status-badge"
        data-voice-status={status}
        title="Waiting for partner..."
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FEF6DC] border border-[#FDE68A] text-[#92400E] text-[10px] sm:text-[11px] font-bold whitespace-nowrap shrink-0"
      >
        <span aria-hidden="true">🟡</span>
        <span className={compact ? 'hidden md:inline' : 'inline'}>Waiting for partner...</span>
      </span>
    );
  }

  if (status === 'negotiating') {
    return (
      <span
        data-testid="voice-status-badge"
        data-voice-status={status}
        title="Negotiating (Offer/Answer)..."
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FEF6DC] border border-[#FDE68A] text-[#92400E] text-[10px] sm:text-[11px] font-bold whitespace-nowrap shrink-0"
      >
        <span aria-hidden="true">🟡</span>
        <span className={compact ? 'hidden md:inline' : 'inline'}>
          Negotiating (Offer/Answer)...
        </span>
      </span>
    );
  }

  if (status === 'connecting-ice') {
    return (
      <span
        data-testid="voice-status-badge"
        data-voice-status={status}
        title="Connecting (ICE)..."
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FEF6DC] border border-[#FDE68A] text-[#92400E] text-[10px] sm:text-[11px] font-bold whitespace-nowrap shrink-0"
      >
        <span aria-hidden="true">🟡</span>
        <span className={compact ? 'hidden md:inline' : 'inline'}>Connecting (ICE)...</span>
      </span>
    );
  }

  if (status === 'voice-live') {
    return (
      <span
        data-testid="voice-status-badge"
        data-voice-status={status}
        title="Voice Live"
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E6F6EF] border border-[#BBF7D0] text-[#15803D] text-[10px] sm:text-[11px] font-bold whitespace-nowrap shrink-0"
      >
        <span aria-hidden="true">🟢</span>
        <span className={compact ? 'hidden sm:inline' : 'inline'}>Voice Live</span>
      </span>
    );
  }

  // status === 'blocked-failed'
  return (
    <button
      type="button"
      data-testid="voice-status-badge"
      data-voice-status={status}
      onClick={onRetry}
      title="Blocked by Network — Tap to Retry"
      aria-label="Blocked by Network — Tap to Retry"
      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FCA5A5] text-[#DC2626] text-[10px] sm:text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
    >
      <span aria-hidden="true">🔴</span>
      <span className={compact ? 'hidden sm:inline' : 'inline'}>
        Blocked by Network — Tap to Retry
      </span>
      <RefreshCw className="w-3 h-3 shrink-0" />
    </button>
  );
}
