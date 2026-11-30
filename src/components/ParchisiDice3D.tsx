import type { DiceSkin, ParchisiBonusAmount, ParchisiDiceCount } from '../types/duoplay';
import { STYLED_DIE_ROLL_MS, StyledDie } from './StyledDie';

export const PARCHISI_DICE_ROLL_MS = STYLED_DIE_ROLL_MS;

interface ParchisiDiceTrayProps {
  dice: number[] | null;
  usedDice: boolean[];
  diceCount?: ParchisiDiceCount;
  diceSkin?: DiceSkin;
  pendingBonus: ParchisiBonusAmount | null;
  rollSeq: number;
  rolling: boolean;
  canRoll: boolean;
  isActiveTray: boolean;
  compact?: boolean;
  hideInlineLabel?: boolean;
  inlineRollLabel?: string;
  accentColor: string;
  onRoll: () => void;
  ariaLabel: string;
}

/**
 * Tactile 3D Parcheesi dice tray using the 3 selectable 3D cube skins
 * (`simple`, `girly`, `golden`) while preserving synchronized 60fps 6-face landings.
 */
export function ParchisiDice3D({
  dice,
  usedDice,
  diceCount = 2,
  diceSkin = 'simple',
  pendingBonus,
  rollSeq,
  rolling,
  canRoll,
  isActiveTray,
  compact = false,
  hideInlineLabel = false,
  inlineRollLabel,
  accentColor,
  onRoll,
  ariaLabel,
}: ParchisiDiceTrayProps) {
  const hasRealDice = dice !== null && dice.length > 0;
  const d1 = dice && dice.length > 0 ? dice[0] : 5;
  const d2 = dice && dice.length > 1 ? dice[1] : 6;
  const showSecondDie = diceCount === 2;

  const trayBg =
    diceSkin === 'girly'
      ? 'linear-gradient(180deg, #FFE4F0 0%, #F9C6DF 100%)'
      : diceSkin === 'golden'
        ? 'linear-gradient(180deg, #4B3611 0%, #2D1E07 100%)'
        : 'linear-gradient(180deg, #F4ECE0 0%, #E7DBC8 100%)';

  const trayBorder =
    canRoll
      ? `0 0 0 2.5px ${accentColor}, 0 6px 16px ${accentColor}38, inset 0 1px 0 rgba(255,255,255,0.65)`
      : isActiveTray
        ? '0 0 0 1.5px rgba(212,199,182,0.9), inset 0 1px 0 rgba(255,255,255,0.55)'
        : '0 0 0 1px rgba(212,199,182,0.55)';

  return (
    <button
      type="button"
      data-testid="parchisi-dice-btn"
      data-dice-skin={diceSkin}
      disabled={!canRoll}
      onClick={onRoll}
      aria-label={ariaLabel}
      style={{
        background: trayBg,
        boxShadow: trayBorder,
        WebkitTapHighlightColor: 'transparent',
      }}
      className={`relative min-h-[44px] sm:min-h-[46px] inline-flex items-center touch-manipulation select-none shrink-0 ${
        compact
          ? 'gap-1.5 sm:gap-2 px-2 sm:px-3 py-1 sm:py-1.5'
          : 'gap-2 sm:gap-3 px-2.5 sm:px-3.5 py-1.5'
      } rounded-2xl transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B57] ${
        canRoll
          ? 'cursor-pointer hover:brightness-105 active:scale-95'
          : isActiveTray
            ? 'cursor-default'
            : 'cursor-default opacity-70'
      }`}
    >
      {canRoll && !rolling && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1 rounded-2xl border-2 border-[#FF6B57]/70 animate-pulse"
        />
      )}

      <StyledDie
        value={d1}
        skin={diceSkin}
        hasRealDice={hasRealDice}
        rollSeq={rollSeq}
        used={Boolean(hasRealDice && usedDice[0])}
        isRolling={rolling}
        size={compact ? 'sm' : 'md'}
        variant="a"
        testId="parchisi-die-a"
      />
      {showSecondDie && (
        <StyledDie
          value={d2}
          skin={diceSkin}
          hasRealDice={hasRealDice}
          rollSeq={rollSeq}
          used={Boolean(hasRealDice && usedDice[1])}
          isRolling={rolling}
          size={compact ? 'sm' : 'md'}
          variant="b"
          testId="parchisi-die-b"
        />
      )}

      {pendingBonus !== null && (
        <span
          data-testid="parchisi-bonus-badge"
          className="inline-flex items-center justify-center px-2 py-0.5 rounded-full text-xs sm:text-sm font-black tabular-nums text-[#2B1503] bg-gradient-to-b from-[#FEF08A] via-[#FACC15] to-[#D97706] shadow-sm border border-white/70 animate-bounce whitespace-nowrap"
        >
          +{pendingBonus}
        </span>
      )}

      {canRoll && !rolling && !hideInlineLabel && inlineRollLabel && (
        <span
          className={`${
            compact ? 'hidden sm:inline-flex' : 'inline-flex'
          } items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-extrabold tracking-wide text-white bg-[#FF6B57] shadow-xs whitespace-nowrap`}
        >
          <span>{inlineRollLabel}</span>
        </span>
      )}
    </button>
  );
}
