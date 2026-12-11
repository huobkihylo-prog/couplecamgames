import test from 'node:test';
import assert from 'node:assert/strict';
import {
  POOL_FRAME_MARGIN,
  POOL_OUTER_BLEED,
  POOL_TABLE_ASPECT,
  POOL_WORLD_H,
  POOL_WORLD_MAX_X,
  POOL_WORLD_MAX_Y,
  POOL_WORLD_MIN_X,
  POOL_WORLD_MIN_Y,
  POOL_WORLD_W,
  computeFittedPoolCanvasSize,
  computePoolCanvasRenderTransform,
  computeVisualViewportStageBounds,
  mapNormalizedCanvasToWorldPoint,
  mapPointerClientToNormalizedCanvas,
  mapWorldPointToCanvasPx,
} from './poolViewportFit';
import { POOL_POCKETS, POOL_TABLE_H, POOL_TABLE_W } from './poolPhysics';

test('computeVisualViewportStageBounds prefers visualViewport for iPhone Chrome toolbars', () => {
  // iPhone 14 in Chrome with top address bar + bottom toolbar visible: visualViewport is 390x664
  const bounds = computeVisualViewportStageBounds(390, 740, 390, 664, 0, 0, true);
  assert.equal(bounds.viewportW, 390);
  assert.equal(bounds.viewportH, 664);
  // Rotated 90deg clockwise -> logical stage width is viewportH (664), logical height is viewportW (390)
  assert.equal(bounds.logicalW, 664);
  assert.equal(bounds.logicalH, 390);

  // Desktop widescreen (unrotated)
  const desktop = computeVisualViewportStageBounds(1440, 900, 1440, 900, 0, 0, false);
  assert.equal(desktop.logicalW, 1440);
  assert.equal(desktop.logicalH, 900);
});

test('unified world-to-canvas render transform projects 100% of all 4 wooden rails, shadow halo & 6 pockets strictly inside canvas across iPhone, Android, and Desktop', () => {
  const cases = [
    { name: 'iPhone Chrome rotated center (467x336 @ 1.5x)', availW: 467, availH: 336, dpr: 1.5, isPortrait: false },
    { name: 'iPhone Chrome rotated center (568x342 @ 3x)', availW: 568, availH: 342, dpr: 3, isPortrait: false },
    { name: 'iPhone Safari rotated center (748x342 @ 1.5x)', availW: 748, availH: 342, dpr: 1.5, isPortrait: false },
    { name: 'Compact Android rotated center (548x312 @ 1.5x)', availW: 548, availH: 312, dpr: 1.5, isPortrait: false },
    { name: 'Desktop 1440x900 center (1290x810 @ 2x)', availW: 1290, availH: 810, dpr: 2, isPortrait: false },
    { name: 'Unrotated portrait fallback (374x680 @ 1.5x)', availW: 374, availH: 680, dpr: 1.5, isPortrait: true },
  ];

  // Outer wooden cabinet corners AND outer world halo bounds
  const outerBoundsPoints: readonly [number, number][] = [
    [POOL_WORLD_MIN_X, POOL_WORLD_MIN_Y],
    [POOL_WORLD_MAX_X, POOL_WORLD_MIN_Y],
    [POOL_WORLD_MIN_X, POOL_WORLD_MAX_Y],
    [POOL_WORLD_MAX_X, POOL_WORLD_MAX_Y],
    [-POOL_FRAME_MARGIN, -POOL_FRAME_MARGIN],
    [POOL_TABLE_W + POOL_FRAME_MARGIN, -POOL_FRAME_MARGIN],
    [-POOL_FRAME_MARGIN, POOL_TABLE_H + POOL_FRAME_MARGIN],
    [POOL_TABLE_W + POOL_FRAME_MARGIN, POOL_TABLE_H + POOL_FRAME_MARGIN],
  ];

  for (const c of cases) {
    const layout = computeFittedPoolCanvasSize(c.availW, c.availH, c.isPortrait, 2);

    // CSS box fits strictly inside wrapper content box minus safety margin
    assert.ok(
      layout.fittedW <= c.availW - 4,
      `${c.name}: fittedW (${layout.fittedW}) must be <= availW-4 (${c.availW - 4})`,
    );
    assert.ok(
      layout.fittedH <= c.availH - 4,
      `${c.name}: fittedH (${layout.fittedH}) must be <= availH-4 (${c.availH - 4})`,
    );

    const expectedAspect = c.isPortrait ? POOL_WORLD_H / POOL_WORLD_W : POOL_TABLE_ASPECT;
    const actualAspect = layout.fittedW / layout.fittedH;
    assert.ok(
      Math.abs(actualAspect - expectedAspect) < 0.03,
      `${c.name}: aspect ${actualAspect} vs expected ${expectedAspect}`,
    );

    // Backing buffer resolution & unified ctx.setTransform projection
    const bufW = Math.max(1, Math.round(layout.fittedW * c.dpr));
    const bufH = Math.max(1, Math.round(layout.fittedH * c.dpr));
    const transform = computePoolCanvasRenderTransform(bufW, bufH, c.isPortrait);

    // Every single outer halo & hardwood rail corner must sit strictly inside [0, bufW] x [0, bufH]
    for (const [wx, wy] of outerBoundsPoints) {
      const pt = mapWorldPointToCanvasPx(wx, wy, transform);
      assert.ok(
        pt.x >= -0.01 && pt.x <= bufW + 0.01,
        `${c.name}: world corner (${wx},${wy}) px x=${pt.x} outside [0, ${bufW}]`,
      );
      assert.ok(
        pt.y >= -0.01 && pt.y <= bufH + 0.01,
        `${c.name}: world corner (${wx},${wy}) px y=${pt.y} outside [0, ${bufH}]`,
      );
    }

    // Hardwood wooden cabinet corners must have >= POOL_OUTER_BLEED * renderScale margin from canvas edges
    const minBleedPx = POOL_OUTER_BLEED * transform.renderScale - 0.05;
    const woodCorners: readonly [number, number][] = [
      [-POOL_FRAME_MARGIN, -POOL_FRAME_MARGIN],
      [POOL_TABLE_W + POOL_FRAME_MARGIN, POOL_TABLE_H + POOL_FRAME_MARGIN],
    ];
    for (const [wx, wy] of woodCorners) {
      const pt = mapWorldPointToCanvasPx(wx, wy, transform);
      assert.ok(
        pt.x >= minBleedPx && pt.x <= bufW - minBleedPx,
        `${c.name}: wooden rail (${wx},${wy}) x=${pt.x} too close to edge [0, ${bufW}]`,
      );
      assert.ok(
        pt.y >= minBleedPx && pt.y <= bufH - minBleedPx,
        `${c.name}: wooden rail (${wx},${wy}) y=${pt.y} too close to edge [0, ${bufH}]`,
      );
    }

    // All 6 pockets strictly inside canvas buffer
    for (const pocket of POOL_POCKETS) {
      const pt = mapWorldPointToCanvasPx(pocket.x, pocket.y, transform);
      assert.ok(
        pt.x > 0 && pt.x < bufW && pt.y > 0 && pt.y < bufH,
        `${c.name}: pocket ${pocket.index} at (${pt.x}, ${pt.y}) clipped!`,
      );
    }
  }
});

test('unified transform remains unclipped even if canvas backing buffer has an arbitrary non-matching aspect ratio', () => {
  // Even if canvas.width/height is bizarrely shaped (e.g., 300x150 default or ultra-wide 900x200),
  // computePoolCanvasRenderTransform still forces 100% of all 4 wooden rails strictly inside [0, bufW] x [0, bufH].
  for (const [bufW, bufH] of [
    [300, 150],
    [900, 200],
    [240, 500],
  ] as const) {
    const t = computePoolCanvasRenderTransform(bufW, bufH, false);
    const tl = mapWorldPointToCanvasPx(POOL_WORLD_MIN_X, POOL_WORLD_MIN_Y, t);
    const br = mapWorldPointToCanvasPx(POOL_WORLD_MAX_X, POOL_WORLD_MAX_Y, t);
    assert.ok(tl.x >= -1e-6 && tl.y >= -1e-6);
    assert.ok(br.x <= bufW + 1e-6 && br.y <= bufH + 1e-6);
  }
});

test('exact inverse pointer mapping round-trips pixel-perfectly in unrotated desktop, +90deg rotated mobile, and unrotated portrait fallback', () => {
  // 1. iPhone Chrome +90deg rotated landscape
  const layout = computeFittedPoolCanvasSize(568, 342, false, 2);
  const bufW = Math.round(layout.fittedW * 1.5);
  const bufH = Math.round(layout.fittedH * 1.5);
  const transform = computePoolCanvasRenderTransform(bufW, bufH, false);

  const testPoints: readonly [number, number][] = [
    [POOL_TABLE_W / 2, POOL_TABLE_H / 2],
    [-POOL_FRAME_MARGIN, -POOL_FRAME_MARGIN],
    [POOL_TABLE_W + POOL_FRAME_MARGIN, POOL_TABLE_H + POOL_FRAME_MARGIN],
    ...POOL_POCKETS.map((p): [number, number] => [p.x, p.y]),
  ];

  // Unrotated desktop rect
  const desktopRect = { left: 100, top: 80, width: layout.fittedW, height: layout.fittedH };
  // CSS rotate(90deg) clockwise rect (swapped width = fittedH, height = fittedW)
  const rotRect = { left: 42, top: 55, width: layout.fittedH, height: layout.fittedW };

  for (const [wx, wy] of testPoints) {
    const px = mapWorldPointToCanvasPx(wx, wy, transform);
    const nxExpected = px.x / bufW;
    const nyExpected = px.y / bufH;

    // Unrotated desktop round-trip
    const dClientX = desktopRect.left + nxExpected * desktopRect.width;
    const dClientY = desktopRect.top + nyExpected * desktopRect.height;
    const dNorm = mapPointerClientToNormalizedCanvas(dClientX, dClientY, desktopRect, false);
    const dWorld = mapNormalizedCanvasToWorldPoint(dNorm.nx, dNorm.ny, bufW, bufH, transform);
    assert.ok(Math.abs(dWorld.x - wx) < 1e-6, `Desktop x mismatch: ${dWorld.x} vs ${wx}`);
    assert.ok(Math.abs(dWorld.y - wy) < 1e-6, `Desktop y mismatch: ${dWorld.y} vs ${wy}`);

    // +90deg clockwise rotated mobile round-trip
    const rClientX = rotRect.left + (1 - nyExpected) * rotRect.width;
    const rClientY = rotRect.top + nxExpected * rotRect.height;
    const rNorm = mapPointerClientToNormalizedCanvas(rClientX, rClientY, rotRect, true);
    const rWorld = mapNormalizedCanvasToWorldPoint(rNorm.nx, rNorm.ny, bufW, bufH, transform);
    assert.ok(Math.abs(rWorld.x - wx) < 1e-6, `Rotated x mismatch: ${rWorld.x} vs ${wx}`);
    assert.ok(Math.abs(rWorld.y - wy) < 1e-6, `Rotated y mismatch: ${rWorld.y} vs ${wy}`);
  }

  // 2. Unrotated portrait fallback (-90deg canvas rotation) round-trip
  const portLayout = computeFittedPoolCanvasSize(374, 680, true, 2);
  const pBufW = Math.round(portLayout.fittedW * 1.5);
  const pBufH = Math.round(portLayout.fittedH * 1.5);
  const pTransform = computePoolCanvasRenderTransform(pBufW, pBufH, true);
  const pRect = { left: 8, top: 70, width: portLayout.fittedW, height: portLayout.fittedH };

  for (const [wx, wy] of testPoints) {
    const px = mapWorldPointToCanvasPx(wx, wy, pTransform);
    const pClientX = pRect.left + (px.x / pBufW) * pRect.width;
    const pClientY = pRect.top + (px.y / pBufH) * pRect.height;
    const pNorm = mapPointerClientToNormalizedCanvas(pClientX, pClientY, pRect, false);
    const pWorld = mapNormalizedCanvasToWorldPoint(pNorm.nx, pNorm.ny, pBufW, pBufH, pTransform);
    assert.ok(Math.abs(pWorld.x - wx) < 1e-6, `Portrait x mismatch: ${pWorld.x} vs ${wx}`);
    assert.ok(Math.abs(pWorld.y - wy) < 1e-6, `Portrait y mismatch: ${pWorld.y} vs ${wy}`);
  }
});
