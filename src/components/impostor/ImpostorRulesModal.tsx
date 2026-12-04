import { AnimatePresence, motion } from 'motion/react';
import { HelpCircle, Mic, Sparkles, Target, Users, X } from 'lucide-react';
import { useI18n } from '../../i18n/LanguageContext';

export interface ImpostorRulesModalProps {
  open: boolean;
  onClose: () => void;
}

export function ImpostorRulesModal({ open, onClose }: ImpostorRulesModalProps) {
  const { lang, t } = useI18n();

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="impostor-rules-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-[#091224]/75 backdrop-blur-sm p-3 sm:p-4"
          onClick={onClose}
        >
          <motion.div
            key="impostor-rules-dialog"
            role="dialog"
            aria-modal="true"
            aria-label={t.impostorRulesTitle}
            dir={lang === 'ar' ? 'rtl' : 'ltr'}
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[86dvh] overflow-y-auto rounded-[28px] bg-gradient-to-b from-[#162F4F] to-[#0E1E36] border-2 border-[#38BDF8]/40 text-white shadow-[0_24px_60px_rgba(6,12,28,0.65)] p-5"
          >
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/15">
              <div className="flex items-center gap-2.5">
                <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#2DD4BF] via-[#0EA5E9] to-[#EC4899] flex items-center justify-center shadow-md">
                  <HelpCircle className="w-5 h-5 text-white" />
                </span>
                <div>
                  <h2 className="text-lg font-black tracking-tight text-white">
                    {t.impostorRulesTitle}
                  </h2>
                  <p className="text-xs font-bold text-[#7DD3FC]">{t.impostorRulesSubtitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={t.close}
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm">
              <div className="rounded-2xl bg-white/8 border border-white/12 p-3.5 flex items-start gap-3">
                <span className="w-8 h-8 rounded-xl bg-[#2DD4BF]/20 text-[#2DD4BF] flex items-center justify-center shrink-0 mt-0.5">
                  <Sparkles className="w-4 h-4" />
                </span>
                <div>
                  <p className="font-black text-[#FACC15] text-xs uppercase tracking-wider">
                    {t.impostorRuleStep1Title}
                  </p>
                  <p className="text-white/85 text-xs leading-relaxed mt-0.5">
                    {t.impostorRuleStep1Desc}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-white/8 border border-white/12 p-3.5 flex items-start gap-3">
                <span className="w-8 h-8 rounded-xl bg-[#FACC15]/20 text-[#FACC15] flex items-center justify-center shrink-0 mt-0.5">
                  <Mic className="w-4 h-4" />
                </span>
                <div>
                  <p className="font-black text-[#38BDF8] text-xs uppercase tracking-wider">
                    {t.impostorRuleStep2Title}
                  </p>
                  <p className="text-white/85 text-xs leading-relaxed mt-0.5">
                    {t.impostorRuleStep2Desc}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-white/8 border border-white/12 p-3.5 flex items-start gap-3">
                <span className="w-8 h-8 rounded-xl bg-[#EC4899]/20 text-[#F472B6] flex items-center justify-center shrink-0 mt-0.5">
                  <Users className="w-4 h-4" />
                </span>
                <div>
                  <p className="font-black text-[#F472B6] text-xs uppercase tracking-wider">
                    {t.impostorRuleStep3Title}
                  </p>
                  <p className="text-white/85 text-xs leading-relaxed mt-0.5">
                    {t.impostorRuleStep3Desc}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-white/8 border border-white/12 p-3.5 flex items-start gap-3">
                <span className="w-8 h-8 rounded-xl bg-[#22C55E]/20 text-[#4ADE80] flex items-center justify-center shrink-0 mt-0.5">
                  <Target className="w-4 h-4" />
                </span>
                <div>
                  <p className="font-black text-[#4ADE80] text-xs uppercase tracking-wider">
                    {t.impostorRuleStep4Title}
                  </p>
                  <p className="text-white/85 text-xs leading-relaxed mt-0.5">
                    {t.impostorRuleStep4Desc}
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="mt-5 w-full py-3 rounded-2xl bg-gradient-to-b from-[#38BDF8] to-[#0284C7] border-b-4 border-[#075985] text-white font-black text-sm shadow-lg cursor-pointer"
            >
              {t.gotIt}
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
