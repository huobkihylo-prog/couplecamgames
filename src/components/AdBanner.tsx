import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../i18n/LanguageContext';
import {
  ADSTERRA_BANNER_SPECS,
  ADSTERRA_FAIL_MESSAGE_TYPE,
  ADSTERRA_IFRAME_SANDBOX,
  ADSTERRA_NATIVE_CONFIG,
  buildAdsterraIframeSrcDoc,
  type AdsterraBannerVariant,
} from '../utils/adBannerConfig';

export interface AdsterraIframeBannerProps {
  variant: AdsterraBannerVariant;
  className?: string;
  testId?: string;
}

const RESERVED_SIZE_CLASSES: Readonly<Record<AdsterraBannerVariant, string>> = Object.freeze({
  '728x90': 'w-[728px] h-[90px]',
  '320x50': 'w-[320px] h-[50px]',
  '300x250': 'w-[300px] h-[250px]',
});

/**
 * Isolated, luxury Riad Royal framed Adsterra display banner (`728x90`, `320x50`, `300x250`).
 *
 * - Renders inside its own sandboxed `<iframe srcDoc>` (zero global `atOptions` collisions).
 * - Sandbox strictly omits `allow-top-navigation*` so ads can never redirect the main game tab
 *   or disrupt active WebRTC voice calls.
 * - Reserves exact dimensions to prevent layout shift; collapses gracefully if blocked.
 * - Wrapped in `React.memo` so parent re-renders never reload or flicker the creative.
 */
export const AdsterraIframeBanner = memo(function AdsterraIframeBanner({
  variant,
  className = '',
  testId,
}: AdsterraIframeBannerProps) {
  const { t } = useI18n();
  const [failed, setFailed] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const spec = ADSTERRA_BANNER_SPECS[variant];
  const srcDoc = useMemo(() => buildAdsterraIframeSrcDoc(variant), [variant]);

  useEffect(() => {
    setFailed(false);
  }, [variant]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) return;
      const payload = event.data as { type?: unknown; variant?: unknown } | null;
      if (
        payload &&
        payload.type === ADSTERRA_FAIL_MESSAGE_TYPE &&
        payload.variant === variant
      ) {
        setFailed(true);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
    };
  }, [variant]);

  if (failed) {
    return null;
  }

  return (
    <aside
      aria-label={t.adSponsored}
      data-testid={testId ?? `adsterra-banner-${variant}`}
      data-ad-variant={variant}
      className={`max-w-full bg-[#FAF7F2]/80 border border-[#EAE1D3] rounded-2xl p-2 flex flex-col items-center justify-center overflow-hidden ${className}`}
    >
      <span
        data-testid={testId ? `${testId}-label` : `adsterra-label-${variant}`}
        className="text-[10px] font-semibold tracking-wider uppercase text-[#143D3B]/45 mb-1 select-none leading-none"
      >
        {t.adSponsored}
      </span>

      <div
        className={`${RESERVED_SIZE_CLASSES[variant]} max-w-full flex items-center justify-center overflow-hidden`}
      >
        <iframe
          ref={iframeRef}
          title={`${t.adSponsored} ${variant}`}
          srcDoc={srcDoc}
          width={spec.width}
          height={spec.height}
          scrolling="no"
          frameBorder={0}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          sandbox={ADSTERRA_IFRAME_SANDBOX}
          onError={() => setFailed(true)}
          className="block border-0 bg-transparent overflow-hidden shrink-0"
        />
      </div>
    </aside>
  );
});

export interface AdsterraNativeBannerProps {
  className?: string;
  testId?: string;
}

/**
 * Isolated, Riad Royal framed Adsterra Native Banner.
 *
 * - Injects the approved native banner script cleanly once inside its own wrapper container
 *   and tears it down cleanly on unmount so switching screens never duplicates scripts.
 * - Collapses gracefully on ad-block / network error with zero console errors.
 */
export const AdsterraNativeBanner = memo(function AdsterraNativeBanner({
  className = '',
  testId = 'adsterra-native-banner',
}: AdsterraNativeBannerProps) {
  const { t } = useI18n();
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper || typeof document === 'undefined') return;

    setFailed(false);
    const script = document.createElement('script');
    script.async = true;
    script.setAttribute('fetchpriority', 'high');
    script.setAttribute('data-cfasync', 'false');
    script.src = ADSTERRA_NATIVE_CONFIG.scriptSrc;
    script.onerror = () => {
      setFailed(true);
    };

    wrapper.appendChild(script);

    return () => {
      if (script.parentNode === wrapper) {
        wrapper.removeChild(script);
      }
      const container = wrapper.querySelector(`#${ADSTERRA_NATIVE_CONFIG.containerId}`);
      if (container) {
        container.replaceChildren();
      }
    };
  }, []);

  if (failed) {
    return null;
  }

  return (
    <aside
      aria-label={t.adSponsored}
      data-testid={testId}
      className={`w-full max-w-[704px] bg-[#FAF7F2]/80 border border-[#EAE1D3] rounded-2xl p-2 flex flex-col items-center justify-center overflow-hidden text-[#143D3B] [&_a]:text-[#143D3B] [&_a:hover]:text-[#0E2C2A] ${className}`}
    >
      <span className="text-[10px] font-semibold tracking-wider uppercase text-[#143D3B]/45 mb-1 select-none leading-none">
        {t.adSponsored}
      </span>
      <div ref={wrapperRef} className="w-full flex flex-col items-center justify-center">
        <div
          id={ADSTERRA_NATIVE_CONFIG.containerId}
          className="w-full max-w-[680px] min-h-[90px] text-[#143D3B]"
        />
      </div>
    </aside>
  );
});

/**
 * Responsive Room Lobby footer slot:
 * - Desktop (`>= 768px`, `hidden md:flex`): mounts ONLY `728x90`
 * - Mobile (`< 768px`, `flex md:hidden`): mounts ONLY `320x50`
 * Guarantees strictly 1 mounted and 1 visible ad unit on the Lobby screen with zero hidden ad loads.
 */
export const LobbyResponsiveAdSlot = memo(function LobbyResponsiveAdSlot() {
  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
    return window.matchMedia('(min-width: 768px)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => {
      mq.removeEventListener('change', onChange);
    };
  }, []);

  return (
    <div
      data-testid="lobby-footer-ad-slot"
      className="mt-5 w-full flex flex-col items-center justify-center"
    >
      <div className="hidden md:flex justify-center w-full">
        {isDesktop && <AdsterraIframeBanner variant="728x90" testId="lobby-ad-desktop" />}
      </div>
      <div className="flex md:hidden justify-center w-full">
        {!isDesktop && <AdsterraIframeBanner variant="320x50" testId="lobby-ad-mobile" />}
      </div>
    </div>
  );
});

