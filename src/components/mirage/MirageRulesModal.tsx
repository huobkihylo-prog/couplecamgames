import { X } from 'lucide-react';
import { useI18n } from '../../i18n/LanguageContext';
import {
  MirageCrownSvg,
  MirageLayerIcon,
  MiragePinBadge,
  MirageTruthCoinSvg,
} from './MirageArtwork';

interface MirageRulesModalProps {
  open: boolean;
  onClose: () => void;
}

export function MirageRulesModal({ open, onClose }: MirageRulesModalProps) {
  const { t } = useI18n();
  if (!open) return null;

  return (
    <div
      data-testid="mirage-rules-modal"
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#1F242D]/45 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-3xl bg-[#FFFDF9] border border-[#EAE4DC] border-b-4 border-b-[#DDD3C5] shadow-[0_24px_60px_rgba(31,36,45,0.22)] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#FFF6EC] via-[#FFFDF9] to-[#F5EEFC] border-b border-[#EAE4DC] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-10 h-10 rounded-2xl bg-white border border-[#EAE4DC] shadow-2xs flex items-center justify-center shrink-0">
              <MirageCrownSvg className="w-6 h-6" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-[#1F242D] leading-tight truncate">
                {t.mirageRulesTitle}
              </h2>
              <p className="text-xs font-medium text-[#6B7280] leading-snug">
                {t.mirageRulesSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="mirage-rules-close"
            onClick={onClose}
            aria-label={t.closeBtn}
            className="w-9 h-9 rounded-full bg-white hover:bg-[#FAF7F2] border border-[#EAE4DC] flex items-center justify-center text-[#6B7280] shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3 Illustrated Visual Steps */}
        <div className="p-4 sm:p-5 space-y-3 max-h-[68dvh] overflow-y-auto">
          {/* Step 1: Split Vision */}
          <div className="rounded-2xl bg-white border border-[#EAE4DC] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-[#1F242D]">{t.mirageRulesStep1Title}</h3>
              <div className="flex items-center gap-1 shrink-0">
                <span className="w-6 h-6 rounded-lg bg-[#FFE8E3] border border-[#FFB8AC] flex items-center justify-center">
                  <MirageLayerIcon layer="trap" className="w-4 h-4" />
                </span>
                <span className="w-6 h-6 rounded-lg bg-[#FEF5D6] border border-[#F3D67B] flex items-center justify-center">
                  <MirageLayerIcon layer="portal" className="w-4 h-4" />
                </span>
                <span className="w-6 h-6 rounded-lg bg-[#E3F1FD] border border-[#A7D0F5] flex items-center justify-center">
                  <MirageLayerIcon layer="freeze" className="w-4 h-4" />
                </span>
                <span className="w-6 h-6 rounded-lg bg-[#E3F5EA] border border-[#A6DBB9] flex items-center justify-center">
                  <MirageLayerIcon layer="steal" className="w-4 h-4" />
                </span>
              </div>
            </div>
            <p className="text-xs font-medium text-[#4B5563] leading-relaxed">
              {t.mirageRulesStep1Body}
            </p>
          </div>

          {/* Step 2: Promise Pins */}
          <div className="rounded-2xl bg-white border border-[#EAE4DC] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-[#1F242D]">{t.mirageRulesStep2Title}</h3>
              <div className="flex items-center gap-1.5 shrink-0">
                <MiragePinBadge kind="safe" ownerColor="sage" />
                <MiragePinBadge kind="danger" ownerColor="coral" />
              </div>
            </div>
            <p className="text-xs font-medium text-[#4B5563] leading-relaxed">
              {t.mirageRulesStep2Body}
            </p>
          </div>

          {/* Step 3: Truth Coins (X-Ray) */}
          <div className="rounded-2xl bg-white border border-[#EAE4DC] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-[#1F242D]">{t.mirageRulesStep3Title}</h3>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FEF5D6] border border-[#F3D67B] text-[11px] font-extrabold text-[#9B6F09]">
                  <MirageTruthCoinSvg className="w-3.5 h-3.5" />
                  <span>×2</span>
                </span>
                <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-[#E3F1FD] border border-[#A7D0F5] text-[11px] font-bold text-[#1D63A8]">
                  🛡️
                </span>
              </div>
            </div>
            <p className="text-xs font-medium text-[#4B5563] leading-relaxed">
              {t.mirageRulesStep3Body}
            </p>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="px-5 py-3.5 bg-[#FAF7F2] border-t border-[#EAE4DC]">
          <button
            type="button"
            data-testid="mirage-rules-got-it"
            onClick={onClose}
            className="w-full min-h-[44px] rounded-2xl tactile-btn-coral text-sm font-extrabold cursor-pointer"
          >
            {t.mirageGotItBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
