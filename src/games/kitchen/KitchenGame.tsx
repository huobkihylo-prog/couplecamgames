import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ArrowLeft, BookOpen, Volume2, VolumeX } from 'lucide-react';
import { useI18n } from '../../i18n/LanguageContext';
import {
  KITCHEN_CHEF_RADIUS,
  KITCHEN_DIRTY_RETURN_TILE,
  RIAD_KITCHEN_MAP,
  buildSolidCounterRects,
  findTargetedCounterTile,
  resolveKitchenMovement,
  tileKey,
  tileToWorld,
  type KitchenCarryItem,
  type KitchenTileDef,
  type KitchenTileKind,
} from './kitchenMap';
import {
  BURN_WARNING_WINDOW_SEC,
  KITCHEN_READY_COUNTDOWN_SEC,
  KITCHEN_SHIFT_DURATION_SEC,
  KITCHEN_STAR_THRESHOLDS,
  computeKitchenStars,
  createInitialKitchenState,
  getBurningTileKeys,
  getKitchenWorkContext,
  interactPrimaryKitchen,
  stepKitchenSimulation,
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
  type BuiltKitchenScene,
  type KitchenChefRig,
} from './kitchenScene';
import {
  playBurnWarning,
  playBurntPoof,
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
  stopAllKitchenLoops,
} from './kitchenAudio';
import { KitchenRecipeModal } from './KitchenRecipeModal';
import { KitchenEndOverlay } from './KitchenEndOverlay';

export interface KitchenGameProps {
  onReturnToRoomMenu: () => void;
  sfxMuted?: boolean;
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
    | 'wash'
    | 'dirty_stack';
  progress?: number;
  hasMeat?: boolean;
  hasVeggies?: boolean;
  dirtyCount?: number;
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
    if (item.cookedDishId === 'hot_msemen' && (item.cookStatus === 'ready' || item.cookStatus === 'burning')) {
      return {
        emoji: KITCHEN_RECIPES.hot_msemen.emoji,
        label: getDishLabel('hot_msemen', lang),
        key: 'ingredient:dough:cooked',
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
  lang: 'fr' | 'en' | 'ar',
  t: ReturnType<typeof useI18n>['t'],
): string | null {
  if (!tile || tile.kind === 'floor') return null;
  if (tile.col === KITCHEN_DIRTY_RETURN_TILE.col && tile.row === KITCHEN_DIRTY_RETURN_TILE.row) {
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
    case 'majmar_stove':
      return `🍲 ${t.kitchenStationMajmar}`;
    case 'couscous_pot':
      return `🫕 ${t.kitchenStationCouscous}`;
    case 'griddle_pan':
      return `🍳 ${t.kitchenStationGriddle}`;
    case 'tea_burner':
      return `🫖 ${t.kitchenStationTeaBurner}`;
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

export function KitchenGame({ onReturnToRoomMenu, sfxMuted = false }: KitchenGameProps) {
  const { lang, t } = useI18n();
  const map = RIAD_KITCHEN_MAP;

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
  const [contextLost, setContextLost] = useState(false);
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [chefDebugPos, setChefDebugPos] = useState<{ x: number; z: number }>(() => {
    const start = tileToWorld(map.spawn.col, map.spawn.row, map.cols, map.rows, map.tileSize);
    return { x: Number(start.x.toFixed(2)), z: Number(start.z.toFixed(2)) };
  });

  // Mutable simulation refs decoupled from React 60Hz reconciliation
  const localMutedRef = useRef(localMuted);
  localMutedRef.current = localMuted;
  const recipesOpenRef = useRef(recipesOpen);
  recipesOpenRef.current = recipesOpen;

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
    const start = tileToWorld(map.spawn.col, map.spawn.row, map.cols, map.rows, map.tileSize);
    return { x: start.x, z: start.z, yaw: map.spawn.yaw };
  })());

  const worldStateRef = useRef<KitchenEngineState>(
    createInitialKitchenState(map, {
      ordersEnabled: true,
      maxOrders: getResponsiveMaxOrders(),
    }),
  );
  const targetTileRef = useRef<KitchenTileDef | null>(null);
  const builtSceneRef = useRef<BuiltKitchenScene | null>(null);
  const chefRigRef = useRef<KitchenChefRig | null>(null);

  // Sync initial 2 seeded orders on first mount
  useEffect(() => {
    setOrders(worldStateRef.current.orders);
  }, []);

  // Ensure continuous extinguisher loop stops immediately if player mutes mid-spray
  useEffect(() => {
    if (localMuted) {
      playExtinguisherSpray(true, false);
    }
  }, [localMuted]);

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

  const showAlertToastRef = useRef(showAlertToast);
  showAlertToastRef.current = showAlertToast;
  const flashGoBannerRef = useRef(flashGoBanner);
  flashGoBannerRef.current = flashGoBanner;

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

  const handlePlayAgain = useCallback(() => {
    stopAllKitchenLoops();
    keysPressedRef.current.clear();
    workPointerHeldRef.current = false;
    activeWorkPointerIdRef.current = null;
    setWorkBtnPressed(false);
    joystickVecRef.current = { x: 0, z: 0 };
    setJoyKnob({ x: 0, y: 0 });

    const freshWorld = createInitialKitchenState(map, {
      ordersEnabled: true,
      maxOrders: getResponsiveMaxOrders(),
    });
    worldStateRef.current = freshWorld;

    const start = tileToWorld(map.spawn.col, map.spawn.row, map.cols, map.rows, map.tileSize);
    chefPosRef.current = { x: start.x, z: start.z, yaw: map.spawn.yaw };
    setChefDebugPos({ x: Number(start.x.toFixed(2)), z: Number(start.z.toFixed(2)) });

    builtSceneRef.current?.syncWorldItems(freshWorld);
    chefRigRef.current?.setHeldItem(null);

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
  }, [map]);

  const triggerPrimaryInteract = useCallback(() => {
    if (recipesOpenRef.current) return;
    if (worldStateRef.current.matchPhase !== 'playing') return;

    const tile = targetTileRef.current;
    const result = interactPrimaryKitchen(worldStateRef.current, tile);
    worldStateRef.current = result.state;

    if (result.outcome === 'blocked') {
      playKitchenBumpSoft(localMutedRef.current);
      return;
    }

    if (result.outcome === 'invalid_serve') {
      playInvalidBuzz(localMutedRef.current);
      builtSceneRef.current?.triggerServeShake();
      return;
    }

    if (result.outcome === 'wrong_dish') {
      playInvalidBuzz(localMutedRef.current);
      builtSceneRef.current?.triggerServeShake();
      showAlertToast('wrong_dish', 2000);
    } else if (result.outcome === 'served_dish' && result.servedDishId && tile) {
      playComboServe(localMutedRef.current, result.comboUsed ?? 1);
      builtSceneRef.current?.triggerServeSparkle(tile.col, tile.row);
      setServedCount(result.state.servedCount);
      setScore(result.state.score);
      setComboStreak(result.state.comboStreak);
      setOrders(result.state.orders);
      showServeToast(
        result.servedDishId,
        result.basePoints ?? result.pointsAwarded ?? 100,
        result.tipBonus ?? 0,
        result.comboUsed ?? 1,
        result.pointsAwarded ?? 100,
      );
    } else if (
      result.outcome === 'picked_crate' ||
      result.outcome === 'picked_plate' ||
      result.outcome === 'picked_dirty_plate' ||
      result.outcome === 'picked_surface' ||
      result.outcome === 'swapped_surface'
    ) {
      playKitchenPickupPop(localMutedRef.current);
    } else if (
      result.outcome === 'placed_surface' ||
      result.outcome === 'returned_plate' ||
      result.outcome === 'dropped_dirty_sink' ||
      result.outcome === 'added_ingredient' ||
      result.outcome === 'plated_dish'
    ) {
      playKitchenPlacePop(localMutedRef.current);
    } else if (result.outcome === 'trashed_item') {
      playTrashDump(localMutedRef.current);
    }

    // Stop CO₂ spray immediately if extinguisher was just set down
    if (result.state.heldItem?.kind !== 'fire_extinguisher') {
      playExtinguisherSpray(localMutedRef.current, false);
    }

    // Update 3D visuals immediately & sync discrete HUD state
    builtSceneRef.current?.syncWorldItems(result.state);
    chefRigRef.current?.setHeldItem(result.state.heldItem);
    setHeldItem(result.state.heldItem);
    setWorkContext(getKitchenWorkContext(result.state, tile));
  }, [showAlertToast, showServeToast]);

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
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', clearInputs);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearInputs);
      document.removeEventListener('visibilitychange', clearInputs);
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

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    mountEl.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgHex = 0x2b1911;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.0085);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const hemiLight = new THREE.HemisphereLight(0xfff1d6, 0x6b442a, 1.08);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffe6bd, 1.32);
    keyLight.position.set(8, 18, 10);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 42;
      keyLight.shadow.camera.left = -13;
      keyLight.shadow.camera.right = 13;
      keyLight.shadow.camera.top = 11;
      keyLight.shadow.camera.bottom = -11;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const hearthLight = new THREE.PointLight(0xf59e0b, 4.6, 18, 1.45);
    hearthLight.position.set(0, 3.4, -5.2);
    scene.add(hearthLight);

    const courtyardRimLight = new THREE.PointLight(0xfde68a, 3.4, 18, 1.5);
    courtyardRimLight.position.set(0, 4.2, 2.2);
    scene.add(courtyardRimLight);

    const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.2, 95);

    const updateCameraAndViewport = () => {
      const width = Math.max(1, mountEl.clientWidth);
      const height = Math.max(1, mountEl.clientHeight);
      const isNarrow = width < 768;
      const dprCap = isSoftwareGl ? 1 : isNarrow ? 1.5 : 2;

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
      renderer.setSize(width, height, false);

      const aspect = width / height;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();

      const tiltRad = THREE.MathUtils.degToRad(52);
      const vFovRad = THREE.MathUtils.degToRad(camera.fov);
      const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * aspect);

      const kitchenSpanW = map.cols * map.tileSize + 2.2;
      const kitchenSpanD = map.rows * map.tileSize + 2.8;
      const projectedV = kitchenSpanD * Math.sin(tiltRad) + 3.2 * Math.cos(tiltRad);
      const distForHeight = projectedV / (2 * Math.tan(vFovRad / 2));
      const distForWidth = kitchenSpanW / (2 * Math.tan(hFovRad / 2));
      const dist = Math.max(distForHeight, distForWidth) * (isNarrow ? 1.1 : 1.05);

      const lookZ = isNarrow ? 0.55 : 0.25;
      camera.position.set(0, dist * Math.sin(tiltRad), lookZ + dist * Math.cos(tiltRad));
      camera.lookAt(0, 0.25, lookZ);
      camera.updateMatrixWorld();
    };

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const builtScene = buildRiadKitchenScene(map, maxAniso, !isSoftwareGl);
    scene.add(builtScene.root);
    builtScene.syncWorldItems(worldStateRef.current);
    builtSceneRef.current = builtScene;

    const chefRig = buildKitchenChefRig('fez', !isSoftwareGl);
    chefRig.root.position.set(chefPosRef.current.x, 0, chefPosRef.current.z);
    chefRig.root.rotation.y = chefPosRef.current.yaw;
    scene.add(chefRig.root);
    chefRigRef.current = chefRig;

    updateCameraAndViewport();
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const resizeObserver = new ResizeObserver(() => {
      updateCameraAndViewport();
      renderer.render(scene, camera);
    });
    resizeObserver.observe(mountEl);

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored, false);

    let disposed = false;
    let frameId = 0;
    let lastTimeMs = performance.now();
    let elapsedSec = 0;
    let lastTargetKey = '';
    let lastWorkContext: KitchenWorkContext = 'none';
    let lastPosBroadcastMs = 0;
    let lastBadgeBroadcastMs = 0;
    let lastHudSyncMs = 0;
    let lastBadgeHash = '';
    let lastPhaseSynced: KitchenMatchPhase = worldStateRef.current.matchPhase;
    let lastCountdownStepSynced: number = 3;
    let lastFireCountSynced = 0;
    let lastSpraying = false;
    const projVec = new THREE.Vector3();
    const dirtyReturnKey = tileKey(KITCHEN_DIRTY_RETURN_TILE.col, KITCHEN_DIRTY_RETURN_TILE.row);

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
        let dirtyCount = 0;

        // 0. Active Fire on counter tile (shows remaining fire intensity bar while spraying CO₂)
        if (surf.fireIntensity > 0) {
          badgeKind = 'fire';
          progress = surf.fireIntensity;
        }
        // 1. Wash Sink dirty plate count + scrubbing progress
        else if (tile.kind === 'wash_sink' && surf.dirtyPlateCount > 0) {
          badgeKind = 'wash';
          progress = surf.washProgress;
          dirtyCount = surf.dirtyPlateCount;
        }
        // 2. Dirty Plate Return Counter stack badge
        else if (key === dirtyReturnKey && surf.dirtyPlateCount > 0) {
          badgeKind = 'dirty_stack';
          dirtyCount = surf.dirtyPlateCount;
        }
        // 3. Cutting board chopping progress bar
        else if (
          tile.kind === 'cutting_board' &&
          surf.item?.kind === 'ingredient' &&
          !surf.item.chopped &&
          (surf.item.chopProgress ?? 0) > 0
        ) {
          badgeKind = 'chop';
          progress = surf.item.chopProgress ?? 0;
        }
        // 4. Couscous Berma 2-slot mini icon indicator (before both ingredients finish cooking)
        else if (
          surf.item?.kind === 'couscoussier' &&
          !surf.item.burnt &&
          surf.item.cookStatus !== 'cooking' &&
          surf.item.cookStatus !== 'ready' &&
          surf.item.cookStatus !== 'burning' &&
          (tile.kind === 'couscous_pot' || (surf.item.contents && surf.item.contents.length > 0))
        ) {
          const c = surf.item.contents ?? [];
          if (c.length > 0 || tile.kind === 'couscous_pot') {
            badgeKind = 'couscous_slots';
            hasMeat = c.includes('meat');
            hasVeggies = c.includes('veggies');
          }
        }
        // 5. Active Cooking / Ready / Burning / Burnt badge on vessels or griddle
        else if (surf.item && (surf.item.burnt || surf.item.cookedDishId)) {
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
          badgeKind === 'couscous_slots' || badgeKind === 'fire'
            ? KITCHEN_COUNTER_HEIGHT + 1.38
            : KITCHEN_COUNTER_HEIGHT + 1.18;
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
          dirtyCount,
        });
      }
      return badges;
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
          frameId = window.setTimeout(cb, 14);
        }
      };
      frameId = window.setTimeout(poll, 4);
    };

    const tick = () => {
      if (disposed) return;

      const nowMs = performance.now();
      const rawDt = (nowMs - lastTimeMs) / 1000;
      lastTimeMs = nowMs;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      elapsedSec += dt;

      const isPlaying = worldStateRef.current.matchPhase === 'playing';

      // Read unified PC keyboard + Mobile virtual joystick input (active only during playing phase)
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
      let speedRatio = 0;
      const chef = chefPosRef.current;

      if (inputMag > 0.05 && isPlaying) {
        const normX = inputMag > 1 ? inputX / inputMag : inputX;
        const normZ = inputMag > 1 ? inputZ / inputMag : inputZ;
        speedRatio = Math.min(1, inputMag);

        const desiredX = chef.x + normX * CHEF_MOVE_SPEED * dt;
        const desiredZ = chef.z + normZ * CHEF_MOVE_SPEED * dt;
        const resolved = resolveKitchenMovement(
          chef.x,
          chef.z,
          desiredX,
          desiredZ,
          KITCHEN_CHEF_RADIUS,
          solidRects,
        );
        chef.x = resolved.x;
        chef.z = resolved.z;

        const targetYaw = Math.atan2(normX, normZ);
        let deltaYaw = targetYaw - chef.yaw;
        while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
        while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
        chef.yaw += deltaYaw * Math.min(1, dt * 16);
      }

      // Smart counter target detection
      const targeted = isPlaying
        ? findTargetedCounterTile(chef.x, chef.z, chef.yaw, map, tileLookup)
        : null;
      targetTileRef.current = targeted;
      builtScene.setTargetTile(targeted);

      // Step 2 + Step 3: Advance cooking, orders, fires, CO₂ extinguisher, chopping, dishwashing & rush clock
      const sim = stepKitchenSimulation(
        worldStateRef.current,
        map,
        dt,
        workHeld,
        targeted,
        elapsedSec,
        chef,
        { maxOrders: getResponsiveMaxOrders() },
      );
      if (sim.state !== worldStateRef.current) {
        worldStateRef.current = sim.state;
        builtScene.syncWorldItems(sim.state);
      }

      const ev = sim.events;
      const muted = localMutedRef.current;

      if (ev.countdownTick) {
        playRushTick(muted, false);
      }
      if (ev.shiftStarted) {
        playDishReady(muted);
        flashGoBannerRef.current();
      }
      if (ev.final30sTriggered) {
        showAlertToastRef.current('final_30s', 1600);
      }
      if (ev.rushTick) {
        playRushTick(muted, ev.rushTickUrgent);
      }
      if (ev.orderArrived) {
        playOrderArrive(muted);
      }
      if (ev.orderExpired) {
        playOrderExpired(muted);
      }
      if (ev.chopTick && targeted) {
        playChop(muted);
        const choppedItem = worldStateRef.current.surfaces[tileKey(targeted.col, targeted.row)]?.item;
        builtScene.emitChopFlecks(targeted.col, targeted.row, choppedItem?.ingredientId);
      }
      if (ev.chopCompleted) {
        playDishReady(muted);
      }
      if (ev.washTick && targeted) {
        playWashScrub(muted);
        builtScene.emitWashBubbles(targeted.col, targeted.row);
      }
      if (ev.washCompleted) {
        playDishReady(muted);
      }
      if (ev.sizzleTick) {
        playSizzleTick(muted);
      }
      if (ev.dishReady.length > 0) {
        playDishReady(muted);
      }
      if (ev.burnWarning) {
        playBurnWarning(muted);
      }
      if (ev.dishBurnt.length > 0) {
        playBurntPoof(muted);
      }
      if (ev.fireIgnited.length > 0 || ev.fireSpread.length > 0) {
        playFireAlarm(muted);
      }
      if (ev.fireCrackleTick) {
        playFireCrackleTick(muted);
      }
      if (ev.extinguisherSpraying) {
        builtScene.emitCo2Spray(chef.x, chef.z, chef.yaw);
      }
      if (ev.extinguisherSpraying !== lastSpraying) {
        lastSpraying = ev.extinguisherSpraying;
        playExtinguisherSpray(muted, ev.extinguisherSpraying);
      }
      if (ev.firesExtinguishedKeys.length > 0) {
        playFireOut(muted);
        for (const fKey of ev.firesExtinguishedKeys) {
          const [cStr, rStr] = fKey.split(',');
          builtScene.triggerFireOutSteam(Number(cStr), Number(rStr));
        }
        setFiresExtinguished(worldStateRef.current.firesExtinguished);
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
      }

      const activeWorkMode: 'none' | 'chop' | 'wash' | 'extinguish' = ev.extinguisherSpraying
        ? 'extinguish'
        : ev.activeChopTileKey
          ? 'chop'
          : ev.activeWashTileKey
            ? 'wash'
            : 'none';

      chefRig.root.position.set(chef.x, 0, chef.z);
      chefRig.root.rotation.y = chef.yaw;
      chefRig.updateAnimation(
        dt,
        speedRatio,
        worldStateRef.current.heldItem !== null,
        elapsedSec,
        activeWorkMode,
      );

      // Sync discrete HUD states cleanly (phase, countdown step, fire count, target & work context)
      const worldNow = worldStateRef.current;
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
      if (worldNow.matchPhase === 'ready') {
        const nextStep = Math.max(
          1,
          Math.min(3, Math.ceil((worldNow.readyCountdownSec / KITCHEN_READY_COUNTDOWN_SEC) * 3)),
        ) as 3 | 2 | 1;
        if (nextStep !== lastCountdownStepSynced) {
          lastCountdownStepSynced = nextStep;
          setCountdownStep(nextStep);
        }
      }

      const fireCountNow = getBurningTileKeys(worldNow).length;
      if (fireCountNow !== lastFireCountSynced) {
        lastFireCountSynced = fireCountNow;
        setActiveFireCount(fireCountNow);
      }

      const nextTargetKey = targeted ? `${targeted.col},${targeted.row}` : '';
      if (nextTargetKey !== lastTargetKey) {
        lastTargetKey = nextTargetKey;
        setTargetTile(targeted);
      }
      const nextWorkCtx = getKitchenWorkContext(worldNow, targeted);
      if (nextWorkCtx !== lastWorkContext) {
        lastWorkContext = nextWorkCtx;
        setWorkContext(nextWorkCtx);
      }

      // Throttled Order Ticket patience bar, Rush Clock & Score sync (~6Hz or immediate on discrete change)
      if (
        ev.orderArrived ||
        ev.orderExpired ||
        ev.shiftEnded ||
        (worldNow.matchPhase === 'playing' && nowMs - lastHudSyncMs >= 160)
      ) {
        lastHudSyncMs = nowMs;
        setShiftTimeLeftSec(worldNow.shiftTimeLeftSec);
        setOrders(worldNow.orders);
        setScore(worldNow.score);
        setComboStreak(worldNow.comboStreak);
        setExpiredCount(worldNow.expiredCount);
      }

      // Throttled floating station badge overlay projection (~12Hz only when hash changes)
      if (nowMs - lastBadgeBroadcastMs >= 80) {
        lastBadgeBroadcastMs = nowMs;
        const projected = computeProjectedBadges(worldNow);
        const hash = projected
          .map(
            (b) =>
              `${b.key}:${b.kind}:${b.progress ?? 0}:${b.hasMeat ? 1 : 0}${b.hasVeggies ? 1 : 0}:${b.dirtyCount ?? 0}:${b.leftPct},${b.topPct}`,
          )
          .join(';');
        if (hash !== lastBadgeHash) {
          lastBadgeHash = hash;
          setStationBadges(projected);
        }
      }

      if (speedRatio > 0.05 && nowMs - lastPosBroadcastMs > 250) {
        lastPosBroadcastMs = nowMs;
        setChefDebugPos({ x: Number(chef.x.toFixed(2)), z: Number(chef.z.toFixed(2)) });
      }

      builtScene.updateAmbience(elapsedSec, dt);
      renderer.render(scene, camera);
      afterDraw(tick);
    };

    tick();

    return () => {
      disposed = true;
      stopAllKitchenLoops();
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      builtScene.dispose();
      chefRig.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mountEl) {
        mountEl.removeChild(renderer.domElement);
      }
      builtSceneRef.current = null;
      chefRigRef.current = null;
    };
  }, [map, solidRects, tileLookup]);

  // Virtual Analog Joystick pointer handlers (touch-action: none, always LTR)
  const updateJoystickFromClient = useCallback((clientX: number, clientY: number) => {
    const baseEl = joystickBaseRef.current;
    if (!baseEl) return;
    const rect = baseEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    const dx = clientX - cx;
    const dy = clientY - cy;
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
  }, []);

  const handleJoystickPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    activeJoystickPointerRef.current = e.pointerId;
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
    joystickVecRef.current = { x: 0, z: 0 };
    setJoyKnob({ x: 0, y: 0 });
  };

  // Hold-to-Chop / Hold-to-Wash secondary button handlers (zero iOS/Android context menu on long press)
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
  const targetLabel = describeStationKind(targetTile, lang, t);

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

  const starsEarned = computeKitchenStars(score);
  const starProgressPct = Math.min(100, Math.round((score / KITCHEN_STAR_THRESHOLDS[2]) * 100));
  const clockUrgent = shiftTimeLeftSec <= 30;
  const clockWarn = shiftTimeLeftSec <= 60 && shiftTimeLeftSec > 30;

  return (
    <div
      data-testid="kitchen-game-root"
      data-map-id={map.id}
      data-match-phase={matchPhase}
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
      className="relative flex-1 min-h-0 w-full h-full overflow-hidden bg-[#2B1911] select-none"
    >
      {/* Isolated WebGL Canvas Container (strictly dir="ltr" so Arabic RTL never mirrors 3D controls) */}
      <div
        ref={canvasMountRef}
        dir="ltr"
        data-testid="kitchen-canvas-mount"
        className="absolute inset-0 w-full h-full"
        style={{ touchAction: 'none' }}
      />

      {/* Projected World-to-Screen Floating Station Badges (pointer-events-none, razor-sharp on all DPIs) */}
      <div
        dir="ltr"
        data-testid="kitchen-station-badges"
        className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
      >
        {stationBadges.map((badge) => (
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
            {badge.kind === 'fire' && (
              <div className="px-1.5 py-1 rounded-lg bg-[#7F1D1D]/95 border-2 border-[#FBBF24] shadow-[0_0_14px_rgba(239,68,68,0.85)] flex items-center gap-1 animate-pulse">
                <span className="text-xs leading-none" aria-hidden="true">🔥</span>
                <div className="w-10 h-2 rounded-full bg-[#450A0A] overflow-hidden">
                  <div
                    className="h-full bg-[#FB923C] transition-[width] duration-75"
                    style={{ width: `${Math.round((badge.progress ?? 1) * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {badge.kind === 'chop' && (
              <div className="px-1.5 py-1 rounded-lg bg-[#1F120A]/92 border border-[#10B981]/75 shadow-md flex items-center gap-1.5">
                <span className="text-xs leading-none" aria-hidden="true">🔪</span>
                <div className="w-11 h-2 rounded-full bg-[#3A2316] overflow-hidden">
                  <div
                    className="h-full bg-[#10B981] transition-[width] duration-75"
                    style={{ width: `${Math.round((badge.progress ?? 0) * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {badge.kind === 'cook' && (
              <div className="px-1.5 py-1 rounded-lg bg-[#1F120A]/92 border border-[#D4A23C]/80 shadow-md flex items-center gap-1.5">
                <span className="text-xs leading-none" aria-hidden="true">🔥</span>
                <div className="w-12 h-2 rounded-full bg-[#3A2316] overflow-hidden">
                  <div
                    className="h-full bg-[#10B981] transition-[width] duration-75"
                    style={{ width: `${Math.round((badge.progress ?? 0) * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {badge.kind === 'ready' && (
              <div className="w-7 h-7 rounded-full bg-[#059669] border-2 border-[#FEF08A] text-[#FFFDF9] text-sm font-black flex items-center justify-center shadow-[0_0_12px_rgba(16,185,129,0.75)] animate-bounce">
                ✓
              </div>
            )}

            {badge.kind === 'burning' && (
              <div className="px-1.5 py-1 rounded-lg bg-[#7F1D1D]/95 border-2 border-[#FBBF24] shadow-[0_0_14px_rgba(239,68,68,0.8)] flex items-center gap-1 animate-pulse">
                <span className="text-xs leading-none" aria-hidden="true">⚠️</span>
                <div className="w-10 h-2 rounded-full bg-[#450A0A] overflow-hidden">
                  <div
                    className="h-full bg-[#EF4444]"
                    style={{ width: `${Math.round((badge.progress ?? 0) * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {badge.kind === 'burnt' && (
              <div className="px-2 py-0.5 rounded-full bg-[#1C1917]/95 border border-[#EF4444]/85 text-[#FCA5A5] text-[11px] font-black shadow-md flex items-center gap-1">
                <span aria-hidden="true">🗑️</span>
                <span>{t.kitchenItemBurntLabel}</span>
              </div>
            )}

            {badge.kind === 'couscous_slots' && (
              <div className="px-1.5 py-0.5 rounded-lg bg-[#1F120A]/90 border border-[#D4A23C]/70 shadow-md flex items-center gap-1 text-[11px] font-black">
                <span
                  className={`px-1 rounded ${
                    badge.hasMeat
                      ? 'bg-[#059669] text-[#FFFDF9]'
                      : 'bg-[#3A2316] text-[#E2CCB0]/85'
                  }`}
                >
                  🥩{badge.hasMeat ? '✓' : ''}
                </span>
                <span
                  className={`px-1 rounded ${
                    badge.hasVeggies
                      ? 'bg-[#059669] text-[#FFFDF9]'
                      : 'bg-[#3A2316] text-[#E2CCB0]/85'
                  }`}
                >
                  🥕{badge.hasVeggies ? '✓' : ''}
                </span>
              </div>
            )}

            {badge.kind === 'wash' && (
              <div className="px-1.5 py-1 rounded-lg bg-[#0F292E]/95 border border-[#2DD4BF]/80 shadow-md flex items-center gap-1.5">
                <span className="text-[11px] font-black text-[#A7F3D0] whitespace-nowrap">
                  🫧×{badge.dirtyCount ?? 1}
                </span>
                {(badge.progress ?? 0) > 0 && (
                  <div className="w-10 h-2 rounded-full bg-[#134E4A] overflow-hidden">
                    <div
                      className="h-full bg-[#2DD4BF] transition-[width] duration-75"
                      style={{ width: `${Math.round((badge.progress ?? 0) * 100)}%` }}
                    />
                  </div>
                )}
              </div>
            )}

            {badge.kind === 'dirty_stack' && (
              <div className="px-1.5 py-0.5 rounded-full bg-[#3A2316]/95 border border-[#F59E0B]/75 text-[#FDE68A] text-[10px] font-black shadow-md">
                🍽️×{badge.dirtyCount ?? 1}
              </div>
            )}
          </div>
        ))}
      </div>

      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#2B1911]/95 text-[#FAF3E6] p-6 text-center">
          <p className="text-sm font-bold">{t.kitchenWebglRecovering}</p>
        </div>
      )}

      {/* World-Matched Top Perimeter HUD (Safe-Area Aware, Zero Overlap) */}
      <header className="pointer-events-none absolute top-0 inset-x-0 z-20 flex items-center justify-between gap-1.5 sm:gap-2 px-2 sm:px-4 pt-[max(8px,env(safe-area-inset-top))]">
        {/* Top-Start: Back Button + Compact Kitchen Title */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            data-testid="kitchen-back-to-lobby-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              stopAllKitchenLoops();
              onReturnToRoomMenu();
            }}
            aria-label={t.backToRoomMenu}
            className="h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl bg-[#24160E]/92 hover:bg-[#3A2316] border border-[#D4A23C]/50 text-[#FAF3E6] text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 shadow-[0_6px_18px_rgba(0,0,0,0.4)] cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-[#FCE588] rtl:rotate-180" />
            <span className="hidden md:inline">{t.backToRoomMenu}</span>
          </button>

          <div className="hidden sm:block px-2.5 py-1 rounded-xl bg-[#24160E]/90 border border-[#D4A23C]/40 shadow-[0_6px_18px_rgba(0,0,0,0.35)] min-w-0">
            <h1 className="text-xs sm:text-sm font-black text-[#FCE588] leading-tight truncate">
              {t.lobbyGameShortKitchen}
            </h1>
            <p className="text-[10px] font-bold text-[#E2CCB0]/85 leading-tight truncate">
              {map.name[lang]}
            </p>
          </div>
        </div>

        {/* Top-End: 180s Rush Clock + Live Score/Combo + 1★-3★ Gauge + Recipes + Mute */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Compact Rush Clock Pill */}
          <div
            data-testid="kitchen-rush-clock"
            className={`h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl border shadow-[0_6px_18px_rgba(0,0,0,0.4)] inline-flex items-center gap-1.5 font-black text-xs sm:text-sm tabular-nums whitespace-nowrap ${
              clockUrgent
                ? 'bg-[#7F1D1D]/95 border-[#FCA5A5] text-[#FEF2F2] animate-pulse'
                : clockWarn
                  ? 'bg-[#78350F]/95 border-[#FBBF24] text-[#FEF3C7]'
                  : 'bg-[#24160E]/92 border-[#D4A23C]/55 text-[#FCE588]'
            }`}
          >
            <span aria-hidden="true">⏱️</span>
            <span>{formatShiftClock(shiftTimeLeftSec)}</span>
          </div>

          {/* Live Score + Combo + 1★/2★/3★ Milestone Gauge */}
          <div
            data-testid="kitchen-score-gauge"
            className="h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl bg-[#24160E]/92 border border-[#D4A23C]/55 shadow-[0_6px_18px_rgba(0,0,0,0.4)] flex flex-col justify-center min-w-[98px] sm:min-w-[126px]"
          >
            <div className="flex items-center justify-between gap-1.5 leading-none">
              <span className="text-xs sm:text-sm font-black text-[#FCE588] tabular-nums whitespace-nowrap">
                {score}{' '}
                <span className="text-[10px] font-bold text-[#E2CCB0]/90">
                  {t.kitchenPointsShort}
                </span>
              </span>
              {comboStreak >= 2 ? (
                <span
                  data-testid="kitchen-combo-badge"
                  className="px-1.5 py-0.5 rounded-md bg-[#C2410C] text-[#FEF08A] text-[10px] font-black leading-none whitespace-nowrap"
                >
                  🔥×{comboStreak}
                </span>
              ) : (
                <div className="flex items-center gap-0.5 text-[10px] leading-none" aria-hidden="true">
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
            {/* Mini 1★ / 2★ / 3★ Progress Bar */}
            <div className="relative mt-1 h-1.5 w-full rounded-full bg-[#3A2316] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#D4A23C] via-[#FBBF24] to-[#10B981] transition-[width] duration-200"
                style={{ width: `${starProgressPct}%` }}
              />
              {/* 1★ (250/900 ≈ 28%) & 2★ (550/900 ≈ 61%) tick markers */}
              <span className="absolute top-0 bottom-0 left-[28%] w-px bg-[#24160E]/80" />
              <span className="absolute top-0 bottom-0 left-[61%] w-px bg-[#24160E]/80" />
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
            className="h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl bg-[#0F766E] hover:bg-[#115E59] border border-[#D4A23C]/60 text-[#FFFDF9] text-xs sm:text-sm font-black inline-flex items-center gap-1.5 shadow-[0_6px_18px_rgba(0,0,0,0.4)] cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="w-4 h-4 text-[#FCE588]" />
            <span className="hidden sm:inline">{t.kitchenRecipesBtnLabel}</span>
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
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#24160E]/92 hover:bg-[#3A2316] border border-[#D4A23C]/45 text-[#FCE588] flex items-center justify-center shadow-[0_6px_18px_rgba(0,0,0,0.35)] cursor-pointer shrink-0"
          >
            {localMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Row 2: Compact Animated Customer Order Ticket Strip (max 4 mobile / 5 desktop, zero overlap) */}
      <div
        data-testid="kitchen-order-strip"
        className="pointer-events-none absolute top-[52px] sm:top-[60px] inset-x-0 z-20 px-2 sm:px-4 flex items-start gap-1.5 sm:gap-2 overflow-hidden"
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
              className={`w-[86px] sm:w-[132px] shrink-0 rounded-xl bg-[#24160E]/92 border px-1.5 sm:px-2 py-1 sm:py-1.5 shadow-[0_8px_20px_rgba(0,0,0,0.45)] transition-transform ${
                isCritical
                  ? 'border-[#EF4444] ring-1 ring-[#EF4444]/80 animate-pulse'
                  : 'border-[#D4A23C]/60'
              }`}
            >
              {/* Dish Icon + Concise Localized Name */}
              <div className="flex items-center gap-1 min-w-0">
                <span className="text-sm sm:text-base leading-none shrink-0" aria-hidden="true">
                  {recipe.emoji}
                </span>
                <span className="text-[10px] sm:text-[11px] font-black text-[#FFFDF9] leading-tight truncate">
                  {getDishLabel(order.dishId, lang)}
                </span>
              </div>

              {/* Mini Visual Ingredient Recipe Pill (always LTR: ingredients -> appliance) */}
              <div
                dir="ltr"
                className="mt-1 px-1 py-0.5 rounded-md bg-[#160D08]/85 border border-[#D4A23C]/25 flex items-center justify-center gap-0.5 text-[10px] sm:text-[11px] leading-none whitespace-nowrap overflow-hidden"
              >
                {recipe.ingredients.map((ingId, idx) => {
                  const ing = KITCHEN_INGREDIENTS[ingId];
                  return (
                    <span key={ingId} className="inline-flex items-center">
                      {idx > 0 && (
                        <span className="text-[#D4A23C]/80 font-black mx-0.5 text-[9px]">+</span>
                      )}
                      <span>{ing.emoji}</span>
                      {ing.needsChop && <span className="text-[9px]">🔪</span>}
                    </span>
                  );
                })}
                <span className="text-[#D4A23C]/90 font-black mx-0.5 text-[9px]">→</span>
                <span>{appliance.emoji}</span>
              </div>

              {/* Live Patience Bar (Emerald >50% -> Amber 50-25% -> Pulsing Crimson <25%) */}
              <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#3A2316] overflow-hidden">
                <div
                  className={`h-full transition-[width] duration-150 ${barColor}`}
                  style={{ width: `${Math.round(ratio * 100)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Non-Blocking Center-Top Alert Stack: Fire Alert / Rush 30s / Serve Combo / Wrong Dish */}
      <div className="pointer-events-none absolute top-[122px] sm:top-[136px] inset-x-0 z-25 flex flex-col items-center gap-1.5 px-3">
        {activeFireCount > 0 && (
          <div
            data-testid="kitchen-fire-alert"
            className="px-3.5 py-1.5 rounded-full bg-[#991B1B]/95 border-2 border-[#FBBF24] text-[#FFFDF9] text-xs sm:text-sm font-black shadow-[0_10px_28px_rgba(220,38,38,0.55)] flex items-center gap-1.5 animate-pulse"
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
            className={`px-3.5 py-1.5 rounded-2xl border-2 text-xs sm:text-sm font-black shadow-[0_10px_28px_rgba(0,0,0,0.5)] flex items-center gap-1.5 ${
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
            className="px-4 py-1.5 rounded-2xl bg-[#065F46]/95 border-2 border-[#FCE588] text-[#FFFDF9] text-xs sm:text-sm font-black shadow-[0_10px_28px_rgba(0,0,0,0.5)] flex items-center gap-2 animate-bounce"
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

      {/* Energetic 3-2-1-GO! Launch Countdown Overlay */}
      {(matchPhase === 'ready' || showGoBanner) && (
        <div
          data-testid="kitchen-launch-countdown"
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
        >
          <div className="px-8 py-4 rounded-3xl bg-[#24160E]/90 border-2 border-[#FCE588] shadow-[0_16px_48px_rgba(0,0,0,0.65)] text-center">
            <span className="block text-5xl sm:text-6xl font-black text-[#FCE588] drop-shadow-[0_4px_12px_rgba(0,0,0,0.6)] tracking-tight">
              {showGoBanner ? t.kitchenGoBanner : countdownStep}
            </span>
          </div>
        </div>
      )}

      {/* Bottom Interactive Controls Layer (strictly dir="ltr" so joystick stays bottom-left & buttons stay bottom-right in Arabic RTL) */}
      <div
        dir="ltr"
        className="pointer-events-none absolute bottom-0 inset-x-0 z-20 flex items-end justify-between gap-2 px-3 sm:px-5 pb-4 sm:pb-5"
      >
        {/* Bottom-Left: Responsive Virtual Analog Joystick */}
        <div
          ref={joystickBaseRef}
          data-testid="kitchen-joystick"
          onPointerDown={handleJoystickPointerDown}
          onPointerMove={handleJoystickPointerMove}
          onPointerUp={handleJoystickPointerEnd}
          onPointerCancel={handleJoystickPointerEnd}
          onContextMenu={(e) => e.preventDefault()}
          style={{ touchAction: 'none' }}
          className="pointer-events-auto relative w-[104px] h-[104px] sm:w-[116px] sm:h-[116px] rounded-full bg-[#24160E]/80 border-2 border-[#D4A23C]/55 shadow-[0_10px_28px_rgba(0,0,0,0.5)] flex items-center justify-center shrink-0"
          aria-label="Movement joystick"
        >
          <div className="w-14 h-14 rounded-full border border-[#D4A23C]/25 pointer-events-none" />
          <div
            className="absolute w-11 h-11 rounded-full bg-[#D4A23C] border-2 border-[#FFF7E8] shadow-[0_4px_12px_rgba(0,0,0,0.5)] pointer-events-none transition-transform duration-75"
            style={{
              transform: `translate3d(${joyKnob.x}px, ${joyKnob.y}px, 0)`,
            }}
          />
        </div>

        {/* Bottom-Center: Compact Live Carry & Target Readout + Desktop Control Hint */}
        <div className="hidden sm:flex flex-col items-center gap-1.5 mb-1 max-w-lg min-w-0">
          {(heldInfo || targetLabel) && (
            <div
              dir={lang === 'ar' ? 'rtl' : 'ltr'}
              className="px-3.5 py-1.5 rounded-xl bg-[#24160E]/92 border border-[#D4A23C]/45 text-xs font-extrabold text-[#FAF3E6] flex items-center gap-2.5 shadow-[0_8px_20px_rgba(0,0,0,0.45)]"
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
          <p className="text-[11px] font-bold text-[#FAF3E6]/80 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] whitespace-nowrap">
            {t.kitchenControlsHint}
          </p>
        </div>

        {/* Bottom-Right Ergonomic 2-Button Thumb Cluster: Secondary Work (🔪/🫧/🧯) + Primary Take/Place (✋) */}
        <div className="pointer-events-auto flex flex-col items-end gap-1.5 shrink-0">
          {heldInfo && (
            <div
              dir={lang === 'ar' ? 'rtl' : 'ltr'}
              className="sm:hidden px-2.5 py-1 rounded-lg bg-[#24160E]/92 border border-[#D4A23C]/50 text-[11px] font-extrabold text-[#FCE588] whitespace-nowrap shadow-[0_4px_12px_rgba(0,0,0,0.45)]"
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
              className={`min-h-[68px] min-w-[68px] px-3 py-2 rounded-2xl border-2 text-[11px] sm:text-xs font-black shadow-[0_10px_28px_rgba(0,0,0,0.5)] transition-transform flex flex-col items-center justify-center gap-0.5 cursor-pointer select-none ${
                workBtnPressed ? 'scale-95' : ''
              } ${
                workContext === 'extinguish'
                  ? 'bg-[#0284C7] hover:bg-[#0369A1] border-[#E0F2FE] text-[#FFFDF9] shadow-[0_0_20px_rgba(56,189,248,0.65)]'
                  : workContext === 'chop'
                    ? 'bg-[#059669] hover:bg-[#047857] border-[#FCE588] text-[#FFFDF9] shadow-[0_0_18px_rgba(16,185,129,0.5)]'
                    : workContext === 'wash'
                      ? 'bg-[#0D9488] hover:bg-[#0F766E] border-[#99F6E4] text-[#FFFDF9] shadow-[0_0_18px_rgba(45,212,191,0.5)]'
                      : 'bg-[#2B1A10]/90 border-[#D4A23C]/40 text-[#E2CCB0]/85'
              }`}
            >
              <span className="text-xl leading-none" aria-hidden="true">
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
              className={`min-h-[68px] min-w-[68px] px-3.5 py-2 rounded-2xl border-2 text-[11px] sm:text-xs font-black shadow-[0_10px_28px_rgba(0,0,0,0.5)] active:scale-95 transition-transform flex flex-col items-center justify-center gap-0.5 cursor-pointer select-none ${
                targetTile
                  ? 'bg-[#C2410C] hover:bg-[#9A3412] border-[#FCE588] text-[#FFFDF9]'
                  : 'bg-[#3A2316]/90 border-[#D4A23C]/45 text-[#E2CCB0]'
              }`}
            >
              <span className="text-xl leading-none" aria-hidden="true">
                ✋
              </span>
              <span className="whitespace-nowrap leading-tight">{t.kitchenTakePlaceBtn}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 6-Dish Moroccan Recipe Quick-Peek Modal */}
      <KitchenRecipeModal open={recipesOpen} onClose={() => setRecipesOpen(false)} />

      {/* AAA Service End Debrief Overlay (0★–3★ sequential stars + 4-stat breakdown + Play Again) */}
      {matchPhase === 'ended' && (
        <KitchenEndOverlay
          score={score}
          servedCount={servedCount}
          expiredCount={expiredCount}
          firesExtinguished={firesExtinguished}
          muted={localMuted}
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
