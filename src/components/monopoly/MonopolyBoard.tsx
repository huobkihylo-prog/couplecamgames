import { useMemo } from 'react';
import { motion } from 'motion/react';
import {
  Bot,
  Briefcase,
  Check,
  Clock,
  Dices,
  Flag,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  COLOR_GROUP_META,
  getBoardGridCoord,
  MONOPOLY_JAIL_FINE,
  MONOPOLY_SPACES,
} from '../../game/monopolyData';
import {
  getInnerColorBandEdge,
  MONOPOLY_STEP_MS,
  MONOPOLY_TELEPORT_MS,
} from '../../game/monopolyAnimation';
import { getPlayerOrder } from '../../game/monopolyLogic';
import type {
  MonopolyLastCard,
  MonopolyPlayerId,
  MonopolyState,
} from '../../game/monopolyTypes';
import type { DiceSkin } from '../../types/duoplay';
import { useI18n } from '../../i18n/LanguageContext';
import { getLocalizedCardCopy, getLocalizedSpaceName } from '../../i18n/monopolyI18n';
import { StyledDie } from '../StyledDie';
import {
  ChanceDeckPile,
  CommunityChestDeckPile,
  GoArrowSvg,
  IsometricHotelSvg,
  IsometricHouseSvg,
  JailCornerCellSvg,
  JailFreeKeySvg,
  MonopolySpaceIllustration,
  MonopolyTokenSvg,
} from './MonopolyBoardArtwork';

export const MONOPOLY_PLAYER_ACCENTS: Record<MonopolyPlayerId, string> = {
  host: '#FF6B57',
  guest: '#7C5CFC',
  p2: '#16A34A',
  p3: '#D97706',
};

const MULTI_TOKEN_OFFSETS: Record<number, readonly [number, number][]> = {
  1: [[0, 0]],
  2: [
    [-1.5, -1.0],
    [1.5, 1.0],
  ],
  3: [
    [0, -1.5],
    [-1.6, 1.1],
    [1.6, 1.1],
  ],
  4: [
    [-1.5, -1.3],
    [1.5, -1.3],
    [-1.5, 1.3],
    [1.5, 1.3],
  ],
};

interface MonopolyBoardProps {
  state: MonopolyState;
  displayPositions: Record<string, number>;
  movingPlayerId: MonopolyPlayerId | null;
  stepHopTick: number;
  isTeleportStep: boolean;
  localPlayerId: MonopolyPlayerId;
  diceSkin?: DiceSkin;
  isRolling: boolean;
  isBusy: boolean;
  showDiceTotal: boolean;
  revealedEventText: string;
  revealedCard: MonopolyLastCard | null;
  isAIMode: boolean;
  onInspectSpace: (spaceIndex: number) => void;
  onReplayCard?: () => void;
  onRollDice: () => void;
  onEndTurn: () => void;
  onPayJailFine: () => void;
  onUseJailCard: () => void;
  onPayDebt: () => void;
  onOpenProperties: () => void;
  onDeclareBankruptcy: () => void;
  hideCenterActions?: boolean;
}

export function MonopolyBoard({
  state,
  displayPositions,
  movingPlayerId,
  stepHopTick,
  isTeleportStep,
  localPlayerId,
  diceSkin = 'simple',
  isRolling,
  isBusy,
  showDiceTotal,
  revealedEventText,
  revealedCard,
  isAIMode,
  onInspectSpace,
  onReplayCard,
  onRollDice,
  onEndTurn,
  onPayJailFine,
  onUseJailCard,
  onPayDebt,
  onOpenProperties,
  onDeclareBankruptcy,
  hideCenterActions = false,
}: MonopolyBoardProps) {
  const { lang, t } = useI18n();
  const coords = useMemo(() => MONOPOLY_SPACES.map((s) => getBoardGridCoord(s.index)), []);
  const playerOrder = useMemo(() => getPlayerOrder(state), [state]);

  const isMyTurn = state.turn === localPlayerId;
  const localPlayer = state.players[localPlayerId];
  const activePlayer = state.players[state.turn];
  const activeAccent = MONOPOLY_PLAYER_ACCENTS[state.turn] ?? '#FF6B57';
  const diceVals: [number, number] = state.dice ?? [1, 1];

  const myDebt =
    state.phase === 'RAISE_FUNDS' && state.debt?.debtor === localPlayerId ? state.debt : null;

  // Group non-bankrupt players by their current display position for clean 2-4 token offsets
  const activeTokens = useMemo(() => {
    const alive = playerOrder.filter((id) => state.players[id] && !state.players[id].bankrupt);
    const groups = new Map<number, MonopolyPlayerId[]>();
    for (const id of alive) {
      const pos = displayPositions[id] ?? state.players[id].position ?? 0;
      const list = groups.get(pos) ?? [];
      list.push(id);
      groups.set(pos, list);
    }

    return alive.map((id) => {
      const pos = displayPositions[id] ?? state.players[id].position ?? 0;
      const peers = groups.get(pos) ?? [id];
      const idx = peers.indexOf(id);
      const layout = MULTI_TOKEN_OFFSETS[Math.min(4, peers.length)] ?? MULTI_TOKEN_OFFSETS[1];
      const [ox, oy] = layout[idx] ?? [0, 0];
      const coord = coords[pos] ?? coords[0];
      const goOffsetY = pos === 0 ? 2.0 : 0;
      return {
        id,
        player: state.players[id],
        pos,
        xPct: coord.xPct + ox,
        yPct: coord.yPct + goOffsetY + oy,
        accent: MONOPOLY_PLAYER_ACCENTS[id] ?? '#FF6B57',
      };
    });
  }, [playerOrder, state.players, displayPositions, coords]);

  const cornerGoLabel = lang === 'fr' ? 'DÉPART' : lang === 'ar' ? 'البداية' : 'GO';
  const cornerJailLabel = lang === 'fr' ? 'PRISON' : lang === 'ar' ? 'السجن' : 'JAIL';
  const cornerVisitA = lang === 'fr' ? 'Simple' : lang === 'ar' ? 'زيارة' : 'Just';
  const cornerVisitB = lang === 'fr' ? 'Visite' : lang === 'ar' ? 'فقط' : 'Visiting';

  return (
    <div
      dir="ltr"
      data-testid="monopoly-board"
      className="relative w-full h-full aspect-square max-w-full max-h-full rounded-2xl sm:rounded-3xl bg-[#EDE6DA] border-2 border-[#D4C8B6] shadow-[0_18px_46px_rgba(31,36,45,0.14)] p-[3px] sm:p-1.5 select-none overflow-hidden"
    >
      {/* 11×11 Real-World Clockwise Monopoly Perimeter Grid (strictly LTR: 0=BR, 10=BL, 20=TL, 30=TR) */}
      <div
        dir="ltr"
        className="relative w-full h-full grid gap-[1px] bg-[#C9BEAC] rounded-xl sm:rounded-2xl overflow-hidden"
        style={{
          gridTemplateColumns: '1.45fr repeat(9, 1fr) 1.45fr',
          gridTemplateRows: '1.45fr repeat(9, 1fr) 1.45fr',
        }}
      >
        {MONOPOLY_SPACES.map((space) => {
          const coord = coords[space.index];
          const loc = getLocalizedSpaceName(space.index, lang);
          const key = String(space.index);
          const owner = state.ownership[key];
          const houses = state.houses[key] ?? 0;
          const isMortgaged = Boolean(state.mortgaged[key]);
          const groupMeta = space.colorGroup ? COLOR_GROUP_META[space.colorGroup] : null;
          const isCorner = coord.side === 'corner';
          const isVerticalColumn = coord.side === 'left' || coord.side === 'right';
          const activePos = displayPositions[state.turn] ?? state.players[state.turn]?.position ?? 0;
          const isCurrentActivePos = activePos === space.index && state.phase !== 'GAME_OVER';

          const innerEdge = getInnerColorBandEdge(coord.side);
          const bandClass =
            innerEdge === 'top'
              ? 'top-0 left-0 right-0 h-[23%] flex-row'
              : innerEdge === 'bottom'
                ? 'bottom-0 left-0 right-0 h-[23%] flex-row'
                : innerEdge === 'right'
                  ? 'right-0 top-0 bottom-0 w-[21%] flex-col'
                  : 'left-0 top-0 bottom-0 w-[21%] flex-col';

          const contentPaddingClass = !groupMeta
            ? 'px-0.5'
            : innerEdge === 'top'
              ? 'pt-[25%] px-[2px]'
              : innerEdge === 'bottom'
                ? 'pb-[25%] px-[2px]'
                : innerEdge === 'right'
                  ? 'pr-[23%] pl-[2px]'
                  : 'pl-[23%] pr-[2px]';

          const ownerDotPosClass =
            coord.side === 'bottom'
              ? 'bottom-0.5 right-0.5'
              : coord.side === 'top'
                ? 'top-0.5 left-0.5'
                : coord.side === 'left'
                  ? 'top-0.5 left-0.5'
                  : 'top-0.5 right-0.5';

          const ownerRingColor = owner ? MONOPOLY_PLAYER_ACCENTS[owner] : undefined;

          const hasSpecialArt =
            space.type === 'railroad' ||
            space.type === 'utility' ||
            space.type === 'chance' ||
            space.type === 'community_chest' ||
            space.type === 'tax' ||
            space.type === 'free_parking' ||
            space.type === 'go_to_jail';

          return (
            <button
              key={space.index}
              type="button"
              data-testid={`monopoly-space-${space.index}`}
              data-grid-row={coord.row}
              data-grid-col={coord.col}
              data-side={coord.side}
              data-band-edge={innerEdge ?? 'none'}
              onClick={() => onInspectSpace(space.index)}
              title={`${loc.name}${space.price ? ` ($${space.price})` : ''}`}
              style={{
                gridRow: coord.row,
                gridColumn: coord.col,
              }}
              className={`relative flex flex-col items-center justify-center text-center transition-colors cursor-pointer overflow-hidden ${
                isCorner
                  ? 'bg-[#FFFDF9] hover:bg-[#FEF8EB]'
                  : isMortgaged
                    ? 'bg-[#EFE8DF] hover:bg-[#E8DFD4]'
                    : 'bg-[#FFFDF9] hover:bg-[#FFF7EE]'
              } ${isCurrentActivePos ? 'ring-2 ring-inset ring-[#FF6B57]/85 z-10' : ''}`}
            >
              {groupMeta && (
                <span
                  style={{ backgroundColor: groupMeta.hex }}
                  className={`absolute ${bandClass} flex items-center justify-center gap-[1px] border-black/10 ${
                    innerEdge === 'top'
                      ? 'border-b'
                      : innerEdge === 'bottom'
                        ? 'border-t'
                        : innerEdge === 'right'
                          ? 'border-l'
                          : 'border-r'
                  } ${isMortgaged ? 'opacity-55 saturate-50' : ''}`}
                >
                  {houses === 5 ? (
                    <IsometricHotelSvg className="w-3 h-3 sm:w-4 sm:h-4 md:w-[18px] md:h-[18px] drop-shadow-[0_1px_1px_rgba(0,0,0,0.28)]" />
                  ) : houses > 0 ? (
                    Array.from({ length: houses }).map((_, i) => (
                      <IsometricHouseSvg
                        key={i}
                        className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 md:w-4 md:h-4 shrink-0 drop-shadow-[0_1px_1px_rgba(0,0,0,0.22)]"
                      />
                    ))
                  ) : null}
                </span>
              )}

              {ownerRingColor && (
                <span
                  style={{ backgroundColor: ownerRingColor }}
                  className={`absolute ${ownerDotPosClass} w-2 h-2 sm:w-2.5 sm:h-2.5 md:w-3 md:h-3 rounded-full border border-white shadow-xs z-10`}
                />
              )}

              {isMortgaged && (
                <span className="absolute bottom-0.5 left-0.5 px-0.5 rounded-[2px] border border-[#D92D20]/80 bg-[#FFFDF9]/90 text-[#D92D20] text-[5.5px] sm:text-[7.5px] font-black leading-none z-10 -rotate-6">
                  M
                </span>
              )}

              {space.index === 0 ? (
                <div className="w-full h-full flex flex-col items-center justify-start pt-0.5 sm:pt-1.5 px-0.5 bg-gradient-to-br from-[#FFFDF9] to-[#F2FAF3]">
                  <span className="font-deed-serif text-[7.5px] sm:text-[11px] md:text-[12.5px] font-extrabold tracking-wide text-[#1F242D] uppercase leading-none">
                    {cornerGoLabel}
                  </span>
                  <span className="mt-0.5 px-1 sm:px-1.5 py-[1px] rounded-full bg-[#DCFCE7] border border-[#86EFAC] text-[6px] sm:text-[8.5px] md:text-[9.5px] font-black text-[#15803D] tabular-nums leading-none">
                    +$200
                  </span>
                  <GoArrowSvg className="w-[80%] h-3 sm:h-4 md:h-5 mt-0.5" />
                </div>
              ) : space.index === 10 ? (
                <div className="relative w-full h-full bg-[#FFFDF9]">
                  <div className="absolute top-0 right-0 w-[68%] h-[68%] p-[2px] sm:p-1 flex flex-col items-center justify-center bg-[#FFF2E4] border-b border-l border-[#E6B88A]">
                    <JailCornerCellSvg className="w-[82%] h-[78%]" />
                    <span className="text-[5px] sm:text-[7.5px] font-black uppercase tracking-wider text-[#9A3412] leading-none mt-[1px]">
                      {cornerJailLabel}
                    </span>
                  </div>
                  <span className="absolute left-[2px] sm:left-1 top-[34%] -translate-y-1/2 -rotate-90 origin-center text-[4.8px] sm:text-[7px] font-extrabold uppercase tracking-wider text-[#64748B] whitespace-nowrap leading-none">
                    {cornerVisitA}
                  </span>
                  <span className="absolute bottom-[2px] sm:bottom-1 left-[58%] -translate-x-1/2 text-[5px] sm:text-[7.2px] font-extrabold uppercase tracking-wider text-[#64748B] whitespace-nowrap leading-none">
                    {cornerVisitB}
                  </span>
                </div>
              ) : (
                <div
                  className={`relative z-0 w-full h-full flex flex-col items-center justify-center leading-none overflow-hidden ${contentPaddingClass}`}
                >
                  {hasSpecialArt && (
                    <span
                      className={
                        isCorner
                          ? 'w-7 h-5 sm:w-11 sm:h-9 md:w-13 md:h-10 flex items-center justify-center shrink-0'
                          : isVerticalColumn
                            ? 'w-5 h-3.5 sm:w-7 sm:h-5 md:w-8 md:h-6 flex items-center justify-center shrink-0'
                            : 'w-5 h-4 sm:w-8 sm:h-6 md:w-9 md:h-7 flex items-center justify-center shrink-0'
                      }
                    >
                      <MonopolySpaceIllustration space={space} className="w-full h-full" />
                    </span>
                  )}

                  <span
                    className={`w-full font-extrabold text-[#1F242D] tracking-tight overflow-hidden text-ellipsis ${
                      isCorner
                        ? 'font-deed-serif text-[6.2px] min-[380px]:text-[7px] sm:text-[9.5px] md:text-[10.5px] mt-0.5 uppercase leading-tight'
                        : isVerticalColumn
                          ? 'text-[5.8px] min-[380px]:text-[6.5px] sm:text-[9px] md:text-[10px] leading-[1.06] line-clamp-2'
                          : 'text-[5.8px] min-[380px]:text-[6.5px] sm:text-[9px] md:text-[10px] mt-[1.5px] leading-[1.06] line-clamp-2'
                    }`}
                  >
                    {loc.shortName}
                  </span>

                  {(space.price || space.taxAmount) && (
                    <span className="text-[5.8px] min-[380px]:text-[6.5px] sm:text-[8.5px] md:text-[9.5px] font-extrabold text-[#4B5563] tabular-nums mt-[1px] sm:mt-0.5 leading-none">
                      ${space.price ?? space.taxAmount}
                    </span>
                  )}
                </div>
              )}
            </button>
          );
        })}

        {/* CENTER BOARD ARENA */}
        <div
          style={{ gridRow: '2 / 11', gridColumn: '2 / 11' }}
          className="relative monopoly-board-paper p-2 sm:p-4 md:p-5 flex flex-col items-center justify-between overflow-hidden"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[5px] sm:inset-2.5 rounded-lg sm:rounded-xl border border-[#C7D4C3] shadow-[inset_0_0_0_2px_rgba(255,253,249,0.55)]"
          />

          {/* Subtle Diagonal Cream & Coral MONOPOLY Watermark */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
          >
            <div className="-rotate-22 opacity-[0.12] sm:opacity-[0.16] px-5 py-1.5 sm:px-8 sm:py-2.5 rounded-2xl border-2 border-[#FF6B57] bg-[#FFFDF9]">
              <div className="rounded-xl border border-[#FF6B57]/60 px-3 py-0.5 sm:px-5 sm:py-1">
                <span className="font-deed-serif text-lg sm:text-3xl md:text-4xl font-extrabold tracking-[0.22em] text-[#FF6B57] uppercase whitespace-nowrap">
                  MONOPOLY
                </span>
              </div>
            </div>
          </div>

          {/* Top Center: Decks & Live Turn Pill */}
          <div className="relative z-10 w-full flex items-start justify-between gap-1 sm:gap-2">
            <CommunityChestDeckPile
              className="-rotate-6 origin-top-left mt-0.5 ml-0.5"
              label={lang === 'ar' ? 'صندوق' : lang === 'fr' ? 'Caisse' : 'Chest'}
            />

            <div className="min-w-0 flex-1 flex flex-col items-center text-center pt-0.5">
              <div className="inline-flex items-center px-2.5 sm:px-4 py-0.5 sm:py-1 rounded-lg sm:rounded-xl bg-[#FF6B57] text-[#FFFDF9] border-2 border-[#FFFDF9] shadow-[0_4px_12px_rgba(255,107,87,0.28)]">
                <span className="font-deed-serif text-[10px] sm:text-sm md:text-base font-extrabold tracking-[0.18em] uppercase leading-none">
                  MONOPOLY
                </span>
              </div>
              {activePlayer && (
                <div
                  data-testid="monopoly-center-turn"
                  dir={t.dir}
                  className="mt-1 inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-0.5 rounded-full bg-[#FFFDF9]/95 border border-[#DFD6C7] text-[9px] sm:text-xs font-extrabold text-[#1F242D] shadow-2xs max-w-full"
                >
                  <span className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0">
                    <MonopolyTokenSvg token={activePlayer.token} accentColor={activeAccent} />
                  </span>
                  <span className="truncate">
                    {state.phase === 'GAME_OVER'
                      ? t.monoWinnerTitle
                      : isMyTurn
                        ? t.monoYourTurn
                        : `${t.monoWaitingFor} ${activePlayer.name}`}
                  </span>
                </div>
              )}
            </div>

            <ChanceDeckPile
              className="rotate-6 origin-top-right mt-0.5 mr-0.5"
              label={t.monoChanceLabel}
            />
          </div>

          {/* Middle Center: Card Reminder + Selectable 3D Dual Dice */}
          <div
            dir={t.dir}
            className="relative z-10 w-full max-w-[232px] sm:max-w-[310px] flex flex-col items-center gap-1.5 sm:gap-2.5 my-auto"
          >
            {revealedCard && (() => {
              const localized = getLocalizedCardCopy(
                revealedCard.cardId,
                revealedCard.title,
                revealedCard.description,
                lang,
              );
              return (
                <motion.button
                  type="button"
                  key={revealedCard.id}
                  initial={{ opacity: 0, y: 6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  data-testid="monopoly-last-card"
                  onClick={onReplayCard}
                  className={`w-full rounded-xl sm:rounded-2xl px-2.5 py-1 sm:px-3 sm:py-1.5 border text-center shadow-2xs transition-all hover:shadow-sm cursor-pointer ${
                    revealedCard.deck === 'chance'
                      ? 'monopoly-luxury-linen-chance border-[#FDBA74] text-[#9A3412]'
                      : 'monopoly-luxury-linen-chest border-[#93C5FD] text-[#1E40AF]'
                  }`}
                >
                  <p className="font-deed-serif text-[9.5px] sm:text-xs font-extrabold leading-tight truncate">
                    {revealedCard.deck === 'chance' ? t.monoChanceLabel : t.monoChestLabel} ·{' '}
                    {localized.title}
                  </p>
                  <p className="text-[8.5px] sm:text-[10.5px] font-semibold opacity-90 line-clamp-1 sm:line-clamp-2 leading-tight mt-0.5">
                    {localized.description}
                  </p>
                </motion.button>
              );
            })()}

            {/* Selectable 3D Cube Dual Dice (Simple / Girly / Golden) */}
            <div dir="ltr" className="flex items-center justify-center gap-4 sm:gap-6 py-2">
              <StyledDie
                value={diceVals[0]}
                skin={diceSkin}
                rollSeq={state.diceRollSeq}
                isRolling={isRolling}
                hasRealDice={state.dice !== null}
                size="md"
                variant="a"
                testId="monopoly-die-a"
              />
              <StyledDie
                value={diceVals[1]}
                skin={diceSkin}
                rollSeq={state.diceRollSeq}
                isRolling={isRolling}
                hasRealDice={state.dice !== null}
                size="md"
                variant="b"
                testId="monopoly-die-b"
              />
            </div>

            {state.dice && showDiceTotal && (
              <motion.span
                key={`total-${state.diceRollSeq}`}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                data-testid="monopoly-dice-total"
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFFDF9]/95 border border-[#DFD6C7] text-[10px] sm:text-xs font-extrabold text-[#1F242D] tabular-nums shadow-2xs"
              >
                <span>{state.dice[0] + state.dice[1]}</span>
                {state.dice[0] === state.dice[1] && (
                  <span className="inline-flex items-center gap-0.5 text-[#FF6B57]">
                    <Sparkles className="w-3 h-3" />
                    <span>2×</span>
                  </span>
                )}
              </motion.span>
            )}

            {!hideCenterActions && localPlayer && (
              <div className="w-full flex flex-col items-center gap-1.5">
                {myDebt ? (
                  <div className="w-full rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-2 space-y-1.5 text-center">
                    {localPlayer.cash >= myDebt.amount ? (
                      <button
                        type="button"
                        data-testid="monopoly-pay-debt-btn"
                        onClick={onPayDebt}
                        className="w-full min-h-[36px] rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-extrabold cursor-pointer"
                      >
                        {t.monoPayDebtBtn} (${myDebt.amount})
                      </button>
                    ) : (
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={onOpenProperties}
                          className="min-h-[34px] inline-flex items-center justify-center gap-1 rounded-xl bg-white border border-[#EAE4DC] text-[#1F242D] text-xs font-extrabold cursor-pointer"
                        >
                          <Briefcase className="w-3.5 h-3.5 text-[#D97706]" />
                          <span>{t.monoPropertiesBtn}</span>
                        </button>
                        <button
                          type="button"
                          data-testid="monopoly-bankrupt-btn"
                          onClick={onDeclareBankruptcy}
                          className="min-h-[34px] inline-flex items-center justify-center gap-1 rounded-xl bg-[#DC2626] text-white text-xs font-extrabold cursor-pointer"
                        >
                          <Flag className="w-3.5 h-3.5" />
                          <span>{t.monoBankruptBadge}</span>
                        </button>
                      </div>
                    )}
                  </div>
                ) : isMyTurn && state.phase === 'WAIT_ROLL' ? (
                  <>
                    {localPlayer.inJail && (
                      <div className="w-full flex flex-wrap items-center justify-center gap-1.5">
                        <button
                          type="button"
                          data-testid="monopoly-jail-pay-btn"
                          disabled={isBusy || localPlayer.cash < MONOPOLY_JAIL_FINE}
                          onClick={onPayJailFine}
                          className="px-2.5 py-1 rounded-xl text-xs font-extrabold bg-[#FFFDF9] border border-[#F3E3BE] text-[#B45309] cursor-pointer"
                        >
                          {t.monoPayFineBtn}
                        </button>
                        {localPlayer.getOutOfJailCards > 0 && (
                          <button
                            type="button"
                            data-testid="monopoly-jail-card-btn"
                            disabled={isBusy}
                            onClick={onUseJailCard}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-extrabold bg-[#E6F6EF] text-[#15803D] border border-[#BBF7D0] cursor-pointer"
                          >
                            <JailFreeKeySvg className="w-3.5 h-3.5" />
                            <span>{t.monoUseJailCardBtn}</span>
                          </button>
                        )}
                      </div>
                    )}
                    <button
                      type="button"
                      data-testid="monopoly-roll-btn"
                      disabled={isBusy}
                      onClick={onRollDice}
                      className="tactile-btn-coral w-full max-w-[210px] min-h-[42px] px-4 py-2 rounded-2xl text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Dices className="w-4 h-4 shrink-0" />
                      <span>{isRolling ? t.monoRollingBtn : t.monoRollBtn}</span>
                    </button>
                  </>
                ) : isMyTurn && state.phase === 'MANAGE_TURN' && !isBusy ? (
                  <button
                    type="button"
                    data-testid="monopoly-end-turn-btn"
                    disabled={isBusy}
                    onClick={onEndTurn}
                    className="w-full max-w-[210px] min-h-[42px] px-4 py-2 rounded-2xl text-xs sm:text-sm font-extrabold bg-[#1F242D] text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-4 h-4 shrink-0" />
                    <span>{t.monoEndTurnBtn}</span>
                  </button>
                ) : (
                  <div
                    data-testid="monopoly-turn-status"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFFDF9]/95 border border-[#DFD6C7] text-xs font-extrabold text-[#5B21B6]"
                  >
                    {state.phase === 'GAME_OVER' ? (
                      <>
                        <Trophy className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                        <span>{t.monoWinnerTitle}</span>
                      </>
                    ) : isAIMode && state.turn !== 'host' ? (
                      <>
                        <Bot className="w-3.5 h-3.5 text-[#7C5CFC] shrink-0" />
                        <span>{activePlayer?.name}</span>
                      </>
                    ) : (
                      <>
                        <Clock className="w-3.5 h-3.5 text-[#7C5CFC] shrink-0" />
                        <span>
                          {t.monoWaitingFor} {activePlayer?.name}
                        </span>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Bottom Center Event Banner */}
          <div dir={t.dir} className="relative z-10 w-full flex flex-col items-center gap-0.5">
            <div
              data-testid="monopoly-event-banner"
              className="w-full rounded-xl bg-[#FFFDF9]/94 border border-[#DFD6C7] px-2.5 py-1 sm:py-1.5 text-center shadow-2xs"
            >
              <p className="text-[9.5px] sm:text-xs font-bold text-[#1F242D] line-clamp-2 leading-snug">
                {revealedEventText}
              </p>
            </div>
          </div>
        </div>

        {/* ANIMATED 2-4 SCULPTED PLAYER TOKENS OVERLAY */}
        <div className="pointer-events-none absolute inset-0 z-20">
          {activeTokens.map(({ id, player, pos, xPct, yPct, accent }) => {
            const isMoving = movingPlayerId === id;
            return (
              <motion.div
                key={id}
                data-testid={`monopoly-token-${id}`}
                data-position={pos}
                animate={{
                  left: `${xPct}%`,
                  top: `${yPct}%`,
                }}
                transition={{
                  duration: isMoving
                    ? (isTeleportStep ? MONOPOLY_TELEPORT_MS : MONOPOLY_STEP_MS * 0.92) / 1000
                    : 0.25,
                  ease: [0.22, 1, 0.36, 1],
                }}
                style={{ zIndex: isMoving ? 40 : 30 }}
                className="absolute -translate-x-1/2 -translate-y-1/2"
              >
                <motion.div
                  key={isMoving && !isTeleportStep ? `${id}-hop-${stepHopTick}` : `${id}-rest`}
                  animate={
                    isMoving && !isTeleportStep
                      ? { y: [0, -12, 0], scale: [1, 1.18, 1] }
                      : { y: 0, scale: isMoving ? 1.12 : 1 }
                  }
                  transition={{ duration: MONOPOLY_STEP_MS / 1000, ease: [0.22, 1, 0.36, 1] }}
                  aria-label={player.name}
                  className="w-7 h-7 sm:w-9 sm:h-9 md:w-10 md:h-10 drop-shadow-[0_4px_7px_rgba(31,36,45,0.28)]"
                >
                  <MonopolyTokenSvg token={player.token} accentColor={accent} />
                </motion.div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
