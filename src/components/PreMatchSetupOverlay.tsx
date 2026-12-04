import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Crown, Dices, Sparkles } from 'lucide-react';
import type { DiceSkin } from '../types/duoplay';
import type { PoolTableSkin } from '../game/poolTypes';
import { MIRAGE_MASKS, type MirageMaskId } from '../game/mirageTypes';
import { useI18n } from '../i18n/LanguageContext';
import { getLocalizedMirageMaskLabel } from '../i18n/i18n';
import { soundFx } from '../utils/soundFx';
import { saveGearPrefs } from '../utils/gearPrefs';
import { StyledDie } from './StyledDie';
import { POOL_SKIN_THEMES } from './pool/PoolArtwork';
import { MirageCharacterAvatar } from './mirage/MirageCharacters';
import {
  MIRAGE_CHARACTER_THEMES,
  resolveMirageCharacterId,
} from './mirage/mirageCharacterUtils';

type PreMatchSetupOverlayProps =
  | {
      open: boolean;
      mode: 'dice';
      selectedDiceSkin: DiceSkin;
      onSelectDiceSkin: (skin: DiceSkin) => void;
      isHostOrAi: boolean;
      onConfirm: () => void;
    }
  | {
      open: boolean;
      mode: 'cue';
      selectedCueSkin: PoolTableSkin;
      onSelectCueSkin: (skin: PoolTableSkin) => void;
      isHostOrAi: boolean;
      onConfirm: () => void;
    }
  | {
      open: boolean;
      mode: 'mask';
      selectedMask: MirageMaskId;
      onSelectMask: (mask: MirageMaskId) => void;
      isHostOrAi: boolean;
      onConfirm: () => void;
    };

function PoolCueArtwork({ skin }: { skin: PoolTableSkin }) {
  const theme = POOL_SKIN_THEMES[skin];
  const uid = `cue-preview-${skin}`;
  return (
    <svg
      viewBox="0 0 260 28"
      className="w-full h-7"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-butt`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={theme.cueButt} />
          <stop offset="55%" stopColor={theme.cueButtAccent} />
          <stop offset="100%" stopColor={theme.cueButt} />
        </linearGradient>
        <linearGradient id={`${uid}-shaft`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFF9EC" />
          <stop offset="52%" stopColor={theme.cueShaft} />
          <stop offset="100%" stopColor="#C4AC83" />
        </linearGradient>
      </defs>

      {/* Soft underside shadow */}
      <ellipse cx="130" cy="21" rx="116" ry="3.2" fill="#143D3B" fillOpacity="0.12" />

      {/* Rubber bumper */}
      <rect x="8" y="9.5" width="5" height="9" rx="2" fill="#181A1F" />
      {/* Butt sleeve */}
      <path d="M12 8.2 L64 9.0 L64 19.0 L12 19.8 Z" fill={`url(#${uid}-butt)`} />
      {/* Butt ring */}
      <rect x="64" y="9.0" width="4" height="10" fill={theme.cueRing} />
      {/* Irish Linen / Leather Wrap */}
      <path d="M68 9.0 L120 9.8 L120 18.2 L68 19.0 Z" fill={theme.cueWrap} />
      {/* Forearm points + inlays */}
      <path d="M120 9.8 L162 10.6 L162 17.4 L120 18.2 Z" fill={`url(#${uid}-butt)`} />
      <polygon points="130,14 148,11.6 155,14 148,16.4" fill={theme.cueVeneer} fillOpacity="0.92" />
      {/* Joint Collar */}
      <rect x="162" y="10.5" width="7" height="7" fill={theme.cueRing} />
      {/* Tapered Maple Shaft */}
      <path d="M169 10.7 L238 11.7 L238 16.3 L169 17.3 Z" fill={`url(#${uid}-shaft)`} />
      {/* Ivory Ferrule */}
      <rect x="238" y="11.7" width="8" height="4.6" rx="0.6" fill="#FBF9F4" stroke="#DCD5C6" strokeWidth="0.6" />
      {/* Blue Chalked Leather Tip */}
      <path d="M246 11.8 L251 12.1 C252.6 12.6 252.6 15.4 251 15.9 L246 16.2 Z" fill="#2563EB" />
      {/* Specular Highlight */}
      <line x1="16" y1="10.5" x2="236" y2="12.5" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

export function PreMatchSetupOverlay(props: PreMatchSetupOverlayProps) {
  const { lang, t } = useI18n();
  const isDice = props.mode === 'dice';
  const isMask = props.mode === 'mask';
  const [smugMaskId, setSmugMaskId] = useState<MirageMaskId | null>(null);
  const smugTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (smugTimerRef.current !== null) {
        window.clearTimeout(smugTimerRef.current);
      }
    };
  }, []);

  const diceOptions: readonly {
    id: DiceSkin;
    label: string;
    face: number;
    accent: string;
  }[] = [
    { id: 'simple', label: t.diceSkinSimple, face: 5, accent: 'from-[#FFFFFF] to-[#F6EFE3]' },
    { id: 'girly', label: t.diceSkinGirly, face: 6, accent: 'from-[#FFF4F9] to-[#FCE4F0]' },
    { id: 'golden', label: t.diceSkinGolden, face: 6, accent: 'from-[#FFFBE8] to-[#FCEBB6]' },
  ];

  const cueOptions: readonly {
    id: PoolTableSkin;
    label: string;
    sub: string;
    feltSwatch: string;
  }[] = [
    { id: 'classic', label: t.cueClassicLabel, sub: t.cueClassicSub, feltSwatch: '#1F6E82' },
    { id: 'girly', label: t.cueGirlyLabel, sub: t.cueGirlySub, feltSwatch: '#6E2C42' },
    { id: 'golden', label: t.cueGoldenLabel, sub: t.cueGoldenSub, feltSwatch: '#1E6B47' },
  ];

  const titleText = isDice ? t.chooseYourDice : isMask ? t.chooseYourMask : t.chooseYourCue;

  const ctaLabel =
    isDice || isMask
      ? props.isHostOrAi
        ? t.startMatchBtn
        : t.readyBtn
      : props.isHostOrAi
        ? t.playBreakBtn
        : t.readyBtn;

  return (
    <AnimatePresence>
      {props.open && (
        <motion.div
          key={`prematch-overlay-${props.mode}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          data-testid={`prematch-setup-overlay-${props.mode}`}
          role="dialog"
          aria-modal="true"
          aria-label={titleText}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#143D3B]/38 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="w-full max-w-[440px] rounded-[26px] border border-[#E6D9C3] bg-[#FFFDF9]/96 backdrop-blur-xl shadow-[0_24px_56px_rgba(20,61,59,0.32)] p-4 sm:p-5 space-y-4 text-[#1F242D]"
          >
            {/* Title Header */}
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#143D3B] to-[#1D5451] text-[#E5B53B] flex items-center justify-center shadow-xs shrink-0">
                {isDice ? (
                  <Dices className="w-5 h-5" />
                ) : isMask ? (
                  <Crown className="w-5 h-5" />
                ) : (
                  <Sparkles className="w-5 h-5" />
                )}
              </span>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-black tracking-tight text-[#143D3B]">
                  {titleText}
                </h2>
                <p className="text-[11px] font-semibold text-[#6B7280] leading-snug">
                  {t.diceGearSavedHint}
                </p>
              </div>
            </div>

            {/* Interactive Gear Options */}
            {props.mode === 'dice' ? (
              <div className="grid grid-cols-3 gap-2.5">
                {diceOptions.map((opt) => {
                  const active = props.selectedDiceSkin === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`prematch-dice-${opt.id}`}
                      aria-pressed={active}
                      onClick={() => {
                        soundFx.click();
                        saveGearPrefs({ diceSkin: opt.id });
                        props.onSelectDiceSkin(opt.id);
                      }}
                      className={`relative rounded-2xl border-2 px-2 py-3 flex flex-col items-center justify-center gap-2 bg-gradient-to-b ${opt.accent} transition-all cursor-pointer ${
                        active
                          ? 'border-[#143D3B] ring-2 ring-[#E5B53B]/55 -translate-y-0.5 shadow-md'
                          : 'border-[#E6DAC6] hover:border-[#143D3B]/45'
                      }`}
                    >
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute top-1.5 right-1.5 w-4.5 h-4.5 rounded-full bg-[#143D3B] text-[#E5B53B] flex items-center justify-center shadow-2xs"
                        >
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      )}
                      <StyledDie value={opt.face} skin={opt.id} size="md" />
                      <span className="text-xs font-extrabold text-[#1F242D] leading-none">
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : props.mode === 'mask' ? (
              <div className="grid grid-cols-2 gap-3">
                {MIRAGE_MASKS.map((maskId) => {
                  const active = props.selectedMask === maskId;
                  const charId = resolveMirageCharacterId(maskId);
                  const theme = MIRAGE_CHARACTER_THEMES[charId];
                  const meta = getLocalizedMirageMaskLabel(maskId, lang);
                  const isSmug = smugMaskId === maskId;

                  return (
                    <motion.button
                      key={maskId}
                      type="button"
                      data-testid={`prematch-mask-${maskId}`}
                      aria-pressed={active}
                      animate={{ scale: active ? 1.03 : 1 }}
                      whileTap={{ scale: 0.96 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                      onClick={() => {
                        soundFx.click();
                        saveGearPrefs({ mirageMask: maskId });
                        props.onSelectMask(maskId);
                        setSmugMaskId(maskId);
                        if (smugTimerRef.current !== null) {
                          window.clearTimeout(smugTimerRef.current);
                        }
                        smugTimerRef.current = window.setTimeout(() => {
                          setSmugMaskId((prev) => (prev === maskId ? null : prev));
                        }, 1150);
                      }}
                      style={{
                        backgroundImage: active ? theme.cardBgDark : theme.cardBgLight,
                        borderColor: active ? theme.cardBorder : `${theme.primary}40`,
                        boxShadow: active ? `0 12px 26px ${theme.glowRgba}` : undefined,
                      }}
                      className={`relative rounded-[22px] border-2 px-2.5 pt-3.5 pb-2.5 flex flex-col items-center justify-center gap-1.5 transition-shadow cursor-pointer ${
                        active ? 'text-white' : 'text-[#143D3B] hover:brightness-[0.99]'
                      }`}
                    >
                      {active && (
                        <span
                          aria-hidden="true"
                          style={{ backgroundColor: theme.secondary }}
                          className="absolute top-2 end-2 w-5.5 h-5.5 rounded-full text-[#0B1726] flex items-center justify-center shadow-sm border border-white/60"
                        >
                          <Check className="w-3.5 h-3.5 stroke-[3.2]" />
                        </span>
                      )}

                      <MirageCharacterAvatar
                        character={charId}
                        size="picker"
                        mood={isSmug ? 'smug' : active ? 'thinking' : 'idle'}
                        isActiveTurn={active}
                      />

                      <span
                        className={`text-xs sm:text-[13px] font-black leading-tight text-center ${
                          active ? 'text-white' : 'text-[#171A26]'
                        }`}
                      >
                        {meta.name}
                      </span>
                      <span
                        style={{
                          color: active ? theme.rimLight : theme.badgeText,
                        }}
                        className="text-[10.5px] font-extrabold leading-tight text-center"
                      >
                        {meta.sub}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2.5">
                {cueOptions.map((opt) => {
                  const active = props.selectedCueSkin === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`prematch-cue-${opt.id}`}
                      aria-pressed={active}
                      onClick={() => {
                        soundFx.click();
                        saveGearPrefs({ poolCueSkin: opt.id });
                        props.onSelectCueSkin(opt.id);
                      }}
                      className={`w-full relative rounded-2xl border-2 px-3 py-2.5 flex flex-col gap-1.5 text-start transition-all cursor-pointer ${
                        active
                          ? 'bg-[#FFFDF5] border-[#143D3B] ring-2 ring-[#E5B53B]/55 shadow-md'
                          : 'bg-white border-[#E6DAC6] hover:border-[#143D3B]/45'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                            style={{ backgroundColor: opt.feltSwatch }}
                            aria-hidden="true"
                          />
                          <span className="text-xs sm:text-sm font-extrabold text-[#143D3B] truncate">
                            {opt.label}
                          </span>
                          <span className="text-[10.5px] font-semibold text-[#6B7280] truncate">
                            {opt.sub}
                          </span>
                        </div>

                        {active && (
                          <span
                            aria-hidden="true"
                            className="w-5 h-5 rounded-full bg-[#143D3B] text-[#E5B53B] flex items-center justify-center shrink-0"
                          >
                            <Check className="w-3 h-3 stroke-[3]" />
                          </span>
                        )}
                      </div>

                      <PoolCueArtwork skin={opt.id} />
                    </button>
                  );
                })}
              </div>
            )}

            {!props.isHostOrAi && (
              <p className="text-[11px] font-semibold text-center text-[#6B7280]">
                {t.preMatchGuestHint}
              </p>
            )}

            {/* Primary Coral Launch / Ready CTA */}
            <button
              type="button"
              data-testid={`prematch-confirm-${props.mode}`}
              onClick={() => {
                soundFx.click();
                props.onConfirm();
              }}
              className="btn-shine tactile-btn-coral w-full min-h-[48px] rounded-2xl text-sm sm:text-base font-black tracking-tight flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{ctaLabel}</span>
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
