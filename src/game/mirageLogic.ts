import type { RoomSeatIndex } from '../types/duoplay';
import type {
  MirageAction,
  MirageEventKind,
  MirageLayerType,
  MirageParticipantInit,
  MiragePin,
  MiragePinKind,
  MiragePlayerState,
  MirageState,
  MirageTileType,
  MirageXRayVerdict,
} from './mirageTypes';

export const MIRAGE_GRID_SIZE = 5;
export const MIRAGE_TILE_COUNT = 25;
export const MIRAGE_CROWNS_TO_WIN = 3;
export const MIRAGE_STARTING_COINS = 2;
export const MIRAGE_FLIP_EVERY_ROUNDS = 4;

/** Simplified 2-layer Split-Reality system: Coral Traps & Gold Treasures */
export const MIRAGE_ALL_LAYERS: readonly MirageLayerType[] = ['trap', 'treasure'];

/** Starting corners for up to 4 players: TL, BR, TR, BL */
export const MIRAGE_CORNER_TILES: readonly number[] = [0, 24, 4, 20];

const HIDDEN_LAYER_COUNTS: Record<MirageLayerType, number> = {
  trap: 4,
  treasure: 4,
};

function nextRng(seed: number): { value: number; seed: number } {
  const next = (Math.imul(seed >>> 0, 1664525) + 1013904223) >>> 0;
  return { value: next / 0x100000000, seed: next };
}

export function tileToRowCol(index: number): { row: number; col: number } {
  return {
    row: Math.floor(index / MIRAGE_GRID_SIZE),
    col: index % MIRAGE_GRID_SIZE,
  };
}

export function rowColToTile(row: number, col: number): number {
  return row * MIRAGE_GRID_SIZE + col;
}

export function manhattanDistance(a: number, b: number): number {
  const pa = tileToRowCol(a);
  const pb = tileToRowCol(b);
  return Math.abs(pa.row - pb.row) + Math.abs(pa.col - pb.col);
}

/** Orthogonal adjacent tiles (up, down, left, right) on the 5x5 grid. */
export function getAdjacentTiles(index: number): number[] {
  if (index < 0 || index >= MIRAGE_TILE_COUNT) return [];
  const { row, col } = tileToRowCol(index);
  const res: number[] = [];
  if (row > 0) res.push(rowColToTile(row - 1, col));
  if (row < MIRAGE_GRID_SIZE - 1) res.push(rowColToTile(row + 1, col));
  if (col > 0) res.push(rowColToTile(row, col - 1));
  if (col < MIRAGE_GRID_SIZE - 1) res.push(rowColToTile(row, col + 1));
  return res;
}

/**
 * Simple Split-Vision Assignment:
 * - 2 Players: Player 1 sees Coral Traps; Player 2 sees Gold Treasures.
 * - 3–4 Players: Half see Coral Traps (even order indices), half see Gold Treasures (odd order indices).
 * - Every 4 full rounds (Mirage Flip), visionOffset toggles (0 <-> 1) and swaps everyone's vision!
 */
export function getPlayerVisionLayer(
  playerOrderIndex: number,
  visionOffset: number,
): MirageLayerType {
  const safeIdx = Math.max(0, playerOrderIndex);
  const safeOffset = ((visionOffset % 2) + 2) % 2;
  return (safeIdx + safeOffset) % 2 === 0 ? 'trap' : 'treasure';
}

export function getPlayerVisionLayers(
  _playerCount: number,
  playerOrderIndex: number,
  _round: number,
  visionOffset: number,
): MirageLayerType[] {
  return [getPlayerVisionLayer(playerOrderIndex, visionOffset)];
}

/**
 * Returns the tile type visible to a specific player (client-side privacy filter).
 * Hidden tiles outside this player's active vision appear as `'empty'` unless temporarily revealed.
 */
export function getVisibleTileForPlayer(
  state: MirageState,
  playerOrderIndex: number,
  tileIndex: number,
  activeRevealTile: number | null = null,
): MirageTileType {
  const raw = state.tiles[tileIndex] ?? 'empty';
  const actual: MirageTileType = raw === 'trap' || raw === 'treasure' ? raw : 'empty';
  if (actual === 'empty') return 'empty';
  if (activeRevealTile === tileIndex) return actual;
  const vision = getPlayerVisionLayer(playerOrderIndex, state.visionOffset);
  return vision === actual ? actual : 'empty';
}

function shuffleWithSeed<T>(items: T[], initialSeed: number): { shuffled: T[]; seed: number } {
  const copy = [...items];
  let seed = initialSeed >>> 0;
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const step = nextRng(seed);
    seed = step.seed;
    const j = Math.floor(step.value * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return { shuffled: copy, seed };
}

function getProtectedStartTiles(players: readonly MiragePlayerState[]): Set<number> {
  return new Set(players.map((p) => p.startTile));
}

function pickRandomTile(candidates: number[], seed: number): { tile: number | null; seed: number } {
  if (candidates.length === 0) return { tile: null, seed };
  const step = nextRng(seed);
  const idx = Math.floor(step.value * candidates.length);
  return { tile: candidates[idx], seed: step.seed };
}

function spawnNextCrownTile(
  tiles: readonly MirageTileType[],
  players: readonly MiragePlayerState[],
  previousCrownTile: number,
  initialSeed: number,
): { tile: number; seed: number } {
  const occupied = new Set(players.map((p) => p.position));
  const starts = getProtectedStartTiles(players);

  // Tier 1: empty, unoccupied, non-corner, not previous crown
  const candidates: number[] = [];
  for (let i = 0; i < MIRAGE_TILE_COUNT; i += 1) {
    if (i !== previousCrownTile && tiles[i] === 'empty' && !occupied.has(i) && !starts.has(i)) {
      candidates.push(i);
    }
  }

  // Tier 2: empty, unoccupied, not previous crown
  if (candidates.length === 0) {
    for (let i = 0; i < MIRAGE_TILE_COUNT; i += 1) {
      if (i !== previousCrownTile && tiles[i] === 'empty' && !occupied.has(i)) {
        candidates.push(i);
      }
    }
  }

  // Tier 3: any unoccupied non-previous tile
  if (candidates.length === 0) {
    for (let i = 0; i < MIRAGE_TILE_COUNT; i += 1) {
      if (i !== previousCrownTile && !occupied.has(i)) {
        candidates.push(i);
      }
    }
  }

  const picked = pickRandomTile(candidates, initialSeed);
  return { tile: picked.tile ?? (previousCrownTile === 12 ? 7 : 12), seed: picked.seed };
}

function relocateHiddenTile(
  tiles: MirageTileType[],
  fromIndex: number,
  layer: MirageLayerType,
  crownTile: number,
  players: readonly MiragePlayerState[],
  initialSeed: number,
): { tiles: MirageTileType[]; seed: number } {
  const nextTiles = [...tiles];
  nextTiles[fromIndex] = 'empty';
  const occupied = new Set(players.map((p) => p.position));
  const starts = getProtectedStartTiles(players);

  const candidates: number[] = [];
  for (let i = 0; i < MIRAGE_TILE_COUNT; i += 1) {
    if (
      i !== fromIndex &&
      i !== crownTile &&
      nextTiles[i] === 'empty' &&
      !occupied.has(i) &&
      !starts.has(i)
    ) {
      candidates.push(i);
    }
  }

  const picked = pickRandomTile(candidates, initialSeed);
  if (picked.tile !== null) {
    nextTiles[picked.tile] = layer;
  }
  return { tiles: nextTiles, seed: picked.seed };
}

/** Moves a figurine up to `steps` orthogonal tiles closer to `targetIndex`. */
export function stepTowardTile(fromIndex: number, targetIndex: number, steps: number): number {
  let current = fromIndex;
  for (let s = 0; s < steps; s += 1) {
    if (current === targetIndex) break;
    const cur = tileToRowCol(current);
    const tgt = tileToRowCol(targetIndex);
    const dr = tgt.row - cur.row;
    const dc = tgt.col - cur.col;
    if (Math.abs(dr) >= Math.abs(dc)) {
      current = rowColToTile(cur.row + Math.sign(dr), cur.col);
    } else {
      current = rowColToTile(cur.row, cur.col + Math.sign(dc));
    }
  }
  return current;
}

export function createInitialMirageState(
  participants: readonly MirageParticipantInit[],
  nowMs = Date.now(),
  seedOverride?: number,
): MirageState {
  const safeParticipants = participants.slice(0, 4);
  if (safeParticipants.length < 2) {
    throw new Error('MIRAGE requires between 2 and 4 players');
  }

  const players: MiragePlayerState[] = safeParticipants.map((p, idx) => {
    const startTile = MIRAGE_CORNER_TILES[idx] ?? 0;
    return {
      seat: p.seat,
      name: p.name,
      color: p.color,
      isAi: p.isAi,
      startTile,
      position: startTile,
      crowns: 0,
      truthCoins: MIRAGE_STARTING_COINS,
      shieldTurns: 0,
    };
  });

  const crownTile = 12; // Center of the 5x5 floating island
  const protectedTiles = new Set<number>([crownTile, ...players.map((p) => p.startTile)]);

  const openIndices: number[] = [];
  for (let i = 0; i < MIRAGE_TILE_COUNT; i += 1) {
    if (!protectedTiles.has(i)) openIndices.push(i);
  }

  let seed = ((seedOverride ?? nowMs) ^ 0x9e3779b9) >>> 0;
  if (seed === 0) seed = 0x13579bdf;

  const { shuffled, seed: nextSeed } = shuffleWithSeed(openIndices, seed);
  seed = nextSeed;

  const tiles: MirageTileType[] = new Array<MirageTileType>(MIRAGE_TILE_COUNT).fill('empty');
  let cursor = 0;
  for (const layer of MIRAGE_ALL_LAYERS) {
    const count = HIDDEN_LAYER_COUNTS[layer];
    for (let k = 0; k < count && cursor < shuffled.length; k += 1) {
      tiles[shuffled[cursor]] = layer;
      cursor += 1;
    }
  }

  return {
    matchId: `mirage-${nowMs}-${seed.toString(36).slice(0, 5)}`,
    stateVersion: 1,
    phase: 'PLAYING',
    round: 1,
    visionOffset: 0,
    mirageFlipSeq: 0,
    tiles,
    crownTile,
    players,
    currentTurnIndex: 0,
    extraMovePending: false,
    bonusMovesQueued: 0,
    xrayUsedThisTurn: false,
    pins: [],
    lastReveal: null,
    lastXRay: null,
    lastEvent: {
      seq: 1,
      kind: 'start',
      actorSeat: players[0].seat,
      targetSeat: null,
      tileIndex: crownTile,
      timestamp: nowMs,
    },
    winnerSeat: null,
    rngSeed: seed,
  };
}

export function findPlayerIndexBySeat(state: MirageState, seat: RoomSeatIndex): number {
  return state.players.findIndex((p) => p.seat === seat);
}

/** Returns valid orthogonally adjacent tiles for the currently active player. */
export function getLegalMoveTiles(state: MirageState, actorSeat: RoomSeatIndex): number[] {
  if (state.phase !== 'PLAYING') return [];
  const current = state.players[state.currentTurnIndex];
  if (!current || current.seat !== actorSeat) return [];
  return getAdjacentTiles(current.position);
}

/**
 * Valid X-Ray targets on your turn (when truthCoins > 0 and not yet used this turn):
 * any tile on the 5x5 island can be scanned cleanly!
 */
export function getValidXRayTiles(state: MirageState, actorSeat: RoomSeatIndex): number[] {
  if (state.phase !== 'PLAYING') return [];
  const current = state.players[state.currentTurnIndex];
  if (!current || current.seat !== actorSeat) return [];
  if (current.truthCoins <= 0 || state.xrayUsedThisTurn) return [];

  const all: number[] = [];
  for (let i = 0; i < MIRAGE_TILE_COUNT; i += 1) {
    all.push(i);
  }
  return all;
}

/**
 * Checks if a Promise Pin is considered a bluff given the true underlying tile:
 * - Marking a Trap as `✓ Safe` = LIE
 * - Marking a Safe (empty) or Gold Treasure tile as `✕ Danger` = LIE
 */
export function isPinALie(pinKind: MiragePinKind, actualTile: MirageTileType): boolean {
  if (pinKind === 'safe') {
    return actualTile === 'trap';
  }
  // pinKind === 'danger'
  return actualTile === 'empty' || actualTile === 'treasure';
}

/**
 * Any player (even off-turn) may place, move, or toggle off their single Promise Pin.
 */
export function applyMiragePin(
  state: MirageState,
  actorSeat: RoomSeatIndex,
  tileIndex: number,
  kind: MiragePinKind,
  nowMs = Date.now(),
): MirageState {
  if (state.phase !== 'PLAYING') return state;
  if (tileIndex < 0 || tileIndex >= MIRAGE_TILE_COUNT) return state;
  if (findPlayerIndexBySeat(state, actorSeat) < 0) return state;

  const existing = state.pins.find((p) => p.seat === actorSeat);
  const others = state.pins.filter((p) => p.seat !== actorSeat);

  let nextPins: MiragePin[];
  if (existing && existing.tileIndex === tileIndex && existing.kind === kind) {
    nextPins = others;
  } else {
    nextPins = [...others, { seat: actorSeat, tileIndex, kind, placedAt: nowMs }];
  }

  return {
    ...state,
    stateVersion: state.stateVersion + 1,
    pins: nextPins,
    lastEvent: {
      seq: state.lastEvent.seq + 1,
      kind: 'pin',
      actorSeat,
      targetSeat: null,
      tileIndex,
      timestamp: nowMs,
    },
  };
}

export function applyMirageClearPin(
  state: MirageState,
  actorSeat: RoomSeatIndex,
  nowMs = Date.now(),
): MirageState {
  if (state.phase !== 'PLAYING') return state;
  if (!state.pins.some((p) => p.seat === actorSeat)) return state;
  return {
    ...state,
    stateVersion: state.stateVersion + 1,
    pins: state.pins.filter((p) => p.seat !== actorSeat),
    lastEvent: {
      seq: state.lastEvent.seq + 1,
      kind: 'pin',
      actorSeat,
      targetSeat: null,
      tileIndex: null,
      timestamp: nowMs,
    },
  };
}

/**
 * Golden Truth Coin — X-Ray Expose:
 * - Bluff Caught: liar bounces back 2 tiles toward start, liar's pin shatters, challenger earns a free bonus move!
 * - Honest Pin: challenger spends 1 Truth Coin, honest player gets a 1-turn Pastel Shield (`🛡️`).
 * - Unpinned tile: challenger spends 1 Truth Coin to reveal true tile to everyone.
 */
export function applyMirageXRay(
  state: MirageState,
  challengerSeat: RoomSeatIndex,
  tileIndex: number,
  nowMs = Date.now(),
): MirageState {
  if (state.phase !== 'PLAYING') return state;
  const validTargets = getValidXRayTiles(state, challengerSeat);
  if (!validTargets.includes(tileIndex)) return state;

  const challengerIdx = state.currentTurnIndex;
  const rawTile = state.tiles[tileIndex] ?? 'empty';
  const actualTile: MirageTileType = rawTile === 'trap' || rawTile === 'treasure' ? rawTile : 'empty';
  const opponentPin =
    state.pins.find((p) => p.tileIndex === tileIndex && p.seat !== challengerSeat) ?? null;

  const nextPlayers = state.players.map((p) => ({ ...p }));
  let nextPins = [...state.pins];
  let nextBonusMovesQueued = state.bonusMovesQueued ?? 0;
  let extraMovePending = state.extraMovePending;
  let verdict: MirageXRayVerdict = 'scanned';
  let eventKind: MirageEventKind = 'xray_scan';
  let targetSeat: RoomSeatIndex | null = null;

  if (opponentPin) {
    targetSeat = opponentPin.seat;
    const ownerIdx = nextPlayers.findIndex((p) => p.seat === opponentPin.seat);
    const lying = isPinALie(opponentPin.kind, actualTile);

    if (lying) {
      verdict = 'caught_lying';
      eventKind = 'xray_liar';
      if (ownerIdx >= 0) {
        nextPlayers[ownerIdx].position = stepTowardTile(
          nextPlayers[ownerIdx].position,
          nextPlayers[ownerIdx].startTile,
          2,
        );
      }
      // Shatter the liar's pin
      nextPins = nextPins.filter((p) => p.seat !== opponentPin.seat);
      // Challenger keeps their Truth Coin and earns a free bonus move!
      nextBonusMovesQueued += 1;
      extraMovePending = true;
    } else {
      verdict = 'told_truth';
      eventKind = 'xray_truth';
      nextPlayers[challengerIdx].truthCoins = Math.max(0, nextPlayers[challengerIdx].truthCoins - 1);
      if (ownerIdx >= 0) {
        nextPlayers[ownerIdx].shieldTurns = 1;
      }
    }
  } else {
    // Plain scan of an unpinned tile costs 1 Truth Coin
    nextPlayers[challengerIdx].truthCoins = Math.max(0, nextPlayers[challengerIdx].truthCoins - 1);
  }

  const nextXRaySeq = (state.lastXRay?.seq ?? 0) + 1;

  return {
    ...state,
    stateVersion: state.stateVersion + 1,
    players: nextPlayers,
    pins: nextPins,
    extraMovePending,
    bonusMovesQueued: nextBonusMovesQueued,
    xrayUsedThisTurn: true,
    lastXRay: {
      seq: nextXRaySeq,
      tileIndex,
      tileType: actualTile,
      challengerSeat,
      targetSeat,
      verdict,
      timestamp: nowMs,
    },
    lastEvent: {
      seq: state.lastEvent.seq + 1,
      kind: eventKind,
      actorSeat: challengerSeat,
      targetSeat,
      tileIndex,
      timestamp: nowMs,
    },
  };
}

/**
 * Applies a legal orthogonal move for the active player, resolving Crown collection,
 * the 2 hidden tile effects (`trap` bounce vs `treasure` instant free bonus move),
 * tile relocation, round counter, and 4-round Mirage Flip.
 */
export function applyMirageMove(
  state: MirageState,
  actorSeat: RoomSeatIndex,
  targetIndex: number,
  nowMs = Date.now(),
): MirageState {
  if (state.phase !== 'PLAYING') return state;
  const legal = getLegalMoveTiles(state, actorSeat);
  if (!legal.includes(targetIndex)) return state;

  const actorIdx = state.currentTurnIndex;
  const nextPlayers = state.players.map((p) => ({ ...p }));
  const actor = nextPlayers[actorIdx];

  actor.position = targetIndex;

  let nextTiles = [...state.tiles];
  let nextCrownTile = state.crownTile;
  let nextSeed = state.rngSeed;
  let nextPins = [...state.pins];
  let lastReveal = state.lastReveal;
  let eventKind: MirageEventKind = 'move';
  const eventTargetSeat: RoomSeatIndex | null = null;
  let eventTileIndex: number | null = targetIndex;
  let bonusMovesQueued = state.bonusMovesQueued ?? 0;

  // 1. Check Crown on direct landing
  if (targetIndex === nextCrownTile) {
    actor.crowns += 1;
    eventKind = 'crown';
    eventTileIndex = targetIndex;
    if (actor.crowns < MIRAGE_CROWNS_TO_WIN) {
      const spawned = spawnNextCrownTile(nextTiles, nextPlayers, nextCrownTile, nextSeed);
      nextCrownTile = spawned.tile;
      nextSeed = spawned.seed;
    }
  }

  // 2. Check hidden tile layer (trap or treasure) if game hasn't ended yet
  const rawLanded = nextTiles[targetIndex];
  const landedLayer: MirageTileType =
    rawLanded === 'trap' || rawLanded === 'treasure' ? rawLanded : 'empty';
  let bouncedByTrap = false;

  if (actor.crowns < MIRAGE_CROWNS_TO_WIN && landedLayer !== 'empty') {
    const revealSeq = (state.lastReveal?.seq ?? 0) + 1;
    lastReveal = {
      seq: revealSeq,
      tileIndex: targetIndex,
      tileType: landedLayer,
      actorSeat,
      timestamp: nowMs,
    };

    // Clear stale pins sitting on a revealed & relocated tile
    nextPins = nextPins.filter((p) => p.tileIndex !== targetIndex);

    if (landedLayer === 'trap') {
      if (actor.shieldTurns > 0) {
        actor.shieldTurns = 0;
        eventKind = 'trap_shielded';
      } else {
        actor.position = actor.startTile;
        eventKind = 'trap';
        bouncedByTrap = true;
        bonusMovesQueued = 0;
      }
      const reloc = relocateHiddenTile(
        nextTiles,
        targetIndex,
        'trap',
        nextCrownTile,
        nextPlayers,
        nextSeed,
      );
      nextTiles = reloc.tiles;
      nextSeed = reloc.seed;
    } else if (landedLayer === 'treasure') {
      // Gold Treasure Boost: grants a free instant bonus move!
      bonusMovesQueued += 1;
      if (eventKind !== 'crown') {
        eventKind = 'treasure';
      }
      const reloc = relocateHiddenTile(
        nextTiles,
        targetIndex,
        'treasure',
        nextCrownTile,
        nextPlayers,
        nextSeed,
      );
      nextTiles = reloc.tiles;
      nextSeed = reloc.seed;
    }
  }

  // 3. Check Victory (3 Golden Crowns)
  if (actor.crowns >= MIRAGE_CROWNS_TO_WIN) {
    return {
      ...state,
      stateVersion: state.stateVersion + 1,
      phase: 'GAME_OVER',
      tiles: nextTiles,
      crownTile: nextCrownTile,
      players: nextPlayers,
      pins: nextPins,
      extraMovePending: false,
      bonusMovesQueued: 0,
      xrayUsedThisTurn: false,
      lastReveal,
      lastEvent: {
        seq: state.lastEvent.seq + 1,
        kind: 'win',
        actorSeat,
        targetSeat: eventTargetSeat,
        tileIndex: actor.position,
        timestamp: nowMs,
      },
      winnerSeat: actorSeat,
      rngSeed: nextSeed,
    };
  }

  // 4. Consume a queued free bonus move (from Gold Treasure or catching a liar) and stay on turn
  if (!bouncedByTrap && bonusMovesQueued > 0) {
    return {
      ...state,
      stateVersion: state.stateVersion + 1,
      tiles: nextTiles,
      crownTile: nextCrownTile,
      players: nextPlayers,
      pins: nextPins,
      extraMovePending: true,
      bonusMovesQueued: bonusMovesQueued - 1,
      lastReveal,
      lastEvent: {
        seq: state.lastEvent.seq + 1,
        kind: eventKind,
        actorSeat,
        targetSeat: eventTargetSeat,
        tileIndex: eventTileIndex,
        timestamp: nowMs,
      },
      rngSeed: nextSeed,
    };
  }

  // 5. Advance turn & expire actor's 1-turn shield if they survived their own turn without needing it
  if (actor.shieldTurns > 0 && landedLayer !== 'trap') {
    actor.shieldTurns = Math.max(0, actor.shieldTurns - 1);
  }

  const nextTurnIndex = (actorIdx + 1) % nextPlayers.length;
  const wrappedRound = nextTurnIndex === 0;
  const nextRound = wrappedRound ? state.round + 1 : state.round;

  // Trigger Mirage Flip every 4 completed full rounds (entering Round 5, 9, 13...)
  let nextVisionOffset = state.visionOffset;
  let nextMirageFlipSeq = state.mirageFlipSeq;
  if (wrappedRound && (nextRound - 1) % MIRAGE_FLIP_EVERY_ROUNDS === 0) {
    nextVisionOffset = (state.visionOffset + 1) % 2;
    nextMirageFlipSeq = state.mirageFlipSeq + 1;
    eventKind = 'mirage_flip';
  }

  return {
    ...state,
    stateVersion: state.stateVersion + 1,
    round: nextRound,
    visionOffset: nextVisionOffset,
    mirageFlipSeq: nextMirageFlipSeq,
    tiles: nextTiles,
    crownTile: nextCrownTile,
    players: nextPlayers,
    currentTurnIndex: nextTurnIndex,
    extraMovePending: false,
    bonusMovesQueued: 0,
    xrayUsedThisTurn: false,
    pins: nextPins,
    lastReveal,
    lastEvent: {
      seq: state.lastEvent.seq + 1,
      kind: eventKind,
      actorSeat,
      targetSeat: eventTargetSeat,
      tileIndex: eventTileIndex,
      timestamp: nowMs,
    },
    rngSeed: nextSeed,
  };
}

export function applyMirageAction(
  state: MirageState,
  actorSeat: RoomSeatIndex,
  action: MirageAction,
  nowMs = Date.now(),
): MirageState {
  switch (action.type) {
    case 'MOVE':
      return applyMirageMove(state, actorSeat, action.tileIndex, nowMs);
    case 'PIN':
      return applyMiragePin(state, actorSeat, action.tileIndex, action.kind, nowMs);
    case 'CLEAR_PIN':
      return applyMirageClearPin(state, actorSeat, nowMs);
    case 'XRAY':
      return applyMirageXRay(state, actorSeat, action.tileIndex, nowMs);
    case 'REMATCH':
      return createInitialMirageState(
        state.players.map((p) => ({
          seat: p.seat,
          name: p.name,
          color: p.color,
          isAi: p.isAi,
        })),
        nowMs,
      );
    default:
      return state;
  }
}

export interface MirageAiDecision {
  /** Optional Promise Pin dropped before moving (truthful or playful bluff) */
  optionalPin?: { tileIndex: number; kind: MiragePinKind; isBluff: boolean };
  /** Optional X-Ray expose before moving */
  xrayTile?: number;
  /** Mandatory legal orthogonal move */
  moveTile: number;
}

/**
 * Smart AI decision maker using ONLY the AI player's own Split-Vision layer (Coral Traps OR Gold Treasures)
 * and public Promise Pins (never cheats!).
 */
export function chooseMirageAiDecision(state: MirageState, aiOrderIndex: number): MirageAiDecision | null {
  if (state.phase !== 'PLAYING') return null;
  const ai = state.players[aiOrderIndex];
  if (!ai || aiOrderIndex !== state.currentTurnIndex) return null;

  const legal = getAdjacentTiles(ai.position);
  if (legal.length === 0) return null;

  const aiVision = getPlayerVisionLayer(aiOrderIndex, state.visionOffset);
  const canSee = (layer: MirageTileType): boolean => layer === aiVision;

  // 1. Consider X-Ray if AI sees a blatant bluff on an opponent's Promise Pin
  let xrayTile: number | undefined;
  if (ai.truthCoins > 0 && !state.xrayUsedThisTurn) {
    for (const pin of state.pins) {
      if (pin.seat === ai.seat) continue;
      const actual = state.tiles[pin.tileIndex];
      if (pin.kind === 'safe' && canSee(actual) && actual === 'trap') {
        xrayTile = pin.tileIndex;
        break;
      }
      if (pin.kind === 'danger' && canSee(actual) && actual === 'treasure') {
        xrayTile = pin.tileIndex;
        break;
      }
    }
  }

  // 2. Score each legal orthogonal step using only what AI can see + Crown distance
  let bestTile = legal[0];
  let bestScore = -Infinity;

  for (const tile of legal) {
    let score = -manhattanDistance(tile, state.crownTile) * 14;

    if (tile === state.crownTile) {
      score += 220;
    }

    const actual = state.tiles[tile];
    if (canSee(actual)) {
      if (actual === 'trap') {
        score += ai.shieldTurns > 0 ? 4 : -160;
      } else if (actual === 'treasure') {
        // Free instant bonus move is huge!
        score += 36;
      }
    }

    // Human-like respect / curiosity around opponent's Promise Pin when tile is hidden to AI
    const oppPin = state.pins.find((p) => p.tileIndex === tile && p.seat !== ai.seat);
    if (oppPin && !canSee(actual)) {
      score += oppPin.kind === 'danger' ? -7 : 5;
    }

    // Deterministic tie-break using seed + tile
    const jitter = (((state.rngSeed ^ (tile * 2654435761)) >>> 0) % 7) * 0.25;
    score += jitter;

    if (score > bestScore) {
      bestScore = score;
      bestTile = tile;
    }
  }

  // 3. Drop believable truthful or playful bluff Promise Pins (~40% of turns)
  let optionalPin: MirageAiDecision['optionalPin'];
  const pinRoll = ((state.rngSeed + state.round * 31 + aiOrderIndex * 17) >>> 0) % 10;
  if (pinRoll < 4) {
    const visibleSpecials: { idx: number; layer: MirageLayerType }[] = [];
    for (let i = 0; i < MIRAGE_TILE_COUNT; i += 1) {
      const t = state.tiles[i];
      if (t === aiVision) {
        visibleSpecials.push({ idx: i, layer: t });
      }
    }

    if (visibleSpecials.length > 0) {
      // Prefer specials close to the Crown or close to rivals so pins feel super relevant
      visibleSpecials.sort(
        (a, b) => manhattanDistance(a.idx, state.crownTile) - manhattanDistance(b.idx, state.crownTile),
      );
      const pick = visibleSpecials[(state.round + aiOrderIndex) % Math.min(3, visibleSpecials.length)];
      const doBluff = pinRoll === 0; // 1 in 4 pins is a playful bluff!
      if (pick.layer === 'trap') {
        optionalPin = {
          tileIndex: pick.idx,
          kind: doBluff ? 'safe' : 'danger',
          isBluff: doBluff,
        };
      } else {
        // treasure
        optionalPin = {
          tileIndex: pick.idx,
          kind: doBluff ? 'danger' : 'safe',
          isBluff: doBluff,
        };
      }
    }
  }

  return { optionalPin, xrayTile, moveTile: bestTile };
}
