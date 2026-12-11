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
  host: '#EE1C25',
  guest: '#0066B3',
  p2: '#11A64A',
  p3: '#F48C16',
};

const MULTI_TOKEN_OFFSETS: Record<number, readonly [number, number][]> = {
  1: [[0, 0]],
  2: [
    [-1.4, -0.9],
    [1.4, 0.9],
  ],
  3: [
    [0, -1.4],
    [-1.5, 1.0],
    [1.5, 1.0],
  ],
  4: [
    [-1.4, -1.2],
    [1.4, -1.2],
    [-1.4, 1.2],
    [1.4, 1.2],
  ],
};

/**
 * Returns non-overlapping crisp #000000 cell edge borders for the 11x11 perimeter grid (gap: 0)
 * so every outer frame, tile divider, and center square border renders as an exact uniform
 * 1.5px (mobile) / 2px (desktop) solid #000000 line with zero double-thick seams.
 */
function getPerimeterCellBorderClass(row: number, col: number): string {
  const parts: string[] = ['border-[#000000]'];
  if (row === 1) {
    parts.push('border-b-[1.5px] sm:border-b-2');
    if (col < 11) parts.push('border-r-[1.5px] sm:border-r-2');
  } else if (row === 11) {
    parts.push('border-t-[1.5px] sm:border-t-2');
    if (col < 11) parts.push('border-r-[1.5px] sm:border-r-2');
  } else if (col === 1) {
    parts.push('border-r-[1.5px] sm:border-r-2');
    if (row < 10) parts.push('border-b-[1.5px] sm:border-b-2');
  } else if (col === 11) {
    parts.push('border-l-[1.5px] sm:border-l-2');
    if (row < 10) parts.push('border-b-[1.5px] sm:border-b-2');
  }
  return parts.join(' ');
}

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
  const activeAccent = MONOPOLY_PLAYER_ACCENTS[state.turn] ?? '#EE1C25';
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
      const goOffsetY = pos === 0 ? 1.8 : 0;
      return {
        id,
        player: state.players[id],
        pos,
        xPct: coord.xPct + ox,
        yPct: coord.yPct + goOffsetY + oy,
        accent: MONOPOLY_PLAYER_ACCENTS[id] ?? '#EE1C25',
      };
    });
  }, [playerOrder, state.players, displayPositions, coords]);

  const cornerGoLabel = lang === 'fr' ? 'DÉPART' : lang === 'ar' ? 'البداية' : 'GO';
  const cornerJailLabel = lang === 'fr' ? 'PRISON' : lang === 'ar' ? 'السجن' : 'JAIL';
  const cornerVisitA = lang === 'fr' ? 'SIMPLE' : lang === 'ar' ? 'زيارة' : 'JUST';
  const cornerVisitB = lang === 'fr' ? 'VISITE' : lang === 'ar' ? 'فقط' : 'VISITING';

  return (
    <div
      dir="ltr"
      data-testid="monopoly-board"
      className="relative w-full h-full aspect-square max-w-full max-h-full bg-[#C7E5CB] border-[1.5px] sm:border-2 border-[#000000] select-none overflow-hidden box-border"
    >
      {/* 11×11 Classic Monopoly Perimeter Grid — strictly LTR: 0=BR, 10=BL, 20=TL, 30=TR, gap: 0 */}
      <div
        dir="ltr"
        data-testid="monopoly-grid"
        className="relative w-full h-full grid gap-0 bg-[#C7E5CB] overflow-hidden"
        style={{
          gridTemplateColumns: '1.55fr repeat(9, 1fr) 1.55fr',
          gridTemplateRows: '1.55fr repeat(9, 1fr) 1.55fr',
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
              ? 'top-0 left-0 right-0 h-[24%] flex-row border-b-[1.5px] sm:border-b-2 border-[#000000]'
              : innerEdge === 'bottom'
                ? 'bottom-0 left-0 right-0 h-[24%] flex-row border-t-[1.5px] sm:border-t-2 border-[#000000]'
                : innerEdge === 'right'
                  ? 'right-0 top-0 bottom-0 w-[24%] flex-col border-l-[1.5px] sm:border-l-2 border-[#000000]'
                  : 'left-0 top-0 bottom-0 w-[24%] flex-col border-r-[1.5px] sm:border-r-2 border-[#000000]';

          const contentPaddingClass = !groupMeta
            ? 'px-[2px]'
            : innerEdge === 'top'
              ? 'pt-[26%] px-[2px]'
              : innerEdge === 'bottom'
                ? 'pb-[26%] px-[2px]'
                : innerEdge === 'right'
                  ? 'pr-[26%] pl-[2px]'
                  : 'pl-[26%] pr-[2px]';

          const ownerDotPosClass =
            coord.side === 'bottom'
              ? 'bottom-[2px] right-[2px]'
              : coord.side === 'top'
                ? 'top-[2px] left-[2px]'
                : coord.side === 'left'
                  ? 'top-[2px] left-[2px]'
                  : 'top-[2px] right-[2px]';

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
              data-color-hex={groupMeta?.hex ?? ''}
              onClick={() => onInspectSpace(space.index)}
              title={`${loc.name}${space.price ? ` ($${space.price})` : ''}`}
              style={{
                gridRow: coord.row,
                gridColumn: coord.col,
              }}
              className={`relative flex flex-col items-center justify-center text-center bg-[#C7E5CB] text-[#000000] cursor-pointer overflow-hidden box-border ${getPerimeterCellBorderClass(
                coord.row,
                coord.col,
              )} ${isCurrentActivePos ? 'outline-2 -outline-offset-2 outline-[#EE1C25] z-10' : ''}`}
            >
              {groupMeta && (
                <span
                  data-testid={`monopoly-band-${space.index}`}
                  style={{ backgroundColor: groupMeta.hex }}
                  className={`absolute ${bandClass} flex items-center justify-center gap-[1px] box-border`}
                >
                  {houses === 5 ? (
                    <IsometricHotelSvg className="w-3 h-3 sm:w-4 sm:h-4 md:w-[18px] md:h-[18px]" />
                  ) : houses > 0 ? (
                    Array.from({ length: houses }).map((_, i) => (
                      <IsometricHouseSvg
                        key={i}
                        className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 md:w-4 md:h-4 shrink-0"
                      />
                    ))
                  ) : null}
                </span>
              )}

              {ownerRingColor && (
                <span
                  style={{ backgroundColor: ownerRingColor }}
                  className={`absolute ${ownerDotPosClass} w-2 h-2 sm:w-2.5 sm:h-2.5 md:w-3 md:h-3 rounded-full border border-[#000000] z-10`}
                />
              )}

              {isMortgaged && (
                <span className="absolute bottom-[2px] left-[2px] px-0.5 border border-[#000000] bg-[#FFFFFF] text-[#EE1C25] text-[5.5px] sm:text-[7.5px] font-black leading-none z-10">
                  M
                </span>
              )}

              {space.index === 0 ? (
                <div className="w-full h-full flex flex-col items-center justify-center pt-0.5 sm:pt-1 px-0.5 bg-[#C7E5CB]">
                  <span className="text-[7px] sm:text-[10.5px] md:text-[12px] font-black tracking-wide text-[#000000] uppercase leading-none">
                    {cornerGoLabel}
                  </span>
                  <span className="mt-0.5 px-1 py-[1px] border border-[#000000] bg-[#FFFFFF] text-[5.8px] sm:text-[8px] md:text-[9px] font-black text-[#000000] tabular-nums leading-none">
                    +$200
                  </span>
                  <GoArrowSvg className="w-[78%] h-3 sm:h-4 md:h-5 mt-0.5" />
                </div>
              ) : space.index === 10 ? (
                <div className="relative w-full h-full bg-[#C7E5CB]">
                  <div className="absolute top-0 right-0 w-[68%] h-[68%] p-[2px] sm:p-1 flex flex-col items-center justify-center bg-[#F48C16] border-b-[1.5px] border-l-[1.5px] sm:border-b-2 sm:border-l-2 border-[#000000]">
                    <JailCornerCellSvg className="w-[82%] h-[76%]" />
                    <span className="text-[4.8px] sm:text-[7.2px] font-black uppercase tracking-wider text-[#000000] leading-none mt-[1px]">
                      {cornerJailLabel}
                    </span>
                  </div>
                  <span className="absolute left-[2px] sm:left-1 top-[35%] -translate-y-1/2 -rotate-90 origin-center text-[4.5px] sm:text-[6.8px] font-black uppercase tracking-wider text-[#000000] whitespace-nowrap leading-none">
                    {cornerVisitA}
                  </span>
                  <span className="absolute bottom-[2px] sm:bottom-1 left-[58%] -translate-x-1/2 text-[4.8px] sm:text-[7px] font-black uppercase tracking-wider text-[#000000] whitespace-nowrap leading-none">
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
                          ? 'w-7 h-5 sm:w-11 sm:h-9 md:w-12 md:h-10 flex items-center justify-center shrink-0'
                          : isVerticalColumn
                            ? 'w-4.5 h-3.5 sm:w-7 sm:h-5 md:w-8 md:h-6 flex items-center justify-center shrink-0'
                            : 'w-5 h-4 sm:w-8 sm:h-6 md:w-9 md:h-7 flex items-center justify-center shrink-0'
                      }
                    >
                      <MonopolySpaceIllustration space={space} className="w-full h-full" />
                    </span>
                  )}

                  <span
                    className={`w-full font-extrabold text-[#000000] tracking-tight overflow-hidden text-ellipsis ${
                      isCorner
                        ? 'text-[6px] min-[380px]:text-[6.8px] sm:text-[9.5px] md:text-[10.5px] mt-0.5 uppercase leading-tight font-black'
                        : isVerticalColumn
                          ? 'text-[5.5px] min-[380px]:text-[6.2px] sm:text-[8.5px] md:text-[9.5px] leading-[1.04] line-clamp-2'
                          : 'text-[5.5px] min-[380px]:text-[6.2px] sm:text-[8.5px] md:text-[9.5px] mt-[1px] leading-[1.04] line-clamp-2'
                    }`}
                  >
                    {loc.shortName}
                  </span>

                  {(space.price || space.taxAmount) && (
                    <span className="text-[5.5px] min-[380px]:text-[6.2px] sm:text-[8.2px] md:text-[9.2px] font-black text-[#000000] tabular-nums mt-[1px] sm:mt-0.5 leading-none">
                      ${space.price ?? space.taxAmount}
                    </span>
                  )}
                </div>
              )}
            </button>
          );
        })}

        {/* CENTER BOARD SQUARE — strictly flat opaque #C7E5CB, framed by #000000 grid borders */}
        <div
          data-testid="monopoly-center-square"
          style={{ gridRow: '2 / 11', gridColumn: '2 / 11' }}
          className="relative bg-[#C7E5CB] text-[#000000] p-1.5 sm:p-3.5 md:p-4 flex flex-col items-center justify-between overflow-hidden"
        >
          {/* Top Center: Community Chest Deck + Classic MONOPOLY Banner + Chance Deck */}
          <div className="relative z-10 w-full flex items-start justify-between gap-1 sm:gap-2">
            <CommunityChestDeckPile
              className="-rotate-6 origin-top-left mt-0.5 ml-0.5"
              label={lang === 'ar' ? 'صندوق' : lang === 'fr' ? 'Caisse' : 'Chest'}
            />

            <div className="min-w-0 flex-1 flex flex-col items-center text-center pt-0.5">
              <div className="inline-flex items-center px-2.5 sm:px-4 py-0.5 sm:py-1 bg-[#EE1C25] text-[#FFFFFF] border-[1.5px] sm:border-2 border-[#000000]">
                <span className="font-deed-serif text-[10px] sm:text-sm md:text-base font-black tracking-[0.18em] uppercase leading-none">
                  MONOPOLY
                </span>
              </div>
              {activePlayer && (
                <div
                  data-testid="monopoly-center-turn"
                  dir={t.dir}
                  className="mt-1 inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 bg-[#FFFFFF] border-[1.5px] border-[#000000] text-[8.5px] sm:text-xs font-extrabold text-[#000000] max-w-full"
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

          {/* Middle Center: Card Reminder + Dual 3D Dice + Primary Turn Action Button */}
          <div
            dir={t.dir}
            className="relative z-10 w-full max-w-[232px] sm:max-w-[300px] flex flex-col items-center gap-1 sm:gap-2 my-auto"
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
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  data-testid="monopoly-last-card"
                  onClick={onReplayCard}
                  className={`w-full px-2 py-1 sm:px-2.5 sm:py-1.5 border-[1.5px] border-[#000000] text-center cursor-pointer ${
                    revealedCard.deck === 'chance'
                      ? 'bg-[#FFF200] text-[#000000]'
                      : 'bg-[#A3D6F5] text-[#000000]'
                  }`}
                >
                  <p className="text-[9px] sm:text-xs font-black leading-tight truncate">
                    {revealedCard.deck === 'chance' ? t.monoChanceLabel : t.monoChestLabel} ·{' '}
                    {localized.title}
                  </p>
                  <p className="text-[8px] sm:text-[10px] font-bold line-clamp-1 sm:line-clamp-2 leading-tight mt-0.5">
                    {localized.description}
                  </p>
                </motion.button>
              );
            })()}

            {/* Selectable 3D Cube Dual Dice (Simple / Girly / Golden) */}
            <div dir="ltr" className="flex items-center justify-center gap-3.5 sm:gap-5 py-1">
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
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                data-testid="monopoly-dice-total"
                className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-[#FFFFFF] border-[1.5px] border-[#000000] text-[10px] sm:text-xs font-black text-[#000000] tabular-nums"
              >
                <span>{state.dice[0] + state.dice[1]}</span>
                {state.dice[0] === state.dice[1] && (
                  <span className="inline-flex items-center gap-0.5 text-[#EE1C25]">
                    <Sparkles className="w-3 h-3" />
                    <span>2×</span>
                  </span>
                )}
              </motion.span>
            )}

            {!hideCenterActions && localPlayer && (
              <div className="w-full flex flex-col items-center gap-1">
                {myDebt ? (
                  <div className="w-full bg-[#FFFFFF] border-[1.5px] border-[#000000] p-1.5 space-y-1 text-center">
                    {localPlayer.cash >= myDebt.amount ? (
                      <button
                        type="button"
                        data-testid="monopoly-pay-debt-btn"
                        onClick={onPayDebt}
                        className="w-full min-h-[34px] sm:min-h-[38px] bg-[#11A64A] hover:bg-[#0E8D3E] text-[#FFFFFF] border-[1.5px] border-[#000000] text-[11px] sm:text-xs font-black cursor-pointer"
                      >
                        {t.monoPayDebtBtn} (${myDebt.amount})
                      </button>
                    ) : (
                      <div className="grid grid-cols-2 gap-1">
                        <button
                          type="button"
                          onClick={onOpenProperties}
                          className="min-h-[32px] inline-flex items-center justify-center gap-1 bg-[#FFFFFF] border-[1.5px] border-[#000000] text-[#000000] text-[10.5px] sm:text-xs font-black cursor-pointer"
                        >
                          <Briefcase className="w-3.5 h-3.5 text-[#F48C16]" />
                          <span>{t.monoPropertiesBtn}</span>
                        </button>
                        <button
                          type="button"
                          data-testid="monopoly-bankrupt-btn"
                          onClick={onDeclareBankruptcy}
                          className="min-h-[32px] inline-flex items-center justify-center gap-1 bg-[#EE1C25] text-[#FFFFFF] border-[1.5px] border-[#000000] text-[10.5px] sm:text-xs font-black cursor-pointer"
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
                      <div className="w-full flex flex-wrap items-center justify-center gap-1">
                        <button
                          type="button"
                          data-testid="monopoly-jail-pay-btn"
                          disabled={isBusy || localPlayer.cash < MONOPOLY_JAIL_FINE}
                          onClick={onPayJailFine}
                          className="px-2 py-0.5 text-[10px] sm:text-xs font-black bg-[#FFF200] border-[1.5px] border-[#000000] text-[#000000] cursor-pointer disabled:opacity-50"
                        >
                          {t.monoPayFineBtn}
                        </button>
                        {localPlayer.getOutOfJailCards > 0 && (
                          <button
                            type="button"
                            data-testid="monopoly-jail-card-btn"
                            disabled={isBusy}
                            onClick={onUseJailCard}
                            className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] sm:text-xs font-black bg-[#FFFFFF] text-[#000000] border-[1.5px] border-[#000000] cursor-pointer"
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
                      className={`w-full max-w-[196px] sm:max-w-[220px] min-h-[36px] sm:min-h-[42px] px-3 sm:px-4 py-1.5 border-[1.5px] sm:border-2 border-[#000000] text-[11px] sm:text-sm font-black uppercase tracking-wide inline-flex items-center justify-center gap-1.5 transition-transform active:translate-y-[1px] ${
                        isBusy
                          ? 'bg-[#FFFFFF] text-[#000000] cursor-wait'
                          : 'bg-[#EE1C25] hover:bg-[#D4161E] text-[#FFFFFF] cursor-pointer'
                      }`}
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
                    className="w-full max-w-[196px] sm:max-w-[220px] min-h-[36px] sm:min-h-[42px] px-3 sm:px-4 py-1.5 bg-[#000000] hover:bg-[#1F242D] text-[#FFFFFF] border-[1.5px] sm:border-2 border-[#000000] text-[11px] sm:text-sm font-black uppercase tracking-wide inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-4 h-4 shrink-0" />
                    <span>{t.monoEndTurnBtn}</span>
                  </button>
                ) : (
                  <div
                    data-testid="monopoly-turn-status"
                    className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 bg-[#FFFFFF] border-[1.5px] border-[#000000] text-[10px] sm:text-xs font-black text-[#000000] max-w-full truncate"
                  >
                    {state.phase === 'GAME_OVER' ? (
                      <>
                        <Trophy className="w-3.5 h-3.5 text-[#F48C16] shrink-0" />
                        <span className="truncate">{t.monoWinnerTitle}</span>
                      </>
                    ) : isBusy ? (
                      <>
                        <Dices className="w-3.5 h-3.5 text-[#EE1C25] shrink-0" />
                        <span className="truncate">{t.monoRollingBtn}</span>
                      </>
                    ) : isAIMode && state.turn !== 'host' ? (
                      <>
                        <Bot className="w-3.5 h-3.5 text-[#0066B3] shrink-0" />
                        <span className="truncate">
                          {t.monoWaitingFor} {activePlayer?.name}
                        </span>
                      </>
                    ) : (
                      <>
                        <Clock className="w-3.5 h-3.5 text-[#0066B3] shrink-0" />
                        <span className="truncate">
                          {t.monoWaitingFor} {activePlayer?.name}
                        </span>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Bottom Center Event Banner — flat crisp white with #000000 border & text */}
          <div dir={t.dir} className="relative z-10 w-full flex flex-col items-center">
            <div
              data-testid="monopoly-event-banner"
              className="w-full bg-[#FFFFFF] border-[1.5px] border-[#000000] px-2 py-1 sm:py-1.5 text-center"
            >
              <p className="text-[9px] sm:text-xs font-bold text-[#000000] line-clamp-2 leading-snug">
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
                      ? { y: [0, -10, 0], scale: [1, 1.15, 1] }
                      : { y: 0, scale: isMoving ? 1.1 : 1 }
                  }
                  transition={{ duration: MONOPOLY_STEP_MS / 1000, ease: [0.22, 1, 0.36, 1] }}
                  aria-label={player.name}
                  className="w-6 h-6 sm:w-8 sm:h-8 md:w-9 md:h-9"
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
