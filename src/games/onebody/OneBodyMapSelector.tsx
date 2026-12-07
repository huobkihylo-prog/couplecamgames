import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Check, MapPin } from 'lucide-react';
import { useI18n } from '../../i18n/LanguageContext';
import { soundFx } from '../../utils/soundFx';
import {
  ONEBODY_MAP_LIST,
  type OneBodyMapChoice,
  type OneBodyMapId,
  getOneBodyMap,
} from './oneBodyMap';
import {
  ONEBODY_PROGRESSION_EVENT,
  getCompletedOneBodyMaps,
  getRequiredPreviousMap,
  getUnlockedOneBodyMaps,
  isOneBodyMapUnlocked,
  sanitizeOneBodyMapChoice,
} from './oneBodyProgression';

export interface OneBodyMapSelectorProps {
  selectedChoice: OneBodyMapChoice;
  onSelectChoice: (choice: OneBodyMapChoice) => void;
  activeMapId?: OneBodyMapId;
  completedMaps?: readonly OneBodyMapId[];
  canSelect: boolean;
  variant?: 'riad' | 'cyber';
  testIdPrefix?: string;
}

/**
 * Dynamic Host Map Selector generated directly from `['random', ...ONEBODY_MAP_LIST]`
 * with sequential unlock progression:
 * - Unlocked maps show active glowing styling + subtle emerald ✓ badge once completed.
 * - Locked maps render dimmed with 🔒, reject selection, shake gently, and show an inline unlock hint.
 * - `'random'` unlocks once at least 2 maps are unlocked and picks strictly among unlocked maps.
 */
export const OneBodyMapSelector: React.FC<OneBodyMapSelectorProps> = ({
  selectedChoice,
  onSelectChoice,
  activeMapId = 'museum',
  completedMaps: completedMapsProp,
  canSelect,
  variant = 'cyber',
  testIdPrefix = 'onebody-map',
}) => {
  const { lang, t } = useI18n();
  const isRiad = variant === 'riad';
  const currentMap = getOneBodyMap(activeMapId);

  const [storedCompleted, setStoredCompleted] = useState<OneBodyMapId[]>(() =>
    getCompletedOneBodyMaps()
  );
  const [shakingId, setShakingId] = useState<OneBodyMapChoice | null>(null);
  const [lockHint, setLockHint] = useState<string | null>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const hintTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (completedMapsProp !== undefined) return;
    const sync = () => setStoredCompleted(getCompletedOneBodyMaps());
    sync();
    window.addEventListener(ONEBODY_PROGRESSION_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(ONEBODY_PROGRESSION_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, [completedMapsProp]);

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    };
  }, []);

  const completedMaps = completedMapsProp ?? storedCompleted;
  const unlockedMaps = getUnlockedOneBodyMaps(completedMaps);
  const canUseRandom = unlockedMaps.length >= 2;
  const effectiveSelected = sanitizeOneBodyMapChoice(selectedChoice, completedMaps);

  const triggerLockedFeedback = (optionId: OneBodyMapChoice, hintText: string) => {
    soundFx.click();
    setShakingId(null);
    window.requestAnimationFrame(() => {
      setShakingId(optionId);
    });
    setLockHint(hintText);
    if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
    shakeTimerRef.current = window.setTimeout(() => {
      setShakingId((prev) => (prev === optionId ? null : prev));
    }, 360);
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => {
      setLockHint(null);
    }, 3600);
  };

  const options: Array<{
    id: OneBodyMapChoice;
    icon: string;
    label: string;
    locked: boolean;
    completed: boolean;
    requiredPrevName?: string;
  }> = [
    {
      id: 'random',
      icon: '🎲',
      label: t.oneBodyMapRandom,
      locked: !canUseRandom,
      completed: false,
    },
    ...ONEBODY_MAP_LIST.map((mapDef) => {
      const unlocked = isOneBodyMapUnlocked(mapDef.id, completedMaps);
      const prevMap = getRequiredPreviousMap(mapDef.id);
      return {
        id: mapDef.id as OneBodyMapChoice,
        icon: mapDef.icon,
        label: mapDef.names[lang] ?? mapDef.names.en,
        locked: !unlocked,
        completed: completedMaps.includes(mapDef.id),
        requiredPrevName: prevMap ? (prevMap.names[lang] ?? prevMap.names.en) : undefined,
      };
    }),
  ];

  if (!canSelect) {
    return (
      <div
        data-testid={`${testIdPrefix}-readonly`}
        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-extrabold ${
          isRiad
            ? 'bg-[#FAF6EE] border-[#E6DAC6] text-[#143D3B]'
            : 'bg-[#081326]/90 border-cyan-400/30 text-cyan-100'
        }`}
      >
        <span className="inline-flex items-center gap-1.5 opacity-80">
          <MapPin className={`w-3.5 h-3.5 shrink-0 ${isRiad ? 'text-[#E5B53B]' : 'text-cyan-300'}`} />
          <span>{t.oneBodyMapSelectorLabel}</span>
        </span>
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span aria-hidden="true">{currentMap.icon}</span>
          <span>{currentMap.names[lang] ?? currentMap.names.en}</span>
        </span>
      </div>
    );
  }

  return (
    <div data-testid={`${testIdPrefix}-selector`} className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider ${
            isRiad ? 'text-[#143D3B]' : 'text-cyan-200/90'
          }`}
        >
          <MapPin className={`w-3.5 h-3.5 shrink-0 ${isRiad ? 'text-[#FF5E4D]' : 'text-amber-300'}`} />
          <span>{t.oneBodyMapSelectorLabel}</span>
        </span>
        <span
          dir="ltr"
          className={`text-[10.5px] font-mono font-bold tabular-nums ${
            isRiad ? 'text-[#5A6270]' : 'text-cyan-300/75'
          }`}
        >
          {unlockedMaps.length}/{ONEBODY_MAP_LIST.length}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {options.map((opt) => {
          const isSelected = !opt.locked && effectiveSelected === opt.id;
          const spanFull = opt.id === 'random' && options.length % 2 === 1;
          const isShaking = shakingId === opt.id;

          const unlockedBtnClass = isRiad
            ? isSelected
              ? 'bg-[#143D3B] border-[#143D3B] text-[#FFFDF9] ring-2 ring-[#E5B53B]/55 shadow-md cursor-pointer'
              : 'bg-white border-[#E6DAC6] text-[#143D3B] hover:border-[#143D3B]/45 cursor-pointer'
            : isSelected
              ? opt.id === 'bank'
                ? 'bg-gradient-to-r from-amber-400/25 to-yellow-500/20 border-amber-400 text-amber-100 shadow-[0_0_16px_rgba(245,181,59,0.35)] cursor-pointer'
                : opt.id === 'lab'
                  ? 'bg-gradient-to-r from-emerald-400/25 to-teal-500/20 border-emerald-400 text-emerald-100 shadow-[0_0_16px_rgba(16,185,129,0.38)] cursor-pointer'
                  : opt.id === 'penthouse'
                    ? 'bg-gradient-to-r from-rose-500/25 to-amber-400/20 border-rose-400 text-rose-100 shadow-[0_0_16px_rgba(244,63,94,0.38)] cursor-pointer'
                    : opt.id === 'riad'
                      ? 'bg-gradient-to-r from-amber-500/30 to-orange-600/25 border-amber-300 text-amber-100 shadow-[0_0_16px_rgba(217,119,6,0.4)] cursor-pointer'
                      : 'bg-cyan-500/20 border-cyan-400 text-cyan-100 shadow-[0_0_16px_rgba(34,211,238,0.32)] cursor-pointer'
              : 'bg-[#081224]/90 border-white/15 text-slate-300 hover:border-cyan-400/45 hover:text-white cursor-pointer';

          const lockedBtnClass = isRiad
            ? 'bg-[#F3EFE7]/85 border-[#E2D9CA] text-[#78716C] opacity-55 cursor-not-allowed'
            : 'bg-[#070E1C]/85 border-white/10 text-slate-400 opacity-55 cursor-not-allowed';

          return (
            <motion.button
              key={opt.id}
              type="button"
              data-testid={`${testIdPrefix}-option-${opt.id}`}
              data-locked={opt.locked ? 'true' : 'false'}
              data-completed={opt.completed ? 'true' : 'false'}
              aria-pressed={isSelected}
              aria-disabled={opt.locked}
              animate={isShaking ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }}
              transition={{ duration: 0.32, ease: 'easeInOut' }}
              onClick={() => {
                if (opt.locked) {
                  const hint =
                    opt.id === 'random'
                      ? t.oneBodyMapRandomLockedHint
                      : t.oneBodyMapLockedHint.replace('{map}', opt.requiredPrevName ?? '');
                  triggerLockedFeedback(opt.id, hint);
                  return;
                }
                setLockHint(null);
                soundFx.click();
                onSelectChoice(opt.id);
              }}
              className={`${spanFull ? 'col-span-2 ' : ''}relative w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border-2 text-[11px] sm:text-xs font-extrabold transition-colors whitespace-nowrap ${
                opt.locked ? lockedBtnClass : unlockedBtnClass
              }`}
            >
              <span aria-hidden="true" className="text-sm leading-none shrink-0">
                {opt.locked ? '🔒' : opt.icon}
              </span>
              <span className="truncate">{opt.label}</span>
              {opt.id === 'random' && opt.locked && (
                <span
                  className={`text-[10px] font-bold opacity-85 ${
                    isRiad ? 'text-[#5A6270]' : 'text-slate-300'
                  }`}
                >
                  · {t.oneBodyMapRandomUnlockBadge}
                </span>
              )}
              {!opt.locked && opt.completed && (
                <span
                  data-testid={`${testIdPrefix}-completed-${opt.id}`}
                  aria-hidden="true"
                  className={`inline-flex items-center justify-center w-4 h-4 rounded-full shrink-0 ${
                    isRiad
                      ? isSelected
                        ? 'bg-emerald-400/25 text-emerald-300'
                        : 'bg-emerald-100 text-emerald-700'
                      : 'bg-emerald-400/25 text-emerald-300'
                  }`}
                >
                  <Check className="w-2.5 h-2.5 stroke-[3.2]" />
                </span>
              )}
            </motion.button>
          );
        })}
      </div>

      {lockHint && (
        <p
          role="status"
          data-testid={`${testIdPrefix}-lock-hint`}
          className={`text-center text-[11px] font-extrabold leading-snug px-2.5 py-1.5 rounded-xl border ${
            isRiad
              ? 'bg-[#FFF5E8] border-[#E5B53B]/55 text-[#7C2D12]'
              : 'bg-amber-950/65 border-amber-400/45 text-amber-200'
          }`}
        >
          {lockHint}
        </p>
      )}
    </div>
  );
};
