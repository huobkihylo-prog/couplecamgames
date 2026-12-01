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

export const MIRAGE_ALL_LAYERS: readonly MirageLayerType[] = ['trap', 'portal', 'freeze', 'steal'];

/** Starting corners for up to 4 players: TL, BR, TR, BL */
export const MIRAGE_CORNER_TILES: readonly number[] = [0, 24, 4, 20];

const HIDDEN_LAYER_COUNTS: Record<MirageLayerType, number> = {
  trap: 3,
  portal: 2,
  freeze: 2,
  steal: 2,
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
 * Split-Reality Vision Filter:
 * - 2 Players: P1 sees trap + freeze, P2 sees portal + steal (swaps on every 4-round Mirage Flip)
 * - 3 Players: 1 primary layer + 1 rotating bonus layer each round (shifts on Mirage Flip)
 * - 4 Players: 1 exclusive layer per player (rotates on every 4-round Mirage Flip)
 */
export function getPlayerVisionLayers(
  playerCount: number,
  playerOrderIndex: number,
  round: number,
  visionOffset: number,
): MirageLayerType[] {
  const safeIdx = Math.max(0, playerOrderIndex);
  const safeOffset = ((visionOffset % 4) + 4) % 4;
  const safeRound = Math.max(1, round);

  if (playerCount <= 2) {
    const pairIndex = (safeIdx + safeOffset) % 2;
    return pairIndex === 0 ? ['trap', 'freeze'] : ['portal', 'steal'];
  }

  if (playerCount === 3) {
    const primaryIdx = (safeIdx + safeOffset) % 4;
    const bonusStep = 1 + ((safeRound - 1) % 3); // always 1, 2, or 3 -> distinct from primary
    const bonusIdx = (primaryIdx + bonusStep) % 4;
    return [MIRAGE_ALL_LAYERS[primaryIdx], MIRAGE_ALL_LAYERS[bonusIdx]];
  }

  // 4 players: 1 exclusive layer per player
  return [MIRAGE_ALL_LAYERS[(safeIdx + safeOffset) % 4]];
}

/**
 * Returns the tile type visible to a specific player (client-side privacy filter).
 * Hidden layers outside this player's active vision appear as `'empty'` unless currently revealed.
 */
export function getVisibleTileForPlayer(
  state: MirageState,
  playerOrderIndex: number,
  tileIndex: number,
  activeRevealTile: number | null = null,
): MirageTileType {
  const actual = state.tiles[tileIndex] ?? 'empty';
  if (actual === 'empty') return 'empty';
  if (activeRevealTile === tileIndex) return actual;
  const vision = getPlayerVisionLayers(
    state.players.length,
    playerOrderIndex,
    state.round,
    state.visionOffset,
  );
  return vision.includes(actual) ? actual : 'empty';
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
  let candidates: number[] = [];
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

function findPortalDestination(
  tiles: readonly MirageTileType[],
  fromIndex: number,
  crownTile: number,
  players: readonly MiragePlayerState[],
  initialSeed: number,
): { tile: number; seed: number } {
  const currentDist = manhattanDistance(fromIndex, crownTile);
  const occupied = new Set(players.map((p) => p.position));

  // Prefer unoccupied empty tiles strictly closer to the crown (not the crown itself unless nothing else)
  const strictlyCloser: number[] = [];
  for (let i = 0; i < MIRAGE_TILE_COUNT; i += 1) {
    if (i === fromIndex || i === crownTile) continue;
    if (tiles[i] === 'empty' && !occupied.has(i) && manhattanDistance(i, crownTile) < currentDist) {
      strictlyCloser.push(i);
    }
  }

  if (strictlyCloser.length > 0) {
    // Pick among the closest safe tiles (distance <= minDist + 1)
    let minDist = Infinity;
    for (const t of strictlyCloser) {
      const d = manhattanDistance(t, crownTile);
      if (d < minDist) minDist = d;
    }
    const best = strictlyCloser.filter((t) => manhattanDistance(t, crownTile) === minDist);
    const picked = pickRandomTile(best, initialSeed);
    return { tile: picked.tile ?? best[0], seed: picked.seed };
  }

  // Fallback: any safe empty tile adjacent to crown (even if already adjacent)
  const nearCrown = getAdjacentTiles(crownTile).filter(
    (i) => i !== fromIndex && tiles[i] === 'empty',
  );
  if (nearCrown.length > 0) {
    const picked = pickRandomTile(nearCrown, initialSeed);
    return { tile: picked.tile ?? nearCrown[0], seed: picked.seed };
  }

  return { tile: fromIndex, seed: initialSeed };
}

/** Moves a pawn up to `steps` orthogonal tiles closer to `targetTile`. */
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

  const crownTile = 12; // Center of the 5x5 board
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
 * any tile with an opponent's Promise Pin OR any tile orthogonally adjacent to your pawn.
 */
export function getValidXRayTiles(state: MirageState, actorSeat: RoomSeatIndex): number[] {
  if (state.phase !== 'PLAYING') return [];
  const current = state.players[state.currentTurnIndex];
  if (!current || current.seat !== actorSeat) return [];
  if (current.truthCoins <= 0 || state.xrayUsedThisTurn) return [];

  const set = new Set<number>(getAdjacentTiles(current.position));
  for (const pin of state.pins) {
    if (pin.seat !== actorSeat) {
      set.add(pin.tileIndex);
    }
  }
  return Array.from(set);
}

/** Checks if a Promise Pin is considered a lie given the true underlying tile. */
export function isPinALie(pinKind: MiragePinKind, actualTile: MirageTileType): boolean {
  if (pinKind === 'safe') {
    return actualTile === 'trap';
  }
  // pinKind === 'danger'
  return actualTile === 'empty' || actualTile === 'portal';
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

  // Tapping the exact same tile with the exact same pin kind removes the pin cleanly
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
 * - Caught Lying: liar bounces back 2 tiles toward start, liar's pin shatters, challenger earns free extra move!
 * - Told the Truth: challenger spends 1 Truth Coin, honest player gets 1-turn Pastel Shield (`🛡️`).
 * - Unpinned adjacent tile: challenger spends 1 Truth Coin to expose true tile to all players.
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
  const actualTile = state.tiles[tileIndex] ?? 'empty';
  const opponentPin = state.pins.find((p) => p.tileIndex === tileIndex && p.seat !== challengerSeat) ?? null;

  const nextPlayers = state.players.map((p) => ({ ...p }));
  let nextPins = [...state.pins];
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
      // Challenger earns a free extra move (and keeps their Truth Coin!)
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
    // Plain scan of an adjacent unpinned tile costs 1 Truth Coin
    nextPlayers[challengerIdx].truthCoins = Math.max(0, nextPlayers[challengerIdx].truthCoins - 1);
  }

  const nextXRaySeq = (state.lastXRay?.seq ?? 0) + 1;

  return {
    ...state,
    stateVersion: state.stateVersion + 1,
    players: nextPlayers,
    pins: nextPins,
    extraMovePending,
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
 * Applies a legal orthogonal step for the active player, resolves Crown collection,
 * hidden layer triggers (`trap` / `portal` / `freeze` / `steal`), tile relocation,
 * extra moves, round increment, and 4-round Mirage Flip.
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
  const fromTile = actor.position;
  const fromRC = tileToRowCol(fromTile);
  const toRC = tileToRowCol(targetIndex);
  const dr = toRC.row - fromRC.row;
  const dc = toRC.col - fromRC.col;

  actor.position = targetIndex;

  let nextTiles = [...state.tiles];
  let nextCrownTile = state.crownTile;
  let nextSeed = state.rngSeed;
  let nextPins = [...state.pins];
  let lastReveal = state.lastReveal;
  let eventKind: MirageEventKind = 'move';
  let eventTargetSeat: RoomSeatIndex | null = null;
  let eventTileIndex: number | null = targetIndex;

  const tryCollectCrown = (atTile: number): boolean => {
    if (atTile !== nextCrownTile) return false;
    actor.crowns += 1;
    eventKind = 'crown';
    eventTileIndex = atTile;
    if (actor.crowns < MIRAGE_CROWNS_TO_WIN) {
      const spawned = spawnNextCrownTile(nextTiles, nextPlayers, nextCrownTile, nextSeed);
      nextCrownTile = spawned.tile;
      nextSeed = spawned.seed;
    }
    return true;
  };

  // 1. Check Crown on direct landing
  const directCrown = tryCollectCrown(targetIndex);

  // 2. Check hidden tile layer (only if game hasn't ended yet)
  const landedLayer = nextTiles[targetIndex];
  if (actor.crowns < MIRAGE_CROWNS_TO_WIN && landedLayer !== 'empty') {
    const revealSeq = (state.lastReveal?.seq ?? 0) + 1;
    lastReveal = {
      seq: revealSeq,
      tileIndex: targetIndex,
      tileType: landedLayer,
      actorSeat,
      timestamp: nowMs,
    };

    // Clear any stale pins sitting on a revealed & relocated tile
    nextPins = nextPins.filter((p) => p.tileIndex !== targetIndex);

    if (landedLayer === 'trap') {
      if (actor.shieldTurns > 0) {
        actor.shieldTurns = 0;
        eventKind = 'trap_shielded';
      } else {
        actor.position = actor.startTile;
        eventKind = 'trap';
      }
      const reloc = relocateHiddenTile(nextTiles, targetIndex, 'trap', nextCrownTile, nextPlayers, nextSeed);
      nextTiles = reloc.tiles;
      nextSeed = reloc.seed;
    } else if (landedLayer === 'portal') {
      const dest = findPortalDestination(nextTiles, targetIndex, nextCrownTile, nextPlayers, nextSeed);
      nextSeed = dest.seed;
      actor.position = dest.tile;
      eventKind = 'portal';
      eventTileIndex = dest.tile;
      const reloc = relocateHiddenTile(nextTiles, targetIndex, 'portal', nextCrownTile, nextPlayers, nextSeed);
      nextTiles = reloc.tiles;
      nextSeed = reloc.seed;
    } else if (landedLayer === 'freeze') {
      // Slide up to 2 extra tiles in movement direction, stopping cleanly at board borders
      let curRow = toRC.row;
      let curCol = toRC.col;
      let slidCrown = false;
      for (let step = 0; step < 2; step += 1) {
        const nr = curRow + dr;
        const nc = curCol + dc;
        if (nr < 0 || nr >= MIRAGE_GRID_SIZE || nc < 0 || nc >= MIRAGE_GRID_SIZE) break;
        curRow = nr;
        curCol = nc;
        const slidTile = rowColToTile(curRow, curCol);
        actor.position = slidTile;
        if (actor.crowns < MIRAGE_CROWNS_TO_WIN && tryCollectCrown(slidTile)) {
          slidCrown = true;
        }
      }
      if (!directCrown && !slidCrown) {
        eventKind = 'freeze';
        eventTileIndex = actor.position;
      }
      const reloc = relocateHiddenTile(nextTiles, targetIndex, 'freeze', nextCrownTile, nextPlayers, nextSeed);
      nextTiles = reloc.tiles;
      nextSeed = reloc.seed;
    } else if (landedLayer === 'steal') {
      // Nearest opponent with >= 1 Crown
      const victims = nextPlayers
        .filter((p) => p.seat !== actorSeat && p.crowns >= 1)
        .sort((a, b) => {
          const da = manhattanDistance(actor.position, a.position);
          const db = manhattanDistance(actor.position, b.position);
          if (da !== db) return da - db;
          if (b.crowns !== a.crowns) return b.crowns - a.crowns;
          return a.seat - b.seat;
        });

      if (victims.length > 0) {
        const victim = victims[0];
        victim.crowns -= 1;
        actor.crowns += 1;
        eventKind = 'steal_crown';
        eventTargetSeat = victim.seat;
      } else {
        actor.truthCoins += 1;
        eventKind = 'steal_coin';
      }
      const reloc = relocateHiddenTile(nextTiles, targetIndex, 'steal', nextCrownTile, nextPlayers, nextSeed);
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

  // 4. Consume free extra move (from catching a liar) or advance turn
  if (state.extraMovePending) {
    return {
      ...state,
      stateVersion: state.stateVersion + 1,
      tiles: nextTiles,
      crownTile: nextCrownTile,
      players: nextPlayers,
      pins: nextPins,
      extraMovePending: false,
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

  // Advance turn & expire actor's 1-turn shield if they survived their own turn without needing it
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
    nextVisionOffset = (state.visionOffset + 1) % 4;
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
 * Smart AI decision maker using ONLY the AI player's own Split-Reality vision layer(s)
 * and public board Promise Pins (never cheats!).
 */
export function chooseMirageAiDecision(state: MirageState, aiOrderIndex: number): MirageAiDecision | null {
  if (state.phase !== 'PLAYING') return null;
  const ai = state.players[aiOrderIndex];
  if (!ai || aiOrderIndex !== state.currentTurnIndex) return null;

  const legal = getAdjacentTiles(ai.position);
  if (legal.length === 0) return null;

  const aiVision = getPlayerVisionLayers(
    state.players.length,
    aiOrderIndex,
    state.round,
    state.visionOffset,
  );
  const canSee = (layer: MirageTileType): boolean =>
    layer !== 'empty' && aiVision.includes(layer);

  // 1. Consider X-Ray if AI sees a blatant lie on an opponent's Promise Pin!
  let xrayTile: number | undefined;
  if (ai.truthCoins > 0 && !state.xrayUsedThisTurn) {
    for (const pin of state.pins) {
      if (pin.seat === ai.seat) continue;
      const actual = state.tiles[pin.tileIndex];
      if (pin.kind === 'safe' && canSee(actual) && actual === 'trap') {
        xrayTile = pin.tileIndex;
        break;
      }
      if (pin.kind === 'danger' && canSee(actual) && actual === 'portal') {
        xrayTile = pin.tileIndex;
        break;
      }
    }
  }

  // 2. Score each legal orthogonal step using only what AI can see + Crown distance
  const anyOpponentHasCrown = state.players.some((p) => p.seat !== ai.seat && p.crowns >= 1);
  let bestTile = legal[0];
  let bestScore = -Infinity;

  for (const tile of legal) {
    let score = -manhattanDistance(tile, state.crownTile) * 12;

    if (tile === state.crownTile) {
      score += 200;
    }

    const actual = state.tiles[tile];
    if (canSee(actual)) {
      if (actual === 'trap') {
        score += ai.shieldTurns > 0 ? 4 : -140;
      } else if (actual === 'portal') {
        score += manhattanDistance(tile, state.crownTile) >= 2 ? 32 : 8;
      } else if (actual === 'steal') {
        score += anyOpponentHasCrown ? 85 : 18;
      } else if (actual === 'freeze') {
        // Check if freeze slide goes closer to crown
        const fRC = tileToRowCol(ai.position);
        const tRC = tileToRowCol(tile);
        const dr = tRC.row - fRC.row;
        const dc = tRC.col - fRC.col;
        const endR = Math.max(0, Math.min(MIRAGE_GRID_SIZE - 1, tRC.row + dr * 2));
        const endC = Math.max(0, Math.min(MIRAGE_GRID_SIZE - 1, tRC.col + dc * 2));
        const endTile = rowColToTile(endR, endC);
        score += (manhattanDistance(tile, state.crownTile) - manhattanDistance(endTile, state.crownTile)) * 11;
      }
    }

    // Mild caution around opponent's Danger pin (human-like mind games!)
    const oppPin = state.pins.find((p) => p.tileIndex === tile && p.seat !== ai.seat);
    if (oppPin && !canSee(actual)) {
      score += oppPin.kind === 'danger' ? -6 : 4;
    }

    // Deterministic tie-break using seed + tile
    const jitter = (((state.rngSeed ^ (tile * 2654435761)) >>> 0) % 7) * 0.25;
    score += jitter;

    if (score > bestScore) {
      bestScore = score;
      bestTile = tile;
    }
  }

  // 3. Occasionally drop a truthful or playful bluff Promise Pin (~40% of turns)
  let optionalPin: MirageAiDecision['optionalPin'];
  const pinRoll = ((state.rngSeed + state.round * 31 + aiOrderIndex * 17) >>> 0) % 10;
  if (pinRoll < 4) {
    // Look for a tile AI can see near an opponent or near the Crown
    const visibleSpecials: { idx: number; layer: MirageLayerType }[] = [];
    for (let i = 0; i < MIRAGE_TILE_COUNT; i += 1) {
      const t = state.tiles[i];
      if (t !== 'empty' && aiVision.includes(t)) {
        visibleSpecials.push({ idx: i, layer: t });
      }
    }

    if (visibleSpecials.length > 0) {
      const pick = visibleSpecials[(state.round + aiOrderIndex) % visibleSpecials.length];
      const doBluff = pinRoll === 0; // 1 in 4 pins is a playful bluff!
      if (pick.layer === 'trap') {
        optionalPin = {
          tileIndex: pick.idx,
          kind: doBluff ? 'safe' : 'danger',
          isBluff: doBluff,
        };
      } else if (pick.layer === 'portal') {
        optionalPin = {
          tileIndex: pick.idx,
          kind: doBluff ? 'danger' : 'safe',
          isBluff: doBluff,
        };
      } else {
        optionalPin = {
          tileIndex: pick.idx,
          kind: doBluff ? 'danger' : 'safe',
          isBluff: false,
        };
      }
    }
  }

  return { optionalPin, xrayTile, moveTile: bestTile };
}
