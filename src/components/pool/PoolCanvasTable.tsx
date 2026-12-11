import { useEffect, useRef, type MutableRefObject } from 'react';
import {
  POOL_POWER_CANCEL_THRESHOLD,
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
  computeAimRaycast,
  findSafeCueBallPlacement,
  isCueBallPlacementValid,
  quatToBasis3x3Into,
  slerpBallQuaternionInto,
  type PoolBasis3x3,
  type PoolQuatScratch,
} from '../../game/poolPhysics';
import { getPoolCueById, type PoolCueId } from '../../game/poolCues';
import { isLegalPoolTargetByGroup } from '../../game/poolRules';
import type { PoolBall, PoolBallGroup, PoolTableSkin } from '../../game/poolTypes';
import {
  computeCuePullbackPx,
  sampleCameraPunchOffset,
  type PoolCameraPunchFx,
  type PoolContactChalkParticle,
} from '../../game/poolCueStrike';
import {
  POOL_FRAME_MARGIN,
  POOL_FULL_LOGICAL_H,
  POOL_FULL_LOGICAL_W,
  computeFittedPoolCanvasSize,
  computePoolCanvasRenderTransform,
  mapNormalizedCanvasToWorldPoint,
  mapPointerClientToNormalizedCanvas,
  type PoolCanvasRenderTransform,
} from '../../game/poolViewportFit';
import { useLandscapeModeContext } from '../../hooks/useLandscapeMode';
import { getOptimalCanvasDpr } from '../../utils/mobileRuntime';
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
  /** Active custom cue stick ID from the 5-cue luxury catalog */
  cueId: PoolCueId;
  /** Whether to draw the cue stick */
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
  /** True while balls are moving or cue strike animation is active */
  isSimulating: boolean;
  /** Official 8-ball target legality context for rendering the refined Forbidden Target sign (⊘) */
  isBreakShot: boolean;
  shooterGroup: PoolBallGroup | null;
  shootingForEight: boolean;
  /** True when current Ball-in-Hand cue position is clear of cushions & balls (emerald vs crimson ring) */
  ballInHandPlacementValid: boolean;
  /** Live readback of currently aimed illegal ball ID (null when legal or not aiming) */
  forbiddenTargetBallId: number | null;
}

interface PoolCanvasTableProps {
  renderStateRef: MutableRefObject<PoolCanvasRenderState>;
  /** Explicit flag from LandscapeGameContainer when wrapped in CSS +90deg rotated landscape mode */
  isRotatedLandscape?: boolean;
  onAimChange: (angle: number) => void;
  onCueBallMove: (x: number, y: number) => void;
  onCueBallCommit: (x: number, y: number) => void;
  onBallInHandValidChange?: (valid: boolean) => void;
  onCueBallConfirm?: () => void;
  onCallPocket?: (pocketIndex: number) => void;
  onDirectPowerChange?: (power: number) => void;
  onDirectPowerRelease?: (power: number) => void;
}

const FRAME_MARGIN = POOL_FRAME_MARGIN;
const FULL_LOGICAL_W = POOL_FULL_LOGICAL_W;
const FULL_LOGICAL_H = POOL_FULL_LOGICAL_H;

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
  isRotatedLandscape: isRotatedLandscapeProp,
  onAimChange,
  onCueBallMove,
  onCueBallCommit,
  onBallInHandValidChange,
  onCueBallConfirm,
  onCallPocket,
  onDirectPowerChange,
  onDirectPowerRelease,
}: PoolCanvasTableProps) {
  const { isCssRotated90, logicalWidth, logicalHeight } = useLandscapeModeContext();
  const effectiveIsRotatedLandscape = isRotatedLandscapeProp ?? isCssRotated90;
  const isRotatedLandscapeRef = useRef(effectiveIsRotatedLandscape);
  isRotatedLandscapeRef.current = effectiveIsRotatedLandscape;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const syncCanvasSizeRef = useRef<(() => void) | null>(null);

  const layoutRef = useRef<{
    cssW: number;
    cssH: number;
    dpr: number;
    isPortrait: boolean;
    lastContainerW: number;
    lastContainerH: number;
    renderTransform: PoolCanvasRenderTransform;
  }>({
    cssW: 920,
    cssH: 460,
    dpr: 1,
    isPortrait: false,
    lastContainerW: 0,
    lastContainerH: 0,
    renderTransform: computePoolCanvasRenderTransform(920, 460, false),
  });

  const pointerRef = useRef<{
    active: boolean;
    pointerId: number;
    mode: 'aim' | 'place' | 'pull' | 'cue-pending';
    lastAngleToCue: number;
    lastX: number;
    lastY: number;
    lastTime: number;
    startTableX: number;
    startTableY: number;
    startBackProj: number;
    pullPower: number;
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
    startTableX: 0,
    startTableY: 0,
    startBackProj: 0,
    pullPower: 0,
    fingerTableX: 0,
    fingerTableY: 0,
  });

  const lastCueTapRef = useRef<{ time: number; x: number; y: number } | null>(null);
  const placeStartRef = useRef<{
    clientX: number;
    clientY: number;
    tappedOnCue: boolean;
    moved: boolean;
  } | null>(null);

  const clampFeltCoords = (
    x: number,
    y: number,
    behindHeadString: boolean,
  ): { x: number; y: number } => {
    const minX = POOL_BALL_RADIUS + 1.5;
    const maxX = behindHeadString
      ? POOL_HEAD_STRING_X - POOL_BALL_RADIUS
      : POOL_TABLE_W - POOL_BALL_RADIUS - 1.5;
    const minY = POOL_BALL_RADIUS + 1.5;
    const maxY = POOL_TABLE_H - POOL_BALL_RADIUS - 1.5;
    return {
      x: Math.max(minX, Math.min(maxX, x)),
      y: Math.max(minY, Math.min(maxY, y)),
    };
  };

  const getWorldPoint = (
    clientX: number,
    clientY: number,
    applyThumbLift = false,
  ): { x: number; y: number } => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: POOL_HEAD_STRING_X, y: POOL_FOOT_SPOT_Y };
    const rect = canvas.getBoundingClientRect();
    const { nx, ny } = mapPointerClientToNormalizedCanvas(
      clientX,
      clientY,
      rect,
      isRotatedLandscapeRef.current,
    );
    const transform = layoutRef.current.renderTransform;
    const liftCanvasPxY =
      applyThumbLift && transform.isPortrait
        ? PORTRAIT_THUMB_LIFT_PX * (layoutRef.current.dpr || 1)
        : 0;
    return mapNormalizedCanvasToWorldPoint(
      nx,
      ny,
      canvas.width,
      canvas.height,
      transform,
      liftCanvasPxY,
    );
  };

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const syncCanvasSize = () => {
      // Measure ONLY unrotated container.clientWidth / clientHeight minus container CSS padding
      // (NEVER getBoundingClientRect(), which swaps width/height under CSS rotate(90deg)!).
      const rawW = container.clientWidth;
      const rawH = container.clientHeight;
      if (rawW <= 0 || rawH <= 0) return;

      const cs = window.getComputedStyle(container);
      const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
      const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
      const contentW = Math.max(120, Math.floor(rawW - padX));
      const contentH = Math.max(80, Math.floor(rawH - padY));

      const isPortrait = renderStateRef.current.isPortrait;
      const fitted = computeFittedPoolCanvasSize(contentW, contentH, isPortrait, 2);
      const dpr = getOptimalCanvasDpr();
      const targetBufW = Math.max(1, Math.round(fitted.fittedW * dpr));
      const targetBufH = Math.max(1, Math.round(fitted.fittedH * dpr));

      const cssWStr = `${fitted.fittedW}px`;
      const cssHStr = `${fitted.fittedH}px`;
      if (canvas.style.width !== cssWStr) canvas.style.width = cssWStr;
      if (canvas.style.height !== cssHStr) canvas.style.height = cssHStr;
      if (canvas.style.maxWidth !== '100%') canvas.style.maxWidth = '100%';
      if (canvas.style.maxHeight !== '100%') canvas.style.maxHeight = '100%';
      if (canvas.style.display !== 'block') canvas.style.display = 'block';

      if (canvas.width !== targetBufW || canvas.height !== targetBufH) {
        canvas.width = targetBufW;
        canvas.height = targetBufH;
      }

      layoutRef.current.cssW = fitted.fittedW;
      layoutRef.current.cssH = fitted.fittedH;
      layoutRef.current.dpr = dpr;
      layoutRef.current.isPortrait = fitted.isPortrait;
      layoutRef.current.lastContainerW = rawW;
      layoutRef.current.lastContainerH = rawH;
      layoutRef.current.renderTransform = computePoolCanvasRenderTransform(
        canvas.width,
        canvas.height,
        fitted.isPortrait,
      );
    };

    syncCanvasSizeRef.current = syncCanvasSize;
    syncCanvasSize();
    const ro = new ResizeObserver(syncCanvasSize);
    ro.observe(container);
    window.addEventListener('resize', syncCanvasSize, { passive: true });
    window.addEventListener('orientationchange', syncCanvasSize, { passive: true });
    const vv = window.visualViewport;
    vv?.addEventListener('resize', syncCanvasSize, { passive: true });

    let rafId = 0;
    let isDisposed = false;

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

      // 3. Curved Slate Cutout Lip & Deep Matte-Black Leather-Lined Pocket Cavities
      for (const pocket of POOL_POCKETS) {
        const slateGrad = bctx.createRadialGradient(
          pocket.x,
          pocket.y,
          pocket.radius * 0.45,
          pocket.x,
          pocket.y,
          pocket.radius + 1.4,
        );
        slateGrad.addColorStop(0, '#04060A');
        slateGrad.addColorStop(0.7, '#070A0E');
        slateGrad.addColorStop(0.9, '#161B23');
        slateGrad.addColorStop(1, '#262C36');
        bctx.beginPath();
        bctx.arc(pocket.x, pocket.y, pocket.radius + 0.8, 0, Math.PI * 2);
        bctx.fillStyle = slateGrad;
        bctx.fill();

        bctx.beginPath();
        bctx.arc(pocket.x, pocket.y, pocket.radius - 2.2, 0, Math.PI * 2);
        bctx.fillStyle = '#070A0E';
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
        // Luxury Tournament White Cue Ball with EXACTLY ONE crisp crimson-red dot (#DC2626)
        // driven by the 3D quaternion orientation (basis.nx, basis.ny, basis.nz) so it visibly rolls,
        // curves with spin, and disappears cleanly around the back hemisphere.
        if (basis.nz > 0.05) {
          const px = bx + basis.nx * r * 0.9;
          const py = by + basis.ny * r * 0.9;
          const dotR = r * 0.165;
          const rot = Math.atan2(basis.ny, basis.nx);
          const horizonAlpha = Math.max(0.42, Math.min(0.96, basis.nz * 1.4));
          ctx.save();
          ctx.fillStyle = `rgba(220, 38, 38, ${horizonAlpha})`;
          ctx.beginPath();
          ctx.ellipse(px, py, Math.max(0.65, dotR * basis.nz), dotR, rot, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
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

      // Ball-in-Hand / Pre-Break Kitchen placement halo (emerald when valid, crimson when blocked)
      if (
        b.id === 0 &&
        renderStateRef.current.ballInHand &&
        renderStateRef.current.canInteract &&
        !renderStateRef.current.isSimulating &&
        !b.pocketed &&
        !isDropping
      ) {
        const isDraggingCue = pointerRef.current.active && pointerRef.current.mode === 'place';
        const isValidSpot = renderStateRef.current.ballInHandPlacementValid;
        const ringColor = isValidSpot
          ? isDraggingCue
            ? 'rgba(16, 185, 129, 0.96)'
            : 'rgba(16, 185, 129, 0.84)'
          : 'rgba(239, 68, 68, 0.95)';
        const fillTint = isValidSpot
          ? 'rgba(16, 185, 129, 0.16)'
          : 'rgba(239, 68, 68, 0.22)';

        ctx.beginPath();
        ctx.arc(bx, by, r + (isDraggingCue ? 7.8 : 6.4), 0, Math.PI * 2);
        ctx.fillStyle = fillTint;
        ctx.fill();
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = isDraggingCue ? 2.2 : 1.75;
        ctx.setLineDash([5, 4]);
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
      cueId: PoolCueId,
      showInteractiveRing: boolean,
      nowMs: number,
    ) => {
      if (opacity <= 0.01) return;
      const cueDesign = getPoolCueById(cueId);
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
      ctx.translate(3 + visualPower * 1.6, 8.5 + visualPower * 2.2);
      ctx.beginPath();
      ctx.moveTo(-tipDist, -2.5);
      ctx.lineTo(-(tipDist + cueLength + 6), -6.9);
      ctx.lineTo(-(tipDist + cueLength + 6), 6.9);
      ctx.lineTo(-tipDist, 2.5);
      ctx.closePath();
      ctx.fillStyle = 'rgba(2, 8, 12, 0.34)';
      ctx.fill();
      ctx.restore();

      // 2. Domed Chalked Leather Tip
      ctx.beginPath();
      ctx.moveTo(-(tipDist + 5.5), -2.7);
      ctx.quadraticCurveTo(-(tipDist - 0.8), 0, -(tipDist + 5.5), 2.7);
      ctx.closePath();
      const tipGrad = ctx.createLinearGradient(-(tipDist + 5.5), 0, -tipDist, 0);
      tipGrad.addColorStop(0, '#1B2E4B');
      tipGrad.addColorStop(0.55, cueDesign.tipColor);
      tipGrad.addColorStop(1, cueDesign.tipHighlight);
      ctx.fillStyle = tipGrad;
      ctx.fill();

      // 3. Ivory / Composite Ferrule with cylindrical shading
      const ferruleGrad = ctx.createLinearGradient(0, -3.2, 0, 3.2);
      ferruleGrad.addColorStop(0, cueDesign.ferruleLight);
      ferruleGrad.addColorStop(0.55, cueDesign.ferruleMid);
      ferruleGrad.addColorStop(1, cueDesign.ferruleDark);
      ctx.fillStyle = ferruleGrad;
      ctx.fillRect(-(tipDist + 16), -2.85, 10.5, 5.7);

      // 4. Tapered Shaft (Hard-Rock Maple or Matte Carbon Fiber)
      ctx.beginPath();
      ctx.moveTo(-(tipDist + 16), -2.9);
      ctx.lineTo(-(tipDist + 186), -4.9);
      ctx.lineTo(-(tipDist + 186), 4.9);
      ctx.lineTo(-(tipDist + 16), 2.9);
      ctx.closePath();
      const shaftGrad = ctx.createLinearGradient(0, -5, 0, 5);
      shaftGrad.addColorStop(0, cueDesign.shaftLight);
      shaftGrad.addColorStop(0.45, cueDesign.shaftMid);
      shaftGrad.addColorStop(1, cueDesign.shaftDark);
      ctx.fillStyle = shaftGrad;
      ctx.fill();

      if (cueDesign.isCarbonShaft) {
        // Diagonal carbon-fiber weave ticks
        ctx.strokeStyle = cueDesign.shaftGrain;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        for (let cx = -(tipDist + 22); cx > -(tipDist + 182); cx -= 7) {
          ctx.moveTo(cx, -3.1);
          ctx.lineTo(cx - 4, 3.1);
        }
        ctx.stroke();
      } else {
        // Subtle maple wood grain hairlines
        ctx.strokeStyle = cueDesign.shaftGrain;
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(-(tipDist + 22), -0.9);
        ctx.lineTo(-(tipDist + 182), -1.8);
        ctx.moveTo(-(tipDist + 34), 1.2);
        ctx.lineTo(-(tipDist + 180), 2.1);
        ctx.stroke();
      }

      // 5. Polished Metallic Joint Collar with Dark Phenolic Rings
      ctx.fillStyle = '#14171D';
      ctx.fillRect(-(tipDist + 195), -5.05, 9, 10.1);
      const jointGrad = ctx.createLinearGradient(0, -5, 0, 5);
      jointGrad.addColorStop(0, cueDesign.collarLight);
      jointGrad.addColorStop(0.45, cueDesign.collarMid);
      jointGrad.addColorStop(1, cueDesign.collarDark);
      ctx.fillStyle = jointGrad;
      ctx.fillRect(-(tipDist + 193), -5.05, 5, 10.1);

      // 6. Custom Spliced Butt with Sharp Inlaid Veneer Points
      ctx.beginPath();
      ctx.moveTo(-(tipDist + 195), -5.05);
      ctx.lineTo(-(tipDist + cueLength), -7.2);
      ctx.lineTo(-(tipDist + cueLength), 7.2);
      ctx.lineTo(-(tipDist + 195), 5.05);
      ctx.closePath();
      const buttGrad = ctx.createLinearGradient(0, -7.5, 0, 7.5);
      buttGrad.addColorStop(0, cueDesign.buttLight);
      buttGrad.addColorStop(0.55, cueDesign.buttMid);
      buttGrad.addColorStop(1, cueDesign.buttDark);
      ctx.fillStyle = buttGrad;
      ctx.fill();

      // Inlaid splice points on the forearm section
      ctx.save();
      ctx.fillStyle = cueDesign.inlayColor;
      ctx.globalAlpha = 0.88;
      ctx.beginPath();
      ctx.moveTo(-(tipDist + 202), 0);
      ctx.lineTo(-(tipDist + 246), -3.7);
      ctx.lineTo(-(tipDist + 246), -1.1);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = cueDesign.inlayAccent;
      ctx.beginPath();
      ctx.moveTo(-(tipDist + 202), 0);
      ctx.lineTo(-(tipDist + 246), 3.7);
      ctx.lineTo(-(tipDist + 246), 1.1);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 7. Textured Grip Wrap
      const wrapStart = -(tipDist + 252);
      const wrapEnd = -(tipDist + 328);
      ctx.beginPath();
      ctx.moveTo(wrapStart, -5.85);
      ctx.lineTo(wrapEnd, -6.85);
      ctx.lineTo(wrapEnd, 6.85);
      ctx.lineTo(wrapStart, 5.85);
      ctx.closePath();
      const wrapGrad = ctx.createLinearGradient(0, -7, 0, 7);
      wrapGrad.addColorStop(0, cueDesign.wrapLight);
      wrapGrad.addColorStop(0.5, cueDesign.wrapMid);
      wrapGrad.addColorStop(1, cueDesign.wrapDark);
      ctx.fillStyle = wrapGrad;
      ctx.fill();

      // Woven wrap micro-texture ticks across grip
      ctx.strokeStyle = cueDesign.wrapStitch;
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      for (let wx = wrapStart - 3; wx > wrapEnd + 2; wx -= 3.5) {
        const halfH = 5.6 + ((wrapStart - wx) / (wrapStart - wrapEnd)) * 0.9;
        ctx.moveTo(wx, -halfH);
        ctx.lineTo(wx, halfH);
      }
      ctx.stroke();

      // Metallic butt ring + butt cap sleeve + rubber bumper
      ctx.fillStyle = cueDesign.ringColor;
      ctx.fillRect(-(tipDist + 331), -6.9, 3.4, 13.8);
      ctx.fillStyle = cueDesign.buttCapColor;
      ctx.fillRect(-(tipDist + 349), -7.1, 4.5, 14.2);

      ctx.fillStyle = '#14161A';
      ctx.beginPath();
      ctx.roundRect(-(tipDist + cueLength + 6), -7.1, 6.5, 14.2, 2.5);
      ctx.fill();

      // Continuous cylindrical overhead highlight along shaft & butt
      ctx.strokeStyle = 'rgba(255, 252, 244, 0.32)';
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(-(tipDist + 16), -1.7);
      ctx.lineTo(-(tipDist + cueLength - 4), -4.1);
      ctx.stroke();

      // 8. Interactive Luxury Touch Affordances (strictly while active player can aim/pull)
      if (showInteractiveRing) {
        const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.0042);

        // Glowing golden circular touch ring with twin curved rotation arrows (↻) around the cue handle
        const handleCx = -(tipDist + 210);
        const ringR = 17.5;
        ctx.save();
        ctx.translate(handleCx, 0);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        const ringAlpha = visualPower > 0.03 ? 0.35 : 0.62 + pulse * 0.24;
        const ux = Math.cos(-Math.PI * 0.22) * ringR;
        const uy = Math.sin(-Math.PI * 0.22) * ringR;
        const lx = Math.cos(Math.PI * 0.78) * ringR;
        const ly = Math.sin(Math.PI * 0.78) * ringR;

        const traceRingPaths = () => {
          ctx.beginPath();
          ctx.arc(0, 0, ringR, -Math.PI * 0.78, -Math.PI * 0.22);
          ctx.moveTo(ux - 4.4, uy - 1.2);
          ctx.lineTo(ux + 0.8, uy + 0.4);
          ctx.lineTo(ux - 1.4, uy - 4.5);

          ctx.moveTo(Math.cos(Math.PI * 0.22) * ringR, Math.sin(Math.PI * 0.22) * ringR);
          ctx.arc(0, 0, ringR, Math.PI * 0.22, Math.PI * 0.78);
          ctx.moveTo(lx + 4.4, ly + 1.2);
          ctx.lineTo(lx - 0.8, ly - 0.4);
          ctx.lineTo(lx + 1.4, ly + 4.5);
        };

        // Soft golden halo pass (zero GPU/CPU shadowBlur stall)
        traceRingPaths();
        ctx.strokeStyle = `rgba(245, 199, 107, ${ringAlpha * 0.28})`;
        ctx.lineWidth = 4.6;
        ctx.stroke();

        // Crisp golden metallic core pass
        traceRingPaths();
        ctx.strokeStyle = `rgba(252, 224, 140, ${ringAlpha})`;
        ctx.lineWidth = 1.65;
        ctx.stroke();
        ctx.restore();

        // Glowing golden backward-pull chevron indicators (>>>) when charging power
        if (visualPower > 0.03) {
          ctx.save();
          const chevBaseX = -(tipDist + 115);
          const chevAlpha = Math.min(0.95, 0.4 + visualPower * 0.6);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          const phase = (nowMs * 0.008) % 1;
          for (let c = 0; c < 3; c += 1) {
            const offset = c * 13 + phase * 8;
            const cx = chevBaseX - offset;
            const cAlpha = Math.max(0.2, chevAlpha * (1 - c * 0.22));
            ctx.beginPath();
            ctx.moveTo(cx + 5, -13.5);
            ctx.lineTo(cx, -17.5);
            ctx.lineTo(cx + 5, -21.5);
            ctx.moveTo(cx + 5, 13.5);
            ctx.lineTo(cx, 17.5);
            ctx.lineTo(cx + 5, 21.5);
            ctx.strokeStyle = `rgba(250, 209, 107, ${cAlpha * 0.3})`;
            ctx.lineWidth = 4.6;
            ctx.stroke();
            ctx.strokeStyle = `rgba(255, 224, 130, ${cAlpha})`;
            ctx.lineWidth = 2.0;
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      ctx.restore();
    };

    let lastFrameSig = '';
    let lastIdleDrawMs = 0;

    const renderFrame = (nowMs: number) => {
      const state = renderStateRef.current;
      // Live container measurement guard: catches iOS WebKit rotate(90deg) ResizeObserver misses
      // and orientation / visualViewport toolbar transitions immediately before drawing.
      const curContainerW = container.clientWidth;
      const curContainerH = container.clientHeight;
      if (
        state.isPortrait !== layoutRef.current.isPortrait ||
        curContainerW !== layoutRef.current.lastContainerW ||
        curContainerH !== layoutRef.current.lastContainerH ||
        layoutRef.current.cssW <= 0 ||
        layoutRef.current.cssH <= 0 ||
        canvas.width <= 1 ||
        canvas.height <= 1
      ) {
        syncCanvasSize();
      }
      const bufW = canvas.width;
      const bufH = canvas.height;
      const alpha = Math.max(0, Math.min(1, state.renderAlpha));

      const hasFastEffects =
        state.contactChalkPuff.length > 0 ||
        state.cameraPunch.active ||
        state.isSimulating ||
        state.cueVisualPower > 0.03 ||
        alpha < 0.999 ||
        Math.abs(state.cueVisualPower - state.power) > 0.002;

      const hasSlowPulseEffects =
        state.needsCallPocket ||
        state.calledPocketId !== null ||
        state.forbiddenTargetBallId !== null ||
        (state.showCue && state.canInteract && !state.isSimulating) ||
        (state.ballInHand && state.canInteract && !state.isSimulating);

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
      const sig = `${bufW}x${bufH}|${state.tableSkin}|${state.cueId}|${state.isPortrait ? 1 : 0}|${state.isFullscreen ? 1 : 0}|${state.showCue ? 1 : 0}|${state.ballInHand ? 1 : 0}|${state.ballInHandBehindHeadString ? 1 : 0}|${state.ballInHandPlacementValid ? 1 : 0}|${state.canInteract ? 1 : 0}|${state.isSimulating ? 1 : 0}|${state.isBreakShot ? 1 : 0}|${state.shooterGroup ?? 'open'}|${state.shootingForEight ? 1 : 0}|${isPlacingCue ? 1 : 0}|${state.aimAngle.toFixed(4)}|${state.cueVisualPower.toFixed(3)}|${state.cueEnglishOffsetY.toFixed(1)}|${state.cueStrikeOffset.toFixed(1)}|${state.cueOpacity.toFixed(2)}|${ballHash}`;

      if (!isPlacingCue && !hasFastEffects && sig === lastFrameSig) {
        if (!hasSlowPulseEffects || nowMs - lastIdleDrawMs < 110) {
          rafId = requestAnimationFrame(renderFrame);
          return;
        }
      }
      lastFrameSig = sig;
      lastIdleDrawMs = nowMs;

      // 0. Identity reset & full backing-buffer clear (ZERO ctx.scale(dpr, dpr) anywhere!)
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, bufW, bufH);

      // Luxury Midnight Navy-Slate Tournament Surround (#172A42 center -> #0B1624 edges)
      const bgGrad = ctx.createRadialGradient(
        bufW * 0.5,
        bufH * 0.48,
        Math.min(bufW, bufH) * 0.14,
        bufW * 0.5,
        bufH * 0.5,
        Math.max(bufW, bufH) * 0.72,
      );
      bgGrad.addColorStop(0, '#172A42');
      bgGrad.addColorStop(0.62, '#122236');
      bgGrad.addColorStop(1, '#0B1624');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, bufW, bufH);

      // Single Unified World-to-Canvas-Pixel Transform computed directly from live canvas.width/height.
      // Mathematically guarantees ALL 4 wooden rails, brass corner plates, shadow halo, & all 6 pockets
      // project strictly inside [0, canvas.width] × [0, canvas.height] on every device!
      const transform = computePoolCanvasRenderTransform(bufW, bufH, state.isPortrait);
      layoutRef.current.renderTransform = transform;

      // Ultra-subtle damped camera punch (<= 1.5 logical px, 140ms) on high-power Break shots (>= 80%)
      const punch = sampleCameraPunchOffset(state.cameraPunch);
      const punchPxX = (state.isPortrait ? punch.y : punch.x) * transform.renderScale;
      const punchPxY = (state.isPortrait ? -punch.x : punch.y) * transform.renderScale;

      ctx.setTransform(
        transform.a,
        transform.b,
        transform.c,
        transform.d,
        transform.e + punchPxX,
        transform.f + punchPxY,
      );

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

      // 4. Swept-Circle Raycast for Illegal-Target Detection & Mutual-Agreement Precision Aiming Arrow
      const cueBall = state.balls.find((b) => b.id === 0);
      const isPostFoulPlacement = Boolean(state.ballInHand && !state.ballInHandBehindHeadString);
      const canCheckTarget =
        state.showCue &&
        state.cueAnchorX === null &&
        state.cueOpacity > 0.5 &&
        !state.isSimulating &&
        !isPostFoulPlacement &&
        cueBall &&
        !cueBall.pocketed &&
        !cueBall.pocketing;

      const aimRay = canCheckTarget ? computeAimRaycast(state.balls, state.aimAngle) : null;
      const isAimingIllegal = Boolean(
        canCheckTarget &&
          state.canInteract &&
          !isPostFoulPlacement &&
          aimRay &&
          aimRay.hitBallId !== null &&
          !isLegalPoolTargetByGroup(
            state.isBreakShot,
            state.shooterGroup,
            state.shootingForEight,
            aimRay.hitBallId,
          ),
      );
      state.forbiddenTargetBallId = isAimingIllegal && aimRay ? aimRay.hitBallId : null;

      // 4.5 Subtle Translucent Line-Only Precision Guide (rendered ONLY when guideEnabled is ON; ZERO arrowheads)
      if (state.guideEnabled && canCheckTarget && state.canInteract && aimRay && cueBall) {
        const dxRay = aimRay.ghostX - cueBall.x;
        const dyRay = aimRay.ghostY - cueBall.y;
        const rayDist = Math.hypot(dxRay, dyRay);
        const dirX = Math.cos(state.aimAngle);
        const dirY = Math.sin(state.aimAngle);
        const lineStartOffset = POOL_BALL_RADIUS + 2;

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Sleek translucent straight precision guide line from cue ball to contact point
        if (rayDist > lineStartOffset + 2) {
          const sx = cueBall.x + dirX * lineStartOffset;
          const sy = cueBall.y + dirY * lineStartOffset;

          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(aimRay.ghostX, aimRay.ghostY);
          ctx.strokeStyle = isAimingIllegal
            ? 'rgba(239, 68, 68, 0.42)'
            : 'rgba(255, 255, 255, 0.38)';
          ctx.lineWidth = 1.8;
          ctx.stroke();
        }

        // Very subtle translucent ghost-ball contact outline at point of impact
        ctx.beginPath();
        ctx.arc(aimRay.ghostX, aimRay.ghostY, POOL_BALL_RADIUS, 0, Math.PI * 2);
        ctx.strokeStyle = isAimingIllegal
          ? 'rgba(239, 68, 68, 0.36)'
          : 'rgba(255, 255, 255, 0.30)';
        ctx.lineWidth = 1.25;
        ctx.stroke();

        // Subtle short translucent cue-ball tangent or cushion rebound segment (line-only, NO arrowhead)
        if (
          !isAimingIllegal &&
          aimRay.hitBallId !== null &&
          typeof aimRay.cueDeflectX === 'number' &&
          typeof aimRay.cueDeflectY === 'number'
        ) {
          const cueDefLen = 28;
          ctx.beginPath();
          ctx.moveTo(aimRay.ghostX, aimRay.ghostY);
          ctx.lineTo(
            aimRay.ghostX + aimRay.cueDeflectX * cueDefLen,
            aimRay.ghostY + aimRay.cueDeflectY * cueDefLen,
          );
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
          ctx.lineWidth = 1.25;
          ctx.stroke();
        } else if (
          aimRay.hitBallId === null &&
          typeof aimRay.cushionReboundX === 'number' &&
          typeof aimRay.cushionReboundY === 'number'
        ) {
          const rebLen = 42;
          ctx.beginPath();
          ctx.moveTo(aimRay.ghostX, aimRay.ghostY);
          ctx.lineTo(
            aimRay.ghostX + aimRay.cushionReboundX * rebLen,
            aimRay.ghostY + aimRay.cushionReboundY * rebLen,
          );
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.30)';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }

        ctx.restore();
      }

      // 5. Active felt balls rendered cleanly on top of the playing surface
      for (let i = 0; i < state.balls.length; i += 1) {
        if (!state.balls[i].pocketed && !state.balls[i].pocketing) {
          drawBall(state.balls[i], state.isPortrait, state.tableSkin, alpha);
        }
      }

      // 5.2 Subtle translucent target-ball deflection line (line-only, ZERO triangle arrowheads)
      if (
        state.guideEnabled &&
        canCheckTarget &&
        state.canInteract &&
        !isAimingIllegal &&
        aimRay &&
        aimRay.hitBallId !== null &&
        typeof aimRay.targetBallX === 'number' &&
        typeof aimRay.targetBallY === 'number' &&
        typeof aimRay.targetDirX === 'number' &&
        typeof aimRay.targetDirY === 'number'
      ) {
        const deflectLen = 58;
        const tStartX = aimRay.targetBallX + aimRay.targetDirX * (POOL_BALL_RADIUS + 1.5);
        const tStartY = aimRay.targetBallY + aimRay.targetDirY * (POOL_BALL_RADIUS + 1.5);
        const tEndX = tStartX + aimRay.targetDirX * deflectLen;
        const tEndY = tStartY + aimRay.targetDirY * deflectLen;

        ctx.save();
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tStartX, tStartY);
        ctx.lineTo(tEndX, tEndY);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
        ctx.lineWidth = 1.65;
        ctx.stroke();
        ctx.restore();
      }

      // 5.5 Refined, Compact, Semi-Transparent Forbidden Target Sign (`⊘`) inside illegally aimed ball
      if (isAimingIllegal && aimRay && aimRay.hitBallId !== null) {
        const aimedBall = state.balls.find(
          (b) => b.id === aimRay.hitBallId && !b.pocketed && !b.pocketing,
        );
        if (aimedBall) {
          const signR = POOL_BALL_RADIUS * 0.72;
          const strokeW = Math.max(1.8, POOL_BALL_RADIUS * 0.16);
          const breathingAlpha = 0.68 + 0.06 * Math.sin(nowMs * 0.0045);

          ctx.save();
          ctx.translate(aimedBall.x, aimedBall.y);
          ctx.globalAlpha = breathingAlpha;

          // Subtle dark-glass backing so the ball's color & number remain softly visible beneath
          ctx.beginPath();
          ctx.arc(0, 0, signR, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
          ctx.fill();

          // Soft ambient drop shadow
          ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
          ctx.shadowBlur = 4;

          // Crimson-coral vector gradient
          const signGrad = ctx.createLinearGradient(-signR, -signR, signR, signR);
          signGrad.addColorStop(0, '#F87171');
          signGrad.addColorStop(1, '#DC2626');

          // Crisp outer forbidden circle
          ctx.beginPath();
          ctx.arc(0, 0, signR, 0, Math.PI * 2);
          ctx.strokeStyle = signGrad;
          ctx.lineWidth = strokeW;
          ctx.stroke();

          // Clipped 45-degree diagonal slash terminating cleanly inside the ring
          ctx.save();
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(1, signR - strokeW * 0.35), 0, Math.PI * 2);
          ctx.clip();
          ctx.beginPath();
          ctx.moveTo(-signR * 0.82, -signR * 0.82);
          ctx.lineTo(signR * 0.82, signR * 0.82);
          ctx.strokeStyle = signGrad;
          ctx.lineWidth = strokeW;
          ctx.lineCap = 'butt';
          ctx.stroke();
          ctx.restore();

          // Delicate translucent white inner edge sheen
          ctx.shadowBlur = 0;
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(1, signR - strokeW * 0.55), 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
          ctx.lineWidth = 0.7;
          ctx.stroke();

          ctx.restore();
        }
      }

      // Two-Piece Luxury Tournament Cue Stick (hidden during post-foul Ball-in-Hand placement)
      const isPostFoulBallInHand =
        state.ballInHand && !state.ballInHandBehindHeadString && state.canInteract && !state.isSimulating;
      if (
        state.showCue &&
        !isPostFoulBallInHand &&
        cueBall &&
        !cueBall.pocketed &&
        !cueBall.pocketing
      ) {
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
          state.cueId,
          Boolean(state.canInteract && !state.isSimulating && state.cueAnchorX === null),
          nowMs,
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
      if (!isDisposed && !document.hidden) {
        rafId = requestAnimationFrame(renderFrame);
      } else {
        rafId = 0;
      }
    };

    const scheduleFrame = () => {
      if (isDisposed || document.hidden || rafId !== 0) return;
      rafId = requestAnimationFrame(renderFrame);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (rafId !== 0) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        scheduleFrame();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    scheduleFrame();

    return () => {
      isDisposed = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (rafId !== 0) {
        cancelAnimationFrame(rafId);
      }
      syncCanvasSizeRef.current = null;
      ro.disconnect();
      window.removeEventListener('resize', syncCanvasSize);
      window.removeEventListener('orientationchange', syncCanvasSize);
      vv?.removeEventListener('resize', syncCanvasSize);
    };
  }, [renderStateRef]);

  // Refit canvas immediately when CSS 90° rotation or live visualViewport dimensions change (zero texture re-bake)
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      syncCanvasSizeRef.current?.();
    });
    return () => cancelAnimationFrame(raf);
  }, [effectiveIsRotatedLandscape, logicalWidth, logicalHeight]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const state = renderStateRef.current;
    if (!state.canInteract) return;
    const cueBall = state.balls.find((b) => b.id === 0);
    if (!cueBall || cueBall.pocketed || cueBall.pocketing) return;

    const rawPt = getWorldPoint(e.clientX, e.clientY, false);

    const isPostFoulBallInHand = state.ballInHand && !state.ballInHandBehindHeadString;

    // Call 8-Ball Pocket: direct tap on any of the 6 pockets selects & highlights it cleanly
    // (strictly AFTER post-foul Ball-in-Hand placement is confirmed so placing is never blocked!)
    if (state.needsCallPocket && !isPostFoulBallInHand && onCallPocket) {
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

    // Ball-in-Hand placement:
    // - Post-foul Ball-in-Hand: tap or drag ANYWHERE on the felt to position cleanly without firing!
    // - Pre-break kitchen placement: drag near the cue ball so tapping elsewhere aims the break directly.
    if (
      state.ballInHand &&
      (isPostFoulBallInHand || distToCue <= POOL_BALL_RADIUS * 4.2)
    ) {
      const liftedPt = getWorldPoint(e.clientX, e.clientY, true);
      const clampedPt = clampFeltCoords(liftedPt.x, liftedPt.y, state.ballInHandBehindHeadString);
      const tappedOnCue = distToCue <= POOL_BALL_RADIUS * 2.8;
      placeStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        tappedOnCue,
        moved: false,
      };
      pointerRef.current = {
        active: true,
        pointerId: e.pointerId,
        mode: 'place',
        lastAngleToCue: state.aimAngle,
        lastX: e.clientX,
        lastY: e.clientY,
        lastTime: performance.now(),
        startTableX: rawPt.x,
        startTableY: rawPt.y,
        startBackProj: 0,
        pullPower: 0,
        fingerTableX: rawPt.x,
        fingerTableY: rawPt.y,
      };
      if (tappedOnCue && isPostFoulBallInHand) {
        // Keep current cue position steady on quick tap on the cue ball so double-tap confirms cleanly
        const currentValid = isCueBallPlacementValid(state.balls, cueBall.x, cueBall.y, false);
        state.ballInHandPlacementValid = currentValid;
        onBallInHandValidChange?.(currentValid);
        return;
      }
      const rawValid = isCueBallPlacementValid(
        state.balls,
        clampedPt.x,
        clampedPt.y,
        state.ballInHandBehindHeadString,
      );
      state.ballInHandPlacementValid = rawValid;
      onBallInHandValidChange?.(rawValid);
      const safe = rawValid
        ? { x: Math.round(clampedPt.x * 100) / 100, y: Math.round(clampedPt.y * 100) / 100 }
        : findSafeCueBallPlacement(
            state.balls,
            clampedPt.x,
            clampedPt.y,
            state.ballInHandBehindHeadString,
          );
      onCueBallMove(safe.x, safe.y);
      return;
    }

    // Check if the player grabbed directly on the 3D cue stick shaft/butt (supports both direct pull-back and smooth rotation!)
    const dxToPt = rawPt.x - cueBall.x;
    const dyToPt = rawPt.y - cueBall.y;
    const aimCos = Math.cos(state.aimAngle);
    const aimSin = Math.sin(state.aimAngle);
    // Positive backProj = behind the cue ball along the stick
    const backProj = -(dxToPt * aimCos + dyToPt * aimSin);
    const perpDist = Math.abs(-dxToPt * aimSin + dyToPt * aimCos);
    const grabbedCueShaft =
      Boolean(onDirectPowerChange && onDirectPowerRelease) &&
      backProj >= POOL_BALL_RADIUS + 8 &&
      backProj <= 390 &&
      perpDist <= 34;

    const angleToCue = Math.atan2(rawPt.y - cueBall.y, rawPt.x - cueBall.x);
    pointerRef.current = {
      active: true,
      pointerId: e.pointerId,
      mode: grabbedCueShaft ? 'cue-pending' : 'aim',
      lastAngleToCue: angleToCue,
      lastX: e.clientX,
      lastY: e.clientY,
      lastTime: performance.now(),
      startTableX: rawPt.x,
      startTableY: rawPt.y,
      startBackProj: backProj,
      pullPower: 0,
      fingerTableX: rawPt.x,
      fingerTableY: rawPt.y,
    };

    // Quick tap in front of cue ball (not on stick) points cleanly toward tapped target ball / pocket
    if (!grabbedCueShaft && distToCue > POOL_BALL_RADIUS * 2.2) {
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

    const rawPt = getWorldPoint(e.clientX, e.clientY, false);
    ptr.fingerTableX = rawPt.x;
    ptr.fingerTableY = rawPt.y;

    if (ptr.mode === 'place') {
      if (placeStartRef.current) {
        const dragDistPx = Math.hypot(
          e.clientX - placeStartRef.current.clientX,
          e.clientY - placeStartRef.current.clientY,
        );
        if (dragDistPx > 8) {
          placeStartRef.current.moved = true;
        }
      }
      const liftedPt = getWorldPoint(e.clientX, e.clientY, true);
      const clampedPt = clampFeltCoords(liftedPt.x, liftedPt.y, state.ballInHandBehindHeadString);
      const rawValid = isCueBallPlacementValid(
        state.balls,
        clampedPt.x,
        clampedPt.y,
        state.ballInHandBehindHeadString,
      );
      state.ballInHandPlacementValid = rawValid;
      onBallInHandValidChange?.(rawValid);
      const safe = rawValid
        ? { x: Math.round(clampedPt.x * 100) / 100, y: Math.round(clampedPt.y * 100) / 100 }
        : findSafeCueBallPlacement(
            state.balls,
            clampedPt.x,
            clampedPt.y,
            state.ballInHandBehindHeadString,
          );
      onCueBallMove(safe.x, safe.y);
      return;
    }

    // Disambiguate direct cue drag: pulling backward along cue axis => charge power; dragging sideways => rotate cue
    if (ptr.mode === 'cue-pending') {
      const moveDx = rawPt.x - ptr.startTableX;
      const moveDy = rawPt.y - ptr.startTableY;
      const movedDist = Math.hypot(moveDx, moveDy);
      if (movedDist < 7) return;
      const aimCos = Math.cos(state.aimAngle);
      const aimSin = Math.sin(state.aimAngle);
      const backMove = -(moveDx * aimCos + moveDy * aimSin);
      const perpMove = Math.abs(-moveDx * aimSin + moveDy * aimCos);
      if (backMove > 6 && backMove >= perpMove * 1.15) {
        ptr.mode = 'pull';
      } else {
        ptr.mode = 'aim';
        ptr.lastAngleToCue = Math.atan2(rawPt.y - cueBall.y, rawPt.x - cueBall.x);
        ptr.lastX = e.clientX;
        ptr.lastY = e.clientY;
        ptr.lastTime = performance.now();
      }
    }

    if (ptr.mode === 'pull') {
      const aimCos = Math.cos(state.aimAngle);
      const aimSin = Math.sin(state.aimAngle);
      const backProj = -((rawPt.x - cueBall.x) * aimCos + (rawPt.y - cueBall.y) * aimSin);
      const pullDelta = Math.max(0, backProj - ptr.startBackProj);
      const nextPower = Math.max(0, Math.min(1, pullDelta / 155));
      ptr.pullPower = nextPower;
      onDirectPowerChange?.(nextPower);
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
      const state = renderStateRef.current;
      const isPostFoulBallInHand = state.ballInHand && !state.ballInHandBehindHeadString;
      const placeStart = placeStartRef.current;
      placeStartRef.current = null;
      const cueBall = state.balls.find((b) => b.id === 0);

      if (
        isPostFoulBallInHand &&
        cueBall &&
        placeStart &&
        !placeStart.moved &&
        placeStart.tappedOnCue &&
        isCueBallPlacementValid(state.balls, cueBall.x, cueBall.y, false)
      ) {
        const now = performance.now();
        const prevTap = lastCueTapRef.current;
        if (
          prevTap &&
          now - prevTap.time <= 360 &&
          Math.hypot(cueBall.x - prevTap.x, cueBall.y - prevTap.y) <= POOL_BALL_RADIUS * 2.5
        ) {
          lastCueTapRef.current = null;
          ptr.active = false;
          ptr.pointerId = -1;
          onCueBallConfirm?.();
          return;
        }
        lastCueTapRef.current = { time: now, x: cueBall.x, y: cueBall.y };
      } else {
        lastCueTapRef.current = null;
      }

      state.ballInHandPlacementValid = true;
      onBallInHandValidChange?.(true);
      if (cueBall) {
        const safe = findSafeCueBallPlacement(
          state.balls,
          cueBall.x,
          cueBall.y,
          state.ballInHandBehindHeadString,
        );
        onCueBallCommit(safe.x, safe.y);
      }
    } else if (ptr.mode === 'pull') {
      const finalPower = ptr.pullPower;
      ptr.pullPower = 0;
      if (finalPower > POOL_POWER_CANCEL_THRESHOLD) {
        onDirectPowerRelease?.(finalPower);
      } else {
        onDirectPowerChange?.(0);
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
      className="game-surface-lock flex-1 min-w-0 min-h-0 w-full h-full flex items-center justify-center overflow-hidden relative p-1 select-none touch-none"
    >
      <canvas
        ref={canvasRef}
        data-testid="pool-table-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="block max-w-full max-h-full cursor-crosshair touch-none"
      />
    </div>
  );
}
