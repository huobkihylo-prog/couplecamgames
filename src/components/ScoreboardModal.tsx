import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, Crown, RotateCcw, Trophy, X } from 'lucide-react';
import {
  buildLeaderboardRows,
  getTopThreePodium,
  SCOREBOARD_GAMES,
  type LeaderboardRow,
  type ScoreboardGameKey,
  type ScoreboardRosterPlayer,
  type ScoreboardStore,
  type ScoreboardTab,
} from '../game/scoreboard';
import { useI18n } from '../i18n/LanguageContext';
import { ROOM_SEAT_COLOR_ORDER, ROOM_SEAT_HEX } from '../types/duoplay';
import { soundFx } from '../utils/soundFx';
import { formatHeistClock } from '../games/onebody/oneBodyHeistLogic';
import { GoldCoinSvg } from './CasinoBettingUI';

interface ScoreboardModalProps {
  open: boolean;
  onClose: () => void;
  store: ScoreboardStore;
  roster: readonly ScoreboardRosterPlayer[];
  sessionScoresBySeat?: Readonly<Record<number, number>>;
  canReset: boolean;
  onResetScores: () => void;
}

function PodiumStep({
  row,
  place,
  pointsUnit,
  winsShort,
}: {
  row: LeaderboardRow;
  place: 1 | 2 | 3;
  pointsUnit: string;
  winsShort: string;
}) {
  const isFirst = place === 1;
  const isSecond = place === 2;
  const seatColor =
    ROOM_SEAT_HEX[ROOM_SEAT_COLOR_ORDER[row.seat]]?.dot ?? '#143D3B';

  const pedestalStyle = isFirst
    ? 'h-[82px] bg-gradient-to-b from-[#FCE99F] via-[#E5B53B] to-[#C28D17] border-[#B67E0D] text-[#3E2702] shadow-[0_12px_24px_rgba(229,181,59,0.34)]'
    : isSecond
      ? 'h-[64px] bg-gradient-to-b from-[#F5F7FA] via-[#DDE3EC] to-[#B6C2D1] border-[#9AA7B8] text-[#1F2937] shadow-[0_6px_16px_rgba(31,41,55,0.12)]'
      : 'h-[54px] bg-gradient-to-b from-[#F5D9C3] via-[#D99D6E] to-[#AF6F40] border-[#8F552B] text-[#3B1E0B] shadow-[0_6px_16px_rgba(143,85,43,0.16)]';

  const ringClass = isFirst
    ? 'ring-[3px] ring-[#E5B53B] shadow-[0_0_20px_rgba(229,181,59,0.48)]'
    : isSecond
      ? 'ring-2 ring-[#CBD5E1]'
      : 'ring-2 ring-[#D99D6E]';

  return (
    <motion.div
      data-testid={`scoreboard-podium-${place}`}
      initial={
        isFirst
          ? { opacity: 0, y: 26, scale: 0.86 }
          : { opacity: 0, y: 20, scale: 0.92 }
      }
      animate={
        isFirst
          ? {
              opacity: 1,
              y: 0,
              scale: 1.03,
            }
          : {
              opacity: 1,
              y: 0,
              scale: 1,
            }
      }
      transition={{
        type: 'spring',
        stiffness: isFirst ? 380 : 300,
        damping: isFirst ? 16 : 24,
        mass: 0.85,
        delay: isFirst ? 0.06 : isSecond ? 0.14 : 0.2,
      }}
      className={`flex flex-col items-center justify-end min-w-0 ${
        isFirst ? 'order-2 z-10' : isSecond ? 'order-1' : 'order-3'
      }`}
    >
      <div className="relative flex flex-col items-center mb-1.5">
        {isFirst && (
          <motion.span
            initial={{ opacity: 0, y: 6, rotate: -10 }}
            animate={{ opacity: 1, y: 0, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 18, delay: 0.18 }}
            aria-hidden="true"
            className="mb-0.5 inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#FEF4CC] border border-[#E5B53B] text-[#B47B0A] shadow-xs"
          >
            <Crown className="w-3.5 h-3.5" />
          </motion.span>
        )}

        <div
          style={{ backgroundColor: seatColor }}
          className={`relative flex items-center justify-center rounded-full font-black text-white border-2 border-white ${ringClass} ${
            isFirst ? 'w-12 h-12 text-base' : 'w-10 h-10 text-sm'
          }`}
        >
          <span>{row.name.slice(0, 2).toUpperCase()}</span>
          {isFirst && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-1 rounded-full bg-gradient-to-tr from-[#E5B53B]/25 via-transparent to-[#FFF6C2]/40"
            />
          )}
        </div>

        <span
          className={`mt-1 max-w-[92px] sm:max-w-[116px] truncate font-extrabold text-[#1F242D] ${
            isFirst ? 'text-xs sm:text-[13px]' : 'text-[11px]'
          }`}
        >
          {row.name}
        </span>
      </div>

      <div
        className={`w-full rounded-t-2xl border-t-2 border-x px-2 py-1.5 flex flex-col items-center justify-center text-center ${pedestalStyle}`}
      >
        <span className="text-[11px] font-black leading-none tabular-nums">
          #{place}
        </span>
        <span className="mt-1 text-xs sm:text-sm font-black leading-none tabular-nums">
          {row.points} {pointsUnit}
        </span>
        <span className="mt-0.5 text-[10px] font-bold opacity-85 tabular-nums">
          {row.wins}
          {winsShort} / {row.played}
        </span>
      </div>
    </motion.div>
  );
}

export function ScoreboardModal({
  open,
  onClose,
  store,
  roster,
  sessionScoresBySeat,
  canReset,
  onResetScores,
}: ScoreboardModalProps) {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<ScoreboardTab>('overall');
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const [confirmResetStep, setConfirmResetStep] = useState(false);

  const tabMeta: { key: ScoreboardTab; label: string }[] = useMemo(
    () => [
      { key: 'overall', label: t.overallTab },
      { key: 'hez2', label: t.lobbyGameShortHez2 },
      { key: 'pool', label: t.lobbyGameShortPool },
      { key: 'parcheesi', label: t.lobbyGameShortParcheesi },
      { key: 'monopoly', label: t.lobbyGameShortMonopoly },
      { key: 'mirage', label: t.lobbyGameShortMirage },
      { key: 'impostor', label: t.lobbyGameShortImpostor },
      { key: 'onebody', label: t.lobbyGameShortOneBody },
      { key: 'kitchen', label: t.lobbyGameShortKitchen },
    ],
    [t],
  );

  const gameLabelMap: Record<ScoreboardGameKey, string> = useMemo(
    () => ({
      hez2: t.lobbyGameShortHez2,
      pool: t.lobbyGameShortPool,
      parcheesi: t.lobbyGameShortParcheesi,
      monopoly: t.lobbyGameShortMonopoly,
      mirage: t.lobbyGameShortMirage,
      impostor: t.lobbyGameShortImpostor,
      onebody: t.lobbyGameShortOneBody,
      kitchen: t.lobbyGameShortKitchen,
    }),
    [t],
  );

  const rows = useMemo(() => {
    const base = buildLeaderboardRows(store, activeTab, roster);
    if (activeTab !== 'overall' || !sessionScoresBySeat) {
      return base;
    }
    const synced = base.map((row) => ({
      ...row,
      points:
        typeof sessionScoresBySeat[row.seat] === 'number'
          ? sessionScoresBySeat[row.seat]
          : 0,
    }));
    synced.sort(
      (a, b) =>
        b.points - a.points ||
        b.wins - a.wins ||
        b.winRate - a.winRate ||
        a.seat - b.seat,
    );
    return synced.map((row, idx) => ({ ...row, rank: idx + 1 }));
  }, [store, activeTab, roster, sessionScoresBySeat]);

  const podium = useMemo(() => getTopThreePodium(rows), [rows]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="scoreboard-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          role="dialog"
          aria-modal="true"
          aria-label={t.scoreboardTitle}
          data-testid="scoreboard-modal"
          onClick={onClose}
          className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-5 bg-[#143D3B]/45 backdrop-blur-sm"
        >
          <motion.div
            key="scoreboard-card"
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="w-[calc(100%-20px)] sm:w-full max-w-[720px] max-h-[86dvh] flex flex-col overflow-hidden rounded-[26px] bg-[#FFFDF9] border border-[#E6DAC6] shadow-[0_26px_64px_rgba(20,61,59,0.34)] text-[#1F242D]"
          >
            {/* Header */}
            <header className="shrink-0 px-4 sm:px-5 pt-4 pb-3 border-b border-[#EFE6D8] bg-gradient-to-r from-[#FFFDF9] via-[#FAF5EC] to-[#FFFDF9] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#FBE28A] to-[#D9A31F] text-[#4C3103] flex items-center justify-center shadow-xs shrink-0">
                  <Trophy className="w-4.5 h-4.5" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-black tracking-tight text-[#143D3B] truncate">
                    {t.scoreboardTitle}
                  </h2>
                </div>
              </div>

              <button
                type="button"
                data-testid="scoreboard-close-btn"
                onClick={onClose}
                aria-label={t.closeBtn}
                className="w-9 h-9 rounded-full bg-white hover:bg-[#FFF0EC] border border-[#E6DAC6] text-[#1F242D] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </header>

            {/* GPU-Accelerated Sliding Segmented Tab Bar */}
            <div className="shrink-0 px-3 sm:px-4 pt-2.5 pb-2 border-b border-[#EFE6D8] bg-[#FAF6EE]">
              <div
                role="tablist"
                aria-label={t.scoreboardTitle}
                className="flex items-center gap-1 overflow-x-auto no-scrollbar p-1 rounded-2xl bg-white/90 border border-[#E6DAC6]"
              >
                {tabMeta.map((tab) => {
                  const active = activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      data-testid={`scoreboard-tab-${tab.key}`}
                      onClick={(e) => {
                        soundFx.click();
                        setActiveTab(tab.key);
                        e.currentTarget.scrollIntoView({
                          behavior: 'smooth',
                          inline: 'nearest',
                          block: 'nearest',
                        });
                        if (tab.key !== 'overall') {
                          setExpandedRowId(null);
                        }
                      }}
                      className={`relative px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                        active ? 'text-[#FFFDF9]' : 'text-[#5A6270] hover:text-[#143D3B]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="scoreboard-active-tab"
                          transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                          className="absolute inset-0 rounded-xl bg-[#143D3B] shadow-xs"
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Body: Top-3 Animated Podium + Expandable Player List */}
            <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-3.5 space-y-4">
              {podium.first ? (
                <div
                  key={`podium-${activeTab}`}
                  data-testid="scoreboard-podium"
                  className="rounded-3xl bg-gradient-to-b from-[#FAF5EA] to-[#FFFFFF] border border-[#E8DEC9] px-3 sm:px-4 pt-3.5 pb-0 overflow-hidden"
                >
                  <div className="grid grid-cols-3 gap-2 items-end">
                    {podium.second ? (
                      <PodiumStep
                        row={podium.second}
                        place={2}
                        pointsUnit={t.scoreboardPointsUnit}
                        winsShort={t.scoreboardWinsShort}
                      />
                    ) : (
                      <div className="order-1" />
                    )}

                    <PodiumStep
                      row={podium.first}
                      place={1}
                      pointsUnit={t.scoreboardPointsUnit}
                      winsShort={t.scoreboardWinsShort}
                    />

                    {podium.third ? (
                      <PodiumStep
                        row={podium.third}
                        place={3}
                        pointsUnit={t.scoreboardPointsUnit}
                        winsShort={t.scoreboardWinsShort}
                      />
                    ) : (
                      <div className="order-3" />
                    )}
                  </div>
                </div>
              ) : (
                <div
                  data-testid="scoreboard-empty-podium"
                  className="rounded-2xl bg-[#FAF5EA] border border-dashed border-[#DFD2BA] px-4 py-4 text-center space-y-1"
                >
                  <div className="mx-auto w-9 h-9 rounded-full bg-[#FEF4CC] border border-[#E5B53B] text-[#B47B0A] flex items-center justify-center">
                    <Crown className="w-4.5 h-4.5" />
                  </div>
                  <p className="text-xs sm:text-sm font-extrabold text-[#143D3B]">
                    {t.scoreboardEmptyTitle}
                  </p>
                  <p className="text-[11px] text-[#6B7280]">{t.scoreboardEmptyHint}</p>
                </div>
              )}

              {/* Player Leaderboard Rows */}
              <div className="space-y-2">
                {rows.map((row) => {
                  const isExpanded = activeTab === 'overall' && expandedRowId === row.id;
                  const canExpand = activeTab === 'overall';
                  const seatColor =
                    ROOM_SEAT_HEX[ROOM_SEAT_COLOR_ORDER[row.seat]]?.dot ?? '#143D3B';

                  return (
                    <div
                      key={row.id}
                      data-testid={`scoreboard-row-${row.id}`}
                      className={`rounded-2xl border transition-colors ${
                        row.rank === 1 && row.points > 0
                          ? 'bg-[#FFFDF4] border-[#E5B53B]/75 shadow-[0_4px_14px_rgba(229,181,59,0.14)]'
                          : 'bg-white border-[#EAE1D3]'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={!canExpand}
                        aria-expanded={canExpand ? isExpanded : undefined}
                        onClick={() => {
                          if (!canExpand) return;
                          soundFx.click();
                          setExpandedRowId((prev) => (prev === row.id ? null : row.id));
                        }}
                        className={`w-full px-3 py-2.5 flex items-center justify-between gap-2 text-start ${
                          canExpand ? 'cursor-pointer hover:bg-[#FAF6EE]/65 rounded-2xl' : 'cursor-default'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-full text-[11px] font-black inline-flex items-center justify-center shrink-0 tabular-nums ${
                              row.rank === 1
                                ? 'bg-[#FEF3C6] text-[#9A6A09] border border-[#E5B53B]'
                                : row.rank === 2
                                  ? 'bg-[#EDF1F7] text-[#374151] border border-[#CBD5E1]'
                                  : row.rank === 3
                                    ? 'bg-[#FBE8DA] text-[#8F552B] border border-[#DFAA82]'
                                    : 'bg-[#F5F1EB] text-[#6B7280]'
                            }`}
                          >
                            {row.rank}
                          </span>

                          <span
                            style={{ backgroundColor: seatColor }}
                            className="w-8 h-8 rounded-full text-white text-xs font-black flex items-center justify-center shrink-0 border border-white shadow-2xs"
                          >
                            {row.name.slice(0, 2).toUpperCase()}
                          </span>

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs sm:text-sm font-extrabold text-[#1F242D] truncate">
                                {row.name}
                              </span>
                              {row.isBot && (
                                <span className="px-1.5 py-0.2 rounded-full bg-[#EFE9FB] text-[#5B21B6] text-[9.5px] font-extrabold shrink-0">
                                  {t.aiTag}
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] font-bold text-[#6B7280] tabular-nums">
                              <span>
                                {row.wins}
                                {t.scoreboardWinsShort} / {row.played}
                              </span>
                              <span>·</span>
                              <span>
                                {t.winRateLabel}: {row.winRate}%
                              </span>
                              {activeTab === 'onebody' && row.bestGrade && (
                                <span
                                  data-testid={`scoreboard-onebody-grade-${row.id}`}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-md bg-[#E6FAF7] border border-[#14B8A6]/45 text-[#0F524F] font-black text-[10px]"
                                >
                                  <span>{t.oneBodyBestGradeShort}:</span>
                                  <span dir="ltr">{row.bestGrade}</span>
                                </span>
                              )}
                              {activeTab === 'onebody' && typeof row.bestTimeLeftSec === 'number' && (
                                <span
                                  data-testid={`scoreboard-onebody-time-${row.id}`}
                                  dir="ltr"
                                  className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-md bg-[#FEF6DF] border border-[#E5B53B]/45 text-[#785106] font-mono font-extrabold text-[10px]"
                                >
                                  {formatHeistClock(row.bestTimeLeftSec)}
                                </span>
                              )}
                              {activeTab === 'kitchen' &&
                                typeof row.bestStars === 'number' &&
                                row.bestStars > 0 && (
                                  <span
                                    data-testid={`scoreboard-kitchen-stars-${row.id}`}
                                    dir="ltr"
                                    className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-md bg-[#FEF6DF] border border-[#E5B53B]/55 text-[#925C08] font-black text-[10px]"
                                  >
                                    {'★'.repeat(row.bestStars)}
                                  </span>
                                )}
                              {activeTab === 'kitchen' &&
                                typeof row.bestScore === 'number' &&
                                row.bestScore > 0 && (
                                  <span
                                    data-testid={`scoreboard-kitchen-score-${row.id}`}
                                    className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-md bg-[#E6FAF7] border border-[#14B8A6]/45 text-[#0F524F] font-extrabold text-[10px]"
                                  >
                                    <span>{t.kitchenScoreboardBestScore}:</span>
                                    <span dir="ltr">{row.bestScore}</span>
                                  </span>
                                )}
                              {activeTab === 'kitchen' &&
                                typeof row.totalDishesServed === 'number' &&
                                row.totalDishesServed > 0 && (
                                  <span
                                    data-testid={`scoreboard-kitchen-dishes-${row.id}`}
                                    className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-md bg-[#FFF1EB] border border-[#E67E53]/40 text-[#9A3412] font-extrabold text-[10px]"
                                  >
                                    <span>{t.kitchenScoreboardDishes}:</span>
                                    <span dir="ltr">{row.totalDishesServed}</span>
                                  </span>
                                )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {typeof row.coins === 'number' && (
                            <span
                              dir="ltr"
                              className="hidden xs:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FEF8E5] border border-[#EBD694] text-[11px] font-extrabold text-[#6E4B07] tabular-nums"
                            >
                              <GoldCoinSvg size={13} />
                              {row.coins.toLocaleString('en-US')}
                            </span>
                          )}

                          <span
                            dir="ltr"
                            className="px-2.5 py-1 rounded-xl bg-[#143D3B]/8 text-[#143D3B] text-xs font-black tabular-nums"
                          >
                            {row.points} {t.scoreboardPointsUnit}
                          </span>

                          {canExpand && (
                            <ChevronDown
                              className={`w-4 h-4 text-[#6B7280] transition-transform duration-200 ${
                                isExpanded ? 'rotate-180 text-[#143D3B]' : ''
                              }`}
                            />
                          )}
                        </div>
                      </button>

                      {/* Smooth GPU CSS Grid Accordion for 5-Game Breakdown on Overall Tab */}
                      {canExpand && (
                        <div
                          className={`grid transition-[grid-template-rows] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                            isExpanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                          }`}
                        >
                          <div className="overflow-hidden">
                            <div className="px-3 pb-3 pt-1 border-t border-[#F2ECE1] space-y-1.5">
                              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#6B7280]">
                                {t.scoreboardBreakdownTitle}
                              </p>
                              <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                                {SCOREBOARD_GAMES.map((gk) => {
                                  const stat = row.breakdown[gk];
                                  return (
                                    <div
                                      key={gk}
                                      className="rounded-xl bg-[#FAF7F2] border border-[#EAE1D3] px-1.5 py-1.5 text-center"
                                    >
                                      <p className="text-[9.5px] font-extrabold text-[#143D3B] truncate">
                                        {gameLabelMap[gk]}
                                      </p>
                                      <p className="mt-0.5 text-[10px] font-black text-[#1F242D] tabular-nums">
                                        {stat.wins}
                                        {t.scoreboardWinsShort}/{stat.played}
                                      </p>
                                      <p className="text-[9px] font-bold text-[#9A6A09] tabular-nums">
                                        {stat.points} {t.scoreboardPointsUnit}
                                      </p>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Footer: Discreet Host-Only 2-Step Reset */}
            <footer className="shrink-0 px-4 sm:px-5 py-3 border-t border-[#EFE6D8] bg-[#FAF6EE] flex items-center justify-between gap-2">
              {canReset ? (
                confirmResetStep ? (
                  <div className="flex items-center gap-2 w-full justify-between">
                    <button
                      type="button"
                      data-testid="scoreboard-reset-cancel-btn"
                      onClick={() => setConfirmResetStep(false)}
                      className="px-3 py-1.5 rounded-xl bg-white border border-[#E6DAC6] text-xs font-extrabold text-[#4B5563] cursor-pointer"
                    >
                      {t.scoreboardResetCancelBtn}
                    </button>
                    <button
                      type="button"
                      data-testid="scoreboard-reset-confirm-btn"
                      onClick={() => {
                        soundFx.click();
                        onResetScores();
                        setConfirmResetStep(false);
                        setExpandedRowId(null);
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-[#FF5E4D] text-white text-xs font-extrabold shadow-xs cursor-pointer"
                    >
                      {t.scoreboardResetConfirmBtn}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    data-testid="scoreboard-reset-btn"
                    onClick={() => setConfirmResetStep(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-[#6B7280] hover:text-[#DC2626] hover:bg-[#FFF0EE] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{t.scoreboardResetBtn}</span>
                  </button>
                )
              ) : (
                <span className="text-[11px] font-semibold text-[#6B7280]">
                  {t.casinoStakeHostOnly}
                </span>
              )}

              {!confirmResetStep && (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-1.5 rounded-xl bg-[#143D3B] text-[#FFFDF9] text-xs font-extrabold cursor-pointer hover:brightness-110 transition-all"
                >
                  {t.closeBtn}
                </button>
              )}
            </footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
