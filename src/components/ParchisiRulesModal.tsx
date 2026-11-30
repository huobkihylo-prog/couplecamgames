import { BookOpen, Crown, Dices, Shield, Sparkles, Swords, X } from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';

interface ParchisiRulesModalProps {
  open: boolean;
  onClose: () => void;
}

export function ParchisiRulesModal({ open, onClose }: ParchisiRulesModalProps) {
  const { t } = useI18n();
  if (!open) return null;

  const rulesItems = [
    {
      icon: Crown,
      accent: 'bg-[#E6F6EF] text-[#15803D]',
      title: t.parcheesiRulesGoalTitle,
      body: t.parcheesiRulesGoalBody,
    },
    {
      icon: Dices,
      accent: 'bg-[#FFE8E2] text-[#FF6B57]',
      title: t.parcheesiRulesExitTitle,
      body: t.parcheesiRulesExitBody,
    },
    {
      icon: Swords,
      accent: 'bg-[#FEE2E2] text-[#DC2626]',
      title: t.parcheesiRulesBonusTitle,
      body: t.parcheesiRulesBonusBody,
    },
    {
      icon: Shield,
      accent: 'bg-[#FEF6DC] text-[#D97706]',
      title: t.parcheesiRulesSafeTitle,
      body: t.parcheesiRulesSafeBody,
    },
    {
      icon: Sparkles,
      accent: 'bg-[#EFE9FB] text-[#7C5CFC]',
      title: t.parcheesiRulesDoublesTitle,
      body: t.parcheesiRulesDoublesBody,
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.parcheesiRulesTitle}
      data-testid="parchisi-rules-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F242D]/40 backdrop-blur-[2px] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="tactile-card w-full max-w-md max-h-[86dvh] flex flex-col rounded-3xl bg-[#FFFDF9] overflow-hidden">
        <div className="shrink-0 px-5 py-4 border-b border-[#EAE4DC] bg-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-2xl bg-[#FFE8E2] text-[#FF6B57] flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-[#1F242D] leading-tight">
                {t.parcheesiRulesTitle}
              </h2>
              <p className="text-[11px] font-semibold text-[#6B7280]">{t.parcheesiRulesSubtitle}</p>
            </div>
          </div>

          <button
            type="button"
            data-testid="close-parchisi-rules"
            onClick={onClose}
            aria-label={t.closeBtn}
            className="w-9 h-9 rounded-full bg-[#FAF7F2] hover:bg-[#F1ECE3] border border-[#EAE4DC] text-[#6B7280] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-3">
          {rulesItems.map(({ icon: Icon, accent, title, body }) => (
            <div
              key={title}
              className="rounded-2xl bg-white border border-[#EAE4DC] p-3.5 flex items-start gap-3 shadow-2xs"
            >
              <span
                className={`w-9 h-9 rounded-xl ${accent} flex items-center justify-center shrink-0`}
              >
                <Icon className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h3 className="text-xs sm:text-sm font-extrabold text-[#1F242D]">{title}</h3>
                <p className="mt-0.5 text-xs text-[#6B7280] font-medium leading-relaxed">{body}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="shrink-0 p-4 border-t border-[#EAE4DC] bg-white">
          <button
            type="button"
            onClick={onClose}
            className="tactile-btn-coral w-full min-h-[44px] rounded-2xl text-sm font-extrabold cursor-pointer"
          >
            {t.parcheesiGotItBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
