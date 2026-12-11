import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Crown,
  Loader2,
  Sparkles,
  Users,
} from 'lucide-react';
import type { ConnectionStatus, MicAccessStatus } from '../types/duoplay';
import { normalizeRoomCode } from '../utils/roomCode';
import { useI18n } from '../i18n/LanguageContext';
import { getDefaultPlayerName } from '../i18n/i18n';
import { TitritLogo } from './TitritLogo';
import { HomeBackdrop3D, HomeMobilePiecesShelf } from './HomeBackdrop3D';
import { LanguageSwitcher } from './LanguageSwitcher';
import { InstallAppBanner } from './InstallAppBanner';
import { RewardSmartlinkButton, WalletBadge } from './CasinoBettingUI';
import { AudioSettingsPopover, MicControlButton } from './AudioSettingsPopover';
import { AccountHeaderPill } from './AccountHeaderPill';
import { useAuth } from '../hooks/useAuth';
import { soundFx } from '../utils/soundFx';

export interface HomeScreenProps {
  playerName: string;
  onPlayerNameChange: (name: string) => void;
  initialJoinCode?: string;
  connectionStatus: ConnectionStatus;
  statusMessage: string;
  micMuted: boolean;
  micStatus: MicAccessStatus;
  micHint: string | null;
  sfxMuted: boolean;
  onToggleMic: () => void;
  onToggleSfx: () => void;
  onCreateRoom: () => void;
  onCancelRoom: () => void;
  onJoinRoom: (code: string) => void;
  onStartSoloMode: () => void;
  walletCoins: number;
  onClaimFreeRefill: () => void;
}

/**
 * Unisex Luxury Riad Royal Home Screen for TITRITGames.
 * - Ultra-clean, minimal-text single-card hub centered over `#FAF7F2` ivory with
 *   royal emerald (`#143D3B`), coral-vermilion (`#FF5E4D`), and 24K gold (`#E5B53B`) accents.
 * - Preserves 100% of existing room creation, 4-char join, invite quick-join, Solo AI,
 *   wallet refill, FR/EN/AR language switching, Mic/SFX toggles, and anti-zoom rules.
 */
export function HomeScreen({
  playerName,
  onPlayerNameChange,
  initialJoinCode = '',
  connectionStatus,
  statusMessage,
  micHint,
  onCreateRoom,
  onCancelRoom,
  onJoinRoom,
  onStartSoloMode,
  walletCoins,
  onClaimFreeRefill,
}: HomeScreenProps) {
  const { lang, t } = useI18n();
  const { openProfileModal } = useAuth();
  const [joinCodeInput, setJoinCodeInput] = useState(() => normalizeRoomCode(initialJoinCode));
  const [formError, setFormError] = useState<string | null>(null);

  const isCreating = connectionStatus === 'creating';
  const isJoining = connectionStatus === 'connecting';
  const isBusy = isCreating || isJoining;

  useEffect(() => {
    const clean = normalizeRoomCode(initialJoinCode);
    if (clean.length === 4) {
      setJoinCodeInput(clean);
    }
  }, [initialJoinCode]);

  const handleCreateSubmit = () => {
    setFormError(null);
    onCreateRoom();
  };

  const handleJoinSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanCode = normalizeRoomCode(joinCodeInput);
    if (cleanCode.length !== 4) {
      setFormError(t.errInvalidCode);
      return;
    }
    setFormError(null);
    onJoinRoom(cleanCode);
  };

  const trimmedName = playerName.trim();
  const defaultSeat0Name = getDefaultPlayerName(0, lang);
  const avatarSource = trimmedName || defaultSeat0Name;
  const initials = avatarSource.slice(0, 2).toUpperCase();
  const inviteCode = normalizeRoomCode(initialJoinCode);
  const hasInviteCode = inviteCode.length === 4;

  return (
    <main className="relative min-h-[100dvh] w-full overflow-x-hidden no-scrollbar flex flex-col bg-[#FAF7F2] text-[#143D3B]">
      {/* Unisex Riad Royal Ambience + 60fps Animated 3D Game Pieces (Desktop Margins) */}
      <HomeBackdrop3D />

      {/* 1. Native App Sticky Single-Row Top Bar (Logo Left + Coins, Profile, Lang, Mic, Sound Right — Zero Cut on 360px) */}
      <header className="sticky top-0 z-30 w-full bg-[#F7F1E5]/92 backdrop-blur-md border-b border-[#DFD2B8]/80 shadow-[0_2px_12px_rgba(18,52,40,0.06)] pt-[max(0.5rem,env(safe-area-inset-top))] sm:pt-[env(safe-area-inset-top,0px)]">
        <div className="max-w-5xl mx-auto px-3 sm:px-4 h-12 sm:h-14 flex items-center justify-between gap-2">
          {/* Left: Compact TitritGames Logo (icon on <640px, full wordmark on >=640px) */}
          <div className="shrink-0 w-8 h-8 sm:w-auto sm:h-auto flex items-center justify-center [&>div]:scale-[0.86] sm:[&>div]:scale-100">
            <TitritLogo size="sm" animated={false} iconOnlyBelowSm />
          </div>

          {/* Right: Coins + Profile/Login + Language (FR ▾) + Mic + Sound */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <WalletBadge
              coins={walletCoins}
              onClaimRefill={onClaimFreeRefill}
              compact
              hideRefillBelowSm
              pillClassName="h-9 px-2.5 sm:px-3 text-xs"
              testIdPrefix="lobby-wallet"
            />
            <AccountHeaderPill
              playerName={playerName}
              variant="navPill"
              testId="home-account-pill"
            />
            <LanguageSwitcher dropdownOnly triggerClassName="h-9 px-2.5" />
            <MicControlButton testId="lobby-mic-btn" size="nav" />
            <AudioSettingsPopover triggerTestId="lobby-sfx-btn" size="nav" />
          </div>
        </div>
      </header>

      {/* 2. Centered Brand Hero + Single-Card Action Hub */}
      <div className="pwa-safe-bottom-lg relative z-10 flex-1 w-full max-w-[440px] mx-auto px-4 sm:px-5 pt-2 pb-4 sm:py-6 flex flex-col items-center justify-center gap-4 sm:gap-5">
        {/* Non-intrusive PWA Install Banner (auto-hidden when standalone or ineligible) */}
        <InstallAppBanner className="w-full" />

        {/* Centered Flagship 3D Orbital TITRITGames Logo + Ultra-Short Tagline */}
        <div className="flex flex-col items-center text-center gap-1.5">
          <TitritLogo size="lg" layout="stacked" />
          <p
            data-testid="home-tagline"
            className="text-xs sm:text-[13px] font-semibold tracking-[0.04em] text-[#143D3B]/72"
          >
            {t.homeTagline}
          </p>
        </div>

        {/* Ultra-Clean Single Action Card */}
        <section
          data-testid="lobby-welcome-card"
          aria-label="TITRITGames"
          className="riad-home-card relative w-full rounded-[28px] p-5 sm:p-6 space-y-4 overflow-hidden"
        >
          {/* Subtle 24K Gold Architectural Top Hairline */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-8 top-0 h-[2px] rounded-full bg-gradient-to-r from-transparent via-[#E5B53B]/75 to-transparent"
          />

          {/* Compact Player Avatar + Name Input Row */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              data-testid="home-player-avatar-btn"
              onClick={() => {
                soundFx.click();
                openProfileModal();
              }}
              aria-label={t.profileTitle}
              className="relative shrink-0 cursor-pointer group focus:outline-none"
            >
              <div
                data-testid="home-player-avatar"
                aria-hidden="true"
                className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#1C5752] to-[#143D3B] border border-[#E5B53B]/65 group-hover:border-[#E5B53B] shadow-[0_8px_18px_rgba(20,61,59,0.22)] flex items-center justify-center text-[15px] font-black tracking-wide text-[#FFE082] transition-transform group-hover:scale-[1.03]"
              >
                {initials}
              </div>
              <span
                aria-hidden="true"
                className="absolute -top-1.5 -end-1.5 w-5 h-5 rounded-full bg-gradient-to-br from-[#FFF1B8] to-[#E5B53B] border-2 border-white text-[#5B3B05] flex items-center justify-center shadow-xs"
              >
                <Crown className="w-2.5 h-2.5" />
              </span>
            </button>

            <div className="flex-1 min-w-0">
              <label htmlFor="titrit-player-name" className="sr-only">
                {t.welcomeNameQuestion}
              </label>
              <input
                id="titrit-player-name"
                data-testid="lobby-player-name-input"
                type="text"
                maxLength={24}
                value={playerName}
                onChange={(e) => {
                  onPlayerNameChange(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder={t.yourNameLabel}
                aria-label={t.welcomeNameQuestion}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-2xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#143D3B] placeholder-[#6B7A77] text-[16px] font-bold focus:bg-white focus:border-[#E5B53B] focus:ring-2 focus:ring-[#E5B53B]/25 focus:outline-none transition-all touch-manipulation"
              />
            </div>
          </div>

          {/* 1-Tap Invite Join Callout (ONLY when arriving from ?room=XXXX invite link) */}
          {hasInviteCode && (
            <div
              data-testid="lobby-invite-callout"
              className="rounded-2xl bg-gradient-to-br from-[#FFF4F1] via-[#FFF9EE] to-[#FAF7F2] border border-[#FF5E4D]/45 p-3 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#C43424]">
                  {t.inviteReadyBadge}
                </span>
                <span
                  dir="ltr"
                  data-testid="lobby-invite-code-pill"
                  className="px-2.5 py-0.5 rounded-full bg-white border border-[#F3D1C9] font-mono text-xs font-black tracking-[0.18em] text-[#143D3B]"
                >
                  #{inviteCode}
                </span>
              </div>
              <button
                type="button"
                data-testid="lobby-invite-quick-join-btn"
                disabled={isBusy}
                onClick={() => {
                  const code = normalizeRoomCode(joinCodeInput || initialJoinCode);
                  if (code.length === 4) {
                    setFormError(null);
                    onJoinRoom(code);
                  }
                }}
                className="btn-shine riad-btn-coral w-full min-h-[46px] px-4 py-2.5 rounded-2xl text-sm font-extrabold inline-flex items-center justify-center gap-2 disabled:opacity-65 cursor-pointer"
              >
                {isJoining ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>{t.joiningBtn}</span>
                  </>
                ) : (
                  <>
                    <span>
                      {t.joinBtn} #{normalizeRoomCode(joinCodeInput || initialJoinCode)}
                    </span>
                    <ArrowRight className="w-4 h-4 shrink-0 rtl:rotate-180" />
                  </>
                )}
              </button>
            </div>
          )}

          {/* Primary CTA: Create 2-4 Player Room */}
          <button
            type="button"
            data-testid="lobby-create-btn"
            disabled={isBusy}
            onClick={handleCreateSubmit}
            className="btn-shine riad-btn-coral w-full min-h-[54px] inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-2xl text-[15px] sm:text-base font-extrabold disabled:opacity-65 whitespace-nowrap cursor-pointer"
          >
            {isCreating ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                <span>{t.creatingBtn}</span>
              </>
            ) : (
              <>
                <Users className="w-5 h-5 shrink-0" />
                <span>{t.createBtn}</span>
                <ArrowRight className="w-4 h-4 shrink-0 rtl:rotate-180" />
              </>
            )}
          </button>

          {/* Quiet Hairline Divider */}
          <div className="flex items-center gap-3" aria-hidden="true">
            <div className="h-px flex-1 bg-[#E8E0D4]" />
            <span className="text-[11px] font-bold tracking-[0.14em] text-[#6B7A77]">
              {t.orDivider}
            </span>
            <div className="h-px flex-1 bg-[#E8E0D4]" />
          </div>

          {/* Inline 4-Character Room Code Join Form */}
          <form
            onSubmit={handleJoinSubmit}
            data-invite-active={hasInviteCode ? 'true' : 'false'}
            className="space-y-2"
          >
            <label htmlFor="titrit-join-code" className="sr-only">
              {t.tabJoin}
            </label>
            <div className="flex items-stretch gap-2">
              <input
                id="titrit-join-code"
                data-testid="lobby-join-code-input"
                type="text"
                dir="ltr"
                inputMode="text"
                autoCapitalize="characters"
                spellCheck={false}
                autoComplete="off"
                maxLength={120}
                disabled={isBusy}
                value={joinCodeInput}
                onChange={(e) => {
                  setJoinCodeInput(normalizeRoomCode(e.target.value));
                  if (formError) setFormError(null);
                }}
                placeholder="A7K4"
                aria-label={t.joinCodeLabel}
                className="flex-1 min-w-0 min-h-[50px] px-3 py-2.5 rounded-2xl bg-[#FAF7F2] border border-[#E4DDD0] font-mono text-[16px] sm:text-xl font-extrabold tracking-[0.24em] text-center text-[#143D3B] placeholder-[#9AA5A2] uppercase tabular-nums focus:bg-white focus:border-[#143D3B] focus:ring-2 focus:ring-[#143D3B]/15 focus:outline-none disabled:opacity-60 transition-all touch-manipulation"
              />
              <button
                type="submit"
                data-testid="lobby-join-btn"
                disabled={isBusy}
                className={`${
                  hasInviteCode ? 'btn-shine riad-btn-coral' : 'riad-btn-emerald'
                } min-h-[50px] px-5 rounded-2xl text-sm sm:text-[15px] font-extrabold disabled:opacity-60 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer`}
              >
                {isJoining ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>{t.joiningBtn}</span>
                  </>
                ) : (
                  <>
                    <span>{t.joinBtn}</span>
                    <ArrowRight className="w-4 h-4 shrink-0 rtl:rotate-180" />
                  </>
                )}
              </button>
            </div>

            {isJoining && (
              <div className="flex items-center justify-between gap-2 pt-0.5 text-xs text-[#5E6E6B]">
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FF5E4D] shrink-0" />
                  <span className="truncate font-semibold text-[#143D3B]">
                    {statusMessage || t.joiningBtn}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={onCancelRoom}
                  className="text-xs font-bold text-[#5E6E6B] hover:text-[#143D3B] underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.cancelBtn}
                </button>
              </div>
            )}
          </form>

          {/* Validation or Connection Error */}
          {(formError ||
            connectionStatus === 'error' ||
            (connectionStatus === 'disconnected' && Boolean(statusMessage))) && (
            <div
              role="alert"
              className="rounded-2xl bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5 text-xs font-semibold text-[#B91C1C] space-y-2"
            >
              <p>{formError || statusMessage}</p>
              {!formError && connectionStatus === 'error' && (
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    data-testid="lobby-retry-btn"
                    onClick={() => {
                      const targetCode = normalizeRoomCode(joinCodeInput);
                      if (targetCode.length === 4) {
                        onJoinRoom(targetCode);
                      } else {
                        onCreateRoom();
                      }
                    }}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold bg-[#FF5E4D] text-white hover:bg-[#E84938] transition-all whitespace-nowrap cursor-pointer"
                  >
                    {t.retryBtn}
                  </button>
                  <button
                    type="button"
                    data-testid="lobby-back-btn"
                    onClick={() => {
                      setFormError(null);
                      onCancelRoom();
                    }}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold bg-white text-[#143D3B] border border-[#E4DDD0] hover:bg-[#FAF7F2] transition-all whitespace-nowrap cursor-pointer"
                  >
                    {t.backBtn}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Solo AI Mode CTA */}
          <button
            type="button"
            data-start="true"
            data-testid="lobby-solo-btn"
            disabled={isBusy}
            onClick={() => {
              setFormError(null);
              onStartSoloMode();
            }}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl text-sm sm:text-[15px] font-bold bg-[#FAF7F2] hover:bg-[#F3ECE0] text-[#143D3B] border border-[#143D3B]/15 border-b-[3px] border-b-[#143D3B]/20 active:border-b active:translate-y-0.5 transition-all whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            <Sparkles className="w-4 h-4 text-[#C8921E] shrink-0" />
            <span>{t.soloCta}</span>
          </button>

          {micHint && (
            <p className="text-[11.5px] text-center text-[#5E6E6B] leading-snug">{micHint}</p>
          )}
        </section>

        {/* Mobile-only +100 Gratuit Smartlink pill (keeps single-row top utility bar 100% overlap-free on 390px) */}
        <div className="sm:hidden flex justify-center">
          <RewardSmartlinkButton
            onClaimRefill={onClaimFreeRefill}
            compact
            visibility="belowSm"
            testId="home-mobile-wallet-refill-btn"
          />
        </div>

        {/* Mobile-Only Curated 3D Game Pieces & Botanical Shelf Strictly Below Action Card */}
        <HomeMobilePiecesShelf />
      </div>
    </main>
  );
}
