import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_REWARD_SMARTLINK_URL,
  REWARD_COIN_AMOUNT,
  REWARD_COOLDOWN_MS,
  REWARD_SMARTLINK_URL,
  isValidSmartlinkUrl,
  resolveRewardSmartlinkUrl,
} from './adConfig';
import {
  REWARD_COIN_AMOUNT as LOGIC_REWARD_COIN_AMOUNT,
  REWARD_COOLDOWN_MS as LOGIC_REWARD_COOLDOWN_MS,
  REWARD_COOLDOWN_STORAGE_KEY,
  REWARD_FALLBACK_TIMEOUT_MS,
  REWARD_RETURN_MIN_DELAY_MS,
  REWARD_UI_SWITCH_DELAY_MS,
  formatRewardCooldownMMSS,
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

const EXPECTED_SMARTLINK_URL = 'https://araplhn.org/4/070c24c833351f4870e3b505f3a51f03';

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

test('isValidSmartlinkUrl strictly enforces real https:// URLs and resolves to the configured araplhn.org Smartlink', () => {
  assert.equal(DEFAULT_REWARD_SMARTLINK_URL, EXPECTED_SMARTLINK_URL);
  assert.equal(REWARD_SMARTLINK_URL, EXPECTED_SMARTLINK_URL);
  assert.equal(isValidSmartlinkUrl(EXPECTED_SMARTLINK_URL), true);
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
  assert.equal(resolveRewardSmartlinkUrl('#'), EXPECTED_SMARTLINK_URL);
  assert.equal(resolveRewardSmartlinkUrl('about:blank'), EXPECTED_SMARTLINK_URL);
});

test('reward cooldown persists under titrit_reward_cooldown_until and expires cleanly after 5 minutes (300_000ms)', () => {
  assert.equal(REWARD_COIN_AMOUNT, 100);
  assert.equal(LOGIC_REWARD_COIN_AMOUNT, 100);
  assert.equal(REWARD_COOLDOWN_MS, 300_000);
  assert.equal(LOGIC_REWARD_COOLDOWN_MS, 300_000);
  assert.equal(REWARD_COOLDOWN_STORAGE_KEY, 'titrit_reward_cooldown_until');
  assert.equal(REWARD_UI_SWITCH_DELAY_MS, 150);
  assert.equal(REWARD_FALLBACK_TIMEOUT_MS, 4_000);

  const storage = createMemoryStorage();
  const now = 1_700_000_000_000;
  const until = now + REWARD_COOLDOWN_MS;

  saveRewardCooldownUntil(until, storage);
  assert.equal(storage.getItem(REWARD_COOLDOWN_STORAGE_KEY), String(until));
  assert.equal(loadRewardCooldownUntil(storage, now), until);
  assert.equal(getRewardCooldownRemainingMs(until, now), 300_000);
  assert.equal(getRewardCooldownRemainingSeconds(until, now), 300);
  assert.equal(getRewardCooldownRemainingSeconds(until, now + 1_100), 299);
  assert.equal(getRewardCooldownRemainingSeconds(until, now + 299_500), 1);
  assert.equal(getRewardCooldownRemainingSeconds(until, now + 300_000), 0);
  assert.equal(loadRewardCooldownUntil(storage, now + 300_001), 0);

  // Corrupted values recover safely to 0
  storage.setItem(REWARD_COOLDOWN_STORAGE_KEY, 'not-a-number');
  assert.equal(loadRewardCooldownUntil(storage, now), 0);
});

test('formatRewardCooldownMMSS formats remaining seconds cleanly as MM:SS', () => {
  assert.equal(formatRewardCooldownMMSS(300), '05:00');
  assert.equal(formatRewardCooldownMMSS(299), '04:59');
  assert.equal(formatRewardCooldownMMSS(65), '01:05');
  assert.equal(formatRewardCooldownMMSS(60), '01:00');
  assert.equal(formatRewardCooldownMMSS(9), '00:09');
  assert.equal(formatRewardCooldownMMSS(0), '00:00');
  assert.equal(formatRewardCooldownMMSS(-5), '00:00');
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
      smartlinkUrl: EXPECTED_SMARTLINK_URL,
      isClaiming: false,
      cooldownSeconds: 0,
      eligible: true,
    }),
    'link',
  );
  assert.equal(
    resolveRewardButtonMode({
      smartlinkUrl: EXPECTED_SMARTLINK_URL,
      isClaiming: true,
      cooldownSeconds: 0,
      eligible: true,
    }),
    'claiming',
  );
  assert.equal(
    resolveRewardButtonMode({
      smartlinkUrl: EXPECTED_SMARTLINK_URL,
      isClaiming: false,
      cooldownSeconds: 299,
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
      smartlinkUrl: EXPECTED_SMARTLINK_URL,
      isClaiming: false,
      cooldownSeconds: 0,
      eligible: false,
    }),
    'disabled',
  );
});

test('creditSmartlinkReward atomically adds +100 coins without mutating input wallet', () => {
  const wallet = createDefaultWalletState();
  const res = creditSmartlinkReward(wallet, REWARD_COIN_AMOUNT);
  assert.equal(res.credited, true);
  assert.equal(res.delta, 100);
  assert.equal(res.wallet.coins, INITIAL_WALLET_COINS + 100);
  assert.equal(wallet.coins, INITIAL_WALLET_COINS);

  const defaultRes = creditSmartlinkReward(wallet);
  assert.equal(defaultRes.delta, 100);
  assert.equal(defaultRes.wallet.coins, INITIAL_WALLET_COINS + 100);
});

test('reward smartlink strings are 100% pure across EN, FR, and AR with +100 copy', () => {
  assert.equal(TRANSLATIONS.en.casinoFreeRefillBtn, '+100 Free');
  assert.equal(TRANSLATIONS.en.casinoClaimingRefillBtn, 'Claiming +100…');
  assert.equal(TRANSLATIONS.en.casinoRefillToast, '+100 Coins Added!');
  assert.equal(TRANSLATIONS.en.casinoRefillAvailableIn, 'Available in');

  assert.equal(TRANSLATIONS.fr.casinoFreeRefillBtn, '+100 Gratuit');
  assert.equal(TRANSLATIONS.fr.casinoClaimingRefillBtn, 'Validation +100…');
  assert.equal(TRANSLATIONS.fr.casinoRefillToast, '+100 Pièces ajoutées !');
  assert.equal(TRANSLATIONS.fr.casinoRefillAvailableIn, 'Disponible dans');

  assert.equal(TRANSLATIONS.ar.casinoFreeRefillBtn, '+100 مجاناً');
  assert.equal(TRANSLATIONS.ar.casinoClaimingRefillBtn, 'جاري إضافة +100…');
  assert.equal(TRANSLATIONS.ar.casinoRefillToast, 'تمت إضافة +100 عملة!');
  assert.equal(TRANSLATIONS.ar.casinoRefillAvailableIn, 'متاح خلال');
});
