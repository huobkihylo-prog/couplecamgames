import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Clock,
  Eye,
  Footprints,
  Gem,
  Hand,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Mic,
  Scissors,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { useI18n } from '../../i18n/LanguageContext';
import { getOptimalCanvasDpr, isMobileDevice } from '../../utils/mobileRuntime';
import { ROOM_SEAT_COLOR_ORDER, type RoomPlayerSlot } from '../../types/duoplay';
import {
  subscribeOneBodyAgentLive,
  writeOneBodyAgentLive,
} from '../../services/firestoreRoomService';
import {
  AGENT_MAX_SPEED,
  AGENT_RADIUS,
  type OneBodyMapChoice,
  type OneBodyMapDef,
  type OneBodyMapId,
  type OneBodyRole,
  type OneBodyStationId,
  type StationDef,
  computeSurveillanceCameraParams,
  findNearestStation,
  getActiveMapWalls,
  getOneBodyMap,
  isValidOneBodyMapId,
  moveAgentWithWallSlide,
} from './oneBodyMap';
import {
  type OneBodyMapConfig,
  getCompletedOneBodyMaps,
  getNextUnlockedMapAfter,
  markOneBodyMapCompleted,
  resolveUnlockedOneBodyMapId,
  sanitizeOneBodyMapChoice,
} from './oneBodyProgression';
import {
  ALERT_TIME_PENALTY_SEC,
  COURT_CIRCUIT_INTERVAL_SEC,
  HEIST_DURATION_SEC,
  type HeistGrade,
  type HeistState,
  type OneBodyMatchPhase,
  type WireColorId,
  applySecurityAlertPenalty,
  applyStationSolved,
  computeHeistGrade,
  countHeistMilestones,
  createInitialHeistState,
  evaluateExtraction,
  formatHeistClock,
  generateSafeTumblerTargets,
  generateWireCutSequence,
  getHeistClockUrgency,
  getNextRotatedRole,
  isStationSolved,
  stepCourtCircuitCycle,
} from './oneBodyHeistLogic';
import type { ActiveMatchStake } from '../../game/coinsEngine';
import {
  ONE_BODY_AGENT_SYNC_INTERVAL_MS,
  type OneBodyAgentLiveDoc,
  type OneBodyAssignedRole,
  type OneBodyMultiplayerState,
  type OneBodySyncMode,
  bumpDirToWorldAngle,
  canControlLegs,
  canTriggerCough,
  canUseHands,
  canViewSecretCode,
  computeBumpDirection,
  computeSyncedHeistClock,
  createInitialAgentLiveDoc,
  createInitialOneBodyState,
  getOneBodySeatKey,
  getShortPlayerLabel,
  resolveVisibleCameraRole,
  rotateRoleAssignments,
  shortestAngleLerp,
  toHeistState,
} from './oneBodySync';
import {
  type MuseumSceneRefs,
  buildAgentRig,
  buildFirstPersonHandsRig,
  buildMuseumGroup,
  disposeObject3D,
} from './oneBodyScene';
import {
  type OneBodySecurityController,
  buildMuseumSecuritySystem,
} from './oneBodySecurity';
import {
  ALERT_IMMUNITY_MS,
  COUGH_COOLDOWN_MS,
  type SecurityAlertKind,
} from './oneBodySecurityLogic';
import {
  playGuardSuspicious,
  playHeistDefeat,
  playHeistTick,
  playHeistVictory,
  playOneBodyAlarm,
  playOneBodyCough,
  playOneBodyRoleSwitch,
  playOneBodyStationLock,
  playOneBodyVaultDoorOpen,
  playOneBodyWallBump,
  playShortCircuitWarning,
  playShortCircuitZap,
  stopAllOneBodyContinuousAudio,
} from './oneBodyAudio';
import { OneBodyEndOverlay } from './OneBodyEndOverlay';
import { OneBodyMiniGames, OneBodyStationSolvedBadge } from './OneBodyMiniGames';
import { VirtualJoystick } from './VirtualJoystick';

export interface OneBodyGameProps {
  isSoloMode?: boolean;
  isHost?: boolean;
  roomCode?: string;
  localPlayerId?: string;
  roomPlayers?: RoomPlayerSlot[];
  syncedState?: OneBodyMultiplayerState | null;
  speakingPeerIds?: string[];
  activeStake?: ActiveMatchStake | null;
  activeSoloMapId?: OneBodyMapId;
  selectedMapChoice?: OneBodyMapChoice;
  onSelectMapChoice?: (choice: OneBodyMapChoice) => void;
  onReportSoloOutcome?: (params: {
    matchId: string;
    outcome: 'victory' | 'defeat';
    grade: HeistGrade | null;
    timeLeftSec: number;
  }) => void;
  onPatchOneBodyState?: (fields: Record<string, unknown>, matchEnded?: boolean) => Promise<void>;
  onRematchOneBody?: (mapChoice?: OneBodyMapChoice) => Promise<void>;
  onReturnToRoomMenu: () => void;
  onLeaveRoom?: () => void;
}

interface ActiveAlertPill {
  kind: SecurityAlertKind;
  id: number;
}

interface TestMultiplayerHarness {
  mode: 'duo' | 'trio';
  localPlayerId: string;
  isHost: boolean;
  players: RoomPlayerSlot[];
  initialState: OneBodyMultiplayerState;
  speakingPeerIds: string[];
  nearStation?: OneBodyStationId | null;
  testStake?: number;
}

const VOID_BG_HEX = 0x02030a;
const COUGH_BUBBLE_DURATION_MS = 1200;
const ALARM_FLASH_DURATION_MS = 400;
const ALERT_PILL_DURATION_MS = 1800;
const MILESTONE_TOAST_DURATION_MS = 2200;
const PENALTY_BADGE_DURATION_MS = 1250;
const GLITCH_FLASH_DURATION_MS = 320;
const NEW_ROLE_BANNER_DURATION_MS = 1800;

const COLOR_LED_RED = new THREE.Color(0xff2a4b);
const COLOR_LED_GREEN = new THREE.Color(0x10b981);
const COLOR_VAULT_MAGENTA = new THREE.Color(0xd946ef);

/**
 * Reads default 120s / 25s timings (or optional deterministic overrides ONLY when `?autostart=onebody`
 * is present for rapid browser verification).
 */
function readInitialHeistTimings(): { heistSec: number; swapSec: number } {
  if (typeof window === 'undefined') {
    return { heistSec: HEIST_DURATION_SEC, swapSec: COURT_CIRCUIT_INTERVAL_SEC };
  }
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') !== 'onebody') {
      return { heistSec: HEIST_DURATION_SEC, swapSec: COURT_CIRCUIT_INTERVAL_SEC };
    }
    const rawHeist = Number(params.get('heistSec'));
    const rawSwap = Number(params.get('swapSec'));
    const heistSec =
      Number.isFinite(rawHeist) && rawHeist >= 5 && rawHeist <= 600
        ? rawHeist
        : HEIST_DURATION_SEC;
    const swapSec =
      Number.isFinite(rawSwap) && rawSwap >= 2 && rawSwap <= 120
        ? rawSwap
        : COURT_CIRCUIT_INTERVAL_SEC;
    return { heistSec, swapSec };
  } catch {
    return { heistSec: HEIST_DURATION_SEC, swapSec: COURT_CIRCUIT_INTERVAL_SEC };
  }
}

/**
 * Optional deterministic Duo/Trio preview harness active ONLY when `?autostart=onebody&testMode=duo|trio`
 * is passed in URL search params for automated browser visual/role verification.
 * Strictly returns null in all normal gameplay sessions.
 */
function readAutostartMultiplayerHarness(): TestMultiplayerHarness | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') !== 'onebody') return null;
    const rawMode = params.get('testMode');
    if (rawMode !== 'duo' && rawMode !== 'trio' && rawMode !== 'quad') return null;

    const count = rawMode === 'duo' ? 2 : rawMode === 'quad' ? 4 : 3;
    const sampleNames = ['Sara', 'Karim', 'Youssef', 'Nora'];
    const players: RoomPlayerSlot[] = Array.from({ length: count }, (_, idx) => ({
      seat: idx as 0 | 1 | 2 | 3,
      name: sampleNames[idx],
      color: ROOM_SEAT_COLOR_ORDER[idx],
      hasAudio: true,
      micMuted: false,
      diceSkin: 'simple',
      isHost: idx === 0,
    }));
    const playerIds = players.map((p) => getOneBodySeatKey(p.seat));
    const rawMapParam = params.get('testMap');
    const harnessMapId: OneBodyMapId = isValidOneBodyMapId(rawMapParam) ? rawMapParam : 'museum';
    const initialState = createInitialOneBodyState(playerIds, Date.now(), Math.random, harnessMapId);

    const rawRole = params.get('testRole') as OneBodyAssignedRole | null;
    let localPlayerId = playerIds[0];
    if (rawRole) {
      const matched = playerIds.find((id) => initialState.roleAssignments[id] === rawRole);
      if (matched) localPlayerId = matched;
    }

    const isHost = params.get('testGuest') === '1' ? false : localPlayerId === playerIds[0];
    const speakingParam = params.get('testSpeaking');
    const speakingPeerIds = speakingParam
      ? speakingParam
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [playerIds[0]];

    const rawPhase = params.get('testPhase');
    if (rawPhase === 'victory') {
      initialState.matchPhase = 'victory';
      initialState.lasersDisabled = true;
      initialState.keypadSolved = true;
      initialState.vaultLockSolved = true;
      initialState.vaultDoorOpen = true;
      initialState.hasDiamond = true;
      initialState.extracted = true;
      initialState.finalTimeLeftSec = 54;
      initialState.finalGrade = 'S';
    } else if (rawPhase === 'defeat') {
      initialState.matchPhase = 'defeat';
      initialState.finalTimeLeftSec = 0;
      initialState.finalGrade = null;
    }
    if (params.get('testVaultOpen') === '1') {
      initialState.keypadSolved = true;
      initialState.vaultLockSolved = true;
      initialState.vaultDoorOpen = true;
    }
    const rawStation = params.get('testNearStation') as OneBodyStationId | null;
    const rawStake = Number(params.get('testStake'));
    const testStake =
      Number.isFinite(rawStake) && rawStake > 0 ? Math.round(rawStake) : 0;

    return {
      mode: rawMode === 'duo' ? 'duo' : 'trio',
      localPlayerId,
      isHost,
      players,
      initialState,
      speakingPeerIds,
      nearStation:
        rawStation === 'laser_box' ||
        rawStation === 'keypad' ||
        rawStation === 'vault_lock' ||
        rawStation === 'diamond_case'
          ? rawStation
          : null,
      testStake,
    };
  } catch {
    return null;
  }
}

export const OneBodyGame: React.FC<OneBodyGameProps> = ({
  isSoloMode = true,
  isHost = true,
  roomCode = '',
  localPlayerId = 'seat-0',
  roomPlayers = [],
  syncedState = null,
  speakingPeerIds = [],
  activeStake = null,
  activeSoloMapId = 'museum',
  selectedMapChoice,
  onSelectMapChoice,
  onReportSoloOutcome,
  onPatchOneBodyState,
  onRematchOneBody,
  onReturnToRoomMenu,
  onLeaveRoom,
}) => {
  const { lang, dir, t } = useI18n();
  const isRTL = dir === 'rtl';

  const initialTimingsRef = useRef(readInitialHeistTimings());
  const harnessRef = useRef<TestMultiplayerHarness | null>(readAutostartMultiplayerHarness());
  const [harnessState, setHarnessState] = useState<OneBodyMultiplayerState | null>(
    () => harnessRef.current?.initialState ?? null
  );
  const [completedMaps, setCompletedMaps] = useState<OneBodyMapId[]>(() =>
    getCompletedOneBodyMaps()
  );
  const [newlyUnlockedMap, setNewlyUnlockedMap] = useState<OneBodyMapConfig | null>(null);
  const victoryUnlockMatchIdRef = useRef<string | null>(null);
  const completedMapsRef = useRef<OneBodyMapId[]>(completedMaps);
  completedMapsRef.current = completedMaps;

  const [localMapChoice, setLocalMapChoice] = useState<OneBodyMapChoice>(() =>
    sanitizeOneBodyMapChoice(selectedMapChoice ?? 'museum', getCompletedOneBodyMaps())
  );
  const effectiveMapChoice: OneBodyMapChoice = sanitizeOneBodyMapChoice(
    selectedMapChoice ?? localMapChoice,
    completedMaps
  );

  const handleSelectMapChoice = useCallback(
    (nextChoice: OneBodyMapChoice) => {
      const safeChoice = sanitizeOneBodyMapChoice(nextChoice, completedMapsRef.current);
      setLocalMapChoice(safeChoice);
      onSelectMapChoice?.(safeChoice);
    },
    [onSelectMapChoice]
  );

  // Resolve active Solo vs Real Firestore Multiplayer vs Autostart Test Harness
  const usingHarness = harnessRef.current !== null && isSoloMode;
  const effectiveIsSolo = isSoloMode && !usingHarness;
  const effectiveSyncedState: OneBodyMultiplayerState | null = usingHarness
    ? harnessState
    : effectiveIsSolo
      ? null
      : syncedState;
  const effectiveIsHost = usingHarness ? harnessRef.current!.isHost : isHost;
  const effectiveLocalId = usingHarness ? harnessRef.current!.localPlayerId : localPlayerId;
  const effectivePlayers = usingHarness ? harnessRef.current!.players : roomPlayers;
  const effectiveSpeakingIds = usingHarness
    ? harnessRef.current!.speakingPeerIds
    : speakingPeerIds;

  const effectiveMode: OneBodySyncMode = effectiveIsSolo
    ? 'solo'
    : effectiveSyncedState?.mode ?? 'solo';

  const activeMapDef: OneBodyMapDef = useMemo(() => {
    const targetId = effectiveSyncedState?.mapId ?? activeSoloMapId;
    return getOneBodyMap(targetId);
  }, [activeSoloMapId, effectiveSyncedState?.mapId]);
  const activeMapId: OneBodyMapId = activeMapDef.id;
  const activeMapName: string = activeMapDef.names[lang] ?? activeMapDef.names.en;

  const assignedRole: OneBodyAssignedRole | null = useMemo(() => {
    if (effectiveMode === 'solo' || !effectiveSyncedState) return null;
    return (
      effectiveSyncedState.roleAssignments[effectiveLocalId] ??
      (effectiveMode === 'duo' ? 'eyes_hands' : 'eyes')
    );
  }, [effectiveLocalId, effectiveMode, effectiveSyncedState]);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const coughBubbleRef = useRef<HTMLDivElement | null>(null);
  const coughProgressBarRef = useRef<HTMLDivElement | null>(null);

  // Step 4/5 Match Phase, 120s Heist Timer & 25s Court-Circuit Role-Swap State
  const [matchPhase, setMatchPhase] = useState<OneBodyMatchPhase>(
    () => effectiveSyncedState?.matchPhase ?? 'playing'
  );
  const [displayTimeSec, setDisplayTimeSec] = useState<number>(() =>
    effectiveSyncedState &&
    (effectiveSyncedState.matchPhase === 'victory' ||
      effectiveSyncedState.matchPhase === 'defeat') &&
    typeof effectiveSyncedState.finalTimeLeftSec === 'number'
      ? effectiveSyncedState.finalTimeLeftSec
      : Math.ceil(initialTimingsRef.current.heistSec)
  );
  const [webglContextLost, setWebglContextLost] = useState<boolean>(false);
  const [webglRestoreSeq, setWebglRestoreSeq] = useState<number>(0);
  const [displaySwapSec, setDisplaySwapSec] = useState<number>(
    () => Math.ceil(initialTimingsRef.current.swapSec)
  );
  const [autoSwapEnabled, setAutoSwapEnabled] = useState<boolean>(true);
  const [swapWarningStep, setSwapWarningStep] = useState<3 | 2 | 1 | null>(null);
  const [swapsSurvived, setSwapsSurvived] = useState<number>(
    () => effectiveSyncedState?.swapIndex ?? 0
  );
  const [glitchFlashActive, setGlitchFlashActive] = useState<boolean>(false);
  const [newRoleBanner, setNewRoleBanner] = useState<OneBodyAssignedRole | null>(null);
  const [penaltyBadgeId, setPenaltyBadgeId] = useState<number>(0);
  const [showPenaltyBadge, setShowPenaltyBadge] = useState<boolean>(false);

  // Solo Prototype role + Duo compact 2-tab sub-role ('eyes' | 'hands')
  const [soloRole, setSoloRole] = useState<OneBodyRole>('eyes');
  const [duoSubTab, setDuoSubTab] = useState<'eyes' | 'hands'>('eyes');

  const activeRole: OneBodyRole = resolveVisibleCameraRole(
    effectiveMode,
    assignedRole,
    soloRole,
    duoSubTab
  );

  const [nearbyStation, setNearbyStation] = useState<OneBodyStationId | null>(null);
  const [wallBumpFlash, setWallBumpFlash] = useState(false);
  const [alarmFlash, setAlarmFlash] = useState(false);
  const [alertCount, setAlertCount] = useState(() => effectiveSyncedState?.alertsCount ?? 0);
  const [activeAlert, setActiveAlert] = useState<ActiveAlertPill | null>(null);
  const [milestoneToast, setMilestoneToast] = useState<string | null>(null);
  const [coughCoolingDown, setCoughCoolingDown] = useState(false);
  const [coughCountdownLabel, setCoughCountdownLabel] = useState('');
  const [guardsSummary, setGuardsSummary] = useState('guard_west:patrol,guard_east:patrol');
  const [sfxMuted, setSfxMuted] = useState(false);

  // Step 3/5 Heist Progression State & Per-Run Mini-Game Seeds (plus preserved Diamond Cut %)
  const [heistState, setHeistState] = useState<HeistState>(() =>
    effectiveSyncedState ? toHeistState(effectiveSyncedState) : createInitialHeistState()
  );
  const [wireOrder, setWireOrder] = useState<WireColorId[]>(
    () => effectiveSyncedState?.wireOrder ?? generateWireCutSequence()
  );
  const [tumblerTargets, setTumblerTargets] = useState<[number, number, number]>(
    () => effectiveSyncedState?.tumblerTargets ?? generateSafeTumblerTargets()
  );
  const [diamondCutProgress, setDiamondCutProgress] = useState<number>(
    () => effectiveSyncedState?.cutterProgress ?? 0
  );
  const [runSeq, setRunSeq] = useState(0);

  // Refs synced into the Three.js animation loop without remounting WebGL
  const roleRef = useRef<OneBodyRole>(activeRole);
  roleRef.current = activeRole;
  const effectiveIsSoloRef = useRef<boolean>(effectiveIsSolo);
  effectiveIsSoloRef.current = effectiveIsSolo;
  const effectiveModeRef = useRef<OneBodySyncMode>(effectiveMode);
  effectiveModeRef.current = effectiveMode;
  const assignedRoleRef = useRef<OneBodyAssignedRole | null>(assignedRole);
  assignedRoleRef.current = assignedRole;
  const effectiveIsHostRef = useRef<boolean>(effectiveIsHost);
  effectiveIsHostRef.current = effectiveIsHost;
  const effectiveLocalIdRef = useRef<string>(effectiveLocalId);
  effectiveLocalIdRef.current = effectiveLocalId;
  const roomCodeRef = useRef<string>(roomCode);
  roomCodeRef.current = roomCode;
  const usingHarnessRef = useRef<boolean>(usingHarness);
  usingHarnessRef.current = usingHarness;
  const syncedStateRef = useRef<OneBodyMultiplayerState | null>(effectiveSyncedState);
  syncedStateRef.current = effectiveSyncedState;
  const activeMapDefRef = useRef<OneBodyMapDef>(activeMapDef);
  activeMapDefRef.current = activeMapDef;
  const effectiveMapChoiceRef = useRef<OneBodyMapChoice>(effectiveMapChoice);
  effectiveMapChoiceRef.current = effectiveMapChoice;

  const sfxMutedRef = useRef<boolean>(false);
  const heistStateRef = useRef<HeistState>(heistState);
  const matchPhaseRef = useRef<OneBodyMatchPhase>(matchPhase);
  const timeLeftRef = useRef<number>(initialTimingsRef.current.heistSec);
  const lastDisplayTimeSecRef = useRef<number>(Math.ceil(initialTimingsRef.current.heistSec));
  const courtCircuitRemRef = useRef<number>(initialTimingsRef.current.swapSec);
  const lastDisplaySwapSecRef = useRef<number>(Math.ceil(initialTimingsRef.current.swapSec));
  const lastSwapWarningStepRef = useRef<3 | 2 | 1 | null>(null);
  const autoSwapEnabledRef = useRef<boolean>(true);
  const vaultWheelAngleRef = useRef<number | null>(null);
  const resetRunSignalRef = useRef<boolean>(false);
  const clearAllInputsRef = useRef<(() => void) | null>(null);
  const joystickVecRef = useRef<{ x: number; z: number }>({ x: 0, z: 0 });
  const bumpFlashTimeoutRef = useRef<number | null>(null);
  const alarmFlashTimeoutRef = useRef<number | null>(null);
  const alertPillTimeoutRef = useRef<number | null>(null);
  const milestoneToastTimeoutRef = useRef<number | null>(null);
  const penaltyBadgeTimeoutRef = useRef<number | null>(null);
  const glitchFlashTimeoutRef = useRef<number | null>(null);
  const newRoleBannerTimeoutRef = useRef<number | null>(null);
  const lastStationIdRef = useRef<OneBodyStationId | null>(null);
  const lastGuardsSummaryRef = useRef<string>('guard_west:patrol,guard_east:patrol');
  const alertSeqRef = useRef<number>(0);

  // Step 5 Multiplayer Sync Refs (isolated liveSync/onebodyAgent + dedupe trackers)
  const remoteAgentRef = useRef<OneBodyAgentLiveDoc | null>(null);
  const pendingSnapToSpawnRef = useRef<boolean>(false);
  const pendingRoleHandoffSnapRef = useRef<boolean>(false);
  const lastAgentSyncSentMsRef = useRef<number>(0);
  const wasMovingLocallyRef = useRef<boolean>(false);
  const lastSeenMatchIdRef = useRef<string | null>(effectiveSyncedState?.matchId ?? null);
  const lastSeenSwapIndexRef = useRef<number>(effectiveSyncedState?.swapIndex ?? 0);
  const lastCommittedSwapIndexRef = useRef<number>(effectiveSyncedState?.swapIndex ?? 0);
  const lastSeenCoughIdRef = useRef<string | null>(effectiveSyncedState?.lastCough?.id ?? null);
  const lastSeenAlertIdRef = useRef<string | null>(effectiveSyncedState?.lastAlert?.id ?? null);
  const lastSeenRemoteBumpAtRef = useRef<number>(0);
  const hostEndingCommittedRef = useRef<boolean>(false);

  const patchStateRef = useRef(onPatchOneBodyState);
  patchStateRef.current = onPatchOneBodyState;

  const soloMatchIdRef = useRef<string>(
    activeStake?.gameKey === 'onebody' && activeStake.matchId
      ? activeStake.matchId
      : `onebody-solo-${Date.now()}`
  );
  const soloOutcomeReportedRef = useRef<boolean>(false);
  const reportSoloOutcomeRef = useRef(onReportSoloOutcome);
  reportSoloOutcomeRef.current = onReportSoloOutcome;
  const alertCountRef = useRef<number>(alertCount);
  alertCountRef.current = alertCount;

  useEffect(() => {
    if (activeStake?.gameKey === 'onebody' && activeStake.matchId) {
      soloMatchIdRef.current = activeStake.matchId;
    }
  }, [activeStake?.gameKey, activeStake?.matchId]);

  // Team Unlock Rule: record map completion once per matchId on EVERY seated player's client on Victory
  const activeMatchIdForProgression = effectiveSyncedState?.matchId ?? soloMatchIdRef.current;
  useEffect(() => {
    if (matchPhase !== 'victory') {
      setNewlyUnlockedMap(null);
      return;
    }
    if (victoryUnlockMatchIdRef.current === activeMatchIdForProgression) {
      return;
    }
    victoryUnlockMatchIdRef.current = activeMatchIdForProgression;
    const { updated, newlyUnlocked } = markOneBodyMapCompleted(activeMapId);
    completedMapsRef.current = updated;
    setCompletedMaps(updated);
    setNewlyUnlockedMap(newlyUnlocked);
  }, [activeMapId, activeMatchIdForProgression, matchPhase]);

  // Live bridge refs for Cough button -> Three.js security system (driven by simulation dt)
  const securityRef = useRef<OneBodySecurityController | null>(null);
  const agentPosRef = useRef<{ x: number; z: number }>({
    x: activeMapDef.spawn.x,
    z: activeMapDef.spawn.z,
  });
  const coughCooldownRemRef = useRef<number>(0);
  const coughBubbleRemRef = useRef<number>(0);
  const lastCountdownTextRef = useRef<string>('');
  const coughBubbleWorldRef = useRef<{ x: number; z: number }>({
    x: activeMapDef.spawn.x,
    z: activeMapDef.spawn.z,
  });

  // Helper that patches either real Firestore or the local autostart harness
  const commitMultiplayerPatch = useCallback(
    (fields: Record<string, unknown>, matchEnded?: boolean) => {
      if (usingHarnessRef.current) {
        setHarnessState((prev) =>
          prev
            ? ({
                ...prev,
                ...fields,
                updatedAt: Date.now(),
              } as OneBodyMultiplayerState)
            : prev
        );
        return;
      }
      if (!effectiveIsSoloRef.current && patchStateRef.current) {
        void patchStateRef.current(fields, matchEnded);
      }
    },
    []
  );

  useEffect(() => {
    sfxMutedRef.current = sfxMuted;
    if (sfxMuted) {
      stopAllOneBodyContinuousAudio();
    }
  }, [sfxMuted]);

  useEffect(() => {
    heistStateRef.current = heistState;
  }, [heistState]);

  useEffect(() => {
    autoSwapEnabledRef.current = autoSwapEnabled;
    if (!autoSwapEnabled) {
      lastSwapWarningStepRef.current = null;
      setSwapWarningStep(null);
    }
  }, [autoSwapEnabled]);

  const triggerWallBumpFlash = useCallback(() => {
    setWallBumpFlash(true);
    if (bumpFlashTimeoutRef.current !== null) {
      window.clearTimeout(bumpFlashTimeoutRef.current);
    }
    bumpFlashTimeoutRef.current = window.setTimeout(() => {
      setWallBumpFlash(false);
      bumpFlashTimeoutRef.current = null;
    }, 180);
  }, []);

  const triggerPenaltyPopup = useCallback(() => {
    setPenaltyBadgeId((n) => n + 1);
    setShowPenaltyBadge(true);
    if (penaltyBadgeTimeoutRef.current !== null) {
      window.clearTimeout(penaltyBadgeTimeoutRef.current);
    }
    penaltyBadgeTimeoutRef.current = window.setTimeout(() => {
      setShowPenaltyBadge(false);
      penaltyBadgeTimeoutRef.current = null;
    }, PENALTY_BADGE_DURATION_MS);
  }, []);

  const triggerCourtCircuitEffects = useCallback(
    (nextAssignedRole: OneBodyAssignedRole, nextSwapCount?: number) => {
      setSwapsSurvived((n) => (typeof nextSwapCount === 'number' ? nextSwapCount : n + 1));
      setSwapWarningStep(null);
      lastSwapWarningStepRef.current = null;

      setGlitchFlashActive(true);
      if (glitchFlashTimeoutRef.current !== null) {
        window.clearTimeout(glitchFlashTimeoutRef.current);
      }
      glitchFlashTimeoutRef.current = window.setTimeout(() => {
        setGlitchFlashActive(false);
        glitchFlashTimeoutRef.current = null;
      }, GLITCH_FLASH_DURATION_MS);

      setNewRoleBanner(nextAssignedRole);
      if (newRoleBannerTimeoutRef.current !== null) {
        window.clearTimeout(newRoleBannerTimeoutRef.current);
      }
      newRoleBannerTimeoutRef.current = window.setTimeout(() => {
        setNewRoleBanner(null);
        newRoleBannerTimeoutRef.current = null;
      }, NEW_ROLE_BANNER_DURATION_MS);

      playShortCircuitZap(sfxMutedRef.current);

      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate([45, 30, 70]);
        } catch {
          // Ignore vibration denial
        }
      }
    },
    []
  );

  const triggerSecurityAlert = useCallback(
    (kind: SecurityAlertKind, explicitCount?: number) => {
      setAlertCount((c) => (typeof explicitCount === 'number' ? explicitCount : c + 1));
      alertSeqRef.current += 1;
      setActiveAlert({ kind, id: alertSeqRef.current });
      triggerPenaltyPopup();

      setAlarmFlash(true);
      if (alarmFlashTimeoutRef.current !== null) {
        window.clearTimeout(alarmFlashTimeoutRef.current);
      }
      alarmFlashTimeoutRef.current = window.setTimeout(() => {
        setAlarmFlash(false);
        alarmFlashTimeoutRef.current = null;
      }, ALARM_FLASH_DURATION_MS);

      if (alertPillTimeoutRef.current !== null) {
        window.clearTimeout(alertPillTimeoutRef.current);
      }
      alertPillTimeoutRef.current = window.setTimeout(() => {
        setActiveAlert(null);
        alertPillTimeoutRef.current = null;
      }, ALERT_PILL_DURATION_MS);

      playOneBodyAlarm(sfxMutedRef.current, kind);

      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate([60, 40, 60]);
        } catch {
          // Ignore vibration denial
        }
      }
    },
    [triggerPenaltyPopup]
  );

  const showMilestoneToast = useCallback((text: string) => {
    setMilestoneToast(text);
    if (milestoneToastTimeoutRef.current !== null) {
      window.clearTimeout(milestoneToastTimeoutRef.current);
    }
    milestoneToastTimeoutRef.current = window.setTimeout(() => {
      setMilestoneToast(null);
      milestoneToastTimeoutRef.current = null;
    }, MILESTONE_TOAST_DURATION_MS);
  }, []);

  // Step 5: Isolated Subscription to `rooms/{roomCode}/liveSync/onebodyAgent` (unsubscribed on unmount)
  useEffect(() => {
    if (effectiveIsSolo || usingHarness || !roomCode) {
      remoteAgentRef.current = null;
      return;
    }
    const unsub = subscribeOneBodyAgentLive(roomCode, (agentDoc) => {
      const currentMatchId = syncedStateRef.current?.matchId;
      if (agentDoc && currentMatchId && agentDoc.matchId !== currentMatchId) {
        return; // Discard stale position from previous match
      }
      remoteAgentRef.current = agentDoc;
    });
    return () => {
      unsub();
    };
  }, [effectiveIsSolo, roomCode, usingHarness]);

  // Step 5: React cleanly to Authoritative Firestore `onebodyState` Snapshots
  useEffect(() => {
    if (effectiveIsSolo || !effectiveSyncedState) return;
    const mp = effectiveSyncedState;

    // 1. Fresh Match / Host Rematch Detected (`matchId` changed)
    if (lastSeenMatchIdRef.current !== mp.matchId) {
      lastSeenMatchIdRef.current = mp.matchId;
      lastSeenSwapIndexRef.current = mp.swapIndex;
      lastCommittedSwapIndexRef.current = mp.swapIndex;
      lastSeenCoughIdRef.current = mp.lastCough?.id ?? null;
      lastSeenAlertIdRef.current = mp.lastAlert?.id ?? null;
      hostEndingCommittedRef.current = false;

      const freshHeist = toHeistState(mp);
      heistStateRef.current = freshHeist;
      setHeistState(freshHeist);
      setWireOrder(mp.wireOrder);
      setTumblerTargets(mp.tumblerTargets);
      setDiamondCutProgress(mp.cutterProgress);
      setAlertCount(mp.alertsCount);
      setSwapsSurvived(mp.swapIndex);
      setActiveAlert(null);
      setMilestoneToast(null);
      setNewRoleBanner(null);
      setGlitchFlashActive(false);
      setShowPenaltyBadge(false);
      setSwapWarningStep(null);
      lastSwapWarningStepRef.current = null;
      setDuoSubTab('eyes');
      matchPhaseRef.current = mp.matchPhase;
      setMatchPhase(mp.matchPhase);
      vaultWheelAngleRef.current = null;
      clearAllInputsRef.current?.();
      stopAllOneBodyContinuousAudio();
      resetRunSignalRef.current = true;
      setRunSeq((n) => n + 1);
      return;
    }

    // 2. Sync Heist Milestones & Trigger Remote Audio/Toast Feedback
    const prevHeist = heistStateRef.current;
    const nextHeist = toHeistState(mp);
    const heistChanged =
      prevHeist.lasersDisabled !== nextHeist.lasersDisabled ||
      prevHeist.keypadSolved !== nextHeist.keypadSolved ||
      prevHeist.vaultLockSolved !== nextHeist.vaultLockSolved ||
      prevHeist.vaultDoorOpen !== nextHeist.vaultDoorOpen ||
      prevHeist.hasDiamond !== nextHeist.hasDiamond ||
      prevHeist.extracted !== nextHeist.extracted ||
      prevHeist.secretCode !== nextHeist.secretCode;

    if (heistChanged) {
      heistStateRef.current = nextHeist;
      setHeistState(nextHeist);
      if (!prevHeist.vaultDoorOpen && nextHeist.vaultDoorOpen) {
        playOneBodyVaultDoorOpen(sfxMutedRef.current);
        showMilestoneToast(t.oneBodyVaultOpenedToast);
      } else if (!prevHeist.lasersDisabled && nextHeist.lasersDisabled) {
        showMilestoneToast(t.oneBodyLasersOffToast);
      } else if (!prevHeist.hasDiamond && nextHeist.hasDiamond) {
        showMilestoneToast(t.oneBodyDiamondStolenToast);
      }
    }

    if (mp.cutterProgress > diamondCutProgress + 0.5) {
      setDiamondCutProgress(mp.cutterProgress);
    }

    // 3. Sync Remote Cough Events (3D soundwave ring + guard lure + audio + projected *KOFF!* bubble)
    if (mp.lastCough && mp.lastCough.id !== lastSeenCoughIdRef.current) {
      lastSeenCoughIdRef.current = mp.lastCough.id;
      coughBubbleWorldRef.current = { x: mp.lastCough.x, z: mp.lastCough.z };
      coughBubbleRemRef.current = COUGH_BUBBLE_DURATION_MS / 1000;
      securityRef.current?.triggerCough(mp.lastCough.x, mp.lastCough.z);
      playOneBodyCough(sfxMutedRef.current);
    }

    // 4. Sync Host-Authoritative Security Alert (-10s penalty + alarm flash + reset to spawn)
    if (mp.lastAlert && mp.lastAlert.id !== lastSeenAlertIdRef.current) {
      lastSeenAlertIdRef.current = mp.lastAlert.id;
      pendingSnapToSpawnRef.current = true;
      const curSpawn = activeMapDefRef.current.spawn;
      securityRef.current?.releaseSpawnCampers(curSpawn.x, curSpawn.z);
      triggerSecurityAlert(mp.lastAlert.reason, mp.alertsCount);
    } else if (mp.alertsCount !== alertCount) {
      setAlertCount(mp.alertsCount);
    }

    // 5. Sync Synchronized 25s Court-Circuit Role Swap across ALL teammates simultaneously
    if (mp.swapIndex > lastSeenSwapIndexRef.current) {
      lastSeenSwapIndexRef.current = mp.swapIndex;
      lastCommittedSwapIndexRef.current = Math.max(lastCommittedSwapIndexRef.current, mp.swapIndex);
      const nextMyRole: OneBodyAssignedRole =
        mp.roleAssignments[effectiveLocalId] ?? (mp.mode === 'duo' ? 'eyes_hands' : 'eyes');
      clearAllInputsRef.current?.();
      stopAllOneBodyContinuousAudio();
      pendingRoleHandoffSnapRef.current = true;
      if (nextMyRole === 'eyes_hands') {
        setDuoSubTab('eyes');
      }
      triggerCourtCircuitEffects(nextMyRole, mp.swapIndex);
    }

    // 6. Sync Authoritative Victory / Defeat Match Phase
    if (mp.matchPhase !== matchPhaseRef.current) {
      matchPhaseRef.current = mp.matchPhase;
      setMatchPhase(mp.matchPhase);
      if (mp.matchPhase === 'victory' || mp.matchPhase === 'defeat') {
        if (typeof mp.finalTimeLeftSec === 'number') {
          const frozenSec = Math.max(0, Math.round(mp.finalTimeLeftSec));
          timeLeftRef.current = frozenSec;
          lastDisplayTimeSecRef.current = frozenSec;
          setDisplayTimeSec(frozenSec);
        }
        setSwapWarningStep(null);
        lastSwapWarningStepRef.current = null;
        clearAllInputsRef.current?.();
        stopAllOneBodyContinuousAudio();
        if (mp.matchPhase === 'victory') {
          playHeistVictory(sfxMutedRef.current);
        } else {
          playHeistDefeat(sfxMutedRef.current);
        }
      }
    }
  }, [
    alertCount,
    diamondCutProgress,
    effectiveIsSolo,
    effectiveLocalId,
    effectiveSyncedState,
    showMilestoneToast,
    t.oneBodyDiamondStolenToast,
    t.oneBodyLasersOffToast,
    t.oneBodyVaultOpenedToast,
    triggerCourtCircuitEffects,
    triggerSecurityAlert,
  ]);

  const handleSelectSoloRole = useCallback((nextRole: OneBodyRole) => {
    if (effectiveModeRef.current !== 'solo') return;
    if (roleRef.current === nextRole) return;
    roleRef.current = nextRole;
    setSoloRole(nextRole);
    clearAllInputsRef.current?.();
    stopAllOneBodyContinuousAudio();
    playOneBodyRoleSwitch(sfxMutedRef.current);
  }, []);

  const handleSelectDuoSubTab = useCallback((nextTab: 'eyes' | 'hands') => {
    if (effectiveModeRef.current !== 'duo' || assignedRoleRef.current !== 'eyes_hands') return;
    if (roleRef.current === nextTab) return;
    roleRef.current = nextTab;
    setDuoSubTab(nextTab);
    stopAllOneBodyContinuousAudio();
    playOneBodyRoleSwitch(sfxMutedRef.current);
  }, []);

  const handleJoystickChange = useCallback((vx: number, vz: number) => {
    if (
      matchPhaseRef.current !== 'playing' ||
      !canControlLegs(effectiveModeRef.current, assignedRoleRef.current, roleRef.current)
    ) {
      joystickVecRef.current = { x: 0, z: 0 };
      return;
    }
    joystickVecRef.current = { x: vx, z: vz };
  }, []);

  const handleTriggerCough = useCallback(() => {
    if (matchPhaseRef.current !== 'playing') return;
    if (!canTriggerCough(effectiveModeRef.current, assignedRoleRef.current, roleRef.current)) return;
    if (coughCooldownRemRef.current > 0) return;

    coughCooldownRemRef.current = COUGH_COOLDOWN_MS / 1000;
    coughBubbleRemRef.current = COUGH_BUBBLE_DURATION_MS / 1000;
    const initLabel = (COUGH_COOLDOWN_MS / 1000).toFixed(1);
    lastCountdownTextRef.current = initLabel;
    setCoughCoolingDown(true);
    setCoughCountdownLabel(initLabel);

    const { x, z } = agentPosRef.current;
    coughBubbleWorldRef.current = { x, z };

    const coughId = `cough-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    lastSeenCoughIdRef.current = coughId;
    securityRef.current?.triggerCough(x, z);
    playOneBodyCough(sfxMutedRef.current);

    if (!effectiveIsSoloRef.current) {
      commitMultiplayerPatch({
        lastCough: {
          id: coughId,
          x: Math.round(x * 100) / 100,
          z: Math.round(z * 100) / 100,
          at: Date.now(),
        },
      });
    }

    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(25);
      } catch {
        // Ignore vibration denial
      }
    }
  }, [commitMultiplayerPatch]);

  const handleStationSolved = useCallback(
    (stationId: OneBodyStationId) => {
      if (matchPhaseRef.current !== 'playing') return;
      if (!canUseHands(effectiveModeRef.current, assignedRoleRef.current, roleRef.current)) return;
      const prev = heistStateRef.current;
      const next = applyStationSolved(prev, stationId);
      heistStateRef.current = next;
      setHeistState(next);

      if (stationId === 'vault_lock') {
        vaultWheelAngleRef.current = null;
      }

      if (!prev.vaultDoorOpen && next.vaultDoorOpen) {
        playOneBodyVaultDoorOpen(sfxMutedRef.current);
        showMilestoneToast(t.oneBodyVaultOpenedToast);
      } else if (stationId === 'laser_box' && !prev.lasersDisabled) {
        showMilestoneToast(t.oneBodyLasersOffToast);
      } else if (stationId === 'diamond_case' && !prev.hasDiamond) {
        showMilestoneToast(t.oneBodyDiamondStolenToast);
      }

      if (!effectiveIsSoloRef.current) {
        const patch: Record<string, unknown> = {};
        if (stationId === 'laser_box') {
          patch.lasersDisabled = true;
        } else if (stationId === 'keypad') {
          patch.keypadSolved = true;
          if (next.vaultDoorOpen) patch.vaultDoorOpen = true;
        } else if (stationId === 'vault_lock') {
          patch.vaultLockSolved = true;
          if (next.vaultDoorOpen) patch.vaultDoorOpen = true;
        } else if (stationId === 'diamond_case') {
          patch.hasDiamond = true;
          patch.cutterProgress = 100;
        }
        commitMultiplayerPatch(patch);
      }
    },
    [
      commitMultiplayerPatch,
      showMilestoneToast,
      t.oneBodyDiamondStolenToast,
      t.oneBodyLasersOffToast,
      t.oneBodyVaultOpenedToast,
    ]
  );

  const handleDiamondCutCommit = useCallback(
    (finalProgress: number) => {
      if (effectiveIsSoloRef.current) return;
      const clamped = Math.round(Math.max(0, Math.min(100, finalProgress)));
      commitMultiplayerPatch({ cutterProgress: clamped });
    },
    [commitMultiplayerPatch]
  );

  const handleVaultWheelRotate = useCallback((angleRad: number) => {
    vaultWheelAngleRef.current = angleRad;
  }, []);

  const launchRematch = useCallback(
    (overrideChoice?: OneBodyMapChoice) => {
      const chosenMapOption = sanitizeOneBodyMapChoice(
        overrideChoice ?? effectiveMapChoiceRef.current,
        completedMapsRef.current
      );
      setNewlyUnlockedMap(null);
      if (!effectiveIsSoloRef.current) {
        if (!effectiveIsHostRef.current) return;
        if (usingHarnessRef.current && harnessRef.current) {
          const playerIds = harnessRef.current.players.map((p) => getOneBodySeatKey(p.seat));
          const nextMapId = resolveUnlockedOneBodyMapId(
            chosenMapOption,
            completedMapsRef.current,
            activeMapDefRef.current.id
          );
          setHarnessState(createInitialOneBodyState(playerIds, Date.now(), Math.random, nextMapId));
          return;
        }
        void onRematchOneBody?.(chosenMapOption);
        return;
      }

      soloOutcomeReportedRef.current = false;
      soloMatchIdRef.current = `onebody-solo-${Date.now()}`;
      void onRematchOneBody?.(chosenMapOption);

      stopAllOneBodyContinuousAudio();
      clearAllInputsRef.current?.();
      const fresh = createInitialHeistState();
      const { heistSec, swapSec } = initialTimingsRef.current;

      heistStateRef.current = fresh;
      vaultWheelAngleRef.current = null;
      matchPhaseRef.current = 'playing';
      timeLeftRef.current = heistSec;
      lastDisplayTimeSecRef.current = Math.ceil(heistSec);
      courtCircuitRemRef.current = swapSec;
      lastDisplaySwapSecRef.current = Math.ceil(swapSec);
      lastSwapWarningStepRef.current = null;

      setMatchPhase('playing');
      setDisplayTimeSec(Math.ceil(heistSec));
      setDisplaySwapSec(Math.ceil(swapSec));
      setSwapWarningStep(null);
      setSwapsSurvived(0);
      setGlitchFlashActive(false);
      setNewRoleBanner(null);
      setShowPenaltyBadge(false);
      setDiamondCutProgress(0);
      setHeistState(fresh);
      setWireOrder(generateWireCutSequence());
      setTumblerTargets(generateSafeTumblerTargets());
      setAlertCount(0);
      setActiveAlert(null);
      setMilestoneToast(null);
      setRunSeq((n) => n + 1);
      resetRunSignalRef.current = true;
      playOneBodyRoleSwitch(sfxMutedRef.current);
    },
    [onRematchOneBody]
  );

  const handleReplay = useCallback(() => {
    launchRematch();
  }, [launchRematch]);

  const handlePlayNextMap = useCallback(
    (nextMapId: OneBodyMapId) => {
      handleSelectMapChoice(nextMapId);
      launchRematch(nextMapId);
    },
    [handleSelectMapChoice, launchRematch]
  );

  // Mount Three.js WebGL scene once
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    let disposed = false;

    // Detect software WebGL (SwiftShader/llvmpipe) before renderer creation
    let isSoftwareGl = false;
    try {
      const probeCanvas = document.createElement('canvas');
      const probeGl =
        probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (probeGl) {
        const dbg = probeGl.getExtension('WEBGL_debug_renderer_info');
        const rendererStr = dbg
          ? String(probeGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL))
          : '';
        isSoftwareGl = /swiftshader|llvmpipe|softpipe|mesa/i.test(rendererStr);
        const loseCtx = probeGl.getExtension('WEBGL_lose_context');
        loseCtx?.loseContext();
      }
    } catch {
      isSoftwareGl = false;
    }

    // Adaptive mobile GPU budget (cap DPR at 1.5 + halved dust particles for steady 60fps on iOS/Android)
    const isMobileGpu = isMobileDevice();
    let lastSyncedAgentX = Number.NaN;
    let lastSyncedAgentZ = Number.NaN;
    let lastSyncedAgentYaw = Number.NaN;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });

    const gl = renderer.getContext();
    renderer.setPixelRatio(getOptimalCanvasDpr(isSoftwareGl));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initialW = Math.max(container.clientWidth, 320);
    const initialH = Math.max(container.clientHeight, 320);
    renderer.setSize(initialW, initialH, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const initialMapDef = activeMapDefRef.current;
    const scene = new THREE.Scene();
    const museumBgColor = new THREE.Color(initialMapDef.theme.bgHex);
    const voidBgColor = new THREE.Color(VOID_BG_HEX);
    scene.background = museumBgColor.clone();
    const fog = new THREE.FogExp2(initialMapDef.theme.bgHex, 0.014);
    scene.fog = fog;

    // Studio IBL environment kept on all devices (metals + crystal diamond + 24K gold gleam reliably)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.65;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, initialW / initialH, 0.08, 120);
    scene.add(camera);

    // --- Studio Lighting (1 shadow caster + <= 4 localized accent pools per map) ---
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xe0f2fe, 1.35);
    keyLight.position.set(9, 19, 11);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 42;
      keyLight.shadow.camera.left = -15;
      keyLight.shadow.camera.right = 15;
      keyLight.shadow.camera.top = 12;
      keyLight.shadow.camera.bottom = -12;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    // Dynamic Zero-Leak Map World Builder (keeps WebGLRenderer, RoomEnvironment, and Agent rig intact on rematch)
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    interface MountedMapWorld {
      mapDef: OneBodyMapDef;
      museum: MuseumSceneRefs;
      security: OneBodySecurityController;
      diamondLight: THREE.PointLight;
      laserLight: THREE.PointLight;
      vaultFrontLight: THREE.PointLight;
      exitLight: THREE.PointLight;
    }

    const mountMapWorld = (nextMapDef: OneBodyMapDef): MountedMapWorld => {
      const nextMuseum = buildMuseumGroup(maxAnisotropy, !isSoftwareGl, isMobileGpu, nextMapDef);
      scene.add(nextMuseum.museumGroup);

      const isBankMap = nextMapDef.theme.architectureStyle === 'bank';
      const isLabMap = nextMapDef.theme.architectureStyle === 'lab';
      const isPenthouseMap = nextMapDef.theme.architectureStyle === 'penthouse';
      const isRiadMap = nextMapDef.theme.architectureStyle === 'riad';

      // Dynamic Map Security added INSIDE museumGroup so blind "Les Jambes" hides 100% of hazards!
      const nextSecurity = buildMuseumSecuritySystem(
        !isSoftwareGl,
        nextMapDef.lasers,
        nextMapDef.guards,
        isRiadMap ? 'brass' : 'cyber'
      );
      nextMuseum.museumGroup.add(nextSecurity.securityGroup);
      securityRef.current = nextSecurity;

      const isVerticalDoor = nextMapDef.vaultDoor.d > nextMapDef.vaultDoor.w;
      const diamondStation = nextMapDef.stations.find((s) => s.id === 'diamond_case');
      const laserStation = nextMapDef.stations.find((s) => s.id === 'laser_box');

      if (isRiadMap) {
        hemiLight.color.setHex(0xfff1d6);
        hemiLight.groundColor.setHex(0x6b442a);
        hemiLight.intensity = 1.04;
        keyLight.color.setHex(0xffe4b5);
        keyLight.intensity = 1.22;
      } else if (isLabMap) {
        hemiLight.color.setHex(0x6ee7b7);
        hemiLight.groundColor.setHex(0x042f2e);
        hemiLight.intensity = 0.92;
        keyLight.color.setHex(0xe0f2fe);
        keyLight.intensity = 1.35;
      } else if (isPenthouseMap) {
        hemiLight.color.setHex(0xfda4af);
        hemiLight.groundColor.setHex(0x1f0a29);
        hemiLight.intensity = 0.92;
        keyLight.color.setHex(0xe0f2fe);
        keyLight.intensity = 1.35;
      } else {
        hemiLight.color.setHex(0x93c5fd);
        hemiLight.groundColor.setHex(0x0f172a);
        hemiLight.intensity = 0.9;
        keyLight.color.setHex(0xe0f2fe);
        keyLight.intensity = 1.35;
      }

      const nextDiamondLight = new THREE.PointLight(
        nextMapDef.theme.diamondLightHex,
        isRiadMap ? 7.8 : isPenthouseMap ? 9.2 : isLabMap ? 9.0 : 8.5,
        12,
        1.65
      );
      nextDiamondLight.position.set(
        diamondStation?.x ?? 0,
        3.3,
        diamondStation?.z ?? -5.3
      );
      nextMuseum.museumGroup.add(nextDiamondLight);

      const nextLaserLight = new THREE.PointLight(
        isRiadMap ? 0xf59e0b : 0xff7a1a,
        isRiadMap ? 5.2 : 4.8,
        8,
        1.8
      );
      nextLaserLight.position.set(
        (laserStation?.x ?? -11.12) + (laserStation?.normalX ?? 1) * 1.5,
        2.3,
        (laserStation?.z ?? -2.4) + (laserStation?.normalZ ?? 0) * 1.5
      );
      nextMuseum.museumGroup.add(nextLaserLight);

      // Spotlight pooling outside the vault door (West for Z-axis doors, North for Riad SW vault, South for other X-axis doors)
      const nextVaultFrontLight = new THREE.PointLight(
        nextMapDef.theme.vaultDoorLightHex,
        isRiadMap ? 6.8 : isBankMap ? 7.5 : isLabMap || isPenthouseMap ? 6.4 : 4.6,
        isBankMap || isRiadMap ? 12 : isLabMap || isPenthouseMap ? 10 : 9,
        1.7
      );
      if (isVerticalDoor) {
        nextVaultFrontLight.position.set(
          nextMapDef.vaultDoor.x - 1.5,
          2.7,
          nextMapDef.vaultDoor.z
        );
      } else if (isRiadMap) {
        nextVaultFrontLight.position.set(
          nextMapDef.vaultDoor.x,
          2.7,
          nextMapDef.vaultDoor.z - 1.5
        );
      } else {
        nextVaultFrontLight.position.set(
          nextMapDef.vaultDoor.x,
          isBankMap || isPenthouseMap ? 2.9 : 2.5,
          nextMapDef.vaultDoor.z + 1.5
        );
      }
      nextMuseum.museumGroup.add(nextVaultFrontLight);

      const nextExitLight = new THREE.PointLight(
        isRiadMap ? 0xfbbf24 : 0x10b981,
        isRiadMap ? 5.2 : 4.4,
        8,
        1.8
      );
      nextExitLight.position.set(nextMapDef.exitZone.x, 2.1, nextMapDef.exitZone.z);
      nextMuseum.museumGroup.add(nextExitLight);

      if (isLabMap) {
        // Dedicated emerald bio-energy core pool inside museumGroup (auto-hidden when blind & auto-disposed on switch)
        const coreLight = new THREE.PointLight(0x10b981, 8.2, 14, 1.55);
        coreLight.position.set(-2.2, 2.5, -0.4);
        nextMuseum.museumGroup.add(coreLight);
      } else if (isPenthouseMap) {
        // Shimmering turquoise-aqua pool glow radiating over the central Infinity Pool & Fire-Pit
        const poolLight = new THREE.PointLight(0x22d3ee, 7.6, 13, 1.55);
        poolLight.position.set(1.6, 2.3, 2.2);
        nextMuseum.museumGroup.add(poolLight);
      } else if (isRiadMap) {
        // Warm golden Marrakech courtyard lantern glow over the Central Marble Fountain & Orange Trees
        const courtyardLight = new THREE.PointLight(0xf59e0b, 6.0, 17, 1.45);
        courtyardLight.position.set(0, 3.4, 0);
        nextMuseum.museumGroup.add(courtyardLight);
      }

      museumBgColor.setHex(nextMapDef.theme.bgHex);
      fog.color.setHex(nextMapDef.theme.bgHex);

      return {
        mapDef: nextMapDef,
        museum: nextMuseum,
        security: nextSecurity,
        diamondLight: nextDiamondLight,
        laserLight: nextLaserLight,
        vaultFrontLight: nextVaultFrontLight,
        exitLight: nextExitLight,
      };
    };

    let activeWorld = mountMapWorld(initialMapDef);

    // Optional test harness starting position near a station (or preserve live agent pose on WebGL restore)
    const testNearStationId = harnessRef.current?.nearStation ?? null;
    const testNearStationDef = testNearStationId
      ? activeWorld.mapDef.stations.find((s) => s.id === testNearStationId) ?? null
      : null;
    const restoringWebGl = webglRestoreSeq > 0;
    const startX = restoringWebGl
      ? agentPosRef.current.x
      : testNearStationDef
        ? testNearStationDef.x + testNearStationDef.normalX * 1.15
        : activeWorld.mapDef.spawn.x;
    const startZ = restoringWebGl
      ? agentPosRef.current.z
      : testNearStationDef
        ? testNearStationDef.z + testNearStationDef.normalZ * 1.15
        : activeWorld.mapDef.spawn.z;

    // Build Secret Agent rig & attach dedicated blind-mode glow light
    const agentRig = buildAgentRig(!isSoftwareGl);
    agentRig.root.position.set(startX, 0, startZ);
    agentRig.root.rotation.y = activeWorld.mapDef.spawn.yaw;
    scene.add(agentRig.root);

    const blindAgentLight = new THREE.PointLight(0x22d3ee, 0, 9, 1.5);
    blindAgentLight.position.set(0, 2.4, 1.2);
    agentRig.root.add(blindAgentLight);

    // Build First-Person 3D Gloved Hands rig attached to camera (visible in Hands idle mode)
    const fpHands = buildFirstPersonHandsRig();
    camera.add(fpHands.root);

    // --- Simulation & Camera State ---
    const agentState = {
      x: startX,
      z: startZ,
      vx: 0,
      vz: 0,
      yaw: activeWorld.mapDef.spawn.yaw,
      stridePhase: 0,
      speedNorm: 0,
      bumpAlpha: 0,
      bumpWorldAngle: 0,
      lastBumpAtMs: 0,
      cameraShake: 0,
      invulnerableRemSec: 0,
      vaultDoorSlide: heistStateRef.current.vaultDoorOpen ? 1 : 0,
      vitrineLift: heistStateRef.current.hasDiamond ? 1.05 : 0,
    };

    // Pre-allocated scratch vectors (zero per-frame allocations)
    const initialCam = computeSurveillanceCameraParams(initialW / initialH);
    camera.fov = initialCam.fov;
    camera.position.set(initialCam.x, initialCam.y, initialCam.z);
    const currentLookAt = new THREE.Vector3(initialCam.lookX, initialCam.lookY, initialCam.lookZ);
    const targetCamPos = new THREE.Vector3(initialCam.x, initialCam.y, initialCam.z);
    const targetLookAt = new THREE.Vector3(initialCam.lookX, initialCam.lookY, initialCam.lookZ);
    const scratchMacroPos = new THREE.Vector3();
    const scratchMacroLook = new THREE.Vector3();
    const scratchProjVec = new THREE.Vector3();
    camera.lookAt(currentLookAt);
    camera.updateProjectionMatrix();

    let currentRoleApplied: OneBodyRole | null = null;
    let currentHandsHadStation: boolean | null = null;
    let snapNextCameraFrame = true;

    // --- Keyboard Input (WASD + AZERTY ZQSD + Arrow Keys) ---
    const pressedKeys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'Space'
      ) {
        if (canControlLegs(effectiveModeRef.current, assignedRoleRef.current, roleRef.current)) {
          e.preventDefault();
        }
      }
      pressedKeys.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      pressedKeys.delete(e.code);
    };
    const clearKeys = () => {
      pressedKeys.clear();
      joystickVecRef.current = { x: 0, z: 0 };
      agentState.vx = 0;
      agentState.vz = 0;
    };
    clearAllInputsRef.current = clearKeys;
    let elapsed = 0;
    let prevTimeMs = performance.now();
    let rafId = 0;
    let timeoutId = 0;

    const onVisibilityChange = () => {
      if (document.hidden) {
        clearKeys();
        stopAllOneBodyContinuousAudio();
      } else {
        // Reset frame timestamp so backgrounded mobile tabs resume with zero dt spike
        prevTimeMs = performance.now();
      }
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);
    document.addEventListener('visibilitychange', onVisibilityChange);

    // Handle WebGL context loss & restoration cleanly while preserving heist/agent state
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglContextLost(true);
    };
    const onContextRestored = () => {
      setWebglContextLost(false);
      setWebglRestoreSeq((n) => n + 1);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored, false);

    // Responsive ResizeObserver
    let viewportW = initialW;
    let viewportH = initialH;
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(Math.round(entry.contentRect.width), 320);
      const h = Math.max(Math.round(entry.contentRect.height), 320);
      if (w === viewportW && h === viewportH) return;
      viewportW = w;
      viewportH = h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      renderer.render(scene, camera);
    });
    resizeObserver.observe(container);

    // Helper: fill scratch vectors for Hands station macro close-up (zero GC)
    const fillStationMacroVectors = (station: StationDef, elapsedSec: number) => {
      const sideX = station.normalZ;
      const sideZ = -station.normalX;
      const sway = Math.sin(elapsedSec * 0.85) * 0.055;
      const camX =
        station.x +
        station.normalX * station.cameraDist +
        sideX * (station.cameraSideOffset + sway);
      const camZ =
        station.z +
        station.normalZ * station.cameraDist +
        sideZ * (station.cameraSideOffset + sway);
      const camY = station.cameraY + Math.cos(elapsedSec * 0.7) * 0.025;
      scratchMacroPos.set(camX, camY, camZ);
      scratchMacroLook.set(station.x, station.focusY, station.z);
    };

    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      if (!isSoftwareGl) {
        rafId = window.requestAnimationFrame(cb);
        return;
      }
      if (typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext) {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (sync) {
          gl.flush();
          const poll = () => {
            if (disposed) {
              gl.deleteSync(sync);
              return;
            }
            const status = gl.clientWaitSync(sync, 0, 0);
            if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED) {
              gl.deleteSync(sync);
              timeoutId = window.setTimeout(cb, 14);
            } else {
              timeoutId = window.setTimeout(poll, 12);
            }
          };
          timeoutId = window.setTimeout(poll, 12);
          return;
        }
      }
      timeoutId = window.setTimeout(cb, 28);
    };

    const scheduleNext = afterDraw;

    const emitLiveAgentDoc = (
      matchId: string,
      moving: boolean,
      bumpDir: 'N' | 'S' | 'E' | 'W' | null,
      bumpAt: number
    ) => {
      const code = roomCodeRef.current;
      if (!code || effectiveIsSoloRef.current || usingHarnessRef.current) return;
      const docPayload: OneBodyAgentLiveDoc = {
        matchId,
        x: Math.round(agentState.x * 1000) / 1000,
        z: Math.round(agentState.z * 1000) / 1000,
        rotY: Math.round(agentState.yaw * 1000) / 1000,
        moving,
        bumpDir,
        bumpAt,
        updatedBy: effectiveLocalIdRef.current,
        updatedAt: Date.now(),
      };
      void writeOneBodyAgentLive(code, docPayload).catch(() => {});
    };

    const tick = () => {
      if (disposed) return;

      const nowMs = performance.now();
      const rawDt = Math.max(0.001, (nowMs - prevTimeMs) / 1000);
      const dt = Math.min(0.05, rawDt);
      const clockDt = Math.min(0.25, rawDt);
      prevTimeMs = nowMs;
      elapsed += dt;

      const isSolo = effectiveIsSoloRef.current;
      const mp = syncedStateRef.current;
      const mode = effectiveModeRef.current;
      const myAssignedRole = assignedRoleRef.current;
      const activeRoleNow = roleRef.current;
      let stillPlaying = matchPhaseRef.current === 'playing' && (isSolo || mp !== null);

      // 0a. Zero-Leak Dynamic Map Rebuild when activeMapId changes (e.g. Host switches map on Rematch)
      if (activeMapDefRef.current.id !== activeWorld.mapDef.id) {
        scene.remove(activeWorld.museum.museumGroup);
        disposeObject3D(activeWorld.museum.museumGroup);
        activeWorld = mountMapWorld(activeMapDefRef.current);
        currentRoleApplied = null;
        currentHandsHadStation = null;
        snapNextCameraFrame = true;
        resetRunSignalRef.current = true;
      }

      const mapDef = activeWorld.mapDef;
      const museum = activeWorld.museum;
      const security = activeWorld.security;
      const diamondLight = activeWorld.diamondLight;
      const exitLight = activeWorld.exitLight;

      // 0b. Handle Replay / Rematch Reset inside Three.js simulation loop (zero WebGL remount)
      if (resetRunSignalRef.current) {
        resetRunSignalRef.current = false;
        agentState.x = mapDef.spawn.x;
        agentState.z = mapDef.spawn.z;
        agentState.vx = 0;
        agentState.vz = 0;
        agentState.yaw = mapDef.spawn.yaw;
        agentState.bumpAlpha = 0;
        agentState.cameraShake = 0;
        agentState.invulnerableRemSec = 0;
        agentState.vaultDoorSlide = 0;
        agentState.vitrineLift = 0;
        coughCooldownRemRef.current = 0;
        coughBubbleRemRef.current = 0;
        setCoughCoolingDown(false);
        setCoughCountdownLabel('');
        for (let i = 0; i < security.guards.length; i++) {
          const def = mapDef.guards[i];
          const g = security.guards[i];
          if (def && g) {
            g.x = def.startX;
            g.z = def.startZ;
            g.yaw = def.startYaw;
            g.waypointIndex = def.startWaypointIndex;
            g.state = 'patrol';
            g.investigateTarget = null;
            g.investigateReached = false;
            g.pauseTimer = 0;
            g.alertTimer = 0;
          }
        }
      }

      // Apply remote Host security-alert spawn snap
      if (pendingSnapToSpawnRef.current) {
        pendingSnapToSpawnRef.current = false;
        agentState.invulnerableRemSec = ALERT_IMMUNITY_MS / 1000;
        agentState.x = mapDef.spawn.x;
        agentState.z = mapDef.spawn.z;
        agentState.vx = 0;
        agentState.vz = 0;
        agentState.yaw = mapDef.spawn.yaw;
        agentState.bumpAlpha = 0;
        agentState.cameraShake = 0.28;
      }

      // Smooth Court-Circuit Legs Handoff: initialize new Legs player from latest synced pose with zero velocity
      if (pendingRoleHandoffSnapRef.current) {
        pendingRoleHandoffSnapRef.current = false;
        agentState.vx = 0;
        agentState.vz = 0;
        wasMovingLocallyRef.current = false;
        const remote = remoteAgentRef.current;
        if (remote && mp && remote.matchId === mp.matchId) {
          agentState.x = remote.x;
          agentState.z = remote.z;
          agentState.yaw = remote.rotY;
        }
      }

      // 0b. Match Clock & 25s Court-Circuit Scheduling
      let securityClockElapsed = elapsed;
      if (stillPlaying) {
        if (isSolo) {
          // Solo local 120s countdown & 25s Court-Circuit (exact Step 4 behavior)
          const nextTime = Math.max(0, timeLeftRef.current - clockDt);
          timeLeftRef.current = nextTime;
          const nextDisplaySec = Math.ceil(nextTime);
          if (nextDisplaySec !== lastDisplayTimeSecRef.current) {
            const prevSec = lastDisplayTimeSecRef.current;
            lastDisplayTimeSecRef.current = nextDisplaySec;
            setDisplayTimeSec(nextDisplaySec);
            if (nextDisplaySec < prevSec && nextDisplaySec > 0 && nextDisplaySec <= 20) {
              playHeistTick(sfxMutedRef.current, nextDisplaySec <= 10);
            }
          }

          if (nextTime <= 0) {
            stillPlaying = false;
            matchPhaseRef.current = 'defeat';
            setMatchPhase('defeat');
            setSwapWarningStep(null);
            lastSwapWarningStepRef.current = null;
            clearKeys();
            stopAllOneBodyContinuousAudio();
            playHeistDefeat(sfxMutedRef.current);
            if (!soloOutcomeReportedRef.current) {
              soloOutcomeReportedRef.current = true;
              reportSoloOutcomeRef.current?.({
                matchId: soloMatchIdRef.current,
                outcome: 'defeat',
                grade: null,
                timeLeftSec: 0,
              });
            }
          } else {
            const swapInterval = initialTimingsRef.current.swapSec;
            const ccRes = stepCourtCircuitCycle(
              courtCircuitRemRef.current,
              clockDt,
              autoSwapEnabledRef.current,
              swapInterval
            );
            courtCircuitRemRef.current = ccRes.nextRemaining;

            const nextSwapDisplay = Math.max(1, Math.ceil(ccRes.nextRemaining));
            if (nextSwapDisplay !== lastDisplaySwapSecRef.current) {
              lastDisplaySwapSecRef.current = nextSwapDisplay;
              setDisplaySwapSec(nextSwapDisplay);
            }

            if (ccRes.triggered) {
              const rotatedRole = getNextRotatedRole(roleRef.current);
              roleRef.current = rotatedRole;
              setSoloRole(rotatedRole);
              clearKeys();
              stopAllOneBodyContinuousAudio();
              triggerCourtCircuitEffects(rotatedRole);
            } else if (ccRes.warningStep !== lastSwapWarningStepRef.current) {
              lastSwapWarningStepRef.current = ccRes.warningStep;
              setSwapWarningStep(ccRes.warningStep);
              if (ccRes.warningStep !== null) {
                playShortCircuitWarning(sfxMutedRef.current, ccRes.warningStep);
              }
            }
          }
        } else if (mp) {
          // Multiplayer: compute exact shared clock locally at 60fps from `startedAt` + `timePenaltySec` (ZERO 1s Firestore writes!)
          const { heistSec, swapSec } = initialTimingsRef.current;
          const sharedClock = computeSyncedHeistClock(
            mp.startedAt,
            mp.timePenaltySec,
            Date.now(),
            heistSec,
            swapSec
          );
          securityClockElapsed = sharedClock.elapsedSec;
          timeLeftRef.current = sharedClock.timeLeftSec;

          const nextDisplaySec = Math.ceil(sharedClock.timeLeftSec);
          if (nextDisplaySec !== lastDisplayTimeSecRef.current) {
            const prevSec = lastDisplayTimeSecRef.current;
            lastDisplayTimeSecRef.current = nextDisplaySec;
            setDisplayTimeSec(nextDisplaySec);
            if (nextDisplaySec < prevSec && nextDisplaySec > 0 && nextDisplaySec <= 20) {
              playHeistTick(sfxMutedRef.current, nextDisplaySec <= 10);
            }
          }

          const nextSwapDisplay = Math.max(1, Math.ceil(sharedClock.swapRemainingSec));
          if (nextSwapDisplay !== lastDisplaySwapSecRef.current) {
            lastDisplaySwapSecRef.current = nextSwapDisplay;
            setDisplaySwapSec(nextSwapDisplay);
          }

          if (sharedClock.swapWarningStep !== lastSwapWarningStepRef.current) {
            lastSwapWarningStepRef.current = sharedClock.swapWarningStep;
            setSwapWarningStep(sharedClock.swapWarningStep);
            if (sharedClock.swapWarningStep !== null) {
              playShortCircuitWarning(sfxMutedRef.current, sharedClock.swapWarningStep);
            }
          }

          // Host-authoritative timeout Defeat
          if (sharedClock.timeLeftSec <= 0) {
            if (effectiveIsHostRef.current && !hostEndingCommittedRef.current) {
              hostEndingCommittedRef.current = true;
              commitMultiplayerPatch(
                { matchPhase: 'defeat', finalTimeLeftSec: 0, finalGrade: null },
                true
              );
            }
          } else if (
            effectiveIsHostRef.current &&
            sharedClock.expectedSwapIndex > mp.swapIndex &&
            sharedClock.expectedSwapIndex > lastCommittedSwapIndexRef.current
          ) {
            // Host-authoritative synchronized 25s Court-Circuit Role Swap
            lastCommittedSwapIndexRef.current = sharedClock.expectedSwapIndex;
            const nextAssignments = rotateRoleAssignments(
              mp.mode,
              mp.roleOrder,
              mp.roleAssignments
            );
            commitMultiplayerPatch({
              swapIndex: sharedClock.expectedSwapIndex,
              roleAssignments: nextAssignments,
            });
          }
        }
      }

      // 1. Movement Physics (Local Authority when Solo Legs OR Multiplayer assigned 'legs'; Smooth 60fps Interpolation otherwise)
      const isLocalLegsAuthority = canControlLegs(mode, myAssignedRole, activeRoleNow);
      const heist = heistStateRef.current;
      const activeWalls = getActiveMapWalls(mapDef, heist.vaultDoorOpen);

      let frameSpeed = 0;

      if (isSolo || isLocalLegsAuthority) {
        let inputX = 0;
        let inputZ = 0;
        if (stillPlaying && activeRoleNow === 'legs') {
          if (pressedKeys.has('KeyA') || pressedKeys.has('KeyQ') || pressedKeys.has('ArrowLeft')) {
            inputX -= 1;
          }
          if (pressedKeys.has('KeyD') || pressedKeys.has('ArrowRight')) {
            inputX += 1;
          }
          if (pressedKeys.has('KeyW') || pressedKeys.has('KeyZ') || pressedKeys.has('ArrowUp')) {
            inputZ -= 1;
          }
          if (pressedKeys.has('KeyS') || pressedKeys.has('ArrowDown')) {
            inputZ += 1;
          }
          if (Math.hypot(joystickVecRef.current.x, joystickVecRef.current.z) > 0.05) {
            inputX = joystickVecRef.current.x;
            inputZ = joystickVecRef.current.z;
          }

          const mag = Math.hypot(inputX, inputZ);
          if (mag > 1) {
            inputX /= mag;
            inputZ /= mag;
          }
        }

        const targetVx = stillPlaying ? inputX * AGENT_MAX_SPEED : 0;
        const targetVz = stillPlaying ? inputZ * AGENT_MAX_SPEED : 0;
        const accelRate = Math.hypot(inputX, inputZ) > 0.05 ? 14 : 11;
        const blend = 1 - Math.exp(-accelRate * dt);
        agentState.vx += (targetVx - agentState.vx) * blend;
        agentState.vz += (targetVz - agentState.vz) * blend;

        if (
          !stillPlaying ||
          (Math.hypot(agentState.vx, agentState.vz) < 0.02 && Math.hypot(inputX, inputZ) < 0.02)
        ) {
          agentState.vx = 0;
          agentState.vz = 0;
        }

        let bumpedNowDir: 'N' | 'S' | 'E' | 'W' | null = null;
        let bumpedNowEpoch = 0;

        if (stillPlaying && Math.hypot(agentState.vx, agentState.vz) > 0.005) {
          const moveRes = moveAgentWithWallSlide(
            agentState.x,
            agentState.z,
            agentState.vx,
            agentState.vz,
            dt,
            AGENT_RADIUS,
            activeWalls
          );
          agentState.x = moveRes.x;
          agentState.z = moveRes.z;
          agentState.vx = moveRes.vx;
          agentState.vz = moveRes.vz;

          if (moveRes.bumped && activeRoleNow === 'legs') {
            agentState.bumpWorldAngle = Math.atan2(-moveRes.bumpNormalX, -moveRes.bumpNormalZ);
            if (nowMs - agentState.lastBumpAtMs > 260) {
              agentState.lastBumpAtMs = nowMs;
              agentState.bumpAlpha = 1.0;
              agentState.cameraShake = 0.22;
              bumpedNowDir = computeBumpDirection(moveRes.bumpNormalX, moveRes.bumpNormalZ);
              bumpedNowEpoch = Date.now();
              triggerWallBumpFlash();
              playOneBodyWallBump(sfxMutedRef.current);
              if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
                try {
                  navigator.vibrate(35);
                } catch {
                  // Ignore vibration denial
                }
              }
            }
          }
        }

        const desiredMoveMag = Math.hypot(inputX, inputZ);
        if (stillPlaying && desiredMoveMag > 0.08) {
          const desiredYaw = Math.atan2(inputX, inputZ);
          agentState.yaw = shortestAngleLerp(
            agentState.yaw,
            desiredYaw,
            1 - Math.exp(-13 * dt)
          );
        }

        frameSpeed = Math.hypot(agentState.vx, agentState.vz);

        // Throttled ~12 Hz Live Agent Position Writes to isolated `liveSync/onebodyAgent` (ONLY while moving > 0.04u + stop/bump)
        if (!isSolo && mp && stillPlaying && isLocalLegsAuthority) {
          const isMovingNow = frameSpeed > 0.04;
          const shouldEmitStop = wasMovingLocallyRef.current && !isMovingNow;
          const shouldEmitBump = bumpedNowDir !== null;
          const distDelta = Number.isFinite(lastSyncedAgentX)
            ? Math.hypot(agentState.x - lastSyncedAgentX, agentState.z - lastSyncedAgentZ)
            : Infinity;
          let yawDelta = Number.isFinite(lastSyncedAgentYaw)
            ? Math.abs(agentState.yaw - lastSyncedAgentYaw)
            : Infinity;
          if (yawDelta > Math.PI) yawDelta = Math.abs(Math.PI * 2 - yawDelta);
          const movedMeaningfully = distDelta > 0.04 || yawDelta > 0.05;
          const shouldEmitTick =
            isMovingNow &&
            movedMeaningfully &&
            nowMs - lastAgentSyncSentMsRef.current >= ONE_BODY_AGENT_SYNC_INTERVAL_MS;

          if (shouldEmitBump || shouldEmitStop || shouldEmitTick) {
            lastAgentSyncSentMsRef.current = nowMs;
            lastSyncedAgentX = agentState.x;
            lastSyncedAgentZ = agentState.z;
            lastSyncedAgentYaw = agentState.yaw;
            emitLiveAgentDoc(mp.matchId, isMovingNow, bumpedNowDir, bumpedNowEpoch);
          }
          wasMovingLocallyRef.current = isMovingNow;
        }
      } else {
        // Remote Client ('eyes', 'hands', 'eyes_hands', 'copilot'): Smooth 60fps Exponential Interpolation
        const remote = remoteAgentRef.current;
        if (remote && mp && remote.matchId === mp.matchId) {
          const prevX = agentState.x;
          const prevZ = agentState.z;
          const interpAlpha = 1 - Math.exp(-16 * dt);
          agentState.x += (remote.x - agentState.x) * interpAlpha;
          agentState.z += (remote.z - agentState.z) * interpAlpha;
          agentState.yaw = shortestAngleLerp(agentState.yaw, remote.rotY, interpAlpha);

          const dispSpeed = Math.hypot(agentState.x - prevX, agentState.z - prevZ) / Math.max(dt, 0.008);
          frameSpeed = remote.moving ? Math.max(dispSpeed, AGENT_MAX_SPEED * 0.45) : dispSpeed;

          if (remote.bumpAt > lastSeenRemoteBumpAtRef.current && remote.bumpDir) {
            lastSeenRemoteBumpAtRef.current = remote.bumpAt;
            const ang = bumpDirToWorldAngle(remote.bumpDir);
            if (ang !== null) {
              agentState.bumpWorldAngle = ang;
              agentState.bumpAlpha = 0.85;
            }
          }
        }
      }

      // 2. Step 2/3/4/5 Museum Security Update (Deterministic shared elapsedSec; Host-authoritative alerts in multiplayer)
      if (stillPlaying) {
        if (agentState.invulnerableRemSec > 0) {
          agentState.invulnerableRemSec = Math.max(0, agentState.invulnerableRemSec - dt);
        }
        security.lasersDisabled = heist.lasersDisabled;
        const isAuthoritativeForSecurity = isSolo || effectiveIsHostRef.current;
        const canDetect =
          isAuthoritativeForSecurity && agentState.invulnerableRemSec <= 0 && !heist.extracted;
        const secRes = security.update(
          dt,
          securityClockElapsed,
          agentState.x,
          agentState.z,
          canDetect,
          activeWalls
        );

        if (secRes.trippedLaserId || secRes.spottingGuardId) {
          const kind: SecurityAlertKind = secRes.trippedLaserId ? 'laser' : 'guard';
          agentState.invulnerableRemSec = ALERT_IMMUNITY_MS / 1000;
          agentState.x = mapDef.spawn.x;
          agentState.z = mapDef.spawn.z;
          agentState.vx = 0;
          agentState.vz = 0;
          agentState.yaw = mapDef.spawn.yaw;
          agentState.bumpAlpha = 0;
          agentState.cameraShake = 0.28;
          security.releaseSpawnCampers(mapDef.spawn.x, mapDef.spawn.z);

          if (isSolo) {
            const penalizedSec = applySecurityAlertPenalty(
              timeLeftRef.current,
              ALERT_TIME_PENALTY_SEC
            );
            timeLeftRef.current = penalizedSec;
            const penalizedDisplay = Math.ceil(penalizedSec);
            lastDisplayTimeSecRef.current = penalizedDisplay;
            setDisplayTimeSec(penalizedDisplay);

            triggerSecurityAlert(kind);

            if (penalizedSec <= 0) {
              stillPlaying = false;
              matchPhaseRef.current = 'defeat';
              setMatchPhase('defeat');
              setSwapWarningStep(null);
              lastSwapWarningStepRef.current = null;
              clearKeys();
              stopAllOneBodyContinuousAudio();
              playHeistDefeat(sfxMutedRef.current);
              if (!soloOutcomeReportedRef.current) {
                soloOutcomeReportedRef.current = true;
                reportSoloOutcomeRef.current?.({
                  matchId: soloMatchIdRef.current,
                  outcome: 'defeat',
                  grade: null,
                  timeLeftSec: 0,
                });
              }
            }
          } else if (mp && effectiveIsHostRef.current) {
            const alertId = `alert-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
            lastSeenAlertIdRef.current = alertId;
            const nextPenalty = mp.timePenaltySec + ALERT_TIME_PENALTY_SEC;
            const nextAlertsCount = mp.alertsCount + 1;
            const { heistSec, swapSec } = initialTimingsRef.current;
            const postClock = computeSyncedHeistClock(
              mp.startedAt,
              nextPenalty,
              Date.now(),
              heistSec,
              swapSec
            );
            const isDefeatNow = postClock.timeLeftSec <= 0;

            triggerSecurityAlert(kind, nextAlertsCount);
            // Reset isolated liveSync/onebodyAgent back to spawn immediately
            emitLiveAgentDoc(mp.matchId, false, null, 0);
            commitMultiplayerPatch(
              {
                timePenaltySec: nextPenalty,
                alertsCount: nextAlertsCount,
                lastAlert: { id: alertId, reason: kind, at: Date.now() },
                ...(isDefeatNow
                  ? { matchPhase: 'defeat', finalTimeLeftSec: 0, finalGrade: null }
                  : {}),
              },
              isDefeatNow ? true : undefined
            );
          }
        }
      }

      // 2b. Extraction Zone Check (Solo or Host-Authoritative in Multiplayer)
      if (
        stillPlaying &&
        (isSolo || effectiveIsHostRef.current) &&
        heist.hasDiamond &&
        !heist.extracted
      ) {
        const nextHeist = evaluateExtraction(heist, agentState.x, agentState.z, mapDef.exitZone);
        if (nextHeist.extracted) {
          heistStateRef.current = nextHeist;
          setHeistState(nextHeist);
          if (isSolo) {
            stillPlaying = false;
            const finalTimeLeftSec = Math.max(0, Math.ceil(timeLeftRef.current));
            const finalGrade = computeHeistGrade(finalTimeLeftSec, alertCountRef.current);
            matchPhaseRef.current = 'victory';
            setMatchPhase('victory');
            setSwapWarningStep(null);
            lastSwapWarningStepRef.current = null;
            clearKeys();
            stopAllOneBodyContinuousAudio();
            playHeistVictory(sfxMutedRef.current);
            if (!soloOutcomeReportedRef.current) {
              soloOutcomeReportedRef.current = true;
              reportSoloOutcomeRef.current?.({
                matchId: soloMatchIdRef.current,
                outcome: 'victory',
                grade: finalGrade,
                timeLeftSec: finalTimeLeftSec,
              });
            }
          } else if (!hostEndingCommittedRef.current) {
            hostEndingCommittedRef.current = true;
            const finalTimeLeftSec = Math.max(0, Math.ceil(timeLeftRef.current));
            const finalGrade = computeHeistGrade(finalTimeLeftSec, mp?.alertsCount ?? 0);
            commitMultiplayerPatch(
              {
                extracted: true,
                matchPhase: 'victory',
                finalTimeLeftSec,
                finalGrade,
              },
              true
            );
          }
          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            try {
              navigator.vibrate([45, 35, 90]);
            } catch {
              // Ignore vibration denial
            }
          }
        }
      }

      // Sync agent live position ref for Cough button
      agentPosRef.current.x = agentState.x;
      agentPosRef.current.z = agentState.z;

      // Sync discrete guard AI state summary + fire Guard Suspicious chime when entering '?' investigate
      const nextSummary = security.getActiveGuardStatesSummary();
      if (nextSummary !== lastGuardsSummaryRef.current) {
        const prevHadInvestigate = lastGuardsSummaryRef.current.includes(':investigate');
        const nextHasInvestigate = nextSummary.includes(':investigate');
        if (stillPlaying && nextHasInvestigate && !prevHadInvestigate) {
          playGuardSuspicious(sfxMutedRef.current);
        }
        lastGuardsSummaryRef.current = nextSummary;
        setGuardsSummary(nextSummary);
      }

      // 3. Continuous Station Proximity Check (<= 2.5 units)
      const nearest = findNearestStation(agentState.x, agentState.z, mapDef.stations);
      const nearestId: OneBodyStationId | null = nearest ? nearest.station.id : null;
      if (nearestId !== lastStationIdRef.current) {
        lastStationIdRef.current = nearestId;
        setNearbyStation(nearestId);
        if (stillPlaying && activeRoleNow === 'hands' && nearestId !== null) {
          playOneBodyStationLock(sfxMutedRef.current);
        }
      }

      // 4. Apply Role Visual Mode Switches (100% Blind Void vs Museum vs Hands Macro)
      const handsHasStation = activeRoleNow === 'hands' && nearest !== null;
      if (
        activeRoleNow !== currentRoleApplied ||
        (activeRoleNow === 'hands' && handsHasStation !== currentHandsHadStation)
      ) {
        const isFirstSwitch = currentRoleApplied !== activeRoleNow;
        currentRoleApplied = activeRoleNow;
        currentHandsHadStation = handsHasStation;

        const isRiadScene = mapDef.theme.architectureStyle === 'riad';
        if (activeRoleNow === 'eyes') {
          museum.museumGroup.visible = true;
          agentRig.root.visible = true;
          agentRig.setBlindHologramMode(false);
          fpHands.root.visible = false;
          scene.background = museumBgColor;
          fog.color.copy(museumBgColor);
          fog.density = isRiadScene ? 0.008 : 0.013;
          hemiLight.intensity = isRiadScene ? 1.04 : 0.92;
          keyLight.intensity = isRiadScene ? 1.22 : 1.35;
          blindAgentLight.intensity = 0;
          snapNextCameraFrame = true;
        } else if (activeRoleNow === 'legs') {
          museum.museumGroup.visible = false;
          agentRig.root.visible = true;
          agentRig.setBlindHologramMode(true);
          fpHands.root.visible = false;
          scene.background = voidBgColor;
          fog.color.copy(voidBgColor);
          fog.density = 0.036;
          hemiLight.intensity = 0.25;
          keyLight.intensity = 0.3;
          blindAgentLight.intensity = 4.6;
          snapNextCameraFrame = true;
        } else {
          // role === 'hands'
          museum.museumGroup.visible = true;
          agentRig.root.visible = false;
          agentRig.setBlindHologramMode(false);
          fpHands.root.visible = !handsHasStation;
          scene.background = museumBgColor;
          fog.color.copy(museumBgColor);
          fog.density = isRiadScene ? 0.011 : 0.018;
          hemiLight.intensity = isRiadScene ? 1.12 : 1.05;
          keyLight.intensity = isRiadScene ? 1.32 : 1.45;
          blindAgentLight.intensity = 0;
          if (isFirstSwitch) {
            snapNextCameraFrame = true;
          }
        }
      }

      // 5. Animate Agent Stride, Idle Breathing, Invulnerability Shimmer, Blind Sonar & Wall-Bump Arc
      const speedNorm = Math.min(1, frameSpeed / AGENT_MAX_SPEED);
      agentState.speedNorm += (speedNorm - agentState.speedNorm) * (1 - Math.exp(-10 * dt));
      if (agentState.speedNorm > 0.04) {
        agentState.stridePhase += dt * (7.5 + agentState.speedNorm * 5.2);
      }

      agentRig.root.position.set(agentState.x, 0, agentState.z);
      agentRig.root.rotation.y = agentState.yaw;

      if (activeRoleNow !== 'hands') {
        const isInvulnerable = agentState.invulnerableRemSec > 0;
        agentRig.bodyPivot.visible = !isInvulnerable || Math.floor(elapsed * 12) % 2 === 0;
      }

      const stride = Math.sin(agentState.stridePhase) * 0.62 * agentState.speedNorm;
      const bounce = Math.abs(Math.cos(agentState.stridePhase)) * 0.065 * agentState.speedNorm;
      const idleBreath = Math.sin(elapsed * 2.4) * 0.018 * (1 - agentState.speedNorm);

      agentRig.leftLeg.rotation.x = stride;
      agentRig.rightLeg.rotation.x = -stride;
      agentRig.leftArm.rotation.x = -stride * 0.78;
      agentRig.rightArm.rotation.x = stride * 0.78;
      agentRig.bodyPivot.position.y = bounce + idleBreath;
      agentRig.bodyPivot.rotation.x = agentState.speedNorm * 0.12;

      const locScale = 1 + Math.sin(elapsed * 3.2) * 0.06;
      agentRig.locatorRing.scale.set(locScale, locScale, 1);

      if (activeRoleNow === 'legs') {
        const pulseA = (elapsed * 0.55) % 1;
        const pulseB = (elapsed * 0.55 + 0.5) % 1;
        const sA = 0.8 + pulseA * 2.5;
        const sB = 0.8 + pulseB * 2.5;
        agentRig.sonarRingA.scale.set(sA, sA, 1);
        (agentRig.sonarRingA.material as THREE.MeshBasicMaterial).opacity = (1 - pulseA) * 0.62;
        agentRig.sonarRingB.scale.set(sB, sB, 1);
        (agentRig.sonarRingB.material as THREE.MeshBasicMaterial).opacity = (1 - pulseB) * 0.52;

        agentRig.directionArrow.position.z = 0.96 + Math.sin(elapsed * 5.0) * 0.07;
      }

      if (agentState.bumpAlpha > 0.01) {
        agentState.bumpAlpha = Math.max(0, agentState.bumpAlpha - dt * 3.1);
        agentRig.bumpArcGroup.visible = true;
        agentRig.bumpArcGroup.rotation.y = agentState.bumpWorldAngle - agentState.yaw;
        const expand = 1 + (1 - agentState.bumpAlpha) * 0.42;
        agentRig.bumpArcGroup.scale.set(expand, 1, expand);
        agentRig.bumpArcMat.opacity = agentState.bumpAlpha * 0.9;
      } else {
        agentRig.bumpArcGroup.visible = false;
      }

      agentRig.carriedDiamond.visible = heist.hasDiamond && activeRoleNow !== 'hands';
      if (agentRig.carriedDiamond.visible) {
        agentRig.carriedDiamond.rotation.y = elapsed * 2.2;
        agentRig.carriedDiamond.position.y = 1.38 + Math.sin(elapsed * 4.5) * 0.05;
      }

      // 6. Animate Museum Props + Real-Time 3D Heist Progression
      if (museum.museumGroup.visible) {
        const targetDoorSlide = heist.vaultDoorOpen ? 1 : 0;
        agentState.vaultDoorSlide +=
          (targetDoorSlide - agentState.vaultDoorSlide) * Math.min(1, dt * 4.5);
        const leafOffset =
          museum.vaultDoorClosedOffset + agentState.vaultDoorSlide * museum.vaultDoorSlideDist;
        museum.vaultDoorLeft.position.x = -leafOffset;
        museum.vaultDoorRight.position.x = leafOffset;

        const leftUnlockedColor = heist.vaultLockSolved ? COLOR_LED_GREEN : COLOR_LED_RED;
        const rightUnlockedColor = heist.keypadSolved ? COLOR_LED_GREEN : COLOR_LED_RED;
        museum.vaultDoorLedLeftMat.color.copy(leftUnlockedColor);
        museum.vaultDoorLedLeftMat.emissive.copy(leftUnlockedColor);
        museum.vaultDoorLockBarLeftMat.color.copy(leftUnlockedColor);
        museum.vaultDoorLockBarLeftMat.emissive.copy(leftUnlockedColor);

        museum.vaultDoorLedRightMat.color.copy(rightUnlockedColor);
        museum.vaultDoorLedRightMat.emissive.copy(rightUnlockedColor);
        museum.vaultDoorLockBarRightMat.color.copy(rightUnlockedColor);
        museum.vaultDoorLockBarRightMat.emissive.copy(rightUnlockedColor);

        museum.diamondVisualGroup.visible = !heist.hasDiamond;
        const targetVitrineLift = heist.hasDiamond ? 1.05 : 0;
        agentState.vitrineLift += (targetVitrineLift - agentState.vitrineLift) * Math.min(1, dt * 5);
        museum.diamondVitrineGroup.position.y = agentState.vitrineLift;
        museum.diamondVitrineGlassMat.opacity = heist.hasDiamond ? 0.04 : 0.16;
        diamondLight.intensity = heist.hasDiamond ? 2.2 : 8.5;

        if (!heist.hasDiamond) {
          const diamondY = 1.66 + Math.sin(elapsed * 2.1) * 0.09;
          museum.diamondOuter.position.y = diamondY;
          museum.diamondOuter.rotation.y = elapsed * 0.9;
          museum.diamondInner.position.y = diamondY;
          museum.diamondInner.rotation.y = -elapsed * 1.4;
          museum.diamondHaloA.position.y = diamondY;
          museum.diamondHaloA.rotation.z = elapsed * 1.1;
          museum.diamondHaloB.position.y = diamondY;
          museum.diamondHaloB.rotation.z = -elapsed * 0.85;
        }

        if (vaultWheelAngleRef.current !== null) {
          museum.vaultWheel.rotation.z = -vaultWheelAngleRef.current;
        } else {
          museum.vaultWheel.rotation.z = heist.vaultLockSolved
            ? Math.PI * 0.25
            : Math.sin(elapsed * 0.7) * 0.12;
        }
        const vaultRingColor = heist.vaultLockSolved ? COLOR_LED_GREEN : COLOR_VAULT_MAGENTA;
        museum.vaultLockGlowMat.color.copy(vaultRingColor);
        museum.vaultLockGlowMat.emissive.copy(vaultRingColor);

        museum.laserLeds.forEach((led, idx) => {
          const mat = led.material as THREE.MeshStandardMaterial;
          if (heist.lasersDisabled) {
            mat.color.copy(COLOR_LED_GREEN);
            mat.emissive.copy(COLOR_LED_GREEN);
            mat.emissiveIntensity = 2.0;
          } else {
            mat.color.copy(COLOR_LED_RED);
            mat.emissive.copy(COLOR_LED_RED);
            const pulse = 0.7 + 0.3 * Math.sin(elapsed * (3.2 + idx * 1.6) + idx);
            mat.emissiveIntensity = pulse > 0.85 ? 2.6 : 0.45;
          }
        });

        const kpMat = museum.keypadLockLed.material as THREE.MeshStandardMaterial;
        if (heist.keypadSolved) {
          kpMat.color.copy(COLOR_LED_GREEN);
          kpMat.emissive.copy(COLOR_LED_GREEN);
          kpMat.emissiveIntensity = 2.4;
        } else {
          kpMat.color.copy(COLOR_LED_RED);
          kpMat.emissive.copy(COLOR_LED_RED);
          kpMat.emissiveIntensity = 0.7 + 1.6 * (0.5 + 0.5 * Math.sin(elapsed * 4.5));
        }

        const isRiadStyle = mapDef.theme.architectureStyle === 'riad';
        const exitPulse = 0.5 + 0.5 * Math.sin(elapsed * (heist.hasDiamond ? 8.5 : 4.2));
        museum.exitPadMat.emissiveIntensity = isRiadStyle
          ? heist.hasDiamond
            ? 0.36 + exitPulse * 0.26
            : 0.14
          : heist.hasDiamond
            ? 0.52 + exitPulse * 0.42
            : 0.24;
        museum.exitNeonMat.emissiveIntensity = isRiadStyle
          ? heist.hasDiamond
            ? 1.15 + exitPulse * 0.48
            : 0.28
          : heist.hasDiamond
            ? 2.8 + exitPulse * 1.1
            : 1.85;
        exitLight.intensity = heist.hasDiamond ? 9.5 + exitPulse * 3.0 : isRiadStyle ? 5.2 : 4.4;

        museum.exitChevrons.forEach((chev, idx) => {
          const wave = 0.5 + 0.5 * Math.sin(elapsed * (heist.hasDiamond ? 7.5 : 4.2) - idx * 1.3);
          (chev.material as THREE.MeshBasicMaterial).opacity =
            (heist.hasDiamond ? 0.55 : 0.32) + wave * (heist.hasDiamond ? 0.45 : 0.68);
        });

        // Secret Lab animated centerpiece: counter-rotating Holographic Bio-Server Core, Cryo Pods & NW Beacons
        if (museum.labCoreRingEmerald) {
          museum.labCoreRingEmerald.rotation.z = elapsed * 0.85;
          museum.labCoreRingEmerald.rotation.y = elapsed * 0.4;
        }
        if (museum.labCoreRingMagenta) {
          museum.labCoreRingMagenta.rotation.z = -elapsed * 0.72;
          museum.labCoreRingMagenta.rotation.y = -elapsed * 0.5;
        }
        if (museum.labCoreEnergyColumn) {
          const coreMat = museum.labCoreEnergyColumn.material as THREE.MeshStandardMaterial;
          coreMat.emissiveIntensity = 1.9 + 0.65 * Math.sin(elapsed * 2.8);
        }
        if (museum.labCoreServerLeds && museum.labCoreServerLeds.length > 0) {
          for (let i = 0; i < museum.labCoreServerLeds.length; i++) {
            const ledMat = museum.labCoreServerLeds[i].material as THREE.MeshStandardMaterial;
            const pulse = 0.5 + 0.5 * Math.sin(elapsed * (3.1 + (i % 4) * 1.1) + i * 0.9);
            ledMat.emissiveIntensity = pulse > 0.62 ? 2.3 : 0.45;
          }
        }
        if (museum.labCryoCores && museum.labCryoCores.length > 0) {
          for (let i = 0; i < museum.labCryoCores.length; i++) {
            const core = museum.labCryoCores[i];
            core.position.y = 1.12 + Math.sin(elapsed * 2.0 + i * 1.45) * 0.08;
            core.rotation.y = elapsed * 0.9 + i * 0.8;
          }
        }
        if (museum.labExitBeacons && museum.labExitBeacons.length > 0) {
          for (let i = 0; i < museum.labExitBeacons.length; i++) {
            const beaconMat = museum.labExitBeacons[i].material as THREE.MeshStandardMaterial;
            beaconMat.emissiveIntensity = heist.hasDiamond
              ? 2.4 + 1.0 * Math.sin(elapsed * 7.0 + i * 0.8)
              : 1.4 + 0.65 * Math.sin(elapsed * 2.8 + i * 0.8);
          }
        }

        // Cyber Penthouse animated centerpiece: Infinity Pool shimmer, Fire-Pit flame core & NE Helipad aviation beacons
        if (museum.penthousePoolWaterMat) {
          museum.penthousePoolWaterMat.emissiveIntensity = 0.85 + 0.22 * Math.sin(elapsed * 2.2);
        }
        if (museum.penthouseFireCore) {
          museum.penthouseFireCore.rotation.y = elapsed * 1.1;
          museum.penthouseFireCore.position.y = 1.24 + Math.sin(elapsed * 3.8) * 0.04;
          const fireMat = museum.penthouseFireCore.material as THREE.MeshStandardMaterial;
          fireMat.emissiveIntensity = 1.25 + 0.3 * Math.sin(elapsed * 5.2);
        }
        if (museum.penthouseFireHalo) {
          museum.penthouseFireHalo.rotation.z = elapsed * 0.65;
          museum.penthouseFireHalo.rotation.y = elapsed * 0.45;
        }
        if (museum.penthouseHelipadBeacons && museum.penthouseHelipadBeacons.length > 0) {
          for (let i = 0; i < museum.penthouseHelipadBeacons.length; i++) {
            const bMat = museum.penthouseHelipadBeacons[i].material as THREE.MeshStandardMaterial;
            const blink = Math.sin(elapsed * (heist.hasDiamond ? 8.5 : 3.8) + i * 1.57);
            bMat.emissiveIntensity = heist.hasDiamond
              ? blink > 0 ? 3.2 : 1.0
              : blink > 0.25 ? 2.4 : 0.65;
          }
        }

        // Royal Riad animated centerpiece: turquoise fountain shimmer, gentle water-jet plume, expanding ripple & flickering brass lanterns
        if (museum.riadWaterMat) {
          museum.riadWaterMat.emissiveIntensity = 0.28 + 0.14 * Math.sin(elapsed * 2.4);
        }
        if (museum.riadWaterJet) {
          const jetPulse = 0.9 + 0.16 * Math.sin(elapsed * 6.2);
          museum.riadWaterJet.scale.set(1, jetPulse, 1);
          museum.riadWaterJet.rotation.y = elapsed * 1.6;
        }
        if (museum.riadWaterRipple) {
          const ripPhase = (elapsed * 0.55) % 1;
          const ripScale = 0.65 + ripPhase * 1.55;
          museum.riadWaterRipple.scale.set(ripScale, ripScale, 1);
          (museum.riadWaterRipple.material as THREE.MeshBasicMaterial).opacity =
            (1 - ripPhase) * 0.62;
        }
        if (museum.riadLanternFlames && museum.riadLanternFlames.length > 0) {
          for (let i = 0; i < museum.riadLanternFlames.length; i++) {
            const fMat = museum.riadLanternFlames[i].material as THREE.MeshStandardMaterial;
            fMat.emissiveIntensity =
              1.75 + 0.45 * Math.sin(elapsed * (5.2 + (i % 3) * 1.1) + i * 1.7);
          }
        }
        museum.exitCurtains.forEach((curtain) => {
          (curtain.material as THREE.MeshBasicMaterial).opacity = isRiadStyle
            ? heist.hasDiamond
              ? 0.2 + 0.1 * Math.sin(elapsed * 5.2)
              : 0.06 + 0.03 * Math.sin(elapsed * 2.6)
            : heist.hasDiamond
              ? 0.28 + 0.14 * Math.sin(elapsed * 5.2)
              : 0.12 + 0.07 * Math.sin(elapsed * 2.6);
        });

        const posAttr = museum.dustPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const base = museum.dustBasePositions;
        for (let i = 0; i < arr.length; i += 3) {
          const idx = i / 3;
          arr[i] = base[i] + Math.sin(elapsed * 0.38 + idx * 0.7) * 0.22;
          arr[i + 1] = base[i + 1] + Math.sin(elapsed * 0.55 + idx * 1.1) * 0.16;
          arr[i + 2] = base[i + 2] + Math.cos(elapsed * 0.33 + idx * 0.5) * 0.22;
        }
        posAttr.needsUpdate = true;
      }

      // 7. Animate First-Person Gloved Hands Idle Motion (when in Hands without station)
      if (fpHands.root.visible) {
        const breathY = Math.sin(elapsed * 2.1) * 0.012;
        const swayX = Math.cos(elapsed * 1.3) * 0.008;
        fpHands.leftHand.position.set(-0.32 + swayX, -0.26 + breathY, -0.68);
        fpHands.rightHand.position.set(0.32 - swayX, -0.26 - breathY * 0.7, -0.68);
        fpHands.leftHand.rotation.z = -0.18 + Math.sin(elapsed * 1.7) * 0.028;
        fpHands.rightHand.rotation.z = 0.18 - Math.sin(elapsed * 1.7 + 0.8) * 0.028;
      }

      // 8. Compute Target Camera Transform per Active Role
      let desiredFov = 42;
      if (activeRoleNow === 'eyes') {
        const params = computeSurveillanceCameraParams(viewportW / viewportH);
        desiredFov = params.fov;
        const ambientSwayX = !stillPlaying ? Math.sin(elapsed * 0.45) * 0.55 : 0;
        targetCamPos.set(params.x + ambientSwayX, params.y, params.z);
        targetLookAt.set(params.lookX, params.lookY, params.lookZ);
      } else if (activeRoleNow === 'legs') {
        desiredFov = viewportW < viewportH ? 52 : 46;
        targetCamPos.set(agentState.x, 6.1, agentState.z + 6.4);
        targetLookAt.set(agentState.x, 0.85, agentState.z);
      } else if (nearest) {
        desiredFov = viewportW < viewportH ? 48 : 40;
        fillStationMacroVectors(nearest.station, elapsed);
        targetCamPos.copy(scratchMacroPos);
        targetLookAt.copy(scratchMacroLook);
      } else {
        desiredFov = viewportW < viewportH ? 58 : 50;
        const fwdX = Math.sin(agentState.yaw);
        const fwdZ = Math.cos(agentState.yaw);
        targetCamPos.set(agentState.x, 1.56, agentState.z);
        targetLookAt.set(agentState.x + fwdX * 5.0, 1.38, agentState.z + fwdZ * 5.0);
      }

      if (snapNextCameraFrame) {
        camera.position.copy(targetCamPos);
        currentLookAt.copy(targetLookAt);
        camera.fov = desiredFov;
        camera.updateProjectionMatrix();
        snapNextCameraFrame = false;
      } else {
        const camAlpha = 1 - Math.exp(-8.5 * dt);
        camera.position.lerp(targetCamPos, camAlpha);
        currentLookAt.lerp(targetLookAt, camAlpha);
        if (Math.abs(camera.fov - desiredFov) > 0.05) {
          camera.fov += (desiredFov - camera.fov) * camAlpha;
          camera.updateProjectionMatrix();
        }
      }

      if (agentState.cameraShake > 0.004) {
        agentState.cameraShake = Math.max(0, agentState.cameraShake - dt * 1.45);
        const shakeAmt = agentState.cameraShake;
        const sx = Math.sin(elapsed * 65) * shakeAmt;
        const sy = Math.cos(elapsed * 78) * shakeAmt * 0.6;
        camera.position.x += sx;
        camera.position.y += sy;
      }

      camera.lookAt(currentLookAt);
      renderer.render(scene, camera);

      // 9. Advance simulation-synced Cough cooldown bar & projected *KOFF!* comic bubble on Les Yeux
      if (stillPlaying && coughCooldownRemRef.current > 0) {
        coughCooldownRemRef.current = Math.max(0, coughCooldownRemRef.current - dt);
        const ratio = Math.min(1, coughCooldownRemRef.current / (COUGH_COOLDOWN_MS / 1000));
        if (coughProgressBarRef.current) {
          coughProgressBarRef.current.style.transform = `scaleX(${ratio})`;
        }
        if (coughCooldownRemRef.current <= 0) {
          lastCountdownTextRef.current = '';
          setCoughCoolingDown(false);
          setCoughCountdownLabel('');
        } else {
          const nextText = coughCooldownRemRef.current.toFixed(1);
          if (nextText !== lastCountdownTextRef.current) {
            lastCountdownTextRef.current = nextText;
            setCoughCountdownLabel(nextText);
          }
        }
      } else if (coughProgressBarRef.current && coughCooldownRemRef.current <= 0) {
        coughProgressBarRef.current.style.transform = 'scaleX(0)';
      }

      const bubbleEl = coughBubbleRef.current;
      if (bubbleEl) {
        if (stillPlaying && coughBubbleRemRef.current > 0) {
          coughBubbleRemRef.current = Math.max(0, coughBubbleRemRef.current - dt);
        }
        if (stillPlaying && activeRoleNow === 'eyes' && coughBubbleRemRef.current > 0) {
          const totalSec = COUGH_BUBBLE_DURATION_MS / 1000;
          const progress = 1 - coughBubbleRemRef.current / totalSec;
          scratchProjVec.set(
            coughBubbleWorldRef.current.x,
            2.35 + progress * 0.65,
            coughBubbleWorldRef.current.z
          );
          scratchProjVec.project(camera);
          if (scratchProjVec.z >= -1 && scratchProjVec.z <= 1) {
            const sx = (scratchProjVec.x * 0.5 + 0.5) * viewportW;
            const sy = (-scratchProjVec.y * 0.5 + 0.5) * viewportH;
            const alpha = progress < 0.72 ? 1 : Math.max(0, (1 - progress) / 0.28);
            const popScale = progress < 0.14 ? 0.72 + (progress / 0.14) * 0.36 : 1.0;
            bubbleEl.style.opacity = String(alpha);
            bubbleEl.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%) scale(${popScale})`;
          } else {
            bubbleEl.style.opacity = '0';
          }
        } else if (bubbleEl.style.opacity !== '0') {
          bubbleEl.style.opacity = '0';
        }
      }

      scheduleNext(tick);
    };

    tick();

    return () => {
      disposed = true;
      securityRef.current = null;
      clearAllInputsRef.current = null;
      stopAllOneBodyContinuousAudio();
      if (rafId) window.cancelAnimationFrame(rafId);
      if (timeoutId) window.clearTimeout(timeoutId);
      if (bumpFlashTimeoutRef.current !== null) {
        window.clearTimeout(bumpFlashTimeoutRef.current);
      }
      if (alarmFlashTimeoutRef.current !== null) {
        window.clearTimeout(alarmFlashTimeoutRef.current);
      }
      if (alertPillTimeoutRef.current !== null) {
        window.clearTimeout(alertPillTimeoutRef.current);
      }
      if (milestoneToastTimeoutRef.current !== null) {
        window.clearTimeout(milestoneToastTimeoutRef.current);
      }
      if (penaltyBadgeTimeoutRef.current !== null) {
        window.clearTimeout(penaltyBadgeTimeoutRef.current);
      }
      if (glitchFlashTimeoutRef.current !== null) {
        window.clearTimeout(glitchFlashTimeoutRef.current);
      }
      if (newRoleBannerTimeoutRef.current !== null) {
        window.clearTimeout(newRoleBannerTimeoutRef.current);
      }
      resizeObserver.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearKeys);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      disposeObject3D(scene);
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [
    commitMultiplayerPatch,
    triggerCourtCircuitEffects,
    triggerSecurityAlert,
    triggerWallBumpFlash,
    webglRestoreSeq,
  ]);

  const stationLabelMap: Record<OneBodyStationId, string> = {
    laser_box: t.oneBodyStationLaserBox,
    keypad: t.oneBodyStationKeypad,
    vault_lock: t.oneBodyStationVaultLock,
    diamond_case: t.oneBodyStationDiamondCase,
  };

  const assignedRoleLabelMap: Record<OneBodyAssignedRole, string> = {
    eyes: t.oneBodyRoleEyes,
    legs: t.oneBodyRoleLegs,
    hands: t.oneBodyRoleHands,
    eyes_hands: t.oneBodyRoleEyesHands,
    copilot: t.oneBodyRoleCoPilot,
  };

  const clockUrgency = getHeistClockUrgency(displayTimeSec);
  const clockStyleClass =
    clockUrgency === 'critical'
      ? 'bg-[#360713]/95 border-rose-500 text-rose-100 shadow-[0_0_24px_rgba(239,68,68,0.6)] animate-pulse'
      : clockUrgency === 'warning'
        ? 'bg-[#2a1905]/94 border-amber-400/80 text-amber-100 shadow-[0_0_18px_rgba(245,158,11,0.38)]'
        : 'bg-[#071324]/94 border-cyan-400/65 text-cyan-100 shadow-[0_0_18px_rgba(34,211,238,0.3)]';
  const clockIconClass =
    clockUrgency === 'critical'
      ? 'text-rose-400'
      : clockUrgency === 'warning'
        ? 'text-amber-400'
        : 'text-cyan-300';

  const edgeFlashVisible = wallBumpFlash || alarmFlash;
  const edgeFlashOpacityClass = !edgeFlashVisible
    ? 'opacity-0'
    : activeRole === 'hands' && alarmFlash && !wallBumpFlash
      ? 'opacity-45'
      : 'opacity-100';

  const activeStationSolved =
    nearbyStation !== null && isStationSolved(heistState, nearbyStation);
  const hasActionableStationInRange =
    matchPhase === 'playing' &&
    nearbyStation !== null &&
    !heistState.extracted &&
    !activeStationSolved &&
    (nearbyStation !== 'diamond_case' || heistState.vaultDoorOpen);

  const canPlayNearbyMiniGame =
    hasActionableStationInRange && canUseHands(effectiveMode, assignedRole, activeRole);

  const secretCodeVisible = canViewSecretCode(effectiveMode, assignedRole, activeRole);
  const coughAllowed = canTriggerCough(effectiveMode, assignedRole, activeRole);
  const legsControlAllowed = canControlLegs(effectiveMode, assignedRole, activeRole);

  const showSoloSwitcher = effectiveMode === 'solo';
  const showDuoSwitcher = effectiveMode === 'duo' && assignedRole === 'eyes_hands';
  const showTeamRoster = effectiveMode !== 'solo' && effectiveSyncedState !== null;
  const isWaitingForSync = !effectiveIsSolo && !effectiveSyncedState;

  const speakingSet = useMemo(() => new Set(effectiveSpeakingIds), [effectiveSpeakingIds]);

  const teamRosterEntries = useMemo(() => {
    if (!effectiveSyncedState || effectiveMode === 'solo') return [];
    return effectiveSyncedState.roleOrder.map((playerKey, idx) => {
      const seatNum = Number(playerKey.replace('seat-', ''));
      const slot = effectivePlayers.find((p) => p.seat === seatNum) ?? effectivePlayers[idx];
      const assigned = effectiveSyncedState.roleAssignments[playerKey] ?? 'eyes';
      return {
        id: playerKey,
        name: getShortPlayerLabel(
          slot?.name ?? `${t.oneBodyAgentFallbackName} ${idx + 1}`,
          9,
          t.oneBodyAgentFallbackName
        ),
        assigned,
        isLocal: playerKey === effectiveLocalId,
        isSpeaking: speakingSet.has(playerKey),
      };
    });
  }, [
    effectiveLocalId,
    effectiveMode,
    effectivePlayers,
    effectiveSyncedState,
    speakingSet,
    t.oneBodyAgentFallbackName,
  ]);

  const effectiveEntryBet = usingHarness
    ? harnessRef.current?.testStake ?? 0
    : 0;

  const renderRoleBadgeIcon = (roleKey: OneBodyAssignedRole) => {
    if (roleKey === 'legs') return <Footprints className="w-3 h-3 text-fuchsia-300 shrink-0" />;
    if (roleKey === 'hands') return <Hand className="w-3 h-3 text-amber-300 shrink-0" />;
    if (roleKey === 'eyes_hands') {
      return (
        <span className="inline-flex items-center gap-0.5 shrink-0">
          <Eye className="w-3 h-3 text-cyan-300" />
          <Hand className="w-3 h-3 text-amber-300" />
        </span>
      );
    }
    return <Eye className="w-3 h-3 text-cyan-300 shrink-0" />;
  };

  // Adaptive telemetry top offset so Duo/Trio (with or without switcher) never collide with header
  const telemetryTopClass =
    showSoloSwitcher || showDuoSwitcher
      ? 'top-[6.1rem] sm:top-[4.15rem]'
      : 'top-[3.35rem] sm:top-[3.85rem]';

  const toastTopClass =
    showTeamRoster
      ? 'top-[12.25rem] sm:top-[10.1rem]'
      : 'top-[11.1rem] sm:top-[8.9rem]';

  return (
    <div
      dir={isRTL ? 'rtl' : 'ltr'}
      data-testid="onebody-game"
      data-map-id={activeMapId}
      data-mode={effectiveMode}
      data-assigned-role={assignedRole ?? 'solo'}
      data-phase={matchPhase}
      data-time-left={displayTimeSec}
      data-swap-left={displaySwapSec}
      data-swaps-survived={swapsSurvived}
      data-auto-swap={autoSwapEnabled ? 'true' : 'false'}
      data-role={activeRole}
      data-station={nearbyStation ?? 'none'}
      data-alerts={alertCount}
      data-guards-state={guardsSummary}
      data-cough-cooldown={coughCoolingDown ? 'true' : 'false'}
      data-lasers-disabled={heistState.lasersDisabled ? 'true' : 'false'}
      data-keypad-solved={heistState.keypadSolved ? 'true' : 'false'}
      data-vault-lock-solved={heistState.vaultLockSolved ? 'true' : 'false'}
      data-vault-open={heistState.vaultDoorOpen ? 'true' : 'false'}
      data-has-diamond={heistState.hasDiamond ? 'true' : 'false'}
      data-extracted={heistState.extracted ? 'true' : 'false'}
      data-milestones={countHeistMilestones(heistState)}
      className="relative flex-1 min-h-0 h-full w-full overflow-hidden select-none bg-[#060A14] text-white"
    >
      {/* Dedicated Three.js Canvas Mount (strictly LTR spatial projection even in Arabic RTL) */}
      <div dir="ltr" ref={canvasMountRef} className="absolute inset-0" />

      {/* Graceful WebGL Context Loss Recovery Overlay */}
      {webglContextLost && (
        <div
          data-testid="onebody-webgl-restoring"
          role="status"
          className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center bg-[#060A14]/88 px-6"
        >
          <div className="inline-flex items-center gap-2.5 px-5 py-3 rounded-2xl bg-[#0a1a33]/96 border border-cyan-400/60 text-cyan-100 text-sm font-black tracking-wide shadow-[0_0_28px_rgba(34,211,238,0.45)]">
            <Loader2 className="w-5 h-5 text-cyan-300 animate-spin shrink-0" />
            <span>{t.oneBodyRestoring3D}</span>
          </div>
        </div>
      )}

      {/* Zero-Kick Syncing Guard Overlay (if multiplayer state is briefly hydrating) */}
      {isWaitingForSync && (
        <div
          data-testid="onebody-syncing-overlay"
          className="pointer-events-auto absolute inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-[#060A14]/92 px-6 text-center"
        >
          <div className="w-14 h-14 rounded-2xl bg-[#0a1a33] border border-cyan-400/55 flex items-center justify-center shadow-[0_0_28px_rgba(34,211,238,0.4)]">
            <Loader2 className="w-7 h-7 text-cyan-300 animate-spin" />
          </div>
          <p className="text-sm sm:text-base font-black tracking-wide text-cyan-100">
            {t.oneBodySyncingMission}
          </p>
          <button
            type="button"
            onClick={effectiveIsHost ? onReturnToRoomMenu : onLeaveRoom ?? onReturnToRoomMenu}
            className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0d1c36] hover:bg-[#142a4f] border border-white/20 text-xs font-bold text-slate-200 cursor-pointer"
          >
            <ArrowLeft className={`w-3.5 h-3.5 text-cyan-300 ${isRTL ? 'rotate-180' : ''}`} />
            <span>{effectiveIsHost ? t.oneBodyBackToSalon : t.oneBodyLeaveMatchBtn}</span>
          </button>
        </div>
      )}

      {/* Les Yeux — Crisp CCTV Corner Reticles & Subtle Surveillance Vignette */}
      {activeRole === 'eyes' && (
        <div className="pointer-events-none absolute inset-0 z-10">
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at center, transparent 58%, rgba(2, 6, 18, 0.55) 100%)',
            }}
          />
          <div className="hidden sm:block absolute top-4 left-4 w-7 h-7 border-t-2 border-l-2 border-cyan-400/55 rounded-tl-sm" />
          <div className="hidden sm:block absolute top-4 right-4 w-7 h-7 border-t-2 border-r-2 border-cyan-400/55 rounded-tr-sm" />
          <div className="hidden sm:block absolute bottom-4 left-4 w-7 h-7 border-b-2 border-l-2 border-cyan-400/55 rounded-bl-sm" />
          <div className="hidden sm:block absolute bottom-4 right-4 w-7 h-7 border-b-2 border-r-2 border-cyan-400/55 rounded-br-sm" />
          <div className="sm:hidden absolute bottom-2.5 left-2.5 w-4 h-4 border-b-2 border-l-2 border-cyan-400/45 rounded-bl-sm" />
          <div className="sm:hidden absolute bottom-2.5 right-2.5 w-4 h-4 border-b-2 border-r-2 border-cyan-400/45 rounded-br-sm" />
        </div>
      )}

      {/* Projected Comic Cough Cue above the Agent — Exclusively on Les Yeux */}
      <div
        ref={coughBubbleRef}
        data-testid="onebody-cough-bubble"
        className="pointer-events-none fixed top-0 left-0 z-20 will-change-transform"
        style={{ opacity: 0, transform: 'translate3d(-999px, -999px, 0)' }}
      >
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-950/95 border-2 border-amber-400 text-amber-200 text-xs sm:text-sm font-black tracking-wide shadow-[0_0_24px_rgba(251,191,36,0.65)] whitespace-nowrap">
          <span>{t.oneBodyCoughBubble}</span>
          <span aria-hidden="true">😷</span>
        </div>
      </div>

      {/* Crimson Neon Edge Flash — Wall Impact (180ms) & Security Alarm (400ms) */}
      <div
        className={`pointer-events-none absolute inset-0 z-10 transition-opacity duration-150 ${edgeFlashOpacityClass}`}
        style={{
          boxShadow: alarmFlash
            ? 'inset 0 0 110px 34px rgba(255, 24, 68, 0.85)'
            : 'inset 0 0 85px 24px rgba(255, 36, 72, 0.72)',
        }}
      />

      {/* Step 4/5: 3-Second Electric Court-Circuit Warning Border Arc (pointer-events-none) */}
      {swapWarningStep !== null && matchPhase === 'playing' && (
        <div
          aria-hidden="true"
          data-testid="onebody-swap-warning-border"
          className="pointer-events-none absolute inset-0 z-15 animate-pulse"
          style={{
            boxShadow:
              'inset 0 0 0 3px rgba(34, 211, 238, 0.72), inset 0 0 70px 14px rgba(217, 70, 239, 0.42)',
          }}
        />
      )}

      {/* Step 4/5: 320ms Cybernetic Glitch Flash Overlay on Court-Circuit Role Swap */}
      {glitchFlashActive && (
        <div
          aria-hidden="true"
          data-testid="onebody-glitch-flash"
          className="pointer-events-none absolute inset-0 z-50"
          style={{
            background:
              'repeating-linear-gradient(0deg, rgba(34, 211, 238, 0.32) 0px, rgba(34, 211, 238, 0.32) 3px, rgba(217, 70, 239, 0.28) 3px, rgba(217, 70, 239, 0.28) 6px, rgba(15, 23, 42, 0.15) 6px, rgba(15, 23, 42, 0.15) 11px)',
            boxShadow:
              'inset 0 0 120px 32px rgba(34, 211, 238, 0.75), inset 0 0 42px 12px rgba(232, 121, 249, 0.8)',
          }}
        />
      )}

      {/* Top HUD Header: Back/Leave + Adaptive Camera Switcher (Solo 3-tab / Duo Eyes+Hands 2-tab / Locked None) + Alert Counter / Audio */}
      <header className="pointer-events-none absolute top-0 inset-x-0 z-20 px-2.5 sm:px-5 pt-[max(8px,env(safe-area-inset-top))] flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center justify-between gap-2 sm:contents">
          <button
            type="button"
            onClick={effectiveIsHost ? onReturnToRoomMenu : onLeaveRoom ?? onReturnToRoomMenu}
            data-testid="onebody-back-to-salon"
            className="pointer-events-auto inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-[#07101f]/90 hover:bg-[#0d1c36] border border-cyan-400/35 text-xs sm:text-sm font-bold text-cyan-100 shadow-[0_6px_18px_rgba(0,0,0,0.45)] transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className={`w-4 h-4 text-cyan-300 ${isRTL ? 'rotate-180' : ''}`} />
            <span>{effectiveIsHost ? t.oneBodyBackToSalon : t.oneBodyLeaveMatchBtn}</span>
          </button>

          {/* Right Utilities: Alert Counter + CCTV Badge (Eyes) + Audio Toggle */}
          <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 sm:order-3">
            <div
              data-testid="onebody-alert-counter"
              className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg border text-[11px] sm:text-xs font-extrabold tabular-nums shadow-[0_4px_14px_rgba(0,0,0,0.45)] whitespace-nowrap ${
                alertCount > 0
                  ? 'bg-[#2a0914]/92 border-rose-500/65 text-rose-200'
                  : 'bg-[#07101f]/90 border-amber-400/45 text-amber-200'
              }`}
            >
              <AlertTriangle
                className={`w-3.5 h-3.5 shrink-0 ${
                  alertCount > 0 ? 'text-rose-400' : 'text-amber-400'
                }`}
              />
              <span className="hidden sm:inline">{t.oneBodyAlertsLabel}:</span>
              <span dir="ltr">{alertCount}</span>
            </div>

            {activeRole === 'eyes' && (
              <div
                data-testid="onebody-cctv-badge"
                className={`inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg bg-[#07101f]/92 border text-[10px] sm:text-[11px] font-bold tracking-wider shadow-[0_4px_14px_rgba(0,0,0,0.45)] max-w-[148px] sm:max-w-none truncate ${
                  activeMapId === 'bank'
                    ? 'border-amber-400/60 text-amber-100'
                    : 'border-rose-500/45 text-rose-200'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-rose-500 shadow-[0_0_8px_#f43f5e] shrink-0" />
                <span dir="ltr" className="hidden sm:inline font-mono text-rose-200">
                  CAM-01
                </span>
                <span aria-hidden="true" className="hidden sm:inline opacity-50">
                  •
                </span>
                <span className="truncate">
                  {lang === 'ar' ? activeMapName : activeMapName.toUpperCase()}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setSfxMuted((m) => !m)}
              aria-label={sfxMuted ? t.sfxOn : t.sfxOff}
              className="p-1.5 sm:p-2 rounded-xl bg-[#07101f]/90 hover:bg-[#0d1c36] border border-cyan-400/35 text-cyan-200 shadow-[0_6px_18px_rgba(0,0,0,0.45)] transition-colors cursor-pointer"
            >
              {sfxMuted ? (
                <VolumeX className="w-4 h-4 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-cyan-300" />
              )}
            </button>
          </div>
        </div>

        {/* SOLO ONLY: Full 3-Role Prototype Camera Switcher Bar */}
        {showSoloSwitcher && (
          <nav
            aria-label={t.oneBodyCameraSwitcherAria}
            data-testid="onebody-role-switcher"
            className="pointer-events-auto mx-auto sm:order-2 flex items-center gap-1 p-1 rounded-2xl bg-[#07101f]/92 border border-cyan-400/35 shadow-[0_10px_28px_rgba(0,0,0,0.55)]"
          >
            {(
              [
                { id: 'eyes' as const, label: t.oneBodyRoleEyes, Icon: Eye },
                { id: 'legs' as const, label: t.oneBodyRoleLegs, Icon: Footprints },
                { id: 'hands' as const, label: t.oneBodyRoleHands, Icon: Hand },
              ] as const
            ).map(({ id, label, Icon }) => {
              const isSelected = activeRole === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectSoloRole(id)}
                  data-testid={`onebody-role-${id}`}
                  aria-pressed={isSelected}
                  className={`inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-extrabold tracking-wide transition-all cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-gradient-to-r from-cyan-400 to-sky-500 text-slate-950 shadow-[0_0_18px_rgba(34,211,238,0.55)]'
                      : 'text-slate-200 hover:text-cyan-200 hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        )}

        {/* DUO PLAYER A ('eyes_hands') ONLY: Compact 2-Tab Switch (Eyes <-> Hands) with Pulsing Object-in-Range Indicator */}
        {showDuoSwitcher && (
          <nav
            aria-label={t.oneBodyDuoSwitcherAria}
            data-testid="onebody-duo-switcher"
            className="pointer-events-auto mx-auto sm:order-2 flex items-center gap-1 p-1 rounded-2xl bg-[#07101f]/94 border border-cyan-400/45 shadow-[0_10px_28px_rgba(0,0,0,0.6)]"
          >
            <button
              type="button"
              onClick={() => handleSelectDuoSubTab('eyes')}
              data-testid="onebody-duo-tab-eyes"
              aria-pressed={duoSubTab === 'eyes'}
              className={`inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-extrabold tracking-wide transition-all cursor-pointer whitespace-nowrap ${
                duoSubTab === 'eyes'
                  ? 'bg-gradient-to-r from-cyan-400 to-sky-500 text-slate-950 shadow-[0_0_18px_rgba(34,211,238,0.55)]'
                  : 'text-slate-200 hover:text-cyan-200 hover:bg-white/5'
              }`}
            >
              <Eye className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>{t.oneBodyRoleEyes}</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectDuoSubTab('hands')}
              data-testid="onebody-duo-tab-hands"
              aria-pressed={duoSubTab === 'hands'}
              className={`relative inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-extrabold tracking-wide transition-all cursor-pointer whitespace-nowrap ${
                duoSubTab === 'hands'
                  ? 'bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 shadow-[0_0_18px_rgba(251,191,36,0.55)]'
                  : hasActionableStationInRange
                    ? 'bg-[#082638] text-cyan-100 border border-cyan-300/75 shadow-[0_0_18px_rgba(34,211,238,0.5)]'
                    : 'text-slate-200 hover:text-amber-200 hover:bg-white/5'
              }`}
            >
              <Hand className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>{t.oneBodyRoleHands}</span>
              {hasActionableStationInRange && duoSubTab === 'eyes' && (
                <span
                  data-testid="onebody-object-in-range-badge"
                  className="inline-flex items-center gap-1 ms-0.5 px-1.5 py-0.5 rounded-full bg-cyan-400 text-slate-950 text-[10px] font-black leading-none animate-pulse shadow-[0_0_12px_rgba(34,211,238,0.9)]"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-950" />
                  <span className="hidden xs:inline sm:inline">{t.oneBodyObjectInRange}</span>
                </span>
              )}
            </button>
          </nav>
        )}
      </header>

      {/* Telemetry Cluster: 120s Neon Clock (+ -10s! Penalty) + 25s Court-Circuit Pill + Live Team Roles Strip (Duo/Trio) + Objectives Strip */}
      <div
        className={`pointer-events-none absolute ${telemetryTopClass} inset-x-0 z-20 flex flex-col items-center gap-1.5 px-2`}
      >
        {/* Row A: Neon Digital Heist Clock + Electric Swap Indicator + Solo Auto-Swap Toggle */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
          <div className="relative flex flex-col items-center">
            <div
              data-testid="onebody-heist-clock"
              data-urgency={clockUrgency}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border font-mono text-sm sm:text-base font-black tracking-wider tabular-nums transition-colors ${clockStyleClass}`}
            >
              <Clock className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${clockIconClass}`} />
              <span dir="ltr">{formatHeistClock(displayTimeSec)}</span>
            </div>

            {showPenaltyBadge && (
              <div
                key={penaltyBadgeId}
                dir="ltr"
                data-testid="onebody-penalty-badge"
                className="pointer-events-none absolute top-full mt-1 left-1/2 -translate-x-1/2 z-30 px-2.5 py-0.5 rounded-lg bg-[#4c0519]/96 border border-rose-400 text-rose-100 font-mono text-xs font-black tracking-wide shadow-[0_0_18px_rgba(244,63,94,0.85)] whitespace-nowrap"
              >
                -10s!
              </div>
            )}
          </div>

          <div
            data-testid="onebody-swap-clock"
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border font-mono text-xs sm:text-sm font-black tabular-nums transition-colors ${
              effectiveMode === 'solo' && !autoSwapEnabled
                ? 'bg-[#0b1322]/90 border-slate-500/45 text-slate-400'
                : swapWarningStep !== null
                  ? 'bg-[#2f0836]/95 border-fuchsia-400 text-fuchsia-100 shadow-[0_0_20px_rgba(217,70,239,0.7)] animate-pulse'
                  : 'bg-[#120d26]/92 border-fuchsia-400/55 text-fuchsia-200 shadow-[0_4px_14px_rgba(0,0,0,0.45)]'
            }`}
          >
            <Zap
              className={`w-3.5 h-3.5 shrink-0 ${
                effectiveMode !== 'solo' || autoSwapEnabled ? 'text-fuchsia-300' : 'text-slate-500'
              }`}
            />
            <span dir="ltr">{displaySwapSec}s</span>
          </div>

          {/* Solo Prototype-Only Auto-Swap Pause/Resume Toggle */}
          {showSoloSwitcher && (
            <button
              type="button"
              onClick={() => setAutoSwapEnabled((prev) => !prev)}
              data-testid="onebody-swap-auto-toggle"
              aria-pressed={autoSwapEnabled}
              className={`pointer-events-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-[11px] sm:text-xs font-extrabold tracking-wide transition-colors cursor-pointer whitespace-nowrap ${
                autoSwapEnabled
                  ? 'bg-[#082231]/92 hover:bg-[#0d3247] border-cyan-400/55 text-cyan-200'
                  : 'bg-[#1f1628]/92 hover:bg-[#2d1f3a] border-slate-500/55 text-slate-300'
              }`}
            >
              <span>{autoSwapEnabled ? t.oneBodySwapAutoOn : t.oneBodySwapAutoOff}</span>
            </button>
          )}
        </div>

        {/* Row B (Duo & Trio Multiplayer ONLY): Compact Live Team Roles Strip with Voice-Speaking Glow */}
        {showTeamRoster && teamRosterEntries.length > 0 && (
          <div
            data-testid="onebody-team-roster"
            className="flex flex-wrap items-center justify-center gap-1.5 max-w-[96vw]"
          >
            {teamRosterEntries.map((member) => (
              <div
                key={member.id}
                data-testid={`onebody-roster-${member.id}`}
                data-speaking={member.isSpeaking ? 'true' : 'false'}
                data-member-role={member.assigned}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] sm:text-[11px] font-extrabold whitespace-nowrap transition-all ${
                  member.isSpeaking
                    ? 'bg-[#062920]/95 border-emerald-400 text-emerald-100 ring-2 ring-emerald-400/80 shadow-[0_0_16px_rgba(52,211,153,0.75)]'
                    : member.isLocal
                      ? 'bg-[#0a2138]/95 border-cyan-400/75 text-cyan-100 shadow-[0_4px_12px_rgba(0,0,0,0.45)]'
                      : 'bg-[#07101f]/90 border-white/15 text-slate-200'
                }`}
              >
                {renderRoleBadgeIcon(member.assigned)}
                <span>{member.name}</span>
                {member.assigned === 'copilot' && (
                  <span className="text-[9px] font-bold uppercase tracking-wider text-cyan-300/90">
                    {t.oneBodyRoleCoPilot}
                  </span>
                )}
                {member.isSpeaking && (
                  <Mic className="w-2.5 h-2.5 text-emerald-300 animate-pulse shrink-0" />
                )}
              </div>
            ))}
          </div>
        )}

        {/* Row C: Compact Heist Objective Progress Strip (Visible on Eyes & Hands ONLY; hidden on blind Legs) */}
        {activeRole !== 'legs' && (
          <div data-testid="onebody-objectives-strip" className="max-w-[96vw]">
            <div className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 py-1 rounded-full bg-[#07101f]/92 border border-cyan-400/30 shadow-[0_6px_20px_rgba(0,0,0,0.5)]">
              {(
                [
                  {
                    id: 'lasers',
                    done: heistState.lasersDisabled,
                    label: t.oneBodyObjLasers,
                    Icon: Scissors,
                  },
                  {
                    id: 'keypad',
                    done: heistState.keypadSolved,
                    label: t.oneBodyObjKeypad,
                    Icon: KeyRound,
                  },
                  {
                    id: 'lock',
                    done: heistState.vaultLockSolved,
                    label: t.oneBodyObjLock,
                    Icon: Lock,
                  },
                  {
                    id: 'diamond',
                    done: heistState.hasDiamond,
                    label: t.oneBodyObjDiamond,
                    Icon: Gem,
                  },
                  {
                    id: 'exit',
                    done: heistState.extracted,
                    label: t.oneBodyObjExit,
                    Icon: LogOut,
                  },
                ] as const
              ).map(({ id, done, label, Icon }) => (
                <div
                  key={id}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-extrabold whitespace-nowrap transition-colors ${
                    done
                      ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/60'
                      : 'bg-white/5 text-slate-300 border border-white/10'
                  }`}
                >
                  {done ? (
                    <Check className="w-3 h-3 text-emerald-300 stroke-[3] shrink-0" />
                  ) : (
                    <Icon className="w-3 h-3 text-cyan-300/80 shrink-0" />
                  )}
                  <span className="hidden xs:inline sm:inline">{label}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Step 4/5: Non-Blocking 3-2-1 Court-Circuit Warning Pill */}
      {swapWarningStep !== null && matchPhase === 'playing' && (
        <div
          role="status"
          data-testid="onebody-swap-warning"
          className={`pointer-events-none absolute ${toastTopClass} left-1/2 -translate-x-1/2 z-30`}
        >
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#240933]/96 border-2 border-fuchsia-400 text-cyan-100 text-xs sm:text-sm font-black tracking-wider shadow-[0_0_28px_rgba(217,70,239,0.75)] whitespace-nowrap">
            <span>
              {t.oneBodyShortCircuitWarnPrefix} {swapWarningStep}…
            </span>
          </div>
        </div>
      )}

      {/* Step 4/5: Non-Blocking 1.8s New-Role Banner right after Court-Circuit Swap */}
      {newRoleBanner !== null && matchPhase === 'playing' && swapWarningStep === null && (
        <div
          role="status"
          data-testid="onebody-new-role-banner"
          className={`pointer-events-none absolute ${toastTopClass} left-1/2 -translate-x-1/2 z-30`}
        >
          <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#071b2e]/96 border-2 border-cyan-300 text-white text-sm sm:text-base font-black tracking-wide shadow-[0_0_34px_rgba(34,211,238,0.72)] whitespace-nowrap">
            <span>
              {t.oneBodyNewRolePrefix} {assignedRoleLabelMap[newRoleBanner].toUpperCase()} !
            </span>
          </div>
        </div>
      )}

      {/* Non-Blocking Floating Security Alert Pill (1.8s on Laser Hit or Guard Spot) */}
      {activeAlert &&
        matchPhase === 'playing' &&
        swapWarningStep === null &&
        newRoleBanner === null && (
          <div
            key={activeAlert.id}
            role="status"
            data-testid="onebody-alert-pill"
            className={`pointer-events-none absolute ${toastTopClass} left-1/2 -translate-x-1/2 z-30`}
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#360814]/95 border border-rose-400/80 text-rose-100 text-xs sm:text-sm font-extrabold tracking-wide shadow-[0_0_28px_rgba(244,63,94,0.65)] whitespace-nowrap">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>
                {activeAlert.kind === 'laser' ? t.oneBodyAlertLaser : t.oneBodyAlertGuard}
              </span>
            </div>
          </div>
        )}

      {/* Non-Blocking Milestone Toast (Lasers Off / Vault Unlocked / Diamond Stolen) */}
      {milestoneToast &&
        matchPhase === 'playing' &&
        !activeAlert &&
        swapWarningStep === null &&
        newRoleBanner === null && (
          <div
            role="status"
            data-testid="onebody-milestone-toast"
            className={`pointer-events-none absolute ${toastTopClass} left-1/2 -translate-x-1/2 z-30`}
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#062a20]/96 border border-emerald-400/80 text-emerald-100 text-xs sm:text-sm font-extrabold tracking-wide shadow-[0_0_28px_rgba(16,185,129,0.55)] whitespace-nowrap">
              <Sparkles className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>{milestoneToast}</span>
            </div>
          </div>
        )}

      {/* Step 4/5/6 + Multi-Map: AAA Victory & Defeat Debrief Screens (Host Map Selector + Sequential Unlocks + VIP Coin Payout + Post-Game Ad) */}
      {(matchPhase === 'victory' || matchPhase === 'defeat') && (
        <OneBodyEndOverlay
          outcome={matchPhase}
          timeLeftSec={displayTimeSec}
          alertsCount={alertCount}
          swapsSurvived={swapsSurvived}
          heistState={heistState}
          entryBet={effectiveEntryBet}
          sfxMuted={sfxMuted}
          isMultiplayer={!effectiveIsSolo}
          isHost={effectiveIsHost}
          activeMapId={activeMapId}
          selectedMapChoice={effectiveMapChoice}
          completedMaps={completedMaps}
          newlyUnlockedMap={newlyUnlockedMap}
          nextUnlockedMap={getNextUnlockedMapAfter(activeMapId, completedMaps)}
          onSelectMapChoice={handleSelectMapChoice}
          onPlayAgain={handleReplay}
          onPlayNextMap={handlePlayNextMap}
          onReturnToSalon={onReturnToRoomMenu}
          onLeaveMatch={onLeaveRoom ?? onReturnToRoomMenu}
        />
      )}

      {/* Bottom Role-Specific HUD & Controls */}
      <footer className="pointer-events-none absolute bottom-0 inset-x-0 z-20 px-4 sm:px-5 pb-[max(12px,env(safe-area-inset-bottom))] flex flex-col items-center gap-2.5">
        {activeRole === 'eyes' && (
          <div className="w-full flex items-end justify-between gap-3">
            {/* Left Stack: Secret Vault Code Intel (STRICTLY Eyes/Eyes+Hands/Co-Pilot ONLY!) + Surveillance Status */}
            <div className="flex flex-col items-start gap-2 max-w-[62%] sm:max-w-md">
              {secretCodeVisible && (
                <div
                  data-testid="onebody-vault-code-badge"
                  className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl border text-xs sm:text-sm font-black tracking-wider shadow-[0_8px_22px_rgba(0,0,0,0.55)] whitespace-nowrap ${
                    heistState.keypadSolved
                      ? 'bg-[#07261e]/94 border-emerald-400/75 text-emerald-200'
                      : 'bg-[#1c1305]/94 border-amber-400/75 text-amber-200'
                  }`}
                >
                  <KeyRound
                    className={`w-4 h-4 shrink-0 ${
                      heistState.keypadSolved ? 'text-emerald-300' : 'text-amber-400'
                    }`}
                  />
                  <span>{t.oneBodyVaultCodeLabel}:</span>
                  <span
                    dir="ltr"
                    data-testid="onebody-vault-code-value"
                    className="font-mono text-sm sm:text-base text-white tracking-[0.18em]"
                  >
                    {heistState.secretCode}
                  </span>
                  {heistState.keypadSolved && (
                    <Check className="w-4 h-4 text-emerald-300 stroke-[3] shrink-0" />
                  )}
                </div>
              )}

              <div
                data-testid="onebody-eyes-status"
                className="px-3.5 py-2 rounded-2xl bg-[#07101f]/90 border border-cyan-400/35 text-[11px] sm:text-sm font-bold text-cyan-100 shadow-[0_8px_24px_rgba(0,0,0,0.5)]"
              >
                {t.oneBodyEyesStatus}
              </div>
            </div>

            {/* Chaotic "Cough" Trap Button — EXCLUSIVELY on Eyes / Eyes+Hands / Co-Pilot */}
            {coughAllowed && (
              <button
                type="button"
                onClick={handleTriggerCough}
                disabled={coughCoolingDown || matchPhase !== 'playing'}
                data-testid="onebody-cough-btn"
                className={`pointer-events-auto relative overflow-hidden inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 rounded-2xl border text-xs sm:text-sm font-black tracking-wide shadow-[0_10px_28px_rgba(0,0,0,0.55)] transition-transform shrink-0 ${
                  coughCoolingDown || matchPhase !== 'playing'
                    ? 'bg-[#1b1409]/92 border-amber-500/35 text-amber-300/75 cursor-not-allowed'
                    : 'bg-[#2a1706]/94 hover:bg-[#3a2008] active:scale-95 border-amber-400/80 text-amber-100 shadow-[0_0_24px_rgba(251,191,36,0.38)] cursor-pointer'
                }`}
              >
                <div
                  ref={coughProgressBarRef}
                  className="pointer-events-none absolute inset-0 origin-left bg-amber-400/25"
                  style={{ transform: 'scaleX(0)' }}
                />
                <span className="relative z-10 text-base leading-none" aria-hidden="true">
                  🗣️
                </span>
                <span className="relative z-10">{t.oneBodyCoughBtn}</span>
                {coughCoolingDown && coughCountdownLabel && (
                  <span
                    dir="ltr"
                    className="relative z-10 ms-0.5 text-[11px] font-mono tabular-nums text-amber-300"
                  >
                    {coughCountdownLabel}s
                  </span>
                )}
              </button>
            )}
          </div>
        )}

        {activeRole === 'legs' && legsControlAllowed && matchPhase === 'playing' && (
          <div className="w-full flex flex-col items-center gap-2.5">
            <div className="pointer-events-auto">
              <VirtualJoystick
                onVectorChange={handleJoystickChange}
                hintLabel={t.oneBodyLegsControlsHint}
              />
            </div>
          </div>
        )}

        {activeRole === 'hands' && (
          <div className="w-full flex flex-col items-center gap-2.5">
            {canPlayNearbyMiniGame && nearbyStation && (
              <div className="pointer-events-auto">
                <OneBodyMiniGames
                  key={`${runSeq}-${nearbyStation}`}
                  stationId={nearbyStation}
                  secretCode={heistState.secretCode}
                  wireOrder={wireOrder}
                  tumblerTargets={tumblerTargets}
                  diamondCutProgress={diamondCutProgress}
                  onDiamondCutProgressChange={setDiamondCutProgress}
                  onDiamondCutProgressCommit={handleDiamondCutCommit}
                  sfxMuted={sfxMuted}
                  onSolve={handleStationSolved}
                  onVaultWheelRotate={handleVaultWheelRotate}
                />
              </div>
            )}

            {nearbyStation && activeStationSolved && matchPhase === 'playing' && (
              <OneBodyStationSolvedBadge label={t.oneBodyStationSolved} />
            )}

            <div
              data-testid="onebody-hands-status"
              className={`px-4 py-2 rounded-2xl border text-xs sm:text-sm font-bold shadow-[0_8px_24px_rgba(0,0,0,0.55)] text-center max-w-md ${
                nearbyStation
                  ? activeStationSolved
                    ? 'bg-[#07261e]/92 border-emerald-400/60 text-emerald-100'
                    : 'bg-[#071828]/92 border-amber-400/60 text-amber-100'
                  : 'bg-[#07101f]/90 border-cyan-400/35 text-cyan-100'
              }`}
            >
              {nearbyStation ? stationLabelMap[nearbyStation] : t.oneBodyHandsNoObject}
            </div>
          </div>
        )}
      </footer>
    </div>
  );
};
