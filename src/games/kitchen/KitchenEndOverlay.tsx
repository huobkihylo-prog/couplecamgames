import { useEffect, useState } from 'react';
import { RotateCcw, ArrowLeft } from 'lucide-react';
import { useI18n } from '../../i18n/LanguageContext';
import {
  KITCHEN_STAR_THRESHOLDS,
  computeKitchenStars,
} from './kitchenEngine';
import { playShiftEnd, playStarPop } from './kitchenAudio';

export interface KitchenEndOverlayProps {
  score: number;
  servedCount: number;
  expiredCount: number;
  firesExtinguished: number;
  muted: boolean;
  onPlayAgain: () => void;
  onBackToSalon: () => void;
}

export function KitchenEndOverlay({
  score,
  servedCount,
  expiredCount,
  firesExtinguished,
  muted,
  onPlayAgain,
  onBackToSalon,
}: KitchenEndOverlayProps) {
  const { lang, t } = useI18n();
  const starsEarned = computeKitchenStars(score);
  const success = starsEarned >= 1;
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
  }, [starsEarned, muted]);

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      data-testid="kitchen-end-overlay"
      data-stars={starsEarned}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#180D07]/82 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-md rounded-3xl bg-gradient-to-b from-[#2E1A0F] to-[#1D1009] border-2 border-[#D4A23C]/80 shadow-[0_24px_70px_rgba(0,0,0,0.72)] overflow-hidden">
        {/* Ornate Riad Royal Top Banner */}
        <div
          className={`px-6 pt-6 pb-4 text-center border-b border-[#D4A23C]/30 ${
            success
              ? 'bg-gradient-to-b from-[#0F766E]/35 to-transparent'
              : 'bg-gradient-to-b from-[#991B1B]/35 to-transparent'
          }`}
        >
          {/* Sequential Popping Golden Stars (0ms, 280ms, 560ms) */}
          <div
            className="flex items-center justify-center gap-3 mb-3"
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
                    {KITCHEN_STAR_THRESHOLDS[idx]}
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
            {success ? t.kitchenEndSubtitleSuccess : t.kitchenEndSubtitleFail}
          </p>
        </div>

        {/* 4-Stat Service Breakdown Grid */}
        <div className="p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-[#24140B] border border-[#D4A23C]/35 p-3.5 text-center">
              <div className="text-xl leading-none mb-1" aria-hidden="true">
                🛎️
              </div>
              <div className="text-2xl font-black text-[#FFFDF9] tabular-nums">
                {servedCount}
              </div>
              <div className="text-[11px] font-bold text-[#E2CCB0]/85 mt-0.5">
                {t.kitchenStatOrdersServed}
              </div>
            </div>

            <div className="rounded-2xl bg-[#24140B] border border-[#D4A23C]/55 p-3.5 text-center">
              <div className="text-xl leading-none mb-1" aria-hidden="true">
                ⭐
              </div>
              <div
                data-testid="kitchen-end-score"
                className="text-2xl font-black text-[#FCE588] tabular-nums"
              >
                {score}
              </div>
              <div className="text-[11px] font-bold text-[#E2CCB0]/85 mt-0.5">
                {t.kitchenStatTotalScore}
              </div>
            </div>

            <div className="rounded-2xl bg-[#24140B] border border-[#D4A23C]/35 p-3.5 text-center">
              <div className="text-xl leading-none mb-1" aria-hidden="true">
                ⏰
              </div>
              <div
                className={`text-2xl font-black tabular-nums ${
                  expiredCount > 0 ? 'text-[#FCA5A5]' : 'text-[#6EE7B7]'
                }`}
              >
                {expiredCount}
              </div>
              <div className="text-[11px] font-bold text-[#E2CCB0]/85 mt-0.5">
                {t.kitchenStatExpiredOrders}
              </div>
            </div>

            <div className="rounded-2xl bg-[#24140B] border border-[#D4A23C]/35 p-3.5 text-center">
              <div className="text-xl leading-none mb-1" aria-hidden="true">
                🧯
              </div>
              <div className="text-2xl font-black text-[#99F6E4] tabular-nums">
                {firesExtinguished}
              </div>
              <div className="text-[11px] font-bold text-[#E2CCB0]/85 mt-0.5">
                {t.kitchenStatFiresExtinguished}
              </div>
            </div>
          </div>

          {/* Primary Play Again & Secondary Back to Salon */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              data-testid="kitchen-play-again-btn"
              onClick={onPlayAgain}
              className="flex-1 h-12 px-5 rounded-2xl bg-[#0F766E] hover:bg-[#0D9488] active:scale-[0.98] border-2 border-[#FCE588] text-[#FFFDF9] text-sm font-black inline-flex items-center justify-center gap-2 shadow-[0_10px_24px_rgba(15,118,110,0.45)] cursor-pointer transition-transform"
            >
              <RotateCcw className="w-4 h-4 text-[#FCE588]" />
              <span>{t.kitchenPlayAgainBtn}</span>
            </button>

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
      </div>
    </div>
  );
}
