import type { RoomSeatIndex } from '../types/duoplay';
import {
  POOL_BALL_RADIUS,
  POOL_FOOT_SPOT_Y,
  POOL_HEAD_STRING_X,
  POOL_POCKETS,
  createLegalRackBalls,
  findSafeCueBallPlacement,
  isCueBallPlacementValid,
  respotPoolBall,
  type PoolShotTelemetry,
} from './poolPhysics';
import type {
  PoolBallGroup,
  PoolBallSnapshot,
  PoolFoulReason,
  PoolLaunchOptions,
  PoolPlayerStats,
  PoolShotEvent,
  PoolSkillBadge,
  PoolState,
  PoolWinReason,
} from './poolTypes';

export const POOL_DEFAULT_SHOT_CLOCK_SEC = 30;

export function createEmptyPlayerStats(): PoolPlayerStats {
  return {
    shotsTaken: 0,
    legalPots: 0,
    currentStreak: 0,
    bestStreak: 0,
    fouls: 0,
  };
}

export function computePlayerAccuracyPct(stats?: PoolPlayerStats | null): number {
  if (!stats || stats.shotsTaken <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((stats.legalPots / stats.shotsTaken) * 100)));
}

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

export function isPlayerShootingForEight(state: PoolState, seat: RoomSeatIndex): boolean {
  const group = state.groups[String(seat)] ?? null;
  if (!group) return false;
  return getRemainingGroupBallIds(state.balls, group).length === 0;
}

/**
 * Pure low-allocation target legality helper used by both rules & the 60fps canvas aiming overlay
 * to decide whether a ball should display the crimson Forbidden Target sign (`⊘`).
 */
export function isLegalPoolTargetByGroup(
  isBreakShot: boolean,
  shooterGroup: PoolBallGroup | null,
  shootingForEight: boolean,
  ballId: number,
): boolean {
  if (ballId <= 0 || ballId > 15) return false;
  // Break shot: any numbered object ball (1..15) is a legal first contact
  if (isBreakShot) return true;
  // Post-break open table: any solid (1..7) or stripe (9..15) is legal; 8-ball is forbidden
  if (shooterGroup === null) return ballId !== 8;
  // All 7 group balls cleared: ONLY the 8-ball is legal
  if (shootingForEight) return ballId === 8;
  // Assigned group with remaining balls: ONLY own group is legal (opponent + 8-ball forbidden)
  return getPoolBallGroup(ballId) === shooterGroup;
}

/**
 * Official 8-Ball target legality check for a shooter aiming at `ballId`:
 * - Break shot: 1..15 legal (never forbidden)
 * - Post-break open table: 1..7 and 9..15 legal; 8 forbidden
 * - Assigned group with remaining balls: own group legal; opponent group & 8 forbidden
 * - Assigned group cleared (0 remaining): 8 legal; all opponent balls forbidden
 */
export function isLegalPoolTargetBall(
  state: PoolState,
  shooterSeat: RoomSeatIndex,
  ballId: number,
): boolean {
  const shooterGroup = state.groups[String(shooterSeat)] ?? null;
  const shootingForEight =
    shooterGroup !== null && getRemainingGroupBallIds(state.balls, shooterGroup).length === 0;
  return isLegalPoolTargetByGroup(
    Boolean(state.isBreakShot),
    shooterGroup,
    shootingForEight,
    ballId,
  );
}

export function getOpponentSeat(state: PoolState, seat: RoomSeatIndex): RoomSeatIndex {
  return state.playerSeats[0] === seat ? state.playerSeats[1] : state.playerSeats[0];
}

function cloneStatsMap(
  state: PoolState,
): Record<string, PoolPlayerStats> {
  const out: Record<string, PoolPlayerStats> = {};
  for (const seat of state.playerSeats) {
    const key = String(seat);
    const existing = state.stats?.[key];
    out[key] = existing ? { ...existing } : createEmptyPlayerStats();
  }
  return out;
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

  const balls = createLegalRackBalls(options.rackSeed);
  const cue = balls[0];
  const apex = balls[1];
  const initialAngle =
    cue && apex ? Math.round(Math.atan2(apex.y - cue.y, apex.x - cue.x) * 10000) / 10000 : 0;

  const effectiveGuideEnabled = Boolean(options.enableAimGuide ?? options.guideEnabled);

  return {
    matchId: `pool_${nowMs}_${Math.floor((nowMs % 9973) + 100)}`,
    stateVersion: 1,
    phase: 'AIMING',
    guideEnabled: effectiveGuideEnabled,
    enableAimGuide: effectiveGuideEnabled,
    tableSkin: options.tableSkin,
    shotClockEnabled: options.shotClockEnabled ?? false,
    shotClockDurationSec: POOL_DEFAULT_SHOT_CLOCK_SEC,
    turnStartedAt: nowMs,
    callPocketEnabled: options.callPocketEnabled ?? false,
    calledPocketId: null,
    playerSeats: [seatA, seatB],
    playerNames: [p0.name, p1.name],
    playerIsAi: [Boolean(p0.isAi), Boolean(p1.isAi)],
    queue: options.queue ? [...options.queue] : [],
    turnSeat: seatA,
    groups: {
      [String(seatA)]: null,
      [String(seatB)]: null,
    },
    stats: {
      [String(seatA)]: createEmptyPlayerStats(),
      [String(seatB)]: createEmptyPlayerStats(),
    },
    visitPots: 0,
    lastBadge: null,
    isBreakShot: true,
    ballInHand: true,
    ballInHandBehindHeadString: true,
    balls,
    pocketedOrder: [],
    aim: {
      seat: seatA,
      angle: initialAngle,
      power: 0,
      cueX: cue?.x ?? POOL_HEAD_STRING_X - 18,
      cueY: cue?.y ?? POOL_FOOT_SPOT_Y,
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
 * Applies a 30-second Shot Clock Time Foul:
 * Increments active player's foul count, resets streak, and awards Ball-in-Hand to the opponent.
 */
export function applyPoolTimeFoul(
  prevState: PoolState,
  nowMs = Date.now(),
): PoolState {
  if (prevState.phase === 'GAME_OVER' || prevState.phase === 'SHOOTING') {
    return prevState;
  }
  const shooter = prevState.turnSeat;
  const opponent = getOpponentSeat(prevState, shooter);
  const shooterKey = String(shooter);
  const nextStats = cloneStatsMap(prevState);
  const sStats = nextStats[shooterKey] ?? createEmptyPlayerStats();
  sStats.fouls += 1;
  sStats.currentStreak = 0;
  nextStats[shooterKey] = sStats;

  const nextEventSeq = (prevState.lastEvent?.seq ?? 0) + 1;

  return {
    ...prevState,
    stateVersion: prevState.stateVersion + 1,
    phase: 'BALL_IN_HAND',
    turnSeat: opponent,
    turnStartedAt: nowMs,
    calledPocketId: null,
    stats: nextStats,
    visitPots: 0,
    isBreakShot: false,
    ballInHand: true,
    ballInHandBehindHeadString: false,
    aim: {
      seat: opponent,
      angle: 0,
      power: 0,
      updatedAt: nowMs,
    },
    lastEvent: {
      seq: nextEventSeq,
      kind: 'foul',
      actorSeat: shooter,
      foulReason: 'timeout',
    },
    updatedAt: nowMs,
  };
}

/**
 * Winner Stays queue rotation for 3–4 player rooms:
 * - Winner remains at Seat 1 (`playerSeats[0]`)
 * - Loser moves to the back of `queue`
 * - First waiting player (`queue[0]`) steps up as Seat 2 (`playerSeats[1]`)
 */
export function computeNextChallengerRotation(
  state: PoolState,
  availableRoomSeats: readonly RoomSeatIndex[],
): { playerSeats: [RoomSeatIndex, RoomSeatIndex]; queue: string[] } {
  const seatA = state.playerSeats[0] ?? 0;
  const seatB = state.playerSeats[1] ?? 1;
  const winner: RoomSeatIndex =
    state.winnerSeat === seatA || state.winnerSeat === seatB ? state.winnerSeat : seatA;
  const loser: RoomSeatIndex = winner === seatA ? seatB : seatA;

  const availableSet = new Set(availableRoomSeats.map((s) => String(s)));
  const activeSet = new Set([String(seatA), String(seatB)]);

  // Preserve ordered waiting queue filtered to live room seats
  const normalizedQueue: string[] = [];
  for (const id of state.queue ?? []) {
    if (availableSet.has(id) && !activeSet.has(id) && !normalizedQueue.includes(id)) {
      normalizedQueue.push(id);
    }
  }
  // Append any waiting room seats not yet in queue
  for (const seat of availableRoomSeats) {
    const key = String(seat);
    if (!activeSet.has(key) && !normalizedQueue.includes(key)) {
      normalizedQueue.push(key);
    }
  }

  if (normalizedQueue.length === 0) {
    return {
      playerSeats: [winner, loser],
      queue: [],
    };
  }

  const nextChallengerKey = normalizedQueue[0];
  const nextChallengerSeat = Number(nextChallengerKey) as RoomSeatIndex;
  const nextQueue = [...normalizedQueue.slice(1), String(loser)];

  return {
    playerSeats: [winner, nextChallengerSeat],
    queue: nextQueue,
  };
}

/**
 * Evaluates official 8-Ball Pool rules after all balls come to rest from a shot:
 * - Legal break check (pocketed ball or rail contact without scratch).
 * - Open table assignment on first legally pocketed Solid (1-7) or Stripe (9-15).
 * - Fouls: scratch, no ball hit, wrong-group/early-8 first hit, or no rail/pocket after contact -> Ball-in-Hand.
 * - Call 8-Ball Pocket validation (when enabled): pocketing the 8-Ball in an uncalled pocket loses immediately.
 * - Tracks per-player stats (Accuracy %, Best Streak, Fouls) and Skill Badges (Hot Streak, Bank, Combo, Run Out).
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

  // Clone per-player match statistics
  const nextStats = cloneStatsMap(prevState);
  const shooterStats = nextStats[shooterKey] ?? createEmptyPlayerStats();
  shooterStats.shotsTaken += 1;
  nextStats[shooterKey] = shooterStats;

  const nextBadgeSeq = (prevState.lastBadge?.seq ?? 0) + 1;

  // Update ordered pocketed object balls list (for right brushed-gold return channel)
  const nextPocketedOrder = [...prevState.pocketedOrder];
  for (const id of telemetry.pocketedBallIds) {
    if (id !== 0 && !nextPocketedOrder.includes(id)) {
      nextPocketedOrder.push(id);
    }
  }

  // Deep copy resting balls and restore cue ball cleanly if scratched or still pocketed
  const nextBalls = restingBalls.map((b) => ({ ...b }));
  const cueSnap = nextBalls.find((b) => b.id === 0);
  if (pocketedCue || cueSnap?.pocketed) {
    const safePos = findSafeCueBallPlacement(
      nextBalls,
      POOL_HEAD_STRING_X - 18,
      POOL_FOOT_SPOT_Y,
      false,
    );
    if (cueSnap) {
      cueSnap.pocketed = false;
      cueSnap.x = safePos.x;
      cueSnap.y = safePos.y;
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

  // --- 2. Check 8-Ball Break Re-spot vs Post-Break Win / Loss Conditions ---
  if (pocketedEight && prevState.isBreakShot) {
    // Official 8-Ball Break Rule: pocketing the 8-ball on the break is NEVER instant win or loss —
    // re-spot the 8-ball cleanly on the foot spot, keep the table OPEN, and end the break phase.
    const respottedBalls = respotPoolBall(nextBalls, 8);
    const cleanedPocketedOrder = nextPocketedOrder.filter((id) => id !== 8);

    if (foulReason !== null) {
      // Scratched (or illegal break) on the break with 8-ball potted -> Foul, opponent gets Ball-in-Hand
      shooterStats.fouls += 1;
      shooterStats.currentStreak = 0;

      return {
        ...prevState,
        stateVersion: prevState.stateVersion + 1,
        phase: 'BALL_IN_HAND',
        turnSeat: opponent,
        turnStartedAt: nowMs,
        calledPocketId: null,
        stats: nextStats,
        visitPots: 0,
        isBreakShot: false,
        ballInHand: true,
        ballInHandBehindHeadString: false,
        balls: respottedBalls,
        pocketedOrder: cleanedPocketedOrder,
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

    // Legal break with 8-ball pocketed -> 8-ball re-spotted, shooter keeps turn, table remains OPEN!
    shooterStats.legalPots += 1;
    shooterStats.currentStreak += 1;
    shooterStats.bestStreak = Math.max(shooterStats.bestStreak, shooterStats.currentStreak);

    return {
      ...prevState,
      stateVersion: prevState.stateVersion + 1,
      phase: 'AIMING',
      turnSeat: shooter,
      turnStartedAt: nowMs,
      calledPocketId: null,
      groups: {
        ...prevState.groups,
        [shooterKey]: null,
        [opponentKey]: null,
      },
      stats: nextStats,
      visitPots: (prevState.visitPots ?? 0) + 1,
      isBreakShot: false,
      ballInHand: false,
      ballInHandBehindHeadString: false,
      balls: respottedBalls,
      pocketedOrder: cleanedPocketedOrder,
      aim: {
        seat: shooter,
        angle: 0,
        power: 0,
        updatedAt: nowMs,
      },
      lastEvent: {
        seq: nextEventSeq,
        kind: 'eight_respot',
        actorSeat: shooter,
      },
      shotCount: prevState.shotCount + 1,
      updatedAt: nowMs,
    };
  }

  if (pocketedEight) {
    let winnerSeat: RoomSeatIndex;
    let winReason: PoolWinReason;
    let eventKind: 'eight_win' | 'eight_loss';
    let winBadge: PoolSkillBadge | null = prevState.lastBadge ?? null;

    const details = telemetry.pocketedDetails ?? [];
    const eightDetail = details.find((d) => d.ballId === 8);
    const activeCalledPocket =
      prevState.calledPocketId ?? prevState.lastShot?.calledPocketId ?? null;

    if (!playingForEight) {
      winnerSeat = opponent;
      winReason = 'opponent_early_eight';
      eventKind = 'eight_loss';
    } else if (foulReason !== null || telemetry.firstHitBallId !== 8) {
      winnerSeat = opponent;
      winReason = pocketedCue ? 'opponent_scratch_on_eight' : 'opponent_early_eight';
      eventKind = 'eight_loss';
    } else if (
      prevState.callPocketEnabled &&
      (activeCalledPocket === null ||
        (eightDetail !== undefined && eightDetail.pocketIndex !== activeCalledPocket))
    ) {
      // Call Pocket rule: sinking the 8-Ball in an uncalled pocket loses immediately!
      winnerSeat = opponent;
      winReason = 'opponent_wrong_pocket_eight';
      eventKind = 'eight_loss';
    } else {
      winnerSeat = shooter;
      winReason = 'eight_pocketed';
      eventKind = 'eight_win';
    }

    if (winnerSeat === shooter) {
      shooterStats.legalPots += 1;
      shooterStats.currentStreak += 1;
      shooterStats.bestStreak = Math.max(shooterStats.bestStreak, shooterStats.currentStreak);

      const priorVisitPots = prevState.visitPots ?? 0;
      if (priorVisitPots >= 3) {
        winBadge = {
          seq: nextBadgeSeq,
          kind: 'run_out',
          actorSeat: shooter,
        };
      } else if (eightDetail?.hitRailAfterCueContact) {
        winBadge = {
          seq: nextBadgeSeq,
          kind: 'bank',
          actorSeat: shooter,
        };
      } else if (shooterStats.currentStreak >= 3) {
        winBadge = {
          seq: nextBadgeSeq,
          kind: 'streak',
          actorSeat: shooter,
          count: shooterStats.currentStreak,
        };
      }
    } else {
      shooterStats.fouls += 1;
      shooterStats.currentStreak = 0;
    }

    return {
      ...prevState,
      stateVersion: prevState.stateVersion + 1,
      phase: 'GAME_OVER',
      turnStartedAt: nowMs,
      calledPocketId: null,
      stats: nextStats,
      visitPots: 0,
      lastBadge: winBadge,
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
    shooterStats.fouls += 1;
    shooterStats.currentStreak = 0;

    return {
      ...prevState,
      stateVersion: prevState.stateVersion + 1,
      phase: 'BALL_IN_HAND',
      turnSeat: opponent,
      turnStartedAt: nowMs,
      calledPocketId: null,
      stats: nextStats,
      visitPots: 0,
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

  // --- 4. Legal Shot: Group Assignment, Turn Continuation, Stats & Skill Badges ---
  const nextGroups: Record<string, PoolBallGroup | null> = { ...prevState.groups };
  let newlyAssignedGroup: PoolBallGroup | undefined;
  let keepTurn = false;
  let legalPocketedIds: number[] = [];

  if (prevState.isBreakShot) {
    // Official 8-Ball rule: table strictly remains Open (null for both players) after any legal break
    nextGroups[shooterKey] = null;
    nextGroups[opponentKey] = null;
    legalPocketedIds = [...pocketedSolids, ...pocketedStripes];
    keepTurn = legalPocketedIds.length > 0;
  } else if (isOpenTable) {
    // Official Open-Table assignment: first legally pocketed numbered ball (1..7 -> solids, 9..15 -> stripes)
    const firstPocketedNumbered = telemetry.pocketedBallIds.find(
      (id) => (id >= 1 && id <= 7) || (id >= 9 && id <= 15),
    );
    if (firstPocketedNumbered !== undefined) {
      newlyAssignedGroup = firstPocketedNumbered <= 7 ? 'solids' : 'stripes';
    }

    if (newlyAssignedGroup) {
      nextGroups[shooterKey] = newlyAssignedGroup;
      nextGroups[opponentKey] = newlyAssignedGroup === 'solids' ? 'stripes' : 'solids';
      legalPocketedIds = newlyAssignedGroup === 'solids' ? pocketedSolids : pocketedStripes;
      keepTurn = true;
    }
  } else if (shooterGroup === 'solids') {
    legalPocketedIds = pocketedSolids;
    keepTurn = legalPocketedIds.length > 0;
  } else if (shooterGroup === 'stripes') {
    legalPocketedIds = pocketedStripes;
    keepTurn = legalPocketedIds.length > 0;
  }

  let nextBadge: PoolSkillBadge | null = prevState.lastBadge ?? null;
  let nextVisitPots = 0;

  if (keepTurn && legalPocketedIds.length > 0) {
    shooterStats.legalPots += 1;
    shooterStats.currentStreak += 1;
    shooterStats.bestStreak = Math.max(shooterStats.bestStreak, shooterStats.currentStreak);
    nextVisitPots = (prevState.visitPots ?? 0) + legalPocketedIds.length;

    const details = telemetry.pocketedDetails ?? [];
    const isBankShot =
      !prevState.isBreakShot &&
      legalPocketedIds.some((id) =>
        details.some((d) => d.ballId === id && d.hitRailAfterCueContact),
      );
    const isComboShot =
      !prevState.isBreakShot &&
      telemetry.firstHitBallId !== null &&
      legalPocketedIds.some((id) => id !== telemetry.firstHitBallId);

    if (isBankShot) {
      nextBadge = {
        seq: nextBadgeSeq,
        kind: 'bank',
        actorSeat: shooter,
      };
    } else if (isComboShot) {
      nextBadge = {
        seq: nextBadgeSeq,
        kind: 'combo',
        actorSeat: shooter,
      };
    } else if (shooterStats.currentStreak >= 3) {
      nextBadge = {
        seq: nextBadgeSeq,
        kind: 'streak',
        actorSeat: shooter,
        count: shooterStats.currentStreak,
      };
    }
  } else {
    shooterStats.currentStreak = 0;
    nextVisitPots = 0;
  }

  const nextTurnSeat = keepTurn ? shooter : opponent;

  return {
    ...prevState,
    stateVersion: prevState.stateVersion + 1,
    phase: 'AIMING',
    turnSeat: nextTurnSeat,
    turnStartedAt: nowMs,
    calledPocketId: null,
    groups: nextGroups,
    stats: nextStats,
    visitPots: keepTurn ? nextVisitPots : 0,
    lastBadge: nextBadge,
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
 * - Automatically nominates its highest-probability pocket (`calledPocketId`) on the 8-Ball!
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

  let shootingForEight = false;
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
      shootingForEight = true;
    }
  }

  // Break shot: strong, lively controlled break into the front apex ball with deterministic breakSeed
  if (state.isBreakShot) {
    const apex =
      legalTargets.reduce<PoolBallSnapshot | null>(
        (front, b) => (!front || b.x < front.x ? b : front),
        null,
      ) ?? legalTargets[0];
    const baseAngle = apex ? Math.atan2(apex.y - cueY, apex.x - cueX) : 0;
    const microJitter = ((nowMs % 17) - 8) * 0.0022;
    const breakSeed = ((nowMs ^ ((state.shotCount + 1) * 2654435761)) >>> 0) || 1;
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
      calledPocketId: null,
      isBreakShot: true,
      breakSeed,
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
  let bestCandidate: { angle: number; power: number; score: number; pocketIndex: number } | null =
    null;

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
          pocketIndex: pocket.index,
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
      calledPocketId: shootingForEight ? bestCandidate.pocketIndex : null,
    };
  }

  // Fallback: hit closest unobstructed legal ball cleanly (never scratches intentionally)
  const fallbackTarget =
    legalTargets.find((t) => isPathClear(state.balls, cueX, cueY, t.x, t.y, [0, t.id])) ??
    legalTargets[0];

  const fallbackAngle = fallbackTarget
    ? Math.atan2(fallbackTarget.y - cueY, fallbackTarget.x - cueX)
    : 0;

  let fallbackPocketId: number | null = null;
  if (shootingForEight && fallbackTarget) {
    let minD = Infinity;
    for (const p of POOL_POCKETS) {
      const d = Math.hypot(p.x - fallbackTarget.x, p.y - fallbackTarget.y);
      if (d < minD) {
        minD = d;
        fallbackPocketId = p.index;
      }
    }
  }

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
    calledPocketId: fallbackPocketId,
  };
}

/**
 * Pure post-foul Ball-in-Hand placement confirmation.
 * Validates the target `(cueX, cueY)` against cushions, pockets, and all active object balls,
 * locks the cue ball coordinates, clears `ballInHand`, and switches cleanly to `'AIMING'`
 * (works identically on open table, assigned groups, and when only the 8-Ball remains).
 * Returns `null` if placement is illegal or not the actor's Ball-in-Hand turn.
 */
export function confirmPoolBallInHandPlacement(
  state: PoolState,
  actorSeat: RoomSeatIndex,
  cueX: number,
  cueY: number,
  aimAngle: number,
  nowMs = Date.now(),
): PoolState | null {
  if (
    !state.ballInHand ||
    state.isBreakShot ||
    state.turnSeat !== actorSeat ||
    state.phase === 'GAME_OVER' ||
    state.phase === 'SHOOTING'
  ) {
    return null;
  }

  const rx = Math.round(cueX * 100) / 100;
  const ry = Math.round(cueY * 100) / 100;
  if (!isCueBallPlacementValid(state.balls, rx, ry, false)) {
    return null;
  }

  const updatedBalls = state.balls.map((b) =>
    b.id === 0 ? { ...b, x: rx, y: ry, pocketed: false } : b,
  );

  return {
    ...state,
    stateVersion: state.stateVersion + 1,
    phase: 'AIMING',
    ballInHand: false,
    ballInHandBehindHeadString: false,
    balls: updatedBalls,
    aim: {
      seat: actorSeat,
      angle: Number.isFinite(aimAngle) ? aimAngle : 0,
      power: 0,
      cueX: rx,
      cueY: ry,
      updatedAt: nowMs,
    },
    updatedAt: nowMs,
  };
}
