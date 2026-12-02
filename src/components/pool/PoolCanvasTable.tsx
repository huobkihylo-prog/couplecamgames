import { useEffect, useRef, type MutableRefObject } from 'react';
import {
  POOL_BALL_RADIUS,
  POOL_CUSHION_DEPTH,
  POOL_CUSHION_VISUALS,
  POOL_FOOT_SPOT_X,
  POOL_FOOT_SPOT_Y,
  POOL_HEAD_STRING_X,
  POOL_POCKETS,
  POOL_POCKET_FACINGS,
  POOL_POCKET_THROATS,
  POOL_TABLE_H,
  POOL_TABLE_W,
  canvasToTablePoint,
  computeAimRaycast,
  findSafeCueBallPlacement,
  quatToBasis3x3Into,
  slerpBallQuaternionInto,
  type PoolBasis3x3,
  type PoolCanvasProjection,
  type PoolQuatScratch,
} from '../../game/poolPhysics';
import type { PoolBall, PoolTableSkin } from '../../game/poolTypes';
import {
  computeCuePullbackPx,
  sampleCameraPunchOffset,
  type PoolCameraPunchFx,
  type PoolContactChalkParticle,
} from '../../game/poolCueStrike';
import { POOL_BALL_STYLES, POOL_SKIN_THEMES } from './PoolArtwork';
import { createFeltGrainTile, paintHardwoodGrain } from './poolTextures';

export interface PoolCanvasRenderState {
  balls: PoolBall[];
  /** Sub-frame fixed-timestep interpolation alpha in [0..1] (1 when resting) */
  renderAlpha: number;
  aimAngle: number;
  power: number;
  /** Smoothly eased tension pullback power (0..1) for fluid cue retraction & cancel return */
  cueVisualPower: number;
  /** Subtle lateral cue tip offset in logical px reflecting chosen English/sidespin */
  cueEnglishOffsetY: number;
  /** Cue strike lunge offset in logical px (negative = forward strike follow-through) */
  cueStrikeOffset: number;
  /** 0..1 smooth fade-out opacity during post-strike recoil */
  cueOpacity: number;
  /** Whether to draw the cue stick + aiming line */
  showCue: boolean;
  /** Whether Ball-in-Hand placement ring is active */
  ballInHand: boolean;
  ballInHandBehindHeadString: boolean;
  /** True when active shooter is on the 8-Ball with Call Pocket enabled */
  needsCallPocket: boolean;
  /** Nominated pocket index 0..5 for the 8-Ball shot (null until tapped) */
  calledPocketId: number | null;
  /** True when the local player is allowed to interact */
  canInteract: boolean;
  guideEnabled: boolean;
  tableSkin: PoolTableSkin;
  isPortrait: boolean;
  isFullscreen: boolean;
  /** Tiny barely-visible pale blue chalk-dust wisp emitted strictly on hard strikes (power > 70%) */
  contactChalkPuff: PoolContactChalkParticle[];
  /** Ultra-subtle damped camera punch (<= 1.5px, 140ms) on high-power Break shots (>= 80%) */
  cameraPunch: PoolCameraPunchFx;
  /** Fixed strike origin during cue follow-through so the stick stays grounded at impact */
  cueAnchorX: number | null;
  cueAnchorY: number | null;
}

interface PoolCanvasTableProps {
  renderStateRef: MutableRefObject<PoolCanvasRenderState>;
  onAimChange: (angle: number) => void;
  onCueBallMove: (x: number, y: number) => void;
  onCueBallCommit: (x: number, y: number) => void;
  onCallPocket?: (pocketIndex: number) => void;
}

const FRAME_MARGIN = 52;
const FULL_LOGICAL_W = POOL_TABLE_W + FRAME_MARGIN * 2;
const FULL_LOGICAL_H = POOL_TABLE_H + FRAME_MARGIN * 2;

/** Polar cap sine/cosine for striped balls (latitude ~33.5 deg -> authentic Aramith band thickness) */
const STRIPE_CAP_S = 0.55;
const STRIPE_CAP_C = Math.sqrt(1 - STRIPE_CAP_S * STRIPE_CAP_S); // ~0.835
const MEDALLION_COS_RHO = 0.888;

/** Portrait thumb lift in CSS px so the finger never blocks the cue ball during Ball-in-Hand */
const PORTRAIT_THUMB_LIFT_PX = 28;

function normalizeAngleDelta(delta: number): number {
  let d = delta;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Draws one geometrically exact 3D spherical polar cap (warm ivory cap of a striped pool ball)
 * around unit pole vector `(px, py, pz)` inside an already-clipped sphere of radius `r` centered at (0, 0).
 */
function drawSphericalPolarCap(
  ctx: CanvasRenderingContext2D,
  r: number,
  px: number,
  py: number,
  pz: number,
): void {
  if (pz <= -STRIPE_CAP_C + 0.004) return;

  const pXY = Math.hypot(px, py);

  if (pz >= STRIPE_CAP_C - 0.004 || pXY < 1e-4) {
    const cx = STRIPE_CAP_S * px * r;
    const cy = STRIPE_CAP_S * py * r;
    const rot = Math.atan2(py, px);
    const rx = Math.max(0.4, STRIPE_CAP_C * Math.abs(pz) * r);
    const ry = STRIPE_CAP_C * r;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  const psi = Math.atan2(py, px);
  const cosAlpha0 = Math.max(-1, Math.min(1, -(STRIPE_CAP_S * pz) / (STRIPE_CAP_C * pXY)));
  const alpha0 = Math.acos(cosAlpha0);
  const xRim = STRIPE_CAP_S / pXY;
  const yRim = STRIPE_CAP_C * Math.sin(alpha0);
  const beta0 = Math.atan2(yRim, xRim);

  ctx.save();
  ctx.rotate(psi);
  ctx.beginPath();
  const steps = 16;
  for (let i = 0; i <= steps; i += 1) {
    const a = -alpha0 + (2 * alpha0 * i) / steps;
    const x = (STRIPE_CAP_S * pXY - STRIPE_CAP_C * pz * Math.cos(a)) * r;
    const y = STRIPE_CAP_C * Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.arc(0, 0, r * 1.03, beta0, -beta0, true);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * High-DPI 60fps HTML5 Canvas renderer for photorealistic tournament 8-Ball Pool.
 * - Cached procedural offscreen table (worsted wool felt micro-grain, overhead pool-lamp illumination,
 *   directional cushion-nose overhang shadows, varnished hardwood grain, recessed diamond sights,
 *   brushed metallic corner/side castings, stitched dark-leather wells & angled pocket facings).
 * - Photorealistic Aramith phenolic resin balls with zero cartoon outlines, tight ambient-occlusion +
 *   directional shadows, felt bounce reflections, crisp speculars, & real vertical gravity pocket drop.
 * - Two-piece tournament spliced maple & rosewood cue stick with Irish linen wrap & felt shadow.
 */
// Pre-allocated zero-GC scratch objects reused across every ball in the 60/120fps rAF loop
const SCRATCH_QUAT: PoolQuatScratch = { qx: 0, qy: 0, qz: 0, qw: 1 };
const SCRATCH_BASIS: PoolBasis3x3 = {
  ux: 1, uy: 0, uz: 0,
  vx: 0, vy: 1, vz: 0,
  nx: 0, ny: 0, nz: 1,
};

export function PoolCanvasTable({
  renderStateRef,
  onAimChange,
  onCueBallMove,
  onCueBallCommit,
  onCallPocket,
}: PoolCanvasTableProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const layoutRef = useRef<PoolCanvasProjection & { cssW: number; cssH: number }>({
    offsetX: 0,
    offsetY: 0,
    scale: 1,
    frameMargin: FRAME_MARGIN,
    isPortrait: false,
    cssW: 920,
    cssH: 460,
  });

  const pointerRef = useRef<{
    active: boolean;
    pointerId: number;
    mode: 'aim' | 'place';
    lastAngleToCue: number;
    lastX: number;
    lastY: number;
    lastTime: number;
    fingerTableX: number;
    fingerTableY: number;
  }>({
    active: false,
    pointerId: -1,
    mode: 'aim',
    lastAngleToCue: 0,
    lastX: 0,
    lastY: 0,
    lastTime: 0,
    fingerTableX: 0,
    fingerTableY: 0,
  });

  const clientToTableCoords = (
    clientX: number,
    clientY: number,
    applyThumbLift = false,
  ): { x: number; y: number } => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: POOL_HEAD_STRING_X, y: POOL_FOOT_SPOT_Y };
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const liftY = applyThumbLift && layoutRef.current.isPortrait ? PORTRAIT_THUMB_LIFT_PX : 0;
    const py = clientY - rect.top - liftY;
    return canvasToTablePoint(px, py, layoutRef.current);
  };

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const syncCanvasSize = () => {
      const rect = container.getBoundingClientRect();
      const cssW = Math.max(220, Math.floor(rect.width));
      const cssH = Math.max(220, Math.floor(rect.height));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== Math.floor(cssW * dpr) || canvas.height !== Math.floor(cssH * dpr)) {
        canvas.width = Math.floor(cssW * dpr);
        canvas.height = Math.floor(cssH * dpr);
      }
      layoutRef.current.cssW = cssW;
      layoutRef.current.cssH = cssH;
    };

    syncCanvasSize();
    const ro = new ResizeObserver(syncCanvasSize);
    ro.observe(container);

    let rafId = 0;

    // Shared procedural worsted wool grain tile (created once per mount)
    const feltGrainTile = createFeltGrainTile(144);

    // Offscreen static tournament table caches:
    // 1) staticBaseCanvas: cabinet ground shadow, worsted felt + pocket throat shelves, dark slate cavities
    // 2) staticRailOverlayCanvas: hardwood rails, diamond sights, metallic castings, stitched leather collars,
    //    and single-source-of-truth cloth-wrapped rubber cushions + rounded jaws (transparent felt & pocket wells)
    //    drawn OVER dropping balls for pixel-perfect under-rail & leather-hood occlusion!
    let cachedSkin: PoolTableSkin | null = null;
    const SHADOW_PAD = 36;
    const STATIC_W = FULL_LOGICAL_W + SHADOW_PAD * 2;
    const STATIC_H = FULL_LOGICAL_H + SHADOW_PAD * 2;
    const BAKE_SCALE = 1.5;
    let staticBaseCanvas: HTMLCanvasElement | null = null;
    let staticRailOverlayCanvas: HTMLCanvasElement | null = null;

    const tracePoly = (c: CanvasRenderingContext2D, pts: readonly [number, number][]) => {
      if (pts.length === 0) return;
      c.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i += 1) {
        c.lineTo(pts[i][0], pts[i][1]);
      }
      c.closePath();
    };

    const getStaticTableLayers = (
      skin: PoolTableSkin,
    ): { base: HTMLCanvasElement; railOverlay: HTMLCanvasElement } => {
      if (staticBaseCanvas && staticRailOverlayCanvas && cachedSkin === skin) {
        return { base: staticBaseCanvas, railOverlay: staticRailOverlayCanvas };
      }
      cachedSkin = skin;
      if (!staticBaseCanvas) {
        staticBaseCanvas = document.createElement('canvas');
        staticBaseCanvas.width = Math.round(STATIC_W * BAKE_SCALE);
        staticBaseCanvas.height = Math.round(STATIC_H * BAKE_SCALE);
      }
      if (!staticRailOverlayCanvas) {
        staticRailOverlayCanvas = document.createElement('canvas');
        staticRailOverlayCanvas.width = Math.round(STATIC_W * BAKE_SCALE);
        staticRailOverlayCanvas.height = Math.round(STATIC_H * BAKE_SCALE);
      }

      const bctx = staticBaseCanvas.getContext('2d');
      const rctx = staticRailOverlayCanvas.getContext('2d');
      if (!bctx || !rctx) {
        return { base: staticBaseCanvas, railOverlay: staticRailOverlayCanvas };
      }

      const theme = POOL_SKIN_THEMES[skin];

      // =========================================================================
      // LAYER 1: BASE CANVAS (Shadow + Recessed Felt + Pocket Shelves + Dark Holes)
      // =========================================================================
      bctx.setTransform(BAKE_SCALE, 0, 0, BAKE_SCALE, 0, 0);
      bctx.clearRect(0, 0, STATIC_W, STATIC_H);
      bctx.save();
      bctx.translate(SHADOW_PAD + FRAME_MARGIN, SHADOW_PAD + FRAME_MARGIN);

      // 1. Natural Ambient Ground Shadow under Solid Hardwood Cabinet
      bctx.save();
      bctx.shadowColor = 'rgba(20, 18, 16, 0.28)';
      bctx.shadowBlur = 28;
      bctx.shadowOffsetX = 0;
      bctx.shadowOffsetY = 12;
      bctx.fillStyle = theme.railOuterDark;
      bctx.beginPath();
      bctx.roundRect(-FRAME_MARGIN, -FRAME_MARGIN, FULL_LOGICAL_W, FULL_LOGICAL_H, 28);
      bctx.fill();
      bctx.restore();

      // Backing dark surround under cushion seams (eliminates any 1px subpixel gaps)
      bctx.fillStyle = theme.cushionDark;
      bctx.beginPath();
      bctx.roundRect(
        -POOL_CUSHION_DEPTH - 2,
        -POOL_CUSHION_DEPTH - 2,
        POOL_TABLE_W + (POOL_CUSHION_DEPTH + 2) * 2,
        POOL_TABLE_H + (POOL_CUSHION_DEPTH + 2) * 2,
        12,
      );
      bctx.fill();

      // 2. Photorealistic Worsted Tournament Felt + Continuous Pocket Throat Shelves
      bctx.save();
      bctx.beginPath();
      bctx.rect(0, 0, POOL_TABLE_W, POOL_TABLE_H);
      for (const throat of POOL_POCKET_THROATS) {
        tracePoly(bctx, throat.points);
      }
      bctx.clip();

      const feltGrad = bctx.createRadialGradient(
        POOL_TABLE_W * 0.5,
        POOL_TABLE_H * 0.48,
        40,
        POOL_TABLE_W * 0.5,
        POOL_TABLE_H * 0.5,
        POOL_TABLE_W * 0.62,
      );
      feltGrad.addColorStop(0, theme.feltCenter);
      feltGrad.addColorStop(0.62, theme.feltMid);
      feltGrad.addColorStop(1, theme.feltEdge);
      bctx.fillStyle = feltGrad;
      bctx.fillRect(
        -POOL_CUSHION_DEPTH - 12,
        -POOL_CUSHION_DEPTH - 12,
        POOL_TABLE_W + (POOL_CUSHION_DEPTH + 12) * 2,
        POOL_TABLE_H + (POOL_CUSHION_DEPTH + 12) * 2,
      );

      // Tiled procedural worsted wool micro-grain weave
      const grainPattern = bctx.createPattern(feltGrainTile, 'repeat');
      if (grainPattern) {
        bctx.fillStyle = grainPattern;
        bctx.fillRect(
          -POOL_CUSHION_DEPTH - 12,
          -POOL_CUSHION_DEPTH - 12,
          POOL_TABLE_W + (POOL_CUSHION_DEPTH + 12) * 2,
          POOL_TABLE_H + (POOL_CUSHION_DEPTH + 12) * 2,
        );
      }

      // Natural Overhead Tournament Pool-Lamp Illumination
      bctx.save();
      bctx.translate(POOL_TABLE_W * 0.5, POOL_TABLE_H * 0.5);
      bctx.scale(1.65, 1);
      const lampGrad = bctx.createRadialGradient(0, 0, 12, 0, 0, POOL_TABLE_H * 0.68);
      lampGrad.addColorStop(0, 'rgba(255, 250, 236, 0.14)');
      lampGrad.addColorStop(0.45, 'rgba(255, 250, 236, 0.05)');
      lampGrad.addColorStop(0.82, 'rgba(6, 14, 18, 0.08)');
      lampGrad.addColorStop(1, 'rgba(4, 10, 14, 0.24)');
      bctx.fillStyle = lampGrad;
      bctx.fillRect(-POOL_TABLE_W, -POOL_TABLE_H, POOL_TABLE_W * 2, POOL_TABLE_H * 2);
      bctx.restore();

      // Authentic Dark Cushion-Nose Overhang Shadows along the 4 straight rails
      const overhangDepth = 11;
      const topShadow = bctx.createLinearGradient(0, 0, 0, overhangDepth);
      topShadow.addColorStop(0, 'rgba(4, 10, 14, 0.44)');
      topShadow.addColorStop(0.55, 'rgba(4, 10, 14, 0.15)');
      topShadow.addColorStop(1, 'rgba(4, 10, 14, 0)');
      bctx.fillStyle = topShadow;
      bctx.fillRect(0, 0, POOL_TABLE_W, overhangDepth);

      const botShadow = bctx.createLinearGradient(0, POOL_TABLE_H, 0, POOL_TABLE_H - overhangDepth);
      botShadow.addColorStop(0, 'rgba(4, 10, 14, 0.42)');
      botShadow.addColorStop(0.55, 'rgba(4, 10, 14, 0.14)');
      botShadow.addColorStop(1, 'rgba(4, 10, 14, 0)');
      bctx.fillStyle = botShadow;
      bctx.fillRect(0, POOL_TABLE_H - overhangDepth, POOL_TABLE_W, overhangDepth);

      const leftShadow = bctx.createLinearGradient(0, 0, overhangDepth, 0);
      leftShadow.addColorStop(0, 'rgba(4, 10, 14, 0.40)');
      leftShadow.addColorStop(0.55, 'rgba(4, 10, 14, 0.13)');
      leftShadow.addColorStop(1, 'rgba(4, 10, 14, 0)');
      bctx.fillStyle = leftShadow;
      bctx.fillRect(0, 0, overhangDepth, POOL_TABLE_H);

      const rightShadow = bctx.createLinearGradient(POOL_TABLE_W, 0, POOL_TABLE_W - overhangDepth, 0);
      rightShadow.addColorStop(0, 'rgba(4, 10, 14, 0.40)');
      rightShadow.addColorStop(0.55, 'rgba(4, 10, 14, 0.13)');
      rightShadow.addColorStop(1, 'rgba(4, 10, 14, 0)');
      bctx.fillStyle = rightShadow;
      bctx.fillRect(POOL_TABLE_W - overhangDepth, 0, overhangDepth, POOL_TABLE_H);

      // Subtle shaded depth right inside pocket throat shelves
      for (const pocket of POOL_POCKETS) {
        const shelfShade = bctx.createRadialGradient(
          pocket.x,
          pocket.y,
          pocket.radius * 0.85,
          pocket.x,
          pocket.y,
          pocket.radius + 14,
        );
        shelfShade.addColorStop(0, 'rgba(3, 8, 12, 0.34)');
        shelfShade.addColorStop(1, 'rgba(3, 8, 12, 0)');
        bctx.fillStyle = shelfShade;
        bctx.beginPath();
        bctx.arc(pocket.x, pocket.y, pocket.radius + 14, 0, Math.PI * 2);
        bctx.fill();
      }

      // Faint Authentic Chalk-Dusted Head-String Line & Cloth Foot-Spot Decal
      bctx.strokeStyle = 'rgba(232, 244, 248, 0.14)';
      bctx.lineWidth = 1.15;
      bctx.beginPath();
      bctx.moveTo(POOL_HEAD_STRING_X, 2);
      bctx.lineTo(POOL_HEAD_STRING_X, POOL_TABLE_H - 2);
      bctx.stroke();

      bctx.fillStyle = 'rgba(232, 244, 248, 0.22)';
      bctx.beginPath();
      bctx.arc(POOL_HEAD_STRING_X, POOL_FOOT_SPOT_Y, 2.2, 0, Math.PI * 2);
      bctx.fill();

      bctx.beginPath();
      bctx.arc(POOL_FOOT_SPOT_X, POOL_FOOT_SPOT_Y, 4.4, 0, Math.PI * 2);
      bctx.fillStyle = 'rgba(18, 20, 24, 0.78)';
      bctx.fill();
      bctx.beginPath();
      bctx.arc(POOL_FOOT_SPOT_X, POOL_FOOT_SPOT_Y, 1.4, 0, Math.PI * 2);
      bctx.fillStyle = 'rgba(244, 240, 232, 0.72)';
      bctx.fill();

      bctx.restore(); // end felt + throat shelf clip

      // 3. Curved Slate Cutout Lip & Deep Matte-Black Pocket Cavities (on base layer beneath dropping balls)
      for (const pocket of POOL_POCKETS) {
        const slateGrad = bctx.createRadialGradient(
          pocket.x,
          pocket.y,
          pocket.radius * 0.55,
          pocket.x,
          pocket.y,
          pocket.radius + 1.4,
        );
        slateGrad.addColorStop(0, '#040507');
        slateGrad.addColorStop(0.72, '#090B0F');
        slateGrad.addColorStop(0.9, '#191D23');
        slateGrad.addColorStop(1, '#282D35');
        bctx.beginPath();
        bctx.arc(pocket.x, pocket.y, pocket.radius + 0.8, 0, Math.PI * 2);
        bctx.fillStyle = slateGrad;
        bctx.fill();

        bctx.beginPath();
        bctx.arc(pocket.x, pocket.y, pocket.radius - 2.2, 0, Math.PI * 2);
        bctx.fillStyle = '#050608';
        bctx.fill();
      }
      bctx.restore();

      // =========================================================================
      // LAYER 2: RAIL & POCKET OVERHANG OVERLAY (Occludes dropping balls naturally!)
      // =========================================================================
      rctx.setTransform(BAKE_SCALE, 0, 0, BAKE_SCALE, 0, 0);
      rctx.clearRect(0, 0, STATIC_W, STATIC_H);
      rctx.save();
      rctx.translate(SHADOW_PAD + FRAME_MARGIN, SHADOW_PAD + FRAME_MARGIN);

      // 1. Varnished Hardwood Rails with Procedural Wood Grain & Satin Varnish Sheens
      rctx.save();
      rctx.beginPath();
      rctx.roundRect(-FRAME_MARGIN, -FRAME_MARGIN, FULL_LOGICAL_W, FULL_LOGICAL_H, 28);
      rctx.clip();

      const woodGrad = rctx.createLinearGradient(
        -FRAME_MARGIN,
        -FRAME_MARGIN,
        POOL_TABLE_W + FRAME_MARGIN,
        POOL_TABLE_H + FRAME_MARGIN,
      );
      woodGrad.addColorStop(0, theme.railOuterLight);
      woodGrad.addColorStop(0.45, theme.railInnerBevel);
      woodGrad.addColorStop(1, theme.railOuterDark);
      rctx.fillStyle = woodGrad;
      rctx.fillRect(-FRAME_MARGIN, -FRAME_MARGIN, FULL_LOGICAL_W, FULL_LOGICAL_H);

      paintHardwoodGrain(rctx, -FRAME_MARGIN, -FRAME_MARGIN, FULL_LOGICAL_W, FULL_LOGICAL_H, skin);

      const varnishTop = rctx.createLinearGradient(0, -FRAME_MARGIN, 0, -14);
      varnishTop.addColorStop(0, 'rgba(255, 248, 232, 0.19)');
      varnishTop.addColorStop(0.32, 'rgba(255, 248, 232, 0.05)');
      varnishTop.addColorStop(0.85, 'rgba(0, 0, 0, 0.14)');
      varnishTop.addColorStop(1, 'rgba(0, 0, 0, 0.34)');
      rctx.fillStyle = varnishTop;
      rctx.fillRect(-FRAME_MARGIN, -FRAME_MARGIN, FULL_LOGICAL_W, FRAME_MARGIN - 14);

      const varnishBottom = rctx.createLinearGradient(
        0,
        POOL_TABLE_H + 14,
        0,
        POOL_TABLE_H + FRAME_MARGIN,
      );
      varnishBottom.addColorStop(0, 'rgba(255, 248, 232, 0.13)');
      varnishBottom.addColorStop(0.45, 'rgba(0, 0, 0, 0.04)');
      varnishBottom.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
      rctx.fillStyle = varnishBottom;
      rctx.fillRect(-FRAME_MARGIN, POOL_TABLE_H + 14, FULL_LOGICAL_W, FRAME_MARGIN - 14);

      // Subtle rail miter seam lines at the 4 corners
      rctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
      rctx.lineWidth = 1;
      rctx.beginPath();
      rctx.moveTo(-FRAME_MARGIN, -FRAME_MARGIN);
      rctx.lineTo(-14, -14);
      rctx.moveTo(POOL_TABLE_W + FRAME_MARGIN, -FRAME_MARGIN);
      rctx.lineTo(POOL_TABLE_W + 14, -14);
      rctx.moveTo(-FRAME_MARGIN, POOL_TABLE_H + FRAME_MARGIN);
      rctx.lineTo(-14, POOL_TABLE_H + 14);
      rctx.moveTo(POOL_TABLE_W + FRAME_MARGIN, POOL_TABLE_H + FRAME_MARGIN);
      rctx.lineTo(POOL_TABLE_W + 14, POOL_TABLE_H + 14);
      rctx.stroke();
      rctx.restore();

      // Crisp cabinet outer border + subtle inner wood lip highlight
      rctx.beginPath();
      rctx.roundRect(-FRAME_MARGIN, -FRAME_MARGIN, FULL_LOGICAL_W, FULL_LOGICAL_H, 28);
      rctx.strokeStyle = theme.railStroke;
      rctx.lineWidth = 2;
      rctx.stroke();

      rctx.beginPath();
      rctx.roundRect(-FRAME_MARGIN + 2, -FRAME_MARGIN + 2, FULL_LOGICAL_W - 4, FULL_LOGICAL_H - 4, 26);
      rctx.strokeStyle = 'rgba(255, 246, 228, 0.18)';
      rctx.lineWidth = 1.2;
      rctx.stroke();

      // 2. Recessed Mother-of-Pearl / Brushed Brass Diamond Sights
      const drawDiamond = (cx: number, cy: number) => {
        rctx.beginPath();
        rctx.moveTo(cx, cy - 4.6);
        rctx.lineTo(cx + 4.6, cy);
        rctx.lineTo(cx, cy + 4.6);
        rctx.lineTo(cx - 4.6, cy);
        rctx.closePath();
        rctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
        rctx.fill();

        const dg = rctx.createLinearGradient(cx - 3.5, cy - 3.5, cx + 3.5, cy + 3.5);
        dg.addColorStop(0, '#FFFFFF');
        dg.addColorStop(0.45, theme.diamondFill);
        dg.addColorStop(1, '#B8AE9A');
        rctx.beginPath();
        rctx.moveTo(cx, cy - 3.8);
        rctx.lineTo(cx + 3.8, cy);
        rctx.lineTo(cx, cy + 3.8);
        rctx.lineTo(cx - 3.8, cy);
        rctx.closePath();
        rctx.fillStyle = dg;
        rctx.fill();
        rctx.strokeStyle = theme.diamondStroke;
        rctx.lineWidth = 0.7;
        rctx.stroke();
      };

      const longSights = [1, 2, 3, 5, 6, 7].map((i) => (POOL_TABLE_W / 8) * i);
      for (const sx of longSights) {
        drawDiamond(sx, -FRAME_MARGIN * 0.66);
        drawDiamond(sx, POOL_TABLE_H + FRAME_MARGIN * 0.66);
      }
      const shortSights = [1, 2, 3].map((i) => (POOL_TABLE_H / 4) * i);
      for (const sy of shortSights) {
        drawDiamond(-FRAME_MARGIN * 0.66, sy);
        drawDiamond(POOL_TABLE_W + FRAME_MARGIN * 0.66, sy);
      }

      // 3. Brushed Metallic Corner & Side Pocket Castings + Stitched Dark-Leather Outer Collars
      for (const pocket of POOL_POCKETS) {
        rctx.beginPath();
        rctx.arc(pocket.x, pocket.y, pocket.radius + 9.2, 0, Math.PI * 2);
        rctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
        rctx.fill();

        const plateGrad = rctx.createLinearGradient(
          pocket.x - 28,
          pocket.y - 28,
          pocket.x + 28,
          pocket.y + 28,
        );
        plateGrad.addColorStop(0, theme.plateLight);
        plateGrad.addColorStop(0.42, theme.plateMid);
        plateGrad.addColorStop(0.85, theme.plateDark);
        plateGrad.addColorStop(1, theme.plateMid);

        rctx.beginPath();
        rctx.arc(pocket.x, pocket.y, pocket.radius + 7.6, 0, Math.PI * 2);
        rctx.fillStyle = plateGrad;
        rctx.fill();
        rctx.strokeStyle = 'rgba(18, 12, 8, 0.65)';
        rctx.lineWidth = 1.2;
        rctx.stroke();

        // Stitched dark-leather collar
        rctx.beginPath();
        rctx.arc(pocket.x, pocket.y, pocket.radius + 3.4, 0, Math.PI * 2);
        rctx.fillStyle = '#1C1613';
        rctx.fill();
        rctx.strokeStyle = 'rgba(92, 70, 54, 0.42)';
        rctx.lineWidth = 1;
        rctx.setLineDash([2.5, 3]);
        rctx.stroke();
        rctx.setLineDash([]);
      }

      // 4. Punch out transparent openings for Felt, Pocket Throat Shelves, & Circular Dark Pocket Holes
      //    so the dropping balls remain visible inside the pocket hole while slipping UNDER the rail/castings!
      rctx.save();
      rctx.globalCompositeOperation = 'destination-out';
      rctx.fillStyle = '#000';
      rctx.fillRect(0, 0, POOL_TABLE_W, POOL_TABLE_H);
      for (const throat of POOL_POCKET_THROATS) {
        rctx.beginPath();
        tracePoly(rctx, throat.points);
        rctx.fill();
      }
      for (const pocket of POOL_POCKETS) {
        rctx.beginPath();
        rctx.arc(pocket.x, pocket.y, pocket.radius, 0, Math.PI * 2);
        rctx.fill();
      }
      rctx.restore();

      // 5. Exact Single-Source-of-Truth Cloth-Wrapped Rubber Cushions with Rounded Jaw Knuckles & Angled Facings
      for (const cushion of POOL_CUSHION_VISUALS) {
        rctx.save();
        rctx.beginPath();
        tracePoly(rctx, cushion.points);
        const cg = rctx.createLinearGradient(
          cushion.gradFrom[0],
          cushion.gradFrom[1],
          cushion.gradTo[0],
          cushion.gradTo[1],
        );
        cg.addColorStop(0, theme.cushionTop);
        cg.addColorStop(0.58, theme.cushionFace);
        cg.addColorStop(1, theme.cushionDark);
        rctx.fillStyle = cg;
        rctx.fill();

        // Crisp subtle cloth cushion nose seam matching exact collision geometry
        rctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
        rctx.lineWidth = 1;
        rctx.stroke();
        rctx.restore();
      }

      // Subtle angled pocket facing seam accents matching exact physics segments
      rctx.save();
      rctx.strokeStyle = 'rgba(0, 0, 0, 0.34)';
      rctx.lineWidth = 1.2;
      for (const f of POOL_POCKET_FACINGS) {
        rctx.beginPath();
        rctx.moveTo(f.ax, f.ay);
        rctx.lineTo(f.bx, f.by);
        rctx.stroke();
      }
      rctx.restore();

      rctx.restore();
      return { base: staticBaseCanvas, railOverlay: staticRailOverlayCanvas };
    };

    const drawBall = (b: PoolBall, isPortrait: boolean, skin: PoolTableSkin, interpAlpha: number) => {
      const style = POOL_BALL_STYLES[b.id] ?? POOL_BALL_STYLES[0];
      const theme = POOL_SKIN_THEMES[skin];
      const isDropping = Boolean(b.pocketing);
      const currDropZ = isDropping ? Math.max(0, Math.min(1, b.pocketDropZ ?? b.sinkProgress ?? 0)) : 0;
      const prevDropZ = isDropping ? Math.max(0, Math.min(1, b.prevDropZ ?? currDropZ)) : 0;
      const dropZ = isDropping ? prevDropZ + (currDropZ - prevDropZ) * interpAlpha : 0;
      if ((b.pocketed && !isDropping) || dropZ >= 1) return;

      // Sub-frame linear interpolation of position for razor-smooth 60/90/120Hz motion
      const bx = b.prevX !== undefined ? b.prevX + (b.x - b.prevX) * interpAlpha : b.x;
      const by = b.prevY !== undefined ? b.prevY + (b.y - b.prevY) * interpAlpha : b.y;

      // Subtle authentic perspective scale from depth z (1.0 -> 0.82 — zero cartoon bubble shrink)
      const scale = isDropping ? 1 - 0.18 * dropZ : 1;
      const dropOpacity = isDropping ? (dropZ > 0.78 ? Math.max(0, 1 - (dropZ - 0.78) / 0.22) : 1) : 1;
      const r = POOL_BALL_RADIUS * scale;

      ctx.save();
      ctx.globalAlpha = dropOpacity;
      const alpha = interpAlpha;

      // 1. Directional Overhead-Lamp Ground Shadow + Tight Dark Ambient-Occlusion Contact Shadow
      if (!isDropping) {
        const lightDx = (bx - POOL_TABLE_W * 0.5) * 0.017;
        const lightDy = (by - POOL_TABLE_H * 0.5) * 0.021;
        const sx = bx + 1.6 + lightDx;
        const sy = by + 2.4 + lightDy;

        const dirShadow = ctx.createRadialGradient(sx, sy, r * 0.22, sx, sy, r * 1.18);
        dirShadow.addColorStop(0, 'rgba(3, 8, 11, 0.38)');
        dirShadow.addColorStop(0.65, 'rgba(3, 8, 11, 0.18)');
        dirShadow.addColorStop(1, 'rgba(3, 8, 11, 0)');
        ctx.fillStyle = dirShadow;
        ctx.beginPath();
        ctx.arc(sx, sy, r * 1.18, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.ellipse(bx + 0.4, by + 1.1, r * 0.64, r * 0.54, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(2, 6, 8, 0.52)';
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(bx, by, r * 1.05, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(2, 4, 6, ${0.46 + dropZ * 0.42})`;
        ctx.fill();
      }

      // Zero-GC shortest-arc quaternion slerp + 3x3 basis extraction
      if (
        alpha < 0.999 &&
        b.prevQx !== undefined &&
        b.prevQy !== undefined &&
        b.prevQz !== undefined &&
        b.prevQw !== undefined
      ) {
        slerpBallQuaternionInto(
          SCRATCH_QUAT,
          b.prevQx,
          b.prevQy,
          b.prevQz,
          b.prevQw,
          b.qx,
          b.qy,
          b.qz,
          b.qw,
          alpha,
        );
        quatToBasis3x3Into(
          SCRATCH_BASIS,
          SCRATCH_QUAT.qx,
          SCRATCH_QUAT.qy,
          SCRATCH_QUAT.qz,
          SCRATCH_QUAT.qw,
        );
      } else {
        quatToBasis3x3Into(SCRATCH_BASIS, b.qx, b.qy, b.qz, b.qw);
      }
      const basis = SCRATCH_BASIS;

      // Clip inside sphere (ZERO cartoon outline stroke!)
      ctx.save();
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.clip();

      // 2. Deep Tournament Aramith Phenolic Resin Sphere Base
      const baseGrad = ctx.createRadialGradient(
        bx - r * 0.28,
        by - r * 0.32,
        r * 0.06,
        bx + r * 0.08,
        by + r * 0.1,
        r * 1.08,
      );
      baseGrad.addColorStop(0, style.base);
      baseGrad.addColorStop(0.68, style.base);
      baseGrad.addColorStop(1, style.dark);
      ctx.fillStyle = baseGrad;
      ctx.fillRect(bx - r, by - r, r * 2, r * 2);

      // 3. True 3D Spherical Warm Ivory Polar Caps for Striped Balls (9..15)
      if (style.stripe) {
        ctx.save();
        ctx.translate(bx, by);
        ctx.fillStyle = '#F5F2EA';
        drawSphericalPolarCap(ctx, r, basis.vx, basis.vy, basis.vz);
        drawSphericalPolarCap(ctx, r, -basis.vx, -basis.vy, -basis.vz);
        ctx.restore();
      }

      // 4. Mathematically Foreshortened Number Medallion or 6-Dot Cue Ball
      if (b.id > 0) {
        if (basis.nz > 0.06) {
          const cx = bx + basis.nx * r * MEDALLION_COS_RHO;
          const cy = by + basis.ny * r * MEDALLION_COS_RHO;
          const discR = r * 0.45;
          const horizonShade = Math.max(0.45, Math.min(1, basis.nz * 1.35));

          ctx.save();
          ctx.transform(basis.ux, basis.uy, basis.vx, basis.vy, cx, cy);

          ctx.beginPath();
          ctx.arc(0, 0, discR, 0, Math.PI * 2);
          ctx.fillStyle = '#F5F2EA';
          ctx.fill();

          if (isPortrait) {
            ctx.rotate(Math.PI / 2);
          }
          ctx.fillStyle = '#14171D';
          ctx.font = `800 ${Math.max(6, Math.round(r * 0.62))}px ui-sans-serif, system-ui, -apple-system, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(b.id), 0, 0.4);

          if (horizonShade < 0.99) {
            ctx.beginPath();
            ctx.arc(0, 0, discR + 0.4, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(10, 12, 16, ${(1 - horizonShade) * 0.62})`;
            ctx.fill();
          }
          ctx.restore();
        }
      } else {
        // Authentic Aramith Pro-Cup 6 crimson-red dots (zero array allocations)
        ctx.fillStyle = 'rgba(186, 28, 34, 0.82)';
        const dotR = r * 0.105;
        const drawSpot = (sx: number, sy: number, sz: number) => {
          if (sz <= 0.08) return;
          const px = bx + sx * r * 0.94;
          const py = by + sy * r * 0.94;
          ctx.beginPath();
          ctx.ellipse(px, py, Math.max(0.45, dotR * sz), dotR, Math.atan2(sy, sx), 0, Math.PI * 2);
          ctx.fill();
        };
        drawSpot(basis.ux, basis.uy, basis.uz);
        drawSpot(-basis.ux, -basis.uy, -basis.uz);
        drawSpot(basis.vx, basis.vy, basis.vz);
        drawSpot(-basis.vx, -basis.vy, -basis.vz);
        drawSpot(basis.nx, basis.ny, basis.nz);
        drawSpot(-basis.nx, -basis.ny, -basis.nz);
      }

      // 5. Fixed Overhead Lambertian Spherical Shading (NEVER rotates with ball)
      const shadeGrad = ctx.createRadialGradient(
        bx - r * 0.25,
        by - r * 0.28,
        r * 0.14,
        bx + r * 0.14,
        by + r * 0.18,
        r * 1.14,
      );
      shadeGrad.addColorStop(0, 'rgba(255, 253, 246, 0.12)');
      shadeGrad.addColorStop(0.58, 'rgba(0, 0, 0, 0)');
      shadeGrad.addColorStop(0.84, 'rgba(6, 10, 14, 0.34)');
      shadeGrad.addColorStop(1, 'rgba(3, 6, 10, 0.56)');
      ctx.fillStyle = shadeGrad;
      ctx.fillRect(bx - r, by - r, r * 2, r * 2);

      // 6. Subtle Felt-Color Bounce Reflection around Lower/Outer Limb
      if (!isDropping) {
        const bounceGrad = ctx.createRadialGradient(
          bx + r * 0.36,
          by + r * 0.42,
          r * 0.12,
          bx + r * 0.12,
          by + r * 0.18,
          r * 0.96,
        );
        bounceGrad.addColorStop(0, theme.feltBounce);
        bounceGrad.addColorStop(0.6, 'rgba(0, 0, 0, 0)');
        bounceGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = bounceGrad;
        ctx.fillRect(bx - r, by - r, r * 2, r * 2);
      }

      // 7. Crisp Curved Overhead Pool-Lamp Specular Reflection
      const specFade = isDropping ? Math.max(0.15, 1 - dropZ * 0.82) : 1;
      ctx.save();
      ctx.translate(bx - r * 0.32, by - r * 0.34);
      ctx.rotate(-0.62);
      const specGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.34);
      specGrad.addColorStop(0, `rgba(255, 254, 248, ${0.86 * specFade})`);
      specGrad.addColorStop(0.45, `rgba(255, 253, 245, ${0.42 * specFade})`);
      specGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = specGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.32, r * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.beginPath();
      ctx.ellipse(bx - r * 0.35, by - r * 0.37, r * 0.11, r * 0.055, -0.62, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${0.92 * specFade})`;
      ctx.fill();

      // 8. Natural Deep-Pocket Shadow Darkening while dropping below the slate edge
      if (isDropping) {
        ctx.fillStyle = `rgba(3, 5, 8, ${Math.min(0.92, Math.pow(dropZ, 0.92) * 0.92)})`;
        ctx.fillRect(bx - r, by - r, r * 2, r * 2);
      }

      ctx.restore(); // end sphere clip (NO cartoon outline!)

      // Clean minimal ivory placement guide for Ball-in-Hand / Pre-Break Kitchen placement
      if (
        b.id === 0 &&
        renderStateRef.current.ballInHand &&
        renderStateRef.current.canInteract &&
        !b.pocketed &&
        !isDropping
      ) {
        const isDraggingCue = pointerRef.current.active && pointerRef.current.mode === 'place';
        ctx.beginPath();
        ctx.arc(bx, by, r + (isDraggingCue ? 7.5 : 6.2), 0, Math.PI * 2);
        ctx.strokeStyle = isDraggingCue
          ? 'rgba(255, 248, 224, 0.92)'
          : 'rgba(245, 242, 234, 0.76)';
        ctx.lineWidth = isDraggingCue ? 1.85 : 1.5;
        ctx.setLineDash([4.5, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        if (pointerRef.current.active && pointerRef.current.mode === 'place' && isPortrait) {
          const fx = pointerRef.current.fingerTableX;
          const fy = pointerRef.current.fingerTableY;
          ctx.beginPath();
          ctx.moveTo(fx, fy);
          ctx.lineTo(bx, by);
          ctx.strokeStyle = 'rgba(245, 242, 234, 0.45)';
          ctx.lineWidth = 1.2;
          ctx.setLineDash([3, 4]);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.beginPath();
          ctx.arc(fx, fy, 9, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(245, 242, 234, 0.62)';
          ctx.lineWidth = 1.3;
          ctx.stroke();
        }
      }

      ctx.restore();
    };

    const drawCueStick = (
      cueX: number,
      cueY: number,
      angle: number,
      visualPower: number,
      strikeOffset: number,
      englishOffsetY: number,
      opacity: number,
      skin: PoolTableSkin,
    ) => {
      if (opacity <= 0.01) return;
      const theme = POOL_SKIN_THEMES[skin];
      const pullBack = computeCuePullbackPx(visualPower) + strikeOffset;
      const tipDist = Math.max(-18, POOL_BALL_RADIUS + 7 + pullBack);
      const cueLength = 356;

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, opacity));
      ctx.translate(cueX, cueY);
      ctx.rotate(angle);
      if (Math.abs(englishOffsetY) > 0.05) {
        ctx.translate(0, englishOffsetY);
      }

      // 1. Soft Realistic Cast Shadow Directly on the Felt Beneath the Cue Stick
      ctx.save();
      ctx.translate(3, 8.5);
      ctx.beginPath();
      ctx.moveTo(-tipDist, -2.5);
      ctx.lineTo(-(tipDist + cueLength + 6), -6.8);
      ctx.lineTo(-(tipDist + cueLength + 6), 6.8);
      ctx.lineTo(-tipDist, 2.5);
      ctx.closePath();
      ctx.fillStyle = 'rgba(3, 9, 12, 0.28)';
      ctx.fill();
      ctx.restore();

      // 2. Domed Chalked Blue Leather Tip
      ctx.beginPath();
      ctx.moveTo(-(tipDist + 5.5), -2.7);
      ctx.quadraticCurveTo(-(tipDist - 0.8), 0, -(tipDist + 5.5), 2.7);
      ctx.closePath();
      const tipGrad = ctx.createLinearGradient(-(tipDist + 5.5), 0, -tipDist, 0);
      tipGrad.addColorStop(0, '#1B2E4B');
      tipGrad.addColorStop(0.55, '#2B6CB0');
      tipGrad.addColorStop(1, '#5897D4');
      ctx.fillStyle = tipGrad;
      ctx.fill();

      // 3. Warm Ivory Ferrule with subtle cylindrical shading
      const ferruleGrad = ctx.createLinearGradient(0, -3.2, 0, 3.2);
      ferruleGrad.addColorStop(0, '#FFFDF8');
      ferruleGrad.addColorStop(0.55, '#EFE9DC');
      ferruleGrad.addColorStop(1, '#BFB6A4');
      ctx.fillStyle = ferruleGrad;
      ctx.fillRect(-(tipDist + 16), -2.85, 10.5, 5.7);

      // 4. Tapered Hard-Rock Maple Shaft with Faint Wood Grain Hairlines
      ctx.beginPath();
      ctx.moveTo(-(tipDist + 16), -2.9);
      ctx.lineTo(-(tipDist + 186), -4.9);
      ctx.lineTo(-(tipDist + 186), 4.9);
      ctx.lineTo(-(tipDist + 16), 2.9);
      ctx.closePath();
      const shaftGrad = ctx.createLinearGradient(0, -5, 0, 5);
      shaftGrad.addColorStop(0, '#FAF0DE');
      shaftGrad.addColorStop(0.45, theme.cueShaft);
      shaftGrad.addColorStop(0.85, '#C4A57B');
      shaftGrad.addColorStop(1, '#8D714D');
      ctx.fillStyle = shaftGrad;
      ctx.fill();

      // Subtle maple shaft wood grain hairlines
      ctx.strokeStyle = 'rgba(130, 92, 48, 0.16)';
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      ctx.moveTo(-(tipDist + 22), -0.9);
      ctx.lineTo(-(tipDist + 182), -1.8);
      ctx.moveTo(-(tipDist + 34), 1.2);
      ctx.lineTo(-(tipDist + 180), 2.1);
      ctx.stroke();

      // 5. Polished Metallic Joint Collar with Dark Phenolic Rings
      ctx.fillStyle = '#181A1F';
      ctx.fillRect(-(tipDist + 195), -5.05, 9, 10.1);
      const jointGrad = ctx.createLinearGradient(0, -5, 0, 5);
      jointGrad.addColorStop(0, '#FAF2DC');
      jointGrad.addColorStop(0.45, theme.cueRing);
      jointGrad.addColorStop(1, '#6C5320');
      ctx.fillStyle = jointGrad;
      ctx.fillRect(-(tipDist + 193), -5.05, 5, 10.1);

      // 6. Dark Rosewood / Ebony Spliced Butt with Sharp Inlaid Veneer Points
      ctx.beginPath();
      ctx.moveTo(-(tipDist + 195), -5.05);
      ctx.lineTo(-(tipDist + cueLength), -7.2);
      ctx.lineTo(-(tipDist + cueLength), 7.2);
      ctx.lineTo(-(tipDist + 195), 5.05);
      ctx.closePath();
      const buttGrad = ctx.createLinearGradient(0, -7.5, 0, 7.5);
      buttGrad.addColorStop(0, theme.cueButt);
      buttGrad.addColorStop(0.55, theme.cueButtAccent);
      buttGrad.addColorStop(1, '#0C0E12');
      ctx.fillStyle = buttGrad;
      ctx.fill();

      // Sharp inlaid maple/ivory splice points on the forearm section
      ctx.save();
      ctx.fillStyle = theme.cueVeneer;
      ctx.globalAlpha = 0.82;
      ctx.beginPath();
      ctx.moveTo(-(tipDist + 202), 0);
      ctx.lineTo(-(tipDist + 246), -3.6);
      ctx.lineTo(-(tipDist + 246), -1.1);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(-(tipDist + 202), 0);
      ctx.lineTo(-(tipDist + 246), 3.6);
      ctx.lineTo(-(tipDist + 246), 1.1);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 7. Textured Irish Linen Grip Wrap
      const wrapStart = -(tipDist + 252);
      const wrapEnd = -(tipDist + 328);
      ctx.beginPath();
      ctx.moveTo(wrapStart, -5.85);
      ctx.lineTo(wrapEnd, -6.85);
      ctx.lineTo(wrapEnd, 6.85);
      ctx.lineTo(wrapStart, 5.85);
      ctx.closePath();
      const wrapGrad = ctx.createLinearGradient(0, -7, 0, 7);
      wrapGrad.addColorStop(0, '#36383E');
      wrapGrad.addColorStop(0.5, theme.cueWrap);
      wrapGrad.addColorStop(1, '#0B0C0E');
      ctx.fillStyle = wrapGrad;
      ctx.fill();

      // Woven linen micro-texture ticks across grip
      ctx.strokeStyle = 'rgba(215, 210, 200, 0.14)';
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      for (let wx = wrapStart - 3; wx > wrapEnd + 2; wx -= 3.5) {
        const halfH = 5.6 + ((wrapStart - wx) / (wrapStart - wrapEnd)) * 0.9;
        ctx.moveTo(wx, -halfH);
        ctx.lineTo(wx, halfH);
      }
      ctx.stroke();

      // Brass/ivory decorative butt ring + black rubber bumper
      ctx.fillStyle = theme.cueRing;
      ctx.fillRect(-(tipDist + 331), -6.9, 3.2, 13.8);
      ctx.fillStyle = '#EFE9DC';
      ctx.fillRect(-(tipDist + 349), -7.1, 4.5, 14.2);

      ctx.fillStyle = '#14161A';
      ctx.beginPath();
      ctx.roundRect(-(tipDist + cueLength + 6), -7.1, 6.5, 14.2, 2.5);
      ctx.fill();

      // Continuous subtle cylindrical overhead highlight along shaft & butt
      ctx.strokeStyle = 'rgba(255, 252, 244, 0.28)';
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(-(tipDist + 16), -1.7);
      ctx.lineTo(-(tipDist + cueLength - 4), -4.1);
      ctx.stroke();

      ctx.restore();
    };

    let lastFrameSig = '';

    const renderFrame = (nowMs: number) => {
      const state = renderStateRef.current;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cssW = layoutRef.current.cssW;
      const cssH = layoutRef.current.cssH;
      const alpha = Math.max(0, Math.min(1, state.renderAlpha));

      const hasActiveEffects =
        state.contactChalkPuff.length > 0 ||
        state.cameraPunch.active ||
        state.needsCallPocket ||
        state.calledPocketId !== null ||
        alpha < 0.999 ||
        Math.abs(state.cueVisualPower - state.power) > 0.002;

      let ballHash = 0;
      for (let i = 0; i < state.balls.length; i += 1) {
        const b = state.balls[i];
        ballHash +=
          Math.round(b.x * 4) * 31 +
          Math.round(b.y * 4) * 17 +
          Math.round(b.qx * 100) * 7 +
          Math.round(b.qy * 100) * 11 +
          Math.round(b.qz * 100) * 13 +
          (b.pocketed ? 5 : 0) +
          (b.pocketing ? 19 : 0) +
          Math.round((b.pocketDropZ ?? b.sinkProgress ?? 0) * 60) * 23;
      }
      const isPlacingCue = pointerRef.current.active && pointerRef.current.mode === 'place';
      const sig = `${cssW}x${cssH}@${dpr}|${state.tableSkin}|${state.isPortrait ? 1 : 0}|${state.isFullscreen ? 1 : 0}|${state.guideEnabled ? 1 : 0}|${state.showCue ? 1 : 0}|${state.ballInHand ? 1 : 0}|${state.ballInHandBehindHeadString ? 1 : 0}|${state.canInteract ? 1 : 0}|${isPlacingCue ? 1 : 0}|${state.aimAngle.toFixed(4)}|${state.cueVisualPower.toFixed(3)}|${state.cueEnglishOffsetY.toFixed(1)}|${state.cueStrikeOffset.toFixed(1)}|${state.cueOpacity.toFixed(2)}|${ballHash}`;

      if (!isPlacingCue && !hasActiveEffects && sig === lastFrameSig) {
        rafId = requestAnimationFrame(renderFrame);
        return;
      }
      lastFrameSig = sig;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Outer TitritGames Cream & Soft Pastel Backdrop (kept intact)
      ctx.fillStyle = '#FAF7F2';
      ctx.fillRect(0, 0, cssW, cssH);

      const pad = state.isFullscreen
        ? state.isPortrait
          ? 1
          : 2
        : state.isPortrait
          ? 3
          : 8;
      const availW = Math.max(120, cssW - pad * 2);
      const availH = Math.max(120, cssH - pad * 2);

      const logicalW = state.isPortrait ? FULL_LOGICAL_H : FULL_LOGICAL_W;
      const logicalH = state.isPortrait ? FULL_LOGICAL_W : FULL_LOGICAL_H;
      const scale = Math.min(availW / logicalW, availH / logicalH);
      const drawW = logicalW * scale;
      const drawH = logicalH * scale;
      const offsetX = (cssW - drawW) / 2;
      const offsetY = (cssH - drawH) / 2;

      layoutRef.current.scale = scale;
      layoutRef.current.offsetX = offsetX;
      layoutRef.current.offsetY = offsetY;
      layoutRef.current.isPortrait = state.isPortrait;

      // Ultra-subtle damped camera punch (<= 1.5px, 140ms) on high-power Break shots (>= 80%)
      const punch = sampleCameraPunchOffset(state.cameraPunch);
      const screenPunchX = state.isPortrait ? punch.y : punch.x;
      const screenPunchY = state.isPortrait ? -punch.x : punch.y;

      ctx.translate(offsetX + screenPunchX, offsetY + screenPunchY);
      ctx.scale(scale, scale);

      if (state.isPortrait) {
        ctx.translate(0, FULL_LOGICAL_W);
        ctx.rotate(-Math.PI / 2);
      }

      ctx.translate(FRAME_MARGIN, FRAME_MARGIN);

      // 1. Baked base layer (ground shadow, worsted felt + pocket shelves, dark slate pocket cavities)
      const tableLayers = getStaticTableLayers(state.tableSkin);
      ctx.drawImage(
        tableLayers.base,
        -(FRAME_MARGIN + SHADOW_PAD),
        -(FRAME_MARGIN + SHADOW_PAD),
        STATIC_W,
        STATIC_H,
      );

      // 1.5 Subtle Pre-Break Kitchen Zone Accent behind Head String (restrained boutique ivory wash)
      if (state.ballInHand && state.ballInHandBehindHeadString && state.canInteract) {
        const isPlacing = pointerRef.current.active && pointerRef.current.mode === 'place';
        ctx.save();
        ctx.fillStyle = isPlacing
          ? 'rgba(250, 247, 242, 0.085)'
          : 'rgba(250, 247, 242, 0.038)';
        ctx.fillRect(0, 0, POOL_HEAD_STRING_X, POOL_TABLE_H);

        ctx.beginPath();
        ctx.moveTo(POOL_HEAD_STRING_X, 4);
        ctx.lineTo(POOL_HEAD_STRING_X, POOL_TABLE_H - 4);
        ctx.strokeStyle = isPlacing
          ? 'rgba(255, 246, 214, 0.56)'
          : 'rgba(245, 242, 234, 0.30)';
        ctx.lineWidth = isPlacing ? 1.5 : 1.1;
        ctx.setLineDash([6, 6]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // 2. Dropping balls rendered BEHIND the overhanging hardwood rails, brass plates, leather hoods, & rubber jaws
      for (let i = 0; i < state.balls.length; i += 1) {
        if (state.balls[i].pocketing) {
          drawBall(state.balls[i], state.isPortrait, state.tableSkin, alpha);
        }
      }

      // 3. Baked rail & pocket casting overlay (pixel-perfect under-rail clipping for falling balls!)
      ctx.drawImage(
        tableLayers.railOverlay,
        -(FRAME_MARGIN + SHADOW_PAD),
        -(FRAME_MARGIN + SHADOW_PAD),
        STATIC_W,
        STATIC_H,
      );

      // 3.5 Refined Call 8-Ball Pocket Target Rings (subtle brushed-gold ring — ZERO cartoon arrows or neon)
      if (state.needsCallPocket || state.calledPocketId !== null) {
        const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.0042);
        ctx.save();
        for (let pIdx = 0; pIdx < POOL_POCKETS.length; pIdx += 1) {
          const pocket = POOL_POCKETS[pIdx];
          const isCalled = state.calledPocketId === pocket.index;
          if (!isCalled && !(state.needsCallPocket && state.canInteract)) {
            continue;
          }

          if (isCalled) {
            // Subtle pulsing brushed-gold tournament ring over the nominated pocket
            const outerR = pocket.radius + 3.5 + pulse * 2.4;
            ctx.beginPath();
            ctx.arc(pocket.x, pocket.y, outerR, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(232, 185, 49, ${0.42 + pulse * 0.34})`;
            ctx.lineWidth = 2.1;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(pocket.x, pocket.y, pocket.radius + 0.8, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(255, 245, 206, 0.88)';
            ctx.lineWidth = 1.4;
            ctx.stroke();
          } else {
            // Understated tappable pocket ring cue while awaiting selection
            const ringR = pocket.radius + 2.2 + pulse * 1.4;
            ctx.beginPath();
            ctx.arc(pocket.x, pocket.y, ringR, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(244, 224, 158, ${0.32 + pulse * 0.24})`;
            ctx.lineWidth = 1.35;
            ctx.setLineDash([4, 4]);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }
        ctx.restore();
      }

      // 4. Clean Precision Aiming Guide (restrained translucent ivory — zero neon glow halos)
      const cueBall = state.balls.find((b) => b.id === 0);
      if (
        state.showCue &&
        state.cueAnchorX === null &&
        state.cueOpacity > 0.5 &&
        cueBall &&
        !cueBall.pocketed &&
        !cueBall.pocketing
      ) {
        const dx = Math.cos(state.aimAngle);
        const dy = Math.sin(state.aimAngle);

        if (state.guideEnabled) {
          const ray = computeAimRaycast(state.balls, state.aimAngle);
          if (ray) {
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(cueBall.x + dx * POOL_BALL_RADIUS, cueBall.y + dy * POOL_BALL_RADIUS);
            ctx.lineTo(ray.ghostX, ray.ghostY);
            ctx.strokeStyle = 'rgba(248, 245, 236, 0.72)';
            ctx.lineWidth = 1.65;
            ctx.setLineDash([7, 6]);
            ctx.lineCap = 'round';
            ctx.stroke();
            ctx.setLineDash([]);

            ctx.beginPath();
            ctx.arc(ray.ghostX, ray.ghostY, POOL_BALL_RADIUS, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(248, 245, 236, 0.08)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(248, 245, 236, 0.68)';
            ctx.lineWidth = 1.4;
            ctx.stroke();

            if (
              ray.hitBallId !== null &&
              ray.targetBallX !== undefined &&
              ray.targetBallY !== undefined &&
              ray.targetDirX !== undefined &&
              ray.targetDirY !== undefined
            ) {
              const targetVecLen = 116;
              ctx.beginPath();
              ctx.moveTo(ray.targetBallX, ray.targetBallY);
              ctx.lineTo(
                ray.targetBallX + ray.targetDirX * targetVecLen,
                ray.targetBallY + ray.targetDirY * targetVecLen,
              );
              ctx.strokeStyle = 'rgba(248, 245, 236, 0.76)';
              ctx.lineWidth = 1.85;
              ctx.lineCap = 'round';
              ctx.stroke();

              if (ray.cueDeflectX !== undefined && ray.cueDeflectY !== undefined) {
                const defLen = 48;
                ctx.beginPath();
                ctx.moveTo(ray.ghostX, ray.ghostY);
                ctx.lineTo(
                  ray.ghostX + ray.cueDeflectX * defLen,
                  ray.ghostY + ray.cueDeflectY * defLen,
                );
                ctx.strokeStyle = 'rgba(248, 245, 236, 0.42)';
                ctx.lineWidth = 1.35;
                ctx.setLineDash([4, 4]);
                ctx.stroke();
                ctx.setLineDash([]);
              }
            } else if (ray.cushionReboundX !== undefined && ray.cushionReboundY !== undefined) {
              ctx.beginPath();
              ctx.moveTo(ray.ghostX, ray.ghostY);
              ctx.lineTo(
                ray.ghostX + ray.cushionReboundX * 62,
                ray.ghostY + ray.cushionReboundY * 62,
              );
              ctx.strokeStyle = 'rgba(248, 245, 236, 0.48)';
              ctx.lineWidth = 1.35;
              ctx.setLineDash([5, 5]);
              ctx.stroke();
              ctx.setLineDash([]);
            }
            ctx.restore();
          }
        } else {
          // Pro Mode (Guide: OFF): subtle ~45px alignment stub directly in front of cue ball
          ctx.save();
          const stubStart = POOL_BALL_RADIUS + 4;
          const stubEnd = stubStart + 45;
          const stubGrad = ctx.createLinearGradient(
            cueBall.x + dx * stubStart,
            cueBall.y + dy * stubStart,
            cueBall.x + dx * stubEnd,
            cueBall.y + dy * stubEnd,
          );
          stubGrad.addColorStop(0, 'rgba(248, 245, 236, 0.56)');
          stubGrad.addColorStop(1, 'rgba(248, 245, 236, 0)');
          ctx.beginPath();
          ctx.moveTo(cueBall.x + dx * stubStart, cueBall.y + dy * stubStart);
          ctx.lineTo(cueBall.x + dx * stubEnd, cueBall.y + dy * stubEnd);
          ctx.strokeStyle = stubGrad;
          ctx.lineWidth = 1.6;
          ctx.lineCap = 'round';
          ctx.stroke();
          ctx.restore();
        }
      }

      // 5. Active felt balls rendered cleanly on top of the playing surface
      for (let i = 0; i < state.balls.length; i += 1) {
        if (!state.balls[i].pocketed && !state.balls[i].pocketing) {
          drawBall(state.balls[i], state.isPortrait, state.tableSkin, alpha);
        }
      }

      // Two-Piece Tournament Cue Stick
      if (state.showCue && cueBall && !cueBall.pocketed && !cueBall.pocketing) {
        const stickX = state.cueAnchorX ?? cueBall.x;
        const stickY = state.cueAnchorY ?? cueBall.y;
        drawCueStick(
          stickX,
          stickY,
          state.aimAngle,
          state.cueVisualPower,
          state.cueStrikeOffset,
          state.cueEnglishOffsetY,
          state.cueOpacity,
          state.tableSkin,
        );
      }

      // Tiny Barely-Visible Pale Blue Chalk-Dust Wisp (emitted strictly on hard strikes > 70% power)
      if (state.contactChalkPuff.length > 0) {
        const puffs = state.contactChalkPuff;
        ctx.save();
        for (let i = 0; i < puffs.length; i += 1) {
          const p = puffs[i];
          const progress = Math.max(0, Math.min(1, p.age / Math.max(0.01, p.life)));
          const alpha = p.alpha * (1 - progress) * (1 - progress);
          if (alpha <= 0.008) continue;
          const rWisp = p.size * (1 + progress * 0.65);
          ctx.globalAlpha = alpha;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rWisp, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [renderStateRef]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const state = renderStateRef.current;
    if (!state.canInteract) return;
    const cueBall = state.balls.find((b) => b.id === 0);
    if (!cueBall || cueBall.pocketed || cueBall.pocketing) return;

    const rawPt = clientToTableCoords(e.clientX, e.clientY, false);

    // Call 8-Ball Pocket: direct tap on any of the 6 pockets selects & highlights it cleanly
    if (state.needsCallPocket && onCallPocket) {
      let bestPocketIdx = -1;
      let bestPocketDist = Infinity;
      for (let i = 0; i < POOL_POCKETS.length; i += 1) {
        const pocket = POOL_POCKETS[i];
        const d = Math.hypot(rawPt.x - pocket.x, rawPt.y - pocket.y);
        if (d <= pocket.radius + 28 && d < bestPocketDist) {
          bestPocketDist = d;
          bestPocketIdx = pocket.index;
        }
      }
      if (bestPocketIdx >= 0) {
        onCallPocket(bestPocketIdx);
        return;
      }
    }

    const distToCue = Math.hypot(rawPt.x - cueBall.x, rawPt.y - cueBall.y);

    e.currentTarget.setPointerCapture(e.pointerId);

    // Ball-in-Hand placement (with ~28px portrait thumb lift so thumb never hides the cue ball)
    if (state.ballInHand && distToCue <= POOL_BALL_RADIUS * 4.2) {
      const liftedPt = clientToTableCoords(e.clientX, e.clientY, true);
      pointerRef.current = {
        active: true,
        pointerId: e.pointerId,
        mode: 'place',
        lastAngleToCue: state.aimAngle,
        lastX: e.clientX,
        lastY: e.clientY,
        lastTime: performance.now(),
        fingerTableX: rawPt.x,
        fingerTableY: rawPt.y,
      };
      const safe = findSafeCueBallPlacement(
        state.balls,
        liftedPt.x,
        liftedPt.y,
        state.ballInHandBehindHeadString,
      );
      onCueBallMove(safe.x, safe.y);
      return;
    }

    const angleToCue = Math.atan2(rawPt.y - cueBall.y, rawPt.x - cueBall.x);
    pointerRef.current = {
      active: true,
      pointerId: e.pointerId,
      mode: 'aim',
      lastAngleToCue: angleToCue,
      lastX: e.clientX,
      lastY: e.clientY,
      lastTime: performance.now(),
      fingerTableX: rawPt.x,
      fingerTableY: rawPt.y,
    };

    // Quick tap far from cue ball points cleanly toward tapped target ball / pocket
    if (distToCue > POOL_BALL_RADIUS * 2.2) {
      onAimChange(angleToCue);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ptr = pointerRef.current;
    if (!ptr.active || ptr.pointerId !== e.pointerId) return;
    const state = renderStateRef.current;
    if (!state.canInteract) return;
    const cueBall = state.balls.find((b) => b.id === 0);
    if (!cueBall || cueBall.pocketed || cueBall.pocketing) return;

    const rawPt = clientToTableCoords(e.clientX, e.clientY, false);
    ptr.fingerTableX = rawPt.x;
    ptr.fingerTableY = rawPt.y;

    if (ptr.mode === 'place') {
      const liftedPt = clientToTableCoords(e.clientX, e.clientY, true);
      const safe = findSafeCueBallPlacement(
        state.balls,
        liftedPt.x,
        liftedPt.y,
        state.ballInHandBehindHeadString,
      );
      onCueBallMove(safe.x, safe.y);
      return;
    }

    const now = performance.now();
    const dt = Math.max(8, now - ptr.lastTime);
    const speedPxPerMs = Math.hypot(e.clientX - ptr.lastX, e.clientY - ptr.lastY) / dt;

    const newAngleToCue = Math.atan2(rawPt.y - cueBall.y, rawPt.x - cueBall.x);
    const rawDelta = normalizeAngleDelta(newAngleToCue - ptr.lastAngleToCue);

    // Fine-Aim Precision: slow drags scale sensitivity smoothly down to 0.28x for effortless thin cuts!
    const precisionScale =
      speedPxPerMs < 0.14 ? 0.28 : speedPxPerMs < 0.35 ? 0.56 : 0.92;
    const nextAngle = state.aimAngle + rawDelta * precisionScale;

    ptr.lastAngleToCue = newAngleToCue;
    ptr.lastX = e.clientX;
    ptr.lastY = e.clientY;
    ptr.lastTime = now;

    onAimChange(nextAngle);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ptr = pointerRef.current;
    if (!ptr.active || ptr.pointerId !== e.pointerId) return;
    if (ptr.mode === 'place') {
      const cueBall = renderStateRef.current.balls.find((b) => b.id === 0);
      if (cueBall) {
        onCueBallCommit(cueBall.x, cueBall.y);
      }
    }
    ptr.active = false;
    ptr.pointerId = -1;
  };

  return (
    <div
      ref={containerRef}
      dir="ltr"
      data-testid="pool-canvas-stage"
      className="relative w-full h-full min-h-0 min-w-0 flex items-center justify-center overflow-hidden select-none touch-none"
    >
      <canvas
        ref={canvasRef}
        data-testid="pool-table-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="absolute inset-0 w-full h-full block cursor-crosshair touch-none"
      />
    </div>
  );
}
