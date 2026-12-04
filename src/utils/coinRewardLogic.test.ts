import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_REWARD_SMARTLINK_URL,
  REWARD_SMARTLINK_URL,
  isValidSmartlinkUrl,
  resolveRewardSmartlinkUrl,
} from './adConfig';
import {
  REWARD_COOLDOWN_MS,
  REWARD_COOLDOWN_STORAGE_KEY,
  REWARD_FALLBACK_TIMEOUT_MS,
  REWARD_RETURN_MIN_DELAY_MS,
  REWARD_UI_SWITCH_DELAY_MS,
  getRewardCooldownRemainingMs,
  getRewardCooldownRemainingSeconds,
  loadRewardCooldownUntil,
  resolveRewardButtonMode,
  saveRewardCooldownUntil,
  shouldCreditOnReturnEvent,
  type RewardStorageLike,
} from './coinRewardLogic';
import {
  INITIAL_WALLET_COINS,
  createDefaultWalletState,
  creditSmartlinkReward,
} from '../game/coinsEngine';
import { TRANSLATIONS } from '../i18n/i18n';

function createMemoryStorage(): RewardStorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem(key: string) {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    },
  };
}

test('isValidSmartlinkUrl strictly enforces real https:// URLs and rejects unsafe/blank values', () => {
  assert.equal(isValidSmartlinkUrl('https://bauval.org/smartlink/abc'), true);
  assert.equal(isValidSmartlinkUrl('  https://example.com/offer?id=123  '), true);
  assert.equal(isValidSmartlinkUrl(DEFAULT_REWARD_SMARTLINK_URL), true);
  assert.equal(isValidSmartlinkUrl(REWARD_SMARTLINK_URL), true);

  assert.equal(isValidSmartlinkUrl(''), false);
  assert.equal(isValidSmartlinkUrl('#'), false);
  assert.equal(isValidSmartlinkUrl('about:blank'), false);
  assert.equal(isValidSmartlinkUrl('javascript:alert(1)'), false);
  assert.equal(isValidSmartlinkUrl('http://insecure.example.com/offer'), false);
  assert.equal(isValidSmartlinkUrl('https://localhost'), false);
  assert.equal(isValidSmartlinkUrl(null), false);
  assert.equal(isValidSmartlinkUrl(undefined), false);

  assert.equal(
    resolveRewardSmartlinkUrl('https://partner.example.com/go'),
    'https://partner.example.com/go',
  );
  assert.equal(resolveRewardSmartlinkUrl('#'), DEFAULT_REWARD_SMARTLINK_URL);
  assert.equal(resolveRewardSmartlinkUrl('about:blank'), DEFAULT_REWARD_SMARTLINK_URL);
});

test('reward cooldown persists under titrit_reward_cooldown_until and expires cleanly after 60s', () => {
  assert.equal(REWARD_COOLDOWN_STORAGE_KEY, 'titrit_reward_cooldown_until');
  assert.equal(REWARD_COOLDOWN_MS, 60_000);
  assert.equal(REWARD_UI_SWITCH_DELAY_MS, 150);
  assert.equal(REWARD_FALLBACK_TIMEOUT_MS, 4_000);

  const storage = createMemoryStorage();
  const now = 1_700_000_000_000;
  const until = now + REWARD_COOLDOWN_MS;

  saveRewardCooldownUntil(until, storage);
  assert.equal(storage.getItem(REWARD_COOLDOWN_STORAGE_KEY), String(until));
  assert.equal(loadRewardCooldownUntil(storage, now), until);
  assert.equal(getRewardCooldownRemainingMs(until, now), 60_000);
  assert.equal(getRewardCooldownRemainingSeconds(until, now + 1_100), 59);
  assert.equal(getRewardCooldownRemainingSeconds(until, now + 59_500), 1);
  assert.equal(getRewardCooldownRemainingSeconds(until, now + 60_000), 0);
  assert.equal(loadRewardCooldownUntil(storage, now + 60_001), 0);

  // Corrupted values recover safely to 0
  storage.setItem(REWARD_COOLDOWN_STORAGE_KEY, 'not-a-number');
  assert.equal(loadRewardCooldownUntil(storage, now), 0);
});

test('return-event gating prevents immediate focus misfire while crediting on real return', () => {
  const startedAtMs = 10_000;
  assert.equal(
    shouldCreditOnReturnEvent({
      pending: false,
      hiddenSeen: true,
      startedAtMs,
      nowMs: startedAtMs + 2000,
    }),
    false,
  );
  assert.equal(
    shouldCreditOnReturnEvent({
      pending: true,
      hiddenSeen: false,
      startedAtMs,
      nowMs: startedAtMs + 100,
    }),
    false,
  );
  assert.equal(
    shouldCreditOnReturnEvent({
      pending: true,
      hiddenSeen: true,
      startedAtMs,
      nowMs: startedAtMs + 120,
    }),
    true,
  );
  assert.equal(
    shouldCreditOnReturnEvent({
      pending: true,
      hiddenSeen: false,
      startedAtMs,
      nowMs: startedAtMs + REWARD_RETURN_MIN_DELAY_MS,
    }),
    true,
  );
});

test('resolveRewardButtonMode only permits native <a> link when ready with valid https URL', () => {
  assert.equal(
    resolveRewardButtonMode({
      smartlinkUrl: 'https://adsterra.com/',
      isClaiming: false,
      cooldownSeconds: 0,
      eligible: true,
    }),
    'link',
  );
  assert.equal(
    resolveRewardButtonMode({
      smartlinkUrl: 'https://adsterra.com/',
      isClaiming: true,
      cooldownSeconds: 0,
      eligible: true,
    }),
    'claiming',
  );
  assert.equal(
    resolveRewardButtonMode({
      smartlinkUrl: 'https://adsterra.com/',
      isClaiming: false,
      cooldownSeconds: 59,
      eligible: true,
    }),
    'cooldown',
  );
  assert.equal(
    resolveRewardButtonMode({
      smartlinkUrl: 'about:blank',
      isClaiming: false,
      cooldownSeconds: 0,
      eligible: true,
    }),
    'disabled',
  );
  assert.equal(
    resolveRewardButtonMode({
      smartlinkUrl: 'https://adsterra.com/',
      isClaiming: false,
      cooldownSeconds: 0,
      eligible: false,
    }),
    'disabled',
  );
});

test('creditSmartlinkReward atomically adds +500 coins without mutating input wallet', () => {
  const wallet = createDefaultWalletState();
  const res = creditSmartlinkReward(wallet);
  assert.equal(res.credited, true);
  assert.equal(res.delta, 500);
  assert.equal(res.wallet.coins, INITIAL_WALLET_COINS + 500);
  assert.equal(wallet.coins, INITIAL_WALLET_COINS);
});

test('reward smartlink strings are 100% pure across EN, FR, and AR', () => {
  assert.equal(TRANSLATIONS.en.casinoFreeRefillBtn, '+500 Free');
  assert.equal(TRANSLATIONS.en.casinoClaimingRefillBtn, 'Claiming +500…');
  assert.equal(TRANSLATIONS.en.casinoRefillToast, '+500 Coins Added!');
  assert.equal(TRANSLATIONS.en.casinoRefillAvailableIn, 'Available in');

  assert.equal(TRANSLATIONS.fr.casinoFreeRefillBtn, '+500 Gratuit');
  assert.equal(TRANSLATIONS.fr.casinoClaimingRefillBtn, 'Validation +500…');
  assert.equal(TRANSLATIONS.fr.casinoRefillToast, '+500 Pièces ajoutées !');
  assert.equal(TRANSLATIONS.fr.casinoRefillAvailableIn, 'Disponible dans');

  assert.equal(TRANSLATIONS.ar.casinoFreeRefillBtn, '+500 مجاناً');
  assert.equal(TRANSLATIONS.ar.casinoClaimingRefillBtn, 'جاري إضافة +500…');
  assert.equal(TRANSLATIONS.ar.casinoRefillToast, 'تمت إضافة +500 عملة!');
  assert.equal(TRANSLATIONS.ar.casinoRefillAvailableIn, 'متاح خلال');
});
