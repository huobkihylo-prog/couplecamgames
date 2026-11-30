import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMonopolyMoveTimeline,
  getInnerColorBandEdge,
  MONOPOLY_DICE_ROLL_MS,
  MONOPOLY_DICE_SETTLE_PAUSE_MS,
  MONOPOLY_LANDING_PAUSE_MS,
  MONOPOLY_SECONDARY_PAUSE_MS,
  MONOPOLY_STEP_MS,
  MONOPOLY_TELEPORT_MS,
} from './monopolyAnimation';

test('Monopoly animation pacing constants stay within calm, realistic ranges', () => {
  assert.ok(MONOPOLY_DICE_ROLL_MS >= 950 && MONOPOLY_DICE_ROLL_MS <= 1100);
  assert.equal(MONOPOLY_DICE_SETTLE_PAUSE_MS, 350);
  assert.ok(MONOPOLY_STEP_MS >= 280 && MONOPOLY_STEP_MS <= 320);
  assert.equal(MONOPOLY_LANDING_PAUSE_MS, 300);
});

test('buildMonopolyMoveTimeline schedules dice settle pause -> step-by-step hops -> landing pause', () => {
  const tl = buildMonopolyMoveTimeline(
    {
      id: 1,
      playerId: 'host',
      steps: [38, 39, 0, 1],
    },
    true,
  );

  assert.equal(tl.moveStartMs, MONOPOLY_DICE_ROLL_MS + MONOPOLY_DICE_SETTLE_PAUSE_MS);
  assert.equal(tl.steps.length, 4);
  assert.deepEqual(
    tl.steps.map((s) => s.spaceIndex),
    [38, 39, 0, 1],
  );
  assert.equal(tl.steps[0].atMs, tl.moveStartMs);
  assert.equal(tl.steps[1].atMs, tl.moveStartMs + MONOPOLY_STEP_MS);
  assert.equal(tl.steps[2].passedGo, true);
  assert.equal(tl.steps[3].passedGo, false);
  assert.equal(tl.arrivalMs, tl.moveStartMs + 4 * MONOPOLY_STEP_MS);
  assert.equal(tl.revealModalMs, tl.arrivalMs + MONOPOLY_LANDING_PAUSE_MS);
});

test('buildMonopolyMoveTimeline supports secondary Chance/Go-To-Jail leg cleanly', () => {
  const tl = buildMonopolyMoveTimeline(
    {
      id: 2,
      playerId: 'guest',
      steps: [28, 29, 30],
      secondarySteps: [10],
      secondaryIsTeleport: true,
    },
    true,
  );

  assert.equal(tl.steps.length, 4);
  assert.deepEqual(
    tl.steps.map((s) => s.spaceIndex),
    [28, 29, 30, 10],
  );
  assert.equal(tl.steps[3].isSecondaryLeg, true);
  assert.equal(tl.steps[3].isTeleport, true);
  assert.equal(
    tl.secondaryLegStartMs,
    tl.moveStartMs + 3 * MONOPOLY_STEP_MS + MONOPOLY_SECONDARY_PAUSE_MS,
  );
  assert.equal(tl.arrivalMs, tl.secondaryLegStartMs! + MONOPOLY_TELEPORT_MS);
  assert.equal(tl.revealModalMs, tl.arrivalMs + MONOPOLY_LANDING_PAUSE_MS);
});

test('getInnerColorBandEdge aligns every street color band toward the board interior', () => {
  assert.equal(getInnerColorBandEdge('bottom'), 'top');
  assert.equal(getInnerColorBandEdge('left'), 'right');
  assert.equal(getInnerColorBandEdge('top'), 'bottom');
  assert.equal(getInnerColorBandEdge('right'), 'left');
  assert.equal(getInnerColorBandEdge('corner'), null);
});
