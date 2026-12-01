import { useEffect, useMemo, useRef, useState } from 'react';
import { ThrowableSvg } from './ThrowableArtwork';
import {
  TOMATO_FLIGHT_DURATION_MS,
  TOMATO_POP_BANNER_MS,
  TOMATO_SPLAT_HOLD_MS,
  createTomatoBurstParticles,
  createTomatoDripTendrils,
  hashStringSeed,
  sampleTomatoArc,
  stepTomatoParticle,
} from '../utils/tomatoSplatPhysics';

export interface TomatoFlightData {
  id: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  targetPlayerId: string;
}

export interface TomatoSplatData {
  id: string;
  x: number;
  y: number;
  targetWidth: number;
  targetHeight: number;
  targetPlayerId: string;
}

const TRAIL_STREAK_COUNT = 7;
const LEAF_SPARK_CONFIGS = [
  { lagT: 0.045, offsetNormal: -11, driftY: 16, spinRate: 420, isLeaf: true },
  { lagT: 0.085, offsetNormal: 12, driftY: 22, spinRate: -380, isLeaf: true },
  { lagT: 0.125, offsetNormal: -9, driftY: 26, spinRate: 510, isLeaf: false },
  { lagT: 0.16, offsetNormal: 10, driftY: 30, spinRate: -450, isLeaf: true },
  { lagT: 0.195, offsetNormal: -6, driftY: 32, spinRate: 340, isLeaf: false },
];

/**
 * High-arc parabolic spinning 3D tomato with dynamic translucent red-coral motion streak
 * and fluttering tiny green leaf particles / sparks (~680ms ease-in-out).
 * Driven 100% via requestAnimationFrame directly on DOM refs (zero 60Hz React re-renders).
 */
export function TomatoFlightOverlay({
  flight,
  onImpact,
}: {
  flight: TomatoFlightData;
  onImpact: (flight: TomatoFlightData) => void;
}) {
  const tomatoRef = useRef<HTMLDivElement | null>(null);
  const streakRefs = useRef<Array<HTMLDivElement | null>>([]);
  const leafRefs = useRef<Array<HTMLDivElement | null>>([]);
  const onImpactRef = useRef(onImpact);
  onImpactRef.current = onImpact;

  useEffect(() => {
    let rafId = 0;
    const startTime = performance.now();
    const { startX, startY, endX, endY } = flight;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / TOMATO_FLIGHT_DURATION_MS);
      const sample = sampleTomatoArc(startX, startY, endX, endY, t);

      const tomatoEl = tomatoRef.current;
      if (tomatoEl) {
        const sx = sample.scale * sample.squashX;
        const sy = sample.scale * sample.squashY;
        tomatoEl.style.transform = `translate3d(${(sample.x - 28).toFixed(1)}px, ${(sample.y - 28).toFixed(1)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)}) rotate(${sample.rotationDeg.toFixed(1)}deg)`;
        tomatoEl.style.opacity = sample.opacity.toFixed(3);
      }

      // Dynamic translucent red-coral motion streak ribbons tapering behind the flying tomato
      for (let i = 0; i < TRAIL_STREAK_COUNT; i += 1) {
        const streakEl = streakRefs.current[i];
        if (!streakEl) continue;
        const lag = (i + 1) * 0.026;
        const st = t - lag;
        if (st <= 0.01) {
          streakEl.style.opacity = '0';
          continue;
        }
        const prev = sampleTomatoArc(startX, startY, endX, endY, st);
        const fade = (1 - i / TRAIL_STREAK_COUNT) * Math.min(1, t * 4) * 0.62;
        const streakScale = prev.scale * (0.94 - i * 0.09);
        streakEl.style.transform = `translate3d(${(prev.x - 22).toFixed(1)}px, ${(prev.y - 12).toFixed(1)}px, 0) rotate(${prev.tangentDeg.toFixed(1)}deg) scale(${streakScale.toFixed(3)})`;
        streakEl.style.opacity = fade.toFixed(3);
      }

      // Tiny flying green leaf flecks & coral sparks shedding off the spinning tomato
      for (let i = 0; i < LEAF_SPARK_CONFIGS.length; i += 1) {
        const leafEl = leafRefs.current[i];
        if (!leafEl) continue;
        const cfg = LEAF_SPARK_CONFIGS[i];
        const lt = t - cfg.lagT;
        if (lt <= 0.02 || lt >= 0.96) {
          leafEl.style.opacity = '0';
          continue;
        }
        const origin = sampleTomatoArc(startX, startY, endX, endY, lt);
        const age = Math.min(1, (t - lt) / 0.25);
        const perpRad = ((origin.tangentDeg + 90) * Math.PI) / 180;
        const lx = origin.x + Math.cos(perpRad) * cfg.offsetNormal * (0.7 + age * 0.9);
        const ly = origin.y + Math.sin(perpRad) * cfg.offsetNormal * (0.7 + age * 0.9) + cfg.driftY * age * age;
        const rot = t * cfg.spinRate;
        const opacity = Math.sin(Math.min(1, lt * 3.5) * Math.PI * 0.5) * Math.max(0, 1 - age * 0.72);
        leafEl.style.transform = `translate3d(${(lx - 7).toFixed(1)}px, ${(ly - 7).toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg) scale(${(1.05 - age * 0.35).toFixed(2)})`;
        leafEl.style.opacity = opacity.toFixed(3);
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
    <div data-testid="tomato-flight-group" className="pointer-events-none fixed inset-0">
      {/* Translucent red-coral parabolic motion trail ribbons */}
      {Array.from({ length: TRAIL_STREAK_COUNT }).map((_, i) => (
        <div
          key={`streak-${i}`}
          ref={(el) => {
            streakRefs.current[i] = el;
          }}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: 44,
            height: 24,
            opacity: 0,
            willChange: 'transform, opacity',
            background:
              'radial-gradient(ellipse at 70% 50%, rgba(230, 57, 70, 0.78) 0%, rgba(255, 107, 87, 0.42) 55%, rgba(255, 107, 87, 0) 100%)',
            filter: 'blur(2px)',
            borderRadius: '9999px',
          }}
        />
      ))}

      {/* Flying tiny green calyx leaf flecks & red-gold sparks */}
      {LEAF_SPARK_CONFIGS.map((cfg, i) => (
        <div
          key={`leaf-${i}`}
          ref={(el) => {
            leafRefs.current[i] = el;
          }}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: 14,
            height: 14,
            opacity: 0,
            willChange: 'transform, opacity',
          }}
        >
          {cfg.isLeaf ? (
            <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none">
              <path
                d="M2.5 11.5C3.5 5.5 8 2.8 13.5 3.5C12.2 8.8 8.2 12.2 2.5 11.5Z"
                fill="#22C55E"
                stroke="#15803D"
                strokeWidth="1.2"
              />
              <path d="M4 10.5L11.5 4.8" stroke="#86EFAC" strokeWidth="1" strokeLinecap="round" />
            </svg>
          ) : (
            <span className="block w-2 h-2 rounded-full bg-[#FF6B57] shadow-[0_0_6px_rgba(230,57,70,0.8)]" />
          )}
        </div>
      ))}

      {/* Plump 3D-shaded spinning ripe tomato */}
      <div
        ref={tomatoRef}
        data-testid="reaction-flight-tomato"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: 56,
          height: 56,
          willChange: 'transform, opacity',
          transform: `translate3d(${flight.startX - 28}px, ${flight.startY - 28}px, 0) scale(0.84)`,
        }}
        className="flex items-center justify-center drop-shadow-[0_12px_18px_rgba(185,28,28,0.34)]"
      >
        <ThrowableSvg item="tomato" className="w-[52px] h-[52px]" />
      </div>
    </div>
  );
}

/**
 * Dramatic juicy 3D cartoon TOMATO SPLAT rendered directly over the struck player's avatar pill:
 * - Instant irregular glossy red splatter (#E63946 / #D90429) with embedded yellow seeds & pulp
 * - 15 high-speed 360° gravity-driven droplets, pulp bits & tiny yellow seeds
 * - 5 oozing downward juicy drip tendrils sliding down the pill (~1.2s)
 * - Localized 3D comic pop banner (`SPLATCH ! 🍅💦` / `SPLAT ! 🍅💦` / `طاخ ! 🍅💦`) for 800ms
 * - Smooth fade-out after 1.8s (500ms) leaving the pill 100% clean
 */
export function TomatoSplatImpact({
  splat,
  popLabel,
}: {
  splat: TomatoSplatData;
  popLabel: string;
}) {
  const seed = useMemo(() => hashStringSeed(splat.id), [splat.id]);
  const particles = useMemo(() => createTomatoBurstParticles(seed, 15), [seed]);
  const drips = useMemo(() => createTomatoDripTendrils(seed), [seed]);
  const particleRefs = useRef<Array<HTMLDivElement | null>>([]);
  const [showBanner, setShowBanner] = useState(true);
  const [fadingOut, setFadingOut] = useState(false);

  // Physics rAF loop for the 15 bursting 360° droplets, pulp chunks, and yellow seeds
  useEffect(() => {
    let rafId = 0;
    const startTime = performance.now();
    const maxLifeMs = 1050;

    const tick = (now: number) => {
      const elapsedMs = now - startTime;
      const elapsedSec = elapsedMs / 1000;

      for (let i = 0; i < particles.length; i += 1) {
        const el = particleRefs.current[i];
        if (!el) continue;
        const st = stepTomatoParticle(particles[i], elapsedSec);
        el.style.transform = `translate3d(${st.x.toFixed(1)}px, ${st.y.toFixed(1)}px, 0) rotate(${st.rotationDeg.toFixed(1)}deg) scale(${st.scale.toFixed(3)})`;
        el.style.opacity = st.opacity.toFixed(3);
      }

      if (elapsedMs < maxLifeMs) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [particles]);

  // Exact 800ms comic pop banner & 1.8s -> 500ms smooth splatter fade-out timers
  useEffect(() => {
    const bannerTimer = window.setTimeout(() => {
      setShowBanner(false);
    }, TOMATO_POP_BANNER_MS);

    const fadeTimer = window.setTimeout(() => {
      setFadingOut(true);
    }, TOMATO_SPLAT_HOLD_MS);

    return () => {
      window.clearTimeout(bannerTimer);
      window.clearTimeout(fadeTimer);
    };
  }, []);

  // Scale splatter gracefully to hug the target pill nicely without overwhelming neighboring HUD
  const splatWidth = Math.max(96, Math.min(148, Math.round(splat.targetWidth * 0.92)));
  const splatHeight = Math.round(splatWidth * 0.84);

  return (
    <div
      data-testid="reaction-impact-tomato"
      data-tomato-splat-phase={fadingOut ? 'fading' : 'splatted'}
      style={{
        left: splat.x,
        top: splat.y,
      }}
      className="pointer-events-none fixed -translate-x-1/2 -translate-y-1/2"
    >
      {/* Wrapper that holds the irregular splat & oozing drips, then fades cleanly after 1.8s */}
      <div
        className={`relative flex items-center justify-center ${
          fadingOut ? 'tomato-splat-fadeout' : ''
        }`}
      >
        {/* 1. Oozing Downward Juicy Liquid Drip Tendrils (~1.2s) */}
        <div
          aria-hidden="true"
          data-testid="tomato-splat-drips"
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 z-10"
        >
          {drips.map((drip) => (
            <div
              key={drip.id}
              style={{
                left: `${drip.offsetX}px`,
                top: `${drip.startY}px`,
                width: `${drip.width}px`,
                height: `${drip.length}px`,
                animationDelay: `${drip.delayMs}ms`,
                animationDuration: `${drip.durationMs}ms`,
              }}
              className="absolute origin-top tomato-drip-tendril"
            >
              {/* Glossy oozing liquid stem + bulbous wet droplet tip */}
              <div
                style={{
                  background: `linear-gradient(180deg, ${drip.color} 0%, #D90429 72%, #B50722 100%)`,
                }}
                className="relative w-full h-full rounded-b-full shadow-[0_3px_6px_rgba(185,28,28,0.28)]"
              >
                <span className="absolute left-[22%] top-1 bottom-2 w-[26%] rounded-full bg-[#FF99AC]/55" />
                <span
                  style={{
                    width: `${Math.round(drip.width * 1.28)}px`,
                    height: `${Math.round(drip.width * 1.28)}px`,
                    background: 'radial-gradient(circle at 35% 32%, #FF6B7A 0%, #E63946 48%, #B50722 100%)',
                  }}
                  className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full"
                />
              </div>
            </div>
          ))}
        </div>

        {/* 2. Instant Irregular Juicy Red Splatter Shape (#E63946 / #D90429) with Pulp & Yellow Seeds */}
        <div
          style={{ width: splatWidth, height: splatHeight }}
          className="relative tomato-splat-pop-ooze drop-shadow-[0_8px_16px_rgba(185,28,28,0.34)]"
        >
          <svg viewBox="0 0 140 118" className="w-full h-full overflow-visible" fill="none">
            <defs>
              <radialGradient id={`splatGrad-${seed}`} cx="44%" cy="38%" r="62%">
                <stop offset="0%" stopColor="#FF5964" />
                <stop offset="42%" stopColor="#E63946" />
                <stop offset="82%" stopColor="#D90429" />
                <stop offset="100%" stopColor="#A80520" />
              </radialGradient>
            </defs>

            {/* Satellite splatter blobs around the impact rim */}
            <circle cx="15" cy="36" r="5.5" fill="#E63946" />
            <circle cx="124" cy="32" r="4.8" fill="#D90429" />
            <ellipse cx="118" cy="86" rx="6.2" ry="4.5" transform="rotate(24 118 86)" fill="#E63946" />
            <ellipse cx="22" cy="84" rx="5.2" ry="3.8" transform="rotate(-18 22 84)" fill="#D90429" />
            <circle cx="72" cy="11" r="4.2" fill="#E63946" />

            {/* Dramatic irregular juicy cartoon splat silhouette */}
            <path
              d="M70 18C77 18 82 26 89 24C97 21 106 16 111 22C116 28 106 37 110 44C114 51 128 50 128 59C128 68 113 67 109 74C105 81 114 91 106 96C98 101 89 89 81 92C74 95 75 107 66 107C57 107 58 94 50 91C42 88 33 99 26 92C19 85 31 76 28 68C25 60 11 61 12 52C13 43 27 45 31 38C35 31 27 21 35 17C43 13 51 25 58 24C63 23 65 18 70 18Z"
              fill={`url(#splatGrad-${seed})`}
              stroke="#9D021E"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />

            {/* Deeper chunky red pulp core */}
            <path
              d="M52 44C60 36 80 37 88 46C96 55 93 72 82 78C71 84 54 81 47 71C41 62 44 51 52 44Z"
              fill="#C81D25"
              opacity="0.58"
            />

            {/* Wet glossy juice specular highlights */}
            <path
              d="M44 43C48 35 58 32 67 33"
              stroke="#FFB3C1"
              strokeWidth="4.2"
              strokeLinecap="round"
              opacity="0.82"
            />
            <ellipse
              cx="88"
              cy="47"
              rx="6.5"
              ry="3"
              transform="rotate(26 88 47)"
              fill="#FFD6DE"
              opacity="0.65"
            />
            <circle cx="38" cy="56" r="2.6" fill="#FFE5EC" opacity="0.72" />

            {/* Embedded tiny yellow tomato seeds stuck in the juicy splat */}
            <ellipse cx="56" cy="54" rx="3.4" ry="2" transform="rotate(-28 56 54)" fill="#FDE047" stroke="#CA8A04" strokeWidth="0.9" />
            <ellipse cx="79" cy="64" rx="3.3" ry="1.9" transform="rotate(34 79 64)" fill="#FEF08A" stroke="#CA8A04" strokeWidth="0.9" />
            <ellipse cx="64" cy="73" rx="3.1" ry="1.8" transform="rotate(14 64 73)" fill="#FDE047" stroke="#CA8A04" strokeWidth="0.9" />
            <ellipse cx="86" cy="50" rx="2.9" ry="1.7" transform="rotate(-42 86 50)" fill="#FACC15" stroke="#CA8A04" strokeWidth="0.85" />
            <ellipse cx="48" cy="67" rx="2.8" ry="1.7" transform="rotate(48 48 67)" fill="#FEF08A" stroke="#CA8A04" strokeWidth="0.85" />

            {/* Crushed tiny green calyx leaf remnant */}
            <path
              d="M71 42L66 36L73 39L78 34L75 41L81 44L73 43L69 47L71 42Z"
              fill="#22C55E"
              stroke="#14532D"
              strokeWidth="1.1"
              strokeLinejoin="round"
              opacity="0.92"
            />
          </svg>
        </div>

        {/* 3. 15 High-Speed 360° Bursting Droplets, Pulp Chunks & Yellow Seeds (rAF Physics) */}
        <div className="pointer-events-none absolute left-1/2 top-1/2">
          {particles.map((p, idx) => (
            <div
              key={p.id}
              data-testid={`tomato-burst-particle-${p.kind}`}
              ref={(el) => {
                particleRefs.current[idx] = el;
              }}
              style={{
                position: 'absolute',
                left: -p.size / 2,
                top: -p.size / 2,
                width: p.size,
                height: p.kind === 'seed' ? p.size * 0.65 : p.size,
                willChange: 'transform, opacity',
              }}
            >
              {p.kind === 'seed' ? (
                <span
                  style={{
                    backgroundColor: p.color,
                    borderColor: p.accentColor,
                  }}
                  className="block w-full h-full rounded-full border shadow-[0_1px_2px_rgba(120,53,15,0.35)]"
                />
              ) : p.kind === 'pulp' ? (
                <span
                  style={{
                    background: `radial-gradient(circle at 35% 30%, ${p.accentColor} 0%, ${p.color} 68%, #9D021E 100%)`,
                    borderRadius: '44% 56% 62% 38% / 52% 42% 58% 48%',
                  }}
                  className="block w-full h-full shadow-[0_2px_4px_rgba(157,2,30,0.35)]"
                />
              ) : (
                <span
                  style={{
                    background: `radial-gradient(circle at 32% 30%, #FF8FA3 0%, ${p.color} 55%, #A80520 100%)`,
                    borderRadius: '50% 50% 50% 50% / 62% 62% 38% 38%',
                  }}
                  className="block w-full h-full shadow-[0_2px_4px_rgba(185,28,28,0.3)]"
                />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* 4. Stylized Comic 3D Pop Text Banner (`SPLATCH ! 🍅💦` / `SPLAT ! 🍅💦` / `طاخ ! 🍅💦`) for 800ms */}
      {showBanner && (
        <div
          data-testid="tomato-splat-comic-banner"
          style={{
            top: splat.y < 105 ? '-6px' : '-28px',
          }}
          className="pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap tomato-comic-pop-banner z-20"
        >
          <span
            style={{
              textShadow: '0 2px 0 #8F091A, 0 4px 10px rgba(143, 9, 26, 0.35)',
            }}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-gradient-to-b from-[#FF5964] via-[#E63946] to-[#C81D25] border-2 border-[#FFFDF9] border-b-[3px] border-b-[#9D021E] text-white text-xs sm:text-[13px] font-black tracking-wide shadow-[0_10px_22px_rgba(217,4,41,0.38)]"
          >
            {popLabel}
          </span>
        </div>
      )}
    </div>
  );
}
