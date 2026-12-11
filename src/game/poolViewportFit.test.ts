import test from 'node:test';
import assert from 'node:assert/strict';
import {
  POOL_FRAME_MARGIN,
  POOL_FULL_LOGICAL_H,
  POOL_FULL_LOGICAL_W,
  POOL_TABLE_ASPECT,
  computeFittedPoolCanvasSize,
  computeVisualViewportStageBounds,
  mapNormalizedCanvasToTablePoint,
  mapPointerClientToNormalizedCanvas,
} from './poolViewportFit';
import {
  POOL_POCKETS,
  POOL_TABLE_H,
  POOL_TABLE_W,
  tableToCanvasPoint,
  type PoolCanvasProjection,
} from './poolPhysics';

function buildProj(layout: ReturnType<typeof computeFittedPoolCanvasSize>): PoolCanvasProjection {
  return {
    scale: layout.scale,
    offsetX: layout.offsetX,
    offsetY: layout.offsetY,
    frameMargin: POOL_FRAME_MARGIN,
    isPortrait: layout.isPortrait,
  };
}

test('computeVisualViewportStageBounds prefers visualViewport for iPhone Chrome toolbars', () => {
  // iPhone 14 in Chrome with top address bar + bottom toolbar visible: visualViewport is 390x664 while innerHeight may report larger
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

test('computeFittedPoolCanvasSize fits 100% of all 4 wooden rails & 6 pockets across iPhone, Android, and Desktop', () => {
  const cases = [
    { name: 'iPhone Chrome rotated center (568x342)', availW: 568, availH: 342, isPortrait: false },
    { name: 'iPhone Safari rotated center (748x342)', availW: 748, availH: 342, isPortrait: false },
    { name: 'Compact Android rotated center (548x312)', availW: 548, availH: 312, isPortrait: false },
    { name: 'Desktop 1440x900 center (1290x810)', availW: 1290, availH: 810, isPortrait: false },
    { name: 'Unrotated portrait fallback (374x680)', availW: 374, availH: 680, isPortrait: true },
  ];

  const outerRailCorners: readonly [number, number][] = [
    [-POOL_FRAME_MARGIN, -POOL_FRAME_MARGIN],
    [POOL_TABLE_W + POOL_FRAME_MARGIN, -POOL_FRAME_MARGIN],
    [-POOL_FRAME_MARGIN, POOL_TABLE_H + POOL_FRAME_MARGIN],
    [POOL_TABLE_W + POOL_FRAME_MARGIN, POOL_TABLE_H + POOL_FRAME_MARGIN],
  ];

  for (const c of cases) {
    const layout = computeFittedPoolCanvasSize(c.availW, c.availH, c.isPortrait, 4);
    const proj = buildProj(layout);

    // Strictly fits inside container minus safety margin
    assert.ok(
      layout.fittedW <= c.availW - 8,
      `${c.name}: fittedW (${layout.fittedW}) must be <= availW-8 (${c.availW - 8})`,
    );
    assert.ok(
      layout.fittedH <= c.availH - 8,
      `${c.name}: fittedH (${layout.fittedH}) must be <= availH-8 (${c.availH - 8})`,
    );

    // Aspect ratio preserved closely
    const expectedAspect = c.isPortrait
      ? POOL_FULL_LOGICAL_H / POOL_FULL_LOGICAL_W
      : POOL_TABLE_ASPECT;
    const actualAspect = layout.fittedW / layout.fittedH;
    assert.ok(
      Math.abs(actualAspect - expectedAspect) < 0.03,
      `${c.name}: aspect ${actualAspect} vs expected ${expectedAspect}`,
    );

    // Every outer wooden rail corner must sit strictly inside [0, fittedW] x [0, fittedH]
    for (const [rx, ry] of outerRailCorners) {
      const pt = tableToCanvasPoint(rx, ry, proj);
      assert.ok(
        pt.x >= -0.01 && pt.x <= layout.fittedW + 0.01,
        `${c.name}: rail corner (${rx},${ry}) x=${pt.x} outside [0, ${layout.fittedW}]`,
      );
      assert.ok(
        pt.y >= -0.01 && pt.y <= layout.fittedH + 0.01,
        `${c.name}: rail corner (${rx},${ry}) y=${pt.y} outside [0, ${layout.fittedH}]`,
      );
    }

    // Every single one of the 6 pockets must sit strictly inside [0, fittedW] x [0, fittedH]
    for (const pocket of POOL_POCKETS) {
      const pt = tableToCanvasPoint(pocket.x, pocket.y, proj);
      assert.ok(
        pt.x > 0 && pt.x < layout.fittedW && pt.y > 0 && pt.y < layout.fittedH,
        `${c.name}: pocket ${pocket.index} at (${pt.x}, ${pt.y}) clipped!`,
      );
    }
  }
});

test('mapPointerClientToNormalizedCanvas & table projection round-trip accurately in unrotated and +90deg rotated modes', () => {
  // iPhone Chrome rotated center canvas: logical fittedW=554, fittedH=305
  // Under CSS rotate(90deg) clockwise, screen rect has width=305, height=554
  const layout = computeFittedPoolCanvasSize(568, 342, false, 4);
  const proj = buildProj(layout);

  // 1. Unrotated desktop check
  const desktopRect = { left: 100, top: 80, width: layout.fittedW, height: layout.fittedH };
  const centerNorm = mapPointerClientToNormalizedCanvas(
    desktopRect.left + desktopRect.width * 0.5,
    desktopRect.top + desktopRect.height * 0.5,
    desktopRect,
    false,
  );
  assert.ok(Math.abs(centerNorm.nx - 0.5) < 1e-6);
  assert.ok(Math.abs(centerNorm.ny - 0.5) < 1e-6);
  const centerTable = mapNormalizedCanvasToTablePoint(
    centerNorm.nx,
    centerNorm.ny,
    layout.fittedW,
    layout.fittedH,
    proj,
  );
  assert.ok(Math.abs(centerTable.x - POOL_TABLE_W / 2) < 0.2);
  assert.ok(Math.abs(centerTable.y - POOL_TABLE_H / 2) < 0.2);

  // 2. CSS rotate(90deg) clockwise check
  // Visual bounding box has swapped width = fittedH, height = fittedW
  const rotRect = { left: 42, top: 55, width: layout.fittedH, height: layout.fittedW };

  // Test all 6 pockets + table center: project table -> canvas -> rotated screen -> inverse -> table
  const testPoints: readonly [number, number][] = [
    [POOL_TABLE_W / 2, POOL_TABLE_H / 2],
    ...POOL_POCKETS.map((p): [number, number] => [p.x, p.y]),
  ];

  for (const [tx, ty] of testPoints) {
    const canvasPt = tableToCanvasPoint(tx, ty, proj);
    const nxExpected = canvasPt.x / layout.fittedW;
    const nyExpected = canvasPt.y / layout.fittedH;

    // Forward CSS rotate(90deg) clockwise mapping from normalized local (nx, ny) -> physical screen (clientX, clientY):
    // local +X goes visually DOWN (+clientY), local +Y goes visually LEFT (-clientX)
    const clientX = rotRect.left + (1 - nyExpected) * rotRect.width;
    const clientY = rotRect.top + nxExpected * rotRect.height;

    const norm = mapPointerClientToNormalizedCanvas(clientX, clientY, rotRect, true);
    assert.ok(Math.abs(norm.nx - nxExpected) < 1e-6, `nx mismatch: ${norm.nx} vs ${nxExpected}`);
    assert.ok(Math.abs(norm.ny - nyExpected) < 1e-6, `ny mismatch: ${norm.ny} vs ${nyExpected}`);

    const recovered = mapNormalizedCanvasToTablePoint(
      norm.nx,
      norm.ny,
      layout.fittedW,
      layout.fittedH,
      proj,
    );
    assert.ok(Math.abs(recovered.x - tx) < 0.05, `x mismatch: ${recovered.x} vs ${tx}`);
    assert.ok(Math.abs(recovered.y - ty) < 0.05, `y mismatch: ${recovered.y} vs ${ty}`);
  }
});
