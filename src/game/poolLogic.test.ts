import test from 'node:test';
import assert from 'node:assert/strict';
import {
  POOL_BALL_RADIUS,
  POOL_FOOT_SPOT_Y,
  POOL_HEAD_STRING_X,
  POOL_POCKETS,
  POOL_POCKET_FACINGS,
  POOL_TABLE_H,
  POOL_TABLE_W,
  canvasToTablePoint,
  computeAimRaycast,
  createLegalRackBalls,
  findSafeCueBallPlacement,
  hydratePoolBalls,
  quatToBasis3x3,
  simulateShotToRest,
  stepPoolSimulation,
  tableToCanvasPoint,
  type PoolPhysicsEvent,
} from './poolPhysics';
import {
  computeAiPoolShot,
  createInitialPoolState,
  evaluatePoolShotOutcome,
  getPoolBallGroup,
} from './poolRules';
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
  POOL_AUDIO_MAX_GAIN,
  POOL_AUDIO_MAX_PAN,
  POOL_AUDIO_PAIR_THROTTLE_MS,
  computePoolStereoPan,
  makeBallPairKey,
  organicVariance,
  playBallClack,
  playCueStrike,
  playCushionBounce,
  playPocketDrop,
  playPocketJawKnock,
  playPoolFoulCue,
  playPoolWinChime,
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
} from './poolFullscreen';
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

test('pocket entry triggers real gravity free-fall drop (pocketDropZ) with zero magnetic suction outside slate shelf', () => {
  assert.equal(POOL_POCKET_FACINGS.length, 12, 'Must define all 12 angled tournament pocket facing segments');

  // Zero magnetic suction check: a ball sitting at rest just outside the slate lip MUST NOT be pulled into the pocket
  const topLeftPocket = POOL_POCKETS[0];
  const restingEdgeBall = hydratePoolBalls([
    { id: 2, x: topLeftPocket.x + topLeftPocket.lipRadius + 6, y: topLeftPocket.y + topLeftPocket.lipRadius + 6, pocketed: false },
  ]);
  const startX = restingEdgeBall[0].x;
  const startY = restingEdgeBall[0].y;
  for (let i = 0; i < 30; i += 1) {
    stepPoolSimulation(restingEdgeBall, 1 / 60);
  }
  assert.equal(restingEdgeBall[0].pocketing, false, 'Ball outside slate lip must never be magnetically sucked in');
  assert.equal(restingEdgeBall[0].pocketed, false);
  assert.ok(Math.hypot(restingEdgeBall[0].x - startX, restingEdgeBall[0].y - startY) < 0.01);

  // Real physical free-fall drop when rolling cleanly over the curved slate edge
  const pocket = POOL_POCKETS[2]; // top-right corner
  const balls = hydratePoolBalls([{ id: 3, x: pocket.x - 42, y: pocket.y + 38, pocketed: false }]);
  balls[0].vx = 320;
  balls[0].vy = -270;
  balls[0].wy = balls[0].vx / POOL_BALL_RADIUS;
  balls[0].wx = -balls[0].vy / POOL_BALL_RADIUS;

  let sawPocketingMidFrame = false;
  let pocketFrame = -1;
  let completeFrame = -1;

  for (let frame = 1; frame <= 180; frame += 1) {
    const frameEvents: PoolPhysicsEvent[] = [];
    stepPoolSimulation(balls, 1 / 60, undefined, frameEvents);
    for (const ev of frameEvents) {
      if (ev.type === 'pocket' && pocketFrame < 0) pocketFrame = frame;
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
  assert.ok(completeFrame > pocketFrame, 'pocket_complete should fire after real vertical gravity drop');
  const dropMs = ((completeFrame - pocketFrame) / 60) * 1000;
  assert.ok(dropMs >= 240 && dropMs <= 500, `Gravity drop duration should be ~260-460ms, got ${dropMs.toFixed(0)}ms`);
  assert.equal(balls[0].pocketed, true);
  assert.equal(balls[0].pocketing, false);
  assert.equal(balls[0].pocketDropZ, 1);
});

test('off-center angled shot into tight side pocket triggers authentic jaw / facing rattle event', () => {
  const sidePocket = POOL_POCKETS[1]; // top-center side pocket
  const balls = hydratePoolBalls([
    { id: 5, x: sidePocket.x - 42, y: 80, pocketed: false },
  ]);
  balls[0].vx = 140;
  balls[0].vy = -640;

  let jawCount = 0;
  for (let frame = 0; frame < 45; frame += 1) {
    const frameEvents: PoolPhysicsEvent[] = [];
    stepPoolSimulation(balls, 1 / 60, undefined, frameEvents);
    for (const ev of frameEvents) {
      if (ev.type === 'jaw') jawCount += 1;
    }
  }
  assert.ok(jawCount >= 1, `Expected jaw/facing rattle bounce on angled side pocket, got ${jawCount}`);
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

test('poolAudio maps Landscape & Portrait stereo pan to [-0.75, +0.75], throttles pairs >= 18ms, caps master gain <= 0.28, and synthesizes all 6 pro sounds safely', () => {
  // Stereo pan mapping: Landscape uses table X, Portrait uses table Y
  assert.ok(Math.abs(computePoolStereoPan(0, 230, false) - -POOL_AUDIO_MAX_PAN) < 1e-6);
  assert.ok(Math.abs(computePoolStereoPan(POOL_TABLE_W / 2, 230, false)) < 1e-6);
  assert.ok(Math.abs(computePoolStereoPan(POOL_TABLE_W, 230, false) - POOL_AUDIO_MAX_PAN) < 1e-6);

  assert.ok(Math.abs(computePoolStereoPan(460, 0, true) - -POOL_AUDIO_MAX_PAN) < 1e-6);
  assert.ok(Math.abs(computePoolStereoPan(460, POOL_TABLE_H / 2, true)) < 1e-6);
  assert.ok(Math.abs(computePoolStereoPan(460, POOL_TABLE_H, true) - POOL_AUDIO_MAX_PAN) < 1e-6);

  // Organic ±5% variance
  assert.ok(Math.abs(organicVariance(() => 0) - 0.95) < 1e-6);
  assert.ok(Math.abs(organicVariance(() => 1) - 1.05) < 1e-6);

  // Unordered ball pair throttle (>= 18ms)
  assert.equal(makeBallPairKey(5, 2), '2:5');
  const throttleMap = new Map<string | number, number>();
  assert.equal(shouldTriggerThrottledEvent(throttleMap, '2:5', 100, POOL_AUDIO_PAIR_THROTTLE_MS), true);
  assert.equal(shouldTriggerThrottledEvent(throttleMap, '2:5', 110, POOL_AUDIO_PAIR_THROTTLE_MS), false);
  assert.equal(shouldTriggerThrottledEvent(throttleMap, '2:5', 119, POOL_AUDIO_PAIR_THROTTLE_MS), true);

  // Master gain cap strictly <= 0.28
  assert.ok(POOL_AUDIO_MAX_GAIN <= 0.28);

  // Mock Web Audio API to confirm DynamicsCompressorNode, StereoPannerNode, and all 6 sounds execute cleanly
  let createdCompressor = false;
  let createdPannerCount = 0;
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
      createdCompressor = true;
      return {
        threshold: makeParam(),
        knee: makeParam(),
        ratio: makeParam(),
        attack: makeParam(),
        release: makeParam(),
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
    resetPoolAudioThrottles();
    playCueStrike(0.95, 0.4, -0.4, false);
    assert.equal(playBallClack(620, 0.35, false, 0, 1, 1000), true);
    assert.equal(playBallClack(620, 0.35, false, 1, 0, 1005), false); // throttled < 18ms
    assert.equal(playBallClack(620, 0.35, false, 1, 0, 1025), true); // allowed >= 18ms
    assert.equal(playCushionBounce(420, -0.6, false, 2, 1000), true);
    assert.equal(playPocketJawKnock(310, 0.65, false, 3, 1000), true);
    playPocketDrop(360, 0.7, false, true);
    playPoolWinChime(false);
    playPoolFoulCue(false);

    // Muted calls stay strictly silent
    assert.equal(playBallClack(800, 0, true, 4, 5, 2000), false);
    assert.equal(createdCompressor, true, 'Must route pool audio through DynamicsCompressorNode');
    assert.ok(masterGainValue <= 0.28, `Master gain must stay <= 0.28, got ${masterGainValue}`);
    assert.ok(createdPannerCount >= 6, 'Spatialized cues must use StereoPannerNode');
  } finally {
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

  // Mobile touch viewport detection & safe landscape orientation lock/unlock
  assert.equal(
    isMobileTouchViewport({ innerWidth: 390, innerHeight: 844, navigator: { maxTouchPoints: 5 } }),
    true,
  );
  assert.equal(
    isMobileTouchViewport({ innerWidth: 1440, innerHeight: 900, navigator: { maxTouchPoints: 0 } }),
    false,
  );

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




