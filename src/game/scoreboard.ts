export type ScoreboardGameKey = 'hez2' | 'pool' | 'parcheesi' | 'monopoly' | 'mirage' | 'impostor';
export type ScoreboardTab = 'overall' | ScoreboardGameKey;

export const SCOREBOARD_GAMES: readonly ScoreboardGameKey[] = [
  'hez2',
  'pool',
  'parcheesi',
  'monopoly',
  'mirage',
  'impostor',
];

export const SCOREBOARD_STORAGE_KEY = 'titrit_scoreboard_v1';
export const POINTS_PER_WIN = 10;
export const POINTS_PER_PLAY = 2;
const MAX_RECORDED_MATCH_IDS = 120;

export interface GameStatEntry {
  wins: number;
  played: number;
  points: number;
}

export interface PlayerScoreRecord {
  id: string;
  seat: number;
  name: string;
  games: Record<ScoreboardGameKey, GameStatEntry>;
}

export interface ScoreboardStore {
  version: 1;
  players: Record<string, PlayerScoreRecord>;
  recordedMatchIds: string[];
}

export interface ScoreboardRosterPlayer {
  id: string;
  seat: number;
  name: string;
  coins?: number;
  isBot?: boolean;
}

export interface LeaderboardRow {
  rank: number;
  id: string;
  seat: number;
  name: string;
  wins: number;
  played: number;
  points: number;
  winRate: number;
  coins?: number;
  isBot?: boolean;
  breakdown: Record<ScoreboardGameKey, GameStatEntry>;
}

export interface TopThreePodium {
  first: LeaderboardRow | null;
  second: LeaderboardRow | null;
  third: LeaderboardRow | null;
}

export function createEmptyGamesMap(): Record<ScoreboardGameKey, GameStatEntry> {
  return {
    hez2: { wins: 0, played: 0, points: 0 },
    pool: { wins: 0, played: 0, points: 0 },
    parcheesi: { wins: 0, played: 0, points: 0 },
    monopoly: { wins: 0, played: 0, points: 0 },
    mirage: { wins: 0, played: 0, points: 0 },
    impostor: { wins: 0, played: 0, points: 0 },
  };
}

export function createEmptyScoreboardStore(): ScoreboardStore {
  return {
    version: 1,
    players: {},
    recordedMatchIds: [],
  };
}

function sanitizeCount(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.round(value));
}

function sanitizeGameEntry(raw: unknown): GameStatEntry {
  if (!raw || typeof raw !== 'object') {
    return { wins: 0, played: 0, points: 0 };
  }
  const obj = raw as Partial<GameStatEntry>;
  const wins = sanitizeCount(obj.wins);
  const played = Math.max(wins, sanitizeCount(obj.played));
  const computedMin = wins * POINTS_PER_WIN + played * POINTS_PER_PLAY;
  const points = Math.max(computedMin, sanitizeCount(obj.points));
  return { wins, played, points };
}

export function parseScoreboardStore(raw: string | null): ScoreboardStore {
  if (!raw) return createEmptyScoreboardStore();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return createEmptyScoreboardStore();
    const obj = parsed as Partial<ScoreboardStore>;
    const cleanPlayers: Record<string, PlayerScoreRecord> = {};

    if (obj.players && typeof obj.players === 'object') {
      for (const [key, val] of Object.entries(obj.players)) {
        if (!val || typeof val !== 'object') continue;
        const rec = val as Partial<PlayerScoreRecord>;
        const id = typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim() : key;
        const seat =
          typeof rec.seat === 'number' && Number.isFinite(rec.seat)
            ? Math.max(0, Math.min(3, Math.trunc(rec.seat)))
            : 0;
        const name = typeof rec.name === 'string' && rec.name.trim() ? rec.name.trim() : id;
        const games = createEmptyGamesMap();
        for (const gk of SCOREBOARD_GAMES) {
          games[gk] = sanitizeGameEntry(rec.games?.[gk]);
        }
        cleanPlayers[id] = { id, seat, name, games };
      }
    }

    const recordedMatchIds = Array.isArray(obj.recordedMatchIds)
      ? obj.recordedMatchIds
          .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
          .slice(-MAX_RECORDED_MATCH_IDS)
      : [];

    return {
      version: 1,
      players: cleanPlayers,
      recordedMatchIds,
    };
  } catch {
    return createEmptyScoreboardStore();
  }
}

export function loadScoreboardStore(): ScoreboardStore {
  if (typeof window === 'undefined') return createEmptyScoreboardStore();
  try {
    return parseScoreboardStore(window.localStorage.getItem(SCOREBOARD_STORAGE_KEY));
  } catch {
    return createEmptyScoreboardStore();
  }
}

export function saveScoreboardStore(store: ScoreboardStore): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SCOREBOARD_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore private-mode / quota storage failures
  }
}

export function resetScoreboardStore(): ScoreboardStore {
  const empty = createEmptyScoreboardStore();
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(SCOREBOARD_STORAGE_KEY);
    } catch {
      // Ignore storage failures
    }
  }
  return empty;
}

export function calculateWinRate(wins: number, played: number): number {
  if (played <= 0 || wins <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((wins / played) * 100)));
}

export function recordMatchScoreboardResult(
  store: ScoreboardStore,
  params: {
    matchId: string;
    gameKey: ScoreboardGameKey;
    participants: readonly { id: string; seat: number; name: string }[];
    winnerIds: readonly string[];
  },
): { store: ScoreboardStore; recorded: boolean } {
  const matchId = params.matchId.trim();
  if (!matchId || params.participants.length === 0) {
    return { store, recorded: false };
  }
  if (store.recordedMatchIds.includes(matchId)) {
    return { store, recorded: false };
  }

  const nextPlayers: Record<string, PlayerScoreRecord> = {};
  for (const [id, rec] of Object.entries(store.players)) {
    const gamesCopy = createEmptyGamesMap();
    for (const gk of SCOREBOARD_GAMES) {
      gamesCopy[gk] = { ...rec.games[gk] };
    }
    nextPlayers[id] = { ...rec, games: gamesCopy };
  }

  const primaryWinnerId = params.winnerIds[0] ?? null;

  for (const p of params.participants) {
    const existing = nextPlayers[p.id];
    const games = existing ? existing.games : createEmptyGamesMap();
    const isWinner =
      params.gameKey === 'impostor'
        ? params.winnerIds.includes(p.id)
        : primaryWinnerId === p.id;
    const prev = games[params.gameKey];

    games[params.gameKey] = {
      wins: prev.wins + (isWinner ? 1 : 0),
      played: prev.played + 1,
      points: prev.points + POINTS_PER_PLAY + (isWinner ? POINTS_PER_WIN : 0),
    };

    nextPlayers[p.id] = {
      id: p.id,
      seat: p.seat,
      name: p.name.trim() || existing?.name || p.id,
      games,
    };
  }

  return {
    store: {
      version: 1,
      players: nextPlayers,
      recordedMatchIds: [...store.recordedMatchIds, matchId].slice(-MAX_RECORDED_MATCH_IDS),
    },
    recorded: true,
  };
}

export function buildLeaderboardRows(
  store: ScoreboardStore,
  tab: ScoreboardTab,
  activeRoster: readonly ScoreboardRosterPlayer[] = [],
): LeaderboardRow[] {
  const merged = new Map<string, { rec: PlayerScoreRecord; coins?: number; isBot?: boolean }>();

  for (const [id, rec] of Object.entries(store.players)) {
    merged.set(id, { rec });
  }

  for (const p of activeRoster) {
    const prev = merged.get(p.id);
    if (prev) {
      merged.set(p.id, {
        rec: {
          ...prev.rec,
          seat: p.seat,
          name: p.name.trim() || prev.rec.name,
        },
        coins: p.coins,
        isBot: p.isBot,
      });
    } else {
      merged.set(p.id, {
        rec: {
          id: p.id,
          seat: p.seat,
          name: p.name.trim() || p.id,
          games: createEmptyGamesMap(),
        },
        coins: p.coins,
        isBot: p.isBot,
      });
    }
  }

  const rows: Omit<LeaderboardRow, 'rank'>[] = [];
  for (const { rec, coins, isBot } of merged.values()) {
    let wins = 0;
    let played = 0;
    let points = 0;

    if (tab === 'overall') {
      for (const gk of SCOREBOARD_GAMES) {
        wins += rec.games[gk].wins;
        played += rec.games[gk].played;
        points += rec.games[gk].points;
      }
    } else {
      wins = rec.games[tab].wins;
      played = rec.games[tab].played;
      points = rec.games[tab].points;
    }

    rows.push({
      id: rec.id,
      seat: rec.seat,
      name: rec.name,
      wins,
      played,
      points,
      winRate: calculateWinRate(wins, played),
      coins,
      isBot,
      breakdown: rec.games,
    });
  }

  rows.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (b.winRate !== a.winRate) return b.winRate - a.winRate;
    return a.seat - b.seat;
  });

  return rows.map((row, idx) => ({
    ...row,
    rank: idx + 1,
  }));
}

export function getTopThreePodium(rows: readonly LeaderboardRow[]): TopThreePodium {
  const hasPlayed = rows.some((r) => r.played > 0 || r.points > 0);
  if (!hasPlayed || rows.length === 0) {
    return { first: null, second: null, third: null };
  }
  return {
    first: rows[0] ?? null,
    second: rows[1] ?? null,
    third: rows[2] ?? null,
  };
}
