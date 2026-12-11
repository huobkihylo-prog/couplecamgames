import { useEffect, useRef } from 'react';
import { POOL_BALL_STYLES } from './PoolArtwork';
import { playBallReturnClack } from '../../utils/poolAudio';
import { getOptimalCanvasDpr } from '../../utils/mobileRuntime';

interface PoolBallReturnTubeProps {
  /** Chronological list of pocketed numbered ball IDs (1–15). Cue ball 0 is automatically excluded. */
  pocketedBallIds: readonly number[];
  /** Match identifier so rematches cleanly reset the animated tube to empty */
  matchId: string;
  /** Master SFX mute flag for the hollow ball-clack audio */
  sfxMuted: boolean;
  /** Compact height flag for tight fullscreen/mobile-landscape viewports */
  compact?: boolean;
}

interface TubeBallAnim {
  ballId: number;
  slotIndex: number;
  /** Distance traveled along the tube path (0 = elbow entry inside right edge, targetS = bottom stack seat) */
  s: number;
  /** Speed in logical px/sec */
  v: number;
  /** Target resting arc-length along tube */
  targetS: number;
  /** Rolling rotation angle in radians */
  rollAngle: number;
  /** Delay before emerging from the pocket elbow (~280ms after pocket drop) */
  delaySec: number;
  /** Whether the initial impact bump & clack SFX has fired */
  clacked: boolean;
  /** Settled at rest */
  settled: boolean;
}

// Logical coordinate geometry of the right-side curved brushed-steel ball-return tube
const TUBE_W = 56;
const TUBE_H = 408;
const BALL_R = 11.2;
const BALL_DIAM = BALL_R * 2;
const TRACK_X = 33; // center X of vertical metallic rail
const ELBOW_R = 26; // radius of curved upper entry elbow curving out from the table's right edge
const ELBOW_START_Y = 22; // top horizontal entry Y
const STRAIGHT_TOP_Y = ELBOW_START_Y + ELBOW_R; // y = 48 where 90° bend becomes vertical
const STRAIGHT_BOTTOM_Y = TUBE_H - 38; // bottom stop cushion inside the metallic rail (leaves full room for U-cup)
const ELBOW_ARC_LEN = (Math.PI / 2) * ELBOW_R; // ~40.84px curved elbow length

function sampleTubePoint(s: number): { x: number; y: number } {
  if (s <= ELBOW_ARC_LEN) {
    const theta = (s / ELBOW_ARC_LEN) * (Math.PI / 2); // 0 = horizontal from left, PI/2 = vertical down
    const cx = TRACK_X - ELBOW_R;
    const cy = ELBOW_START_Y + ELBOW_R;
    return {
      x: cx + Math.sin(theta) * ELBOW_R,
      y: cy - Math.cos(theta) * ELBOW_R,
    };
  }
  const dy = s - ELBOW_ARC_LEN;
  return {
    x: TRACK_X,
    y: STRAIGHT_TOP_Y + dy,
  };
}

function getTargetSForSlot(slotIndex: number): number {
  const restingY = STRAIGHT_BOTTOM_Y - slotIndex * (BALL_DIAM + 0.6);
  return ELBOW_ARC_LEN + Math.max(0, restingY - STRAIGHT_TOP_Y);
}

/**
 * Prominent Curved Metallic Ball-Return Tube mounted along the right side of the luxury pool table.
 * - Double brushed-steel parallel rails with curved upper entry elbow, dark recessed track interior,
 *   metallic rivets, and specular sheen.
 * - Newly pocketed numbered balls (1–15) emerge ~280ms after pocketing around the 90° upper elbow,
 *   accelerate & roll down the vertical metallic rail, bump onto the settled stack with a realistic
 *   rebound micro-bounce, and trigger a crisp hollow ball-clack SFX.
 */
export function PoolBallReturnTube({
  pocketedBallIds,
  matchId,
  sfxMuted,
  compact = false,
}: PoolBallReturnTubeProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animBallsRef = useRef<TubeBallAnim[]>([]);
  const lastMatchIdRef = useRef<string>('');
  const sfxMutedRef = useRef(sfxMuted);
  sfxMutedRef.current = sfxMuted;

  // Reconcile chronological numbered pocketed balls (strictly 1..15)
  useEffect(() => {
    const numbered = pocketedBallIds.filter((id) => id >= 1 && id <= 15);
    const unique: number[] = [];
    for (const id of numbered) {
      if (!unique.includes(id)) unique.push(id);
    }

    if (matchId !== lastMatchIdRef.current || unique.length < animBallsRef.current.length) {
      lastMatchIdRef.current = matchId;
      // Initial hydration on match load or reset: place already-pocketed balls settled at bottom
      animBallsRef.current = unique.slice(0, 14).map((ballId, idx) => {
        const targetS = getTargetSForSlot(idx);
        return {
          ballId,
          slotIndex: idx,
          s: targetS,
          v: 0,
          targetS,
          rollAngle: (ballId * 1.1) % (Math.PI * 2),
          delaySec: 0,
          clacked: true,
          settled: true,
        };
      });
      return;
    }

    const existingIds = new Set(animBallsRef.current.map((b) => b.ballId));
    let addedCount = 0;
    for (const ballId of unique) {
      if (existingIds.has(ballId)) continue;
      if (animBallsRef.current.length >= 14) break;
      const slotIndex = animBallsRef.current.length;
      animBallsRef.current.push({
        ballId,
        slotIndex,
        s: 0,
        v: 85,
        targetS: getTargetSForSlot(slotIndex),
        rollAngle: 0,
        delaySec: 0.28 + addedCount * 0.14,
        clacked: false,
        settled: false,
      });
      existingIds.add(ballId);
      addedCount += 1;
    }
  }, [pocketedBallIds, matchId]);

  // Smooth 60fps Canvas2D render loop (automatically idles when all balls are settled)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = getOptimalCanvasDpr();
    canvas.width = Math.round(TUBE_W * dpr);
    canvas.height = Math.round(TUBE_H * dpr);

    let rafId = 0;
    let isDisposed = false;
    let lastNow = performance.now();

    const drawTubeBall = (b: TubeBallAnim) => {
      if (b.delaySec > 0) return;
      const style = POOL_BALL_STYLES[b.ballId] ?? POOL_BALL_STYLES[1];
      const pt = sampleTubePoint(b.s);
      const x = pt.x;
      const y = pt.y;
      const r = BALL_R;

      ctx.save();
      // Contact shadow inside dark track
      ctx.beginPath();
      ctx.arc(x + 1.4, y + 1.8, r * 1.02, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.clip();

      // Base sphere gradient
      const bg = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.08, x, y, r * 1.08);
      if (style.stripe) {
        bg.addColorStop(0, '#FFFDF8');
        bg.addColorStop(0.75, '#EDE6D8');
        bg.addColorStop(1, '#BEB6A6');
      } else {
        bg.addColorStop(0, style.base);
        bg.addColorStop(0.7, style.base);
        bg.addColorStop(1, style.dark);
      }
      ctx.fillStyle = bg;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);

      // Rolling stripe band
      if (style.stripe) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(b.rollAngle * 0.45);
        const sg = ctx.createLinearGradient(0, -r * 0.52, 0, r * 0.52);
        sg.addColorStop(0, style.base);
        sg.addColorStop(1, style.dark);
        ctx.fillStyle = sg;
        ctx.fillRect(-r - 1, -r * 0.52, r * 2 + 2, r * 1.04);
        ctx.restore();
      }

      // Rolling number medallion
      const numY = y + Math.sin(b.rollAngle) * r * 0.24;
      ctx.beginPath();
      ctx.arc(x, numY, r * 0.45, 0, Math.PI * 2);
      ctx.fillStyle = '#F8F4EC';
      ctx.fill();

      ctx.fillStyle = '#12161D';
      ctx.font = '800 7.5px ui-sans-serif, system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(b.ballId), x, numY + 0.3);

      // Overhead 3D glossy shading & specular highlight
      const shade = ctx.createRadialGradient(x - r * 0.28, y - r * 0.32, r * 0.1, x + r * 0.15, y + r * 0.2, r * 1.1);
      shade.addColorStop(0, 'rgba(255,255,255,0.22)');
      shade.addColorStop(0.55, 'rgba(0,0,0,0)');
      shade.addColorStop(1, 'rgba(0,0,0,0.44)');
      ctx.fillStyle = shade;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);

      ctx.beginPath();
      ctx.ellipse(x - r * 0.32, y - r * 0.36, r * 0.26, r * 0.14, -0.55, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.fill();

      ctx.restore();
    };

    const drawMetallicTubeFrame = () => {
      const halfTrack = BALL_R + 4.8;
      const innerR = ELBOW_R - halfTrack;
      const outerR = ELBOW_R + halfTrack;
      const cx = TRACK_X - ELBOW_R;
      const cy = ELBOW_START_Y + ELBOW_R;

      // 1. Outer ambient shadow behind tube
      ctx.save();
      ctx.shadowColor = 'rgba(3, 8, 16, 0.65)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 4;

      // Full recessed dark metallic chute silhouette (curved upper elbow + vertical trough)
      ctx.beginPath();
      ctx.moveTo(cx - 2, ELBOW_START_Y - halfTrack);
      ctx.arc(cx, cy, outerR, -Math.PI / 2, 0, false);
      ctx.lineTo(TRACK_X + halfTrack, STRAIGHT_BOTTOM_Y + BALL_R + 6);
      ctx.arc(TRACK_X, STRAIGHT_BOTTOM_Y + BALL_R + 6, halfTrack, 0, Math.PI, false);
      ctx.lineTo(TRACK_X - halfTrack, STRAIGHT_TOP_Y);
      ctx.arc(cx, cy, Math.max(4, innerR), 0, -Math.PI / 2, true);
      ctx.lineTo(cx - 2, ELBOW_START_Y + halfTrack);
      ctx.closePath();

      const darkInterior = ctx.createLinearGradient(TRACK_X - halfTrack, 0, TRACK_X + halfTrack, 0);
      darkInterior.addColorStop(0, '#0B121C');
      darkInterior.addColorStop(0.5, '#162232');
      darkInterior.addColorStop(1, '#080E16');
      ctx.fillStyle = darkInterior;
      ctx.fill();
      ctx.restore();

      // Subtle dark inner guide groove down the center of the chute
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, ELBOW_R, -Math.PI / 2, 0, false);
      ctx.lineTo(TRACK_X, STRAIGHT_BOTTOM_Y + BALL_R);
      ctx.stroke();
      ctx.restore();

      // Bottom antique-brass / rubber bumper cradle
      ctx.save();
      ctx.beginPath();
      ctx.arc(TRACK_X, STRAIGHT_BOTTOM_Y + BALL_R + 4, halfTrack - 2.5, 0.12 * Math.PI, 0.88 * Math.PI, false);
      ctx.strokeStyle = '#C89B3C';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();

      // 2. Double Brushed-Steel Parallel Rails (drawn cleanly around elbow + vertical sides)
      const strokeBrushedRail = (radiusOffset: number, strokeWidth: number) => {
        const steelGrad = ctx.createLinearGradient(
          TRACK_X - halfTrack - 3,
          0,
          TRACK_X + halfTrack + 3,
          0,
        );
        steelGrad.addColorStop(0, '#748295');
        steelGrad.addColorStop(0.25, '#DCE5F0');
        steelGrad.addColorStop(0.55, '#99A8BC');
        steelGrad.addColorStop(0.85, '#E4ECF5');
        steelGrad.addColorStop(1, '#586577');

        ctx.save();
        ctx.strokeStyle = steelGrad;
        ctx.lineWidth = strokeWidth;
        ctx.lineCap = 'round';
        ctx.beginPath();
        const rArc = Math.max(4, ELBOW_R + radiusOffset);
        ctx.moveTo(cx - 2, cy - rArc);
        ctx.arc(cx, cy, rArc, -Math.PI / 2, 0, false);
        ctx.lineTo(TRACK_X + radiusOffset, STRAIGHT_BOTTOM_Y + BALL_R + 5);
        ctx.stroke();

        // Crisp specular highlight hairline on brushed steel
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, rArc - 0.6, -Math.PI / 2, 0, false);
        ctx.lineTo(TRACK_X + radiusOffset - 0.6, STRAIGHT_BOTTOM_Y + BALL_R + 4);
        ctx.stroke();
        ctx.restore();
      };

      // Outer right rail & inner left rail
      strokeBrushedRail(halfTrack, 4.2);
      strokeBrushedRail(-halfTrack, 4.2);

      // Bottom U-cup brushed steel cap
      ctx.save();
      const capGrad = ctx.createLinearGradient(TRACK_X - halfTrack, 0, TRACK_X + halfTrack, 0);
      capGrad.addColorStop(0, '#6B798C');
      capGrad.addColorStop(0.5, '#E2EAF4');
      capGrad.addColorStop(1, '#5C697B');
      ctx.strokeStyle = capGrad;
      ctx.lineWidth = 4.4;
      ctx.beginPath();
      ctx.arc(TRACK_X, STRAIGHT_BOTTOM_Y + BALL_R + 5, halfTrack, 0, Math.PI, false);
      ctx.stroke();
      ctx.restore();

      // Entry mounting bracket collar + metallic rivets
      ctx.save();
      const collarGrad = ctx.createLinearGradient(0, ELBOW_START_Y - halfTrack - 2, 0, ELBOW_START_Y + halfTrack + 2);
      collarGrad.addColorStop(0, '#E2BE68');
      collarGrad.addColorStop(0.5, '#B6872E');
      collarGrad.addColorStop(1, '#6E4C14');
      ctx.fillStyle = collarGrad;
      ctx.beginPath();
      ctx.roundRect(1, ELBOW_START_Y - halfTrack - 2.5, 7, halfTrack * 2 + 5, 2.5);
      ctx.fill();

      // Metallic rivets along both steel rails
      const rivetYs = [74, 152, 232, 312];
      for (const ry of rivetYs) {
        for (const rx of [TRACK_X - halfTrack, TRACK_X + halfTrack]) {
          ctx.beginPath();
          ctx.arc(rx, ry, 1.5, 0, Math.PI * 2);
          ctx.fillStyle = '#364152';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(rx - 0.4, ry - 0.4, 0.65, 0, Math.PI * 2);
          ctx.fillStyle = '#F1F5F9';
          ctx.fill();
        }
      }
      ctx.restore();
    };

    const drawFrontGlassRailsOverlay = () => {
      // Subtle translucent specular reflection rods across the front of the balls so they visibly roll INSIDE the tube!
      const halfTrack = BALL_R + 2.2;
      ctx.save();
      ctx.strokeStyle = 'rgba(226, 238, 250, 0.22)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(TRACK_X - halfTrack + 3.5, STRAIGHT_TOP_Y + 4);
      ctx.lineTo(TRACK_X - halfTrack + 3.5, STRAIGHT_BOTTOM_Y + BALL_R);
      ctx.moveTo(TRACK_X + halfTrack - 3.5, STRAIGHT_TOP_Y + 4);
      ctx.lineTo(TRACK_X + halfTrack - 3.5, STRAIGHT_BOTTOM_Y + BALL_R);
      ctx.stroke();
      ctx.restore();
    };

    let lastTubeSig = '';

    const stepAndRender = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;

      const balls = animBallsRef.current;
      let anyMoving = false;
      for (let i = 0; i < balls.length; i += 1) {
        const b = balls[i];
        if (b.settled) continue;
        anyMoving = true;

        if (b.delaySec > 0) {
          b.delaySec = Math.max(0, b.delaySec - dt);
          continue;
        }

        // Gravity acceleration down the metallic rail
        const gravity = b.s < ELBOW_ARC_LEN ? 420 : 880;
        b.v += gravity * dt;
        b.s += b.v * dt;
        b.rollAngle += (b.v * dt) / BALL_R;

        if (b.s >= b.targetS) {
          b.s = b.targetS;
          if (!b.clacked) {
            b.clacked = true;
            playBallReturnClack(sfxMutedRef.current, b.slotIndex);
          }
          // Realistic damped rebound micro-bounce off the settled ball stack
          if (Math.abs(b.v) > 48) {
            b.v = -b.v * 0.26;
          } else {
            b.v = 0;
            b.settled = true;
          }
        }
      }

      const tubeSig = `${balls.length}:${balls.map((b) => b.ballId).join(',')}`;
      if (!anyMoving && tubeSig === lastTubeSig) {
        if (!isDisposed && !document.hidden) {
          rafId = requestAnimationFrame(stepAndRender);
        } else {
          rafId = 0;
        }
        return;
      }
      lastTubeSig = anyMoving ? '' : tubeSig;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, TUBE_W, TUBE_H);

      drawMetallicTubeFrame();
      for (let i = 0; i < balls.length; i += 1) {
        drawTubeBall(balls[i]);
      }
      drawFrontGlassRailsOverlay();

      if (!isDisposed && !document.hidden) {
        rafId = requestAnimationFrame(stepAndRender);
      } else {
        rafId = 0;
      }
    };

    const scheduleTubeFrame = () => {
      if (isDisposed || document.hidden || rafId !== 0) return;
      lastNow = performance.now();
      rafId = requestAnimationFrame(stepAndRender);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (rafId !== 0) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        scheduleTubeFrame();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    scheduleTubeFrame();
    return () => {
      isDisposed = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (rafId !== 0) {
        cancelAnimationFrame(rafId);
      }
    };
  }, []);

  return (
    <aside
      data-testid="pool-return-channel"
      data-pocketed-count={String(pocketedBallIds.filter((id) => id >= 1 && id <= 15).length)}
      className={`shrink-0 ${
        compact ? 'w-9 sm:w-[44px] max-h-[min(300px,100%)]' : 'w-[50px] sm:w-[56px] max-h-[395px]'
      } h-full self-center flex items-center justify-center z-10 select-none pointer-events-none`}
    >
      <canvas
        ref={canvasRef}
        data-testid="pool-return-tube-canvas"
        className="w-full h-full object-contain"
        style={{ aspectRatio: `${TUBE_W} / ${TUBE_H}` }}
      />
    </aside>
  );
}
