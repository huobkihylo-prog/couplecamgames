import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye, RotateCcw, Shield, Sparkles } from 'lucide-react';
import {
  ROOM_SEAT_HEX,
  type ConnectionMode,
  type PeerMessage,
  type RoomPlayerSlot,
  type RoomReactionKind,
  type RoomSeatIndex,
  type ThrowableItemId,
} from '../../types/duoplay';
import {
  applyMirageAction,
  chooseMirageAiDecision,
  createInitialMirageState,
  findPlayerIndexBySeat,
  getLegalMoveTiles,
  getPlayerVisionLayers,
  getValidXRayTiles,
  getVisibleTileForPlayer,
  MIRAGE_CROWNS_TO_WIN,
  MIRAGE_FLIP_EVERY_ROUNDS,
  tileToRowCol,
} from '../../game/mirageLogic';
import type {
  MirageAction,
  MiragePinKind,
  MirageState,
  MirageTileType,
} from '../../game/mirageTypes';
import { useI18n } from '../../i18n/LanguageContext';
import { getLocalizedMirageLayerName, getMirageAiBluffLines } from '../../i18n/i18n';
import { ThrowablePopover } from '../ThrowableArtwork';
import { MirageRulesModal } from './MirageRulesModal';
import {
  MIRAGE_LAYER_THEME,
  MirageCrownSvg,
  MirageLayerIcon,
  MiragePawnSvg,
  MiragePinBadge,
  MirageTruthCoinSvg,
} from './MirageArtwork';

interface MirageGameViewProps {
  connectionMode: ConnectionMode;
  isHost: boolean;
  localSeat: RoomSeatIndex;
  roomPlayers: RoomPlayerSlot[];
  roomMirageState: MirageState | null;
  sfxMuted: boolean;
  rulesOpen: boolean;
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
}

type DockMode = 'move' | 'pin_safe' | 'pin_danger' | 'xray';

function playMirageTone(kind: 'tap' | 'crown' | 'trap' | 'portal' | 'xray' | 'flip' | 'win', muted: boolean) {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const playNote = (freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.08) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(0.001, now + start);
      gain.gain.exponentialRampToValueAtTime(vol, now + start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.02);
    };

    if (kind === 'tap') {
      playNote(520, 0, 0.09, 'triangle', 0.06);
    } else if (kind === 'crown') {
      playNote(587.3, 0, 0.14, 'triangle', 0.09);
      playNote(784, 0.08, 0.16, 'triangle', 0.09);
      playNote(1046.5, 0.16, 0.24, 'sine', 0.1);
    } else if (kind === 'trap') {
      playNote(310, 0, 0.14, 'sawtooth', 0.05);
      playNote(210, 0.11, 0.18, 'sawtooth', 0.05);
    } else if (kind === 'portal') {
      playNote(440, 0, 0.12, 'sine', 0.07);
      playNote(660, 0.07, 0.14, 'sine', 0.08);
      playNote(880, 0.14, 0.16, 'sine', 0.07);
    } else if (kind === 'xray') {
      playNote(740, 0, 0.18, 'sine', 0.07);
      playNote(988, 0.09, 0.22, 'triangle', 0.08);
    } else if (kind === 'flip') {
      playNote(392, 0, 0.12, 'sine', 0.06);
      playNote(494, 0.08, 0.12, 'sine', 0.06);
      playNote(587, 0.16, 0.16, 'sine', 0.06);
    } else if (kind === 'win') {
      playNote(523.25, 0, 0.16, 'triangle', 0.09);
      playNote(659.25, 0.1, 0.16, 'triangle', 0.09);
      playNote(783.99, 0.2, 0.18, 'triangle', 0.09);
      playNote(1046.5, 0.3, 0.36, 'sine', 0.11);
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Ignore Web Audio restriction errors
  }
}

export function MirageGameView({
  connectionMode,
  isHost,
  localSeat,
  roomPlayers,
  roomMirageState,
  sfxMuted,
  rulesOpen,
  onCloseRules,
  onCommitMirageState,
  onSendPeerMessage,
  registerPeerHandler,
  onSendRoomReaction,
  reactionCooldownActive,
  onAppendSoloBotChat,
  onVictory,
  onBackToRoomMenu,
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

  const [dockMode, setDockMode] = useState<DockMode>('move');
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
  const [microPill, setMicroPill] = useState<{ id: number; text: string; tone: string } | null>(null);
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

  // Format whisper-thin micro-pill message for mid-game events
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

  // React to state events (3D tile reveal flip, 1s X-Ray scan, 4-round Mirage Flip wave, sounds, micro-pill)
  useEffect(() => {
    // 1. Tile reveal 3D flip (~600ms)
    if (state.lastReveal && state.lastReveal.seq > lastRevealSeqRef.current) {
      lastRevealSeqRef.current = state.lastReveal.seq;
      const rev = state.lastReveal;
      setActiveFlipTile({ tileIndex: rev.tileIndex, tileType: rev.tileType, seq: rev.seq });
      const timer = window.setTimeout(() => {
        setActiveFlipTile((cur) => (cur && cur.seq === rev.seq ? null : cur));
      }, 650);
      return () => window.clearTimeout(timer);
    }
  }, [state.lastReveal]);

  useEffect(() => {
    // 2. X-Ray 1-second golden scan ring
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
      }, 1050);
      return () => window.clearTimeout(timer);
    }
  }, [state.lastXRay, sfxMuted]);

  useEffect(() => {
    // 3. Mirage Flip 4-round wave ripple (~650ms)
    if (state.mirageFlipSeq > lastFlipSeqRef.current) {
      lastFlipSeqRef.current = state.mirageFlipSeq;
      setWaveFlipActive(true);
      playMirageTone('flip', sfxMuted);
      const timer = window.setTimeout(() => {
        setWaveFlipActive(false);
      }, 720);
      return () => window.clearTimeout(timer);
    }
  }, [state.mirageFlipSeq, sfxMuted]);

  useEffect(() => {
    // 4. Micro-pill & audio feedback for major events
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
        playMirageTone('portal', sfxMuted);
        showMicroPill(`🛡️ ${actorName} ${t.mirageEventTrapShielded}`, 'sky', ev.seq);
        break;
      case 'portal':
        playMirageTone('portal', sfxMuted);
        showMicroPill(`✨ ${actorName} ${t.mirageEventPortal}`, 'gold', ev.seq);
        break;
      case 'freeze':
        playMirageTone('tap', sfxMuted);
        showMicroPill(`❄️ ${actorName} ${t.mirageEventFreeze}`, 'sky', ev.seq);
        break;
      case 'steal_crown':
        playMirageTone('crown', sfxMuted);
        showMicroPill(`🧲 ${actorName} ${t.mirageEventStealCrown}`, 'sage', ev.seq);
        break;
      case 'steal_coin':
        playMirageTone('portal', sfxMuted);
        showMicroPill(`🪙 ${actorName} ${t.mirageEventStealCoin}`, 'sage', ev.seq);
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

  // Smart Solo AI turn loop (moves strategically, drops occasional pins, sends brief localized bluff lines)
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

      // 1. Optional Promise Pin + brief localized bluff chat line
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
        // Send a brief localized bluff chat message occasionally
        if ((working.round + aiIdx) % 2 === 0) {
          const lines = getMirageAiBluffLines(lang);
          const line = lines[(working.round + ai.seat) % lines.length];
          onAppendSoloBotChat(ai.seat, ai.name, line);
        }
      }

      // 2. Optional X-Ray expose when AI spots a clear lie
      if (decision.xrayTile !== undefined) {
        working = applyMirageAction(
          working,
          ai.seat,
          { type: 'XRAY', tileIndex: decision.xrayTile },
          now + 10,
        );
      }

      // 3. Legal orthogonal move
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

  const localVisionLayers = useMemo(
    () =>
      getPlayerVisionLayers(
        state.players.length,
        localPlayerOrderIndex,
        state.round,
        state.visionOffset,
      ),
    [state.players.length, localPlayerOrderIndex, state.round, state.visionOffset],
  );

  const legalMoveSet = useMemo(
    () => new Set(isMyTurn ? getLegalMoveTiles(state, localPlayer.seat) : []),
    [isMyTurn, state, localPlayer.seat],
  );

  const validXRaySet = useMemo(
    () => new Set(isMyTurn ? getValidXRayTiles(state, localPlayer.seat) : []),
    [isMyTurn, state, localPlayer.seat],
  );

  const canUseXRay = isMyTurn && localPlayer.truthCoins > 0 && !state.xrayUsedThisTurn && validXRaySet.size > 0;

  // Auto-exit X-Ray mode if no longer usable
  useEffect(() => {
    if (dockMode === 'xray' && !canUseXRay) {
      setDockMode('move');
    }
  }, [dockMode, canUseXRay]);

  const handleTileClick = (tileIndex: number) => {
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

    // Normal Move mode: tap an orthogonally adjacent tile on your turn
    if (isMyTurn && legalMoveSet.has(tileIndex)) {
      dispatchAction({ type: 'MOVE', tileIndex });
    }
  };

  const handleToggleDock = (mode: DockMode) => {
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

  const roundsIntoFlipCycle = ((state.round - 1) % MIRAGE_FLIP_EVERY_ROUNDS) + 1;

  return (
    <div
      data-testid="mirage-game-view"
      className="relative flex-1 min-h-0 w-full flex flex-col items-center justify-between overflow-hidden px-2.5 sm:px-4 pt-1.5 pb-2.5 select-none"
    >
      {/* Whisper-thin non-blocking top micro-pill for mid-game events */}
      {microPill && (
        <div
          key={microPill.id}
          data-testid="mirage-micro-pill"
          className="pointer-events-none fixed top-[48px] left-1/2 -translate-x-1/2 z-40 mirage-micro-pill"
        >
          <div
            className={`px-3.5 py-1 rounded-full text-xs font-extrabold shadow-[0_10px_24px_rgba(31,36,45,0.12)] border backdrop-blur-md whitespace-nowrap ${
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

      {/* TOP SECTION: Compact 2-4 Player Strip + Vision Lens Pill */}
      <div className="w-full max-w-xl flex flex-col items-center gap-1.5 shrink-0">
        {/* 2-4P Horizontal Strip */}
        <div
          data-testid="mirage-player-strip"
          className="w-full flex items-center justify-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-0.5"
        >
          {state.players.map((p) => {
            const hex = ROOM_SEAT_HEX[p.color] ?? ROOM_SEAT_HEX.coral;
            const isCurrent = state.phase === 'PLAYING' && activePlayer.seat === p.seat;
            const isMe = p.seat === localPlayer.seat;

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
                  aria-label={
                    isMe ? p.name : `${t.reactionTapToThrowAria} ${p.name}`
                  }
                  className={`relative flex items-center gap-1.5 px-2.5 py-1 rounded-2xl bg-white border transition-all touch-manipulation ${
                    isCurrent
                      ? 'border-[#FF6B57] ring-2 ring-[#FF6B57]/30 shadow-[0_6px_14px_rgba(255,107,87,0.18)]'
                      : 'border-[#EAE4DC] shadow-2xs'
                  } ${!isMe ? 'cursor-pointer hover:border-[#FF6B57]/50' : 'cursor-default'}`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 border border-white shadow-2xs"
                    style={{ backgroundColor: hex.dot }}
                  />
                  <span className="text-[11px] sm:text-xs font-extrabold text-[#1F242D] max-w-[68px] sm:max-w-[92px] truncate">
                    {p.name}
                  </span>
                  <span
                    className="inline-flex items-center gap-0.5 text-[11px] font-black text-[#B47808] tabular-nums"
                    title={`${p.crowns}/${MIRAGE_CROWNS_TO_WIN}`}
                  >
                    <span aria-hidden="true">👑</span>
                    <span>
                      {p.crowns}/{MIRAGE_CROWNS_TO_WIN}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#6B7280] tabular-nums">
                    <MirageTruthCoinSvg className="w-3.5 h-3.5" />
                    <span>{p.truthCoins}</span>
                  </span>
                  {p.shieldTurns > 0 && (
                    <span
                      title={t.mirageShieldBadge}
                      className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#E3F1FD] text-[#1D63A8]"
                    >
                      <Shield className="w-2.5 h-2.5" />
                    </span>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* Crystal-Clear Vision Lens Pill + Turn Status */}
        <div
          data-testid="mirage-vision-pill"
          className="flex flex-col sm:flex-row items-center justify-center gap-y-1 gap-x-2 px-3.5 py-1.5 sm:py-1 rounded-2xl sm:rounded-full bg-white/95 border border-[#EAE4DC] border-b-2 border-b-[#DDD3C5] shadow-2xs text-[11px] sm:text-xs"
        >
          <div className="flex items-center justify-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 font-extrabold text-[#1F242D]">
              <Eye className="w-3.5 h-3.5 text-[#FF6B57] shrink-0" />
              <span>{t.mirageVisionLabel}:</span>
            </span>

            <div className="flex items-center gap-1">
              {localVisionLayers.map((layer) => {
                const theme = MIRAGE_LAYER_THEME[layer];
                return (
                  <span
                    key={layer}
                    data-testid={`mirage-vision-layer-${layer}`}
                    style={{
                      backgroundColor: theme.bg,
                      borderColor: theme.border,
                      color: theme.text,
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-extrabold leading-none"
                  >
                    <MirageLayerIcon layer={layer} className="w-3.5 h-3.5" />
                    <span>{getLocalizedMirageLayerName(layer, lang)}</span>
                  </span>
                );
              })}
            </div>
          </div>

          <span className="hidden sm:inline text-[#D5CBBF]" aria-hidden="true">
            ·
          </span>

          <div className="flex items-center justify-center gap-1.5">
            <span
              data-testid="mirage-turn-status"
              className={`font-extrabold ${
                isMyTurn ? 'text-[#FF6B57]' : 'text-[#6B7280]'
              }`}
            >
              {isMyTurn
                ? state.extraMovePending
                  ? `⚡ ${t.mirageExtraMove}`
                  : t.mirageYourTurn
                : `${t.mirageWaitingTurn} ${activePlayer.name}`}
            </span>

            <span className="text-[#D5CBBF]" aria-hidden="true">
              ·
            </span>
            <span className="text-[11px] font-bold text-[#9CA3AF] tabular-nums">
              {t.mirageRoundLabel} {state.round} ({roundsIntoFlipCycle}/{MIRAGE_FLIP_EVERY_ROUNDS})
            </span>
          </div>
        </div>
      </div>

      {/* CENTER: Elevated Warm Ivory 5x5 3D Floating Board (Always LTR locked) */}
      <div className="flex-1 min-h-0 w-full flex items-center justify-center py-1.5">
        <div
          dir="ltr"
          data-testid="mirage-board-frame"
          className="relative aspect-square w-full max-w-[min(92vw,448px)] max-h-[min(58dvh,448px)] rounded-[28px] bg-[#FFFDF9] border-2 border-[#EAE4DC] border-b-[6px] border-b-[#DDD2C2] shadow-[0_22px_50px_-14px_rgba(31,36,45,0.14),inset_0_2px_0_rgba(255,255,255,0.95)] p-2.5 sm:p-3.5"
        >
          <div
            data-testid="mirage-grid"
            className="w-full h-full grid grid-cols-5 grid-rows-5 gap-1.5 sm:gap-2"
          >
            {state.tiles.map((_, tileIndex) => {
              const { row, col } = tileToRowCol(tileIndex);
              const isRevealing = activeFlipTile?.tileIndex === tileIndex;
              const isXRayScanning = activeXRayFx?.tileIndex === tileIndex;

              // Client-side Split-Reality Privacy Filter:
              // Only show local player's active vision layers (unless temporarily revealed by step flip or X-Ray)
              const visibleLayer: MirageTileType = isRevealing
                ? activeFlipTile.tileType
                : isXRayScanning
                  ? activeXRayFx.tileType
                  : getVisibleTileForPlayer(state, localPlayerOrderIndex, tileIndex, null);

              const layerTheme =
                visibleLayer !== 'empty' ? MIRAGE_LAYER_THEME[visibleLayer] : null;

              const hasCrown = state.crownTile === tileIndex;
              const tilePawns = state.players.filter((p) => p.position === tileIndex);
              const tilePins = state.pins.filter((p) => p.tileIndex === tileIndex);

              const isMoveTarget = dockMode === 'move' && isMyTurn && legalMoveSet.has(tileIndex);
              const isPinTarget = dockMode === 'pin_safe' || dockMode === 'pin_danger';
              const isXRayTarget = dockMode === 'xray' && validXRaySet.has(tileIndex);
              const isClickable =
                state.phase === 'PLAYING' && (isMoveTarget || isPinTarget || isXRayTarget);

              const tileLabelParts = [`${row + 1}-${col + 1}`];
              if (hasCrown) tileLabelParts.push('👑');
              if (visibleLayer !== 'empty') tileLabelParts.push(getLocalizedMirageLayerName(visibleLayer, lang));
              if (tilePawns.length > 0) tileLabelParts.push(tilePawns.map((p) => p.name).join(', '));
              if (isMoveTarget) tileLabelParts.push(t.mirageYourTurn);
              if (isXRayTarget) tileLabelParts.push(t.mirageXRayBtn);

              return (
                <button
                  key={tileIndex}
                  type="button"
                  aria-label={tileLabelParts.join(' · ')}
                  data-testid={`mirage-tile-${tileIndex}`}
                  data-tile-index={tileIndex}
                  data-visible-layer={visibleLayer}
                  data-legal-move={isMoveTarget ? 'true' : 'false'}
                  data-xray-target={isXRayTarget ? 'true' : 'false'}
                  onClick={() => handleTileClick(tileIndex)}
                  style={{
                    backgroundColor: layerTheme ? layerTheme.tileTint : '#FFFFFF',
                    borderColor: isXRayScanning
                      ? '#E8B931'
                      : isMoveTarget
                        ? '#FF8E7E'
                        : isXRayTarget
                          ? '#E8B931'
                          : layerTheme
                            ? layerTheme.border
                            : '#EAE4DC',
                    borderBottomColor: isXRayScanning
                      ? '#C58E10'
                      : isMoveTarget
                        ? '#FF6B57'
                        : isXRayTarget
                          ? '#D09B16'
                          : layerTheme
                            ? layerTheme.bottomBorder
                            : '#DDD3C5',
                    animationDelay: waveFlipActive ? `${(row + col) * 42}ms` : undefined,
                  }}
                  className={`relative rounded-2xl border border-b-4 flex items-center justify-center transition-all duration-150 touch-manipulation overflow-visible ${
                    isClickable
                      ? 'cursor-pointer hover:-translate-y-0.5 active:translate-y-0.5'
                      : 'cursor-default'
                  } ${isRevealing ? 'mirage-tile-flip-3d' : ''} ${
                    waveFlipActive ? 'mirage-wave-ripple' : ''
                  }`}
                >
                  {/* Soft pulsing pastel ring for valid tap-to-move tiles */}
                  {isMoveTarget && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-1 rounded-xl border-2 border-[#FF6B57]/75 mirage-move-pulse"
                    />
                  )}

                  {/* X-Ray selectable halo */}
                  {isXRayTarget && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-1 rounded-xl border-2 border-[#E8B931] bg-[#FEF5D6]/35 mirage-move-pulse"
                    />
                  )}

                  {/* Active 1-second Golden X-Ray Scan Ring */}
                  {isXRayScanning && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-1 rounded-2xl border-2 border-[#E8B931] mirage-xray-ring z-20"
                    />
                  )}

                  {/* Hidden Layer Subtle Symbol (ONLY visible to matching vision lens or during reveal/X-Ray) */}
                  {visibleLayer !== 'empty' && (
                    <span
                      className={`pointer-events-none transition-opacity duration-200 ${
                        tilePawns.length > 0 || hasCrown ? 'opacity-45 scale-90' : 'opacity-90'
                      }`}
                    >
                      <MirageLayerIcon layer={visibleLayer} className="w-6 h-6 sm:w-7 sm:h-7" />
                    </span>
                  )}

                  {/* Hovering 3D Golden Crown */}
                  {hasCrown && (
                    <span
                      data-testid="mirage-crown-token"
                      className="pointer-events-none absolute inset-0 flex items-center justify-center z-10 mirage-crown-hover"
                    >
                      <MirageCrownSvg className="w-8 h-8 sm:w-9 sm:h-9 drop-shadow-[0_6px_10px_rgba(232,185,49,0.45)]" />
                    </span>
                  )}

                  {/* Sculpted 3D Pastel Pawns (clean side-by-side offset if sharing tile) */}
                  {tilePawns.length > 0 && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20">
                      {tilePawns.map((pawn, pIdx) => {
                        const offsetClass =
                          tilePawns.length === 1
                            ? ''
                            : tilePawns.length === 2
                              ? pIdx === 0
                                ? '-translate-x-2 -translate-y-0.5 scale-90'
                                : 'translate-x-2 translate-y-0.5 scale-90'
                              : pIdx === 0
                                ? '-translate-x-2 -translate-y-1.5 scale-75'
                                : pIdx === 1
                                  ? 'translate-x-2 -translate-y-1.5 scale-75'
                                  : pIdx === 2
                                    ? '-translate-x-2 translate-y-1.5 scale-75'
                                    : 'translate-x-2 translate-y-1.5 scale-75';

                        return (
                          <span
                            key={pawn.seat}
                            data-testid={`mirage-pawn-${pawn.seat}`}
                            className={`transition-transform duration-200 ${offsetClass} ${
                              activePlayer.seat === pawn.seat ? '-translate-y-0.5' : ''
                            }`}
                          >
                            <MiragePawnSvg
                              color={pawn.color}
                              shielded={pawn.shieldTurns > 0}
                              isActive={activePlayer.seat === pawn.seat}
                              className="w-8 h-9 sm:w-9 sm:h-10 drop-shadow-[0_4px_6px_rgba(31,36,45,0.2)]"
                            />
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {/* Floating 3D Promise Pins (top-end corner of tile) */}
                  {tilePins.length > 0 && (
                    <div
                      data-testid={`mirage-tile-pins-${tileIndex}`}
                      className="pointer-events-none absolute -top-1.5 -right-1 flex flex-col items-end gap-0.5 z-30"
                    >
                      {tilePins.slice(0, 2).map((pin) => {
                        const owner = state.players.find((pl) => pl.seat === pin.seat);
                        return (
                          <MiragePinBadge
                            key={pin.seat}
                            kind={pin.kind}
                            ownerColor={owner?.color ?? 'coral'}
                            compact={tilePins.length > 1}
                          />
                        );
                      })}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* BOTTOM SECTION: Centered Ergonomic 3-Button Dock (with right clearance for FloatingChatHead) */}
      <div className="pwa-safe-bottom w-full max-w-md flex flex-col items-center gap-1 shrink-0 pe-12 sm:pe-0">
        {dockMode !== 'move' && (
          <p
            data-testid="mirage-dock-hint"
            className="text-[11px] font-extrabold text-[#FF6B57] text-center leading-tight"
          >
            {dockMode === 'xray' ? t.mirageXRayModeHint : t.miragePinModeHint}
          </p>
        )}

        <div
          data-testid="mirage-bottom-dock"
          className="inline-flex items-center justify-center gap-2 p-1.5 rounded-2xl bg-white/95 border border-[#EAE4DC] border-b-4 border-b-[#DDD3C5] shadow-[0_10px_24px_rgba(31,36,45,0.08)]"
        >
          {/* ✓ Safe Pin Toggle (Available even off-turn!) */}
          <button
            type="button"
            data-testid="mirage-dock-safe"
            onClick={() => handleToggleDock('pin_safe')}
            aria-pressed={dockMode === 'pin_safe'}
            className={`min-h-[40px] px-3 sm:px-4 rounded-xl border border-b-3 text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 transition-all touch-manipulation cursor-pointer ${
              dockMode === 'pin_safe'
                ? 'bg-[#68B684] border-[#4A9B68] border-b-[#367E51] text-white shadow-sm'
                : 'bg-[#E9F8EF] hover:bg-[#DCF3E5] border-[#B4E2C5] border-b-[#8CCEA5] text-[#1D703E]'
            }`}
          >
            <span aria-hidden="true">✓</span>
            <span>{t.miragePinSafeBtn}</span>
          </button>

          {/* ✕ Danger Pin Toggle (Available even off-turn!) */}
          <button
            type="button"
            data-testid="mirage-dock-danger"
            onClick={() => handleToggleDock('pin_danger')}
            aria-pressed={dockMode === 'pin_danger'}
            className={`min-h-[40px] px-3 sm:px-4 rounded-xl border border-b-3 text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 transition-all touch-manipulation cursor-pointer ${
              dockMode === 'pin_danger'
                ? 'bg-[#FF6B57] border-[#E04D39] border-b-[#BA3624] text-white shadow-sm'
                : 'bg-[#FFEBE7] hover:bg-[#FFDFD9] border-[#FFC2B7] border-b-[#F39A8B] text-[#C83B28]'
            }`}
          >
            <span aria-hidden="true">✕</span>
            <span>{t.miragePinDangerBtn}</span>
          </button>

          {/* 🪙 X-Ray Truth Coin Expose Button */}
          <button
            type="button"
            data-testid="mirage-dock-xray"
            disabled={!canUseXRay}
            onClick={() => handleToggleDock('xray')}
            aria-pressed={dockMode === 'xray'}
            className={`min-h-[40px] px-3 sm:px-4 rounded-xl border border-b-3 text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 transition-all touch-manipulation ${
              !canUseXRay
                ? 'bg-[#F5F2EC] border-[#EAE4DC] border-b-[#DDD3C5] text-[#9CA3AF] cursor-not-allowed'
                : dockMode === 'xray'
                  ? 'bg-[#E8B931] border-[#C99614] border-b-[#A57609] text-white shadow-sm cursor-pointer'
                  : 'bg-[#FEF6DC] hover:bg-[#FDEFC4] border-[#F4D986] border-b-[#DCBA52] text-[#9A6A08] cursor-pointer'
            }`}
          >
            <MirageTruthCoinSvg className="w-4 h-4 shrink-0" />
            <span>{t.mirageXRayBtn}</span>
            <span className="tabular-nums opacity-90">({localPlayer.truthCoins})</span>
          </button>
        </div>
      </div>

      {/* Celebratory 3D Pastel Victory Card */}
      {state.phase === 'GAME_OVER' && winnerPlayer && (
        <div
          data-testid="mirage-victory-modal"
          className="fixed inset-0 z-[65] flex items-center justify-center p-4 bg-[#1F242D]/45 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-3xl bg-[#FFFDF9] border border-[#EAE4DC] border-b-[5px] border-b-[#DDD2C2] shadow-[0_24px_60px_rgba(31,36,45,0.24)] p-6 text-center space-y-4">
            <div className="mx-auto w-16 h-16 rounded-3xl bg-[#FEF6DC] border-2 border-[#F4D986] flex items-center justify-center shadow-sm">
              <MirageCrownSvg className="w-11 h-11" />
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
                .map((p) => {
                  const hex = ROOM_SEAT_HEX[p.color] ?? ROOM_SEAT_HEX.coral;
                  return (
                    <div
                      key={p.seat}
                      className="flex items-center justify-between text-xs font-bold text-[#1F242D]"
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: hex.dot }}
                        />
                        <span className="truncate">{p.name}</span>
                      </span>
                      <span className="font-extrabold text-[#B47808] tabular-nums">
                        👑 {p.crowns}/{MIRAGE_CROWNS_TO_WIN}
                      </span>
                    </div>
                  );
                })}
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
