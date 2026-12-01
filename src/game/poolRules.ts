import type { RoomSeatIndex } from '../types/duoplay';
import {
  POOL_BALL_RADIUS,
  POOL_FOOT_SPOT_Y,
  POOL_HEAD_STRING_X,
  POOL_POCKETS,
  createLegalRackBalls,
  findSafeCueBallPlacement,
  type PoolShotTelemetry,
} from './poolPhysics';
import type {
  PoolBallGroup,
  PoolBallSnapshot,
  PoolFoulReason,
  PoolLaunchOptions,
  PoolShotEvent,
  PoolState,
  PoolWinReason,
} from './poolTypes';

export function getPoolBallGroup(ballId: number): PoolBallGroup | 'eight' | 'cue' {
  if (ballId === 0) return 'cue';
  if (ballId === 8) return 'eight';
  if (ballId >= 1 && ballId <= 7) return 'solids';
  return 'stripes';
}

export function getGroupBallIds(group: PoolBallGroup): number[] {
  return group === 'solids' ? [1, 2, 3, 4, 5, 6, 7] : [9, 10, 11, 12, 13, 14, 15];
}

export function getRemainingGroupBallIds(
  balls: readonly PoolBallSnapshot[],
  group: PoolBallGroup,
): number[] {
  const ids = getGroupBallIds(group);
  return ids.filter((id) => {
    const ball = balls.find((b) => b.id === id);
    return ball ? !ball.pocketed : false;
  });
}

export function getOpponentSeat(state: PoolState, seat: RoomSeatIndex): RoomSeatIndex {
  return state.playerSeats[0] === seat ? state.playerSeats[1] : state.playerSeats[0];
}

export function createInitialPoolState(
  participants: [
    { seat: RoomSeatIndex; name: string; isAi?: boolean },
    { seat: RoomSeatIndex; name: string; isAi?: boolean },
  ],
  options: PoolLaunchOptions,
  nowMs = Date.now(),
): PoolState {
  const p0 = participants[0];
  const p1 = participants[1];
  const seatA = p0.seat;
  const seatB = p1.seat;

  return {
    matchId: `pool_${nowMs}_${Math.floor((nowMs % 9973) + 100)}`,
    stateVersion: 1,
    phase: 'AIMING',
    guideEnabled: options.guideEnabled,
    tableSkin: options.tableSkin,
    playerSeats: [seatA, seatB],
    playerNames: [p0.name, p1.name],
    playerIsAi: [Boolean(p0.isAi), Boolean(p1.isAi)],
    turnSeat: seatA,
    groups: {
      [String(seatA)]: null,
      [String(seatB)]: null,
    },
    isBreakShot: true,
    ballInHand: false,
    ballInHandBehindHeadString: false,
    balls: createLegalRackBalls(),
    pocketedOrder: [],
    aim: {
      seat: seatA,
      angle: 0,
      power: 0,
      updatedAt: nowMs,
    },
    lastShot: null,
    lastEvent: {
      seq: 1,
      kind: 'match_start',
      actorSeat: seatA,
    },
    winnerSeat: null,
    winReason: null,
    shotCount: 0,
    updatedAt: nowMs,
  };
}

/**
 * Evaluates official 8-Ball Pool rules after all balls come to rest from a shot:
 * - Legal break check (pocketed ball or rail contact without scratch).
 * - Open table assignment on first legally pocketed Solid (1-7) or Stripe (9-15).
 * - Fouls: scratch, no ball hit, wrong-group/early-8 first hit, or no rail/pocket after contact -> Ball-in-Hand.
 * - 8-Ball win (all 7 cleared + legal 8-ball pocket) or instant loss (early 8-ball or scratch on 8-ball).
 */
export function evaluatePoolShotOutcome(
  prevState: PoolState,
  telemetry: PoolShotTelemetry,
  restingBalls: PoolBallSnapshot[],
  nowMs = Date.now(),
): PoolState {
  const shooter = prevState.turnSeat;
  const opponent = getOpponentSeat(prevState, shooter);
  const shooterKey = String(shooter);
  const opponentKey = String(opponent);

  const shooterGroup: PoolBallGroup | null = prevState.groups[shooterKey] ?? null;
  const opponentGroup: PoolBallGroup | null = prevState.groups[opponentKey] ?? null;
  const isOpenTable = shooterGroup === null && opponentGroup === null;

  // Determine whether shooter had already cleared their 7 balls BEFORE this shot
  const remainingBefore =
    shooterGroup !== null ? getRemainingGroupBallIds(prevState.balls, shooterGroup) : [];
  const playingForEight = shooterGroup !== null && remainingBefore.length === 0;

  const pocketedCue = telemetry.pocketedBallIds.includes(0);
  const pocketedEight = telemetry.pocketedBallIds.includes(8);
  const pocketedSolids = telemetry.pocketedBallIds.filter((id) => id >= 1 && id <= 7);
  const pocketedStripes = telemetry.pocketedBallIds.filter((id) => id >= 9 && id <= 15);
  const pocketedAnyObject = pocketedSolids.length > 0 || pocketedStripes.length > 0 || pocketedEight;

  // Update ordered pocketed object balls list (for right brushed-gold return channel)
  const nextPocketedOrder = [...prevState.pocketedOrder];
  for (const id of telemetry.pocketedBallIds) {
    if (id !== 0 && !nextPocketedOrder.includes(id)) {
      nextPocketedOrder.push(id);
    }
  }

  // Deep copy resting balls and restore cue ball cleanly if scratched
  const nextBalls = restingBalls.map((b) => ({ ...b }));
  if (pocketedCue) {
    const safePos = findSafeCueBallPlacement(
      nextBalls,
      POOL_HEAD_STRING_X - 18,
      POOL_FOOT_SPOT_Y,
      false,
    );
    const cue = nextBalls.find((b) => b.id === 0);
    if (cue) {
      cue.pocketed = false;
      cue.x = safePos.x;
      cue.y = safePos.y;
    }
  }

  const nextEventSeq = (prevState.lastEvent?.seq ?? 0) + 1;

  // --- 1. Check Foul Conditions ---
  let foulReason: PoolFoulReason | null = null;
  if (pocketedCue) {
    foulReason = 'scratch';
  } else if (telemetry.firstHitBallId === null) {
    foulReason = 'no_hit';
  } else {
    const firstGroup = getPoolBallGroup(telemetry.firstHitBallId);
    if (prevState.isBreakShot) {
      // Legal break: pocket an object ball OR drive at least 1 object ball to a cushion
      const legalBreak = pocketedAnyObject || telemetry.cushionTouchedBallIds.length >= 1;
      if (!legalBreak) {
        foulReason = 'illegal_break';
      }
    } else if (isOpenTable) {
      // On an open table, hitting the 8-ball first is a foul
      if (firstGroup === 'eight') {
        foulReason = 'wrong_ball';
      }
    } else if (playingForEight) {
      if (firstGroup !== 'eight') {
        foulReason = 'wrong_ball';
      }
    } else if (firstGroup !== shooterGroup) {
      foulReason = 'wrong_ball';
    }

    // Standard no-rail foul: if no ball was pocketed and nothing touched a cushion after contact
    if (!foulReason && !pocketedAnyObject && !telemetry.cushionContactAfterFirstHit) {
      foulReason = 'no_rail';
    }
  }

  // --- 2. Check 8-Ball Win / Loss Conditions ---
  if (pocketedEight) {
    let winnerSeat: RoomSeatIndex;
    let winReason: PoolWinReason;
    let eventKind: 'eight_win' | 'eight_loss';

    if (prevState.isBreakShot) {
      // Break-shot 8-ball without scratch = exciting win; with scratch = loss
      if (pocketedCue) {
        winnerSeat = opponent;
        winReason = 'opponent_scratch_on_eight';
        eventKind = 'eight_loss';
      } else {
        winnerSeat = shooter;
        winReason = 'eight_pocketed';
        eventKind = 'eight_win';
      }
    } else if (!playingForEight) {
      // Prematurely pocketed the 8-ball before clearing group -> instant loss!
      winnerSeat = opponent;
      winReason = 'opponent_early_eight';
      eventKind = 'eight_loss';
    } else if (foulReason !== null) {
      // Scratched or fouled while pocketing the 8-ball -> instant loss!
      winnerSeat = opponent;
      winReason = pocketedCue ? 'opponent_scratch_on_eight' : 'opponent_early_eight';
      eventKind = 'eight_loss';
    } else {
      // Legal 8-ball pocket after clearing group -> Victory!
      winnerSeat = shooter;
      winReason = 'eight_pocketed';
      eventKind = 'eight_win';
    }

    return {
      ...prevState,
      stateVersion: prevState.stateVersion + 1,
      phase: 'GAME_OVER',
      isBreakShot: false,
      ballInHand: false,
      ballInHandBehindHeadString: false,
      balls: nextBalls,
      pocketedOrder: nextPocketedOrder,
      aim: null,
      lastEvent: {
        seq: nextEventSeq,
        kind: eventKind,
        actorSeat: winnerSeat,
      },
      winnerSeat,
      winReason,
      shotCount: prevState.shotCount + 1,
      updatedAt: nowMs,
    };
  }

  // --- 3. Handle Foul -> Opponent gets Ball-in-Hand ---
  if (foulReason !== null) {
    return {
      ...prevState,
      stateVersion: prevState.stateVersion + 1,
      phase: 'BALL_IN_HAND',
      turnSeat: opponent,
      isBreakShot: false,
      ballInHand: true,
      ballInHandBehindHeadString: false,
      balls: nextBalls,
      pocketedOrder: nextPocketedOrder,
      aim: {
        seat: opponent,
        angle: 0,
        power: 0,
        updatedAt: nowMs,
      },
      lastEvent: {
        seq: nextEventSeq,
        kind: foulReason === 'scratch' ? 'scratch' : 'foul',
        actorSeat: shooter,
        foulReason,
      },
      shotCount: prevState.shotCount + 1,
      updatedAt: nowMs,
    };
  }

  // --- 4. Legal Shot: Group Assignment & Turn Continuation ---
  const nextGroups: Record<string, PoolBallGroup | null> = { ...prevState.groups };
  let newlyAssignedGroup: PoolBallGroup | undefined;
  let keepTurn = false;

  if (prevState.isBreakShot) {
    // Official rule: table stays OPEN after break; shooter keeps turn if any object ball pocketed
    keepTurn = pocketedSolids.length > 0 || pocketedStripes.length > 0;
  } else if (isOpenTable) {
    // First legally pocketed group on a non-break shot assigns groups cleanly
    if (pocketedSolids.length > 0 && pocketedStripes.length === 0) {
      newlyAssignedGroup = 'solids';
    } else if (pocketedStripes.length > 0 && pocketedSolids.length === 0) {
      newlyAssignedGroup = 'stripes';
    } else if (pocketedSolids.length > 0 && pocketedStripes.length > 0) {
      // If both groups dropped simultaneously, assign whichever group was struck first
      const firstHitGroup =
        telemetry.firstHitBallId !== null ? getPoolBallGroup(telemetry.firstHitBallId) : 'solids';
      newlyAssignedGroup = firstHitGroup === 'stripes' ? 'stripes' : 'solids';
    }

    if (newlyAssignedGroup) {
      nextGroups[shooterKey] = newlyAssignedGroup;
      nextGroups[opponentKey] = newlyAssignedGroup === 'solids' ? 'stripes' : 'solids';
      keepTurn = true;
    }
  } else if (shooterGroup === 'solids') {
    keepTurn = pocketedSolids.length > 0;
  } else if (shooterGroup === 'stripes') {
    keepTurn = pocketedStripes.length > 0;
  }

  const nextTurnSeat = keepTurn ? shooter : opponent;

  return {
    ...prevState,
    stateVersion: prevState.stateVersion + 1,
    phase: 'AIMING',
    turnSeat: nextTurnSeat,
    groups: nextGroups,
    isBreakShot: false,
    ballInHand: false,
    ballInHandBehindHeadString: false,
    balls: nextBalls,
    pocketedOrder: nextPocketedOrder,
    aim: {
      seat: nextTurnSeat,
      angle: 0,
      power: 0,
      updatedAt: nowMs,
    },
    lastEvent: newlyAssignedGroup
      ? {
          seq: nextEventSeq,
          kind: 'assigned',
          actorSeat: shooter,
          group: newlyAssignedGroup,
        }
      : {
          seq: nextEventSeq,
          kind: 'turn',
          actorSeat: nextTurnSeat,
        },
    shotCount: prevState.shotCount + 1,
    updatedAt: nowMs,
  };
}

/**
 * Checks whether the straight path from `(x1, y1)` to `(x2, y2)` is obstructed
 * by any active ball other than those in `ignoreIds`.
 */
function isPathClear(
  balls: readonly PoolBallSnapshot[],
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  ignoreIds: number[],
): boolean {
  const segX = x2 - x1;
  const segY = y2 - y1;
  const segLenSq = segX * segX + segY * segY;
  if (segLenSq < 1) return true;

  const blockDist = POOL_BALL_RADIUS * 2.04;
  const blockDistSq = blockDist * blockDist;

  for (let i = 0; i < balls.length; i += 1) {
    const b = balls[i];
    if (b.pocketed || ignoreIds.includes(b.id)) continue;
    const t = Math.max(0, Math.min(1, ((b.x - x1) * segX + (b.y - y1) * segY) / segLenSq));
    const px = x1 + segX * t;
    const py = y1 + segY * t;
    const dx = b.x - px;
    const dy = b.y - py;
    if (dx * dx + dy * dy < blockDistSq) {
      return false;
    }
  }
  return true;
}

/**
 * Smart Solo AI Bot shot planner:
 * - Evaluates all legal target balls against all 6 pockets.
 * - Checks clear cue->ghost-ball and target->pocket lines and cut angles.
 * - Chooses smart Ball-in-Hand placement when granted Ball-in-Hand.
 * - Fires a full-power slightly off-center break on break shots.
 */
export function computeAiPoolShot(
  state: PoolState,
  nowMs = Date.now(),
): PoolShotEvent {
  const aiSeat = state.turnSeat;
  const aiGroup = state.groups[String(aiSeat)] ?? null;
  const cueBall = state.balls.find((b) => b.id === 0);

  let cueX = cueBall?.x ?? POOL_HEAD_STRING_X - 18;
  let cueY = cueBall?.y ?? POOL_FOOT_SPOT_Y;

  // Determine legal target ball IDs for the AI
  let legalTargets: PoolBallSnapshot[] = [];
  if (state.isBreakShot) {
    legalTargets = state.balls.filter((b) => b.id !== 0 && !b.pocketed);
  } else if (aiGroup === null) {
    legalTargets = state.balls.filter((b) => b.id !== 0 && b.id !== 8 && !b.pocketed);
  } else {
    const remIds = getRemainingGroupBallIds(state.balls, aiGroup);
    if (remIds.length > 0) {
      legalTargets = state.balls.filter((b) => remIds.includes(b.id) && !b.pocketed);
    } else {
      legalTargets = state.balls.filter((b) => b.id === 8 && !b.pocketed);
    }
  }

  // Break shot: strong, lively controlled break into apex ball
  if (state.isBreakShot) {
    const apex = state.balls.find((b) => b.id === 1 && !b.pocketed) ?? legalTargets[0];
    const baseAngle = apex ? Math.atan2(apex.y - cueY, apex.x - cueX) : 0;
    const microJitter = ((nowMs % 17) - 8) * 0.0022;
    return {
      shotId: state.shotCount + 1,
      shooterSeat: aiSeat,
      angle: baseAngle + microJitter,
      power: 0.94,
      spinX: 0,
      spinY: 0.12,
      cueX,
      cueY,
      timestamp: nowMs,
    };
  }

  // If Ball-in-Hand, look for an ideal straight-in placement behind the easiest legal ball
  if (state.ballInHand && legalTargets.length > 0) {
    let bestPlacement: { x: number; y: number; score: number } | null = null;
    for (const target of legalTargets) {
      for (const pocket of POOL_POCKETS) {
        if (!isPathClear(state.balls, target.x, target.y, pocket.x, pocket.y, [0, target.id])) {
          continue;
        }
        const toPocketX = pocket.x - target.x;
        const toPocketY = pocket.y - target.y;
        const distP = Math.hypot(toPocketX, toPocketY) || 1;
        const ux = toPocketX / distP;
        const uy = toPocketY / distP;

        const idealX = target.x - ux * 115;
        const idealY = target.y - uy * 115;
        const safe = findSafeCueBallPlacement(
          state.balls,
          idealX,
          idealY,
          state.ballInHandBehindHeadString,
        );
        const ghostX = target.x - ux * (POOL_BALL_RADIUS * 2);
        const ghostY = target.y - uy * (POOL_BALL_RADIUS * 2);
        if (!isPathClear(state.balls, safe.x, safe.y, ghostX, ghostY, [0, target.id])) {
          continue;
        }
        const shotX = ghostX - safe.x;
        const shotY = ghostY - safe.y;
        const shotDist = Math.hypot(shotX, shotY) || 1;
        const align = (shotX * ux + shotY * uy) / shotDist;
        const score = align * 120 - distP * 0.08 - shotDist * 0.06;
        if (!bestPlacement || score > bestPlacement.score) {
          bestPlacement = { x: safe.x, y: safe.y, score };
        }
      }
    }
    if (bestPlacement) {
      cueX = bestPlacement.x;
      cueY = bestPlacement.y;
    } else {
      const safeFallback = findSafeCueBallPlacement(
        state.balls,
        POOL_HEAD_STRING_X - 18,
        POOL_FOOT_SPOT_Y,
        state.ballInHandBehindHeadString,
      );
      cueX = safeFallback.x;
      cueY = safeFallback.y;
    }
  }

  // Evaluate all (target ball, pocket) candidate shots
  let bestCandidate: { angle: number; power: number; score: number } | null = null;

  for (const target of legalTargets) {
    for (const pocket of POOL_POCKETS) {
      const toPocketX = pocket.x - target.x;
      const toPocketY = pocket.y - target.y;
      const distTargetToPocket = Math.hypot(toPocketX, toPocketY);
      if (distTargetToPocket < 1) continue;

      const ux = toPocketX / distTargetToPocket;
      const uy = toPocketY / distTargetToPocket;

      const ghostX = target.x - ux * (POOL_BALL_RADIUS * 2);
      const ghostY = target.y - uy * (POOL_BALL_RADIUS * 2);

      const cueToGhostX = ghostX - cueX;
      const cueToGhostY = ghostY - cueY;
      const distCueToGhost = Math.hypot(cueToGhostX, cueToGhostY);
      if (distCueToGhost < 1) continue;

      const cx = cueToGhostX / distCueToGhost;
      const cy = cueToGhostY / distCueToGhost;

      // Cut angle cosine (1.0 = dead straight, <= 0 = impossible back-cut)
      const cutCos = cx * ux + cy * uy;
      if (cutCos < 0.25) continue;

      const clearCue = isPathClear(state.balls, cueX, cueY, ghostX, ghostY, [0, target.id]);
      const clearTarget = isPathClear(
        state.balls,
        target.x,
        target.y,
        pocket.x,
        pocket.y,
        [0, target.id],
      );
      if (!clearCue || !clearTarget) continue;

      const score =
        cutCos * 160 -
        distTargetToPocket * 0.09 -
        distCueToGhost * 0.06 +
        (pocket.isCorner ? 12 : 4);

      if (!bestCandidate || score > bestCandidate.score) {
        const rawPower =
          0.34 + (distCueToGhost + distTargetToPocket) / 1450 + (1 - cutCos) * 0.22;
        const clampedPower = Math.max(0.32, Math.min(0.84, rawPower));
        bestCandidate = {
          angle: Math.atan2(cy, cx),
          power: clampedPower,
          score,
        };
      }
    }
  }

  if (bestCandidate) {
    // Tiny realistic human-like dispersion (~0.5 deg) so AI feels competitive yet beatable
    const dispersion = (((nowMs % 19) - 9) / 9) * 0.0085;
    return {
      shotId: state.shotCount + 1,
      shooterSeat: aiSeat,
      angle: bestCandidate.angle + dispersion,
      power: bestCandidate.power,
      spinX: 0,
      spinY: 0.08,
      cueX,
      cueY,
      timestamp: nowMs,
    };
  }

  // Fallback: hit closest unobstructed legal ball cleanly (never scratches intentionally)
  const fallbackTarget =
    legalTargets.find((t) => isPathClear(state.balls, cueX, cueY, t.x, t.y, [0, t.id])) ??
    legalTargets[0];

  const fallbackAngle = fallbackTarget
    ? Math.atan2(fallbackTarget.y - cueY, fallbackTarget.x - cueX)
    : 0;

  return {
    shotId: state.shotCount + 1,
    shooterSeat: aiSeat,
    angle: fallbackAngle,
    power: 0.52,
    spinX: 0,
    spinY: 0,
    cueX,
    cueY,
    timestamp: nowMs,
  };
}
