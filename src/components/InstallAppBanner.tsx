import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Download, X } from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';
import {
  isInstallBannerDismissed,
  isIosSafariUserAgent,
  isStandalonePwa,
  markInstallBannerDismissed,
} from '../utils/pwaUtils';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

/**
 * Crisp inline SVG matching iOS Safari's native Share icon (square with upward arrow).
 */
function SafariShareIconSvg({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 3.5V14.5M12 3.5L8.25 7.25M12 3.5L15.75 7.25"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6.5 11H5.5C4.67157 11 4 11.6716 4 12.5V19C4 19.8284 4.67157 20.5 5.5 20.5H18.5C19.3284 20.5 20 19.8284 20 19V12.5C20 11.6716 19.3284 11 18.5 11H17.5"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Crisp inline SVG matching iOS Safari's "Add to Home Screen" plus-in-rounded-square icon.
 */
function AddToHomeScreenIconSvg({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect
        x="3.5"
        y="3.5"
        width="17"
        height="17"
        rx="4"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M12 8V16M8 12H16"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface InstallAppBannerProps {
  className?: string;
}

/**
 * Non-intrusive Cream & Soft Pastel 3D install banner rendered ONLY on Welcome Screen
 * and Room Lobby (NEVER inside active games).
 * - Automatically hidden when running in standalone PWA mode.
 * - Dismissible for 7 days via localStorage (`titrit_install_dismissed_at`).
 * - Supports Android/Desktop `beforeinstallprompt` AND iOS Safari 2-step inline visual guide.
 */
export function InstallAppBanner({ className = '' }: InstallAppBannerProps) {
  const { t } = useI18n();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => isStandalonePwa());
  const [isIosSafari, setIsIosSafari] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
    return isIosSafariUserAgent(navigator.userAgent, navigator.maxTouchPoints ?? 0);
  });
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return isInstallBannerDismissed(window.localStorage);
  });
  const [iosGuideOpen, setIosGuideOpen] = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    setIsInstalled(isStandalonePwa(window));
    setIsIosSafari(isIosSafariUserAgent(navigator.userAgent, navigator.maxTouchPoints ?? 0));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    const mediaQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(display-mode: standalone)')
        : null;
    const handleDisplayModeChange = (ev: MediaQueryListEvent) => {
      if (ev.matches) {
        setIsInstalled(true);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    mediaQuery?.addEventListener?.('change', handleDisplayModeChange);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      mediaQuery?.removeEventListener?.('change', handleDisplayModeChange);
    };
  }, []);

  if (isInstalled || dismissed) {
    return null;
  }

  const canPromptNative = deferredPrompt !== null;
  if (!canPromptNative && !isIosSafari) {
    return null;
  }

  const handleDismiss = () => {
    markInstallBannerDismissed(typeof window !== 'undefined' ? window.localStorage : null);
    setDismissed(true);
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt || installing) return;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice?.outcome === 'accepted') {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
    } catch {
      // Ignore prompt errors
    } finally {
      setInstalling(false);
    }
  };

  return (
    <aside
      data-testid="install-app-banner"
      data-install-platform={canPromptNative ? 'chromium' : 'ios'}
      className={`tactile-card rounded-2xl bg-gradient-to-r from-[#FFFDF9] via-[#FFF9EF] to-[#FFF2EE] border border-[#EAE4DC] border-b-[3px] border-b-[#DDD2C2] px-3.5 py-2.5 sm:px-4 sm:py-3 ${className}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        {/* Top Row (Mobile) / Left Side (Desktop): Mini 3D Icon + Title/Sub + Mobile Dismiss */}
        <div className="flex items-center justify-between gap-2.5 min-w-0 flex-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/icon.svg"
              alt="TitritGames"
              width={40}
              height={40}
              className="w-10 h-10 rounded-xl shrink-0 drop-shadow-[0_4px_10px_rgba(182,128,13,0.22)] select-none"
            />
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-extrabold text-[#1F242D] leading-tight">
                {t.pwaBannerTitle}
              </p>
              <p className="text-[11px] font-medium text-[#6B7280] leading-snug">
                {t.pwaBannerSub}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="pwa-install-dismiss-mobile"
            onClick={handleDismiss}
            aria-label={t.pwaDismissAria}
            title={t.pwaDismissAria}
            className="sm:hidden w-8 h-8 rounded-full inline-flex items-center justify-center text-[#6B7280] hover:text-[#1F242D] hover:bg-white/80 transition-colors shrink-0 cursor-pointer touch-manipulation"
          >
            <X className="w-4 h-4 shrink-0" />
          </button>
        </div>

        {/* Bottom CTA (Mobile) / Right Actions (Desktop): Platform Action + Desktop Dismiss */}
        <div className="flex items-center gap-1.5 shrink-0">
          {canPromptNative ? (
            <button
              type="button"
              data-testid="pwa-install-btn"
              disabled={installing}
              onClick={() => void handleInstallClick()}
              className="btn-shine tactile-btn-coral w-full sm:w-auto min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-65 touch-manipulation"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>{t.pwaInstallBtn}</span>
            </button>
          ) : (
            <button
              type="button"
              data-testid="pwa-ios-guide-toggle"
              aria-expanded={iosGuideOpen}
              onClick={() => setIosGuideOpen((prev) => !prev)}
              className="tactile-btn-cream w-full sm:w-auto min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-extrabold text-[#1F242D] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer touch-manipulation"
            >
              <SafariShareIconSvg className="w-3.5 h-3.5 text-[#FF6B57] shrink-0" />
              <span>{t.pwaIosPillBtn}</span>
              {iosGuideOpen ? (
                <ChevronUp className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
              )}
            </button>
          )}

          <button
            type="button"
            data-testid="pwa-install-dismiss"
            onClick={handleDismiss}
            aria-label={t.pwaDismissAria}
            title={t.pwaDismissAria}
            className="hidden sm:inline-flex w-8 h-8 rounded-full items-center justify-center text-[#6B7280] hover:text-[#1F242D] hover:bg-white/80 transition-colors cursor-pointer touch-manipulation"
          >
            <X className="w-4 h-4 shrink-0" />
          </button>
        </div>
      </div>

      {/* Expandable 2-Step iOS Safari Visual Guide */}
      {!canPromptNative && isIosSafari && iosGuideOpen && (
        <div
          data-testid="pwa-ios-guide-panel"
          className="mt-3 pt-3 border-t border-[#EAE4DC] space-y-2"
        >
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#FF6B57]">
            {t.pwaIosGuideTitle}
          </p>
          <ol className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <li className="flex items-center gap-2.5 rounded-xl bg-white/95 border border-[#EAE4DC] px-3 py-2">
              <span className="w-8 h-8 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#2563EB] inline-flex items-center justify-center shrink-0">
                <SafariShareIconSvg className="w-4 h-4" />
              </span>
              <span className="text-xs font-semibold text-[#1F242D] leading-snug">
                <span className="font-extrabold text-[#FF6B57]">1.</span> {t.pwaIosStep1}
              </span>
            </li>
            <li className="flex items-center gap-2.5 rounded-xl bg-white/95 border border-[#EAE4DC] px-3 py-2">
              <span className="w-8 h-8 rounded-lg bg-[#FFF2EE] border border-[#FFD1C7] text-[#FF6B57] inline-flex items-center justify-center shrink-0">
                <AddToHomeScreenIconSvg className="w-4 h-4" />
              </span>
              <span className="text-xs font-semibold text-[#1F242D] leading-snug">
                <span className="font-extrabold text-[#FF6B57]">2.</span> {t.pwaIosStep2}
              </span>
            </li>
          </ol>
        </div>
      )}
    </aside>
  );
}
