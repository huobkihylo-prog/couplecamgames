import type { PoolTableSkin } from '../../game/poolTypes';

/**
 * Deterministic fast PRNG (Mulberry32) so procedural wool-weave & hardwood grain
 * textures render crisply and identically without flicker across redraws.
 */
function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a tileable procedural worsted tournament wool cloth micro-grain texture
 * (fine directional nap & cross-weave fibers at subtle alpha ~0.045–0.06).
 * Baked once onto the static offscreen table canvas -> zero per-frame cost.
 */
export function createFeltGrainTile(tileSize = 144): HTMLCanvasElement {
  const tile = document.createElement('canvas');
  tile.width = tileSize;
  tile.height = tileSize;
  const ctx = tile.getContext('2d');
  if (!ctx) return tile;

  const img = ctx.createImageData(tileSize, tileSize);
  const data = img.data;
  const rng = createSeededRng(8602026);

  // Subtle woven worsted wool micro-grain (fine directional warp + weft fiber variation)
  for (let y = 0; y < tileSize; y += 1) {
    const rowBias = ((y % 3 === 0 ? 1 : -0.4) * 5) + (rng() - 0.5) * 4;
    for (let x = 0; x < tileSize; x += 1) {
      const colBias = (x % 4 === 0 ? 3.5 : -1.5);
      const fiber = (rng() - 0.5) * 28 + rowBias + colBias;
      const idx = (y * tileSize + x) * 4;
      const isLight = fiber >= 0;
      data[idx] = isLight ? 255 : 0;
      data[idx + 1] = isLight ? 255 : 0;
      data[idx + 2] = isLight ? 255 : 0;
      // Fine realistic wool alpha (~0.04–0.06 visual density)
      data[idx + 3] = Math.min(20, Math.max(2, Math.round(Math.abs(fiber) * 0.68)));
    }
  }
  ctx.putImageData(img, 0, 0);

  // Ultra-fine directional nap strokes along table break axis
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.025)';
  ctx.lineWidth = 0.7;
  for (let i = 0; i < 64; i += 1) {
    const sx = rng() * tileSize;
    const sy = rng() * tileSize;
    const len = 8 + rng() * 20;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + len, sy + (rng() - 0.5) * 1.1);
    ctx.stroke();
  }

  return tile;
}

/**
 * Paints procedural natural varnished hardwood grain fibers (walnut, mahogany, or rose-walnut)
 * inside the currently clipped wooden rail region of the static offscreen table canvas.
 */
export function paintHardwoodGrain(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  skin: PoolTableSkin,
): void {
  const rng = createSeededRng(skin === 'golden' ? 4019 : skin === 'girly' ? 7731 : 1927);

  const darkFiber =
    skin === 'golden'
      ? 'rgba(18, 9, 4, 0.25)'
      : skin === 'girly'
        ? 'rgba(42, 16, 24, 0.19)'
        : 'rgba(38, 18, 6, 0.23)';
  const warmFiber =
    skin === 'golden'
      ? 'rgba(148, 94, 52, 0.14)'
      : skin === 'girly'
        ? 'rgba(210, 146, 152, 0.14)'
        : 'rgba(232, 174, 114, 0.16)';

  const miter = 54;
  const x2 = x + width;
  const y2 = y + height;

  const paintHorizontalBand = (bandY: number, bandH: number, clipPts: [number, number][]) => {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(clipPts[0][0], clipPts[0][1]);
    for (let i = 1; i < clipPts.length; i += 1) {
      ctx.lineTo(clipPts[i][0], clipPts[i][1]);
    }
    ctx.closePath();
    ctx.clip();

    const strands = 34;
    for (let i = 0; i < strands; i += 1) {
      const baseY = bandY + (i / strands) * bandH + (rng() - 0.5) * 2.4;
      const amp = 1.0 + rng() * 2.6;
      const freq = 0.0045 + rng() * 0.008;
      const phase = rng() * Math.PI * 2;
      ctx.strokeStyle = i % 3 === 0 ? warmFiber : darkFiber;
      ctx.lineWidth = 0.7 + rng() * 1.35;
      ctx.beginPath();
      for (let px = x; px <= x2; px += 22) {
        const py = baseY + Math.sin(px * freq + phase) * amp;
        if (px === x) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  };

  const paintVerticalBand = (bandX: number, bandW: number, clipPts: [number, number][]) => {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(clipPts[0][0], clipPts[0][1]);
    for (let i = 1; i < clipPts.length; i += 1) {
      ctx.lineTo(clipPts[i][0], clipPts[i][1]);
    }
    ctx.closePath();
    ctx.clip();

    const strands = 34;
    for (let i = 0; i < strands; i += 1) {
      const baseX = bandX + (i / strands) * bandW + (rng() - 0.5) * 2.4;
      const amp = 1.0 + rng() * 2.3;
      const freq = 0.006 + rng() * 0.009;
      const phase = rng() * Math.PI * 2;
      ctx.strokeStyle = i % 3 === 0 ? warmFiber : darkFiber;
      ctx.lineWidth = 0.7 + rng() * 1.3;
      ctx.beginPath();
      for (let py = y; py <= y2; py += 20) {
        const px = baseX + Math.sin(py * freq + phase) * amp;
        if (py === y) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  };

  // Top rail mitered trapezoid (horizontal grain)
  paintHorizontalBand(y, miter, [
    [x, y],
    [x2, y],
    [x2 - miter, y + miter],
    [x + miter, y + miter],
  ]);

  // Bottom rail mitered trapezoid (horizontal grain)
  paintHorizontalBand(y2 - miter, miter, [
    [x + miter, y2 - miter],
    [x2 - miter, y2 - miter],
    [x2, y2],
    [x, y2],
  ]);

  // Left short rail mitered trapezoid (vertical grain — zero cross-hatching!)
  paintVerticalBand(x, miter, [
    [x, y],
    [x + miter, y + miter],
    [x + miter, y2 - miter],
    [x, y2],
  ]);

  // Right short rail mitered trapezoid (vertical grain — zero cross-hatching!)
  paintVerticalBand(x2 - miter, miter, [
    [x2 - miter, y + miter],
    [x2, y],
    [x2, y2],
    [x2 - miter, y2 - miter],
  ]);
}
