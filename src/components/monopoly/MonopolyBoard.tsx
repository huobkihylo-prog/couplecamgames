import { useMemo } from 'react';
import { motion } from 'motion/react';
import {
  COLOR_GROUP_META,
  getBoardGridCoord,
  MONOPOLY_JAIL_FINE,
  MONOPOLY_SPACES,
  MONOPOLY_TOKENS,
} from '../../game/monopolyData';
import type { MonopolyPlayerId, MonopolySpace, MonopolyState } from '../../game/monopolyTypes';

interface MonopolyBoardProps {
  state: MonopolyState;
  displayPositions: Record<MonopolyPlayerId, number>;
  localPlayerId: MonopolyPlayerId;
  isRolling: boolean;
  isAnimatingMove: boolean;
  isAIMode: boolean;
  onInspectSpace: (spaceIndex: number) => void;
  onRollDice: () => void;
  onEndTurn: () => void;
  onPayJailFine: () => void;
  onUseJailCard: () => void;
  onPayDebt: () => void;
  onOpenProperties: () => void;
  onDeclareBankruptcy: () => void;
}

function DieFace({ value, rolling }: { value: number; rolling: boolean }) {
  const pips: Record<number, number[]> = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };
  const active = pips[value] ?? pips[1];

  return (
    <motion.div
      animate={
        rolling
          ? { rotate: [0, -18, 22, -14, 10, 0], scale: [1, 1.12, 0.96, 1.08, 1] }
          : { rotate: 0, scale: 1 }
      }
      transition={{ duration: 0.42, ease: 'easeOut' }}
      className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-white border-2 border-[#EAE4DC] shadow-[0_4px_12px_rgba(31,36,45,0.12)] p-1.5 grid grid-cols-3 grid-rows-3 gap-0.5 place-items-center"
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <span
          key={idx}
          className={`w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full ${
            active.includes(idx) ? 'bg-[#1F242D]' : 'bg-transparent'
          }`}
        />
      ))}
    </motion.div>
  );
}

function getSpaceIcon(space: MonopolySpace): string | null {
  switch (space.type) {
    case 'go':
      return '🏁';
    case 'jail':
      return '🚔';
    case 'free_parking':
      return '🅿️';
    case 'go_to_jail':
      return '👮';
    case 'railroad':
      return '🚂';
    case 'utility':
      return space.index === 12 ? '⚡' : '💧';
    case 'chance':
      return '❓';
    case 'community_chest':
      return '🎁';
    case 'tax':
      return '💸';
    default:
      return null;
  }
}

export function MonopolyBoard({
  state,
  displayPositions,
  localPlayerId,
  isRolling,
  isAnimatingMove,
  isAIMode,
  onInspectSpace,
  onRollDice,
  onEndTurn,
  onPayJailFine,
  onUseJailCard,
  onPayDebt,
  onOpenProperties,
  onDeclareBankruptcy,
}: MonopolyBoardProps) {
  const coords = useMemo(() => MONOPOLY_SPACES.map((s) => getBoardGridCoord(s.index)), []);

  const isMyTurn = state.turn === localPlayerId;
  const localPlayer = state.players[localPlayerId];
  const activePlayer = state.players[state.turn];
  const isBusy = isRolling || isAnimatingMove;
  const diceVals: [number, number] = state.dice ?? [1, 1];

  const hostCoord = coords[displayPositions.host] ?? coords[0];
  const guestCoord = coords[displayPositions.guest] ?? coords[0];
  const sameSpace = displayPositions.host === displayPositions.guest;

  const myDebt = state.phase === 'RAISE_FUNDS' && state.debt?.debtor === localPlayerId ? state.debt : null;

  return (
    <div
      data-testid="monopoly-board"
      className="relative w-full h-full aspect-square max-w-full max-h-full rounded-2xl sm:rounded-3xl bg-[#F3EFE8] border-2 border-[#DDD5C7] shadow-[0_12px_36px_rgba(31,36,45,0.12)] p-1 sm:p-1.5 select-none overflow-hidden"
    >
      {/* 11×11 Classic Monopoly Perimeter Grid */}
      <div
        className="relative w-full h-full grid gap-[1px] bg-[#D8D0C3] rounded-xl sm:rounded-2xl overflow-hidden"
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
          const icon = getSpaceIcon(space);
          const isCorner = coord.side === 'corner';
          const isCurrentActivePos =
            displayPositions[state.turn] === space.index && state.phase !== 'GAME_OVER';

          // Color band alignment along the INNER border facing the center of the board
          const bandClass =
            coord.side === 'bottom'
              ? 'top-0 inset-x-0 h-[24%]'
              : coord.side === 'top'
                ? 'bottom-0 inset-x-0 h-[24%]'
                : coord.side === 'left'
                  ? 'right-0 inset-y-0 w-[24%]'
                  : 'left-0 inset-y-0 w-[24%]';

          const ownerRingColor =
            owner === 'host' ? '#FF6B57' : owner === 'guest' ? '#7C5CFC' : undefined;

          return (
            <button
              key={space.index}
              type="button"
              data-testid={`monopoly-space-${space.index}`}
              onClick={() => onInspectSpace(space.index)}
              title={`${space.name}${space.price ? ` ($${space.price})` : ''}`}
              style={{
                gridRow: coord.row,
                gridColumn: coord.col,
              }}
              className={`relative flex flex-col items-center justify-center p-0.5 text-center transition-colors cursor-pointer overflow-hidden ${
                isCorner
                  ? 'bg-[#FFFDF9] hover:bg-[#FEF6DC]'
                  : isMortgaged
                    ? 'bg-[#F3ECE6] hover:bg-[#EAE1D8]'
                    : 'bg-white hover:bg-[#FFF9F2]'
              } ${isCurrentActivePos ? 'ring-2 ring-inset ring-[#FF6B57]/75 z-10' : ''}`}
            >
              {/* Classic Street Color Band */}
              {groupMeta && (
                <span
                  style={{ backgroundColor: groupMeta.hex }}
                  className={`absolute ${bandClass} flex items-center justify-center gap-[1px]`}
                >
                  {/* Houses / Hotel Indicators directly on the color bar */}
                  {houses === 5 ? (
                    <span className="px-1 rounded-xs bg-[#DC2626] text-white text-[7px] sm:text-[8px] font-black leading-tight shadow-2xs">
                      H
                    </span>
                  ) : houses > 0 ? (
                    Array.from({ length: houses }).map((_, i) => (
                      <span
                        key={i}
                        className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-xs bg-[#16A34A] border border-white/90 shadow-2xs"
                      />
                    ))
                  ) : null}
                </span>
              )}

              {/* Owner Badge Dot */}
              {ownerRingColor && (
                <span
                  style={{ backgroundColor: ownerRingColor }}
                  className="absolute top-0.5 start-0.5 w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full border border-white shadow-2xs z-10"
                />
              )}

              {/* Mortgaged Tag */}
              {isMortgaged && (
                <span className="absolute bottom-0.5 end-0.5 px-1 rounded-xs bg-[#DC2626] text-white text-[6px] sm:text-[7px] font-black leading-tight z-10">
                  M
                </span>
              )}

              {/* GO Corner Top Label (always visible above starting tokens) */}
              {space.index === 0 && (
                <span className="absolute top-0.5 inset-x-0.5 text-center text-[6.5px] sm:text-[8px] font-black tracking-tight text-[#15803D] leading-none z-10">
                  GO +$200
                </span>
              )}

              {/* Tile Content */}
              <div
                className={`relative z-0 flex flex-col items-center justify-center leading-none ${
                  coord.side === 'bottom' && groupMeta
                    ? 'pt-[24%]'
                    : coord.side === 'top' && groupMeta
                      ? 'pb-[24%]'
                      : coord.side === 'left' && groupMeta
                        ? 'pe-[24%]'
                        : coord.side === 'right' && groupMeta
                          ? 'ps-[24%]'
                          : ''
                }`}
              >
                {icon && space.index !== 0 && (
                  <span className={isCorner ? 'text-sm sm:text-lg leading-none' : 'text-[10px] sm:text-xs leading-none'}>
                    {icon}
                  </span>
                )}
                {space.index !== 0 && (
                  <span
                    className={`font-extrabold text-[#1F242D] tracking-tight break-words line-clamp-2 ${
                      isCorner
                        ? 'text-[7px] sm:text-[9px] mt-0.5 uppercase'
                        : 'text-[6px] sm:text-[8px] mt-0.5'
                    }`}
                  >
                    {space.shortName}
                  </span>
                )}
                {(space.price || space.taxAmount) && (
                  <span className="text-[6px] sm:text-[7.5px] font-bold text-[#6B7280] tabular-nums mt-0.5">
                    ${space.price ?? space.taxAmount}
                  </span>
                )}
              </div>
            </button>
          );
        })}

        {/* CENTER BOARD ARENA (Rows 2..10, Cols 2..10) */}
        <div
          style={{ gridRow: '2 / 11', gridColumn: '2 / 11' }}
          className="relative bg-gradient-to-br from-[#EAF5ED] via-[#F3F8F4] to-[#E5F2E9] p-2 sm:p-4 flex flex-col items-center justify-between overflow-hidden"
        >
          {/* Top Center: Classic Monopoly Emblem + Decks */}
          <div className="w-full flex items-start justify-between gap-1.5">
            {/* Community Chest Deck */}
            <div className="hidden sm:flex flex-col items-center px-2 py-1.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] shadow-2xs text-center">
              <span className="text-sm">🎁</span>
              <span className="text-[8px] font-extrabold uppercase tracking-wider text-[#1D4ED8]">
                Chest
              </span>
            </div>

            {/* Classic Monopoly Title Banner */}
            <div className="mx-auto text-center">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#D92D20] text-white border-2 border-white shadow-sm">
                <span className="text-xs sm:text-base font-black tracking-[0.16em] uppercase">
                  MONOPOLY
                </span>
              </div>
              <p className="mt-0.5 text-[9px] sm:text-[10px] font-bold text-[#4B5563]">
                Tap any tile to inspect Deed
              </p>
            </div>

            {/* Chance Deck */}
            <div className="hidden sm:flex flex-col items-center px-2 py-1.5 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] shadow-2xs text-center">
              <span className="text-sm">❓</span>
              <span className="text-[8px] font-extrabold uppercase tracking-wider text-[#C2410C]">
                Chance
              </span>
            </div>
          </div>

          {/* Middle Center: Drawn Card Toast (if any) + 2-Dice Tray + Action Buttons */}
          <div className="w-full max-w-[260px] sm:max-w-[300px] flex flex-col items-center gap-2 sm:gap-2.5 my-auto">
            {state.lastCard && (
              <div
                data-testid="monopoly-last-card"
                className={`w-full rounded-2xl px-2.5 py-1.5 border text-center shadow-xs ${
                  state.lastCard.deck === 'chance'
                    ? 'bg-[#FFF7ED] border-[#FDBA74] text-[#9A3412]'
                    : 'bg-[#EFF6FF] border-[#93C5FD] text-[#1E40AF]'
                }`}
              >
                <p className="text-[10px] sm:text-xs font-extrabold leading-tight">
                  {state.lastCard.deck === 'chance' ? '❓ Chance: ' : '🎁 Chest: '}
                  {state.lastCard.title}
                </p>
                <p className="text-[9px] sm:text-[10px] font-semibold opacity-90 line-clamp-2">
                  {state.lastCard.description}
                </p>
              </div>
            )}

            {/* Animated 2-Dice Tray */}
            <div className="flex items-center justify-center gap-2.5 sm:gap-3">
              <DieFace value={diceVals[0]} rolling={isRolling} />
              <DieFace value={diceVals[1]} rolling={isRolling} />
            </div>

            {state.dice && (
              <span className="px-2.5 py-0.5 rounded-full bg-white/90 border border-[#EAE4DC] text-[10px] sm:text-xs font-extrabold text-[#1F242D] tabular-nums shadow-2xs">
                Total: {state.dice[0] + state.dice[1]}
                {state.dice[0] === state.dice[1] ? ' ✨ Doubles!' : ''}
              </span>
            )}

            {/* Primary Turn Action Buttons */}
            <div className="w-full flex flex-col items-center gap-1.5">
              {myDebt ? (
                <div className="w-full rounded-2xl bg-[#FEF2F2] border border-[#FECACA] p-2 sm:p-2.5 space-y-1.5 text-center">
                  <p className="text-[10px] sm:text-xs font-extrabold text-[#B91C1C]">
                    Raise Funds: Owe ${myDebt.amount}
                  </p>
                  {localPlayer.cash >= myDebt.amount ? (
                    <button
                      type="button"
                      data-testid="monopoly-pay-debt-btn"
                      onClick={onPayDebt}
                      className="w-full min-h-[38px] rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-extrabold shadow-xs cursor-pointer"
                    >
                      Pay ${myDebt.amount} & Continue
                    </button>
                  ) : (
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={onOpenProperties}
                        className="min-h-[36px] rounded-xl bg-white border border-[#EAE4DC] text-[#1F242D] text-[10px] sm:text-xs font-extrabold cursor-pointer"
                      >
                        💼 Properties
                      </button>
                      <button
                        type="button"
                        data-testid="monopoly-bankrupt-btn"
                        onClick={onDeclareBankruptcy}
                        className="min-h-[36px] rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[10px] sm:text-xs font-extrabold cursor-pointer"
                      >
                        🏳️ Bankrupt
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
                        className={`px-2.5 py-1.5 rounded-xl text-[10px] sm:text-xs font-extrabold border transition-colors ${
                          !isBusy && localPlayer.cash >= MONOPOLY_JAIL_FINE
                            ? 'bg-white hover:bg-[#FEF6DC] border-[#F3E3BE] text-[#B45309] cursor-pointer'
                            : 'bg-[#EAE4DC] text-[#9CA3AF] border-[#EAE4DC] cursor-not-allowed'
                        }`}
                      >
                        💵 Pay ${MONOPOLY_JAIL_FINE}
                      </button>
                      {localPlayer.getOutOfJailCards > 0 && (
                        <button
                          type="button"
                          data-testid="monopoly-jail-card-btn"
                          disabled={isBusy}
                          onClick={onUseJailCard}
                          className="px-2.5 py-1.5 rounded-xl text-[10px] sm:text-xs font-extrabold bg-[#E6F6EF] hover:bg-[#D1F2E4] text-[#15803D] border border-[#BBF7D0] cursor-pointer"
                        >
                          🎟️ Use Jail Card
                        </button>
                      )}
                    </div>
                  )}
                  <button
                    type="button"
                    data-testid="monopoly-roll-btn"
                    disabled={isBusy}
                    onClick={onRollDice}
                    className={`w-full max-w-[200px] min-h-[42px] sm:min-h-[46px] px-4 py-2 rounded-2xl text-xs sm:text-sm font-extrabold transition-all whitespace-nowrap ${
                      isBusy
                        ? 'bg-[#EAE4DC] text-[#6B7280] cursor-wait'
                        : 'btn-shine bg-[#FF6B57] hover:bg-[#F25743] text-white shadow-[0_8px_20px_rgba(255,107,87,0.38)] hover:-translate-y-0.5 cursor-pointer'
                    }`}
                  >
                    {isRolling
                      ? 'Rolling…'
                      : localPlayer.inJail
                        ? `🎲 Roll Doubles (${localPlayer.jailTurns + 1}/3)`
                        : state.extraRollPending
                          ? '🎲 Roll Doubles Again!'
                          : '🎲 Roll Dice'}
                  </button>
                </>
              ) : isMyTurn && state.phase === 'MANAGE_TURN' ? (
                <button
                  type="button"
                  data-testid="monopoly-end-turn-btn"
                  disabled={isBusy}
                  onClick={onEndTurn}
                  className="w-full max-w-[200px] min-h-[42px] sm:min-h-[46px] px-4 py-2 rounded-2xl text-xs sm:text-sm font-extrabold bg-[#1F242D] hover:bg-[#313846] text-white shadow-md transition-all cursor-pointer"
                >
                  ✅ End Turn
                </button>
              ) : (
                <div
                  data-testid="monopoly-turn-status"
                  className="px-3 py-1.5 rounded-full bg-white/95 border border-[#EAE4DC] text-[10px] sm:text-xs font-extrabold text-[#5B21B6] shadow-2xs text-center"
                >
                  {state.phase === 'GAME_OVER'
                    ? '🏆 Match Finished!'
                    : isAIMode && state.turn === 'guest'
                      ? `🤖 ${activePlayer.name} is playing…`
                      : `⏳ ${activePlayer.name}'s turn…`}
                </div>
              )}
            </div>
          </div>

          {/* Bottom Center: Live Concise Event Feed */}
          <div
            data-testid="monopoly-event-banner"
            className="w-full rounded-xl bg-white/92 border border-[#EAE4DC] px-2.5 py-1.5 text-center shadow-2xs"
          >
            <p className="text-[10px] sm:text-xs font-bold text-[#1F242D] line-clamp-2 leading-snug">
              {state.lastEventText}
            </p>
          </div>
        </div>

        {/* ANIMATED PLAYER TOKENS OVERLAY */}
        <div className="pointer-events-none absolute inset-0 z-20">
          {/* Host Token */}
          <motion.div
            data-testid="monopoly-token-host"
            animate={{
              left: `${hostCoord.xPct + (sameSpace ? -1.4 : 0)}%`,
              top: `${hostCoord.yPct + (sameSpace ? -1.2 : 0)}%`,
            }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className="absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-white border-2 border-[#FF6B57] shadow-[0_4px_10px_rgba(255,107,87,0.42)] flex items-center justify-center text-xs sm:text-base"
          >
            <span aria-label={state.players.host.name}>
              {MONOPOLY_TOKENS[state.players.host.token].emoji}
            </span>
          </motion.div>

          {/* Guest / AI Token */}
          <motion.div
            data-testid="monopoly-token-guest"
            animate={{
              left: `${guestCoord.xPct + (sameSpace ? 1.4 : 0)}%`,
              top: `${guestCoord.yPct + (sameSpace ? 1.2 : 0)}%`,
            }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className="absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-white border-2 border-[#7C5CFC] shadow-[0_4px_10px_rgba(124,92,252,0.42)] flex items-center justify-center text-xs sm:text-base"
          >
            <span aria-label={state.players.guest.name}>
              {MONOPOLY_TOKENS[state.players.guest.token].emoji}
            </span>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
