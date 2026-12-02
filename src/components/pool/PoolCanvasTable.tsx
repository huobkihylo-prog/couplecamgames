import { useEffect, useRef, type MutableRefObject } from 'react';
import {
  POOL_BALL_RADIUS,
  POOL_CORNER_MOUTH_GAP,
  POOL_FOOT_SPOT_X,
  POOL_FOOT_SPOT_Y,
  POOL_HEAD_STRING_X,
  POOL_POCKETS,
  POOL_POCKET_FACINGS,
  POOL_SIDE_MOUTH_GAP,
  POOL_TABLE_H,
  POOL_TABLE_W,
  canvasToTablePoint,
  computeAimRaycast,
  findSafeCueBallPlacement,
  quatToBasis3x3,
  type PoolCanvasProjection,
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
export function PoolCanvasTable({
  renderStateRef,
  onAimChange,
  onCueBallMove,
  onCueBallCommit,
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

    // Offscreen static tournament table cache (2x internal supersampling for razor-sharp grain & brass)
    let cachedSkin: PoolTableSkin | null = null;
    const SHADOW_PAD = 36;
    const STATIC_W = FULL_LOGICAL_W + SHADOW_PAD * 2;
    const STATIC_H = FULL_LOGICAL_H + SHADOW_PAD * 2;
    const BAKE_SCALE = 1.5;
    let staticTableCanvas: HTMLCanvasElement | null = null;

    const getStaticTableCanvas = (skin: PoolTableSkin): HTMLCanvasElement => {
      if (staticTableCanvas && cachedSkin === skin) {
        return staticTableCanvas;
      }
      cachedSkin = skin;
      if (!staticTableCanvas) {
        staticTableCanvas = document.createElement('canvas');
        staticTableCanvas.width = Math.round(STATIC_W * BAKE_SCALE);
        staticTableCanvas.height = Math.round(STATIC_H * BAKE_SCALE);
      }
      const sctx = staticTableCanvas.getContext('2d');
      if (!sctx) return staticTableCanvas;

      const theme = POOL_SKIN_THEMES[skin];
      sctx.setTransform(BAKE_SCALE, 0, 0, BAKE_SCALE, 0, 0);
      sctx.clearRect(0, 0, STATIC_W, STATIC_H);
      sctx.save();
      sctx.translate(SHADOW_PAD + FRAME_MARGIN, SHADOW_PAD + FRAME_MARGIN);

      // 1. Natural Ambient Ground Shadow under Solid Hardwood Cabinet
      sctx.save();
      sctx.shadowColor = 'rgba(20, 18, 16, 0.28)';
      sctx.shadowBlur = 28;
      sctx.shadowOffsetX = 0;
      sctx.shadowOffsetY = 12;
      sctx.fillStyle = theme.railOuterDark;
      sctx.beginPath();
      sctx.roundRect(-FRAME_MARGIN, -FRAME_MARGIN, FULL_LOGICAL_W, FULL_LOGICAL_H, 28);
      sctx.fill();
      sctx.restore();

      // 2. Varnished Hardwood Rails with Procedural Wood Grain & Satin Varnish Sheens
      sctx.save();
      sctx.beginPath();
      sctx.roundRect(-FRAME_MARGIN, -FRAME_MARGIN, FULL_LOGICAL_W, FULL_LOGICAL_H, 28);
      sctx.clip();

      const woodGrad = sctx.createLinearGradient(
        -FRAME_MARGIN,
        -FRAME_MARGIN,
        POOL_TABLE_W + FRAME_MARGIN,
        POOL_TABLE_H + FRAME_MARGIN,
      );
      woodGrad.addColorStop(0, theme.railOuterLight);
      woodGrad.addColorStop(0.45, theme.railInnerBevel);
      woodGrad.addColorStop(1, theme.railOuterDark);
      sctx.fillStyle = woodGrad;
      sctx.fillRect(-FRAME_MARGIN, -FRAME_MARGIN, FULL_LOGICAL_W, FULL_LOGICAL_H);

      // Procedural hardwood grain fibers (walnut / mahogany / rose-walnut)
      paintHardwoodGrain(sctx, -FRAME_MARGIN, -FRAME_MARGIN, FULL_LOGICAL_W, FULL_LOGICAL_H, skin);

      // Subtle overhead lamp specular sheen across top & left varnished rail bevels
      const varnishTop = sctx.createLinearGradient(0, -FRAME_MARGIN, 0, -14);
      varnishTop.addColorStop(0, 'rgba(255, 248, 232, 0.19)');
      varnishTop.addColorStop(0.32, 'rgba(255, 248, 232, 0.05)');
      varnishTop.addColorStop(0.85, 'rgba(0, 0, 0, 0.14)');
      varnishTop.addColorStop(1, 'rgba(0, 0, 0, 0.34)');
      sctx.fillStyle = varnishTop;
      sctx.fillRect(-FRAME_MARGIN, -FRAME_MARGIN, FULL_LOGICAL_W, FRAME_MARGIN - 14);

      const varnishBottom = sctx.createLinearGradient(0, POOL_TABLE_H + 14, 0, POOL_TABLE_H + FRAME_MARGIN);
      varnishBottom.addColorStop(0, 'rgba(255, 248, 232, 0.13)');
      varnishBottom.addColorStop(0.45, 'rgba(0, 0, 0, 0.04)');
      varnishBottom.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
      sctx.fillStyle = varnishBottom;
      sctx.fillRect(-FRAME_MARGIN, POOL_TABLE_H + 14, FULL_LOGICAL_W, FRAME_MARGIN - 14);

      // Subtle rail miter seam lines at the 4 corners
      sctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
      sctx.lineWidth = 1;
      sctx.beginPath();
      sctx.moveTo(-FRAME_MARGIN, -FRAME_MARGIN);
      sctx.lineTo(-14, -14);
      sctx.moveTo(POOL_TABLE_W + FRAME_MARGIN, -FRAME_MARGIN);
      sctx.lineTo(POOL_TABLE_W + 14, -14);
      sctx.moveTo(-FRAME_MARGIN, POOL_TABLE_H + FRAME_MARGIN);
      sctx.lineTo(-14, POOL_TABLE_H + 14);
      sctx.moveTo(POOL_TABLE_W + FRAME_MARGIN, POOL_TABLE_H + FRAME_MARGIN);
      sctx.lineTo(POOL_TABLE_W + 14, POOL_TABLE_H + 14);
      sctx.stroke();
      sctx.restore();

      // Crisp cabinet outer border + subtle inner wood lip highlight
      sctx.beginPath();
      sctx.roundRect(-FRAME_MARGIN, -FRAME_MARGIN, FULL_LOGICAL_W, FULL_LOGICAL_H, 28);
      sctx.strokeStyle = theme.railStroke;
      sctx.lineWidth = 2;
      sctx.stroke();

      sctx.beginPath();
      sctx.roundRect(-FRAME_MARGIN + 2, -FRAME_MARGIN + 2, FULL_LOGICAL_W - 4, FULL_LOGICAL_H - 4, 26);
      sctx.strokeStyle = 'rgba(255, 246, 228, 0.18)';
      sctx.lineWidth = 1.2;
      sctx.stroke();

      // 3. Recessed Cloth-Wrapped Rubber Cushions Surround
      const cushionThickness = 17;
      sctx.fillStyle = theme.cushionDark;
      sctx.beginPath();
      sctx.roundRect(
        -cushionThickness,
        -cushionThickness,
        POOL_TABLE_W + cushionThickness * 2,
        POOL_TABLE_H + cushionThickness * 2,
        10,
      );
      sctx.fill();

      // Top-lit cloth cushion bevel segments (6 tournament cushion rails)
      const paintCushionRail = (
        pts: [number, number][],
        gradFrom: [number, number],
        gradTo: [number, number],
      ) => {
        sctx.save();
        sctx.beginPath();
        sctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i += 1) {
          sctx.lineTo(pts[i][0], pts[i][1]);
        }
        sctx.closePath();
        const cg = sctx.createLinearGradient(gradFrom[0], gradFrom[1], gradTo[0], gradTo[1]);
        cg.addColorStop(0, theme.cushionTop);
        cg.addColorStop(0.55, theme.cushionFace);
        cg.addColorStop(1, theme.cushionDark);
        sctx.fillStyle = cg;
        sctx.fill();

        // Fine cloth nose seam
        sctx.strokeStyle = 'rgba(0, 0, 0, 0.26)';
        sctx.lineWidth = 1;
        sctx.stroke();
        sctx.restore();
      };

      const cLeft = POOL_CORNER_MOUTH_GAP + 2.5;
      const cRight = POOL_TABLE_W - POOL_CORNER_MOUTH_GAP - 2.5;
      const sLeft = POOL_TABLE_W / 2 - POOL_SIDE_MOUTH_GAP - 1.2;
      const sRight = POOL_TABLE_W / 2 + POOL_SIDE_MOUTH_GAP + 1.2;
      const cTop = POOL_CORNER_MOUTH_GAP + 2.5;
      const cBot = POOL_TABLE_H - POOL_CORNER_MOUTH_GAP - 2.5;

      // Top-left & Top-right long cushions (with real angled pocket facings)
      paintCushionRail(
        [
          [cLeft - 14, -cushionThickness],
          [sLeft + 4, -cushionThickness],
          [sLeft, 0],
          [cLeft, 0],
        ],
        [0, -cushionThickness],
        [0, 0],
      );
      paintCushionRail(
        [
          [sRight - 4, -cushionThickness],
          [cRight + 14, -cushionThickness],
          [cRight, 0],
          [sRight, 0],
        ],
        [0, -cushionThickness],
        [0, 0],
      );
      // Bottom-left & Bottom-right long cushions
      paintCushionRail(
        [
          [cLeft, POOL_TABLE_H],
          [sLeft, POOL_TABLE_H],
          [sLeft + 4, POOL_TABLE_H + cushionThickness],
          [cLeft - 14, POOL_TABLE_H + cushionThickness],
        ],
        [0, POOL_TABLE_H + cushionThickness],
        [0, POOL_TABLE_H],
      );
      paintCushionRail(
        [
          [sRight, POOL_TABLE_H],
          [cRight, POOL_TABLE_H],
          [cRight + 14, POOL_TABLE_H + cushionThickness],
          [sRight - 4, POOL_TABLE_H + cushionThickness],
        ],
        [0, POOL_TABLE_H + cushionThickness],
        [0, POOL_TABLE_H],
      );
      // Left & Right short cushions
      paintCushionRail(
        [
          [-cushionThickness, cTop - 14],
          [0, cTop],
          [0, cBot],
          [-cushionThickness, cBot + 14],
        ],
        [-cushionThickness, 0],
        [0, 0],
      );
      paintCushionRail(
        [
          [POOL_TABLE_W, cTop],
          [POOL_TABLE_W + cushionThickness, cTop - 14],
          [POOL_TABLE_W + cushionThickness, cBot + 14],
          [POOL_TABLE_W, cBot],
        ],
        [POOL_TABLE_W + cushionThickness, 0],
        [POOL_TABLE_W, 0],
      );

      // 4. Photorealistic Worsted Tournament Felt + Micro-Grain Weave + Overhead Pool-Lamp Illumination
      sctx.save();
      sctx.beginPath();
      sctx.rect(0, 0, POOL_TABLE_W, POOL_TABLE_H);
      sctx.clip();

      const feltGrad = sctx.createRadialGradient(
        POOL_TABLE_W * 0.5,
        POOL_TABLE_H * 0.48,
        40,
        POOL_TABLE_W * 0.5,
        POOL_TABLE_H * 0.5,
        POOL_TABLE_W * 0.6,
      );
      feltGrad.addColorStop(0, theme.feltCenter);
      feltGrad.addColorStop(0.62, theme.feltMid);
      feltGrad.addColorStop(1, theme.feltEdge);
      sctx.fillStyle = feltGrad;
      sctx.fillRect(0, 0, POOL_TABLE_W, POOL_TABLE_H);

      // Tiled procedural worsted wool micro-grain weave (alpha ~0.05)
      const grainPattern = sctx.createPattern(feltGrainTile, 'repeat');
      if (grainPattern) {
        sctx.fillStyle = grainPattern;
        sctx.fillRect(0, 0, POOL_TABLE_W, POOL_TABLE_H);
      }

      // Natural Overhead Tournament Pool-Lamp Illumination (soft elliptical warm-white light pool)
      sctx.save();
      sctx.translate(POOL_TABLE_W * 0.5, POOL_TABLE_H * 0.5);
      sctx.scale(1.65, 1);
      const lampGrad = sctx.createRadialGradient(0, 0, 12, 0, 0, POOL_TABLE_H * 0.68);
      lampGrad.addColorStop(0, 'rgba(255, 250, 236, 0.14)');
      lampGrad.addColorStop(0.45, 'rgba(255, 250, 236, 0.05)');
      lampGrad.addColorStop(0.82, 'rgba(6, 14, 18, 0.08)');
      lampGrad.addColorStop(1, 'rgba(4, 10, 14, 0.24)');
      sctx.fillStyle = lampGrad;
      sctx.fillRect(-POOL_TABLE_W, -POOL_TABLE_H, POOL_TABLE_W * 2, POOL_TABLE_H * 2);
      sctx.restore();

      // Authentic Dark Cushion-Nose Overhang Shadows (10px inward directional shadows along all 4 rails)
      const overhangDepth = 11;
      const topShadow = sctx.createLinearGradient(0, 0, 0, overhangDepth);
      topShadow.addColorStop(0, 'rgba(4, 10, 14, 0.44)');
      topShadow.addColorStop(0.55, 'rgba(4, 10, 14, 0.15)');
      topShadow.addColorStop(1, 'rgba(4, 10, 14, 0)');
      sctx.fillStyle = topShadow;
      sctx.fillRect(0, 0, POOL_TABLE_W, overhangDepth);

      const botShadow = sctx.createLinearGradient(0, POOL_TABLE_H, 0, POOL_TABLE_H - overhangDepth);
      botShadow.addColorStop(0, 'rgba(4, 10, 14, 0.42)');
      botShadow.addColorStop(0.55, 'rgba(4, 10, 14, 0.14)');
      botShadow.addColorStop(1, 'rgba(4, 10, 14, 0)');
      sctx.fillStyle = botShadow;
      sctx.fillRect(0, POOL_TABLE_H - overhangDepth, POOL_TABLE_W, overhangDepth);

      const leftShadow = sctx.createLinearGradient(0, 0, overhangDepth, 0);
      leftShadow.addColorStop(0, 'rgba(4, 10, 14, 0.40)');
      leftShadow.addColorStop(0.55, 'rgba(4, 10, 14, 0.13)');
      leftShadow.addColorStop(1, 'rgba(4, 10, 14, 0)');
      sctx.fillStyle = leftShadow;
      sctx.fillRect(0, 0, overhangDepth, POOL_TABLE_H);

      const rightShadow = sctx.createLinearGradient(POOL_TABLE_W, 0, POOL_TABLE_W - overhangDepth, 0);
      rightShadow.addColorStop(0, 'rgba(4, 10, 14, 0.40)');
      rightShadow.addColorStop(0.55, 'rgba(4, 10, 14, 0.13)');
      rightShadow.addColorStop(1, 'rgba(4, 10, 14, 0)');
      sctx.fillStyle = rightShadow;
      sctx.fillRect(POOL_TABLE_W - overhangDepth, 0, overhangDepth, POOL_TABLE_H);

      // Faint Authentic Chalk-Dusted Head-String Line & Subtle Cloth Foot-Spot Decal
      sctx.strokeStyle = 'rgba(232, 244, 248, 0.14)';
      sctx.lineWidth = 1.15;
      sctx.beginPath();
      sctx.moveTo(POOL_HEAD_STRING_X, 2);
      sctx.lineTo(POOL_HEAD_STRING_X, POOL_TABLE_H - 2);
      sctx.stroke();

      // Subtle head spot chalk mark
      sctx.fillStyle = 'rgba(232, 244, 248, 0.22)';
      sctx.beginPath();
      sctx.arc(POOL_HEAD_STRING_X, POOL_FOOT_SPOT_Y, 2.2, 0, Math.PI * 2);
      sctx.fill();

      // Tournament cloth foot-spot sticker (dark black ring with tiny ivory center dot)
      sctx.beginPath();
      sctx.arc(POOL_FOOT_SPOT_X, POOL_FOOT_SPOT_Y, 4.4, 0, Math.PI * 2);
      sctx.fillStyle = 'rgba(18, 20, 24, 0.78)';
      sctx.fill();
      sctx.beginPath();
      sctx.arc(POOL_FOOT_SPOT_X, POOL_FOOT_SPOT_Y, 1.4, 0, Math.PI * 2);
      sctx.fillStyle = 'rgba(244, 240, 232, 0.72)';
      sctx.fill();

      sctx.restore(); // end felt clip

      // Subtle angled pocket facing highlight seams matching exact physics segments
      sctx.save();
      sctx.strokeStyle = 'rgba(0, 0, 0, 0.34)';
      sctx.lineWidth = 1.3;
      for (const f of POOL_POCKET_FACINGS) {
        sctx.beginPath();
        sctx.moveTo(f.ax, f.ay);
        sctx.lineTo(f.bx, f.by);
        sctx.stroke();
      }
      sctx.restore();

      // 5. Recessed Mother-of-Pearl / Brushed Brass Diamond Sights
      const drawDiamond = (cx: number, cy: number) => {
        // Subtle recessed pocket shadow
        sctx.beginPath();
        sctx.moveTo(cx, cy - 4.6);
        sctx.lineTo(cx + 4.6, cy);
        sctx.lineTo(cx, cy + 4.6);
        sctx.lineTo(cx - 4.6, cy);
        sctx.closePath();
        sctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
        sctx.fill();

        // Inlaid mother-of-pearl / brushed sight
        const dg = sctx.createLinearGradient(cx - 3.5, cy - 3.5, cx + 3.5, cy + 3.5);
        dg.addColorStop(0, '#FFFFFF');
        dg.addColorStop(0.45, theme.diamondFill);
        dg.addColorStop(1, '#B8AE9A');
        sctx.beginPath();
        sctx.moveTo(cx, cy - 3.8);
        sctx.lineTo(cx + 3.8, cy);
        sctx.lineTo(cx, cy + 3.8);
        sctx.lineTo(cx - 3.8, cy);
        sctx.closePath();
        sctx.fillStyle = dg;
        sctx.fill();
        sctx.strokeStyle = theme.diamondStroke;
        sctx.lineWidth = 0.7;
        sctx.stroke();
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

      // 6. Brushed Metallic Corner & Side Pocket Castings + Stitched Dark-Leather Rim + Visible Slate Cutout
      for (const pocket of POOL_POCKETS) {
        // Outer metallic casting bevel shadow
        sctx.beginPath();
        sctx.arc(pocket.x, pocket.y, pocket.radius + 9.2, 0, Math.PI * 2);
        sctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
        sctx.fill();

        // Brushed metallic pocket casting plate
        const plateGrad = sctx.createLinearGradient(
          pocket.x - 28,
          pocket.y - 28,
          pocket.x + 28,
          pocket.y + 28,
        );
        plateGrad.addColorStop(0, theme.plateLight);
        plateGrad.addColorStop(0.42, theme.plateMid);
        plateGrad.addColorStop(0.85, theme.plateDark);
        plateGrad.addColorStop(1, theme.plateMid);

        sctx.beginPath();
        sctx.arc(pocket.x, pocket.y, pocket.radius + 7.8, 0, Math.PI * 2);
        sctx.fillStyle = plateGrad;
        sctx.fill();
        sctx.strokeStyle = 'rgba(18, 12, 8, 0.65)';
        sctx.lineWidth = 1.2;
        sctx.stroke();

        // Stitched dark-leather inner pocket collar
        sctx.beginPath();
        sctx.arc(pocket.x, pocket.y, pocket.radius + 3.4, 0, Math.PI * 2);
        sctx.fillStyle = '#1C1613';
        sctx.fill();
        sctx.strokeStyle = 'rgba(92, 70, 54, 0.42)';
        sctx.lineWidth = 1;
        sctx.setLineDash([2.5, 3]);
        sctx.stroke();
        sctx.setLineDash([]);

        // Visible curved slate edge thickness right inside the mouth
        const slateGrad = sctx.createRadialGradient(
          pocket.x,
          pocket.y,
          pocket.radius * 0.55,
          pocket.x,
          pocket.y,
          pocket.radius + 1.4,
        );
        slateGrad.addColorStop(0, '#040507');
        slateGrad.addColorStop(0.68, '#0A0C10');
        slateGrad.addColorStop(0.88, '#1B1E24');
        slateGrad.addColorStop(1, '#2B2F37');
        sctx.beginPath();
        sctx.arc(pocket.x, pocket.y, pocket.radius + 0.5, 0, Math.PI * 2);
        sctx.fillStyle = slateGrad;
        sctx.fill();

        // Deep matte-black pocket cavity
        sctx.beginPath();
        sctx.arc(pocket.x, pocket.y, pocket.radius - 2.4, 0, Math.PI * 2);
        sctx.fillStyle = '#050608';
        sctx.fill();
      }

      sctx.restore();
      return staticTableCanvas;
    };

    const drawBall = (b: PoolBall, isPortrait: boolean, skin: PoolTableSkin) => {
      const style = POOL_BALL_STYLES[b.id] ?? POOL_BALL_STYLES[0];
      const theme = POOL_SKIN_THEMES[skin];
      const isDropping = Boolean(b.pocketing);
      const dropZ = isDropping ? Math.max(0, Math.min(1, b.pocketDropZ ?? b.sinkProgress ?? 0)) : 0;
      if ((b.pocketed && !isDropping) || dropZ >= 1) return;

      // Realistic perspective depth shrink (1.0 -> 0.78 — zero cartoon bubble shrinking!)
      const scale = isDropping ? 1 - 0.22 * dropZ : 1;
      const alpha = isDropping ? (dropZ > 0.76 ? Math.max(0, 1 - (dropZ - 0.76) / 0.24) : 1) : 1;
      const r = POOL_BALL_RADIUS * scale;

      ctx.save();
      ctx.globalAlpha = alpha;

      // Clip strictly inside the pocket opening so hardwood rail & metallic casting overlap the falling ball
      if (isDropping && b.pocketIndex !== undefined) {
        const pocket = POOL_POCKETS[b.pocketIndex];
        if (pocket) {
          const clipRadius =
            dropZ < 0.12
              ? pocket.radius + 11 * (1 - dropZ / 0.12)
              : pocket.radius - 0.5;
          ctx.beginPath();
          ctx.arc(pocket.x, pocket.y, clipRadius, 0, Math.PI * 2);
          ctx.clip();
        }
      }

      // 1. Directional Overhead-Lamp Ground Shadow + Tight Dark Ambient-Occlusion Contact Shadow
      if (!isDropping) {
        // Soft directional shadow cast radially away from overhead center lamp
        const lightDx = (b.x - POOL_TABLE_W * 0.5) * 0.017;
        const lightDy = (b.y - POOL_TABLE_H * 0.5) * 0.021;
        const sx = b.x + 1.6 + lightDx;
        const sy = b.y + 2.4 + lightDy;

        const dirShadow = ctx.createRadialGradient(sx, sy, r * 0.22, sx, sy, r * 1.18);
        dirShadow.addColorStop(0, 'rgba(3, 8, 11, 0.38)');
        dirShadow.addColorStop(0.65, 'rgba(3, 8, 11, 0.18)');
        dirShadow.addColorStop(1, 'rgba(3, 8, 11, 0)');
        ctx.fillStyle = dirShadow;
        ctx.beginPath();
        ctx.arc(sx, sy, r * 1.18, 0, Math.PI * 2);
        ctx.fill();

        // Tight dark ambient-occlusion shadow directly beneath the ball's felt contact point
        ctx.beginPath();
        ctx.ellipse(b.x + 0.4, b.y + 1.1, r * 0.64, r * 0.54, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(2, 6, 8, 0.52)';
        ctx.fill();
      } else {
        // Subtle deepening pocket shadow beneath the falling sphere
        ctx.beginPath();
        ctx.arc(b.x, b.y, r * 1.05, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(2, 4, 6, ${0.46 + dropZ * 0.42})`;
        ctx.fill();
      }

      // Exact 3x3 orthonormal 3D sphere basis from quaternion
      const basis = quatToBasis3x3(b.qx, b.qy, b.qz, b.qw);

      // Clip inside sphere (ZERO cartoon outline stroke!)
      ctx.save();
      ctx.beginPath();
      ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
      ctx.clip();

      // 2. Deep Tournament Aramith Phenolic Resin Sphere Base
      const baseGrad = ctx.createRadialGradient(
        b.x - r * 0.28,
        b.y - r * 0.32,
        r * 0.06,
        b.x + r * 0.08,
        b.y + r * 0.1,
        r * 1.08,
      );
      baseGrad.addColorStop(0, style.base);
      baseGrad.addColorStop(0.68, style.base);
      baseGrad.addColorStop(1, style.dark);
      ctx.fillStyle = baseGrad;
      ctx.fillRect(b.x - r, b.y - r, r * 2, r * 2);

      // 3. True 3D Spherical Warm Ivory Polar Caps for Striped Balls (9..15)
      if (style.stripe) {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.fillStyle = '#F5F2EA';
        drawSphericalPolarCap(ctx, r, basis.vx, basis.vy, basis.vz);
        drawSphericalPolarCap(ctx, r, -basis.vx, -basis.vy, -basis.vz);
        ctx.restore();
      }

      // 4. Mathematically Foreshortened Number Medallion (with realistic horizon darkening) or 6-Dot Cue Ball
      if (b.id > 0) {
        if (basis.nz > 0.06) {
          const cx = b.x + basis.nx * r * MEDALLION_COS_RHO;
          const cy = b.y + basis.ny * r * MEDALLION_COS_RHO;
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

          // Natural horizon darkening as the medallion curves around the sphere limb
          if (horizonShade < 0.99) {
            ctx.beginPath();
            ctx.arc(0, 0, discR + 0.4, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(10, 12, 16, ${(1 - horizonShade) * 0.62})`;
            ctx.fill();
          }
          ctx.restore();
        }
      } else {
        // Authentic Aramith Pro-Cup 6 crimson-red dots on warm ivory cue ball
        const spots = [
          [basis.ux, basis.uy, basis.uz],
          [-basis.ux, -basis.uy, -basis.uz],
          [basis.vx, basis.vy, basis.vz],
          [-basis.vx, -basis.vy, -basis.vz],
          [basis.nx, basis.ny, basis.nz],
          [-basis.nx, -basis.ny, -basis.nz],
        ];
        ctx.fillStyle = 'rgba(186, 28, 34, 0.82)';
        for (let s = 0; s < spots.length; s += 1) {
          const sx = spots[s][0];
          const sy = spots[s][1];
          const sz = spots[s][2];
          if (sz <= 0.08) continue;
          const px = b.x + sx * r * 0.94;
          const py = b.y + sy * r * 0.94;
          const dotR = r * 0.105;
          const rot = Math.atan2(sy, sx);
          ctx.beginPath();
          ctx.ellipse(px, py, Math.max(0.45, dotR * sz), dotR, rot, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 5. Fixed Overhead Lambertian Spherical Shading (NEVER rotates with ball)
      const shadeGrad = ctx.createRadialGradient(
        b.x - r * 0.25,
        b.y - r * 0.28,
        r * 0.14,
        b.x + r * 0.14,
        b.y + r * 0.18,
        r * 1.14,
      );
      shadeGrad.addColorStop(0, 'rgba(255, 253, 246, 0.12)');
      shadeGrad.addColorStop(0.58, 'rgba(0, 0, 0, 0)');
      shadeGrad.addColorStop(0.84, 'rgba(6, 10, 14, 0.34)');
      shadeGrad.addColorStop(1, 'rgba(3, 6, 10, 0.56)');
      ctx.fillStyle = shadeGrad;
      ctx.fillRect(b.x - r, b.y - r, r * 2, r * 2);

      // 6. Subtle Felt-Color Bounce Reflection around Lower/Outer Limb
      if (!isDropping) {
        const bounceGrad = ctx.createRadialGradient(
          b.x + r * 0.36,
          b.y + r * 0.42,
          r * 0.12,
          b.x + r * 0.12,
          b.y + r * 0.18,
          r * 0.96,
        );
        bounceGrad.addColorStop(0, theme.feltBounce);
        bounceGrad.addColorStop(0.6, 'rgba(0, 0, 0, 0)');
        bounceGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = bounceGrad;
        ctx.fillRect(b.x - r, b.y - r, r * 2, r * 2);
      }

      // 7. Crisp Curved Overhead Pool-Lamp Specular Reflection (fixed in world light direction)
      const specFade = isDropping ? Math.max(0.15, 1 - dropZ * 0.82) : 1;
      ctx.save();
      ctx.translate(b.x - r * 0.32, b.y - r * 0.34);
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

      // Tiny sharp overhead fluorescent tube glint
      ctx.beginPath();
      ctx.ellipse(b.x - r * 0.35, b.y - r * 0.37, r * 0.11, r * 0.055, -0.62, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${0.92 * specFade})`;
      ctx.fill();

      // 8. Natural Deep-Pocket Shadow Darkening while dropping below the slate edge
      if (isDropping) {
        ctx.fillStyle = `rgba(3, 5, 8, ${Math.min(0.92, Math.pow(dropZ, 0.92) * 0.92)})`;
        ctx.fillRect(b.x - r, b.y - r, r * 2, r * 2);
      }

      ctx.restore(); // end sphere clip (NO cartoon outline!)

      // Clean minimal ivory placement guide for Ball-in-Hand (no cartoon neon glow)
      if (b.id === 0 && renderStateRef.current.ballInHand && !b.pocketed && !isDropping) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, r + 6.5, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(245, 242, 234, 0.78)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        if (pointerRef.current.active && pointerRef.current.mode === 'place' && isPortrait) {
          const fx = pointerRef.current.fingerTableX;
          const fy = pointerRef.current.fingerTableY;
          ctx.beginPath();
          ctx.moveTo(fx, fy);
          ctx.lineTo(b.x, b.y);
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

    const renderFrame = () => {
      const state = renderStateRef.current;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cssW = layoutRef.current.cssW;
      const cssH = layoutRef.current.cssH;

      const hasActiveEffects =
        state.contactChalkPuff.length > 0 ||
        state.cameraPunch.active ||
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
      const sig = `${cssW}x${cssH}@${dpr}|${state.tableSkin}|${state.isPortrait ? 1 : 0}|${state.isFullscreen ? 1 : 0}|${state.guideEnabled ? 1 : 0}|${state.showCue ? 1 : 0}|${state.aimAngle.toFixed(4)}|${state.cueVisualPower.toFixed(3)}|${state.cueEnglishOffsetY.toFixed(1)}|${state.cueStrikeOffset.toFixed(1)}|${state.cueOpacity.toFixed(2)}|${ballHash}`;

      if (!state.ballInHand && !hasActiveEffects && sig === lastFrameSig) {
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

      // Single-blit baked photorealistic tournament table (cached offscreen)
      const bakedTable = getStaticTableCanvas(state.tableSkin);
      ctx.drawImage(
        bakedTable,
        -(FRAME_MARGIN + SHADOW_PAD),
        -(FRAME_MARGIN + SHADOW_PAD),
        STATIC_W,
        STATIC_H,
      );

      // Clean Precision Aiming Guide (restrained translucent ivory — zero neon glow halos)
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

      // Photorealistic Aramith Phenolic Balls (dropping balls clipped in pocket first, then active felt balls)
      for (let i = 0; i < state.balls.length; i += 1) {
        if (state.balls[i].pocketing) {
          drawBall(state.balls[i], state.isPortrait, state.tableSkin);
        }
      }
      for (let i = 0; i < state.balls.length; i += 1) {
        if (!state.balls[i].pocketed && !state.balls[i].pocketing) {
          drawBall(state.balls[i], state.isPortrait, state.tableSkin);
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
