import { useEffect, useMemo, useRef, useState } from 'react';
import { Lock, Shuffle } from 'lucide-react';
import { useI18n } from '../../i18n/LanguageContext';
import { soundFx } from '../../utils/soundFx';
import {
  KITCHEN_MAP_LIST,
  getKitchenMap,
  type KitchenMapChoice,
  type KitchenMapId,
} from './kitchenMap';
import {
  KITCHEN_PROGRESSION_EVENT,
  getBestStarsForKitchenMap,
  getKitchenProgression,
  getRequiredPreviousKitchenMap,
  getUnlockedKitchenMaps,
  isKitchenMapUnlocked,
  type KitchenProgressionState,
} from './kitchenProgression';

export interface KitchenMapSelectorProps {
  selectedChoice: KitchenMapChoice;
  onSelectChoice: (choice: KitchenMapChoice) => void;
  /** Authoritative active map ID shown to non-host clients or used as highlight context. */
  activeMapId?: KitchenMapId;
  /** True for Solo or Room Host; false for Guests (shows clean read-only badge). */
  canSelect: boolean;
  /** Light Riad theme for PreMatchSetupOverlay, dark warm slate for KitchenEndOverlay. */
  variant?: 'riad' | 'dark';
  testIdPrefix?: string;
}

function formatEarnedStars(stars: number): string {
  const clamped = Math.max(0, Math.min(3, Math.trunc(stars)));
  return `${'★'.repeat(clamped)}${'☆'.repeat(3 - clamped)}`;
}

export function KitchenMapSelector({
  selectedChoice,
  onSelectChoice,
  activeMapId = 'riad_kitchen',
  canSelect,
  variant = 'riad',
  testIdPrefix = 'kitchen-map',
}: KitchenMapSelectorProps) {
  const { lang, t } = useI18n();
  const isRiad = variant === 'riad';

  const [progression, setProgression] = useState<KitchenProgressionState>(() =>
    getKitchenProgression(),
  );
  const [lockedHint, setLockedHint] = useState<string | null>(null);
  const [shakingKey, setShakingKey] = useState<string | null>(null);
  const hintTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const sync = () => setProgression(getKitchenProgression());
    sync();
    window.addEventListener(KITCHEN_PROGRESSION_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(KITCHEN_PROGRESSION_EVENT, sync);
      window.removeEventListener('storage', sync);
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
    };
  }, []);

  const unlockedMaps = useMemo(() => getUnlockedKitchenMaps(progression), [progression]);
  const isRandomUnlocked = unlockedMaps.length >= 2;
  const activeMap = getKitchenMap(activeMapId);

  const triggerLockedFeedback = (pillKey: string, message: string) => {
    soundFx.click();
    setLockedHint(message);
    setShakingKey(pillKey);
    if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
    shakeTimerRef.current = window.setTimeout(() => setShakingKey(null), 380);
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => setLockedHint(null), 3400);
  };

  // Non-host guest read-only pill
  if (!canSelect) {
    return (
      <div
        className={`rounded-2xl border px-3 py-2.5 flex items-center justify-between gap-2 ${
          isRiad
            ? 'bg-[#FFFDF9] border-[#E7DAC6] text-[#2A1F18]'
            : 'bg-white/6 border-white/12 text-[#FFF7E8]'
        }`}
        data-testid={`${testIdPrefix}-readonly`}
      >
        <span
          className={`text-[11px] font-extrabold uppercase tracking-wider ${
            isRiad ? 'text-[#8C7055]' : 'text-[#FDE68A]/80'
          }`}
        >
          {t.kitchenMapSelectorLabel}
        </span>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-black border ${
            isRiad
              ? 'bg-[#FFF5E8] border-[#E5B53B]/55 text-[#7A3A12]'
              : 'bg-[#F59E0B]/15 border-[#F59E0B]/45 text-[#FDE68A]'
          }`}
        >
          <span>{activeMap.icon}</span>
          <span>{activeMap.name[lang]}</span>
        </span>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border p-3 space-y-2.5 ${
        isRiad
          ? 'bg-[#FFFDF9] border-[#E7DAC6] text-[#2A1F18]'
          : 'bg-white/6 border-white/12 text-[#FFF7E8]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`text-xs font-black ${
            isRiad ? 'text-[#6D3B19]' : 'text-[#FDE68A]'
          }`}
        >
          {t.kitchenMapSelectorLabel}
        </span>
        <span
          dir="ltr"
          className={`text-[10px] font-black px-2 py-0.5 rounded-full border tabular-nums ${
            isRiad
              ? 'bg-[#FFF4E3] border-[#E7DAC6] text-[#8C5B32]'
              : 'bg-white/10 border-white/15 text-[#FDE68A]'
          }`}
        >
          {unlockedMaps.length}/{KITCHEN_MAP_LIST.length}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {/* Random Unlocked Kitchen Pill */}
        <button
          type="button"
          data-testid={`${testIdPrefix}-random`}
          aria-pressed={selectedChoice === 'random' && isRandomUnlocked}
          aria-disabled={!isRandomUnlocked}
          onClick={() => {
            if (!isRandomUnlocked) {
              triggerLockedFeedback('random', t.kitchenMapRandomLockedHint);
              return;
            }
            soundFx.click();
            setLockedHint(null);
            onSelectChoice('random');
          }}
          style={
            shakingKey === 'random'
              ? { transform: 'translateX(-4px)' }
              : undefined
          }
          className={`rounded-xl border px-2.5 py-2 flex items-center justify-between gap-1.5 text-start transition-all duration-150 ${
            !isRandomUnlocked
              ? isRiad
                ? 'bg-[#F3EDE4]/80 border-[#E3D7C5] text-[#9A8570] opacity-70 cursor-not-allowed'
                : 'bg-white/4 border-white/10 text-white/45 opacity-70 cursor-not-allowed'
              : selectedChoice === 'random'
                ? isRiad
                  ? 'bg-[#143D3B] border-[#E5B53B] text-[#FFFDF9] ring-2 ring-[#E5B53B]/40 shadow-sm cursor-pointer'
                  : 'bg-[#F59E0B]/25 border-[#FBBF24] text-[#FFFBEB] ring-2 ring-[#FBBF24]/40 cursor-pointer'
                : isRiad
                  ? 'bg-white border-[#E5D8C5] text-[#2A1F18] hover:border-[#C26A2D]/60 cursor-pointer'
                  : 'bg-white/8 border-white/15 text-[#FFF7E8] hover:bg-white/14 cursor-pointer'
          }`}
        >
          <span className="flex items-center gap-1.5 min-w-0">
            <Shuffle className="w-3.5 h-3.5 shrink-0" />
            <span className="text-xs font-extrabold truncate">
              {t.kitchenMapRandom}
            </span>
          </span>
          {!isRandomUnlocked && (
            <span className="inline-flex items-center gap-0.5 text-[9px] font-black shrink-0 opacity-85">
              <Lock className="w-2.5 h-2.5" />
              <span className="hidden sm:inline">{t.kitchenMapRandomUnlockBadge}</span>
            </span>
          )}
        </button>

        {/* Sequential Kitchen Map Pills */}
        {KITCHEN_MAP_LIST.map((map) => {
          const unlocked = isKitchenMapUnlocked(map.id, progression);
          const bestStars = getBestStarsForKitchenMap(map.id, progression);
          const active = selectedChoice === map.id && unlocked;
          const prevReq = getRequiredPreviousKitchenMap(map.id);
          const isShaking = shakingKey === map.id;

          return (
            <button
              key={map.id}
              type="button"
              data-testid={`${testIdPrefix}-${map.id}`}
              data-locked={unlocked ? 'false' : 'true'}
              aria-pressed={active}
              aria-disabled={!unlocked}
              onClick={() => {
                if (!unlocked) {
                  const prevName = prevReq ? prevReq.name[lang] : KITCHEN_MAP_LIST[0].name[lang];
                  triggerLockedFeedback(
                    map.id,
                    t.kitchenMapLockedHint.replace('{map}', prevName),
                  );
                  return;
                }
                soundFx.click();
                setLockedHint(null);
                onSelectChoice(map.id);
              }}
              style={isShaking ? { transform: 'translateX(4px)' } : undefined}
              className={`rounded-xl border px-2.5 py-2 flex items-center justify-between gap-1.5 text-start transition-all duration-150 ${
                !unlocked
                  ? isRiad
                    ? 'bg-[#F3EDE4]/80 border-[#E3D7C5] text-[#9A8570] opacity-70 cursor-not-allowed'
                    : 'bg-white/4 border-white/10 text-white/45 opacity-70 cursor-not-allowed'
                  : active
                    ? isRiad
                      ? 'bg-[#143D3B] border-[#E5B53B] text-[#FFFDF9] ring-2 ring-[#E5B53B]/40 shadow-sm cursor-pointer'
                      : 'bg-[#F59E0B]/25 border-[#FBBF24] text-[#FFFBEB] ring-2 ring-[#FBBF24]/40 cursor-pointer'
                    : isRiad
                      ? 'bg-white border-[#E5D8C5] text-[#2A1F18] hover:border-[#C26A2D]/60 cursor-pointer'
                      : 'bg-white/8 border-white/15 text-[#FFF7E8] hover:bg-white/14 cursor-pointer'
              }`}
            >
              <span className="flex items-center gap-1.5 min-w-0">
                <span className={`text-sm leading-none shrink-0 ${!unlocked ? 'grayscale opacity-65' : ''}`}>
                  {map.icon}
                </span>
                <span className="text-xs font-extrabold truncate">
                  {map.name[lang]}
                </span>
              </span>
              {!unlocked ? (
                <Lock className="w-3.5 h-3.5 shrink-0 opacity-80" />
              ) : bestStars >= 1 ? (
                <span
                  dir="ltr"
                  className={`text-[10px] font-black shrink-0 tracking-tight ${
                    active ? 'text-[#FACC15]' : 'text-[#D97706]'
                  }`}
                >
                  {formatEarnedStars(bestStars)}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {lockedHint && (
        <div
          role="status"
          data-testid={`${testIdPrefix}-locked-hint`}
          className={`rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold border ${
            isRiad
              ? 'bg-[#FEF3C7] border-[#F59E0B]/45 text-[#92400E]'
              : 'bg-[#F59E0B]/15 border-[#FBBF24]/45 text-[#FDE68A]'
          }`}
        >
          {lockedHint}
        </div>
      )}
    </div>
  );
}
