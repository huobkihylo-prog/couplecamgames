import { useEffect, useId, useState } from 'react';
import { useI18n } from '../i18n/LanguageContext';
import {
  SPLASH_TIMING,
  markSplashScreenSeen,
  shouldDisplaySplashScreen,
} from '../utils/splashScreenLogic';

/**
 * Boutique 3D Unisex Botanical Splash Screen for TitritGames.
 * - Pure CSS + inline SVG (zero external image downloads, zero WebGL overhead).
 * - Displays ONLY TitritGames brand, unisex botanicals (sage eucalyptus/olive leaves,
 *   ivory-gold Amazigh "Titrit" star flowers, terracotta star blooms), subtle 3D
 *   tabletop accents (ivory die, brushed gold die, golden crown, coral/sage/sky pawns),
 *   a pure localized multiplayer badge, and a tactile 1.4s coral-to-gold progress bar.
 * - Never displays any game names.
 * - Plays once per browser session and bypasses instantly on ?room=XXXX invite links.
 */
export function SplashScreen() {
  const uid = useId().replace(/:/g, '');
  const { dir, t } = useI18n();

  const [mounted, setMounted] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return shouldDisplaySplashScreen(window.location.search, window.sessionStorage);
  });
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (!mounted) return;

    markSplashScreenSeen(typeof window !== 'undefined' ? window.sessionStorage : null);

    const fadeTimer = window.setTimeout(() => {
      setExiting(true);
    }, SPLASH_TIMING.fadeStartMs);

    const unmountTimer = window.setTimeout(() => {
      setMounted(false);
    }, SPLASH_TIMING.unmountMs);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(unmountTimer);
    };
  }, [mounted]);

  if (!mounted) return null;

  return (
    <div
      data-testid="titrit-splash-screen"
      data-splash-state={exiting ? 'exiting' : 'active'}
      role="status"
      aria-live="polite"
      aria-label={t.splashLoading}
      dir={dir}
      className={`fixed inset-0 w-full h-[100dvh] z-[100] bg-[#FAF7F2] overflow-hidden overscroll-none select-none flex flex-col items-center justify-between px-6 pt-[max(2rem,env(safe-area-inset-top,0px))] pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] transition-all duration-300 ease-out ${
        exiting ? 'opacity-0 scale-[0.98] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Atmosphere: Soft Diagonal Golden Sunbeams from Top-Left + Warm Cream Halo */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {/* Diagonal warm sunbeam wash */}
        <div
          className="absolute -top-[18%] -left-[16%] w-[120%] h-[85%] origin-top-left -rotate-12 opacity-85"
          style={{
            background:
              'radial-gradient(ellipse 68% 54% at 18% 12%, rgba(232,185,49,0.22) 0%, rgba(255,232,175,0.12) 42%, rgba(250,247,242,0) 76%)',
          }}
        />
        {/* Crisp soft diagonal light shafts */}
        <div
          className="absolute -top-24 left-[4%] w-40 h-[135%] rotate-[26deg] opacity-35"
          style={{
            background:
              'linear-gradient(180deg, rgba(255,244,204,0.75) 0%, rgba(232,185,49,0.14) 55%, rgba(250,247,242,0) 100%)',
          }}
        />
        <div
          className="absolute -top-24 left-[22%] w-24 h-[125%] rotate-[26deg] opacity-28"
          style={{
            background:
              'linear-gradient(180deg, rgba(255,246,216,0.7) 0%, rgba(232,185,49,0.1) 50%, rgba(250,247,242,0) 100%)',
          }}
        />
        {/* Soft center ivory-gold halo behind emblem */}
        <div
          className="absolute left-1/2 top-[44%] -translate-x-1/2 -translate-y-1/2 w-[520px] h-[360px] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(255,255,255,0.92) 0%, rgba(255,245,222,0.52) 48%, rgba(250,247,242,0) 74%)',
          }}
        />

        {/* Ambient Drifting Sage Leaves */}
        <svg
          viewBox="0 0 60 60"
          className="splash-leaf-drift-a absolute top-[11%] left-[9%] w-10 h-10 sm:w-12 sm:h-12 opacity-50"
        >
          <path
            d="M12 46 C14 24, 30 12, 48 10 C45 30, 34 44, 12 46 Z"
            fill="#68B684"
          />
          <path d="M12 46 C24 34, 35 23, 46 12" stroke="#E5F5EB" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        </svg>

        <svg
          viewBox="0 0 60 60"
          className="splash-leaf-drift-b absolute top-[16%] right-[10%] w-9 h-9 sm:w-11 sm:h-11 opacity-45"
        >
          <path
            d="M48 44 C44 24, 29 13, 12 12 C16 30, 27 42, 48 44 Z"
            fill="#7EC497"
          />
          <path d="M47 43 C36 33, 25 23, 14 14" stroke="#E8F7EE" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        </svg>

        <svg
          viewBox="0 0 60 60"
          className="splash-leaf-drift-b absolute bottom-[22%] left-[7%] w-8 h-8 sm:w-10 sm:h-10 opacity-40"
        >
          <path
            d="M14 14 C32 16, 44 28, 46 46 C28 43, 16 32, 14 14 Z"
            fill="#5BA876"
          />
          <path d="M16 16 C26 26, 36 35, 44 44" stroke="#DFF3E6" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        </svg>

        <svg
          viewBox="0 0 60 60"
          className="splash-leaf-drift-a absolute bottom-[24%] right-[8%] w-9 h-9 sm:w-11 sm:h-11 opacity-45"
        >
          <path
            d="M10 38 C16 20, 33 12, 50 14 C44 32, 28 42, 10 38 Z"
            fill="#68B684"
          />
          <path d="M12 37 C24 29, 36 22, 48 15" stroke="#E6F6EC" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        </svg>

        {/* Tiny Golden 4-Point Sparkles */}
        {[
          { top: '14%', left: '26%', size: 'w-4 h-4', delay: '0ms' },
          { top: '22%', right: '22%', size: 'w-3.5 h-3.5', delay: '450ms' },
          { top: '34%', left: '14%', size: 'w-3 h-3', delay: '900ms' },
          { top: '36%', right: '13%', size: 'w-4 h-4', delay: '300ms' },
          { bottom: '30%', left: '20%', size: 'w-3.5 h-3.5', delay: '700ms' },
          { bottom: '28%', right: '19%', size: 'w-3 h-3', delay: '1100ms' },
        ].map((sp, idx) => (
          <svg
            key={idx}
            viewBox="0 0 24 24"
            style={{
              top: sp.top,
              bottom: sp.bottom,
              left: sp.left,
              right: sp.right,
              animationDelay: sp.delay,
            }}
            className={`splash-sparkle absolute ${sp.size}`}
          >
            <path
              d="M12 1.5 L14.4 9.6 L22.5 12 L14.4 14.4 L12 22.5 L9.6 14.4 L1.5 12 L9.6 9.6 Z"
              fill="#E8B931"
            />
            <circle cx="12" cy="12" r="2.2" fill="#FFFDF5" />
          </svg>
        ))}
      </div>

      {/* Top Spacer */}
      <div className="h-4 shrink-0" aria-hidden="true" />

      {/* Center Stage: Sculpted 3D Unisex Botanical Emblem + Multiplayer Badge + Tactile 3D Progress Bar */}
      <div className="relative z-10 w-full max-w-[460px] flex flex-col items-center">
        {/* Floating 3D Botanical Crest & TitritGames Wordmark */}
        <div
          dir="ltr"
          data-testid="splash-emblem"
          className="splash-emblem-float relative w-[min(92vw,440px)] flex items-center justify-center"
        >
          <svg
            viewBox="0 0 460 248"
            className="w-full h-auto overflow-visible drop-shadow-[0_14px_26px_rgba(31,36,45,0.08)]"
            role="img"
            aria-label="TitritGames"
          >
            <defs>
              {/* Sage Eucalyptus & Olive Leaf 3D Gradients */}
              <linearGradient id={`sageLeafLight-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#A9DEC0" />
                <stop offset="52%" stopColor="#68B684" />
                <stop offset="100%" stopColor="#3F825A" />
              </linearGradient>
              <linearGradient id={`sageLeafDeep-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#85C99E" />
                <stop offset="55%" stopColor="#529C6E" />
                <stop offset="100%" stopColor="#2F6A47" />
              </linearGradient>

              {/* Brushed Metallic Gold 3D Gradient */}
              <linearGradient id={`goldBevel-${uid}`} x1="0" y1="0" x2="0.9" y2="1">
                <stop offset="0%" stopColor="#FFF5BE" />
                <stop offset="35%" stopColor="#F0C74B" />
                <stop offset="70%" stopColor="#E8B931" />
                <stop offset="100%" stopColor="#B37C0E" />
              </linearGradient>
              <linearGradient id={`goldDeep-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#D69E1C" />
                <stop offset="100%" stopColor="#8E5E06" />
              </linearGradient>

              {/* Warm Coral 3D Sculpted Wordmark Face Gradient */}
              <linearGradient id={`coralFace-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FF9786" />
                <stop offset="42%" stopColor="#FF6B57" />
                <stop offset="85%" stopColor="#EB533F" />
                <stop offset="100%" stopColor="#D13E2B" />
              </linearGradient>

              {/* Warm Terracotta Star Bloom Gradient */}
              <linearGradient id={`terracottaBloom-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFA292" />
                <stop offset="52%" stopColor="#FF6B57" />
                <stop offset="100%" stopColor="#C94533" />
              </linearGradient>

              {/* Ivory Star Flower & Classic Ivory Die Gradient */}
              <linearGradient id={`ivory3d-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="65%" stopColor="#FAF5EC" />
                <stop offset="100%" stopColor="#EAE0D2" />
              </linearGradient>

              {/* Sky-Blue 3D Pawn Gradient */}
              <linearGradient id={`skyPawn-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#9ED0FA" />
                <stop offset="52%" stopColor="#5BA4E5" />
                <stop offset="100%" stopColor="#3275B6" />
              </linearGradient>

              {/* Diagonal Gold Sheen Clip Path for Wordmark */}
              <linearGradient id={`wordSheenGrad-${uid}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#FFF7D6" stopOpacity="0" />
                <stop offset="50%" stopColor="#FFF8D8" stopOpacity="0.82" />
                <stop offset="100%" stopColor="#E8B931" stopOpacity="0" />
              </linearGradient>

              <clipPath id={`wordmarkClip-${uid}`}>
                <text
                  x="230"
                  y="148"
                  textAnchor="middle"
                  fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
                  fontWeight="900"
                  fontSize="60"
                  letterSpacing="-1.4"
                >
                  TitritGames
                </text>
              </clipPath>
            </defs>

            {/* === 1. UNISEX BOTANICAL WREATH (SAGE EUCALYPTUS & OLIVE BRANCHES) === */}
            <g aria-hidden="true">
              {/* Left Botanical Spray */}
              <path
                d="M174 180 C114 176, 74 152, 68 112 C64 84, 88 58, 134 52"
                fill="none"
                stroke="#4D8F67"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              {/* Left Eucalyptus & Olive Leaves */}
              <g transform="translate(88, 66) rotate(-32)">
                <ellipse cx="0" cy="0" rx="22" ry="11" fill={`url(#sageLeafLight-${uid})`} stroke="#FFFDF9" strokeWidth="1.2" />
                <path d="M-18 0 L17 0" stroke="#E4F5EA" strokeWidth="1.3" strokeLinecap="round" />
              </g>
              <g transform="translate(120, 50) rotate(-14)">
                <ellipse cx="0" cy="0" rx="20" ry="9" fill={`url(#sageLeafDeep-${uid})`} stroke="#FFFDF9" strokeWidth="1.1" />
                <path d="M-16 0 L15 0" stroke="#DDF1E4" strokeWidth="1.2" strokeLinecap="round" />
              </g>
              <g transform="translate(64, 96) rotate(-72)">
                <ellipse cx="0" cy="0" rx="21" ry="10.5" fill={`url(#sageLeafDeep-${uid})`} stroke="#FFFDF9" strokeWidth="1.2" />
                <path d="M-16 0 L16 0" stroke="#DCF0E3" strokeWidth="1.2" strokeLinecap="round" />
              </g>
              <g transform="translate(72, 150) rotate(36)">
                <ellipse cx="0" cy="0" rx="21" ry="10.5" fill={`url(#sageLeafLight-${uid})`} stroke="#FFFDF9" strokeWidth="1.2" />
                <path d="M-16 0 L16 0" stroke="#E4F5EA" strokeWidth="1.2" strokeLinecap="round" />
              </g>
              <g transform="translate(114, 178) rotate(14)">
                <ellipse cx="0" cy="0" rx="23" ry="10" fill={`url(#sageLeafDeep-${uid})`} stroke="#FFFDF9" strokeWidth="1.2" />
                <path d="M-18 0 L18 0" stroke="#DCF0E3" strokeWidth="1.2" strokeLinecap="round" />
              </g>
              <g transform="translate(154, 184) rotate(5)">
                <ellipse cx="0" cy="0" rx="18" ry="8" fill={`url(#sageLeafLight-${uid})`} stroke="#FFFDF9" strokeWidth="1.1" />
              </g>

              {/* Right Botanical Spray (Balanced Mirror) */}
              <path
                d="M286 180 C346 176, 386 152, 392 112 C396 84, 372 58, 326 52"
                fill="none"
                stroke="#4D8F67"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <g transform="translate(372, 66) rotate(32)">
                <ellipse cx="0" cy="0" rx="22" ry="11" fill={`url(#sageLeafLight-${uid})`} stroke="#FFFDF9" strokeWidth="1.2" />
                <path d="M-18 0 L17 0" stroke="#E4F5EA" strokeWidth="1.3" strokeLinecap="round" />
              </g>
              <g transform="translate(340, 50) rotate(14)">
                <ellipse cx="0" cy="0" rx="20" ry="9" fill={`url(#sageLeafDeep-${uid})`} stroke="#FFFDF9" strokeWidth="1.1" />
                <path d="M-16 0 L15 0" stroke="#DDF1E4" strokeWidth="1.2" strokeLinecap="round" />
              </g>
              <g transform="translate(396, 96) rotate(72)">
                <ellipse cx="0" cy="0" rx="21" ry="10.5" fill={`url(#sageLeafDeep-${uid})`} stroke="#FFFDF9" strokeWidth="1.2" />
                <path d="M-16 0 L16 0" stroke="#DCF0E3" strokeWidth="1.2" strokeLinecap="round" />
              </g>
              <g transform="translate(388, 150) rotate(-36)">
                <ellipse cx="0" cy="0" rx="21" ry="10.5" fill={`url(#sageLeafLight-${uid})`} stroke="#FFFDF9" strokeWidth="1.2" />
                <path d="M-16 0 L16 0" stroke="#E4F5EA" strokeWidth="1.2" strokeLinecap="round" />
              </g>
              <g transform="translate(346, 178) rotate(-14)">
                <ellipse cx="0" cy="0" rx="23" ry="10" fill={`url(#sageLeafDeep-${uid})`} stroke="#FFFDF9" strokeWidth="1.2" />
                <path d="M-18 0 L18 0" stroke="#DCF0E3" strokeWidth="1.2" strokeLinecap="round" />
              </g>
              <g transform="translate(306, 184) rotate(-5)">
                <ellipse cx="0" cy="0" rx="18" ry="8" fill={`url(#sageLeafLight-${uid})`} stroke="#FFFDF9" strokeWidth="1.1" />
              </g>
            </g>

            {/* === 2. IVORY & GOLD GEOMETRIC AMAZIGH STAR FLOWERS ("TITRIT") === */}
            <g aria-hidden="true">
              {/* Top-Left Ivory & Gold 8-Point Star Flower */}
              <g transform="translate(106, 68)">
                <path
                  d="M0 -18 L4 -5 L17 -10 L7 0 L17 10 L4 5 L0 18 L-4 5 L-17 10 L-7 0 L-17 -10 L-4 -5 Z"
                  fill={`url(#ivory3d-${uid})`}
                  stroke={`url(#goldBevel-${uid})`}
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <path
                  d="M0 -10 L2.6 -2.6 L10 0 L2.6 2.6 L0 10 L-2.6 2.6 L-10 0 L-2.6 -2.6 Z"
                  fill={`url(#goldBevel-${uid})`}
                />
                <circle cx="0" cy="0" r="3" fill="#FFFDF9" />
              </g>

              {/* Bottom-Right Ivory & Gold 8-Point Star Flower */}
              <g transform="translate(358, 170)">
                <path
                  d="M0 -17 L3.8 -4.8 L16 -9.5 L6.5 0 L16 9.5 L3.8 4.8 L0 17 L-3.8 4.8 L-16 9.5 L-6.5 0 L-16 -9.5 L-3.8 -4.8 Z"
                  fill={`url(#ivory3d-${uid})`}
                  stroke={`url(#goldBevel-${uid})`}
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <path
                  d="M0 -9.5 L2.4 -2.4 L9.5 0 L2.4 2.4 L0 9.5 L-2.4 2.4 L-9.5 0 L-2.4 -2.4 Z"
                  fill={`url(#goldBevel-${uid})`}
                />
                <circle cx="0" cy="0" r="2.8" fill="#FFFDF9" />
              </g>

              {/* Top-Right Warm Terracotta / Coral Star Bloom */}
              <g transform="translate(356, 70)">
                <path
                  d="M0 -15 L3.6 -4.5 L14 -8 L6.2 0 L14 8 L3.6 4.5 L0 15 L-3.6 4.5 L-14 8 L-6.2 0 L-14 -8 L-3.6 -4.5 Z"
                  fill={`url(#terracottaBloom-${uid})`}
                  stroke="#FFFDF9"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
                <circle cx="0" cy="0" r="4.2" fill={`url(#goldBevel-${uid})`} />
                <circle cx="-1" cy="-1" r="1.4" fill="#FFFDF9" />
              </g>

              {/* Bottom-Left Warm Terracotta / Coral Star Bloom */}
              <g transform="translate(102, 170)">
                <path
                  d="M0 -14 L3.4 -4.2 L13 -7.5 L5.8 0 L13 7.5 L3.4 4.2 L0 14 L-3.4 4.2 L-13 7.5 L-5.8 0 L-13 -7.5 L-3.4 -4.2 Z"
                  fill={`url(#terracottaBloom-${uid})`}
                  stroke="#FFFDF9"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
                <circle cx="0" cy="0" r="3.8" fill={`url(#goldBevel-${uid})`} />
                <circle cx="-0.9" cy="-0.9" r="1.3" fill="#FFFDF9" />
              </g>

              {/* Small Golden Amazigh Buds Flanking Crown */}
              <path
                d="M174 52 L176.2 57.8 L182 60 L176.2 62.2 L174 68 L171.8 62.2 L166 60 L171.8 57.8 Z"
                fill={`url(#goldBevel-${uid})`}
              />
              <path
                d="M286 52 L288.2 57.8 L294 60 L288.2 62.2 L286 68 L283.8 62.2 L278 60 L283.8 57.8 Z"
                fill={`url(#goldBevel-${uid})`}
              />
            </g>

            {/* === 3. SUBTLE TABLETOP ACCENTS (CROWN, IVORY DIE, GOLD DIE, 3D PAWNS) === */}
            <g aria-hidden="true">
              {/* Gleaming 3D Golden Crown Centered Above Crest */}
              <g transform="translate(230, 54)">
                {/* Shadow lip */}
                <path
                  d="M-24 14 L-28 -10 L-12 0 L0 -18 L12 0 L28 -10 L24 14 Z"
                  fill="#9E6C0B"
                  transform="translate(0, 3.2)"
                />
                {/* Main 3D Gold Crown */}
                <path
                  d="M-24 14 L-28 -10 L-12 0 L0 -18 L12 0 L28 -10 L24 14 Z"
                  fill={`url(#goldBevel-${uid})`}
                  stroke="#FFF8D6"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                {/* Base Band */}
                <rect
                  x="-24"
                  y="9"
                  width="48"
                  height="7"
                  rx="3.5"
                  fill={`url(#goldDeep-${uid})`}
                  stroke="#FFF5C2"
                  strokeWidth="1.1"
                />
                {/* Crown Tip Pearls */}
                <circle cx="-28" cy="-12" r="3.4" fill="#FFFDF9" stroke="#E8B931" strokeWidth="1.2" />
                <circle cx="0" cy="-20" r="4.2" fill="#FFFDF9" stroke="#E8B931" strokeWidth="1.3" />
                <circle cx="28" cy="-12" r="3.4" fill="#FFFDF9" stroke="#E8B931" strokeWidth="1.2" />
                {/* Center Coral Diamond */}
                <path d="M0 -3 L4 2 L0 7 L-4 2 Z" fill="#FF6B57" stroke="#FFFDF9" strokeWidth="0.9" />
              </g>

              {/* Left Accent: Classic 3D Ivory Die */}
              <g transform="translate(46, 124) rotate(-13)">
                {/* 3D Bottom Extrusion */}
                <rect x="-21" y="-17" width="42" height="42" rx="11" fill="#D4C7B5" />
                {/* Main Ivory Face */}
                <rect
                  x="-21"
                  y="-21"
                  width="42"
                  height="42"
                  rx="11"
                  fill={`url(#ivory3d-${uid})`}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                {/* Gloss Strip */}
                <rect x="-15" y="-17" width="30" height="10" rx="5" fill="#FFFFFF" fillOpacity="0.68" />
                {/* Crisp Pips (3 with Coral Center) */}
                <circle cx="-10" cy="-10" r="3.4" fill="#2A2420" />
                <circle cx="0" cy="0" r="3.8" fill="#FF6B57" />
                <circle cx="10" cy="10" r="3.4" fill="#2A2420" />
              </g>

              {/* Right Accent: Brushed Gold 3D Die */}
              <g transform="translate(414, 124) rotate(13)">
                {/* 3D Bottom Extrusion */}
                <rect x="-21" y="-17" width="42" height="42" rx="11" fill="#9E6C0B" />
                {/* Main Brushed Gold Face */}
                <rect
                  x="-21"
                  y="-21"
                  width="42"
                  height="42"
                  rx="11"
                  fill={`url(#goldBevel-${uid})`}
                  stroke="#FFF7CE"
                  strokeWidth="2"
                />
                {/* Gloss Strip */}
                <rect x="-15" y="-17" width="30" height="10" rx="5" fill="#FFFFFF" fillOpacity="0.45" />
                {/* Crisp 5-Pip Pattern */}
                <circle cx="-10" cy="-10" r="3.2" fill="#3D2804" />
                <circle cx="10" cy="-10" r="3.2" fill="#3D2804" />
                <circle cx="0" cy="0" r="3.4" fill="#3D2804" />
                <circle cx="-10" cy="10" r="3.2" fill="#3D2804" />
                <circle cx="10" cy="10" r="3.2" fill="#3D2804" />
              </g>

              {/* Lower Tabletop Trio: Sleek Coral, Sage-Green, and Sky-Blue 3D Pawns */}
              {/* Coral Pawn */}
              <g transform="translate(178, 200) rotate(-6)">
                <ellipse cx="0" cy="22" rx="13" ry="4.6" fill="#C43D2A" opacity="0.22" />
                <ellipse cx="0" cy="19" rx="11.5" ry="4" fill="#B93625" />
                <path
                  d="M-10.5 18 C-8.5 7, -4.5 1, 0 1 C4.5 1, 8.5 7, 10.5 18 Z"
                  fill={`url(#coralFace-${uid})`}
                  stroke="#FFFDF9"
                  strokeWidth="1.4"
                />
                <circle cx="0" cy="-5" r="7.6" fill={`url(#coralFace-${uid})`} stroke="#FFFDF9" strokeWidth="1.4" />
                <circle cx="-2.4" cy="-7.4" r="2.1" fill="#FFFFFF" fillOpacity="0.6" />
              </g>

              {/* Sage-Green Pawn (Center) */}
              <g transform="translate(230, 205)">
                <ellipse cx="0" cy="24" rx="14" ry="4.8" fill="#326D49" opacity="0.2" />
                <ellipse cx="0" cy="21" rx="12.5" ry="4.2" fill="#34724C" />
                <path
                  d="M-11.5 20 C-9.2 8, -4.8 1.5, 0 1.5 C4.8 1.5, 9.2 8, 11.5 20 Z"
                  fill={`url(#sageLeafLight-${uid})`}
                  stroke="#FFFDF9"
                  strokeWidth="1.5"
                />
                <circle cx="0" cy="-5.5" r="8.2" fill={`url(#sageLeafLight-${uid})`} stroke="#FFFDF9" strokeWidth="1.5" />
                <circle cx="-2.6" cy="-8" r="2.3" fill="#FFFFFF" fillOpacity="0.6" />
              </g>

              {/* Sky-Blue Pawn */}
              <g transform="translate(282, 200) rotate(6)">
                <ellipse cx="0" cy="22" rx="13" ry="4.6" fill="#2A659E" opacity="0.22" />
                <ellipse cx="0" cy="19" rx="11.5" ry="4" fill="#2D6AA6" />
                <path
                  d="M-10.5 18 C-8.5 7, -4.5 1, 0 1 C4.5 1, 8.5 7, 10.5 18 Z"
                  fill={`url(#skyPawn-${uid})`}
                  stroke="#FFFDF9"
                  strokeWidth="1.4"
                />
                <circle cx="0" cy="-5" r="7.6" fill={`url(#skyPawn-${uid})`} stroke="#FFFDF9" strokeWidth="1.4" />
                <circle cx="-2.4" cy="-7.4" r="2.1" fill="#FFFFFF" fillOpacity="0.6" />
              </g>
            </g>

            {/* === 4. SCULPTED 3D "TitritGames" WORDMARK (CORAL FACES + BRUSHED GOLD 3D BEVELS) === */}
            <g>
              {/* Soft Contact Shadow */}
              <text
                x="230"
                y="148"
                textAnchor="middle"
                fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
                fontWeight="900"
                fontSize="60"
                letterSpacing="-1.4"
                fill="rgba(122, 69, 10, 0.22)"
                transform="translate(0, 8.5)"
              >
                TitritGames
              </text>

              {/* Deep Brushed Gold 3D Extrusion Layer */}
              <text
                x="230"
                y="148"
                textAnchor="middle"
                fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
                fontWeight="900"
                fontSize="60"
                letterSpacing="-1.4"
                fill={`url(#goldDeep-${uid})`}
                stroke={`url(#goldDeep-${uid})`}
                strokeWidth="11"
                strokeLinejoin="round"
                transform="translate(0, 5)"
              >
                TitritGames
              </text>

              {/* Gleaming Brushed Gold Outer 3D Bevel */}
              <text
                x="230"
                y="148"
                textAnchor="middle"
                fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
                fontWeight="900"
                fontSize="60"
                letterSpacing="-1.4"
                fill={`url(#goldBevel-${uid})`}
                stroke={`url(#goldBevel-${uid})`}
                strokeWidth="10"
                strokeLinejoin="round"
                transform="translate(0, 1.5)"
              >
                TitritGames
              </text>

              {/* Warm Ivory Specular Inner Bevel */}
              <text
                x="230"
                y="148"
                textAnchor="middle"
                fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
                fontWeight="900"
                fontSize="60"
                letterSpacing="-1.4"
                fill="none"
                stroke="#FFFDF9"
                strokeWidth="3.6"
                strokeLinejoin="round"
              >
                TitritGames
              </text>

              {/* Rounded Warm Coral Glossy Front Faces */}
              <text
                x="230"
                y="148"
                textAnchor="middle"
                fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
                fontWeight="900"
                fontSize="60"
                letterSpacing="-1.4"
                fill={`url(#coralFace-${uid})`}
              >
                TitritGames
              </text>

              {/* Periodic Diagonal Gold Sheen Clipped Strictly Inside the Wordmark */}
              <g clipPath={`url(#wordmarkClip-${uid})`} aria-hidden="true">
                <rect
                  x="30"
                  y="92"
                  width="92"
                  height="72"
                  fill={`url(#wordSheenGrad-${uid})`}
                  className="splash-word-sheen"
                />
              </g>
            </g>
          </svg>
        </div>

        {/* Pure Single-Language Multiplayer Badge (NO Game Names) */}
        <div
          data-testid="splash-players-badge"
          className="mt-2 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/90 border border-[#EAE4DC] shadow-[0_6px_18px_-8px_rgba(31,36,45,0.12)]"
        >
          <svg viewBox="0 0 20 20" className="w-3.5 h-3.5 shrink-0" aria-hidden="true">
            <path
              d="M10 1 L12.3 7.7 L19 10 L12.3 12.3 L10 19 L7.7 12.3 L1 10 L7.7 7.7 Z"
              fill="#E8B931"
            />
          </svg>
          <span className="text-sm sm:text-[15px] font-extrabold tracking-tight text-[#2B313B] whitespace-nowrap">
            {t.splashPlayersBadge}
          </span>
          <svg viewBox="0 0 20 20" className="w-3.5 h-3.5 shrink-0" aria-hidden="true">
            <path
              d="M10 1 L12.3 7.7 L19 10 L12.3 12.3 L10 19 L7.7 12.3 L1 10 L7.7 7.7 Z"
              fill="#68B684"
            />
          </svg>
        </div>

        {/* Tactile 3D Coral-to-Gold Progress Bar Tipped with Rotating Golden Star-Flower */}
        <div className="mt-8 w-full max-w-[276px] sm:max-w-[308px] flex flex-col items-center gap-3">
          <div
            dir="ltr"
            data-testid="splash-progress-track"
            className="relative w-full h-3.5 rounded-full bg-[#EAE4DC] p-[2.5px] shadow-[inset_0_2px_4px_rgba(31,36,45,0.14),0_1px_0_rgba(255,255,255,0.95)]"
          >
            {/* Inner Rounded Clipped Fill */}
            <div className="relative w-full h-full rounded-full overflow-hidden">
              <div
                data-testid="splash-progress-fill"
                className="splash-progress-fill w-full h-full rounded-full"
                style={{
                  background:
                    'linear-gradient(90deg, #FF6B57 0%, #F78A47 52%, #E8B931 100%)',
                  boxShadow: 'inset 0 1.5px 1px rgba(255,255,255,0.45)',
                }}
              />
            </div>

            {/* Sleek Rotating 3D Golden Star-Flower Node Riding the Leading Tip */}
            <div
              aria-hidden="true"
              className="splash-progress-tip pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center drop-shadow-[0_3px_6px_rgba(184,128,15,0.42)]"
            >
              <svg viewBox="0 0 36 36" className="splash-star-spin w-7 h-7 overflow-visible">
                <defs>
                  <linearGradient id={`tipGold-${uid}`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#FFF7C8" />
                    <stop offset="48%" stopColor="#E8B931" />
                    <stop offset="100%" stopColor="#B8800F" />
                  </linearGradient>
                </defs>
                {/* Outer 8-point golden star-flower */}
                <path
                  d="M18 2 L21.4 11.4 L30.8 7.2 L24.6 15.6 L34 18 L24.6 20.4 L30.8 28.8 L21.4 24.6 L18 34 L14.6 24.6 L5.2 28.8 L11.4 20.4 L2 18 L11.4 15.6 L5.2 7.2 L14.6 11.4 Z"
                  fill={`url(#tipGold-${uid})`}
                  stroke="#FFFDF9"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                {/* Inner Ivory Pearl Center */}
                <circle cx="18" cy="18" r="4.6" fill="#FFFDF9" />
                <circle cx="18" cy="18" r="2.3" fill="#FF6B57" />
              </svg>
            </div>
          </div>

          {/* Pure Localized Loading Label */}
          <p
            data-testid="splash-loading-label"
            className="text-xs sm:text-[13px] font-bold tracking-wide text-[#6B7280]"
          >
            {t.splashLoading}
          </p>
        </div>
      </div>

      {/* Minimal Safe-Area Footer */}
      <footer className="relative z-10 shrink-0 text-center">
        <p className="text-[11px] sm:text-xs font-semibold tracking-wide text-[#6B7280]/85">
          © 2026 TitritGames
        </p>
      </footer>
    </div>
  );
}
