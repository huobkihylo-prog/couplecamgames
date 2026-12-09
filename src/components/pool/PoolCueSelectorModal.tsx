import { Check, Sparkles, X } from 'lucide-react';
import { POOL_CUES, type PoolCueDesign, type PoolCueId } from '../../game/poolCues';
import { useI18n } from '../../i18n/LanguageContext';

interface PoolCueSelectorModalProps {
  open: boolean;
  selectedCueId: PoolCueId;
  onSelectCue: (cueId: PoolCueId) => void;
  onClose: () => void;
}

/**
 * Miniature horizontal 3D visual preview bar for each handcrafted cue in the selector modal.
 */
function PoolCuePreviewBar({ cue }: { cue: PoolCueDesign }) {
  return (
    <div
      dir="ltr"
      className="relative w-full h-5 flex items-center"
      aria-hidden="true"
    >
      {/* Subtle drop shadow under cue */}
      <div className="absolute inset-x-1 top-[11px] h-1.5 rounded-full bg-black/45 blur-[2px]" />

      {/* Butt Bumper + Butt + Wrap + Collar + Shaft + Ferrule + Chalk Tip */}
      <div className="relative w-full h-[9px] flex items-center">
        {/* Rubber butt cap */}
        <span className="h-[9px] w-[6px] rounded-l-[3px] bg-[#111318] shrink-0" />
        {/* Butt cap ring */}
        <span
          className="h-[9px] w-[5px] shrink-0"
          style={{ backgroundColor: cue.buttCapColor }}
        />
        {/* Decorative butt sleeve + grip wrap */}
        <span
          className="relative h-[8.5px] w-[26%] shrink-0 overflow-hidden"
          style={{
            background: `linear-gradient(180deg, ${cue.wrapLight} 0%, ${cue.wrapMid} 52%, ${cue.wrapDark} 100%)`,
          }}
        >
          <span
            className="absolute inset-0 opacity-40"
            style={{
              backgroundImage: `repeating-linear-gradient(90deg, transparent 0px, transparent 3px, ${cue.wrapStitch} 3px, ${cue.wrapStitch} 4px)`,
            }}
          />
        </span>
        {/* Forearm wood/lacquer with inlay points */}
        <span
          className="relative h-[8px] w-[24%] shrink-0 overflow-hidden"
          style={{
            background: `linear-gradient(180deg, ${cue.buttLight} 0%, ${cue.buttMid} 52%, ${cue.buttDark} 100%)`,
          }}
        >
          <span
            className="absolute left-1.5 top-[1px] h-[2px] w-7 rounded-full opacity-90"
            style={{ backgroundColor: cue.inlayColor }}
          />
          <span
            className="absolute left-1.5 bottom-[1px] h-[2px] w-7 rounded-full opacity-85"
            style={{ backgroundColor: cue.inlayAccent }}
          />
        </span>
        {/* Metallic Joint Collar */}
        <span
          className="h-[8px] w-[9px] shrink-0 border-x border-black/70"
          style={{
            background: `linear-gradient(180deg, ${cue.collarLight} 0%, ${cue.collarMid} 50%, ${cue.collarDark} 100%)`,
          }}
        />
        {/* Tapered Shaft */}
        <span
          className="relative h-[6px] flex-1"
          style={{
            background: `linear-gradient(180deg, ${cue.shaftLight} 0%, ${cue.shaftMid} 48%, ${cue.shaftDark} 100%)`,
          }}
        >
          <span className="absolute inset-x-0 top-[1px] h-[1.2px] bg-white/30" />
        </span>
        {/* Ferrule */}
        <span
          className="h-[5.5px] w-[10px] shrink-0"
          style={{
            background: `linear-gradient(180deg, ${cue.ferruleLight} 0%, ${cue.ferruleMid} 55%, ${cue.ferruleDark} 100%)`,
          }}
        />
        {/* Chalked Leather Tip */}
        <span
          className="h-[5.5px] w-[6px] rounded-r-full shrink-0"
          style={{
            background: `linear-gradient(90deg, ${cue.tipColor} 0%, ${cue.tipHighlight} 100%)`,
          }}
        />
      </div>
    </div>
  );
}

/**
 * Luxury Cue Switcher Modal (`Changement de Queues`) — usable anytime before or during a match
 * without interrupting board physics or WebRTC voice.
 */
export function PoolCueSelectorModal({
  open,
  selectedCueId,
  onSelectCue,
  onClose,
}: PoolCueSelectorModalProps) {
  const { lang, t } = useI18n();
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="pool-cue-selector-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060C16]/70 p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[86%] flex flex-col rounded-3xl bg-gradient-to-b from-[#13253D] to-[#0B1726] border border-[#D4A43C]/65 shadow-[0_26px_64px_rgba(3,8,16,0.75)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#D4A43C]/25">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-[#D4A43C]/18 border border-[#D4A43C]/50 inline-flex items-center justify-center text-[#F3CB58] shrink-0">
              <Sparkles className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-[#FDF6E3] leading-tight truncate">
                {t.poolCueSelectorTitle}
              </h3>
              <p className="text-[11px] text-[#9EB5CF] truncate">
                {t.poolCueSelectorSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="pool-cue-selector-close"
            onClick={onClose}
            aria-label={t.closeBtn}
            className="w-8 h-8 rounded-full bg-[#192F4B] hover:bg-[#234066] border border-[#D4A43C]/35 inline-flex items-center justify-center text-[#F3E5C0] shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 5 Handcrafted 3D Cue Options */}
        <div className="p-3 sm:p-4 space-y-2 overflow-y-auto">
          {POOL_CUES.map((cue) => {
            const active = cue.id === selectedCueId;
            return (
              <button
                key={cue.id}
                type="button"
                data-testid={`pool-cue-option-${cue.id}`}
                data-selected={active ? 'true' : 'false'}
                onClick={() => onSelectCue(cue.id)}
                className={`w-full text-start rounded-2xl px-3.5 py-2.5 border transition-all cursor-pointer ${
                  active
                    ? 'bg-[#1A3454] border-[#E5B53B] ring-1 ring-[#E5B53B]/50 shadow-[0_8px_22px_rgba(229,181,59,0.18)]'
                    : 'bg-[#0E1E33]/85 hover:bg-[#162C47] border-[#2A4465]/75'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-extrabold text-[#FDF6E3] truncate">
                      {cue.names[lang]}
                    </div>
                    <div className="text-[10.5px] text-[#98B2CE] truncate">
                      {cue.subtitles[lang]}
                    </div>
                  </div>
                  <span
                    className={`w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0 border ${
                      active
                        ? 'bg-[#E5B53B] border-[#FFF3BF] text-[#111926]'
                        : 'bg-[#0A1525] border-[#334F73] text-transparent'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </span>
                </div>
                <PoolCuePreviewBar cue={cue} />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
