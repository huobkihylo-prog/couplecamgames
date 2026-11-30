import { useEffect, useMemo, useRef, useState } from 'react';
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
  MONOPOLY_DICE_EASING,
  MONOPOLY_DICE_ROLL_MS,
  MONOPOLY_STEP_MS,
  MONOPOLY_TELEPORT_MS,
} from '../../game/monopolyAnimation';
import { getDieFaceAngle } from '../../game/parchisiAnimation';
import type {
  MonopolyLastCard,
  MonopolyPlayerId,
  MonopolyState,
} from '../../game/monopolyTypes';
import {
  computeMonopolyDieRotation3D,
  getLocalizedCardCopy,
  type MonopolyDieRotation3D,
} from './monopolyArtMeta';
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

interface MonopolyBoardProps {
  state: MonopolyState;
  displayPositions: Record<MonopolyPlayerId, number>;
  movingPlayerId: MonopolyPlayerId | null;
  stepHopTick: number;
  isTeleportStep: boolean;
  localPlayerId: MonopolyPlayerId;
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

const PIP_LAYOUTS: Record<number, readonly [number, number][]> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

const FACE_TRANSFORMS: readonly { face: number; transform: string }[] = [
  { face: 1, transform: 'rotateY(0deg) translateZ(var(--die-half))' },
  { face: 6, transform: 'rotateY(180deg) translateZ(var(--die-half))' },
  { face: 2, transform: 'rotateY(90deg) translateZ(var(--die-half))' },
  { face: 5, transform: 'rotateY(-90deg) translateZ(var(--die-half))' },
  { face: 3, transform: 'rotateX(90deg) translateZ(var(--die-half))' },
  { face: 4, transform: 'rotateX(-90deg) translateZ(var(--die-half))' },
];

function MonopolyDieFaceSvg({ face }: { face: number }) {
  const pips = PIP_LAYOUTS[face] ?? PIP_LAYOUTS[1];
  const pipFill = face === 1 || face === 6 ? '#D92D20' : '#1F242D';

  return (
    <svg viewBox="0 0 100 100" className="w-full h-full pointer-events-none" aria-hidden="true">
      {pips.map(([cx, cy], idx) => (
        <g key={idx}>
          {/* Subtle recessed bowl rim highlight */}
          <circle cx={cx + 0.8} cy={cy + 1.1} r="9.8" fill="#FFFFFF" opacity="0.65" />
          {/* Deep carved pip */}
          <circle cx={cx} cy={cy} r="9.4" fill={pipFill} />
          {/* Top-left inner depth crescent */}
          <circle cx={cx - 2.1} cy={cy - 2.1} r="2.2" fill="#FFFFFF" opacity="0.22" />
        </g>
      ))}
    </svg>
  );
}

/**
 * True 6-face 3D Monopoly Die:
 * - Persists its cube DOM node across rolls (no React key remount!) so CSS transform smoothly rotates on X/Y/Z.
 * - Rests at an authentic isometric 3D tilt (.monopoly-die-stage) with a separate ground shadow (no filter flattening).
 */
function MonopolyDie3D({
  value,
  rollSeq,
  rolling,
  variant,
}: {
  value: number;
  rollSeq: number;
  rolling: boolean;
  variant: 'a' | 'b';
}) {
  const safeFace = Math.max(1, Math.min(6, Math.round(value)));
  const [rotation, setRotation] = useState<MonopolyDieRotation3D>(() => ({
    ...getDieFaceAngle(safeFace),
    z: 0,
  }));
  const [transitionMs, setTransitionMs] = useState<number>(0);
  const [bounceParity, setBounceParity] = useState<0 | 1>(0);
  const [hasRolled, setHasRolled] = useState<boolean>(false);
  const rotRef = useRef<MonopolyDieRotation3D>(rotation);
  const handledSeqRef = useRef<number>(rollSeq);

  useEffect(() => {
    if (rollSeq <= 0) {
      handledSeqRef.current = 0;
      const base: MonopolyDieRotation3D = { ...getDieFaceAngle(safeFace), z: 0 };
      rotRef.current = base;
      setTransitionMs(0);
      setHasRolled(false);
      setRotation(base);
      return;
    }
    if (rollSeq === handledSeqRef.current) return;
    handledSeqRef.current = rollSeq;

    const nextRot = computeMonopolyDieRotation3D(rotRef.current, safeFace, variant, rollSeq);
    rotRef.current = nextRot;
    setTransitionMs(MONOPOLY_DICE_ROLL_MS);
    setHasRolled(true);
    setBounceParity((prev) => (prev === 0 ? 1 : 0));
    setRotation(nextRot);
  }, [rollSeq, safeFace, variant]);

  const arcClass = hasRolled ? `monopoly-die-arc-${variant}-${bounceParity}` : '';
  const shadowClass = hasRolled ? `monopoly-die-shadow-${bounceParity}` : '';

  return (
    <div
      data-testid={`monopoly-die-${variant}`}
      data-die-value={safeFace}
      data-rolling={rolling ? 'true' : 'false'}
      data-roll-seq={rollSeq}
      className="monopoly-die-scene shrink-0"
    >
      {/* Dynamic ground shadow decoupled from preserve-3d so WebKit/Chromium never flattens the 3D cube */}
      <div aria-hidden="true" className={`monopoly-die-shadow ${shadowClass}`} />

      {/* Subtle isometric stage tilt so beveled 3D sides stay visible even when settled */}
      <div className={`monopoly-die-stage monopoly-die-stage--${variant}`}>
        <div className={`monopoly-die-lift ${arcClass}`}>
          <div
            data-testid={`monopoly-die-cube-${variant}`}
            className="monopoly-die-cube"
            style={{
              transform: `rotateX(${rotation.x}deg) rotateY(${rotation.y}deg) rotateZ(${rotation.z}deg)`,
              transition:
                transitionMs > 0
                  ? `transform ${transitionMs}ms ${MONOPOLY_DICE_EASING}`
                  : 'none',
            }}
          >
            <div className="monopoly-die-core" style={{ transform: 'rotateY(0deg)' }} />
            <div className="monopoly-die-core" style={{ transform: 'rotateY(90deg)' }} />
            <div className="monopoly-die-core" style={{ transform: 'rotateX(90deg)' }} />
            {FACE_TRANSFORMS.map(({ face, transform }) => (
              <div key={face} className="monopoly-die-face" style={{ transform }}>
                <MonopolyDieFaceSvg face={face} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function MonopolyBoard({
  state,
  displayPositions,
  movingPlayerId,
  stepHopTick,
  isTeleportStep,
  localPlayerId,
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
  const coords = useMemo(() => MONOPOLY_SPACES.map((s) => getBoardGridCoord(s.index)), []);

  const isMyTurn = state.turn === localPlayerId;
  const localPlayer = state.players[localPlayerId];
  const activePlayer = state.players[state.turn];
  const activeAccent = state.turn === 'host' ? '#FF6B57' : '#7C5CFC';
  const diceVals: [number, number] = state.dice ?? [1, 1];

  const hostCoord = coords[displayPositions.host] ?? coords[0];
  const guestCoord = coords[displayPositions.guest] ?? coords[0];
  const sameSpace = displayPositions.host === displayPositions.guest;

  const myDebt =
    state.phase === 'RAISE_FUNDS' && state.debt?.debtor === localPlayerId ? state.debt : null;

  const hostIsMoving = movingPlayerId === 'host';
  const guestIsMoving = movingPlayerId === 'guest';

  // Position tokens slightly lower when resting on GO (0) so "DÉPART +$200" stays 100% readable
  const hostGoOffsetY = displayPositions.host === 0 ? 2.0 : 0;
  const guestGoOffsetY = displayPositions.guest === 0 ? 2.0 : 0;

  return (
    <div
      dir="ltr"
      data-testid="monopoly-board"
      className="relative w-full h-full aspect-square max-w-full max-h-full rounded-2xl sm:rounded-3xl bg-[#EDE6DA] border-2 border-[#D4C8B6] shadow-[0_18px_46px_rgba(31,36,45,0.14)] p-[3px] sm:p-1.5 select-none overflow-hidden"
    >
      {/* 11×11 Real-World Clockwise Monopoly Perimeter Grid (strictly LTR so 0=BR, 10=BL, 20=TL, 30=TR) */}
      <div
        dir="ltr"
        className="relative w-full h-full grid gap-[1px] bg-[#C9BEAC] rounded-xl sm:rounded-2xl overflow-hidden"
        style={{
          gridTemplateColumns: '1.45fr repeat(9, 1fr) 1.45fr',
          gridTemplateRows: '1.45fr repeat(9, 1fr) 1.45fr',
        }}
      >
        {/* 40 Board Spaces */}
        {MONOPOLY_SPACES.map((space) => {
          const coord = coords[space.index];
          const key = String(space.index);
          const owner = state.ownership[key];
          const houses = state.houses[key] ?? 0;
          const isMortgaged = Boolean(state.mortgaged[key]);
          const groupMeta = space.colorGroup ? COLOR_GROUP_META[space.colorGroup] : null;
          const isCorner = coord.side === 'corner';
          const isVerticalColumn = coord.side === 'left' || coord.side === 'right';
          const isCurrentActivePos =
            displayPositions[state.turn] === space.index && state.phase !== 'GAME_OVER';

          // Strictly physical inner-facing color band (top for bottom row, right for left col, bottom for top row, left for right col)
          const innerEdge = getInnerColorBandEdge(coord.side);
          const bandClass =
            innerEdge === 'top'
              ? 'top-0 left-0 right-0 h-[23%] flex-row'
              : innerEdge === 'bottom'
                ? 'bottom-0 left-0 right-0 h-[23%] flex-row'
                : innerEdge === 'right'
                  ? 'right-0 top-0 bottom-0 w-[21%] flex-col'
                  : 'left-0 top-0 bottom-0 w-[21%] flex-col';

          // Physical inner padding away from the color band so text NEVER overlaps the color stripe
          const contentPaddingClass = !groupMeta
            ? 'px-0.5'
            : innerEdge === 'top'
              ? 'pt-[25%] px-[2px]'
              : innerEdge === 'bottom'
                ? 'pb-[25%] px-[2px]'
                : innerEdge === 'right'
                  ? 'pr-[23%] pl-[2px]'
                  : 'pl-[23%] pr-[2px]';

          // Owner indicator dot placed on the outer corner away from the inner color band
          const ownerDotPosClass =
            coord.side === 'bottom'
              ? 'bottom-0.5 right-0.5'
              : coord.side === 'top'
                ? 'top-0.5 left-0.5'
                : coord.side === 'left'
                  ? 'top-0.5 left-0.5'
                  : 'top-0.5 right-0.5';

          const ownerRingColor =
            owner === 'host' ? '#FF6B57' : owner === 'guest' ? '#7C5CFC' : undefined;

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
              title={`${space.name}${space.price ? ` ($${space.price})` : ''}`}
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
              {/* Authentic Inner-Facing Street Color Band + Isometric SVG Houses / Hotel */}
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

              {/* Owner Badge Dot */}
              {ownerRingColor && (
                <span
                  style={{ backgroundColor: ownerRingColor }}
                  className={`absolute ${ownerDotPosClass} w-2 h-2 sm:w-2.5 sm:h-2.5 md:w-3 md:h-3 rounded-full border border-white shadow-xs z-10`}
                />
              )}

              {/* Mortgaged Mini Diagonal Tag */}
              {isMortgaged && (
                <span className="absolute bottom-0.5 left-0.5 px-0.5 rounded-[2px] border border-[#D92D20]/80 bg-[#FFFDF9]/90 text-[#D92D20] text-[5.5px] sm:text-[7.5px] font-black leading-none z-10 -rotate-6">
                  HYP
                </span>
              )}

              {/* CORNER 0: GO / DÉPART — Coral stylized arrow pointing left + "+$200" badge */}
              {space.index === 0 ? (
                <div className="w-full h-full flex flex-col items-center justify-start pt-0.5 sm:pt-1.5 px-0.5 bg-gradient-to-br from-[#FFFDF9] to-[#F2FAF3]">
                  <span className="font-deed-serif text-[7.5px] sm:text-[11px] md:text-[12.5px] font-extrabold tracking-wide text-[#1F242D] uppercase leading-none">
                    DÉPART
                  </span>
                  <span className="mt-0.5 px-1 sm:px-1.5 py-[1px] rounded-full bg-[#DCFCE7] border border-[#86EFAC] text-[6px] sm:text-[8.5px] md:text-[9.5px] font-black text-[#15803D] tabular-nums leading-none">
                    +$200
                  </span>
                  <GoArrowSvg className="w-[80%] h-3 sm:h-4 md:h-5 mt-0.5" />
                </div>
              ) : space.index === 10 ? (
                /* CORNER 10: PRISON / SIMPLE VISITE — Pastel orange upper-right cell with bars + outer L-zone */
                <div className="relative w-full h-full bg-[#FFFDF9]">
                  {/* Upper-right pastel orange cell with drawn SVG bars */}
                  <div className="absolute top-0 right-0 w-[68%] h-[68%] p-[2px] sm:p-1 flex flex-col items-center justify-center bg-[#FFF2E4] border-b border-l border-[#E6B88A]">
                    <JailCornerCellSvg className="w-[82%] h-[78%]" />
                    <span className="text-[5px] sm:text-[7.5px] font-black uppercase tracking-wider text-[#9A3412] leading-none mt-[1px]">
                      PRISON
                    </span>
                  </div>
                  {/* Cleanly traced L-shaped Simple Visite outer zone */}
                  <span className="absolute left-[2px] sm:left-1 top-[34%] -translate-y-1/2 -rotate-90 origin-center text-[4.8px] sm:text-[7px] font-extrabold uppercase tracking-wider text-[#64748B] whitespace-nowrap leading-none">
                    Simple
                  </span>
                  <span className="absolute bottom-[2px] sm:bottom-1 left-[58%] -translate-x-1/2 text-[5px] sm:text-[7.2px] font-extrabold uppercase tracking-wider text-[#64748B] whitespace-nowrap leading-none">
                    Visite
                  </span>
                </div>
              ) : (
                /* ALL OTHER 38 SPACES (Streets, Railroads, Utilities, Taxes, Chance, Chest, Free Parking, Go To Jail) */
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
                    {space.index === 20
                      ? 'PARC GRATUIT'
                      : space.index === 30
                        ? 'ALLEZ EN PRISON'
                        : space.type === 'community_chest'
                          ? 'Caisse'
                          : space.shortName}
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

        {/* CENTER BOARD ARENA (Rows 2..10, Cols 2..10) — Soft Sage/Cream Textured Luxury Surface */}
        <div
          style={{ gridRow: '2 / 11', gridColumn: '2 / 11' }}
          className="relative monopoly-board-paper p-2 sm:p-4 md:p-5 flex flex-col items-center justify-between overflow-hidden"
        >
          {/* Fine double interior board border frame */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[5px] sm:inset-2.5 rounded-lg sm:rounded-xl border border-[#C7D4C3] shadow-[inset_0_0_0_2px_rgba(255,253,249,0.55)]"
          />

          {/* Subtle Diagonal Luxury Cream & Coral "MONOPOLY" Cartouche (strictly non-obstructing behind controls) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
          >
            <div className="-rotate-22 opacity-[0.13] sm:opacity-[0.17] px-5 py-1.5 sm:px-8 sm:py-2.5 rounded-2xl border-2 border-[#FF6B57] bg-[#FFFDF9] shadow-xs">
              <div className="rounded-xl border border-[#FF6B57]/60 px-3 py-0.5 sm:px-5 sm:py-1">
                <span className="font-deed-serif text-lg sm:text-3xl md:text-4xl font-extrabold tracking-[0.22em] text-[#FF6B57] uppercase whitespace-nowrap">
                  MONOPOLY
                </span>
              </div>
            </div>
          </div>

          {/* Top Center: Tilted Illustrated Community Chest Pile + Modern Cartouche & Turn Status + Tilted Chance Pile */}
          <div className="relative z-10 w-full flex items-start justify-between gap-1 sm:gap-2">
            {/* Tilted Community Chest Deck Pile */}
            <CommunityChestDeckPile className="-rotate-6 origin-top-left mt-0.5 ml-0.5" />

            {/* Modern Cream & Coral MONOPOLY Emblem + Live Turn Pill */}
            <div className="min-w-0 flex-1 flex flex-col items-center text-center pt-0.5">
              <div className="inline-flex items-center px-2.5 sm:px-4 py-0.5 sm:py-1 rounded-lg sm:rounded-xl bg-[#FF6B57] text-[#FFFDF9] border-2 border-[#FFFDF9] shadow-[0_4px_12px_rgba(255,107,87,0.28)]">
                <span className="font-deed-serif text-[10px] sm:text-sm md:text-base font-extrabold tracking-[0.18em] uppercase leading-none">
                  MONOPOLY
                </span>
              </div>
              <div
                data-testid="monopoly-center-turn"
                className="mt-1 inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-0.5 rounded-full bg-[#FFFDF9]/95 border border-[#DFD6C7] text-[9px] sm:text-xs font-extrabold text-[#1F242D] shadow-2xs max-w-full"
              >
                <span className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0">
                  <MonopolyTokenSvg token={activePlayer.token} accentColor={activeAccent} />
                </span>
                <span className="truncate">
                  {state.phase === 'GAME_OVER'
                    ? 'Partie terminée'
                    : isMyTurn
                      ? 'À ton tour'
                      : `Tour de ${activePlayer.name}`}
                </span>
              </div>
            </div>

            {/* Tilted Chance Deck Pile */}
            <ChanceDeckPile className="rotate-6 origin-top-right mt-0.5 mr-0.5" />
          </div>

          {/* Middle Center: Compact Drawn Card Reminder + Smooth 3D Dual Dice + Primary Turn Action */}
          <div className="relative z-10 w-full max-w-[232px] sm:max-w-[310px] flex flex-col items-center gap-1.5 sm:gap-2.5 my-auto">
            {revealedCard && (() => {
              const localized = getLocalizedCardCopy(revealedCard);
              return (
                <motion.button
                  type="button"
                  key={revealedCard.id}
                  initial={{ opacity: 0, y: 6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  data-testid="monopoly-last-card"
                  onClick={onReplayCard}
                  title="Revoir la carte en 3D"
                  className={`w-full rounded-xl sm:rounded-2xl px-2.5 py-1 sm:px-3 sm:py-1.5 border text-center shadow-2xs transition-all hover:shadow-sm cursor-pointer ${
                    revealedCard.deck === 'chance'
                      ? 'monopoly-luxury-linen-chance border-[#FDBA74] text-[#9A3412]'
                      : 'monopoly-luxury-linen-chest border-[#93C5FD] text-[#1E40AF]'
                  }`}
                >
                  <p className="font-deed-serif text-[9.5px] sm:text-xs font-extrabold leading-tight truncate">
                    {revealedCard.deck === 'chance' ? 'Chance · ' : 'Caisse · '}
                    {localized.title}
                  </p>
                  <p className="text-[8.5px] sm:text-[10.5px] font-semibold opacity-90 line-clamp-1 sm:line-clamp-2 leading-tight mt-0.5">
                    {localized.description}
                  </p>
                </motion.button>
              );
            })()}

            {/* 1000ms Smooth Decelerating True 3D Dual Dice */}
            <div className="flex items-center justify-center gap-4 sm:gap-6 py-2">
              <MonopolyDie3D
                value={diceVals[0]}
                rollSeq={state.diceRollSeq}
                rolling={isRolling}
                variant="a"
              />
              <MonopolyDie3D
                value={diceVals[1]}
                rollSeq={state.diceRollSeq}
                rolling={isRolling}
                variant="b"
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
                <span>Total : {state.dice[0] + state.dice[1]}</span>
                {state.dice[0] === state.dice[1] && (
                  <span className="inline-flex items-center gap-0.5 text-[#FF6B57]">
                    <Sparkles className="w-3 h-3" />
                    <span>Double !</span>
                  </span>
                )}
              </motion.span>
            )}

            {/* Primary Turn Action Buttons (optional when moved to ergonomic bottom dock) */}
            {!hideCenterActions && (
            <div className="w-full flex flex-col items-center gap-1.5">
              {myDebt ? (
                <div className="w-full rounded-xl sm:rounded-2xl bg-[#FEF2F2] border border-[#FECACA] p-2 space-y-1.5 text-center">
                  <p className="text-[10px] sm:text-xs font-extrabold text-[#B91C1C]">
                    Dette : ${myDebt.amount}
                  </p>
                  {localPlayer.cash >= myDebt.amount ? (
                    <button
                      type="button"
                      data-testid="monopoly-pay-debt-btn"
                      onClick={onPayDebt}
                      className="w-full min-h-[36px] sm:min-h-[40px] rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-extrabold shadow-xs cursor-pointer"
                    >
                      Payer ${myDebt.amount}
                    </button>
                  ) : (
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={onOpenProperties}
                        className="min-h-[34px] inline-flex items-center justify-center gap-1 rounded-xl bg-white border border-[#EAE4DC] text-[#1F242D] text-[10px] sm:text-xs font-extrabold cursor-pointer"
                      >
                        <Briefcase className="w-3.5 h-3.5 text-[#D97706]" />
                        <span>Biens</span>
                      </button>
                      <button
                        type="button"
                        data-testid="monopoly-bankrupt-btn"
                        onClick={onDeclareBankruptcy}
                        className="min-h-[34px] inline-flex items-center justify-center gap-1 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[10px] sm:text-xs font-extrabold cursor-pointer"
                      >
                        <Flag className="w-3.5 h-3.5" />
                        <span>Faillite</span>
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
                        className={`px-2.5 py-1 rounded-xl text-[10px] sm:text-xs font-extrabold border transition-colors ${
                          !isBusy && localPlayer.cash >= MONOPOLY_JAIL_FINE
                            ? 'bg-[#FFFDF9] hover:bg-[#FEF6DC] border-[#F3E3BE] text-[#B45309] cursor-pointer'
                            : 'bg-[#EAE4DC] text-[#9CA3AF] border-[#EAE4DC] cursor-not-allowed'
                        }`}
                      >
                        Payer ${MONOPOLY_JAIL_FINE}
                      </button>
                      {localPlayer.getOutOfJailCards > 0 && (
                        <button
                          type="button"
                          data-testid="monopoly-jail-card-btn"
                          disabled={isBusy}
                          onClick={onUseJailCard}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10px] sm:text-xs font-extrabold bg-[#E6F6EF] hover:bg-[#D1F2E4] text-[#15803D] border border-[#BBF7D0] cursor-pointer"
                        >
                          <JailFreeKeySvg className="w-3.5 h-3.5" />
                          <span>Carte Prison</span>
                        </button>
                      )}
                    </div>
                  )}
                  <button
                    type="button"
                    data-testid="monopoly-roll-btn"
                    disabled={isBusy}
                    onClick={onRollDice}
                    className={`w-full max-w-[196px] sm:max-w-[224px] min-h-[38px] sm:min-h-[46px] px-4 py-1.5 sm:py-2 rounded-2xl text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                      isBusy
                        ? 'bg-[#EAE4DC] text-[#6B7280] cursor-wait'
                        : 'btn-shine bg-[#FF6B57] hover:bg-[#F25743] text-white shadow-[0_8px_20px_rgba(255,107,87,0.38)] hover:-translate-y-0.5 cursor-pointer'
                    }`}
                  >
                    <Dices className="w-4 h-4 shrink-0" />
                    <span>
                      {isRolling
                        ? 'Lancer en cours…'
                        : isBusy
                          ? 'Déplacement…'
                          : localPlayer.inJail
                            ? `Double (${localPlayer.jailTurns + 1}/3)`
                            : state.extraRollPending
                              ? 'Rejouer (Double !)'
                              : 'Lancer les dés'}
                    </span>
                  </button>
                </>
              ) : isMyTurn && state.phase === 'MANAGE_TURN' && !isBusy ? (
                <button
                  type="button"
                  data-testid="monopoly-end-turn-btn"
                  disabled={isBusy}
                  onClick={onEndTurn}
                  className="w-full max-w-[196px] sm:max-w-[224px] min-h-[38px] sm:min-h-[46px] px-4 py-1.5 sm:py-2 rounded-2xl text-xs sm:text-sm font-extrabold bg-[#1F242D] hover:bg-[#313846] text-white shadow-md inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <Check className="w-4 h-4 shrink-0" />
                  <span>Fin du tour</span>
                </button>
              ) : (
                <div
                  data-testid="monopoly-turn-status"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFFDF9]/95 border border-[#DFD6C7] text-[10px] sm:text-xs font-extrabold text-[#5B21B6] shadow-2xs text-center"
                >
                  {state.phase === 'GAME_OVER' ? (
                    <>
                      <Trophy className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                      <span>Partie terminée !</span>
                    </>
                  ) : isBusy ? (
                    <>
                      <Dices className="w-3.5 h-3.5 text-[#FF6B57] shrink-0" />
                      <span>{isRolling ? 'Lancer des dés…' : 'Déplacement en cours…'}</span>
                    </>
                  ) : isAIMode && state.turn === 'guest' ? (
                    <>
                      <Bot className="w-3.5 h-3.5 text-[#7C5CFC] shrink-0" />
                      <span>{activePlayer.name} joue…</span>
                    </>
                  ) : (
                    <>
                      <Clock className="w-3.5 h-3.5 text-[#7C5CFC] shrink-0" />
                      <span>Tour de {activePlayer.name}…</span>
                    </>
                  )}
                </div>
              )}
            </div>
            )}
          </div>

          {/* Bottom Center: Clear Last Event Banner + Deed Hint */}
          <div className="relative z-10 w-full flex flex-col items-center gap-0.5">
            <div
              data-testid="monopoly-event-banner"
              className="w-full rounded-xl bg-[#FFFDF9]/94 border border-[#DFD6C7] px-2.5 py-1 sm:py-1.5 text-center shadow-2xs"
            >
              <p className="text-[9.5px] sm:text-xs font-bold text-[#1F242D] line-clamp-2 leading-snug">
                {revealedEventText}
              </p>
            </div>
            <p className="hidden sm:block text-[9.5px] font-semibold text-[#4B5563]">
              Touche une case pour afficher son Titre de Propriété
            </p>
          </div>
        </div>

        {/* ANIMATED SCULPTED 3D-RELIEF PLAYER TOKENS OVERLAY */}
        <div className="pointer-events-none absolute inset-0 z-20">
          {/* Host Sculpted Token */}
          <motion.div
            data-testid="monopoly-token-host"
            data-position={displayPositions.host}
            animate={{
              left: `${hostCoord.xPct + (sameSpace ? -1.6 : 0)}%`,
              top: `${hostCoord.yPct + hostGoOffsetY + (sameSpace ? -1.1 : 0)}%`,
            }}
            transition={{
              duration: hostIsMoving
                ? (isTeleportStep ? MONOPOLY_TELEPORT_MS : MONOPOLY_STEP_MS * 0.92) / 1000
                : 0.25,
              ease: [0.22, 1, 0.36, 1],
            }}
            style={{ zIndex: hostIsMoving ? 40 : 30 }}
            className="absolute -translate-x-1/2 -translate-y-1/2"
          >
            <motion.div
              key={hostIsMoving && !isTeleportStep ? `host-hop-${stepHopTick}` : 'host-rest'}
              animate={
                hostIsMoving && !isTeleportStep
                  ? { y: [0, -12, 0], scale: [1, 1.18, 1] }
                  : { y: 0, scale: hostIsMoving ? 1.12 : 1 }
              }
              transition={{ duration: MONOPOLY_STEP_MS / 1000, ease: [0.22, 1, 0.36, 1] }}
              aria-label={state.players.host.name}
              className="w-7 h-7 sm:w-9 sm:h-9 md:w-11 md:h-11 drop-shadow-[0_4px_7px_rgba(31,36,45,0.28)]"
            >
              <MonopolyTokenSvg token={state.players.host.token} accentColor="#FF6B57" />
            </motion.div>
          </motion.div>

          {/* Guest / AI Sculpted Token */}
          <motion.div
            data-testid="monopoly-token-guest"
            data-position={displayPositions.guest}
            animate={{
              left: `${guestCoord.xPct + (sameSpace ? 1.6 : 0)}%`,
              top: `${guestCoord.yPct + guestGoOffsetY + (sameSpace ? 1.1 : 0)}%`,
            }}
            transition={{
              duration: guestIsMoving
                ? (isTeleportStep ? MONOPOLY_TELEPORT_MS : MONOPOLY_STEP_MS * 0.92) / 1000
                : 0.25,
              ease: [0.22, 1, 0.36, 1],
            }}
            style={{ zIndex: guestIsMoving ? 40 : 30 }}
            className="absolute -translate-x-1/2 -translate-y-1/2"
          >
            <motion.div
              key={guestIsMoving && !isTeleportStep ? `guest-hop-${stepHopTick}` : 'guest-rest'}
              animate={
                guestIsMoving && !isTeleportStep
                  ? { y: [0, -12, 0], scale: [1, 1.18, 1] }
                  : { y: 0, scale: guestIsMoving ? 1.12 : 1 }
              }
              transition={{ duration: MONOPOLY_STEP_MS / 1000, ease: [0.22, 1, 0.36, 1] }}
              aria-label={state.players.guest.name}
              className="w-7 h-7 sm:w-9 sm:h-9 md:w-11 md:h-11 drop-shadow-[0_4px_7px_rgba(31,36,45,0.28)]"
            >
              <MonopolyTokenSvg token={state.players.guest.token} accentColor="#7C5CFC" />
            </motion.div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
