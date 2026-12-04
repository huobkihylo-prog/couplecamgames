import {
  computeMatchPayouts,
  type ActiveMatchStake,
} from '../../game/coinsEngine';

export type Hez2SeatAnchor =
  | 'bottom'
  | 'top'
  | 'top-left'
  | 'top-right'
  | 'left'
  | 'right';

export interface Hez2PotSummary {
  matchId: string;
  entryBet: number;
  potTotal: number;
  isStaked: boolean;
  isSettled: boolean;
  payoutsByPlayerId: Record<string, number>;
}

export interface Hez2AnteCoinFlight {
  id: string;
  playerId: string;
  anchor: Hez2SeatAnchor;
  startX: number;
  startY: number;
  midX: number;
  midY: number;
  delayMs: number;
  rotationDeg: number;
}

export interface Hez2WinnerCoinFlight {
  id: string;
  midX: number;
  midY: number;
  endX: number;
  endY: number;
  delayMs: number;
  spinDeg: number;
  scale: number;
}

export interface Hez2SparkleSpec {
  id: string;
  xPct: number;
  yPct: number;
  sizePx: number;
  delayMs: number;
  color: 'gold' | 'emerald' | 'ivory';
}

const ANCHOR_VECTORS: Record<Hez2SeatAnchor, { x: number; y: number }> = {
  bottom: { x: 0, y: 175 },
  top: { x: 0, y: -165 },
  'top-left': { x: -135, y: -135 },
  'top-right': { x: 135, y: -135 },
  left: { x: -185, y: -8 },
  right: { x: 185, y: -8 },
};

/**
 * Resolves a NaN-proof, always-valid Hez 2 stake/pot summary for HUD display,
 * ante-in animations, and instant winner payout celebration on both host and guests.
 */
export function resolveHez2PotSummary(
  activeStake: ActiveMatchStake | null | undefined,
  matchId: string,
  playerIds: readonly string[],
  finishedOrder: readonly string[],
  isRoundOver: boolean,
): Hez2PotSummary {
  const safePlayers = playerIds.filter((id) => typeof id === 'string' && id.length > 0);
  if (!activeStake || activeStake.gameKey !== 'hez2') {
    return {
      matchId,
      entryBet: 0,
      potTotal: 0,
      isStaked: false,
      isSettled: false,
      payoutsByPlayerId: {},
    };
  }

  const rawBet = Number(activeStake.entryBet);
  const entryBet = Number.isFinite(rawBet) && rawBet > 0 ? Math.floor(rawBet) : 0;
  if (entryBet <= 0) {
    return {
      matchId,
      entryBet: 0,
      potTotal: 0,
      isStaked: false,
      isSettled: false,
      payoutsByPlayerId: {},
    };
  }

  const participantCount = Math.max(
    2,
    activeStake.participantIds.length || safePlayers.length || 2,
  );
  const rawPot = Number(activeStake.potTotal);
  const potTotal =
    Number.isFinite(rawPot) && rawPot >= entryBet
      ? Math.floor(rawPot)
      : entryBet * participantCount;

  const sameMatch = activeStake.matchId === matchId;
  const settledMatch =
    sameMatch && activeStake.settledMatchIds.includes(activeStake.matchId);

  let payoutsByPlayerId: Record<string, number> = {};
  if (sameMatch && activeStake.payouts && Object.keys(activeStake.payouts).length > 0) {
    for (const [pid, amt] of Object.entries(activeStake.payouts)) {
      const n = Number(amt);
      if (Number.isFinite(n) && n > 0) {
        payoutsByPlayerId[pid] = Math.floor(n);
      }
    }
  } else if (isRoundOver && finishedOrder.length > 0) {
    // Immediate deterministic calculation so guests celebrate without waiting on Firestore settlement echo
    const syntheticStake: ActiveMatchStake = {
      ...activeStake,
      matchId,
      entryBet,
      potTotal,
      participantIds:
        activeStake.participantIds.length >= 2 ? activeStake.participantIds : [...safePlayers],
    };
    payoutsByPlayerId = computeMatchPayouts(syntheticStake, finishedOrder);
  }

  return {
    matchId,
    entryBet,
    potTotal,
    isStaked: potTotal > 0,
    isSettled: settledMatch || (isRoundOver && Object.keys(payoutsByPlayerId).length > 0),
    payoutsByPlayerId,
  };
}

/**
 * Generates 3 gleaming 3D gold coins per seated player flying along curved arcs
 * from their seat into the center Table Pot Badge (650ms GPU-composited flight).
 */
export function buildAnteCoinFlights(
  seats: ReadonlyArray<{ playerId: string; anchor: Hez2SeatAnchor }>,
): Hez2AnteCoinFlight[] {
  const flights: Hez2AnteCoinFlight[] = [];
  seats.forEach((seat, seatIdx) => {
    const vec = ANCHOR_VECTORS[seat.anchor] ?? ANCHOR_VECTORS.top;
    for (let coinIdx = 0; coinIdx < 3; coinIdx += 1) {
      const spread = (coinIdx - 1) * 16;
      const arcBend = (seatIdx % 2 === 0 ? 1 : -1) * (24 + coinIdx * 8);
      const startX = Math.round(vec.x + spread * 0.7);
      const startY = Math.round(vec.y + (coinIdx - 1) * 8);
      const midX = Math.round(startX * 0.45 + (Math.abs(vec.x) < 40 ? arcBend : 0));
      const midY = Math.round(startY * 0.45 - 26);

      flights.push({
        id: `ante-${seat.playerId}-${coinIdx}`,
        playerId: seat.playerId,
        anchor: seat.anchor,
        startX,
        startY,
        midX,
        midY,
        delayMs: seatIdx * 55 + coinIdx * 65,
        rotationDeg: (coinIdx - 1) * 28 + (seatIdx % 2 === 0 ? -18 : 18),
      });
    }
  });
  return flights;
}

/**
 * Generates 18–24 spinning gold coins arcing out of the center Table Pot Badge
 * toward the winning seat (or local wallet area when the local player wins).
 */
export function buildWinnerCoinShower(
  winnerAnchor: Hez2SeatAnchor,
  requestedCount = 20,
): Hez2WinnerCoinFlight[] {
  const count = Math.max(18, Math.min(24, Math.floor(requestedCount)));
  const target = ANCHOR_VECTORS[winnerAnchor] ?? ANCHOR_VECTORS.bottom;
  const coins: Hez2WinnerCoinFlight[] = [];

  for (let i = 0; i < count; i += 1) {
    const t = i / Math.max(1, count - 1);
    const fanAngle = (t - 0.5) * 1.9; // deterministic wide burst
    const burstRadius = 56 + ((i * 29) % 58);
    const midX = Math.round(Math.sin(fanAngle) * burstRadius + target.x * 0.28);
    const midY = Math.round(-Math.abs(Math.cos(fanAngle)) * 68 + target.y * 0.18 - 22);
    const endX = Math.round(target.x + Math.sin(fanAngle * 1.4) * 42);
    const endY = Math.round(target.y + ((i % 5) - 2) * 12);

    coins.push({
      id: `win-coin-${i}`,
      midX,
      midY,
      endX,
      endY,
      delayMs: Math.round(i * 28 + (i % 3) * 14),
      spinDeg: 360 + (i % 4) * 120,
      scale: Number((0.86 + (i % 4) * 0.08).toFixed(2)),
    });
  }

  return coins;
}

/**
 * Deterministic luxury emerald-and-gold sparkle specs for the Hez 2 Victory modal.
 */
export function buildVictorySparkles(count = 16): Hez2SparkleSpec[] {
  const colors: Array<'gold' | 'emerald' | 'ivory'> = ['gold', 'emerald', 'gold', 'ivory'];
  return Array.from({ length: count }, (_, i) => ({
    id: `sparkle-${i}`,
    xPct: Math.round(8 + ((i * 37) % 84)),
    yPct: Math.round(6 + ((i * 23) % 72)),
    sizePx: 6 + (i % 4) * 2,
    delayMs: (i * 95) % 900,
    color: colors[i % colors.length],
  }));
}

/**
 * Resolves the table anchor of a given playerId so ante-in and payout coins
 * originate from / fly accurately toward that player's seat.
 */
export function resolveSeatAnchorForPlayer(
  playerId: string,
  localPlayerId: string,
  arrangedOpponentIds: readonly string[],
): Hez2SeatAnchor {
  if (playerId === localPlayerId) return 'bottom';
  const oppIdx = arrangedOpponentIds.indexOf(playerId);
  if (oppIdx < 0) return 'top';
  if (arrangedOpponentIds.length === 1) return 'top';
  if (arrangedOpponentIds.length === 2) {
    return oppIdx === 0 ? 'top-left' : 'top-right';
  }
  if (oppIdx === 0) return 'left';
  if (oppIdx === 1) return 'top';
  return 'right';
}
