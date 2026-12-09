import * as THREE from 'three';
import type { DishId } from './kitchenRecipes';
import type { KitchenMapDef } from './kitchenMap';
import { tileToWorld } from './kitchenMap';
import type { KitchenOrderTicket } from './kitchenEngine';
import { createCarryItemMesh } from './kitchenChefsAndItems';

export type CustomerLifecycleStage =
  | 'walking_in'
  | 'waiting'
  | 'leaving_happy'
  | 'leaving_angry';

export type CustomerMood = 'calm' | 'impatient' | 'furious';

export type CustomerHeadwear = 'fez' | 'headscarf' | 'straw_hat' | 'curly_hair' | 'parted_hair';

export interface CustomerAppearance {
  outfitHex: number;
  accentHex: number;
  skinHex: number;
  hairHex: number;
  headwear: CustomerHeadwear;
  headwearHex: number;
  style: 'djellaba' | 'caftan' | 'vest';
}

export interface CustomerBubbleDescriptor {
  id: string;
  worldX: number;
  worldY: number;
  worldZ: number;
  kind: 'order' | 'impatient' | 'furious' | 'happy' | 'angry_leave';
  dishId: DishId;
}

export interface CustomerActorState {
  orderId: string;
  dishId: DishId;
  queueSlot: number;
  stage: CustomerLifecycleStage;
  mood: CustomerMood;
  x: number;
  z: number;
  targetX: number;
  targetZ: number;
  yaw: number;
  patienceRatio: number;
  stageElapsed: number;
  waveTimer: number;
  hopTimer: number;
  appearance: CustomerAppearance;
}

export interface KitchenCustomerSimState {
  actors: CustomerActorState[];
  lastOrderIds: string[];
  lastServedCount: number;
  lastExpiredCount: number;
}

const CUSTOMER_APPEARANCES: readonly CustomerAppearance[] = [
  {
    outfitHex: 0x0f766e, // Moroccan Turquoise Djellaba
    accentHex: 0xf4c44e,
    skinHex: 0xeeb790,
    hairHex: 0x261811,
    headwear: 'fez',
    headwearHex: 0xb91c1c,
    style: 'djellaba',
  },
  {
    outfitHex: 0x881337, // Royal Burgundy Embroidered Caftan
    accentHex: 0xeab308,
    skinHex: 0xf2c19c,
    hairHex: 0x2b1912,
    headwear: 'headscarf',
    headwearHex: 0xfef3c7,
    style: 'caftan',
  },
  {
    outfitHex: 0x1d4ed8, // Majorelle Royal Blue Djellaba
    accentHex: 0xfbbf24,
    skinHex: 0xdca078,
    hairHex: 0x1e130e,
    headwear: 'parted_hair',
    headwearHex: 0x1e130e,
    style: 'djellaba',
  },
  {
    outfitHex: 0xd97706, // Warm Saffron Gold Vest & Tunic
    accentHex: 0xfef3c7,
    skinHex: 0xe6ab84,
    hairHex: 0x2f1c12,
    headwear: 'straw_hat',
    headwearHex: 0xe5c285,
    style: 'vest',
  },
  {
    outfitHex: 0xb4532a, // Marrakech Terracotta Caftan
    accentHex: 0xfde68a,
    skinHex: 0xf0be97,
    hairHex: 0x241610,
    headwear: 'curly_hair',
    headwearHex: 0x241610,
    style: 'caftan',
  },
  {
    outfitHex: 0x4d7c0f, // Atlas Olive Green Embroidered Vest
    accentHex: 0xf59e0b,
    skinHex: 0xd89c74,
    hairHex: 0x1b120d,
    headwear: 'fez',
    headwearHex: 0x991b1b,
    style: 'vest',
  },
] as const;

export function hashOrderIdToCustomerAppearance(orderId: string): CustomerAppearance {
  let h = 2166136261;
  for (let i = 0; i < orderId.length; i++) {
    h ^= orderId.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const idx = (h >>> 0) % CUSTOMER_APPEARANCES.length;
  return CUSTOMER_APPEARANCES[idx];
}

export function getCustomerMood(patienceRatio: number): CustomerMood {
  if (patienceRatio < 0.25) return 'furious';
  if (patienceRatio <= 0.5) return 'impatient';
  return 'calm';
}

export interface TerraceLayoutCoords {
  terraceStandX: number;
  terraceWalkX: number;
  entranceZ: number;
  exitZ: number;
  slotZCoords: number[];
}

/**
 * Computes exact deterministic world positions on the East Customer Terrace Walkway
 * right outside the open Serving Pass Archway so up to 5 customers stand cleanly spaced
 * without ever overlapping each other or walls.
 */
export function computeTerraceLayout(map: KitchenMapDef): TerraceLayoutCoords {
  const ts = map.tileSize;
  const halfW = (map.cols * ts) / 2;
  const halfD = (map.rows * ts) / 2;

  const passTiles = map.tiles.filter((t) => t.kind === 'serving_pass');
  let passCenterZ = 0;
  if (passTiles.length > 0) {
    let sumZ = 0;
    for (const pt of passTiles) {
      sumZ += tileToWorld(pt.col, pt.row, map.cols, map.rows, ts).z;
    }
    passCenterZ = sumZ / passTiles.length;
  }

  // Stand clearly in the open sunlit East terrace facing the Serving Pass counter
  const terraceStandX = halfW + 1.32;
  const terraceWalkX = halfW + 2.22;
  const entranceZ = halfD - 0.65;
  const exitZ = -halfD + 0.65;

  // 5 neatly spaced queue spots centered around the serving pass archway
  const offsets = [0, 1.15, -1.15, 2.25, -2.25];
  const minZ = -halfD + 1.3;
  const maxZ = halfD - 1.3;
  const slotZCoords = offsets.map((dz) => Math.max(minZ, Math.min(maxZ, passCenterZ + dz)));

  return {
    terraceStandX,
    terraceWalkX,
    entranceZ,
    exitZ,
    slotZCoords,
  };
}

export function createInitialCustomerSimState(): KitchenCustomerSimState {
  return {
    actors: [],
    lastOrderIds: [],
    lastServedCount: 0,
    lastExpiredCount: 0,
  };
}

const CUSTOMER_WALK_SPEED = 3.2;
const CUSTOMER_ANGRY_SPEED = 4.3;

function pickFreeQueueSlot(actors: readonly CustomerActorState[]): number {
  const used = new Set<number>();
  for (const a of actors) {
    if (a.stage === 'walking_in' || a.stage === 'waiting') {
      used.add(a.queueSlot);
    }
  }
  for (let i = 0; i < 5; i++) {
    if (!used.has(i)) return i;
  }
  return actors.length % 5;
}

/**
 * Pure deterministic step function driving all 4 Moroccan customer lifecycle stages
 * strictly from the already-synced `orders[]`, `servedCount`, and `expiredCount`!
 * Zero extra Firestore writes required — all 1–4P clients see identical customers.
 */
export function stepKitchenCustomers(
  state: KitchenCustomerSimState,
  orders: readonly KitchenOrderTicket[],
  servedCount: number,
  expiredCount: number,
  layout: TerraceLayoutCoords,
  dt: number,
): KitchenCustomerSimState {
  const safeDt = Math.max(0, Math.min(dt, 0.1));
  const servedDelta = Math.max(0, servedCount - state.lastServedCount);
  const expiredDelta = Math.max(0, expiredCount - state.lastExpiredCount);

  const activeOrderMap = new Map<string, KitchenOrderTicket>();
  for (const o of orders) {
    activeOrderMap.set(o.id, o);
  }

  let remainingServed = servedDelta;
  let remainingExpired = expiredDelta;

  const nextActors: CustomerActorState[] = [];

  // 1. Update existing actors & detect vanished orders (served vs expired)
  for (const prev of state.actors) {
    const a: CustomerActorState = { ...prev };
    const liveOrder = activeOrderMap.get(a.orderId);

    if (a.stage === 'walking_in' || a.stage === 'waiting') {
      if (liveOrder) {
        const ratio =
          liveOrder.maxPatienceSec > 0
            ? Math.max(0, Math.min(1, liveOrder.patienceSec / liveOrder.maxPatienceSec))
            : 1;
        a.patienceRatio = ratio;
        a.mood = getCustomerMood(ratio);
      } else {
        // Order left `orders[]`: decide happy pickup vs angry storm-off!
        let isHappy = false;
        if (remainingServed > 0 && remainingExpired === 0) {
          isHappy = true;
          remainingServed--;
        } else if (remainingExpired > 0 && remainingServed === 0) {
          isHappy = false;
          remainingExpired--;
        } else if (remainingServed > 0 && remainingExpired > 0) {
          // If both happened on same frame, expired orders had lowest patience
          if (a.patienceRatio <= 0.08) {
            isHappy = false;
            remainingExpired--;
          } else {
            isHappy = true;
            remainingServed--;
          }
        } else {
          // Reset/rematch fallback: if patience was near zero treat as angry, else despawn quietly
          isHappy = a.patienceRatio > 0.12 && servedCount > 0;
        }

        a.stage = isHappy ? 'leaving_happy' : 'leaving_angry';
        a.stageElapsed = 0;
        a.hopTimer = isHappy ? 0.52 : 0.45;
        a.targetX = layout.terraceWalkX;
        a.targetZ = isHappy ? layout.exitZ : layout.entranceZ;
        if (!isHappy) {
          a.mood = 'furious';
        }
      }
    }

    // Step movement & timers
    a.stageElapsed += safeDt;
    if (a.waveTimer > 0) a.waveTimer = Math.max(0, a.waveTimer - safeDt);
    if (a.hopTimer > 0) a.hopTimer = Math.max(0, a.hopTimer - safeDt);

    if (a.stage === 'walking_in') {
      const dx = a.targetX - a.x;
      const dz = a.targetZ - a.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= 0.08) {
        a.x = a.targetX;
        a.z = a.targetZ;
        a.yaw = -Math.PI / 2; // Face West directly into the Serving Pass archway!
        a.stage = 'waiting';
        a.stageElapsed = 0;
        a.waveTimer = 2.4; // Wave enthusiastically & pop dish icon bubble
      } else {
        const step = Math.min(dist, CUSTOMER_WALK_SPEED * safeDt);
        a.x += (dx / dist) * step;
        a.z += (dz / dist) * step;
        a.yaw = Math.atan2(dx, dz);
      }
    } else if (a.stage === 'waiting') {
      // Gently face West toward the Serving Pass counter
      a.yaw = -Math.PI / 2;
    } else if (a.stage === 'leaving_happy' || a.stage === 'leaving_angry') {
      // Brief celebratory hop or frustrated arms-up beat before walking away
      if (a.stageElapsed >= 0.38) {
        const speed = a.stage === 'leaving_angry' ? CUSTOMER_ANGRY_SPEED : CUSTOMER_WALK_SPEED;
        const dx = a.targetX - a.x;
        const dz = a.targetZ - a.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= 0.14 || a.stageElapsed > 6.5) {
          // Despawn cleanly off the terrace edge
          continue;
        }
        const step = Math.min(dist, speed * safeDt);
        a.x += (dx / dist) * step;
        a.z += (dz / dist) * step;
        a.yaw = Math.atan2(dx, dz);
      } else {
        a.yaw = -Math.PI / 2;
      }
    }

    nextActors.push(a);
  }

  // 2. Spawn new 3D customers for newly arrived orders
  const knownIds = new Set(nextActors.map((a) => a.orderId));
  const isInitialBootstrap = state.actors.length === 0 && state.lastOrderIds.length === 0;
  let spawnIdx = 0;
  for (const order of orders) {
    if (knownIds.has(order.id)) continue;
    const slot = pickFreeQueueSlot(nextActors);
    const targetZ = layout.slotZCoords[slot % layout.slotZCoords.length];
    const ratio =
      order.maxPatienceSec > 0
        ? Math.max(0, Math.min(1, order.patienceSec / order.maxPatienceSec))
        : 1;
    // Initial seeded customers walk briskly from mid-terrace so they arrive right as GO! flashes
    const startZ = isInitialBootstrap
      ? Math.min(layout.entranceZ - 0.35, targetZ + 1.65 + spawnIdx * 0.75)
      : layout.entranceZ + spawnIdx * 0.95;
    spawnIdx++;
    nextActors.push({
      orderId: order.id,
      dishId: order.dishId,
      queueSlot: slot,
      stage: 'walking_in',
      mood: getCustomerMood(ratio),
      x: isInitialBootstrap ? layout.terraceStandX + 0.45 : layout.terraceWalkX,
      z: startZ,
      targetX: layout.terraceStandX,
      targetZ,
      yaw: Math.PI, // Walking North along East terrace
      patienceRatio: ratio,
      stageElapsed: 0,
      waveTimer: 0,
      hopTimer: 0,
      appearance: hashOrderIdToCustomerAppearance(order.id),
    });
    knownIds.add(order.id);
  }

  return {
    actors: nextActors,
    lastOrderIds: orders.map((o) => o.id),
    lastServedCount: servedCount,
    lastExpiredCount: expiredCount,
  };
}

// =========================================================================
// 3D MOROCCAN CUSTOMER FIGURINE RIG (~1.55 WORLD UNITS TALL)
// =========================================================================

interface CustomerRig3D {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftFoot: THREE.Mesh;
  rightFoot: THREE.Mesh;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  happyMouth: THREE.Mesh;
  angryMouth: THREE.Mesh;
  skinMat: THREE.MeshStandardMaterial;
  baseSkinColor: THREE.Color;
  carryAnchor: THREE.Group;
  carriedDishMesh: THREE.Group | null;
  angerPuffs: THREE.Mesh[];
  happySparkles: THREE.Mesh[];
  updateVisual: (actor: CustomerActorState, elapsed: number, enableShadows: boolean) => void;
  dispose: () => void;
}

const _furiousFlushColor = new THREE.Color(0xe6655a);

function disposeTree(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh || child instanceof THREE.Line) {
      child.geometry?.dispose();
      const mat = child.material;
      if (Array.isArray(mat)) {
        for (const m of mat) m.dispose();
      } else if (mat) {
        mat.dispose();
      }
    }
  });
}

function buildMoroccanCustomerRig(
  appearance: CustomerAppearance,
  enableShadows: boolean,
  contactShadowMap: THREE.Texture,
): CustomerRig3D {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const setShadow = (mesh: THREE.Mesh) => {
    mesh.castShadow = enableShadows;
    mesh.receiveShadow = enableShadows;
    return mesh;
  };

  // Soft Gaussian ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.12, 1.12),
    new THREE.MeshBasicMaterial({
      map: contactShadowMap,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);

  const baseSkinColor = new THREE.Color(appearance.skinHex);
  const skinMat = new THREE.MeshStandardMaterial({
    color: appearance.skinHex,
    roughness: 0.58,
    metalness: 0.02,
  });
  const outfitMat = new THREE.MeshStandardMaterial({ color: appearance.outfitHex, roughness: 0.65 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: appearance.accentHex,
    roughness: 0.36,
    metalness: 0.38,
  });
  const tunicInnerMat = new THREE.MeshStandardMaterial({ color: 0xfbf4e6, roughness: 0.6 });
  const hairMat = new THREE.MeshStandardMaterial({ color: appearance.hairHex, roughness: 0.72 });
  const baboucheMat = new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.52 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x16110e, roughness: 0.12, metalness: 0.16 });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const blushMat = new THREE.MeshBasicMaterial({
    color: 0xe6847c,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });

  // Chunky Moroccan babouche slippers (proportioned for ~1.55 world units tall)
  const bootGeo = new THREE.CapsuleGeometry(0.105, 0.11, 6, 10);
  const leftFoot = setShadow(new THREE.Mesh(bootGeo, baboucheMat));
  leftFoot.rotation.x = Math.PI / 2;
  leftFoot.position.set(-0.145, 0.105, 0.04);
  root.add(leftFoot);

  const rightFoot = setShadow(new THREE.Mesh(bootGeo, baboucheMat));
  rightFoot.rotation.x = Math.PI / 2;
  rightFoot.position.set(0.145, 0.105, 0.04);
  root.add(rightFoot);

  // Flowing Moroccan Djellaba / Caftan / Embroidered Vest torso
  if (appearance.style === 'vest') {
    const baseTunic = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.58, 16), tunicInnerMat));
    baseTunic.position.y = 0.49;
    bodyGroup.add(baseTunic);

    const vest = setShadow(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.32, 0.38, 16, 1, false, -Math.PI * 0.78, Math.PI * 1.56),
        outfitMat,
      ),
    );
    vest.position.y = 0.58;
    bodyGroup.add(vest);
  } else {
    const robe = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.37, 0.62, 18), outfitMat));
    robe.position.y = 0.49;
    bodyGroup.add(robe);
  }

  // Embroidered sfifa front stripe & golden belt sash
  const sfifa = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.52, 0.05), accentMat);
  sfifa.position.set(0, 0.51, 0.295);
  bodyGroup.add(sfifa);

  if (appearance.style === 'caftan') {
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.315, 0.325, 0.075, 18), accentMat);
    belt.position.y = 0.48;
    bodyGroup.add(belt);
  }

  const shoulders = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.275, 14, 10), outfitMat));
  shoulders.scale.set(1.06, 0.55, 0.96);
  shoulders.position.y = 0.76;
  bodyGroup.add(shoulders);

  // Expressive oversized chibi head (radius ~0.325 -> total height ~1.55 world units)
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.11;
  bodyGroup.add(headGroup);

  const headSphere = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.325, 20, 16), skinMat));
  headSphere.scale.set(1.04, 0.96, 1.0);
  headGroup.add(headSphere);

  for (const side of [-1, 1]) {
    const ear = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), skinMat));
    ear.scale.set(0.65, 1, 0.85);
    ear.position.set(side * 0.325, -0.02, -0.01);
    headGroup.add(ear);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), eyeMat);
    eye.scale.set(0.88, 1.18, 0.58);
    eye.position.set(side * 0.122, 0.015, 0.295);
    headGroup.add(eye);

    const catchlight = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), catchlightMat);
    catchlight.position.set(side * 0.122 + 0.013, 0.038, 0.323);
    headGroup.add(catchlight);

    const blush = new THREE.Mesh(new THREE.CircleGeometry(0.052, 10), blushMat);
    blush.scale.set(1.25, 0.75, 1);
    blush.position.set(side * 0.184, -0.066, 0.286);
    blush.rotation.y = side * 0.45;
    headGroup.add(blush);
  }

  // Dynamic 3D Eyebrows (animated from friendly arc -> fierce V-frown when furious!)
  const browGeo = new THREE.BoxGeometry(0.115, 0.026, 0.026);
  const leftBrow = new THREE.Mesh(browGeo, hairMat);
  leftBrow.position.set(-0.122, 0.105, 0.296);
  headGroup.add(leftBrow);

  const rightBrow = new THREE.Mesh(browGeo, hairMat);
  rightBrow.position.set(0.122, 0.105, 0.296);
  headGroup.add(rightBrow);

  // Cute button nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), skinMat);
  nose.position.set(0, -0.035, 0.326);
  headGroup.add(nose);

  // Happy smile vs Furious grimace mouth
  const happyMouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.058, 0.011, 6, 12, Math.PI * 0.8),
    new THREE.MeshBasicMaterial({ color: 0x6b2f24 }),
  );
  happyMouth.position.set(0, -0.078, 0.306);
  happyMouth.rotation.z = Math.PI + Math.PI * 0.1;
  headGroup.add(happyMouth);

  const angryMouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.062, 0.014, 6, 12, Math.PI * 0.85),
    new THREE.MeshBasicMaterial({ color: 0x7f1d1d }),
  );
  angryMouth.position.set(0, -0.118, 0.306);
  angryMouth.rotation.z = Math.PI * 0.075;
  angryMouth.visible = false;
  headGroup.add(angryMouth);

  // Hair & Moroccan Headwear
  const hwMat = new THREE.MeshStandardMaterial({ color: appearance.headwearHex, roughness: 0.62 });
  if (appearance.headwear === 'headscarf') {
    const scarf = setShadow(
      new THREE.Mesh(new THREE.SphereGeometry(0.352, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.68), hwMat),
    );
    scarf.position.set(0, 0.02, -0.03);
    scarf.rotation.x = -0.25;
    headGroup.add(scarf);
    const scarfTrim = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.024, 6, 18), accentMat);
    scarfTrim.position.set(0, 0.04, 0.08);
    scarfTrim.rotation.x = 0.25;
    headGroup.add(scarfTrim);
  } else {
    const hairCap = setShadow(
      new THREE.Mesh(new THREE.SphereGeometry(0.338, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat),
    );
    hairCap.position.set(0, 0.025, -0.022);
    hairCap.rotation.x = -0.2;
    headGroup.add(hairCap);

    if (appearance.headwear === 'fez') {
      const fez = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.23, 0.26, 16), hwMat));
      fez.position.set(0, 0.36, -0.01);
      headGroup.add(fez);
      const tassel = new THREE.Mesh(
        new THREE.ConeGeometry(0.036, 0.13, 6),
        new THREE.MeshStandardMaterial({ color: 0x161413, roughness: 0.75 }),
      );
      tassel.position.set(0.21, 0.36, 0.02);
      headGroup.add(tassel);
    } else if (appearance.headwear === 'straw_hat') {
      const brim = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.47, 0.045, 18), hwMat));
      brim.position.set(0, 0.27, 0);
      headGroup.add(brim);
      const crown = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.2, 16), hwMat));
      crown.position.set(0, 0.37, 0);
      headGroup.add(crown);
      const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.265, 0.275, 0.048, 16), outfitMat);
      ribbon.position.set(0, 0.31, 0);
      headGroup.add(ribbon);
    } else if (appearance.headwear === 'curly_hair') {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const puff = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), hairMat));
        puff.position.set(Math.cos(a) * 0.24, 0.23, Math.sin(a) * 0.2 - 0.04);
        headGroup.add(puff);
      }
    } else {
      const bang = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), hairMat));
      bang.scale.set(1.6, 0.6, 0.72);
      bang.position.set(0, 0.2, 0.23);
      headGroup.add(bang);
    }
  }

  // Arms
  const buildArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.325, 0.7, 0.02);
    const sleeve = setShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.21, 6, 10), outfitMat));
    sleeve.position.y = -0.125;
    pivot.add(sleeve);
    const hand = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.076, 10, 8), skinMat));
    hand.position.set(0, -0.27, 0.03);
    pivot.add(hand);
    return pivot;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  bodyGroup.add(leftArm, rightArm);

  // Carry anchor in front of customer's outstretched hands for holding their 3D plated dish!
  const carryAnchor = new THREE.Group();
  carryAnchor.position.set(0, 0.66, 0.48);
  bodyGroup.add(carryAnchor);

  // Cartoon crimson anger steam puffs floating above furious/expired customer
  const angerPuffs: THREE.Mesh[] = [];
  const angerMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.85,
  });
  for (let i = 0; i < 3; i++) {
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.085, 0), angerMat);
    puff.visible = false;
    headGroup.add(puff);
    angerPuffs.push(puff);
  }

  // Joyful golden sparkles rising when served happily
  const happySparkles: THREE.Mesh[] = [];
  const sparkleMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), sparkleMat);
    sp.visible = false;
    headGroup.add(sp);
    happySparkles.push(sp);
  }

  let carriedDishMesh: THREE.Group | null = null;
  let carriedDishId: DishId | null = null;

  const updateVisual = (actor: CustomerActorState, elapsed: number, shadowsEnabled: boolean) => {
    root.position.set(actor.x, 0, actor.z);
    root.rotation.y = actor.yaw;

    const isWalking =
      actor.stage === 'walking_in' ||
      ((actor.stage === 'leaving_happy' || actor.stage === 'leaving_angry') &&
        actor.stageElapsed >= 0.38);

    // Attach 3D plated Moroccan dish into customer's hands the moment they are served!
    if (actor.stage === 'leaving_happy') {
      if (!carriedDishMesh || carriedDishId !== actor.dishId) {
        if (carriedDishMesh) {
          carryAnchor.remove(carriedDishMesh);
          disposeTree(carriedDishMesh);
        }
        carriedDishMesh = createCarryItemMesh(
          {
            id: `cust_dish_${actor.orderId}`,
            kind: 'plate',
            platedDishId: actor.dishId,
          },
          shadowsEnabled,
        );
        carriedDishMesh.scale.setScalar(1.12);
        carryAnchor.add(carriedDishMesh);
        carriedDishId = actor.dishId;
      }
    }

    // Dynamic skin flush (warm normal -> flushed crimson when furious!)
    const furiousFlush =
      actor.stage === 'leaving_angry'
        ? 0.58
        : actor.mood === 'furious'
          ? 0.45 + Math.sin(elapsed * 10) * 0.1
          : actor.mood === 'impatient'
            ? 0.14
            : 0;
    skinMat.color.copy(baseSkinColor).lerp(_furiousFlushColor, furiousFlush);

    // Dynamic 3D Eyebrows & Mouth expressions
    const isAngryFace = actor.stage === 'leaving_angry' || actor.mood === 'furious';
    const isImpatientFace = actor.stage === 'waiting' && actor.mood === 'impatient';
    if (isAngryFace) {
      // Sharp fierce V-frown!
      leftBrow.rotation.z = -0.44;
      rightBrow.rotation.z = 0.44;
      leftBrow.position.y = 0.085;
      rightBrow.position.y = 0.085;
      happyMouth.visible = false;
      angryMouth.visible = true;
    } else if (isImpatientFace) {
      leftBrow.rotation.z = -0.18;
      rightBrow.rotation.z = 0.18;
      leftBrow.position.y = 0.095;
      rightBrow.position.y = 0.095;
      happyMouth.visible = true;
      happyMouth.scale.set(0.85, 0.35, 1);
      angryMouth.visible = false;
    } else {
      leftBrow.rotation.z = 0.1;
      rightBrow.rotation.z = -0.1;
      leftBrow.position.y = 0.106;
      rightBrow.position.y = 0.106;
      happyMouth.visible = true;
      happyMouth.scale.set(1, 1, 1);
      angryMouth.visible = false;
    }

    // Body, foot, head, and arm animations per stage & mood
    if (actor.stage === 'leaving_happy') {
      // Joyful hop then cheerful walk carrying 3D plated dish in both hands!
      const hopArc =
        actor.hopTimer > 0 ? Math.sin((actor.hopTimer / 0.52) * Math.PI) * 0.38 : 0;
      const walkBob = isWalking ? Math.abs(Math.sin(elapsed * 10)) * 0.07 : 0;
      bodyGroup.position.y = hopArc + walkBob;
      bodyGroup.rotation.z = isWalking ? Math.sin(elapsed * 10) * 0.07 : 0;
      headGroup.rotation.z = Math.sin(elapsed * 6) * 0.06;
      headGroup.rotation.y = 0;

      // Both arms cradling the 3D plated dish proudly!
      leftArm.rotation.set(-1.12, 0.18, 0.12);
      rightArm.rotation.set(-1.12, -0.18, -0.12);
      const step = isWalking ? Math.sin(elapsed * 10) * 0.11 : 0;
      leftFoot.position.z = 0.04 + step;
      rightFoot.position.z = 0.04 - step;
    } else if (actor.stage === 'leaving_angry') {
      // Throws both hands up in frustration, shakes head sharply, then storms off fast!
      const stomp = Math.abs(Math.sin(elapsed * 16)) * 0.12;
      bodyGroup.position.y = stomp;
      bodyGroup.rotation.z = Math.sin(elapsed * 16) * 0.12;
      headGroup.rotation.y = Math.sin(elapsed * 22) * 0.28;
      headGroup.rotation.z = Math.sin(elapsed * 16) * 0.08;
      leftArm.rotation.set(-2.5 + Math.sin(elapsed * 20) * 0.35, 0, -0.32);
      rightArm.rotation.set(-2.5 - Math.sin(elapsed * 20) * 0.35, 0, 0.32);
      const step = isWalking ? Math.sin(elapsed * 16) * 0.14 : 0;
      leftFoot.position.z = 0.04 + step;
      rightFoot.position.z = 0.04 - step;
    } else if (actor.stage === 'walking_in') {
      // Cheerful waddling walk up the East terrace
      const bob = Math.abs(Math.sin(elapsed * 10.5)) * 0.08;
      const sway = Math.sin(elapsed * 10.5) * 0.08;
      bodyGroup.position.y = bob;
      bodyGroup.rotation.z = sway;
      headGroup.rotation.set(0, 0, -sway * 0.3);
      leftArm.rotation.set(Math.sin(elapsed * 10.5) * 0.45, 0, -0.1);
      rightArm.rotation.set(-Math.sin(elapsed * 10.5) * 0.45, 0, 0.1);
      const step = Math.sin(elapsed * 10.5) * 0.11;
      leftFoot.position.z = 0.04 + step;
      rightFoot.position.z = 0.04 - step;
    } else {
      // Waiting at the Serving Pass Archway!
      if (actor.waveTimer > 0 && actor.mood === 'calm') {
        // Enthusiastic arrival wave toward chef!
        bodyGroup.position.y = Math.abs(Math.sin(elapsed * 7)) * 0.07;
        bodyGroup.rotation.z = Math.sin(elapsed * 5) * 0.04;
        headGroup.rotation.set(0, Math.sin(elapsed * 4) * 0.08, 0);
        rightArm.rotation.set(-2.45, 0, 0.35 + Math.sin(elapsed * 15) * 0.42);
        leftArm.rotation.set(0, 0, -0.12);
        leftFoot.position.z = 0.04;
        rightFoot.position.z = 0.04;
      } else if (actor.mood === 'furious') {
        // Rapid angry stomping + waving both fists at the late chef!
        bodyGroup.position.y = Math.abs(Math.sin(elapsed * 15)) * 0.13;
        bodyGroup.rotation.z = Math.sin(elapsed * 15) * 0.11;
        headGroup.rotation.set(-0.08, Math.sin(elapsed * 18) * 0.16, Math.sin(elapsed * 15) * 0.06);
        leftArm.rotation.set(-2.15 + Math.sin(elapsed * 18) * 0.48, 0, -0.28);
        rightArm.rotation.set(-2.15 - Math.sin(elapsed * 18) * 0.48, 0, 0.28);
        leftFoot.position.y = 0.105 + Math.max(0, Math.sin(elapsed * 15)) * 0.08;
        rightFoot.position.y = 0.105 + Math.max(0, -Math.sin(elapsed * 15)) * 0.08;
      } else if (actor.mood === 'impatient') {
        // Rhythmic foot tapping + hands on hips / checking wrist
        bodyGroup.position.y = Math.abs(Math.sin(elapsed * 6.5)) * 0.03;
        bodyGroup.rotation.z = Math.sin(elapsed * 4.5) * 0.07;
        headGroup.rotation.set(0.05, Math.sin(elapsed * 3.5) * 0.14, 0);
        leftArm.rotation.set(-0.45, 0, -0.52);
        rightArm.rotation.set(-0.95, -0.35, 0.25); // Checking watch/wrist!
        leftFoot.position.y = 0.105;
        rightFoot.position.y = 0.105 + Math.max(0, Math.sin(elapsed * 11)) * 0.06;
      } else {
        // Calm cheerful idle bounce
        bodyGroup.position.y = Math.sin(elapsed * 3.2) * 0.028;
        bodyGroup.rotation.z = Math.sin(elapsed * 1.9) * 0.025;
        headGroup.rotation.set(0, Math.sin(elapsed * 1.8) * 0.1, 0);
        leftArm.rotation.set(0, 0, -0.1);
        rightArm.rotation.set(0, 0, 0.1);
        leftFoot.position.y = 0.105;
        rightFoot.position.y = 0.105;
      }
    }

    // Crimson anger puffs rising when furious or storming off!
    const showAngerPuffs = actor.stage === 'leaving_angry' || actor.mood === 'furious';
    for (let i = 0; i < angerPuffs.length; i++) {
      const p = angerPuffs[i];
      p.visible = showAngerPuffs;
      if (!showAngerPuffs) continue;
      const cyc = (elapsed * 1.9 + i * 0.33) % 1;
      const side = i === 1 ? -0.26 : i === 2 ? 0.26 : 0;
      p.position.set(side + Math.sin(elapsed * 7 + i) * 0.06, 0.44 + cyc * 0.56, 0.06);
      p.scale.setScalar((0.55 + cyc * 0.75) * (1 - cyc * 0.35));
      p.rotation.y = elapsed * 4 + i;
    }

    // Golden joyful sparkles when served happily!
    const showHappySparkles = actor.stage === 'leaving_happy' && actor.stageElapsed < 2.4;
    for (let i = 0; i < happySparkles.length; i++) {
      const sp = happySparkles[i];
      sp.visible = showHappySparkles;
      if (!showHappySparkles) continue;
      const a = (i / happySparkles.length) * Math.PI * 2 + elapsed * 3.5;
      const cyc = (elapsed * 1.5 + i * 0.25) % 1;
      sp.position.set(Math.cos(a) * 0.34, 0.42 + cyc * 0.58, Math.sin(a) * 0.34);
      sp.scale.setScalar(1 - cyc * 0.5);
      sp.rotation.y = elapsed * 5;
    }
  };

  return {
    root,
    bodyGroup,
    headGroup,
    leftArm,
    rightArm,
    leftFoot,
    rightFoot,
    leftBrow,
    rightBrow,
    happyMouth,
    angryMouth,
    skinMat,
    baseSkinColor,
    carryAnchor,
    carriedDishMesh,
    angerPuffs,
    happySparkles,
    updateVisual,
    dispose: () => {
      disposeTree(root);
    },
  };
}

export interface KitchenCustomerManager {
  group: THREE.Group;
  syncAndStep: (
    orders: readonly KitchenOrderTicket[],
    servedCount: number,
    expiredCount: number,
    elapsed: number,
    dt: number,
  ) => void;
  getBubbleDescriptors: () => CustomerBubbleDescriptor[];
  dispose: () => void;
}

export function createKitchenCustomerManager(
  map: KitchenMapDef,
  enableShadows: boolean,
  contactShadowMap: THREE.Texture,
): KitchenCustomerManager {
  const group = new THREE.Group();
  const layout = computeTerraceLayout(map);
  let simState = createInitialCustomerSimState();
  const rigs = new Map<string, CustomerRig3D>();

  const syncAndStep = (
    orders: readonly KitchenOrderTicket[],
    servedCount: number,
    expiredCount: number,
    elapsed: number,
    dt: number,
  ) => {
    simState = stepKitchenCustomers(simState, orders, servedCount, expiredCount, layout, dt);

    const aliveIds = new Set<string>();
    for (const actor of simState.actors) {
      aliveIds.add(actor.orderId);
      let rig = rigs.get(actor.orderId);
      if (!rig) {
        rig = buildMoroccanCustomerRig(actor.appearance, enableShadows, contactShadowMap);
        rigs.set(actor.orderId, rig);
        group.add(rig.root);
      }
      rig.updateVisual(actor, elapsed, enableShadows);
    }

    for (const [id, rig] of rigs.entries()) {
      if (!aliveIds.has(id)) {
        group.remove(rig.root);
        rig.dispose();
        rigs.delete(id);
      }
    }
  };

  const getBubbleDescriptors = (): CustomerBubbleDescriptor[] => {
    const out: CustomerBubbleDescriptor[] = [];
    for (const a of simState.actors) {
      if (a.stage === 'leaving_happy' && a.stageElapsed < 2.0) {
        out.push({
          id: a.orderId,
          worldX: a.x,
          worldY: 1.92,
          worldZ: a.z,
          kind: 'happy',
          dishId: a.dishId,
        });
      } else if (a.stage === 'leaving_angry' && a.stageElapsed < 2.2) {
        out.push({
          id: a.orderId,
          worldX: a.x,
          worldY: 1.92,
          worldZ: a.z,
          kind: 'angry_leave',
          dishId: a.dishId,
        });
      } else if (a.stage === 'waiting') {
        if (a.mood === 'furious') {
          out.push({
            id: a.orderId,
            worldX: a.x,
            worldY: 1.92,
            worldZ: a.z,
            kind: 'furious',
            dishId: a.dishId,
          });
        } else if (a.mood === 'impatient') {
          out.push({
            id: a.orderId,
            worldX: a.x,
            worldY: 1.92,
            worldZ: a.z,
            kind: 'impatient',
            dishId: a.dishId,
          });
        } else {
          out.push({
            id: a.orderId,
            worldX: a.x,
            worldY: 1.92,
            worldZ: a.z,
            kind: 'order',
            dishId: a.dishId,
          });
        }
      }
    }
    return out;
  };

  const dispose = () => {
    for (const rig of rigs.values()) {
      group.remove(rig.root);
      rig.dispose();
    }
    rigs.clear();
  };

  return {
    group,
    syncAndStep,
    getBubbleDescriptors,
    dispose,
  };
}
