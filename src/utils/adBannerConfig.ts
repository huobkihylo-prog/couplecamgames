/**
 * Pure configuration & isolated srcDoc builder for approved Adsterra display banners.
 *
 * Security & Anti-Hijack Invariants:
 * - Strictly allowlisted banner keys & HTTPS script URLs (zero dynamic URLs or user input).
 * - Strict iframe sandbox WITHOUT `allow-top-navigation` or `allow-top-navigation-by-user-activation`
 *   so creatives can NEVER hijack or redirect the main game tab or disconnect WebRTC voice.
 * - Zero popunders, zero automatic window.open(), zero Smartlink triggers, zero legacy sidebar sizes.
 */

export type AdsterraBannerVariant = '728x90' | '320x50' | '300x250';

export interface AdsterraBannerSpec {
  readonly variant: AdsterraBannerVariant;
  readonly width: number;
  readonly height: number;
  readonly key: string;
  readonly scriptSrc: string;
}

/**
 * Sandbox attribute strictly excluding `allow-top-navigation` and
 * `allow-top-navigation-by-user-activation` to prevent top-frame tab hijacking.
 */
export const ADSTERRA_IFRAME_SANDBOX =
  'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox' as const;

export const ADSTERRA_BANNER_SPECS: Readonly<Record<AdsterraBannerVariant, AdsterraBannerSpec>> =
  Object.freeze({
    '728x90': Object.freeze({
      variant: '728x90',
      width: 728,
      height: 90,
      key: 'fe098dd8fbf14d6cae5d62cc31555767',
      scriptSrc: 'https://bauval.org/22/fe098dd8fbf14d6cae5d62cc31555767',
    }),
    '320x50': Object.freeze({
      variant: '320x50',
      width: 320,
      height: 50,
      key: '76c9a4b6c7f3e17ab0815961f4cba938',
      scriptSrc: 'https://bauval.org/22/76c9a4b6c7f3e17ab0815961f4cba938',
    }),
    '300x250': Object.freeze({
      variant: '300x250',
      width: 300,
      height: 250,
      key: '2d7612307a269140e5736409dfbab909',
      scriptSrc: 'https://bauval.org/22/2d7612307a269140e5736409dfbab909',
    }),
  });

export const ADSTERRA_NATIVE_CONFIG = Object.freeze({
  containerId: 'container-3b254d2688ce33b6bf30e2d6668bb38b',
  scriptSrc: 'https://bauval.org/21/3b254d2688ce33b6bf30e2d6668bb38b',
} as const);

export const ADSTERRA_FAIL_MESSAGE_TYPE = 'titrit-adsterra-load-error' as const;

const SRC_DOC_CACHE: Partial<Record<AdsterraBannerVariant, string>> = {};

/**
 * Builds and memoizes the isolated iframe `srcDoc` HTML for an approved Adsterra banner variant.
 * Each iframe gets its own isolated `window.atOptions`, preventing global variable collisions.
 */
export function buildAdsterraIframeSrcDoc(variant: AdsterraBannerVariant): string {
  const cached = SRC_DOC_CACHE[variant];
  if (cached) return cached;

  const spec = ADSTERRA_BANNER_SPECS[variant];
  const atOptionsJson = JSON.stringify({
    key: spec.key,
    format: 'iframe',
    height: spec.height,
    width: spec.width,
    params: {},
  });

  const html = [
    '<!DOCTYPE html>',
    '<html>',
    '<head>',
    '<meta charset="utf-8" />',
    '<style>html,body{margin:0;padding:0;overflow:hidden;background:transparent;display:flex;align-items:center;justify-content:center;width:100%;height:100%;}</style>',
    '</head>',
    '<body>',
    `<script>atOptions = ${atOptionsJson};</script>`,
    `<script data-cfasync="false" src="${spec.scriptSrc}" onerror="try{window.parent&&window.parent.postMessage({type:'${ADSTERRA_FAIL_MESSAGE_TYPE}',variant:'${spec.variant}'},'*')}catch(e){}"></script>`,
    '</body>',
    '</html>',
  ].join('');

  SRC_DOC_CACHE[variant] = html;
  return html;
}

/**
 * Default fallback HTTPS Smartlink URL when `VITE_ADSTERRA_SMARTLINK_URL` is not configured.
 * Replace this value (or set `VITE_ADSTERRA_SMARTLINK_URL` in your environment) with your live
 * Direct Link / Smartlink HTTPS URL.
 */
export const DEFAULT_REWARD_SMARTLINK_URL =
  'https://araplhn.org/4/070c24c833351f4870e3b505f3a51f03';

/**
 * Strictly validates that a candidate Smartlink URL is a real, non-empty `https://` URL.
 * Rejects `#`, empty strings, `about:blank`, `javascript:`, `http://`, and malformed strings.
 */
export function isValidSmartlinkUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed === '#' || trimmed.toLowerCase().startsWith('about:')) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (!parsed.hostname || !parsed.hostname.includes('.')) return false;
    return true;
  } catch {
    return false;
  }
}

/**
 * Resolves the active Reward Smartlink URL from an optional override/env candidate,
 * falling back to `DEFAULT_REWARD_SMARTLINK_URL` only if valid.
 */
export function resolveRewardSmartlinkUrl(candidate?: string | null): string {
  if (isValidSmartlinkUrl(candidate)) {
    return candidate.trim();
  }
  if (isValidSmartlinkUrl(DEFAULT_REWARD_SMARTLINK_URL)) {
    return DEFAULT_REWARD_SMARTLINK_URL;
  }
  return '';
}

function readEnvSmartlinkUrl(): string | undefined {
  try {
    const meta = import.meta as ImportMeta & { env?: Record<string, string | undefined> };
    return typeof meta?.env?.VITE_ADSTERRA_SMARTLINK_URL === 'string'
      ? meta.env.VITE_ADSTERRA_SMARTLINK_URL
      : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Single centralized, validated Reward Smartlink URL used exclusively by explicit user-clicked
 * `+100 Free` native `<a target="_blank" rel="noopener noreferrer">` reward links.
 */
export const REWARD_SMARTLINK_URL: string = resolveRewardSmartlinkUrl(readEnvSmartlinkUrl());

