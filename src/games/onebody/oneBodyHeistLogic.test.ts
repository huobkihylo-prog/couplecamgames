import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AGENT_RADIUS,
  EXIT_ZONE,
  getActiveMuseumWalls,
  moveAgentWithWallSlide,
} from './oneBodyMap';
import {
  ALERT_TIME_PENALTY_SEC,
  ALL_WIRE_COLORS,
  COURT_CIRCUIT_INTERVAL_SEC,
  HEIST_DURATION_SEC,
  applySecurityAlertPenalty,
  applyStationSolved,
  computeHeistGrade,
  countHeistMilestones,
  createInitialHeistState,
  evaluateExtraction,
  formatHeistClock,
  generateSafeTumblerTargets,
  generateSecretCode,
  generateWireCutSequence,
  getHeistClockUrgency,
  getNextRotatedRole,
  isDialInSweetSpot,
  isPointInExitZone,
  isStationSolved,
  shortestAngleDegDelta,
  stepCourtCircuitCycle,
} from './oneBodyHeistLogic';

test('generateSecretCode produces valid 4-digit codes with >= 3 distinct digits', () => {
  for (let i = 0; i < 20; i++) {
    const code = generateSecretCode();
    assert.match(code, /^\d{4}$/);
    assert.ok(new Set(code.split('')).size >= 3);
  }
});

test('generateWireCutSequence and generateSafeTumblerTargets produce complete valid puzzles', () => {
  const wires = generateWireCutSequence();
  assert.equal(wires.length, 4);
  for (const color of ALL_WIRE_COLORS) {
    assert.ok(wires.includes(color));
  }

  const targets = generateSafeTumblerTargets();
  assert.equal(targets.length, 3);
  for (const deg of targets) {
    assert.ok(deg >= 0 && deg < 360);
  }
});

test('full heist state progression unlocks vault only when both keypad and vault_lock are solved', () => {
  let state = createInitialHeistState();
  assert.equal(countHeistMilestones(state), 0);
  assert.equal(state.vaultDoorOpen, false);

  // Cannot grab diamond before vault door opens
  state = applyStationSolved(state, 'diamond_case');
  assert.equal(state.hasDiamond, false);

  // Disable lasers
  state = applyStationSolved(state, 'laser_box');
  assert.equal(state.lasersDisabled, true);
  assert.equal(isStationSolved(state, 'laser_box'), true);
  assert.equal(state.vaultDoorOpen, false);

  // Solve keypad alone -> vault door still closed
  state = applyStationSolved(state, 'keypad');
  assert.equal(state.keypadSolved, true);
  assert.equal(state.vaultDoorOpen, false);

  // Solve vault_lock -> vault door automatically opens
  state = applyStationSolved(state, 'vault_lock');
  assert.equal(state.vaultLockSolved, true);
  assert.equal(state.vaultDoorOpen, true);

  // Now diamond_case can be solved
  state = applyStationSolved(state, 'diamond_case');
  assert.equal(state.hasDiamond, true);
  assert.equal(countHeistMilestones(state), 4);

  // Extraction requires standing inside exit zone with diamond
  const beforeExit = evaluateExtraction(state, 0, 2.0);
  assert.equal(beforeExit.extracted, false);
  const atExit = evaluateExtraction(state, EXIT_ZONE.x, EXIT_ZONE.z);
  assert.equal(atExit.extracted, true);
});

test('vault door collider physically blocks doorway until vaultDoorOpen becomes true', () => {
  const closedWalls = getActiveMuseumWalls(false);
  const openWalls = getActiveMuseumWalls(true);

  // Try walking straight north through the vault doorway (0, -1.2) -> (0, -2.5)
  let xClosed = 0;
  let zClosed = -1.1;
  let bumpedClosed = false;
  for (let i = 0; i < 15; i++) {
    const res = moveAgentWithWallSlide(xClosed, zClosed, 0, -5.0, 0.04, AGENT_RADIUS, closedWalls);
    xClosed = res.x;
    zClosed = res.z;
    if (res.bumped) bumpedClosed = true;
  }
  assert.equal(bumpedClosed, true, 'Closed vault door must physically block agent');
  assert.ok(zClosed > -1.8, `Agent should stay south of closed vault door, got z=${zClosed}`);

  // Once vaultDoorOpen is true, agent glides freely north into the Diamond Chamber
  let xOpen = 0;
  let zOpen = -1.1;
  for (let i = 0; i < 15; i++) {
    const res = moveAgentWithWallSlide(xOpen, zOpen, 0, -5.0, 0.04, AGENT_RADIUS, openWalls);
    xOpen = res.x;
    zOpen = res.z;
  }
  assert.ok(zOpen < -2.4, `Agent should walk freely through open vault door, got z=${zOpen}`);
});

test('safe dial angular wrap-around and sweet-spot detection work across 0/360 boundary', () => {
  assert.equal(shortestAngleDegDelta(355, 5), -10);
  assert.equal(shortestAngleDegDelta(5, 355), 10);
  assert.equal(isDialInSweetSpot(355, 5, 14), true);
  assert.equal(isDialInSweetSpot(340, 5, 14), false);
  assert.equal(isPointInExitZone(EXIT_ZONE.x, EXIT_ZONE.z), true);
  assert.equal(isPointInExitZone(0, 0), false);
});

test('heist countdown clock formatting, urgency thresholds, and -10s alert penalty clamp cleanly', () => {
  assert.equal(HEIST_DURATION_SEC, 120);
  assert.equal(ALERT_TIME_PENALTY_SEC, 10);
  assert.equal(formatHeistClock(120), '02:00');
  assert.equal(formatHeistClock(54), '00:54');
  assert.equal(formatHeistClock(0.2), '00:01');
  assert.equal(formatHeistClock(0), '00:00');
  assert.equal(formatHeistClock(-5), '00:00');

  assert.equal(getHeistClockUrgency(120), 'normal');
  assert.equal(getHeistClockUrgency(41), 'normal');
  assert.equal(getHeistClockUrgency(40), 'warning');
  assert.equal(getHeistClockUrgency(21), 'warning');
  assert.equal(getHeistClockUrgency(20), 'critical');
  assert.equal(getHeistClockUrgency(0), 'critical');

  assert.equal(applySecurityAlertPenalty(95), 85);
  assert.equal(applySecurityAlertPenalty(7), 0);
});

test('25s Court-circuit cycle warns at 3-2-1, triggers role swap, resets to 25s, and pauses when disabled', () => {
  assert.equal(COURT_CIRCUIT_INTERVAL_SEC, 25);
  assert.equal(getNextRotatedRole('eyes'), 'legs');
  assert.equal(getNextRotatedRole('legs'), 'hands');
  assert.equal(getNextRotatedRole('hands'), 'eyes');

  // Normal tick above 3s
  const mid = stepCourtCircuitCycle(10, 0.5, true);
  assert.equal(mid.triggered, false);
  assert.equal(mid.warningStep, null);
  assert.equal(mid.nextRemaining, 9.5);

  // Warning ticks 3 -> 2 -> 1
  assert.equal(stepCourtCircuitCycle(3.0, 0.2, true).warningStep, 3);
  assert.equal(stepCourtCircuitCycle(2.0, 0.2, true).warningStep, 2);
  assert.equal(stepCourtCircuitCycle(1.0, 0.2, true).warningStep, 1);

  // Triggered swap resets to 25s
  const swap = stepCourtCircuitCycle(0.04, 0.05, true);
  assert.equal(swap.triggered, true);
  assert.equal(swap.warningStep, null);
  assert.equal(swap.nextRemaining, 25);

  // Paused mode freezes countdown & suppresses warning/swap
  const paused = stepCourtCircuitCycle(1.5, 2.0, false);
  assert.equal(paused.triggered, false);
  assert.equal(paused.warningStep, null);
  assert.equal(paused.nextRemaining, 1.5);
});

test('computeHeistGrade awards exact S, A, B, and C grades based on time left and alerts', () => {
  assert.equal(computeHeistGrade(60, 0), 'S');
  assert.equal(computeHeistGrade(45, 0), 'S');
  assert.equal(computeHeistGrade(45, 1), 'A'); // 1 alert disqualifies S
  assert.equal(computeHeistGrade(25, 1), 'A');
  assert.equal(computeHeistGrade(25, 2), 'B'); // 2 alerts disqualifies A
  assert.equal(computeHeistGrade(10, 4), 'B');
  assert.equal(computeHeistGrade(9, 0), 'C');
  assert.equal(computeHeistGrade(1, 3), 'C');
});
