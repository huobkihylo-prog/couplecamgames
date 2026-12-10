import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ArrowLeft, BookOpen, Volume2, VolumeX } from 'lucide-react';
import type { KitchenChefGender, RoomPlayerSlot } from '../../types/duoplay';
import { loadKitchenChefGender, sanitizeKitchenChefGender } from '../../utils/gearPrefs';
import { getOptimalCanvasDpr, isMobileDevice } from '../../utils/mobileRuntime';
import { remapJoystickDelta, useLandscapeModeContext } from '../../hooks/useLandscapeMode';
import { useI18n } from '../../i18n/LanguageContext';
import {
  KITCHEN_CHEF_RADIUS,
  applySoftChefSeparation,
  buildSolidCounterRects,
  findTargetedCounterTile,
  getKitchenMap,
  getKitchenSpawnForSlot,
  isValidKitchenMapId,
  resolveKitchenMovement,
  tileKey,
  tileToWorld,
  type KitchenCarryItem,
  type KitchenMapChoice,
  type KitchenMapDef,
  type KitchenMapId,
  type KitchenTileDef,
  type KitchenTileKind,
} from './kitchenMap';
import {
  getKitchenProgression,
  getNextUnlockedKitchenMapAfter,
  recordKitchenShiftProgression,
  syncKitchenProgressionToUserProfile,
} from './kitchenProgression';
import {
  BURN_WARNING_WINDOW_SEC,
  KITCHEN_READY_COUNTDOWN_SEC,
  KITCHEN_SHIFT_DURATION_SEC,
  computeKitchenStars,
  createInitialKitchenState,
  getBurningTileKeys,
  getKitchenStarThresholds,
  getKitchenWorkContextForPlayer,
  interactPrimaryKitchenForPlayer,
  stepKitchenSimulation,
  type KitchenChefWorkerInput,
  type KitchenEngineState,
  type KitchenMatchPhase,
  type KitchenOrderTicket,
  type KitchenWorkContext,
} from './kitchenEngine';
import {
  KITCHEN_APPLIANCE_LABELS,
  KITCHEN_INGREDIENTS,
  KITCHEN_RECIPES,
  getDishLabel,
  getIngredientLabel,
  type DishId,
} from './kitchenRecipes';
import {
  KITCHEN_COUNTER_HEIGHT,
  buildKitchenChefRig,
  buildRiadKitchenScene,
  getKitchenChefSlotTheme,
  getKitchenSceneAtmosphere,
  type BuiltKitchenScene,
  type KitchenChefRig,
} from './kitchenScene';
import type { CustomerBubbleDescriptor } from './kitchenCustomers';
import {
  playBurnWarning,
  playBurntPoof,
  playChefCalloutVocal,
  playChefVocalScream,
  playChop,
  playComboServe,
  playDishReady,
  playExtinguisherSpray,
  playFireAlarm,
  playFireCrackleTick,
  playFireOut,
  playInvalidBuzz,
  playKitchenBumpSoft,
  playKitchenPickupPop,
  playKitchenPlacePop,
  playOrderArrive,
  playOrderExpired,
  playRushTick,
  playSizzleTick,
  playTrashDump,
  playWashScrub,
  speakChefLineOptional,
  stopAllKitchenLoops,
} from './kitchenAudio';
import { ChefSpeechTracker, type ChefSpeechKind } from './kitchenSpeech';
import {
  KitchenInteractDedupTracker,
  KitchenMoveThrottle,
  KitchenWorldPublishScheduler,
  applyKitchenWorldSyncDocToState,
  computeSyncedKitchenTiming,
  createInitialKitchenChefDoc,
  getKitchenSeatKey,
  getShortChefLabel,
  resolveActingKitchenHost,
  serializeKitchenWorldToSyncDoc,
  shortestAngleLerp,
  shouldUseKitchenLiveSync,
  subscribeKitchenChefsLive,
  subscribeKitchenWorldLive,
  writeKitchenChefLive,
  writeKitchenWorldLive,
  type KitchenChefLiveDoc,
  type KitchenSharedEventType,
  type KitchenSharedServeEventPayload,
} from './kitchenSync';
import { KitchenRecipeModal } from './KitchenRecipeModal';
import { KitchenEndOverlay, type KitchenEndSquadChef } from './KitchenEndOverlay';
import type { ActiveMatchStake } from '../../game/coinsEngine';

export interface KitchenGameProps {
  isSoloMode?: boolean;
  isHost?: boolean;
  roomCode?: string;
  localPlayerId?: string;
  localSeat?: number;
  localChefGender?: KitchenChefGender;
  activeHostSeat?: number;
  roomPlayers?: readonly RoomPlayerSlot[];
  roomMatchId?: string | null;
  roomStartedAt?: number | null;
  activeMapId?: KitchenMapId;
  selectedMapChoice?: KitchenMapChoice;
  onSelectMapChoice?: (choice: KitchenMapChoice) => void;
  activeStake?: ActiveMatchStake | null;
  onRematchKitchen?: (mapChoice?: KitchenMapChoice) => Promise<void>;
  onReportKitchenOutcome?: (params: {
    matchId: string;
    starsEarned: 0 | 1 | 2 | 3;
    score: number;
    dishesServed: number;
    participantIds?: readonly string[];
  }) => number;
  onReturnToRoomMenu: () => void;
  sfxMuted?: boolean;
}

interface SeatedChefInfo {
  id: string;
  seat: number;
  name: string;
  ringHex: string;
  pillBgCss: string;
  isLocal: boolean;
  chefGender: KitchenChefGender;
}

interface ProjectedStationBadge {
  key: string;
  leftPct: number;
  topPct: number;
  kind:
    | 'chop'
    | 'cook'
    | 'ready'
    | 'burning'
    | 'burnt'
    | 'fire'
    | 'couscous_slots'
    | 'tea_slots'
    | 'assembly_slots'
    | 'wash'
    | 'dirty_stack';
  progress?: number;
  hasMeat?: boolean;
  hasVeggies?: boolean;
  hasMint?: boolean;
  hasTeaSeeds?: boolean;
  hasSugar?: boolean;
  assemblySlots?: Array<{ emoji: string; filled: boolean }>;
  dirtyCount?: number;
}

interface ProjectedChefLabel {
  id: string;
  name: string;
  ringHex: string;
  pillBgCss: string;
  isLocal: boolean;
  leftPct: number;
  topPct: number;
}

interface ProjectedChefSpeechBubble {
  id: string;
  chefId: string;
  text: string;
  urgent: boolean;
  leftPct: number;
  topPct: number;
}

interface ProjectedCustomerBubble {
  id: string;
  kind: CustomerBubbleDescriptor['kind'];
  dishId: DishId;
  leftPct: number;
  topPct: number;
}

interface ServeToastState {
  id: number;
  dishId: DishId;
  basePoints: number;
  tipBonus: number;
  comboUsed: number;
  points: number;
}

interface AlertToastState {
  id: number;
  kind: 'wrong_dish' | 'final_30s';
}

const CHEF_MOVE_SPEED = 5.4;

function formatShiftClock(seconds: number): string {
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getResponsiveMaxOrders(): number {
  if (typeof window === 'undefined') return 5;
  return window.innerWidth < 768 ? 4 : 5;
}

function describeHeldItem(
  item: KitchenCarryItem | null,
  lang: 'fr' | 'en' | 'ar',
  t: ReturnType<typeof useI18n>['t'],
): { emoji: string; label: string; key: string } | null {
  if (!item) return null;
  if (item.kind === 'ingredient' && item.ingredientId) {
    if (item.burnt) {
      return {
        emoji: '💨',
        label: t.kitchenItemBurntLabel,
        key: `ingredient:${item.ingredientId}:burnt`,
      };
    }
    if (
      item.cookedDishId &&
      (item.cookStatus === 'ready' || item.cookStatus === 'burning')
    ) {
      return {
        emoji: KITCHEN_RECIPES[item.cookedDishId].emoji,
        label: getDishLabel(item.cookedDishId, lang),
        key: `ingredient:${item.cookedDishId}:cooked`,
      };
    }
    if (item.contents && item.contents.length > 0) {
      const isPizza = item.cookedDishId === 'wood_pizza' || item.contents.includes('cheese');
      const dishKey: DishId = isPizza ? 'wood_pizza' : 'moroccan_tacos';
      return {
        emoji: KITCHEN_RECIPES[dishKey].emoji,
        label: getDishLabel(dishKey, lang),
        key: `ingredient:${dishKey}:${item.contents.join('+')}`,
      };
    }
    const baseName = getIngredientLabel(item.ingredientId, lang);
    const label = item.chopped ? `${baseName} (${t.kitchenItemChoppedSuffix})` : baseName;
    return {
      emoji: KITCHEN_INGREDIENTS[item.ingredientId].emoji,
      label,
      key: `ingredient:${item.ingredientId}${item.chopped ? ':chopped' : ''}`,
    };
  }
  switch (item.kind) {
    case 'plate':
      if (item.dirty) {
        return { emoji: '🍽️', label: t.kitchenItemDirtyPlate, key: 'plate:dirty' };
      }
      if (item.platedDishId) {
        return {
          emoji: KITCHEN_RECIPES[item.platedDishId].emoji,
          label: getDishLabel(item.platedDishId, lang),
          key: `plate:${item.platedDishId}`,
        };
      }
      return { emoji: '🍽️', label: t.kitchenItemPlate, key: 'plate' };
    case 'tagine_pot':
      if (item.burnt) {
        return { emoji: '💨', label: `${t.kitchenItemTaginePot} · ${t.kitchenItemBurntLabel}`, key: 'tagine_pot:burnt' };
      }
      if (item.cookedDishId) {
        return {
          emoji: KITCHEN_RECIPES[item.cookedDishId].emoji,
          label: getDishLabel(item.cookedDishId, lang),
          key: `tagine_pot:${item.cookedDishId}:${item.cookStatus ?? 'raw'}`,
        };
      }
      return { emoji: '🍲', label: t.kitchenItemTaginePot, key: 'tagine_pot' };
    case 'couscoussier':
      if (item.burnt) {
        return { emoji: '💨', label: `${t.kitchenItemCouscoussier} · ${t.kitchenItemBurntLabel}`, key: 'couscoussier:burnt' };
      }
      if (item.cookedDishId) {
        return {
          emoji: '🥘',
          label: getDishLabel(item.cookedDishId, lang),
          key: `couscoussier:${item.cookedDishId}:${item.cookStatus ?? 'raw'}`,
        };
      }
      return { emoji: '🫕', label: t.kitchenItemCouscoussier, key: 'couscoussier' };
    case 'berrad_teapot':
      if (item.cookedDishId) {
        return {
          emoji: '🫖',
          label: getDishLabel(item.cookedDishId, lang),
          key: `berrad_teapot:${item.cookedDishId}:${item.cookStatus ?? 'raw'}`,
        };
      }
      return { emoji: '🫖', label: t.kitchenItemTeapot, key: 'berrad_teapot' };
    case 'fire_extinguisher':
      return { emoji: '🧯', label: t.kitchenItemExtinguisher, key: 'fire_extinguisher' };
    default:
      return null;
  }
}

function describeStationKind(
  tile: KitchenTileDef | null,
  map: KitchenMapDef,
  lang: 'fr' | 'en' | 'ar',
  t: ReturnType<typeof useI18n>['t'],
): string | null {
  if (!tile || tile.kind === 'floor') return null;
  if (tile.col === map.dirtyReturnTile.col && tile.row === map.dirtyReturnTile.row) {
    return `🍽️ ${t.kitchenStationDirtyReturn}`;
  }
  const kind: KitchenTileKind = tile.kind;
  switch (kind) {
    case 'crate_meat':
      return `🥩 ${getIngredientLabel('meat', lang)}`;
    case 'crate_chicken':
      return `🍗 ${getIngredientLabel('chicken', lang)}`;
    case 'crate_veggies':
      return `🥕 ${getIngredientLabel('veggies', lang)}`;
    case 'crate_dough':
      return `🫓 ${getIngredientLabel('dough', lang)}`;
    case 'crate_mint_tea':
      return `🌿 ${getIngredientLabel('mint_tea', lang)}`;
    case 'crate_tea_seeds':
      return `🌱 ${getIngredientLabel('tea_seeds', lang)}`;
    case 'crate_sugar':
      return `🧊 ${getIngredientLabel('sugar', lang)}`;
    case 'crate_sauce':
      return `🥫 ${getIngredientLabel('sauce', lang)}`;
    case 'crate_cheese':
      return `🧀 ${getIngredientLabel('cheese', lang)}`;
    case 'majmar_stove':
      return `🍲 ${t.kitchenStationMajmar}`;
    case 'couscous_pot':
      return `🫕 ${t.kitchenStationCouscous}`;
    case 'griddle_pan':
      return `🍳 ${t.kitchenStationGriddle}`;
    case 'tea_burner':
      return `🫖 ${t.kitchenStationTeaBurner}`;
    case 'pizza_oven':
      return `🔥 ${t.kitchenStationPizzaOven}`;
    case 'cutting_board':
      return `🔪 ${t.kitchenStationCuttingBoard}`;
    case 'serving_pass':
      return `🛎️ ${t.kitchenStationServingPass}`;
    case 'plate_stack':
      return `🍽️ ${t.kitchenStationPlateStack}`;
    case 'wash_sink':
      return `🚰 ${t.kitchenStationSink}`;
    case 'trash_bin':
      return `🗑️ ${t.kitchenStationTrash}`;
    default:
      return t.kitchenStationCounter;
  }
}

export function KitchenGame({
  isSoloMode = true,
  isHost = true,
  roomCode = '',
  localPlayerId: localPlayerIdProp,
  localSeat = 0,
  localChefGender,
  activeHostSeat = 0,
  roomPlayers = [],
  roomMatchId = null,
  roomStartedAt = null,
  activeMapId = 'riad_kitchen',
  selectedMapChoice = 'riad_kitchen',
  onSelectMapChoice,
  activeStake: _activeStake = null,
  onRematchKitchen,
  onReportKitchenOutcome,
  onReturnToRoomMenu,
  sfxMuted = false,
}: KitchenGameProps) {
  const { lang, t } = useI18n();
  const { isCssRotated90 } = useLandscapeModeContext();
  const [syncedRemoteMapId, setSyncedRemoteMapId] = useState<KitchenMapId | null>(null);
  const resolvedMapId = syncedRemoteMapId ?? activeMapId;
  const map = useMemo(() => getKitchenMap(resolvedMapId), [resolvedMapId]);
  const primaryServeTile = useMemo(
    () => map.tiles.find((tile) => tile.kind === 'serving_pass') ?? { col: 13, row: 4 },
    [map],
  );
  const localPlayerId = localPlayerIdProp || getKitchenSeatKey(localSeat);

  const effectiveLocalChefGender: KitchenChefGender = useMemo(() => {
    if (typeof window !== 'undefined') {
      try {
        const param = new URLSearchParams(window.location.search).get('chef');
        if (param === 'girl' || param === 'boy') {
          return param;
        }
      } catch {
        // ignore URL parse errors
      }
    }
    return sanitizeKitchenChefGender(localChefGender ?? loadKitchenChefGender());
  }, [localChefGender]);

  // Derive active 1-4 seated chefs (Solo strictly renders 1 local human chef — zero AI bots)
  const seatedChefs = useMemo<SeatedChefInfo[]>(() => {
    const fallbackPrefix = t.kitchenChefFallbackPrefix;
    if (isSoloMode) {
      const hostSlot = roomPlayers.find((p) => p.seat === 0) ?? roomPlayers[0];
      const theme = getKitchenChefSlotTheme(0);
      return [
        {
          id: getKitchenSeatKey(0),
          seat: 0,
          name: getShortChefLabel(hostSlot?.name || `${fallbackPrefix} 1`, 10, `${fallbackPrefix} 1`),
          ringHex: theme.ringHexCss,
          pillBgCss: theme.pillBgCss,
          isLocal: true,
          chefGender: effectiveLocalChefGender,
        },
      ];
    }

    const humans = roomPlayers
      .filter((p) => !p.isAi)
      .sort((a, b) => a.seat - b.seat)
      .slice(0, 4);

    if (humans.length === 0) {
      const theme = getKitchenChefSlotTheme(localSeat);
      return [
        {
          id: localPlayerId,
          seat: localSeat,
          name: `${fallbackPrefix} ${localSeat + 1}`,
          ringHex: theme.ringHexCss,
          pillBgCss: theme.pillBgCss,
          isLocal: true,
          chefGender: effectiveLocalChefGender,
        },
      ];
    }

    return humans.map((slot) => {
      const pid = getKitchenSeatKey(slot.seat);
      const theme = getKitchenChefSlotTheme(slot.seat);
      const isLocal = pid === localPlayerId;
      return {
        id: pid,
        seat: slot.seat,
        name: getShortChefLabel(slot.name, 10, `${fallbackPrefix} ${slot.seat + 1}`),
        ringHex: theme.ringHexCss,
        pillBgCss: theme.pillBgCss,
        isLocal,
        chefGender: isLocal
          ? effectiveLocalChefGender
          : sanitizeKitchenChefGender(slot.chefGender),
      };
    });
  }, [effectiveLocalChefGender, isSoloMode, roomPlayers, localSeat, localPlayerId, t.kitchenChefFallbackPrefix]);

  const seatedChefIds = useMemo(() => seatedChefs.map((c) => c.id), [seatedChefs]);
  const playerCount = Math.max(1, Math.min(4, seatedChefs.length));
  const liveSyncActive = shouldUseKitchenLiveSync(isSoloMode, roomCode, playerCount);
  const actingHostId = useMemo(
    () => resolveActingKitchenHost(seatedChefIds, getKitchenSeatKey(activeHostSeat)),
    [seatedChefIds, activeHostSeat],
  );
  const isActingHost = !liveSyncActive || actingHostId === localPlayerId;
  const canRematch = isSoloMode || isHost || isActingHost;

  const [soloMatchSeq, setSoloMatchSeq] = useState(1);
  const activeMatchId =
    roomMatchId || (liveSyncActive ? `kitchen-room-${roomCode}` : `kitchen-solo-${soloMatchSeq}`);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const joystickBaseRef = useRef<HTMLDivElement | null>(null);

  const [recipesOpen, setRecipesOpen] = useState(false);
  const [localMuted, setLocalMuted] = useState(sfxMuted);
  const [heldItem, setHeldItem] = useState<KitchenCarryItem | null>(null);
  const [targetTile, setTargetTile] = useState<KitchenTileDef | null>(null);
  const [workContext, setWorkContext] = useState<KitchenWorkContext>('none');
  const [workBtnPressed, setWorkBtnPressed] = useState(false);
  const [servedCount, setServedCount] = useState(0);
  const [score, setScore] = useState(0);
  const [comboStreak, setComboStreak] = useState(1);
  const [expiredCount, setExpiredCount] = useState(0);
  const [firesExtinguished, setFiresExtinguished] = useState(0);
  const [activeFireCount, setActiveFireCount] = useState(0);
  const [matchPhase, setMatchPhase] = useState<KitchenMatchPhase>('ready');
  const [countdownStep, setCountdownStep] = useState<3 | 2 | 1 | 0>(3);
  const [showGoBanner, setShowGoBanner] = useState(false);
  const [shiftTimeLeftSec, setShiftTimeLeftSec] = useState<number>(KITCHEN_SHIFT_DURATION_SEC);
  const [orders, setOrders] = useState<KitchenOrderTicket[]>(() => []);
  const [serveToast, setServeToast] = useState<ServeToastState | null>(null);
  const [alertToast, setAlertToast] = useState<AlertToastState | null>(null);
  const [stationBadges, setStationBadges] = useState<ProjectedStationBadge[]>([]);
  const [chefLabels, setChefLabels] = useState<ProjectedChefLabel[]>([]);
  const [chefSpeechBubbles, setChefSpeechBubbles] = useState<ProjectedChefSpeechBubble[]>([]);
  const [customerBubbles, setCustomerBubbles] = useState<ProjectedCustomerBubble[]>([]);
  const [contextLost, setContextLost] = useState(false);
  const [webglRecoveryEpoch, setWebglRecoveryEpoch] = useState(0);
  const [shiftPayoutCoins, setShiftPayoutCoins] = useState<number | undefined>(undefined);
  const [newlyUnlockedMap, setNewlyUnlockedMap] = useState<KitchenMapDef | null>(null);
  const [allMastered, setAllMastered] = useState(false);
  const [nextUnlockedMap, setNextUnlockedMap] = useState<KitchenMapDef | null>(() =>
    getNextUnlockedKitchenMapAfter(map.id, getKitchenProgression()),
  );
  const reportedOutcomeMatchIdRef = useRef<string | null>(null);
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [joyActive, setJoyActive] = useState(false);
  const [chefDebugPos, setChefDebugPos] = useState<{ x: number; z: number }>(() => {
    const sp = getKitchenSpawnForSlot(map, localSeat, playerCount);
    const start = tileToWorld(sp.col, sp.row, map.cols, map.rows, map.tileSize);
    return { x: Number(start.x.toFixed(2)), z: Number(start.z.toFixed(2)) };
  });

  // Mutable simulation & sync refs decoupled from React 60Hz reconciliation
  const langRef = useRef(lang);
  langRef.current = lang;
  const speechTrackerRef = useRef<ChefSpeechTracker>(new ChefSpeechTracker());
  const elapsedSecRef = useRef(0);
  const actionSpeechCounterRef = useRef(0);
  const localMutedRef = useRef(localMuted);
  localMutedRef.current = localMuted;
  const recipesOpenRef = useRef(recipesOpen);
  recipesOpenRef.current = recipesOpen;
  const seatedChefsRef = useRef<SeatedChefInfo[]>(seatedChefs);
  seatedChefsRef.current = seatedChefs;
  const liveSyncActiveRef = useRef(liveSyncActive);
  liveSyncActiveRef.current = liveSyncActive;
  const isActingHostRef = useRef(isActingHost);
  isActingHostRef.current = isActingHost;
  const actingHostIdRef = useRef(actingHostId);
  actingHostIdRef.current = actingHostId;
  const roomCodeRef = useRef(roomCode);
  roomCodeRef.current = roomCode;
  const activeMatchIdRef = useRef(activeMatchId);
  activeMatchIdRef.current = activeMatchId;
  const localPlayerIdRef = useRef(localPlayerId);
  localPlayerIdRef.current = localPlayerId;
  const localSeatRef = useRef(localSeat);
  localSeatRef.current = localSeat;
  const roomStartedAtRef = useRef(roomStartedAt);
  roomStartedAtRef.current = roomStartedAt;

  const keysPressedRef = useRef<Set<string>>(new Set());
  const workPointerHeldRef = useRef(false);
  const activeWorkPointerIdRef = useRef<number | null>(null);
  const joystickVecRef = useRef<{ x: number; z: number }>({ x: 0, z: 0 });
  const activeJoystickPointerRef = useRef<number | null>(null);
  const serveToastTimerRef = useRef<number | null>(null);
  const alertToastTimerRef = useRef<number | null>(null);
  const goBannerTimerRef = useRef<number | null>(null);
  const toastSeqRef = useRef(0);

  const chefPosRef = useRef<{ x: number; z: number; yaw: number }>((() => {
    const sp = getKitchenSpawnForSlot(map, localSeat, playerCount);
    const start = tileToWorld(sp.col, sp.row, map.cols, map.rows, map.tileSize);
    return { x: start.x, z: start.z, yaw: sp.yaw };
  })());

  const worldStateRef = useRef<KitchenEngineState>(
    createInitialKitchenState(map, {
      ordersEnabled: true,
      maxOrders: getResponsiveMaxOrders(),
      playerCount,
      playerIds: seatedChefIds,
    }),
  );
  const targetTileRef = useRef<KitchenTileDef | null>(null);
  const builtSceneRef = useRef<BuiltKitchenScene | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const enableShadowsRef = useRef<boolean>(true);
  const chefRigsMapRef = useRef<Map<string, KitchenChefRig>>(new Map());

  // Isolated multiplayer liveSync state refs (ZERO writes in Solo/1P!)
  const syncedStartedAtRef = useRef<number>(
    roomStartedAt && roomStartedAt > 0
      ? roomStartedAt
      : Date.now() + Math.round(KITCHEN_READY_COUNTDOWN_SEC * 1000),
  );
  const remoteChefsDocRef = useRef<Map<string, KitchenChefLiveDoc>>(new Map());
  const remoteSmoothPoseRef = useRef<Map<string, { x: number; z: number; yaw: number; speedRatio: number }>>(
    new Map(),
  );
  const interactDedupRef = useRef<KitchenInteractDedupTracker>(new KitchenInteractDedupTracker());
  const moveThrottleRef = useRef<KitchenMoveThrottle>(new KitchenMoveThrottle());
  const worldPublishRef = useRef<KitchenWorldPublishScheduler>(new KitchenWorldPublishScheduler());
  const localInteractSeqRef = useRef<number>(0);
  const sharedEventSeqRef = useRef<number>(0);
  const lastSharedEventTypeRef = useRef<KitchenSharedEventType>('none');
  const lastSharedEventPayloadRef = useRef<KitchenSharedServeEventPayload | null>(null);
  const lastAppliedEventSeqRef = useRef<number>(0);
  const localClientLastCountdownRef = useRef<number>(3);
  const localClientGoFlashedRef = useRef<boolean>(false);

  const tileLookup = useMemo(() => {
    const m = new Map<string, KitchenTileDef>();
    for (const tile of map.tiles) {
      m.set(tileKey(tile.col, tile.row), tile);
    }
    return m;
  }, [map]);

  const solidRects = useMemo(() => buildSolidCounterRects(map), [map]);

  const showServeToast = useCallback(
    (dishId: DishId, basePoints: number, tipBonus: number, comboUsed: number, points: number) => {
      toastSeqRef.current += 1;
      setServeToast({
        id: toastSeqRef.current,
        dishId,
        basePoints,
        tipBonus,
        comboUsed,
        points,
      });
      if (serveToastTimerRef.current !== null) {
        window.clearTimeout(serveToastTimerRef.current);
      }
      serveToastTimerRef.current = window.setTimeout(() => {
        setServeToast(null);
        serveToastTimerRef.current = null;
      }, 2200);
    },
    [],
  );

  const showAlertToast = useCallback((kind: 'wrong_dish' | 'final_30s', durationMs: number) => {
    toastSeqRef.current += 1;
    setAlertToast({ id: toastSeqRef.current, kind });
    if (alertToastTimerRef.current !== null) {
      window.clearTimeout(alertToastTimerRef.current);
    }
    alertToastTimerRef.current = window.setTimeout(() => {
      setAlertToast(null);
      alertToastTimerRef.current = null;
    }, durationMs);
  }, []);

  const flashGoBanner = useCallback(() => {
    setShowGoBanner(true);
    if (goBannerTimerRef.current !== null) {
      window.clearTimeout(goBannerTimerRef.current);
    }
    goBannerTimerRef.current = window.setTimeout(() => {
      setShowGoBanner(false);
      goBannerTimerRef.current = null;
    }, 650);
  }, []);

  const showServeToastRef = useRef(showServeToast);
  showServeToastRef.current = showServeToast;
  const showAlertToastRef = useRef(showAlertToast);
  showAlertToastRef.current = showAlertToast;
  const flashGoBannerRef = useRef(flashGoBanner);
  flashGoBannerRef.current = flashGoBanner;

  const recordSharedEvent = useCallback(
    (type: KitchenSharedEventType, payload: KitchenSharedServeEventPayload | null = null) => {
      sharedEventSeqRef.current += 1;
      lastSharedEventTypeRef.current = type;
      lastSharedEventPayloadRef.current = payload;
      worldPublishRef.current.markDiscrete();
    },
    [],
  );

  // Deterministic expressive chef speech & vocal scream trigger (ZERO Firestore writes!)
  const triggerChefSpeech = useCallback((chefId: string, kind: ChefSpeechKind, seed?: number) => {
    const bubble = speechTrackerRef.current.trigger(
      chefId,
      kind,
      langRef.current,
      elapsedSecRef.current,
      { seed },
    );
    if (!bubble) return;
    const muted = localMutedRef.current;
    const chefInfo = seatedChefsRef.current.find((c) => c.id === chefId);
    const slot = chefInfo?.seat ?? 0;
    const vocalGender = chefInfo?.chefGender === 'girl' ? 'female' : 'male';
    if (kind === 'fire_panic') {
      playChefVocalScream(muted, slot, vocalGender);
      speakChefLineOptional(muted, bubble.text, langRef.current, vocalGender);
    } else if (kind === 'burn_warning' || kind === 'angry_customer') {
      playChefCalloutVocal(muted, slot, vocalGender, 'hurry');
      speakChefLineOptional(muted, bubble.text, langRef.current, vocalGender);
    } else {
      playChefCalloutVocal(muted, slot, vocalGender, 'happy');
    }
  }, []);

  const triggerChefSpeechRef = useRef(triggerChefSpeech);
  triggerChefSpeechRef.current = triggerChefSpeech;

  // Keep local mute synchronized with extinguisher loop & speech synthesis
  useEffect(() => {
    if (localMuted) {
      stopAllKitchenLoops();
    }
  }, [localMuted]);

  // Global cleanup on unmount
  useEffect(() => {
    return () => {
      stopAllKitchenLoops();
      if (serveToastTimerRef.current !== null) {
        window.clearTimeout(serveToastTimerRef.current);
      }
      if (alertToastTimerRef.current !== null) {
        window.clearTimeout(alertToastTimerRef.current);
      }
      if (goBannerTimerRef.current !== null) {
        window.clearTimeout(goBannerTimerRef.current);
      }
    };
  }, []);

  // Synchronized shift reset whenever activeMatchId changes (initial launch or Host synchronized rematch)
  useEffect(() => {
    stopAllKitchenLoops();
    setShiftPayoutCoins(undefined);
    setNewlyUnlockedMap(null);
    setAllMastered(false);
    setNextUnlockedMap(getNextUnlockedKitchenMapAfter(map.id, getKitchenProgression()));
    setSyncedRemoteMapId(null);
    reportedOutcomeMatchIdRef.current = null;
    keysPressedRef.current.clear();
    workPointerHeldRef.current = false;
    activeWorkPointerIdRef.current = null;
    setWorkBtnPressed(false);
    joystickVecRef.current = { x: 0, z: 0 };
    setJoyKnob({ x: 0, y: 0 });
    setJoyActive(false);
    speechTrackerRef.current.reset();
    setChefSpeechBubbles([]);

    interactDedupRef.current.reset();
    moveThrottleRef.current.reset();
    worldPublishRef.current.reset();
    remoteChefsDocRef.current.clear();
    remoteSmoothPoseRef.current.clear();
    localInteractSeqRef.current = 0;
    sharedEventSeqRef.current = 0;
    lastSharedEventTypeRef.current = 'none';
    lastSharedEventPayloadRef.current = null;
    lastAppliedEventSeqRef.current = 0;
    localClientLastCountdownRef.current = 3;
    localClientGoFlashedRef.current = false;

    const currentChefs = seatedChefsRef.current;
    const count = Math.max(1, Math.min(4, currentChefs.length));
    const ids = currentChefs.map((c) => c.id);

    const spawn = getKitchenSpawnForSlot(map, localSeatRef.current, count);
    const startWorld = tileToWorld(spawn.col, spawn.row, map.cols, map.rows, map.tileSize);
    chefPosRef.current = { x: startWorld.x, z: startWorld.z, yaw: spawn.yaw };
    setChefDebugPos({ x: Number(startWorld.x.toFixed(2)), z: Number(startWorld.z.toFixed(2)) });

    // Seed remote chefs' smooth starting poses at their non-overlapping spawns
    for (const c of currentChefs) {
      if (c.isLocal) continue;
      const cSpawn = getKitchenSpawnForSlot(map, c.seat, count);
      const cWorld = tileToWorld(cSpawn.col, cSpawn.row, map.cols, map.rows, map.tileSize);
      remoteSmoothPoseRef.current.set(c.id, {
        x: cWorld.x,
        z: cWorld.z,
        yaw: cSpawn.yaw,
        speedRatio: 0,
      });
    }

    const freshWorld = createInitialKitchenState(map, {
      ordersEnabled: true,
      maxOrders: getResponsiveMaxOrders(),
      playerCount: count,
      playerIds: ids,
    });
    worldStateRef.current = freshWorld;
    const latestStartedAt = roomStartedAtRef.current;
    syncedStartedAtRef.current =
      latestStartedAt && latestStartedAt > 0
        ? latestStartedAt
        : Date.now() + Math.round(KITCHEN_READY_COUNTDOWN_SEC * 1000);

    builtSceneRef.current?.syncWorldItems(freshWorld);
    chefRigsMapRef.current.forEach((rig) => rig.setHeldItem(null));

    setHeldItem(null);
    setWorkContext('none');
    setServedCount(0);
    setScore(0);
    setComboStreak(1);
    setExpiredCount(0);
    setFiresExtinguished(0);
    setActiveFireCount(0);
    setOrders(freshWorld.orders);
    setShiftTimeLeftSec(KITCHEN_SHIFT_DURATION_SEC);
    setMatchPhase('ready');
    setCountdownStep(3);
    setShowGoBanner(false);
    setServeToast(null);
    setAlertToast(null);
    setStationBadges([]);

    // Immediately publish our own initial spawn document in online 2-4P co-op
    if (liveSyncActiveRef.current && roomCodeRef.current) {
      const initChefDoc = createInitialKitchenChefDoc(
        activeMatchId,
        localPlayerIdRef.current,
        localSeatRef.current,
        map,
        count,
        Date.now(),
      );
      void writeKitchenChefLive(roomCodeRef.current, initChefDoc).catch(() => {});
    }
  }, [activeMatchId, map]);

  // Keep roomStartedAt synced if updated from Firestore room snapshot
  useEffect(() => {
    if (roomStartedAt && roomStartedAt > 0) {
      syncedStartedAtRef.current = roomStartedAt;
    }
  }, [roomStartedAt]);

  // Synchronize 3D Chef Rigs with active seatedChefs (1-4 distinct Moroccan Chefs)
  const syncChefRigsWithScene = useCallback(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const rigsMap = chefRigsMapRef.current;
    const activeIds = new Set(seatedChefsRef.current.map((c) => c.id));

    // Remove rigs for departed chefs
    for (const [pid, rig] of rigsMap.entries()) {
      if (!activeIds.has(pid)) {
        scene.remove(rig.root);
        rig.dispose();
        rigsMap.delete(pid);
      }
    }

    // Create or rebuild rigs for seated chefs (rebuilds cleanly if chefGender toggled)
    const count = Math.max(1, seatedChefsRef.current.length);
    const sharedContactShadow = builtSceneRef.current?.contactShadowMap ?? null;
    const sharedTaginePattern = builtSceneRef.current?.taginePatternMap ?? null;
    for (const chef of seatedChefsRef.current) {
      const existingRig = rigsMap.get(chef.id);
      if (existingRig && existingRig.root.userData.chefGender !== chef.chefGender) {
        scene.remove(existingRig.root);
        existingRig.dispose();
        rigsMap.delete(chef.id);
      }
      if (!rigsMap.has(chef.id)) {
        const rig = buildKitchenChefRig(
          chef.seat,
          enableShadowsRef.current,
          sharedContactShadow,
          sharedTaginePattern,
          chef.chefGender,
        );
        const sp = getKitchenSpawnForSlot(map, chef.seat, count);
        const w = tileToWorld(sp.col, sp.row, map.cols, map.rows, map.tileSize);
        if (chef.isLocal) {
          rig.root.position.set(chefPosRef.current.x, 0, chefPosRef.current.z);
          rig.root.rotation.y = chefPosRef.current.yaw;
        } else {
          rig.root.position.set(w.x, 0, w.z);
          rig.root.rotation.y = sp.yaw;
          if (!remoteSmoothPoseRef.current.has(chef.id)) {
            remoteSmoothPoseRef.current.set(chef.id, {
              x: w.x,
              z: w.z,
              yaw: sp.yaw,
              speedRatio: 0,
            });
          }
        }
        scene.add(rig.root);
        rigsMap.set(chef.id, rig);
      }
    }
  }, [map]);

  useEffect(() => {
    syncChefRigsWithScene();
  }, [seatedChefs, syncChefRigsWithScene]);

  // Apply an authoritative interaction outcome (used for both local Host interactions and remote intents on Host)
  const executeAuthoritativeInteract = useCallback(
    (actorPlayerId: string, tile: KitchenTileDef | null) => {
      const result = interactPrimaryKitchenForPlayer(
        worldStateRef.current,
        tile,
        actorPlayerId,
        localPlayerIdRef.current,
        map,
      );
      worldStateRef.current = result.state;
      const isLocalActor = actorPlayerId === localPlayerIdRef.current;
      const muted = localMutedRef.current;

      if (result.outcome === 'blocked') {
        if (isLocalActor) {
          playKitchenBumpSoft(muted);
        }
        return;
      }

      if (result.outcome === 'invalid_serve') {
        if (isLocalActor) {
          playInvalidBuzz(muted);
          builtSceneRef.current?.triggerServeShake();
        }
        return;
      }

      if (result.outcome === 'wrong_dish') {
        playInvalidBuzz(muted);
        builtSceneRef.current?.triggerServeShake();
        showAlertToastRef.current('wrong_dish', 2000);
        recordSharedEvent('wrong_dish', null);
      } else if (result.outcome === 'served_dish' && result.servedDishId) {
        const serveCol = tile?.col ?? 13;
        const serveRow = tile?.row ?? 4;
        const basePoints = result.basePoints ?? result.pointsAwarded ?? 100;
        const tipBonus = result.tipBonus ?? 0;
        const comboUsed = result.comboUsed ?? 1;
        const points = result.pointsAwarded ?? 100;

        playComboServe(muted, comboUsed);
        builtSceneRef.current?.triggerServeSparkle(serveCol, serveRow);
        setServedCount(result.state.servedCount);
        setScore(result.state.score);
        setComboStreak(result.state.comboStreak);
        setOrders(result.state.orders);
        showServeToastRef.current(result.servedDishId, basePoints, tipBonus, comboUsed, points);
        triggerChefSpeechRef.current(actorPlayerId, 'served_combo', result.state.servedCount);
        recordSharedEvent('serve', {
          dishId: result.servedDishId,
          basePoints,
          tipBonus,
          comboUsed,
          points,
        });
      } else if (
        result.outcome === 'picked_crate' ||
        result.outcome === 'picked_plate' ||
        result.outcome === 'picked_dirty_plate' ||
        result.outcome === 'picked_surface' ||
        result.outcome === 'swapped_surface'
      ) {
        if (isLocalActor) playKitchenPickupPop(muted);
        worldPublishRef.current.markDiscrete();
        // ~25% cheerful chef action callout when grabbing specialty Moroccan ingredients
        if (result.outcome === 'picked_crate' && tile) {
          actionSpeechCounterRef.current += 1;
          if (actionSpeechCounterRef.current % 4 === 1) {
            if (
              tile.kind === 'crate_mint_tea' ||
              tile.kind === 'crate_tea_seeds' ||
              tile.kind === 'crate_sugar'
            ) {
              triggerChefSpeechRef.current(actorPlayerId, 'action_tea', actionSpeechCounterRef.current);
            } else if (tile.kind === 'crate_sauce') {
              triggerChefSpeechRef.current(actorPlayerId, 'action_tacos', actionSpeechCounterRef.current);
            } else if (tile.kind === 'crate_cheese') {
              triggerChefSpeechRef.current(actorPlayerId, 'action_pizza', actionSpeechCounterRef.current);
            }
          }
        }
      } else if (
        result.outcome === 'placed_surface' ||
        result.outcome === 'returned_plate' ||
        result.outcome === 'dropped_dirty_sink' ||
        result.outcome === 'added_ingredient' ||
        result.outcome === 'plated_dish'
      ) {
        if (isLocalActor) playKitchenPlacePop(muted);
        worldPublishRef.current.markDiscrete();
        if (result.outcome === 'added_ingredient' && tile) {
          actionSpeechCounterRef.current += 1;
          if (actionSpeechCounterRef.current % 4 === 0) {
            if (tile.kind === 'tea_burner') {
              triggerChefSpeechRef.current(actorPlayerId, 'action_tea', actionSpeechCounterRef.current);
            } else if (tile.kind === 'pizza_oven') {
              triggerChefSpeechRef.current(actorPlayerId, 'action_pizza', actionSpeechCounterRef.current);
            } else if (tile.kind === 'griddle_pan') {
              triggerChefSpeechRef.current(actorPlayerId, 'action_tacos', actionSpeechCounterRef.current);
            }
          }
        }
      } else if (result.outcome === 'trashed_item') {
        if (isLocalActor) playTrashDump(muted);
        worldPublishRef.current.markDiscrete();
      }

      // Update 3D items & local HUD immediately
      builtSceneRef.current?.syncWorldItems(result.state);
      const localHeld = result.state.chefsHeldItems[localPlayerIdRef.current] ?? null;
      if (localHeld?.kind !== 'fire_extinguisher') {
        playExtinguisherSpray(muted, false);
      }
      chefRigsMapRef.current.forEach((rig, pid) => {
        rig.setHeldItem(result.state.chefsHeldItems[pid] ?? null);
      });
      setHeldItem(localHeld);
      setWorkContext(
        getKitchenWorkContextForPlayer(result.state, targetTileRef.current, localPlayerIdRef.current),
      );
    },
    [map, recordSharedEvent],
  );

  const executeAuthoritativeInteractRef = useRef(executeAuthoritativeInteract);
  executeAuthoritativeInteractRef.current = executeAuthoritativeInteract;

  // Isolated Firestore liveSync subscriptions (strictly bypassed in Solo / 1P -> ZERO reads/writes!)
  const remotePlayerIdsKey = useMemo(
    () => seatedChefs.filter((c) => !c.isLocal).map((c) => c.id).join(','),
    [seatedChefs],
  );

  useEffect(() => {
    if (!liveSyncActive || !roomCode) return;

    const remoteIds = remotePlayerIdsKey ? remotePlayerIdsKey.split(',').filter(Boolean) : [];

    const unsubWorld = subscribeKitchenWorldLive(
      roomCode,
      (docData) => {
        if (!docData || docData.matchId !== activeMatchIdRef.current) return;

        if (docData.startedAt > 0) {
          syncedStartedAtRef.current = docData.startedAt;
        }

        if (docData.mapId && isValidKitchenMapId(docData.mapId) && docData.mapId !== map.id) {
          setSyncedRemoteMapId(docData.mapId);
        }

        // Acting Host owns the simulation and never overwrites itself with stale echoes
        if (isActingHostRef.current) return;

        const effectiveHydrateMap = docData.mapId ? getKitchenMap(docData.mapId) : map;
        const hydrated = applyKitchenWorldSyncDocToState(
          docData,
          effectiveHydrateMap,
          localPlayerIdRef.current,
        );
        worldStateRef.current = hydrated;
        builtSceneRef.current?.syncWorldItems(hydrated);

        chefRigsMapRef.current.forEach((rig, pid) => {
          rig.setHeldItem(hydrated.chefsHeldItems[pid] ?? null);
        });

        const localHeld = hydrated.chefsHeldItems[localPlayerIdRef.current] ?? null;
        if (localHeld?.kind !== 'fire_extinguisher') {
          playExtinguisherSpray(localMutedRef.current, false);
        }
        setHeldItem(localHeld);
        setScore(hydrated.score);
        setComboStreak(hydrated.comboStreak);
        setServedCount(hydrated.servedCount);
        setExpiredCount(hydrated.expiredCount);
        setFiresExtinguished(hydrated.firesExtinguished);
        setOrders(hydrated.orders);
        setMatchPhase(hydrated.matchPhase);
        setShiftTimeLeftSec(hydrated.shiftTimeLeftSec);
        setActiveFireCount(getBurningTileKeys(hydrated).length);

        // Shared audio & visual celebration events on non-host clients
        if (docData.lastEventSeq > lastAppliedEventSeqRef.current) {
          lastAppliedEventSeqRef.current = docData.lastEventSeq;
          const muted = localMutedRef.current;
          switch (docData.lastEventType) {
            case 'order_arrive':
              playOrderArrive(muted);
              break;
            case 'order_expire':
              playOrderExpired(muted);
              triggerChefSpeechRef.current(localPlayerIdRef.current, 'angry_customer');
              break;
            case 'serve':
              if (docData.lastEventPayload) {
                const p = docData.lastEventPayload;
                playComboServe(muted, p.comboUsed);
                builtSceneRef.current?.triggerServeSparkle(
                  primaryServeTile.col,
                  primaryServeTile.row,
                );
                showServeToastRef.current(p.dishId, p.basePoints, p.tipBonus, p.comboUsed, p.points);
                triggerChefSpeechRef.current(localPlayerIdRef.current, 'served_combo');
              }
              break;
            case 'wrong_dish':
              playInvalidBuzz(muted);
              builtSceneRef.current?.triggerServeShake();
              showAlertToastRef.current('wrong_dish', 2000);
              break;
            case 'fire_ignite':
              playFireAlarm(muted);
              triggerChefSpeechRef.current(localPlayerIdRef.current, 'fire_panic');
              break;
            case 'fire_out':
              playFireOut(muted);
              break;
            case 'final_30s':
              showAlertToastRef.current('final_30s', 1600);
              break;
            case 'shift_end':
              stopAllKitchenLoops();
              break;
            default:
              break;
          }
        }
      },
      activeMatchId,
    );

    const unsubChefs = subscribeKitchenChefsLive(
      roomCode,
      remoteIds,
      (pid, chefDoc) => {
        if (!chefDoc || chefDoc.matchId !== activeMatchIdRef.current) return;
        remoteChefsDocRef.current.set(pid, chefDoc);

        if (!remoteSmoothPoseRef.current.has(pid)) {
          remoteSmoothPoseRef.current.set(pid, {
            x: chefDoc.x,
            z: chefDoc.z,
            yaw: chefDoc.rotY,
            speedRatio: 0,
          });
        }

        // Acting Host processes each remote player's interaction intent AT MOST ONCE (Zero Duplication!)
        if (
          isActingHostRef.current &&
          worldStateRef.current.matchPhase === 'playing' &&
          interactDedupRef.current.shouldProcess(pid, chefDoc.interactSeq)
        ) {
          const targetFromIntent = chefDoc.interactTile
            ? tileLookup.get(tileKey(chefDoc.interactTile.col, chefDoc.interactTile.row)) ?? null
            : findTargetedCounterTile(chefDoc.x, chefDoc.z, chefDoc.rotY, map, tileLookup);
          executeAuthoritativeInteractRef.current(pid, targetFromIntent);
        }
      },
      activeMatchId,
    );

    return () => {
      unsubWorld();
      unsubChefs();
    };
  }, [liveSyncActive, roomCode, activeMatchId, remotePlayerIdsKey, map, tileLookup, primaryServeTile]);

  // Report shift outcome strictly ONCE per matchId when shift ends (Scoreboard + VIP Coin settlement + Sequential Kitchen Unlock)
  useEffect(() => {
    if (matchPhase !== 'ended') return;
    const matchId = activeMatchIdRef.current;
    if (!matchId || reportedOutcomeMatchIdRef.current === matchId) return;
    reportedOutcomeMatchIdRef.current = matchId;

    const finalScore = worldStateRef.current.score;
    const finalServed = worldStateRef.current.servedCount;
    const finalStars = computeKitchenStars(finalScore, playerCount);

    // Squad Co-op Unlock: every seated client records progression locally & syncs safely to profile
    const progResult = recordKitchenShiftProgression(map.id, finalStars);
    setNewlyUnlockedMap(progResult.newlyUnlocked);
    setAllMastered(progResult.allMastered);
    setNextUnlockedMap(getNextUnlockedKitchenMapAfter(map.id, progResult.progression));
    if (finalStars >= 1) {
      void syncKitchenProgressionToUserProfile(progResult.progression);
    }

    if (onReportKitchenOutcome) {
      const payout = onReportKitchenOutcome({
        matchId,
        starsEarned: finalStars,
        score: finalScore,
        dishesServed: finalServed,
        participantIds: seatedChefIds,
      });
      setShiftPayoutCoins(payout);
    }
  }, [matchPhase, map.id, onReportKitchenOutcome, playerCount, seatedChefIds]);

  const handlePlayAgain = useCallback(() => {
    if (onRematchKitchen) {
      void onRematchKitchen(selectedMapChoice);
      return;
    }
    setSoloMatchSeq((s) => s + 1);
  }, [onRematchKitchen, selectedMapChoice]);

  const handleNextKitchen = useCallback(() => {
    if (!nextUnlockedMap) return;
    onSelectMapChoice?.(nextUnlockedMap.id);
    if (onRematchKitchen) {
      void onRematchKitchen(nextUnlockedMap.id);
      return;
    }
    setSoloMatchSeq((s) => s + 1);
  }, [nextUnlockedMap, onRematchKitchen, onSelectMapChoice]);

  const triggerPrimaryInteract = useCallback(() => {
    if (recipesOpenRef.current) return;
    if (worldStateRef.current.matchPhase !== 'playing') return;

    const tile = targetTileRef.current;

    if (isActingHostRef.current) {
      executeAuthoritativeInteractRef.current(localPlayerIdRef.current, tile);
      return;
    }

    // Non-host online client: publish discrete interaction intent with monotonic interactSeq
    if (liveSyncActiveRef.current && roomCodeRef.current) {
      localInteractSeqRef.current += 1;
      const chef = chefPosRef.current;
      const workingNow: KitchenWorkContext = workPointerHeldRef.current
        ? getKitchenWorkContextForPlayer(worldStateRef.current, tile, localPlayerIdRef.current)
        : 'none';
      const docPayload: KitchenChefLiveDoc = {
        matchId: activeMatchIdRef.current,
        playerId: localPlayerIdRef.current,
        seat: localSeatRef.current,
        x: Number(chef.x.toFixed(3)),
        z: Number(chef.z.toFixed(3)),
        rotY: Number(chef.yaw.toFixed(3)),
        isMoving: false,
        isWorking: workingNow,
        facingCol: tile ? tile.col : -1,
        facingRow: tile ? tile.row : -1,
        interactSeq: localInteractSeqRef.current,
        interactTile: tile ? { col: tile.col, row: tile.row } : null,
        updatedAt: Date.now(),
      };
      // Advance throttle state so immediate write isn't duplicated
      moveThrottleRef.current.shouldPublish(
        {
          x: docPayload.x,
          z: docPayload.z,
          rotY: docPayload.rotY,
          isMoving: docPayload.isMoving,
          isWorking: docPayload.isWorking,
          interactSeq: docPayload.interactSeq,
        },
        docPayload.updatedAt,
      );
      playKitchenPickupPop(localMutedRef.current);
      void writeKitchenChefLive(roomCodeRef.current, docPayload).catch(() => {});
    }
  }, []);

  const triggerPrimaryRef = useRef(triggerPrimaryInteract);
  triggerPrimaryRef.current = triggerPrimaryInteract;

  // Expose live game state marker on document.body
  useEffect(() => {
    document.body.dataset.state = matchPhase;
    return () => {
      if (document.body.dataset.state === matchPhase) {
        delete document.body.dataset.state;
      }
    };
  }, [matchPhase]);

  // Keyboard listeners (WASD / Arrow keys + edge-triggered Space/E + hold F/Shift) with clean blur release
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      const code = e.code;
      if (
        code === 'KeyW' ||
        code === 'KeyA' ||
        code === 'KeyS' ||
        code === 'KeyD' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'KeyF' ||
        code === 'ShiftLeft' ||
        code === 'ShiftRight'
      ) {
        e.preventDefault();
        keysPressedRef.current.add(code);
        return;
      }
      if ((code === 'Space' || code === 'KeyE') && !e.repeat) {
        e.preventDefault();
        triggerPrimaryRef.current();
        return;
      }
      if (code === 'Escape' && recipesOpenRef.current) {
        setRecipesOpen(false);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current.delete(e.code);
    };

    const clearInputs = () => {
      keysPressedRef.current.clear();
      workPointerHeldRef.current = false;
      activeWorkPointerIdRef.current = null;
      setWorkBtnPressed(false);
      joystickVecRef.current = { x: 0, z: 0 };
      setJoyKnob({ x: 0, y: 0 });
      stopAllKitchenLoops();
    };

    const onVisibilityInputClear = () => {
      if (document.visibilityState === 'hidden') {
        clearInputs();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', onVisibilityInputClear);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearInputs);
      document.removeEventListener('visibilitychange', onVisibilityInputClear);
    };
  }, []);

  // Dedicated isolated Three.js WebGL renderer lifecycle (mounted once)
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2') || probe.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) ?? '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render|Mesa/i.test(gpu);
      } catch {
        return false;
      }
    })();

    enableShadowsRef.current = !isSoftwareGl;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch (err) {
      console.error('[KitchenGame] WebGLRenderer initialization failed:', err);
      setContextLost(true);
      return;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = map.theme === 'royal_wedding' ? 1.08 : 1.18;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    mountEl.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    const atmosphere = getKitchenSceneAtmosphere(map.id);
    scene.background = new THREE.Color(atmosphere.bgHex);
    scene.fog = new THREE.FogExp2(atmosphere.bgHex, atmosphere.fogDensity);

    let envTarget: THREE.WebGLRenderTarget | null = null;
    try {
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
      scene.environment = envTarget.texture;
      scene.environmentIntensity = map.theme === 'royal_wedding' ? 0.58 : 0.68;
      roomEnv.dispose();
      pmremGenerator.dispose();
    } catch (err) {
      console.error('[KitchenGame] PMREM environment init warning:', err);
    }

    const hemiLight = new THREE.HemisphereLight(
      atmosphere.hemiSky,
      atmosphere.hemiGround,
      atmosphere.hemiIntensity,
    );
    scene.add(hemiLight);

    // Bright sunlit diorama key light angled from upper-front-left for crisp grounded shadows
    const keyLight = new THREE.DirectionalLight(atmosphere.keyColor, atmosphere.keyIntensity);
    keyLight.position.set(-7.2, 17.5, 9.8);
    if (!isSoftwareGl) {
      const shadowRes = isMobileDevice() ? 1024 : 2048;
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(shadowRes, shadowRes);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 45;
      keyLight.shadow.camera.left = -13.5;
      keyLight.shadow.camera.right = 15.8;
      keyLight.shadow.camera.top = 11.5;
      keyLight.shadow.camera.bottom = -11.5;
      keyLight.shadow.bias = -0.00035;
      keyLight.shadow.normalBias = 0.022;
      keyLight.shadow.radius = 2.2;
    }
    scene.add(keyLight);

    // Three warm amber lantern light pools tucked under the North hanging brass lanterns
    const lanternPoolIntensity = 2.6 * atmosphere.hearthIntensity;
    for (const lx of [-5.2, 0, 5.2]) {
      const pool = new THREE.PointLight(atmosphere.hearthColor, lanternPoolIntensity, 14, 1.5);
      pool.position.set(lx, 3.15, -5.85);
      scene.add(pool);
    }

    // Dedicated warm terrace lantern fill so East Moroccan customers read crisply on all 3 maps
    const terraceFillLight = new THREE.PointLight(
      atmosphere.rimColor,
      2.35 * atmosphere.rimIntensity,
      14,
      1.45,
    );
    terraceFillLight.position.set((map.cols * map.tileSize) / 2 + 1.45, 3.25, 0.2);
    scene.add(terraceFillLight);

    // Soft warm courtyard rim bounce from the open South foreground
    const courtyardRimLight = new THREE.PointLight(
      atmosphere.rimColor,
      2.7 * atmosphere.rimIntensity,
      20,
      1.5,
    );
    courtyardRimLight.position.set(0.4, 4.4, 4.0);
    scene.add(courtyardRimLight);

    const camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.2, 95);

    const isLowPowerMobile = isMobileDevice();

    const updateCameraAndViewport = () => {
      const rawW = mountEl.clientWidth;
      const rawH = mountEl.clientHeight;
      const fallbackW = Math.max(320, window.innerWidth || 1280);
      const fallbackH = Math.max(240, window.innerHeight || 720);
      const width = rawW >= 2 ? rawW : fallbackW;
      const height = rawH >= 2 ? rawH : fallbackH;
      const isNarrow = width < 768;

      renderer.setPixelRatio(getOptimalCanvasDpr(isSoftwareGl));
      renderer.setSize(width, height, false);

      const rawAspect = width / height;
      const aspect = Number.isFinite(rawAspect) && rawAspect > 0.1 && rawAspect < 10 ? rawAspect : 16 / 9;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();

      // True 48° 3D Miniature Diorama Camera framing 100% of the 14×10 interior + East Customer Terrace + ~6% outer margin
      const tiltRad = THREE.MathUtils.degToRad(48);
      const vFovRad = THREE.MathUtils.degToRad(camera.fov);
      const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * aspect);

      const terraceW = 2.6 * map.tileSize;
      const kitchenSpanW = map.cols * map.tileSize + terraceW + 2.05;
      const kitchenSpanD = map.rows * map.tileSize + 2.35;
      const projectedV = kitchenSpanD * Math.sin(tiltRad) + 3.25 * Math.cos(tiltRad);
      const distForHeight = projectedV / (2 * Math.tan(vFovRad / 2));
      const distForWidth = kitchenSpanW / (2 * Math.tan(hFovRad / 2));
      const computedDist = Math.max(distForHeight, distForWidth) * (isNarrow ? 1.07 : 1.055);
      const dist = Number.isFinite(computedDist) && computedDist > 2 && computedDist < 120 ? computedDist : 26;

      const lookX = terraceW * 0.5;
      const lookZ = isNarrow ? 0.28 : 0.12;
      camera.position.set(lookX, dist * Math.sin(tiltRad), lookZ + dist * Math.cos(tiltRad));
      camera.lookAt(lookX, 0.36, lookZ);
      camera.updateMatrixWorld();
    };

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const maxFxParticles = isLowPowerMobile ? 36 : 72;
    const builtScene = buildRiadKitchenScene(map, maxAniso, !isSoftwareGl, maxFxParticles);
    scene.add(builtScene.root);
    builtScene.syncWorldItems(worldStateRef.current);
    builtScene.syncCustomers(
      worldStateRef.current.orders,
      worldStateRef.current.servedCount,
      worldStateRef.current.expiredCount,
      0,
      0.016,
    );
    builtSceneRef.current = builtScene;

    syncChefRigsWithScene();

    updateCameraAndViewport();
    const initialResizeRaf = requestAnimationFrame(() => {
      if (!disposed) {
        updateCameraAndViewport();
      }
    });
    if (!isSoftwareGl) {
      try {
        renderer.compile(scene, camera);
      } catch (err) {
        console.error('[KitchenGame] Shader pre-compile warning:', err);
      }
    }

    const resizeObserver = new ResizeObserver(() => {
      updateCameraAndViewport();
      if (!pausedByVisibility && !contextLostLocal) {
        renderer.render(scene, camera);
      }
    });
    resizeObserver.observe(mountEl);

    let disposed = false;
    let pausedByVisibility =
      typeof document !== 'undefined' && document.visibilityState === 'hidden';
    let contextLostLocal = false;
    let frameId = 0;
    let lastTimeMs = performance.now();

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      contextLostLocal = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      stopAllKitchenLoops();
      setContextLost(true);
    };
    const onContextRestored = () => {
      contextLostLocal = false;
      setContextLost(false);
      // Cleanly rebuild WebGL resources and re-sync world items & chef rigs after GPU restore
      setWebglRecoveryEpoch((e) => e + 1);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored, false);
    let elapsedSec = 0;
    let lastTargetKey = '';
    let lastWorkContext: KitchenWorkContext = 'none';
    let lastPosBroadcastMs = 0;
    let lastBadgeBroadcastMs = 0;
    let lastLabelBroadcastMs = 0;
    let lastHudSyncMs = 0;
    let lastBadgeHash = '';
    let lastLabelHash = '';
    let lastSpeechHash = '';
    let lastCustomerBubbleHash = '';
    let lastPhaseSynced: KitchenMatchPhase = worldStateRef.current.matchPhase;
    let lastCountdownStepSynced: number = 3;
    let lastFireCountSynced = 0;
    let lastSpraying = false;
    const projVec = new THREE.Vector3();
    const dirtyReturnKey = tileKey(map.dirtyReturnTile.col, map.dirtyReturnTile.row);

    const computeProjectedBadges = (world: KitchenEngineState): ProjectedStationBadge[] => {
      const badges: ProjectedStationBadge[] = [];
      for (const tile of map.tiles) {
        if (tile.kind === 'floor') continue;
        const key = tileKey(tile.col, tile.row);
        const surf = world.surfaces[key];
        if (!surf) continue;

        let badgeKind: ProjectedStationBadge['kind'] | null = null;
        let progress = 0;
        let hasMeat = false;
        let hasVeggies = false;
        let hasMint = false;
        let hasTeaSeeds = false;
        let hasSugar = false;
        let assemblySlots: Array<{ emoji: string; filled: boolean }> | undefined;
        let dirtyCount = 0;

        if (surf.fireIntensity > 0) {
          badgeKind = 'fire';
          progress = surf.fireIntensity;
        } else if (tile.kind === 'wash_sink' && surf.dirtyPlateCount > 0) {
          badgeKind = 'wash';
          progress = surf.washProgress;
          dirtyCount = surf.dirtyPlateCount;
        } else if (key === dirtyReturnKey && surf.dirtyPlateCount > 0) {
          badgeKind = 'dirty_stack';
          dirtyCount = surf.dirtyPlateCount;
        } else if (
          tile.kind === 'cutting_board' &&
          surf.item?.kind === 'ingredient' &&
          !surf.item.chopped &&
          (surf.item.chopProgress ?? 0) > 0
        ) {
          badgeKind = 'chop';
          progress = surf.item.chopProgress ?? 0;
        } else if (
          surf.item?.kind === 'couscoussier' &&
          !surf.item.burnt &&
          surf.item.cookStatus !== 'cooking' &&
          surf.item.cookStatus !== 'ready' &&
          surf.item.cookStatus !== 'burning' &&
          surf.item.contents &&
          surf.item.contents.length > 0
        ) {
          const c = surf.item.contents;
          badgeKind = 'couscous_slots';
          hasMeat = c.includes('meat');
          hasVeggies = c.includes('veggies');
        } else if (
          surf.item?.kind === 'berrad_teapot' &&
          !surf.item.burnt &&
          surf.item.cookStatus !== 'cooking' &&
          surf.item.cookStatus !== 'ready' &&
          surf.item.cookStatus !== 'burning' &&
          surf.item.contents &&
          surf.item.contents.length > 0 &&
          surf.item.contents.length < 3
        ) {
          const c = surf.item.contents;
          badgeKind = 'tea_slots';
          hasMint = c.includes('mint_tea');
          hasTeaSeeds = c.includes('tea_seeds');
          hasSugar = c.includes('sugar');
        } else if (
          surf.item?.kind === 'ingredient' &&
          !surf.item.burnt &&
          surf.item.cookStatus !== 'cooking' &&
          surf.item.cookStatus !== 'ready' &&
          surf.item.cookStatus !== 'burning' &&
          surf.item.contents &&
          surf.item.contents.length > 0 &&
          surf.item.contents.length < 3
        ) {
          const c = surf.item.contents;
          badgeKind = 'assembly_slots';
          const isPizzaPath = c.includes('cheese') || tile.kind === 'pizza_oven';
          if (isPizzaPath) {
            assemblySlots = [
              { emoji: '🫓', filled: c.includes('dough') },
              { emoji: '🥫', filled: c.includes('sauce') },
              { emoji: '🧀', filled: c.includes('cheese') },
            ];
          } else {
            const proteinEmoji = c.includes('chicken') ? '🍗' : '🥩';
            assemblySlots = [
              { emoji: '🫓', filled: c.includes('dough') },
              { emoji: proteinEmoji, filled: c.includes('meat') || c.includes('chicken') },
              { emoji: '🥫', filled: c.includes('sauce') },
            ];
          }
        } else if (surf.item && (surf.item.burnt || surf.item.cookedDishId)) {
          const item = surf.item;
          if (item.burnt || item.cookStatus === 'burnt') {
            badgeKind = 'burnt';
          } else if (item.cookStatus === 'burning') {
            badgeKind = 'burning';
            const grace = item.burnGraceSec ?? BURN_WARNING_WINDOW_SEC;
            const elapsed = item.burnElapsedSec ?? 0;
            const warnStart = Math.max(0, grace - BURN_WARNING_WINDOW_SEC);
            progress = Math.max(0, Math.min(1, (elapsed - warnStart) / BURN_WARNING_WINDOW_SEC));
          } else if (item.cookStatus === 'ready') {
            badgeKind = 'ready';
            progress = 1;
          } else if (item.cookStatus === 'cooking') {
            badgeKind = 'cook';
            const dur = item.cookDurationSec ?? 6;
            progress = Math.max(0, Math.min(1, (item.cookElapsedSec ?? 0) / dur));
          }
        }

        if (!badgeKind) continue;

        const { x, z } = tileToWorld(tile.col, tile.row, map.cols, map.rows, map.tileSize);
        const yLift =
          badgeKind === 'couscous_slots' ||
          badgeKind === 'tea_slots' ||
          badgeKind === 'assembly_slots' ||
          badgeKind === 'fire'
            ? KITCHEN_COUNTER_HEIGHT + 1.32
            : KITCHEN_COUNTER_HEIGHT + 1.12;
        projVec.set(x, yLift, z).project(camera);
        if (projVec.z > 1) continue;

        const leftPct = (projVec.x * 0.5 + 0.5) * 100;
        const topPct = (-projVec.y * 0.5 + 0.5) * 100;
        badges.push({
          key,
          leftPct: Math.round(leftPct * 10) / 10,
          topPct: Math.round(topPct * 10) / 10,
          kind: badgeKind,
          progress: Math.round(progress * 100) / 100,
          hasMeat,
          hasVeggies,
          hasMint,
          hasTeaSeeds,
          hasSugar,
          assemblySlots,
          dirtyCount,
        });
      }
      return badges;
    };

    const computeProjectedChefLabels = (): ProjectedChefLabel[] => {
      // Hide redundant "Joueur" overhead label completely in Solo mode for a clean unobstructed view
      if (seatedChefsRef.current.length <= 1) return [];
      const labels: ProjectedChefLabel[] = [];
      for (const info of seatedChefsRef.current) {
        const rig = chefRigsMapRef.current.get(info.id);
        if (!rig) continue;
        projVec.set(rig.root.position.x, 2.18, rig.root.position.z).project(camera);
        if (projVec.z > 1) continue;
        const leftPct = Math.round((projVec.x * 0.5 + 0.5) * 1000) / 10;
        const topPct = Math.round((-projVec.y * 0.5 + 0.5) * 1000) / 10;
        labels.push({
          id: info.id,
          name: info.name,
          ringHex: info.ringHex,
          pillBgCss: info.pillBgCss,
          isLocal: info.isLocal,
          leftPct,
          topPct,
        });
      }
      return labels;
    };

    const computeProjectedChefSpeechBubbles = (): ProjectedChefSpeechBubble[] => {
      const active = speechTrackerRef.current.getActiveBubbles(elapsedSecRef.current);
      if (active.length === 0) return [];
      const out: ProjectedChefSpeechBubble[] = [];
      for (const b of active) {
        const rig = chefRigsMapRef.current.get(b.chefId);
        if (!rig) continue;
        projVec.set(rig.root.position.x, 2.52, rig.root.position.z).project(camera);
        if (projVec.z > 1) continue;
        const leftPct = Math.max(8, Math.min(92, Math.round((projVec.x * 0.5 + 0.5) * 1000) / 10));
        const topPct = Math.max(8, Math.min(88, Math.round((-projVec.y * 0.5 + 0.5) * 1000) / 10));
        out.push({
          id: b.id,
          chefId: b.chefId,
          text: b.text,
          urgent: b.urgent,
          leftPct,
          topPct,
        });
      }
      return out;
    };

    const computeProjectedCustomerBubbles = (): ProjectedCustomerBubble[] => {
      const descs = builtScene.getCustomerBubbles();
      if (descs.length === 0) return [];
      const out: ProjectedCustomerBubble[] = [];
      for (const d of descs) {
        projVec.set(d.worldX, d.worldY, d.worldZ).project(camera);
        if (projVec.z > 1) continue;
        const leftPct = Math.round((projVec.x * 0.5 + 0.5) * 1000) / 10;
        const topPct = Math.round((-projVec.y * 0.5 + 0.5) * 1000) / 10;
        if (leftPct < 2 || leftPct > 98 || topPct < 4 || topPct > 96) continue;
        out.push({
          id: d.id,
          kind: d.kind,
          dishId: d.dishId,
          leftPct,
          topPct,
        });
      }
      return out;
    };

    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      if (!isSoftwareGl) {
        frameId = requestAnimationFrame(cb);
        return;
      }
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.clientWaitSync(sync, 0, 0) : gl.ALREADY_SIGNALED;
        if (state === gl.TIMEOUT_EXPIRED) {
          frameId = window.setTimeout(poll, 4);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 4);
    };

    const tick = () => {
      if (disposed || pausedByVisibility || contextLostLocal) return;

      const nowMs = performance.now();
      const epochNowMs = Date.now();
      const rawDt = (nowMs - lastTimeMs) / 1000;
      lastTimeMs = nowMs;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      elapsedSec += dt;
      elapsedSecRef.current = elapsedSec;

      const isSyncingOnline = liveSyncActiveRef.current && Boolean(roomCodeRef.current);
      const isHostSim = isActingHostRef.current;
      const localPid = localPlayerIdRef.current;
      const muted = localMutedRef.current;

      // 1. Interpolate all remote teammates smoothly at 60fps
      const remotePositionsForSep: Array<{ x: number; z: number }> = [];
      const posAlpha = 1 - Math.exp(-14 * dt);
      const yawAlpha = 1 - Math.exp(-16 * dt);

      for (const info of seatedChefsRef.current) {
        if (info.isLocal) continue;
        const remoteDoc = remoteChefsDocRef.current.get(info.id);
        let smooth = remoteSmoothPoseRef.current.get(info.id);
        if (!smooth) {
          const sp = getKitchenSpawnForSlot(map, info.seat, seatedChefsRef.current.length);
          const w = tileToWorld(sp.col, sp.row, map.cols, map.rows, map.tileSize);
          smooth = { x: w.x, z: w.z, yaw: sp.yaw, speedRatio: 0 };
          remoteSmoothPoseRef.current.set(info.id, smooth);
        }
        if (remoteDoc) {
          const prevX = smooth.x;
          const prevZ = smooth.z;
          smooth.x += (remoteDoc.x - smooth.x) * posAlpha;
          smooth.z += (remoteDoc.z - smooth.z) * posAlpha;
          smooth.yaw = shortestAngleLerp(smooth.yaw, remoteDoc.rotY, yawAlpha);
          const moveDist = Math.hypot(smooth.x - prevX, smooth.z - prevZ);
          smooth.speedRatio = remoteDoc.isMoving
            ? Math.min(1, Math.max(0.5, moveDist / Math.max(0.001, CHEF_MOVE_SPEED * dt)))
            : Math.min(1, moveDist / Math.max(0.001, CHEF_MOVE_SPEED * dt));
        } else {
          smooth.speedRatio = 0;
        }
        remotePositionsForSep.push({ x: smooth.x, z: smooth.z });
      }

      // 2. Read unified PC keyboard + Mobile virtual joystick input for local chef
      const isPlaying = worldStateRef.current.matchPhase === 'playing';
      let inputX = 0;
      let inputZ = 0;
      let workHeld = false;
      if (!recipesOpenRef.current && isPlaying) {
        const keys = keysPressedRef.current;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) inputX -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) inputX += 1;
        if (keys.has('KeyW') || keys.has('ArrowUp')) inputZ -= 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) inputZ += 1;

        workHeld =
          workPointerHeldRef.current ||
          keys.has('KeyF') ||
          keys.has('ShiftLeft') ||
          keys.has('ShiftRight');

        const jx = joystickVecRef.current.x;
        const jz = joystickVecRef.current.z;
        if (Math.hypot(jx, jz) > 0.06) {
          inputX = jx;
          inputZ = jz;
        }
      }

      const inputMag = Math.hypot(inputX, inputZ);
      let localSpeedRatio = 0;
      const chef = chefPosRef.current;

      if (inputMag > 0.05 && isPlaying) {
        const normX = inputMag > 1 ? inputX / inputMag : inputX;
        const normZ = inputMag > 1 ? inputZ / inputMag : inputZ;
        localSpeedRatio = Math.min(1, inputMag);

        const desiredX = chef.x + normX * CHEF_MOVE_SPEED * dt;
        const desiredZ = chef.z + normZ * CHEF_MOVE_SPEED * dt;
        const resolved = resolveKitchenMovement(
          chef.x,
          chef.z,
          desiredX,
          desiredZ,
          KITCHEN_CHEF_RADIUS,
          solidRects,
          map,
        );
        chef.x = resolved.x;
        chef.z = resolved.z;

        const targetYaw = Math.atan2(normX, normZ);
        chef.yaw = shortestAngleLerp(chef.yaw, targetYaw, Math.min(1, dt * 16));
      }

      // Anti-trap soft separation from teammates (never traps chefs in narrow kitchen aisles!)
      if (isPlaying && remotePositionsForSep.length > 0) {
        const sep = applySoftChefSeparation(
          chef.x,
          chef.z,
          remotePositionsForSep,
          solidRects,
          map,
        );
        chef.x = sep.x;
        chef.z = sep.z;
      }

      // Smart counter target detection for local chef
      const targeted = isPlaying
        ? findTargetedCounterTile(chef.x, chef.z, chef.yaw, map, tileLookup)
        : null;
      targetTileRef.current = targeted;
      builtScene.setTargetTile(targeted);

      const localPotentialWork = getKitchenWorkContextForPlayer(
        worldStateRef.current,
        targeted,
        localPid,
      );
      const localWorkingNow: KitchenWorkContext =
        isPlaying && workHeld ? localPotentialWork : 'none';

      // 3. Publish local chef's isolated liveSync doc ONLY when online 2-4P co-op (0 writes when idle / Solo!)
      if (isSyncingOnline) {
        const shouldSendChef = moveThrottleRef.current.shouldPublish(
          {
            x: chef.x,
            z: chef.z,
            rotY: chef.yaw,
            isMoving: localSpeedRatio > 0.05,
            isWorking: localWorkingNow,
            interactSeq: localInteractSeqRef.current,
          },
          epochNowMs,
        );
        if (shouldSendChef) {
          const chefDoc: KitchenChefLiveDoc = {
            matchId: activeMatchIdRef.current,
            playerId: localPid,
            seat: localSeatRef.current,
            x: Number(chef.x.toFixed(3)),
            z: Number(chef.z.toFixed(3)),
            rotY: Number(chef.yaw.toFixed(3)),
            isMoving: localSpeedRatio > 0.05,
            isWorking: localWorkingNow,
            facingCol: targeted ? targeted.col : -1,
            facingRow: targeted ? targeted.row : -1,
            interactSeq: localInteractSeqRef.current,
            interactTile: targeted ? { col: targeted.col, row: targeted.row } : null,
            updatedAt: epochNowMs,
          };
          void writeKitchenChefLive(roomCodeRef.current, chefDoc).catch(() => {});
        }
      }

      // 4. Authoritative simulation (Solo OR Acting Host) vs Smooth Extrapolation (Non-Host Client)
      const chefWorkModeById = new Map<string, 'none' | 'chop' | 'wash' | 'extinguish'>();
      let anyChefSpraying = false;

      if (isHostSim) {
        // Synchronize online ready countdown / shift clock with shared startedAt epoch
        if (isSyncingOnline && syncedStartedAtRef.current > 0) {
          const synced = computeSyncedKitchenTiming(syncedStartedAtRef.current, epochNowMs);
          if (worldStateRef.current.matchPhase === 'ready' && synced.phase === 'ready') {
            worldStateRef.current = {
              ...worldStateRef.current,
              readyCountdownSec: synced.readyCountdownSec,
            };
          } else if (worldStateRef.current.matchPhase === 'playing' && synced.phase === 'playing') {
            worldStateRef.current = {
              ...worldStateRef.current,
              shiftTimeLeftSec: synced.shiftTimeLeftSec,
            };
          }
        }

        const activeWorkers: KitchenChefWorkerInput[] = [
          {
            playerId: localPid,
            x: chef.x,
            z: chef.z,
            yaw: chef.yaw,
            workHeld,
            targetTile: targeted,
          },
        ];

        for (const info of seatedChefsRef.current) {
          if (info.isLocal) continue;
          const rDoc = remoteChefsDocRef.current.get(info.id);
          const rSmooth = remoteSmoothPoseRef.current.get(info.id);
          if (!rDoc || !rSmooth) continue;
          const rWorkHeld = rDoc.isWorking !== 'none';
          const rTarget =
            rDoc.facingCol >= 0 && rDoc.facingRow >= 0
              ? tileLookup.get(tileKey(rDoc.facingCol, rDoc.facingRow)) ?? null
              : findTargetedCounterTile(rSmooth.x, rSmooth.z, rSmooth.yaw, map, tileLookup);
          activeWorkers.push({
            playerId: info.id,
            x: rSmooth.x,
            z: rSmooth.z,
            yaw: rSmooth.yaw,
            workHeld: rWorkHeld,
            targetTile: rTarget,
          });
        }

        const sim = stepKitchenSimulation(
          worldStateRef.current,
          map,
          dt,
          workHeld,
          targeted,
          elapsedSec,
          chef,
          {
            maxOrders: getResponsiveMaxOrders(),
            activeWorkers,
          },
        );
        if (sim.state !== worldStateRef.current) {
          worldStateRef.current = sim.state;
          builtScene.syncWorldItems(sim.state);
        }

        const ev = sim.events;
        if (ev.countdownTick) {
          playRushTick(muted, false);
        }
        if (ev.shiftStarted) {
          playDishReady(muted);
          flashGoBannerRef.current();
          worldPublishRef.current.markDiscrete();
        }
        if (ev.final30sTriggered) {
          showAlertToastRef.current('final_30s', 1600);
          recordSharedEvent('final_30s', null);
        }
        if (ev.rushTick) {
          playRushTick(muted, ev.rushTickUrgent);
        }
        if (ev.orderArrived) {
          playOrderArrive(muted);
          recordSharedEvent('order_arrive', null);
        }
        if (ev.orderExpired) {
          playOrderExpired(muted);
          triggerChefSpeechRef.current(localPid, 'angry_customer');
          recordSharedEvent('order_expire', null);
        }
        if (ev.chopTick) {
          playChop(muted);
          for (const cKey of ev.activeChopTileKeys) {
            const [cStr, rStr] = cKey.split(',');
            const choppedItem = worldStateRef.current.surfaces[cKey]?.item;
            builtScene.emitChopFlecks(Number(cStr), Number(rStr), choppedItem?.ingredientId);
          }
        }
        if (ev.chopCompleted) {
          playDishReady(muted);
          worldPublishRef.current.markDiscrete();
        }
        if (ev.washTick) {
          playWashScrub(muted);
          for (const wKey of ev.activeWashTileKeys) {
            const [cStr, rStr] = wKey.split(',');
            builtScene.emitWashBubbles(Number(cStr), Number(rStr));
          }
        }
        if (ev.washCompleted) {
          playDishReady(muted);
          worldPublishRef.current.markDiscrete();
        }
        if (ev.sizzleTick) {
          playSizzleTick(muted);
        }
        if (ev.dishReady.length > 0) {
          playDishReady(muted);
          worldPublishRef.current.markDiscrete();
        }
        if (ev.burnWarning) {
          playBurnWarning(muted);
          triggerChefSpeechRef.current(localPid, 'burn_warning');
        }
        if (ev.dishBurnt.length > 0) {
          playBurntPoof(muted);
          worldPublishRef.current.markDiscrete();
        }
        if (ev.fireIgnited.length > 0 || ev.fireSpread.length > 0) {
          playFireAlarm(muted);
          triggerChefSpeechRef.current(localPid, 'fire_panic');
          recordSharedEvent('fire_ignite', null);
        }
        if (ev.fireCrackleTick) {
          playFireCrackleTick(muted);
        }

        // Emit directional CO₂ spray cone for EVERY chef actively spraying
        for (const extPid of ev.extinguishingPlayerIds) {
          anyChefSpraying = true;
          chefWorkModeById.set(extPid, 'extinguish');
          if (extPid === localPid) {
            builtScene.emitCo2Spray(chef.x, chef.z, chef.yaw);
          } else {
            const rSmooth = remoteSmoothPoseRef.current.get(extPid);
            if (rSmooth) {
              builtScene.emitCo2Spray(rSmooth.x, rSmooth.z, rSmooth.yaw);
            }
          }
        }

        if (ev.firesExtinguishedKeys.length > 0) {
          playFireOut(muted);
          for (const fKey of ev.firesExtinguishedKeys) {
            const [cStr, rStr] = fKey.split(',');
            builtScene.triggerFireOutSteam(Number(cStr), Number(rStr));
          }
          setFiresExtinguished(worldStateRef.current.firesExtinguished);
          recordSharedEvent('fire_out', null);
        }
        if (ev.shiftEnded) {
          lastSpraying = false;
          stopAllKitchenLoops();
          keysPressedRef.current.clear();
          workPointerHeldRef.current = false;
          activeWorkPointerIdRef.current = null;
          setWorkBtnPressed(false);
          joystickVecRef.current = { x: 0, z: 0 };
          setJoyKnob({ x: 0, y: 0 });
          recordSharedEvent('shift_end', null);
        }

        // Assign chop/wash arm animations per active chef
        for (const worker of activeWorkers) {
          if (chefWorkModeById.has(worker.playerId)) continue;
          if (!worker.workHeld || !worker.targetTile) continue;
          const tKey = tileKey(worker.targetTile.col, worker.targetTile.row);
          if (ev.activeChopTileKeys.includes(tKey)) {
            chefWorkModeById.set(worker.playerId, 'chop');
          } else if (ev.activeWashTileKeys.includes(tKey)) {
            chefWorkModeById.set(worker.playerId, 'wash');
          }
        }

        // Publish authoritative `kitchenWorld` in online 2-4P co-op (~60ms discrete / ~220ms continuous)
        if (isSyncingOnline) {
          const hasContinuous =
            worldStateRef.current.matchPhase === 'playing' ||
            worldStateRef.current.matchPhase === 'ready';
          if (worldPublishRef.current.shouldPublish(epochNowMs, hasContinuous)) {
            const syncDoc = serializeKitchenWorldToSyncDoc({
              matchId: activeMatchIdRef.current,
              mapId: map.id,
              startedAt: syncedStartedAtRef.current,
              actingHostId: actingHostIdRef.current,
              world: worldStateRef.current,
              lastEventSeq: sharedEventSeqRef.current,
              lastEventType: lastSharedEventTypeRef.current,
              lastEventPayload: lastSharedEventPayloadRef.current,
              nowMs: epochNowMs,
            });
            void writeKitchenWorldLive(roomCodeRef.current, syncDoc).catch(() => {});
          }
        }
      } else {
        // Non-Host Client: smooth 60fps clock & visual animations between 220ms snapshots
        const synced = computeSyncedKitchenTiming(syncedStartedAtRef.current, epochNowMs);
        if (synced.phase === 'ready') {
          const nextStep = Math.max(
            1,
            Math.min(3, Math.ceil((synced.readyCountdownSec / KITCHEN_READY_COUNTDOWN_SEC) * 3)),
          ) as 3 | 2 | 1;
          if (nextStep !== localClientLastCountdownRef.current) {
            localClientLastCountdownRef.current = nextStep;
            playRushTick(muted, false);
            setCountdownStep(nextStep);
          }
        } else if (synced.phase === 'playing' && !localClientGoFlashedRef.current) {
          localClientGoFlashedRef.current = true;
          playDishReady(muted);
          flashGoBannerRef.current();
        }
        if (worldStateRef.current.matchPhase === 'playing') {
          worldStateRef.current = {
            ...worldStateRef.current,
            shiftTimeLeftSec: synced.shiftTimeLeftSec,
          };
        }

        // Visual FX for local & remote active workers on client
        if (localWorkingNow !== 'none') {
          chefWorkModeById.set(localPid, localWorkingNow);
          if (localWorkingNow === 'extinguish') {
            anyChefSpraying = true;
            builtScene.emitCo2Spray(chef.x, chef.z, chef.yaw);
          }
        }
        for (const info of seatedChefsRef.current) {
          if (info.isLocal) continue;
          const rDoc = remoteChefsDocRef.current.get(info.id);
          const rSmooth = remoteSmoothPoseRef.current.get(info.id);
          if (!rDoc || !rSmooth || rDoc.isWorking === 'none') continue;
          chefWorkModeById.set(info.id, rDoc.isWorking);
          if (rDoc.isWorking === 'extinguish') {
            anyChefSpraying = true;
            builtScene.emitCo2Spray(rSmooth.x, rSmooth.z, rSmooth.yaw);
          }
        }
      }

      if (anyChefSpraying !== lastSpraying) {
        lastSpraying = anyChefSpraying;
        playExtinguisherSpray(muted, anyChefSpraying);
      }

      // 5. Update ALL 1-4 Chef 3D Rigs (position, yaw, held 3D item, animation)
      const worldNow = worldStateRef.current;
      for (const info of seatedChefsRef.current) {
        const rig = chefRigsMapRef.current.get(info.id);
        if (!rig) continue;
        const held = worldNow.chefsHeldItems[info.id] ?? null;
        rig.setHeldItem(held);
        const workMode = chefWorkModeById.get(info.id) ?? 'none';

        if (info.isLocal) {
          rig.root.position.set(chef.x, 0, chef.z);
          rig.root.rotation.y = chef.yaw;
          rig.updateAnimation(dt, localSpeedRatio, held !== null, elapsedSec, workMode);
        } else {
          const smooth = remoteSmoothPoseRef.current.get(info.id);
          if (smooth) {
            rig.root.position.set(smooth.x, 0, smooth.z);
            rig.root.rotation.y = smooth.yaw;
            rig.updateAnimation(dt, smooth.speedRatio, held !== null, elapsedSec, workMode);
          }
        }
      }

      // 6. Sync discrete HUD states cleanly
      if (worldNow.matchPhase !== lastPhaseSynced) {
        lastPhaseSynced = worldNow.matchPhase;
        setMatchPhase(worldNow.matchPhase);
        setScore(worldNow.score);
        setServedCount(worldNow.servedCount);
        setExpiredCount(worldNow.expiredCount);
        setFiresExtinguished(worldNow.firesExtinguished);
        setComboStreak(worldNow.comboStreak);
        setOrders(worldNow.orders);
        setShiftTimeLeftSec(worldNow.shiftTimeLeftSec);
      }
      if (worldNow.matchPhase === 'ready' && isHostSim) {
        const nextStep = Math.max(
          1,
          Math.min(3, Math.ceil((worldNow.readyCountdownSec / KITCHEN_READY_COUNTDOWN_SEC) * 3)),
        ) as 3 | 2 | 1;
        if (nextStep !== lastCountdownStepSynced) {
          lastCountdownStepSynced = nextStep;
          setCountdownStep(nextStep);
        }
      }

      const burningKeysNow = getBurningTileKeys(worldNow);
      const fireCountNow = burningKeysNow.length;
      if (fireCountNow !== lastFireCountSynced) {
        lastFireCountSynced = fireCountNow;
        setActiveFireCount(fireCountNow);
      }

      // If any chef runs near active flames, trigger urgent 🔥 Fire Panic scream (strictly cooldown-gated!)
      if (fireCountNow > 0 && worldNow.matchPhase === 'playing') {
        for (const fKey of burningKeysNow) {
          const [fc, fr] = fKey.split(',');
          const fw = tileToWorld(Number(fc), Number(fr), map.cols, map.rows, map.tileSize);
          if (Math.hypot(chef.x - fw.x, chef.z - fw.z) < 2.2) {
            triggerChefSpeechRef.current(localPid, 'fire_panic');
            break;
          }
        }
      }

      const nextTargetKey = targeted ? `${targeted.col},${targeted.row}` : '';
      if (nextTargetKey !== lastTargetKey) {
        lastTargetKey = nextTargetKey;
        setTargetTile(targeted);
      }
      if (localPotentialWork !== lastWorkContext) {
        lastWorkContext = localPotentialWork;
        setWorkContext(localPotentialWork);
      }

      // Throttled Order Ticket patience bar, Rush Clock & Score sync (~6Hz)
      if (worldNow.matchPhase === 'playing' && nowMs - lastHudSyncMs >= 160) {
        lastHudSyncMs = nowMs;
        setShiftTimeLeftSec(worldNow.shiftTimeLeftSec);
        setOrders(worldNow.orders);
        setScore(worldNow.score);
        setComboStreak(worldNow.comboStreak);
        setExpiredCount(worldNow.expiredCount);
      }

      // 5b. Deterministically step animated 3D Moroccan Customers on East Terrace from synced orders
      builtScene.syncCustomers(
        worldNow.orders,
        worldNow.servedCount,
        worldNow.expiredCount,
        elapsedSec,
        dt,
      );

      // Throttled floating station badge + customer mini-bubble projection (~12Hz when changed)
      if (nowMs - lastBadgeBroadcastMs >= 80) {
        lastBadgeBroadcastMs = nowMs;
        const projected = computeProjectedBadges(worldNow);
        const hash = projected
          .map(
            (b) =>
              `${b.key}:${b.kind}:${b.progress ?? 0}:${b.hasMeat ? 1 : 0}${b.hasVeggies ? 1 : 0}${b.hasMint ? 1 : 0}${b.hasTeaSeeds ? 1 : 0}${b.hasSugar ? 1 : 0}:${b.assemblySlots?.map((s) => `${s.emoji}${s.filled ? 1 : 0}`).join('') ?? ''}:${b.dirtyCount ?? 0}:${b.leftPct},${b.topPct}`,
          )
          .join(';');
        if (hash !== lastBadgeHash) {
          lastBadgeHash = hash;
          setStationBadges(projected);
        }

        const cBubbles = computeProjectedCustomerBubbles();
        const cHash = cBubbles
          .map((c) => `${c.id}:${c.kind}:${c.dishId}:${c.leftPct},${c.topPct}`)
          .join(';');
        if (cHash !== lastCustomerBubbleHash) {
          lastCustomerBubbleHash = cHash;
          setCustomerBubbles(cBubbles);
        }
        if (cBubbles.some((c) => c.kind === 'furious')) {
          triggerChefSpeechRef.current(localPid, 'angry_customer');
        }
      }

      // Throttled floating overhead Chef Name Pills + Chef Speech Bubbles (~15Hz when changed)
      if (nowMs - lastLabelBroadcastMs >= 65) {
        lastLabelBroadcastMs = nowMs;
        const labels = computeProjectedChefLabels();
        const lHash = labels
          .map((l) => `${l.id}:${l.name}:${l.leftPct},${l.topPct}`)
          .join('|');
        if (lHash !== lastLabelHash) {
          lastLabelHash = lHash;
          setChefLabels(labels);
        }

        const speeches = computeProjectedChefSpeechBubbles();
        const sHash = speeches
          .map((s) => `${s.id}:${s.leftPct},${s.topPct}`)
          .join('|');
        if (sHash !== lastSpeechHash) {
          lastSpeechHash = sHash;
          setChefSpeechBubbles(speeches);
        }
      }

      if (localSpeedRatio > 0.05 && nowMs - lastPosBroadcastMs > 250) {
        lastPosBroadcastMs = nowMs;
        setChefDebugPos({ x: Number(chef.x.toFixed(2)), z: Number(chef.z.toFixed(2)) });
      }

      try {
        builtScene.updateAmbience(elapsedSec, dt);
        renderer.render(scene, camera);
      } catch (err) {
        console.error('[KitchenGame] Frame render error:', err);
      }
      afterDraw(tick);
    };

    const onRenderVisibilityChange = () => {
      if (disposed) return;
      if (document.visibilityState === 'hidden') {
        pausedByVisibility = true;
        cancelAnimationFrame(frameId);
        window.clearTimeout(frameId);
        stopAllKitchenLoops();
      } else {
        const wasPaused = pausedByVisibility;
        pausedByVisibility = false;
        lastTimeMs = performance.now();
        if (wasPaused && !contextLostLocal) {
          tick();
        }
      }
    };
    document.addEventListener('visibilitychange', onRenderVisibilityChange);

    if (!pausedByVisibility) {
      tick();
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(initialResizeRaf);
      stopAllKitchenLoops();
      document.removeEventListener('visibilitychange', onRenderVisibilityChange);
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      builtScene.dispose();
      chefRigsMapRef.current.forEach((rig) => rig.dispose());
      chefRigsMapRef.current.clear();
      envTarget?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mountEl) {
        mountEl.removeChild(renderer.domElement);
      }
      builtSceneRef.current = null;
      sceneRef.current = null;
    };
  }, [map, solidRects, tileLookup, syncChefRigsWithScene, recordSharedEvent, webglRecoveryEpoch]);

  // Virtual Analog Joystick pointer handlers (touch-action: none, always LTR, CSS 90° rotation-aware)
  const updateJoystickFromClient = useCallback(
    (clientX: number, clientY: number) => {
      const baseEl = joystickBaseRef.current;
      if (!baseEl) return;
      const rect = baseEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = (baseEl.clientWidth || rect.width) * 0.36;
      const remapped = remapJoystickDelta(clientX - cx, clientY - cy, isCssRotated90);
      const dx = remapped.dx;
      const dy = remapped.dy;
      const dist = Math.hypot(dx, dy);
      const clampedDist = Math.min(dist, maxR);
      const angle = Math.atan2(dy, dx);
      const kx = dist > 1 ? Math.cos(angle) * clampedDist : 0;
      const ky = dist > 1 ? Math.sin(angle) * clampedDist : 0;

      setJoyKnob({ x: kx, y: ky });
      const norm = maxR > 0 ? clampedDist / maxR : 0;
      if (norm < 0.14) {
        joystickVecRef.current = { x: 0, z: 0 };
      } else {
        joystickVecRef.current = {
          x: Math.cos(angle) * norm,
          z: Math.sin(angle) * norm,
        };
      }
    },
    [isCssRotated90],
  );

  const handleJoystickPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    activeJoystickPointerRef.current = e.pointerId;
    setJoyActive(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    updateJoystickFromClient(e.clientX, e.clientY);
  };

  const handleJoystickPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeJoystickPointerRef.current !== e.pointerId) return;
    e.preventDefault();
    updateJoystickFromClient(e.clientX, e.clientY);
  };

  const handleJoystickPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeJoystickPointerRef.current !== e.pointerId) return;
    activeJoystickPointerRef.current = null;
    setJoyActive(false);
    joystickVecRef.current = { x: 0, z: 0 };
    setJoyKnob({ x: 0, y: 0 });
  };

  // Hold-to-Chop / Hold-to-Wash / Hold-to-Extinguish secondary button handlers
  const handleWorkPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    activeWorkPointerIdRef.current = e.pointerId;
    workPointerHeldRef.current = true;
    setWorkBtnPressed(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture unavailable
    }
  };

  const handleWorkPointerEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (activeWorkPointerIdRef.current !== null && activeWorkPointerIdRef.current !== e.pointerId) {
      return;
    }
    activeWorkPointerIdRef.current = null;
    workPointerHeldRef.current = false;
    setWorkBtnPressed(false);
    e.currentTarget.blur();
  };

  const heldInfo = describeHeldItem(heldItem, lang, t);
  const targetLabel = describeStationKind(targetTile, map, lang, t);

  const workBtnEmoji =
    workContext === 'extinguish'
      ? '🧯'
      : workContext === 'chop'
        ? '🔪'
        : workContext === 'wash'
          ? '🫧'
          : '🔪';
  const workBtnText =
    workContext === 'extinguish'
      ? t.kitchenExtinguishLabel
      : workContext === 'chop'
        ? t.kitchenChopLabel
        : workContext === 'wash'
          ? t.kitchenWashLabel
          : t.kitchenWorkBtn;

  const starThresholds = getKitchenStarThresholds(playerCount);
  const starsEarned = computeKitchenStars(score, playerCount);
  const starProgressPct = Math.min(100, Math.round((score / starThresholds[2]) * 100));
  const star1TickPct = Math.round((starThresholds[0] / starThresholds[2]) * 100);
  const star2TickPct = Math.round((starThresholds[1] / starThresholds[2]) * 100);
  const clockUrgent = shiftTimeLeftSec <= 30;
  const clockWarn = shiftTimeLeftSec <= 60 && shiftTimeLeftSec > 30;

  const endSquadChefs: KitchenEndSquadChef[] = useMemo(
    () =>
      seatedChefs.map((c) => ({
        id: c.id,
        seat: c.seat,
        name: c.name,
        ringHex: c.ringHex,
        isLocal: c.isLocal,
      })),
    [seatedChefs],
  );

  return (
    <div
      data-testid="kitchen-game-root"
      data-map-id={map.id}
      data-match-phase={matchPhase}
      data-player-count={playerCount}
      data-live-sync={liveSyncActive ? 'on' : 'off'}
      data-acting-host={actingHostId}
      data-held-item={heldInfo?.key ?? 'none'}
      data-target-tile={targetTile ? `${targetTile.col},${targetTile.row}:${targetTile.kind}` : 'none'}
      data-work-context={workContext}
      data-served-count={servedCount}
      data-total-points={score}
      data-combo={comboStreak}
      data-orders-count={orders.length}
      data-fires-count={activeFireCount}
      data-time-left={Math.ceil(shiftTimeLeftSec)}
      data-chef-pos={`${chefDebugPos.x},${chefDebugPos.z}`}
      data-local-chef-gender={effectiveLocalChefGender}
      className={`relative flex flex-col w-full h-full overflow-hidden select-none ${
        map.theme === 'jemaa_night' ? 'bg-[#16101E]' : 'bg-[#1A120E]'
      }`}
    >
      {/* DEDICATED NON-OVERLAPPING TOP BAR: Docked STRICTLY ABOVE the 3D Canvas (zero tickets over stoves!) */}
      <header
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
        className={`shrink-0 z-20 h-[48px] sm:h-[54px] w-full border-b border-[#D4A23C]/40 px-2 sm:px-3 pr-12 sm:pr-14 flex items-center justify-between gap-1.5 sm:gap-2 ${
          map.theme === 'jemaa_night' ? 'bg-[#171124]' : 'bg-[#1E130D]'
        }`}
      >
        {/* Top-Start: Compact Back Button + Map Pill */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="kitchen-back-to-lobby-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              stopAllKitchenLoops();
              onReturnToRoomMenu();
            }}
            aria-label={t.backToRoomMenu}
            className="h-8 sm:h-9 px-2 sm:px-2.5 rounded-xl bg-[#2B1A10] hover:bg-[#3A2316] border border-[#D4A23C]/50 text-[#FAF3E6] text-xs font-extrabold inline-flex items-center gap-1 shadow-[0_3px_10px_rgba(0,0,0,0.4)] cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#FCE588] rtl:rotate-180" />
            <span className="hidden xl:inline">{t.backToRoomMenu}</span>
          </button>

          <div
            data-testid="kitchen-active-map-pill"
            className="hidden md:flex items-center gap-1.5 h-8 sm:h-9 px-2 rounded-xl bg-[#2B1A10] border border-[#D4A23C]/40 shrink-0"
          >
            <span className="text-sm leading-none shrink-0" aria-hidden="true">
              {map.icon}
            </span>
            <p className="text-[11px] font-black text-[#FCE588] leading-tight truncate max-w-[116px]">
              {map.name[lang]}
            </p>
          </div>
        </div>

        {/* Center: Compact Single-Row Horizontal Order Ticket Strip (Strictly Inside Top Bar!) */}
        <div
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
          data-testid="kitchen-order-strip"
          className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {orders.map((order) => {
            const recipe = KITCHEN_RECIPES[order.dishId];
            const appliance = KITCHEN_APPLIANCE_LABELS[recipe.appliance];
            const ratio = Math.max(0, Math.min(1, order.patienceSec / order.maxPatienceSec));
            const isCritical = ratio < 0.25;
            const isAmber = ratio >= 0.25 && ratio <= 0.5;
            const barColor = isCritical
              ? 'bg-[#EF4444]'
              : isAmber
                ? 'bg-[#F59E0B]'
                : 'bg-[#10B981]';

            return (
              <div
                key={order.id}
                data-testid="kitchen-order-ticket"
                data-dish-id={order.dishId}
                className={`h-[38px] sm:h-[44px] min-w-[98px] max-w-[130px] shrink-0 rounded-lg bg-[#2B1A10] border px-1.5 py-0.5 flex flex-col justify-between shadow-[0_3px_10px_rgba(0,0,0,0.4)] ${
                  isCritical
                    ? 'border-[#EF4444] ring-1 ring-[#EF4444]/85 animate-pulse'
                    : 'border-[#D4A23C]/55'
                }`}
              >
                {/* Row 1: Dish Emoji + Concise Localized Name */}
                <div className="flex items-center gap-1 min-w-0 leading-none">
                  <span className="text-xs sm:text-sm leading-none shrink-0" aria-hidden="true">
                    {recipe.emoji}
                  </span>
                  <span className="text-[10px] sm:text-[11px] font-black text-[#FFFDF9] leading-tight truncate">
                    {getDishLabel(order.dishId, lang)}
                  </span>
                </div>

                {/* Row 2: Mini Ingredient Formula + Crisp 3.5px Patience Bar */}
                <div className="flex flex-col gap-0.5">
                  <div
                    dir="ltr"
                    className="flex items-center justify-center gap-0.5 text-[9px] sm:text-[10px] leading-none whitespace-nowrap overflow-hidden"
                  >
                    {recipe.ingredients.map((ingId, idx) => {
                      const ing = KITCHEN_INGREDIENTS[ingId];
                      const showTacosAlt = recipe.id === 'moroccan_tacos' && ingId === 'meat';
                      return (
                        <span key={ingId} className="inline-flex items-center">
                          {idx > 0 && (
                            <span className="text-[#D4A23C]/85 font-black mx-0.5 text-[8px]">+</span>
                          )}
                          <span>{ing.emoji}</span>
                          {showTacosAlt && <span className="text-[8px]">/🍗</span>}
                          {ing.needsChop && <span className="text-[8px]">🔪</span>}
                        </span>
                      );
                    })}
                    <span className="text-[#D4A23C]/90 font-black mx-0.5 text-[8px]">→</span>
                    <span>{appliance.emoji}</span>
                  </div>

                  <div className="h-[3.5px] w-full rounded-full bg-[#160D08] overflow-hidden">
                    <div
                      className={`h-full transition-[width] duration-150 ${barColor}`}
                      style={{ width: `${Math.round(ratio * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Top-End: Compact Rush Clock + Score/Stars + Icon-Only Recipes + Mute */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <div
            data-testid="kitchen-rush-clock"
            className={`h-8 sm:h-9 px-2 sm:px-2.5 rounded-xl border inline-flex items-center gap-1 font-black text-[11px] sm:text-xs tabular-nums whitespace-nowrap ${
              clockUrgent
                ? 'bg-[#7F1D1D] border-[#FCA5A5] text-[#FEF2F2] animate-pulse'
                : clockWarn
                  ? 'bg-[#78350F] border-[#FBBF24] text-[#FEF3C7]'
                  : 'bg-[#2B1A10] border-[#D4A23C]/55 text-[#FCE588]'
            }`}
          >
            <span aria-hidden="true">⏱️</span>
            <span>{formatShiftClock(shiftTimeLeftSec)}</span>
          </div>

          <div
            data-testid="kitchen-score-gauge"
            className="h-8 sm:h-9 px-2 sm:px-2.5 rounded-xl bg-[#2B1A10] border border-[#D4A23C]/55 flex flex-col justify-center min-w-[82px] sm:min-w-[104px]"
          >
            <div className="flex items-center justify-between gap-1 leading-none">
              <span className="text-[11px] sm:text-xs font-black text-[#FCE588] tabular-nums whitespace-nowrap">
                {score}{' '}
                <span className="text-[9px] font-bold text-[#E2CCB0]/85">
                  {t.kitchenPointsShort}
                </span>
              </span>
              {comboStreak >= 2 ? (
                <span
                  data-testid="kitchen-combo-badge"
                  className="px-1 py-0.5 rounded bg-[#C2410C] text-[#FEF08A] text-[9px] font-black leading-none whitespace-nowrap"
                >
                  🔥×{comboStreak}
                </span>
              ) : (
                <div className="flex items-center gap-0.5 text-[9px] leading-none" aria-hidden="true">
                  {[1, 2, 3].map((st) => (
                    <span
                      key={st}
                      className={starsEarned >= st ? 'text-[#FBBF24]' : 'text-[#5C4030]'}
                    >
                      ★
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className="relative mt-1 h-1 w-full rounded-full bg-[#160D08] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#D4A23C] via-[#FBBF24] to-[#10B981] transition-[width] duration-200"
                style={{ width: `${starProgressPct}%` }}
              />
              <span
                className="absolute top-0 bottom-0 w-px bg-[#24160E]"
                style={{ left: `${star1TickPct}%` }}
              />
              <span
                className="absolute top-0 bottom-0 w-px bg-[#24160E]"
                style={{ left: `${star2TickPct}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            data-testid="kitchen-recipes-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              setRecipesOpen(true);
            }}
            aria-label={t.kitchenRecipesBtnLabel}
            title={t.kitchenRecipesBtnLabel}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#0F766E] hover:bg-[#115E59] border border-[#D4A23C]/60 text-[#FCE588] flex items-center justify-center shadow-[0_3px_10px_rgba(0,0,0,0.4)] cursor-pointer shrink-0"
          >
            <BookOpen className="w-4 h-4" />
          </button>

          <button
            type="button"
            data-testid="kitchen-mute-btn"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              setLocalMuted((m) => !m);
            }}
            aria-label={localMuted ? t.reactionSfxUnmuteAria : t.reactionSfxMuteAria}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#2B1A10] hover:bg-[#3A2316] border border-[#D4A23C]/45 text-[#FCE588] flex items-center justify-center shadow-[0_3px_10px_rgba(0,0,0,0.35)] cursor-pointer shrink-0"
          >
            {localMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* DEDICATED UNOBSTRUCTED 3D DIORAMA VIEWPORT (Fills 100% of remaining screen below Top Bar) */}
      <div className="relative flex-1 min-h-0 w-full overflow-hidden">
        {/* Isolated WebGL Canvas Container (strictly dir="ltr" so Arabic RTL never mirrors 3D controls) */}
        <div
          ref={canvasMountRef}
          dir="ltr"
          data-testid="kitchen-canvas-mount"
          className="absolute inset-0 w-full h-full"
          style={{ touchAction: 'none' }}
        />

        {/* Projected Ultra-Compact Overhead Chef Name Pills (Hidden in Solo mode!) */}
        <div
          dir="ltr"
          data-testid="kitchen-chef-labels"
          className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
        >
          {chefLabels.map((lbl) => (
            <div
              key={lbl.id}
              data-testid={`kitchen-chef-label-${lbl.id}`}
              data-local-chef={lbl.isLocal ? 'true' : 'false'}
              style={{
                left: `${lbl.leftPct}%`,
                top: `${lbl.topPct}%`,
                transform: 'translate(-50%, -100%)',
              }}
              className="absolute flex flex-col items-center"
            >
              <span
                className="px-1.5 py-0.5 rounded-full border text-[10px] font-black text-[#FFFDF9] shadow-[0_3px_10px_rgba(0,0,0,0.55)] whitespace-nowrap leading-none"
                style={{
                  backgroundColor: lbl.pillBgCss,
                  borderColor: lbl.isLocal ? '#FCE588' : lbl.ringHex,
                }}
              >
                {lbl.name}
              </span>
              {lbl.isLocal && (
                <span
                  className="text-[9px] leading-none text-[#FCE588] drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)] -mt-0.5"
                  aria-hidden="true"
                >
                  ▼
                </span>
              )}
            </div>
          ))}
        </div>

        {/* Projected Expressive Chef Speech & Fire-Panic Scream Bubbles (ZERO Firestore Writes!) */}
        <div
          dir="ltr"
          data-testid="kitchen-chef-speech-bubbles"
          className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
        >
          {chefSpeechBubbles.map((sb) => (
            <div
              key={sb.id}
              data-testid={`kitchen-chef-speech-${sb.chefId}`}
              data-speech-urgent={sb.urgent ? 'true' : 'false'}
              style={{
                left: `${sb.leftPct}%`,
                top: `${sb.topPct}%`,
                transform: 'translate(-50%, -100%)',
              }}
              className="absolute flex flex-col items-center"
            >
              <div
                dir={lang === 'ar' ? 'rtl' : 'ltr'}
                className={`px-2.5 py-1 rounded-2xl border-2 text-[11px] sm:text-xs font-black whitespace-nowrap shadow-[0_6px_18px_rgba(0,0,0,0.55)] ${
                  sb.urgent
                    ? 'bg-[#B91C1C]/95 border-[#FDE047] text-[#FFFDF9] animate-bounce'
                    : 'bg-[#FFFDF7]/95 border-[#D4A23C] text-[#24160E]'
                }`}
              >
                {sb.text}
              </div>
              <span
                className={`w-2 h-2 rotate-45 -mt-1 border-r-2 border-b-2 ${
                  sb.urgent
                    ? 'bg-[#B91C1C] border-[#FDE047]'
                    : 'bg-[#FFFDF7] border-[#D4A23C]'
                }`}
                aria-hidden="true"
              />
            </div>
          ))}
        </div>

        {/* Projected Compact Animated Customer Emotion / Order Mini-Bubbles */}
        <div
          dir="ltr"
          data-testid="kitchen-customer-bubbles"
          className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
        >
          {customerBubbles.map((cb) => {
            const recipe = KITCHEN_RECIPES[cb.dishId];
            return (
              <div
                key={cb.id}
                data-customer-bubble-kind={cb.kind}
                style={{
                  left: `${cb.leftPct}%`,
                  top: `${cb.topPct}%`,
                  transform: 'translate(-50%, -100%)',
                }}
                className="absolute flex flex-col items-center"
              >
                {cb.kind === 'order' && (
                  <div className="px-1.5 py-0.5 rounded-full bg-[#FFFDF7] border-2 border-[#D4A23C] shadow-[0_4px_12px_rgba(0,0,0,0.5)] text-[12px] leading-none">
                    {recipe.emoji}
                  </div>
                )}
                {cb.kind === 'impatient' && (
                  <div className="px-1.5 py-0.5 rounded-full bg-[#78350F] border-2 border-[#FBBF24] text-[#FEF3C7] shadow-[0_4px_12px_rgba(0,0,0,0.5)] text-[11px] font-black leading-none flex items-center gap-0.5">
                    <span>{recipe.emoji}</span>
                    <span>⏳</span>
                  </div>
                )}
                {cb.kind === 'furious' && (
                  <div className="px-1.5 py-0.5 rounded-full bg-[#991B1B] border-2 border-[#FCA5A5] text-[#FFFDF9] shadow-[0_0_14px_rgba(239,68,68,0.8)] text-[12px] font-black leading-none animate-bounce">
                    💢
                  </div>
                )}
                {cb.kind === 'happy' && (
                  <div className="px-1.5 py-0.5 rounded-full bg-[#065F46] border-2 border-[#FCE588] text-[#FCE588] shadow-[0_0_12px_rgba(252,229,136,0.7)] text-[12px] font-black leading-none animate-bounce">
                    💛
                  </div>
                )}
                {cb.kind === 'angry_leave' && (
                  <div className="px-1.5 py-0.5 rounded-full bg-[#7F1D1D] border-2 border-[#EF4444] text-[#FEF2F2] shadow-[0_4px_12px_rgba(0,0,0,0.55)] text-[12px] font-black leading-none">
                    😤
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Projected World-to-Screen Floating Station Badges (Minimalist Circular Pie Timers) */}
        <div
          dir="ltr"
          data-testid="kitchen-station-badges"
          className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
        >
          {stationBadges.map((badge) => {
            const pct = Math.max(0, Math.min(1, badge.progress ?? 0));
            const wedgeRadius = 11.5;
            const circumference = 2 * Math.PI * wedgeRadius;
            const renderPieTimer = (
              wedgeColor: string,
              ringColor: string,
              icon: string | null,
              pulse = false,
            ) => (
              <div
                className={`relative w-9 h-9 rounded-full bg-[#2A190F]/95 border-2 shadow-[0_4px_12px_rgba(0,0,0,0.62)] flex items-center justify-center ${
                  pulse ? 'animate-pulse' : ''
                }`}
                style={{ borderColor: ringColor }}
              >
                <svg viewBox="0 0 32 32" className="w-7 h-7 -rotate-90" aria-hidden="true">
                  <circle cx="16" cy="16" r={wedgeRadius} fill="#342014" />
                  <circle
                    cx="16"
                    cy="16"
                    r={wedgeRadius / 2}
                    fill="none"
                    stroke={wedgeColor}
                    strokeWidth={wedgeRadius}
                    strokeDasharray={`${pct * (circumference / 2)} ${circumference / 2}`}
                  />
                </svg>
                {icon && (
                  <span
                    className="absolute inset-0 flex items-center justify-center text-[11px] leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]"
                    aria-hidden="true"
                  >
                    {icon}
                  </span>
                )}
              </div>
            );

            return (
              <div
                key={badge.key}
                data-badge-kind={badge.kind}
                style={{
                  left: `${badge.leftPct}%`,
                  top: `${badge.topPct}%`,
                  transform: 'translate(-50%, -100%)',
                }}
                className="absolute flex flex-col items-center gap-0.5"
              >
                {badge.kind === 'fire' && renderPieTimer('#FB923C', '#FBBF24', '🔥', true)}

                {badge.kind === 'chop' && renderPieTimer('#F6D88C', '#FAF0D4', null)}

                {badge.kind === 'cook' && renderPieTimer('#F5CF74', '#FAF0D4', null)}

                {badge.kind === 'ready' && (
                  <div className="w-8 h-8 rounded-full bg-[#059669] border-2 border-[#FAF0D4] text-[#FFFDF9] text-[14px] font-black shadow-[0_0_14px_rgba(16,185,129,0.85)] flex items-center justify-center animate-bounce">
                    ✓
                  </div>
                )}

                {badge.kind === 'burning' && renderPieTimer('#EF4444', '#FCA5A5', '⚠️', true)}

                {badge.kind === 'burnt' && (
                  <div className="px-2 py-0.5 rounded-full bg-[#23140B]/95 border border-[#EF4444]/85 text-[#FCA5A5] text-[11px] font-black shadow-md flex items-center gap-1">
                    <span aria-hidden="true">🗑️</span>
                    <span>{t.kitchenItemBurntLabel}</span>
                  </div>
                )}

                {badge.kind === 'couscous_slots' && (
                  <div className="px-1.5 py-0.5 rounded-full bg-[#23140B]/95 border border-[#F5E2B8]/75 shadow-md flex items-center gap-1 text-[11px] font-black">
                    <span
                      className={`px-1 rounded-full ${
                        badge.hasMeat
                          ? 'bg-[#059669] text-[#FFFDF9]'
                          : 'bg-[#3A2316] text-[#E2CCB0]/85'
                      }`}
                    >
                      🥩{badge.hasMeat ? '✓' : ''}
                    </span>
                    <span
                      className={`px-1 rounded-full ${
                        badge.hasVeggies
                          ? 'bg-[#059669] text-[#FFFDF9]'
                          : 'bg-[#3A2316] text-[#E2CCB0]/85'
                      }`}
                    >
                      🥕{badge.hasVeggies ? '✓' : ''}
                    </span>
                  </div>
                )}

                {badge.kind === 'tea_slots' && (
                  <div className="px-1.5 py-0.5 rounded-full bg-[#23140B]/95 border border-[#F5E2B8]/75 shadow-md flex items-center gap-1 text-[10px] font-black">
                    <span
                      className={`px-1 rounded-full ${
                        badge.hasMint
                          ? 'bg-[#059669] text-[#FFFDF9]'
                          : 'bg-[#3A2316] text-[#E2CCB0]/85'
                      }`}
                    >
                      🌿{badge.hasMint ? '✓' : ''}
                    </span>
                    <span
                      className={`px-1 rounded-full ${
                        badge.hasTeaSeeds
                          ? 'bg-[#059669] text-[#FFFDF9]'
                          : 'bg-[#3A2316] text-[#E2CCB0]/85'
                      }`}
                    >
                      🌱{badge.hasTeaSeeds ? '✓' : ''}
                    </span>
                    <span
                      className={`px-1 rounded-full ${
                        badge.hasSugar
                          ? 'bg-[#059669] text-[#FFFDF9]'
                          : 'bg-[#3A2316] text-[#E2CCB0]/85'
                      }`}
                    >
                      🧊{badge.hasSugar ? '✓' : ''}
                    </span>
                  </div>
                )}

                {badge.kind === 'assembly_slots' && badge.assemblySlots && (
                  <div className="px-1.5 py-0.5 rounded-full bg-[#23140B]/95 border border-[#F5E2B8]/75 shadow-md flex items-center gap-1 text-[10px] font-black">
                    {badge.assemblySlots.map((slot, sIdx) => (
                      <span
                        key={`${slot.emoji}-${sIdx}`}
                        className={`px-1 rounded-full ${
                          slot.filled
                            ? 'bg-[#059669] text-[#FFFDF9]'
                            : 'bg-[#3A2316] text-[#E2CCB0]/85'
                        }`}
                      >
                        {slot.emoji}
                        {slot.filled ? '✓' : ''}
                      </span>
                    ))}
                  </div>
                )}

                {badge.kind === 'wash' && (
                  <div className="flex items-center gap-1">
                    {(badge.progress ?? 0) > 0 ? (
                      renderPieTimer('#2DD4BF', '#F5E2B8', '🫧')
                    ) : (
                      <div className="px-1.5 py-0.5 rounded-full bg-[#23140B]/95 border border-[#2DD4BF]/80 shadow-md text-[11px] font-black text-[#A7F3D0] whitespace-nowrap">
                        🫧×{badge.dirtyCount ?? 1}
                      </div>
                    )}
                  </div>
                )}

                {badge.kind === 'dirty_stack' && (
                  <div className="px-1.5 py-0.5 rounded-full bg-[#23140B]/95 border border-[#F5E2B8]/75 text-[#FDE68A] text-[10px] font-black shadow-md">
                    🍽️×{badge.dirtyCount ?? 1}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {contextLost && (
          <div
            dir={lang === 'ar' ? 'rtl' : 'ltr'}
            data-testid="kitchen-webgl-recovering"
            className="absolute inset-0 z-30 flex items-center justify-center bg-[#2B1911]/95 text-[#FAF3E6] p-6 text-center"
          >
            <p className="px-4 py-2 rounded-2xl bg-[#24160E] border border-[#D4A23C]/55 text-sm font-extrabold text-[#FCE588]">
              {t.kitchenWebglRecovering}
            </p>
          </div>
        )}

        {/* Non-Blocking Center-Top Alert Stack: Fire Alert / Rush 30s / Serve Combo / Wrong Dish */}
        <div className="pointer-events-none absolute top-2.5 inset-x-0 z-20 flex flex-col items-center gap-1.5 px-3">
          {activeFireCount > 0 && (
            <div
              data-testid="kitchen-fire-alert"
              className="px-3.5 py-1 rounded-full bg-[#991B1B]/95 border-2 border-[#FBBF24] text-[#FFFDF9] text-xs sm:text-sm font-black shadow-[0_8px_22px_rgba(220,38,38,0.55)] flex items-center gap-1.5 animate-pulse"
            >
              <span aria-hidden="true">🔥</span>
              <span>{t.kitchenFireAlertPill}</span>
            </div>
          )}

          {alertToast && (
            <div
              key={alertToast.id}
              data-testid={
                alertToast.kind === 'final_30s'
                  ? 'kitchen-final-30s-toast'
                  : 'kitchen-wrong-dish-toast'
              }
              className={`px-3.5 py-1 rounded-2xl border-2 text-xs sm:text-sm font-black shadow-[0_8px_22px_rgba(0,0,0,0.5)] flex items-center gap-1.5 ${
                alertToast.kind === 'final_30s'
                  ? 'bg-[#991B1B]/95 border-[#FCA5A5] text-[#FEF2F2] animate-bounce'
                  : 'bg-[#92400E]/95 border-[#FBBF24] text-[#FEF3C7]'
              }`}
            >
              <span aria-hidden="true">{alertToast.kind === 'final_30s' ? '⏱️' : '⚠️'}</span>
              <span>
                {alertToast.kind === 'final_30s' ? t.kitchenFinal30sToast : t.kitchenWrongDishToast}
              </span>
            </div>
          )}

          {serveToast && (
            <div
              key={serveToast.id}
              data-testid="kitchen-serve-toast"
              className="px-3.5 py-1 rounded-2xl bg-[#065F46]/95 border-2 border-[#FCE588] text-[#FFFDF9] text-xs sm:text-sm font-black shadow-[0_8px_22px_rgba(0,0,0,0.5)] flex items-center gap-2 animate-bounce"
            >
              <span aria-hidden="true">{KITCHEN_RECIPES[serveToast.dishId].emoji}</span>
              <span className="tabular-nums">
                +{serveToast.basePoints}
                {serveToast.tipBonus > 0 ? ` +${serveToast.tipBonus} ${t.kitchenTipShort}` : ''}
                {serveToast.comboUsed >= 2 ? ` • ×${serveToast.comboUsed}!` : ` ${t.kitchenPointsShort}!`}
              </span>
            </div>
          )}
        </div>

        {/* Energetic Synchronized 3-2-1-GO! Launch Countdown Overlay */}
        {(matchPhase === 'ready' || showGoBanner) && (
          <div
            data-testid="kitchen-launch-countdown"
            className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
          >
            <div className="px-7 py-3.5 rounded-3xl bg-[#24160E]/92 border-2 border-[#FCE588] shadow-[0_14px_40px_rgba(0,0,0,0.65)] text-center">
              <span className="block text-5xl sm:text-6xl font-black text-[#FCE588] drop-shadow-[0_4px_12px_rgba(0,0,0,0.6)] tracking-tight">
                {showGoBanner ? t.kitchenGoBanner : countdownStep}
              </span>
            </div>
          </div>
        )}

        {/* Bottom Interactive Controls Layer (strictly dir="ltr" so joystick stays bottom-left & buttons stay bottom-right in Arabic RTL) */}
        <div
          dir="ltr"
          className="pointer-events-none absolute bottom-0 inset-x-0 z-20 flex items-end justify-between gap-2 px-3 sm:px-4 pb-[max(10px,env(safe-area-inset-bottom))]"
        >
          {/* Bottom-Left: Transparent Virtual Analog Joystick (Zero Kitchen Occlusion!) */}
          <div
            ref={joystickBaseRef}
            dir="ltr"
            data-testid="kitchen-joystick"
            data-joy-active={joyActive ? 'true' : 'false'}
            onPointerDown={handleJoystickPointerDown}
            onPointerMove={handleJoystickPointerMove}
            onPointerUp={handleJoystickPointerEnd}
            onPointerCancel={handleJoystickPointerEnd}
            onContextMenu={(e) => e.preventDefault()}
            style={{ touchAction: 'none' }}
            className={`pointer-events-auto relative w-[92px] h-[92px] sm:w-[104px] sm:h-[104px] rounded-full border-2 flex items-center justify-center shrink-0 transition-[background-color,border-color] duration-150 ${
              joyActive
                ? 'bg-black/28 border-white/55 shadow-[0_6px_18px_rgba(0,0,0,0.35)]'
                : 'bg-black/15 border-white/30 shadow-[0_4px_12px_rgba(0,0,0,0.22)]'
            }`}
            aria-label={t.kitchenJoystickAria}
          >
            <div className="w-12 h-12 rounded-full border border-white/25 pointer-events-none" />
            <div
              className={`absolute w-10 h-10 rounded-full border-2 pointer-events-none transition-[transform,background-color,border-color] duration-75 ${
                joyActive
                  ? 'bg-amber-300/55 border-amber-100/90 shadow-[0_2px_10px_rgba(251,191,36,0.38)]'
                  : 'bg-amber-300/35 border-amber-200/65 shadow-[0_2px_8px_rgba(0,0,0,0.24)]'
              }`}
              style={{
                transform: `translate3d(${joyKnob.x}px, ${joyKnob.y}px, 0)`,
              }}
            />
          </div>

          {/* Bottom-Center: Compact Live Carry/Target Pill + Subtle Desktop-Only Keyboard Hint */}
          <div className="hidden md:flex flex-col items-center gap-1 mb-0.5 max-w-md min-w-0">
            {(heldInfo || targetLabel) && (
              <div
                dir={lang === 'ar' ? 'rtl' : 'ltr'}
                className="px-3 py-1 rounded-xl bg-[#24160E]/92 border border-[#D4A23C]/45 text-[11px] font-extrabold text-[#FAF3E6] flex items-center gap-2 shadow-[0_6px_16px_rgba(0,0,0,0.45)]"
              >
                {heldInfo && (
                  <span className="text-[#FCE588] whitespace-nowrap">
                    {heldInfo.emoji} {heldInfo.label}
                  </span>
                )}
                {heldInfo && targetLabel && (
                  <span className="text-[#D4A23C]/60" aria-hidden="true">
                    ·
                  </span>
                )}
                {targetLabel && (
                  <span className="text-[#E2CCB0] whitespace-nowrap">{targetLabel}</span>
                )}
              </div>
            )}
            <p className="hidden lg:inline-flex px-2.5 py-0.5 rounded-full bg-[#1A120E]/75 text-[10px] font-bold text-[#FAF3E6]/75 whitespace-nowrap">
              {t.kitchenControlsHint}
            </p>
          </div>

          {/* Bottom-Right Ergonomic 2-Button Thumb Cluster: Secondary Work (🔪/🫧/🧯) + Primary Take/Place (✋) */}
          <div
            dir="ltr"
            data-testid="kitchen-actions-cluster"
            className="pointer-events-auto flex flex-col items-end gap-1 shrink-0"
          >
            {heldInfo && (
              <div
                dir={lang === 'ar' ? 'rtl' : 'ltr'}
                className="md:hidden px-2 py-0.5 rounded-lg bg-[#24160E]/92 border border-[#D4A23C]/50 text-[10px] font-extrabold text-[#FCE588] whitespace-nowrap shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
              >
                {heldInfo.emoji} {heldInfo.label}
              </div>
            )}
            <div className="flex items-end gap-2">
              {/* Secondary Contextual Hold Button: Chop / Wash / Spray CO₂ Extinguisher */}
              <button
                type="button"
                data-testid="kitchen-work-btn"
                onPointerDown={handleWorkPointerDown}
                onPointerUp={handleWorkPointerEnd}
                onPointerCancel={handleWorkPointerEnd}
                onContextMenu={(e) => e.preventDefault()}
                style={{ touchAction: 'none' }}
                className={`min-h-[60px] min-w-[60px] sm:min-h-[64px] sm:min-w-[64px] px-2.5 py-1.5 rounded-2xl border-2 text-[10px] sm:text-[11px] font-black shadow-[0_6px_16px_rgba(0,0,0,0.35)] transition-[transform,opacity,background-color] flex flex-col items-center justify-center gap-0.5 cursor-pointer select-none ${
                  workBtnPressed ? 'scale-95 opacity-100' : ''
                } ${
                  workContext === 'extinguish'
                    ? 'bg-[#0284C7]/90 hover:bg-[#0369A1] border-[#E0F2FE] text-[#FFFDF9] shadow-[0_0_20px_rgba(56,189,248,0.65)]'
                    : workContext === 'chop'
                      ? 'bg-[#059669]/90 hover:bg-[#047857] border-[#FCE588] text-[#FFFDF9] shadow-[0_0_18px_rgba(16,185,129,0.5)]'
                      : workContext === 'wash'
                        ? 'bg-[#0D9488]/90 hover:bg-[#0F766E] border-[#99F6E4] text-[#FFFDF9] shadow-[0_0_18px_rgba(45,212,191,0.5)]'
                        : 'bg-[#2B1A10]/60 border-white/30 text-[#FAF3E6]/85 hover:bg-[#2B1A10]/85'
                }`}
              >
                <span className="text-lg sm:text-xl leading-none" aria-hidden="true">
                  {workBtnEmoji}
                </span>
                <span className="whitespace-nowrap leading-tight">{workBtnText}</span>
              </button>

              {/* Primary Tactile Take / Place / Plate / Serve Button */}
              <button
                type="button"
                data-testid="kitchen-interact-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  triggerPrimaryInteract();
                }}
                onContextMenu={(e) => e.preventDefault()}
                style={{ touchAction: 'none' }}
                className={`min-h-[60px] min-w-[60px] sm:min-h-[64px] sm:min-w-[64px] px-3 py-1.5 rounded-2xl border-2 text-[10px] sm:text-[11px] font-black shadow-[0_6px_16px_rgba(0,0,0,0.35)] active:scale-95 transition-[transform,opacity,background-color] flex flex-col items-center justify-center gap-0.5 cursor-pointer select-none ${
                  targetTile
                    ? 'bg-[#C2410C]/88 hover:bg-[#9A3412] border-[#FCE588] text-[#FFFDF9]'
                    : 'bg-[#3A2316]/60 border-white/30 text-[#FAF3E6]/85 hover:bg-[#3A2316]/85'
                }`}
              >
                <span className="text-lg sm:text-xl leading-none" aria-hidden="true">
                  ✋
                </span>
                <span className="whitespace-nowrap leading-tight">{t.kitchenTakePlaceBtn}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 6-Dish Moroccan Recipe Quick-Peek Modal */}
      <KitchenRecipeModal open={recipesOpen} onClose={() => setRecipesOpen(false)} />

      {/* AAA Service End Debrief Overlay (0★–3★ scaled stars + VIP Coins + squad strip + synchronized Host Rematch) */}
      {matchPhase === 'ended' && (
        <KitchenEndOverlay
          score={score}
          servedCount={servedCount}
          expiredCount={expiredCount}
          firesExtinguished={firesExtinguished}
          muted={localMuted}
          playerCount={playerCount}
          canRematch={canRematch}
          squadChefs={endSquadChefs}
          entryBet={0}
          payoutCoins={0}
          matchId={activeMatchId}
          activeMapId={map.id}
          selectedMapChoice={selectedMapChoice}
          onSelectMapChoice={onSelectMapChoice}
          newlyUnlockedMap={newlyUnlockedMap}
          allMastered={allMastered}
          nextUnlockedMap={nextUnlockedMap}
          onNextKitchen={handleNextKitchen}
          onPlayAgain={handlePlayAgain}
          onBackToSalon={() => {
            stopAllKitchenLoops();
            onReturnToRoomMenu();
          }}
        />
      )}
    </div>
  );
}
