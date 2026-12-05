/**
 * Centralized Ad & Reward Smartlink configuration entry point.
 * Single source of truth for `REWARD_SMARTLINK_URL`, `REWARD_COIN_AMOUNT`, `REWARD_COOLDOWN_MS`,
 * and approved Adsterra display banner configs.
 */
export const REWARD_COIN_AMOUNT = 100;
export const REWARD_COOLDOWN_MS = 5 * 60 * 1000;

export {
  ADSTERRA_BANNER_SPECS,
  ADSTERRA_FAIL_MESSAGE_TYPE,
  ADSTERRA_IFRAME_SANDBOX,
  ADSTERRA_NATIVE_CONFIG,
  DEFAULT_REWARD_SMARTLINK_URL,
  REWARD_SMARTLINK_URL,
  buildAdsterraIframeSrcDoc,
  isValidSmartlinkUrl,
  resolveRewardSmartlinkUrl,
  type AdsterraBannerSpec,
  type AdsterraBannerVariant,
} from './adBannerConfig';
