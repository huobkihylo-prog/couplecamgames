import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, Mic, MicOff, RotateCcw, Shield, Sparkles } from 'lucide-react';
import {
  type ConnectionMode,
  type PeerMessage,
  type RoomPlayerSlot,
  type RoomReactionKind,
  type RoomSeatIndex,
  type ThrowableItemId,
  type VoiceConnectionStatus,
} from '../../types/duoplay';
import {
  applyMirageAction,
  chooseMirageAiDecision,
  createInitialMirageState,
  findPlayerIndexBySeat,
  getLegalMoveTiles,
  getPlayerVisionLayer,
  getValidXRayTiles,
  MIRAGE_CROWNS_TO_WIN,
  tileToRowCol,
} from '../../game/mirageLogic';
import type {
  MirageAction,
  MiragePinKind,
  MirageState,
  MirageTileType,
} from '../../game/mirageTypes';
import { useI18n } from '../../i18n/LanguageContext';
import {
  getLocalizedMirageLayerName,
  getLocalizedMirageWaitingText,
  getMirageAiBluffLines,
} from '../../i18n/i18n';
import { ThrowablePopover } from '../ThrowableArtwork';
import { audioManager } from '../../utils/audioManager';
import { MirageRulesModal } from './MirageRulesModal';
import {
  MIRAGE_LAYER_THEME,
  MirageCrownSvg,
  MirageLayerIcon,
  MirageTruthCoinSvg,
} from './MirageArtwork';
import {
  getChibiMetaForSeat,
  MirageChibiFaceIcon,
  MirageChibiFigurineSvg,
} from './MirageChibiArtwork';
import { MirageIsometricBoard, type MirageDockMode } from './MirageIsometricBoard';
import { GameFullscreenButton } from '../GameFullscreenIcon';
import { AdsterraIframeBanner } from '../AdBanner';
import { LocalSpeakingBars } from '../VoiceStatusBadge';

interface MirageGameViewProps {
  connectionMode: ConnectionMode;
  isHost: boolean;
  isHostOrAi?: boolean;
  localSeat: RoomSeatIndex;
  roomPlayers: RoomPlayerSlot[];
  roomMirageState: MirageState | null;
  sfxMuted: boolean;
  rulesOpen: boolean;
  onOpenRules?: () => void;
  micMuted?: boolean;
  hasLocalMic?: boolean;
  localAudioLevel?: number;
  voiceStatus?: VoiceConnectionStatus;
  onToggleMic?: () => void;
  onRetryVoiceCall?: () => void;
  localSpeaking?: boolean;
  remoteSpeakingBySeat?: Record<number, boolean>;
  onCloseRules: () => void;
  onCommitMirageState: (state: MirageState, scores?: Record<string, number>) => Promise<void>;
  onSendPeerMessage: (msg: PeerMessage) => void;
  registerPeerHandler: (handler: ((msg: PeerMessage) => void) | null) => void;
  onSendRoomReaction: (
    kind: RoomReactionKind,
    item: string,
    targetSeat?: RoomSeatIndex,
  ) => Promise<boolean> | void;
  reactionCooldownActive: boolean;
  onAppendSoloBotChat: (seat: RoomSeatIndex, senderName: string, text: string) => void;
  onVictory: () => void;
  onBackToRoomMenu: () => void;
  onRequestLeaveRoom?: () => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

function playMirageTone(
  kind: 'tap' | 'crown' | 'trap' | 'treasure' | 'xray' | 'flip' | 'win',
  muted: boolean,
) {
  const bus = audioManager.getBus(muted);
  if (!bus) return;
  try {
    const { ctx, destination } = bus;
    const now = ctx.currentTime;
    const playNote = (
      freq: number,
      start: number,
      dur: number,
      type: OscillatorType = 'sine',
      vol = 0.24,
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(0.001, now + start);
      gain.gain.exponentialRampToValueAtTime(vol, now + start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
      osc.connect(gain);
      gain.connect(destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.02);
    };

    if (kind === 'tap') {
      playNote(540, 0, 0.085, 'triangle', 0.2);
    } else if (kind === 'crown') {
      playNote(587.3, 0, 0.14, 'triangle', 0.28);
      playNote(784, 0.08, 0.16, 'triangle', 0.28);
      playNote(1046.5, 0.16, 0.24, 'sine', 0.32);
    } else if (kind === 'trap') {
      playNote(320, 0, 0.13, 'sawtooth', 0.16);
      playNote(205, 0.11, 0.18, 'sawtooth', 0.16);
    } else if (kind === 'treasure') {
      playNote(523.25, 0, 0.11, 'sine', 0.24);
      playNote(659.25, 0.07, 0.13, 'triangle', 0.26);
      playNote(987.77, 0.14, 0.18, 'sine', 0.26);
    } else if (kind === 'xray') {
      playNote(740, 0, 0.17, 'sine', 0.22);
      playNote(988, 0.09, 0.22, 'triangle', 0.26);
    } else if (kind === 'flip') {
      playNote(392, 0, 0.12, 'sine', 0.2);
      playNote(494, 0.08, 0.12, 'sine', 0.2);
      playNote(587, 0.16, 0.16, 'sine', 0.2);
    } else if (kind === 'win') {
      playNote(523.25, 0, 0.16, 'triangle', 0.28);
      playNote(659.25, 0.1, 0.16, 'triangle', 0.28);
      playNote(783.99, 0.2, 0.18, 'triangle', 0.28);
      playNote(1046.5, 0.3, 0.36, 'sine', 0.34);
    }
  } catch {
    // Ignore Web Audio restriction errors
  }
}

export function MirageGameView({
  connectionMode,
  isHost,
  isHostOrAi = true,
  localSeat,
  roomPlayers,
  roomMirageState,
  sfxMuted,
  rulesOpen,
  onOpenRules,
  micMuted = false,
  hasLocalMic = true,
  localAudioLevel = 0,
  voiceStatus = 'idle',
  onToggleMic,
  onRetryVoiceCall,
  localSpeaking = false,
  remoteSpeakingBySeat = {},
  onCloseRules,
  onCommitMirageState,
  onSendPeerMessage,
  registerPeerHandler,
  onSendRoomReaction,
  reactionCooldownActive,
  onAppendSoloBotChat,
  onVictory,
  onBackToRoomMenu,
  onRequestLeaveRoom,
  isFullscreen = false,
  onToggleFullscreen,
}: MirageGameViewProps) {
  const { t, lang } = useI18n();
  const isSolo = connectionMode === 'solo';
  const isAuthoritative = isSolo || isHost;

  const [state, setState] = useState<MirageState>(() => {
    if (roomMirageState) return roomMirageState;
    const fallbackPlayers =
      roomPlayers.length >= 2
        ? roomPlayers.slice(0, 4).map((slot, idx) => ({
            seat: slot.seat,
            name: slot.name,
            color: slot.color,
            isAi: Boolean(slot.isAi || (isSolo && idx > 0)),
          }))
        : [
            { seat: 0 as RoomSeatIndex, name: 'Player 1', color: 'coral' as const, isAi: false },
            { seat: 1 as RoomSeatIndex, name: 'Player 2', color: 'sage' as const, isAi: isSolo },
          ];
    return createInitialMirageState(fallbackPlayers, Date.now());
  });

  const [dockMode, setDockMode] = useState<MirageDockMode>('move');
  const [activeFlipTile, setActiveFlipTile] = useState<{
    tileIndex: number;
    tileType: MirageTileType;
    seq: number;
  } | null>(null);
  const [activeXRayFx, setActiveXRayFx] = useState<{
    tileIndex: number;
    tileType: MirageTileType;
    verdict: 'caught_lying' | 'told_truth' | 'scanned';
    seq: number;
  } | null>(null);
  const [waveFlipActive, setWaveFlipActive] = useState(false);
  const [microPill, setMicroPill] = useState<{ id: number; text: string; tone: string } | null>(
    null,
  );
  const [throwTarget, setThrowTarget] = useState<{
    seat: RoomSeatIndex;
    name: string;
    rect: DOMRect;
  } | null>(null);

  const stateRef = useRef<MirageState>(state);
  stateRef.current = state;

  const lastRevealSeqRef = useRef<number>(state.lastReveal?.seq ?? 0);
  const lastXRaySeqRef = useRef<number>(state.lastXRay?.seq ?? 0);
  const lastFlipSeqRef = useRef<number>(state.mirageFlipSeq);
  const lastEventSeqRef = useRef<number>(state.lastEvent.seq);
  const victoryRecordedMatchRef = useRef<string | null>(null);
  const microPillTimerRef = useRef<number | null>(null);

  // Sync incoming authoritative Firestore snapshots cleanly (monotonic stateVersion guard)
  useEffect(() => {
    if (!roomMirageState) return;
    setState((prev) => {
      if (
        prev.matchId === roomMirageState.matchId &&
        roomMirageState.stateVersion < prev.stateVersion
      ) {
        return prev;
      }
      return roomMirageState;
    });
  }, [roomMirageState]);

  const commitState = useCallback(
    (next: MirageState) => {
      stateRef.current = next;
      setState(next);
      if (isAuthoritative) {
        void onCommitMirageState(next);
      }
    },
    [isAuthoritative, onCommitMirageState],
  );

  // Authoritative host handler for incoming Guest MIRAGE_ACTION events
  useEffect(() => {
    if (!isHost || isSolo) return;
    registerPeerHandler((msg) => {
      if (msg.type !== 'MIRAGE_ACTION') return;
      const actorSeat = msg.senderSeat ?? 1;
      const cur = stateRef.current;
      const next = applyMirageAction(cur, actorSeat, msg.action, Date.now());
      if (next.stateVersion !== cur.stateVersion) {
        commitState(next);
      }
    });
    return () => {
      registerPeerHandler(null);
    };
  }, [isHost, isSolo, registerPeerHandler, commitState]);

  // Whisper-thin non-blocking top micro-toast for mid-game events
  const showMicroPill = useCallback((text: string, tone: string, seq: number) => {
    setMicroPill({ id: seq, text, tone });
    if (microPillTimerRef.current !== null) {
      window.clearTimeout(microPillTimerRef.current);
    }
    microPillTimerRef.current = window.setTimeout(() => {
      setMicroPill(null);
      microPillTimerRef.current = null;
    }, 2200);
  }, []);

  // 1. Tile reveal 3D crack/flip (~520ms)
  useEffect(() => {
    if (state.lastReveal && state.lastReveal.seq > lastRevealSeqRef.current) {
      lastRevealSeqRef.current = state.lastReveal.seq;
      const rev = state.lastReveal;
      setActiveFlipTile({ tileIndex: rev.tileIndex, tileType: rev.tileType, seq: rev.seq });
      const timer = window.setTimeout(() => {
        setActiveFlipTile((cur) => (cur && cur.seq === rev.seq ? null : cur));
      }, 560);
      return () => window.clearTimeout(timer);
    }
  }, [state.lastReveal]);

  // 2. X-Ray 1-second golden scan ring
  useEffect(() => {
    if (state.lastXRay && state.lastXRay.seq > lastXRaySeqRef.current) {
      lastXRaySeqRef.current = state.lastXRay.seq;
      const xr = state.lastXRay;
      setActiveXRayFx({
        tileIndex: xr.tileIndex,
        tileType: xr.tileType,
        verdict: xr.verdict,
        seq: xr.seq,
      });
      playMirageTone('xray', sfxMuted);
      const timer = window.setTimeout(() => {
        setActiveXRayFx((cur) => (cur && cur.seq === xr.seq ? null : cur));
      }, 1100);
      return () => window.clearTimeout(timer);
    }
  }, [state.lastXRay, sfxMuted]);

  // 3. Mirage Flip 4-round gentle island ripple (~600ms)
  useEffect(() => {
    if (state.mirageFlipSeq > lastFlipSeqRef.current) {
      lastFlipSeqRef.current = state.mirageFlipSeq;
      setWaveFlipActive(true);
      playMirageTone('flip', sfxMuted);
      const timer = window.setTimeout(() => {
        setWaveFlipActive(false);
      }, 680);
      return () => window.clearTimeout(timer);
    }
  }, [state.mirageFlipSeq, sfxMuted]);

  // 4. Micro-toast & Web Audio feedback for game events
  useEffect(() => {
    if (state.lastEvent.seq <= lastEventSeqRef.current) return;
    lastEventSeqRef.current = state.lastEvent.seq;
    const ev = state.lastEvent;
    const actor = state.players.find((p) => p.seat === ev.actorSeat);
    const actorName = actor?.name ?? '';

    switch (ev.kind) {
      case 'crown':
        playMirageTone('crown', sfxMuted);
        showMicroPill(`👑 ${actorName} ${t.mirageEventCrown}`, 'gold', ev.seq);
        break;
      case 'trap':
        playMirageTone('trap', sfxMuted);
        showMicroPill(`💥 ${actorName} ${t.mirageEventTrap}`, 'coral', ev.seq);
        break;
      case 'trap_shielded':
        playMirageTone('treasure', sfxMuted);
        showMicroPill(`🛡️ ${actorName} ${t.mirageEventTrapShielded}`, 'sky', ev.seq);
        break;
      case 'treasure':
        playMirageTone('treasure', sfxMuted);
        showMicroPill(`✨ ${actorName} ${t.mirageEventTreasure}`, 'gold', ev.seq);
        break;
      case 'xray_liar':
        showMicroPill(`🚨 ${t.mirageEventXRayLiar}`, 'coral', ev.seq);
        break;
      case 'xray_truth':
        showMicroPill(`🛡️ ${t.mirageEventXRayTruth}`, 'sage', ev.seq);
        break;
      case 'xray_scan':
        showMicroPill(`🔍 ${t.mirageEventXRayScan}`, 'gold', ev.seq);
        break;
      case 'mirage_flip':
        showMicroPill(`🌀 ${t.mirageEventFlip}`, 'gold', ev.seq);
        break;
      case 'win':
        playMirageTone('win', sfxMuted);
        if (victoryRecordedMatchRef.current !== state.matchId) {
          victoryRecordedMatchRef.current = state.matchId;
          onVictory();
        }
        break;
      case 'move':
        playMirageTone('tap', sfxMuted);
        break;
      default:
        break;
    }
  }, [state.lastEvent, state.matchId, state.players, sfxMuted, t, showMicroPill, onVictory]);

  useEffect(() => {
    return () => {
      if (microPillTimerRef.current !== null) {
        window.clearTimeout(microPillTimerRef.current);
      }
    };
  }, []);

  const dispatchAction = useCallback(
    (action: MirageAction) => {
      if (isAuthoritative) {
        const next = applyMirageAction(stateRef.current, localSeat, action, Date.now());
        if (next.stateVersion !== stateRef.current.stateVersion) {
          commitState(next);
        }
      } else {
        onSendPeerMessage({
          type: 'MIRAGE_ACTION',
          senderSeat: localSeat,
          action,
        });
      }
    },
    [isAuthoritative, localSeat, commitState, onSendPeerMessage],
  );

  // Smooth Solo AI turn loop (plays simplified 2-layer rules, drops believable pins, sends brief localized bluff lines)
  useEffect(() => {
    if (!isSolo || state.phase !== 'PLAYING') return;
    const activePlayer = state.players[state.currentTurnIndex];
    if (!activePlayer || !activePlayer.isAi) return;

    const timer = window.setTimeout(() => {
      const cur = stateRef.current;
      if (cur.phase !== 'PLAYING') return;
      const aiIdx = cur.currentTurnIndex;
      const ai = cur.players[aiIdx];
      if (!ai || !ai.isAi) return;

      const decision = chooseMirageAiDecision(cur, aiIdx);
      if (!decision) return;

      let working = cur;
      const now = Date.now();

      // 1. Optional Promise Pin + brief localized bluff line in chat
      if (decision.optionalPin) {
        working = applyMirageAction(
          working,
          ai.seat,
          {
            type: 'PIN',
            tileIndex: decision.optionalPin.tileIndex,
            kind: decision.optionalPin.kind,
          },
          now,
        );
        if ((working.round + aiIdx) % 2 === 0) {
          const lines = getMirageAiBluffLines(lang);
          const line = lines[(working.round + ai.seat) % lines.length];
          onAppendSoloBotChat(ai.seat, ai.name, line);
        }
      }

      // 2. Optional X-Ray expose if AI spots a clear bluff
      if (decision.xrayTile !== undefined) {
        working = applyMirageAction(
          working,
          ai.seat,
          { type: 'XRAY', tileIndex: decision.xrayTile },
          now + 10,
        );
      }

      // 3. Legal orthogonal step
      working = applyMirageAction(
        working,
        ai.seat,
        { type: 'MOVE', tileIndex: decision.moveTile },
        now + 20,
      );
      commitState(working);
    }, 780);

    return () => window.clearTimeout(timer);
  }, [
    isSolo,
    state.phase,
    state.currentTurnIndex,
    state.stateVersion,
    state.players,
    lang,
    commitState,
    onAppendSoloBotChat,
  ]);

  const localPlayerOrderIndex = useMemo(() => {
    const idx = findPlayerIndexBySeat(state, localSeat);
    return idx >= 0 ? idx : 0;
  }, [state, localSeat]);

  const localPlayer = state.players[localPlayerOrderIndex] ?? state.players[0];
  const activePlayer = state.players[state.currentTurnIndex] ?? state.players[0];
  const isMyTurn = state.phase === 'PLAYING' && activePlayer.seat === localPlayer.seat;

  const localVisionLayer = useMemo(
    () => getPlayerVisionLayer(localPlayerOrderIndex, state.visionOffset),
    [localPlayerOrderIndex, state.visionOffset],
  );
  const visionTheme = MIRAGE_LAYER_THEME[localVisionLayer];

  const legalMoveSet = useMemo(
    () => new Set(isMyTurn ? getLegalMoveTiles(state, localPlayer.seat) : []),
    [isMyTurn, state, localPlayer.seat],
  );

  const validXRaySet = useMemo(
    () => new Set(isMyTurn ? getValidXRayTiles(state, localPlayer.seat) : []),
    [isMyTurn, state, localPlayer.seat],
  );

  const canUseXRay =
    isMyTurn && localPlayer.truthCoins > 0 && !state.xrayUsedThisTurn && validXRaySet.size > 0;

  // Auto-exit X-Ray mode if no longer usable
  useEffect(() => {
    if (dockMode === 'xray' && !canUseXRay) {
      setDockMode('move');
    }
  }, [dockMode, canUseXRay]);

  const handleTileClick = useCallback(
    (tileIndex: number) => {
      if (state.phase !== 'PLAYING') return;

      if (dockMode === 'pin_safe' || dockMode === 'pin_danger') {
        const kind: MiragePinKind = dockMode === 'pin_safe' ? 'safe' : 'danger';
        dispatchAction({ type: 'PIN', tileIndex, kind });
        playMirageTone('tap', sfxMuted);
        setDockMode('move');
        return;
      }

      if (dockMode === 'xray') {
        if (!validXRaySet.has(tileIndex)) return;
        dispatchAction({ type: 'XRAY', tileIndex });
        setDockMode('move');
        return;
      }

      if (isMyTurn && legalMoveSet.has(tileIndex)) {
        dispatchAction({ type: 'MOVE', tileIndex });
      }
    },
    [state.phase, dockMode, dispatchAction, sfxMuted, validXRaySet, isMyTurn, legalMoveSet],
  );

  const getTileAriaLabel = useCallback(
    (
      tileIndex: number,
      visibleLayer: MirageTileType,
      isMoveTarget: boolean,
      isXRayTarget: boolean,
    ) => {
      const { row, col } = tileToRowCol(tileIndex);
      const parts = [`${row + 1}-${col + 1}`];
      if (state.crownTile === tileIndex) parts.push('👑');
      if (visibleLayer !== 'empty') parts.push(getLocalizedMirageLayerName(visibleLayer, lang));
      const occupants = state.players.filter((p) => p.position === tileIndex);
      if (occupants.length > 0) parts.push(occupants.map((p) => p.name).join(', '));
      if (isMoveTarget) parts.push(t.mirageYourTurn);
      if (isXRayTarget) parts.push(t.mirageXRayBtn);
      return parts.join(' · ');
    },
    [state.crownTile, state.players, lang, t.mirageYourTurn, t.mirageXRayBtn],
  );

  const handleToggleDock = (mode: MirageDockMode) => {
    setDockMode((prev) => (prev === mode ? 'move' : mode));
  };

  const handleRematch = () => {
    if (!isAuthoritative) return;
    setDockMode('move');
    dispatchAction({ type: 'REMATCH' });
  };

  const handleThrowAtOpponent = (item: ThrowableItemId) => {
    if (!throwTarget) return;
    void onSendRoomReaction('throw', item, throwTarget.seat);
    setThrowTarget(null);
  };

  const winnerPlayer =
    state.winnerSeat !== null
      ? state.players.find((p) => p.seat === state.winnerSeat) ?? null
      : null;

  // Dynamic 1-line Live Guide Pill copy directly below the floating island
  const liveGuideText = useMemo(() => {
    if (dockMode === 'pin_safe' || dockMode === 'pin_danger') {
      return t.miragePinModeHint;
    }
    if (dockMode === 'xray') {
      return t.mirageXRayModeHint;
    }
    if (isMyTurn) {
      return state.extraMovePending ? t.mirageBonusGuide : t.mirageYourTurn;
    }
    return getLocalizedMirageWaitingText(activePlayer.name, lang);
  }, [
    dockMode,
    isMyTurn,
    state.extraMovePending,
    activePlayer.name,
    lang,
    t.miragePinModeHint,
    t.mirageXRayModeHint,
    t.mirageBonusGuide,
    t.mirageYourTurn,
  ]);

  const liveGuideTone =
    dockMode === 'pin_safe'
      ? 'sage'
      : dockMode === 'pin_danger'
        ? 'coral'
        : dockMode === 'xray'
          ? 'gold'
          : isMyTurn
            ? 'active'
            : 'waiting';

  return (
    <div
      data-testid="mirage-game-view"
      data-fullscreen={isFullscreen ? 'true' : 'false'}
      className={`${
        isFullscreen
          ? 'fixed inset-0 z-40 h-[100dvh] w-[100dvw] pt-[env(safe-area-inset-top)] px-1 sm:px-3 pb-[max(0.4rem,env(safe-area-inset-bottom))] bg-[#FAF7F2]'
          : 'relative flex-1 min-h-0 w-full px-2.5 sm:px-5 pt-1.5 pb-2'
      } flex flex-col items-center justify-between overflow-hidden select-none`}
      style={{
        backgroundImage:
          'radial-gradient(680px 420px at 14% 8%, rgba(255, 232, 224, 0.52), transparent 68%), radial-gradient(620px 420px at 88% 18%, rgba(254, 245, 214, 0.56), transparent 68%), radial-gradient(540px 360px at 50% 92%, rgba(227, 244, 235, 0.45), transparent 72%)',
      }}
    >
      {/* FULLSCREEN SLIM TOP FLOATING STRIP */}
      {isFullscreen && (
        <header
          data-testid="mirage-fullscreen-hud"
          className="w-full min-h-[40px] sm:min-h-[44px] shrink-0 z-30 -mx-1 sm:-mx-3 px-2 sm:px-3 py-1 backdrop-blur-md bg-[#FAF7F2]/88 border-b border-[#EAE4DC]/80 shadow-[0_4px_14px_rgba(31,36,45,0.07)] flex items-center justify-between gap-1.5 pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))]"
        >
          <button
            type="button"
            data-testid="mirage-fs-lobby-btn"
            onClick={isHostOrAi ? onBackToRoomMenu : (onRequestLeaveRoom ?? onBackToRoomMenu)}
            aria-label={isHostOrAi ? t.backToRoomMenu : t.leaveRoom}
            title={isHostOrAi ? t.backToRoomMenu : t.leaveRoom}
            className="w-8 h-8 rounded-full bg-white/95 hover:bg-[#FFE8E2] border border-[#EAE4DC] shadow-xs inline-flex items-center justify-center text-[#1F242D] shrink-0 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#FF6B57] rtl:rotate-180" />
          </button>

          {/* Compact Chibi Player Crown Pills (tappable for Avatar Throwables / Tomato Splat) */}
          <div
            data-testid="mirage-player-strip"
            className="flex-1 min-w-0 overflow-x-auto no-scrollbar"
          >
            <div className="flex items-center gap-1 sm:gap-1.5 mx-auto w-max py-0.5 px-0.5">
              {state.players.map((p) => {
                const chibiMeta = getChibiMetaForSeat(p.seat);
                const isCurrent = state.phase === 'PLAYING' && activePlayer.seat === p.seat;
                const isMe = p.seat === localPlayer.seat;
                const isSpeaking = isMe ? localSpeaking : Boolean(remoteSpeakingBySeat[p.seat]);

                return (
                  <button
                    key={p.seat}
                    type="button"
                    data-testid={`mirage-player-pill-${p.seat}`}
                    data-reaction-target={`seat-${p.seat}`}
                    onClick={(e) => {
                      if (!isMe) {
                        setThrowTarget({
                          seat: p.seat,
                          name: p.name,
                          rect: e.currentTarget.getBoundingClientRect(),
                        });
                      }
                    }}
                    aria-label={isMe ? p.name : `${t.reactionTapToThrowAria} ${p.name}`}
                    style={{
                      borderColor: isCurrent ? chibiMeta.ring : '#EAE4DC',
                      boxShadow: isCurrent ? `0 0 0 2px ${chibiMeta.ring}40` : undefined,
                    }}
                    className={`inline-flex items-center gap-1 ps-1 pe-2 py-0.5 rounded-full bg-white/95 border shrink-0 transition-all touch-manipulation ${
                      !isMe ? 'cursor-pointer hover:brightness-[0.98]' : 'cursor-default'
                    }`}
                  >
                    <span
                      className={`relative inline-flex items-center justify-center rounded-full shrink-0 ${
                        isSpeaking ? 'ring-2 ring-[#22C55E]' : ''
                      }`}
                    >
                      <MirageChibiFaceIcon seat={p.seat} className="w-5 h-5" />
                    </span>
                    <span className="hidden sm:inline text-[11px] font-extrabold text-[#1F242D] max-w-[74px] truncate">
                      {p.name}
                    </span>
                    <span
                      className="inline-flex items-center gap-0.5 text-[11px] font-black text-[#B47808] tabular-nums"
                      title={`${p.crowns}/${MIRAGE_CROWNS_TO_WIN}`}
                    >
                      <span aria-hidden="true">👑</span>
                      <span>{p.crowns}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {onOpenRules && (
              <button
                type="button"
                data-testid="mirage-fs-rules-btn"
                onClick={onOpenRules}
                aria-label={t.rulesShort}
                title={t.rulesShort}
                className="w-8 h-8 rounded-full bg-white/95 hover:bg-[#FEF6DC] border border-[#EAE4DC] shadow-xs inline-flex items-center justify-center text-[#FF6B57] shrink-0 cursor-pointer transition-colors"
              >
                <BookOpen className="w-3.5 h-3.5" />
              </button>
            )}

            {onToggleMic && (
              <button
                type="button"
                data-testid="mirage-fs-mic-btn"
                onClick={
                  voiceStatus === 'blocked-failed' && onRetryVoiceCall ? onRetryVoiceCall : onToggleMic
                }
                aria-label={micMuted ? t.micMuted : t.micActive}
                title={micMuted ? t.micMuted : t.micActive}
                className={`h-8 px-2 rounded-full border shadow-xs inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors ${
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
            )}

            {onToggleFullscreen && (
              <GameFullscreenButton
                isFullscreen={true}
                onToggle={onToggleFullscreen}
                testId="mirage-fullscreen-exit-btn"
                size="sm"
              />
            )}
          </div>
        </header>
      )}

      {/* TOP SECTION: 4 Compact Chibi Player Pills (normal mode only) + Crystal-Clear Vision Lens Pill */}
      <div
        className={`w-full max-w-2xl flex flex-col items-center shrink-0 z-10 ${
          isFullscreen ? 'mt-1 gap-0' : 'gap-1.5'
        }`}
      >
        {!isFullscreen && (
        <div
          data-testid="mirage-player-strip"
          className={
            state.players.length > 2
              ? 'w-full max-w-[366px] sm:max-w-2xl grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center sm:justify-center gap-1.5 sm:gap-2 py-0.5'
              : 'w-full flex items-center justify-center gap-2 py-0.5'
          }
        >
          {state.players.map((p) => {
            const chibiMeta = getChibiMetaForSeat(p.seat);
            const isCurrent = state.phase === 'PLAYING' && activePlayer.seat === p.seat;
            const isMe = p.seat === localPlayer.seat;
            const isSpeaking = isMe ? localSpeaking : Boolean(remoteSpeakingBySeat[p.seat]);

            return (
              <div key={p.seat} className="relative shrink-0">
                <button
                  type="button"
                  data-testid={`mirage-player-pill-${p.seat}`}
                  data-reaction-target={`seat-${p.seat}`}
                  onClick={(e) => {
                    if (!isMe) {
                      setThrowTarget({
                        seat: p.seat,
                        name: p.name,
                        rect: e.currentTarget.getBoundingClientRect(),
                      });
                    }
                  }}
                  aria-label={isMe ? p.name : `${t.reactionTapToThrowAria} ${p.name}`}
                  style={{
                    borderColor: isCurrent ? chibiMeta.ring : '#EAE4DC',
                    boxShadow: isCurrent
                      ? `0 0 0 2.5px ${chibiMeta.ring}44, 0 6px 14px rgba(31,36,45,0.1)`
                      : '0 2px 6px rgba(31,36,45,0.05)',
                  }}
                  className={`relative flex items-center justify-between sm:justify-start gap-1.5 ps-1.5 pe-2 sm:pe-2.5 py-0.5 sm:py-1 rounded-full bg-white border transition-all touch-manipulation ${
                    state.players.length > 2 ? 'w-full sm:w-auto' : ''
                  } ${!isMe ? 'cursor-pointer hover:brightness-[0.99]' : 'cursor-default'}`}
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    {/* Matching Mini Chibi Animal Face Icon + Live Speaking Ring */}
                    <span
                      className={`relative inline-flex items-center justify-center rounded-full shrink-0 ${
                        isSpeaking ? 'ring-2 ring-[#22C55E] ring-offset-1' : ''
                      }`}
                    >
                      <MirageChibiFaceIcon seat={p.seat} className="w-5 h-5 sm:w-7 sm:h-7" />
                      {isSpeaking && (
                        <span
                          aria-hidden="true"
                          className="absolute -bottom-0.5 -end-0.5 w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-[#22C55E] border border-white"
                        />
                      )}
                    </span>

                    <span className="text-[11px] sm:text-xs font-extrabold text-[#1F242D] max-w-[82px] sm:max-w-[92px] truncate">
                      {p.name}
                    </span>
                  </span>

                  {/* Crown Score (`👑 2`) + Optional Shield */}
                  <span className="inline-flex items-center gap-1 shrink-0">
                    <span
                      className="inline-flex items-center gap-0.5 text-[11px] sm:text-xs font-black text-[#B47808] tabular-nums"
                      title={`${p.crowns}/${MIRAGE_CROWNS_TO_WIN}`}
                    >
                      <span aria-hidden="true">👑</span>
                      <span>{p.crowns}</span>
                    </span>

                    {p.shieldTurns > 0 && (
                      <span
                        title={t.mirageShieldBadge}
                        className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#E3F1FD] text-[#1D63A8]"
                      >
                        <Shield className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
        )}

        {/* Crystal-Clear Vision Lens Pill (Directly Above Island) */}
        <div
          data-testid="mirage-vision-pill"
          data-vision-layer={localVisionLayer}
          style={{
            background: visionTheme.pillBg,
            borderColor: visionTheme.pillBorder,
            color: visionTheme.text,
          }}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-full border border-b-[3px] shadow-[0_6px_16px_-6px_rgba(31,36,45,0.12)] text-xs sm:text-[13px] font-extrabold whitespace-nowrap"
        >
          <span aria-hidden="true" className="text-sm leading-none">
            👁️
          </span>
          <span data-testid={`mirage-vision-layer-${localVisionLayer}`}>
            {t.mirageVisionLabel}
            {lang === 'fr' ? ' : ' : ': '}
            {getLocalizedMirageLayerName(localVisionLayer, lang)}
          </span>
          <MirageLayerIcon layer={localVisionLayer} className="w-4 h-4 shrink-0" />
        </div>
      </div>

      {/* CENTER: 3D Isometric Floating Island Board + Non-Blocking Sky Micro-Toast */}
      <div className="relative flex-1 min-h-0 w-full flex flex-col items-center justify-center">
        {microPill && (
          <div
            key={microPill.id}
            data-testid="mirage-micro-pill"
            className="pointer-events-none absolute top-1.5 left-1/2 -translate-x-1/2 z-40 mirage-micro-pill max-w-[92vw]"
          >
            <div
              className={`px-3.5 py-1 rounded-full text-[11px] sm:text-xs font-extrabold shadow-[0_10px_24px_rgba(31,36,45,0.12)] border backdrop-blur-md truncate ${
                microPill.tone === 'coral'
                  ? 'bg-[#FFF1EE]/95 border-[#FFB8AC] text-[#C83B28]'
                  : microPill.tone === 'sage'
                    ? 'bg-[#E9F9EF]/95 border-[#A6DBB9] text-[#1D703E]'
                    : microPill.tone === 'sky'
                      ? 'bg-[#EAF4FE]/95 border-[#A7D0F5] text-[#1D63A8]'
                      : 'bg-[#FFF9E6]/95 border-[#F3D67B] text-[#9A6A08]'
              }`}
            >
              {microPill.text}
            </div>
          </div>
        )}

        <MirageIsometricBoard
          state={state}
          localPlayerOrderIndex={localPlayerOrderIndex}
          activeSeat={activePlayer.seat}
          isMyTurn={isMyTurn}
          dockMode={dockMode}
          legalMoveSet={legalMoveSet}
          validXRaySet={validXRaySet}
          activeFlipTile={activeFlipTile}
          activeXRayFx={activeXRayFx}
          waveFlipActive={waveFlipActive}
          onTileClick={handleTileClick}
          getTileAriaLabel={getTileAriaLabel}
          isFullscreen={isFullscreen}
        />
      </div>

      {/* BOTTOM SECTION: Dynamic 1-Line Live Guide Pill + Ergonomic 3-Button Action Bar */}
      <div className="pwa-safe-bottom w-full max-w-xl flex flex-col items-center gap-2 shrink-0 z-10">
        {/* Dynamic 1-Line Live Guide Pill (Directly Below Island) */}
        <div
          data-testid="mirage-live-guide"
          role="status"
          aria-live="polite"
          className={`px-4 py-1.5 rounded-full border text-xs sm:text-[13px] font-extrabold tracking-tight shadow-2xs transition-colors max-w-full truncate ${
            liveGuideTone === 'active'
              ? 'bg-[#ECFDF3] border-[#86DFB0] text-[#146C3C]'
              : liveGuideTone === 'sage'
                ? 'bg-[#E9F8EF] border-[#78C796] text-[#186E3B]'
                : liveGuideTone === 'coral'
                  ? 'bg-[#FFEBE7] border-[#FFA294] text-[#C83B28]'
                  : liveGuideTone === 'gold'
                    ? 'bg-[#FEF6DC] border-[#F2CE6B] text-[#946306]'
                    : 'bg-white/95 border-[#EAE4DC] text-[#5B6370]'
          }`}
        >
          <span data-testid="mirage-turn-status">{liveGuideText}</span>
        </div>

        {/* Ergonomic 3-Button Tactile 3D Dock (centered symmetrically; FloatingChatHead stays safely above bottom 92px band) */}
        <div className="w-full flex items-center justify-center px-1">
          <div
            data-testid="mirage-bottom-dock"
            className="inline-flex items-center justify-center gap-2 p-1.5 rounded-2xl bg-white/95 border border-[#EAE4DC] border-b-4 border-b-[#DDD3C5] shadow-[0_12px_26px_rgba(31,36,45,0.09)]"
          >
            {/* 1. ✓ Safe (Cream-Green 3D Tactile Pill) */}
            <button
              type="button"
              data-testid="mirage-dock-safe"
              onClick={() => handleToggleDock('pin_safe')}
              aria-pressed={dockMode === 'pin_safe'}
              className={`min-h-[42px] px-3 sm:px-4 rounded-xl border border-b-[3px] text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 transition-all touch-manipulation whitespace-nowrap cursor-pointer ${
                dockMode === 'pin_safe'
                  ? 'bg-gradient-to-b from-[#72C38E] to-[#54A871] border-[#3F8D5B] border-b-[#2F7347] text-white shadow-sm'
                  : 'bg-gradient-to-b from-[#F5FDF7] to-[#E3F6EA] hover:brightness-[0.98] border-[#BCE4CB] border-b-[#8ECFA7] text-[#186E3B]'
              }`}
            >
              <span aria-hidden="true" className="font-black">
                ✓
              </span>
              <span>{t.miragePinSafeBtn}</span>
            </button>

            {/* 2. ✕ Danger (Coral 3D Tactile Pill) */}
            <button
              type="button"
              data-testid="mirage-dock-danger"
              onClick={() => handleToggleDock('pin_danger')}
              aria-pressed={dockMode === 'pin_danger'}
              className={`min-h-[42px] px-3 sm:px-4 rounded-xl border border-b-[3px] text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 transition-all touch-manipulation whitespace-nowrap cursor-pointer ${
                dockMode === 'pin_danger'
                  ? 'bg-gradient-to-b from-[#FF7B69] to-[#F05843] border-[#D6432F] border-b-[#B53120] text-white shadow-sm'
                  : 'bg-gradient-to-b from-[#FFF5F3] to-[#FFE3DD] hover:brightness-[0.98] border-[#FFC0B5] border-b-[#F39686] text-[#C83B28]'
              }`}
            >
              <span aria-hidden="true" className="font-black">
                ✕
              </span>
              <span>{t.miragePinDangerBtn}</span>
            </button>

            {/* 3. 🪙 X-Ray (Glossy Metallic Gold 3D Tactile Pill with Remaining Count Badge) */}
            <button
              type="button"
              data-testid="mirage-dock-xray"
              disabled={!canUseXRay}
              onClick={() => handleToggleDock('xray')}
              aria-pressed={dockMode === 'xray'}
              className={`min-h-[42px] px-3 sm:px-4 rounded-xl border border-b-[3px] text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 transition-all touch-manipulation whitespace-nowrap ${
                !canUseXRay
                  ? 'bg-[#F5F2EC] border-[#EAE4DC] border-b-[#DDD3C5] text-[#9CA3AF] cursor-not-allowed'
                  : dockMode === 'xray'
                    ? 'bg-gradient-to-b from-[#F5CF55] via-[#E8B931] to-[#D49C18] border-[#C48C0E] border-b-[#9E6E06] text-white shadow-[0_6px_14px_rgba(232,185,49,0.4)] cursor-pointer'
                    : 'bg-gradient-to-b from-[#FFF9DC] via-[#FDEEB3] to-[#F6DA7B] hover:brightness-[0.98] border-[#EFC95C] border-b-[#CFA026] text-[#8B5D04] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] cursor-pointer'
              }`}
            >
              <MirageTruthCoinSvg className="w-4 h-4 shrink-0" />
              <span>{t.mirageXRayBtn}</span>
              <span
                className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1 rounded-full text-[11px] font-black tabular-nums ${
                  !canUseXRay
                    ? 'bg-[#EAE4DC] text-[#6B7280]'
                    : dockMode === 'xray'
                      ? 'bg-white/25 text-white'
                      : 'bg-white/85 text-[#8B5D04] border border-[#EBC65A]'
                }`}
              >
                {localPlayer.truthCoins}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Celebratory 3D Pastel Victory Modal with Winning Chibi Figurine */}
      {state.phase === 'GAME_OVER' && winnerPlayer && (
        <div
          data-testid="mirage-victory-modal"
          className="fixed inset-0 z-[65] flex items-center justify-center p-4 bg-[#1F242D]/45 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm max-h-[85dvh] overflow-y-auto rounded-3xl bg-[#FFFDF9] border border-[#EAE4DC] border-b-[5px] border-b-[#DDD2C2] shadow-[0_24px_60px_rgba(31,36,45,0.24)] p-5 sm:p-6 text-center space-y-4">
            <div className="mx-auto w-24 h-24 rounded-3xl bg-gradient-to-b from-[#FFF9DF] to-[#FEF1BF] border-2 border-[#F4D986] flex flex-col items-center justify-center shadow-sm relative">
              <MirageCrownSvg className="w-9 h-8 -mb-2 z-10" />
              <MirageChibiFigurineSvg seat={winnerPlayer.seat} isActive className="w-14 h-16" />
            </div>

            <div className="space-y-1">
              <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFE8E2] text-[#FF6B57] text-[11px] font-extrabold">
                <Sparkles className="w-3 h-3" />
                <span>{t.mirageWinnerTitle}</span>
              </div>
              <h2 className="text-2xl font-extrabold text-[#1F242D]">{winnerPlayer.name}</h2>
              <p className="text-xs font-medium text-[#6B7280]">{t.mirageWinnerSubtitle}</p>
            </div>

            <div className="rounded-2xl bg-[#FAF7F2] border border-[#EAE4DC] p-3 space-y-1.5">
              {[...state.players]
                .sort((a, b) => b.crowns - a.crowns)
                .map((p) => (
                  <div
                    key={p.seat}
                    className="flex items-center justify-between text-xs font-bold text-[#1F242D]"
                  >
                    <span className="inline-flex items-center gap-2 truncate">
                      <MirageChibiFaceIcon seat={p.seat} className="w-5 h-5 shrink-0" />
                      <span className="truncate">{p.name}</span>
                    </span>
                    <span className="font-extrabold text-[#B47808] tabular-nums">
                      👑 {p.crowns}/{MIRAGE_CROWNS_TO_WIN}
                    </span>
                  </div>
                ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              {isAuthoritative && (
                <button
                  type="button"
                  data-testid="mirage-play-again-btn"
                  onClick={handleRematch}
                  className="flex-1 min-h-[44px] rounded-2xl tactile-btn-coral text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{t.miragePlayAgain}</span>
                </button>
              )}
              <button
                type="button"
                data-testid="mirage-back-lobby-btn"
                onClick={onBackToRoomMenu}
                className="flex-1 min-h-[44px] rounded-2xl tactile-btn-cream text-sm font-extrabold text-[#1F242D] cursor-pointer"
              >
                {t.backToRoomMenu}
              </button>
            </div>

            <div className="pt-1 flex justify-center">
              <AdsterraIframeBanner variant="300x250" testId="mirage-victory-ad" />
            </div>
          </div>
        </div>
      )}

      {/* Opponent Throwable Popover */}
      <ThrowablePopover
        open={throwTarget !== null}
        targetName={throwTarget?.name ?? ''}
        anchorRect={throwTarget?.rect ?? null}
        cooldownActive={reactionCooldownActive}
        onSelect={handleThrowAtOpponent}
        onClose={() => setThrowTarget(null)}
      />

      {/* Illustrated 3-Step Quick Rules Modal */}
      <MirageRulesModal open={rulesOpen} onClose={onCloseRules} />
    </div>
  );
}
