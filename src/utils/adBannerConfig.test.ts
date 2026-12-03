import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADSTERRA_BANNER_SPECS,
  ADSTERRA_FAIL_MESSAGE_TYPE,
  ADSTERRA_IFRAME_SANDBOX,
  ADSTERRA_NATIVE_CONFIG,
  buildAdsterraIframeSrcDoc,
  type AdsterraBannerVariant,
} from './adBannerConfig';
import { TRANSLATIONS } from '../i18n/i18n';

test('Adsterra banner allowlist contains ONLY the 3 approved display variants with exact keys and URLs', () => {
  const variants = Object.keys(ADSTERRA_BANNER_SPECS).sort();
  assert.deepEqual(variants, ['300x250', '320x50', '728x90']);

  assert.equal(ADSTERRA_BANNER_SPECS['728x90'].width, 728);
  assert.equal(ADSTERRA_BANNER_SPECS['728x90'].height, 90);
  assert.equal(ADSTERRA_BANNER_SPECS['728x90'].key, 'fe098dd8fbf14d6cae5d62cc31555767');
  assert.equal(
    ADSTERRA_BANNER_SPECS['728x90'].scriptSrc,
    'https://bauval.org/22/fe098dd8fbf14d6cae5d62cc31555767',
  );

  assert.equal(ADSTERRA_BANNER_SPECS['320x50'].width, 320);
  assert.equal(ADSTERRA_BANNER_SPECS['320x50'].height, 50);
  assert.equal(ADSTERRA_BANNER_SPECS['320x50'].key, '76c9a4b6c7f3e17ab0815961f4cba938');
  assert.equal(
    ADSTERRA_BANNER_SPECS['320x50'].scriptSrc,
    'https://bauval.org/22/76c9a4b6c7f3e17ab0815961f4cba938',
  );

  assert.equal(ADSTERRA_BANNER_SPECS['300x250'].width, 300);
  assert.equal(ADSTERRA_BANNER_SPECS['300x250'].height, 250);
  assert.equal(ADSTERRA_BANNER_SPECS['300x250'].key, '2d7612307a269140e5736409dfbab909');
  assert.equal(
    ADSTERRA_BANNER_SPECS['300x250'].scriptSrc,
    'https://bauval.org/22/2d7612307a269140e5736409dfbab909',
  );

  assert.equal(ADSTERRA_NATIVE_CONFIG.containerId, 'container-3b254d2688ce33b6bf30e2d6668bb38b');
  assert.equal(
    ADSTERRA_NATIVE_CONFIG.scriptSrc,
    'https://bauval.org/21/3b254d2688ce33b6bf30e2d6668bb38b',
  );
});

test('Iframe sandbox strictly blocks top-frame navigation to prevent tab hijacking', () => {
  const tokens = ADSTERRA_IFRAME_SANDBOX.split(/\s+/);
  assert.ok(tokens.includes('allow-scripts'));
  assert.ok(tokens.includes('allow-same-origin'));
  assert.ok(tokens.includes('allow-popups'));
  assert.ok(tokens.includes('allow-popups-to-escape-sandbox'));
  assert.equal(
    tokens.includes('allow-top-navigation'),
    false,
    'allow-top-navigation MUST NEVER be enabled',
  );
  assert.equal(
    tokens.includes('allow-top-navigation-by-user-activation'),
    false,
    'allow-top-navigation-by-user-activation MUST NEVER be enabled',
  );
});

test('buildAdsterraIframeSrcDoc builds isolated, memoized, zero-scroll transparent HTML per variant', () => {
  const variants: AdsterraBannerVariant[] = ['728x90', '320x50', '300x250'];
  for (const variant of variants) {
    const spec = ADSTERRA_BANNER_SPECS[variant];
    const html1 = buildAdsterraIframeSrcDoc(variant);
    const html2 = buildAdsterraIframeSrcDoc(variant);

    // Memoized referential identity
    assert.equal(html1, html2);
    assert.ok(html1.includes('overflow:hidden'));
    assert.ok(html1.includes('background:transparent'));
    assert.ok(html1.includes(`"key":"${spec.key}"`));
    assert.ok(html1.includes(`"width":${spec.width}`));
    assert.ok(html1.includes(`"height":${spec.height}`));
    assert.ok(html1.includes(`data-cfasync="false" src="${spec.scriptSrc}"`));
    assert.ok(html1.includes(ADSTERRA_FAIL_MESSAGE_TYPE));
    // Never auto-opens popups
    assert.equal(html1.includes('window.open'), false);
  }
});

test('Localized discreet Sponsored ad label is 100% pure across EN, FR, and AR', () => {
  assert.equal(TRANSLATIONS.en.adSponsored, 'Sponsored');
  assert.equal(TRANSLATIONS.fr.adSponsored, 'Publicité');
  assert.equal(TRANSLATIONS.ar.adSponsored, 'إعلان');
});
