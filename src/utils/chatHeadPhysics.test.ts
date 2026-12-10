import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAT_HEAD_BOTTOM_SAFE,
  CHAT_HEAD_DISMISS_BOTTOM_OFFSET_PX,
  CHAT_HEAD_DISMISS_RADIUS_PX,
  CHAT_HEAD_EDGE_MARGIN,
  CHAT_HEAD_SIZE,
  CHAT_HEAD_TOP_SAFE,
  clampChatHeadY,
  clampDragPoint,
  computeDrawerAnchor,
  detectVirtualKeyboardOpen,
  getDefaultChatHeadPosition,
  getDismissZoneCenter,
  getInwardDirection,
  getSnappedX,
  isDragDistance,
  isWithinDismissZone,
  snapToNearestEdge,
} from './chatHeadPhysics';

const DESKTOP_BOUNDS = { viewportWidth: 1440, viewportHeight: 900 };
const MOBILE_BOUNDS = { viewportWidth: 390, viewportHeight: 844 };

test('isDragDistance distinguishes taps (< 6px) from drags (>= 6px)', () => {
  assert.equal(isDragDistance(0, 0), false);
  assert.equal(isDragDistance(3, 4), false); // hypot = 5 < 6
  assert.equal(isDragDistance(5.9, 0), false);
  assert.equal(isDragDistance(6, 0), true);
  assert.equal(isDragDistance(4.5, 4.5), true); // hypot ~ 6.36 >= 6
});

test('clampChatHeadY protects top bar (72px) and bottom bar (92px)', () => {
  assert.equal(clampChatHeadY(10, MOBILE_BOUNDS), CHAT_HEAD_TOP_SAFE);
  const maxMobileY = MOBILE_BOUNDS.viewportHeight - CHAT_HEAD_BOTTOM_SAFE - CHAT_HEAD_SIZE;
  assert.equal(clampChatHeadY(9999, MOBILE_BOUNDS), maxMobileY);
  assert.equal(clampChatHeadY(300, MOBILE_BOUNDS), 300);
});

test('snapToNearestEdge snaps magnetically to left or right edge with 12px margin', () => {
  const leftSnap = snapToNearestEdge(40, 220, MOBILE_BOUNDS);
  assert.equal(leftSnap.edge, 'left');
  assert.equal(leftSnap.y, 220);
  assert.equal(getSnappedX(leftSnap.edge, MOBILE_BOUNDS), CHAT_HEAD_EDGE_MARGIN);

  const rightSnap = snapToNearestEdge(280, 220, MOBILE_BOUNDS);
  assert.equal(rightSnap.edge, 'right');
  assert.equal(
    getSnappedX(rightSnap.edge, MOBILE_BOUNDS),
    MOBILE_BOUNDS.viewportWidth - CHAT_HEAD_EDGE_MARGIN - CHAT_HEAD_SIZE,
  );
});

test('getInwardDirection expands preview pills & drawers inward toward screen center', () => {
  assert.equal(getInwardDirection('right'), 'left');
  assert.equal(getInwardDirection('left'), 'right');
});

test('clampDragPoint keeps in-flight drag coordinates strictly inside safe bounds by default and allows bottom dismiss zone when requested', () => {
  const pt = clampDragPoint(-50, 2000, MOBILE_BOUNDS);
  assert.equal(pt.x, CHAT_HEAD_EDGE_MARGIN);
  assert.equal(pt.y, MOBILE_BOUNDS.viewportHeight - CHAT_HEAD_BOTTOM_SAFE - CHAT_HEAD_SIZE);

  const dismissPt = clampDragPoint(170, 2000, MOBILE_BOUNDS, true);
  assert.equal(dismissPt.y, MOBILE_BOUNDS.viewportHeight - 16 - CHAT_HEAD_SIZE);
  assert.equal(isWithinDismissZone(dismissPt.x, dismissPt.y, MOBILE_BOUNDS), true);
});

test('getDismissZoneCenter and isWithinDismissZone detect magnetic bottom-center dismiss drops', () => {
  const center = getDismissZoneCenter(MOBILE_BOUNDS);
  assert.equal(center.x, Math.round(MOBILE_BOUNDS.viewportWidth / 2));
  assert.equal(center.y, MOBILE_BOUNDS.viewportHeight - CHAT_HEAD_DISMISS_BOTTOM_OFFSET_PX);

  // Head centered directly on target
  const exactX = center.x - CHAT_HEAD_SIZE / 2;
  const exactY = center.y - CHAT_HEAD_SIZE / 2;
  assert.equal(isWithinDismissZone(exactX, exactY, MOBILE_BOUNDS), true);

  // Just inside magnetic radius
  assert.equal(
    isWithinDismissZone(exactX + CHAT_HEAD_DISMISS_RADIUS_PX - 1, exactY, MOBILE_BOUNDS),
    true,
  );

  // Outside magnetic radius
  assert.equal(
    isWithinDismissZone(exactX + CHAT_HEAD_DISMISS_RADIUS_PX + 2, exactY, MOBILE_BOUNDS),
    false,
  );
  assert.equal(isWithinDismissZone(12, 200, MOBILE_BOUNDS), false);
});

test('computeDrawerAnchor keeps floating drawer inside viewport for both left & right edges', () => {
  const rightPos = getDefaultChatHeadPosition(DESKTOP_BOUNDS);
  const rightAnchor = computeDrawerAnchor(rightPos, DESKTOP_BOUNDS, 340, 410);
  assert.ok(rightAnchor.left >= CHAT_HEAD_EDGE_MARGIN);
  assert.ok(rightAnchor.left + rightAnchor.width <= DESKTOP_BOUNDS.viewportWidth - CHAT_HEAD_EDGE_MARGIN);
  assert.ok(rightAnchor.top >= 64);

  const leftAnchor = computeDrawerAnchor({ edge: 'left', y: 120 }, MOBILE_BOUNDS, 340, 410);
  assert.equal(leftAnchor.left, CHAT_HEAD_EDGE_MARGIN);
  assert.ok(leftAnchor.left + leftAnchor.width <= MOBILE_BOUNDS.viewportWidth - CHAT_HEAD_EDGE_MARGIN);
  assert.ok(leftAnchor.top >= 64);
});

test('detectVirtualKeyboardOpen ignores minor browser chrome changes and detects keyboard open', () => {
  assert.equal(detectVirtualKeyboardOpen(844, 844), false);
  assert.equal(detectVirtualKeyboardOpen(844, 790), false); // 54px browser toolbar delta
  assert.equal(detectVirtualKeyboardOpen(844, 480), true); // 364px iOS keyboard open
});

test('computeDrawerAnchor docks chat drawer cleanly above mobile virtual keyboard via visualViewport', () => {
  const pos = getDefaultChatHeadPosition(MOBILE_BOUNDS);
  const anchor = computeDrawerAnchor(
    pos,
    {
      ...MOBILE_BOUNDS,
      visualViewportHeight: 460,
      visualViewportOffsetTop: 24,
    },
    340,
    410,
  );
  // Drawer stays strictly inside [offsetTop + 8, offsetTop + visualViewportHeight - 8]
  assert.ok(anchor.top >= 32);
  assert.ok(anchor.top + anchor.height <= 24 + 460 - 8);
  assert.equal(anchor.height, 410);
  assert.equal(anchor.top + anchor.height, 24 + 460 - 8);

  // Tight landscape mobile keyboard shrinks height safely without overflowing
  const tightAnchor = computeDrawerAnchor(
    pos,
    {
      viewportWidth: 667,
      viewportHeight: 375,
      visualViewportHeight: 220,
      visualViewportOffsetTop: 0,
    },
    340,
    410,
  );
  assert.equal(tightAnchor.top, 8);
  assert.equal(tightAnchor.height, 204);
});
