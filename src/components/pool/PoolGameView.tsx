import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Eye,
  Mic,
  MicOff,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import {
  type ConnectionMode,
  type PeerMessage,
  type RoomPlayerSlot,
  type RoomSeatIndex,
  type ThrowableItemId,
  type VoiceConnectionStatus,
} from '../../types/duoplay';
import { AudioSettingsPopover } from '../AudioSettingsPopover';
import { AdsterraIframeBanner } from '../AdBanner';
import {
  POOL_FIXED_DT,
  POOL_MAX_FRAME_DT,
  POOL_POWER_CANCEL_THRESHOLD,
  POOL_POWER_HIGH_THRESHOLD,
  applyPoolPowerCurve,
  applyShotToBalls,
  capturePoolBallPreviousState,
  createBreakDispersionState,
  createEmptyShotTelemetry,
  hydratePoolBalls,
  settleBallOrientationAtRest,
  snapshotPoolBalls,
  stepPoolSimulation,
  type PoolBreakDispersionState,
  type PoolPhysicsEvent,
  type PoolShotTelemetry,
} from '../../game/poolPhysics';
import {
  POOL_DEFAULT_SHOT_CLOCK_SEC,
  applyPoolTimeFoul,
  computeAiPoolShot,
  computeNextChallengerRotation,
  computePlayerAccuracyPct,
  evaluatePoolShotOutcome,
  getGroupBallIds,
  getRemainingGroupBallIds,
  isPlayerShootingForEight,
} from '../../game/poolRules';
import {
  POOL_BREAK_PUNCH_DURATION_S,
  POOL_BREAK_PUNCH_MAX_PX,
  computeCueStrikeSpec,
  createContactChalkPuff,
  sampleCueStrikeState,
  stepContactChalkPuff,
  type PoolCueStrikeSpec,
} from '../../game/poolCueStrike';
import type {
  PoolAction,
  PoolBallGroup,
  PoolLaunchOptions,
  PoolShotEvent,
  PoolState,
  PoolTableSkin,
} from '../../game/poolTypes';
import {
  computePoolStereoPan,
  playBallHit,
  playCueStrike,
  playCushionHit,
  playPocketBackWallThud,
  playPocketDrop,
  playPocketJawKnock,
  playPoolFoulCue,
  playPoolWinChime,
  playShotClockTick,
  resetPoolAudioThrottles,
  unlockPoolAudio,
} from '../../utils/poolAudio';
import { useI18n } from '../../i18n/LanguageContext';
import { TitritLogo3D } from '../TitritLogo3D';
import { LocalSpeakingBars } from '../VoiceStatusBadge';
import { ThrowablePopover } from '../ThrowableArtwork';
import {
  POOL_SKIN_THEMES,
  PoolBallMini,
  PoolChibiAvatar,
  PoolFullscreenIcon,
  PoolRulesModal,
  PoolSpinControlPopup,
} from './PoolArtwork';
import { PoolCanvasTable, type PoolCanvasRenderState } from './PoolCanvasTable';
import { PoolPowerGauge } from './PoolPowerGauge';
import { usePoolFullscreen } from './usePoolFullscreen';
import type { ActiveMatchStake } from '../../game/coinsEngine';
import { LivePotBadge } from '../CasinoBettingUI';
import { PreMatchSetupOverlay } from '../PreMatchSetupOverlay';
import { loadGearPrefs } from '../../utils/gearPrefs';

interface PoolGameViewProps {
  connectionMode: ConnectionMode;
  isHost: boolean;
  localSeat: RoomSeatIndex;
  roomPlayers: RoomPlayerSlot[];
  roomPoolState: PoolState | null;
  sfxMuted: boolean;
  micMuted: boolean;
  hasLocalMic: boolean;
  localAudioLevel: number;
  voiceStatus: VoiceConnectionStatus;
  localSpeaking: boolean;
  remoteSpeakingBySeat: Record<number, boolean>;
  onToggleMic: () => void;
  onRetryVoiceCall: () => void;
  onCommitPoolState: (state: PoolState, scores?: Record<string, number>) => Promise<void>;
  onStartPool: (options?: Partial<PoolLaunchOptions>) => Promise<void>;
  onSendPeerMessage: (msg: PeerMessage) => void;
  registerPeerHandler: (handler: ((msg: PeerMessage) => void) | null) => void;
  onThrowReaction: (item: ThrowableItemId, targetSeat: RoomSeatIndex) => void;
  reactionCooldownActive: boolean;
  onRecordVictory: () => void;
  onReturnToRoomMenu: () => void;
  activeStake?: ActiveMatchStake | null;
}

function useIsPortraitViewport(): boolean {
  const [isPortrait, setIsPortrait] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerHeight > window.innerWidth;
  });

  useEffect(() => {
    const update = () => {
      setIsPortrait(window.innerHeight > window.innerWidth);
    };
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  return isPortrait;
}

function normalizeAngleDelta(delta: number): number {
  let d = delta;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Razor-thin SVG circular 30-second Shot Clock progress ring wrapped concentrically around active player's avatar */
function ShotClockAvatarRing({
  active,
  enabled,
  remainingSec,
  durationSec,
}: {
  active: boolean;
  enabled: boolean;
  remainingSec: number;
  durationSec: number;
  size?: number;
}) {
  if (!active || !enabled) return null;
  const ratio = Math.max(0, Math.min(1, remainingSec / Math.max(1, durationSec)));
  const r = 18;
  const circ = 2 * Math.PI * r;
  const strokeColor =
    remainingSec <= 5 ? '#FF6B57' : remainingSec <= 10 ? '#E8B931' : '#68B684';

  return (
    <svg
      data-testid="pool-shot-clock-ring"
      viewBox="0 0 40 40"
      className="pointer-events-none absolute -inset-[4px] w-[calc(100%+8px)] h-[calc(100%+8px)] -rotate-90"
      aria-hidden="true"
    >
      <circle
        cx="20"
        cy="20"
        r={r}
        fill="none"
        stroke="rgba(31, 36, 45, 0.12)"
        strokeWidth="2.4"
      />
      <circle
        cx="20"
        cy="20"
        r={r}
        fill="none"
        stroke={strokeColor}
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeDasharray={circ}
        strokeDashoffset={circ * (1 - ratio)}
        style={{ transition: 'stroke-dashoffset 100ms linear, stroke 200ms ease' }}
      />
    </svg>
  );
}

/**
 * Full-viewport boutique 3D luxury 8-Ball Pool arena for TitritGames.
 * - Zero scrolling (`h-[100dvh] overflow-hidden`), zero room code, zero footer.
 * - 60fps physics & canvas decoupled via refs (zero per-frame React state updates).
 * - Deterministic shot sync + smooth Solo AI + Portrait Mobile 90deg table rotation.
 */
export function PoolGameView({
  connectionMode,
  isHost,
  localSeat,
  roomPlayers,
  roomPoolState,
  sfxMuted,
  micMuted,
  hasLocalMic,
  localAudioLevel,
  voiceStatus,
  localSpeaking,
  remoteSpeakingBySeat,
  onToggleMic,
  onRetryVoiceCall,
  onCommitPoolState,
  onStartPool,
  onSendPeerMessage,
  registerPeerHandler,
  onThrowReaction,
  reactionCooldownActive,
  onRecordVictory,
  onReturnToRoomMenu,
  activeStake = null,
}: PoolGameViewProps) {
  const { t } = useI18n();
  const isPortrait = useIsPortraitViewport();
  const { isPoolFullscreen, togglePoolFullscreen } = usePoolFullscreen();
  const isSolo = connectionMode === 'solo';
  const canAuthoritate = isSolo || isHost;

  const [rulesOpen, setRulesOpen] = useState(false);
  const [spinOpen, setSpinOpen] = useState(false);
  const [selectedCueSkin, setSelectedCueSkin] = useState<PoolTableSkin>(
    () => roomPoolState?.tableSkin ?? loadGearPrefs().poolCueSkin,
  );
  const [confirmedMatchId, setConfirmedMatchId] = useState<string>('');
  const [spinX, setSpinX] = useState(0);
  const [spinY, setSpinY] = useState(0);
  const [powerDisplay, setPowerDisplay] = useState(0);
  const [isChargingPower, setIsChargingPower] = useState(false);
  const [microToast, setMicroToast] = useState<{
    id: number;
    text: string;
    tone: 'gold' | 'coral' | 'sage';
  } | null>(null);
  const [throwTarget, setThrowTarget] = useState<{
    seat: RoomSeatIndex;
    name: string;
    rect: DOMRect;
  } | null>(null);

  const [livePocketedIds, setLivePocketedIds] = useState<number[]>([]);
  const [recentPocketBallId, setRecentPocketBallId] = useState<number | null>(null);
  const [skillBadgeBanner, setSkillBadgeBanner] = useState<{
    id: number;
    text: string;
  } | null>(null);
  const [clockRemainingSec, setClockRemainingSec] = useState<number>(POOL_DEFAULT_SHOT_CLOCK_SEC);
  const recentPocketTimerRef = useRef<number | null>(null);
  const badgeTimerRef = useRef<number | null>(null);
  const lastBadgeSeqRef = useRef<number>(0);
  const lastClockTickSecRef = useRef<number>(POOL_DEFAULT_SHOT_CLOCK_SEC);
  const timeoutSentTurnRef = useRef<string>('');
  const physicsAccumulatorRef = useRef<number>(0);
  const frameEventsScratchRef = useRef<PoolPhysicsEvent[]>([]);
  const powerHapticZoneRef = useRef<'cancel' | 'normal' | 'high'>('cancel');

  const poolStateRef = useRef<PoolState | null>(roomPoolState);
  poolStateRef.current = roomPoolState;

  const sfxMutedRef = useRef(sfxMuted);
  sfxMutedRef.current = sfxMuted;

  const spinRef = useRef({ x: 0, y: 0 });
  spinRef.current = { x: spinX, y: spinY };

  const isSimulatingRef = useRef(false);
  const activeShotRef = useRef<PoolShotEvent | null>(null);
  const shotTelemetryRef = useRef<PoolShotTelemetry>(createEmptyShotTelemetry());
  const handledShotIdRef = useRef<number>(-1);
  const lastMatchIdRef = useRef<string>('');
  const lastVersionRef = useRef<number>(0);
  const lastEventSeqRef = useRef<number>(0);
  const recordedVictoryMatchIdRef = useRef<string>('');
  const lastAimBroadcastAtRef = useRef<number>(0);
  const strikeAnimRef = useRef<{
    active: boolean;
    elapsed: number;
    spec: PoolCueStrikeSpec;
    impactApplied: boolean;
    pendingShot: PoolShotEvent | null;
  }>({
    active: false,
    elapsed: 0,
    spec: computeCueStrikeSpec(0.5, 0, 0),
    impactApplied: true,
    pendingShot: null,
  });
  const toastTimerRef = useRef<number | null>(null);
  const breakDispersionRef = useRef<PoolBreakDispersionState>(createBreakDispersionState(false, 0));

  // Shared 60/120fps Canvas render state ref (with sub-frame renderAlpha)
  const renderStateRef = useRef<PoolCanvasRenderState>({
    balls: roomPoolState ? hydratePoolBalls(roomPoolState.balls) : [],
    renderAlpha: 1,
    aimAngle: roomPoolState?.aim?.angle ?? 0,
    power: 0,
    cueVisualPower: 0,
    cueEnglishOffsetY: 0,
    cueStrikeOffset: 0,
    cueOpacity: 1,
    showCue: true,
    ballInHand: Boolean(roomPoolState?.ballInHand),
    ballInHandBehindHeadString: Boolean(roomPoolState?.ballInHandBehindHeadString),
    needsCallPocket: false,
    calledPocketId: roomPoolState?.calledPocketId ?? null,
    canInteract: false,
    guideEnabled: roomPoolState?.guideEnabled ?? true,
    tableSkin: roomPoolState?.tableSkin ?? 'classic',
    isPortrait,
    isFullscreen: false,
    contactChalkPuff: [],
    cameraPunch: {
      active: false,
      elapsed: 0,
      duration: POOL_BREAK_PUNCH_DURATION_S,
      dirX: 1,
      dirY: 0,
      amplitude: 0,
    },
    cueAnchorX: null,
    cueAnchorY: null,
  });

  const showToast = useCallback((text: string, tone: 'gold' | 'coral' | 'sage' = 'gold') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setMicroToast({ id, text, tone });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setMicroToast((prev) => (prev && prev.id === id ? null : prev));
    }, 2100);
  }, []);

  const showSkillBadge = useCallback((text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setSkillBadgeBanner({ id, text });
    if (badgeTimerRef.current !== null) {
      window.clearTimeout(badgeTimerRef.current);
    }
    badgeTimerRef.current = window.setTimeout(() => {
      setSkillBadgeBanner((prev) => (prev && prev.id === id ? null : prev));
    }, 1800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (recentPocketTimerRef.current !== null) {
        window.clearTimeout(recentPocketTimerRef.current);
      }
      if (badgeTimerRef.current !== null) {
        window.clearTimeout(badgeTimerRef.current);
      }
    };
  }, []);

  // Derive active seat metadata
  const seat0 = roomPoolState?.playerSeats[0] ?? 0;
  const seat1 = roomPoolState?.playerSeats[1] ?? 1;
  const name0 = roomPoolState?.playerNames[0] ?? 'Player 1';
  const name1 = roomPoolState?.playerNames[1] ?? 'Player 2';
  const isAiTurn = Boolean(
    roomPoolState &&
      ((roomPoolState.turnSeat === seat0 && roomPoolState.playerIsAi[0]) ||
        (roomPoolState.turnSeat === seat1 && roomPoolState.playerIsAi[1])),
  );
  const isLocalPlayerSeated =
    roomPoolState !== null &&
    (roomPoolState.playerSeats[0] === localSeat || roomPoolState.playerSeats[1] === localSeat);
  const isSpectator = roomPoolState !== null && !isLocalPlayerSeated;
  const isMyTurn =
    roomPoolState !== null &&
    roomPoolState.phase !== 'GAME_OVER' &&
    roomPoolState.phase !== 'SHOOTING' &&
    !isSimulatingRef.current &&
    !isAiTurn &&
    roomPoolState.turnSeat === localSeat;

  const activeShooterNeedsCallPocket = Boolean(
    roomPoolState &&
      roomPoolState.callPocketEnabled &&
      !roomPoolState.isBreakShot &&
      roomPoolState.phase !== 'GAME_OVER' &&
      isPlayerShootingForEight(roomPoolState, roomPoolState.turnSeat),
  );
  const localMustCallPocket = activeShooterNeedsCallPocket && isMyTurn;

  const showPreMatchSetup = Boolean(
    roomPoolState &&
      roomPoolState.isBreakShot &&
      roomPoolState.shotCount === 0 &&
      roomPoolState.phase !== 'SHOOTING' &&
      roomPoolState.phase !== 'GAME_OVER' &&
      confirmedMatchId !== roomPoolState.matchId,
  );

  // Keep non-physics visual flags synced to `renderStateRef`
  useEffect(() => {
    const rs = renderStateRef.current;
    rs.isPortrait = isPortrait;
    rs.isFullscreen = isPoolFullscreen;
    if (!roomPoolState) return;
    const canPreBreakPlace = roomPoolState.isBreakShot && roomPoolState.shotCount === 0;
    rs.guideEnabled = roomPoolState.guideEnabled;
    rs.tableSkin = showPreMatchSetup ? selectedCueSkin : roomPoolState.tableSkin;
    rs.ballInHand = (roomPoolState.ballInHand || canPreBreakPlace) && !isSimulatingRef.current;
    rs.ballInHandBehindHeadString =
      roomPoolState.ballInHandBehindHeadString || canPreBreakPlace;
    rs.needsCallPocket = activeShooterNeedsCallPocket && !isSimulatingRef.current;
    if (roomPoolState.calledPocketId !== undefined) {
      rs.calledPocketId = roomPoolState.calledPocketId;
    }
    rs.canInteract = isMyTurn && !showPreMatchSetup;
    rs.showCue =
      roomPoolState.phase !== 'GAME_OVER' &&
      (!isSimulatingRef.current || strikeAnimRef.current.active);
    if (!isSimulatingRef.current && !strikeAnimRef.current.active) {
      rs.cueOpacity = 1;
      rs.cueStrikeOffset = 0;
      rs.cueAnchorX = null;
      rs.cueAnchorY = null;
    }
  }, [
    isPortrait,
    isPoolFullscreen,
    roomPoolState,
    isMyTurn,
    activeShooterNeedsCallPocket,
    showPreMatchSetup,
    selectedCueSkin,
  ]);

  // Execute a deterministic shot locally (called by Shooter, Host, Guest, Spectator, or Solo AI)
  const triggerLocalShot = useCallback((shot: PoolShotEvent) => {
    const currentState = poolStateRef.current;
    if (!currentState) return;
    if (handledShotIdRef.current === shot.shotId) return;
    handledShotIdRef.current = shot.shotId;

    const rs = renderStateRef.current;
    // Sync balls from authoritative pre-shot snapshot while preserving each ball's 3D orientation
    const balls = hydratePoolBalls(currentState.balls, rs.balls);
    const cue = balls.find((b) => b.id === 0);
    if (cue) {
      cue.x = shot.cueX;
      cue.y = shot.cueY;
      cue.pocketed = false;
      cue.pocketing = false;
    }

    rs.balls = balls;
    rs.aimAngle = shot.angle;
    rs.power = 0;
    rs.cueVisualPower = 0;
    rs.ballInHand = false;
    rs.canInteract = false;

    // Pro physical cue stroke: quadratic snap (55-75ms) -> exact tip contact -> spin-aware follow-through (10-26px) -> 250ms fade-out
    const spec = computeCueStrikeSpec(shot.power, shot.spinX, shot.spinY);
    strikeAnimRef.current = {
      active: true,
      elapsed: 0,
      spec,
      impactApplied: false,
      pendingShot: shot,
    };
    rs.cueStrikeOffset = spec.startPull;
    rs.cueEnglishOffsetY = spec.englishOffsetY;
    rs.cueOpacity = 1;
    rs.showCue = true;
    rs.cueAnchorX = shot.cueX;
    rs.cueAnchorY = shot.cueY;

    const isBreak = shot.isBreakShot ?? Boolean(currentState.isBreakShot);
    const resolvedBreakSeed =
      shot.breakSeed ?? (((shot.timestamp ^ (shot.shotId * 2654435761)) >>> 0) || 1);
    breakDispersionRef.current = createBreakDispersionState(isBreak, resolvedBreakSeed);

    activeShotRef.current = shot;
    shotTelemetryRef.current = createEmptyShotTelemetry();
    isSimulatingRef.current = true;
    resetPoolAudioThrottles();
    setPowerDisplay(0);
    setIsChargingPower(false);
    setSpinOpen(false);
    setSpinX(0);
    setSpinY(0);
  }, []);

  // Reconcile incoming authoritative `roomPoolState` snapshots (match start, turn change, remote shot)
  useEffect(() => {
    if (!roomPoolState) return;

    // Reset match tracking cleanly on rematch / new match
    if (roomPoolState.matchId !== lastMatchIdRef.current) {
      lastMatchIdRef.current = roomPoolState.matchId;
      lastVersionRef.current = 0;
      handledShotIdRef.current = -1;
      isSimulatingRef.current = false;
      activeShotRef.current = null;
      lastEventSeqRef.current = 0;
      lastBadgeSeqRef.current = 0;
      physicsAccumulatorRef.current = 0;
      renderStateRef.current.balls = hydratePoolBalls(roomPoolState.balls);
      renderStateRef.current.renderAlpha = 1;
      renderStateRef.current.calledPocketId = roomPoolState.calledPocketId ?? null;
      renderStateRef.current.aimAngle = roomPoolState.aim?.angle ?? 0;
      renderStateRef.current.power = 0;
      renderStateRef.current.cueVisualPower = 0;
      renderStateRef.current.cueEnglishOffsetY = 0;
      renderStateRef.current.cueStrikeOffset = 0;
      renderStateRef.current.cueOpacity = 1;
      renderStateRef.current.contactChalkPuff = [];
      renderStateRef.current.cameraPunch.active = false;
      renderStateRef.current.cueAnchorX = null;
      renderStateRef.current.cueAnchorY = null;
      strikeAnimRef.current.active = false;
      strikeAnimRef.current.impactApplied = true;
      strikeAnimRef.current.pendingShot = null;
      resetPoolAudioThrottles();
      setLivePocketedIds(roomPoolState.pocketedOrder);
      setRecentPocketBallId(null);
      setSkillBadgeBanner(null);
      setSpinX(0);
      setSpinY(0);
      setPowerDisplay(0);
    }

    // If a new shot event arrived from Host/Remote, start deterministic local simulation!
    if (
      roomPoolState.phase === 'SHOOTING' &&
      roomPoolState.lastShot &&
      roomPoolState.lastShot.shotId !== handledShotIdRef.current
    ) {
      triggerLocalShot(roomPoolState.lastShot);
    } else if (
      roomPoolState.phase !== 'SHOOTING' &&
      roomPoolState.stateVersion > lastVersionRef.current
    ) {
      isSimulatingRef.current = false;
      activeShotRef.current = null;
      physicsAccumulatorRef.current = 0;
      strikeAnimRef.current.active = false;
      strikeAnimRef.current.impactApplied = true;
      strikeAnimRef.current.pendingShot = null;
      renderStateRef.current.balls = hydratePoolBalls(
        roomPoolState.balls,
        renderStateRef.current.balls,
      );
      renderStateRef.current.renderAlpha = 1;
      renderStateRef.current.calledPocketId = roomPoolState.calledPocketId ?? null;
      if (roomPoolState.aim && roomPoolState.turnSeat !== localSeat) {
        renderStateRef.current.aimAngle = roomPoolState.aim.angle;
        renderStateRef.current.power = roomPoolState.aim.power;
      }
      renderStateRef.current.ballInHand = roomPoolState.ballInHand;
      renderStateRef.current.canInteract =
        roomPoolState.phase !== 'GAME_OVER' &&
        roomPoolState.turnSeat === localSeat &&
        !isAiTurn;
      renderStateRef.current.cueStrikeOffset = 0;
      renderStateRef.current.cueOpacity = 1;
      renderStateRef.current.cueAnchorX = null;
      renderStateRef.current.cueAnchorY = null;
      renderStateRef.current.showCue = roomPoolState.phase !== 'GAME_OVER';
      setLivePocketedIds(roomPoolState.pocketedOrder);
    }

    lastVersionRef.current = roomPoolState.stateVersion;

    // Show whisper-thin micro-toast for notable match events
    const evt = roomPoolState.lastEvent;
    if (evt && evt.seq > lastEventSeqRef.current) {
      lastEventSeqRef.current = evt.seq;
      const actorName =
        evt.actorSeat === seat0 ? name0 : evt.actorSeat === seat1 ? name1 : name0;

      if (evt.kind === 'match_start') {
        showToast(t.poolBreakShot, 'gold');
      } else if (evt.kind === 'assigned' && evt.group) {
        const gLabel = evt.group === 'solids' ? t.poolSolids : t.poolStripes;
        showToast(`${actorName} · ${gLabel}`, 'sage');
      } else if (evt.kind === 'scratch') {
        showToast(`${t.poolScratch} · ${t.poolBallInHand}`, 'coral');
        playPoolFoulCue(sfxMutedRef.current);
      } else if (evt.kind === 'foul') {
        const foulLabel = evt.foulReason === 'timeout' ? t.poolTimeFoul : t.poolFoul;
        showToast(`${foulLabel} · ${t.poolBallInHand}`, 'coral');
        playPoolFoulCue(sfxMutedRef.current);
      } else if (evt.kind === 'eight_win') {
        playPoolWinChime(sfxMutedRef.current);
      } else if (evt.kind === 'eight_loss') {
        if (roomPoolState.winnerSeat === localSeat) {
          playPoolWinChime(sfxMutedRef.current);
        } else {
          playPoolFoulCue(sfxMutedRef.current);
        }
      } else if (evt.kind === 'turn') {
        if (roomPoolState.turnSeat === localSeat && !isAiTurn) {
          showToast(t.poolYourTurn, 'gold');
        } else {
          showToast(`${t.poolWaitingTurn} ${actorName}`, 'gold');
        }
      }
    }

    // Show understated Cream & Gold Skill Badge micro-pill (1.8s)
    const badge = roomPoolState.lastBadge;
    if (badge && badge.seq > lastBadgeSeqRef.current) {
      lastBadgeSeqRef.current = badge.seq;
      if (badge.kind === 'streak') {
        showSkillBadge(`${t.poolBadgeStreak} ×${badge.count ?? 3}`);
      } else if (badge.kind === 'bank') {
        showSkillBadge(t.poolBadgeBank);
      } else if (badge.kind === 'combo') {
        showSkillBadge(t.poolBadgeCombo);
      } else if (badge.kind === 'run_out') {
        showSkillBadge(t.poolBadgeRunOut);
      }
    }

    // Record local victory once per match
    if (
      roomPoolState.phase === 'GAME_OVER' &&
      roomPoolState.winnerSeat === localSeat &&
      recordedVictoryMatchIdRef.current !== roomPoolState.matchId
    ) {
      recordedVictoryMatchIdRef.current = roomPoolState.matchId;
      onRecordVictory();
    }
  }, [
    roomPoolState,
    localSeat,
    isAiTurn,
    seat0,
    seat1,
    name0,
    name1,
    t,
    triggerLocalShot,
    showToast,
    showSkillBadge,
    onRecordVictory,
  ]);

  // Listen for lightweight `POOL_ACTION` peer messages (throttled aim, cue placement, guest shot)
  useEffect(() => {
    const handler = (msg: PeerMessage) => {
      if (msg.type !== 'POOL_ACTION') return;
      const state = poolStateRef.current;
      if (!state) return;
      const action = msg.action as PoolAction;

      if (action.type === 'AIM_UPDATE') {
        // Remote aim preview (never overwrites local active shooter)
        if (action.aim.seat !== localSeat && !isSimulatingRef.current) {
          renderStateRef.current.aimAngle = action.aim.angle;
          renderStateRef.current.power = action.aim.power;
          if (typeof action.aim.cueX === 'number' && typeof action.aim.cueY === 'number') {
            const cue = renderStateRef.current.balls.find((b) => b.id === 0);
            if (cue && !cue.pocketed) {
              cue.x = action.aim.cueX;
              cue.y = action.aim.cueY;
              cue.prevX = action.aim.cueX;
              cue.prevY = action.aim.cueY;
            }
          }
        }
      } else if (action.type === 'CUE_PLACE') {
        const cue = renderStateRef.current.balls.find((b) => b.id === 0);
        if (cue && !cue.pocketed) {
          cue.x = action.x;
          cue.y = action.y;
          cue.prevX = action.x;
          cue.prevY = action.y;
        }
        if (
          canAuthoritate &&
          (state.ballInHand || (state.isBreakShot && state.shotCount === 0))
        ) {
          const updatedBalls = state.balls.map((b) =>
            b.id === 0 ? { ...b, x: action.x, y: action.y, pocketed: false } : b,
          );
          void onCommitPoolState({
            ...state,
            stateVersion: state.stateVersion + 1,
            balls: updatedBalls,
            aim: state.aim
              ? { ...state.aim, cueX: action.x, cueY: action.y, updatedAt: Date.now() }
              : {
                  seat: state.turnSeat,
                  angle: renderStateRef.current.aimAngle,
                  power: 0,
                  cueX: action.x,
                  cueY: action.y,
                  updatedAt: Date.now(),
                },
            updatedAt: Date.now(),
          });
        }
      } else if (action.type === 'CALL_POCKET') {
        renderStateRef.current.calledPocketId = action.pocketIndex;
        if (canAuthoritate) {
          void onCommitPoolState({
            ...state,
            stateVersion: state.stateVersion + 1,
            calledPocketId: action.pocketIndex,
            updatedAt: Date.now(),
          });
        }
      } else if (action.type === 'TIME_FOUL') {
        if (canAuthoritate && state.turnSeat === action.actorSeat && !isSimulatingRef.current) {
          const nextState = applyPoolTimeFoul(state, Date.now());
          void onCommitPoolState(nextState);
        }
      } else if (action.type === 'FIRE_SHOT') {
        if (state.phase === 'GAME_OVER' || isSimulatingRef.current) return;
        if (canAuthoritate) {
          const shootingState: PoolState = {
            ...state,
            stateVersion: state.stateVersion + 1,
            phase: 'SHOOTING',
            ballInHand: false,
            calledPocketId: action.shot.calledPocketId ?? state.calledPocketId ?? null,
            lastShot: action.shot,
            updatedAt: Date.now(),
          };
          void onCommitPoolState(shootingState);
        }
        triggerLocalShot(action.shot);
      } else if (action.type === 'NEXT_CHALLENGER' && canAuthoritate) {
        const rotation = computeNextChallengerRotation(
          state,
          roomPlayers.map((p) => p.seat),
        );
        void onStartPool({
          guideEnabled: state.guideEnabled,
          tableSkin: state.tableSkin,
          shotClockEnabled: state.shotClockEnabled,
          callPocketEnabled: state.callPocketEnabled,
          playerSeats: rotation.playerSeats,
          queue: rotation.queue,
        });
      } else if (action.type === 'REMATCH' && canAuthoritate) {
        void onStartPool({
          guideEnabled: state.guideEnabled,
          tableSkin: state.tableSkin,
          shotClockEnabled: state.shotClockEnabled,
          callPocketEnabled: state.callPocketEnabled,
          queue: state.queue,
          ...action.options,
        });
      }
    };

    registerPeerHandler(handler);
    return () => registerPeerHandler(null);
  }, [
    localSeat,
    canAuthoritate,
    roomPlayers,
    onCommitPoolState,
    onStartPool,
    registerPeerHandler,
    triggerLocalShot,
  ]);

  // 30-Second Shot Clock ticker (automatically pauses while balls move/drop or during GAME_OVER)
  useEffect(() => {
    if (showPreMatchSetup || !roomPoolState || !roomPoolState.shotClockEnabled) {
      setClockRemainingSec(POOL_DEFAULT_SHOT_CLOCK_SEC);
      return;
    }
    const durationSec = roomPoolState.shotClockDurationSec ?? POOL_DEFAULT_SHOT_CLOCK_SEC;
    if (roomPoolState.phase === 'SHOOTING' || roomPoolState.phase === 'GAME_OVER') {
      return;
    }
    const turnKey = `${roomPoolState.matchId}:${roomPoolState.stateVersion}:${roomPoolState.turnSeat}`;
    const turnStartMs = roomPoolState.turnStartedAt ?? roomPoolState.updatedAt ?? Date.now();
    lastClockTickSecRef.current = durationSec;

    const updateClock = () => {
      if (isSimulatingRef.current) return;
      const elapsedSec = (Date.now() - turnStartMs) / 1000;
      const rem = Math.max(0, durationSec - elapsedSec);
      setClockRemainingSec(rem);

      const ceilSec = Math.ceil(rem);
      if (ceilSec <= 5 && ceilSec >= 1 && ceilSec < lastClockTickSecRef.current) {
        lastClockTickSecRef.current = ceilSec;
        playShotClockTick(ceilSec, sfxMutedRef.current);
      }

      if (rem <= 0 && timeoutSentTurnRef.current !== turnKey) {
        timeoutSentTurnRef.current = turnKey;
        const latest = poolStateRef.current;
        if (!latest || latest.phase === 'SHOOTING' || latest.phase === 'GAME_OVER') return;
        if (canAuthoritate) {
          const nextState = applyPoolTimeFoul(latest, Date.now());
          void onCommitPoolState(nextState);
        } else if (latest.turnSeat === localSeat) {
          onSendPeerMessage({
            type: 'POOL_ACTION',
            action: { type: 'TIME_FOUL', actorSeat: latest.turnSeat },
          });
        }
      }
    };

    updateClock();
    const intervalId = window.setInterval(updateClock, 100);
    return () => window.clearInterval(intervalId);
  }, [showPreMatchSetup, roomPoolState, canAuthoritate, localSeat, onCommitPoolState, onSendPeerMessage]);

  // Dedicated Fixed-Timestep 120Hz Physics Loop + Sub-Frame Interpolation (zero-GC hot path)
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(POOL_MAX_FRAME_DT, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const rs = renderStateRef.current;

      // Smooth tension pullback easing & live English tip offset during aiming
      if (!strikeAnimRef.current.active && !isSimulatingRef.current) {
        const easeFactor = Math.min(1, dt * 24);
        rs.cueVisualPower += (rs.power - rs.cueVisualPower) * easeFactor;
        if (Math.abs(rs.power - rs.cueVisualPower) < 0.001) {
          rs.cueVisualPower = rs.power;
        }
        const targetEngY = spinRef.current.x * 4.4;
        rs.cueEnglishOffsetY += (targetEngY - rs.cueEnglishOffsetY) * Math.min(1, dt * 20);
      }

      // Advance subtle damped break camera punch (<= 1.5px, 140ms)
      if (rs.cameraPunch.active) {
        rs.cameraPunch.elapsed += dt;
        if (rs.cameraPunch.elapsed >= rs.cameraPunch.duration) {
          rs.cameraPunch.active = false;
        }
      }

      // Advance exact-contact 5-8 chalk-dust puff particles (260ms, both modes)
      if (rs.contactChalkPuff.length > 0) {
        stepContactChalkPuff(rs.contactChalkPuff, dt);
      }

      // Pro physical cue stroke: quadratic snap (55-75ms) -> exact tip contact -> follow-through -> 250ms fade-out
      const sa = strikeAnimRef.current;
      if (sa.active) {
        sa.elapsed += dt;
        const sample = sampleCueStrikeState(sa.spec, sa.elapsed);
        rs.cueStrikeOffset = sample.strikeOffset;
        rs.cueOpacity = sample.opacity;

        // Exact millisecond of leather cue-tip to cue-ball contact!
        if (sample.hasImpacted && !sa.impactApplied && sa.pendingShot) {
          sa.impactApplied = true;
          physicsAccumulatorRef.current = 0;
          const shot = sa.pendingShot;
          applyShotToBalls(rs.balls, shot);
          capturePoolBallPreviousState(rs.balls);

          const pan = computePoolStereoPan(shot.cueX, shot.cueY, rs.isPortrait);
          playCueStrike(
            shot.power,
            Math.hypot(shot.spinX, shot.spinY),
            pan,
            sfxMutedRef.current,
          );

          if (shot.power > 0.7) {
            rs.contactChalkPuff.push(
              ...createContactChalkPuff({
                cueX: shot.cueX,
                cueY: shot.cueY,
                angle: shot.angle,
                power: shot.power,
                spinX: shot.spinX,
              }),
            );
          }

          if (sa.spec.triggersCameraPunch) {
            rs.cameraPunch = {
              active: true,
              elapsed: 0,
              duration: POOL_BREAK_PUNCH_DURATION_S,
              dirX: Math.cos(shot.angle),
              dirY: Math.sin(shot.angle),
              amplitude: Math.min(POOL_BREAK_PUNCH_MAX_PX, 1.05 + (shot.power - 0.8) * 2.25),
            };
          }
        }

        if (sample.finished) {
          sa.active = false;
          sa.pendingShot = null;
          rs.cueStrikeOffset = 0;
          rs.cueOpacity = 0;
          rs.cueAnchorX = null;
          rs.cueAnchorY = null;
          if (isSimulatingRef.current) {
            rs.showCue = false;
          }
        }
      }

      if (isSimulatingRef.current && strikeAnimRef.current.impactApplied) {
        // Fixed-timestep 120Hz physics accumulator (identical deterministic trajectories across 60/90/120Hz)
        physicsAccumulatorRef.current += dt;
        const frameEvents = frameEventsScratchRef.current;
        frameEvents.length = 0;

        let steps = 0;
        let isMoving = true;
        while (physicsAccumulatorRef.current >= POOL_FIXED_DT && steps < 6) {
          capturePoolBallPreviousState(rs.balls);
          isMoving = stepPoolSimulation(
            rs.balls,
            POOL_FIXED_DT,
            shotTelemetryRef.current,
            frameEvents,
            undefined,
            breakDispersionRef.current,
          );
          physicsAccumulatorRef.current -= POOL_FIXED_DT;
          steps += 1;
          if (!isMoving) {
            physicsAccumulatorRef.current = 0;
            break;
          }
        }

        // Prevent accumulator runaway on throttled background tabs
        if (physicsAccumulatorRef.current > POOL_FIXED_DT * 4) {
          physicsAccumulatorRef.current = 0;
        }

        rs.renderAlpha = isMoving
          ? Math.max(0, Math.min(1, physicsAccumulatorRef.current / POOL_FIXED_DT))
          : 1;

        for (let i = 0; i < frameEvents.length; i += 1) {
          const ev = frameEvents[i];
          if (ev.type === 'ball') {
            const pan = computePoolStereoPan(ev.x, ev.y, rs.isPortrait);
            playBallHit(ev.speed, pan, sfxMutedRef.current, ev.ballA, ev.ballB, now);
          } else if (ev.type === 'cushion') {
            const pan = computePoolStereoPan(ev.x, ev.y, rs.isPortrait);
            playCushionHit(ev.speed, pan, sfxMutedRef.current, ev.ballId, now);
          } else if (ev.type === 'jaw') {
            const pan = computePoolStereoPan(ev.x, ev.y, rs.isPortrait);
            playPocketJawKnock(ev.speed, pan, sfxMutedRef.current, ev.ballId, now);
          } else if (ev.type === 'pocket') {
            const pan = computePoolStereoPan(ev.x, ev.y, rs.isPortrait);
            playPocketDrop(ev.speed, pan, sfxMutedRef.current, ev.grazedJaw);
          } else if (ev.type === 'pocket_backwall') {
            const pan = computePoolStereoPan(ev.x, ev.y, rs.isPortrait);
            playPocketBackWallThud(ev.speed, pan, sfxMutedRef.current, ev.ballId, now);
          } else if (ev.type === 'pocket_complete') {
            if (ev.ballId !== 0) {
              setLivePocketedIds((prev) =>
                prev.includes(ev.ballId) ? prev : [...prev, ev.ballId],
              );
              setRecentPocketBallId(ev.ballId);
              if (recentPocketTimerRef.current !== null) {
                window.clearTimeout(recentPocketTimerRef.current);
              }
              recentPocketTimerRef.current = window.setTimeout(() => {
                setRecentPocketBallId(null);
              }, 950);
            }
          }
        }

        if (!isMoving) {
          isSimulatingRef.current = false;
          physicsAccumulatorRef.current = 0;
          rs.renderAlpha = 1;
          strikeAnimRef.current.active = false;
          strikeAnimRef.current.pendingShot = null;
          const prevState = poolStateRef.current;
          if (prevState && canAuthoritate) {
            const restingSnapshots = snapshotPoolBalls(rs.balls);
            const nextState = evaluatePoolShotOutcome(
              prevState,
              shotTelemetryRef.current,
              restingSnapshots,
              Date.now(),
            );
            rs.balls = hydratePoolBalls(nextState.balls, rs.balls);
            rs.ballInHand = nextState.ballInHand;
            rs.calledPocketId = nextState.calledPocketId ?? null;
            rs.cueStrikeOffset = 0;
            rs.cueOpacity = 1;
            rs.cueAnchorX = null;
            rs.cueAnchorY = null;
            rs.showCue = nextState.phase !== 'GAME_OVER';
            setLivePocketedIds(nextState.pocketedOrder);
            void onCommitPoolState(nextState);
          }
        }
      } else if (!isSimulatingRef.current) {
        rs.renderAlpha = 1;
        physicsAccumulatorRef.current = 0;
        for (let i = 0; i < rs.balls.length; i += 1) {
          settleBallOrientationAtRest(rs.balls[i], dt);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [canAuthoritate, onCommitPoolState]);

  // Smooth Solo AI Bot Turn: ~1.0s smooth cue rotation + ~0.38s power pullback + shot release
  useEffect(() => {
    if (showPreMatchSetup) return;
    if (!isSolo || !roomPoolState) return;
    if (!isAiTurn) return;
    if (roomPoolState.phase === 'GAME_OVER' || roomPoolState.phase === 'SHOOTING') return;
    if (isSimulatingRef.current) return;

    const plannedShot = computeAiPoolShot(roomPoolState, Date.now());
    let cancelled = false;
    let rafId = 0;

    // If AI has Ball-in-Hand, smoothly position cue ball first
    if (roomPoolState.ballInHand) {
      const cue = renderStateRef.current.balls.find((b) => b.id === 0);
      if (cue) {
        cue.x = plannedShot.cueX;
        cue.y = plannedShot.cueY;
        cue.pocketed = false;
      }
    }

    // If AI is shooting for the 8-Ball with Call Pocket enabled, highlight its chosen pocket cleanly!
    if (
      roomPoolState.callPocketEnabled &&
      plannedShot.calledPocketId !== null &&
      plannedShot.calledPocketId !== undefined
    ) {
      renderStateRef.current.calledPocketId = plannedShot.calledPocketId;
    }

    const startAngle = renderStateRef.current.aimAngle;
    const angleDelta = normalizeAngleDelta(plannedShot.angle - startAngle);
    const startTime = performance.now();
    const aimDurationMs = 950;
    const pullDurationMs = 380;

    renderStateRef.current.showCue = true;

    const animateAi = (now: number) => {
      if (cancelled) return;
      const elapsed = now - startTime;

      if (elapsed < aimDurationMs) {
        const p = elapsed / aimDurationMs;
        const ease = 1 - Math.pow(1 - p, 3);
        renderStateRef.current.aimAngle = startAngle + angleDelta * ease;
        renderStateRef.current.power = 0;
        rafId = requestAnimationFrame(animateAi);
        return;
      }

      if (elapsed < aimDurationMs + pullDurationMs) {
        const p = (elapsed - aimDurationMs) / pullDurationMs;
        const ease = p * p * (3 - 2 * p);
        renderStateRef.current.aimAngle = plannedShot.angle;
        renderStateRef.current.power = plannedShot.power * ease;
        setPowerDisplay(plannedShot.power * ease);
        rafId = requestAnimationFrame(animateAi);
        return;
      }

      // Fire the AI shot cleanly
      renderStateRef.current.aimAngle = plannedShot.angle;
      const shootingState: PoolState = {
        ...roomPoolState,
        stateVersion: roomPoolState.stateVersion + 1,
        phase: 'SHOOTING',
        ballInHand: false,
        calledPocketId: plannedShot.calledPocketId ?? roomPoolState.calledPocketId ?? null,
        lastShot: plannedShot,
        updatedAt: Date.now(),
      };
      void onCommitPoolState(shootingState);
      triggerLocalShot(plannedShot);
    };

    const startDelay = window.setTimeout(() => {
      if (!cancelled) {
        rafId = requestAnimationFrame(animateAi);
      }
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(startDelay);
      cancelAnimationFrame(rafId);
    };
  }, [showPreMatchSetup, isSolo, roomPoolState, isAiTurn, onCommitPoolState, triggerLocalShot]);

  // Throttled aim broadcast (~150ms) so opponent & spectators see cue rotation smoothly
  const broadcastAimThrottled = useCallback(
    (angle: number, power: number, cueX?: number, cueY?: number) => {
      if (isSolo) return;
      const now = performance.now();
      if (now - lastAimBroadcastAtRef.current < 150) return;
      lastAimBroadcastAtRef.current = now;
      onSendPeerMessage({
        type: 'POOL_ACTION',
        action: {
          type: 'AIM_UPDATE',
          aim: {
            seat: localSeat,
            angle,
            power,
            cueX,
            cueY,
            updatedAt: Date.now(),
          },
        },
      });
    },
    [isSolo, localSeat, onSendPeerMessage],
  );

  const handleAimChange = useCallback(
    (angle: number) => {
      renderStateRef.current.aimAngle = angle;
      broadcastAimThrottled(angle, renderStateRef.current.power);
    },
    [broadcastAimThrottled],
  );

  const handleFineNudge = useCallback(
    (dir: -1 | 1) => {
      if (!isMyTurn) return;
      const next = renderStateRef.current.aimAngle + dir * ((0.25 * Math.PI) / 180); // exact 0.25° micro step
      renderStateRef.current.aimAngle = next;
      broadcastAimThrottled(next, renderStateRef.current.power);
    },
    [isMyTurn, broadcastAimThrottled],
  );

  const handleCueBallMove = useCallback(
    (x: number, y: number) => {
      const rs = renderStateRef.current;
      const cue = rs.balls.find((b) => b.id === 0);
      if (cue && !cue.pocketed) {
        cue.x = x;
        cue.y = y;
        cue.prevX = x;
        cue.prevY = y;
      }
      // On pre-break kitchen placement, keep the cue naturally angled toward the apex ball while dragging
      const st = poolStateRef.current;
      if (st?.isBreakShot && st.shotCount === 0) {
        let apexBall: { x: number; y: number } | null = null;
        for (let i = 0; i < rs.balls.length; i += 1) {
          const b = rs.balls[i];
          if (b.id === 0 || b.pocketed) continue;
          if (!apexBall || b.x < apexBall.x) {
            apexBall = b;
          }
        }
        if (apexBall) {
          rs.aimAngle = Math.atan2(apexBall.y - y, apexBall.x - x);
        }
      }
      broadcastAimThrottled(rs.aimAngle, 0, x, y);
    },
    [broadcastAimThrottled],
  );

  const handleCueBallCommit = useCallback(
    (x: number, y: number) => {
      const state = poolStateRef.current;
      if (!state || (!state.ballInHand && !(state.isBreakShot && state.shotCount === 0))) return;
      if (canAuthoritate) {
        const updatedBalls = state.balls.map((b) =>
          b.id === 0 ? { ...b, x, y, pocketed: false } : b,
        );
        void onCommitPoolState({
          ...state,
          stateVersion: state.stateVersion + 1,
          balls: updatedBalls,
          aim: {
            seat: state.turnSeat,
            angle: renderStateRef.current.aimAngle,
            power: 0,
            cueX: x,
            cueY: y,
            updatedAt: Date.now(),
          },
          updatedAt: Date.now(),
        });
      } else {
        onSendPeerMessage({
          type: 'POOL_ACTION',
          action: { type: 'CUE_PLACE', x, y },
        });
      }
    },
    [canAuthoritate, onCommitPoolState, onSendPeerMessage],
  );

  const handleCallPocket = useCallback(
    (pocketIndex: number) => {
      const state = poolStateRef.current;
      if (!state || !isMyTurn || isSimulatingRef.current) return;
      renderStateRef.current.calledPocketId = pocketIndex;
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(6);
      }
      if (canAuthoritate) {
        void onCommitPoolState({
          ...state,
          stateVersion: state.stateVersion + 1,
          calledPocketId: pocketIndex,
          updatedAt: Date.now(),
        });
      } else {
        onSendPeerMessage({
          type: 'POOL_ACTION',
          action: { type: 'CALL_POCKET', pocketIndex },
        });
      }
    },
    [isMyTurn, canAuthoritate, onCommitPoolState, onSendPeerMessage],
  );

  const fireLocalPlayerShot = useCallback(
    (power: number) => {
      const state = poolStateRef.current;
      if (!state || !isMyTurn || isSimulatingRef.current) return;
      if (power <= POOL_POWER_CANCEL_THRESHOLD) {
        // Slid back into 0–5% cancel zone -> clean disarm without shooting!
        renderStateRef.current.power = 0;
        setPowerDisplay(0);
        setIsChargingPower(false);
        return;
      }

      // Enforce Call Pocket rule before firing the 8-Ball
      const activeCalledPocket =
        renderStateRef.current.calledPocketId ?? state.calledPocketId ?? null;
      if (localMustCallPocket && activeCalledPocket === null) {
        renderStateRef.current.power = 0;
        setPowerDisplay(0);
        setIsChargingPower(false);
        showToast(t.poolCallPocketPrompt, 'gold');
        return;
      }

      const cue = renderStateRef.current.balls.find((b) => b.id === 0);
      if (!cue || cue.pocketed) return;

      const nowMs = Date.now();
      const shot: PoolShotEvent = {
        shotId: state.shotCount + 1,
        shooterSeat: localSeat,
        angle: renderStateRef.current.aimAngle,
        power: Math.min(1, Math.max(0.06, power)),
        spinX: spinRef.current.x,
        spinY: spinRef.current.y,
        cueX: cue.x,
        cueY: cue.y,
        timestamp: nowMs,
        calledPocketId: localMustCallPocket ? activeCalledPocket : null,
        isBreakShot: Boolean(state.isBreakShot),
        breakSeed: state.isBreakShot
          ? (((nowMs ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) || 1)
          : null,
      };

      if (canAuthoritate) {
        const updatedBalls = state.balls.map((b) =>
          b.id === 0 ? { ...b, x: cue.x, y: cue.y, pocketed: false } : b,
        );
        const shootingState: PoolState = {
          ...state,
          stateVersion: state.stateVersion + 1,
          phase: 'SHOOTING',
          ballInHand: false,
          calledPocketId: shot.calledPocketId ?? state.calledPocketId ?? null,
          balls: updatedBalls,
          lastShot: shot,
          updatedAt: Date.now(),
        };
        void onCommitPoolState(shootingState);
        triggerLocalShot(shot);
      } else {
        onSendPeerMessage({
          type: 'POOL_ACTION',
          action: { type: 'FIRE_SHOT', shot },
        });
        triggerLocalShot(shot);
      }
    },
    [
      isMyTurn,
      localSeat,
      localMustCallPocket,
      canAuthoritate,
      onCommitPoolState,
      onSendPeerMessage,
      triggerLocalShot,
      showToast,
      t.poolCallPocketPrompt,
    ],
  );

  // Luxury Tactile Power Gauge pointer handlers (vertical Landscape capsule + horizontal Portrait capsule with non-linear precision & haptics)
  const powerTrackRef = useRef<HTMLDivElement | null>(null);
  const powerDraggingRef = useRef(false);
  const powerStartCoordRef = useRef(0);

  const computePowerFromPointer = (clientX: number, clientY: number): number => {
    const track = powerTrackRef.current;
    if (!track) return 0;
    const rect = track.getBoundingClientRect();
    if (isPortrait) {
      const rawRatio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      return applyPoolPowerCurve(rawRatio, true);
    }
    const deltaY = clientY - powerStartCoordRef.current;
    const dragSpan = Math.max(110, rect.height * 0.8);
    if (deltaY >= 0) {
      return applyPoolPowerCurve(Math.max(0, Math.min(1, deltaY / dragSpan)), false);
    }
    return 0;
  };

  const triggerPowerZoneHaptic = (nextPower: number) => {
    const nextZone: 'cancel' | 'normal' | 'high' =
      nextPower <= POOL_POWER_CANCEL_THRESHOLD
        ? 'cancel'
        : nextPower >= POOL_POWER_HIGH_THRESHOLD
          ? 'high'
          : 'normal';
    const prevZone = powerHapticZoneRef.current;
    if (nextZone !== prevZone) {
      powerHapticZoneRef.current = nextZone;
      if (
        (nextZone === 'high' || (nextZone === 'cancel' && prevZone !== 'cancel')) &&
        typeof navigator !== 'undefined' &&
        typeof navigator.vibrate === 'function'
      ) {
        navigator.vibrate(8);
      }
    }
  };

  const handlePowerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isMyTurn || isSimulatingRef.current) return;
    if (localMustCallPocket && (renderStateRef.current.calledPocketId ?? roomPoolState?.calledPocketId ?? null) === null) {
      showToast(t.poolCallPocketPrompt, 'gold');
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    powerDraggingRef.current = true;
    powerStartCoordRef.current = isPortrait ? e.clientX : e.clientY;
    powerHapticZoneRef.current = 'cancel';
    setIsChargingPower(true);
    const initialP = isPortrait ? computePowerFromPointer(e.clientX, e.clientY) : 0.04;
    renderStateRef.current.power = initialP;
    setPowerDisplay(initialP);
    triggerPowerZoneHaptic(initialP);
  };

  const handlePowerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!powerDraggingRef.current) return;
    const p = computePowerFromPointer(e.clientX, e.clientY);
    renderStateRef.current.power = p;
    setPowerDisplay(p);
    triggerPowerZoneHaptic(p);
    broadcastAimThrottled(renderStateRef.current.aimAngle, p);
  };

  const handlePowerPointerUp = () => {
    if (!powerDraggingRef.current) return;
    powerDraggingRef.current = false;
    const finalPower = renderStateRef.current.power;
    setIsChargingPower(false);
    fireLocalPlayerShot(finalPower);
  };

  // Compute remaining 7 ball slots for Player 1 & Player 2 HUD pills
  const p1Group: PoolBallGroup | null = roomPoolState?.groups[String(seat0)] ?? null;
  const p2Group: PoolBallGroup | null = roomPoolState?.groups[String(seat1)] ?? null;

  const p1Slots = useMemo(() => {
    if (!roomPoolState || !p1Group) return null;
    const allIds = getGroupBallIds(p1Group);
    const rem = getRemainingGroupBallIds(roomPoolState.balls, p1Group);
    return { allIds, rem, onEight: rem.length === 0 };
  }, [roomPoolState, p1Group]);

  const p2Slots = useMemo(() => {
    if (!roomPoolState || !p2Group) return null;
    const allIds = getGroupBallIds(p2Group);
    const rem = getRemainingGroupBallIds(roomPoolState.balls, p2Group);
    return { allIds, rem, onEight: rem.length === 0 };
  }, [roomPoolState, p2Group]);

  const handlePlayerPillClick = (seat: RoomSeatIndex, name: string, e: React.MouseEvent) => {
    if (seat === localSeat) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setThrowTarget({ seat, name, rect });
  };

  const handleRematch = () => {
    if (!roomPoolState) return;
    if (canAuthoritate) {
      void onStartPool({
        guideEnabled: roomPoolState.guideEnabled,
        tableSkin: roomPoolState.tableSkin,
        shotClockEnabled: roomPoolState.shotClockEnabled,
        callPocketEnabled: roomPoolState.callPocketEnabled,
        playerSeats: [seat0, seat1],
        queue: roomPoolState.queue,
      });
    } else {
      onSendPeerMessage({
        type: 'POOL_ACTION',
        action: { type: 'REMATCH' },
      });
    }
  };

  const handleNextChallenger = () => {
    if (!roomPoolState || roomPlayers.length < 3) return;
    if (canAuthoritate) {
      const rotation = computeNextChallengerRotation(
        roomPoolState,
        roomPlayers.map((p) => p.seat),
      );
      void onStartPool({
        guideEnabled: roomPoolState.guideEnabled,
        tableSkin: roomPoolState.tableSkin,
        shotClockEnabled: roomPoolState.shotClockEnabled,
        callPocketEnabled: roomPoolState.callPocketEnabled,
        playerSeats: rotation.playerSeats,
        queue: rotation.queue,
      });
    } else {
      onSendPeerMessage({
        type: 'POOL_ACTION',
        action: { type: 'NEXT_CHALLENGER' },
      });
    }
  };

  if (!roomPoolState) {
    return (
      <div className="h-[100dvh] w-full flex items-center justify-center bg-[#FAF7F2] text-[#1F242D]">
        <span className="text-sm font-extrabold">{t.splashLoading}</span>
      </div>
    );
  }

  const effectiveTableSkin = showPreMatchSetup ? selectedCueSkin : roomPoolState.tableSkin;
  const theme = POOL_SKIN_THEMES[effectiveTableSkin];
  const p1Active = roomPoolState.turnSeat === seat0 && roomPoolState.phase !== 'GAME_OVER';
  const p2Active = roomPoolState.turnSeat === seat1 && roomPoolState.phase !== 'GAME_OVER';
  const p1Speaking =
    seat0 === localSeat ? localSpeaking : Boolean(remoteSpeakingBySeat[seat0]);
  const p2Speaking =
    seat1 === localSeat ? localSpeaking : Boolean(remoteSpeakingBySeat[seat1]);

  const winnerName =
    roomPoolState.winnerSeat === seat0
      ? name0
      : roomPoolState.winnerSeat === seat1
        ? name1
        : '';
  const winSubtitle =
    roomPoolState.winReason === 'opponent_early_eight'
      ? t.poolWinSubEarlyEight
      : roomPoolState.winReason === 'opponent_scratch_on_eight'
        ? t.poolWinSubScratchEight
        : roomPoolState.winReason === 'opponent_wrong_pocket_eight'
          ? t.poolWinSubWrongPocketEight
          : t.poolWinSubEight;

  const shotClockEnabled = Boolean(roomPoolState.shotClockEnabled);
  const shotClockDuration = roomPoolState.shotClockDurationSec ?? POOL_DEFAULT_SHOT_CLOCK_SEC;
  const waitingQueue = roomPoolState.queue ?? [];
  const nextChallengerSeatId = waitingQueue[0] ?? null;
  const nextChallengerSlot =
    nextChallengerSeatId !== null
      ? roomPlayers.find((p) => String(p.seat) === nextChallengerSeatId) ?? null
      : null;
  const isLocalNextUp = nextChallengerSeatId === String(localSeat);

  const p1Stats = roomPoolState.stats?.[String(seat0)];
  const p2Stats = roomPoolState.stats?.[String(seat1)];
  const p1Accuracy = computePlayerAccuracyPct(p1Stats);
  const p2Accuracy = computePlayerAccuracyPct(p2Stats);

  const renderBallSlots = (
    slots: { allIds: number[]; rem: number[]; onEight: boolean } | null,
  ) => {
    if (!slots) {
      return (
        <div className="flex items-center gap-0.5 sm:gap-1" aria-label={t.poolOpenTable}>
          {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
            <span
              key={idx}
              className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-[#EFE9E0] border border-[#DFD7CA] shadow-[inset_0_1px_2px_rgba(31,36,45,0.14)]"
            />
          ))}
        </div>
      );
    }
    if (slots.onEight) {
      return (
        <div className="flex items-center gap-1.5">
          <PoolBallMini ballId={8} size={18} />
          <span className="text-[10px] font-extrabold text-[#FF6B57] uppercase tracking-wide whitespace-nowrap">
            {t.poolEightBallShot}
          </span>
        </div>
      );
    }
    return (
      <div className="flex items-center gap-0.5 sm:gap-1">
        {slots.allIds.map((id) => {
          const isPocketed = !slots.rem.includes(id) || livePocketedIds.includes(id);
          const isFreshPop = recentPocketBallId === id;
          return (
            <span
              key={id}
              className={`inline-flex items-center justify-center rounded-full p-[1px] transition-transform duration-300 ${
                isFreshPop
                  ? 'scale-125 bg-[#FEF3C7] ring-2 ring-[#E8B931] shadow-[0_0_10px_rgba(232,185,49,0.55)]'
                  : 'bg-[#EFE9E0] shadow-[inset_0_1px_2px_rgba(31,36,45,0.14)]'
              }`}
            >
              <PoolBallMini ballId={id} size={isPortrait ? 13 : 17} faded={isPocketed} />
            </span>
          );
        })}
      </div>
    );
  };

  const displayedReturnBalls =
    livePocketedIds.length >= roomPoolState.pocketedOrder.length
      ? livePocketedIds
      : roomPoolState.pocketedOrder;

  const renderCompactBallStrip = (
    slots: { allIds: number[]; rem: number[]; onEight: boolean } | null,
  ) => {
    if (!slots) {
      return (
        <div className="flex items-center gap-0.5" aria-label={t.poolOpenTable}>
          {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
            <span
              key={idx}
              className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-[#EFE9E0] border border-[#DFD7CA]"
            />
          ))}
        </div>
      );
    }
    if (slots.onEight) {
      return <PoolBallMini ballId={8} size={14} />;
    }
    return (
      <div className="flex items-center gap-0.5">
        {slots.allIds.map((id) => {
          const isPocketed = !slots.rem.includes(id) || livePocketedIds.includes(id);
          return <PoolBallMini key={id} ballId={id} size={12} faded={isPocketed} />;
        })}
      </div>
    );
  };

  const fullscreenTooltip = isPoolFullscreen ? t.poolFullscreenExit : t.poolFullscreenEnter;

  return (
    <div
      data-testid="pool-game-view"
      data-orientation={isPortrait ? 'portrait' : 'landscape'}
      data-fullscreen={isPoolFullscreen ? 'true' : 'false'}
      onPointerDownCapture={unlockPoolAudio}
      className={`${
        isPoolFullscreen
          ? 'fixed inset-0 z-40 h-[100dvh] w-[100dvw]'
          : 'relative h-[100dvh] w-full'
      } overflow-hidden select-none overscroll-none bg-[#FAF7F2] text-[#1F242D] flex flex-col`}
    >
      {/* ==================== BOUTIQUE TOP HUD / FULLSCREEN FLOATING MINI-HUD ==================== */}
      {isPoolFullscreen ? (
        <header
          data-testid="pool-fullscreen-hud"
          className="absolute top-0 inset-x-0 z-30 min-h-[40px] sm:min-h-[44px] backdrop-blur-md bg-[#FAF7F2]/85 border-b border-[#EAE4DC]/80 shadow-[0_4px_14px_rgba(31,36,45,0.08)] flex items-center justify-between gap-1.5 px-2 sm:px-3 pt-[env(safe-area-inset-top)] pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] py-1"
        >
          {/* Left: Compact Lobby Back + Slim Player 1 Pill */}
          <div className="flex items-center gap-1.5 min-w-0">
            {(isHost || isSolo) && (
              <button
                type="button"
                data-testid="pool-back-lobby-btn"
                onClick={onReturnToRoomMenu}
                aria-label={t.backToRoomMenu}
                className="w-8 h-8 rounded-full bg-white/95 hover:bg-[#FFE8E2] border border-[#EAE4DC] shadow-xs inline-flex items-center justify-center text-[#1F242D] shrink-0 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" />
              </button>
            )}

            <button
              type="button"
              data-testid="pool-player1-pill"
              data-reaction-target={`seat-${seat0}`}
              onClick={(e) => handlePlayerPillClick(seat0, name0, e)}
              className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/95 border transition-all min-w-0 ${
                seat0 !== localSeat ? 'cursor-pointer hover:scale-[1.02]' : 'cursor-default'
              } ${
                p1Active
                  ? 'border-[#FF6B57] ring-2 ring-[#FF6B57]/25 shadow-[0_3px_10px_rgba(255,107,87,0.18)]'
                  : 'border-[#EAE4DC] opacity-90'
              }`}
            >
              <div className="relative shrink-0 scale-[0.82] -mx-0.5">
                <ShotClockAvatarRing
                  active={p1Active}
                  enabled={shotClockEnabled}
                  remainingSec={clockRemainingSec}
                  durationSec={shotClockDuration}
                />
                <PoolChibiAvatar variant="coral" initial={name0} active={p1Active} />
                {p1Speaking && (
                  <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#22C55E] border border-white" />
                )}
              </div>
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[11px] font-extrabold text-[#1F242D] truncate max-w-[82px] sm:max-w-[104px] leading-tight">
                  {name0}
                </span>
                <div className="hidden sm:flex items-center">{renderCompactBallStrip(p1Slots)}</div>
              </div>
            </button>
          </div>

          {/* Center: Tiny Guide: ON/OFF Badge + Live Pot Indicator */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span
              data-testid="pool-guide-status-pill"
              className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold tracking-wide border whitespace-nowrap shrink-0 ${
                roomPoolState.guideEnabled
                  ? 'bg-[#FEF6DC]/95 border-[#E8B931]/60 text-[#9A6A09]'
                  : 'bg-[#F3EFE9]/95 border-[#DFD7CA] text-[#596070]'
              }`}
            >
              {roomPoolState.guideEnabled ? t.poolGuideBadgeOn : t.poolGuideBadgeOff}
            </span>
            <LivePotBadge activeStake={activeStake} compact />
          </div>

          {/* Right: Slim Player 2 Pill + Compact Mic + Glossy Cue Ball Spin + Exit Fullscreen */}
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              data-testid="pool-player2-pill"
              data-reaction-target={`seat-${seat1}`}
              onClick={(e) => handlePlayerPillClick(seat1, name1, e)}
              className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/95 border transition-all min-w-0 ${
                seat1 !== localSeat ? 'cursor-pointer hover:scale-[1.02]' : 'cursor-default'
              } ${
                p2Active
                  ? 'border-[#5BA4E5] ring-2 ring-[#5BA4E5]/25 shadow-[0_3px_10px_rgba(91,164,229,0.20)]'
                  : 'border-[#EAE4DC] opacity-90'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <div className="hidden sm:flex items-center">{renderCompactBallStrip(p2Slots)}</div>
                <span className="text-[11px] font-extrabold text-[#1F242D] truncate max-w-[82px] sm:max-w-[104px] leading-tight">
                  {name1}
                </span>
              </div>
              <div className="relative shrink-0 scale-[0.82] -mx-0.5">
                <ShotClockAvatarRing
                  active={p2Active}
                  enabled={shotClockEnabled}
                  remainingSec={clockRemainingSec}
                  durationSec={shotClockDuration}
                />
                <PoolChibiAvatar variant="sky" initial={name1} active={p2Active} />
                {p2Speaking && (
                  <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#22C55E] border border-white" />
                )}
              </div>
            </button>

            {!isSolo && (
              <button
                type="button"
                data-testid="pool-mic-btn"
                onClick={voiceStatus === 'blocked-failed' ? onRetryVoiceCall : onToggleMic}
                aria-label={micMuted ? t.micMuted : t.micActive}
                className={`h-8 px-2 rounded-full border shadow-xs inline-flex items-center gap-1 shrink-0 cursor-pointer transition-all touch-manipulation ${
                  micMuted || !hasLocalMic
                    ? 'bg-[#FFF0EE] border-[#FFC7BF] text-[#DC2626]'
                    : localAudioLevel > 0.12
                      ? 'bg-[#ECFDF5] border-[#22C55E] text-[#15803D] ring-2 ring-[#22C55E]/40'
                      : 'bg-white/95 border-[#EAE4DC] text-[#15803D]'
                }`}
              >
                {micMuted || !hasLocalMic ? (
                  <MicOff className="w-3.5 h-3.5" />
                ) : (
                  <Mic className="w-3.5 h-3.5" />
                )}
              </button>
            )}

            <AudioSettingsPopover triggerTestId="pool-audio-btn-fs" size="sm" />

            {!isPortrait && (
              <button
                type="button"
                data-testid="pool-spin-btn"
                onClick={() => setSpinOpen((prev) => !prev)}
                aria-label={t.poolSpinAria}
                className={`relative w-8 h-8 rounded-full border-2 shrink-0 cursor-pointer transition-transform hover:scale-105 ${
                  spinOpen ? 'border-[#FF6B57] ring-2 ring-[#FF6B57]/30' : 'border-[#EAE4DC]'
                }`}
                style={{
                  background:
                    'radial-gradient(circle at 34% 28%, #FFFFFF 0%, #FAF4E8 64%, #DDD4C3 100%)',
                  boxShadow:
                    '0 3px 8px rgba(31,36,45,0.16), inset 0 -2px 4px rgba(120,104,84,0.2)',
                }}
              >
                <span
                  className="pointer-events-none absolute w-2 h-2 -ml-1 -mt-1 rounded-full bg-[#FF6B57] border border-white shadow-xs"
                  style={{
                    left: `${50 + spinX * 36}%`,
                    top: `${50 - spinY * 36}%`,
                  }}
                />
              </button>
            )}

            <button
              type="button"
              data-testid="pool-fullscreen-btn"
              onClick={() => void togglePoolFullscreen()}
              aria-label={fullscreenTooltip}
              title={fullscreenTooltip}
              className="w-8 h-8 rounded-full bg-white/95 hover:bg-[#FEF6DC] border border-[#E8B931]/65 shadow-[0_3px_10px_rgba(31,36,45,0.12),inset_0_-2px_4px_rgba(232,185,49,0.16)] inline-flex items-center justify-center text-[#1F242D] shrink-0 cursor-pointer transition-transform active:scale-95"
            >
              <PoolFullscreenIcon isFullscreen={true} className="w-4 h-4 text-[#1F242D]" />
            </button>
          </div>
        </header>
      ) : (
      <header
        data-testid="pool-top-hud"
        className={`shrink-0 w-full z-20 ${
          isPortrait
            ? 'px-2 pt-[max(0.35rem,env(safe-area-inset-top))] pb-1'
            : 'px-2 sm:px-4 pt-2 pb-1'
        }`}
      >
        {/* DESKTOP & LANDSCAPE SINGLE-ROW BOUTIQUE BAR (Strictly Preserved) */}
        {!isPortrait && (
          <div className="flex items-center justify-between gap-2.5">
          {/* Left: Back to Lobby + Player 1 Pill */}
          <div className="flex items-center gap-2 min-w-0">
            {(isHost || isSolo) && (
              <button
                type="button"
                data-testid="pool-back-lobby-btn"
                onClick={onReturnToRoomMenu}
                aria-label={t.backToRoomMenu}
                className="w-10 h-10 rounded-full bg-white hover:bg-[#FFE8E2] border border-[#EAE4DC] shadow-[0_4px_12px_rgba(31,36,45,0.08)] inline-flex items-center justify-center text-[#1F242D] shrink-0 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
              </button>
            )}

            {/* Player 1 Pill (Coral 3D Glow when active) */}
            <button
              type="button"
              data-testid="pool-player1-pill"
              data-reaction-target={`seat-${seat0}`}
              onClick={(e) => handlePlayerPillClick(seat0, name0, e)}
              className={`group flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border transition-all min-w-0 ${
                seat0 !== localSeat ? 'cursor-pointer hover:scale-[1.02]' : 'cursor-default'
              } ${
                p1Active
                  ? 'border-[#FF6B57] ring-2 ring-[#FF6B57]/30 shadow-[0_6px_18px_rgba(255,107,87,0.22)]'
                  : 'border-[#EAE4DC] shadow-[0_3px_10px_rgba(31,36,45,0.06)] opacity-90'
              }`}
            >
              <div className="relative shrink-0">
                <ShotClockAvatarRing
                  active={p1Active}
                  enabled={shotClockEnabled}
                  remainingSec={clockRemainingSec}
                  durationSec={shotClockDuration}
                />
                <PoolChibiAvatar variant="coral" initial={name0} active={p1Active} />
                {p1Speaking && (
                  <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#22C55E] border-2 border-white" />
                )}
              </div>
              <div className="flex flex-col items-start min-w-0">
                <div className="flex items-center gap-1 max-w-[140px]">
                  <span className="text-xs font-extrabold text-[#1F242D] truncate leading-tight">
                    {name0}
                  </span>
                  {p1Active && shotClockEnabled && clockRemainingSec <= 10 && (
                    <span
                      data-testid="pool-shot-clock-sec"
                      className={`text-[10px] font-black tabular-nums px-1.5 py-0.2 rounded-full ${
                        clockRemainingSec <= 5
                          ? 'bg-[#FFF0EE] text-[#C93726]'
                          : 'bg-[#FEF6DC] text-[#9A6A09]'
                      }`}
                    >
                      {Math.ceil(clockRemainingSec)}s
                    </span>
                  )}
                  {p1Group && (
                    <span className="hidden md:inline text-[9px] font-bold text-[#FF6B57] uppercase">
                      {p1Group === 'solids' ? t.poolSolids : t.poolStripes}
                    </span>
                  )}
                </div>
                <div className="mt-0.5">{renderBallSlots(p1Slots)}</div>
              </div>
            </button>
          </div>

          {/* Center: Sculpted TitritGames Emblem + Guide: ON/OFF Badge + Live Pot Indicator */}
          <div className="hidden lg:flex flex-col items-center justify-center shrink-0 px-1">
            <TitritLogo3D size="sm" animated={false} />
            <div className="-mt-0.5 flex items-center gap-1.5">
              <span
                data-testid="pool-guide-status-pill"
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold tracking-wide border ${
                  roomPoolState.guideEnabled
                    ? 'bg-[#FEF6DC] border-[#E8B931]/60 text-[#9A6A09]'
                    : 'bg-[#F3EFE9] border-[#DFD7CA] text-[#596070]'
                }`}
              >
                {roomPoolState.guideEnabled ? t.poolGuideBadgeOn : t.poolGuideBadgeOff}
              </span>
              <LivePotBadge activeStake={activeStake} compact />
            </div>
          </div>

          {/* Right: Player 2 Pill + Voice/Mute + Rules + Glossy Cue Ball Spin Button */}
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              data-testid="pool-player2-pill"
              data-reaction-target={`seat-${seat1}`}
              onClick={(e) => handlePlayerPillClick(seat1, name1, e)}
              className={`group flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border transition-all min-w-0 ${
                seat1 !== localSeat ? 'cursor-pointer hover:scale-[1.02]' : 'cursor-default'
              } ${
                p2Active
                  ? 'border-[#5BA4E5] ring-2 ring-[#5BA4E5]/30 shadow-[0_6px_18px_rgba(91,164,229,0.24)]'
                  : 'border-[#EAE4DC] shadow-[0_3px_10px_rgba(31,36,45,0.06)] opacity-90'
              }`}
            >
              <div className="flex flex-col items-end min-w-0">
                <div className="flex items-center gap-1 max-w-[140px]">
                  {p2Group && (
                    <span className="hidden md:inline text-[9px] font-bold text-[#3B82C4] uppercase">
                      {p2Group === 'solids' ? t.poolSolids : t.poolStripes}
                    </span>
                  )}
                  {p2Active && shotClockEnabled && clockRemainingSec <= 10 && (
                    <span
                      data-testid="pool-shot-clock-sec"
                      className={`text-[10px] font-black tabular-nums px-1.5 py-0.2 rounded-full ${
                        clockRemainingSec <= 5
                          ? 'bg-[#FFF0EE] text-[#C93726]'
                          : 'bg-[#FEF6DC] text-[#9A6A09]'
                      }`}
                    >
                      {Math.ceil(clockRemainingSec)}s
                    </span>
                  )}
                  <span className="text-xs font-extrabold text-[#1F242D] truncate leading-tight">
                    {name1}
                  </span>
                </div>
                <div className="mt-0.5">{renderBallSlots(p2Slots)}</div>
              </div>
              <div className="relative shrink-0">
                <ShotClockAvatarRing
                  active={p2Active}
                  enabled={shotClockEnabled}
                  remainingSec={clockRemainingSec}
                  durationSec={shotClockDuration}
                />
                <PoolChibiAvatar variant="sky" initial={name1} active={p2Active} />
                {p2Speaking && (
                  <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#22C55E] border-2 border-white" />
                )}
              </div>
            </button>

            {!isSolo && (
              <button
                type="button"
                data-testid="pool-mic-btn"
                onClick={voiceStatus === 'blocked-failed' ? onRetryVoiceCall : onToggleMic}
                aria-label={micMuted ? t.micMuted : t.micActive}
                className={`h-10 px-2.5 rounded-full border shadow-[0_4px_10px_rgba(31,36,45,0.08)] inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-all touch-manipulation ${
                  micMuted || !hasLocalMic
                    ? 'bg-[#FFF0EE] border-[#FFC7BF] text-[#DC2626]'
                    : localAudioLevel > 0.12
                      ? 'bg-[#ECFDF5] border-[#22C55E] text-[#15803D] ring-2 ring-[#22C55E]/40'
                      : 'bg-white border-[#EAE4DC] text-[#15803D]'
                }`}
              >
                {micMuted || !hasLocalMic ? (
                  <MicOff className="w-4 h-4" />
                ) : (
                  <>
                    <Mic className="w-4 h-4" />
                    <LocalSpeakingBars
                      level={localAudioLevel}
                      muted={micMuted}
                      hasMic={hasLocalMic}
                    />
                  </>
                )}
              </button>
            )}

            <AudioSettingsPopover triggerTestId="pool-audio-btn" size="md" />

            <button
              type="button"
              data-testid="pool-rules-btn"
              onClick={() => setRulesOpen(true)}
              aria-label={t.poolRulesTitle}
              className="w-10 h-10 rounded-full bg-white hover:bg-[#FEF6DC] border border-[#EAE4DC] shadow-[0_4px_10px_rgba(31,36,45,0.08)] inline-flex items-center justify-center text-[#1F242D] shrink-0 cursor-pointer transition-colors"
            >
              <BookOpen className="w-4 h-4 text-[#FF6B57]" />
            </button>

            <button
              type="button"
              data-testid="pool-spin-btn"
              onClick={() => setSpinOpen((prev) => !prev)}
              aria-label={t.poolSpinAria}
              className={`relative w-10 h-10 rounded-full border-2 shrink-0 cursor-pointer transition-transform hover:scale-105 ${
                spinOpen ? 'border-[#FF6B57] ring-2 ring-[#FF6B57]/30' : 'border-[#EAE4DC]'
              }`}
              style={{
                background:
                  'radial-gradient(circle at 34% 28%, #FFFFFF 0%, #FAF4E8 64%, #DDD4C3 100%)',
                boxShadow:
                  '0 4px 12px rgba(31,36,45,0.16), inset 0 -3px 5px rgba(120,104,84,0.2)',
              }}
            >
              <span
                className="pointer-events-none absolute w-2.5 h-2.5 -ml-1.25 -mt-1.25 rounded-full bg-[#FF6B57] border border-white shadow-xs"
                style={{
                  left: `${50 + spinX * 36}%`,
                  top: `${50 - spinY * 36}%`,
                }}
              />
            </button>

            <button
              type="button"
              data-testid="pool-fullscreen-btn"
              onClick={() => void togglePoolFullscreen()}
              aria-label={fullscreenTooltip}
              title={fullscreenTooltip}
              className="w-10 h-10 rounded-full bg-white hover:bg-[#FEF6DC] border border-[#EAE4DC] shadow-[0_4px_12px_rgba(31,36,45,0.10),inset_0_-2px_4px_rgba(31,36,45,0.06)] inline-flex items-center justify-center text-[#1F242D] shrink-0 cursor-pointer transition-all hover:scale-105 active:scale-95"
            >
              <PoolFullscreenIcon isFullscreen={false} className="w-4 h-4 text-[#1F242D]" />
            </button>
          </div>
          </div>
        )}

        {/* COMPACT PORTRAIT TOP HUD (Ultra-Slim 2-Row Safe-Area Bar -> Maximizes Vertical Table Area) */}
        {isPortrait && (
          <div className="flex flex-col gap-1">
            {/* Row 1: Lobby Back | Compact TitritGames + Guide: ON/OFF | Mic + Rules */}
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 shrink-0">
                {(isHost || isSolo) && (
                  <button
                    type="button"
                    data-testid="pool-back-lobby-btn-mobile"
                    onClick={onReturnToRoomMenu}
                    aria-label={t.backToRoomMenu}
                    className="w-8 h-8 rounded-full bg-white border border-[#EAE4DC] shadow-xs inline-flex items-center justify-center text-[#1F242D] shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
                  </button>
                )}
              </div>

              {/* Center: Compact TitritGames Emblem + Guide: ON/OFF Pill + Live Pot Indicator */}
              <div className="flex items-center justify-center gap-1 min-w-0">
                <div className="scale-[0.76] origin-center -mx-2.5 shrink-0">
                  <TitritLogo3D size="sm" animated={false} />
                </div>
                <span
                  data-testid="pool-guide-status-pill-mobile"
                  className={`px-1.5 py-0.5 rounded-full text-[9px] font-extrabold border whitespace-nowrap ${
                    roomPoolState.guideEnabled
                      ? 'bg-[#FEF6DC] border-[#E8B931]/60 text-[#9A6A09]'
                      : 'bg-[#F3EFE9] border-[#DFD7CA] text-[#596070]'
                  }`}
                >
                  {roomPoolState.guideEnabled ? t.poolGuideBadgeOn : t.poolGuideBadgeOff}
                </span>
                <LivePotBadge activeStake={activeStake} compact />
              </div>

              {/* Right: Voice Mic + Compact Rules */}
              <div className="flex items-center gap-1 shrink-0">
                {!isSolo && (
                  <button
                    type="button"
                    data-testid="pool-mic-btn-mobile"
                    onClick={voiceStatus === 'blocked-failed' ? onRetryVoiceCall : onToggleMic}
                    aria-label={micMuted ? t.micMuted : t.micActive}
                    className={`h-8 px-2 rounded-full border shadow-xs inline-flex items-center gap-1 shrink-0 touch-manipulation ${
                      micMuted || !hasLocalMic
                        ? 'bg-[#FFF0EE] border-[#FFC7BF] text-[#DC2626]'
                        : localAudioLevel > 0.12
                          ? 'bg-[#ECFDF5] border-[#22C55E] text-[#15803D] ring-2 ring-[#22C55E]/40'
                          : 'bg-white border-[#EAE4DC] text-[#15803D]'
                    }`}
                  >
                    {micMuted || !hasLocalMic ? (
                      <MicOff className="w-3.5 h-3.5" />
                    ) : (
                      <Mic className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}

                <AudioSettingsPopover triggerTestId="pool-audio-btn-mobile" size="sm" />

                <button
                  type="button"
                  data-testid="pool-rules-btn-mobile"
                  onClick={() => setRulesOpen(true)}
                  aria-label={t.poolRulesTitle}
                  className="w-8 h-8 rounded-full bg-white border border-[#EAE4DC] shadow-xs inline-flex items-center justify-center text-[#1F242D] shrink-0"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#FF6B57]" />
                </button>

                <button
                  type="button"
                  data-testid="pool-fullscreen-btn-mobile"
                  onClick={() => void togglePoolFullscreen()}
                  aria-label={fullscreenTooltip}
                  title={fullscreenTooltip}
                  className="w-8 h-8 rounded-full bg-white active:bg-[#FEF6DC] border border-[#EAE4DC] shadow-[0_2px_8px_rgba(31,36,45,0.10),inset_0_-1px_3px_rgba(31,36,45,0.06)] inline-flex items-center justify-center text-[#1F242D] shrink-0"
                >
                  <PoolFullscreenIcon isFullscreen={false} className="w-3.5 h-3.5 text-[#1F242D]" />
                </button>
              </div>
            </div>

            {/* Row 2: Side-by-Side 50/50 Player 1 & Player 2 Pills with Chibi Avatars & 7 Mini Ball Slots */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                data-testid="pool-player1-pill-mobile"
                data-reaction-target={`seat-${seat0}`}
                onClick={(e) => handlePlayerPillClick(seat0, name0, e)}
                className={`flex items-center gap-1.5 px-2 py-1 rounded-2xl bg-white border min-w-0 ${
                  p1Active
                    ? 'border-[#FF6B57] ring-2 ring-[#FF6B57]/25 shadow-[0_4px_12px_rgba(255,107,87,0.18)]'
                    : 'border-[#EAE4DC] opacity-90'
                }`}
              >
                <div className="relative shrink-0">
                  <ShotClockAvatarRing
                    active={p1Active}
                    enabled={shotClockEnabled}
                    remainingSec={clockRemainingSec}
                    durationSec={shotClockDuration}
                  />
                  <PoolChibiAvatar variant="coral" initial={name0} active={p1Active} />
                  {p1Speaking && (
                    <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#22C55E] border-2 border-white" />
                  )}
                </div>
                <div className="flex flex-col items-start min-w-0 flex-1">
                  <div className="flex items-center gap-1 max-w-full">
                    <span className="text-[11px] font-extrabold text-[#1F242D] truncate leading-tight">
                      {name0}
                    </span>
                    {p1Active && shotClockEnabled && clockRemainingSec <= 10 && (
                      <span className="text-[9.5px] font-black tabular-nums text-[#C93726] shrink-0">
                        {Math.ceil(clockRemainingSec)}s
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5">{renderBallSlots(p1Slots)}</div>
                </div>
              </button>

              <button
                type="button"
                data-testid="pool-player2-pill-mobile"
                data-reaction-target={`seat-${seat1}`}
                onClick={(e) => handlePlayerPillClick(seat1, name1, e)}
                className={`flex items-center justify-end gap-1.5 px-2 py-1 rounded-2xl bg-white border min-w-0 ${
                  p2Active
                    ? 'border-[#5BA4E5] ring-2 ring-[#5BA4E5]/25 shadow-[0_4px_12px_rgba(91,164,229,0.20)]'
                    : 'border-[#EAE4DC] opacity-90'
                }`}
              >
                <div className="flex flex-col items-end min-w-0 flex-1">
                  <div className="flex items-center gap-1 max-w-full">
                    {p2Active && shotClockEnabled && clockRemainingSec <= 10 && (
                      <span className="text-[9.5px] font-black tabular-nums text-[#C93726] shrink-0">
                        {Math.ceil(clockRemainingSec)}s
                      </span>
                    )}
                    <span className="text-[11px] font-extrabold text-[#1F242D] truncate leading-tight">
                      {name1}
                    </span>
                  </div>
                  <div className="mt-0.5">{renderBallSlots(p2Slots)}</div>
                </div>
                <div className="relative shrink-0">
                  <ShotClockAvatarRing
                    active={p2Active}
                    enabled={shotClockEnabled}
                    remainingSec={clockRemainingSec}
                    durationSec={shotClockDuration}
                  />
                  <PoolChibiAvatar variant="sky" initial={name1} active={p2Active} />
                  {p2Speaking && (
                    <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#22C55E] border-2 border-white" />
                  )}
                </div>
              </button>
            </div>
          </div>
        )}
      </header>
      )}

      {/* ==================== MAIN 3D TABLE STAGE ==================== */}
      <main
        className={`relative flex-1 min-h-0 w-full flex items-center justify-between overflow-hidden ${
          isPoolFullscreen
            ? isPortrait
              ? 'flex-col pt-[calc(2.65rem+env(safe-area-inset-top))] px-0.5 pb-0 gap-0.5'
              : 'flex-row pt-[calc(2.65rem+env(safe-area-inset-top))] pl-[max(0.25rem,env(safe-area-inset-left))] pr-[max(0.25rem,env(safe-area-inset-right))] pb-[max(0.15rem,env(safe-area-inset-bottom))] gap-1'
            : isPortrait
              ? 'flex-col px-1 pb-0.5 gap-1'
              : 'flex-row px-2 sm:px-3 pb-2 gap-2'
        }`}
      >
        {/* Whisper-thin non-blocking top micro-toast (auto-dismisses 2s) */}
        {microToast && (
          <div
            role="status"
            data-testid="pool-micro-toast"
            className={`pointer-events-none absolute ${
              isPoolFullscreen ? 'top-12' : 'top-1.5'
            } left-1/2 -translate-x-1/2 z-30`}
          >
            <div
              className={`px-4 py-1.5 rounded-full border text-xs font-extrabold shadow-[0_8px_20px_rgba(31,36,45,0.14)] whitespace-nowrap ${
                microToast.tone === 'coral'
                  ? 'bg-[#FFF1EE] border-[#FF6B57]/50 text-[#C93726]'
                  : microToast.tone === 'sage'
                    ? 'bg-[#ECF8F0] border-[#68B684]/55 text-[#1F6A3B]'
                    : 'bg-[#FFFDF9] border-[#E8B931]/60 text-[#1F242D]'
              }`}
            >
              {microToast.text}
            </div>
          </div>
        )}

        {/* Understated Cream & Gold Skill Badge Micro-Pill (1.8s, pointer-events-none) */}
        {skillBadgeBanner && (
          <div
            role="status"
            data-testid="pool-skill-badge"
            className={`pointer-events-none absolute ${
              isPoolFullscreen ? 'top-20' : microToast ? 'top-10' : 'top-1.5'
            } left-1/2 -translate-x-1/2 z-30`}
          >
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#FFFDF9] border border-[#E8B931]/75 text-[#8A5C06] text-[11px] font-extrabold tracking-wide shadow-[0_8px_20px_rgba(232,185,49,0.20)] whitespace-nowrap">
              <Sparkles className="w-3 h-3 text-[#E8B931] shrink-0" />
              <span>{skillBadgeBanner.text}</span>
            </div>
          </div>
        )}

        {/* Clean 1-line Call 8-Ball Pocket Prompt */}
        {localMustCallPocket &&
          (roomPoolState.calledPocketId === null || roomPoolState.calledPocketId === undefined) &&
          !microToast &&
          !skillBadgeBanner && (
            <div
              role="status"
              data-testid="pool-call-pocket-prompt"
              className={`pointer-events-none absolute ${
                isPoolFullscreen ? 'top-12' : 'top-1.5'
              } left-1/2 -translate-x-1/2 z-20`}
            >
              <div className="px-3.5 py-1 rounded-full bg-[#FFFDF9] border border-[#E8B931]/70 text-[11px] font-extrabold text-[#9A6A09] shadow-xs whitespace-nowrap">
                {t.poolCallPocketPrompt}
              </div>
            </div>
          )}

        {/* Ball-in-hand subtle hint banner on desktop when active (post-foul only, not pre-break) */}
        {roomPoolState.ballInHand &&
          !roomPoolState.isBreakShot &&
          isMyTurn &&
          !microToast &&
          !skillBadgeBanner &&
          !localMustCallPocket && (
          <div className="hidden lg:block pointer-events-none absolute top-1.5 left-1/2 -translate-x-1/2 z-20">
            <div className="px-3.5 py-1 rounded-full bg-[#FFFDF9] border border-[#FF6B57]/50 text-[11px] font-extrabold text-[#D64331] shadow-xs">
              {t.poolBallInHand} · {t.poolBallInHandHint}
            </div>
          </div>
        )}

        {/* Spectator Live Pill + Winner Stays "Next up" Waiting Queue Badge */}
        {isSpectator && (
          <div
            data-testid="pool-spectator-pill"
            className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-full bg-white/95 border border-[#EAE4DC] shadow-sm inline-flex items-center gap-2 text-xs font-extrabold text-[#1F242D]"
          >
            <Eye className="w-3.5 h-3.5 text-[#5BA4E5]" />
            <span>{t.poolSpectatorBadge}</span>
            {isLocalNextUp && (
              <span
                data-testid="pool-queue-next-up-badge"
                className="px-2 py-0.5 rounded-full bg-[#FEF6DC] border border-[#E8B931]/65 text-[10px] font-extrabold text-[#9A6A09]"
              >
                {t.poolQueueNextUp}
              </span>
            )}
          </div>
        )}

        {/* LEFT RAIL (Desktop/Landscape): Luxury Boutique Vertical Power Gauge + Fine-Aim Nudge Buttons */}
        {!isPortrait && (
          <aside
            data-testid="pool-power-rail-desktop"
            className={`shrink-0 ${
              isPoolFullscreen
                ? 'w-14 sm:w-[58px] max-h-[min(390px,100%)] py-1'
                : 'w-14 sm:w-[60px] max-h-[430px]'
            } h-full flex flex-col items-center justify-center gap-2 z-20`}
          >
            <PoolPowerGauge
              orientation="vertical"
              trackRef={powerTrackRef}
              power={powerDisplay}
              isCharging={isChargingPower}
              disabled={!isMyTurn}
              compact={isPoolFullscreen}
              ariaLabel={t.poolPowerPullHint}
              cancelLabel={t.poolPowerCancelHint}
              theme={theme}
              testId="pool-power-bar"
              onPointerDown={handlePowerPointerDown}
              onPointerMove={handlePowerPointerMove}
              onPointerUp={handlePowerPointerUp}
            />

            {/* Fine-Aim 0.25° Micro-Nudge Buttons */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-testid="pool-fine-aim-left"
                disabled={!isMyTurn}
                onClick={() => handleFineNudge(-1)}
                aria-label={t.poolFineAimLeftAria}
                className="w-7 h-7 rounded-full bg-white hover:bg-[#FFE8E2] disabled:opacity-40 border border-[#EAE4DC] shadow-xs inline-flex items-center justify-center text-[#1F242D] cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                data-testid="pool-fine-aim-right"
                disabled={!isMyTurn}
                onClick={() => handleFineNudge(1)}
                aria-label={t.poolFineAimRightAria}
                className="w-7 h-7 rounded-full bg-white hover:bg-[#FFE8E2] disabled:opacity-40 border border-[#EAE4DC] shadow-xs inline-flex items-center justify-center text-[#1F242D] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </aside>
        )}

        {/* CENTER: High-DPI 3D Pool Table Canvas (Maximized) */}
        <div className="flex-1 w-full h-full min-h-0 min-w-0 flex items-center justify-center">
          <PoolCanvasTable
            renderStateRef={renderStateRef}
            onAimChange={handleAimChange}
            onCueBallMove={handleCueBallMove}
            onCueBallCommit={handleCueBallCommit}
            onCallPocket={handleCallPocket}
          />
        </div>

        {/* RIGHT RAIL (Desktop/Landscape): Polished Brushed-Gold Ball Return Channel
            Aligned cleanly to top-center so bottom-right stays completely clear for Floating Chat Head! */}
        {!isPortrait && (
          <aside
            data-testid="pool-return-channel"
            className={`shrink-0 ${
              isPoolFullscreen ? 'w-9 sm:w-10 max-h-[340px] mt-1' : 'w-11 sm:w-12 max-h-[370px] mt-4'
            } h-full self-start flex flex-col items-center z-10`}
          >
            <div
              className={`w-full h-full rounded-full bg-gradient-to-b ${theme.channelBg} p-[3px] shadow-[0_10px_22px_rgba(31,36,45,0.14)]`}
            >
              <div className="w-full h-full rounded-full bg-[#242833] shadow-[inset_0_4px_10px_rgba(0,0,0,0.65)] py-2 px-1 flex flex-col items-center justify-start gap-1 overflow-hidden">
                {displayedReturnBalls.length === 0 ? (
                  <span className="w-2 h-2 mt-2 rounded-full bg-white/15" />
                ) : (
                  displayedReturnBalls.slice(0, 14).map((ballId) => (
                    <span
                      key={ballId}
                      className={`inline-flex transition-transform duration-300 ${
                        recentPocketBallId === ballId ? 'scale-115 drop-shadow-[0_0_6px_rgba(232,185,49,0.85)]' : ''
                      }`}
                    >
                      <PoolBallMini ballId={ballId} size={22} />
                    </span>
                  ))
                )}
              </div>
            </div>
          </aside>
        )}

        {/* PORTRAIT ERGONOMIC BOTTOM DOCK: Horizontal 3D Power Cue Slider + 0.25° Fine-Aim + Glossy Spin Button
            Leaves clean space on bottom-right (`pr-14`) for the draggable Floating Chat Head! */}
        {isPortrait && (
          <div
            data-testid="pool-power-rail-mobile"
            className="shrink-0 w-full px-1.5 pt-0.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] z-10"
          >
            <div dir="ltr" className="flex items-center gap-1.5 pr-14">
              {/* Fine-Aim Micro Nudge Left (-0.25°) */}
              <button
                type="button"
                data-testid="pool-fine-aim-left-mobile"
                disabled={!isMyTurn}
                onClick={() => handleFineNudge(-1)}
                aria-label={t.poolFineAimLeftAria}
                className="w-9 h-9 rounded-full bg-white active:bg-[#FFE8E2] disabled:opacity-40 border border-[#EAE4DC] shadow-sm inline-flex items-center justify-center text-[#1F242D] shrink-0"
              >
                <Minus className="w-4 h-4" />
              </button>

              {/* Luxury Horizontal Sculpted Power Gauge (Non-linear low-end precision, 0–5% cancels cleanly) */}
              <PoolPowerGauge
                orientation="horizontal"
                trackRef={powerTrackRef}
                power={powerDisplay}
                isCharging={isChargingPower}
                disabled={!isMyTurn}
                ariaLabel={t.poolPowerPullHint}
                cancelLabel={t.poolPowerCancelHint}
                theme={theme}
                testId="pool-power-bar-mobile"
                onPointerDown={handlePowerPointerDown}
                onPointerMove={handlePowerPointerMove}
                onPointerUp={handlePowerPointerUp}
              />

              {/* Fine-Aim Micro Nudge Right (+0.25°) */}
              <button
                type="button"
                data-testid="pool-fine-aim-right-mobile"
                disabled={!isMyTurn}
                onClick={() => handleFineNudge(1)}
                aria-label={t.poolFineAimRightAria}
                className="w-9 h-9 rounded-full bg-white active:bg-[#FFE8E2] disabled:opacity-40 border border-[#EAE4DC] shadow-sm inline-flex items-center justify-center text-[#1F242D] shrink-0"
              >
                <Plus className="w-4 h-4" />
              </button>

              {/* Glossy 3D White Cue Ball Spin Control Button */}
              <button
                type="button"
                data-testid="pool-spin-btn-mobile"
                onClick={() => setSpinOpen((prev) => !prev)}
                aria-label={t.poolSpinAria}
                className={`relative w-10 h-10 rounded-full border-2 shrink-0 cursor-pointer transition-transform active:scale-95 ${
                  spinOpen ? 'border-[#FF6B57] ring-2 ring-[#FF6B57]/30' : 'border-[#EAE4DC]'
                }`}
                style={{
                  background:
                    'radial-gradient(circle at 34% 28%, #FFFFFF 0%, #FAF4E8 64%, #DDD4C3 100%)',
                  boxShadow:
                    '0 4px 10px rgba(31,36,45,0.16), inset 0 -2px 4px rgba(120,104,84,0.2)',
                }}
              >
                <span
                  className="pointer-events-none absolute w-2.5 h-2.5 -ml-1.25 -mt-1.25 rounded-full bg-[#FF6B57] border border-white shadow-xs"
                  style={{
                    left: `${50 + spinX * 36}%`,
                    top: `${50 - spinY * 36}%`,
                  }}
                />
              </button>
            </div>
          </div>
        )}
      </main>

      {/* ==================== FLOATING SPIN CONTROL POPUP ==================== */}
      <PoolSpinControlPopup
        open={spinOpen}
        spinX={spinX}
        spinY={spinY}
        onChangeSpin={(sx, sy) => {
          setSpinX(sx);
          setSpinY(sy);
        }}
        onResetSpin={() => {
          setSpinX(0);
          setSpinY(0);
        }}
        onClose={() => setSpinOpen(false)}
      />

      {/* ==================== CELEBRATORY 3D PASTEL VICTORY CARD ==================== */}
      {roomPoolState.phase === 'GAME_OVER' && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="pool-victory-card"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F242D]/40 p-4"
        >
          <div className="w-full max-w-sm max-h-[85dvh] overflow-y-auto rounded-3xl bg-[#FFFDF9] border-2 border-[#E8B931]/60 shadow-[0_24px_60px_rgba(31,36,45,0.28)] p-5 sm:p-6 text-center space-y-4">
            <div className="mx-auto w-16 h-16 rounded-3xl bg-gradient-to-br from-[#FFF3C4] via-[#E8B931] to-[#D4971A] border-2 border-white shadow-[0_10px_24px_rgba(232,185,49,0.42)] flex items-center justify-center text-white">
              <Trophy className="w-8 h-8" />
            </div>

            <div className="space-y-1">
              <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full bg-[#FEF6DC] border border-[#E8B931]/40 text-[11px] font-extrabold text-[#9A6A09]">
                <Sparkles className="w-3 h-3" />
                <span>{t.poolWinTitle}</span>
              </span>
              <h2 className="text-2xl font-black text-[#1F242D] tracking-tight">
                {winnerName}
              </h2>
              <p className="text-xs sm:text-sm text-[#596070] font-semibold">{winSubtitle}</p>
            </div>

            {/* Clean Side-by-Side Post-Match Stats Comparison Table */}
            <div
              data-testid="pool-match-stats"
              className="rounded-2xl bg-[#FAF7F2] border border-[#EAE4DC] px-3.5 py-2.5 text-left"
            >
              <div className="grid grid-cols-3 items-center pb-1.5 mb-1.5 border-b border-[#EAE4DC] text-[10.5px] font-extrabold text-[#596070]">
                <span className="truncate text-[#C93726]">{name0}</span>
                <span className="text-center text-[#8B92A0]" />
                <span className="truncate text-right text-[#2563A6]">{name1}</span>
              </div>
              <div className="space-y-1.5 text-xs">
                <div className="grid grid-cols-3 items-center">
                  <span className="font-extrabold text-[#1F242D] tabular-nums">{p1Accuracy}%</span>
                  <span className="text-center text-[10.5px] font-bold text-[#6B7280]">
                    {t.poolStatAccuracy}
                  </span>
                  <span className="text-right font-extrabold text-[#1F242D] tabular-nums">
                    {p2Accuracy}%
                  </span>
                </div>
                <div className="grid grid-cols-3 items-center">
                  <span className="font-extrabold text-[#1F242D] tabular-nums">
                    {p1Stats?.bestStreak ?? 0}
                  </span>
                  <span className="text-center text-[10.5px] font-bold text-[#6B7280]">
                    {t.poolStatBestStreak}
                  </span>
                  <span className="text-right font-extrabold text-[#1F242D] tabular-nums">
                    {p2Stats?.bestStreak ?? 0}
                  </span>
                </div>
                <div className="grid grid-cols-3 items-center">
                  <span className="font-extrabold text-[#1F242D] tabular-nums">
                    {p1Stats?.fouls ?? 0}
                  </span>
                  <span className="text-center text-[10.5px] font-bold text-[#6B7280]">
                    {t.poolStatFouls}
                  </span>
                  <span className="text-right font-extrabold text-[#1F242D] tabular-nums">
                    {p2Stats?.fouls ?? 0}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              {roomPlayers.length >= 3 && (
                <button
                  type="button"
                  data-testid="pool-next-challenger-btn"
                  onClick={handleNextChallenger}
                  className="w-full min-h-[46px] rounded-2xl tactile-btn-coral font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Users className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    {t.poolNextChallengerBtn}
                    {nextChallengerSlot ? ` · ${nextChallengerSlot.name}` : ''}
                  </span>
                </button>
              )}

              <button
                type="button"
                data-testid="pool-rematch-btn"
                onClick={handleRematch}
                className={`w-full min-h-[44px] rounded-2xl font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer ${
                  roomPlayers.length >= 3
                    ? 'bg-[#EEF6FF] hover:bg-[#DDEEFF] border border-[#C2DCFA] text-[#1D5EA8] transition-colors'
                    : 'tactile-btn-coral min-h-[46px]'
                }`}
              >
                <RotateCcw className="w-4 h-4" />
                <span>{t.poolRematchBtn}</span>
              </button>

              {(isHost || isSolo) && (
                <button
                  type="button"
                  data-testid="pool-victory-lobby-btn"
                  onClick={onReturnToRoomMenu}
                  className="w-full min-h-[44px] rounded-2xl bg-[#FAF7F2] hover:bg-[#EAE4DC] border border-[#EAE4DC] text-[#1F242D] font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
                  <span>{t.backToRoomMenu}</span>
                </button>
              )}
            </div>

            <div className="pt-1 flex justify-center">
              <AdsterraIframeBanner variant="300x250" testId="pool-victory-ad" />
            </div>
          </div>
        </div>
      )}

      {/* ==================== AVATAR THROWABLE POPOVER ==================== */}
      <ThrowablePopover
        open={throwTarget !== null}
        targetName={throwTarget?.name ?? ''}
        anchorRect={throwTarget?.rect ?? null}
        cooldownActive={reactionCooldownActive}
        onSelect={(item: ThrowableItemId) => {
          if (throwTarget) {
            onThrowReaction(item, throwTarget.seat);
          }
        }}
        onClose={() => setThrowTarget(null)}
      />

      {/* ==================== 3-STEP RULES MODAL ==================== */}
      <PoolRulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />

      {/* ==================== PRE-MATCH CUE SKIN SETUP OVERLAY ==================== */}
      <PreMatchSetupOverlay
        open={showPreMatchSetup}
        mode="cue"
        selectedCueSkin={selectedCueSkin}
        onSelectCueSkin={(skin) => {
          setSelectedCueSkin(skin);
          renderStateRef.current.tableSkin = skin;
          if (canAuthoritate && roomPoolState) {
            void onCommitPoolState({
              ...roomPoolState,
              tableSkin: skin,
              stateVersion: roomPoolState.stateVersion + 1,
              updatedAt: Date.now(),
            });
          }
        }}
        isHostOrAi={canAuthoritate}
        onConfirm={() => {
          if (canAuthoritate && roomPoolState && roomPoolState.tableSkin !== selectedCueSkin) {
            void onCommitPoolState({
              ...roomPoolState,
              tableSkin: selectedCueSkin,
              stateVersion: roomPoolState.stateVersion + 1,
              updatedAt: Date.now(),
            });
          }
          setConfirmedMatchId(roomPoolState.matchId);
        }}
      />
    </div>
  );
}
