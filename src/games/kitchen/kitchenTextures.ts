import * as THREE from 'three';
import type { KitchenMapDef, KitchenMapTheme } from './kitchenMap';

/**
 * Handcrafted 512x512 Procedural Diffuse + Bump/Roughness CanvasTexture Suite
 * for all 3 Moroccan Kitchen Dioramas (Riad, Jemaa el-Fna Night, Royal Wedding).
 * Zero external image dependencies — cleanly disposable via `disposeAll()`.
 */

export interface KitchenTexturePack {
  floorMap: THREE.CanvasTexture;
  floorBump: THREE.CanvasTexture;
  floorAoMap: THREE.CanvasTexture;
  zelligeBorderMap: THREE.CanvasTexture;
  wallPlasterMap: THREE.CanvasTexture;
  wallPlasterBump: THREE.CanvasTexture;
  woodCabinetMap: THREE.CanvasTexture;
  woodCabinetBump: THREE.CanvasTexture;
  counterTopMap: THREE.CanvasTexture;
  counterTopBump: THREE.CanvasTexture;
  taginePatternMap: THREE.CanvasTexture;
  brickOvenMap: THREE.CanvasTexture;
  brickOvenBump: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  lanternHaloMap: THREE.CanvasTexture;
  disposeAll: () => void;
}

function makeCanvas(size: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null } {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return { canvas, ctx: canvas.getContext('2d') };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
  clamp = false,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

function hash2d(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Map #1 (`riad_kitchen`): 512x512 Handcrafted Hexagonal Terracotta Clay Tiles
 * with warm kiln variation (#B86A4C, #A4593E, #C67B5D), fine warm sand grout (#D8C3A8),
 * and crisp emerald-green (#1D6E55) + warm ivory (#EDE3D0) diamond inserts at intersections.
 */
function buildRiadHexTerracottaFloor(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 512;
  const { canvas: cCol, ctx } = makeCanvas(size);
  const { canvas: cBmp, ctx: bctx } = makeCanvas(size);

  if (ctx && bctx) {
    // Warm sand mortar grout base
    ctx.fillStyle = '#D5BC9D';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#484848';
    bctx.fillRect(0, 0, size, size);

    const terracottaPalette = ['#BC6B4D', '#A95C3F', '#C7785A', '#B36345', '#C07052', '#A15539'];
    const cols = 4;
    const rows = 4;
    const cellW = size / cols; // 128
    const cellH = size / rows; // 128

    // Draw staggered octagonal/hexagonal terracotta clay tiles with crisp emerald & ivory diamonds
    for (let r = -1; r <= rows + 1; r++) {
      for (let c = -1; c <= cols + 1; c++) {
        const cx = (c + 0.5) * cellW;
        const cy = (r + 0.5) * cellH;
        const wrapC = ((c % cols) + cols) % cols;
        const wrapR = ((r % rows) + rows) % rows;
        const baseHex =
          terracottaPalette[
            Math.floor(hash2d(wrapC * 17 + wrapR * 31 + 3, wrapR * 13 + 7) * terracottaPalette.length)
          ];
        const half = cellW * 0.468;
        const cut = cellW * 0.168;
        const pts: Array<[number, number]> = [
          [cx - half + cut, cy - half],
          [cx + half - cut, cy - half],
          [cx + half, cy - half + cut],
          [cx + half, cy + half - cut],
          [cx + half - cut, cy + half],
          [cx - half + cut, cy + half],
          [cx - half, cy + half - cut],
          [cx - half, cy - half + cut],
        ];

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.closePath();

        const grad = ctx.createLinearGradient(cx - half, cy - half, cx + half, cy + half);
        grad.addColorStop(0, baseHex);
        grad.addColorStop(0.58, baseHex);
        grad.addColorStop(1, '#7D3B26');
        ctx.fillStyle = grad;
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 224, 190, 0.2)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.clip();
        const seed = wrapC * 13 + wrapR * 29 + 1;
        for (let k = 0; k < 16; k++) {
          const fx = cx + (hash2d(seed + k, 3.1) - 0.5) * half * 1.7;
          const fy = cy + (hash2d(seed + k, 7.9) - 0.5) * half * 1.7;
          ctx.fillStyle = k % 2 === 0 ? 'rgba(54, 20, 9, 0.11)' : 'rgba(255, 218, 182, 0.08)';
          ctx.beginPath();
          ctx.arc(fx, fy, 2 + hash2d(k, seed) * 5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        bctx.save();
        bctx.beginPath();
        bctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) bctx.lineTo(pts[i][0], pts[i][1]);
        bctx.closePath();
        bctx.fillStyle = '#D6D6D6';
        bctx.fill();
        bctx.strokeStyle = '#929292';
        bctx.lineWidth = 3;
        bctx.stroke();
        bctx.restore();
      }
    }

    // Crisp emerald-green (#227656) & warm ivory (#EFE5D0) diamond zellige inserts at every 4-tile corner
    const drawJunctionDiamond = (cx: number, cy: number, isEmerald: boolean) => {
      const r = 16.5;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#D5BC9D';
      ctx.fillRect(-r - 3, -r - 3, (r + 3) * 2, (r + 3) * 2);
      ctx.fillStyle = isEmerald ? '#1D7455' : '#EFE3CA';
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.fillStyle = isEmerald ? 'rgba(110, 231, 183, 0.16)' : 'rgba(255, 250, 238, 0.34)';
      ctx.fillRect(-r + 2, -r + 2, r * 0.9, r * 0.9);
      ctx.strokeStyle = isEmerald ? '#0E3E2D' : '#B7A588';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-r, -r, r * 2, r * 2);
      ctx.restore();

      bctx.save();
      bctx.translate(cx, cy);
      bctx.rotate(Math.PI / 4);
      bctx.fillStyle = '#EAEAEA';
      bctx.fillRect(-r, -r, r * 2, r * 2);
      bctx.restore();
    };

    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        drawJunctionDiamond(c * cellW, r * cellH, (c + r) % 2 === 0);
      }
    }
  }

  return {
    map: finalizeTexture(cCol, true, maxAnisotropy, 6.2, 4.4),
    bump: finalizeTexture(cBmp, false, maxAnisotropy, 6.2, 4.4),
  };
}

/**
 * Map #2 (`jemaa_night`): 512x512 Weathered Marrakech Plaza Sandstone & Terracotta Flagstones
 * accented with subtle ochre-and-emerald inlaid mosaic diamonds.
 */
function buildJemaaFlagstoneFloor(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 512;
  const { canvas: cCol, ctx } = makeCanvas(size);
  const { canvas: cBmp, ctx: bctx } = makeCanvas(size);

  if (ctx && bctx) {
    ctx.fillStyle = '#4B3222';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#3A3A3A';
    bctx.fillRect(0, 0, size, size);

    const stonePalette = ['#9A6A4A', '#7D5339', '#AD7B58', '#8A5D40', '#A37251', '#744D35'];
    const rows = 4;
    const cols = 4;
    const cellW = size / cols;
    const cellH = size / rows;

    for (let r = 0; r < rows; r++) {
      const offset = r % 2 === 0 ? 0 : cellW * 0.5;
      for (let c = -1; c <= cols; c++) {
        const x = c * cellW + offset;
        const y = r * cellH;
        const wrapC = ((c % cols) + cols) % cols;
        const seed = r * 17 + wrapC * 7 + 3;
        const fill = stonePalette[Math.floor(hash2d(seed, 2.3) * stonePalette.length)];
        const pad = 5;

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(x + pad, y + pad, cellW - pad * 2, cellH - pad * 2, 10);
        const grad = ctx.createLinearGradient(x, y, x + cellW, y + cellH);
        grad.addColorStop(0, fill);
        grad.addColorStop(1, '#68442E');
        ctx.fillStyle = grad;
        ctx.fill();

        // Warm bazaar lantern bevel catch
        ctx.strokeStyle = 'rgba(255, 224, 178, 0.22)';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Sandstone mineral wear speckles
        ctx.clip();
        for (let k = 0; k < 22; k++) {
          const sx = x + pad + hash2d(seed + k, 4.1) * (cellW - pad * 2);
          const sy = y + pad + hash2d(seed + k, 9.2) * (cellH - pad * 2);
          ctx.fillStyle = k % 3 === 0 ? 'rgba(255, 220, 170, 0.1)' : 'rgba(32, 18, 10, 0.13)';
          ctx.fillRect(sx, sy, 4, 4);
        }
        ctx.restore();

        bctx.save();
        bctx.beginPath();
        bctx.roundRect(x + pad, y + pad, cellW - pad * 2, cellH - pad * 2, 10);
        bctx.fillStyle = '#CFCFCF';
        bctx.fill();
        bctx.strokeStyle = '#757575';
        bctx.lineWidth = 3;
        bctx.stroke();
        bctx.restore();
      }
    }

    // Ochre & emerald inlaid mosaic diamonds at alternating flagstone intersections
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const dx = c * cellW + (r % 2 === 0 ? 0 : cellW * 0.5);
        const dy = r * cellH;
        const isEmerald = (r + c) % 2 === 0;
        ctx.save();
        ctx.translate(dx, dy);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#4B3222';
        ctx.fillRect(-13, -13, 26, 26);
        ctx.fillStyle = isEmerald ? '#1D6E55' : '#D99B38';
        ctx.fillRect(-10, -10, 20, 20);
        ctx.fillStyle = '#F5E6CC';
        ctx.fillRect(-4, -4, 8, 8);
        ctx.restore();
      }
    }
  }

  return {
    map: finalizeTexture(cCol, true, maxAnisotropy, 5.5, 4.0),
    bump: finalizeTexture(cBmp, false, maxAnisotropy, 5.5, 4.0),
  };
}

/**
 * Map #3 (`royal_wedding`): 512x512 Polished Cream Carrara Marble Tiles (#F3ECE0)
 * with delicate gold veining + 24K brushed-gold (#C99A3B) & deep emerald (#126952) octagram medallions.
 */
function buildRoyalMarbleFloor(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 512;
  const { canvas: cCol, ctx } = makeCanvas(size);
  const { canvas: cBmp, ctx: bctx } = makeCanvas(size);

  if (ctx && bctx) {
    ctx.fillStyle = '#E5DAC7';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#DCDCDC';
    bctx.fillRect(0, 0, size, size);

    // Subtle cream-marble cloud mottling
    for (let i = 0; i < 42; i++) {
      const mx = hash2d(i, 1.3) * size;
      const my = hash2d(i, 5.7) * size;
      const mr = 35 + hash2d(i, 8.2) * 70;
      const rg = ctx.createRadialGradient(mx, my, 4, mx, my, mr);
      rg.addColorStop(0, i % 2 === 0 ? 'rgba(248, 240, 226, 0.34)' : 'rgba(196, 178, 150, 0.22)');
      rg.addColorStop(1, 'rgba(229, 218, 199, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
    }

    // Delicate brushed-gold & warm grey Carrara marble veins
    for (let v = 0; v < 11; v++) {
      ctx.beginPath();
      const sy = v * 48 + 14;
      ctx.moveTo(0, sy);
      ctx.bezierCurveTo(size * 0.3, sy - 22, size * 0.65, sy + 26, size, sy - 8);
      ctx.strokeStyle = v % 3 === 0 ? 'rgba(186, 138, 46, 0.36)' : 'rgba(156, 138, 114, 0.3)';
      ctx.lineWidth = v % 3 === 0 ? 2.5 : 1.8;
      ctx.stroke();
    }

    // 2x2 slab grout lines + double gold & emerald filigree border
    const half = size / 2;
    ctx.strokeStyle = '#C99A3B';
    ctx.lineWidth = 5;
    ctx.strokeRect(4, 4, size - 8, size - 8);
    ctx.strokeStyle = 'rgba(18, 105, 82, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(16, 16, size - 32, size - 32);

    bctx.strokeStyle = '#7A7A7A';
    bctx.lineWidth = 5;
    bctx.strokeRect(2, 2, size - 4, size - 4);
    bctx.beginPath();
    bctx.moveTo(half, 0);
    bctx.lineTo(half, size);
    bctx.moveTo(0, half);
    bctx.lineTo(size, half);
    bctx.stroke();

    const drawOctagram = (cx: number, cy: number, radius: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      const s = radius * 1.42;

      ctx.fillStyle = '#C99A3B';
      ctx.fillRect(-s * 0.56, -s * 0.56, s * 1.12, s * 1.12);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-s * 0.56, -s * 0.56, s * 1.12, s * 1.12);

      ctx.fillStyle = '#126952';
      ctx.fillRect(-s * 0.44, -s * 0.44, s * 0.88, s * 0.88);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-s * 0.44, -s * 0.44, s * 0.88, s * 0.88);

      ctx.fillStyle = '#FBF6EC';
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.34, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#D4A43E';
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    drawOctagram(half, half, 66);
    for (const [cx, cy] of [[0, 0], [size, 0], [0, size], [size, size]]) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#C99A3B';
      ctx.fillRect(-20, -20, 40, 40);
      ctx.fillStyle = '#126952';
      ctx.fillRect(-11, -11, 22, 22);
      ctx.restore();
    }
  }

  return {
    map: finalizeTexture(cCol, true, maxAnisotropy, 5.5, 4.0),
    bump: finalizeTexture(cBmp, false, maxAnisotropy, 5.5, 4.0),
  };
}

/**
 * 512x512 Crisp 3-Row Emerald-Green (#15614A) & Ivory (#F4ECE0) Geometric Zellige Backsplash
 * & Floor Mosaic Border Strip (authentic Moroccan triangle-and-diamond frieze).
 */
function buildZelligeBorderTexture(maxAnisotropy: number, theme: KitchenMapTheme): THREE.CanvasTexture {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size);

  if (ctx) {
    const primary = theme === 'jemaa_night' ? '#14513F' : '#12533F';
    const primaryLight = theme === 'jemaa_night' ? '#1E6C54' : '#1A6B52';
    const ivory = '#E8DCC6';
    const accent = theme === 'royal_wedding' ? '#C29233' : '#A95C3F';

    ctx.fillStyle = primary;
    ctx.fillRect(0, 0, size, size);

    // Top & bottom bold emerald framing rails
    const railH = 44;
    ctx.fillStyle = '#0D4031';
    ctx.fillRect(0, 0, size, railH);
    ctx.fillRect(0, size - railH, size, railH);

    // Warm ivory / gold pinlines
    ctx.fillStyle = theme === 'royal_wedding' ? '#D6A642' : '#E2D4BA';
    ctx.fillRect(0, railH, size, 12);
    ctx.fillRect(0, size - railH - 12, size, 12);

    // 3-row bold interlocking emerald & warm ivory zellige frieze (6 chunky columns for crisp readability)
    const bandTop = railH + 14;
    const bandH = size - (railH + 14) * 2;
    const rowH = bandH / 3;
    const cols = 6;
    const colW = size / cols;

    for (let r = 0; r < 3; r++) {
      const y0 = bandTop + r * rowH;
      const cy = y0 + rowH * 0.5;
      for (let c = 0; c < cols; c++) {
        const x0 = c * colW;
        const cx = x0 + colW * 0.5;
        const isCenterRow = r === 1;

        ctx.fillStyle = (c + r) % 2 === 0 ? primary : primaryLight;
        ctx.fillRect(x0 + 2, y0 + 2, colW - 4, rowH - 4);

        // Crisp warm-ivory interlocking diamond star
        ctx.beginPath();
        ctx.moveTo(cx, y0 + 8);
        ctx.lineTo(x0 + colW - 8, cy);
        ctx.lineTo(cx, y0 + rowH - 8);
        ctx.lineTo(x0 + 8, cy);
        ctx.closePath();
        ctx.fillStyle = ivory;
        ctx.fill();

        // Rich emerald or gold inner jewel lozenge
        const innerScale = isCenterRow ? 0.54 : 0.46;
        ctx.beginPath();
        ctx.moveTo(cx, cy - rowH * 0.5 * innerScale);
        ctx.lineTo(cx + colW * 0.5 * innerScale, cy);
        ctx.lineTo(cx, cy + rowH * 0.5 * innerScale);
        ctx.lineTo(cx - colW * 0.5 * innerScale, cy);
        ctx.closePath();
        ctx.fillStyle = isCenterRow && c % 2 === 1 ? accent : primary;
        ctx.fill();

        // Hand-cut ceramic grout lines
        ctx.strokeStyle = 'rgba(232, 220, 198, 0.42)';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x0 + 1, y0 + 1, colW - 2, rowH - 2);
      }
    }
  }

  return finalizeTexture(canvas, true, maxAnisotropy, 6, 1);
}

/**
 * 512x512 Aged Marrakech Tadelakt Plaster Wall Texture (diffuse + matte plaster bump)
 * with warm organic mottling and subtle vertical ambient-occlusion gradient.
 */
function buildTadelaktPlasterTextures(
  maxAnisotropy: number,
  theme: KitchenMapTheme,
): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const { canvas: cCol, ctx } = makeCanvas(size);
  const { canvas: cBmp, ctx: bctx } = makeCanvas(size);

  if (ctx && bctx) {
    const topColor =
      theme === 'jemaa_night' ? '#7E4D36' : theme === 'royal_wedding' ? '#EFE5D4' : '#CA8E52';
    const midColor =
      theme === 'jemaa_night' ? '#683D2A' : theme === 'royal_wedding' ? '#E4D5BC' : '#B6793E';
    const botColor =
      theme === 'jemaa_night' ? '#522C1D' : theme === 'royal_wedding' ? '#D3C0A2' : '#9E632E';

    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, topColor);
    grad.addColorStop(0.55, midColor);
    grad.addColorStop(1, botColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, size, size);

    // Hand-troweled lime-plaster clouds
    for (let i = 0; i < 95; i++) {
      const px = hash2d(i, 2.7) * size;
      const py = hash2d(i, 6.1) * size;
      const rad = 24 + hash2d(i, 9.4) * 68;
      const light = i % 2 === 0;
      const rg = ctx.createRadialGradient(px, py, 2, px, py, rad);
      rg.addColorStop(
        0,
        light ? 'rgba(255, 245, 226, 0.14)' : 'rgba(92, 54, 28, 0.11)',
      );
      rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);

      const brg = bctx.createRadialGradient(px, py, 2, px, py, rad * 0.7);
      brg.addColorStop(0, light ? 'rgba(220,220,220,0.16)' : 'rgba(40,40,40,0.16)');
      brg.addColorStop(1, 'rgba(128,128,128,0)');
      bctx.fillStyle = brg;
      bctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
    }

    // Fine plaster sand micro-speckle
    for (let i = 0; i < 650; i++) {
      const sx = hash2d(i, 11.1) * size;
      const sy = hash2d(i, 19.7) * size;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 244, 224, 0.08)' : 'rgba(72, 40, 18, 0.07)';
      ctx.fillRect(sx, sy, 2, 2);
      bctx.fillStyle = i % 2 === 0 ? 'rgba(200,200,200,0.2)' : 'rgba(60,60,60,0.2)';
      bctx.fillRect(sx, sy, 2, 2);
    }
  }

  return {
    map: finalizeTexture(cCol, true, maxAnisotropy, 3, 1),
    bump: finalizeTexture(cBmp, false, maxAnisotropy, 3, 1),
  };
}

/**
 * 512x512 Aged Walnut Wood Grain (Map #1 & #2) OR Deep Emerald Velvet & Carved Gebs Base (Map #3)
 */
function buildCabinetWoodTextures(
  maxAnisotropy: number,
  theme: KitchenMapTheme,
): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const { canvas: cCol, ctx } = makeCanvas(size);
  const { canvas: cBmp, ctx: bctx } = makeCanvas(size);

  if (ctx && bctx) {
    if (theme === 'royal_wedding') {
      // Opulent deep emerald-velvet base with carved white gebs stucco filigree trim
      const bg = ctx.createLinearGradient(0, 0, 0, size);
      bg.addColorStop(0, '#136B58');
      bg.addColorStop(0.5, '#0E5848');
      bg.addColorStop(1, '#093E33');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, size, size);

      bctx.fillStyle = '#707070';
      bctx.fillRect(0, 0, size, size);

      // Carved white gebs recessed Moroccan arch panel frame
      ctx.strokeStyle = '#F6EFE2';
      ctx.lineWidth = 14;
      ctx.strokeRect(24, 24, size - 48, size - 48);
      ctx.strokeStyle = '#D4A43E';
      ctx.lineWidth = 6;
      ctx.strokeRect(42, 42, size - 84, size - 84);

      // Subtle diamond velvet quilting
      ctx.strokeStyle = 'rgba(212, 164, 62, 0.16)';
      ctx.lineWidth = 2;
      for (let i = -size; i < size * 2; i += 64) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + size, size);
        ctx.moveTo(i + size, 0);
        ctx.lineTo(i, size);
        ctx.stroke();
      }

      bctx.strokeStyle = '#E5E5E5';
      bctx.lineWidth = 14;
      bctx.strokeRect(24, 24, size - 48, size - 48);
    } else {
      // Warm sunlit walnut cabinet wood (#6A4125 -> #492B17) matching reference diorama
      const baseTop = theme === 'jemaa_night' ? '#5E3820' : '#6D4327';
      const baseBot = theme === 'jemaa_night' ? '#3E2212' : '#4C2C18';
      const grad = ctx.createLinearGradient(0, 0, 0, size);
      grad.addColorStop(0, baseTop);
      grad.addColorStop(0.55, '#5C371F');
      grad.addColorStop(1, baseBot);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      bctx.fillStyle = '#808080';
      bctx.fillRect(0, 0, size, size);

      // Organic longitudinal wood grain streaks
      for (let y = 0; y < size; y += 3) {
        const wave = Math.sin(y * 0.055) * 14;
        const dark = hash2d(y, 1.5) > 0.48;
        ctx.strokeStyle = dark ? 'rgba(32, 16, 7, 0.24)' : 'rgba(138, 92, 54, 0.16)';
        ctx.lineWidth = 1.5 + hash2d(y, 4.4) * 2;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(size * 0.33, y + wave * 0.4, size * 0.66, y - wave * 0.4, size, y);
        ctx.stroke();

        bctx.strokeStyle = dark ? 'rgba(60,60,60,0.35)' : 'rgba(195,195,195,0.28)';
        bctx.lineWidth = 1.5;
        bctx.beginPath();
        bctx.moveTo(0, y);
        bctx.lineTo(size, y);
        bctx.stroke();
      }

      // Subtle darker plank join seams + bottom ambient occlusion shadow
      for (const py of [128, 256, 384]) {
        ctx.fillStyle = 'rgba(20, 10, 4, 0.34)';
        ctx.fillRect(0, py, size, 3);
        bctx.fillStyle = '#383838';
        bctx.fillRect(0, py, size, 3);
      }
      const aoGrad = ctx.createLinearGradient(0, size * 0.72, 0, size);
      aoGrad.addColorStop(0, 'rgba(18, 9, 4, 0)');
      aoGrad.addColorStop(1, 'rgba(18, 9, 4, 0.45)');
      ctx.fillStyle = aoGrad;
      ctx.fillRect(0, size * 0.72, size, size * 0.28);
    }
  }

  return {
    map: finalizeTexture(cCol, true, maxAnisotropy, 1, 1),
    bump: finalizeTexture(cBmp, false, maxAnisotropy, 1, 1),
  };
}

/**
 * 512x512 Countertop Surface Textures:
 * - Riad: Rich satin aged walnut butcher-block wood top (#6B4127 -> #4E2D19) matching the reference image!
 * - Jemaa: Warm hammered copper countertop with subtle dimples & patina!
 * - Royal Wedding: Luminous polished ivory Carrara marble with subtle gold veining!
 */
function buildCounterTopTextures(
  maxAnisotropy: number,
  theme: KitchenMapTheme,
): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const { canvas: cCol, ctx } = makeCanvas(size);
  const { canvas: cBmp, ctx: bctx } = makeCanvas(size);

  if (ctx && bctx) {
    if (theme === 'jemaa_night') {
      // Warm hammered copper sheet
      const grad = ctx.createLinearGradient(0, 0, size, size);
      grad.addColorStop(0, '#C87D4B');
      grad.addColorStop(0.5, '#B3693B');
      grad.addColorStop(1, '#9A542C');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      bctx.fillStyle = '#888888';
      bctx.fillRect(0, 0, size, size);

      for (let i = 0; i < 240; i++) {
        const hx = hash2d(i, 3.3) * size;
        const hy = hash2d(i, 7.1) * size;
        const hr = 8 + hash2d(i, 1.9) * 14;
        const rg = ctx.createRadialGradient(hx - 2, hy - 2, 1, hx, hy, hr);
        rg.addColorStop(0, 'rgba(255, 214, 170, 0.18)');
        rg.addColorStop(0.7, 'rgba(140, 72, 34, 0.08)');
        rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(hx, hy, hr, 0, Math.PI * 2);
        ctx.fill();

        const brg = bctx.createRadialGradient(hx, hy, 1, hx, hy, hr);
        brg.addColorStop(0, 'rgba(65, 65, 65, 0.55)');
        brg.addColorStop(1, 'rgba(170, 170, 170, 0)');
        bctx.fillStyle = brg;
        bctx.beginPath();
        bctx.arc(hx, hy, hr, 0, Math.PI * 2);
        bctx.fill();
      }
    } else if (theme === 'royal_wedding') {
      // Polished warm ivory Carrara marble slab (balanced so ACES tone mapping preserves gold veins)
      ctx.fillStyle = '#EAE0CF';
      ctx.fillRect(0, 0, size, size);
      bctx.fillStyle = '#C8C8C8';
      bctx.fillRect(0, 0, size, size);
      for (let v = 0; v < 9; v++) {
        ctx.beginPath();
        const sy = v * 58 + 16;
        ctx.moveTo(0, sy);
        ctx.bezierCurveTo(size * 0.35, sy - 18, size * 0.65, sy + 20, size, sy - 6);
        ctx.strokeStyle = v % 2 === 0 ? 'rgba(186, 140, 48, 0.34)' : 'rgba(154, 138, 118, 0.28)';
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(186, 138, 46, 0.55)';
      ctx.lineWidth = 8;
      ctx.strokeRect(6, 6, size - 12, size - 12);
    } else {
      // Map #1 Riad: Warm sunlit honey-walnut tabletop (#8A5A36) with lighter beveled perimeter (#A47148)
      const grad = ctx.createLinearGradient(0, 0, size, size);
      grad.addColorStop(0, '#966540');
      grad.addColorStop(0.5, '#8A5A36');
      grad.addColorStop(1, '#784C2C');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      bctx.fillStyle = '#8A8A8A';
      bctx.fillRect(0, 0, size, size);

      for (let y = 0; y < size; y += 3) {
        const dark = hash2d(y, 8.7) > 0.5;
        ctx.strokeStyle = dark ? 'rgba(66, 36, 16, 0.22)' : 'rgba(206, 152, 102, 0.2)';
        ctx.lineWidth = 1.6 + hash2d(y, 2.2) * 1.8;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(
          size * 0.3,
          y + Math.sin(y * 0.04) * 8,
          size * 0.7,
          y - Math.sin(y * 0.04) * 8,
          size,
          y,
        );
        ctx.stroke();

        bctx.strokeStyle = dark ? 'rgba(70,70,70,0.3)' : 'rgba(185,185,185,0.25)';
        bctx.beginPath();
        bctx.moveTo(0, y);
        bctx.lineTo(size, y);
        bctx.stroke();
      }

      // Crisp warm sunlit beveled perimeter highlight (#A47148) along tabletop edge
      ctx.strokeStyle = '#A47148';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, size - 10, size - 10);
      ctx.strokeStyle = 'rgba(54, 28, 12, 0.35)';
      ctx.lineWidth = 3;
      ctx.strokeRect(1.5, 1.5, size - 3, size - 3);
    }
  }

  return {
    map: finalizeTexture(cCol, true, maxAnisotropy, 1, 1),
    bump: finalizeTexture(cBmp, false, maxAnisotropy, 1, 1),
  };
}

/**
 * 512x512 Hand-painted Moroccan Conical Terracotta Tagine Lid Texture
 * with rich glazed burnt-sienna clay and delicate cream-white ethnic chevron & diamond bands.
 */
function buildPaintedTagineTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size);

  if (ctx) {
    // Rich warm terracotta clay gradient (darker near rim, sunlit near top cone)
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, '#B84C28');
    grad.addColorStop(0.5, '#C95A32');
    grad.addColorStop(1, '#9E3D1E');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle wheel-thrown clay horizontal turning lines
    for (let y = 0; y < size; y += 6) {
      ctx.fillStyle = y % 12 === 0 ? 'rgba(255, 224, 188, 0.07)' : 'rgba(60, 18, 6, 0.08)';
      ctx.fillRect(0, y, size, 2);
    }

    // Upper cream-white painted band + dots
    ctx.fillStyle = '#F6ECDC';
    ctx.fillRect(0, 140, size, 12);
    ctx.fillRect(0, 164, size, 6);

    // Classic Moroccan ethnic chevron/triangle band around mid-cone
    const zigTop = 215;
    const zigBot = 315;
    const teeth = 12;
    const step = size / teeth;
    ctx.strokeStyle = '#F7EFE0';
    ctx.lineWidth = 9;
    ctx.lineJoin = 'miter';
    ctx.beginPath();
    for (let i = 0; i <= teeth; i++) {
      const x = i * step;
      if (i === 0) ctx.moveTo(x, zigBot);
      else {
        ctx.lineTo(x - step * 0.5, zigTop);
        ctx.lineTo(x, zigBot);
      }
    }
    ctx.stroke();

    // Delicate cream dots inside every triangle
    ctx.fillStyle = '#F7EFE0';
    for (let i = 0; i < teeth; i++) {
      const cx = (i + 0.5) * step;
      ctx.beginPath();
      ctx.arc(cx, zigBot - 24, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(i * step, zigTop + 18, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Lower double framing line + rim stripe
    ctx.fillStyle = '#F6ECDC';
    ctx.fillRect(0, 356, size, 10);
    ctx.fillStyle = '#6A2410';
    ctx.fillRect(0, 382, size, 14);
    ctx.fillStyle = '#F6ECDC';
    ctx.fillRect(0, 412, size, 14);
  }

  return finalizeTexture(canvas, true, maxAnisotropy, 1, 1);
}

/**
 * 512x512 Hand-laid Artisan Terracotta Brick & Mortar Texture (diffuse + bump)
 * for the Moroccan Wood-Fired Brick Pizza Oven dome and hearth.
 */
function buildBrickOvenTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 512;
  const { canvas: cCol, ctx } = makeCanvas(size);
  const { canvas: cBmp, ctx: bctx } = makeCanvas(size);

  if (ctx && bctx) {
    // Warm sand-lime mortar base
    ctx.fillStyle = '#C9B59A';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#3D3D3D';
    bctx.fillRect(0, 0, size, size);

    const brickPalette = ['#A84A2D', '#963E24', '#B85636', '#8B371F', '#B25232', '#9D4328'];
    const rows = 8;
    const cols = 4;
    const rowH = size / rows;
    const colW = size / cols;
    const mortar = 6;

    for (let r = 0; r < rows; r++) {
      const offset = r % 2 === 0 ? 0 : colW * 0.5;
      for (let c = -1; c <= cols; c++) {
        const bx = c * colW + offset;
        const by = r * rowH;
        const seed = r * 23 + ((c + cols) % cols) * 11 + 5;
        const hex = brickPalette[Math.floor(hash2d(seed, 4.7) * brickPalette.length)];

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(bx + mortar * 0.5, by + mortar * 0.5, colW - mortar, rowH - mortar, 5);
        const grad = ctx.createLinearGradient(bx, by, bx, by + rowH);
        grad.addColorStop(0, hex);
        grad.addColorStop(1, '#6C2816');
        ctx.fillStyle = grad;
        ctx.fill();

        // Subtle kiln-baked clay mineral variation & light soot patina
        ctx.clip();
        for (let k = 0; k < 14; k++) {
          const sx = bx + hash2d(seed + k, 2.1) * colW;
          const sy = by + hash2d(seed + k, 8.3) * rowH;
          ctx.fillStyle = k % 3 === 0 ? 'rgba(255, 210, 170, 0.12)' : 'rgba(28, 12, 6, 0.16)';
          ctx.fillRect(sx, sy, 5, 4);
        }
        ctx.restore();

        bctx.save();
        bctx.beginPath();
        bctx.roundRect(bx + mortar * 0.5, by + mortar * 0.5, colW - mortar, rowH - mortar, 5);
        bctx.fillStyle = '#D8D8D8';
        bctx.fill();
        bctx.strokeStyle = '#7A7A7A';
        bctx.lineWidth = 2.5;
        bctx.stroke();
        bctx.restore();
      }
    }
  }

  return {
    map: finalizeTexture(cCol, true, maxAnisotropy, 2.2, 1.8),
    bump: finalizeTexture(cBmp, false, maxAnisotropy, 2.2, 1.8),
  };
}

/**
 * Soft Ambient Occlusion Overlay baked dynamically for each map's exact solid counter layout,
 * giving warm contact grounding shadows right around perimeter toe-kicks and central islands!
 */
function buildFloorAoOverlayTexture(map: KitchenMapDef, maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, w, h);
    const tileW = w / map.cols;
    const tileH = h / map.rows;

    // Soft radial/blurred AO shadow cast around every solid counter tile onto adjacent floor tiles
    ctx.save();
    for (const tile of map.tiles) {
      if (tile.kind === 'floor') continue;
      const cx = (tile.col + 0.5) * tileW;
      const cy = (tile.row + 0.5) * tileH;
      const rx = tileW * 0.92;
      const grad = ctx.createRadialGradient(cx, cy, tileW * 0.32, cx, cy, rx);
      grad.addColorStop(0, 'rgba(34, 16, 6, 0.52)');
      grad.addColorStop(0.62, 'rgba(34, 16, 6, 0.24)');
      grad.addColorStop(1, 'rgba(34, 16, 6, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(cx - rx, cy - rx, rx * 2, rx * 2);
    }
    ctx.restore();
  }

  return finalizeTexture(canvas, false, maxAnisotropy, 1, 1, true);
}

/**
 * Smooth radial Gaussian contact shadow oval for anchoring the 4 figurine chefs cleanly to the floor.
 */
function buildSoftContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const { canvas, ctx } = makeCanvas(size);
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size * 0.48);
    grad.addColorStop(0, 'rgba(26, 13, 6, 0.58)');
    grad.addColorStop(0.55, 'rgba(26, 13, 6, 0.28)');
    grad.addColorStop(1, 'rgba(26, 13, 6, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Smooth radial golden-amber wall light-wash gradient painted behind hanging Moroccan brass lanterns.
 */
function buildLanternHaloTexture(): THREE.CanvasTexture {
  const size = 256;
  const { canvas, ctx } = makeCanvas(size);
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size * 0.49);
    grad.addColorStop(0, 'rgba(255, 224, 130, 0.72)');
    grad.addColorStop(0.32, 'rgba(255, 192, 92, 0.36)');
    grad.addColorStop(0.68, 'rgba(245, 152, 54, 0.12)');
    grad.addColorStop(1, 'rgba(245, 152, 54, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createKitchenTexturePack(map: KitchenMapDef, maxAnisotropy: number): KitchenTexturePack {
  const floor =
    map.theme === 'jemaa_night'
      ? buildJemaaFlagstoneFloor(maxAnisotropy)
      : map.theme === 'royal_wedding'
        ? buildRoyalMarbleFloor(maxAnisotropy)
        : buildRiadHexTerracottaFloor(maxAnisotropy);

  const zelligeBorderMap = buildZelligeBorderTexture(maxAnisotropy, map.theme);
  const plaster = buildTadelaktPlasterTextures(maxAnisotropy, map.theme);
  const cabinet = buildCabinetWoodTextures(maxAnisotropy, map.theme);
  const counterTop = buildCounterTopTextures(maxAnisotropy, map.theme);
  const taginePatternMap = buildPaintedTagineTexture(maxAnisotropy);
  const brickOven = buildBrickOvenTextures(maxAnisotropy);
  const floorAoMap = buildFloorAoOverlayTexture(map, maxAnisotropy);
  const contactShadowMap = buildSoftContactShadowTexture();
  const lanternHaloMap = buildLanternHaloTexture();

  const all: THREE.Texture[] = [
    floor.map,
    floor.bump,
    floorAoMap,
    zelligeBorderMap,
    plaster.map,
    plaster.bump,
    cabinet.map,
    cabinet.bump,
    counterTop.map,
    counterTop.bump,
    taginePatternMap,
    brickOven.map,
    brickOven.bump,
    contactShadowMap,
    lanternHaloMap,
  ];

  return {
    floorMap: floor.map,
    floorBump: floor.bump,
    floorAoMap,
    zelligeBorderMap,
    wallPlasterMap: plaster.map,
    wallPlasterBump: plaster.bump,
    woodCabinetMap: cabinet.map,
    woodCabinetBump: cabinet.bump,
    counterTopMap: counterTop.map,
    counterTopBump: counterTop.bump,
    taginePatternMap,
    brickOvenMap: brickOven.map,
    brickOvenBump: brickOven.bump,
    contactShadowMap,
    lanternHaloMap,
    disposeAll: () => {
      for (const tex of all) {
        tex.dispose();
      }
    },
  };
}
