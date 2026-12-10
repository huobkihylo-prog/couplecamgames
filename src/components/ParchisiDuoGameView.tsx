import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, Bot, Crown, Mic, MicOff, RotateCcw } from 'lucide-react';
import type {
  ConnectionMode,
  DiceSkin,
  ParchisiColor,
  ParchisiDiceCount,
  ParchisiMode,
  ParchisiMoveOption,
  ParchisiState,
  PeerMessage,
  RoomPlayerSlot,
  RoomSeatIndex,
  VoiceConnectionStatus,
} from '../types/duoplay';
import { COLOR_PALETTE, PARCHISI_HOME_PROGRESS } from '../game/parchisiBoard';
import {
  applyParchisiMove,
  chooseAiParchisiMove,
  createInitialParchisiState,
  getLegalParchisiMoves,
  getSeatParchisiColor,
  PARCHISI_TURN_SECONDS,
  passParchisiTurnOrBonus,
  rollParchisiDice,
  shouldAcceptIncomingParchisiState,
  startParchisiMatch,
} from '../game/parchisiLogic';
import { getDefaultAiName, getDefaultPlayerName } from '../i18n/i18n';
import { useI18n } from '../i18n/LanguageContext';
import { soundFx } from '../utils/soundFx';
import { createActionTapGuard } from '../utils/mobileRuntime';
import { ParchisiBoardSvg, type FloatingReactionItem } from './ParchisiBoardSvg';
import { PARCHISI_DICE_ROLL_MS, ParchisiDice3D } from './ParchisiDice3D';
import { ParchisiRulesModal } from './ParchisiRulesModal';
import { ThrowablePopover } from './ThrowableArtwork';
import { GameFullscreenButton } from './GameFullscreenIcon';
import { LocalSpeakingBars } from './VoiceStatusBadge';
import { AdsterraIframeBanner } from './AdBanner';
import { PreMatchSetupOverlay } from './PreMatchSetupOverlay';

interface ParchisiDuoGameViewProps {
  localName: string;
  partnerName: string;
  connectionMode: ConnectionMode;
  localSeat: RoomSeatIndex;
  roomPlayers: RoomPlayerSlot[];
  localDiceSkin: DiceSkin;
  onSelectDiceSkin?: (skin: DiceSkin) => void;
  lockedDiceCount: ParchisiDiceCount;
  lockedGameMode: ParchisiMode;
  roomGameState: ParchisiState | null;
  onCommitRoomGameState: (state: ParchisiState, scores?: Record<string, number>) => Promise<void>;
  micMuted: boolean;
  hasLocalMic: boolean;
  localAudioLevel: number;
  voiceStatus?: VoiceConnectionStatus;
  partnerMicMuted: boolean;
  localSpeaking: boolean;
  remoteSpeaking: boolean;
  remoteSpeakingBySeat: Record<number, boolean>;
  onToggleMic: () => void;
  onRetryVoiceCall?: () => void;
  rulesOpen: boolean;
  onOpenRules?: () => void;
  onCloseRules: () => void;
  onRecordVictory: () => void;
  onSendPeerMessage: (msg: PeerMessage) => void;
  registerPeerHandler: (handler: ((msg: PeerMessage) => void) | null) => void;
  isHostOrAi?: boolean;
  onReturnToRoomMenu: () => void;
  onRequestLeaveRoom?: () => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onThrowReaction?: (item: import('../types/duoplay').ThrowableItemId, targetSeat: RoomSeatIndex) => void;
  reactionCooldownActive?: boolean;
}

interface PlayerTagPillProps {
  color: ParchisiColor;
  seatIndex: RoomSeatIndex;
  name: string;
  homeCount: number;
  isActiveTurn: boolean;
  turnSecondsLeft: number;
  showMicMuted?: boolean;
  isSpeaking?: boolean;
  isBot?: boolean;
  mutedAriaLabel: string;
  canThrow?: boolean;
  throwAriaLabel?: string;
  onOpenThrowMenu?: (rect: DOMRect) => void;
}

function PlayerTagPill({
  color,
  seatIndex,
  name,
  homeCount,
  isActiveTurn,
  turnSecondsLeft,
  showMicMuted = false,
  isSpeaking = false,
  isBot = false,
  mutedAriaLabel,
  canThrow = false,
  throwAriaLabel,
  onOpenThrowMenu,
}: PlayerTagPillProps) {
  const pal = COLOR_PALETTE[color];
  const activeVoice = isSpeaking && !showMicMuted && !isBot;
  const urgentTimer = isActiveTurn && turnSecondsLeft <= 7;

  const inner = (
    <>
      <div className="flex items-center gap-1.5 min-w-0">
        <div
          style={{
            borderColor: activeVoice ? '#16A34A' : pal.fill,
            background: `radial-gradient(circle at 35% 30%, ${pal.light}, ${pal.dark})`,
          }}
          className={`relative w-6 h-6 sm:w-7 sm:h-7 rounded-full border-2 flex items-center justify-center text-[10px] font-black text-white shrink-0 transition-transform ${
            activeVoice ? 'scale-105 shadow-[0_0_10px_rgba(22,163,74,0.45)]' : ''
          }`}
        >
          {isBot ? <Bot className="w-3.5 h-3.5" /> : <span>{name.slice(0, 2).toUpperCase()}</span>}
          {showMicMuted && !isBot && (
            <span
              aria-label={mutedAriaLabel}
              className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#EF4444] text-white flex items-center justify-center border border-white"
            >
              <MicOff className="w-2 h-2" />
            </span>
          )}
        </div>

        <span className="text-[11px] sm:text-xs font-extrabold text-[#1F242D] truncate">
          {name}
        </span>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <span
          style={{ backgroundColor: pal.fill }}
          className="inline-block w-2.5 h-2.5 rounded-full border border-white shadow-2xs shrink-0"
          aria-hidden="true"
        />
        <span className="text-[10.5px] font-extrabold text-[#6B7280] tabular-nums">
          {homeCount}/4
        </span>
        {isActiveTurn && (
          <span
            className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-black tabular-nums ${
              urgentTimer
                ? 'bg-[#FEE2E2] text-[#DC2626]'
                : 'bg-[#FFE8E2] text-[#C8412F]'
            }`}
          >
            {Math.ceil(turnSecondsLeft)}s
          </span>
        )}
      </div>
    </>
  );

  const sharedClasses = `min-w-0 w-full flex items-center justify-between gap-1.5 px-2 sm:px-2.5 py-1 rounded-2xl border border-b-2 transition-all ${
    isActiveTurn
      ? 'bg-white border-[#FF6B57] ring-2 ring-[#FF6B57]/18 shadow-xs'
      : 'bg-[#FFFDF9]/92 border-[#EAE4DC]'
  }`;

  if (canThrow && onOpenThrowMenu) {
    return (
      <button
        type="button"
        data-testid={`parchisi-hud-${color}`}
        data-reaction-target={`seat-${seatIndex}`}
        aria-label={throwAriaLabel}
        onClick={(e) => onOpenThrowMenu(e.currentTarget.getBoundingClientRect())}
        className={`${sharedClasses} hover:border-[#FF6B57]/70 cursor-pointer`}
      >
        {inner}
      </button>
    );
  }

  return (
    <div
      data-testid={`parchisi-hud-${color}`}
      data-reaction-target={`seat-${seatIndex}`}
      className={sharedClasses}
    >
      {inner}
    </div>
  );
}

export function ParchisiDuoGameView({
  localName,
  partnerName,
  connectionMode,
  localSeat,
  roomPlayers,
  localDiceSkin,
  onSelectDiceSkin,
  lockedDiceCount,
  lockedGameMode,
  roomGameState,
  onCommitRoomGameState,
  micMuted,
  hasLocalMic,
  localAudioLevel,
  voiceStatus = 'idle',
  partnerMicMuted,
  localSpeaking,
  remoteSpeaking,
  remoteSpeakingBySeat,
  onToggleMic,
  onRetryVoiceCall,
  rulesOpen,
  onOpenRules,
  onCloseRules,
  onRecordVictory,
  onSendPeerMessage,
  registerPeerHandler,
  isHostOrAi = true,
  onReturnToRoomMenu,
  onRequestLeaveRoom,
  isFullscreen = false,
  onToggleFullscreen,
  onThrowReaction,
  reactionCooldownActive = false,
}: ParchisiDuoGameViewProps) {
  const { lang, t } = useI18n();
  const [throwTarget, setThrowTarget] = useState<{
    seat: RoomSeatIndex;
    name: string;
    rect: DOMRect;
  } | null>(null);
  const isSolo = connectionMode === 'solo';
  const isHost = connectionMode === 'p2p-host' || isSolo;

  // Restore authoritative roomGameState immediately if present, else Host starts a locked 2-4P match
  const [gameState, setGameState] = useState<ParchisiState>(() => {
    if (roomGameState && roomGameState.phase !== 'READY') {
      return roomGameState;
    }
    return isHost
      ? startParchisiMatch(lockedGameMode, Date.now(), lockedDiceCount)
      : createInitialParchisiState(lockedGameMode, Date.now(), lockedDiceCount);
  });
  const stateRef = useRef<ParchisiState>(gameState);
  stateRef.current = gameState;

  const localColor: ParchisiColor = isSolo
    ? 'red'
    : getSeatParchisiColor(localSeat, gameState.mode);

  // Map each active color to its seated player slot (0..3)
  const seatByColor = useMemo(() => {
    const map: Partial<Record<ParchisiColor, number>> = {};
    gameState.activeColors.forEach((color, idx) => {
      map[color] = idx;
    });
    return map;
  }, [gameState.activeColors]);

  const playerSlotByColor = useMemo(() => {
    const map: Partial<Record<ParchisiColor, RoomPlayerSlot>> = {};
    gameState.activeColors.forEach((color, idx) => {
      const found = roomPlayers.find((p) => p.seat === idx);
      if (found) map[color] = found;
    });
    return map;
  }, [gameState.activeColors, roomPlayers]);

  const colorNames: Record<ParchisiColor, string> = useMemo(() => {
    const resolve = (color: ParchisiColor): string => {
      const slot = playerSlotByColor[color];
      if (slot?.name) return slot.name;
      const seatIdx = seatByColor[color];
      if (color === localColor) return localName || getDefaultPlayerName(localSeat, lang);
      if (isSolo && seatIdx !== undefined && seatIdx > 0) {
        return getDefaultAiName(seatIdx - 1, lang);
      }
      if (seatIdx === 1 && partnerName) return partnerName;
      return getDefaultPlayerName(seatIdx ?? 0, lang);
    };
    return {
      red: resolve('red'),
      green: resolve('green'),
      yellow: resolve('yellow'),
      blue: resolve('blue'),
    };
  }, [playerSlotByColor, seatByColor, localColor, localName, localSeat, isSolo, partnerName, lang]);

  // Show the active roller's selected 3D die skin so everyone sees their chosen cube!
  const activeRollerDiceSkin: DiceSkin = useMemo(() => {
    if (gameState.turn === localColor) return localDiceSkin;
    const slot = playerSlotByColor[gameState.turn];
    return slot?.diceSkin ?? 'simple';
  }, [gameState.turn, localColor, localDiceSkin, playerSlotByColor]);

  const [isRollingAnim, setIsRollingAnim] = useState(false);
  const [completedAnimSeq, setCompletedAnimSeq] = useState<number>(
    () => gameState.lastMoveAnim?.seq ?? 0,
  );
  const [actionInFlight, setActionInFlight] = useState(false);
  const actionInFlightRef = useRef(false);
  const guestActionTimeoutRef = useRef<number | null>(null);

  const [selectedTokenId, setSelectedTokenId] = useState<number | null>(null);
  const [hoveredTokenId, setHoveredTokenId] = useState<number | null>(null);
  const [hoveredOption, setHoveredOption] = useState<ParchisiMoveOption | null>(null);
  const [floatingReactions, setFloatingReactions] = useState<FloatingReactionItem[]>([]);
  const [turnSecondsLeft, setTurnSecondsLeft] = useState(PARCHISI_TURN_SECONDS);
  const [noMovesBanner, setNoMovesBanner] = useState(false);
  const [confirmedMatchId, setConfirmedMatchId] = useState<string>('');

  const reactionIdRef = useRef(1);
  const lastRollSeqRef = useRef<number>(gameState.rollSeq);
  const victoryRecordedRef = useRef(false);
  const roomScoresRef = useRef<Record<string, number>>({});

  const clearActionLock = useCallback(() => {
    if (guestActionTimeoutRef.current !== null) {
      window.clearTimeout(guestActionTimeoutRef.current);
      guestActionTimeoutRef.current = null;
    }
    actionInFlightRef.current = false;
    setActionInFlight(false);
  }, []);

  useEffect(() => {
    return () => {
      if (guestActionTimeoutRef.current !== null) {
        window.clearTimeout(guestActionTimeoutRef.current);
        guestActionTimeoutRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (gameState.phase === 'READY') {
      document.body.dataset.state = 'title';
    } else if (gameState.phase === 'GAME_OVER') {
      document.body.dataset.state = 'gameover';
    } else {
      document.body.dataset.state = 'playing';
    }
  }, [gameState.phase]);

  const spawnReaction = useCallback(
    (color: ParchisiColor, text: string, kind: 'emoji' | 'chat') => {
      const id = reactionIdRef.current++;
      soundFx.parchisiEmotePop();
      setFloatingReactions((prev) => [...prev.slice(-4), { id, color, text, kind }]);
      window.setTimeout(() => {
        setFloatingReactions((prev) => prev.filter((item) => item.id !== id));
      }, 2100);
    },
    [],
  );

  const applyIncomingAuthoritativeState = useCallback(
    (incoming: ParchisiState) => {
      const normalized: ParchisiState = {
        ...incoming,
        diceCount: incoming.diceCount === 1 ? 1 : 2,
        stateVersion:
          typeof incoming.stateVersion === 'number' ? incoming.stateVersion : incoming.stateSeq,
        matchId: incoming.matchId || stateRef.current.matchId,
      };
      if (!shouldAcceptIncomingParchisiState(stateRef.current, normalized)) {
        return;
      }
      const isNewMatch = normalized.matchId !== stateRef.current.matchId;
      if (isNewMatch || normalized.lastMoveAnim === null) {
        setCompletedAnimSeq(0);
      }
      if (isNewMatch || normalized.rollSeq === 0) {
        lastRollSeqRef.current = 0;
        setIsRollingAnim(false);
      }
      stateRef.current = normalized;
      setGameState(normalized);
      setSelectedTokenId(null);
      setHoveredTokenId(null);
      setHoveredOption(null);
      clearActionLock();
    },
    [clearActionLock],
  );

  useEffect(() => {
    if (!roomGameState) return;
    if (!isHost) {
      applyIncomingAuthoritativeState(roomGameState);
    } else if (
      roomGameState.matchId === stateRef.current.matchId &&
      roomGameState.stateVersion > stateRef.current.stateVersion
    ) {
      applyIncomingAuthoritativeState(roomGameState);
    }
  }, [roomGameState, isHost, applyIncomingAuthoritativeState]);

  const commitHostState = useCallback(
    (next: ParchisiState) => {
      stateRef.current = next;
      setGameState(next);
      setSelectedTokenId(null);
      setHoveredTokenId(null);
      setHoveredOption(null);

      if (connectionMode === 'p2p-host') {
        let nextScores: Record<string, number> | undefined;
        if (next.phase === 'GAME_OVER' && next.winner) {
          const prevCount = roomScoresRef.current[next.winner] ?? 0;
          roomScoresRef.current = {
            ...roomScoresRef.current,
            [next.winner]: prevCount + 1,
          };
          nextScores = roomScoresRef.current;
        }
        actionInFlightRef.current = true;
        setActionInFlight(true);
        onSendPeerMessage({ type: 'PARCHISI_STATE', state: next });
        void onCommitRoomGameState(next, nextScores).finally(() => {
          actionInFlightRef.current = false;
          setActionInFlight(false);
        });
      }
    },
    [connectionMode, onCommitRoomGameState, onSendPeerMessage],
  );

  useEffect(() => {
    if (connectionMode === 'p2p-host') {
      const t1 = window.setTimeout(() => {
        onSendPeerMessage({ type: 'PARCHISI_STATE', state: stateRef.current });
      }, 80);
      return () => window.clearTimeout(t1);
    }
    if (connectionMode === 'p2p-guest' && stateRef.current.phase === 'READY') {
      onSendPeerMessage({ type: 'PARCHISI_SYNC_REQ' });
      const retry = window.setTimeout(() => {
        if (stateRef.current.phase === 'READY') {
          onSendPeerMessage({ type: 'PARCHISI_SYNC_REQ' });
        }
      }, 650);
      return () => window.clearTimeout(retry);
    }
  }, [connectionMode, onSendPeerMessage]);

  const legalMoves = useMemo(() => getLegalParchisiMoves(gameState), [gameState]);

  const isBotColor = useCallback(
    (color: ParchisiColor, mode: ParchisiMode): boolean => {
      if (isSolo) return color !== 'red';
      const idx = gameState.activeColors.indexOf(color);
      if (idx === -1) return false;
      const slot = roomPlayers.find((p) => p.seat === idx);
      if (!slot) {
        return mode === '4p' && idx >= 2;
      }
      return Boolean(slot.isAi);
    },
    [isSolo, gameState.activeColors, roomPlayers],
  );

  const isBotTurn = useCallback(
    (st: ParchisiState): boolean => {
      if (st.phase !== 'WAIT_ROLL' && st.phase !== 'WAIT_MOVE') return false;
      return isBotColor(st.turn, st.mode);
    },
    [isBotColor],
  );

  const isLocalTurn =
    gameState.turn === localColor &&
    (gameState.phase === 'WAIT_ROLL' || gameState.phase === 'WAIT_MOVE');

  const pendingMoveAnim =
    gameState.lastMoveAnim && gameState.lastMoveAnim.seq > completedAnimSeq
      ? gameState.lastMoveAnim
      : null;
  const isMoveAnimating = pendingMoveAnim !== null;

  const handleMoveAnimComplete = useCallback((seq: number) => {
    setCompletedAnimSeq((prev) => (seq > prev ? seq : prev));
  }, []);

  const handleTriggerCelebration = useCallback(() => {
    // Keep in-game screen clean with zero distracting floating background confetti
    soundFx.parchisiThroneArrival();
  }, []);

  const canRollNow =
    isLocalTurn &&
    gameState.phase === 'WAIT_ROLL' &&
    !isRollingAnim &&
    !isMoveAnimating &&
    !actionInFlight;
  const canInteractBoard =
    isLocalTurn &&
    gameState.phase === 'WAIT_MOVE' &&
    !isRollingAnim &&
    !isMoveAnimating &&
    !actionInFlight &&
    legalMoves.length > 0;

  useEffect(() => {
    if (gameState.rollSeq === 0) {
      lastRollSeqRef.current = 0;
      setIsRollingAnim(false);
      return;
    }
    if (gameState.rollSeq === lastRollSeqRef.current) return;
    lastRollSeqRef.current = gameState.rollSeq;
    soundFx.parchisiDiceRoll();
    setIsRollingAnim(true);

    const stopTimer = window.setTimeout(() => {
      setIsRollingAnim(false);
      if (stateRef.current.lastEventTone === 'warning') {
        soundFx.parchisiCurseTripleSix();
      }
    }, PARCHISI_DICE_ROLL_MS);

    return () => {
      window.clearTimeout(stopTimer);
    };
  }, [gameState.rollSeq]);

  useEffect(() => {
    if (gameState.phase === 'GAME_OVER' && gameState.winner) {
      soundFx.victoryFanfare();
      if (!victoryRecordedRef.current && gameState.winner === localColor) {
        victoryRecordedRef.current = true;
        onRecordVictory();
      }
    } else if (gameState.phase !== 'GAME_OVER') {
      victoryRecordedRef.current = false;
    }
  }, [gameState.phase, gameState.winner, localColor, onRecordVictory]);

  const handlePlayAgainLocked = useCallback(() => {
    if (!isHost) return;
    const lockedDice = stateRef.current.diceCount;
    const lockedMode = stateRef.current.mode;
    soundFx.click();
    setNoMovesBanner(false);
    lastRollSeqRef.current = 0;
    setCompletedAnimSeq(0);
    setIsRollingAnim(false);
    const fresh = startParchisiMatch(lockedMode, Date.now(), lockedDice);
    commitHostState(fresh);
  }, [isHost, commitHostState]);

  const lockGuestAction = useCallback(() => {
    actionInFlightRef.current = true;
    setActionInFlight(true);
    if (guestActionTimeoutRef.current !== null) {
      window.clearTimeout(guestActionTimeoutRef.current);
    }
    guestActionTimeoutRef.current = window.setTimeout(() => {
      guestActionTimeoutRef.current = null;
      actionInFlightRef.current = false;
      setActionInFlight(false);
    }, 3500);
  }, []);

  const actionTapGuardRef = useRef(createActionTapGuard(260));

  const handleRollDice = useCallback(() => {
    const st = stateRef.current;
    if (st.phase !== 'WAIT_ROLL' || st.turn !== localColor) return;
    if (isRollingAnim || isMoveAnimating || actionInFlightRef.current) return;
    if (!actionTapGuardRef.current.allow('roll')) return;

    if (isHost) {
      commitHostState(rollParchisiDice(st));
    } else {
      lockGuestAction();
      onSendPeerMessage({ type: 'PARCHISI_ACTION', action: 'ROLL', senderSeat: localSeat });
    }
  }, [
    localColor,
    localSeat,
    isRollingAnim,
    isMoveAnimating,
    isHost,
    commitHostState,
    lockGuestAction,
    onSendPeerMessage,
  ]);

  const handleExecuteMove = useCallback(
    (move: ParchisiMoveOption) => {
      const st = stateRef.current;
      if (st.phase !== 'WAIT_MOVE' || st.turn !== localColor) return;
      if (isRollingAnim || isMoveAnimating || actionInFlightRef.current) return;
      if (!actionTapGuardRef.current.allow('move')) return;

      setSelectedTokenId(null);
      setHoveredTokenId(null);
      setHoveredOption(null);

      if (isHost) {
        commitHostState(applyParchisiMove(st, move.id));
      } else {
        lockGuestAction();
        onSendPeerMessage({
          type: 'PARCHISI_ACTION',
          action: 'MOVE_TOKEN',
          senderSeat: localSeat,
          tokenId: move.tokenId,
          moveOptionId: move.id,
        });
      }
    },
    [
      localColor,
      localSeat,
      isRollingAnim,
      isMoveAnimating,
      isHost,
      commitHostState,
      lockGuestAction,
      onSendPeerMessage,
    ],
  );

  const handleTokenClick = useCallback(
    (tokenId: number) => {
      if (!canInteractBoard) return;
      const options = legalMoves.filter((m) => m.tokenId === tokenId);
      if (options.length === 0) return;
      if (options.length === 1) {
        handleExecuteMove(options[0]);
      } else {
        soundFx.click();
        setSelectedTokenId((prev) => (prev === tokenId ? null : tokenId));
      }
    },
    [canInteractBoard, legalMoves, handleExecuteMove],
  );

  useEffect(() => {
    registerPeerHandler((msg) => {
      if (msg.type === 'PARCHISI_SYNC_REQ' && isHost) {
        if (connectionMode === 'p2p-host') {
          onSendPeerMessage({ type: 'PARCHISI_STATE', state: stateRef.current });
        }
        return;
      }

      if (msg.type === 'PARCHISI_STATE' && !isHost) {
        applyIncomingAuthoritativeState(msg.state);
        return;
      }

      if (msg.type === 'PARCHISI_ACTION') {
        const st = stateRef.current;
        const senderColor: ParchisiColor =
          msg.senderSeat !== undefined
            ? getSeatParchisiColor(msg.senderSeat, st.mode)
            : isHost
              ? 'yellow'
              : 'red';

        if (msg.action === 'EMOJI' && msg.emoji) {
          spawnReaction(senderColor, msg.emoji, 'emoji');
          return;
        }
        if (msg.action === 'QUICK_CHAT' && msg.chatText) {
          spawnReaction(senderColor, msg.chatText, 'chat');
          return;
        }

        if (!isHost) return;
        if (st.turn !== senderColor) return;

        if (msg.action === 'ROLL' && st.phase === 'WAIT_ROLL') {
          commitHostState(rollParchisiDice(st));
        } else if (msg.action === 'MOVE_TOKEN' && st.phase === 'WAIT_MOVE' && msg.moveOptionId) {
          commitHostState(applyParchisiMove(st, msg.moveOptionId));
        }
      }
    });

    return () => registerPeerHandler(null);
  }, [
    registerPeerHandler,
    isHost,
    connectionMode,
    onSendPeerMessage,
    applyIncomingAuthoritativeState,
    commitHostState,
    spawnReaction,
  ]);

  // Host Auto-Skip when 0 legal moves
  useEffect(() => {
    if (gameState.phase !== 'WAIT_MOVE' || isRollingAnim || isMoveAnimating) {
      setNoMovesBanner(false);
      return;
    }
    if (legalMoves.length > 0) {
      setNoMovesBanner(false);
      return;
    }

    setNoMovesBanner(true);
    if (!isHost) return;

    const timer = window.setTimeout(() => {
      setNoMovesBanner(false);
      commitHostState(passParchisiTurnOrBonus(stateRef.current));
    }, 900);

    return () => window.clearTimeout(timer);
  }, [
    gameState.phase,
    gameState.stateVersion,
    legalMoves.length,
    isRollingAnim,
    isMoveAnimating,
    isHost,
    commitHostState,
  ]);

  const showPreMatchSetup = Boolean(
    gameState.matchId &&
      confirmedMatchId !== gameState.matchId &&
      gameState.phase !== 'GAME_OVER' &&
      gameState.rollSeq === 0 &&
      (gameState.phase === 'WAIT_ROLL' || gameState.phase === 'READY'),
  );

  // Host Smart AI Loop for ALL active AI seats (2P / 3P / 4P)
  useEffect(() => {
    if (showPreMatchSetup) return;
    if (!isHost || isRollingAnim || isMoveAnimating) return;
    if (!isBotTurn(gameState)) return;

    if (gameState.phase === 'WAIT_ROLL') {
      const timer = window.setTimeout(() => {
        const cur = stateRef.current;
        if (cur.phase === 'WAIT_ROLL' && isBotTurn(cur)) {
          commitHostState(rollParchisiDice(cur));
        }
      }, 680);
      return () => window.clearTimeout(timer);
    }

    if (gameState.phase === 'WAIT_MOVE' && legalMoves.length > 0) {
      const timer = window.setTimeout(() => {
        const cur = stateRef.current;
        if (cur.phase === 'WAIT_MOVE' && isBotTurn(cur)) {
          const choice = chooseAiParchisiMove(cur);
          if (choice) {
            commitHostState(applyParchisiMove(cur, choice.id));
          }
        }
      }, 700);
      return () => window.clearTimeout(timer);
    }
  }, [
    showPreMatchSetup,
    isHost,
    gameState,
    legalMoves.length,
    isRollingAnim,
    isMoveAnimating,
    isBotTurn,
    commitHostState,
  ]);

  // 30-second Turn Countdown Timer
  useEffect(() => {
    if (showPreMatchSetup || (gameState.phase !== 'WAIT_ROLL' && gameState.phase !== 'WAIT_MOVE')) {
      setTurnSecondsLeft(PARCHISI_TURN_SECONDS);
      return;
    }

    const startedAt = gameState.turnStartedAt || Date.now();
    const updateRemaining = () => {
      const elapsedSec = (Date.now() - startedAt) / 1000;
      const rem = Math.max(0, PARCHISI_TURN_SECONDS - elapsedSec);
      setTurnSecondsLeft(rem);

      if (rem <= 0 && isHost && !isRollingAnim && !isMoveAnimating) {
        const cur = stateRef.current;
        if (cur.phase === 'WAIT_ROLL') {
          commitHostState(rollParchisiDice(cur));
        } else if (cur.phase === 'WAIT_MOVE') {
          const moves = getLegalParchisiMoves(cur);
          if (moves.length > 0) {
            const fallback = chooseAiParchisiMove(cur) ?? moves[0];
            commitHostState(applyParchisiMove(cur, fallback.id));
          } else {
            commitHostState(passParchisiTurnOrBonus(cur));
          }
        }
      }
    };

    updateRemaining();
    const interval = window.setInterval(updateRemaining, 250);
    return () => window.clearInterval(interval);
  }, [
    showPreMatchSetup,
    gameState.phase,
    gameState.turnStartedAt,
    gameState.stateSeq,
    isHost,
    isRollingAnim,
    isMoveAnimating,
    commitHostState,
  ]);

  const activeHoveredMove = useMemo<ParchisiMoveOption | null>(() => {
    if (!canInteractBoard) return null;
    if (hoveredOption) return hoveredOption;
    if (hoveredTokenId !== null) {
      const opts = legalMoves.filter((m) => m.tokenId === hoveredTokenId);
      if (opts.length === 1) return opts[0];
    }
    return null;
  }, [canInteractBoard, hoveredOption, hoveredTokenId, legalMoves]);

  // Global Spacebar shortcut to roll dice when it's the local player's turn to roll
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.key !== ' ') return;
      if (showPreMatchSetup || !canRollNow) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      handleRollDice();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showPreMatchSetup, canRollNow, handleRollDice]);

  const homeCount = useCallback(
    (color: ParchisiColor) =>
      gameState.tokens[color].filter((tok) => tok.progress >= PARCHISI_HOME_PROGRESS).length,
    [gameState.tokens],
  );

  const displayedDice = gameState.dice;
  const activeBonus = gameState.pendingBonuses[0] ?? null;
  const activeTurnName = colorNames[gameState.turn];
  const activeTurnColor = COLOR_PALETTE[gameState.turn].fill;
  const diceModeLabel = gameState.diceCount === 1 ? t.roomMenuDice1 : t.roomMenuDice2;

  const turnIndicatorText = useMemo(() => {
    if (gameState.phase === 'GAME_OVER' && gameState.winner) {
      return `${colorNames[gameState.winner]} — ${t.parcheesiWinnerTitle}`;
    }
    if (noMovesBanner) {
      return activeBonus !== null ? t.parcheesiNoLegalMovesBonus : t.parcheesiNoLegalMovesPassing;
    }
    if (activeBonus !== null && isLocalTurn) {
      return `+${activeBonus} · ${t.parcheesiChoosePawn}`;
    }
    if (isLocalTurn) {
      return `${t.parcheesiYourTurn} · ${diceModeLabel}`;
    }
    return `${t.parcheesiWaitingTurn} ${activeTurnName} · ${diceModeLabel}`;
  }, [
    gameState.phase,
    gameState.winner,
    noMovesBanner,
    activeBonus,
    isLocalTurn,
    activeTurnName,
    colorNames,
    diceModeLabel,
    t,
  ]);

  const activeCount = gameState.activeColors.length;
  const stripGridClass =
    activeCount === 4
      ? 'grid-cols-2 sm:grid-cols-4'
      : activeCount === 3
        ? 'grid-cols-3'
        : 'grid-cols-2';

  const renderCornerDiceSlot = (
    color: ParchisiColor,
    align: 'left' | 'right',
  ) => {
    const pal = COLOR_PALETTE[color];
    const isActiveColor = gameState.activeColors.includes(color);
    const isColorTurn =
      isActiveColor && gameState.turn === color && gameState.phase !== 'GAME_OVER';
    const canRollThisCorner = isColorTurn && canRollNow;
    const cornerLabel = isActiveColor ? colorNames[color] : pal.label;

    if (isColorTurn) {
      return (
        <div
          data-testid={`parchisi-corner-dice-${color}`}
          data-active-turn="true"
          data-can-roll={canRollThisCorner ? 'true' : 'false'}
          className={`relative inline-flex items-center gap-1.5 sm:gap-2 px-1.5 sm:px-2 py-1 rounded-2xl border-2 border-[#FACC15] bg-gradient-to-b from-[#FFFDF2] to-[#FEF0B8] ring-2 ring-[#FACC15]/55 shadow-[0_0_20px_rgba(250,204,21,0.52)] transition-all duration-200 scale-[1.04] z-20 ${
            align === 'right' ? 'flex-row-reverse' : 'flex-row'
          }`}
        >
          {canRollThisCorner && !isRollingAnim && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-1 rounded-[18px] border-2 border-[#F59E0B]/80 animate-pulse"
            />
          )}

          <ParchisiDice3D
            dice={
              gameState.phase === 'READY'
                ? gameState.diceCount === 1
                  ? [5]
                  : [5, 6]
                : displayedDice
            }
            usedDice={gameState.usedDice}
            diceCount={gameState.diceCount}
            diceSkin={activeRollerDiceSkin}
            pendingBonus={activeBonus}
            rollSeq={gameState.rollSeq}
            rolling={isRollingAnim}
            canRoll={canRollThisCorner}
            isActiveTray={gameState.phase !== 'READY'}
            compact
            hideInlineLabel
            accentColor="#EAB308"
            onRoll={handleRollDice}
            ariaLabel={
              canRollThisCorner
                ? `${t.parcheesiRollBtn} (${cornerLabel})`
                : isLocalTurn
                  ? t.parcheesiChoosePawn
                  : `${t.parcheesiWaitingTurn} ${cornerLabel}`
            }
          />

          <div
            className={`hidden sm:flex flex-col min-w-0 max-w-[92px] ${
              align === 'right' ? 'items-end text-right' : 'items-start text-left'
            }`}
          >
            <span className="inline-flex items-center gap-1 text-[11px] font-black text-[#1F242D] truncate max-w-full leading-tight">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0 border border-white shadow-xs"
                style={{ backgroundColor: pal.fill }}
                aria-hidden="true"
              />
              <span className="truncate">{cornerLabel}</span>
            </span>
            <span className="text-[10px] font-extrabold text-[#B45309] truncate max-w-full leading-tight">
              {canRollThisCorner
                ? t.parcheesiRollBtn
                : isRollingAnim
                  ? t.parcheesiRollingBtn
                  : isLocalTurn
                    ? t.parcheesiChoosePawn
                    : `${Math.ceil(turnSecondsLeft)}s`}
            </span>
          </div>
        </div>
      );
    }

    return (
      <button
        type="button"
        disabled
        data-testid={`parchisi-corner-dice-${color}`}
        data-active-turn="false"
        data-can-roll="false"
        aria-label={`${cornerLabel} — ${t.parcheesiWaitingTurn}`}
        style={{
          borderColor: `${pal.fill}55`,
        }}
        className={`inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-2xl border bg-white/85 shadow-xs transition-all duration-200 scale-95 cursor-not-allowed select-none ${
          isActiveColor ? 'opacity-55' : 'opacity-30'
        } ${align === 'right' ? 'flex-row-reverse' : 'flex-row'}`}
      >
        {/* Static Mini 3D Corner Die Emblem */}
        <span
          aria-hidden="true"
          style={{
            background: `linear-gradient(145deg, ${pal.light} 0%, ${pal.fill} 55%, ${pal.dark} 100%)`,
          }}
          className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl border border-white/75 shadow-inner inline-flex items-center justify-center shrink-0"
        >
          <span className="grid grid-cols-2 gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-white/95" />
            <span className="w-1.5 h-1.5 rounded-full bg-white/95" />
            <span className="w-1.5 h-1.5 rounded-full bg-white/95" />
            <span className="w-1.5 h-1.5 rounded-full bg-white/95" />
          </span>
        </span>
        <span className="text-[10.5px] sm:text-[11px] font-extrabold text-[#4B5563] truncate max-w-[66px] sm:max-w-[82px] leading-tight">
          {cornerLabel}
        </span>
      </button>
    );
  };

  return (
    <section
      data-testid="parchisi-game-root"
      data-state-version={gameState.stateVersion}
      data-dice-count={gameState.diceCount}
      data-player-count={activeCount}
      data-fullscreen={isFullscreen ? 'true' : 'false'}
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 42%, #FFFDF9 0%, #FAF7F2 60%, #F4EFE6 100%)',
        WebkitTapHighlightColor: 'transparent',
      }}
      className={`${
        isFullscreen
          ? 'fixed inset-0 z-40 h-[100dvh] w-[100dvw] pt-[env(safe-area-inset-top)] px-0.5 sm:px-2 pb-0'
          : 'relative flex-1 min-h-0 h-full w-full px-1 sm:px-4 py-1'
      } overflow-hidden flex flex-col items-center justify-between select-none touch-manipulation text-[#1F242D]`}
    >
      {/* 1. WHISPER-SLIM FULLSCREEN FLOATING STRIP OR NORMAL 2-4 PLAYER STRIP */}
      {isFullscreen ? (
        <header
          data-testid="parchisi-fullscreen-hud"
          className="w-full min-h-[40px] sm:min-h-[44px] shrink-0 z-30 backdrop-blur-md bg-[#FAF7F2]/88 border-b border-[#EAE4DC]/80 shadow-[0_4px_14px_rgba(31,36,45,0.07)] flex items-center justify-between gap-1.5 px-1.5 sm:px-3 py-1 pl-[max(0.4rem,env(safe-area-inset-left))] pr-[max(0.4rem,env(safe-area-inset-right))]"
        >
          <button
            type="button"
            data-testid="parchisi-fs-lobby-btn"
            onClick={isHostOrAi ? onReturnToRoomMenu : (onRequestLeaveRoom ?? onReturnToRoomMenu)}
            aria-label={isHostOrAi ? t.backToRoomMenu : t.leaveRoom}
            title={isHostOrAi ? t.backToRoomMenu : t.leaveRoom}
            className="w-8 h-8 rounded-full bg-white/95 hover:bg-[#FFE8E2] border border-[#EAE4DC] shadow-xs inline-flex items-center justify-center text-[#1F242D] shrink-0 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#FF6B57] rtl:rotate-180" />
          </button>

          {/* Compact Player Status Pills (still tappable for Avatar Throwables / Tomato Splat) */}
          <div
            data-testid="parchisi-players-strip"
            className="flex-1 min-w-0 overflow-x-auto no-scrollbar"
          >
            <div className="flex items-center gap-1 sm:gap-1.5 mx-auto w-max py-0.5 px-0.5">
              {gameState.activeColors.map((color, idx) => {
                const pal = COLOR_PALETTE[color];
                const isLocal = color === localColor;
                const slot = playerSlotByColor[color];
                const isBot = isBotColor(color, gameState.mode);
                const isTurn = gameState.turn === color && gameState.phase !== 'READY';
                const seatIdx = (slot?.seat ?? idx) as RoomSeatIndex;
                const seatSpeaking = isLocal
                  ? localSpeaking
                  : !isBot && (remoteSpeakingBySeat[idx] ?? (idx === 1 ? remoteSpeaking : false));
                const wholeSec = Math.max(0, Math.ceil(turnSecondsLeft));
                const pillCls = `inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full bg-white/95 border text-[10.5px] sm:text-[11px] font-extrabold shrink-0 transition-all ${
                  isTurn ? 'shadow-xs' : 'border-[#EAE4DC] opacity-85'
                }`;
                const inner = (
                  <>
                    <span
                      style={{ backgroundColor: pal.fill }}
                      className={`w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full border border-white shrink-0 ${
                        seatSpeaking ? 'ring-2 ring-[#22C55E]' : ''
                      }`}
                    />
                    <span className="max-w-[48px] sm:max-w-[84px] truncate text-[#1F242D]">
                      {colorNames[color]}
                    </span>
                    <span className="hidden sm:inline text-[10px] font-black text-[#6B7280] tabular-nums">
                      {homeCount(color)}/4
                    </span>
                    {isTurn && (
                      <span className="text-[9.5px] font-black text-[#FF6B57] tabular-nums">
                        {wholeSec}s
                      </span>
                    )}
                  </>
                );

                if (!isLocal && onThrowReaction) {
                  return (
                    <button
                      key={color}
                      type="button"
                      data-testid={`parchisi-hud-${color}`}
                      data-reaction-target={`seat-${seatIdx}`}
                      aria-label={`${t.reactionTapToThrowAria} ${colorNames[color]}`}
                      onClick={(e) =>
                        setThrowTarget({
                          seat: seatIdx,
                          name: colorNames[color],
                          rect: e.currentTarget.getBoundingClientRect(),
                        })
                      }
                      style={{
                        borderColor: isTurn ? pal.fill : undefined,
                        boxShadow: isTurn ? `0 0 0 2px ${pal.fill}30` : undefined,
                      }}
                      className={`${pillCls} cursor-pointer hover:brightness-[0.98]`}
                    >
                      {inner}
                    </button>
                  );
                }
                return (
                  <div
                    key={color}
                    data-testid={`parchisi-hud-${color}`}
                    data-reaction-target={`seat-${seatIdx}`}
                    style={{
                      borderColor: isTurn ? pal.fill : undefined,
                      boxShadow: isTurn ? `0 0 0 2px ${pal.fill}30` : undefined,
                    }}
                    className={pillCls}
                  >
                    {inner}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              data-testid="parchisi-fs-mic-btn"
              onClick={
                voiceStatus === 'blocked-failed' && onRetryVoiceCall ? onRetryVoiceCall : onToggleMic
              }
              aria-label={micMuted ? t.micMuted : t.micActive}
              title={micMuted ? t.micMuted : t.micActive}
              className={`h-7 sm:h-8 px-1.5 sm:px-2 rounded-full border shadow-xs inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors ${
                micMuted || !hasLocalMic
                  ? 'bg-[#FFF0EE] border-[#FFC7BF] text-[#DC2626]'
                  : 'bg-white/95 border-[#EAE4DC] text-[#15803D]'
              }`}
            >
              {micMuted || !hasLocalMic ? (
                <MicOff className="w-3.5 h-3.5" />
              ) : (
                <>
                  <Mic className="w-3.5 h-3.5" />
                  <LocalSpeakingBars level={localAudioLevel} muted={micMuted} hasMic={hasLocalMic} />
                </>
              )}
            </button>

            {onOpenRules && (
              <button
                type="button"
                data-testid="parchisi-fs-rules-btn"
                onClick={onOpenRules}
                aria-label={t.rulesShort}
                title={t.rulesShort}
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/95 hover:bg-[#FEF6DC] border border-[#EAE4DC] shadow-xs inline-flex items-center justify-center text-[#1F242D] shrink-0 cursor-pointer transition-colors"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#FF6B57]" />
              </button>
            )}

            {onToggleFullscreen && (
              <GameFullscreenButton
                isFullscreen={true}
                onToggle={onToggleFullscreen}
                testId="parchisi-fullscreen-exit-btn"
                size="sm"
              />
            )}
          </div>
        </header>
      ) : (
        <div
          data-testid="parchisi-players-strip"
          className={`relative z-20 w-full max-w-[680px] grid gap-1.5 sm:gap-2 px-1 pt-0.5 shrink-0 ${stripGridClass}`}
        >
          {gameState.activeColors.map((color, idx) => {
            const isLocal = color === localColor;
            const slot = playerSlotByColor[color];
            const isBot = isBotColor(color, gameState.mode);
            const seatMuted = isLocal
              ? micMuted
              : !isBot && (slot ? slot.micMuted : partnerMicMuted);
            const seatSpeaking = isLocal
              ? localSpeaking
              : !isBot && (remoteSpeakingBySeat[idx] ?? (idx === 1 ? remoteSpeaking : false));

            const seatIdx = (slot?.seat ?? idx) as RoomSeatIndex;
            return (
              <PlayerTagPill
                key={color}
                color={color}
                seatIndex={seatIdx}
                name={colorNames[color]}
                homeCount={homeCount(color)}
                isActiveTurn={gameState.turn === color && gameState.phase !== 'READY'}
                turnSecondsLeft={turnSecondsLeft}
                showMicMuted={seatMuted}
                isSpeaking={seatSpeaking}
                isBot={isBot}
                mutedAriaLabel={t.micMuted}
                canThrow={!isLocal && Boolean(onThrowReaction)}
                throwAriaLabel={`${t.reactionTapToThrowAria} ${colorNames[color]}`}
                onOpenThrowMenu={(rect) =>
                  setThrowTarget({ seat: seatIdx, name: colorNames[color], rect })
                }
              />
            );
          })}
        </div>
      )}

      {/* Opponent Throwable Popover */}
      <ThrowablePopover
        open={throwTarget !== null}
        targetName={throwTarget?.name ?? ''}
        anchorRect={throwTarget?.rect ?? null}
        cooldownActive={reactionCooldownActive}
        onSelect={(item) => {
          if (throwTarget && onThrowReaction) {
            onThrowReaction(item, throwTarget.seat);
          }
        }}
        onClose={() => setThrowTarget(null)}
      />

      {/* 2. MAXIMIZED CENTER PARCHEESI STAGE WITH 4 CORNER HOME-HOUSE DICE BUTTONS (LOCKED LTR SO COLORS MATCH PHYSICAL BOARD CORNERS) */}
      <div
        dir="ltr"
        data-testid="parchisi-board-stage"
        className="relative z-10 w-full flex-1 min-h-0 flex items-center justify-center px-1 [container-type:size]"
      >
        <div className="w-[min(100cqw,calc(100cqh-124px),660px)] flex flex-col items-center justify-center gap-1.5 sm:gap-2">
          {/* Top Corner Dice Row: Blue (Top-Left House) & Yellow (Top-Right House) */}
          <div
            data-testid="parchisi-top-corner-dice-row"
            className="w-full flex items-center justify-between gap-2 px-0.5 shrink-0 min-h-[52px]"
          >
            {renderCornerDiceSlot('blue', 'left')}

            {/* Subtle center turn status micro-pill */}
            <div
              data-testid="parchisi-turn-indicator"
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-extrabold max-w-[240px] truncate shadow-xs ${
                noMovesBanner
                  ? 'bg-[#FEF2F2] border-[#FECACA] text-[#DC2626]'
                  : activeBonus !== null && isLocalTurn
                    ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]'
                    : isLocalTurn
                      ? 'bg-white border-[#F59E0B]/55 text-[#1F242D]'
                      : 'bg-[#F5F1EA] border-[#EAE4DC] text-[#6B7280]'
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: activeTurnColor }}
                aria-hidden="true"
              />
              <span className="truncate">{turnIndicatorText}</span>
            </div>

            {renderCornerDiceSlot('yellow', 'right')}
          </div>

          {/* Center Square Board (Zero Overlap with Track Squares or Safe Stars) */}
          <div className="relative w-full aspect-square flex items-center justify-center">
            <ParchisiBoardSvg
              state={gameState}
              legalMoves={legalMoves}
              canInteract={canInteractBoard}
              selectedTokenId={selectedTokenId}
              hoveredMove={activeHoveredMove}
              pendingMoveAnim={pendingMoveAnim}
              onMoveAnimComplete={handleMoveAnimComplete}
              onTriggerCelebration={handleTriggerCelebration}
              floatingReactions={floatingReactions}
              onTokenClick={handleTokenClick}
              onTokenHover={setHoveredTokenId}
              onSelectMoveOption={handleExecuteMove}
              onHoverMoveOption={setHoveredOption}
              onDismissPicker={() => setSelectedTokenId(null)}
            />

            {/* Compact pointer-events-none no-moves micro-pill */}
            {noMovesBanner && (
              <div
                role="status"
                data-testid="parchisi-no-moves-toast"
                className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 rounded-full bg-white/95 border border-[#EAE4DC] text-xs font-extrabold text-[#1F242D] shadow-md whitespace-nowrap"
              >
                {activeBonus !== null ? t.parcheesiNoLegalMovesBonus : t.parcheesiNoLegalMovesPassing}
              </div>
            )}

            {/* Victory Modal Overlay (GAME_OVER) */}
            {gameState.phase === 'GAME_OVER' && gameState.winner && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-[#1F242D]/40 backdrop-blur-xs">
                <div
                  data-testid="parchisi-victory-modal"
                  className="tactile-card w-full max-w-[360px] max-h-[85dvh] overflow-y-auto rounded-3xl bg-white p-5 text-center space-y-4"
                >
                  <div className="flex flex-col items-center gap-1.5">
                    <span
                      style={{ backgroundColor: COLOR_PALETTE[gameState.winner].fill }}
                      className="inline-flex items-center justify-center w-12 h-12 rounded-full border-2 border-white text-white shadow-md"
                    >
                      <Crown className="w-6 h-6" />
                    </span>
                    <h2 className="text-2xl font-extrabold text-[#1F242D]">
                      {colorNames[gameState.winner]}
                    </h2>
                    <p className="text-xs text-[#6B7280] font-semibold">{t.parcheesiWinnerTitle}</p>
                  </div>

                  <div className="grid grid-cols-3 gap-2 py-2.5 border-y border-[#EAE4DC]">
                    <div>
                      <p className="text-lg font-extrabold text-[#FF6B57] tabular-nums">
                        {gameState.stats[gameState.winner].captures}
                      </p>
                      <p className="text-[10.5px] text-[#6B7280] font-semibold">+20</p>
                    </div>
                    <div>
                      <p className="text-lg font-extrabold text-[#7C5CFC] tabular-nums">
                        {gameState.stats[gameState.winner].doublesRolled}
                      </p>
                      <p className="text-[10.5px] text-[#6B7280] font-semibold">2×</p>
                    </div>
                    <div>
                      <p className="text-lg font-extrabold text-[#16A34A] tabular-nums">
                        {gameState.stats[gameState.winner].homeEntries}/4
                      </p>
                      <p className="text-[10.5px] text-[#6B7280] font-semibold">4/4</p>
                    </div>
                  </div>

                  {isHost ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        data-start="true"
                        data-testid="parchisi-play-again-btn"
                        onClick={handlePlayAgainLocked}
                        className="tactile-btn-coral flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-2xl text-sm font-extrabold whitespace-nowrap cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4 shrink-0" />
                        <span>{t.parcheesiPlayAgain}</span>
                      </button>
                      <button
                        type="button"
                        onClick={onReturnToRoomMenu}
                        className="tactile-btn-cream flex-1 min-h-[44px] px-3 py-2 rounded-2xl text-xs sm:text-sm font-bold text-[#1F242D] whitespace-nowrap cursor-pointer"
                      >
                        {t.backToRoomMenu}
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs font-bold text-[#7C5CFC] py-1">
                      {t.roomMenuGuestWaitingBadge}
                    </p>
                  )}

                  <div className="pt-1 flex justify-center">
                    <AdsterraIframeBanner variant="300x250" testId="parchisi-victory-ad" />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Corner Dice Row: Red (Bottom-Left House) & Green (Bottom-Right House) */}
          <div
            data-testid="parchisi-bottom-corner-dice-row"
            className={`pwa-safe-bottom w-full flex flex-col gap-1 px-0.5 shrink-0 ${
              isFullscreen ? 'pb-[max(0.45rem,env(safe-area-inset-bottom))]' : 'pb-1'
            }`}
          >
            <div className="w-full flex items-center justify-between gap-2 min-h-[52px]">
              {renderCornerDiceSlot('red', 'left')}

              {/* Compact mobile turn status indicator (desktop shows in top center) */}
              <p
                className={`sm:hidden flex-1 min-w-0 text-center text-[11px] font-extrabold truncate px-1 ${
                  noMovesBanner
                    ? 'text-[#DC2626]'
                    : activeBonus !== null && isLocalTurn
                      ? 'text-[#D97706]'
                      : 'text-[#4B5563]'
                }`}
              >
                {turnIndicatorText}
              </p>

              {renderCornerDiceSlot('green', 'right')}
            </div>
          </div>
        </div>
      </div>

      {/* Parcheesi Rules Guide Modal */}
      <ParchisiRulesModal open={rulesOpen} onClose={onCloseRules} />

      {/* Pre-Match 3D Dice Skin Setup Overlay */}
      <PreMatchSetupOverlay
        open={showPreMatchSetup}
        mode="dice"
        selectedDiceSkin={localDiceSkin}
        onSelectDiceSkin={(skin) => onSelectDiceSkin?.(skin)}
        isHostOrAi={isHostOrAi}
        onConfirm={() => setConfirmedMatchId(gameState.matchId)}
      />
    </section>
  );
}
