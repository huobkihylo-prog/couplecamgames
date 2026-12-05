import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Clock,
  Crown,
  Eye,
  HelpCircle,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Target,
  Trophy,
  Vote,
} from 'lucide-react';
import type {
  ConnectionMode,
  PeerMessage,
  RoomPlayerSlot,
  RoomSeatIndex,
  VoiceConnectionStatus,
} from '../../types/duoplay';
import {
  IMPOSTOR_CLUE_TURN_MS,
  type ImpostorAction,
  type ImpostorCategoryChoice,
  type ImpostorCategoryId,
  type ImpostorCharId,
  type ImpostorMode,
  type ImpostorPlayer,
  type ImpostorReactionId,
  type ImpostorState,
} from '../../game/impostorTypes';
import {
  applyImpostorAction,
  computeBotClue,
  computeBotLastChanceGuess,
  computeBotVote,
  getImpostorWordForSeat,
} from '../../game/impostorEngine';
import { getWordPairById } from '../../game/impostorWords';
import type { ActiveMatchStake } from '../../game/coinsEngine';
import { impostorAudio } from '../../utils/impostorAudio';
import { loadGearPrefs, saveGearPrefs } from '../../utils/gearPrefs';
import { useI18n } from '../../i18n/LanguageContext';
import type { Language } from '../../types/duoplay';
import { useGameFullscreen } from '../../hooks/useGameFullscreen';
import { GameFullscreenButton } from '../GameFullscreenIcon';
import { AudioSettingsPopover } from '../AudioSettingsPopover';
import { LocalSpeakingBars } from '../VoiceStatusBadge';
import { PreMatchSetupOverlay } from '../PreMatchSetupOverlay';
import { LivePotBadge } from '../CasinoBettingUI';
import { AdsterraIframeBanner } from '../AdBanner';
import {
  IMPOSTOR_CHARACTER_THEMES,
  ImpostorCharacterAvatar,
  type ImpostorCharMood,
} from './ImpostorCharacters';
import { ImpostorRulesModal } from './ImpostorRulesModal';

export interface ImpostorGameProps {
  connectionMode: ConnectionMode;
  isHost: boolean;
  isHostOrAi: boolean;
  localSeat: RoomSeatIndex;
  roomPlayers: RoomPlayerSlot[];
  roomImpostorState: ImpostorState | null;
  sfxMuted: boolean;
  rulesOpen: boolean;
  onOpenRules: () => void;
  onCloseRules: () => void;
  micMuted: boolean;
  hasLocalMic: boolean;
  localAudioLevel: number;
  voiceStatus: VoiceConnectionStatus;
  localSpeaking: boolean;
  remoteSpeakingBySeat: Record<number, boolean>;
  onToggleMic: () => void;
  onRetryVoiceCall: () => void;
  onCommitImpostorState: (state: ImpostorState) => Promise<void> | void;
  onTransactImpostorState: (
    expectedMatchId: string,
    expectedTurnVersion: number,
    computeNext: (current: ImpostorState) => ImpostorState | null,
  ) => Promise<ImpostorState | null>;
  onSendPeerMessage: (msg: PeerMessage) => void;
  registerPeerHandler: (handler: ((msg: PeerMessage) => void) | null) => void;
  onVictory: () => void;
  onBackToRoomMenu: () => void;
  onRequestLeaveRoom: () => void;
  activeStake?: ActiveMatchStake | null;
}

export function getLocalizedImpostorCategoryLabel(
  categoryId: ImpostorCategoryChoice,
  lang: Language,
): string {
  const map: Record<ImpostorCategoryChoice, Record<Language, string>> = {
    random: { fr: 'Aléatoire 🎲', en: 'Random 🎲', ar: 'عشوائي 🎲' },
    jobs: { fr: 'Métiers 💼', en: 'Jobs 💼', ar: 'المهن 💼' },
    music: { fr: 'Musique 🎵', en: 'Music 🎵', ar: 'الموسيقى 🎵' },
    living: { fr: 'Animaux 🦁', en: 'Animals 🦁', ar: 'الحيوانات 🦁' },
    roles: { fr: 'Personnages 👑', en: 'Roles 👑', ar: 'الشخصيات 👑' },
    food: { fr: 'Cuisine 🍽️', en: 'Food 🍽️', ar: 'الأكل 🍽️' },
    places: { fr: 'Lieux ✈️', en: 'Places ✈️', ar: 'الأماكن ✈️' },
  };
  return map[categoryId]?.[lang] ?? map.random[lang];
}

export function getLocalizedImpostorCharName(charId: ImpostorCharId, lang: Language): string {
  const map: Record<ImpostorCharId, Record<Language, string>> = {
    moustache: { fr: 'Inspecteur Blague', en: 'Inspector Gag', ar: 'المفتش ضحك' },
    bandit: { fr: 'Zorro Rigolo', en: 'Zorro Rascal', ar: 'زورو الماكر' },
    carnival: { fr: 'Diva Masquée', en: 'Masked Diva', ar: 'ديفا المقنعة' },
    ninja: { fr: 'Tonton Ninja', en: 'Uncle Ninja', ar: 'عمي نينجا' },
  };
  return map[charId]?.[lang] ?? map.moustache[lang];
}

function getReactionLabel(reaction: ImpostorReactionId, lang: Language): string {
  if (reaction === 'suspect') {
    return lang === 'ar' ? 'مشبوه! 👀' : 'Suspect! 👀';
  }
  if (reaction === 'laugh') {
    return lang === 'ar' ? 'هاهاها 😂' : 'Hahaha 😂';
  }
  if (lang === 'en') return '100% Innocent 😇';
  if (lang === 'ar') return 'بريء 100% 😇';
  return '100% Innocent 😇';
}

function resolveImpostorMood(
  player: ImpostorPlayer,
  state: ImpostorState,
  nowMs: number,
  localSeat: RoomSeatIndex,
): ImpostorCharMood {
  const recentReaction =
    player.lastReaction && nowMs - player.lastReactionAt < 3800 ? player.lastReaction : null;

  if (state.phase === 'vote_reveal') {
    if (state.accusedSeat === player.seat) return 'exposed';
    return 'thinking';
  }
  if (state.phase === 'impostor_last_chance') {
    if (player.seat === state.impostorSeat) return 'sweating';
    return 'thinking';
  }
  if (state.phase === 'game_over') {
    if (state.winnerSeats.includes(player.seat)) return 'laughing';
    if (player.seat === state.impostorSeat && state.winnerSide === 'crew') return 'exposed';
    return 'sweating';
  }
  if (recentReaction === 'laugh') return 'laughing';
  if (recentReaction === 'suspect') return 'sweating';
  if (state.phase === 'voting') {
    if (player.seat === localSeat && player.seat === state.impostorSeat) return 'sweating';
    return 'thinking';
  }
  if (state.phase === 'clue_round') {
    const active = state.players[state.activeClueOrderIndex];
    if (active && active.seat === player.seat) return 'thinking';
  }
  return 'idle';
}

export function ImpostorGame({
  connectionMode,
  isHost,
  isHostOrAi,
  localSeat,
  roomImpostorState,
  sfxMuted,
  rulesOpen,
  onOpenRules,
  onCloseRules,
  micMuted,
  hasLocalMic,
  localAudioLevel,
  voiceStatus,
  localSpeaking,
  remoteSpeakingBySeat,
  onToggleMic,
  onRetryVoiceCall,
  onCommitImpostorState,
  onTransactImpostorState,
  onSendPeerMessage,
  registerPeerHandler,
  onVictory,
  onBackToRoomMenu,
  activeStake,
}: ImpostorGameProps) {
  const { lang, t } = useI18n();
  const isSolo = connectionMode === 'solo';
  const isAuthoritative = isSolo || isHost;

  const { isFullscreen, toggleFullscreen } = useGameFullscreen({
    lockLandscape: false,
    active: true,
  });

  const [localState, setLocalState] = useState<ImpostorState | null>(roomImpostorState);
  const state = localState;
  const stateRef = useRef<ImpostorState | null>(state);
  stateRef.current = state;

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [isPeeking, setIsPeeking] = useState(false);
  const [clueDraft, setClueDraft] = useState('');
  const [localCharChoice, setLocalCharChoice] = useState<ImpostorCharId>(
    () => loadGearPrefs().impostorChar,
  );

  const prevPhaseRef = useRef<string | null>(null);
  const prevSpeakerIdxRef = useRef<number>(-1);
  const lastTickSecRef = useRef<number>(-1);
  const victoryRecordedMatchRef = useRef<string | null>(null);

  // Sync mute state
  useEffect(() => {
    impostorAudio.setMuted(sfxMuted);
  }, [sfxMuted]);

  // Sync incoming authoritative Firestore state cleanly
  useEffect(() => {
    if (!roomImpostorState) return;
    setLocalState((prev) => {
      if (!prev) return roomImpostorState;
      if (prev.matchId !== roomImpostorState.matchId) return roomImpostorState;
      if (roomImpostorState.turnVersion >= prev.turnVersion) return roomImpostorState;
      return prev;
    });
  }, [roomImpostorState]);

  // 250ms UI countdown ticker
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  // Release peek card whenever phase changes
  useEffect(() => {
    setIsPeeking(false);
    setClueDraft('');
  }, [state?.phase, state?.activeClueOrderIndex, state?.clueRoundNumber]);

  // Unified atomic dispatch
  const dispatchAction = useCallback(
    async (actorSeat: RoomSeatIndex, action: ImpostorAction) => {
      const cur = stateRef.current;
      if (!cur) return;

      if (!isAuthoritative) {
        onSendPeerMessage({
          type: 'IMPOSTOR_ACTION',
          senderSeat: actorSeat,
          action,
        });
        return;
      }

      if (action.type === 'REMATCH') {
        const fresh = applyImpostorAction(cur, actorSeat, action, {
          isHostOrAi: true,
          nowMs: Date.now(),
        });
        setLocalState(fresh);
        await onCommitImpostorState(fresh);
        return;
      }

      const actorIsHostOrAi = isSolo || actorSeat === 0;
      if (isSolo) {
        const next = applyImpostorAction(cur, actorSeat, action, {
          isHostOrAi: actorIsHostOrAi,
          nowMs: Date.now(),
        });
        if (next !== cur) {
          setLocalState(next);
          await onCommitImpostorState(next);
        }
        return;
      }

      const committed = await onTransactImpostorState(
        cur.matchId,
        cur.turnVersion,
        (latest) => {
          const next = applyImpostorAction(latest, actorSeat, action, {
            isHostOrAi: actorIsHostOrAi,
            nowMs: Date.now(),
          });
          return next === latest ? null : next;
        },
      );
      if (committed) {
        setLocalState(committed);
      }
    },
    [isAuthoritative, isSolo, onCommitImpostorState, onTransactImpostorState, onSendPeerMessage],
  );

  // Host receives guest IMPOSTOR_ACTION messages
  useEffect(() => {
    if (!isHost) {
      registerPeerHandler(null);
      return;
    }
    registerPeerHandler((msg: PeerMessage) => {
      if (msg.type !== 'IMPOSTOR_ACTION') return;
      const actorSeat = (msg.senderSeat ?? 1) as RoomSeatIndex;
      void dispatchAction(actorSeat, msg.action);
    });
    return () => registerPeerHandler(null);
  }, [isHost, registerPeerHandler, dispatchAction]);

  // Phase SFX cues & victory callback
  useEffect(() => {
    if (!state) return;
    const prevPhase = prevPhaseRef.current;
    prevPhaseRef.current = state.phase;

    if (prevPhase !== state.phase) {
      lastTickSecRef.current = -1;
      if (state.phase === 'role_reveal') {
        const myInfo = getImpostorWordForSeat(state, localSeat, lang);
        impostorAudio.playImpostorRoleReveal(myInfo.role === 'impostor');
      } else if (state.phase === 'clue_round') {
        impostorAudio.playImpostorSpotlight();
      } else if (state.phase === 'vote_reveal') {
        impostorAudio.playImpostorHeartbeat();
        window.setTimeout(() => {
          const cur = stateRef.current;
          if (!cur || cur.phase !== 'vote_reveal') return;
          const wasImp = cur.accusedSeat !== null && cur.accusedSeat === cur.impostorSeat;
          impostorAudio.playImpostorExposed(wasImp);
        }, 700);
      } else if (state.phase === 'impostor_last_chance') {
        impostorAudio.playImpostorHeartbeat();
      } else if (state.phase === 'game_over') {
        impostorAudio.playImpostorVictory(state.winnerSide === 'crew');
        if (
          state.winnerSeats.includes(localSeat) &&
          victoryRecordedMatchRef.current !== state.matchId
        ) {
          victoryRecordedMatchRef.current = state.matchId;
          onVictory();
        }
      }
    }

    if (state.phase === 'clue_round' && prevSpeakerIdxRef.current !== state.activeClueOrderIndex) {
      prevSpeakerIdxRef.current = state.activeClueOrderIndex;
      if (prevPhase === 'clue_round') {
        impostorAudio.playImpostorSpotlight();
      }
    }
  }, [state, localSeat, lang, onVictory]);

  // Urgent studio clock tick in last 4 seconds of active timers
  const remainingMs = state && state.phaseDeadline > 0 ? Math.max(0, state.phaseDeadline - nowMs) : 0;
  const remainingSec = Math.ceil(remainingMs / 1000);

  useEffect(() => {
    if (!state || state.phaseDeadline <= 0) return;
    if (
      state.phase !== 'clue_round' &&
      state.phase !== 'voting' &&
      state.phase !== 'impostor_last_chance'
    ) {
      return;
    }
    if (remainingSec > 0 && remainingSec <= 4 && lastTickSecRef.current !== remainingSec) {
      lastTickSecRef.current = remainingSec;
      impostorAudio.playImpostorTick(remainingSec <= 2);
    }
  }, [state, remainingSec]);

  // Authoritative phase deadlines (Host / Solo)
  useEffect(() => {
    if (!isAuthoritative || !state || state.phaseDeadline <= 0) return;
    const waitMs = Math.max(250, state.phaseDeadline - Date.now());

    if (state.phase === 'role_reveal') {
      const tid = window.setTimeout(() => {
        void dispatchAction(0, { type: 'ADVANCE_ROLE_REVEAL' });
      }, waitMs);
      return () => window.clearTimeout(tid);
    }
    if (state.phase === 'clue_round') {
      const tid = window.setTimeout(() => {
        void dispatchAction(0, { type: 'ADVANCE_CLUE_TURN' });
      }, waitMs);
      return () => window.clearTimeout(tid);
    }
    if (state.phase === 'debate') {
      const tid = window.setTimeout(() => {
        void dispatchAction(0, { type: 'ADVANCE_TO_VOTING' });
      }, waitMs);
      return () => window.clearTimeout(tid);
    }
    if (state.phase === 'voting') {
      const tid = window.setTimeout(() => {
        void dispatchAction(0, { type: 'RESOLVE_VOTING' });
      }, waitMs);
      return () => window.clearTimeout(tid);
    }
    if (state.phase === 'vote_reveal') {
      const tid = window.setTimeout(() => {
        void dispatchAction(0, { type: 'ADVANCE_VOTE_REVEAL' });
      }, waitMs);
      return () => window.clearTimeout(tid);
    }
    if (state.phase === 'impostor_last_chance') {
      const tid = window.setTimeout(() => {
        void dispatchAction(0, { type: 'TIMEOUT_LAST_CHANCE' });
      }, waitMs);
      return () => window.clearTimeout(tid);
    }
    return undefined;
  }, [
    isAuthoritative,
    state?.phase,
    state?.turnVersion,
    state?.phaseDeadline,
    dispatchAction,
  ]);

  // Comedy AI Bot Automation (Clues, Votes, Last Chance Guess)
  useEffect(() => {
    if (!isAuthoritative || !state) return;

    if (state.phase === 'clue_round') {
      const speaker = state.players[state.activeClueOrderIndex];
      if (!speaker || !speaker.isAi) return;
      const tid = window.setTimeout(() => {
        const latest = stateRef.current;
        if (!latest || latest.phase !== 'clue_round') return;
        const curSpeaker = latest.players[latest.activeClueOrderIndex];
        if (!curSpeaker || curSpeaker.seat !== speaker.seat || !curSpeaker.isAi) return;
        const clue = computeBotClue(latest, curSpeaker.seat, lang);
        void dispatchAction(curSpeaker.seat, { type: 'SUBMIT_CLUE', text: clue });
      }, 1350);
      return () => window.clearTimeout(tid);
    }

    if (state.phase === 'voting') {
      const unvotedBot = state.players.find((p) => p.isAi && p.votedFor === null);
      if (!unvotedBot) return;
      const tid = window.setTimeout(() => {
        const latest = stateRef.current;
        if (!latest || latest.phase !== 'voting') return;
        const bot = latest.players.find((p) => p.seat === unvotedBot.seat && p.votedFor === null);
        if (!bot) return;
        const target = computeBotVote(latest, bot.seat);
        void dispatchAction(bot.seat, { type: 'CAST_VOTE', targetSeat: target });
      }, 950);
      return () => window.clearTimeout(tid);
    }

    if (state.phase === 'impostor_last_chance') {
      const imp = state.players.find((p) => p.seat === state.impostorSeat);
      if (!imp || !imp.isAi) return;
      const tid = window.setTimeout(() => {
        const latest = stateRef.current;
        if (!latest || latest.phase !== 'impostor_last_chance') return;
        const guess = computeBotLastChanceGuess(latest);
        void dispatchAction(latest.impostorSeat, {
          type: 'SUBMIT_LAST_CHANCE_GUESS',
          wordPairId: guess,
        });
      }, 2100);
      return () => window.clearTimeout(tid);
    }

    return undefined;
  }, [
    isAuthoritative,
    state?.phase,
    state?.turnVersion,
    state?.activeClueOrderIndex,
    lang,
    dispatchAction,
  ]);

  // Derived local player info (NEVER render other players' roles/words until game_over!)
  const localPlayer = useMemo(
    () => state?.players.find((p) => p.seat === localSeat) ?? null,
    [state, localSeat],
  );

  const localSecret = useMemo(() => {
    if (!state) return null;
    return getImpostorWordForSeat(state, localSeat, lang);
  }, [state, localSeat, lang]);

  const activeSpeaker =
    state && state.phase === 'clue_round'
      ? state.players[state.activeClueOrderIndex] ?? null
      : null;

  const isLocalClueTurn = Boolean(activeSpeaker && activeSpeaker.seat === localSeat);
  const votedCount = state ? state.players.filter((p) => p.votedFor !== null).length : 0;

  const handleStartPeek = () => {
    if (!isPeeking) {
      impostorAudio.playImpostorCardPeek();
      setIsPeeking(true);
    }
  };
  const handleEndPeek = () => {
    if (isPeeking) setIsPeeking(false);
  };

  const handleSelectPreMatchChar = (charId: ImpostorCharId) => {
    setLocalCharChoice(charId);
    saveGearPrefs({ impostorChar: charId });
    void dispatchAction(localSeat, { type: 'SET_CHARACTER', character: charId });
  };

  const handleSelectPreMatchMode = (mode: ImpostorMode) => {
    void dispatchAction(localSeat, { type: 'SET_MODE', mode });
  };

  const handleSelectPreMatchCategory = (cat: ImpostorCategoryChoice) => {
    void dispatchAction(localSeat, { type: 'SET_CATEGORY', category: cat });
  };

  const handleSubmitClue = () => {
    void dispatchAction(localSeat, { type: 'SUBMIT_CLUE', text: clueDraft });
    setClueDraft('');
  };

  const handleSendReaction = (reaction: ImpostorReactionId) => {
    impostorAudio.playImpostorReaction(reaction);
    void dispatchAction(localSeat, { type: 'SEND_COMIC_STAMP', reaction });
  };

  const handleCastVote = (targetSeat: RoomSeatIndex) => {
    if (!state || state.phase !== 'voting' || targetSeat === localSeat) return;
    impostorAudio.playImpostorVoteCast();
    void dispatchAction(localSeat, { type: 'CAST_VOTE', targetSeat });
  };

  // Safe Syncing fallback (NEVER auto-exits!)
  if (!state) {
    return (
      <div
        data-testid="impostor-syncing-screen"
        className="h-[100dvh] w-full flex flex-col items-center justify-center bg-gradient-to-b from-[#132B47] to-[#0E1F38] text-white p-6"
      >
        <div className="rounded-3xl bg-white/10 border border-[#38BDF8]/35 px-6 py-5 flex items-center gap-3 shadow-2xl">
          <Loader2 className="w-6 h-6 text-[#2DD4BF] animate-spin" />
          <span className="text-sm font-black tracking-wide">{t.impostorSyncingStage}</span>
        </div>
      </div>
    );
  }

  const pair = getWordPairById(state.wordPairId);
  const categoryLabel = getLocalizedImpostorCategoryLabel(state.categoryId, lang);
  const impostorPlayer = state.players.find((p) => p.seat === state.impostorSeat) ?? state.players[0];
  const mvpPlayer =
    state.mvpSeat !== null
      ? state.players.find((p) => p.seat === state.mvpSeat) ?? null
      : null;

  const phaseTitle =
    state.phase === 'pre_match'
      ? t.impostorTitleShort
      : state.phase === 'role_reveal'
        ? t.impostorPhaseRoleReveal
        : state.phase === 'clue_round'
          ? `${t.impostorPhaseClueRound} ${state.clueRoundNumber}/2`
          : state.phase === 'debate'
            ? t.impostorPhaseDebate
            : state.phase === 'voting'
              ? t.impostorPhaseVoting
              : state.phase === 'vote_reveal'
                ? t.impostorPhaseReveal
                : state.phase === 'impostor_last_chance'
                  ? t.impostorPhaseLastChance
                  : t.impostorGameOverTitle;

  const clueRingProgress =
    state.phase === 'clue_round' && state.phaseDeadline > 0
      ? Math.max(0, Math.min(1, remainingMs / IMPOSTOR_CLUE_TURN_MS))
      : 1;

  const endReasonText =
    state.endReason === 'impostor_guessed_word'
      ? t.impostorReasonGuessedWord
      : state.endReason === 'impostor_failed_guess'
        ? t.impostorReasonFailedGuess
        : state.endReason === 'impostor_caught_undercover'
          ? t.impostorReasonCaughtUndercover
          : state.endReason === 'impostor_survived_tie'
            ? t.impostorReasonSurvivedTie
            : t.impostorReasonSurvivedVote;

  const humanCount = state.players.filter((p) => !p.isAi).length;
  const voteNowCount = state.players.filter((p) => !p.isAi && p.wantsVoteNow).length;
  const voteNowNeeded = Math.floor(Math.max(1, humanCount) / 2) + 1;

  return (
    <div
      data-testid="impostor-game-root"
      data-impostor-phase={state.phase}
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="relative h-[100dvh] w-full overflow-hidden flex flex-col justify-between select-none text-white bg-gradient-to-b from-[#132B47] via-[#112540] to-[#0E1F38]"
    >
      {/* Bright 3D Game-Show Stage Spotlights (pure CSS, pointer-events-none) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute -top-24 left-1/4 w-[380px] h-[380px] rounded-full opacity-35"
          style={{ background: 'radial-gradient(circle, #2DD4BF 0%, rgba(45,212,191,0.12) 42%, transparent 72%)' }}
        />
        <div
          className="absolute -top-20 right-1/4 w-[360px] h-[360px] rounded-full opacity-30"
          style={{ background: 'radial-gradient(circle, #FACC15 0%, rgba(250,204,21,0.10) 42%, transparent 72%)' }}
        />
        <div
          className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[560px] h-[260px] rounded-full opacity-25"
          style={{ background: 'radial-gradient(circle, #EC4899 0%, rgba(236,72,153,0.08) 44%, transparent 72%)' }}
        />
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.85) 1px, transparent 0)',
            backgroundSize: '26px 26px',
          }}
        />
      </div>

      {/* ================================================================= */}
      {/* TOP COMPACT STAGE HEADER                                          */}
      {/* ================================================================= */}
      <header className="relative z-20 shrink-0 px-2.5 sm:px-4 pt-2 sm:pt-3 pb-1.5 flex items-center justify-between gap-2 border-b border-white/10 bg-[#0D1E35]/70 backdrop-blur-md">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          {isHostOrAi && (
            <button
              type="button"
              data-testid="impostor-back-lobby-btn"
              onClick={onBackToRoomMenu}
              aria-label={t.backToRoomMenu}
              className="h-9 px-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white flex items-center gap-1.5 text-xs font-extrabold transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">{t.lobbyShortLabel}</span>
            </button>
          )}

          <div className="flex items-center gap-1.5 min-w-0">
            <span className="px-2 sm:px-2.5 py-1 rounded-xl bg-gradient-to-r from-[#2DD4BF] via-[#0EA5E9] to-[#EC4899] text-white text-[11px] sm:text-xs font-black tracking-tight shadow-md whitespace-nowrap">
              {t.impostorTitleShort}
            </span>
            <span
              data-testid="impostor-category-pill"
              className="hidden sm:inline-flex px-2.5 py-1 rounded-xl bg-[#FACC15]/18 border border-[#FACC15]/45 text-[#FEF08A] text-xs font-black whitespace-nowrap truncate"
            >
              {categoryLabel}
            </span>
          </div>
        </div>

        {/* Center Phase & Countdown Pill */}
        <div className="hidden md:flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/20 shadow-inner">
          <span className="text-xs font-black tracking-wide text-[#7DD3FC] uppercase">
            {phaseTitle}
          </span>
          {state.phaseDeadline > 0 && (
            <span
              data-testid="impostor-header-timer"
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-black tabular-nums ${
                remainingSec <= 4
                  ? 'bg-[#EC4899] text-white animate-pulse'
                  : 'bg-[#FACC15] text-[#1A132B]'
              }`}
            >
              <Clock className="w-3 h-3" />
              {remainingSec}s
            </span>
          )}
        </div>

        {/* Right Controls (Pot, Mic, Audio, Fullscreen, Rules) */}
        <div className="flex items-center gap-1.5 shrink-0">
          {activeStake && activeStake.potTotal > 0 && (
            <LivePotBadge activeStake={activeStake} compact />
          )}

          <button
            type="button"
            onClick={onToggleMic}
            aria-label={micMuted ? t.unmuteMic : t.muteMic}
            className={`h-9 px-2.5 rounded-xl border flex items-center gap-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
              micMuted
                ? 'bg-[#F43F5E]/25 border-[#FB7185]/45 text-[#FDA4AF]'
                : 'bg-[#22C55E]/22 border-[#4ADE80]/45 text-[#BBF7D0]'
            }`}
          >
            {micMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            {!micMuted && hasLocalMic && (
              <LocalSpeakingBars level={localAudioLevel} muted={micMuted} hasMic={hasLocalMic} />
            )}
          </button>

          <AudioSettingsPopover size="sm" variant="mixer" />

          <GameFullscreenButton
            isFullscreen={isFullscreen}
            onToggle={() => void toggleFullscreen()}
            size="sm"
          />

          <button
            type="button"
            data-testid="impostor-rules-btn"
            onClick={onOpenRules}
            aria-label={t.rulesBtn}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Mobile Compact Phase + Category + Timer Banner */}
      <div className="md:hidden relative z-10 shrink-0 px-3 pt-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-xs font-black tracking-wide text-[#7DD3FC] uppercase truncate">
            {phaseTitle}
          </span>
          <span
            data-testid="impostor-category-pill-mobile"
            className="sm:hidden px-2 py-0.5 rounded-lg bg-[#FACC15]/18 border border-[#FACC15]/45 text-[#FEF08A] text-[10.5px] font-black whitespace-nowrap shrink-0"
          >
            {categoryLabel}
          </span>
        </div>
        {state.phaseDeadline > 0 && (
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black tabular-nums shrink-0 ${
              remainingSec <= 4
                ? 'bg-[#EC4899] text-white animate-pulse'
                : 'bg-[#FACC15] text-[#1A132B]'
            }`}
          >
            <Clock className="w-3 h-3" />
            {remainingSec}s
          </span>
        )}
      </div>

      {/* ================================================================= */}
      {/* CENTER STAGE CONTENT                                              */}
      {/* ================================================================= */}
      <main className="relative z-10 flex-1 min-h-0 flex flex-col items-center justify-center px-3 sm:px-5 py-2 overflow-hidden">
        {/* PHASE: ROLE REVEAL (Interactive 3D Hold-to-Peek Card) */}
        {state.phase === 'role_reveal' && localSecret && (
          <div className="w-full max-w-[420px] flex flex-col items-center gap-3 sm:gap-4">
            <p className="text-center text-xs sm:text-sm font-extrabold text-[#BAE6FD]">
              {t.impostorRoleRevealHint}
            </p>

            {/* 3D Flip Secret Card */}
            <div
              data-testid="impostor-peek-card"
              role="button"
              tabIndex={0}
              aria-pressed={isPeeking}
              onPointerDown={handleStartPeek}
              onPointerUp={handleEndPeek}
              onPointerLeave={handleEndPeek}
              onPointerCancel={handleEndPeek}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault();
                  handleStartPeek();
                }
              }}
              onKeyUp={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault();
                  handleEndPeek();
                }
              }}
              style={{ perspective: 1100 }}
              className="w-full max-w-[300px] sm:max-w-[330px] aspect-[4/5] max-h-[46dvh] cursor-pointer touch-none select-none outline-none"
            >
              <div
                style={{
                  transformStyle: 'preserve-3d',
                  transform: isPeeking ? 'rotateY(180deg)' : 'rotateY(0deg)',
                  transition: 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
                className="relative w-full h-full"
              >
                {/* FRONT: Secret Foil Cover */}
                <div
                  style={{ backfaceVisibility: 'hidden' }}
                  className="absolute inset-0 rounded-[28px] bg-gradient-to-br from-[#0EA5E9] via-[#1D4ED8] to-[#7C3AED] border-[3px] border-[#FACC15] shadow-[0_20px_50px_rgba(6,15,38,0.65)] p-5 flex flex-col items-center justify-between text-center"
                >
                  <span className="px-3 py-1 rounded-full bg-black/25 border border-white/25 text-[11px] font-black tracking-wider uppercase text-[#FEF08A]">
                    {categoryLabel}
                  </span>

                  <div className="flex flex-col items-center gap-2.5">
                    <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-gradient-to-b from-[#FEF08A] to-[#F59E0B] border-4 border-[#1A132B] flex items-center justify-center shadow-[0_10px_24px_rgba(250,204,21,0.45)]">
                      <HelpCircle className="w-12 h-12 sm:w-14 sm:h-14 text-[#1A132B]" strokeWidth={2.8} />
                    </div>
                    <p className="text-lg sm:text-xl font-black tracking-tight text-white drop-shadow">
                      {t.impostorHoldToPeek}
                    </p>
                  </div>

                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 border border-white/25 text-xs font-extrabold text-white/95">
                    <Eye className="w-3.5 h-3.5 text-[#FACC15]" />
                    {t.impostorReleaseToHide}
                  </span>
                </div>

                {/* BACK: Revealed Secret Word OR Impostor Alert */}
                <div
                  data-testid="impostor-secret-face"
                  style={{
                    backfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg)',
                  }}
                  className={`absolute inset-0 rounded-[28px] border-[3px] shadow-[0_20px_50px_rgba(6,15,38,0.7)] p-5 flex flex-col items-center justify-between text-center ${
                    localSecret.role === 'impostor'
                      ? 'bg-gradient-to-br from-[#EC4899] via-[#E11D48] to-[#9F1239] border-[#FEF08A]'
                      : 'bg-gradient-to-br from-[#10B981] via-[#059669] to-[#0F766E] border-[#FACC15]'
                  }`}
                >
                  <span className="px-3 py-1 rounded-full bg-black/25 border border-white/25 text-[11px] font-black uppercase tracking-wider text-white">
                    {categoryLabel}
                  </span>

                  {localSecret.role === 'impostor' ? (
                    <div className="space-y-2.5">
                      <span className="inline-block px-3 py-1 rounded-full bg-[#FEF08A] text-[#1A132B] text-[11px] font-black uppercase tracking-wider">
                        {t.impostorTitleShort}
                      </span>
                      <h2 className="text-2xl sm:text-3xl font-black text-white leading-tight drop-shadow">
                        {t.impostorYouAreImpostor}
                      </h2>
                      <p className="text-xs sm:text-sm font-bold text-white/90 leading-snug">
                        {t.impostorImpostorTip}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-xs font-black uppercase tracking-widest text-[#FEF08A]">
                        {t.impostorSecretWordLabel}
                      </p>
                      <h2
                        data-testid="impostor-secret-word-value"
                        className="text-2xl sm:text-3xl font-black text-white leading-tight drop-shadow"
                      >
                        {localSecret.word}
                      </h2>
                      <p className="text-xs font-bold text-white/85 leading-snug">
                        {t.impostorCrewTip}
                      </p>
                    </div>
                  )}

                  <span className="text-[11px] font-extrabold text-white/80">
                    {t.impostorKeepSecretNote}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              data-testid="impostor-ready-btn"
              disabled={Boolean(localPlayer?.ready)}
              onClick={() => void dispatchAction(localSeat, { type: 'MARK_READY' })}
              className={`w-full max-w-[280px] py-3 rounded-2xl font-black text-sm flex items-center justify-center gap-2 transition-all shadow-lg ${
                localPlayer?.ready
                  ? 'bg-[#22C55E]/30 border border-[#4ADE80]/50 text-[#BBF7D0] cursor-default'
                  : 'bg-gradient-to-b from-[#FACC15] to-[#EAB308] border-b-4 border-[#A16207] text-[#1A132B] cursor-pointer hover:brightness-105'
              }`}
            >
              <Check className="w-4 h-4" strokeWidth={3} />
              {localPlayer?.ready ? t.impostorWaitingReady : t.impostorReadyBtn}
            </button>
          </div>
        )}

        {/* PHASES: CLUE ROUND / DEBATE / VOTING / VOTE REVEAL (4-Player 3D Character Stage) */}
        {(state.phase === 'clue_round' ||
          state.phase === 'debate' ||
          state.phase === 'voting' ||
          state.phase === 'vote_reveal') && (
          <div className="w-full max-w-[680px] flex flex-col items-center gap-2 sm:gap-3 min-h-0">
            {/* Stage Status Banner */}
            <div className="w-full flex items-center justify-center">
              {state.phase === 'clue_round' && activeSpeaker && (
                <div
                  data-testid="impostor-spotlight-banner"
                  className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FACC15]/18 border border-[#FACC15]/55 text-[#FEF08A] text-xs sm:text-sm font-black shadow-lg"
                >
                  <Sparkles className="w-4 h-4 text-[#FACC15] shrink-0" />
                  <span>
                    {activeSpeaker.name} — {t.impostorGivesClueBanner}
                  </span>
                </div>
              )}
              {state.phase === 'debate' && (
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#2DD4BF]/18 border border-[#2DD4BF]/50 text-[#99F6E4] text-xs sm:text-sm font-black shadow-lg">
                  <Mic className="w-4 h-4 text-[#2DD4BF] shrink-0" />
                  <span>{t.impostorDebateBanner}</span>
                </div>
              )}
              {state.phase === 'voting' && (
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#EC4899]/22 border border-[#F472B6]/60 text-[#FCE7F3] text-xs sm:text-sm font-black shadow-lg">
                  <Vote className="w-4 h-4 text-[#F472B6] shrink-0" />
                  <span>
                    {t.impostorVotingBanner} ({votedCount}/{state.players.length})
                  </span>
                </div>
              )}
              {state.phase === 'vote_reveal' && (
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FACC15] text-[#1A132B] text-xs sm:text-sm font-black shadow-lg">
                  <Target className="w-4 h-4 shrink-0" />
                  <span>
                    {state.accusedSeat === null
                      ? t.impostorTieVoteBanner
                      : state.accusedSeat === state.impostorSeat
                        ? t.impostorExposedBanner
                        : t.impostorInnocentBlamedBanner}
                  </span>
                </div>
              )}
            </div>

            {/* Balanced 2×2 3D Masked Character Grid */}
            <div
              data-testid="impostor-arena-grid"
              className="w-full grid grid-cols-2 gap-2.5 sm:gap-3.5"
            >
              {state.players.map((player) => {
                const isSelf = player.seat === localSeat;
                const isSpeakingNow = isSelf
                  ? localSpeaking
                  : !player.isAi && Boolean(remoteSpeakingBySeat[player.seat]);
                const isActiveClueSpeaker =
                  state.phase === 'clue_round' && activeSpeaker?.seat === player.seat;
                const canVoteTarget = state.phase === 'voting' && !isSelf;
                const isMyVoteTarget =
                  state.phase === 'voting' && localPlayer?.votedFor === player.seat;
                const isAccusedInReveal =
                  state.phase === 'vote_reveal' && state.accusedSeat === player.seat;
                const voteCount = state.voteTally[String(player.seat)] ?? 0;
                const latestClue =
                  player.clues.length > 0 ? player.clues[player.clues.length - 1] : null;
                const recentReaction =
                  player.lastReaction && nowMs - player.lastReactionAt < 3800
                    ? player.lastReaction
                    : null;
                const mood = resolveImpostorMood(player, state, nowMs, localSeat);
                const theme = IMPOSTOR_CHARACTER_THEMES[player.character];

                return (
                  <motion.div
                    key={player.seat}
                    layout
                    data-testid={`impostor-seat-card-${player.seat}`}
                    onClick={() => {
                      if (canVoteTarget) handleCastVote(player.seat);
                    }}
                    role={canVoteTarget ? 'button' : undefined}
                    tabIndex={canVoteTarget ? 0 : undefined}
                    onKeyDown={(e) => {
                      if (canVoteTarget && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        handleCastVote(player.seat);
                      }
                    }}
                    className={`relative rounded-[22px] sm:rounded-[26px] border-2 px-2.5 py-2 sm:p-3.5 flex flex-col items-center text-center transition-all ${
                      isActiveClueSpeaker
                        ? 'bg-gradient-to-b from-[#1E446E] to-[#132C4B] border-[#FACC15] shadow-[0_0_28px_rgba(250,204,21,0.35)] scale-[1.01]'
                        : isMyVoteTarget
                          ? 'bg-gradient-to-b from-[#4C1D4B] to-[#261438] border-[#EC4899] shadow-[0_0_24px_rgba(236,72,153,0.45)]'
                          : isAccusedInReveal
                            ? 'bg-gradient-to-b from-[#5C1A35] to-[#281228] border-[#FACC15] shadow-[0_0_32px_rgba(250,204,21,0.5)]'
                            : 'bg-white/[0.08] border-white/15 backdrop-blur-sm'
                    } ${canVoteTarget ? 'cursor-pointer hover:border-[#F472B6] hover:bg-white/[0.12]' : ''}`}
                  >
                    {/* Active Speaker Countdown Ring */}
                    {isActiveClueSpeaker && (
                      <svg
                        viewBox="0 0 44 44"
                        className="absolute top-2 end-2 w-8 h-8 -rotate-90"
                        aria-hidden="true"
                      >
                        <circle
                          cx="22"
                          cy="22"
                          r="17"
                          fill="none"
                          stroke="rgba(255,255,255,0.16)"
                          strokeWidth="4"
                        />
                        <circle
                          cx="22"
                          cy="22"
                          r="17"
                          fill="none"
                          stroke="#FACC15"
                          strokeWidth="4"
                          strokeLinecap="round"
                          strokeDasharray={2 * Math.PI * 17}
                          strokeDashoffset={2 * Math.PI * 17 * (1 - clueRingProgress)}
                        />
                      </svg>
                    )}

                    {/* Comic Reaction Pop Stamp */}
                    <AnimatePresence>
                      {recentReaction && (
                        <motion.span
                          key={`${player.seat}-${player.lastReactionAt}`}
                          initial={{ opacity: 0, scale: 0.7, y: 6 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.75, y: -4 }}
                          transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                          className="absolute -top-2.5 start-2 z-20 px-2.5 py-0.5 rounded-full bg-[#FEF08A] text-[#1A132B] border-2 border-[#1A132B] text-[11px] font-black shadow-md whitespace-nowrap"
                        >
                          {getReactionLabel(recentReaction, lang)}
                        </motion.span>
                      )}
                    </AnimatePresence>

                    {/* Voting Target Stamp */}
                    {isMyVoteTarget && (
                      <span
                        data-testid={`impostor-voted-badge-${player.seat}`}
                        className="absolute -top-2.5 end-2 z-20 px-2.5 py-0.5 rounded-full bg-[#EC4899] text-white border-2 border-[#1A132B] text-[10px] font-black uppercase tracking-wider shadow-md"
                      >
                        {t.impostorVotedStamp}
                      </span>
                    )}

                    {/* Vote Reveal Tally & Exposed/Innocent Stamp */}
                    {state.phase === 'vote_reveal' && (
                      <span className="absolute top-2 end-2 z-20 px-2 py-0.5 rounded-full bg-[#0E1F38]/90 border border-[#FACC15]/60 text-[#FEF08A] text-[11px] font-black">
                        ×{voteCount}
                      </span>
                    )}
                    {isAccusedInReveal && (
                      <motion.span
                        initial={{ scale: 1.4, rotate: -14, opacity: 0 }}
                        animate={{ scale: 1, rotate: -6, opacity: 1 }}
                        transition={{ type: 'spring', stiffness: 360, damping: 20 }}
                        className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 px-3 py-1 rounded-xl border-[3px] border-[#1A132B] text-xs sm:text-sm font-black uppercase tracking-wider shadow-2xl whitespace-nowrap ${
                          player.seat === state.impostorSeat
                            ? 'bg-[#22C55E] text-white'
                            : 'bg-[#F97316] text-white'
                        }`}
                      >
                        {player.seat === state.impostorSeat
                          ? t.impostorStampExposed
                          : t.impostorStampInnocent}
                      </motion.span>
                    )}

                    {/* 3D Masked Character Avatar */}
                    <ImpostorCharacterAvatar
                      character={player.character}
                      mood={mood}
                      isSpeaking={isSpeakingNow}
                      size={88}
                      className="sm:w-[104px] sm:h-[104px]"
                    />

                    {/* Name & Character Subtitle */}
                    <div className="mt-1 flex items-center justify-center gap-1 max-w-full">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: theme.primary }}
                      />
                      <span className="text-xs sm:text-sm font-black text-white truncate max-w-[115px] sm:max-w-[160px]">
                        {player.name}
                      </span>
                      {isSelf && (
                        <span className="px-1.5 py-0.5 rounded-md bg-[#38BDF8]/25 text-[#7DD3FC] text-[9px] font-black uppercase">
                          {t.youShort}
                        </span>
                      )}
                    </div>

                    {/* Speech Bubble Clue or Voting Prompt */}
                    {latestClue ? (
                      <div className="mt-1.5 w-full px-2.5 py-1 rounded-xl bg-[#0B172B]/80 border border-white/15 text-[11px] sm:text-xs font-bold text-[#E0F2FE] line-clamp-2 leading-snug">
                        “{latestClue}”
                      </div>
                    ) : canVoteTarget ? (
                      <div className="mt-1.5 px-2.5 py-0.5 rounded-full bg-[#EC4899]/25 border border-[#F472B6]/45 text-[10px] font-black text-[#FBCFE8]">
                        {t.impostorTapToVote}
                      </div>
                    ) : (
                      <div className="mt-1 text-[10px] font-bold text-white/55 truncate max-w-full">
                        {getLocalizedImpostorCharName(player.character, lang)}
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </div>
        )}

        {/* PHASE: IMPOSTOR LAST CHANCE (6-Word Steal Grid in Barra Mode) */}
        {state.phase === 'impostor_last_chance' && (
          <div
            data-testid="impostor-last-chance-panel"
            className="w-full max-w-[540px] rounded-[28px] bg-gradient-to-b from-[#2A1748]/95 to-[#161533]/95 border-2 border-[#EC4899]/70 p-4 sm:p-5 shadow-[0_24px_60px_rgba(12,8,28,0.7)] flex flex-col items-center gap-3 text-center"
          >
            <div className="flex items-center gap-3">
              <ImpostorCharacterAvatar
                character={impostorPlayer.character}
                mood="sweating"
                isSpeaking={
                  impostorPlayer.seat === localSeat
                    ? localSpeaking
                    : Boolean(remoteSpeakingBySeat[impostorPlayer.seat])
                }
                size={76}
              />
              <div className="text-start">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#EC4899] text-white text-[10px] font-black uppercase tracking-wider">
                  {t.impostorPhaseLastChance}
                </span>
                <h2 className="text-base sm:text-lg font-black text-white mt-0.5">
                  {localSeat === state.impostorSeat
                    ? t.impostorLastChanceSelfPrompt
                    : `${impostorPlayer.name} — ${t.impostorLastChanceWatchPrompt}`}
                </h2>
              </div>
            </div>

            <div className="w-full grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {state.lastChanceOptionIds.map((optionId) => {
                const optPair = getWordPairById(optionId);
                const canClick = localSeat === state.impostorSeat;
                return (
                  <button
                    key={optionId}
                    type="button"
                    data-testid={`impostor-guess-opt-${optionId}`}
                    disabled={!canClick}
                    onClick={() => {
                      if (!canClick) return;
                      impostorAudio.playImpostorVoteCast();
                      void dispatchAction(localSeat, {
                        type: 'SUBMIT_LAST_CHANCE_GUESS',
                        wordPairId: optionId,
                      });
                    }}
                    className={`py-3 px-2.5 rounded-2xl border-2 font-black text-xs sm:text-sm transition-all ${
                      canClick
                        ? 'bg-gradient-to-b from-[#38BDF8]/25 to-[#0284C7]/25 border-[#38BDF8]/70 hover:border-[#FACC15] hover:bg-[#FACC15]/20 text-white cursor-pointer shadow-md'
                        : 'bg-white/8 border-white/15 text-white/80 cursor-default'
                    }`}
                  >
                    {optPair.secret[lang]}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* PHASE: GAME OVER VICTORY SHOWCASE (Includes single 300x250 Post-Game Ad) */}
        {state.phase === 'game_over' && (
          <div
            data-testid="impostor-game-over-modal"
            className="w-full max-w-[460px] max-h-[82dvh] overflow-y-auto rounded-[28px] bg-gradient-to-b from-[#173558] to-[#0E1E36] border-2 border-[#FACC15]/70 p-4 sm:p-5 shadow-[0_24px_64px_rgba(5,10,24,0.75)] flex flex-col items-center text-center gap-3"
          >
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FACC15] text-[#1A132B] text-xs font-black uppercase tracking-wider shadow">
              <Trophy className="w-3.5 h-3.5" />
              {state.winnerSide === 'crew' ? t.impostorCrewWinsTitle : t.impostorImpostorWinsTitle}
            </div>

            <div className="flex items-center gap-3.5">
              <ImpostorCharacterAvatar
                character={impostorPlayer.character}
                mood={state.winnerSide === 'impostor' ? 'laughing' : 'exposed'}
                size={84}
              />
              <div className="text-start space-y-1">
                <p className="text-[11px] font-black uppercase tracking-wider text-[#F472B6]">
                  {state.mode === 'barra' ? t.impostorWasImpostorLabel : t.impostorWasIntruderLabel}
                </p>
                <p className="text-lg font-black text-white leading-tight">{impostorPlayer.name}</p>
                <p className="text-xs font-bold text-[#BAE6FD]">{endReasonText}</p>
              </div>
            </div>

            {/* Revealed Secret Word(s) */}
            <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="rounded-2xl bg-[#10B981]/20 border border-[#34D399]/50 px-3 py-2">
                <p className="text-[10px] font-black uppercase tracking-wider text-[#6EE7B7]">
                  {t.impostorSecretWordLabel}
                </p>
                <p className="text-sm sm:text-base font-black text-white">{pair.secret[lang]}</p>
              </div>

              {state.mode === 'undercover' ? (
                <div className="rounded-2xl bg-[#EC4899]/20 border border-[#F472B6]/50 px-3 py-2">
                  <p className="text-[10px] font-black uppercase tracking-wider text-[#F9A8D4]">
                    {t.impostorIntruderWordLabel}
                  </p>
                  <p className="text-sm sm:text-base font-black text-white">
                    {pair.intruder[lang]}
                  </p>
                </div>
              ) : (
                mvpPlayer && (
                  <div className="rounded-2xl bg-[#FACC15]/15 border border-[#FACC15]/45 px-3 py-2">
                    <p className="text-[10px] font-black uppercase tracking-wider text-[#FEF08A] inline-flex items-center gap-1">
                      <Crown className="w-3 h-3" /> MVP
                    </p>
                    <p className="text-sm sm:text-base font-black text-white truncate">
                      {mvpPlayer.name}
                    </p>
                  </div>
                )
              )}
            </div>

            {/* Single permitted 300x250 Post-Game Victory Modal Banner */}
            <div className="w-full flex justify-center py-0.5">
              <AdsterraIframeBanner variant="300x250" />
            </div>

            {/* Action Buttons */}
            <div className="w-full flex items-center gap-2.5">
              {isHostOrAi && (
                <button
                  type="button"
                  data-testid="impostor-play-again-btn"
                  onClick={() => void dispatchAction(localSeat, { type: 'REMATCH' })}
                  className="flex-1 py-3 rounded-2xl bg-gradient-to-b from-[#2DD4BF] to-[#0D9488] border-b-4 border-[#115E59] text-[#042F2E] font-black text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                >
                  <RotateCcw className="w-4 h-4" />
                  {t.playAgain}
                </button>
              )}
              <button
                type="button"
                data-testid="impostor-gameover-lobby-btn"
                onClick={onBackToRoomMenu}
                className="flex-1 py-3 rounded-2xl bg-white/12 hover:bg-white/20 border border-white/20 text-white font-black text-sm cursor-pointer"
              >
                {t.backToRoomMenu}
              </button>
            </div>
          </div>
        )}
      </main>

      {/* ================================================================= */}
      {/* PERSISTENT FLOATING PEEK OVERLAY (During Clue Round & Debate)     */}
      {/* ================================================================= */}
      <AnimatePresence>
        {isPeeking &&
          localSecret &&
          (state.phase === 'clue_round' || state.phase === 'debate') && (
            <motion.div
              key="impostor-quick-peek-overlay"
              initial={{ opacity: 0, scale: 0.9, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 12 }}
              className="pointer-events-none fixed inset-x-0 bottom-24 z-40 flex justify-center px-4"
            >
              <div
                className={`rounded-3xl border-2 px-6 py-4 text-center shadow-2xl max-w-xs w-full ${
                  localSecret.role === 'impostor'
                    ? 'bg-[#BE123C]/95 border-[#FEF08A] text-white'
                    : 'bg-[#047857]/95 border-[#FACC15] text-white'
                }`}
              >
                <p className="text-[10px] font-black uppercase tracking-widest text-[#FEF08A]">
                  {categoryLabel}
                </p>
                <p className="text-xl font-black mt-1">
                  {localSecret.role === 'impostor'
                    ? t.impostorYouAreImpostor
                    : localSecret.word}
                </p>
              </div>
            </motion.div>
          )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* BOTTOM TACTILE ACTION DOCK                                        */}
      {/* ================================================================= */}
      {state.phase !== 'game_over' && state.phase !== 'pre_match' && (
        <footer className="relative z-20 shrink-0 px-3 sm:px-4 pt-2 pb-[max(0.65rem,env(safe-area-inset-bottom))] border-t border-white/10 bg-[#0D1E35]/85 backdrop-blur-md">
          <div className="max-w-[680px] mx-auto flex flex-wrap items-center justify-between gap-2">
            {/* Persistent Mini Hold-to-Peek Pill during Clue Round & Debate */}
            {(state.phase === 'clue_round' || state.phase === 'debate') && (
              <button
                type="button"
                data-testid="impostor-mini-peek-btn"
                onPointerDown={handleStartPeek}
                onPointerUp={handleEndPeek}
                onPointerLeave={handleEndPeek}
                onPointerCancel={handleEndPeek}
                className="h-10 px-3 rounded-xl bg-white/12 hover:bg-white/20 border border-[#FACC15]/50 text-[#FEF08A] text-xs font-black inline-flex items-center gap-1.5 touch-none select-none cursor-pointer shrink-0"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{t.impostorPeekMiniBtn}</span>
              </button>
            )}

            {/* CLUE ROUND DOCK */}
            {state.phase === 'clue_round' && (
              <div className="flex-1 flex items-center gap-2 min-w-[200px]">
                {isLocalClueTurn ? (
                  <>
                    <input
                      type="text"
                      value={clueDraft}
                      onChange={(e) => setClueDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSubmitClue();
                        }
                      }}
                      maxLength={70}
                      placeholder={t.impostorClueInputPlaceholder}
                      className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-[#0A1628] border border-[#38BDF8]/45 text-white placeholder:text-white/45 text-[16px] font-bold focus:outline-none focus:border-[#FACC15]"
                    />
                    <button
                      type="button"
                      data-testid="impostor-clue-done-btn"
                      onClick={handleSubmitClue}
                      className="h-10 px-3.5 rounded-xl bg-gradient-to-b from-[#FACC15] to-[#EAB308] border-b-[3px] border-[#A16207] text-[#1A132B] text-xs sm:text-sm font-black inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{t.impostorDoneNextBtn}</span>
                    </button>
                  </>
                ) : (
                  <p className="text-xs font-bold text-[#BAE6FD] truncate">
                    {t.impostorListenCloselyHint}
                  </p>
                )}
              </div>
            )}

            {/* DEBATE DOCK (Comic Reaction Stamps + Vote Now) */}
            {state.phase === 'debate' && (
              <div className="flex-1 flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
                {(['suspect', 'laugh', 'innocent'] as ImpostorReactionId[]).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    data-testid={`impostor-stamp-btn-${kind}`}
                    onClick={() => handleSendReaction(kind)}
                    className="h-9 px-2.5 rounded-xl bg-white/12 hover:bg-white/22 border border-white/20 text-white text-[11px] sm:text-xs font-black cursor-pointer transition-colors"
                  >
                    {getReactionLabel(kind, lang)}
                  </button>
                ))}
                <button
                  type="button"
                  data-testid="impostor-vote-now-btn"
                  onClick={() => void dispatchAction(localSeat, { type: 'TOGGLE_VOTE_NOW' })}
                  className={`h-10 px-3.5 rounded-xl font-black text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                    localPlayer?.wantsVoteNow
                      ? 'bg-[#22C55E] text-white border-b-[3px] border-[#15803D]'
                      : 'bg-gradient-to-b from-[#EC4899] to-[#DB2777] border-b-[3px] border-[#9D174D] text-white'
                  }`}
                >
                  <Vote className="w-3.5 h-3.5" />
                  <span>
                    {t.impostorVoteNowBtn} ({voteNowCount}/{voteNowNeeded})
                  </span>
                </button>
              </div>
            )}

            {/* VOTING / REVEAL / LAST CHANCE FOOTER NOTE */}
            {(state.phase === 'voting' ||
              state.phase === 'vote_reveal' ||
              state.phase === 'impostor_last_chance') && (
              <p className="w-full text-center text-xs font-extrabold text-[#BAE6FD]">
                {state.phase === 'voting'
                  ? localPlayer?.votedFor !== null
                    ? t.impostorVoteLockedHint
                    : t.impostorTapCharacterHint
                  : state.phase === 'vote_reveal'
                    ? t.impostorDrumrollHint
                    : t.impostorLastChanceFooterHint}
              </p>
            )}
          </div>
        </footer>
      )}

      {/* ================================================================= */}
      {/* IN-GAME PRE-MATCH CHARACTER / MODE / CATEGORY SETUP OVERLAY       */}
      {/* ================================================================= */}
      <PreMatchSetupOverlay
        open={state.phase === 'pre_match'}
        mode="impostor"
        isHostOrAi={isHostOrAi}
        selectedImpostorChar={localPlayer?.character ?? localCharChoice}
        onSelectImpostorChar={handleSelectPreMatchChar}
        impostorGameMode={state.mode}
        onSelectImpostorGameMode={handleSelectPreMatchMode}
        impostorCategory={state.selectedCategory}
        onSelectImpostorCategory={handleSelectPreMatchCategory}
        onStartMatch={() => void dispatchAction(localSeat, { type: 'CONFIRM_PRE_MATCH' })}
        onBackToLobby={onBackToRoomMenu}
      />

      {/* LOCALIZED RULES MODAL */}
      <ImpostorRulesModal open={rulesOpen} onClose={onCloseRules} />
    </div>
  );
}
