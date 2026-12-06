import test from 'node:test';
import assert from 'node:assert/strict';
import { AGENT_SPAWN, MUSEUM_WALLS, circleIntersectsWall } from './oneBodyMap';
import {
  COUGH_LURE_RADIUS,
  GUARD_ALERT_RESET_DURATION,
  GUARD_INVESTIGATE_SCAN_DURATION,
  GUARD_RADIUS,
  MUSEUM_GUARDS,
  MUSEUM_LASERS,
  createInitialGuardStates,
  evaluateLaserState,
  findTrippedLaser,
  hasUnobstructedLineOfSight,
  isAgentSpottedByGuard,
  pointToSegmentDistanceSq,
  raycastWalls2D,
  stepGuardsAI,
  triggerCoughLure,
} from './oneBodySecurityLogic';

test('all 5 lasers never overlap agent spawn and respect lasersDisabled shutdown flag', () => {
  assert.equal(MUSEUM_LASERS.length, 5);
  for (let t = 0; t <= 12; t += 0.25) {
    const evaluated = MUSEUM_LASERS.map((l) => evaluateLaserState(l, t, false));
    assert.equal(
      findTrippedLaser(AGENT_SPAWN.x, AGENT_SPAWN.z, evaluated),
      null,
      `Spawn should never be hit by any laser at t=${t}`
    );
  }

  const disabled = MUSEUM_LASERS.map((l) => evaluateLaserState(l, 0.5, true));
  for (const laser of disabled) {
    assert.equal(laser.active, false);
    assert.equal(laser.status, 'offline');
  }
});

test('pulsing lasers cycle cleanly through active, offline, and 0.5s warning phases', () => {
  const vaultDoor = MUSEUM_LASERS.find((l) => l.id === 'laser_vault_door')!;
  assert.ok(vaultDoor);
  // active: [0..2.4), offline: [2.4..4.1), warning: [4.1..4.6)
  assert.equal(evaluateLaserState(vaultDoor, 0.5, false).status, 'active');
  assert.equal(evaluateLaserState(vaultDoor, 0.5, false).active, true);
  assert.equal(evaluateLaserState(vaultDoor, 3.0, false).status, 'offline');
  assert.equal(evaluateLaserState(vaultDoor, 3.0, false).active, false);
  const warn = evaluateLaserState(vaultDoor, 4.35, false);
  assert.equal(warn.status, 'warning');
  assert.equal(warn.active, false);
  assert.ok(warn.warningPhase > 0.3 && warn.warningPhase < 0.7);
});

test('laser point-to-segment collision catches agent crossing active beam and ignores offline beam', () => {
  const vaultDoor = MUSEUM_LASERS.find((l) => l.id === 'laser_vault_door')!;
  const activeState = evaluateLaserState(vaultDoor, 0.5, false);
  const offlineState = evaluateLaserState(vaultDoor, 3.0, false);

  assert.ok(pointToSegmentDistanceSq(0, -1.8, -1.45, -1.8, 1.45, -1.8) < 1e-6);
  assert.equal(findTrippedLaser(0, -1.8, [activeState])?.id, 'laser_vault_door');
  assert.equal(findTrippedLaser(0, -1.8, [offlineState]), null);
  assert.equal(findTrippedLaser(0, 0.0, [activeState]), null);
});

test('patrolling guards spawn and follow waypoints strictly clear of walls and never false-spot idle spawn', () => {
  const guards = createInitialGuardStates(MUSEUM_GUARDS);
  assert.equal(guards.length, 2);

  for (const g of guards) {
    for (const wall of MUSEUM_WALLS) {
      assert.equal(
        circleIntersectsWall(g.x, g.z, GUARD_RADIUS, wall),
        false,
        `Guard ${g.id} start overlaps ${wall.id}`
      );
      for (const wp of g.waypoints) {
        assert.equal(
          circleIntersectsWall(wp.x, wp.z, GUARD_RADIUS, wall),
          false,
          `Guard ${g.id} waypoint (${wp.x},${wp.z}) overlaps ${wall.id}`
        );
      }
    }
  }

  // Simulate 15 seconds of patrol with idle player at spawn — must never falsely spot spawn
  for (let i = 0; i < 300; i++) {
    const spotter = stepGuardsAI(guards, 0.05, AGENT_SPAWN.x, AGENT_SPAWN.z, true);
    assert.equal(spotter, null, `Idle spawn should not be spotted at tick ${i}`);
  }
});

test('guard vision cone enforces true wall-occluded line of sight', () => {
  // Place a guard in the west corridor at (-6.0, -3.0) looking east (+X) straight toward the diamond vault
  // vault_west wall sits at x = -4.25 (blocking line of sight to (-2.0, -3.0) even though distance is 4.0 <= 5.5)
  const guard = {
    x: -6.0,
    z: -3.0,
    yaw: Math.PI / 2, // facing +X
    visionRange: 5.5,
    visionHalfAngleRad: (55 * Math.PI) / 360,
  };

  // Through vault_west wall -> MUST BE OCCLUDED (false)
  assert.equal(hasUnobstructedLineOfSight(-6.0, -3.0, -2.0, -3.0, MUSEUM_WALLS), false);
  assert.equal(isAgentSpottedByGuard(guard, -2.0, -3.0, MUSEUM_WALLS), false);

  // Clear unobstructed open hall from (-6.0, 2.2) facing +X toward (-2.0, 2.2) -> MUST SPOT (true)
  const openGuard = {
    ...guard,
    x: -6.0,
    z: 2.2,
  };
  assert.equal(hasUnobstructedLineOfSight(-6.0, 2.2, -2.0, 2.2, MUSEUM_WALLS), true);
  assert.equal(isAgentSpottedByGuard(openGuard, -2.0, 2.2, MUSEUM_WALLS), true);

  // Outside cone angle (behind guard) -> false
  assert.equal(isAgentSpottedByGuard(openGuard, -8.5, 2.2, MUSEUM_WALLS), false);
  // Outside 5.5 range -> false
  assert.equal(isAgentSpottedByGuard(openGuard, 0.5, 2.2, MUSEUM_WALLS), false);
});

test('cough lure snaps guards within 10.5 units to investigate, scans for 4s, and resumes patrol', () => {
  const guards = createInitialGuardStates(MUSEUM_GUARDS);
  const lured = triggerCoughLure(guards, AGENT_SPAWN.x, AGENT_SPAWN.z, COUGH_LURE_RADIUS);
  assert.ok(lured.length >= 1, 'At least one guard should hear a cough from spawn');

  const g0 = guards.find((g) => g.id === lured[0])!;
  assert.equal(g0.state, 'investigate');
  assert.deepEqual(g0.investigateTarget, { x: AGENT_SPAWN.x, z: AGENT_SPAWN.z });

  // Place guard right next to the cough target so it reaches immediately, then verify 4s scan -> patrol
  g0.x = AGENT_SPAWN.x - 0.5;
  g0.z = AGENT_SPAWN.z;
  stepGuardsAI([g0], 0.05, 99, 99, false);
  assert.equal(g0.investigateReached, true);
  assert.equal(g0.state, 'investigate');

  // Advance 2s: still investigating
  for (let i = 0; i < 40; i++) {
    stepGuardsAI([g0], 0.05, 99, 99, false);
  }
  assert.equal(g0.state, 'investigate');

  // Advance past 4s total: resumes patrol
  const remainingSteps = Math.ceil((GUARD_INVESTIGATE_SCAN_DURATION - 1.5) / 0.05);
  for (let i = 0; i < remainingSteps; i++) {
    stepGuardsAI([g0], 0.05, 99, 99, false);
  }
  assert.equal(g0.state, 'patrol');
});

test('alert guard resets back to patrol cleanly after 1.5s', () => {
  const guards = createInitialGuardStates(MUSEUM_GUARDS);
  const g = guards[0];
  g.x = -2.0;
  g.z = 2.2;
  g.yaw = Math.PI / 2; // Looking +X
  g.scanBaseYaw = Math.PI / 2;
  g.pauseTimer = 1.0;

  const spotted = stepGuardsAI([g], 0.05, 0.5, 2.2, true);
  assert.equal(spotted?.id, g.id);
  assert.equal(g.state, 'alert');

  // Advance 1.6s -> back to patrol
  const steps = Math.ceil((GUARD_ALERT_RESET_DURATION + 0.15) / 0.05);
  for (let i = 0; i < steps; i++) {
    stepGuardsAI([g], 0.05, AGENT_SPAWN.x, AGENT_SPAWN.z, false);
  }
  assert.equal(g.state, 'patrol');
});

test('raycastWalls2D clips vision cone rays strictly at wall surfaces', () => {
  // From (-9.6, 2.2) looking west (-X) toward wall_west (inner face at x = -11.4): distance = 1.8
  const hitDist = raycastWalls2D(-9.6, 2.2, -1, 0, 5.5, MUSEUM_WALLS);
  assert.ok(Math.abs(hitDist - 1.8) < 0.02, `Expected ~1.8, got ${hitDist}`);

  // From (0, 3.8) looking east (+X) across open foyer: unobstructed up to 5.5
  const openDist = raycastWalls2D(0, 3.8, 1, 0, 5.5, MUSEUM_WALLS);
  assert.equal(openDist, 5.5);
});
