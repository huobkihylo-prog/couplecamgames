import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInitialRoleAssignments,
  bumpDirToWorldAngle,
  canControlLegs,
  canTriggerCough,
  canUseHands,
  canViewSecretCode,
  computeBumpDirection,
  computeSyncedHeistClock,
  createInitialAgentLiveDoc,
  createInitialOneBodyState,
  detectOneBodyMode,
  getOneBodySeatKey,
  getShortPlayerLabel,
  resolveVisibleCameraRole,
  rotateRoleAssignments,
  shortestAngleLerp,
  toHeistState,
} from './oneBodySync';
import { AGENT_SPAWN, BANK_SPAWN, LAB_SPAWN, PENTHOUSE_SPAWN } from './oneBodyMap';

describe('OneBody Step 5 Multiplayer Sync & Role Locking', () => {
  it('detects solo / duo / trio modes automatically from player count (including 4P rotating Co-Pilot)', () => {
    assert.equal(detectOneBodyMode(0), 'solo');
    assert.equal(detectOneBodyMode(1), 'solo');
    assert.equal(detectOneBodyMode(2), 'duo');
    assert.equal(detectOneBodyMode(3), 'trio');
    assert.equal(detectOneBodyMode(4), 'trio');
  });

  it('assigns initial roles deterministically for 1P, 2P, 3P, and 4P without kicking 4th player', () => {
    const solo = buildInitialRoleAssignments(['seat-0']);
    assert.equal(solo.mode, 'solo');
    assert.deepEqual(solo.roleAssignments, { 'seat-0': 'eyes' });

    const duo = buildInitialRoleAssignments(['seat-0', 'seat-1']);
    assert.equal(duo.mode, 'duo');
    assert.deepEqual(duo.roleAssignments, {
      'seat-0': 'eyes_hands',
      'seat-1': 'legs',
    });

    const trio = buildInitialRoleAssignments(['seat-0', 'seat-1', 'seat-2']);
    assert.equal(trio.mode, 'trio');
    assert.deepEqual(trio.roleAssignments, {
      'seat-0': 'eyes',
      'seat-1': 'legs',
      'seat-2': 'hands',
    });

    const quad = buildInitialRoleAssignments(['seat-0', 'seat-1', 'seat-2', 'seat-3']);
    assert.equal(quad.mode, 'trio');
    assert.deepEqual(quad.roleAssignments, {
      'seat-0': 'eyes',
      'seat-1': 'legs',
      'seat-2': 'hands',
      'seat-3': 'copilot',
    });
  });

  it('rotates Duo roles cleanly (eyes_hands <-> legs) across swaps', () => {
    const { mode, roleOrder, roleAssignments } = buildInitialRoleAssignments(['seat-0', 'seat-1']);
    const s1 = rotateRoleAssignments(mode, roleOrder, roleAssignments);
    assert.deepEqual(s1, { 'seat-0': 'legs', 'seat-1': 'eyes_hands' });

    const s2 = rotateRoleAssignments(mode, roleOrder, s1);
    assert.deepEqual(s2, { 'seat-0': 'eyes_hands', 'seat-1': 'legs' });
  });

  it('rotates Trio 3P roles cleanly (eyes -> legs -> hands -> eyes)', () => {
    const { mode, roleOrder, roleAssignments } = buildInitialRoleAssignments([
      'seat-0',
      'seat-1',
      'seat-2',
    ]);
    const s1 = rotateRoleAssignments(mode, roleOrder, roleAssignments);
    assert.deepEqual(s1, { 'seat-0': 'legs', 'seat-1': 'hands', 'seat-2': 'eyes' });

    const s2 = rotateRoleAssignments(mode, roleOrder, s1);
    assert.deepEqual(s2, { 'seat-0': 'hands', 'seat-1': 'eyes', 'seat-2': 'legs' });

    const s3 = rotateRoleAssignments(mode, roleOrder, s2);
    assert.deepEqual(s3, roleAssignments);
  });

  it('rotates 4P Co-Pilot roles across full 4-step cycle (eyes -> legs -> hands -> copilot -> eyes)', () => {
    const { mode, roleOrder, roleAssignments } = buildInitialRoleAssignments([
      'seat-0',
      'seat-1',
      'seat-2',
      'seat-3',
    ]);
    const s1 = rotateRoleAssignments(mode, roleOrder, roleAssignments);
    assert.deepEqual(s1, {
      'seat-0': 'legs',
      'seat-1': 'hands',
      'seat-2': 'copilot',
      'seat-3': 'eyes',
    });

    const s2 = rotateRoleAssignments(mode, roleOrder, s1);
    assert.deepEqual(s2, {
      'seat-0': 'hands',
      'seat-1': 'copilot',
      'seat-2': 'eyes',
      'seat-3': 'legs',
    });

    const s3 = rotateRoleAssignments(mode, roleOrder, s2);
    const s4 = rotateRoleAssignments(mode, roleOrder, s3);
    assert.deepEqual(s4, roleAssignments);
  });

  it('strictly enforces camera role locking and secret code security', () => {
    // Duo Player B ('legs') is 100% locked to 'legs' regardless of sub-tab or soloRole
    assert.equal(resolveVisibleCameraRole('duo', 'legs', 'eyes', 'eyes'), 'legs');
    assert.equal(canControlLegs('duo', 'legs', 'legs'), true);
    assert.equal(canUseHands('duo', 'legs', 'legs'), false);
    assert.equal(canTriggerCough('duo', 'legs', 'legs'), false);
    assert.equal(canViewSecretCode('duo', 'legs', 'legs'), false);
    assert.equal(canViewSecretCode('duo', 'legs', 'eyes'), false);

    // Duo Player A ('eyes_hands') toggles ONLY between eyes & hands, never legs
    assert.equal(resolveVisibleCameraRole('duo', 'eyes_hands', 'legs', 'eyes'), 'eyes');
    assert.equal(resolveVisibleCameraRole('duo', 'eyes_hands', 'legs', 'hands'), 'hands');
    assert.equal(canControlLegs('duo', 'eyes_hands', 'eyes'), false);
    assert.equal(canTriggerCough('duo', 'eyes_hands', 'eyes'), true);
    assert.equal(canTriggerCough('duo', 'eyes_hands', 'hands'), false);
    assert.equal(canUseHands('duo', 'eyes_hands', 'hands'), true);
    assert.equal(canUseHands('duo', 'eyes_hands', 'eyes'), false);
    assert.equal(canViewSecretCode('duo', 'eyes_hands', 'eyes'), true);
    assert.equal(canViewSecretCode('duo', 'eyes_hands', 'hands'), false);

    // Trio 'hands' never sees secret code or cough or legs
    assert.equal(resolveVisibleCameraRole('trio', 'hands', 'eyes', 'eyes'), 'hands');
    assert.equal(canViewSecretCode('trio', 'hands', 'hands'), false);
    assert.equal(canViewSecretCode('trio', 'hands', 'eyes'), false);

    // 4P 'copilot' shares Eyes CCTV + secret code + Cough
    assert.equal(resolveVisibleCameraRole('trio', 'copilot', 'hands', 'hands'), 'eyes');
    assert.equal(canViewSecretCode('trio', 'copilot', 'eyes'), true);
    assert.equal(canTriggerCough('trio', 'copilot', 'eyes'), true);
    assert.equal(canControlLegs('trio', 'copilot', 'eyes'), false);

    // Solo mode allows prototype switcher freely, still keeping secret code on Eyes only
    assert.equal(resolveVisibleCameraRole('solo', 'eyes', 'legs', 'eyes'), 'legs');
    assert.equal(canViewSecretCode('solo', 'eyes', 'eyes'), true);
    assert.equal(canViewSecretCode('solo', 'eyes', 'legs'), false);
    assert.equal(canViewSecretCode('solo', 'eyes', 'hands'), false);
  });

  it('computes shared 120s heist clock, -10s penalties, and 25s Court-circuit schedule with zero drift', () => {
    const t0 = 1_700_000_000_000;

    // Start of match
    const c0 = computeSyncedHeistClock(t0, 0, t0);
    assert.equal(c0.elapsedSec, 0);
    assert.equal(c0.timeLeftSec, 120);
    assert.equal(c0.expectedSwapIndex, 0);
    assert.equal(c0.swapRemainingSec, 25);
    assert.equal(c0.swapWarningStep, null);

    // 22.5s elapsed -> 2.5s before first Court-circuit -> warning step 3
    const cWarn = computeSyncedHeistClock(t0, 0, t0 + 22_500);
    assert.equal(cWarn.expectedSwapIndex, 0);
    assert.equal(cWarn.swapWarningStep, 3);

    // 25.1s elapsed with 1 alert (-10s penalty) -> swapIndex 1, 84.9s left
    const cSwap = computeSyncedHeistClock(t0, 10, t0 + 25_100);
    assert.equal(cSwap.expectedSwapIndex, 1);
    assert.ok(Math.abs(cSwap.timeLeftSec - 84.9) < 0.01);
    assert.equal(cSwap.swapWarningStep, null);

    // Expired with heavy penalties clamps cleanly to 0
    const cEnd = computeSyncedHeistClock(t0, 50, t0 + 80_000);
    assert.equal(cEnd.timeLeftSec, 0);
    assert.equal(cEnd.swapWarningStep, null);
  });

  it('initializes authoritative state and live agent doc cleanly', () => {
    let seed = 0.27;
    const rng = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    const state = createInitialOneBodyState(['seat-0', 'seat-1', 'seat-2'], 1_700_000_100_000, rng);
    assert.equal(state.mode, 'trio');
    assert.equal(state.matchPhase, 'playing');
    assert.equal(state.swapIndex, 0);
    assert.equal(state.timePenaltySec, 0);
    assert.equal(state.secretCode.length, 4);
    assert.equal(state.wireOrder.length, 4);
    assert.equal(state.tumblerTargets.length, 3);
    assert.equal(state.lasersDisabled, false);
    assert.equal(state.cutterProgress, 0);

    const heistProj = toHeistState(state);
    assert.equal(heistProj.secretCode, state.secretCode);
    assert.equal(heistProj.vaultDoorOpen, false);

    const liveDoc = createInitialAgentLiveDoc(state.matchId, getOneBodySeatKey(1), 1_700_000_100_000);
    assert.equal(liveDoc.x, AGENT_SPAWN.x);
    assert.equal(liveDoc.z, AGENT_SPAWN.z);
    assert.equal(liveDoc.rotY, AGENT_SPAWN.yaw);
    assert.equal(liveDoc.moving, false);
    assert.equal(liveDoc.bumpDir, null);

    // Cyber Bank map propagation & spawn coordinates
    const bankState = createInitialOneBodyState(
      ['seat-0', 'seat-1', 'seat-2'],
      1_700_000_200_000,
      rng,
      'bank'
    );
    assert.equal(bankState.mapId, 'bank');
    const bankLiveDoc = createInitialAgentLiveDoc(
      bankState.matchId,
      getOneBodySeatKey(1),
      1_700_000_200_000,
      'bank'
    );
    assert.equal(bankLiveDoc.x, BANK_SPAWN.x);
    assert.equal(bankLiveDoc.z, BANK_SPAWN.z);
    assert.equal(bankLiveDoc.rotY, BANK_SPAWN.yaw);

    // Secret Lab map propagation & SW spawn coordinates
    const labState = createInitialOneBodyState(
      ['seat-0', 'seat-1', 'seat-2'],
      1_700_000_300_000,
      rng,
      'lab'
    );
    assert.equal(labState.mapId, 'lab');
    const labLiveDoc = createInitialAgentLiveDoc(
      labState.matchId,
      getOneBodySeatKey(1),
      1_700_000_300_000,
      'lab'
    );
    assert.equal(labLiveDoc.x, LAB_SPAWN.x);
    assert.equal(labLiveDoc.z, LAB_SPAWN.z);
    assert.equal(labLiveDoc.rotY, LAB_SPAWN.yaw);

    // Cyber Penthouse map propagation & SE Private Elevator Lobby spawn coordinates
    const penthouseState = createInitialOneBodyState(
      ['seat-0', 'seat-1', 'seat-2'],
      1_700_000_400_000,
      rng,
      'penthouse'
    );
    assert.equal(penthouseState.mapId, 'penthouse');
    const penthouseLiveDoc = createInitialAgentLiveDoc(
      penthouseState.matchId,
      getOneBodySeatKey(1),
      1_700_000_400_000,
      'penthouse'
    );
    assert.equal(penthouseLiveDoc.x, PENTHOUSE_SPAWN.x);
    assert.equal(penthouseLiveDoc.z, PENTHOUSE_SPAWN.z);
    assert.equal(penthouseLiveDoc.rotY, PENTHOUSE_SPAWN.yaw);
  });

  it('interpolates shortest yaw angle across +/-PI wrap boundary and maps wall bump directions', () => {
    const lerped = shortestAngleLerp(Math.PI - 0.1, -Math.PI + 0.1, 0.5);
    // Midpoint across PI boundary should stay near PI (not swing through 0!)
    assert.ok(Math.abs(Math.abs(lerped) - Math.PI) < 0.05);

    assert.equal(computeBumpDirection(1, 0), 'W');
    assert.equal(computeBumpDirection(-1, 0), 'E');
    assert.equal(computeBumpDirection(0, 1), 'N');
    assert.equal(computeBumpDirection(0, -1), 'S');
    assert.equal(computeBumpDirection(0, 0), null);
    assert.equal(bumpDirToWorldAngle('N'), Math.PI);
    assert.equal(bumpDirToWorldAngle('S'), 0);

    assert.equal(getShortPlayerLabel('Sara Benali'), 'Sara');
    assert.equal(getShortPlayerLabel('SuperLongCodename'), 'SuperLong…');
  });
});
