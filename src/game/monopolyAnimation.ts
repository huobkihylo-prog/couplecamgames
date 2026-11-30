import type { BoardGridCoord } from './monopolyData';
import type { MonopolyMoveAnim } from './monopolyTypes';

/** Realistic calm Monopoly animation pacing constants (milliseconds). */
export const MONOPOLY_DICE_ROLL_MS = 1000; // 950ms–1100ms natural decelerating tumble
export const MONOPOLY_DICE_SETTLE_PAUSE_MS = 350; // Pause on final dice result before pawn starts
export const MONOPOLY_STEP_MS = 300; // 280ms–320ms calm tile-by-tile stepping
export const MONOPOLY_SECONDARY_PAUSE_MS = 420; // Pause on Chance/Chest/Go To Jail before secondary leg
export const MONOPOLY_TELEPORT_MS = 520; // Smooth glide directly to Jail
export const MONOPOLY_LANDING_PAUSE_MS = 300; // Natural pause on arrival before opening modal / rent reveal
export const MONOPOLY_DICE_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';

export interface MonopolyMoveTimelineStep {
  atMs: number;
  spaceIndex: number;
  isHop: boolean;
  isTeleport: boolean;
  passedGo: boolean;
  isSecondaryLeg: boolean;
}

export interface MonopolyMoveTimeline {
  moveStartMs: number;
  steps: MonopolyMoveTimelineStep[];
  /** Timestamp when secondary leg starts (Chance / Chest / Go To Jail), or null */
  secondaryLegStartMs: number | null;
  /** Timestamp when the pawn reaches its final destination tile */
  arrivalMs: number;
  /** Timestamp after the 300ms post-landing pause when modals & final cash deltas open */
  revealModalMs: number;
}

/**
 * Computes a deterministic animation timeline for dice roll + tile-by-tile stepping
 * + optional secondary card/Go-To-Jail leg + 300ms post-landing pause.
 * Shared identically by Host, Guest, and AI mode so animations never stutter or desync.
 */
export function buildMonopolyMoveTimeline(
  anim: MonopolyMoveAnim | null,
  hasDiceRoll: boolean,
): MonopolyMoveTimeline {
  const moveStartMs = hasDiceRoll ? MONOPOLY_DICE_ROLL_MS + MONOPOLY_DICE_SETTLE_PAUSE_MS : 120;

  if (!anim || (anim.steps.length === 0 && (!anim.secondarySteps || anim.secondarySteps.length === 0))) {
    const arrivalMs = hasDiceRoll ? MONOPOLY_DICE_ROLL_MS + MONOPOLY_DICE_SETTLE_PAUSE_MS : 0;
    return {
      moveStartMs,
      steps: [],
      secondaryLegStartMs: null,
      arrivalMs,
      revealModalMs: arrivalMs + (hasDiceRoll ? MONOPOLY_LANDING_PAUSE_MS : 0),
    };
  }

  const timelineSteps: MonopolyMoveTimelineStep[] = [];
  let cursorMs = moveStartMs;

  if (anim.steps.length > 0) {
    const primaryStepDuration = anim.isTeleport ? MONOPOLY_TELEPORT_MS : MONOPOLY_STEP_MS;
    anim.steps.forEach((spaceIndex, idx) => {
      const atMs = cursorMs + idx * primaryStepDuration;
      timelineSteps.push({
        atMs,
        spaceIndex,
        isHop: !anim.isTeleport,
        isTeleport: Boolean(anim.isTeleport),
        passedGo: !anim.isTeleport && spaceIndex === 0,
        isSecondaryLeg: false,
      });
    });
    cursorMs += anim.steps.length * primaryStepDuration;
  }

  let secondaryLegStartMs: number | null = null;
  const secondary = anim.secondarySteps;
  if (secondary && secondary.length > 0) {
    cursorMs += MONOPOLY_SECONDARY_PAUSE_MS;
    secondaryLegStartMs = cursorMs;
    const secondaryStepDuration = anim.secondaryIsTeleport ? MONOPOLY_TELEPORT_MS : MONOPOLY_STEP_MS;
    secondary.forEach((spaceIndex, idx) => {
      const atMs = cursorMs + idx * secondaryStepDuration;
      timelineSteps.push({
        atMs,
        spaceIndex,
        isHop: !anim.secondaryIsTeleport,
        isTeleport: Boolean(anim.secondaryIsTeleport),
        passedGo: !anim.secondaryIsTeleport && spaceIndex === 0,
        isSecondaryLeg: true,
      });
    });
    cursorMs += secondary.length * secondaryStepDuration;
  }

  const arrivalMs = cursorMs;
  const revealModalMs = arrivalMs + MONOPOLY_LANDING_PAUSE_MS;

  return {
    moveStartMs,
    steps: timelineSteps,
    secondaryLegStartMs,
    arrivalMs,
    revealModalMs,
  };
}

/**
 * Returns which physical edge of a street tile holds the color band so it ALWAYS
 * faces the interior of the Monopoly board.
 */
export function getInnerColorBandEdge(
  side: BoardGridCoord['side'],
): 'top' | 'right' | 'bottom' | 'left' | null {
  switch (side) {
    case 'bottom':
      return 'top';
    case 'left':
      return 'right';
    case 'top':
      return 'bottom';
    case 'right':
      return 'left';
    default:
      return null;
  }
}
