import test from 'node:test';
import assert from 'node:assert/strict';
import {
  POOL_BACK_WALL_RESTITUTION,
  POOL_BALL_DIAMETER,
  POOL_BALL_RADIUS,
  POOL_CORNER_MOUTH_OPENING,
  POOL_CUSHION_RESTITUTION,
  POOL_CUSHION_VISUALS,
  POOL_FIXED_DT,
  POOL_FIXED_SUBSTEPS,
  POOL_FOOT_SPOT_X,
  POOL_FOOT_SPOT_Y,
  POOL_HEAD_STRING_X,
  POOL_JAW_POSTS,
  POOL_JAW_RADIUS,
  POOL_JAW_RESTITUTION,
  POOL_POCKETS,
  POOL_POCKET_FACINGS,
  POOL_POWER_CANCEL_THRESHOLD,
  POOL_POWER_HIGH_THRESHOLD,
  POOL_SIDE_MOUTH_OPENING,
  POOL_STOP_EPSILON,
  POOL_TABLE_H,
  POOL_TABLE_W,
  applyPoolPowerCurve,
  canvasToTablePoint,
  capturePoolBallPreviousState,
  computeAimRaycast,
  createLegalRackBalls,
  findSafeCueBallPlacement,
  hydratePoolBalls,
  isCueBallPlacementValid,
  quatToBasis3x3,
  quatToBasis3x3Into,
  respotPoolBall,
  simulateShotToRest,
  slerpBallQuaternionInto,
  stepPoolSimulation,
  tableToCanvasPoint,
  type PoolPhysicsEvent,
} from './poolPhysics';
import {
  POOL_DEFAULT_SHOT_CLOCK_SEC,
  applyPoolTimeFoul,
  computeAiPoolShot,
  computeNextChallengerRotation,
  computePlayerAccuracyPct,
  confirmPoolBallInHandPlacement,
  isLegalPoolTargetBall,
  createInitialPoolState,
  evaluatePoolShotOutcome,
  getPoolBallGroup,
  isPlayerShootingForEight,
} from './poolRules';
import type { PoolState } from './poolTypes';
import {
  clearCueTrailPool,
  countActiveCueTrailParticles,
  createCueTrailPool,
  emitPortraitCueLungeWake,
  emitPortraitCueStrikeParticles,
  stepCueTrailPool,
} from './poolCueTrail';
import {
  POOL_BREAK_PUNCH_DURATION_S,
  POOL_BREAK_PUNCH_MAX_PX,
  computeCuePullbackPx,
  computeCueStrikeSpec,
  createContactChalkPuff,
  sampleCameraPunchOffset,
  sampleCueStrikeState,
  stepContactChalkPuff,
} from './poolCueStrike';
import {
  POOL_AUDIO_COMPRESSOR_ATTACK_S,
  POOL_AUDIO_COMPRESSOR_RELEASE_S,
  POOL_AUDIO_COMPRESSOR_THRESHOLD_DB,
  POOL_AUDIO_MAX_GAIN,
  POOL_AUDIO_MAX_PAN,
  POOL_AUDIO_PAIR_THROTTLE_MS,
  computePoolStereoPan,
  makeBallPairKey,
  organicVariance,
  playBallClack,
  playBallHit,
  playCueStrike,
  playCushionBounce,
  playCushionHit,
  playPocketBackWallThud,
  playPocketDrop,
  playPocketJawKnock,
  playPoolFoulCue,
  playPoolWinChime,
  playShotClockTick,
  resetPoolAudioBusForTests,
  resetPoolAudioThrottles,
  shouldTriggerThrottledEvent,
} from '../utils/poolAudio';
import {
  canUseNativeFullscreen,
  isMobileTouchViewport,
  isNativeFullscreenActive,
  safeExitDocumentFullscreen,
  safeLockLandscape,
  safeRequestDocumentFullscreen,
  safeUnlockOrientation,
  shouldLockLandscapeForGame,
} from './gameFullscreen';
import { TRANSLATIONS } from '../i18n/i18n';

test('createLegalRackBalls produces 16 balls with 8-ball at center of row 3 and opposite groups in back corners', () => {
  const balls = createLegalRackBalls();
  assert.equal(balls.length, 16);
  assert.equal(balls[0].id, 0);
  assert.ok(balls[0].x < POOL_HEAD_STRING_X);

  // Row 3 center is index 5 (cue is 0, row0=1, row1=2..3, row2=4..6 -> center is index 5)
  assert.equal(balls[5].id, 8);
  // Back corners are indices 11 and 15 (one solid, one stripe)
  const cornerA = getPoolBallGroup(balls[11].id);
  const cornerB = getPoolBallGroup(balls[15].id);
  assert.ok(
    (cornerA === 'solids' && cornerB === 'stripes') ||
      (cornerA === 'stripes' && cornerB === 'solids'),
    `Expected opposite groups in back corners, got ${cornerA} and ${cornerB}`,
  );
});

test('100% full-power break shot stays strictly inside bounds with zero tunneling and disperses rack', () => {
  const rack = createLegalRackBalls();
  const cue = rack[0];
  const apex = rack[1];
  const angle = Math.atan2(apex.y - cue.y, apex.x - cue.x);

  const result = simulateShotToRest(rack, {
    shotId: 1,
    shooterSeat: 0,
    angle,
    power: 1.0,
    spinX: 0,
    spinY: 0,
    cueX: cue.x,
    cueY: cue.y,
    timestamp: 1000,
  });

  assert.equal(result.telemetry.firstHitBallId, apex.id);
  assert.ok(result.telemetry.cushionTouchedBallIds.length >= 2, 'Full break should drive balls to rails');
  for (const b of result.balls) {
    if (!b.pocketed) {
      assert.ok(b.x >= -10 && b.x <= POOL_TABLE_W + 10, `Ball ${b.id} escaped X: ${b.x}`);
      assert.ok(b.y >= -10 && b.y <= POOL_TABLE_H + 10, `Ball ${b.id} escaped Y: ${b.y}`);
    }
  }
});

test('topspin follows forward after head-on impact while backspin draws backward', () => {
  const baseBalls = [
    { id: 0, x: 240, y: 230, pocketed: false },
    { id: 1, x: 420, y: 230, pocketed: false },
  ];

  const followRes = simulateShotToRest(baseBalls, {
    shotId: 1,
    shooterSeat: 0,
    angle: 0,
    power: 0.6,
    spinX: 0,
    spinY: 0.9,
    cueX: 240,
    cueY: 230,
    timestamp: 1,
  });

  const drawRes = simulateShotToRest(baseBalls, {
    shotId: 2,
    shooterSeat: 0,
    angle: 0,
    power: 0.6,
    spinX: 0,
    spinY: -0.9,
    cueX: 240,
    cueY: 230,
    timestamp: 2,
  });

  const cueFollow = followRes.balls.find((b) => b.id === 0)!;
  const cueDraw = drawRes.balls.find((b) => b.id === 0)!;
  assert.ok(
    cueFollow.x > 440,
    `Topspin should follow past impact point (~393), got x=${cueFollow.x}`,
  );
  assert.ok(
    cueDraw.x < 360,
    `Backspin should draw backward behind impact point (~393), got x=${cueDraw.x}`,
  );
});

test('computeAimRaycast uses exact 2R circle-swept intersection for ghost-ball & target vector', () => {
  const balls = [
    { id: 0, x: 200, y: 230, pocketed: false },
    { id: 2, x: 400, y: 230, pocketed: false },
  ];
  const ray = computeAimRaycast(balls, 0);
  assert.ok(ray);
  assert.equal(ray.hitBallId, 2);
  assert.ok(Math.abs(ray.ghostX - (400 - POOL_BALL_RADIUS * 2)) < 0.05);
  assert.ok(Math.abs(ray.ghostY - 230) < 0.05);
  assert.ok(Math.abs((ray.targetDirX ?? 0) - 1) < 0.01);
});

test('findSafeCueBallPlacement snaps away from overlapping object balls and enforces kitchen when requested', () => {
  const balls = [
    { id: 0, x: 180, y: 230, pocketed: false },
    { id: 3, x: 200, y: 230, pocketed: false },
  ];
  const placed = findSafeCueBallPlacement(balls, 200, 230, false);
  const dist = Math.hypot(placed.x - 200, placed.y - 230);
  assert.ok(dist >= POOL_BALL_RADIUS * 2, `Expected non-overlapping snap, got dist=${dist}`);

  const kitchen = findSafeCueBallPlacement(balls, 650, 230, true);
  assert.ok(kitchen.x <= POOL_HEAD_STRING_X - POOL_BALL_RADIUS + 0.1);
});

test('official 8-Ball rules: open table assignment, turn continuation, scratch Ball-in-Hand, early 8-ball loss, legal 8-ball win', () => {
  const state0 = createInitialPoolState(
    [
      { seat: 0, name: 'Alex', isAi: false },
      { seat: 1, name: 'Camille AI', isAi: true },
    ],
    { guideEnabled: true, tableSkin: 'classic' },
    1000,
  );

  // Legal dry break (object ball hits rail, none pocketed) -> open table passes to seat 1
  const afterBreak = evaluatePoolShotOutcome(
    state0,
    {
      firstHitBallId: 1,
      cushionContactAfterFirstHit: true,
      cushionTouchedBallIds: [1, 2, 9, 10],
      pocketedBallIds: [],
      pocketedDetails: [],
    },
    state0.balls,
    2000,
  );
  assert.equal(afterBreak.isBreakShot, false);
  assert.equal(afterBreak.turnSeat, 1);
  assert.equal(afterBreak.groups['0'], null);
  assert.equal(afterBreak.groups['1'], null);

  // Seat 1 legally pockets a Stripe (10) -> assigned Stripes, Seat 0 gets Solids, Seat 1 keeps turn
  const ballsWith10Pocketed = afterBreak.balls.map((b) =>
    b.id === 10 ? { ...b, pocketed: true } : b,
  );
  const afterAssign = evaluatePoolShotOutcome(
    afterBreak,
    {
      firstHitBallId: 10,
      cushionContactAfterFirstHit: true,
      cushionTouchedBallIds: [10],
      pocketedBallIds: [10],
      pocketedDetails: [{ ballId: 10, pocketIndex: 2, hitRailAfterCueContact: false }],
    },
    ballsWith10Pocketed,
    3000,
  );
  assert.equal(afterAssign.groups['1'], 'stripes');
  assert.equal(afterAssign.groups['0'], 'solids');
  assert.equal(afterAssign.turnSeat, 1);
  assert.equal(afterAssign.phase, 'AIMING');

  // Seat 1 scratches -> Foul & Ball-in-Hand for Seat 0
  const afterScratch = evaluatePoolShotOutcome(
    afterAssign,
    {
      firstHitBallId: 11,
      cushionContactAfterFirstHit: false,
      cushionTouchedBallIds: [],
      pocketedBallIds: [0],
      pocketedDetails: [{ ballId: 0, pocketIndex: 0, hitRailAfterCueContact: false }],
    },
    afterAssign.balls,
    4000,
  );
  assert.equal(afterScratch.phase, 'BALL_IN_HAND');
  assert.equal(afterScratch.ballInHand, true);
  assert.equal(afterScratch.turnSeat, 0);

  // Premature 8-ball pocket before clearing solids -> Seat 0 loses immediately, Seat 1 wins!
  const afterEarlyEight = evaluatePoolShotOutcome(
    afterScratch,
    {
      firstHitBallId: 1,
      cushionContactAfterFirstHit: true,
      cushionTouchedBallIds: [1],
      pocketedBallIds: [8],
      pocketedDetails: [{ ballId: 8, pocketIndex: 2, hitRailAfterCueContact: false }],
    },
    afterScratch.balls.map((b) => (b.id === 8 ? { ...b, pocketed: true } : b)),
    5000,
  );
  assert.equal(afterEarlyEight.phase, 'GAME_OVER');
  assert.equal(afterEarlyEight.winnerSeat, 1);
  assert.equal(afterEarlyEight.winReason, 'opponent_early_eight');

  // Legal 8-ball pocket when all 7 solids are cleared -> Seat 0 wins!
  const clearedSolidsState = {
    ...afterScratch,
    phase: 'AIMING' as const,
    ballInHand: false,
    balls: afterScratch.balls.map((b) => (b.id >= 1 && b.id <= 7 ? { ...b, pocketed: true } : b)),
  };
  const afterWin = evaluatePoolShotOutcome(
    clearedSolidsState,
    {
      firstHitBallId: 8,
      cushionContactAfterFirstHit: true,
      cushionTouchedBallIds: [8],
      pocketedBallIds: [8],
      pocketedDetails: [{ ballId: 8, pocketIndex: 2, hitRailAfterCueContact: false }],
    },
    clearedSolidsState.balls.map((b) => (b.id === 8 ? { ...b, pocketed: true } : b)),
    6000,
  );
  assert.equal(afterWin.phase, 'GAME_OVER');
  assert.equal(afterWin.winnerSeat, 0);
  assert.equal(afterWin.winReason, 'eight_pocketed');
});

test('computeAiPoolShot lines up a straight-in shot directly into an open pocket', () => {
  const pocket = POOL_POCKETS[2]; // top-right corner
  const targetX = pocket.x - 95;
  const targetY = pocket.y + 95;
  const state = createInitialPoolState(
    [
      { seat: 0, name: 'Alex', isAi: false },
      { seat: 1, name: 'Camille AI', isAi: true },
    ],
    { guideEnabled: true, tableSkin: 'classic' },
    1000,
  );
  const setupState = {
    ...state,
    isBreakShot: false,
    turnSeat: 1 as const,
    groups: { '0': 'solids' as const, '1': 'stripes' as const },
    balls: state.balls.map((b) => {
      if (b.id === 0) return { ...b, x: targetX - 110, y: targetY + 110, pocketed: false };
      if (b.id === 9) return { ...b, x: targetX, y: targetY, pocketed: false };
      return { ...b, pocketed: true };
    }),
  };

  const shot = computeAiPoolShot(setupState, 2000);
  const sim = simulateShotToRest(setupState.balls, shot);
  assert.equal(sim.telemetry.firstHitBallId, 9);
  assert.ok(sim.telemetry.pocketedBallIds.includes(9), 'AI should sink an open straight-in ball');
});

test('3D quaternion rolling preserves unit length and tumbles sphere around perpendicular axis', () => {
  const balls = hydratePoolBalls([{ id: 9, x: 200, y: 230, pocketed: false }]);
  const b = balls[0];
  const initialBasis = quatToBasis3x3(b.qx, b.qy, b.qz, b.qw);
  // Launch pure rolling along +X (circumference = 2*pi*13.5 ≈ 84.8px -> half turn in ~8 frames)
  b.vx = 320;
  b.vy = 0;
  b.wy = b.vx / POOL_BALL_RADIUS;
  b.wx = 0;

  for (let i = 0; i < 8; i += 1) {
    stepPoolSimulation(balls, 1 / 60);
  }
  const halfBasis = quatToBasis3x3(b.qx, b.qy, b.qz, b.qw);
  const dotHalf =
    initialBasis.nx * halfBasis.nx +
    initialBasis.ny * halfBasis.ny +
    initialBasis.nz * halfBasis.nz;
  assert.ok(
    dotHalf < 0,
    `After half a circumference (~42px), number medallion should roll to back hemisphere, dotHalf=${dotHalf}`,
  );

  for (let i = 0; i < 10; i += 1) {
    stepPoolSimulation(balls, 1 / 60);
  }
  const qNorm = Math.hypot(b.qx, b.qy, b.qz, b.qw);
  assert.ok(Math.abs(qNorm - 1) < 1e-5, `Quaternion must stay unit length, got ${qNorm}`);

  const fullBasis = quatToBasis3x3(b.qx, b.qy, b.qz, b.qw);
  const dotFull =
    initialBasis.nx * fullBasis.nx +
    initialBasis.ny * fullBasis.ny +
    initialBasis.nz * fullBasis.nz;
  assert.ok(
    dotFull > 0.7,
    `After a full circumference (~85px), number medallion should reappear smoothly on front, dotFull=${dotFull}`,
  );
});

test('pocket calibration: exact 2.15x/2.25x openings, zero-protrusion tangent jaws, angled side-pocket drop, real hangers, and 220-320ms ballistic drop with back-wall thud', () => {
  assert.equal(POOL_POCKET_FACINGS.length, 12, 'Must define all 12 angled tournament pocket facing segments');
  assert.equal(POOL_CUSHION_VISUALS.length, 6, 'Must export all 6 single-source-of-truth cushion rail polygons');
  assert.equal(POOL_CUSHION_RESTITUTION, 0.78);
  assert.equal(POOL_JAW_RESTITUTION, 0.72);
  assert.equal(POOL_BACK_WALL_RESTITUTION, 0.18);

  // 1. Verify exact calibrated pocket mouth openings (~2.15xD corner, ~2.25xD side)
  const cornerRatio = POOL_CORNER_MOUTH_OPENING / POOL_BALL_DIAMETER;
  const sideRatio = POOL_SIDE_MOUTH_OPENING / POOL_BALL_DIAMETER;
  assert.ok(cornerRatio >= 2.12 && cornerRatio <= 2.2, `Corner mouth should be ~2.15xD, got ${cornerRatio.toFixed(3)}xD`);
  assert.ok(sideRatio >= 2.22 && sideRatio <= 2.3, `Side mouth should be ~2.25xD, got ${sideRatio.toFixed(3)}xD`);

  // 2. Verify every rounded jaw knuckle is strictly tangent to the rail line (ZERO protrusion into felt!)
  for (const jaw of POOL_JAW_POSTS) {
    assert.ok(Math.abs(jaw.r - POOL_JAW_RADIUS) < 1e-6);
    const protrudesIntoFelt =
      jaw.x - jaw.r > -1e-4 &&
      jaw.x + jaw.r < POOL_TABLE_W + 1e-4 &&
      jaw.y - jaw.r > -1e-4 &&
      jaw.y + jaw.r < POOL_TABLE_H + 1e-4;
    assert.equal(protrudesIntoFelt, false, `Jaw at (${jaw.x}, ${jaw.y}) must never protrude into felt`);
  }

  // 3. Zero magnetic suction check: a ball sitting at rest just outside the slate lip MUST NOT be pulled in
  const topLeftPocket = POOL_POCKETS[0];
  const restingEdgeBall = hydratePoolBalls([
    {
      id: 2,
      x: topLeftPocket.x + topLeftPocket.lipRadius / Math.SQRT2 + 2.5,
      y: topLeftPocket.y + topLeftPocket.lipRadius / Math.SQRT2 + 2.5,
      pocketed: false,
    },
  ]);
  const startX = restingEdgeBall[0].x;
  const startY = restingEdgeBall[0].y;
  for (let i = 0; i < 30; i += 1) {
    stepPoolSimulation(restingEdgeBall, 1 / 60);
  }
  assert.equal(restingEdgeBall[0].pocketing, false, 'Ball outside slate lip must never be magnetically sucked in');
  assert.equal(restingEdgeBall[0].pocketed, false);
  assert.ok(Math.hypot(restingEdgeBall[0].x - startX, restingEdgeBall[0].y - startY) < 0.01);

  // 4. Ball rolling parallel along the top rail past the side pocket MUST stay on the felt (never falsely sucked in)
  const parallelBall = hydratePoolBalls([{ id: 6, x: POOL_TABLE_W / 2 - 90, y: POOL_BALL_RADIUS + 0.5, pocketed: false }]);
  parallelBall[0].vx = 360;
  parallelBall[0].vy = 0;
  for (let i = 0; i < 40; i += 1) {
    stepPoolSimulation(parallelBall, 1 / 60);
  }
  assert.equal(parallelBall[0].pocketed, false, 'Parallel rail roll must pass side pocket cleanly');
  assert.ok(parallelBall[0].x > POOL_TABLE_W / 2 + 50);

  // 5. Angled cross-table shot into middle (side) pocket drops cleanly instead of rattling out
  const sidePocket = POOL_POCKETS[1];
  const crossShotBalls = hydratePoolBalls([{ id: 7, x: sidePocket.x - 150, y: 175, pocketed: false }]);
  const aimDx = sidePocket.x - crossShotBalls[0].x;
  const aimDy = -2 - crossShotBalls[0].y;
  const aimLen = Math.hypot(aimDx, aimDy);
  crossShotBalls[0].vx = (aimDx / aimLen) * 580;
  crossShotBalls[0].vy = (aimDy / aimLen) * 580;
  for (let i = 0; i < 90; i += 1) {
    stepPoolSimulation(crossShotBalls, 1 / 60);
  }
  assert.equal(crossShotBalls[0].pocketed, true, 'Angled cross-table shot into side pocket should drop cleanly');

  // 6. Fast corner shot triggers 220-320ms ballistic drop + physical back-wall leather impact + heavy damping
  const pocket = POOL_POCKETS[2]; // top-right corner
  const balls = hydratePoolBalls([{ id: 3, x: pocket.x - 62, y: pocket.y + 62, pocketed: false }]);
  balls[0].vx = 540;
  balls[0].vy = -540;
  balls[0].wy = balls[0].vx / POOL_BALL_RADIUS;
  balls[0].wx = -balls[0].vy / POOL_BALL_RADIUS;

  let sawPocketingMidFrame = false;
  let sawBackWallEvent = false;
  let pocketFrame = -1;
  let completeFrame = -1;

  for (let frame = 1; frame <= 180; frame += 1) {
    const frameEvents: PoolPhysicsEvent[] = [];
    stepPoolSimulation(balls, 1 / 60, undefined, frameEvents);
    for (const ev of frameEvents) {
      if (ev.type === 'pocket' && pocketFrame < 0) pocketFrame = frame;
      if (ev.type === 'pocket_backwall') sawBackWallEvent = true;
      if (ev.type === 'pocket_complete' && completeFrame < 0) completeFrame = frame;
    }
    const dropZ = balls[0].pocketDropZ ?? 0;
    if (balls[0].pocketing && dropZ > 0.15 && dropZ < 0.85) {
      sawPocketingMidFrame = true;
    }
    if (completeFrame > 0) break;
  }

  assert.ok(pocketFrame > 0, 'Ball should enter pocket lip');
  assert.ok(sawPocketingMidFrame, 'Ball should accelerate downward through pocketDropZ');
  assert.equal(sawBackWallEvent, true, 'Fast shot should slam curved back leather pocket wall and emit pocket_backwall');
  assert.ok(completeFrame > pocketFrame, 'pocket_complete should fire after rapid ballistic drop');
  const dropMs = ((completeFrame - pocketFrame) / 60) * 1000;
  assert.ok(dropMs >= 210 && dropMs <= 325, `Ballistic drop duration should be ~220-320ms, got ${dropMs.toFixed(0)}ms`);
  assert.equal(balls[0].pocketed, true);
  assert.equal(balls[0].pocketing, false);
  assert.equal(balls[0].pocketDropZ, 1);
});

test('off-center angled shot into side pocket knuckle triggers authentic jaw / facing rattle event', () => {
  const sidePocket = POOL_POCKETS[1]; // top-center side pocket
  // Aim directly into the left rounded knuckle & 106° facing of top side pocket (x = 460 - 36.45 = 423.55)
  const balls = hydratePoolBalls([
    { id: 5, x: sidePocket.x - 42, y: 80, pocketed: false },
  ]);
  balls[0].vx = 110;
  balls[0].vy = -640;

  let jawCount = 0;
  for (let frame = 0; frame < 45; frame += 1) {
    const frameEvents: PoolPhysicsEvent[] = [];
    stepPoolSimulation(balls, 1 / 60, undefined, frameEvents);
    for (const ev of frameEvents) {
      if (ev.type === 'jaw') jawCount += 1;
    }
  }
  assert.ok(jawCount >= 1, `Expected jaw/facing rattle bounce on off-center side pocket knuckle, got ${jawCount}`);
});

test('portrait vertical projection maps Head-String to BOTTOM, Rack to TOP, and round-trips touch input exactly', () => {
  const proj = {
    offsetX: 12,
    offsetY: 20,
    scale: 0.62,
    frameMargin: 52,
    isPortrait: true,
  };
  const cueScreen = tableToCanvasPoint(POOL_HEAD_STRING_X - 18, POOL_FOOT_SPOT_Y, proj);
  const rackScreen = tableToCanvasPoint(POOL_TABLE_W * 0.75, POOL_FOOT_SPOT_Y, proj);

  assert.ok(
    cueScreen.y > rackScreen.y + 200,
    `Portrait mode must place Head-String/Break at BOTTOM (y=${cueScreen.y}) and Rack at TOP (y=${rackScreen.y})`,
  );
  assert.ok(Math.abs(cueScreen.x - rackScreen.x) < 0.01, 'Centerline X must align vertically');

  // Exact inverse round-trip check
  const samplePts = [
    { x: 180, y: 120 },
    { x: 690, y: 230 },
    { x: 840, y: 410 },
  ];
  for (const pt of samplePts) {
    const screen = tableToCanvasPoint(pt.x, pt.y, proj);
    const back = canvasToTablePoint(screen.x, screen.y, proj);
    assert.ok(Math.abs(back.x - pt.x) < 1e-6 && Math.abs(back.y - pt.y) < 1e-6);
  }
});

test('portrait cue strike trail emits zero particles in Landscape and spawns ephemeral wood + chalk motes behind cue in Portrait', () => {
  const pool = createCueTrailPool();
  let seed = 0.25;
  const deterministicRng = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };

  // Strict Landscape guard: 0 particles spawned for both initial strike and lunge wake
  const landscapeSpawned = emitPortraitCueStrikeParticles(pool, {
    isPortrait: false,
    cueX: 230,
    cueY: 230,
    angle: 0,
    power: 0.9,
    startPull: 70,
    tableSkin: 'classic',
    rng: deterministicRng,
  });
  const landscapeWake = emitPortraitCueLungeWake(pool, {
    isPortrait: false,
    cueX: 230,
    cueY: 230,
    angle: 0,
    tipDist: 28,
    power: 0.9,
    tableSkin: 'classic',
    rng: deterministicRng,
  });
  assert.equal(landscapeSpawned, 0);
  assert.equal(landscapeWake, 0);
  assert.equal(countActiveCueTrailParticles(pool), 0);

  // Portrait mode: emits both chalk dust and warm wood motes behind the cue ball along -cos(angle), -sin(angle)
  const portraitSpawned = emitPortraitCueStrikeParticles(pool, {
    isPortrait: true,
    cueX: 230,
    cueY: 230,
    angle: 0, // shooting toward +X -> cue stick lies behind at x < 230
    power: 0.85,
    startPull: 66,
    tableSkin: 'golden',
    rng: deterministicRng,
  });
  assert.ok(portraitSpawned >= 16, `Expected chalk + wood trail burst, got ${portraitSpawned}`);

  const wakeSpawned = emitPortraitCueLungeWake(pool, {
    isPortrait: true,
    cueX: 230,
    cueY: 230,
    angle: 0,
    tipDist: 32,
    power: 0.85,
    tableSkin: 'golden',
    rng: deterministicRng,
  });
  assert.equal(wakeSpawned, 2);

  const activeParticles = pool.filter((p) => p.active);
  const chalkParticles = activeParticles.filter((p) => p.kind === 'chalk');
  const woodParticles = activeParticles.filter((p) => p.kind === 'wood');
  assert.ok(chalkParticles.length >= 8, 'Expected chalk dust particles');
  assert.ok(woodParticles.length >= 6, 'Expected wood shaving particles');
  for (const p of activeParticles) {
    assert.ok(p.x < 230 - POOL_BALL_RADIUS, `Particle must spawn behind cue ball, got x=${p.x}`);
    assert.ok(p.life <= 0.5, `Trail particles must be ephemeral (<=0.5s), got life=${p.life}`);
  }

  // Advance simulation ~0.55s -> all ephemeral particles fade out cleanly to 0
  let remaining = activeParticles.length;
  for (let frame = 0; frame < 36; frame += 1) {
    remaining = stepCueTrailPool(pool, 1 / 60);
  }
  assert.equal(remaining, 0, 'All ephemeral trail particles should expire within 0.6s');

  // Re-emit and confirm clearCueTrailPool resets cleanly (e.g. orientation flip to Landscape)
  emitPortraitCueStrikeParticles(pool, {
    isPortrait: true,
    cueX: 230,
    cueY: 230,
    angle: 0,
    power: 0.7,
    startPull: 55,
    tableSkin: 'girly',
    rng: deterministicRng,
  });
  assert.ok(countActiveCueTrailParticles(pool) > 0);
  clearCueTrailPool(pool);
  assert.equal(countActiveCueTrailParticles(pool), 0);
});

test('pro cue strike computes quadratic 55-75ms snap, spin-biased 10-26px follow-through, 250ms fade, contact puff, and <=1.5px break punch', () => {
  // Smooth pullback returns 0 cleanly on cancel
  assert.equal(computeCuePullbackPx(0), 0);
  assert.ok(computeCuePullbackPx(1) >= 80);

  // Snap duration scales 55ms (100% power) to ~74ms (soft shot)
  const softSpec = computeCueStrikeSpec(0.1, 0, 0);
  const fullSpec = computeCueStrikeSpec(1.0, 0.5, 0);
  assert.ok(softSpec.snapDuration >= 0.07 && softSpec.snapDuration <= 0.076);
  assert.ok(Math.abs(fullSpec.snapDuration - 0.055) < 1e-6);
  assert.equal(fullSpec.fadeOutDuration, 0.25);
  assert.equal(softSpec.triggersCameraPunch, false);
  assert.equal(fullSpec.triggersCameraPunch, true);
  assert.ok(fullSpec.englishOffsetY > 0, 'Right English should offset cue tip laterally');

  // Topspin follow-through is punchier than Backspin/Draw, both strictly inside [10, 26]
  const topspinSpec = computeCueStrikeSpec(0.75, 0, 0.9);
  const backspinSpec = computeCueStrikeSpec(0.75, 0, -0.9);
  assert.ok(topspinSpec.followThroughDepth > backspinSpec.followThroughDepth + 3);
  assert.ok(topspinSpec.followThroughDepth >= 10 && topspinSpec.followThroughDepth <= 26);
  assert.ok(backspinSpec.followThroughDepth >= 10 && backspinSpec.followThroughDepth <= 26);

  // Quadratic acceleration check: at 50% of snapDuration, progress is 25% (u^2 = 0.25)
  const midSnap = sampleCueStrikeState(fullSpec, fullSpec.snapDuration * 0.5);
  assert.equal(midSnap.hasImpacted, false);
  const expectedMidOffset = fullSpec.startPull + (-7 - fullSpec.startPull) * 0.25;
  assert.ok(Math.abs(midSnap.strikeOffset - expectedMidOffset) < 0.01);

  // At impact -> hasImpacted becomes true; after follow-through + 250ms fade -> finished
  const atImpact = sampleCueStrikeState(fullSpec, fullSpec.snapDuration);
  assert.equal(atImpact.hasImpacted, true);
  assert.equal(atImpact.opacity, 1);

  const midFade = sampleCueStrikeState(
    fullSpec,
    fullSpec.snapDuration + fullSpec.followThroughDuration + 0.125,
  );
  assert.ok(midFade.opacity > 0.3 && midFade.opacity < 0.7);

  const done = sampleCueStrikeState(
    fullSpec,
    fullSpec.snapDuration + fullSpec.followThroughDuration + fullSpec.fadeOutDuration + 0.01,
  );
  assert.equal(done.finished, true);
  assert.equal(done.opacity, 0);

  // Hard-strike-only chalk dust wisp: 0 particles at power <= 0.70, tiny barely-visible wisp (4-6 motes, alpha <= 0.36) at power > 0.70
  let seed = 0.4;
  const rng = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const softPuff = createContactChalkPuff({
    cueX: 230,
    cueY: 230,
    angle: 0,
    power: 0.65,
    spinX: 0,
    rng,
  });
  assert.equal(softPuff.length, 0, 'Normal strikes (<=70%) must emit zero chalk particles');

  const puff = createContactChalkPuff({
    cueX: 230,
    cueY: 230,
    angle: 0,
    power: 0.9,
    spinX: 0.25,
    rng,
  });
  assert.ok(puff.length >= 4 && puff.length <= 6, `Expected 4-6 subtle chalk motes on hard strike, got ${puff.length}`);
  for (const mote of puff) {
    assert.ok(mote.alpha <= 0.36, `Chalk wisp must be barely visible (alpha <= 0.36), got ${mote.alpha}`);
  }
  let left = puff.length;
  for (let i = 0; i < 18; i += 1) {
    left = stepContactChalkPuff(puff, 1 / 60);
  }
  assert.equal(left, 0, 'Subtle chalk wisp should expire cleanly within ~260ms');

  // Subtle damped camera punch stays <= 1.5px and settles to 0 at 140ms
  const punchMid = sampleCameraPunchOffset({
    active: true,
    elapsed: 0.03,
    duration: POOL_BREAK_PUNCH_DURATION_S,
    dirX: 1,
    dirY: 0,
    amplitude: POOL_BREAK_PUNCH_MAX_PX,
  });
  assert.ok(Math.hypot(punchMid.x, punchMid.y) > 0.2 && Math.hypot(punchMid.x, punchMid.y) <= 1.5);
  const punchDone = sampleCameraPunchOffset({
    active: true,
    elapsed: POOL_BREAK_PUNCH_DURATION_S,
    duration: POOL_BREAK_PUNCH_DURATION_S,
    dirX: 1,
    dirY: 0,
    amplitude: POOL_BREAK_PUNCH_MAX_PX,
  });
  assert.equal(punchDone.x, 0);
  assert.equal(punchDone.y, 0);
});

test('poolAudio: ultra-dry oscillator-free ball clacks, -12dB/2ms/60ms compressor, <=0.30 master gain, ±0.65 stereo pan, >=14ms throttle, ±4% variance', () => {
  // Stereo pan mapping: Landscape uses table X, Portrait uses table Y, strictly clamped to [-0.65, +0.65]
  assert.equal(POOL_AUDIO_MAX_PAN, 0.65);
  assert.ok(Math.abs(computePoolStereoPan(0, 230, false) - -0.65) < 1e-6);
  assert.ok(Math.abs(computePoolStereoPan(POOL_TABLE_W / 2, 230, false)) < 1e-6);
  assert.ok(Math.abs(computePoolStereoPan(POOL_TABLE_W, 230, false) - 0.65) < 1e-6);

  assert.ok(Math.abs(computePoolStereoPan(460, 0, true) - -0.65) < 1e-6);
  assert.ok(Math.abs(computePoolStereoPan(460, POOL_TABLE_H / 2, true)) < 1e-6);
  assert.ok(Math.abs(computePoolStereoPan(460, POOL_TABLE_H, true) - 0.65) < 1e-6);

  // Organic ±4% variance
  assert.ok(Math.abs(organicVariance(() => 0) - 0.96) < 1e-6);
  assert.ok(Math.abs(organicVariance(() => 1) - 1.04) < 1e-6);

  // Unordered ball pair throttle (>= 14ms)
  assert.equal(POOL_AUDIO_PAIR_THROTTLE_MS, 14);
  assert.equal(makeBallPairKey(5, 2), '2:5');
  const throttleMap = new Map<string | number, number>();
  assert.equal(shouldTriggerThrottledEvent(throttleMap, '2:5', 100, POOL_AUDIO_PAIR_THROTTLE_MS), true);
  assert.equal(shouldTriggerThrottledEvent(throttleMap, '2:5', 110, POOL_AUDIO_PAIR_THROTTLE_MS), false);
  assert.equal(shouldTriggerThrottledEvent(throttleMap, '2:5', 115, POOL_AUDIO_PAIR_THROTTLE_MS), true);

  // Master gain cap strictly <= 0.30 & compressor settings
  assert.ok(POOL_AUDIO_MAX_GAIN <= 0.3);
  assert.equal(POOL_AUDIO_COMPRESSOR_THRESHOLD_DB, -12);
  assert.equal(POOL_AUDIO_COMPRESSOR_ATTACK_S, 0.002);
  assert.equal(POOL_AUDIO_COMPRESSOR_RELEASE_S, 0.06);

  // Mock Web Audio API to confirm DynamicsCompressorNode params, zero oscillators on playBallHit, and all sounds
  let compressorThreshold = 0;
  let compressorAttack = 0;
  let compressorRelease = 0;
  let createdPannerCount = 0;
  let oscillatorCount = 0;
  let bufferSourceCount = 0;
  let masterGainValue = 1;

  const makeParam = (onSet?: (v: number) => void) => ({
    setValueAtTime: (v: number) => onSet?.(v),
    linearRampToValueAtTime: () => {},
    exponentialRampToValueAtTime: () => {},
  });

  class MockAudioContext {
    currentTime = 0;
    sampleRate = 44100;
    state = 'running';
    destination = {};
    resume() {
      return Promise.resolve();
    }
    createDynamicsCompressor() {
      return {
        threshold: makeParam((v) => {
          compressorThreshold = v;
        }),
        knee: makeParam(),
        ratio: makeParam(),
        attack: makeParam((v) => {
          compressorAttack = v;
        }),
        release: makeParam((v) => {
          compressorRelease = v;
        }),
        connect: () => {},
      };
    }
    createGain() {
      return {
        gain: makeParam((v) => {
          if (v <= 0.3 && v >= 0.2) masterGainValue = v;
        }),
        connect: () => {},
      };
    }
    createStereoPanner() {
      createdPannerCount += 1;
      return {
        pan: makeParam(),
        connect: () => {},
      };
    }
    createBiquadFilter() {
      return {
        type: 'lowpass',
        frequency: makeParam(),
        Q: makeParam(),
        connect: () => {},
      };
    }
    createOscillator() {
      oscillatorCount += 1;
      return {
        type: 'sine',
        frequency: makeParam(),
        connect: () => {},
        start: () => {},
        stop: () => {},
      };
    }
    createBuffer(_ch: number, len: number) {
      const data = new Float32Array(len);
      return { getChannelData: () => data };
    }
    createBufferSource() {
      bufferSourceCount += 1;
      return {
        buffer: null,
        connect: () => {},
        start: () => {},
        stop: () => {},
      };
    }
  }

  const prevWindow = (globalThis as unknown as { window?: unknown }).window;
  (globalThis as unknown as { window: unknown }).window = { AudioContext: MockAudioContext };
  try {
    resetPoolAudioBusForTests();
    resetPoolAudioThrottles();

    // Verify playBallHit / playBallClack uses PURE noise transient + bandpass bursts (ZERO oscillators!)
    oscillatorCount = 0;
    bufferSourceCount = 0;
    assert.equal(playBallHit(620, 0.35, false, 0, 1, 1000), true);
    assert.equal(oscillatorCount, 0, 'Phenolic ball-to-ball clack MUST NOT use any melodic sine/triangle oscillator');
    assert.equal(bufferSourceCount, 3, 'Ball clack should fire 3ms high-pass transient + 2 inharmonic bandpass bursts');
    assert.equal(playBallClack(620, 0.35, false, 1, 0, 1008), false); // throttled < 14ms
    assert.equal(playBallClack(620, 0.35, false, 1, 0, 1016), true); // allowed >= 14ms

    playCueStrike(0.95, 0.4, -0.4, false);
    assert.equal(playCushionHit(420, -0.6, false, 2, 1000), true);
    assert.equal(playCushionBounce(420, -0.6, false, 2, 1005), false); // throttled
    assert.equal(playPocketJawKnock(310, 0.65, false, 3, 1000), true);
    assert.equal(playPocketBackWallThud(440, 0.65, false, 3, 1000), true);
    playPocketDrop(360, 0.65, false, false);
    playPoolWinChime(false);
    playPoolFoulCue(false);

    // Muted calls stay strictly silent
    assert.equal(playBallHit(800, 0, true, 4, 5, 2000), false);
    assert.equal(compressorThreshold, -12);
    assert.equal(compressorAttack, 0.002);
    assert.equal(compressorRelease, 0.06);
    assert.ok(masterGainValue <= 0.3, `Master gain must stay <= 0.30, got ${masterGainValue}`);
    assert.ok(createdPannerCount >= 7, 'Spatialized cues must use StereoPannerNode');
  } finally {
    resetPoolAudioBusForTests();
    if (prevWindow === undefined) {
      delete (globalThis as unknown as { window?: unknown }).window;
    } else {
      (globalThis as unknown as { window?: unknown }).window = prevWindow;
    }
  }
});

test('poolFullscreen targets documentElement, auto-locks landscape on mobile, falls back cleanly on iOS Safari, and provides pure FR/EN/AR labels', async () => {
  // 1. Native Android/Desktop path (targets documentElement)
  let requestedOnRoot = false;
  let exitedNative = false;
  const nativeDoc = {
    fullscreenElement: null as Element | null,
    fullscreenEnabled: true,
    documentElement: {
      requestFullscreen: async () => {
        requestedOnRoot = true;
        nativeDoc.fullscreenElement = {} as Element;
      },
    },
    exitFullscreen: async () => {
      exitedNative = true;
      nativeDoc.fullscreenElement = null;
    },
  };

  assert.equal(canUseNativeFullscreen(nativeDoc), true);
  assert.equal(isNativeFullscreenActive(nativeDoc), false);
  const mode = await safeRequestDocumentFullscreen(nativeDoc);
  assert.equal(mode, 'native');
  assert.equal(requestedOnRoot, true);
  assert.equal(isNativeFullscreenActive(nativeDoc), true);

  // Mobile touch viewport detection & orientation intelligence:
  // Pool (lockLandscape=true) auto-locks on mobile touch;
  // Parcheesi / Monopoly / MIRAGE (lockLandscape=false) keep current orientation!
  const mobileTouchWin = { innerWidth: 390, innerHeight: 844, navigator: { maxTouchPoints: 5 } };
  const desktopWin = { innerWidth: 1440, innerHeight: 900, navigator: { maxTouchPoints: 0 } };
  assert.equal(isMobileTouchViewport(mobileTouchWin), true);
  assert.equal(isMobileTouchViewport(desktopWin), false);
  assert.equal(shouldLockLandscapeForGame(true, mobileTouchWin), true);
  assert.equal(shouldLockLandscapeForGame(true, desktopWin), false);
  assert.equal(shouldLockLandscapeForGame(false, mobileTouchWin), false);
  assert.equal(shouldLockLandscapeForGame(false, desktopWin), false);

  let lockedTo = '';
  let unlocked = false;
  const mockScreen = {
    orientation: {
      lock: async (dir: string) => {
        lockedTo = dir;
      },
      unlock: () => {
        unlocked = true;
      },
    },
  };
  assert.equal(await safeLockLandscape(mockScreen), true);
  assert.equal(lockedTo, 'landscape');
  assert.equal(safeUnlockOrientation(mockScreen), true);
  assert.equal(unlocked, true);

  assert.equal(await safeExitDocumentFullscreen(nativeDoc), true);
  assert.equal(exitedNative, true);
  assert.equal(isNativeFullscreenActive(nativeDoc), false);

  // 2. iOS Safari / restricted iframe fallback path (no requestFullscreen or rejection)
  const iosDoc = {
    fullscreenElement: null,
    fullscreenEnabled: false,
    documentElement: {},
  };
  assert.equal(canUseNativeFullscreen(iosDoc), false);
  assert.equal(await safeRequestDocumentFullscreen(iosDoc), 'fallback');

  const rejectingDoc = {
    fullscreenElement: null,
    fullscreenEnabled: true,
    documentElement: {
      requestFullscreen: async () => {
        throw new Error('NotAllowedError');
      },
    },
  };
  assert.equal(await safeRequestDocumentFullscreen(rejectingDoc), 'fallback');

  // 3. Pure FR / EN / AR fullscreen localization strings
  assert.equal(TRANSLATIONS.en.poolFullscreenEnter, 'Fullscreen');
  assert.equal(TRANSLATIONS.en.poolFullscreenExit, 'Exit Fullscreen');
  assert.equal(TRANSLATIONS.fr.poolFullscreenEnter, 'Plein écran');
  assert.equal(TRANSLATIONS.fr.poolFullscreenExit, 'Quitter le plein écran');
  assert.equal(TRANSLATIONS.ar.poolFullscreenEnter, 'ملء الشاشة');
  assert.equal(TRANSLATIONS.ar.poolFullscreenExit, 'إنهاء ملء الشاشة');
});

test('120Hz fixed-timestep accumulator, sub-frame slerp interpolation, and C1 smoothstep rolling coast-to-stop', () => {
  assert.ok(Math.abs(POOL_FIXED_DT - 1 / 120) < 1e-9);
  assert.equal(POOL_FIXED_SUBSTEPS, 4);
  assert.equal(POOL_STOP_EPSILON, 2.0);

  const balls = hydratePoolBalls([{ id: 4, x: 200, y: 230, pocketed: false }]);
  const b = balls[0];
  b.vx = 140;
  b.vy = 0;
  b.wy = b.vx / POOL_BALL_RADIUS;
  b.wx = 0;

  capturePoolBallPreviousState(balls);
  assert.equal(b.prevX, 200);
  assert.equal(b.prevY, 230);
  assert.equal(b.prevQw, b.qw);

  // Step 4 ticks at 1/120s and verify sub-frame interpolation produces valid unit quaternion + midpoint basis
  for (let i = 0; i < 4; i += 1) {
    capturePoolBallPreviousState(balls);
    stepPoolSimulation(balls, POOL_FIXED_DT);
  }
  const qScratch = { qx: 0, qy: 0, qz: 0, qw: 1 };
  slerpBallQuaternionInto(
    qScratch,
    b.prevQx ?? 0,
    b.prevQy ?? 0,
    b.prevQz ?? 0,
    b.prevQw ?? 1,
    b.qx,
    b.qy,
    b.qz,
    b.qw,
    0.5,
  );
  const norm = Math.hypot(qScratch.qx, qScratch.qy, qScratch.qz, qScratch.qw);
  assert.ok(Math.abs(norm - 1) < 1e-5, `Interpolated quaternion must be unit length, got ${norm}`);

  const basisScratch = {
    ux: 1,
    uy: 0,
    uz: 0,
    vx: 0,
    vy: 1,
    vz: 0,
    nx: 0,
    ny: 0,
    nz: 1,
  };
  quatToBasis3x3Into(basisScratch, qScratch.qx, qScratch.qy, qScratch.qz, qScratch.qw);
  const basisLen = Math.hypot(basisScratch.nx, basisScratch.ny, basisScratch.nz);
  assert.ok(Math.abs(basisLen - 1) < 1e-5);

  // Coast cleanly to exact rest without oscillation under C1 smoothstep low-speed friction
  let prevSpeed = Math.hypot(b.vx, b.vy);
  let steps = 0;
  while (steps < 1200) {
    steps += 1;
    const moving = stepPoolSimulation(balls, POOL_FIXED_DT);
    const spd = Math.hypot(b.vx, b.vy);
    assert.ok(spd <= prevSpeed + 1e-4, `Rolling speed must monotonically taper down (${spd} > ${prevSpeed})`);
    prevSpeed = spd;
    if (!moving) break;
  }
  assert.equal(b.vx, 0);
  assert.equal(b.vy, 0);
  assert.ok(steps < 1200, 'Ball should glide smoothly to a full stop');
});

test('applyPoolPowerCurve preserves 0-5% cancel zone, linear landscape, and non-linear precision in portrait', () => {
  assert.equal(POOL_POWER_CANCEL_THRESHOLD, 0.05);
  assert.equal(POOL_POWER_HIGH_THRESHOLD, 0.9);

  // Inside 0-5% cancel zone passes through raw value smoothly for dimmed cancel preview
  assert.equal(applyPoolPowerCurve(0, false), 0);
  assert.equal(applyPoolPowerCurve(0.05, false), 0.05);
  assert.equal(applyPoolPowerCurve(0.03, true), 0.03);

  // Landscape maps linearly above cancel zone; Portrait compresses low end for fine touch precision
  const landscapeMid = applyPoolPowerCurve(0.4, false);
  const portraitMid = applyPoolPowerCurve(0.4, true);
  assert.ok(landscapeMid > portraitMid, `Portrait low-mid power (${portraitMid}) should be gentler than Landscape (${landscapeMid})`);
  assert.ok(Math.abs(applyPoolPowerCurve(1, false) - 1) < 1e-6);
  assert.ok(Math.abs(applyPoolPowerCurve(1, true) - 1) < 1e-6);
});

test('30-second shot clock timeout foul, call 8-ball pocket validation, and AI pocket calling', () => {
  assert.equal(POOL_DEFAULT_SHOT_CLOCK_SEC, 30);

  const state0 = createInitialPoolState(
    [
      { seat: 0, name: 'Alex', isAi: false },
      { seat: 1, name: 'Camille AI', isAi: true },
    ],
    { guideEnabled: true, tableSkin: 'classic', shotClockEnabled: true, callPocketEnabled: true },
    1000,
  );
  assert.equal(state0.shotClockEnabled, true);
  assert.equal(state0.callPocketEnabled, true);
  assert.equal(state0.calledPocketId, null);

  // Time foul at 0s -> increments Seat 0 fouls, resets streak, passes turn with Ball-in-Hand to Seat 1
  const timedOut = applyPoolTimeFoul(state0, 31_000);
  assert.equal(timedOut.phase, 'BALL_IN_HAND');
  assert.equal(timedOut.ballInHand, true);
  assert.equal(timedOut.turnSeat, 1);
  assert.equal(timedOut.lastEvent?.foulReason, 'timeout');
  assert.equal(timedOut.stats?.['0']?.fouls, 1);
  assert.equal(timedOut.stats?.['0']?.currentStreak, 0);

  // Set up Seat 0 shooting for the 8-Ball with Call Pocket ON
  const eightState = {
    ...state0,
    isBreakShot: false,
    turnSeat: 0 as const,
    groups: { '0': 'solids' as const, '1': 'stripes' as const },
    calledPocketId: 2, // Called top-right corner pocket
    balls: state0.balls.map((b) =>
      b.id >= 1 && b.id <= 7 ? { ...b, pocketed: true } : b,
    ),
  };
  assert.equal(isPlayerShootingForEight(eightState, 0), true);
  assert.equal(isPlayerShootingForEight(eightState, 1), false);

  // Sinking 8-Ball in WRONG pocket (pocket 0 instead of called pocket 2) -> immediate loss!
  const wrongPocketRes = evaluatePoolShotOutcome(
    eightState,
    {
      firstHitBallId: 8,
      cushionContactAfterFirstHit: true,
      cushionTouchedBallIds: [8],
      pocketedBallIds: [8],
      pocketedDetails: [{ ballId: 8, pocketIndex: 0, hitRailAfterCueContact: false }],
    },
    eightState.balls.map((b) => (b.id === 8 ? { ...b, pocketed: true } : b)),
    40_000,
  );
  assert.equal(wrongPocketRes.phase, 'GAME_OVER');
  assert.equal(wrongPocketRes.winnerSeat, 1);
  assert.equal(wrongPocketRes.winReason, 'opponent_wrong_pocket_eight');

  // Sinking 8-Ball in the CALLED pocket (pocket 2) -> clean win!
  const rightPocketRes = evaluatePoolShotOutcome(
    eightState,
    {
      firstHitBallId: 8,
      cushionContactAfterFirstHit: true,
      cushionTouchedBallIds: [8],
      pocketedBallIds: [8],
      pocketedDetails: [{ ballId: 8, pocketIndex: 2, hitRailAfterCueContact: false }],
    },
    eightState.balls.map((b) => (b.id === 8 ? { ...b, pocketed: true } : b)),
    41_000,
  );
  assert.equal(rightPocketRes.phase, 'GAME_OVER');
  assert.equal(rightPocketRes.winnerSeat, 0);
  assert.equal(rightPocketRes.winReason, 'eight_pocketed');

  // AI shooting for the 8-Ball automatically selects & calls its target pocket (0..5)
  const pocket = POOL_POCKETS[2];
  const aiEightState = {
    ...eightState,
    turnSeat: 1 as const,
    calledPocketId: null,
    balls: eightState.balls.map((b) => {
      if (b.id === 0) return { ...b, x: pocket.x - 190, y: pocket.y + 190, pocketed: false };
      if (b.id === 8) return { ...b, x: pocket.x - 85, y: pocket.y + 85, pocketed: false };
      return { ...b, pocketed: true };
    }),
  };
  const aiShot = computeAiPoolShot(aiEightState, 50_000);
  assert.equal(aiShot.calledPocketId, 2, `AI should auto-call target pocket 2 for 8-ball, got ${aiShot.calledPocketId}`);
});

test('skill badges (bank, combo, hot streak, run out), post-match accuracy stats, and winner-stays queue rotation', () => {
  const base = createInitialPoolState(
    [
      { seat: 0, name: 'Alex', isAi: false },
      { seat: 1, name: 'Sam', isAi: false },
    ],
    { guideEnabled: true, tableSkin: 'classic', callPocketEnabled: false, queue: ['2', '3'] },
    1000,
  );
  assert.deepEqual(base.queue, ['2', '3']);

  // Set up Solids vs Stripes for Seat 0
  let s: PoolState = {
    ...base,
    isBreakShot: false,
    groups: { '0': 'solids', '1': 'stripes' },
  };

  // 1. Bank Shot badge (ball hits cushion after cue contact before dropping)
  s = evaluatePoolShotOutcome(
    s,
    {
      firstHitBallId: 1,
      cushionContactAfterFirstHit: true,
      cushionTouchedBallIds: [1],
      pocketedBallIds: [1],
      pocketedDetails: [{ ballId: 1, pocketIndex: 2, hitRailAfterCueContact: true }],
    },
    s.balls.map((b) => (b.id === 1 ? { ...b, pocketed: true } : b)),
    2000,
  );
  assert.equal(s.lastBadge?.kind, 'bank');
  assert.equal(s.stats?.['0']?.shotsTaken, 1);
  assert.equal(s.stats?.['0']?.legalPots, 1);
  assert.equal(computePlayerAccuracyPct(s.stats?.['0']), 100);

  // 2. Combo Shot badge (first hit solid 2, pocketed solid 3)
  s = evaluatePoolShotOutcome(
    s,
    {
      firstHitBallId: 2,
      cushionContactAfterFirstHit: false,
      cushionTouchedBallIds: [],
      pocketedBallIds: [3],
      pocketedDetails: [{ ballId: 3, pocketIndex: 5, hitRailAfterCueContact: false }],
    },
    s.balls.map((b) => (b.id === 3 ? { ...b, pocketed: true } : b)),
    3000,
  );
  assert.equal(s.lastBadge?.kind, 'combo');
  assert.equal(s.stats?.['0']?.currentStreak, 2);

  // 3. Hot Streak x3 badge on 3rd consecutive pot
  s = evaluatePoolShotOutcome(
    s,
    {
      firstHitBallId: 2,
      cushionContactAfterFirstHit: false,
      cushionTouchedBallIds: [],
      pocketedBallIds: [2],
      pocketedDetails: [{ ballId: 2, pocketIndex: 0, hitRailAfterCueContact: false }],
    },
    s.balls.map((b) => (b.id === 2 ? { ...b, pocketed: true } : b)),
    4000,
  );
  assert.equal(s.lastBadge?.kind, 'streak');
  assert.equal(s.lastBadge?.count, 3);
  assert.equal(s.stats?.['0']?.bestStreak, 3);

  // 4. Run Out badge when finishing remaining balls + 8-ball in a single continuous visit (visitPots >= 3)
  const readyForRunOut = {
    ...s,
    visitPots: 4,
    balls: s.balls.map((b) => (b.id >= 1 && b.id <= 7 ? { ...b, pocketed: true } : b)),
  };
  const runOutWin = evaluatePoolShotOutcome(
    readyForRunOut,
    {
      firstHitBallId: 8,
      cushionContactAfterFirstHit: true,
      cushionTouchedBallIds: [8],
      pocketedBallIds: [8],
      pocketedDetails: [{ ballId: 8, pocketIndex: 3, hitRailAfterCueContact: false }],
    },
    readyForRunOut.balls.map((b) => (b.id === 8 ? { ...b, pocketed: true } : b)),
    5000,
  );
  assert.equal(runOutWin.phase, 'GAME_OVER');
  assert.equal(runOutWin.lastBadge?.kind, 'run_out');

  // 5. Winner Stays queue rotation for 4-player room:
  // Winner (seat 0) stays at Seat 1, Loser (seat 1) moves to back of queue, seat 2 enters Seat 2
  const rot1 = computeNextChallengerRotation(runOutWin, [0, 1, 2, 3]);
  assert.deepEqual(rot1.playerSeats, [0, 2]);
  assert.deepEqual(rot1.queue, ['3', '1']);

  // Second match: challenger seat 2 wins -> seat 2 stays Seat 1, seat 0 goes to back of queue, seat 3 enters Seat 2
  const rot2 = computeNextChallengerRotation(
    {
      ...runOutWin,
      playerSeats: rot1.playerSeats,
      queue: rot1.queue,
      winnerSeat: 2,
    },
    [0, 1, 2, 3],
  );
  assert.deepEqual(rot2.playerSeats, [2, 3]);
  assert.deepEqual(rot2.queue, ['1', '0']);
});

test('shot clock audio tick guards strictly to 1..5s unmuted and all new FR/EN/AR keys are pure and complete', () => {
  assert.equal(playShotClockTick(6, false), false);
  assert.equal(playShotClockTick(0, false), false);
  assert.equal(playShotClockTick(3, true), false);

  const requiredKeys = [
    'poolWinSubWrongPocketEight',
    'poolShotClockLabel',
    'poolShotClockOn',
    'poolShotClockOff',
    'poolCallPocketLabel',
    'poolCallPocketPrompt',
    'poolCallPocketSelected',
    'poolTimeFoul',
    'poolBadgeStreak',
    'poolBadgeBank',
    'poolBadgeCombo',
    'poolBadgeRunOut',
    'poolStatAccuracy',
    'poolStatBestStreak',
    'poolStatFouls',
    'poolNextChallengerBtn',
    'poolQueueNextUp',
    'poolPowerCancelHint',
  ] as const;

  for (const key of requiredKeys) {
    assert.ok(TRANSLATIONS.en[key].trim().length > 0, `Missing EN translation for ${key}`);
    assert.ok(TRANSLATIONS.fr[key].trim().length > 0, `Missing FR translation for ${key}`);
    assert.ok(TRANSLATIONS.ar[key].trim().length > 0, `Missing AR translation for ${key}`);
    // Arabic strings must contain Arabic characters and ZERO Latin words
    assert.ok(/[\u0600-\u06FF]/.test(TRANSLATIONS.ar[key]), `AR key ${key} must contain Arabic script`);
    assert.equal(/[A-Za-z]/.test(TRANSLATIONS.ar[key]), false, `AR key ${key} must have ZERO mixed Latin letters: ${TRANSLATIONS.ar[key]}`);
  }
});

test('rack micro-imperfections, non-symmetric off-center cue spawn, and pre-break kitchen clamping', () => {
  const rackA = createLegalRackBalls(10101);
  const rackB = createLegalRackBalls(20202);
  const rackA2 = createLegalRackBalls(10101);

  // Same seed produces bit-identical rack; different seeds shuffle balls & micro-offsets
  assert.deepEqual(rackA, rackA2);
  assert.notDeepEqual(rackA, rackB);

  for (const rack of [rackA, rackB]) {
    assert.equal(rack.length, 16);
    assert.equal(rack[0].id, 0);
    assert.equal(rack[5].id, 8, '8-Ball must always sit dead center of row 3');

    // Back corners MUST be opposite groups (one solid, one stripe)
    const c1 = getPoolBallGroup(rack[11].id);
    const c2 = getPoolBallGroup(rack[15].id);
    assert.ok(
      (c1 === 'solids' && c2 === 'stripes') || (c1 === 'stripes' && c2 === 'solids'),
      `Expected opposite groups in back corners, got ${c1} & ${c2}`,
    );

    // Off-center non-symmetric cue ball spawn behind the head string (~12% of table width ≈ 55px)
    assert.ok(rack[0].x <= POOL_HEAD_STRING_X - POOL_BALL_RADIUS + 0.1);
    assert.ok(
      Math.abs(rack[0].y - POOL_FOOT_SPOT_Y) >= 40,
      `Cue ball should spawn meaningfully off center axis, got y=${rack[0].y}`,
    );

    // Zero initial overlaps across all 15 racked balls (strict >= 2*R + 0.14px clearance)
    for (let i = 1; i < rack.length; i += 1) {
      for (let j = i + 1; j < rack.length; j += 1) {
        const d = Math.hypot(rack[i].x - rack[j].x, rack[i].y - rack[j].y);
        assert.ok(
          d >= POOL_BALL_RADIUS * 2 + 0.14,
          `Racked balls ${rack[i].id} & ${rack[j].id} too close: dist=${d.toFixed(3)}`,
        );
      }
    }
  }

  // Initial pool state enables pre-break kitchen placement & angles initial aim toward apex ball
  const state = createInitialPoolState(
    [
      { seat: 0, name: 'Alex', isAi: false },
      { seat: 1, name: 'Sam', isAi: false },
    ],
    { guideEnabled: true, tableSkin: 'classic', rackSeed: 77777 },
    1000,
  );
  assert.equal(state.isBreakShot, true);
  assert.equal(state.ballInHand, true);
  assert.equal(state.ballInHandBehindHeadString, true);
  const expectedApexAngle = Math.atan2(
    state.balls[1].y - state.balls[0].y,
    state.balls[1].x - state.balls[0].x,
  );
  assert.ok(
    Math.abs((state.aim?.angle ?? 0) - expectedApexAngle) < 0.002,
    'Initial break aim must point from off-center cue spawn cleanly toward apex ball',
  );

  // Attempting to drag past head string before break clamps strictly inside kitchen
  const clampedKitchen = findSafeCueBallPlacement(state.balls, 520, 120, true);
  assert.ok(clampedKitchen.x <= POOL_HEAD_STRING_X - POOL_BALL_RADIUS + 0.1);
});

test('seeded break dispersion is 100% deterministic for multiplayer sync and eliminates the predictable magic break', () => {
  const rack = createLegalRackBalls(424242);
  const cue = rack[0];
  const apex = rack[1];
  const aimAngle = Math.atan2(apex.y - cue.y, apex.x - cue.x);

  const shotA = {
    shotId: 1,
    shooterSeat: 0 as const,
    angle: aimAngle,
    power: 1.0,
    spinX: 0,
    spinY: 0,
    cueX: cue.x,
    cueY: cue.y,
    timestamp: 1000,
    isBreakShot: true,
    breakSeed: 987654321,
  };

  // Identical rack + breakSeed -> bit-identical simulation on both Host & Guest!
  const sim1 = simulateShotToRest(rack, shotA);
  const sim2 = simulateShotToRest(rack, shotA);
  assert.deepEqual(sim1.balls, sim2.balls);
  assert.deepEqual(sim1.telemetry, sim2.telemetry);

  // Different breakSeed on same rack -> visibly distinct cluster dispersion
  const simDiffSeed = simulateShotToRest(rack, { ...shotA, breakSeed: 123456789 });
  let totalPosDiff = 0;
  for (let i = 0; i < sim1.balls.length; i += 1) {
    totalPosDiff += Math.hypot(
      sim1.balls[i].x - simDiffSeed.balls[i].x,
      sim1.balls[i].y - simDiffSeed.balls[i].y,
    );
  }
  assert.ok(
    totalPosDiff > 25,
    `Different breakSeed should disperse cluster differently, totalPosDiff=${totalPosDiff.toFixed(1)}`,
  );

  // Across 12 independent matches at default aim & 100% power, green ball (#6) is NOT predictably pocketed every time
  let greenPocketCount = 0;
  for (let i = 0; i < 12; i += 1) {
    const matchSeed = 10007 + i * 7919;
    const r = createLegalRackBalls(matchSeed);
    const angle = Math.atan2(r[1].y - r[0].y, r[1].x - r[0].x);
    const res = simulateShotToRest(r, {
      shotId: 1,
      shooterSeat: 0,
      angle,
      power: 1.0,
      spinX: 0,
      spinY: 0,
      cueX: r[0].x,
      cueY: r[0].y,
      timestamp: 1000 + i,
      isBreakShot: true,
      breakSeed: matchSeed ^ 0x55aa55aa,
    });
    if (res.telemetry.pocketedBallIds.includes(6)) {
      greenPocketCount += 1;
    }
  }
  assert.ok(
    greenPocketCount < 10,
    `Eliminating magic break: green ball #6 should NOT drop on almost every break (dropped ${greenPocketCount}/12)`,
  );
});

test('strict open-table break rule: pocketing balls on legal break keeps turn AND keeps table Open until next non-break shot', () => {
  const state0 = createInitialPoolState(
    [
      { seat: 0, name: 'Alex', isAi: false },
      { seat: 1, name: 'Sam', isAi: false },
    ],
    { guideEnabled: true, tableSkin: 'classic', rackSeed: 55555 },
    1000,
  );

  // Seat 0 legally pockets solid #6 (green ball) on the break without fouling
  const afterBreakPot = evaluatePoolShotOutcome(
    state0,
    {
      firstHitBallId: state0.balls[1].id,
      cushionContactAfterFirstHit: true,
      cushionTouchedBallIds: [2, 6, 10, 14],
      pocketedBallIds: [6],
      pocketedDetails: [{ ballId: 6, pocketIndex: 2, hitRailAfterCueContact: false }],
    },
    state0.balls.map((b) => (b.id === 6 ? { ...b, pocketed: true } : b)),
    2000,
  );

  // Shooter keeps turn, break phase ends, and table STRICTLY remains Open!
  assert.equal(afterBreakPot.turnSeat, 0);
  assert.equal(afterBreakPot.isBreakShot, false);
  assert.equal(afterBreakPot.ballInHand, false);
  assert.equal(afterBreakPot.groups['0'], null, 'Table must stay Open for Seat 0 after break pot');
  assert.equal(afterBreakPot.groups['1'], null, 'Table must stay Open for Seat 1 after break pot');

  // Subsequent non-break shot: Seat 0 chooses and legally pockets Stripe #12 -> NOW assigned Stripes!
  const afterNextShot = evaluatePoolShotOutcome(
    afterBreakPot,
    {
      firstHitBallId: 12,
      cushionContactAfterFirstHit: true,
      cushionTouchedBallIds: [12],
      pocketedBallIds: [12],
      pocketedDetails: [{ ballId: 12, pocketIndex: 5, hitRailAfterCueContact: false }],
    },
    afterBreakPot.balls.map((b) => (b.id === 12 ? { ...b, pocketed: true } : b)),
    3000,
  );

  assert.equal(afterNextShot.turnSeat, 0);
  assert.equal(afterNextShot.groups['0'], 'stripes');
  assert.equal(afterNextShot.groups['1'], 'solids');
});

test('official 8-ball on break re-spots cleanly on foot spot without instant win/loss, handles scratch, and avoids overlap', () => {
  const initial = createInitialPoolState(
    [
      { seat: 0, name: 'Host', isAi: false },
      { seat: 1, name: 'Guest', isAi: false },
    ],
    { guideEnabled: true, tableSkin: 'classic', rackSeed: 88888 },
    1000,
  );

  // Move all balls slightly away from foot spot except ball 2 occupying exact foot spot to test nudging!
  const restingAfterBreak = initial.balls.map((b) => {
    if (b.id === 8) return { ...b, pocketed: true };
    if (b.id === 2) return { ...b, x: POOL_FOOT_SPOT_X, y: POOL_FOOT_SPOT_Y, pocketed: false };
    return { ...b, x: 180 + b.id * 28, y: 110, pocketed: false };
  });

  // 1. Clean 8-ball pocketed on break -> re-spotted, shooter keeps turn, table stays OPEN, no GAME_OVER
  const cleanRes = evaluatePoolShotOutcome(
    initial,
    {
      firstHitBallId: 1,
      cushionContactAfterFirstHit: true,
      cushionTouchedBallIds: [1, 2, 8],
      pocketedBallIds: [8],
      pocketedDetails: [{ ballId: 8, pocketIndex: 2, hitRailAfterCueContact: false }],
    },
    restingAfterBreak,
    2000,
  );
  assert.equal(cleanRes.phase, 'AIMING');
  assert.equal(cleanRes.winnerSeat, null);
  assert.equal(cleanRes.turnSeat, 0);
  assert.equal(cleanRes.isBreakShot, false);
  assert.equal(cleanRes.ballInHand, false);
  assert.equal(cleanRes.groups['0'], null);
  assert.equal(cleanRes.groups['1'], null);
  assert.equal(cleanRes.lastEvent?.kind, 'eight_respot');
  assert.equal(cleanRes.pocketedOrder.includes(8), false);

  const respotted8 = cleanRes.balls.find((b) => b.id === 8)!;
  const blocker2 = cleanRes.balls.find((b) => b.id === 2)!;
  assert.equal(respotted8.pocketed, false);
  assert.ok(
    Math.hypot(respotted8.x - blocker2.x, respotted8.y - blocker2.y) >= POOL_BALL_RADIUS * 2 + 1,
    'Re-spotted 8-ball must not overlap ball occupying the foot spot',
  );

  // 2. 8-ball + cue ball scratch on break -> re-spots 8-ball AND awards opponent Ball-in-Hand (no instant loss)
  const scratchRes = evaluatePoolShotOutcome(
    initial,
    {
      firstHitBallId: 1,
      cushionContactAfterFirstHit: true,
      cushionTouchedBallIds: [1, 8],
      pocketedBallIds: [8, 0],
      pocketedDetails: [{ ballId: 8, pocketIndex: 2, hitRailAfterCueContact: false }],
    },
    restingAfterBreak.map((b) => (b.id === 0 ? { ...b, pocketed: true } : b)),
    3000,
  );
  assert.equal(scratchRes.phase, 'BALL_IN_HAND');
  assert.equal(scratchRes.winnerSeat, null);
  assert.equal(scratchRes.turnSeat, 1);
  assert.equal(scratchRes.ballInHand, true);
  assert.equal(scratchRes.ballInHandBehindHeadString, false);
  assert.equal(scratchRes.isBreakShot, false);
  assert.equal(scratchRes.balls.find((b) => b.id === 8)?.pocketed, false);
  assert.equal(scratchRes.balls.find((b) => b.id === 0)?.pocketed, false);
  assert.equal(scratchRes.lastEvent?.foulReason, 'scratch');

  // Direct respotPoolBall check on empty foot spot -> lands exactly on foot spot
  const openSpotBalls = initial.balls.map((b) =>
    b.id === 8 ? { ...b, pocketed: true } : { ...b, x: 100 + b.id * 22, y: 80, pocketed: false },
  );
  const respotted = respotPoolBall(openSpotBalls, 8);
  const eight = respotted.find((b) => b.id === 8)!;
  assert.equal(eight.pocketed, false);
  assert.equal(eight.x, POOL_FOOT_SPOT_X);
  assert.equal(eight.y, POOL_FOOT_SPOT_Y);
});

test('isLegalPoolTargetBall enforces Forbidden Target Sign (⊘) legality across break, open, assigned, and 8-ball states', () => {
  const base = createInitialPoolState(
    [
      { seat: 0, name: 'Host', isAi: false },
      { seat: 1, name: 'Guest', isAi: false },
    ],
    { guideEnabled: true, tableSkin: 'classic', rackSeed: 12345 },
    1000,
  );

  // 1. Break shot: every object ball 1..15 is legal (including 8-ball); cue ball 0 is false
  assert.equal(isLegalPoolTargetBall(base, 0, 0), false);
  for (let id = 1; id <= 15; id += 1) {
    assert.equal(isLegalPoolTargetBall(base, 0, id), true, `Break shot should allow ball #${id}`);
  }

  // 2. Post-break open table: 1..7 and 9..15 legal; 8-ball FORBIDDEN
  const openState = { ...base, isBreakShot: false };
  for (let id = 1; id <= 7; id += 1) {
    assert.equal(isLegalPoolTargetBall(openState, 0, id), true);
  }
  for (let id = 9; id <= 15; id += 1) {
    assert.equal(isLegalPoolTargetBall(openState, 0, id), true);
  }
  assert.equal(isLegalPoolTargetBall(openState, 0, 8), false, '8-ball is forbidden on post-break open table');

  // 3. Assigned group (Seat 0 = solids, Seat 1 = stripes) with balls remaining
  const assignedState = {
    ...openState,
    groups: { '0': 'solids' as const, '1': 'stripes' as const },
  };
  assert.equal(isLegalPoolTargetBall(assignedState, 0, 3), true);
  assert.equal(isLegalPoolTargetBall(assignedState, 0, 11), false, 'Opponent stripe is forbidden for solids player');
  assert.equal(isLegalPoolTargetBall(assignedState, 0, 8), false, '8-ball is forbidden while solids remain');
  assert.equal(isLegalPoolTargetBall(assignedState, 1, 11), true);
  assert.equal(isLegalPoolTargetBall(assignedState, 1, 3), false, 'Opponent solid is forbidden for stripes player');

  // 4. Assigned group cleared (Seat 0 has 0 solids left -> shooting for 8-ball)
  const clearedState = {
    ...assignedState,
    balls: assignedState.balls.map((b) => (b.id >= 1 && b.id <= 7 ? { ...b, pocketed: true } : b)),
  };
  assert.equal(isLegalPoolTargetBall(clearedState, 0, 8), true, '8-ball becomes legal once group cleared');
  assert.equal(isLegalPoolTargetBall(clearedState, 0, 12), false, 'Opponent stripes remain forbidden when on 8-ball');
});

test('isCueBallPlacementValid validates cushion margins, head-string kitchen, and non-overlap clearance', () => {
  const balls = [
    { id: 0, x: 200, y: 200, pocketed: false },
    { id: 4, x: 420, y: 230, pocketed: false },
  ];
  assert.equal(isCueBallPlacementValid(balls, 200, 200, false), true);
  assert.equal(isCueBallPlacementValid(balls, 420, 230, false), false, 'Direct overlap with ball 4 must be invalid');
  assert.equal(isCueBallPlacementValid(balls, 420 + POOL_BALL_RADIUS, 230, false), false, 'Partial overlap must be invalid');
  assert.equal(isCueBallPlacementValid(balls, 5, 230, false), false, 'Inside cushion margin must be invalid');
  assert.equal(isCueBallPlacementValid(balls, POOL_HEAD_STRING_X + 20, 230, true), false, 'Past head string must be invalid on break');
  assert.equal(isCueBallPlacementValid(balls, POOL_HEAD_STRING_X - POOL_BALL_RADIUS - 5, 230, true), true);
});

test('multi-turn switching alternates cleanly between players and never locks on a single player', () => {
  let state = createInitialPoolState(
    [
      { seat: 0, name: 'Host', isAi: false },
      { seat: 1, name: 'Guest', isAi: false },
    ],
    { guideEnabled: true, tableSkin: 'classic', rackSeed: 40404 },
    1000,
  );
  assert.equal(state.turnSeat, 0);
  assert.equal(state.shotCount, 0);

  // Turn 1: Host dry break -> switches to Guest (seat 1)
  state = evaluatePoolShotOutcome(
    state,
    {
      firstHitBallId: 1,
      cushionContactAfterFirstHit: true,
      cushionTouchedBallIds: [1, 2, 3, 4],
      pocketedBallIds: [],
      pocketedDetails: [],
    },
    state.balls,
    2000,
  );
  assert.equal(state.turnSeat, 1, 'Dry break must pass turn to Guest');
  assert.equal(state.shotCount, 1);
  assert.equal(state.ballInHand, false);

  // Turn 2: Guest pockets both stripe #11 first and solid #2 on open table -> assigned STRIPES & keeps turn!
  state = evaluatePoolShotOutcome(
    state,
    {
      firstHitBallId: 11,
      cushionContactAfterFirstHit: true,
      cushionTouchedBallIds: [11],
      pocketedBallIds: [11, 2],
      pocketedDetails: [
        { ballId: 11, pocketIndex: 2, hitRailAfterCueContact: false },
        { ballId: 2, pocketIndex: 5, hitRailAfterCueContact: false },
      ],
    },
    state.balls.map((b) => (b.id === 11 || b.id === 2 ? { ...b, pocketed: true } : b)),
    3000,
  );
  assert.equal(state.turnSeat, 1, 'Guest keeps turn after legal open-table pot');
  assert.equal(state.groups['1'], 'stripes');
  assert.equal(state.groups['0'], 'solids');
  assert.equal(state.shotCount, 2);

  // Turn 3: Guest hits Host solid #3 first -> wrong_ball foul -> Host gets turn + Ball-in-Hand!
  state = evaluatePoolShotOutcome(
    state,
    {
      firstHitBallId: 3,
      cushionContactAfterFirstHit: true,
      cushionTouchedBallIds: [3],
      pocketedBallIds: [],
      pocketedDetails: [],
    },
    state.balls,
    4000,
  );
  assert.equal(state.turnSeat, 0, 'Foul must pass turn back to Host');
  assert.equal(state.ballInHand, true);
  assert.equal(state.phase, 'BALL_IN_HAND');
  assert.equal(state.lastEvent?.foulReason, 'wrong_ball');
  assert.equal(state.shotCount, 3);

  // Turn 4: Host misses cleanly -> switches back to Guest without Ball-in-Hand!
  state = evaluatePoolShotOutcome(
    state,
    {
      firstHitBallId: 4,
      cushionContactAfterFirstHit: true,
      cushionTouchedBallIds: [4],
      pocketedBallIds: [],
      pocketedDetails: [],
    },
    state.balls,
    5000,
  );
  assert.equal(state.turnSeat, 1, 'Clean miss must pass turn back to Guest');
  assert.equal(state.ballInHand, false);
  assert.equal(state.phase, 'AIMING');
  assert.equal(state.shotCount, 4);
});

test('new pool foul, re-spot, and Ball-in-Hand confirmation translations are pure FR/EN/AR with zero Latin leakage in AR', () => {
  const newKeys = [
    'poolBallInHandHint',
    'poolPlaceConfirm',
    'poolPlaceInvalid',
    'poolFoulNoHit',
    'poolFoulWrongBall',
    'poolFoulNoRail',
    'poolFoulIllegalBreak',
    'poolEightRespot',
    'poolWaitingTurn',
  ] as const;

  for (const key of newKeys) {
    assert.ok(TRANSLATIONS.fr[key].trim().length > 0, `Missing FR key ${key}`);
    assert.ok(TRANSLATIONS.en[key].trim().length > 0, `Missing EN key ${key}`);
    assert.ok(TRANSLATIONS.ar[key].trim().length > 0, `Missing AR key ${key}`);
    assert.ok(/[\u0600-\u06FF]/.test(TRANSLATIONS.ar[key]), `AR key ${key} must contain Arabic script`);
    assert.equal(/[A-Za-z]/.test(TRANSLATIONS.ar[key]), false, `AR key ${key} must have ZERO Latin letters: ${TRANSLATIONS.ar[key]}`);
  }
});

test('Ball-in-Hand placement rejects pockets & active object balls, confirms cleanly even on the 8-Ball, and unlocks aiming', () => {
  const base = createInitialPoolState(
    [
      { seat: 0, name: 'Chef', isAi: false },
      { seat: 1, name: 'Camille IA', isAi: true },
    ],
    { guideEnabled: true, tableSkin: 'classic', callPocketEnabled: true, rackSeed: 8888 },
    1000,
  );

  // Simulate end-game: Human (seat 0, solids) cleared all 7 solids and is on the 8-Ball;
  // Camille IA (seat 1, stripes) commits a scratch foul on its turn!
  const endGameBalls = base.balls.map((b) => {
    if (b.id === 0) return { ...b, x: 240, y: 230, pocketed: true };
    if (b.id === 8) return { ...b, x: 560, y: 230, pocketed: false };
    if (b.id === 12) return { ...b, x: 640, y: 150, pocketed: false };
    return { ...b, pocketed: true };
  });

  const beforeAiFoul: PoolState = {
    ...base,
    isBreakShot: false,
    ballInHand: false,
    ballInHandBehindHeadString: false,
    turnSeat: 1,
    groups: { '0': 'solids', '1': 'stripes' },
    balls: endGameBalls,
    shotCount: 14,
  };

  const afterAiScratch = evaluatePoolShotOutcome(
    beforeAiFoul,
    {
      firstHitBallId: 12,
      cushionContactAfterFirstHit: true,
      cushionTouchedBallIds: [12],
      pocketedBallIds: [0],
      pocketedDetails: [],
    },
    endGameBalls,
    5000,
  );

  assert.equal(afterAiScratch.turnSeat, 0, 'AI scratch must immediately pass turn to human');
  assert.equal(afterAiScratch.phase, 'BALL_IN_HAND');
  assert.equal(afterAiScratch.ballInHand, true);
  assert.equal(afterAiScratch.ballInHandBehindHeadString, false);
  assert.equal(isPlayerShootingForEight(afterAiScratch, 0), true);
  const restoredCue = afterAiScratch.balls.find((b) => b.id === 0);
  assert.ok(restoredCue && !restoredCue.pocketed, 'Scratched cue ball must be restored on table');

  // Invalid spots: overlapping the 8-Ball OR inside a corner pocket MUST be rejected!
  assert.equal(isCueBallPlacementValid(afterAiScratch.balls, 560, 230, false), false);
  assert.equal(
    isCueBallPlacementValid(afterAiScratch.balls, POOL_POCKETS[0].x + 2, POOL_POCKETS[0].y + 2, false),
    false,
  );
  assert.equal(
    confirmPoolBallInHandPlacement(afterAiScratch, 0, 560, 230, 0, 5100),
    null,
    'Must refuse confirming an overlapping cue ball position',
  );
  assert.equal(
    confirmPoolBallInHandPlacement(afterAiScratch, 1, 300, 230, 0, 5100),
    null,
    'Opponent cannot confirm active player Ball-in-Hand',
  );

  // Confirming on a clear felt spot immediately unlocks aiming & locks coordinates!
  const confirmed = confirmPoolBallInHandPlacement(afterAiScratch, 0, 340, 210, 0.15, 5200);
  assert.ok(confirmed, 'Valid Ball-in-Hand confirmation on 8-Ball must succeed');
  assert.equal(confirmed.phase, 'AIMING');
  assert.equal(confirmed.ballInHand, false);
  assert.equal(confirmed.ballInHandBehindHeadString, false);
  assert.equal(confirmed.turnSeat, 0);
  assert.equal(confirmed.stateVersion, afterAiScratch.stateVersion + 1);
  const placedCue = confirmed.balls.find((b) => b.id === 0);
  assert.equal(placedCue?.x, 340);
  assert.equal(placedCue?.y, 210);
  assert.equal(placedCue?.pocketed, false);

  // Conversely: if human fouls against Camille IA, AI receives Ball-in-Hand and auto-computes a legal placement & shot!
  const afterHumanFoul = evaluatePoolShotOutcome(
    confirmed,
    {
      firstHitBallId: null,
      cushionContactAfterFirstHit: false,
      cushionTouchedBallIds: [],
      pocketedBallIds: [],
      pocketedDetails: [],
    },
    confirmed.balls,
    5500,
  );
  assert.equal(afterHumanFoul.turnSeat, 1);
  assert.equal(afterHumanFoul.ballInHand, true);
  assert.equal(afterHumanFoul.phase, 'BALL_IN_HAND');
  const aiShot = computeAiPoolShot(afterHumanFoul, 5600);
  assert.equal(aiShot.shooterSeat, 1);
  assert.equal(
    isCueBallPlacementValid(afterHumanFoul.balls, aiShot.cueX, aiShot.cueY, false),
    true,
    'Camille IA must automatically choose a legal non-overlapping Ball-in-Hand spot',
  );
});
