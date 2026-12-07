import React, { useEffect, useRef } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Clock,
  Gem,
  KeyRound,
  Lock,
  RotateCcw,
  Scissors,
  ShieldAlert,
  Sparkles,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { useI18n } from '../../i18n/LanguageContext';
import { computeOneBodyCoopPayout } from '../../game/coinsEngine';
import { GoldCoinSvg } from '../../components/CasinoBettingUI';
import { AdsterraIframeBanner } from '../../components/AdBanner';
import { casinoAudio } from '../../utils/casinoAudio';
import {
  type HeistGrade,
  type HeistState,
  computeHeistGrade,
  formatHeistClock,
} from './oneBodyHeistLogic';
import { ONEBODY_MAP_LIST, type OneBodyMapChoice, type OneBodyMapId } from './oneBodyMap';
import type { OneBodyMapConfig } from './oneBodyProgression';
import { OneBodyMapSelector } from './OneBodyMapSelector';

export interface OneBodyEndOverlayProps {
  outcome: 'victory' | 'defeat';
  timeLeftSec: number;
  alertsCount: number;
  swapsSurvived: number;
  heistState: HeistState;
  entryBet?: number;
  payoutCoins?: number;
  sfxMuted?: boolean;
  isMultiplayer?: boolean;
  isHost?: boolean;
  activeMapId?: OneBodyMapId;
  selectedMapChoice?: OneBodyMapChoice;
  completedMaps?: readonly OneBodyMapId[];
  newlyUnlockedMap?: OneBodyMapConfig | null;
  nextUnlockedMap?: OneBodyMapConfig | null;
  onSelectMapChoice?: (choice: OneBodyMapChoice) => void;
  onPlayAgain: () => void;
  onPlayNextMap?: (mapId: OneBodyMapId) => void;
  onReturnToSalon: () => void;
  onLeaveMatch?: () => void;
}

const GRADE_STYLE_MAP: Record<
  HeistGrade,
  { ring: string; bg: string; text: string; shadow: string }
> = {
  S: {
    ring: 'border-amber-300',
    bg: 'bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-500',
    text: 'text-slate-950',
    shadow: 'shadow-[0_0_28px_rgba(251,191,36,0.68)]',
  },
  A: {
    ring: 'border-emerald-300',
    bg: 'bg-gradient-to-br from-emerald-300 via-teal-400 to-cyan-400',
    text: 'text-slate-950',
    shadow: 'shadow-[0_0_24px_rgba(52,211,153,0.58)]',
  },
  B: {
    ring: 'border-sky-300',
    bg: 'bg-gradient-to-br from-sky-300 to-indigo-400',
    text: 'text-slate-950',
    shadow: 'shadow-[0_0_20px_rgba(56,189,248,0.5)]',
  },
  C: {
    ring: 'border-slate-300',
    bg: 'bg-gradient-to-br from-slate-200 to-slate-400',
    text: 'text-slate-950',
    shadow: 'shadow-[0_0_16px_rgba(148,163,184,0.4)]',
  },
};

export const OneBodyEndOverlay: React.FC<OneBodyEndOverlayProps> = ({
  outcome,
  timeLeftSec,
  alertsCount,
  swapsSurvived,
  heistState,
  entryBet = 0,
  payoutCoins,
  sfxMuted = false,
  isMultiplayer = false,
  isHost = true,
  activeMapId = 'museum',
  selectedMapChoice = 'random',
  completedMaps,
  newlyUnlockedMap = null,
  nextUnlockedMap = null,
  onSelectMapChoice,
  onPlayAgain,
  onPlayNextMap,
  onReturnToSalon,
  onLeaveMatch,
}) => {
  const { dir, lang, t } = useI18n();
  const isRTL = dir === 'rtl';
  const isVictory = outcome === 'victory';
  const canHostControl = !isMultiplayer || isHost;
  const newlyUnlockedName = newlyUnlockedMap
    ? (newlyUnlockedMap.names[lang] ?? newlyUnlockedMap.names.en)
    : null;
  const allMapsMastered =
    isVictory &&
    !newlyUnlockedName &&
    (activeMapId === 'riad' || (completedMaps?.length ?? 0) >= ONEBODY_MAP_LIST.length);
  const canLaunchNextMap = Boolean(isVictory && canHostControl && nextUnlockedMap && onPlayNextMap);
  const grade = computeHeistGrade(timeLeftSec, alertsCount);
  const gradeStyle = GRADE_STYLE_MAP[grade];

  const resolvedPayout =
    typeof payoutCoins === 'number'
      ? Math.max(0, Math.round(payoutCoins))
      : computeOneBodyCoopPayout(entryBet, grade, isVictory);
  const coinCuePlayedRef = useRef(false);

  useEffect(() => {
    if (isVictory && resolvedPayout > 0 && !sfxMuted && !coinCuePlayedRef.current) {
      coinCuePlayedRef.current = true;
      casinoAudio.playPotWinCascade(resolvedPayout);
    }
  }, [isVictory, resolvedPayout, sfxMuted]);

  const checklist = [
    { id: 'lasers', done: heistState.lasersDisabled, label: t.oneBodyObjLasers, Icon: Scissors },
    { id: 'keypad', done: heistState.keypadSolved, label: t.oneBodyObjKeypad, Icon: KeyRound },
    { id: 'lock', done: heistState.vaultLockSolved, label: t.oneBodyObjLock, Icon: Lock },
    { id: 'diamond', done: heistState.hasDiamond, label: t.oneBodyObjDiamond, Icon: Gem },
  ] as const;

  return (
    <div
      dir={isRTL ? 'rtl' : 'ltr'}
      role="dialog"
      aria-modal="true"
      data-testid={isVictory ? 'onebody-victory-overlay' : 'onebody-defeat-overlay'}
      data-outcome={outcome}
      data-grade={isVictory ? grade : 'F'}
      className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4"
      style={{
        background: isVictory
          ? 'radial-gradient(circle at 50% 42%, rgba(6, 52, 44, 0.86) 0%, rgba(4, 10, 20, 0.92) 72%)'
          : 'radial-gradient(circle at 50% 42%, rgba(69, 10, 20, 0.86) 0%, rgba(10, 4, 12, 0.94) 72%)',
      }}
    >
      {/* Subtle Crimson Security Scanlines on Defeat */}
      {!isVictory && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'repeating-linear-gradient(0deg, rgba(239, 68, 68, 0.35) 0px, rgba(239, 68, 68, 0.35) 2px, transparent 2px, transparent 8px)',
          }}
        />
      )}

      {/* Main Neon-Glass Debrief Modal (solid dark rgba surface, ZERO backdrop-filter over WebGL, scrollable on small phones) */}
      <div
        className={`relative w-[min(94vw,430px)] max-h-[92dvh] overflow-y-auto overscroll-contain rounded-3xl border-2 px-4 sm:px-6 py-4 sm:py-5 shadow-[0_24px_64px_rgba(0,0,0,0.82)] ${
          isVictory
            ? 'bg-[#061c1d]/97 border-emerald-400/80'
            : 'bg-[#1d070e]/97 border-rose-500/85'
        }`}
      >
        {/* Top Luminous Trim Bar */}
        <div
          aria-hidden="true"
          className={`absolute top-0 inset-x-8 h-1 rounded-b-full ${
            isVictory
              ? 'bg-gradient-to-r from-emerald-400 via-amber-300 to-cyan-400'
              : 'bg-gradient-to-r from-rose-600 via-red-400 to-rose-600'
          }`}
        />

        {/* Hero Badge + Title + Grade */}
        <div className="flex flex-col items-center text-center">
          <div className="relative flex items-center justify-center mb-2.5">
            <div
              className={`w-13 h-13 sm:w-14 sm:h-14 rounded-2xl border flex items-center justify-center ${
                isVictory
                  ? 'bg-emerald-500/20 border-amber-300/75 shadow-[0_0_26px_rgba(251,191,36,0.35)]'
                  : 'bg-rose-500/20 border-rose-400/75 shadow-[0_0_26px_rgba(244,63,94,0.4)]'
              }`}
            >
              {isVictory ? (
                <Gem className="w-7 h-7 text-cyan-200 animate-[spin_6s_linear_infinite]" />
              ) : (
                <ShieldAlert className="w-7 h-7 text-rose-300" />
              )}
            </div>

            {isVictory && (
              <div
                dir="ltr"
                data-testid="onebody-heist-grade"
                className={`absolute -top-2 -end-5 w-9 h-9 rounded-xl border-2 flex items-center justify-center text-lg font-black font-mono ${gradeStyle.bg} ${gradeStyle.ring} ${gradeStyle.text} ${gradeStyle.shadow}`}
                aria-label={`${t.oneBodyGradeLabel}: ${grade}`}
              >
                {grade}
              </div>
            )}
          </div>

          <h2
            className={`text-lg sm:text-2xl font-black tracking-wide text-balance ${
              isVictory ? 'text-emerald-100' : 'text-rose-100'
            }`}
          >
            {isVictory ? t.oneBodyVictoryTitle : t.oneBodyDefeatTitle}
          </h2>

          {isVictory && (
            <div className="mt-1 flex items-center gap-1.5 text-xs font-bold text-amber-200/90">
              <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>
                {t.oneBodyGradeLabel} · <span dir="ltr">{grade}</span>
              </span>
            </div>
          )}

          {/* Animated VIP Coin Payout Pill on Victory OR Staked Loss Pill on Defeat */}
          {isVictory && resolvedPayout > 0 && (
            <div
              data-testid="onebody-coin-payout-pill"
              className="mt-2.5 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#2e2107] via-[#453109] to-[#2e2107] border border-amber-300/85 shadow-[0_0_22px_rgba(251,191,36,0.45)] animate-pulse"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="text-[11px] sm:text-xs font-extrabold text-amber-100">
                {entryBet > 0 ? t.oneBodyVaultRewardLabel : t.oneBodyFreeBonusLabel}
              </span>
              <span
                dir="ltr"
                data-testid="onebody-coin-payout-amount"
                className="inline-flex items-center gap-1 font-mono text-sm sm:text-base font-black text-amber-300 tabular-nums"
              >
                +{resolvedPayout.toLocaleString('en-US')}
                <GoldCoinSvg size={16} />
              </span>
            </div>
          )}

          {/* Gleaming Gold-and-Cyan Victory New Map Unlock Celebration Banner */}
          {isVictory && newlyUnlockedName && (
            <div
              role="status"
              data-testid="onebody-map-unlocked-banner"
              className="mt-2.5 w-full rounded-2xl border-2 border-amber-300/85 bg-gradient-to-r from-amber-500/25 via-cyan-500/20 to-amber-500/25 px-3 py-2 text-center shadow-[0_0_24px_rgba(251,191,36,0.38)]"
            >
              <span className="text-[11px] sm:text-xs font-black tracking-wide text-amber-100 drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]">
                {t.oneBodyMapUnlockedBanner.replace('{map}', newlyUnlockedName)}
              </span>
            </div>
          )}

          {/* Royal Gold-and-Emerald Final 5-Map Mastered Celebration Banner */}
          {allMapsMastered && (
            <div
              role="status"
              data-testid="onebody-all-maps-mastered-banner"
              className="mt-2.5 w-full rounded-2xl border-2 border-amber-300 bg-gradient-to-r from-amber-500/30 via-emerald-500/25 to-amber-500/30 px-3 py-2 text-center shadow-[0_0_26px_rgba(251,191,36,0.45)]"
            >
              <span className="text-[11px] sm:text-xs font-black tracking-wide text-amber-100 drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]">
                {t.oneBodyAllMapsMasteredBanner}
              </span>
            </div>
          )}

          {!isVictory && entryBet > 0 && (
            <div
              data-testid="onebody-stake-lost-pill"
              className="mt-2.5 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-950/85 border border-rose-400/55 text-[11px] sm:text-xs font-bold text-rose-200"
            >
              <span>{t.oneBodyStakeLostLabel}</span>
              <span
                dir="ltr"
                className="inline-flex items-center gap-1 font-mono font-black text-rose-300 tabular-nums"
              >
                -{entryBet.toLocaleString('en-US')}
                <GoldCoinSvg size={14} />
              </span>
            </div>
          )}
        </div>

        {/* Outcome Body: Victory 3-Stat Row OR Defeat Heist Checklist + Alerts */}
        {isVictory ? (
          <div className="mt-4 grid grid-cols-3 gap-2.5 border-y border-emerald-400/20 py-3.5">
            <div className="flex flex-col items-center text-center">
              <Clock className="w-4 h-4 text-cyan-300 mb-1" />
              <span
                dir="ltr"
                data-testid="onebody-stat-time"
                className="font-mono text-base sm:text-lg font-black text-white tabular-nums"
              >
                {formatHeistClock(timeLeftSec)}
              </span>
              <span className="mt-0.5 text-[10px] sm:text-[11px] font-semibold text-slate-300">
                {t.oneBodyStatTimeLeft}
              </span>
            </div>

            <div className="flex flex-col items-center text-center border-x border-white/10 px-1">
              <AlertTriangle
                className={`w-4 h-4 mb-1 ${alertsCount === 0 ? 'text-emerald-300' : 'text-amber-400'}`}
              />
              <span
                dir="ltr"
                data-testid="onebody-stat-alerts"
                className="font-mono text-base sm:text-lg font-black text-white tabular-nums"
              >
                {alertsCount}
              </span>
              <span className="mt-0.5 text-[10px] sm:text-[11px] font-semibold text-slate-300">
                {t.oneBodyStatAlerts}
              </span>
            </div>

            <div className="flex flex-col items-center text-center">
              <Zap className="w-4 h-4 text-fuchsia-300 mb-1" />
              <span
                dir="ltr"
                data-testid="onebody-stat-swaps"
                className="font-mono text-base sm:text-lg font-black text-white tabular-nums"
              >
                {swapsSurvived}
              </span>
              <span className="mt-0.5 text-[10px] sm:text-[11px] font-semibold text-slate-300">
                {t.oneBodyStatSwaps}
              </span>
            </div>
          </div>
        ) : (
          <div className="mt-4 border-y border-rose-400/20 py-3.5">
            <div className="flex items-center justify-between text-xs font-bold text-rose-200/85 mb-2.5">
              <span>{t.oneBodyChecklistTitle}</span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-amber-300">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                <span>{t.oneBodyAlertsLabel}:</span>
                <span dir="ltr">{alertsCount}</span>
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {checklist.map(({ id, done, label, Icon }) => (
                <div
                  key={id}
                  data-testid={`onebody-defeat-check-${id}`}
                  data-done={done ? 'true' : 'false'}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-extrabold ${
                    done
                      ? 'bg-emerald-950/60 border-emerald-400/50 text-emerald-100'
                      : 'bg-rose-950/55 border-rose-500/40 text-rose-200/85'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${done ? 'text-emerald-300' : 'text-rose-400'}`} />
                    <span className="truncate">{label}</span>
                  </span>
                  {done ? (
                    <Check className="w-4 h-4 text-emerald-300 stroke-[3] shrink-0" />
                  ) : (
                    <X className="w-4 h-4 text-rose-400 stroke-[3] shrink-0" />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Compact Host Map Selector directly above Play Again (read-only badge for non-host teammates) */}
        <div className="mt-4">
          <OneBodyMapSelector
            selectedChoice={selectedMapChoice}
            onSelectChoice={(choice) => onSelectMapChoice?.(choice)}
            activeMapId={activeMapId}
            completedMaps={completedMaps}
            canSelect={canHostControl}
            variant="cyber"
            testIdPrefix="onebody-end-map"
          />
        </div>

        {/* Primary & Secondary Action Buttons — ALWAYS above the Post-Game Ad so small phones never clip them */}
        {canHostControl ? (
          <div className="mt-3.5 space-y-2">
            <div className={canLaunchNextMap ? 'grid grid-cols-2 gap-2' : 'flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5'}>
              {canLaunchNextMap && nextUnlockedMap && onPlayNextMap && (
                <button
                  type="button"
                  onClick={() => onPlayNextMap(nextUnlockedMap.id)}
                  data-testid="onebody-next-map-btn"
                  data-next-map-id={nextUnlockedMap.id}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-3 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-cyan-300 text-slate-950 text-[11.5px] sm:text-sm font-black tracking-wide shadow-[0_0_24px_rgba(251,191,36,0.52)] transition-transform active:scale-95 cursor-pointer whitespace-nowrap"
                >
                  <span aria-hidden="true" className="hidden min-[400px]:inline text-sm leading-none shrink-0">
                    {nextUnlockedMap.icon}
                  </span>
                  <span>{t.oneBodyNextMapBtn}</span>
                </button>
              )}

              <button
                type="button"
                onClick={onPlayAgain}
                data-testid="onebody-replay-btn"
                className={`${canLaunchNextMap ? '' : 'flex-1 '}inline-flex items-center justify-center gap-2 px-3.5 py-3 rounded-xl text-xs sm:text-sm font-black tracking-wide transition-transform active:scale-95 cursor-pointer whitespace-nowrap ${
                  isVictory
                    ? canLaunchNextMap
                      ? 'bg-[#0b2a2b] hover:bg-[#113d3f] border border-emerald-400/60 text-emerald-100'
                      : 'bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 text-slate-950 shadow-[0_0_24px_rgba(52,211,153,0.5)]'
                    : 'bg-gradient-to-r from-rose-500 to-amber-500 text-slate-950 shadow-[0_0_22px_rgba(244,63,94,0.45)]'
                }`}
              >
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span>{t.oneBodyPlayAgainBtn}</span>
              </button>

              {!canLaunchNextMap && (
                <button
                  type="button"
                  onClick={onReturnToSalon}
                  data-testid="onebody-end-back-to-salon"
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#0b162a] hover:bg-[#132442] active:scale-95 border border-white/20 text-xs sm:text-sm font-bold text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ArrowLeft className={`w-4 h-4 text-cyan-300 shrink-0 ${isRTL ? 'rotate-180' : ''}`} />
                  <span>{t.oneBodyBackToSalon}</span>
                </button>
              )}
            </div>

            {canLaunchNextMap && (
              <button
                type="button"
                onClick={onReturnToSalon}
                data-testid="onebody-end-back-to-salon"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0b162a] hover:bg-[#132442] active:scale-95 border border-white/20 text-xs sm:text-sm font-bold text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className={`w-4 h-4 text-cyan-300 shrink-0 ${isRTL ? 'rotate-180' : ''}`} />
                <span>{t.oneBodyBackToSalon}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div
              data-testid="onebody-waiting-for-host"
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#0a182e]/95 border border-cyan-400/40 text-xs sm:text-sm font-extrabold text-cyan-200 whitespace-nowrap"
            >
              <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse shrink-0" />
              <span>{t.oneBodyWaitingForHost}</span>
            </div>

            <button
              type="button"
              onClick={onLeaveMatch ?? onReturnToSalon}
              data-testid="onebody-end-leave-btn"
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#1b1024] hover:bg-[#2a1736] active:scale-95 border border-rose-400/45 text-xs sm:text-sm font-bold text-rose-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className={`w-4 h-4 text-rose-300 shrink-0 ${isRTL ? 'rotate-180' : ''}`} />
              <span>{t.oneBodyLeaveMatchBtn}</span>
            </button>
          </div>
        )}

        {/* Post-Game ONLY Compact Adsterra 300x250 Slot (strictly zero ads during active gameplay) */}
        <div
          data-testid="onebody-postgame-ad-slot"
          className="mt-4 pt-3 border-t border-white/10 flex justify-center"
        >
          <AdsterraIframeBanner variant="300x250" />
        </div>
      </div>
    </div>
  );
};

