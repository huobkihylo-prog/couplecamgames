import { BookOpen, Building2, Coins, Gavel, Lock, Trophy, X } from 'lucide-react';
import { useI18n } from '../../i18n/LanguageContext';

interface MonopolyRulesModalProps {
  open: boolean;
  onClose: () => void;
}

export function MonopolyRulesModal({ open, onClose }: MonopolyRulesModalProps) {
  const { t } = useI18n();
  if (!open) return null;

  const sections = [
    {
      icon: Coins,
      accent: 'bg-[#E6F6EF] text-[#15803D]',
      title: t.monoRulesBasicsTitle,
      body: t.monoRulesBasicsBody,
    },
    {
      icon: Gavel,
      accent: 'bg-[#FFE8E2] text-[#FF6B57]',
      title: t.monoRulesBuyTitle,
      body: t.monoRulesBuyBody,
    },
    {
      icon: Building2,
      accent: 'bg-[#FEF6DC] text-[#D97706]',
      title: t.monoRulesBuildTitle,
      body: t.monoRulesBuildBody,
    },
    {
      icon: Lock,
      accent: 'bg-[#EFE9FB] text-[#7C5CFC]',
      title: t.monoRulesJailTitle,
      body: t.monoRulesJailBody,
    },
    {
      icon: Trophy,
      accent: 'bg-[#FEE2E2] text-[#DC2626]',
      title: t.monoRulesBankruptcyTitle,
      body: t.monoRulesBankruptcyBody,
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.monoRulesTitle}
      data-testid="monopoly-rules-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F242D]/45 backdrop-blur-xs p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="tactile-card w-full max-w-lg max-h-[86dvh] flex flex-col rounded-3xl bg-[#FAF7F2] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 bg-white border-b border-[#EAE4DC]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-2xl bg-[#FFE8E2] text-[#FF6B57] flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-[#1F242D] leading-tight truncate">
                {t.monoRulesTitle}
              </h2>
              <p className="text-[11px] sm:text-xs font-medium text-[#6B7280]">
                {t.monoRulesSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="monopoly-rules-close"
            onClick={onClose}
            aria-label={t.closeBtn}
            className="w-9 h-9 rounded-full bg-[#FAF7F2] hover:bg-[#EFE9FB] border border-[#EAE4DC] text-[#1F242D] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-3">
          {sections.map(({ icon: Icon, accent, title, body }) => (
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

        <div className="px-5 py-3 bg-white border-t border-[#EAE4DC] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="tactile-btn-coral min-h-[42px] px-5 py-2 rounded-2xl text-xs sm:text-sm font-extrabold cursor-pointer"
          >
            {t.parcheesiGotItBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
