import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Crown, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { ROOM_SEAT_HEX, type Language } from '../../types/duoplay';
import type { Hez2PlayerInfo, Hez2Suit } from '../../game/hez2Types';
import {
  getLocalizedHez2CartaSuitLabel,
  getLocalizedHez2PlaceBadge,
  type TranslationDictionary,
} from '../../i18n/i18n';
import { CartaCard } from './CartaCard';
import { AdsterraIframeBanner } from '../AdBanner';
import {
  buildAnteCoinFlights,
  buildVictorySparkles,
  buildWinnerCoinShower,
  type Hez2PotSummary,
  type Hez2SeatAnchor,
} from './hez2CoinFx';

const WISH_SUIT_ORDER: readonly Hez2Suit[] = ['dheb', 'zrawet', 'sif', 'kbas'];

/** Sculpted 3D 24K brushed-gold coin SVG used across Hez 2 pot, ante flights, and win showers */
export function Hez2GoldCoinIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      className={`shrink-0 drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)] ${className}`}
      fill="none"
    >
      <defs>
        <radialGradient id="hez2CoinRim" cx="35%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#FFF5C0" />
          <stop offset="42%" stopColor="#F0C14B" />
          <stop offset="82%" stopColor="#B87A14" />
          <stop offset="100%" stopColor="#7C4E08" />
        </radialGradient>
        <radialGradient id="hez2CoinFace" cx="32%" cy="26%" r="74%">
          <stop offset="0%" stopColor="#FFF8D2" />
          <stop offset="52%" stopColor="#E5B53B" />
          <stop offset="100%" stopColor="#A66D12" />
        </radialGradient>
      </defs>
      <circle cx="16" cy="16" r="15" fill="url(#hez2CoinRim)" stroke="#FFF2B3" strokeWidth="1" />
      <circle
        cx="16"
        cy="16"
        r="11.5"
        fill="url(#hez2CoinFace)"
        stroke="#8F5C0A"
        strokeWidth="1.2"
        strokeDasharray="2.4 1.6"
      />
      <path
        d="M16 9.5 L17.9 13.7 L22.4 14.2 L19 17.3 L19.9 21.8 L16 19.5 L12.1 21.8 L13 17.3 L9.6 14.2 L14.1 13.7 Z"
        fill="#FFF9DC"
        stroke="#9A640E"
        strokeWidth="0.7"
      />
    </svg>
  );
}

/** Smooth 60fps requestAnimationFrame rolling number counter */
export function Hez2RollingCounter({
  from,
  to,
  durationMs = 850,
  className = '',
}: {
  from: number;
  to: number;
  durationMs?: number;
  className?: string;
}) {
  const [display, setDisplay] = useState<number>(from);

  useEffect(() => {
    if (from === to) {
      setDisplay(to);
      return;
    }
    let rafId = 0;
    const start = performance.now();
    const diff = to - from;
    const step = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / durationMs);
      // Cubic ease-out for crisp tactile landing
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + diff * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        setDisplay(to);
      }
    };
    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [from, to, durationMs]);

  return <span className={`tabular-nums ${className}`}>{display.toLocaleString()}</span>;
}

/**
 * Full-Card Moroccan Carta Wish Picker (triggered when playing Card 11).
 * Renders all 4 FULL cropped `#F4F1EA` Ace cards (Dheb, Hrawa, Syoufa, Koubass)
 * inside a luxury Riad Royal glass overlay with tactile spring hover/tap lift.
 */
export function Hez2FullCardWishPicker({
  open,
  lang,
  t,
  onSelectSuit,
}: {
  open: boolean;
  lang: Language;
  t: TranslationDictionary;
  onSelectSuit: (suit: Hez2Suit) => void;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          data-testid="hez2-suit-picker"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[70] flex items-center justify-center p-3 bg-[#041111]/72 backdrop-blur-sm"
        >
          <motion.div
            dir={t.dir}
            initial={{ scale: 0.9, y: 14, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.93, y: 8, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className="w-[calc(100%-8px)] max-w-[420px] sm:max-w-[500px] rounded-[28px] bg-[#0B2423]/95 backdrop-blur-xl border border-[#E5B53B]/60 shadow-[0_28px_72px_rgba(2,12,12,0.75),inset_0_1px_0_rgba(255,235,170,0.22)] p-4 sm:p-5 space-y-4 text-center"
          >
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#E5B53B]/18 border border-[#E5B53B]/50 text-[11px] font-extrabold tracking-tight text-[#F6D576]">
                <Sparkles className="w-3 h-3 shrink-0" />
                <span>11 · {t.hez2WishBadge}</span>
              </span>
              <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-[#FAF7F2]">
                {t.hez2ChooseSuitHeader}
              </h2>
              <p className="text-xs font-medium text-[#C8DFDC]/85">{t.hez2ChooseSuitSubtitle}</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
              {WISH_SUIT_ORDER.map((suit) => {
                const label = getLocalizedHez2CartaSuitLabel(suit, lang);
                return (
                  <button
                    key={suit}
                    type="button"
                    data-testid={`hez2-pick-suit-${suit}`}
                    onClick={() => onSelectSuit(suit)}
                    className="group relative rounded-2xl bg-[#103331]/85 hover:bg-[#15413E] border border-[#E5B53B]/35 hover:border-[#F6D576] p-2.5 flex flex-col items-center justify-between gap-2 shadow-[0_10px_24px_rgba(2,10,10,0.4)] hover:shadow-[0_14px_28px_rgba(229,181,59,0.28)] hover:-translate-y-1.5 active:scale-95 transition-all duration-150 cursor-pointer touch-manipulation focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F6D576]"
                  >
                    <div className="relative rounded-[9px] ring-1 ring-transparent group-hover:ring-[#F6D576]/75 transition-all">
                      <CartaCard
                        card={{ id: `${suit}-1`, suit, rank: 1 }}
                        showPowerBadge={false}
                        className="w-[74px] sm:w-[78px]"
                      />
                    </div>
                    <span className="text-[11px] font-bold tracking-tight text-[#FAF7F2] group-hover:text-[#FFE494] leading-tight whitespace-nowrap">
                      {label}
                    </span>
                  </button>
                );
              })}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * Miniature Moroccan Carta Ace Badge anchored cleanly beside the Discard Pile
 * showing the active / wished suit with golden pulse halo on suit change.
 */
export function Hez2WishedSuitMiniBadge({
  activeSuit,
  suitPulseKey,
  lang,
  t,
}: {
  activeSuit: Hez2Suit;
  suitPulseKey: number;
  lang: Language;
  t: TranslationDictionary;
}) {
  const label = getLocalizedHez2CartaSuitLabel(activeSuit, lang);

  return (
    <motion.div
      key={`${activeSuit}-${suitPulseKey}`}
      data-testid="hez2-active-suit-pill"
      data-active-suit={activeSuit}
      dir={t.dir}
      initial={{ scale: 0.9, opacity: 0.85 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 440, damping: 24 }}
      className="relative inline-flex items-center gap-2 px-2 sm:px-2.5 py-1.5 rounded-2xl bg-[#0B2221]/88 backdrop-blur-md border border-[#E5B53B]/55 shadow-[0_10px_24px_rgba(2,12,12,0.5),inset_0_1px_0_rgba(255,235,170,0.18)]"
    >
      {suitPulseKey > 0 && (
        <span
          key={`halo-${suitPulseKey}`}
          aria-hidden="true"
          className="hez2-wish-halo pointer-events-none absolute -inset-1 rounded-[18px] border-2 border-[#F6D576]"
        />
      )}

      <div className="shrink-0">
        <CartaCard
          card={{ id: `${activeSuit}-1`, suit: activeSuit, rank: 1 }}
          showPowerBadge={false}
          className="w-[30px] sm:w-[36px]"
        />
      </div>

      <div className="flex flex-col items-start min-w-0 leading-tight">
        <span className="text-[9px] font-bold uppercase tracking-wider text-[#E5B53B]/85 whitespace-nowrap">
          {t.hez2WishedSuitLabel}
        </span>
        <span className="text-[11px] sm:text-xs font-extrabold tracking-tight text-[#FAF7F2] whitespace-nowrap">
          {label}
        </span>
      </div>
    </motion.div>
  );
}

/**
 * Sculpted 24K Gold Table Pot Badge anchored near the center felt whenever a stake is active.
 */
export function Hez2TablePotBadge({
  potSummary,
  potPopKey,
  rollingFromZero,
  t,
}: {
  potSummary: Hez2PotSummary;
  potPopKey: number;
  rollingFromZero: boolean;
  t: TranslationDictionary;
}) {
  if (!potSummary.isStaked || potSummary.potTotal <= 0) return null;

  return (
    <div
      key={`pot-badge-${potPopKey}`}
      data-testid="hez2-table-pot-badge"
      dir={t.dir}
      className={`relative inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-1 rounded-full bg-gradient-to-b from-[#2A2311]/95 via-[#1C170B]/95 to-[#120F07]/95 border border-[#E5B53B]/80 shadow-[0_8px_22px_rgba(0,0,0,0.52),0_0_18px_rgba(229,181,59,0.24),inset_0_1px_0_rgba(255,240,180,0.35)] ${
        potPopKey > 0 ? 'hez2-pot-pop' : ''
      }`}
    >
      {potPopKey > 0 && (
        <span
          aria-hidden="true"
          className="hez2-pot-shimmer-ring pointer-events-none absolute -inset-1 rounded-full border-2 border-[#F6D576]"
        />
      )}
      <Hez2GoldCoinIcon className="w-4 h-4 sm:w-5 sm:h-5" />
      <span className="text-[10.5px] sm:text-xs font-bold text-[#E9D7A5] whitespace-nowrap">
        {t.hez2TablePotLabel}:
      </span>
      <span
        data-testid="hez2-table-pot-amount"
        className="text-xs sm:text-sm font-black tracking-tight text-[#FFE38E] tabular-nums whitespace-nowrap"
      >
        {rollingFromZero ? (
          <Hez2RollingCounter from={0} to={potSummary.potTotal} durationMs={580} />
        ) : (
          potSummary.potTotal.toLocaleString()
        )}
      </span>
    </div>
  );
}

/**
 * GPU-composited Match-Start Stake Ante-In Overlay:
 * Launches 3 gleaming 3D gold coins per seated player along curved arcs into the center Table Pot.
 */
export function Hez2AnteCoinFlightOverlay({
  active,
  seats,
  potTotal,
  t,
}: {
  active: boolean;
  seats: ReadonlyArray<{ playerId: string; anchor: Hez2SeatAnchor }>;
  potTotal: number;
  t: TranslationDictionary;
}) {
  const flights = useMemo(() => (active ? buildAnteCoinFlights(seats) : []), [active, seats]);
  if (!active || flights.length === 0) return null;

  return (
    <div
      data-testid="hez2-ante-flight-overlay"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center overflow-hidden"
    >
      <div className="relative w-0 h-0 flex items-center justify-center">
        {flights.map((f) => {
          const vars = {
            '--ante-sx': `${f.startX}px`,
            '--ante-sy': `${f.startY}px`,
            '--ante-mx': `${f.midX}px`,
            '--ante-my': `${f.midY}px`,
            '--ante-rot': `${f.rotationDeg}deg`,
            animationDelay: `${f.delayMs}ms`,
          } as CSSProperties;

          return (
            <div
              key={f.id}
              style={vars}
              className="hez2-ante-coin absolute -left-3 -top-3"
            >
              <Hez2GoldCoinIcon className="w-6 h-6" />
            </div>
          );
        })}

        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.9 }}
          animate={{ opacity: 1, y: -38, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          dir={t.dir}
          className="px-3 py-1 rounded-full bg-[#0B2221]/92 border border-[#E5B53B]/70 text-[11px] font-extrabold text-[#FFE38E] shadow-[0_8px_22px_rgba(0,0,0,0.45)] whitespace-nowrap"
        >
          {t.hez2StakeLocked} · {potTotal.toLocaleString()}
        </motion.div>
      </div>
    </div>
  );
}

/**
 * GPU-composited Winner Coin Shower Overlay:
 * Fires 20 spinning 3D gold coins arcing out of the center Table Pot toward the winner seat
 * plus a glowing brushed-gold `+<earned>` floating badge.
 */
export function Hez2WinnerCoinShowerOverlay({
  active,
  winnerAnchor,
  earnedAmount,
}: {
  active: boolean;
  winnerAnchor: Hez2SeatAnchor;
  earnedAmount: number;
}) {
  const coins = useMemo(
    () => (active ? buildWinnerCoinShower(winnerAnchor, 20) : []),
    [active, winnerAnchor],
  );
  if (!active || coins.length === 0) return null;

  return (
    <div
      data-testid="hez2-win-coin-shower"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center overflow-hidden"
    >
      <div className="relative w-0 h-0 flex items-center justify-center">
        {coins.map((c) => {
          const vars = {
            '--win-mx': `${c.midX}px`,
            '--win-my': `${c.midY}px`,
            '--win-ex': `${c.endX}px`,
            '--win-ey': `${c.endY}px`,
            '--win-spin': `${c.spinDeg}deg`,
            '--win-scale': String(c.scale),
            animationDelay: `${c.delayMs}ms`,
          } as CSSProperties;

          return (
            <div key={c.id} style={vars} className="hez2-win-coin absolute -left-3 -top-3">
              <Hez2GoldCoinIcon className="w-6 h-6" />
            </div>
          );
        })}

        {earnedAmount > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.78 }}
            animate={{ opacity: 1, y: -44, scale: 1.08 }}
            transition={{ type: 'spring', stiffness: 360, damping: 22 }}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-gradient-to-b from-[#FCE181] via-[#E5B53B] to-[#B77B14] border-2 border-[#FFF8D2] text-[#1A1305] text-base sm:text-lg font-black tabular-nums shadow-[0_12px_32px_rgba(229,181,59,0.55)] whitespace-nowrap"
          >
            <Hez2GoldCoinIcon className="w-5 h-5" />
            <span>+{earnedAmount.toLocaleString()}</span>
          </motion.div>
        )}
      </div>
    </div>
  );
}

/**
 * Luxury Riad Royal Podium & Coin Payout Victory Modal (Round Over).
 * Keeps the single post-game 300x250 Adsterra banner strictly inside this modal.
 */
export function Hez2PodiumVictoryModal({
  open,
  players,
  finishedOrder,
  localPlayerId,
  potSummary,
  walletCoins,
  balanceBeforeWin,
  isHostOrAi,
  lang,
  t,
  onRematch,
  onReturnToRoomMenu,
  onRequestLeaveRoom,
}: {
  open: boolean;
  players: readonly Hez2PlayerInfo[];
  finishedOrder: readonly string[];
  localPlayerId: string;
  potSummary: Hez2PotSummary;
  walletCoins: number;
  balanceBeforeWin: number | null;
  isHostOrAi: boolean;
  lang: Language;
  t: TranslationDictionary;
  onRematch: () => void;
  onReturnToRoomMenu: () => void;
  onRequestLeaveRoom: () => void;
}) {
  const sparkles = useMemo(() => buildVictorySparkles(16), []);
  const localEarned = potSummary.payoutsByPlayerId[localPlayerId] ?? 0;
  const localWonFirst = finishedOrder[0] === localPlayerId;
  const counterStart =
    localEarned > 0
      ? balanceBeforeWin !== null
        ? balanceBeforeWin
        : Math.max(0, walletCoins - localEarned)
      : walletCoins;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          data-testid="hez2-podium-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-[72] flex items-center justify-center p-3 sm:p-4 bg-[#031010]/74 backdrop-blur-sm"
        >
          <motion.div
            dir={t.dir}
            initial={{ scale: 0.9, y: 18, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.94, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 26 }}
            className="relative w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-[28px] bg-gradient-to-b from-[#0E2E2C] via-[#0B2322] to-[#071818] border border-[#E5B53B]/60 shadow-[0_30px_76px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(255,235,170,0.22)] p-5 sm:p-6 space-y-4 text-center text-[#FAF7F2]"
          >
            {/* Luxury emerald & gold sparkles (shown on both Staked and Free wins) */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[28px]">
              {sparkles.map((sp) => (
                <span
                  key={sp.id}
                  style={{
                    left: `${sp.xPct}%`,
                    top: `${sp.yPct}%`,
                    width: sp.sizePx,
                    height: sp.sizePx,
                    animationDelay: `${sp.delayMs}ms`,
                  }}
                  className={`hez2-win-sparkle absolute rotate-45 rounded-[2px] ${
                    sp.color === 'gold'
                      ? 'bg-[#F6D576] shadow-[0_0_8px_rgba(246,213,118,0.85)]'
                      : sp.color === 'emerald'
                        ? 'bg-[#34D399] shadow-[0_0_8px_rgba(52,211,153,0.75)]'
                        : 'bg-[#FAF7F2]/85'
                  }`}
                />
              ))}
            </div>

            {/* Header Crest */}
            <div className="relative z-10 space-y-1.5">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-b from-[#FCE181] via-[#E5B53B] to-[#B77B14] border-2 border-[#FFF8D2] flex items-center justify-center shadow-[0_10px_28px_rgba(229,181,59,0.42)]">
                {localWonFirst ? (
                  <Crown className="w-7 h-7 text-[#1B1304]" />
                ) : (
                  <Trophy className="w-7 h-7 text-[#1B1304]" />
                )}
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#FAF7F2]">
                {t.hez2RoundOverTitle}
              </h2>
              <p className="text-xs sm:text-sm text-[#C4DBD8]/85">{t.hez2RoundOverSubtitle}</p>
            </div>

            {/* Glowing Brushed-Gold Coin Reward & Rolling Balance Count-Up (when staked & won) */}
            {potSummary.isStaked && localEarned > 0 && (
              <div
                data-testid="hez2-win-coins-banner"
                className="relative z-10 rounded-2xl bg-gradient-to-r from-[#2D220A]/90 via-[#3B2C0D]/90 to-[#2D220A]/90 border border-[#F6D576]/70 px-4 py-3 flex items-center justify-between gap-3 shadow-[0_10px_28px_rgba(229,181,59,0.22)]"
              >
                <div className="flex items-center gap-2.5 text-start">
                  <Hez2GoldCoinIcon className="w-8 h-8" />
                  <div className="leading-tight">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#F6D576]/90">
                      {t.hez2CoinsWon}
                    </div>
                    <div className="text-lg sm:text-xl font-black tracking-tight text-[#FFE38E] tabular-nums">
                      +{localEarned.toLocaleString()}
                    </div>
                  </div>
                </div>
                <div className="text-end leading-tight">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#C4DBD8]/80">
                    {t.casinoWalletLabel}
                  </div>
                  <div
                    data-testid="hez2-victory-wallet-counter"
                    className="text-sm sm:text-base font-extrabold text-[#FAF7F2] tabular-nums"
                  >
                    <Hez2RollingCounter from={counterStart} to={walletCoins} durationMs={850} />
                  </div>
                </div>
              </div>
            )}

            {/* Ranked Podium List (1st, 2nd, 3rd, 4th) */}
            <div className="relative z-10 space-y-2 text-start">
              {finishedOrder.map((pid, idx) => {
                const player = players.find((p) => p.id === pid);
                if (!player) return null;
                const hex = ROOM_SEAT_HEX[player.color];
                const isFirst = idx === 0;
                const payout = potSummary.payoutsByPlayerId[pid] ?? 0;

                return (
                  <div
                    key={pid}
                    data-testid={`hez2-podium-rank-${idx + 1}`}
                    className={`rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-2 ${
                      isFirst
                        ? 'bg-[#E5B53B]/18 border-[#F6D576]/70 shadow-[0_6px_18px_rgba(229,181,59,0.16)]'
                        : 'bg-[#081C1B]/80 border-[#E5B53B]/25'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-sm sm:text-base font-black whitespace-nowrap text-[#FFE38E]">
                        {getLocalizedHez2PlaceBadge(idx + 1, lang)}
                      </span>
                      <span
                        style={{ backgroundColor: hex.dot }}
                        className="w-7 h-7 rounded-full text-white text-[11px] font-black flex items-center justify-center shrink-0 ring-1 ring-white/30"
                      >
                        {player.name.trim().slice(0, 2).toUpperCase()}
                      </span>
                      <span className="text-sm font-extrabold text-[#FAF7F2] truncate">
                        {player.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {payout > 0 && (
                        <span
                          data-testid={`hez2-podium-payout-${idx + 1}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-b from-[#FCE181] to-[#D9A226] text-[#1C1405] text-[11px] font-black tabular-nums shadow-xs"
                        >
                          <Hez2GoldCoinIcon className="w-3.5 h-3.5" />
                          <span>+{payout.toLocaleString()}</span>
                        </span>
                      )}
                      {player.id === localPlayerId && (
                        <span className="px-2 py-0.5 rounded-full bg-[#FF6B57]/25 border border-[#FF6B57]/60 text-[10px] font-extrabold text-[#FFD4CE]">
                          {t.youTag}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Rematch & Back to Lobby CTAs */}
            <div className="relative z-10 flex flex-col sm:flex-row gap-2 pt-1">
              {isHostOrAi ? (
                <button
                  type="button"
                  data-testid="hez2-rematch-btn"
                  onClick={onRematch}
                  className="flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 rounded-2xl riad-btn-coral font-extrabold text-sm cursor-pointer touch-manipulation"
                >
                  <RotateCcw className="w-4 h-4 shrink-0" />
                  <span>{t.hez2RematchBtn}</span>
                </button>
              ) : (
                <div className="flex-1 min-h-[46px] px-3 rounded-2xl bg-[#103331] border border-[#E5B53B]/35 text-[#E8DFC5] flex items-center justify-center text-xs font-extrabold">
                  {t.roomMenuGuestWaitingBadge}
                </div>
              )}

              <button
                type="button"
                data-testid="hez2-podium-lobby-btn"
                onClick={isHostOrAi ? onReturnToRoomMenu : onRequestLeaveRoom}
                className="min-h-[46px] px-4 rounded-2xl bg-[#113533] hover:bg-[#174644] border border-[#E5B53B]/45 text-sm font-extrabold text-[#FAF7F2] transition-colors cursor-pointer touch-manipulation"
              >
                {t.backToRoomMenu}
              </button>
            </div>

            {/* Single Post-Game 300x250 Adsterra Banner (strictly zero ads during active gameplay) */}
            <div className="relative z-10 pt-1 flex justify-center">
              <AdsterraIframeBanner variant="300x250" testId="hez2-victory-ad" />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
