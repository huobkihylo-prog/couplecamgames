import { useI18n } from '../i18n/LanguageContext';

/**
 * Crisp YouTube-style inline SVG icon shared across all TitritGames titles:
 * - Normal mode: 4 outward corner brackets (Enter Fullscreen)
 * - Fullscreen mode: 4 inward corner brackets (Exit Fullscreen)
 */
export function GameFullscreenIcon({
  isFullscreen,
  className = 'w-4 h-4',
}: {
  isFullscreen: boolean;
  className?: string;
}) {
  if (isFullscreen) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.35"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
      >
        <path d="M9 4v5H4" />
        <path d="M15 4v5h5" />
        <path d="M9 20v-5H4" />
        <path d="M15 20v-5h5" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.35"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 9V4h5" />
      <path d="M20 9V4h-5" />
      <path d="M4 15v5h5" />
      <path d="M20 15v5h-5" />
    </svg>
  );
}

interface GameFullscreenButtonProps {
  isFullscreen: boolean;
  onToggle: () => void;
  testId?: string;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Glossy 3D Cream & Soft Pastel YouTube-style Fullscreen toggle button
 * reusing the pure FR / EN / AR labels from `i18n.ts`.
 */
export function GameFullscreenButton({
  isFullscreen,
  onToggle,
  testId = 'game-fullscreen-btn',
  size = 'sm',
  className = '',
}: GameFullscreenButtonProps) {
  const { t } = useI18n();
  const label = isFullscreen ? t.poolFullscreenExit : t.poolFullscreenEnter;

  const sizeClass = size === 'md' ? 'w-9 h-9 sm:w-10 sm:h-10' : 'w-8 h-8';
  const iconClass = size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5 sm:w-4 sm:h-4';

  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onToggle}
      aria-label={label}
      title={label}
      className={`${sizeClass} rounded-full inline-flex items-center justify-center text-[#1F242D] shrink-0 cursor-pointer transition-all hover:scale-105 active:scale-95 ${
        isFullscreen
          ? 'bg-white/95 hover:bg-[#FEF6DC] border border-[#E8B931]/65 shadow-[0_3px_10px_rgba(31,36,45,0.12),inset_0_-2px_4px_rgba(232,185,49,0.16)]'
          : 'bg-white hover:bg-[#FEF6DC] border border-[#EAE4DC] border-b-2 border-b-[#DDD3C5] shadow-[0_3px_10px_rgba(31,36,45,0.08),inset_0_-2px_4px_rgba(31,36,45,0.05)]'
      } ${className}`}
    >
      <GameFullscreenIcon isFullscreen={isFullscreen} className={`${iconClass} text-[#1F242D]`} />
    </button>
  );
}
