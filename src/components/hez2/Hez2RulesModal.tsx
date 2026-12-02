import { BookOpen, Sparkles, X } from 'lucide-react';
import { useI18n } from '../../i18n/LanguageContext';
import { HEZ2_SUITS } from '../../game/hez2Types';
import { HEZ2_SUIT_PALETTE, SuitAceBadge } from './CartaCard';
import { getLocalizedHez2SuitName } from '../../i18n/i18n';

interface Hez2RulesModalProps {
  open: boolean;
  onClose: () => void;
}

export function Hez2RulesModal({ open, onClose }: Hez2RulesModalProps) {
  const { lang, t } = useI18n();
  if (!open) return null;

  const specialRows = [
    {
      badge: '7',
      tag: '+2',
      bg: 'bg-[#FFE8E2] border-[#FFC7BC] text-[#C8412F]',
      title: t.hez2Rule7Title,
      body: t.hez2Rule7Body,
    },
    {
      badge: '6',
      tag: '+1',
      bg: 'bg-[#FEF6DC] border-[#F5DF98] text-[#B45309]',
      title: t.hez2Rule6Title,
      body: t.hez2Rule6Body,
    },
    {
      badge: '2',
      tag: '⊘',
      bg: 'bg-[#E8F2FF] border-[#C2DBFE] text-[#1D4ED8]',
      title: t.hez2Rule2Title,
      body: t.hez2Rule2Body,
    },
    {
      badge: '11',
      tag: '★',
      bg: 'bg-[#E6F6EF] border-[#B9E8CE] text-[#15803D]',
      title: t.hez2Rule11Title,
      body: t.hez2Rule11Body,
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="hez2-rules-title"
      data-testid="hez2-rules-modal"
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-5 bg-[#1F242D]/55"
      onClick={onClose}
    >
      <div
        dir={t.dir}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[88dvh] overflow-y-auto rounded-3xl bg-[#FAF7F2] border-2 border-[#EAE4DC] shadow-[0_24px_64px_rgba(31,36,45,0.28)] p-4 sm:p-6 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#FFE8E2] border border-[#FFC7BC] flex items-center justify-center text-[#FF6B57] shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="hez2-rules-title"
                className="text-lg sm:text-xl font-extrabold text-[#1F242D] leading-tight"
              >
                {t.hez2RulesTitle}
              </h2>
              <p className="text-xs text-[#6B7280] mt-0.5">{t.hez2RulesSubtitle}</p>
            </div>
          </div>

          <button
            type="button"
            data-testid="hez2-rules-close"
            onClick={onClose}
            aria-label={t.closeBtn}
            className="w-9 h-9 rounded-full bg-white border border-[#EAE4DC] flex items-center justify-center text-[#6B7280] hover:text-[#1F242D] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 4 Moroccan Suits Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {HEZ2_SUITS.map((suit) => {
            const pal = HEZ2_SUIT_PALETTE[suit];
            return (
              <div
                key={suit}
                style={{ backgroundColor: pal.softBg, borderColor: pal.softBorder }}
                className="rounded-2xl border px-2.5 py-2 flex items-center gap-2"
              >
                <SuitAceBadge suit={suit} className="w-6 h-6" />
                <span className="text-xs font-extrabold truncate" style={{ color: pal.ink }}>
                  {getLocalizedHez2SuitName(suit, lang)}
                </span>
              </div>
            );
          })}
        </div>

        {/* Core Flow */}
        <div className="rounded-2xl bg-white border border-[#EAE4DC] p-3.5 space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#1F242D]">
            <Sparkles className="w-3.5 h-3.5 text-[#E8B931] shrink-0" />
            <span>{t.hez2RuleGoalTitle}</span>
          </div>
          <p className="text-xs text-[#596070] leading-relaxed">{t.hez2RuleGoalBody}</p>
        </div>

        {/* 4 Special Cards */}
        <div className="space-y-2">
          {specialRows.map((row) => (
            <div
              key={row.badge}
              className="rounded-2xl bg-white border border-[#EAE4DC] p-3 flex items-start gap-3"
            >
              <div
                className={`w-12 h-12 rounded-xl border flex flex-col items-center justify-center shrink-0 font-black leading-none ${row.bg}`}
              >
                <span className="text-base">{row.badge}</span>
                <span className="text-[10px] mt-0.5">{row.tag}</span>
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-extrabold text-[#1F242D]">{row.title}</p>
                <p className="text-xs text-[#596070] leading-relaxed mt-0.5">{row.body}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Podium Continuation Rule */}
        <div className="rounded-2xl bg-[#FEF6DC]/75 border border-[#F3D677] p-3 space-y-0.5">
          <p className="text-xs font-extrabold text-[#92400E]">{t.hez2RulePodiumTitle}</p>
          <p className="text-xs text-[#78350F] leading-relaxed">{t.hez2RulePodiumBody}</p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] rounded-2xl tactile-btn-coral font-extrabold text-sm cursor-pointer"
        >
          {t.parcheesiGotItBtn}
        </button>
      </div>
    </div>
  );
}
