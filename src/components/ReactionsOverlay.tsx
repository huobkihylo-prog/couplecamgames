import { useEffect, useRef, useState } from 'react';
import {
  ROOM_SEAT_COLOR_ORDER,
  ROOM_SEAT_HEX,
  type RoomPlayerSlot,
  type RoomReactionEvent,
  type SoundboardItemId,
  type ThrowableItemId,
  type TrailReactionEmoji,
} from '../types/duoplay';
import {
  isFreshReaction,
  isValidSoundboardId,
  isValidThrowableId,
  isValidTrailEmoji,
  parseSeatFromPlayerId,
  SOUNDBOARD_EMOJI_MAP,
} from '../utils/reactionsLogic';
import { playSoundboardSfx, playThrowableImpactSfx } from '../utils/sfxEngine';
import { ThrowableSvg } from './ThrowableArtwork';
import {
  TomatoFlightOverlay,
  TomatoSplatImpact,
  type TomatoFlightData,
  type TomatoSplatData,
} from './TomatoSplatEffect';
import {
  TOMATO_SHAKE_DURATION_MS,
  TOMATO_SPLAT_HOLD_MS,
  TOMATO_SPLAT_TOTAL_MS,
} from '../utils/tomatoSplatPhysics';
import { useI18n } from '../i18n/LanguageContext';

interface ActiveThrowFlight {
  id: string;
  item: ThrowableItemId;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  targetPlayerId: string;
}

interface ActiveImpactBurst {
  id: string;
  item: ThrowableItemId;
  x: number;
  y: number;
  color: string;
}

interface ActiveTrailBatch {
  id: string;
  emoji: TrailReactionEmoji;
  senderColor: string;
}

interface ActiveSfxBanner {
  id: string;
  item: SoundboardItemId;
  senderName: string;
  senderColor: string;
}

interface ReactionsOverlayProps {
  latestReaction: RoomReactionEvent | null;
  roomPlayers: RoomPlayerSlot[];
  sfxMuted: boolean;
}

const FLIGHT_DURATION_MS = 750;
const IMPACT_DURATION_MS = 520;
const TRAIL_DURATION_MS = 2250;
const SFX_CHIP_DURATION_MS = 1800;

function getElementRect(selector: string): DOMRect | null {
  if (typeof document === 'undefined') return null;
  const el = document.querySelector(selector);
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return null;
  return rect;
}

function getElementCenter(selector: string): { x: number; y: number } | null {
  const rect = getElementRect(selector);
  if (!rect) return null;
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  };
}

function triggerTargetPillWiggle(targetPlayerId: string): void {
  if (typeof document === 'undefined') return;
  const el = document.querySelector(`[data-reaction-target="${targetPlayerId}"]`);
  if (!el) return;
  el.classList.remove('reaction-pill-wiggle');
  // Force reflow so consecutive hits retrigger smoothly
  void (el as HTMLElement).offsetWidth;
  el.classList.add('reaction-pill-wiggle');
  window.setTimeout(() => {
    el.classList.remove('reaction-pill-wiggle');
  }, 540);
}

const tomatoJuiceTimerMap = new WeakMap<Element, number>();
const tomatoShakeTimerMap = new WeakMap<Element, number>();

/**
 * Applies the comically violent 350ms tomato impact wobble + subtle translucent red juice tint
 * directly to the struck player's avatar card/pill, cleanly removing both after fade-out.
 */
function triggerTomatoTargetImpact(targetPlayerId: string): DOMRect | null {
  if (typeof document === 'undefined') return null;
  const el = document.querySelector(`[data-reaction-target="${targetPlayerId}"]`);
  if (!el) return null;

  // 1) Sudden violent wobble/vibration over 350ms
  const prevShake = tomatoShakeTimerMap.get(el);
  if (prevShake !== undefined) window.clearTimeout(prevShake);
  el.classList.remove('tomato-pill-impact-shake');
  void (el as HTMLElement).offsetWidth;
  el.classList.add('tomato-pill-impact-shake');
  const shakeTimer = window.setTimeout(() => {
    el.classList.remove('tomato-pill-impact-shake');
    tomatoShakeTimerMap.delete(el);
  }, TOMATO_SHAKE_DURATION_MS + 30);
  tomatoShakeTimerMap.set(el, shakeTimer);

  // 2) Subtle translucent red juice tint coating the pill, fading cleanly after 1.8s
  const prevJuice = tomatoJuiceTimerMap.get(el);
  if (prevJuice !== undefined) window.clearTimeout(prevJuice);
  el.classList.add('tomato-pill-juiced');
  const juiceTimer = window.setTimeout(() => {
    el.classList.remove('tomato-pill-juiced');
    tomatoJuiceTimerMap.delete(el);
  }, TOMATO_SPLAT_HOLD_MS + 250);
  tomatoJuiceTimerMap.set(el, juiceTimer);

  return el.getBoundingClientRect();
}

/**
 * Single parabolic flight node driven via rAF directly on a DOM ref (zero 60Hz React setState).
 */
function ParabolicThrowableFlight({
  flight,
  onImpact,
}: {
  flight: ActiveThrowFlight;
  onImpact: (flight: ActiveThrowFlight) => void;
}) {
  const nodeRef = useRef<HTMLDivElement | null>(null);
  const onImpactRef = useRef(onImpact);
  onImpactRef.current = onImpact;

  useEffect(() => {
    let rafId = 0;
    const startTime = performance.now();
    const { startX, startY, endX, endY } = flight;
    const dist = Math.hypot(endX - startX, endY - startY);
    const arcHeight = Math.min(180, Math.max(70, dist * 0.34));
    const spinDirection = endX >= startX ? 1 : -1;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / FLIGHT_DURATION_MS);
      // Smooth cubic ease-out horizontal + true parabolic arc lift
      const ease = 1 - Math.pow(1 - t, 2.2);
      const x = startX + (endX - startX) * ease;
      const linearY = startY + (endY - startY) * ease;
      const lift = 4 * arcHeight * t * (1 - t);
      const y = linearY - lift;
      const scale = 0.85 + Math.sin(t * Math.PI) * 0.55;
      const deg = spinDirection * t * 390;

      const el = nodeRef.current;
      if (el) {
        el.style.transform = `translate3d(${x - 24}px, ${y - 24}px, 0) scale(${scale.toFixed(3)}) rotate(${deg.toFixed(1)}deg)`;
        el.style.opacity = t < 0.08 ? String(t / 0.08) : '1';
      }

      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        onImpactRef.current(flight);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [flight]);

  return (
    <div
      ref={nodeRef}
      data-testid={`reaction-flight-${flight.item}`}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        willChange: 'transform, opacity',
        transform: `translate3d(${flight.startX - 24}px, ${flight.startY - 24}px, 0) scale(0.85)`,
      }}
      className="pointer-events-none w-12 h-12 flex items-center justify-center drop-shadow-[0_8px_14px_rgba(31,36,45,0.22)]"
    >
      <ThrowableSvg item={flight.item} className="w-11 h-11" />
    </div>
  );
}

const IMPACT_DOT_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

function ImpactBurst({ burst }: { burst: ActiveImpactBurst }) {
  return (
    <div
      data-testid={`reaction-impact-${burst.item}`}
      style={{
        left: burst.x,
        top: burst.y,
      }}
      className="pointer-events-none fixed -translate-x-1/2 -translate-y-1/2"
    >
      {/* Expanding soft impact ring */}
      <span
        style={{ borderColor: burst.color }}
        className="block w-14 h-14 rounded-full border-[3px] reaction-impact-ring"
      />
      {/* 8 mini radial spark droplets */}
      {IMPACT_DOT_ANGLES.map((deg, idx) => (
        <span
          key={deg}
          style={{
            backgroundColor: idx % 2 === 0 ? burst.color : '#E8B931',
            transform: `rotate(${deg}deg)`,
          }}
          className="absolute left-1/2 top-1/2 w-2 h-2 -ml-1 -mt-1 rounded-full reaction-impact-spark"
        />
      ))}
      {/* Brief impact icon pop */}
      <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 reaction-impact-pop">
        <ThrowableSvg item={burst.item} className="w-8 h-8" />
      </span>
    </div>
  );
}

const TRAIL_PARTICLES = [
  { delayMs: 0, offsetX: 0, scale: 1.08, isLead: true },
  { delayMs: 130, offsetX: -14, scale: 0.96, isLead: false },
  { delayMs: 260, offsetX: 10, scale: 0.9, isLead: false },
  { delayMs: 390, offsetX: -8, scale: 0.84, isLead: false },
];

/**
 * Top-level strictly non-blocking (`pointer-events-none`) animation overlay for
 * Avatar Throwables, Floating Reaction Trails, and Comedy Soundboard feedback.
 */
export function ReactionsOverlay({
  latestReaction,
  roomPlayers,
  sfxMuted,
}: ReactionsOverlayProps) {
  const { t } = useI18n();
  const [flights, setFlights] = useState<ActiveThrowFlight[]>([]);
  const [impacts, setImpacts] = useState<ActiveImpactBurst[]>([]);
  const [tomatoSplats, setTomatoSplats] = useState<TomatoSplatData[]>([]);
  const [trails, setTrails] = useState<ActiveTrailBatch[]>([]);
  const [sfxBanners, setSfxBanners] = useState<ActiveSfxBanner[]>([]);

  const processedIdsRef = useRef<Set<string>>(new Set());
  const playersRef = useRef(roomPlayers);
  playersRef.current = roomPlayers;
  const sfxMutedRef = useRef(sfxMuted);
  sfxMutedRef.current = sfxMuted;

  useEffect(() => {
    if (!latestReaction) return;
    if (processedIdsRef.current.has(latestReaction.id)) return;
    processedIdsRef.current.add(latestReaction.id);
    if (processedIdsRef.current.size > 60) {
      const oldest = processedIdsRef.current.values().next().value;
      if (oldest) processedIdsRef.current.delete(oldest);
    }

    // Never replay stale reactions older than 4000ms
    if (!isFreshReaction(latestReaction.timestamp)) return;

    const fromSeat = parseSeatFromPlayerId(latestReaction.fromPlayerId) ?? 0;
    const seatColorKey = ROOM_SEAT_COLOR_ORDER[fromSeat] ?? 'coral';
    const senderHex = ROOM_SEAT_HEX[seatColorKey]?.dot ?? '#FF6B57';
    const senderSlot = playersRef.current.find((p) => p.seat === fromSeat);
    const senderName = senderSlot?.name || `P${fromSeat + 1}`;

    if (latestReaction.kind === 'throw' && isValidThrowableId(latestReaction.item)) {
      const targetId = latestReaction.targetPlayerId ?? 'seat-1';
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
      const vh = typeof window !== 'undefined' ? window.innerHeight : 768;

      const startPt =
        getElementCenter(`[data-reaction-target="${latestReaction.fromPlayerId}"]`) ?? {
          x: vw / 2,
          y: vh - 68,
        };
      const endPt =
        getElementCenter(`[data-reaction-target="${targetId}"]`) ?? {
          x: vw / 2,
          y: 92,
        };

      const flight: ActiveThrowFlight = {
        id: latestReaction.id,
        item: latestReaction.item,
        startX: startPt.x,
        startY: startPt.y,
        endX: endPt.x,
        endY: endPt.y,
        targetPlayerId: targetId,
      };
      setFlights((prev) => [...prev.slice(-6), flight]);
      return;
    }

    if (latestReaction.kind === 'trail' && isValidTrailEmoji(latestReaction.item)) {
      const batch: ActiveTrailBatch = {
        id: latestReaction.id,
        emoji: latestReaction.item,
        senderColor: senderHex,
      };
      setTrails((prev) => [...prev.slice(-5), batch]);
      window.setTimeout(() => {
        setTrails((prev) => prev.filter((item) => item.id !== batch.id));
      }, TRAIL_DURATION_MS);
      return;
    }

    if (latestReaction.kind === 'sfx' && isValidSoundboardId(latestReaction.item)) {
      if (!sfxMutedRef.current) {
        playSoundboardSfx(latestReaction.item);
      }
      const banner: ActiveSfxBanner = {
        id: latestReaction.id,
        item: latestReaction.item,
        senderName,
        senderColor: senderHex,
      };
      setSfxBanners((prev) => [...prev.slice(-2), banner]);
      window.setTimeout(() => {
        setSfxBanners((prev) => prev.filter((b) => b.id !== banner.id));
      }, SFX_CHIP_DURATION_MS);
    }
  }, [latestReaction]);

  const handleTomatoImpact = (flight: TomatoFlightData) => {
    setFlights((prev) => prev.filter((f) => f.id !== flight.id));
    const liveRect = triggerTomatoTargetImpact(flight.targetPlayerId);
    if (!sfxMutedRef.current) {
      playThrowableImpactSfx('tomato');
    }

    const splat: TomatoSplatData = {
      id: `${flight.id}-splat`,
      x: liveRect ? liveRect.left + liveRect.width / 2 : flight.endX,
      y: liveRect ? liveRect.top + liveRect.height / 2 : flight.endY,
      targetWidth: liveRect ? liveRect.width : 116,
      targetHeight: liveRect ? liveRect.height : 44,
      targetPlayerId: flight.targetPlayerId,
    };
    setTomatoSplats((prev) => [...prev.slice(-4), splat]);
    window.setTimeout(() => {
      setTomatoSplats((prev) => prev.filter((s) => s.id !== splat.id));
    }, TOMATO_SPLAT_TOTAL_MS);
  };

  const handleFlightImpact = (flight: ActiveThrowFlight) => {
    setFlights((prev) => prev.filter((f) => f.id !== flight.id));
    triggerTargetPillWiggle(flight.targetPlayerId);
    if (!sfxMutedRef.current) {
      playThrowableImpactSfx(flight.item);
    }

    const impactColor =
      flight.item === 'crown'
        ? '#E8B931'
        : flight.item === 'rose'
          ? '#F43F5E'
          : flight.item === 'pillow'
            ? '#FB7185'
            : '#FF6B57';

    const burst: ActiveImpactBurst = {
      id: `${flight.id}-impact`,
      item: flight.item,
      x: flight.endX,
      y: flight.endY,
      color: impactColor,
    };
    setImpacts((prev) => [...prev.slice(-6), burst]);
    window.setTimeout(() => {
      setImpacts((prev) => prev.filter((b) => b.id !== burst.id));
    }, IMPACT_DURATION_MS);
  };

  return (
    <div
      data-testid="reactions-overlay"
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-50 overflow-hidden"
    >
      {/* 1. Parabolic Avatar Throwables (Tomato gets dedicated 3D arc + streak + leaf sparks) */}
      {flights.map((flight) =>
        flight.item === 'tomato' ? (
          <TomatoFlightOverlay
            key={flight.id}
            flight={flight}
            onImpact={handleTomatoImpact}
          />
        ) : (
          <ParabolicThrowableFlight
            key={flight.id}
            flight={flight}
            onImpact={handleFlightImpact}
          />
        ),
      )}

      {/* 2. Target Pill Impact Bursts */}
      {impacts.map((burst) => (
        <ImpactBurst key={burst.id} burst={burst} />
      ))}

      {/* 2b. Dramatic Juicy 3D Tomato Splats (irregular splatter, 15 physics droplets/pulp/seeds, drips, 800ms comic pop) */}
      {tomatoSplats.map((splat) => (
        <TomatoSplatImpact
          key={splat.id}
          splat={splat}
          popLabel={t.reactionTomatoSplatPop}
        />
      ))}

      {/* 3. Floating Reaction Trails along Side Edge (right-4) */}
      {trails.length > 0 && (
        <div
          data-testid="reaction-trails-lane"
          className="pointer-events-none fixed right-4 bottom-24 w-14 h-64 overflow-visible"
        >
          {trails.map((batch) =>
            TRAIL_PARTICLES.map((p, idx) => (
              <div
                key={`${batch.id}-${idx}`}
                style={{
                  right: `${8 - p.offsetX}px`,
                  animationDelay: `${p.delayMs}ms`,
                  fontSize: `${Math.round(28 * p.scale)}px`,
                }}
                className="absolute bottom-0 flex flex-col items-center reaction-trail-float"
              >
                <span className="leading-none drop-shadow-[0_4px_8px_rgba(31,36,45,0.18)]">
                  {batch.emoji}
                </span>
                {p.isLead && (
                  <span
                    style={{ backgroundColor: batch.senderColor }}
                    className="mt-1 w-2.5 h-2.5 rounded-full border-2 border-white shadow-xs"
                  />
                )}
              </div>
            )),
          )}
        </div>
      )}

      {/* 4. Discrete 1.8s Non-Blocking Soundboard Pill with Exact 1-for-1 Emoji + Sender Name */}
      {sfxBanners.length > 0 && (
        <div className="pointer-events-none fixed right-4 top-20 flex flex-col items-end gap-1.5">
          {sfxBanners.map((b) => (
            <div
              key={b.id}
              data-testid={`reaction-sfx-chip-${b.item}`}
              className="pointer-events-none inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFFDF9]/95 backdrop-blur-md border border-[#EAE4DC] shadow-[0_8px_20px_rgba(31,36,45,0.12)] text-xs font-extrabold text-[#1F242D] reaction-sfx-chip"
            >
              <span
                style={{ backgroundColor: b.senderColor }}
                className="w-2 h-2 rounded-full shrink-0"
              />
              <span className="text-sm leading-none shrink-0">
                {SOUNDBOARD_EMOJI_MAP[b.item]}
              </span>
              <span className="truncate max-w-[110px] text-[#1F242D] font-bold">
                {b.senderName}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
