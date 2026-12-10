import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Check,
  ChefHat,
  Cloud,
  KeyRound,
  Loader2,
  LogOut,
  Map as MapIcon,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useI18n } from '../i18n/LanguageContext';
import { GoldCoinSvg } from './CasinoBettingUI';
import { getKitchenProgression } from '../games/kitchen/kitchenProgression';
import { getCompletedOneBodyMaps } from '../games/onebody/oneBodyProgression';
import { POOL_CUES } from '../game/poolCues';
import { loadScoreboardStore } from '../game/scoreboard';
import {
  extractStatsFromScoreboard,
  loadPersistedProfileStats,
  mergeProfileStats,
} from '../utils/userProfileSync';
import { soundFx } from '../utils/soundFx';

export interface ProfileModalProps {
  playerName: string;
  walletCoins: number;
  isInActiveMatch: boolean;
  onPlayerNameChange: (name: string) => void;
  onNotify?: (message: string, tone?: 'info' | 'success' | 'accent') => void;
}

/**
 * Luxury Riad Royal Profile & Cloud Sync Modal:
 * - Editable Pseudo synced to Firebase Auth + Firestore users/{uid} + RoomContext
 * - Provider badge (Google / Email / Guest), synced coin balance, match stats & unlocked progress
 * - Guest users see "Sauvegarder mon compte (Google / Email)" CTA
 * - Signed-in users see 2-step confirmed Sign Out (safely guarded during active matches).
 */
export function ProfileModal({
  playerName,
  walletCoins,
  isInActiveMatch,
  onPlayerNameChange,
  onNotify,
}: ProfileModalProps) {
  const { t } = useI18n();
  const {
    profileModalOpen,
    closeProfileModal,
    openAuthModal,
    isSignedIn,
    provider,
    profile,
    user,
    authBusy,
    updateProfileDisplayName,
    signOutAccount,
  } = useAuth();

  const [pseudoDraft, setPseudoDraft] = useState(playerName);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [savedTick, setSavedTick] = useState(false);

  useEffect(() => {
    if (!profileModalOpen) return;
    setPseudoDraft((isSignedIn ? profile?.displayName : playerName) || playerName);
    setConfirmSignOut(false);
    setSavedTick(false);
  }, [profileModalOpen, isSignedIn, profile?.displayName, playerName]);

  useEffect(() => {
    if (!profileModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !authBusy) {
        closeProfileModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [profileModalOpen, authBusy, closeProfileModal]);

  if (!profileModalOpen) return null;

  const displayName =
    (isSignedIn ? profile?.displayName || user?.displayName : playerName)?.trim() || 'Joueur';
  const initials = displayName.slice(0, 2).toUpperCase();
  const photoURL = isSignedIn && !imgFailed ? profile?.photoURL || user?.photoURL || null : null;
  const email = isSignedIn ? profile?.email || user?.email || null : null;

  const kitchenProg = profile?.kitchenProgression ?? getKitchenProgression();
  const kitchenUnlockedCount = Math.min(3, Math.max(1, kitchenProg.completedMaps.length + 1));
  const onebodyMaps = profile?.unlockedMaps.onebody ?? getCompletedOneBodyMaps();
  const onebodyUnlockedCount = Math.min(5, Math.max(1, onebodyMaps.length + 1));
  const cuesCount = profile?.unlockedCues.length ?? POOL_CUES.length;

  const localStats = mergeProfileStats(
    loadPersistedProfileStats(),
    extractStatsFromScoreboard(loadScoreboardStore(), 'seat-0'),
  );
  const stats = profile?.stats ? mergeProfileStats(profile.stats, localStats) : localStats;
  const displayedCoins = Math.max(walletCoins, profile?.coins ?? 0);

  const providerLabel =
    !isSignedIn
      ? t.profileProviderGuest
      : provider === 'google'
        ? t.profileProviderGoogle
        : t.profileProviderEmail;

  const handleSavePseudo = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = pseudoDraft.trim();
    if (trimmed.length < 2) return;
    soundFx.click();
    onPlayerNameChange(trimmed);
    const res = await updateProfileDisplayName(trimmed);
    if (res.ok) {
      setSavedTick(true);
      onNotify?.(t.profilePseudoSavedToast, 'success');
      window.setTimeout(() => setSavedTick(false), 1800);
    }
  };

  const handleConfirmSignOut = async () => {
    if (isInActiveMatch) return;
    soundFx.click();
    await signOutAccount();
    onNotify?.(t.profileSignedOutToast, 'info');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titrit-profile-modal-title"
      data-testid="profile-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !authBusy) {
          closeProfileModal();
        }
      }}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0F2726]/65 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
    >
      <div
        data-testid="profile-modal-card"
        className="relative w-full max-w-[430px] max-h-[92dvh] overflow-y-auto rounded-[28px] bg-[#FAF7F2] border border-[#E5B53B]/55 shadow-[0_24px_64px_rgba(12,35,34,0.42)] text-[#143D3B]"
      >
        {/* Top 24K Gold Hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-[2.5px] rounded-full bg-gradient-to-r from-transparent via-[#E5B53B] to-transparent"
        />

        {/* Header */}
        <div className="relative bg-gradient-to-br from-[#143D3B] via-[#194E4B] to-[#113331] px-5 pt-5 pb-4 text-[#FAF7F2] rounded-t-[27px]">
          <button
            type="button"
            data-testid="profile-modal-close-btn"
            disabled={authBusy}
            onClick={() => {
              soundFx.click();
              closeProfileModal();
            }}
            aria-label={t.closeBtn}
            className="absolute top-3.5 end-3.5 w-8 h-8 rounded-full bg-white/12 hover:bg-white/22 text-[#FAF7F2] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-3.5 pe-8">
            {photoURL ? (
              <img
                src={photoURL}
                alt={displayName}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-14 h-14 rounded-2xl object-cover border-2 border-[#E5B53B] shadow-md shrink-0"
              />
            ) : (
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#FFE082] to-[#E5B53B] border-2 border-white/80 text-[#143D3B] text-lg font-black flex items-center justify-center shadow-md shrink-0">
                {initials}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <h2
                id="titrit-profile-modal-title"
                className="text-base sm:text-lg font-black text-white truncate"
              >
                {displayName}
              </h2>
              {email && (
                <p className="text-[11px] font-semibold text-[#CFE3E0] truncate" dir="ltr">
                  {email}
                </p>
              )}
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/14 border border-white/20 text-[10px] font-extrabold text-[#FFE082]">
                  <ShieldCheck className="w-3 h-3" />
                  {providerLabel}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                    isSignedIn
                      ? 'bg-[#22C55E]/20 border border-[#4ADE80]/40 text-[#BBF7D0]'
                      : 'bg-white/10 border border-white/15 text-[#D5E6E3]'
                  }`}
                >
                  <Cloud className="w-3 h-3" />
                  {isSignedIn ? t.profileCloudSynced : t.profileLocalOnly}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Editable Pseudo */}
          <form onSubmit={(e) => void handleSavePseudo(e)} className="space-y-1.5">
            <label
              htmlFor="titrit-profile-pseudo"
              className="block text-xs font-extrabold text-[#143D3B]"
            >
              {t.authPseudoLabel}
            </label>
            <div className="flex items-stretch gap-2">
              <input
                id="titrit-profile-pseudo"
                data-testid="profile-pseudo-input"
                type="text"
                maxLength={24}
                value={pseudoDraft}
                onChange={(e) => setPseudoDraft(e.target.value)}
                className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 rounded-2xl bg-white border border-[#E2D8C8] text-[#143D3B] text-[16px] font-bold focus:border-[#E5B53B] focus:ring-2 focus:ring-[#E5B53B]/25 focus:outline-none touch-manipulation"
              />
              <button
                type="submit"
                data-testid="profile-pseudo-save-btn"
                disabled={authBusy || pseudoDraft.trim().length < 2}
                className="min-h-[44px] px-4 rounded-2xl riad-btn-emerald text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 disabled:opacity-55 cursor-pointer shrink-0"
              >
                {authBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : savedTick ? (
                  <Check className="w-4 h-4 text-[#86EFAC]" />
                ) : null}
                <span>{t.profilePseudoSaveBtn}</span>
              </button>
            </div>
          </form>

          {/* Synced Coins + Stats Grid */}
          <div className="rounded-2xl bg-white border border-[#E7DEC8] p-3.5 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#F0E9DC]">
              <span className="text-xs font-extrabold text-[#526461]">
                {t.profileCoinsLabel}
              </span>
              <span
                dir="ltr"
                data-testid="profile-coins-value"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF8DF] border border-[#E5B53B]/60 text-sm font-black text-[#6E4804] tabular-nums"
              >
                <GoldCoinSvg size={16} />
                {displayedCoins.toLocaleString('en-US')}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-[#FAF7F2] border border-[#ECE4D6] py-2 px-1.5">
                <div className="text-base font-black text-[#143D3B] tabular-nums">
                  {stats.gamesPlayed}
                </div>
                <div className="text-[10.5px] font-bold text-[#627370]">{t.profileStatsPlayed}</div>
              </div>
              <div className="rounded-xl bg-[#FAF7F2] border border-[#ECE4D6] py-2 px-1.5">
                <div className="text-base font-black text-[#15803D] tabular-nums">
                  {stats.wins}
                </div>
                <div className="text-[10.5px] font-bold text-[#627370]">{t.profileStatsWins}</div>
              </div>
              <div className="rounded-xl bg-[#FAF7F2] border border-[#ECE4D6] py-2 px-1.5">
                <div className="text-base font-black text-[#B98512] tabular-nums">
                  {stats.totalPoints}
                </div>
                <div className="text-[10.5px] font-bold text-[#627370]">{t.profileStatsPoints}</div>
              </div>
            </div>
          </div>

          {/* Unlocked Maps & Cues Summary */}
          <div className="rounded-2xl bg-white border border-[#E7DEC8] p-3.5 space-y-2 shadow-2xs">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#143D3B]">
              <Trophy className="w-3.5 h-3.5 text-[#E5B53B]" />
              <span>{t.profileUnlocksTitle}</span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-[#FAF7F2] border border-[#ECE4D6] p-2 space-y-0.5">
                <ChefHat className="w-4 h-4 mx-auto text-[#FF5E4D]" />
                <div className="text-xs font-black text-[#143D3B] tabular-nums">
                  {kitchenUnlockedCount}/3
                </div>
                <div className="text-[10px] font-bold text-[#627370] truncate">
                  {t.profileKitchenMapsLabel}
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF7F2] border border-[#ECE4D6] p-2 space-y-0.5">
                <MapIcon className="w-4 h-4 mx-auto text-[#143D3B]" />
                <div className="text-xs font-black text-[#143D3B] tabular-nums">
                  {onebodyUnlockedCount}/5
                </div>
                <div className="text-[10px] font-bold text-[#627370] truncate">
                  {t.profileHeistMapsLabel}
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF7F2] border border-[#ECE4D6] p-2 space-y-0.5">
                <KeyRound className="w-4 h-4 mx-auto text-[#B98512]" />
                <div className="text-xs font-black text-[#143D3B] tabular-nums">
                  {cuesCount}/5
                </div>
                <div className="text-[10px] font-bold text-[#627370] truncate">
                  {t.profilePoolCuesLabel}
                </div>
              </div>
            </div>
          </div>

          {/* Guest Upgrade OR Signed-in Sign Out */}
          {!isSignedIn ? (
            <div className="rounded-2xl bg-gradient-to-br from-[#FFF4F1] to-[#FFF9EB] border border-[#FF5E4D]/35 p-3.5 space-y-2.5">
              <p className="text-xs font-bold text-[#526461] leading-relaxed">
                {t.profileUpgradeAccountHint}
              </p>
              <button
                type="button"
                data-testid="profile-upgrade-account-btn"
                onClick={() => {
                  soundFx.click();
                  closeProfileModal();
                  openAuthModal();
                }}
                className="btn-shine riad-btn-coral w-full min-h-[46px] px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>{t.profileUpgradeAccountBtn}</span>
              </button>
            </div>
          ) : (
            <div className="pt-1 border-t border-[#EAE1D3] space-y-2">
              {isInActiveMatch ? (
                <div className="rounded-2xl bg-[#FFFBEB] border border-[#F59E0B]/40 px-3.5 py-2.5 text-xs font-bold text-[#92400E] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-[#D97706]" />
                  <span>{t.profileSignOutDisabledInMatch}</span>
                </div>
              ) : !confirmSignOut ? (
                <button
                  type="button"
                  data-testid="profile-signout-btn"
                  disabled={authBusy}
                  onClick={() => {
                    soundFx.click();
                    setConfirmSignOut(true);
                  }}
                  className="w-full min-h-[44px] rounded-2xl bg-white hover:bg-[#FFF1EE] border border-[#E5DAC8] hover:border-[#FCA5A5] text-xs sm:text-sm font-extrabold text-[#B42318] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4 rtl:rotate-180" />
                  <span>{t.profileSignOutBtn}</span>
                </button>
              ) : (
                <div
                  data-testid="profile-signout-confirm-box"
                  className="rounded-2xl bg-[#FFF1EE] border border-[#FCA5A5] p-3 space-y-2.5"
                >
                  <p className="text-xs font-extrabold text-[#991B1B] text-center">
                    {t.profileSignOutConfirmTitle}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid="profile-signout-cancel-btn"
                      onClick={() => {
                        soundFx.click();
                        setConfirmSignOut(false);
                      }}
                      className="min-h-[40px] rounded-xl bg-white border border-[#E2D8C8] text-xs font-extrabold text-[#143D3B] cursor-pointer"
                    >
                      {t.profileSignOutConfirmCancel}
                    </button>
                    <button
                      type="button"
                      data-testid="profile-signout-confirm-btn"
                      disabled={authBusy}
                      onClick={() => void handleConfirmSignOut()}
                      className="min-h-[40px] rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {authBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <LogOut className="w-3.5 h-3.5 rtl:rotate-180" />
                      )}
                      <span>{t.profileSignOutConfirmYes}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
