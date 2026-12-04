import {
  ROOM_SEAT_COLOR_ORDER,
  type Language,
  type RoomSeatColor,
  type RoomSeatIndex,
} from '../types/duoplay';
import {
  IMPOSTOR_CHAR_ORDER,
  IMPOSTOR_CLUE_TURN_MS,
  IMPOSTOR_DEBATE_MS,
  IMPOSTOR_LAST_CHANCE_MS,
  IMPOSTOR_ROLE_REVEAL_MS,
  IMPOSTOR_VOTE_REVEAL_MS,
  IMPOSTOR_VOTING_MS,
  type ImpostorAction,
  type ImpostorCategoryChoice,
  type ImpostorCharId,
  type ImpostorMode,
  type ImpostorPlayer,
  type ImpostorRole,
  type ImpostorState,
} from './impostorTypes';
import {
  buildLastChanceOptions,
  getWordPairById,
  IMPOSTOR_BLUFF_CLUES,
  nextImpostorSeed,
  pickWordPairForCategory,
} from './impostorWords';

export interface ImpostorParticipantInput {
  seat: RoomSeatIndex;
  name: string;
  color?: RoomSeatColor;
  isAi?: boolean;
  character?: ImpostorCharId;
}

const COMEDY_BOT_NAMES: Record<Language, readonly string[]> = {
  fr: ['Inspecteur Blague', 'Zorro Rigolo', 'Diva Masquée', 'Tonton Ninja'],
  en: ['Inspector Gag', 'Zorro Rascal', 'Masked Diva', 'Uncle Ninja'],
  ar: ['المفتش ضحك', 'زورو الماكر', 'ديفا المقنعة', 'عمي نينجا'],
};

function sanitizeClueText(raw?: string): string {
  if (!raw) return '';
  return raw.replace(/\s+/g, ' ').trim().slice(0, 72);
}

function buildNormalizedParticipants(
  inputs: ImpostorParticipantInput[],
  lang: Language = 'fr',
): ImpostorParticipantInput[] {
  const deduped: ImpostorParticipantInput[] = [];
  const usedSeats = new Set<RoomSeatIndex>();

  for (const item of inputs.slice(0, 4)) {
    if (usedSeats.has(item.seat)) continue;
    usedSeats.add(item.seat);
    deduped.push(item);
  }

  // Ensure minimum 3 seats (auto-fill Comedy AI Bots up to 4 seats for 1P/2P rooms)
  const targetCount = deduped.length >= 3 ? deduped.length : 4;
  const botNames = COMEDY_BOT_NAMES[lang] ?? COMEDY_BOT_NAMES.fr;
  const allSeats: RoomSeatIndex[] = [0, 1, 2, 3];

  for (const seat of allSeats) {
    if (deduped.length >= targetCount) break;
    if (usedSeats.has(seat)) continue;
    usedSeats.add(seat);
    deduped.push({
      seat,
      name: botNames[seat] ?? `Bot ${seat + 1}`,
      color: ROOM_SEAT_COLOR_ORDER[seat],
      isAi: true,
      character: IMPOSTOR_CHAR_ORDER[seat],
    });
  }

  return deduped.sort((a, b) => a.seat - b.seat);
}

function assignRoundSecrets(
  players: ImpostorPlayer[],
  mode: ImpostorMode,
  selectedCategory: ImpostorCategoryChoice,
  seed: number,
): {
  players: ImpostorPlayer[];
  impostorSeat: RoomSeatIndex;
  categoryId: ImpostorState['categoryId'];
  wordPairId: string;
  lastChanceOptionIds: string[];
  nextSeed: number;
} {
  const s1 = nextImpostorSeed(seed);
  const impostorIndex = s1 % players.length;
  const impostorSeat = players[impostorIndex]?.seat ?? players[0].seat;

  const picked = pickWordPairForCategory(selectedCategory, s1);
  const lastChance = buildLastChanceOptions(
    picked.pair.categoryId,
    picked.pair.id,
    picked.nextSeed,
  );

  const impostorRole: ImpostorRole = mode === 'barra' ? 'impostor' : 'intruder';
  const nextPlayers: ImpostorPlayer[] = players.map((p) => ({
    ...p,
    role: p.seat === impostorSeat ? impostorRole : 'crew',
    ready: p.isAi,
    votedFor: null,
    wantsVoteNow: false,
    clues: [],
    lastReaction: null,
    lastReactionAt: 0,
  }));

  return {
    players: nextPlayers,
    impostorSeat,
    categoryId: picked.pair.categoryId,
    wordPairId: picked.pair.id,
    lastChanceOptionIds: lastChance.optionIds,
    nextSeed: lastChance.nextSeed,
  };
}

export function createInitialImpostorState(
  participants: ImpostorParticipantInput[],
  nowMs: number = Date.now(),
  options?: {
    mode?: ImpostorMode;
    selectedCategory?: ImpostorCategoryChoice;
    lang?: Language;
    seed?: number;
  },
): ImpostorState {
  const normalized = buildNormalizedParticipants(participants, options?.lang ?? 'fr');
  const mode: ImpostorMode = options?.mode ?? 'barra';
  const selectedCategory: ImpostorCategoryChoice = options?.selectedCategory ?? 'random';
  const baseSeed = ((options?.seed ?? nowMs) ^ 0x5f3759df) >>> 0;

  const usedChars = new Set<ImpostorCharId>();
  const basePlayers: ImpostorPlayer[] = normalized.map((p, idx) => {
    let char: ImpostorCharId = p.character ?? IMPOSTOR_CHAR_ORDER[idx % IMPOSTOR_CHAR_ORDER.length];
    if (usedChars.has(char)) {
      const available = IMPOSTOR_CHAR_ORDER.find((c) => !usedChars.has(c));
      if (available) char = available;
    }
    usedChars.add(char);
    return {
      seat: p.seat,
      name: p.name,
      color: p.color ?? ROOM_SEAT_COLOR_ORDER[idx % ROOM_SEAT_COLOR_ORDER.length],
      isAi: Boolean(p.isAi),
      character: char,
      role: 'crew',
      ready: Boolean(p.isAi),
      votedFor: null,
      wantsVoteNow: false,
      clues: [],
      lastReaction: null,
      lastReactionAt: 0,
    };
  });

  const dealt = assignRoundSecrets(basePlayers, mode, selectedCategory, baseSeed);

  return {
    matchId: `impostor-${nowMs}-${dealt.nextSeed % 10000}`,
    turnVersion: 1,
    phase: 'pre_match',
    mode,
    selectedCategory,
    categoryId: dealt.categoryId,
    wordPairId: dealt.wordPairId,
    players: dealt.players,
    impostorSeat: dealt.impostorSeat,
    clueRoundNumber: 1,
    activeClueOrderIndex: 0,
    phaseStartedAt: nowMs,
    phaseDeadline: 0,
    accusedSeat: null,
    voteTally: {},
    lastChanceOptionIds: dealt.lastChanceOptionIds,
    lastChanceGuessId: null,
    winnerSide: null,
    winnerSeats: [],
    endReason: null,
    mvpSeat: null,
    rngSeed: dealt.nextSeed,
    updatedAt: nowMs,
  };
}

/**
 * Returns the localized secret word (or null for a Barra Salfa impostor who gets NO word).
 */
export function getImpostorWordForSeat(
  state: ImpostorState,
  seat: RoomSeatIndex,
  lang: Language,
): { role: ImpostorRole; word: string | null } {
  const player = state.players.find((p) => p.seat === seat);
  const role: ImpostorRole = player?.role ?? 'crew';
  const pair = getWordPairById(state.wordPairId);
  if (role === 'impostor') {
    return { role, word: null };
  }
  if (role === 'intruder') {
    return { role, word: pair.intruder[lang] };
  }
  return { role, word: pair.secret[lang] };
}

function advanceToClueRound(state: ImpostorState, nowMs: number): ImpostorState {
  return {
    ...state,
    turnVersion: state.turnVersion + 1,
    phase: 'clue_round',
    clueRoundNumber: 1,
    activeClueOrderIndex: 0,
    phaseStartedAt: nowMs,
    phaseDeadline: nowMs + IMPOSTOR_CLUE_TURN_MS,
    updatedAt: nowMs,
  };
}

function advanceClueCursor(
  state: ImpostorState,
  updatedPlayers: ImpostorPlayer[],
  nowMs: number,
): ImpostorState {
  const nextIndex = state.activeClueOrderIndex + 1;
  if (nextIndex < updatedPlayers.length) {
    return {
      ...state,
      turnVersion: state.turnVersion + 1,
      players: updatedPlayers,
      activeClueOrderIndex: nextIndex,
      phaseStartedAt: nowMs,
      phaseDeadline: nowMs + IMPOSTOR_CLUE_TURN_MS,
      updatedAt: nowMs,
    };
  }

  if (state.clueRoundNumber === 1) {
    return {
      ...state,
      turnVersion: state.turnVersion + 1,
      players: updatedPlayers,
      clueRoundNumber: 2,
      activeClueOrderIndex: 0,
      phaseStartedAt: nowMs,
      phaseDeadline: nowMs + IMPOSTOR_CLUE_TURN_MS,
      updatedAt: nowMs,
    };
  }

  // Both clue rounds complete -> open Voice Debate!
  return {
    ...state,
    turnVersion: state.turnVersion + 1,
    players: updatedPlayers.map((p) => ({ ...p, wantsVoteNow: false })),
    phase: 'debate',
    phaseStartedAt: nowMs,
    phaseDeadline: nowMs + IMPOSTOR_DEBATE_MS,
    updatedAt: nowMs,
  };
}

function resolveVotingInternal(
  state: ImpostorState,
  players: ImpostorPlayer[],
  nowMs: number,
): ImpostorState {
  const tally: Record<string, number> = {};
  for (const p of players) {
    tally[String(p.seat)] = 0;
  }
  for (const p of players) {
    if (p.votedFor !== null && tally[String(p.votedFor)] !== undefined) {
      tally[String(p.votedFor)] += 1;
    }
  }

  let maxVotes = 0;
  for (const count of Object.values(tally)) {
    if (count > maxVotes) maxVotes = count;
  }

  const topSeats =
    maxVotes > 0
      ? players
          .map((p) => p.seat)
          .filter((seat) => (tally[String(seat)] ?? 0) === maxVotes)
      : [];

  const accusedSeat: RoomSeatIndex | null = topSeats.length === 1 ? topSeats[0] : null;

  return {
    ...state,
    turnVersion: state.turnVersion + 1,
    players,
    phase: 'vote_reveal',
    accusedSeat,
    voteTally: tally,
    phaseStartedAt: nowMs,
    phaseDeadline: nowMs + IMPOSTOR_VOTE_REVEAL_MS,
    updatedAt: nowMs,
  };
}

function computeMvpSeat(
  players: ImpostorPlayer[],
  impostorSeat: RoomSeatIndex,
  winnerSide: 'crew' | 'impostor',
): RoomSeatIndex {
  if (winnerSide === 'impostor') return impostorSeat;
  const sharpCrew = players.find(
    (p) => p.seat !== impostorSeat && p.votedFor === impostorSeat,
  );
  if (sharpCrew) return sharpCrew.seat;
  const anyCrew = players.find((p) => p.seat !== impostorSeat);
  return anyCrew ? anyCrew.seat : players[0].seat;
}

export function applyImpostorAction(
  state: ImpostorState,
  actorSeat: RoomSeatIndex,
  action: ImpostorAction,
  context: { isHostOrAi: boolean; nowMs?: number },
): ImpostorState {
  const nowMs = context.nowMs ?? Date.now();
  const actorIndex = state.players.findIndex((p) => p.seat === actorSeat);
  if (actorIndex === -1 && !context.isHostOrAi) {
    return state;
  }

  switch (action.type) {
    case 'SET_CHARACTER': {
      if (state.phase !== 'pre_match' || actorIndex === -1) return state;
      if (!IMPOSTOR_CHAR_ORDER.includes(action.character)) return state;
      const prevChar = state.players[actorIndex].character;
      if (prevChar === action.character) return state;
      const prevCharIdx = IMPOSTOR_CHAR_ORDER.indexOf(prevChar);
      const nextPlayers = state.players.map((p, idx) => {
        if (idx === actorIndex) {
          return { ...p, character: action.character };
        }
        if (p.isAi && p.character === action.character) {
          let swappedName = p.name;
          if (prevCharIdx >= 0) {
            for (const names of Object.values(COMEDY_BOT_NAMES)) {
              if (names.includes(p.name)) {
                swappedName = names[prevCharIdx] ?? p.name;
                break;
              }
            }
          }
          return { ...p, character: prevChar, name: swappedName };
        }
        return p;
      });
      return {
        ...state,
        turnVersion: state.turnVersion + 1,
        players: nextPlayers,
        updatedAt: nowMs,
      };
    }

    case 'SET_MODE': {
      if (state.phase !== 'pre_match' || !context.isHostOrAi) return state;
      if (state.mode === action.mode) return state;
      return {
        ...state,
        turnVersion: state.turnVersion + 1,
        mode: action.mode,
        updatedAt: nowMs,
      };
    }

    case 'SET_CATEGORY': {
      if (state.phase !== 'pre_match' || !context.isHostOrAi) return state;
      if (state.selectedCategory === action.category) return state;
      return {
        ...state,
        turnVersion: state.turnVersion + 1,
        selectedCategory: action.category,
        updatedAt: nowMs,
      };
    }

    case 'CONFIRM_PRE_MATCH': {
      if (state.phase !== 'pre_match' || !context.isHostOrAi) return state;
      const dealt = assignRoundSecrets(
        state.players,
        state.mode,
        state.selectedCategory,
        state.rngSeed,
      );
      return {
        ...state,
        turnVersion: state.turnVersion + 1,
        phase: 'role_reveal',
        categoryId: dealt.categoryId,
        wordPairId: dealt.wordPairId,
        players: dealt.players,
        impostorSeat: dealt.impostorSeat,
        clueRoundNumber: 1,
        activeClueOrderIndex: 0,
        accusedSeat: null,
        voteTally: {},
        lastChanceOptionIds: dealt.lastChanceOptionIds,
        lastChanceGuessId: null,
        winnerSide: null,
        winnerSeats: [],
        endReason: null,
        mvpSeat: null,
        rngSeed: dealt.nextSeed,
        phaseStartedAt: nowMs,
        phaseDeadline: nowMs + IMPOSTOR_ROLE_REVEAL_MS,
        updatedAt: nowMs,
      };
    }

    case 'MARK_READY': {
      if (state.phase !== 'role_reveal' || actorIndex === -1) return state;
      const nextPlayers = state.players.map((p, idx) =>
        idx === actorIndex ? { ...p, ready: true } : p,
      );
      const allHumansReady = nextPlayers.every((p) => p.isAi || p.ready);
      if (allHumansReady) {
        return advanceToClueRound({ ...state, players: nextPlayers }, nowMs);
      }
      return {
        ...state,
        turnVersion: state.turnVersion + 1,
        players: nextPlayers,
        updatedAt: nowMs,
      };
    }

    case 'ADVANCE_ROLE_REVEAL': {
      if (state.phase !== 'role_reveal' || !context.isHostOrAi) return state;
      return advanceToClueRound(state, nowMs);
    }

    case 'SUBMIT_CLUE': {
      if (state.phase !== 'clue_round') return state;
      const activePlayer = state.players[state.activeClueOrderIndex];
      if (!activePlayer) return state;
      if (activePlayer.seat !== actorSeat && !context.isHostOrAi) return state;
      const clean = sanitizeClueText(action.text);
      const nextPlayers = state.players.map((p, idx) =>
        idx === state.activeClueOrderIndex
          ? { ...p, clues: clean ? [...p.clues, clean] : p.clues }
          : p,
      );
      return advanceClueCursor(state, nextPlayers, nowMs);
    }

    case 'ADVANCE_CLUE_TURN': {
      if (state.phase !== 'clue_round' || !context.isHostOrAi) return state;
      return advanceClueCursor(state, state.players, nowMs);
    }

    case 'SEND_COMIC_STAMP': {
      if (
        actorIndex === -1 ||
        (state.phase !== 'debate' && state.phase !== 'clue_round' && state.phase !== 'voting')
      ) {
        return state;
      }
      const nextPlayers = state.players.map((p, idx) =>
        idx === actorIndex
          ? { ...p, lastReaction: action.reaction, lastReactionAt: nowMs }
          : p,
      );
      return {
        ...state,
        turnVersion: state.turnVersion + 1,
        players: nextPlayers,
        updatedAt: nowMs,
      };
    }

    case 'TOGGLE_VOTE_NOW': {
      if (state.phase !== 'debate' || actorIndex === -1) return state;
      const nextPlayers = state.players.map((p, idx) =>
        idx === actorIndex ? { ...p, wantsVoteNow: !p.wantsVoteNow } : p,
      );
      const humans = nextPlayers.filter((p) => !p.isAi);
      const readyHumans = humans.filter((p) => p.wantsVoteNow).length;
      const neededMajority = Math.floor(Math.max(1, humans.length) / 2) + 1;
      if (readyHumans >= neededMajority) {
        return {
          ...state,
          turnVersion: state.turnVersion + 1,
          players: nextPlayers.map((p) => ({ ...p, votedFor: null })),
          phase: 'voting',
          phaseStartedAt: nowMs,
          phaseDeadline: nowMs + IMPOSTOR_VOTING_MS,
          updatedAt: nowMs,
        };
      }
      return {
        ...state,
        turnVersion: state.turnVersion + 1,
        players: nextPlayers,
        updatedAt: nowMs,
      };
    }

    case 'ADVANCE_TO_VOTING': {
      if (state.phase !== 'debate' || !context.isHostOrAi) return state;
      return {
        ...state,
        turnVersion: state.turnVersion + 1,
        players: state.players.map((p) => ({ ...p, votedFor: null })),
        phase: 'voting',
        phaseStartedAt: nowMs,
        phaseDeadline: nowMs + IMPOSTOR_VOTING_MS,
        updatedAt: nowMs,
      };
    }

    case 'CAST_VOTE': {
      if (state.phase !== 'voting' || actorIndex === -1) return state;
      if (action.targetSeat === actorSeat) return state; // No self-vote
      const targetExists = state.players.some((p) => p.seat === action.targetSeat);
      if (!targetExists) return state;

      const nextPlayers = state.players.map((p, idx) =>
        idx === actorIndex ? { ...p, votedFor: action.targetSeat } : p,
      );

      // Once every player has cast a vote, jump cleanly to vote_reveal
      const everyoneVoted = nextPlayers.every((p) => p.votedFor !== null);
      if (everyoneVoted) {
        return resolveVotingInternal(state, nextPlayers, nowMs);
      }

      return {
        ...state,
        turnVersion: state.turnVersion + 1,
        players: nextPlayers,
        updatedAt: nowMs,
      };
    }

    case 'RESOLVE_VOTING': {
      if (state.phase !== 'voting' || !context.isHostOrAi) return state;
      return resolveVotingInternal(state, state.players, nowMs);
    }

    case 'ADVANCE_VOTE_REVEAL': {
      if (state.phase !== 'vote_reveal' || !context.isHostOrAi) return state;

      const crewSeats = state.players
        .filter((p) => p.seat !== state.impostorSeat)
        .map((p) => p.seat);

      // Tie or zero votes -> Impostor survives!
      if (state.accusedSeat === null) {
        return {
          ...state,
          turnVersion: state.turnVersion + 1,
          phase: 'game_over',
          winnerSide: 'impostor',
          winnerSeats: [state.impostorSeat],
          endReason: 'impostor_survived_tie',
          mvpSeat: computeMvpSeat(state.players, state.impostorSeat, 'impostor'),
          phaseStartedAt: nowMs,
          phaseDeadline: 0,
          updatedAt: nowMs,
        };
      }

      // Innocent accused -> Impostor survives!
      if (state.accusedSeat !== state.impostorSeat) {
        return {
          ...state,
          turnVersion: state.turnVersion + 1,
          phase: 'game_over',
          winnerSide: 'impostor',
          winnerSeats: [state.impostorSeat],
          endReason: 'impostor_survived_vote',
          mvpSeat: computeMvpSeat(state.players, state.impostorSeat, 'impostor'),
          phaseStartedAt: nowMs,
          phaseDeadline: 0,
          updatedAt: nowMs,
        };
      }

      // Actual Impostor was caught!
      if (state.mode === 'barra') {
        return {
          ...state,
          turnVersion: state.turnVersion + 1,
          phase: 'impostor_last_chance',
          lastChanceGuessId: null,
          phaseStartedAt: nowMs,
          phaseDeadline: nowMs + IMPOSTOR_LAST_CHANCE_MS,
          updatedAt: nowMs,
        };
      }

      // Undercover mode: catching the Intruder wins immediately for the Crew!
      return {
        ...state,
        turnVersion: state.turnVersion + 1,
        phase: 'game_over',
        winnerSide: 'crew',
        winnerSeats: crewSeats,
        endReason: 'impostor_caught_undercover',
        mvpSeat: computeMvpSeat(state.players, state.impostorSeat, 'crew'),
        phaseStartedAt: nowMs,
        phaseDeadline: 0,
        updatedAt: nowMs,
      };
    }

    case 'SUBMIT_LAST_CHANCE_GUESS': {
      if (state.phase !== 'impostor_last_chance') return state;
      if (actorSeat !== state.impostorSeat && !context.isHostOrAi) return state;
      if (!state.lastChanceOptionIds.includes(action.wordPairId)) return state;

      const guessedCorrectly = action.wordPairId === state.wordPairId;
      const crewSeats = state.players
        .filter((p) => p.seat !== state.impostorSeat)
        .map((p) => p.seat);

      return {
        ...state,
        turnVersion: state.turnVersion + 1,
        phase: 'game_over',
        lastChanceGuessId: action.wordPairId,
        winnerSide: guessedCorrectly ? 'impostor' : 'crew',
        winnerSeats: guessedCorrectly ? [state.impostorSeat] : crewSeats,
        endReason: guessedCorrectly ? 'impostor_guessed_word' : 'impostor_failed_guess',
        mvpSeat: computeMvpSeat(
          state.players,
          state.impostorSeat,
          guessedCorrectly ? 'impostor' : 'crew',
        ),
        phaseStartedAt: nowMs,
        phaseDeadline: 0,
        updatedAt: nowMs,
      };
    }

    case 'TIMEOUT_LAST_CHANCE': {
      if (state.phase !== 'impostor_last_chance' || !context.isHostOrAi) return state;
      const crewSeats = state.players
        .filter((p) => p.seat !== state.impostorSeat)
        .map((p) => p.seat);

      return {
        ...state,
        turnVersion: state.turnVersion + 1,
        phase: 'game_over',
        lastChanceGuessId: null,
        winnerSide: 'crew',
        winnerSeats: crewSeats,
        endReason: 'impostor_failed_guess',
        mvpSeat: computeMvpSeat(state.players, state.impostorSeat, 'crew'),
        phaseStartedAt: nowMs,
        phaseDeadline: 0,
        updatedAt: nowMs,
      };
    }

    case 'REMATCH': {
      if (!context.isHostOrAi) return state;
      const nextSeed = nextImpostorSeed(state.rngSeed ^ (nowMs & 0xffff));
      const dealt = assignRoundSecrets(
        state.players,
        state.mode,
        state.selectedCategory,
        nextSeed,
      );
      return {
        ...state,
        matchId: `impostor-${nowMs}-${dealt.nextSeed % 10000}`,
        turnVersion: 1,
        phase: 'role_reveal',
        categoryId: dealt.categoryId,
        wordPairId: dealt.wordPairId,
        players: dealt.players,
        impostorSeat: dealt.impostorSeat,
        clueRoundNumber: 1,
        activeClueOrderIndex: 0,
        accusedSeat: null,
        voteTally: {},
        lastChanceOptionIds: dealt.lastChanceOptionIds,
        lastChanceGuessId: null,
        winnerSide: null,
        winnerSeats: [],
        endReason: null,
        mvpSeat: null,
        rngSeed: dealt.nextSeed,
        phaseStartedAt: nowMs,
        phaseDeadline: nowMs + IMPOSTOR_ROLE_REVEAL_MS,
        updatedAt: nowMs,
      };
    }

    default:
      return state;
  }
}

/**
 * Computes a short, funny, role-aware comic clue for an AI bot on its clue turn.
 */
export function computeBotClue(
  state: ImpostorState,
  botSeat: RoomSeatIndex,
  lang: Language,
): string {
  const bot = state.players.find((p) => p.seat === botSeat);
  const pair = getWordPairById(state.wordPairId);
  const roundIdx = state.clueRoundNumber === 1 ? 0 : 1;
  const seed = nextImpostorSeed(state.rngSeed + botSeat * 31 + state.clueRoundNumber * 17);

  if (!bot || bot.role === 'impostor') {
    const bluffs = IMPOSTOR_BLUFF_CLUES[lang] ?? IMPOSTOR_BLUFF_CLUES.fr;
    return bluffs[seed % bluffs.length];
  }
  if (bot.role === 'intruder') {
    return pair.intruderClues[lang][roundIdx] ?? pair.intruderClues[lang][0];
  }
  return pair.crewClues[lang][(roundIdx + botSeat) % 2] ?? pair.crewClues[lang][0];
}

/**
 * Computes a smart-yet-playful vote target for an AI bot (never self-votes).
 */
export function computeBotVote(state: ImpostorState, botSeat: RoomSeatIndex): RoomSeatIndex {
  const candidates = state.players.filter((p) => p.seat !== botSeat);
  if (candidates.length === 0) return botSeat;

  const seed = nextImpostorSeed(state.rngSeed + botSeat * 97 + state.turnVersion * 13);
  const bot = state.players.find((p) => p.seat === botSeat);

  // If this bot IS the impostor, vote for a random crew member to deflect suspicion
  if (bot && bot.seat === state.impostorSeat) {
    return candidates[seed % candidates.length].seat;
  }

  // Crew bots suspect the actual impostor ~62% of the time for exciting balanced rounds
  const impostorCandidate = candidates.find((c) => c.seat === state.impostorSeat);
  if (impostorCandidate && seed % 100 < 62) {
    return impostorCandidate.seat;
  }

  return candidates[seed % candidates.length].seat;
}

/**
 * Computes an AI Impostor's dramatic Last Chance word guess (35% chance to nail it!).
 */
export function computeBotLastChanceGuess(state: ImpostorState): string {
  const options = state.lastChanceOptionIds;
  if (options.length === 0) return state.wordPairId;
  const seed = nextImpostorSeed(state.rngSeed + state.turnVersion * 53);
  if (seed % 100 < 35 && options.includes(state.wordPairId)) {
    return state.wordPairId;
  }
  const decoys = options.filter((id) => id !== state.wordPairId);
  if (decoys.length === 0) return options[0];
  return decoys[seed % decoys.length];
}
