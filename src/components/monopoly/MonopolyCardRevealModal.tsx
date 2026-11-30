import { useEffect, useState } from 'react';
import { ArrowRight, RotateCw } from 'lucide-react';
import type { MonopolyLastCard } from '../../game/monopolyTypes';
import { useI18n } from '../../i18n/LanguageContext';
import { getLocalizedCardCopy } from '../../i18n/monopolyI18n';
import { resolveCardArtKind } from './monopolyArtMeta';
import {
  CardEffectIllustrationSvg,
  LuxuryCardBackArt,
  LuxuryCornerFiligreeSvg,
} from './MonopolyBoardArtwork';

interface MonopolyCardRevealModalProps {
  card: MonopolyLastCard | null;
  drawerName: string;
  flipKey?: number;
  onContinue: () => void;
}

/**
 * Luxury Paper Chance & Community Chest Reveal Modal with a smooth 2-Beat 3D Flip.
 * Localized in pure FR, EN, and AR.
 */
export function MonopolyCardRevealModal({
  card,
  drawerName,
  flipKey = 0,
  onContinue,
}: MonopolyCardRevealModalProps) {
  const { lang, t } = useI18n();
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    if (!card) return;
    setFlipped(false);
    const timer = window.setTimeout(() => {
      setFlipped(true);
    }, 420);
    return () => window.clearTimeout(timer);
  }, [card?.id, flipKey]);

  if (!card) return null;

  const isChance = card.deck === 'chance';
  const artKind = resolveCardArtKind(card);
  const localized = getLocalizedCardCopy(card.cardId, card.title, card.description, lang);
  const filigreeStroke = isChance ? '#C2410C' : '#1D4ED8';
  const deckTitle = isChance ? t.monoChanceLabel : t.monoChestLabel;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={deckTitle}
      data-testid="monopoly-card-flip-modal"
      data-deck={card.deck}
      data-art-kind={artKind}
      data-flipped={flipped ? 'true' : 'false'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F242D]/52 p-4"
      onClick={onContinue}
    >
      <div
        className="w-full max-w-[356px] monopoly-card-perspective"
        onClick={(e) => e.stopPropagation()}
      >
        <div key={`${card.id}-${flipKey}`} className="monopoly-card-entry">
          <div
            data-testid="monopoly-card-flip-inner"
            data-flipped={flipped ? 'true' : 'false'}
            className="monopoly-card-flip-inner"
            style={{
              transform: flipped ? 'rotateY(0deg)' : 'rotateY(180deg)',
            }}
          >
            {/* BACK FACE */}
            <div
              data-testid="monopoly-card-back-face"
              aria-hidden={flipped}
              onClick={() => {
                if (!flipped) setFlipped(true);
              }}
              className={`monopoly-card-face monopoly-card-face-back rounded-[26px] p-3 border-2 shadow-[0_26px_64px_rgba(31,36,45,0.34)] flex flex-col ${
                isChance
                  ? 'monopoly-luxury-linen-chance border-[#EA580C]/80'
                  : 'monopoly-luxury-linen-chest border-[#3B82F6]/80'
              } ${flipped ? 'pointer-events-none' : 'cursor-pointer'}`}
            >
              <div
                className={`relative flex-1 rounded-[18px] border-[1.5px] p-2 flex flex-col ${
                  isChance ? 'border-[#EA580C]/70' : 'border-[#2563EB]/65'
                }`}
              >
                <div
                  className={`relative flex-1 rounded-[13px] border border-dashed px-5 py-6 flex flex-col items-center justify-between text-center ${
                    isChance
                      ? 'border-[#C2410C]/45 bg-[#FFFDF9]/35'
                      : 'border-[#1D4ED8]/40 bg-[#FFFDF9]/40'
                  }`}
                >
                  <LuxuryCornerFiligreeSvg
                    className="pointer-events-none absolute top-2 left-2 w-6 h-6"
                    stroke={filigreeStroke}
                  />
                  <LuxuryCornerFiligreeSvg
                    className="pointer-events-none absolute top-2 right-2 w-6 h-6 rotate-90"
                    stroke={filigreeStroke}
                  />
                  <LuxuryCornerFiligreeSvg
                    className="pointer-events-none absolute bottom-2 right-2 w-6 h-6 rotate-180"
                    stroke={filigreeStroke}
                  />
                  <LuxuryCornerFiligreeSvg
                    className="pointer-events-none absolute bottom-2 left-2 w-6 h-6 -rotate-90"
                    stroke={filigreeStroke}
                  />

                  <span
                    className={`text-[9.5px] font-extrabold uppercase tracking-[0.22em] ${
                      isChance ? 'text-[#9A3412]/80' : 'text-[#1E40AF]/80'
                    }`}
                  >
                    TitritGames
                  </span>

                  <div className="my-2 flex flex-col items-center gap-2">
                    <LuxuryCardBackArt deck={card.deck} className="w-36 h-36 drop-shadow-xs" />
                    <p
                      className={`font-deed-serif text-xl sm:text-2xl font-extrabold uppercase tracking-[0.14em] leading-tight ${
                        isChance ? 'text-[#9A3412]' : 'text-[#1E3A8A]'
                      }`}
                    >
                      {deckTitle}
                    </p>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] ${
                      isChance ? 'text-[#C2410C]/80' : 'text-[#1D4ED8]/80'
                    }`}
                  >
                    <RotateCw className="w-3 h-3" />
                    <span>{t.monoCardContinueBtn}</span>
                  </span>
                </div>
              </div>
            </div>

            {/* FRONT FACE */}
            <div
              data-testid="monopoly-card-front-face"
              aria-hidden={!flipped}
              className={`monopoly-card-face monopoly-card-face-front rounded-[26px] p-3 border-2 shadow-[0_26px_64px_rgba(31,36,45,0.34)] ${
                isChance
                  ? 'monopoly-luxury-linen-chance border-[#EA580C]/75'
                  : 'monopoly-luxury-linen-chest border-[#3B82F6]/75'
              } ${!flipped ? 'pointer-events-none' : ''}`}
            >
              <div
                className={`rounded-[18px] border-[1.5px] p-1.5 ${
                  isChance
                    ? 'border-[#EA580C]/55 bg-[#FFFDF9]/92'
                    : 'border-[#2563EB]/50 bg-[#FFFDF9]/94'
                }`}
              >
                <div
                  className={`relative rounded-[13px] border px-5 pt-4 pb-5 flex flex-col items-center text-center space-y-3.5 ${
                    isChance
                      ? 'border-[#FDBA74] bg-gradient-to-b from-[#FFFDF9] via-[#FFFBF5] to-[#FFF4E6]'
                      : 'border-[#BFDBFE] bg-gradient-to-b from-[#FFFDF9] via-[#FAFCFF] to-[#EEF5FF]'
                  }`}
                >
                  <LuxuryCornerFiligreeSvg
                    className="pointer-events-none absolute top-1.5 left-1.5 w-5 h-5 opacity-60"
                    stroke={filigreeStroke}
                  />
                  <LuxuryCornerFiligreeSvg
                    className="pointer-events-none absolute top-1.5 right-1.5 w-5 h-5 rotate-90 opacity-60"
                    stroke={filigreeStroke}
                  />
                  <LuxuryCornerFiligreeSvg
                    className="pointer-events-none absolute bottom-1.5 right-1.5 w-5 h-5 rotate-180 opacity-45"
                    stroke={filigreeStroke}
                  />
                  <LuxuryCornerFiligreeSvg
                    className="pointer-events-none absolute bottom-1.5 left-1.5 w-5 h-5 -rotate-90 opacity-45"
                    stroke={filigreeStroke}
                  />

                  <div className="w-full flex flex-col items-center gap-1 pb-2.5 border-b border-[#EAE4DC]">
                    <div className="w-full flex items-center justify-between gap-2">
                      <span className="w-7 shrink-0" aria-hidden="true" />
                      <span
                        className={`font-deed-serif text-xs sm:text-[13px] font-extrabold uppercase tracking-[0.16em] ${
                          isChance ? 'text-[#C2410C]' : 'text-[#1D4ED8]'
                        }`}
                      >
                        {deckTitle}
                      </span>
                      <button
                        type="button"
                        data-testid="monopoly-card-flip-toggle"
                        onClick={() => setFlipped((prev) => !prev)}
                        aria-label={deckTitle}
                        className={`w-7 h-7 rounded-full border inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                          isChance
                            ? 'bg-[#FFF7ED] hover:bg-[#FFEDD5] border-[#FDBA74] text-[#C2410C]'
                            : 'bg-[#EFF6FF] hover:bg-[#DBEAFE] border-[#93C5FD] text-[#1D4ED8]'
                        }`}
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-[11px] font-semibold text-[#6B7280]">{drawerName}</span>
                  </div>

                  <div
                    className={`w-36 h-26 rounded-2xl border p-2.5 flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_8px_rgba(31,36,45,0.06)] ${
                      isChance
                        ? 'bg-gradient-to-b from-[#FFFDF9] to-[#FFF3E3] border-[#FDBA74]'
                        : 'bg-gradient-to-b from-[#FFFDF9] to-[#E9F3FF] border-[#93C5FD]'
                    }`}
                  >
                    <CardEffectIllustrationSvg kind={artKind} className="w-30 h-22" />
                  </div>

                  <div className="space-y-1.5 px-1">
                    <h3 className="font-deed-serif text-lg sm:text-[21px] font-extrabold text-[#1F242D] leading-snug">
                      {localized.title}
                    </h3>
                    <p className="text-xs sm:text-[13.5px] font-medium text-[#4B5563] leading-relaxed">
                      {localized.description}
                    </p>
                  </div>

                  <button
                    type="button"
                    data-testid="monopoly-card-continue-btn"
                    onClick={onContinue}
                    className="tactile-btn-coral w-full min-h-[44px] mt-1 inline-flex items-center justify-center gap-2 rounded-2xl text-sm font-extrabold cursor-pointer"
                  >
                    <span>{t.monoCardContinueBtn}</span>
                    <ArrowRight className="w-4 h-4 rtl:rotate-180" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
