import { AnimatePresence, motion } from 'motion/react';
import { Crown, Flame, ShieldAlert, X } from 'lucide-react';
import { useI18n } from '../../i18n/LanguageContext';
import { RelicIcon } from './MirageCard';
import { RoyalSealGem } from './MirageMasks';

interface MirageRulesModalProps {
  open: boolean;
  onClose: () => void;
}

export function MirageRulesModal({ open, onClose }: MirageRulesModalProps) {
  const { t } = useI18n();

  const steps = [
    {
      icon: <Crown className="w-4 h-4 text-[#FFE082]" />,
      title: t.mirageRulesStep1Title,
      body: t.mirageRulesStep1Body,
    },
    {
      icon: <Flame className="w-4 h-4 text-[#34E89E]" />,
      title: t.mirageRulesStep2Title,
      body: t.mirageRulesStep2Body,
    },
    {
      icon: <ShieldAlert className="w-4 h-4 text-[#FF8A7A]" />,
      title: t.mirageRulesStep3Title,
      body: t.mirageRulesStep3Body,
    },
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="mirage-rules-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[95] flex items-center justify-center p-3 sm:p-5 bg-black/72 backdrop-blur-sm"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label={t.mirageRulesTitle}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] max-h-[88dvh] overflow-y-auto rounded-[26px] border border-[#E5B53B]/45 bg-gradient-to-b from-[#0E3531] to-[#071B1A] text-[#FAF7F2] shadow-[0_24px_60px_rgba(0,0,0,0.6)] p-5 space-y-4"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-black tracking-tight text-[#FFE394]">
                  {t.mirageRulesTitle}
                </h2>
                <p className="text-xs text-white/75 mt-0.5">{t.mirageRulesSubtitle}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={t.closeBtn}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/18 text-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Visual Relic & Seals Legend */}
            <div className="rounded-2xl bg-black/30 border border-white/10 p-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <RelicIcon type="sun" className="w-6 h-6" />
                <RelicIcon type="moon" className="w-6 h-6" />
                <RelicIcon type="star" className="w-6 h-6" />
                <span className="h-5 w-px bg-white/15 mx-0.5" />
                <RelicIcon type="crown" className="w-6 h-6" />
              </div>
              <div className="flex items-center gap-1">
                <RoyalSealGem intact size="sm" />
                <RoyalSealGem intact size="sm" />
                <RoyalSealGem intact size="sm" />
              </div>
            </div>

            {/* 3 Clear Steps */}
            <div className="space-y-2.5">
              {steps.map((step) => (
                <div
                  key={step.title}
                  className="rounded-2xl bg-white/[0.06] border border-white/10 p-3.5 flex items-start gap-3"
                >
                  <span className="w-8 h-8 rounded-xl bg-black/35 border border-white/10 flex items-center justify-center shrink-0 mt-0.5">
                    {step.icon}
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-xs sm:text-sm font-extrabold text-[#FFE394]">
                      {step.title}
                    </h3>
                    <p className="text-[11.5px] sm:text-xs text-white/82 leading-relaxed mt-0.5">
                      {step.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="btn-shine tactile-btn-coral w-full min-h-[46px] rounded-2xl text-sm font-black tracking-wide cursor-pointer"
            >
              {t.mirageGotItBtn}
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
