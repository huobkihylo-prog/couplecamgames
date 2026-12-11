import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Clock,
  Eye,
  Mic,
  MicOff,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
  Sparkles,
  Trophy,
  Users,
  Wand2,
  X,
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
  findSafeCueBallPlacement,
  hydratePoolBalls,
  isCueBallPlacementValid,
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
  confirmPoolBallInHandPlacement,
  evaluatePoolShotOutcome,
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
  PoolChibiAvatar,
  PoolFullscreenIcon,
  PoolRulesModal,
  PoolSpinControlPopup,
} from './PoolArtwork';
import { buildPoolGroupPill } from '../../game/poolHudHelpers';
import { PoolBallReturnTube } from './PoolBallReturnTube';
import { PoolCanvasTable, type PoolCanvasRenderState } from './PoolCanvasTable';
import { PoolCueSelectorModal } from './PoolCueSelectorModal';
import { PoolPowerGauge } from './PoolPowerGauge';
import { usePoolFullscreen } from './usePoolFullscreen';
import {
  getPoolCueById,
  loadSelectedPoolCueId,
  saveSelectedPoolCueId,
  type PoolCueId,
} from '../../game/poolCues';
import { getLocalPointerCoords, useLandscapeModeContext } from '../../hooks/useLandscapeMode';
import type { ActiveMatchStake } from '../../game/coinsEngine';
import { LivePotBadge } from '../CasinoBettingUI';
import { PreMatchSetupOverlay } from '../PreMatchSetupOverlay';
import { loadGearPrefs } from '../../utils/gearPrefs';
import { isTurnPlayerOffline } from '../../services/roomPlatformLogic';

interface PoolGameViewProps {
  connectionMode: ConnectionMode;
  isHost: boolean;
  localSeat: RoomSeatIndex;
  roomPlayers: RoomPlayerSlot[];
  roomPresence?: Record<string, number>;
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
  roomPresence,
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
  const { t, lang } = useI18n();
  const {
    isCssRotated90,
    isMobilePortraitViewport,
    isLandscapeBigScreen,
    logicalHeight,
    toggleLandscapeMode,
  } = useLandscapeModeContext();
  const rawPortrait = useIsPortraitViewport();
  // When Landscape Big-Screen Mode rotates a mobile portrait viewport by 90°, Pool uses its full widescreen luxury layout!
  const isPortrait = !isCssRotated90 && rawPortrait;
  const { isPoolFullscreen, togglePoolFullscreen } = usePoolFullscreen();
  const isSolo = connectionMode === 'solo';
  const canAuthoritate = isSolo || isHost;

  const [rulesOpen, setRulesOpen] = useState(false);
  const [spinOpen, setSpinOpen] = useState(false);
  const [cueModalOpen, setCueModalOpen] = useState(false);
  const [selectedCueId, setSelectedCueId] = useState<PoolCueId>(() => loadSelectedPoolCueId());
  const selectedCue = useMemo(() => getPoolCueById(selectedCueId), [selectedCueId]);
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
  const [skillBadgeBanner, setSkillBadgeBanner] = useState<{
    id: number;
    text: string;
  } | null>(null);
  const [clockRemainingSec, setClockRemainingSec] = useState<number>(POOL_DEFAULT_SHOT_CLOCK_SEC);
  const badgeTimerRef = useRef<number | null>(null);
  const lastBadgeSeqRef = useRef<number>(0);
  const lastClockTickSecRef = useRef<number>(POOL_DEFAULT_SHOT_CLOCK_SEC);
  const timeoutSentTurnRef = useRef<string>('');
  const physicsAccumulatorRef = useRef<number>(0);
  const frameEventsScratchRef = useRef<PoolPhysicsEvent[]>([]);
  const powerHapticZoneRef = useRef<'cancel' | 'normal' | 'high'>('cancel');

  const [isSimulating, setIsSimulatingState] = useState(false);

  const [ballInHandPlacementValid, setBallInHandPlacementValid] = useState(true);

  const poolStateRef = useRef<PoolState | null>(roomPoolState);
  if (
    roomPoolState &&
    (!poolStateRef.current ||
      poolStateRef.current.matchId !== roomPoolState.matchId ||
      roomPoolState.stateVersion > poolStateRef.current.stateVersion ||
      (roomPoolState.stateVersion === poolStateRef.current.stateVersion &&
        roomPoolState.shotCount >= poolStateRef.current.shotCount))
  ) {
    poolStateRef.current = roomPoolState;
  } else if (!roomPoolState) {
    poolStateRef.current = null;
  }

  const localSeatRef = useRef<RoomSeatIndex>(localSeat);
  localSeatRef.current = localSeat;

  const canAuthoritateRef = useRef<boolean>(canAuthoritate);
  canAuthoritateRef.current = canAuthoritate;

  const sfxMutedRef = useRef(sfxMuted);
  sfxMutedRef.current = sfxMuted;

  const spinRef = useRef({ x: 0, y: 0 });
  spinRef.current = { x: spinX, y: spinY };

  const isSimulatingRef = useRef(false);
  const activeShotRef = useRef<PoolShotEvent | null>(null);
  const shotElapsedSecRef = useRef<number>(0);
  const shotTelemetryRef = useRef<PoolShotTelemetry>(createEmptyShotTelemetry());
  const handledShotIdRef = useRef<number>(-1);
  const lastMatchIdRef = useRef<string>('');
  const lastVersionRef = useRef<number>(0);
  const lastCommittedVersionRef = useRef<number>(0);
  const lastShotCountRef = useRef<number>(0);
  const lastAiTurnKeyRef = useRef<string>('');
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
    cueId: selectedCueId,
    showCue: true,
    ballInHand: Boolean(roomPoolState?.ballInHand),
    ballInHandBehindHeadString: Boolean(roomPoolState?.ballInHandBehindHeadString),
    needsCallPocket: false,
    calledPocketId: roomPoolState?.calledPocketId ?? null,
    canInteract: false,
    guideEnabled: Boolean(roomPoolState?.enableAimGuide ?? roomPoolState?.guideEnabled ?? true),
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
    isSimulating: false,
    isBreakShot: Boolean(roomPoolState?.isBreakShot),
    shooterGroup: null,
    shootingForEight: false,
    ballInHandPlacementValid: true,
    forbiddenTargetBallId: null,
  });

  const setSimulating = useCallback((next: boolean) => {
    isSimulatingRef.current = next;
    renderStateRef.current.isSimulating = next;
    setIsSimulatingState(next);
  }, []);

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
    !isSimulating &&
    !isAiTurn &&
    roomPoolState.turnSeat === localSeat;

  const isPostFoulBallInHand = Boolean(
    roomPoolState &&
      roomPoolState.ballInHand &&
      !roomPoolState.isBreakShot &&
      isMyTurn &&
      !isSimulating,
  );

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

  // Keep non-physics visual flags & Forbidden Target context synced to `renderStateRef`
  useEffect(() => {
    const rs = renderStateRef.current;
    rs.isPortrait = isPortrait;
    rs.isFullscreen = isPoolFullscreen;
    rs.isSimulating = isSimulating;
    if (!roomPoolState) return;
    const canPreBreakPlace = roomPoolState.isBreakShot && roomPoolState.shotCount === 0;
    const activeShooterGroup = roomPoolState.groups[String(roomPoolState.turnSeat)] ?? null;
    const activeShootingForEight = isPlayerShootingForEight(roomPoolState, roomPoolState.turnSeat);

    rs.guideEnabled = Boolean(roomPoolState.enableAimGuide ?? roomPoolState.guideEnabled);
    rs.cueId = selectedCueId;
    rs.tableSkin = showPreMatchSetup ? selectedCueSkin : roomPoolState.tableSkin;
    rs.isBreakShot = Boolean(roomPoolState.isBreakShot);
    rs.shooterGroup = activeShooterGroup;
    rs.shootingForEight = activeShootingForEight;
    rs.ballInHand = (roomPoolState.ballInHand || canPreBreakPlace) && !isSimulating;
    rs.ballInHandBehindHeadString =
      roomPoolState.ballInHandBehindHeadString || canPreBreakPlace;
    // Call Pocket activates strictly AFTER post-foul Ball-in-Hand placement is confirmed!
    rs.needsCallPocket = activeShooterNeedsCallPocket && !isSimulating && !isPostFoulBallInHand;
    if (roomPoolState.calledPocketId !== undefined) {
      rs.calledPocketId = roomPoolState.calledPocketId;
    }
    rs.canInteract = isMyTurn && !showPreMatchSetup;
    // Strictly show cue ONLY for the active local player (or Solo AI during its animation)
    rs.showCue =
      roomPoolState.phase !== 'GAME_OVER' &&
      ((isMyTurn && !showPreMatchSetup) ||
        (isAiTurn && !showPreMatchSetup) ||
        strikeAnimRef.current.active);
    if (!isSimulating && !strikeAnimRef.current.active) {
      rs.cueOpacity = 1;
      rs.cueStrikeOffset = 0;
      rs.cueAnchorX = null;
      rs.cueAnchorY = null;
      rs.ballInHandPlacementValid = true;
    }
  }, [
    isPortrait,
    isPoolFullscreen,
    roomPoolState,
    isMyTurn,
    isAiTurn,
    isSimulating,
    isPostFoulBallInHand,
    activeShooterNeedsCallPocket,
    showPreMatchSetup,
    selectedCueSkin,
    selectedCueId,
  ]);

  // Reset validity indicator whenever entering or leaving post-foul Ball-in-Hand
  useEffect(() => {
    setBallInHandPlacementValid(true);
    renderStateRef.current.ballInHandPlacementValid = true;
  }, [isPostFoulBallInHand]);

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
    shotElapsedSecRef.current = 0;
    shotTelemetryRef.current = createEmptyShotTelemetry();
    setSimulating(true);
    resetPoolAudioThrottles();
    setPowerDisplay(0);
    setIsChargingPower(false);
    setSpinOpen(false);
    setSpinX(0);
    setSpinY(0);
  }, [setSimulating]);

  // Reconcile incoming authoritative `roomPoolState` snapshots (match start, turn change, remote shot)
  useEffect(() => {
    if (!roomPoolState) return;

    // Reset match tracking cleanly on rematch / new match
    if (roomPoolState.matchId !== lastMatchIdRef.current) {
      lastMatchIdRef.current = roomPoolState.matchId;
      lastVersionRef.current = 0;
      lastCommittedVersionRef.current = roomPoolState.stateVersion;
      lastShotCountRef.current = roomPoolState.shotCount;
      lastAiTurnKeyRef.current = '';
      handledShotIdRef.current = -1;
      setSimulating(false);
      activeShotRef.current = null;
      shotElapsedSecRef.current = 0;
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
      renderStateRef.current.forbiddenTargetBallId = null;
      strikeAnimRef.current.active = false;
      strikeAnimRef.current.impactApplied = true;
      strikeAnimRef.current.pendingShot = null;
      resetPoolAudioThrottles();
      setLivePocketedIds(roomPoolState.pocketedOrder);
      setSkillBadgeBanner(null);
      setSpinX(0);
      setSpinY(0);
      setPowerDisplay(0);
    }

    lastCommittedVersionRef.current = Math.max(
      lastCommittedVersionRef.current,
      roomPoolState.stateVersion,
    );

    // If a new shot event arrived from Remote/Shooter, start deterministic local visual simulation!
    if (
      roomPoolState.phase === 'SHOOTING' &&
      roomPoolState.lastShot &&
      roomPoolState.lastShot.shotId !== handledShotIdRef.current
    ) {
      triggerLocalShot(roomPoolState.lastShot);
    } else if (
      roomPoolState.phase !== 'SHOOTING' &&
      (roomPoolState.stateVersion > lastVersionRef.current ||
        roomPoolState.shotCount > lastShotCountRef.current ||
        isSimulatingRef.current)
    ) {
      setSimulating(false);
      activeShotRef.current = null;
      shotElapsedSecRef.current = 0;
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
      renderStateRef.current.ballInHandBehindHeadString = roomPoolState.ballInHandBehindHeadString;
      renderStateRef.current.canInteract =
        roomPoolState.phase !== 'GAME_OVER' &&
        roomPoolState.turnSeat === localSeat &&
        !isAiTurn;
      renderStateRef.current.cueStrikeOffset = 0;
      renderStateRef.current.cueOpacity = 1;
      renderStateRef.current.cueAnchorX = null;
      renderStateRef.current.cueAnchorY = null;
      renderStateRef.current.showCue =
        roomPoolState.phase !== 'GAME_OVER' &&
        (roomPoolState.turnSeat === localSeat || isAiTurn);
      setLivePocketedIds(roomPoolState.pocketedOrder);
    }

    lastVersionRef.current = Math.max(lastVersionRef.current, roomPoolState.stateVersion);
    lastShotCountRef.current = Math.max(lastShotCountRef.current, roomPoolState.shotCount);

    // Show whisper-thin micro-toast for notable match events (2.2s, exact localized foul/turn reasons)
    const evt = roomPoolState.lastEvent;
    if (evt && evt.seq > lastEventSeqRef.current) {
      lastEventSeqRef.current = evt.seq;
      const actorName =
        evt.actorSeat === seat0 ? name0 : evt.actorSeat === seat1 ? name1 : name0;

      if (evt.kind === 'match_start') {
        showToast(t.poolBreakShot, 'gold');
      } else if (evt.kind === 'eight_respot') {
        showToast(t.poolEightRespot, 'gold');
      } else if (evt.kind === 'assigned' && evt.group) {
        const gLabel = evt.group === 'solids' ? t.poolSolids : t.poolStripes;
        showToast(`${actorName} · ${gLabel}`, 'sage');
      } else if (evt.kind === 'scratch') {
        showToast(`${t.poolScratch} · ${t.poolBallInHand}`, 'coral');
        playPoolFoulCue(sfxMutedRef.current);
      } else if (evt.kind === 'foul') {
        const foulLabel =
          evt.foulReason === 'timeout'
            ? t.poolTimeFoul
            : evt.foulReason === 'no_hit'
              ? t.poolFoulNoHit
              : evt.foulReason === 'wrong_ball'
                ? t.poolFoulWrongBall
                : evt.foulReason === 'no_rail'
                  ? t.poolFoulNoRail
                  : evt.foulReason === 'illegal_break'
                    ? t.poolFoulIllegalBreak
                    : t.poolFoul;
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
          const turnText =
            lang === 'en' ? `${actorName}'s turn` : `${t.poolWaitingTurn} ${actorName}`;
          showToast(turnText, 'gold');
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
    lang,
    setSimulating,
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
          guideEnabled: Boolean(state.enableAimGuide ?? state.guideEnabled),
          enableAimGuide: Boolean(state.enableAimGuide ?? state.guideEnabled),
          tableSkin: state.tableSkin,
          shotClockEnabled: state.shotClockEnabled,
          callPocketEnabled: state.callPocketEnabled,
          playerSeats: rotation.playerSeats,
          queue: rotation.queue,
        });
      } else if (action.type === 'REMATCH' && canAuthoritate) {
        void onStartPool({
          guideEnabled: Boolean(state.enableAimGuide ?? state.guideEnabled),
          enableAimGuide: Boolean(state.enableAimGuide ?? state.guideEnabled),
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

  // Anti-Freeze Offline Turn Safeguard:
  // If the active shooter is confirmed offline (> 12s without heartbeat) in an online match,
  // the acting Host cleanly passes the turn via `applyPoolTimeFoul` so online players never freeze.
  useEffect(() => {
    if (isSolo || !canAuthoritate || !roomPoolState || showPreMatchSetup) return;
    if (roomPoolState.phase === 'SHOOTING' || roomPoolState.phase === 'GAME_OVER') return;
    if (roomPoolState.turnSeat === localSeat) return;

    const turnKey = `offline:${roomPoolState.matchId}:${roomPoolState.stateVersion}:${roomPoolState.turnSeat}`;
    const checkOfflineTurn = () => {
      if (isSimulatingRef.current) return;
      if (timeoutSentTurnRef.current === turnKey) return;
      const latest = poolStateRef.current;
      if (!latest || latest.phase === 'SHOOTING' || latest.phase === 'GAME_OVER') return;
      const offline = isTurnPlayerOffline({
        turnSeat: latest.turnSeat,
        players: roomPlayers,
        presence: roomPresence,
        nowMs: Date.now(),
        isSoloOrAi: isSolo,
      });
      if (offline) {
        timeoutSentTurnRef.current = turnKey;
        const nextState = applyPoolTimeFoul(latest, Date.now());
        void onCommitPoolState(nextState);
      }
    };

    const timer = window.setInterval(checkOfflineTurn, 3_000);
    return () => window.clearInterval(timer);
  }, [
    isSolo,
    canAuthoritate,
    roomPoolState,
    showPreMatchSetup,
    localSeat,
    roomPlayers,
    roomPresence,
    onCommitPoolState,
  ]);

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
        // Fixed-timestep 120Hz physics accumulator + 12s safety cap so micro-creeping balls can NEVER stall a turn
        shotElapsedSecRef.current += dt;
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

        // 12-second safety settlement timeout: force-zero any lingering micro-creep
        if (isMoving && shotElapsedSecRef.current >= 12.0) {
          for (let i = 0; i < rs.balls.length; i += 1) {
            const b = rs.balls[i];
            b.vx = 0;
            b.vy = 0;
            b.wx = 0;
            b.wy = 0;
            b.wz = 0;
            if (b.pocketing) {
              b.pocketing = false;
              b.pocketed = true;
              b.sinkProgress = 1;
              if (!shotTelemetryRef.current.pocketedBallIds.includes(b.id)) {
                shotTelemetryRef.current.pocketedBallIds.push(b.id);
              }
            }
          }
          physicsAccumulatorRef.current = 0;
          isMoving = false;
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
            }
          }
        }

        if (!isMoving) {
          const finishedShot = activeShotRef.current;
          activeShotRef.current = null;
          shotElapsedSecRef.current = 0;
          physicsAccumulatorRef.current = 0;
          rs.renderAlpha = 1;
          strikeAnimRef.current.active = false;
          strikeAnimRef.current.pendingShot = null;

          const prevState = poolStateRef.current;
          const shooterSeat = finishedShot?.shooterSeat ?? prevState?.turnSeat;
          const shooterIsAi = Boolean(
            prevState &&
              ((shooterSeat === prevState.playerSeats[0] && prevState.playerIsAi[0]) ||
                (shooterSeat === prevState.playerSeats[1] && prevState.playerIsAi[1])),
          );
          // Single-authority settlement: ONLY the player who took this shot (or Host if AI) resolves & writes!
          const isLocalShotAuthority =
            shooterSeat === localSeatRef.current ||
            (canAuthoritateRef.current && shooterIsAi);

          setSimulating(false);

          if (prevState && isLocalShotAuthority) {
            const restingSnapshots = snapshotPoolBalls(rs.balls);
            const evaluated = evaluatePoolShotOutcome(
              prevState,
              shotTelemetryRef.current,
              restingSnapshots,
              Date.now(),
            );
            const nextVersion = Math.max(
              evaluated.stateVersion,
              lastCommittedVersionRef.current + 1,
            );
            const nextState: PoolState = {
              ...evaluated,
              stateVersion: nextVersion,
            };
            poolStateRef.current = nextState;
            lastCommittedVersionRef.current = nextVersion;
            lastVersionRef.current = nextVersion;
            lastShotCountRef.current = nextState.shotCount;

            rs.balls = hydratePoolBalls(nextState.balls, rs.balls);
            rs.ballInHand = nextState.ballInHand;
            rs.ballInHandBehindHeadString = nextState.ballInHandBehindHeadString;
            rs.calledPocketId = nextState.calledPocketId ?? null;
            rs.cueStrikeOffset = 0;
            rs.cueOpacity = 1;
            rs.cueAnchorX = null;
            rs.cueAnchorY = null;
            rs.showCue =
              nextState.phase !== 'GAME_OVER' &&
              (nextState.turnSeat === localSeatRef.current || shooterIsAi);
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
  }, [onCommitPoolState, setSimulating]);

  // Smooth Solo AI Bot Turn: guarded strictly once per (matchId, shotCount, turnSeat) so AI NEVER stalls or double-fires
  useEffect(() => {
    if (showPreMatchSetup) return;
    if (!isSolo || !roomPoolState) return;
    if (!isAiTurn) return;
    if (roomPoolState.phase === 'GAME_OVER' || roomPoolState.phase === 'SHOOTING') return;
    if (isSimulating || isSimulatingRef.current) return;

    const aiTurnKey = `${roomPoolState.matchId}:${roomPoolState.shotCount}:${roomPoolState.turnSeat}`;
    if (lastAiTurnKeyRef.current === aiTurnKey) return;

    const plannedShot = computeAiPoolShot(roomPoolState, Date.now());
    let cancelled = false;
    let rafId = 0;

    // If AI has Ball-in-Hand, smoothly position cue ball first on a legal clear spot
    if (roomPoolState.ballInHand) {
      const cue = renderStateRef.current.balls.find((b) => b.id === 0);
      if (cue) {
        cue.x = plannedShot.cueX;
        cue.y = plannedShot.cueY;
        cue.prevX = plannedShot.cueX;
        cue.prevY = plannedShot.cueY;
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
    const aimDurationMs = 820;
    const pullDurationMs = 340;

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

      // Guard strictly once per AI turn, then fire cleanly!
      if (lastAiTurnKeyRef.current === aiTurnKey) return;
      lastAiTurnKeyRef.current = aiTurnKey;

      renderStateRef.current.aimAngle = plannedShot.angle;
      const baseState = poolStateRef.current ?? roomPoolState;
      const nextVersion = Math.max(baseState.stateVersion, lastCommittedVersionRef.current) + 1;
      const updatedBalls = baseState.balls.map((b) =>
        b.id === 0 ? { ...b, x: plannedShot.cueX, y: plannedShot.cueY, pocketed: false } : b,
      );
      const shootingState: PoolState = {
        ...baseState,
        stateVersion: nextVersion,
        phase: 'SHOOTING',
        ballInHand: false,
        ballInHandBehindHeadString: false,
        calledPocketId: plannedShot.calledPocketId ?? baseState.calledPocketId ?? null,
        balls: updatedBalls,
        lastShot: plannedShot,
        updatedAt: Date.now(),
      };
      poolStateRef.current = shootingState;
      lastCommittedVersionRef.current = nextVersion;
      void onCommitPoolState(shootingState);
      triggerLocalShot(plannedShot);
    };

    const startDelay = window.setTimeout(() => {
      if (!cancelled) {
        rafId = requestAnimationFrame(animateAi);
      }
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(startDelay);
      cancelAnimationFrame(rafId);
    };
  }, [
    showPreMatchSetup,
    isSolo,
    roomPoolState,
    isAiTurn,
    isSimulating,
    onCommitPoolState,
    triggerLocalShot,
  ]);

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
      if (
        !state ||
        state.turnSeat !== localSeat ||
        (!state.ballInHand && !(state.isBreakShot && state.shotCount === 0))
      ) {
        return;
      }
      const nextVersion = Math.max(state.stateVersion, lastCommittedVersionRef.current) + 1;
      const updatedBalls = state.balls.map((b) =>
        b.id === 0 ? { ...b, x, y, pocketed: false } : b,
      );
      const nextState: PoolState = {
        ...state,
        stateVersion: nextVersion,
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
      };
      poolStateRef.current = nextState;
      lastCommittedVersionRef.current = nextVersion;
      void onCommitPoolState(nextState);
    },
    [localSeat, onCommitPoolState],
  );

  // Confirm post-foul Ball-in-Hand placement cleanly -> unlocks cue stick & aiming without firing!
  const handleConfirmBallInHand = useCallback(() => {
    const state = poolStateRef.current;
    if (!state || !state.ballInHand || state.isBreakShot || state.turnSeat !== localSeat) return;
    if (!renderStateRef.current.ballInHandPlacementValid) return;

    const cue = renderStateRef.current.balls.find((b) => b.id === 0);
    const desiredX = cue ? cue.x : 220;
    const desiredY = cue ? cue.y : 230;
    const finalPos = isCueBallPlacementValid(renderStateRef.current.balls, desiredX, desiredY, false)
      ? { x: Math.round(desiredX * 100) / 100, y: Math.round(desiredY * 100) / 100 }
      : findSafeCueBallPlacement(renderStateRef.current.balls, desiredX, desiredY, false);

    const confirmed = confirmPoolBallInHandPlacement(
      state,
      localSeat,
      finalPos.x,
      finalPos.y,
      renderStateRef.current.aimAngle,
      Date.now(),
    );
    if (!confirmed) return;

    const nextVersion = Math.max(confirmed.stateVersion, lastCommittedVersionRef.current + 1);
    const nextState: PoolState = {
      ...confirmed,
      stateVersion: nextVersion,
    };

    if (cue) {
      cue.x = finalPos.x;
      cue.y = finalPos.y;
      cue.prevX = finalPos.x;
      cue.prevY = finalPos.y;
      cue.vx = 0;
      cue.vy = 0;
      cue.pocketed = false;
      cue.pocketing = false;
    }

    poolStateRef.current = nextState;
    lastCommittedVersionRef.current = nextVersion;
    renderStateRef.current.ballInHand = false;
    renderStateRef.current.ballInHandBehindHeadString = false;
    renderStateRef.current.ballInHandPlacementValid = true;
    renderStateRef.current.showCue = true;
    renderStateRef.current.canInteract = true;
    setBallInHandPlacementValid(true);
    void onCommitPoolState(nextState);
  }, [localSeat, onCommitPoolState]);

  // Desktop keyboard shortcut: Enter or Space confirms valid Ball-in-Hand placement cleanly
  useEffect(() => {
    if (!isPostFoulBallInHand || !ballInHandPlacementValid) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ' && e.code !== 'Space') return;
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
      handleConfirmBallInHand();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPostFoulBallInHand, ballInHandPlacementValid, handleConfirmBallInHand]);

  const handleCallPocket = useCallback(
    (pocketIndex: number) => {
      const state = poolStateRef.current;
      if (!state || !isMyTurn || isSimulatingRef.current) return;
      renderStateRef.current.calledPocketId = pocketIndex;
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(6);
      }
      const nextVersion = Math.max(state.stateVersion, lastCommittedVersionRef.current) + 1;
      const nextState: PoolState = {
        ...state,
        stateVersion: nextVersion,
        calledPocketId: pocketIndex,
        updatedAt: Date.now(),
      };
      poolStateRef.current = nextState;
      lastCommittedVersionRef.current = nextVersion;
      void onCommitPoolState(nextState);
    },
    [isMyTurn, onCommitPoolState],
  );

  const fireLocalPlayerShot = useCallback(
    (power: number) => {
      const state = poolStateRef.current;
      if (!state || !isMyTurn || isSimulatingRef.current) return;
      if (state.ballInHand && !state.isBreakShot) {
        // Confirm placement first before firing!
        renderStateRef.current.power = 0;
        setPowerDisplay(0);
        setIsChargingPower(false);
        return;
      }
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

      // Active shooter (Host OR Guest) commits `shootingState` directly & atomically resolves on settle!
      const nextVersion = Math.max(state.stateVersion, lastCommittedVersionRef.current) + 1;
      const updatedBalls = state.balls.map((b) =>
        b.id === 0 ? { ...b, x: cue.x, y: cue.y, pocketed: false } : b,
      );
      const shootingState: PoolState = {
        ...state,
        stateVersion: nextVersion,
        phase: 'SHOOTING',
        ballInHand: false,
        calledPocketId: shot.calledPocketId ?? state.calledPocketId ?? null,
        balls: updatedBalls,
        lastShot: shot,
        updatedAt: nowMs,
      };
      poolStateRef.current = shootingState;
      lastCommittedVersionRef.current = nextVersion;
      void onCommitPoolState(shootingState);
      triggerLocalShot(shot);
    },
    [
      isMyTurn,
      localSeat,
      localMustCallPocket,
      onCommitPoolState,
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
    const local = getLocalPointerCoords(clientX, clientY, track, isCssRotated90);
    const logicalW = track.clientWidth || track.getBoundingClientRect().width || 1;
    const logicalH = track.clientHeight || track.getBoundingClientRect().height || 1;
    if (isPortrait) {
      const rawRatio = Math.max(0, Math.min(1, local.x / Math.max(1, logicalW)));
      return applyPoolPowerCurve(rawRatio, true);
    }
    const deltaY = local.y - powerStartCoordRef.current;
    const dragSpan = Math.max(110, logicalH * 0.8);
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
    if (!isMyTurn || isSimulatingRef.current || isPostFoulBallInHand) return;
    if (localMustCallPocket && (renderStateRef.current.calledPocketId ?? roomPoolState?.calledPocketId ?? null) === null) {
      showToast(t.poolCallPocketPrompt, 'gold');
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    powerDraggingRef.current = true;
    const track = powerTrackRef.current;
    const local = track
      ? getLocalPointerCoords(e.clientX, e.clientY, track, isCssRotated90)
      : { x: e.clientX, y: e.clientY };
    powerStartCoordRef.current = isPortrait ? local.x : local.y;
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

  // Direct on-canvas 3D cue pull-back handlers (works alongside Left Vertical Power Slider)
  const handleDirectCuePowerChange = useCallback(
    (nextPower: number) => {
      if (!isMyTurn || isSimulatingRef.current || isPostFoulBallInHand) return;
      renderStateRef.current.power = nextPower;
      setPowerDisplay(nextPower);
      setIsChargingPower(nextPower > 0.005);
      broadcastAimThrottled(renderStateRef.current.aimAngle, nextPower);
    },
    [isMyTurn, isPostFoulBallInHand, broadcastAimThrottled],
  );

  const handleDirectCuePowerRelease = useCallback(
    (finalPower: number) => {
      setIsChargingPower(false);
      fireLocalPlayerShot(finalPower);
    },
    [fireLocalPlayerShot],
  );

  const handleSelectCueDesign = useCallback((cueId: PoolCueId) => {
    setSelectedCueId(cueId);
    renderStateRef.current.cueId = cueId;
    saveSelectedPoolCueId(cueId);
  }, []);

  // Compute remaining group counts for compact Player 1 & Player 2 group pills
  const p1Group: PoolBallGroup | null = roomPoolState?.groups[String(seat0)] ?? null;
  const p2Group: PoolBallGroup | null = roomPoolState?.groups[String(seat1)] ?? null;

  const p1RemainingCount = useMemo(() => {
    if (!roomPoolState || !p1Group) return 7;
    const rem = getRemainingGroupBallIds(roomPoolState.balls, p1Group);
    return rem.filter((id) => !livePocketedIds.includes(id)).length;
  }, [roomPoolState, p1Group, livePocketedIds]);

  const p2RemainingCount = useMemo(() => {
    if (!roomPoolState || !p2Group) return 7;
    const rem = getRemainingGroupBallIds(roomPoolState.balls, p2Group);
    return rem.filter((id) => !livePocketedIds.includes(id)).length;
  }, [roomPoolState, p2Group, livePocketedIds]);

  const handlePlayerPillClick = (seat: RoomSeatIndex, name: string, e: React.MouseEvent) => {
    if (seat === localSeat) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setThrowTarget({ seat, name, rect });
  };

  const handleRematch = () => {
    if (!roomPoolState) return;
    if (canAuthoritate) {
      void onStartPool({
        guideEnabled: Boolean(roomPoolState.enableAimGuide ?? roomPoolState.guideEnabled),
        enableAimGuide: Boolean(roomPoolState.enableAimGuide ?? roomPoolState.guideEnabled),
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
        guideEnabled: Boolean(roomPoolState.enableAimGuide ?? roomPoolState.guideEnabled),
        enableAimGuide: Boolean(roomPoolState.enableAimGuide ?? roomPoolState.guideEnabled),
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
      <div className="h-full w-full flex items-center justify-center bg-[#0F1D2F] text-[#F8E7B9]">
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

  const p1Muted =
    !isSolo &&
    (seat0 === localSeat
      ? micMuted || !hasLocalMic
      : Boolean(roomPlayers.find((p) => p.seat === seat0)?.micMuted));
  const p2Muted =
    !isSolo &&
    (seat1 === localSeat
      ? micMuted || !hasLocalMic
      : Boolean(roomPlayers.find((p) => p.seat === seat1)?.micMuted));

  const renderGroupPill = (
    group: PoolBallGroup | null,
    remainingCount: number,
    testId: string,
  ) => {
    const model = buildPoolGroupPill(group, remainingCount, lang);
    const pillClasses =
      model.kind === 'eight'
        ? 'bg-[#1F2937] border-[#F5C76B]/75 text-[#FCE588]'
        : model.kind === 'solids'
          ? 'bg-[#1D3554]/90 border-[#F59E0B]/55 text-[#FDE68A]'
          : model.kind === 'stripes'
            ? 'bg-[#1D3554]/90 border-[#60A5FA]/55 text-[#DBEAFE]'
            : 'bg-[#0B1727]/85 border-[#D4A43C]/35 text-[#CBD5E1]';

    return (
      <span
        data-testid={testId}
        data-group-kind={model.kind}
        className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full border leading-none whitespace-nowrap max-w-full ${pillClasses}`}
      >
        {model.kind === 'solids' && (
          <span
            aria-hidden="true"
            className="w-2.5 h-2.5 rounded-full shrink-0 bg-gradient-to-br from-[#FBBF24] to-[#DC2626] border border-white/40 shadow-[inset_0_1px_1px_rgba(255,255,255,0.55)]"
          />
        )}
        {model.kind === 'stripes' && (
          <span
            aria-hidden="true"
            className="relative w-3 h-2.5 rounded-full shrink-0 bg-[#FFFDF8] border border-white/60 overflow-hidden inline-flex items-center justify-center"
          >
            <span className="w-full h-[4px] bg-[#2563EB]" />
          </span>
        )}
        <span className="truncate">{model.label}</span>
      </span>
    );
  };

  const displayedReturnBalls =
    livePocketedIds.length >= roomPoolState.pocketedOrder.length
      ? livePocketedIds
      : roomPoolState.pocketedOrder;

  const handleToggleBigScreen = () => {
    if (isMobilePortraitViewport) {
      void toggleLandscapeMode();
    } else {
      void togglePoolFullscreen();
    }
  };
  const bigScreenTooltip = isMobilePortraitViewport
    ? isLandscapeBigScreen
      ? t.landscapeExitRotate
      : t.landscapeEnterRotate
    : isPoolFullscreen
      ? t.poolFullscreenExit
      : t.poolFullscreenEnter;

  const activeTurnName = roomPoolState.turnSeat === seat0 ? name0 : name1;
  const compactLandscapeHud =
    isPoolFullscreen || isCssRotated90 || (!isPortrait && logicalHeight < 460);

  return (
    <div
      data-testid="pool-game-view"
      data-orientation={isPortrait ? 'portrait' : 'landscape'}
      data-fullscreen={isPoolFullscreen ? 'true' : 'false'}
      data-cue-id={selectedCueId}
      data-turn-seat={String(roomPoolState.turnSeat)}
      data-shot-count={String(roomPoolState.shotCount)}
      data-phase={roomPoolState.phase}
      data-is-my-turn={isMyTurn ? 'true' : 'false'}
      data-ball-in-hand={roomPoolState.ballInHand ? 'true' : 'false'}
      data-is-simulating={isSimulating ? 'true' : 'false'}
      onPointerDownCapture={unlockPoolAudio}
      className={`${
        isPoolFullscreen && !isCssRotated90
          ? 'fixed inset-0 z-40 h-[100dvh] w-[100dvw]'
          : 'relative h-full w-full'
      } overflow-hidden select-none overscroll-none bg-gradient-to-b from-[#0F1D2F] via-[#152840] to-[#0B1624] text-[#F8F3E6] flex flex-col`}
    >
      {/* ==================== LUXURY MIDNIGHT NAVY & GOLD TOP HUD ==================== */}
      {isPoolFullscreen && !isCssRotated90 ? (
        <header
          data-testid="pool-fullscreen-hud"
          className="absolute top-0 inset-x-0 z-30 min-h-[46px] sm:min-h-[50px] backdrop-blur-md bg-[#0E1C2E]/90 border-b border-[#D4A43C]/45 shadow-[0_6px_18px_rgba(2,8,16,0.55)] flex items-center justify-between gap-2 w-full px-2 sm:px-3 pt-[env(safe-area-inset-top)] pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] py-1"
        >
          {/* Left: Compact Lobby Back + Sleek 2-Row Player 1 Card */}
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            {(isHost || isSolo) && (
              <button
                type="button"
                data-testid="pool-back-lobby-btn"
                onClick={onReturnToRoomMenu}
                aria-label={t.backToRoomMenu}
                className="w-8 h-8 rounded-full bg-[#152840] hover:bg-[#1E3756] border border-[#D4A43C]/50 shadow-xs inline-flex items-center justify-center text-[#F8E7B9] shrink-0 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" />
              </button>
            )}

            <button
              type="button"
              data-testid="pool-player1-pill"
              data-reaction-target={`seat-${seat0}`}
              onClick={(e) => handlePlayerPillClick(seat0, name0, e)}
              className={`flex items-center gap-2 px-2.5 py-1 rounded-2xl bg-[#13253C]/95 border transition-all min-w-0 max-w-[210px] ${
                seat0 !== localSeat ? 'cursor-pointer hover:scale-[1.02]' : 'cursor-default'
              } ${
                p1Active
                  ? 'border-[#F5C76B] ring-2 ring-[#F5C76B]/40 shadow-[0_0_16px_rgba(245,199,107,0.32)]'
                  : 'border-[#D4A43C]/35 opacity-85'
              }`}
            >
              <div className="relative shrink-0 scale-[0.84] -mx-0.5">
                <ShotClockAvatarRing
                  active={p1Active}
                  enabled={shotClockEnabled}
                  remainingSec={clockRemainingSec}
                  durationSec={shotClockDuration}
                />
                <PoolChibiAvatar variant="coral" initial={name0} active={p1Active} />
                {p1Speaking && (
                  <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#22C55E] border border-white" />
                )}
              </div>
              <div className="flex flex-col items-start gap-0.5 min-w-0">
                <div className="flex items-center gap-1 min-w-0 max-w-full">
                  <span className="text-[11px] font-extrabold text-[#FDF6E3] truncate leading-tight">
                    {name0}
                  </span>
                  {p1Muted ? (
                    <MicOff className="w-3 h-3 text-[#FCA5A5] shrink-0" aria-hidden="true" />
                  ) : p1Speaking ? (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E] shrink-0 animate-pulse" />
                  ) : null}
                </div>
                {renderGroupPill(p1Group, p1RemainingCount, 'pool-p1-group-pill')}
              </div>
            </button>
          </div>

          {/* Center: Unobstructed Gold-Emblem Turn & Shot Timer Badge + Live Pot Indicator */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div
              data-testid="pool-center-timer-badge"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gradient-to-b from-[#1D3554] to-[#0F2036] border border-[#D4A43C]/70 text-[#FCE7A8] shadow-[0_3px_12px_rgba(0,0,0,0.4)]"
            >
              <Clock className="w-3 h-3 text-[#F5C76B]" />
              <span className="text-[10.5px] font-black tabular-nums whitespace-nowrap">
                {shotClockEnabled ? `${Math.ceil(clockRemainingSec)}s` : activeTurnName}
              </span>
            </div>
            <LivePotBadge activeStake={activeStake} compact />
          </div>

          {/* Right: Sleek 2-Row Player 2 Card + Mic + Audio + Cue Rack + Spin + Exit Fullscreen */}
          <div className="flex items-center justify-end gap-1.5 min-w-0 flex-1">
            <button
              type="button"
              data-testid="pool-player2-pill"
              data-reaction-target={`seat-${seat1}`}
              onClick={(e) => handlePlayerPillClick(seat1, name1, e)}
              className={`flex items-center gap-2 px-2.5 py-1 rounded-2xl bg-[#13253C]/95 border transition-all min-w-0 max-w-[210px] ${
                seat1 !== localSeat ? 'cursor-pointer hover:scale-[1.02]' : 'cursor-default'
              } ${
                p2Active
                  ? 'border-[#F5C76B] ring-2 ring-[#F5C76B]/40 shadow-[0_0_16px_rgba(245,199,107,0.32)]'
                  : 'border-[#D4A43C]/35 opacity-85'
              }`}
            >
              <div className="flex flex-col items-end gap-0.5 min-w-0">
                <div className="flex items-center gap-1 min-w-0 max-w-full">
                  {p2Muted ? (
                    <MicOff className="w-3 h-3 text-[#FCA5A5] shrink-0" aria-hidden="true" />
                  ) : p2Speaking ? (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E] shrink-0 animate-pulse" />
                  ) : null}
                  <span className="text-[11px] font-extrabold text-[#FDF6E3] truncate leading-tight">
                    {name1}
                  </span>
                </div>
                {renderGroupPill(p2Group, p2RemainingCount, 'pool-p2-group-pill')}
              </div>
              <div className="relative shrink-0 scale-[0.84] -mx-0.5">
                <ShotClockAvatarRing
                  active={p2Active}
                  enabled={shotClockEnabled}
                  remainingSec={clockRemainingSec}
                  durationSec={shotClockDuration}
                />
                <PoolChibiAvatar variant="sky" initial={name1} active={p2Active} />
                {p2Speaking && (
                  <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#22C55E] border border-white" />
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
                    ? 'bg-[#3B1722] border-[#F87171]/60 text-[#FCA5A5]'
                    : localAudioLevel > 0.12
                      ? 'bg-[#10382B] border-[#34D399] text-[#6EE7B7] ring-2 ring-[#34D399]/35'
                      : 'bg-[#152840] border-[#D4A43C]/45 text-[#6EE7B7]'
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

            <button
              type="button"
              data-testid="pool-cue-selector-btn"
              onClick={() => setCueModalOpen(true)}
              aria-label={t.poolCueSelectorBtn}
              title={t.poolCueSelectorBtn}
              className="h-8 px-2.5 rounded-full bg-[#152840] hover:bg-[#1E3756] border border-[#D4A43C]/60 text-[#F8E7B9] inline-flex items-center gap-1 text-[10.5px] font-extrabold shrink-0 cursor-pointer transition-colors"
            >
              <Wand2 className="w-3.5 h-3.5 text-[#F5C76B]" />
              <span className="hidden md:inline">{t.poolCueSelectorBtn}</span>
            </button>

            {!isPortrait && (
              <button
                type="button"
                data-testid="pool-spin-btn"
                onClick={() => setSpinOpen((prev) => !prev)}
                aria-label={t.poolSpinAria}
                className={`relative w-8 h-8 rounded-full border-2 shrink-0 cursor-pointer transition-transform hover:scale-105 ${
                  spinOpen ? 'border-[#F5C76B] ring-2 ring-[#F5C76B]/45' : 'border-[#D4A43C]/60'
                }`}
                style={{
                  background:
                    'radial-gradient(circle at 34% 28%, #FFFFFF 0%, #FAF4E8 64%, #DDD4C3 100%)',
                  boxShadow:
                    '0 3px 10px rgba(0,0,0,0.45), inset 0 -2px 4px rgba(120,104,84,0.2)',
                }}
              >
                <span
                  className="pointer-events-none absolute w-2 h-2 -ml-1 -mt-1 rounded-full bg-[#DC2626] border border-white shadow-xs"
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
              onClick={handleToggleBigScreen}
              aria-label={bigScreenTooltip}
              title={bigScreenTooltip}
              className="w-8 h-8 rounded-full bg-[#152840] hover:bg-[#1E3756] border border-[#D4A43C]/65 shadow-[0_3px_10px_rgba(0,0,0,0.4)] inline-flex items-center justify-center text-[#F8E7B9] shrink-0 cursor-pointer transition-transform active:scale-95"
            >
              <PoolFullscreenIcon isFullscreen={true} className="w-4 h-4 text-[#F8E7B9]" />
            </button>
          </div>
        </header>
      ) : (
      <header
        data-testid="pool-top-hud"
        className={`shrink-0 w-full z-20 ${
          isPortrait
            ? 'px-2 pt-[max(0.35rem,env(safe-area-inset-top))] pb-1'
            : compactLandscapeHud
              ? 'px-1.5 pt-1 pb-0.5'
              : 'px-2.5 sm:px-4 pt-2 pb-1'
        }`}
      >
        {/* DESKTOP & LANDSCAPE BIG-SCREEN SINGLE-ROW LUXURY BAR */}
        {!isPortrait && (
          <div className={`flex items-center justify-between ${compactLandscapeHud ? 'gap-1' : 'gap-2'}`}>
          {/* Left: Back to Lobby + Gold-Framed Player 1 Card */}
          <div className={`flex items-center ${compactLandscapeHud ? 'gap-1' : 'gap-1.5 sm:gap-2'} min-w-0`}>
            {(isHost || isSolo) && (
              <button
                type="button"
                data-testid="pool-back-lobby-btn"
                onClick={onReturnToRoomMenu}
                aria-label={t.backToRoomMenu}
                className={`${
                  compactLandscapeHud ? 'w-7 h-7' : 'w-9 h-9 sm:w-10 sm:h-10'
                } rounded-full bg-[#14263D] hover:bg-[#1D3554] border border-[#D4A43C]/50 shadow-[0_4px_14px_rgba(2,8,16,0.45)] inline-flex items-center justify-center text-[#F8E7B9] shrink-0 cursor-pointer transition-colors`}
              >
                <ArrowLeft className={`${compactLandscapeHud ? 'w-3.5 h-3.5' : 'w-4 h-4'} rtl:rotate-180`} />
              </button>
            )}

            {/* Player 1 Sleek 2-Row Card */}
            <button
              type="button"
              data-testid="pool-player1-pill"
              data-reaction-target={`seat-${seat0}`}
              onClick={(e) => handlePlayerPillClick(seat0, name0, e)}
              className={`group flex items-center ${
                compactLandscapeHud ? 'gap-1 px-1.5 py-0.5 rounded-xl max-w-[152px]' : 'gap-2 px-3 py-1.5 rounded-2xl max-w-[230px]'
              } bg-gradient-to-b from-[#172C47] to-[#0E1E32] border transition-all min-w-0 ${
                seat0 !== localSeat ? 'cursor-pointer hover:scale-[1.02]' : 'cursor-default'
              } ${
                p1Active
                  ? 'border-[#F5C76B] ring-2 ring-[#F5C76B]/35 shadow-[0_0_20px_rgba(245,199,107,0.32)]'
                  : 'border-[#D4A43C]/35 shadow-[0_4px_12px_rgba(2,8,16,0.4)] opacity-85'
              }`}
            >
              <div className={`relative shrink-0 ${compactLandscapeHud ? 'scale-[0.76] -mx-1' : ''}`}>
                <ShotClockAvatarRing
                  active={p1Active}
                  enabled={shotClockEnabled}
                  remainingSec={clockRemainingSec}
                  durationSec={shotClockDuration}
                />
                <PoolChibiAvatar variant="coral" initial={name0} active={p1Active} />
                {p1Speaking && (
                  <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#22C55E] border-2 border-[#0E1E32]" />
                )}
              </div>
              <div className={`flex flex-col items-start ${compactLandscapeHud ? 'gap-0.5' : 'gap-1'} min-w-0`}>
                <div className="flex items-center gap-1 min-w-0 max-w-full">
                  {p1Active && (
                    <span
                      data-testid="pool-p1-turn-dot"
                      className="w-1.5 h-1.5 rounded-full bg-[#F5C76B] ring-2 ring-[#F5C76B]/35 animate-pulse shrink-0"
                    />
                  )}
                  <span className={`${compactLandscapeHud ? 'text-[10.5px]' : 'text-xs'} font-extrabold text-[#FDF7E7] truncate leading-tight`}>
                    {name0}
                  </span>
                  {p1Muted ? (
                    <MicOff className="w-3 h-3 text-[#FCA5A5] shrink-0" aria-hidden="true" />
                  ) : p1Speaking ? (
                    <Mic className="w-3 h-3 text-[#4ADE80] shrink-0" aria-hidden="true" />
                  ) : null}
                </div>
                {renderGroupPill(p1Group, p1RemainingCount, 'pool-p1-group-pill')}
              </div>
            </button>
          </div>

          {/* Center: Unobstructed Gold-Emblem Turn / Shot Timer Badge + Live Pot Indicator */}
          <div className="flex flex-col items-center justify-center shrink-0 px-0.5">
            {!compactLandscapeHud && (
              <div className="hidden lg:block scale-[0.84] -my-1.5">
                <TitritLogo3D size="sm" animated={false} />
              </div>
            )}
            <div className="flex items-center gap-1">
              <div
                data-testid="pool-center-timer-badge"
                className={`inline-flex items-center gap-1 ${
                  compactLandscapeHud ? 'px-2 py-0.5' : 'px-3 py-1'
                } rounded-full border shadow-[0_4px_14px_rgba(0,0,0,0.45)] ${
                  shotClockEnabled && clockRemainingSec <= 5
                    ? 'bg-[#3D1520] border-[#F87171]/80 text-[#FECACA]'
                    : 'bg-gradient-to-b from-[#1D3554] to-[#0E1D31] border-[#D4A43C]/75 text-[#FCE7A8]'
                }`}
              >
                <Clock className={`${compactLandscapeHud ? 'w-3 h-3' : 'w-3.5 h-3.5'} text-[#F5C76B] shrink-0`} />
                {shotClockEnabled && (
                  <span
                    data-testid="pool-shot-clock-sec"
                    className={`${compactLandscapeHud ? 'text-[10px]' : 'text-[11px]'} font-black tabular-nums`}
                  >
                    {Math.ceil(clockRemainingSec)}s
                  </span>
                )}
                <span className={`${compactLandscapeHud ? 'text-[10px] max-w-[68px]' : 'hidden sm:inline text-[10.5px] max-w-[96px]'} font-extrabold text-[#F8E7B9] truncate`}>
                  {activeTurnName}
                </span>
              </div>
              <LivePotBadge activeStake={activeStake} compact />
            </div>
          </div>

          {/* Right: Sleek 2-Row Player 2 Card + Voice/Audio + Rules + Cue Selector + Spin Dial + Rotate/Fullscreen */}
          <div className={`flex items-center justify-end ${compactLandscapeHud ? 'gap-1' : 'gap-1.5 sm:gap-2'} min-w-0`}>
            <button
              type="button"
              data-testid="pool-player2-pill"
              data-reaction-target={`seat-${seat1}`}
              onClick={(e) => handlePlayerPillClick(seat1, name1, e)}
              className={`group flex items-center ${
                compactLandscapeHud ? 'gap-1 px-1.5 py-0.5 rounded-xl max-w-[152px]' : 'gap-2 px-3 py-1.5 rounded-2xl max-w-[230px]'
              } bg-gradient-to-b from-[#172C47] to-[#0E1E32] border transition-all min-w-0 ${
                seat1 !== localSeat ? 'cursor-pointer hover:scale-[1.02]' : 'cursor-default'
              } ${
                p2Active
                  ? 'border-[#F5C76B] ring-2 ring-[#F5C76B]/35 shadow-[0_0_20px_rgba(245,199,107,0.32)]'
                  : 'border-[#D4A43C]/35 shadow-[0_4px_12px_rgba(2,8,16,0.4)] opacity-85'
              }`}
            >
              <div className={`flex flex-col items-end ${compactLandscapeHud ? 'gap-0.5' : 'gap-1'} min-w-0`}>
                <div className="flex items-center gap-1 min-w-0 max-w-full">
                  {p2Muted ? (
                    <MicOff className="w-3 h-3 text-[#FCA5A5] shrink-0" aria-hidden="true" />
                  ) : p2Speaking ? (
                    <Mic className="w-3 h-3 text-[#4ADE80] shrink-0" aria-hidden="true" />
                  ) : null}
                  <span className={`${compactLandscapeHud ? 'text-[10.5px]' : 'text-xs'} font-extrabold text-[#FDF7E7] truncate leading-tight`}>
                    {name1}
                  </span>
                  {p2Active && (
                    <span
                      data-testid="pool-p2-turn-dot"
                      className="w-1.5 h-1.5 rounded-full bg-[#F5C76B] ring-2 ring-[#F5C76B]/35 animate-pulse shrink-0"
                    />
                  )}
                </div>
                {renderGroupPill(p2Group, p2RemainingCount, 'pool-p2-group-pill')}
              </div>
              <div className={`relative shrink-0 ${compactLandscapeHud ? 'scale-[0.76] -mx-1' : ''}`}>
                <ShotClockAvatarRing
                  active={p2Active}
                  enabled={shotClockEnabled}
                  remainingSec={clockRemainingSec}
                  durationSec={shotClockDuration}
                />
                <PoolChibiAvatar variant="sky" initial={name1} active={p2Active} />
                {p2Speaking && (
                  <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#22C55E] border-2 border-[#0E1E32]" />
                )}
              </div>
            </button>

            {!isSolo && (
              <button
                type="button"
                data-testid="pool-mic-btn"
                onClick={voiceStatus === 'blocked-failed' ? onRetryVoiceCall : onToggleMic}
                aria-label={micMuted ? t.micMuted : t.micActive}
                className={`${
                  compactLandscapeHud ? 'h-7 px-1.5' : 'h-9 sm:h-10 px-2.5'
                } rounded-full border shadow-[0_4px_12px_rgba(0,0,0,0.4)] inline-flex items-center gap-1 shrink-0 cursor-pointer transition-all touch-manipulation ${
                  micMuted || !hasLocalMic
                    ? 'bg-[#3B1722] border-[#F87171]/60 text-[#FCA5A5]'
                    : localAudioLevel > 0.12
                      ? 'bg-[#10382B] border-[#34D399] text-[#6EE7B7] ring-2 ring-[#34D399]/35'
                      : 'bg-[#14263D] border-[#D4A43C]/45 text-[#6EE7B7]'
                }`}
              >
                {micMuted || !hasLocalMic ? (
                  <MicOff className={`${compactLandscapeHud ? 'w-3.5 h-3.5' : 'w-4 h-4'}`} />
                ) : (
                  <>
                    <Mic className={`${compactLandscapeHud ? 'w-3.5 h-3.5' : 'w-4 h-4'}`} />
                    <LocalSpeakingBars
                      level={localAudioLevel}
                      muted={micMuted}
                      hasMic={hasLocalMic}
                    />
                  </>
                )}
              </button>
            )}

            <AudioSettingsPopover triggerTestId="pool-audio-btn" size={compactLandscapeHud ? 'sm' : 'md'} />

            <button
              type="button"
              data-testid="pool-rules-btn"
              onClick={() => setRulesOpen(true)}
              aria-label={t.poolRulesTitle}
              className={`${
                compactLandscapeHud ? 'w-7 h-7' : 'w-9 h-9 sm:w-10 sm:h-10'
              } rounded-full bg-[#14263D] hover:bg-[#1D3554] border border-[#D4A43C]/50 shadow-[0_4px_12px_rgba(0,0,0,0.4)] inline-flex items-center justify-center text-[#F8E7B9] shrink-0 cursor-pointer transition-colors`}
            >
              <BookOpen className={`${compactLandscapeHud ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#F5C76B]`} />
            </button>

            {/* Cue Rack Selector Button */}
            <button
              type="button"
              data-testid="pool-cue-selector-btn"
              onClick={() => setCueModalOpen(true)}
              aria-label={t.poolCueSelectorBtn}
              title={t.poolCueSelectorBtn}
              className={`${
                compactLandscapeHud ? 'w-7 h-7 px-0 justify-center' : 'h-9 sm:h-10 px-2.5 sm:px-3 gap-1.5'
              } rounded-full bg-gradient-to-b from-[#1E3756] to-[#13253C] hover:from-[#264469] hover:to-[#18304D] border border-[#D4A43C]/70 shadow-[0_4px_14px_rgba(0,0,0,0.42)] inline-flex items-center text-[11px] font-extrabold text-[#FCE7A8] shrink-0 cursor-pointer transition-all active:scale-95`}
            >
              <Wand2 className="w-3.5 h-3.5 text-[#F5C76B] shrink-0" />
              {!compactLandscapeHud && (
                <span className="hidden xl:inline whitespace-nowrap">{t.poolCueSelectorBtn}</span>
              )}
            </button>

            {/* Top-Right Glossy White Cue-Ball Spin Dial (Single Red Dot) */}
            <button
              type="button"
              data-testid="pool-spin-btn"
              onClick={() => setSpinOpen((prev) => !prev)}
              aria-label={t.poolSpinAria}
              className={`relative ${
                compactLandscapeHud ? 'w-7 h-7' : 'w-9 h-9 sm:w-10 sm:h-10'
              } rounded-full border-2 shrink-0 cursor-pointer transition-transform hover:scale-105 ${
                spinOpen ? 'border-[#F5C76B] ring-2 ring-[#F5C76B]/45' : 'border-[#D4A43C]/65'
              }`}
              style={{
                background:
                  'radial-gradient(circle at 34% 28%, #FFFFFF 0%, #FAF4E8 64%, #DDD4C3 100%)',
                boxShadow:
                  '0 4px 14px rgba(0,0,0,0.48), inset 0 -3px 5px rgba(120,104,84,0.22)',
              }}
            >
              <span
                className="pointer-events-none absolute w-2 h-2 -ml-1 -mt-1 rounded-full bg-[#DC2626] border border-white shadow-xs"
                style={{
                  left: `${50 + spinX * 36}%`,
                  top: `${50 - spinY * 36}%`,
                }}
              />
            </button>

            {/* Landscape Rotate (mobile portrait) / Fullscreen Toggle (desktop) */}
            <button
              type="button"
              data-testid="pool-fullscreen-btn"
              onClick={handleToggleBigScreen}
              aria-label={bigScreenTooltip}
              title={bigScreenTooltip}
              className={`${
                compactLandscapeHud ? 'w-7 h-7' : 'w-9 h-9 sm:w-10 sm:h-10'
              } rounded-full bg-[#14263D] hover:bg-[#1D3554] border border-[#D4A43C]/60 shadow-[0_4px_12px_rgba(0,0,0,0.42)] inline-flex items-center justify-center text-[#F8E7B9] shrink-0 cursor-pointer transition-all hover:scale-105 active:scale-95`}
            >
              {isMobilePortraitViewport ? (
                <RotateCw className={`${compactLandscapeHud ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#F5C76B]`} />
              ) : (
                <PoolFullscreenIcon isFullscreen={false} className={`${compactLandscapeHud ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#F8E7B9]`} />
              )}
            </button>
          </div>
          </div>
        )}

        {/* COMPACT PORTRAIT TOP HUD (Shown only if mobile user explicitly exits Landscape Mode) */}
        {isPortrait && (
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 shrink-0">
                {(isHost || isSolo) && (
                  <button
                    type="button"
                    data-testid="pool-back-lobby-btn-mobile"
                    onClick={onReturnToRoomMenu}
                    aria-label={t.backToRoomMenu}
                    className="w-8 h-8 rounded-full bg-[#14263D] border border-[#D4A43C]/50 shadow-xs inline-flex items-center justify-center text-[#F8E7B9] shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
                  </button>
                )}
              </div>

              <div className="flex items-center justify-center gap-1 min-w-0">
                <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#14263D] border border-[#D4A43C]/65 text-[#FCE7A8] text-[10px] font-black">
                  <Clock className="w-3 h-3 text-[#F5C76B]" />
                  <span>{shotClockEnabled ? `${Math.ceil(clockRemainingSec)}s` : activeTurnName}</span>
                </div>
                <LivePotBadge activeStake={activeStake} compact />
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {!isSolo && (
                  <button
                    type="button"
                    data-testid="pool-mic-btn-mobile"
                    onClick={voiceStatus === 'blocked-failed' ? onRetryVoiceCall : onToggleMic}
                    aria-label={micMuted ? t.micMuted : t.micActive}
                    className={`h-8 px-2 rounded-full border shadow-xs inline-flex items-center gap-1 shrink-0 touch-manipulation ${
                      micMuted || !hasLocalMic
                        ? 'bg-[#3B1722] border-[#F87171]/60 text-[#FCA5A5]'
                        : localAudioLevel > 0.12
                          ? 'bg-[#10382B] border-[#34D399] text-[#6EE7B7] ring-2 ring-[#34D399]/35'
                          : 'bg-[#14263D] border-[#D4A43C]/45 text-[#6EE7B7]'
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
                  data-testid="pool-cue-selector-btn-mobile"
                  onClick={() => setCueModalOpen(true)}
                  aria-label={t.poolCueSelectorBtn}
                  className="w-8 h-8 rounded-full bg-[#14263D] border border-[#D4A43C]/60 shadow-xs inline-flex items-center justify-center text-[#F5C76B] shrink-0"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  data-testid="pool-rules-btn-mobile"
                  onClick={() => setRulesOpen(true)}
                  aria-label={t.poolRulesTitle}
                  className="w-8 h-8 rounded-full bg-[#14263D] border border-[#D4A43C]/50 shadow-xs inline-flex items-center justify-center text-[#F5C76B] shrink-0"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  data-testid="pool-fullscreen-btn-mobile"
                  onClick={handleToggleBigScreen}
                  aria-label={bigScreenTooltip}
                  title={bigScreenTooltip}
                  className="w-8 h-8 rounded-full bg-[#14263D] border border-[#D4A43C]/65 shadow-xs inline-flex items-center justify-center text-[#F5C76B] shrink-0"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 w-full">
              <button
                type="button"
                data-testid="pool-player1-pill-mobile"
                data-reaction-target={`seat-${seat0}`}
                onClick={(e) => handlePlayerPillClick(seat0, name0, e)}
                className={`flex-1 flex items-center gap-1.5 px-2 py-1 rounded-2xl bg-[#13253C] border min-w-0 ${
                  p1Active
                    ? 'border-[#F5C76B] ring-2 ring-[#F5C76B]/30 shadow-[0_0_12px_rgba(245,199,107,0.28)]'
                    : 'border-[#D4A43C]/35 opacity-85'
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
                    <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#22C55E] border-2 border-[#13253C]" />
                  )}
                </div>
                <div className="flex flex-col items-start gap-0.5 min-w-0 flex-1">
                  <div className="flex items-center gap-1 max-w-full min-w-0">
                    <span className="text-[11px] font-extrabold text-[#FDF7E7] truncate leading-tight">
                      {name0}
                    </span>
                    {p1Muted ? (
                      <MicOff className="w-3 h-3 text-[#FCA5A5] shrink-0" aria-hidden="true" />
                    ) : p1Speaking ? (
                      <Mic className="w-3 h-3 text-[#4ADE80] shrink-0" aria-hidden="true" />
                    ) : null}
                  </div>
                  {renderGroupPill(p1Group, p1RemainingCount, 'pool-p1-group-pill-mobile')}
                </div>
              </button>

              <button
                type="button"
                data-testid="pool-player2-pill-mobile"
                data-reaction-target={`seat-${seat1}`}
                onClick={(e) => handlePlayerPillClick(seat1, name1, e)}
                className={`flex-1 flex items-center justify-end gap-1.5 px-2 py-1 rounded-2xl bg-[#13253C] border min-w-0 ${
                  p2Active
                    ? 'border-[#F5C76B] ring-2 ring-[#F5C76B]/30 shadow-[0_0_12px_rgba(245,199,107,0.28)]'
                    : 'border-[#D4A43C]/35 opacity-85'
                }`}
              >
                <div className="flex flex-col items-end gap-0.5 min-w-0 flex-1">
                  <div className="flex items-center gap-1 max-w-full min-w-0">
                    {p2Muted ? (
                      <MicOff className="w-3 h-3 text-[#FCA5A5] shrink-0" aria-hidden="true" />
                    ) : p2Speaking ? (
                      <Mic className="w-3 h-3 text-[#4ADE80] shrink-0" aria-hidden="true" />
                    ) : null}
                    <span className="text-[11px] font-extrabold text-[#FDF7E7] truncate leading-tight">
                      {name1}
                    </span>
                  </div>
                  {renderGroupPill(p2Group, p2RemainingCount, 'pool-p2-group-pill-mobile')}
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
                    <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#22C55E] border-2 border-[#13253C]" />
                  )}
                </div>
              </button>
            </div>
          </div>
        )}
      </header>
      )}

      {/* ==================== MAIN 3D TABLE STAGE (strictly LTR so Arabic RTL never mirrors table/aim/power) ==================== */}
      <main
        dir="ltr"
        data-testid="pool-table-stage"
        className={`relative flex-1 min-h-0 w-full flex items-center justify-between overflow-hidden ${
          isPoolFullscreen && !isCssRotated90
            ? isPortrait
              ? 'flex-col pt-[calc(2.65rem+env(safe-area-inset-top))] px-0.5 pb-0 gap-0.5'
              : 'flex-row pt-[calc(2.65rem+env(safe-area-inset-top))] pl-[max(0.25rem,env(safe-area-inset-left))] pr-[max(0.25rem,env(safe-area-inset-right))] pb-[max(0.15rem,env(safe-area-inset-bottom))] gap-1'
            : isPortrait
              ? 'flex-col px-1 pb-0.5 gap-1'
              : compactLandscapeHud
                ? 'flex-row px-1 pb-1 gap-1'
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

        {/* Clean 1-line Call 8-Ball Pocket Prompt (shown strictly after Ball-in-Hand is confirmed) */}
        {localMustCallPocket &&
          !isPostFoulBallInHand &&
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

        {/* Active Turn Lock Pill when waiting for opponent or AI */}
        {!isMyTurn &&
          roomPoolState.phase !== 'GAME_OVER' &&
          !microToast &&
          !skillBadgeBanner && (
            <div
              role="status"
              data-testid="pool-turn-status-pill"
              className={`pointer-events-none absolute ${
                isPoolFullscreen ? 'top-12' : 'top-1.5'
              } left-1/2 -translate-x-1/2 z-20`}
            >
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#FFFDF9]/95 border border-[#E8B931]/65 text-[11px] font-extrabold text-[#1F242D] shadow-[0_6px_16px_rgba(31,36,45,0.12)] whitespace-nowrap">
                <span className="w-2 h-2 rounded-full bg-[#E8B931] animate-pulse shrink-0" />
                <span>
                  {(() => {
                    const activeTurnName = roomPoolState.turnSeat === seat0 ? name0 : name1;
                    return lang === 'en'
                      ? `${activeTurnName}'s turn`
                      : `${t.poolWaitingTurn} ${activeTurnName}`;
                  })()}
                </span>
              </div>
            </div>
          )}

        {/* Ball-in-Hand UI is rendered strictly inside the center felt viewport wrapper below */}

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

        {/* LEFT RAIL (Desktop/Landscape): Luxury Vertical Power Gauge + Fine-Aim Nudge Buttons */}
        {!isPortrait && (
          <aside
            data-testid="pool-power-rail-desktop"
            className={`shrink-0 ${
              compactLandscapeHud
                ? 'w-11 max-h-[min(300px,100%)] py-0.5 gap-1'
                : 'w-14 sm:w-[58px] max-h-[430px] gap-2'
            } h-full flex flex-col items-center justify-center z-20`}
          >
            <PoolPowerGauge
              orientation="vertical"
              trackRef={powerTrackRef}
              power={powerDisplay}
              isCharging={isChargingPower}
              disabled={!isMyTurn || isPostFoulBallInHand}
              compact={compactLandscapeHud}
              ariaLabel={t.poolPowerPullHint}
              cancelLabel={t.poolPowerCancelHint}
              theme={theme}
              cue={selectedCue}
              testId="pool-power-bar"
              onPointerDown={handlePowerPointerDown}
              onPointerMove={handlePowerPointerMove}
              onPointerUp={handlePowerPointerUp}
            />

            {/* Fine-Aim 0.25° Micro-Nudge Buttons */}
            <div className={`flex items-center ${compactLandscapeHud ? 'gap-0.5' : 'gap-1'} shrink-0`}>
              <button
                type="button"
                data-testid="pool-fine-aim-left"
                disabled={!isMyTurn || isPostFoulBallInHand}
                onClick={() => handleFineNudge(-1)}
                aria-label={t.poolFineAimLeftAria}
                className={`${
                  compactLandscapeHud ? 'w-5 h-5' : 'w-7 h-7'
                } rounded-full bg-[#14263D] hover:bg-[#1E3756] disabled:opacity-35 border border-[#D4A43C]/50 shadow-xs inline-flex items-center justify-center text-[#F8E7B9] cursor-pointer`}
              >
                <Minus className={`${compactLandscapeHud ? 'w-3 h-3' : 'w-3.5 h-3.5'}`} />
              </button>
              <button
                type="button"
                data-testid="pool-fine-aim-right"
                disabled={!isMyTurn || isPostFoulBallInHand}
                onClick={() => handleFineNudge(1)}
                aria-label={t.poolFineAimRightAria}
                className={`${
                  compactLandscapeHud ? 'w-5 h-5' : 'w-7 h-7'
                } rounded-full bg-[#14263D] hover:bg-[#1E3756] disabled:opacity-35 border border-[#D4A43C]/50 shadow-xs inline-flex items-center justify-center text-[#F8E7B9] cursor-pointer`}
              >
                <Plus className={`${compactLandscapeHud ? 'w-3 h-3' : 'w-3.5 h-3.5'}`} />
              </button>
            </div>
          </aside>
        )}

        {/* CENTER: High-DPI 3D Pool Table Canvas (Maximized) + Always-Visible Ball-in-Hand Controls */}
        <div className="relative flex-1 min-w-0 min-h-0 h-full flex items-center justify-center overflow-hidden">
          <PoolCanvasTable
            renderStateRef={renderStateRef}
            isRotatedLandscape={isCssRotated90}
            onAimChange={handleAimChange}
            onCueBallMove={handleCueBallMove}
            onCueBallCommit={handleCueBallCommit}
            onBallInHandValidChange={setBallInHandPlacementValid}
            onCueBallConfirm={handleConfirmBallInHand}
            onCallPocket={handleCallPocket}
            onDirectPowerChange={handleDirectCuePowerChange}
            onDirectPowerRelease={handleDirectCuePowerRelease}
          />

          {/* Non-Blocking Top-Center Helper Subtitle inside the Felt Edge while Placing Cue Ball */}
          {isPostFoulBallInHand && (
            <div
              role="status"
              data-testid="pool-ball-in-hand-hint"
              className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-30"
            >
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#091826]/82 border border-[#10B981]/55 text-[#D1FAE5] text-[11px] font-bold shadow-[0_4px_14px_rgba(0,0,0,0.35)] whitespace-nowrap">
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    ballInHandPlacementValid ? 'bg-[#34D399] animate-pulse' : 'bg-[#F87171]'
                  }`}
                />
                <span>{t.poolBallInHandHint}</span>
              </div>
            </div>
          )}

          {/* Always-Visible In-Viewport Ball-in-Hand Confirm Action Pill (works on Desktop, Portrait, Landscape & 8-Ball!) */}
          {isPostFoulBallInHand && (
            <div
              data-testid="pool-ball-in-hand-confirm-bar"
              className="absolute bottom-2 left-1/2 -translate-x-1/2 z-40 pointer-events-auto"
            >
              <button
                type="button"
                data-testid="pool-place-confirm-btn"
                data-valid={ballInHandPlacementValid ? 'true' : 'false'}
                disabled={!ballInHandPlacementValid}
                onClick={handleConfirmBallInHand}
                className={`min-h-[42px] px-5 py-2 rounded-full text-xs sm:text-sm font-black tracking-wide inline-flex items-center gap-2 transition-all whitespace-nowrap ${
                  ballInHandPlacementValid
                    ? 'bg-gradient-to-b from-[#10B981] to-[#059669] hover:from-[#14C98E] hover:to-[#047857] active:scale-95 text-white border-2 border-[#A7F3D0]/90 shadow-[0_10px_28px_rgba(5,150,105,0.52)] cursor-pointer'
                    : 'bg-[#991B1B]/92 text-[#FEE2E2] border-2 border-[#FCA5A5]/75 shadow-[0_8px_22px_rgba(185,28,28,0.45)] cursor-not-allowed opacity-95'
                }`}
              >
                {ballInHandPlacementValid ? (
                  <>
                    <Check className="w-4 h-4 stroke-[3] shrink-0" aria-hidden="true" />
                    <span>{t.poolPlaceConfirm}</span>
                  </>
                ) : (
                  <>
                    <X className="w-4 h-4 stroke-[3] shrink-0" aria-hidden="true" />
                    <span>{t.poolPlaceInvalid}</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {/* RIGHT RAIL (Desktop/Landscape): Detailed Animated Metallic Ball-Return Tube */}
        {!isPortrait && (
          <PoolBallReturnTube
            pocketedBallIds={displayedReturnBalls}
            matchId={roomPoolState.matchId}
            sfxMuted={sfxMuted}
            compact={compactLandscapeHud}
          />
        )}

        {/* PORTRAIT ERGONOMIC BOTTOM DOCK (Only if mobile user manually exits Landscape Mode) */}
        {isPortrait && (
          <div
            data-testid="pool-power-rail-mobile"
            className="shrink-0 w-full px-1.5 pt-0.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] z-10"
          >
            <div dir="ltr" className="flex items-center gap-1.5 pr-14">
              <button
                type="button"
                data-testid="pool-fine-aim-left-mobile"
                disabled={!isMyTurn || isPostFoulBallInHand}
                onClick={() => handleFineNudge(-1)}
                aria-label={t.poolFineAimLeftAria}
                className="w-9 h-9 rounded-full bg-[#14263D] active:bg-[#1E3756] disabled:opacity-35 border border-[#D4A43C]/50 shadow-sm inline-flex items-center justify-center text-[#F8E7B9] shrink-0"
              >
                <Minus className="w-4 h-4" />
              </button>

              <PoolPowerGauge
                orientation="horizontal"
                trackRef={powerTrackRef}
                power={powerDisplay}
                isCharging={isChargingPower}
                disabled={!isMyTurn || isPostFoulBallInHand}
                ariaLabel={t.poolPowerPullHint}
                cancelLabel={t.poolPowerCancelHint}
                theme={theme}
                cue={selectedCue}
                testId="pool-power-bar-mobile"
                onPointerDown={handlePowerPointerDown}
                onPointerMove={handlePowerPointerMove}
                onPointerUp={handlePowerPointerUp}
              />

              <button
                type="button"
                data-testid="pool-fine-aim-right-mobile"
                disabled={!isMyTurn || isPostFoulBallInHand}
                onClick={() => handleFineNudge(1)}
                aria-label={t.poolFineAimRightAria}
                className="w-9 h-9 rounded-full bg-[#14263D] active:bg-[#1E3756] disabled:opacity-35 border border-[#D4A43C]/50 shadow-sm inline-flex items-center justify-center text-[#F8E7B9] shrink-0"
              >
                <Plus className="w-4 h-4" />
              </button>

              <button
                type="button"
                data-testid="pool-spin-btn-mobile"
                onClick={() => setSpinOpen((prev) => !prev)}
                aria-label={t.poolSpinAria}
                className={`relative w-10 h-10 rounded-full border-2 shrink-0 cursor-pointer transition-transform active:scale-95 ${
                  spinOpen ? 'border-[#F5C76B] ring-2 ring-[#F5C76B]/45' : 'border-[#D4A43C]/65'
                }`}
                style={{
                  background:
                    'radial-gradient(circle at 34% 28%, #FFFFFF 0%, #FAF4E8 64%, #DDD4C3 100%)',
                  boxShadow:
                    '0 4px 12px rgba(0,0,0,0.45), inset 0 -2px 4px rgba(120,104,84,0.2)',
                }}
              >
                <span
                  className="pointer-events-none absolute w-2.5 h-2.5 -ml-1.25 -mt-1.25 rounded-full bg-[#DC2626] border border-white shadow-xs"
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

      {/* ==================== 5-CUE LUXURY RACK SELECTOR MODAL ==================== */}
      <PoolCueSelectorModal
        open={cueModalOpen}
        selectedCueId={selectedCueId}
        onSelectCue={handleSelectCueDesign}
        onClose={() => setCueModalOpen(false)}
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
