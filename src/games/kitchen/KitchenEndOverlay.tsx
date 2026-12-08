import { useEffect, useState } from 'react';
import { RotateCcw, ArrowLeft, Clock, ArrowRight } from 'lucide-react';
import { useI18n } from '../../i18n/LanguageContext';
import { computeKitchenCoopPayout } from '../../game/coinsEngine';
import { casinoAudio } from '../../utils/casinoAudio';
import { GoldCoinSvg } from '../../components/CasinoBettingUI';
import { AdsterraIframeBanner } from '../../components/AdBanner';
import {
  computeKitchenStars,
  getKitchenStarThresholds,
} from './kitchenEngine';
import { playShiftEnd, playStarPop } from './kitchenAudio';
import type { KitchenMapChoice, KitchenMapDef, KitchenMapId } from './kitchenMap';
import { KitchenMapSelector } from './KitchenMapSelector';

export interface KitchenEndSquadChef {
  id: string;
  seat: number;
  name: string;
  ringHex: string;
  isLocal: boolean;
}

export interface KitchenEndOverlayProps {
  score: number;
  servedCount: number;
  expiredCount: number;
  firesExtinguished: number;
  muted: boolean;
  playerCount?: number;
  canRematch?: boolean;
  squadChefs?: readonly KitchenEndSquadChef[];
  entryBet?: number;
  payoutCoins?: number;
  matchId?: string;
  activeMapId?: KitchenMapId;
  selectedMapChoice?: KitchenMapChoice;
  onSelectMapChoice?: (choice: KitchenMapChoice) => void;
  newlyUnlockedMap?: KitchenMapDef | null;
  allMastered?: boolean;
  nextUnlockedMap?: KitchenMapDef | null;
  onNextKitchen?: () => void;
  onPlayAgain: () => void;
  onBackToSalon: () => void;
}

export function KitchenEndOverlay({
  score,
  servedCount,
  expiredCount,
  firesExtinguished,
  muted,
  playerCount = 1,
  canRematch = true,
  squadChefs = [],
  entryBet = 0,
  payoutCoins,
  matchId = '',
  activeMapId = 'riad_kitchen',
  selectedMapChoice = 'riad_kitchen',
  onSelectMapChoice,
  newlyUnlockedMap = null,
  allMastered = false,
  nextUnlockedMap = null,
  onNextKitchen,
  onPlayAgain,
  onBackToSalon,
}: KitchenEndOverlayProps) {
  const { lang, t } = useI18n();
  const thresholds = getKitchenStarThresholds(playerCount);
  const starsEarned = computeKitchenStars(score, playerCount);
  const success = starsEarned >= 1;
  const resolvedPayout =
    typeof payoutCoins === 'number'
      ? Math.max(0, Math.round(payoutCoins))
      : computeKitchenCoopPayout(entryBet, starsEarned);
  const [revealedStars, setRevealedStars] = useState(0);

  useEffect(() => {
    setRevealedStars(0);
    const timers: number[] = [];

    if (starsEarned > 0) {
      for (let i = 0; i < starsEarned; i++) {
        const delayMs = i * 280;
        const id = window.setTimeout(() => {
          setRevealedStars(i + 1);
          playStarPop(muted, i);
        }, delayMs);
        timers.push(id);
      }
      const endId = window.setTimeout(() => {
        playShiftEnd(muted, true);
        if (resolvedPayout > 0 && !muted) {
          casinoAudio.playPotWinCascade(resolvedPayout);
        }
      }, starsEarned * 280 + 120);
      timers.push(endId);
    } else {
      const failId = window.setTimeout(() => {
        playShiftEnd(muted, false);
      }, 120);
      timers.push(failId);
    }

    return () => {
      for (const id of timers) {
        window.clearTimeout(id);
      }
    };
  }, [starsEarned, muted, resolvedPayout, matchId]);

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      data-testid="kitchen-end-overlay"
      data-stars={starsEarned}
      data-player-count={playerCount}
      data-payout-coins={resolvedPayout}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#180D07]/82 backdrop-blur-sm p-3 sm:p-4"
    >
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-gradient-to-b from-[#2E1A0F] to-[#1D1009] border-2 border-[#D4A23C]/80 shadow-[0_24px_70px_rgba(0,0,0,0.72)]">
        {/* Ornate Riad Royal Top Banner */}
        <div
          className={`px-5 pt-5 pb-4 text-center border-b border-[#D4A23C]/30 ${
            success
              ? 'bg-gradient-to-b from-[#0F766E]/35 to-transparent'
              : 'bg-gradient-to-b from-[#991B1B]/35 to-transparent'
          }`}
        >
          {/* Sequential Popping Golden Stars (0ms, 280ms, 560ms) */}
          <div
            className="flex items-center justify-center gap-3 mb-2.5"
            aria-label={`${starsEarned} / 3`}
          >
            {[0, 1, 2].map((idx) => {
              const lit = idx < revealedStars;
              const isCenter = idx === 1;
              return (
                <div
                  key={idx}
                  data-testid={`kitchen-end-star-${idx + 1}`}
                  data-lit={lit ? 'true' : 'false'}
                  className={`flex flex-col items-center transition-all duration-300 ${
                    isCenter ? '-mt-2' : ''
                  } ${
                    lit
                      ? 'scale-110 opacity-100 drop-shadow-[0_0_16px_rgba(251,191,36,0.85)]'
                      : 'scale-90 opacity-35 grayscale'
                  }`}
                >
                  <span
                    className={`${isCenter ? 'text-5xl' : 'text-4xl'} leading-none select-none`}
                    aria-hidden="true"
                  >
                    ⭐
                  </span>
                  <span className="mt-1 text-[10px] font-black text-[#E2CCB0]/85 tabular-nums">
                    {thresholds[idx]}
                  </span>
                </div>
              );
            })}
          </div>

          <h2
            data-testid="kitchen-end-title"
            className={`text-2xl sm:text-3xl font-black tracking-tight ${
              success ? 'text-[#FCE588]' : 'text-[#FCA5A5]'
            }`}
          >
            {success ? t.kitchenEndSuccessTitle : t.kitchenEndFailTitle}
          </h2>
          <p className="mt-1 text-xs sm:text-sm font-bold text-[#E2CCB0]/90">
            {success
              ? t.kitchenEndSubtitleSuccess
              : `${t.kitchenEndSubtitleFailPrefix} ${thresholds[0]} ${t.kitchenEndSubtitleFailSuffix}`}
          </p>

          {/* Gleaming Animated VIP Coin Payout Pill */}
          {resolvedPayout > 0 ? (
            <div
              data-testid="kitchen-coin-payout-pill"
              className="mt-3 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#5C3D0A] via-[#9A6A09] to-[#5C3D0A] border-2 border-[#FCE588] shadow-[0_0_24px_rgba(252,229,136,0.45)] animate-pulse"
            >
              <span className="text-[11px] font-extrabold text-[#FFF7D6]">
                {t.kitchenCoinRewardLabel}
              </span>
              <span
                dir="ltr"
                className="inline-flex items-center gap-1 text-sm sm:text-base font-black text-[#FFFDF9] tabular-nums"
              >
                <span>+{resolvedPayout.toLocaleString('en-US')}</span>
                <GoldCoinSvg size={16} />
              </span>
            </div>
          ) : entryBet > 0 ? (
            <div
              data-testid="kitchen-coin-lost-pill"
              className="mt-3 inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#450A0A]/80 border border-[#FCA5A5]/45 text-xs font-extrabold text-[#FECACA]"
            >
              <span>{t.kitchenCoinLostStakeLabel}</span>
              <span dir="ltr" className="inline-flex items-center gap-1 tabular-nums">
                -{entryBet.toLocaleString('en-US')}
                <GoldCoinSvg size={13} />
              </span>
            </div>
          ) : null}

          {/* Golden Unlock Celebration Banner or All-3-Mastered Royal Crown Banner */}
          {newlyUnlockedMap && (
            <div
              data-testid="kitchen-map-unlocked-banner"
              className="mt-3 rounded-2xl bg-gradient-to-r from-[#78350F]/95 via-[#B45309]/95 to-[#78350F]/95 border-2 border-[#FCE588] px-3 py-2 text-xs sm:text-sm font-black text-[#FFFBEB] shadow-[0_0_22px_rgba(251,191,36,0.45)]"
            >
              {t.kitchenMapUnlockedBanner.replace('{map}', `${newlyUnlockedMap.icon} ${newlyUnlockedMap.name[lang]}`)}
            </div>
          )}
          {!newlyUnlockedMap && allMastered && (
            <div
              data-testid="kitchen-all-mastered-banner"
              className="mt-3 rounded-2xl bg-gradient-to-r from-[#064E3B]/95 via-[#0F766E]/95 to-[#064E3B]/95 border-2 border-[#FCE588] px-3 py-2 text-xs sm:text-sm font-black text-[#FEF08A] shadow-[0_0_22px_rgba(16,185,129,0.4)]"
            >
              {t.kitchenAllMapsMasteredBanner}
            </div>
          )}
        </div>

        {/* Scrollable Debrief Content */}
        <div className="p-4 sm:p-5 space-y-3.5">
          {squadChefs.length > 0 && (
            <div
              data-testid="kitchen-end-squad"
              className="rounded-2xl bg-[#24140B] border border-[#D4A23C]/35 px-3 py-2 flex items-center justify-between gap-2 flex-wrap"
            >
              <span className="text-[11px] font-black text-[#FCE588] uppercase tracking-wide">
                👨‍🍳 {t.kitchenSquadLabel}
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {squadChefs.map((chef) => (
                  <div
                    key={chef.id}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#180D07] border text-[11px] font-extrabold text-[#FFFDF9]"
                    style={{ borderColor: chef.ringHex }}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: chef.ringHex }}
                      aria-hidden="true"
                    />
                    <span className="max-w-[78px] truncate">{chef.name}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4-Stat Service Breakdown Grid */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-[#24140B] border border-[#D4A23C]/35 p-3 text-center">
              <div className="text-lg leading-none mb-1" aria-hidden="true">
                🛎️
              </div>
              <div className="text-xl sm:text-2xl font-black text-[#FFFDF9] tabular-nums">
                {servedCount}
              </div>
              <div className="text-[11px] font-bold text-[#E2CCB0]/85 mt-0.5">
                {t.kitchenStatOrdersServed}
              </div>
            </div>

            <div className="rounded-2xl bg-[#24140B] border border-[#D4A23C]/55 p-3 text-center">
              <div className="text-lg leading-none mb-1" aria-hidden="true">
                ⭐
              </div>
              <div
                data-testid="kitchen-end-score"
                className="text-xl sm:text-2xl font-black text-[#FCE588] tabular-nums"
              >
                {score}
              </div>
              <div className="text-[11px] font-bold text-[#E2CCB0]/85 mt-0.5">
                {t.kitchenStatTotalScore}
              </div>
            </div>

            <div className="rounded-2xl bg-[#24140B] border border-[#D4A23C]/35 p-3 text-center">
              <div className="text-lg leading-none mb-1" aria-hidden="true">
                ⏰
              </div>
              <div
                className={`text-xl sm:text-2xl font-black tabular-nums ${
                  expiredCount > 0 ? 'text-[#FCA5A5]' : 'text-[#6EE7B7]'
                }`}
              >
                {expiredCount}
              </div>
              <div className="text-[11px] font-bold text-[#E2CCB0]/85 mt-0.5">
                {t.kitchenStatExpiredOrders}
              </div>
            </div>

            <div className="rounded-2xl bg-[#24140B] border border-[#D4A23C]/35 p-3 text-center">
              <div className="text-lg leading-none mb-1" aria-hidden="true">
                🧯
              </div>
              <div className="text-xl sm:text-2xl font-black text-[#99F6E4] tabular-nums">
                {firesExtinguished}
              </div>
              <div className="text-[11px] font-bold text-[#E2CCB0]/85 mt-0.5">
                {t.kitchenStatFiresExtinguished}
              </div>
            </div>
          </div>

          {/* Host Kitchen Selector (or read-only badge for guests) */}
          {onSelectMapChoice && (
            <KitchenMapSelector
              selectedChoice={selectedMapChoice}
              onSelectChoice={onSelectMapChoice}
              activeMapId={activeMapId}
              canSelect={canRematch}
              variant="dark"
              testIdPrefix="kitchen-end-map"
            />
          )}

          {/* Primary Play Again + Next Kitchen (Host/Solo) or Waiting Pill (Non-Host) & Back to Salon — kept ABOVE ad so reachable on 360px phones */}
          <div className="flex flex-col gap-2">
            {canRematch && nextUnlockedMap && onNextKitchen && (
              <button
                type="button"
                data-testid="kitchen-next-map-btn"
                onClick={onNextKitchen}
                className="w-full h-12 px-5 rounded-2xl bg-gradient-to-r from-[#D97706] via-[#F59E0B] to-[#D97706] hover:brightness-110 active:scale-[0.98] border-2 border-[#FEF08A] text-[#1D1009] text-sm font-black inline-flex items-center justify-center gap-2 shadow-[0_10px_24px_rgba(245,158,11,0.45)] cursor-pointer transition-transform"
              >
                <span>
                  {t.kitchenNextMapBtn} ({nextUnlockedMap.icon} {nextUnlockedMap.name[lang]})
                </span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180 shrink-0" />
              </button>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5">
              {canRematch ? (
                <button
                  type="button"
                  data-testid="kitchen-play-again-btn"
                  onClick={onPlayAgain}
                  className="flex-1 h-12 px-5 rounded-2xl bg-[#0F766E] hover:bg-[#0D9488] active:scale-[0.98] border-2 border-[#FCE588] text-[#FFFDF9] text-sm font-black inline-flex items-center justify-center gap-2 shadow-[0_10px_24px_rgba(15,118,110,0.45)] cursor-pointer transition-transform"
                >
                  <RotateCcw className="w-4 h-4 text-[#FCE588]" />
                  <span>{t.kitchenPlayAgainBtn}</span>
                </button>
              ) : (
                <div
                  data-testid="kitchen-waiting-host-rematch"
                  className="flex-1 min-h-[48px] px-4 py-2 rounded-2xl bg-[#24140B] border border-[#D4A23C]/50 text-[#FCE588] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 text-center"
                >
                  <Clock className="w-4 h-4 text-[#D4A23C] shrink-0 animate-pulse" />
                  <span>{t.kitchenWaitingHostRematch}</span>
                </div>
              )}

              <button
                type="button"
                data-testid="kitchen-end-back-btn"
                onClick={onBackToSalon}
                className="h-12 px-4 rounded-2xl bg-[#3A2316] hover:bg-[#4D2E1D] active:scale-[0.98] border border-[#D4A23C]/55 text-[#FAF3E6] text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-transform"
              >
                <ArrowLeft className="w-4 h-4 text-[#FCE588] rtl:rotate-180" />
                <span>{t.kitchenBackToSalonBtn}</span>
              </button>
            </div>
          </div>

          {/* Post-Shift Adsterra 300x250 Slot — Strictly shown ONLY after shift ends, NEVER during gameplay */}
          <div className="pt-1 flex justify-center">
            <AdsterraIframeBanner
              variant="300x250"
              testId="kitchen-postgame-ad"
              className="mx-auto"
            />
          </div>
        </div>
      </div>
    </div>
  );
}


