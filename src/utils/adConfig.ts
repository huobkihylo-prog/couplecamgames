/**
 * Centralized Ad & Reward Smartlink configuration re-export.
 * Keeps `REWARD_SMARTLINK_URL` and approved Adsterra display banner configs in one clean entry point.
 */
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
