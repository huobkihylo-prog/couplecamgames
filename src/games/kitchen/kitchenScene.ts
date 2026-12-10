import * as THREE from 'three';
import {
  isWalkableTileKind,
  tileKey,
  tileToWorld,
  type KitchenMapDef,
  type KitchenMapId,
  type KitchenTileDef,
} from './kitchenMap';
import type { IngredientId } from './kitchenRecipes';
import {
  getItemVisualSignature,
  type KitchenEngineState,
  type KitchenOrderTicket,
} from './kitchenEngine';
import { createKitchenTexturePack } from './kitchenTextures';
import {
  KITCHEN_CHEF_SLOT_THEMES,
  buildKitchenChefRig,
  createCarryItemMesh,
  getKitchenChefSlotTheme,
  type KitchenChefRig,
  type KitchenChefSlotTheme,
} from './kitchenChefsAndItems';
import {
  createKitchenCustomerManager,
  type CustomerBubbleDescriptor,
} from './kitchenCustomers';

export const KITCHEN_COUNTER_HEIGHT = 0.82;

export {
  KITCHEN_CHEF_SLOT_THEMES,
  buildKitchenChefRig,
  createCarryItemMesh,
  getKitchenChefSlotTheme,
  type KitchenChefRig,
  type KitchenChefSlotTheme,
};

export interface BuiltKitchenScene {
  root: THREE.Group;
  highlightGroup: THREE.Group;
  plateStackVisuals: Map<string, THREE.Group[]>;
  surfaceAnchors: Map<string, THREE.Group>;
  lanternFlames: THREE.Mesh[];
  steamPuffs: Array<{
    mesh: THREE.Mesh;
    tileKey: string;
    isMajmar: boolean;
    baseX: number;
    baseZ: number;
    phase: number;
    speed: number;
  }>;
  contactShadowMap: THREE.Texture;
  taginePatternMap: THREE.Texture;
  syncWorldItems: (world: KitchenEngineState) => void;
  syncCustomers: (
    orders: readonly KitchenOrderTicket[],
    servedCount: number,
    expiredCount: number,
    elapsed: number,
    dt: number,
  ) => void;
  getCustomerBubbles: () => CustomerBubbleDescriptor[];
  setTargetTile: (tile: KitchenTileDef | null) => void;
  emitChopFlecks: (col: number, row: number, ingredientId?: IngredientId) => void;
  emitWashBubbles: (col: number, row: number) => void;
  emitCo2Spray: (chefX: number, chefZ: number, chefYaw: number) => void;
  triggerFireOutSteam: (col: number, row: number) => void;
  triggerServeSparkle: (col: number, row: number) => void;
  triggerServeShake: () => void;
  updateAmbience: (elapsed: number, dt: number) => void;
  dispose: () => void;
}

export interface KitchenSceneAtmosphere {
  bgHex: number;
  fogDensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  keyColor: number;
  keyIntensity: number;
  hearthColor: number;
  hearthIntensity: number;
  rimColor: number;
  rimIntensity: number;
}

/**
 * Handcrafted warm atmospheric lighting & backdrop palettes for all 3 Moroccan kitchen dioramas
 * (strictly non-neon, warm sunlit Riad / velvet Jemaa twilight / candlelit Royal Palace).
 */
export function getKitchenSceneAtmosphere(mapId: KitchenMapId): KitchenSceneAtmosphere {
  if (mapId === 'jemaa_night') {
    return {
      bgHex: 0x16101e,
      fogDensity: 0.006,
      hemiSky: 0xffe0aa,
      hemiGround: 0x6b3e24,
      hemiIntensity: 0.85,
      keyColor: 0xffd89e,
      keyIntensity: 1.25,
      hearthColor: 0xff9230,
      hearthIntensity: 1.18,
      rimColor: 0xffb347,
      rimIntensity: 0.48,
    };
  }
  if (mapId === 'royal_wedding') {
    return {
      bgHex: 0x1a120e,
      fogDensity: 0.0052,
      hemiSky: 0xfff0d4,
      hemiGround: 0x85603a,
      hemiIntensity: 0.78,
      keyColor: 0xffecd0,
      keyIntensity: 1.08,
      hearthColor: 0xf5b841,
      hearthIntensity: 0.92,
      rimColor: 0x20967f,
      rimIntensity: 0.36,
    };
  }
  // Map #1 (`riad_kitchen`) — bright, crisp warm sunlit Marrakech diorama over rich studio backdrop (#1A120E)
  return {
    bgHex: 0x1a120e,
    fogDensity: 0.0052,
    hemiSky: 0xffe4b8,
    hemiGround: 0x8a5638,
    hemiIntensity: 0.88,
    keyColor: 0xffe6bd,
    keyIntensity: 1.32,
    hearthColor: 0xffa63a,
    hearthIntensity: 1.02,
    rimColor: 0xffca7a,
    rimIntensity: 0.42,
  };
}

function disposeObjectTree(obj: THREE.Object3D): void {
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

/**
 * Creates a rounded-rectangle closed TubeGeometry path for the warm golden-amber counter highlight.
 */
function createRoundedRectOutlineGeometry(
  width: number,
  depth: number,
  cornerRadius: number,
  tubeRadius: number,
): THREE.TubeGeometry {
  const hw = width / 2;
  const hd = depth / 2;
  const r = Math.min(cornerRadius, hw * 0.45, hd * 0.45);
  const pts: THREE.Vector3[] = [];
  const segsPerCorner = 5;

  const corners: Array<{ cx: number; cz: number; startAngle: number }> = [
    { cx: hw - r, cz: -hd + r, startAngle: -Math.PI / 2 },
    { cx: hw - r, cz: hd - r, startAngle: 0 },
    { cx: -hw + r, cz: hd - r, startAngle: Math.PI / 2 },
    { cx: -hw + r, cz: -hd + r, startAngle: Math.PI },
  ];

  for (const c of corners) {
    for (let i = 0; i <= segsPerCorner; i++) {
      const a = c.startAngle + (i / segsPerCorner) * (Math.PI / 2);
      pts.push(new THREE.Vector3(c.cx + Math.cos(a) * r, 0, c.cz + Math.sin(a) * r));
    }
  }
  const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.12);
  return new THREE.TubeGeometry(curve, 64, tubeRadius, 8, true);
}

/**
 * Builds an ornate pierced-brass hanging Moroccan lantern (`fanous`) with faceted lantern cage,
 * glowing amber candle core, bronze chain, and finial tip.
 */
function buildMoroccanHangingLantern(
  scale: number,
  chainLen: number,
  brassMat: THREE.Material,
  darkBronzeMat: THREE.Material,
  lanternFlames: THREE.Mesh[],
): THREE.Group {
  const g = new THREE.Group();

  const chain = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016 * scale, 0.016 * scale, chainLen, 6),
    darkBronzeMat,
  );
  chain.position.y = -chainLen / 2;
  g.add(chain);

  const bodyTopY = -chainLen;

  // Top pierced brass dome & finial
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.19 * scale, 0.22 * scale, 6), brassMat);
  cap.position.y = bodyTopY - 0.11 * scale;
  g.add(cap);

  // Glowing warm amber candle glass core
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffd773 });
  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12 * scale, 0.1 * scale, 0.3 * scale, 6),
    flameMat,
  );
  core.position.y = bodyTopY - 0.35 * scale;
  g.add(core);
  lanternFlames.push(core);

  // Faceted brass cage ribs around glowing core
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rib = new THREE.Mesh(
      new THREE.CylinderGeometry(0.013 * scale, 0.013 * scale, 0.32 * scale, 5),
      brassMat,
    );
    rib.position.set(
      Math.cos(a) * 0.155 * scale,
      bodyTopY - 0.35 * scale,
      Math.sin(a) * 0.155 * scale,
    );
    g.add(rib);
  }

  // Top & bottom ornate rings + bottom pendant tip
  const ringTop = new THREE.Mesh(new THREE.TorusGeometry(0.16 * scale, 0.02 * scale, 6, 6), brassMat);
  ringTop.rotation.x = Math.PI / 2;
  ringTop.position.y = bodyTopY - 0.2 * scale;
  g.add(ringTop);

  const ringBot = new THREE.Mesh(new THREE.TorusGeometry(0.138 * scale, 0.02 * scale, 6, 6), brassMat);
  ringBot.rotation.x = Math.PI / 2;
  ringBot.position.y = bodyTopY - 0.5 * scale;
  g.add(ringBot);

  const bottomTip = new THREE.Mesh(new THREE.ConeGeometry(0.12 * scale, 0.15 * scale, 6), brassMat);
  bottomTip.rotation.x = Math.PI;
  bottomTip.position.y = bodyTopY - 0.575 * scale;
  g.add(bottomTip);

  return g;
}

/**
 * Builds a carved Moroccan scalloped horseshoe arch (`gebs` white stucco or warm plaster)
 * for side walls and palace walls.
 */
function buildScallopedMoroccanArch(
  width: number,
  height: number,
  depth: number,
  archMat: THREE.Material,
  recessMat: THREE.Material | null,
  trimMat?: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();

  if (recessMat) {
    const backing = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.84, height * 0.86, depth * 0.42),
      recessMat,
    );
    backing.position.set(0, height * 0.44, -depth * 0.22);
    g.add(backing);
  }

  // Side jamb pillars
  const pillarW = width * 0.14;
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(pillarW, height * 0.66, depth), archMat);
    pillar.position.set(side * (width * 0.5 - pillarW * 0.5), height * 0.33, 0);
    g.add(pillar);

    if (trimMat) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(pillarW * 1.25, 0.07, depth * 1.1), trimMat);
      cap.position.set(side * (width * 0.5 - pillarW * 0.5), height * 0.64, 0);
      g.add(cap);
    }
  }

  // Upper lintel & scalloped horseshoe lobes
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(width, height * 0.16, depth), archMat);
  lintel.position.set(0, height * 0.92, 0);
  g.add(lintel);

  const archRadius = Math.min(width * 0.34, height * 0.36);
  const archCenterY = Math.min(height * 0.56, height * 0.84 - archRadius * 0.92);
  const lobeCount = 9;
  for (let i = 0; i < lobeCount; i++) {
    const t = i / (lobeCount - 1);
    const angle = -0.12 + t * (Math.PI + 0.24);
    const lx = Math.cos(angle) * archRadius;
    const ly = archCenterY + Math.sin(angle) * (archRadius * 0.88);
    const lobe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, depth * 0.92, 10),
      archMat,
    );
    lobe.rotation.x = Math.PI / 2;
    lobe.position.set(lx, ly, 0);
    g.add(lobe);
  }

  if (trimMat) {
    const topMolding = new THREE.Mesh(new THREE.BoxGeometry(width + 0.14, 0.08, depth * 1.15), trimMat);
    topMolding.position.set(0, height + 0.02, 0);
    g.add(topMolding);
  }
  return g;
}

/**
 * Builds a potted lush terracotta Mediterranean/Moroccan plant for cutaway wall alcoves & courtyards.
 */
function buildPottedMoroccanPlant(enableShadows: boolean, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25 * scale, 0.18 * scale, 0.36 * scale, 14),
    new THREE.MeshStandardMaterial({ color: 0xb95c34, roughness: 0.62 }),
  );
  pot.position.y = 0.18 * scale;
  pot.castShadow = enableShadows;
  g.add(pot);

  const potRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.25 * scale, 0.026 * scale, 8, 16),
    new THREE.MeshStandardMaterial({ color: 0xc86b42, roughness: 0.58 }),
  );
  potRim.rotation.x = Math.PI / 2;
  potRim.position.y = 0.36 * scale;
  g.add(potRim);

  const leafDark = new THREE.MeshStandardMaterial({ color: 0x266c3b, roughness: 0.58 });
  const leafLight = new THREE.MeshStandardMaterial({ color: 0x3b8f4d, roughness: 0.52 });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const blade = new THREE.Mesh(
      new THREE.SphereGeometry(0.16 * scale, 8, 7),
      i % 2 === 0 ? leafDark : leafLight,
    );
    blade.scale.set(0.56, 1.55, 0.32);
    blade.position.set(
      Math.cos(a) * 0.17 * scale,
      (0.54 + (i % 3) * 0.08) * scale,
      Math.sin(a) * 0.17 * scale,
    );
    blade.rotation.set(Math.sin(a) * 0.45, a, -Math.cos(a) * 0.45);
    g.add(blade);
  }
  return g;
}

/**
 * Builds the complete handcrafted Moroccan 3D Diorama Kitchen Scene for all 3 maps:
 *  - Map #1 (`riad_kitchen`): Handcrafted Marrakech Riad Diorama
 *  - Map #2 (`jemaa_night`): Jemaa el-Fna Night Market Open-Air Stalls Diorama
 *  - Map #3 (`royal_wedding`): Royal Moroccan Palace Banquet Kitchen Diorama
 */
export function buildRiadKitchenScene(
  map: KitchenMapDef,
  maxAnisotropy: number,
  enableShadows: boolean,
  maxFxParticles = 72,
): BuiltKitchenScene {
  const root = new THREE.Group();
  const isJemaa = map.theme === 'jemaa_night';
  const isRoyal = map.theme === 'royal_wedding';
  const isRiad = !isJemaa && !isRoyal;

  const texPack = createKitchenTexturePack(map, maxAnisotropy);
  const clonedTextures: THREE.Texture[] = [];
  const lanternFlames: THREE.Mesh[] = [];
  const steamPuffs: BuiltKitchenScene['steamPuffs'] = [];
  const plateStackVisuals = new Map<string, THREE.Group[]>();
  const dirtyReturnVisuals: THREE.Group[] = [];
  const washSinkDirtyVisuals: THREE.Group[] = [];
  const surfaceAnchors = new Map<string, THREE.Group>();
  const dynamicItemRoots = new Map<string, THREE.Group>();
  const dynamicItemSigs = new Map<string, string>();
  const decorPropsByTileKey = new Map<string, THREE.Object3D>();
  const majmarEmbers: THREE.Mesh[] = [];
  const activeCookingTileKeys = new Set<string>();

  const totalW = map.cols * map.tileSize;
  const totalD = map.rows * map.tileSize;
  const halfW = totalW / 2;
  const halfD = totalD / 2;
  const ts = map.tileSize;

  const toWorld = (col: number, row: number) =>
    tileToWorld(col, row, map.cols, map.rows, map.tileSize);

  const markShadow = (mesh: THREE.Mesh, cast = true, receive = true) => {
    mesh.castShadow = enableShadows && cast;
    mesh.receiveShadow = enableShadows && receive;
    return mesh;
  };

  // Shared Architectural & Furniture Materials
  const darkWalnutMat = new THREE.MeshStandardMaterial({
    color: isRoyal ? 0x6f4d30 : 0x4b2c1a,
    roughness: 0.6,
    metalness: 0.05,
  });
  const warmWoodCabinetMat = new THREE.MeshStandardMaterial({
    map: texPack.woodCabinetMap,
    bumpMap: texPack.woodCabinetBump,
    bumpScale: 0.026,
    roughness: isRoyal ? 0.56 : 0.65,
    metalness: 0.04,
  });
  const counterTopMat = new THREE.MeshStandardMaterial({
    map: texPack.counterTopMap,
    bumpMap: texPack.counterTopBump,
    bumpScale: isRoyal ? 0.008 : 0.02,
    roughness: isRoyal ? 0.24 : isJemaa ? 0.34 : 0.44,
    metalness: isJemaa ? 0.55 : isRoyal ? 0.08 : 0.04,
  });
  const wallPlasterMat = new THREE.MeshStandardMaterial({
    map: texPack.wallPlasterMap,
    bumpMap: texPack.wallPlasterBump,
    bumpScale: 0.032,
    roughness: 0.84,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9a63f,
    roughness: 0.2,
    metalness: 0.88,
  });
  const darkBronzeMat = new THREE.MeshStandardMaterial({
    color: 0x3b2c20,
    roughness: 0.42,
    metalness: 0.68,
  });
  const stainlessMat = new THREE.MeshStandardMaterial({
    color: 0xe2eaf2,
    roughness: 0.16,
    metalness: 0.88,
  });
  const castIronMat = new THREE.MeshStandardMaterial({
    color: 0x262423,
    roughness: 0.56,
    metalness: 0.74,
  });
  const brickOvenMat = new THREE.MeshStandardMaterial({
    map: texPack.brickOvenMap,
    bumpMap: texPack.brickOvenBump,
    bumpScale: 0.036,
    roughness: 0.78,
    metalness: 0.03,
  });
  const terracottaMat = new THREE.MeshStandardMaterial({
    color: 0xbd5d34,
    roughness: 0.56,
    metalness: 0.04,
  });
  const gebsWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf4ece0,
    roughness: 0.72,
  });
  const darkRecessMat = new THREE.MeshStandardMaterial({
    color: 0x2a1a12,
    roughness: 0.92,
  });

  // Helper: silky radial warm lantern wall halo plane
  const addLanternWallHalo = (x: number, y: number, z: number, radius: number, rotY = 0) => {
    const halo = new THREE.Mesh(
      new THREE.PlaneGeometry(radius * 2, radius * 2),
      new THREE.MeshBasicMaterial({
        map: texPack.lanternHaloMap,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: isJemaa ? 0.82 : 0.68,
      }),
    );
    halo.position.set(x, y, z);
    halo.rotation.y = rotY;
    root.add(halo);
  };

  // =========================================================================
  // 1. BOUNDED INTERIOR FLOOR + BOUNDED EAST CUSTOMER TERRACE + DIORAMA PLINTH
  //    (ZERO endless floor leaking outside the cutaway walls!)
  // =========================================================================
  const terraceW = 2.6 * ts; // ~3.64 world units bounded East customer promenade
  const plinthWallPad = 0.44;
  const plinthW = totalW + terraceW + plinthWallPad * 2;
  const plinthD = totalD + plinthWallPad * 2;
  const plinthCenterX = terraceW / 2;

  // Handcrafted dark-walnut miniature diorama base plinth strictly BELOW y=0 so floor textures shine cleanly!
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(plinthW, 0.72, plinthD),
    new THREE.MeshStandardMaterial({ color: 0x24140b, roughness: 0.78 }),
  );
  plinth.position.set(plinthCenterX, -0.44, 0);
  root.add(plinth);

  const plinthTrim = new THREE.Mesh(
    new THREE.BoxGeometry(plinthW + 0.14, 0.12, plinthD + 0.14),
    darkWalnutMat,
  );
  plinthTrim.position.set(plinthCenterX, -0.09, 0);
  root.add(plinthTrim);

  // Interior kitchen floor confined strictly inside the 14x10 walls
  const floorMesh = markShadow(
    new THREE.Mesh(
      new THREE.PlaneGeometry(totalW, totalD),
      new THREE.MeshStandardMaterial({
        map: texPack.floorMap,
        bumpMap: texPack.floorBump,
        bumpScale: isRoyal ? 0.01 : 0.032,
        roughness: isRoyal ? 0.28 : isJemaa ? 0.74 : 0.64,
        metalness: isRoyal ? 0.08 : 0.02,
      }),
    ),
    false,
    true,
  );
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = 0;
  root.add(floorMesh);

  // Bounded East Customer Terrace Walkway directly outside Col 13 where Moroccan customers stroll & queue!
  const terraceTex = texPack.floorMap.clone();
  terraceTex.needsUpdate = true;
  terraceTex.repeat.set(1.75, 4.4);
  clonedTextures.push(terraceTex);

  const terraceFloor = markShadow(
    new THREE.Mesh(
      new THREE.PlaneGeometry(terraceW, totalD + 0.4),
      new THREE.MeshStandardMaterial({
        map: terraceTex,
        bumpMap: texPack.floorBump,
        bumpScale: 0.018,
        color: isRoyal ? 0xf2e8d6 : isJemaa ? 0xc8a484 : 0xead0b6,
        roughness: isRoyal ? 0.32 : 0.72,
      }),
    ),
    false,
    true,
  );
  terraceFloor.rotation.x = -Math.PI / 2;
  terraceFloor.position.set(halfW + terraceW / 2 + 0.19, 0.002, 0);
  root.add(terraceFloor);

  // Clean architectural terrace edging & entrance/exit planters on far East border
  const terraceEastEdgeX = halfW + terraceW + 0.22;
  const terraceCurb = markShadow(
    new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, totalD + 0.56), darkWalnutMat),
  );
  terraceCurb.position.set(terraceEastEdgeX, 0.12, 0);
  root.add(terraceCurb);

  const terraceNorthCurb = markShadow(
    new THREE.Mesh(new THREE.BoxGeometry(terraceW + 0.36, 0.24, 0.24), darkWalnutMat),
  );
  terraceNorthCurb.position.set(halfW + terraceW / 2 + 0.19, 0.12, -halfD - 0.22);
  root.add(terraceNorthCurb);

  // Potted Moroccan courtyard palms framing North-East & South-East terrace corners (keeping walkway wide open!)
  for (const pz of [-halfD + 0.55, halfD - 0.55]) {
    const tPlant = buildPottedMoroccanPlant(enableShadows, 0.92);
    tPlant.position.set(terraceEastEdgeX - 0.48, 0, pz);
    root.add(tPlant);
  }

  // Soft baked counter & island contact AO overlay
  const floorAoPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(totalW, totalD),
    new THREE.MeshBasicMaterial({
      map: texPack.floorAoMap,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  floorAoPlane.rotation.x = -Math.PI / 2;
  floorAoPlane.position.y = 0.005;
  root.add(floorAoPlane);

  // Crisp Emerald & Ivory Geometric Mosaic Floor Border Strips
  const addFloorBorderStrip = (x: number, z: number, w: number, d: number, rotY = 0) => {
    const stripTex = texPack.zelligeBorderMap.clone();
    stripTex.needsUpdate = true;
    stripTex.wrapS = THREE.RepeatWrapping;
    stripTex.wrapT = THREE.RepeatWrapping;
    const len = Math.max(w, d);
    stripTex.repeat.set(Math.max(1, len / 0.85), 0.36);
    clonedTextures.push(stripTex);
    const stripMat = new THREE.MeshStandardMaterial({
      map: stripTex,
      roughness: 0.36,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(w, d), stripMat);
    strip.rotation.x = -Math.PI / 2;
    strip.rotation.z = rotY;
    strip.position.set(x, 0.009, z);
    strip.receiveShadow = enableShadows;
    root.add(strip);
  };

  const innerW = (map.cols - 2) * ts;
  const innerD = (map.rows - 2) * ts;
  const borderBand = 0.3;
  addFloorBorderStrip(0, -innerD / 2 + borderBand / 2, innerW, borderBand);
  addFloorBorderStrip(0, innerD / 2 - borderBand / 2, innerW, borderBand);
  addFloorBorderStrip(-innerW / 2 + borderBand / 2, 0, innerD, borderBand, Math.PI / 2);
  addFloorBorderStrip(innerW / 2 - borderBand / 2, 0, innerD, borderBand, Math.PI / 2);

  // Island / central counter base mosaic frames (exact per-map footprints)
  const addIslandMosaicFrame = (cMin: number, cMax: number, rMin: number, rMax: number) => {
    const wStart = toWorld(cMin, rMin);
    const wEnd = toWorld(cMax, rMax);
    const cx = (wStart.x + wEnd.x) / 2;
    const cz = (wStart.z + wEnd.z) / 2;
    const iw = (cMax - cMin + 1) * ts + 0.44;
    const id = (rMax - rMin + 1) * ts + 0.44;
    const bw = 0.24;
    addFloorBorderStrip(cx, cz - id / 2 + bw / 2, iw, bw);
    addFloorBorderStrip(cx, cz + id / 2 - bw / 2, iw, bw);
    addFloorBorderStrip(cx - iw / 2 + bw / 2, cz, id, bw, Math.PI / 2);
    addFloorBorderStrip(cx + iw / 2 - bw / 2, cz, id, bw, Math.PI / 2);
  };

  if (isRiad) {
    addIslandMosaicFrame(6, 7, 4, 5);
  } else if (isJemaa) {
    addIslandMosaicFrame(4, 5, 3, 3);
    addIslandMosaicFrame(8, 9, 6, 6);
  } else {
    addIslandMosaicFrame(6, 6, 3, 6);
  }

  // =========================================================================
  // 2. CUTAWAY DIORAMA WALLS, ZELLIGE DADO & PER-MAP ARCHITECTURAL FRAMING
  // =========================================================================
  const wallH = 3.55;
  const wallThick = 0.38;
  const northZ = -halfD - wallThick / 2;
  const westX = -halfW - wallThick / 2;
  const eastX = halfW + wallThick / 2;

  // North back wall
  const northWall = markShadow(
    new THREE.Mesh(new THREE.BoxGeometry(totalW + wallThick * 2, wallH, wallThick), wallPlasterMat),
    true,
    true,
  );
  northWall.position.set(0, wallH / 2, northZ);
  root.add(northWall);

  // North top dark-walnut cutaway molding cap
  const northCap = markShadow(
    new THREE.Mesh(
      new THREE.BoxGeometry(totalW + wallThick * 2 + 0.16, 0.16, wallThick + 0.16),
      darkWalnutMat,
    ),
  );
  northCap.position.set(0, wallH + 0.08, northZ);
  root.add(northCap);

  // West & East cutaway side walls topped with dark walnut capping rails
  const sideFullD = totalD + wallThick;
  const sideH = wallH * 0.9;
  const westWall = markShadow(
    new THREE.Mesh(new THREE.BoxGeometry(wallThick, sideH, sideFullD), wallPlasterMat),
    true,
    true,
  );
  westWall.position.set(westX, sideH / 2, 0);
  root.add(westWall);

  const westCap = markShadow(
    new THREE.Mesh(new THREE.BoxGeometry(wallThick + 0.14, 0.16, sideFullD + 0.14), darkWalnutMat),
  );
  westCap.position.set(westX, sideH + 0.08, 0);
  root.add(westCap);

  // Compute East Serving Pass opening span dynamically so ALL 3 maps feature a true OPEN archway
  // connecting chefs inside the kitchen directly to the animated Moroccan customers on the East terrace!
  const passTiles = map.tiles.filter((t) => t.kind === 'serving_pass');
  let passMinZ = -1.5;
  let passMaxZ = 1.5;
  if (passTiles.length > 0) {
    const zs = passTiles.map((pt) => toWorld(pt.col, pt.row).z);
    passMinZ = Math.min(...zs) - ts * 0.68;
    passMaxZ = Math.max(...zs) + ts * 0.68;
  }
  const passCenterZ = (passMinZ + passMaxZ) / 2;
  const passOpeningW = Math.max(2.6, passMaxZ - passMinZ);

  const eastNorthLen = Math.max(0.4, passMinZ - (-halfD - wallThick / 2));
  const eastNorthCenterZ = -halfD - wallThick / 2 + eastNorthLen / 2;
  const eastSouthLen = Math.max(0.4, halfD + wallThick / 2 - passMaxZ);
  const eastSouthCenterZ = passMaxZ + eastSouthLen / 2;

  // Low theatrical cutaway East parapet wall (`eastSideH = 1.48`) so the entire sunlit East Customer Terrace
  // AND every animated Moroccan customer are 100% visible from head to toe without wall occlusion!
  const eastSideH = 1.48;
  const eastWallN = markShadow(
    new THREE.Mesh(new THREE.BoxGeometry(wallThick, eastSideH, eastNorthLen), wallPlasterMat),
    true,
    true,
  );
  eastWallN.position.set(eastX, eastSideH / 2, eastNorthCenterZ);
  root.add(eastWallN);

  const eastWallS = markShadow(
    new THREE.Mesh(new THREE.BoxGeometry(wallThick, eastSideH, eastSouthLen), wallPlasterMat),
    true,
    true,
  );
  eastWallS.position.set(eastX, eastSideH / 2, eastSouthCenterZ);
  root.add(eastWallS);

  // Dark-walnut cutaway cap rails on the low East flanking parapet walls
  if (eastNorthLen > 0.35) {
    const eastCapN = markShadow(
      new THREE.Mesh(new THREE.BoxGeometry(wallThick + 0.12, 0.12, eastNorthLen + 0.08), darkWalnutMat),
    );
    eastCapN.position.set(eastX, eastSideH + 0.06, eastNorthCenterZ);
    root.add(eastCapN);
  }
  if (eastSouthLen > 0.35) {
    const eastCapS = markShadow(
      new THREE.Mesh(new THREE.BoxGeometry(wallThick + 0.12, 0.12, eastSouthLen + 0.08), darkWalnutMat),
    );
    eastCapS.position.set(eastX, eastSideH + 0.06, eastSouthCenterZ);
    root.add(eastCapS);
  }

  // Low counter-height backing knee-wall directly beneath the open Serving Pass counter window
  const eastPassBase = markShadow(
    new THREE.Mesh(
      new THREE.BoxGeometry(wallThick, KITCHEN_COUNTER_HEIGHT + 0.04, passOpeningW + 0.08),
      wallPlasterMat,
    ),
    true,
    true,
  );
  eastPassBase.position.set(eastX, (KITCHEN_COUNTER_HEIGHT + 0.04) / 2, passCenterZ);
  root.add(eastPassBase);

  // Elegant wooden Serving Pass sill shelf crowning the pass window so plated dishes pass smoothly to customers
  const passSill = markShadow(
    new THREE.Mesh(new THREE.BoxGeometry(wallThick + 0.24, 0.08, passOpeningW + 0.16), darkWalnutMat),
  );
  passSill.position.set(eastX + 0.04, KITCHEN_COUNTER_HEIGHT + 0.05, passCenterZ);
  root.add(passSill);

  // OPEN Carved Moroccan Scalloped Horseshoe Serving Pass Archway (flush & airy above the sill!)
  const passArchMat = isJemaa ? darkWalnutMat : gebsWhiteMat;
  const passArchTrim = isRoyal ? brassMat : isJemaa ? brassMat : darkWalnutMat;
  const openPassArch = buildScallopedMoroccanArch(
    passOpeningW + 0.22,
    1.52,
    wallThick + 0.04,
    passArchMat,
    null, // NULL = completely open archway so chefs & customers face each other directly!
    passArchTrim,
  );
  openPassArch.position.set(eastX, KITCHEN_COUNTER_HEIGHT + 0.04, passCenterZ);
  openPassArch.rotation.y = -Math.PI / 2;
  root.add(openPassArch);

  // Ultra-low beveled South foreground cutaway trim (height <= 0.08 so South counters & chefs stay 100% unobstructed)
  const southCurb = markShadow(
    new THREE.Mesh(new THREE.BoxGeometry(totalW + wallThick * 2 + 0.14, 0.08, 0.18), darkWalnutMat),
  );
  southCurb.position.set(0, 0.04, halfD + 0.12);
  root.add(southCurb);

  // Continuous Emerald & Ivory Zellige Backsplash Dado along North, West & low East cutaway parapet walls
  const addDadoPanel = (w: number, h: number, x: number, y: number, z: number, rotY: number) => {
    const tex = texPack.zelligeBorderMap.clone();
    tex.needsUpdate = true;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(Math.max(1, w / 2.05), h >= 0.9 ? 1.0 : 0.62);
    clonedTextures.push(tex);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.24, metalness: 0.08 });
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    panel.position.set(x, y, z);
    panel.rotation.y = rotY;
    panel.receiveShadow = enableShadows;
    root.add(panel);
  };

  addDadoPanel(totalW, 1.05, 0, 1.48, -halfD + 0.015, 0);
  addDadoPanel(totalD, 1.05, -halfW + 0.015, 1.48, 0, Math.PI / 2);
  if (eastNorthLen > 0.5) {
    addDadoPanel(eastNorthLen - 0.1, 0.54, halfW - 0.015, 1.19, eastNorthCenterZ, -Math.PI / 2);
  }
  if (eastSouthLen > 0.5) {
    addDadoPanel(eastSouthLen - 0.1, 0.54, halfW - 0.015, 1.19, eastSouthCenterZ, -Math.PI / 2);
  }

  // Subtle dark walnut trim strip capping top of backsplash dado
  const dadoTrimN = new THREE.Mesh(new THREE.BoxGeometry(totalW + 0.05, 0.065, 0.055), darkWalnutMat);
  dadoTrimN.position.set(0, 2.02, -halfD + 0.025);
  root.add(dadoTrimN);
  const dadoTrimW = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.065, totalD + 0.05), darkWalnutMat);
  dadoTrimW.position.set(-halfW + 0.025, 2.02, 0);
  root.add(dadoTrimW);
  if (eastNorthLen > 0.5) {
    const dadoTrimEN = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.055, eastNorthLen - 0.1),
      darkWalnutMat,
    );
    dadoTrimEN.position.set(halfW - 0.025, 1.46, eastNorthCenterZ);
    root.add(dadoTrimEN);
  }
  if (eastSouthLen > 0.5) {
    const dadoTrimES = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.055, eastSouthLen - 0.1),
      darkWalnutMat,
    );
    dadoTrimES.position.set(halfW - 0.025, 1.46, eastSouthCenterZ);
    root.add(dadoTrimES);
  }

  // =========================================================================
  // MAP-SPECIFIC ARCHITECTURAL DIORAMA DETAILS (ALL 3 MAPS)
  // =========================================================================
  if (isRiad) {
    // 1. North Overhead Dark-Cedar Pergola Beam + Carved Moorish Corner Corbels + 7 Short Rafters
    // Pushed strictly flush/behind the North wall line so Row 0 stoves, Pizza Oven & chefs are 100% unobstructed!
    const beamY = wallH + 0.32;
    const beamZ = -halfD - 0.12;
    const mainBeam = markShadow(
      new THREE.Mesh(new THREE.BoxGeometry(totalW + 0.6, 0.22, 0.24), darkWalnutMat),
    );
    mainBeam.position.set(0, beamY, beamZ);
    root.add(mainBeam);

    // 7 short perpendicular cedar rafters strictly above/behind North wall cap
    for (let i = 0; i < 7; i++) {
      const rx = -halfW + 1.35 + (i / 6) * (totalW - 2.7);
      const rafter = markShadow(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.16, 0.68), darkWalnutMat));
      rafter.position.set(rx, beamY + 0.14, -halfD - 0.22);
      root.add(rafter);
    }

    // Carved openwork Moorish arched corner corbels flush along North wall ends
    for (const side of [-1, 1]) {
      const corbelPost = markShadow(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.95, 0.2), darkWalnutMat));
      corbelPost.position.set(side * (halfW - 0.14), beamY - 0.52, beamZ);
      root.add(corbelPost);

      const corbelBrace = markShadow(new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.14, 0.16), darkWalnutMat));
      corbelBrace.position.set(side * (halfW - 0.44), beamY - 0.3, beamZ);
      corbelBrace.rotation.z = side * 0.62;
      root.add(corbelBrace);
    }

    // 5 Staggered Pierced-Brass Moroccan Lanterns tucked high along North wall (zero overlap over Row 0 stations!)
    const lanternSpecs = [
      { x: -5.65, scale: 0.98, chain: 0.24 },
      { x: -3.9, scale: 0.78, chain: 0.18 },
      { x: 0.0, scale: 1.06, chain: 0.26 },
      { x: 3.9, scale: 0.78, chain: 0.18 },
      { x: 5.65, scale: 0.98, chain: 0.24 },
    ];
    for (const ls of lanternSpecs) {
      const lantern = buildMoroccanHangingLantern(
        ls.scale,
        ls.chain,
        brassMat,
        darkBronzeMat,
        lanternFlames,
      );
      lantern.position.set(ls.x, beamY - 0.06, -halfD - 0.04);
      root.add(lantern);

      // Silky radial warm golden wall wash behind each hanging lantern
      addLanternWallHalo(ls.x, beamY - ls.chain - 0.34 * ls.scale, -halfD + 0.025, 1.32 * ls.scale);
    }

    // 2. West Cutaway Wall: Carved Cedar Mashrabiya Window + Exterior Emerald Qarmoud Roof + Courtyard Archway
    const mashGroup = new THREE.Group();
    mashGroup.position.set(-halfW + 0.04, 2.52, -0.5);
    mashGroup.rotation.y = Math.PI / 2;
    const frameW = 2.7;
    const frameH = 1.12;
    const windowRecess = new THREE.Mesh(
      new THREE.PlaneGeometry(frameW, frameH),
      new THREE.MeshBasicMaterial({ color: 0x3b2416 }),
    );
    mashGroup.add(windowRecess);
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(frameW + 0.16, 0.12, 0.14), darkWalnutMat);
    frameTop.position.set(0, frameH / 2 + 0.04, 0.04);
    const frameBot = new THREE.Mesh(new THREE.BoxGeometry(frameW + 0.22, 0.14, 0.18), darkWalnutMat);
    frameBot.position.set(0, -frameH / 2 - 0.04, 0.06);
    const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.12, frameH + 0.12, 0.14), darkWalnutMat);
    frameL.position.set(-frameW / 2 - 0.04, 0, 0.04);
    const frameR = new THREE.Mesh(new THREE.BoxGeometry(0.12, frameH + 0.12, 0.14), darkWalnutMat);
    frameR.position.set(frameW / 2 + 0.04, 0, 0.04);
    mashGroup.add(frameTop, frameBot, frameL, frameR);
    for (let i = -3; i <= 3; i++) {
      const slatV = new THREE.Mesh(new THREE.BoxGeometry(0.055, frameH, 0.06), darkWalnutMat);
      slatV.position.set(i * 0.35, 0, 0.03);
      mashGroup.add(slatV);
    }
    for (let j = -1; j <= 1; j++) {
      const slatH = new THREE.Mesh(new THREE.BoxGeometry(frameW, 0.055, 0.06), darkWalnutMat);
      slatH.position.set(0, j * 0.34, 0.03);
      mashGroup.add(slatH);
    }
    root.add(mashGroup);

    // Compact brass lantern hanging neatly beneath an iron arm extending from the Serving Pass archway lintel
    const armY = KITCHEN_COUNTER_HEIGHT + 1.54;
    const lanternArm = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.05, 0.05), darkBronzeMat);
    lanternArm.position.set(eastX + 0.34, armY, passCenterZ);
    root.add(lanternArm);
    const terraceLantern = buildMoroccanHangingLantern(0.76, 0.24, brassMat, darkBronzeMat, lanternFlames);
    terraceLantern.position.set(eastX + 0.62, armY - 0.02, passCenterZ);
    root.add(terraceLantern);

    // Handcrafted Moroccan pottery perched neatly along the top cap of the East South cutaway parapet
    const shelfGroup = new THREE.Group();
    shelfGroup.position.set(eastX, eastSideH + 0.12, Math.min(halfD - 1.35, passMaxZ + 1.85));
    const jug = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x1c7557, roughness: 0.25 }),
    );
    jug.scale.set(0.95, 1.35, 0.95);
    jug.position.set(0, 0.15, -0.55);
    shelfGroup.add(jug);

    const amphora = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.11, 0.34, 10),
      new THREE.MeshStandardMaterial({ color: 0xf0e4cf, roughness: 0.42 }),
    );
    amphora.position.set(0, 0.17, 0.05);
    shelfGroup.add(amphora);

    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.068, 0.18, 10), terracottaMat);
    cup.position.set(0, 0.09, 0.58);
    shelfGroup.add(cup);
    root.add(shelfGroup);
  } else if (isJemaa) {
    // =========================================================================
    // MAP #2 (`jemaa_night`): JEMAA EL-FNA NIGHT MARKET DIORAMA
    // Awnings, festoons & lanterns pushed cleanly behind/above North wall so Row 0 stays 100% unobstructed!
    // =========================================================================
    const beamY = wallH + 0.34;
    const beamZ = -halfD - 0.12;
    const pergolaBeam = markShadow(
      new THREE.Mesh(new THREE.BoxGeometry(totalW + 0.6, 0.2, 0.2), darkWalnutMat),
    );
    pergolaBeam.position.set(0, beamY, beamZ);
    root.add(pergolaBeam);

    // Scalloped crimson-and-saffron striped woven canvas market awnings crowning North back wall
    const crimsonCanvas = new THREE.MeshStandardMaterial({ color: 0xb92b27, roughness: 0.86 });
    const saffronCanvas = new THREE.MeshStandardMaterial({ color: 0xe69f24, roughness: 0.86 });
    const stripeCount = 16;
    const stripeW = totalW / stripeCount;
    for (let i = 0; i < stripeCount; i++) {
      const sx = -halfW + stripeW * (i + 0.5);
      const slat = markShadow(
        new THREE.Mesh(
          new THREE.BoxGeometry(stripeW - 0.01, 0.06, 0.86),
          i % 2 === 0 ? crimsonCanvas : saffronCanvas,
        ),
      );
      slat.position.set(sx, beamY + 0.14, -halfD - 0.34);
      slat.rotation.x = 0.22;
      root.add(slat);

      const tab = new THREE.Mesh(
        new THREE.CylinderGeometry(stripeW * 0.42, stripeW * 0.42, 0.05, 8),
        i % 2 === 0 ? crimsonCanvas : saffronCanvas,
      );
      tab.rotation.x = Math.PI / 2;
      tab.position.set(sx, beamY + 0.02, -halfD + 0.04);
      root.add(tab);
    }

    // Draped catenary glowing warm bazaar bulb strings high along North & outer side rims
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe082 });
    const cableMat = new THREE.MeshBasicMaterial({ color: 0x261a14 });
    const addBulbFestoon = (p0: THREE.Vector3, p1: THREE.Vector3, sag: number, count: number) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const p = new THREE.Vector3().lerpVectors(p0, p1, t);
        p.y -= Math.sin(t * Math.PI) * sag;
        pts.push(p);
        if (i > 0 && i < count) {
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.072, 8, 7), bulbMat);
          bulb.position.copy(p).add(new THREE.Vector3(0, -0.065, 0));
          root.add(bulb);
          lanternFlames.push(bulb);
        }
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.015, 5, false), cableMat);
      root.add(wire);
    };

    addBulbFestoon(
      new THREE.Vector3(-halfW + 0.3, beamY - 0.04, -halfD + 0.02),
      new THREE.Vector3(0, beamY - 0.04, -halfD + 0.02),
      0.34,
      8,
    );
    addBulbFestoon(
      new THREE.Vector3(0, beamY - 0.04, -halfD + 0.02),
      new THREE.Vector3(halfW - 0.3, beamY - 0.04, -halfD + 0.02),
      0.34,
      8,
    );
    addBulbFestoon(
      new THREE.Vector3(-halfW - 0.04, sideH + 0.12, -halfD + 0.8),
      new THREE.Vector3(-halfW - 0.04, sideH + 0.12, halfD - 0.8),
      0.42,
      9,
    );
    // Warm festoon draped cleanly along the outer terrace border posts on Jemaa el-Fna Night
    for (const pz of [-halfD + 0.9, halfD - 0.9]) {
      const post = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.55, 8), darkWalnutMat));
      post.position.set(terraceEastEdgeX - 0.12, 1.275, pz);
      root.add(post);
    }
    addBulbFestoon(
      new THREE.Vector3(terraceEastEdgeX - 0.12, 2.48, -halfD + 0.9),
      new THREE.Vector3(terraceEastEdgeX - 0.12, 2.48, halfD - 0.9),
      0.42,
      8,
    );

    // 5 Brass bazaar lanterns tucked high along North wall + silky golden wall halos
    for (const lx of [-6.0, -3.0, 0, 3.0, 6.0]) {
      const sc = lx === 0 ? 1.05 : 0.86;
      const lantern = buildMoroccanHangingLantern(sc, 0.24, brassMat, darkBronzeMat, lanternFlames);
      lantern.position.set(lx, beamY - 0.04, -halfD - 0.04);
      root.add(lantern);
      addLanternWallHalo(lx, beamY - 0.28 - 0.34 * sc, -halfD + 0.025, 1.38 * sc);
    }

    // Colorful sculpted Moroccan Spice Pyramids on West wall shelf + glowing terrace brazier
    const spiceColors = [0xf5b31a, 0xc92a2a, 0xd47b1e, 0x2b7a4b];
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 2.2), darkWalnutMat);
    ledge.position.set(-halfW + 0.2, 2.38, -1.0);
    root.add(ledge);
    for (let i = 0; i < 4; i++) {
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.11, 0.11, 10), terracottaMat);
      bowl.position.set(-halfW + 0.2, 2.48, -1.75 + i * 0.5);
      root.add(bowl);
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.145, 0.24, 12),
        new THREE.MeshStandardMaterial({ color: spiceColors[i], roughness: 0.9 }),
      );
      cone.position.set(-halfW + 0.2, 2.64, -1.75 + i * 0.5);
      root.add(cone);
    }

    // Glowing brass night-market brazier on East terrace beside Serving Pass
    const stand = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.72, 12), darkBronzeMat));
    stand.position.set(terraceEastEdgeX - 0.52, 0.36, -halfD + 2.1);
    root.add(stand);
    const ember = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshBasicMaterial({ color: 0xff7b22 }),
    );
    ember.position.set(terraceEastEdgeX - 0.52, 0.7, -halfD + 2.1);
    root.add(ember);
    majmarEmbers.push(ember);
  } else {
    // =========================================================================
    // MAP #3 (`royal_wedding`): ROYAL MOROCCAN PALACE BANQUET DIORAMA
    // =========================================================================
    // Ornate carved white gebs horseshoe palace arches across North wall + brushed 24K gold trim
    for (let i = -2; i <= 2; i++) {
      const arch = buildScallopedMoroccanArch(3.15, 2.32, 0.26, gebsWhiteMat, darkRecessMat, brassMat);
      arch.position.set(i * 3.65, 1.08, -halfD + 0.08);
      root.add(arch);
    }
    // Decorative palace arch on West cutaway wall (East wall already has the open Serving Pass horseshoe arch!)
    const westSideArch = buildScallopedMoroccanArch(2.8, 2.15, 0.24, gebsWhiteMat, darkRecessMat, brassMat);
    westSideArch.position.set(-halfW + 0.05, 1.0, -0.2);
    westSideArch.rotation.y = Math.PI / 2;
    root.add(westSideArch);

    // 5 Golden Royal Chandelier Lanterns tucked high along North wall (zero Row 0 occlusion!)
    const palaceBeam = markShadow(new THREE.Mesh(new THREE.BoxGeometry(totalW + 0.5, 0.2, 0.22), brassMat));
    palaceBeam.position.set(0, wallH + 0.32, -halfD - 0.12);
    root.add(palaceBeam);

    for (const lx of [-6.0, -3.0, 0, 3.0, 6.0]) {
      const sc = lx === 0 ? 1.08 : 0.88;
      const lantern = buildMoroccanHangingLantern(sc, 0.24, brassMat, brassMat, lanternFlames);
      lantern.position.set(lx, wallH + 0.24, -halfD - 0.04);
      root.add(lantern);
      addLanternWallHalo(lx, wallH - 0.08 - 0.32 * sc, -halfD + 0.03, 1.36 * sc);
    }

    // Golden conical Moroccan Taifor banquet domes & ruby floral pedestals framing East terrace
    const rubyMat = new THREE.MeshStandardMaterial({ color: 0x9f1239, roughness: 0.5 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x146b52, roughness: 0.5 });
    for (const tz of [-halfD + 2.0, halfD - 2.0]) {
      const pedestal = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.88, 14), gebsWhiteMat));
      pedestal.position.set(terraceEastEdgeX - 0.48, 0.44, tz);
      root.add(pedestal);
      const taifor = markShadow(new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.48, 16), brassMat));
      taifor.position.set(terraceEastEdgeX - 0.48, 1.12, tz);
      root.add(taifor);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), brassMat);
      finial.position.set(terraceEastEdgeX - 0.48, 1.4, tz);
      root.add(finial);
    }

    // Ruby rose floral urn on West wall
    const urn = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.15, 0.3, 12), brassMat);
    urn.position.set(-halfW + 0.24, 2.42, 3.2);
    root.add(urn);
    for (let b = 0; b < 5; b++) {
      const a = (b / 5) * Math.PI * 2;
      const rose = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 7), b % 2 === 0 ? rubyMat : leafMat);
      rose.position.set(-halfW + 0.24 + Math.cos(a) * 0.1, 2.64, 3.2 + Math.sin(a) * 0.1);
      root.add(rose);
    }
  }

  // =========================================================================
  // 3. COUNTERS, RECESSED CABINET DOORS, OPEN ISLAND PLATE CUBBIES & STATIONS
  // =========================================================================
  const solidSet = new Set<string>();
  for (const tile of map.tiles) {
    if (!isWalkableTileKind(tile.kind)) solidSet.add(tileKey(tile.col, tile.row));
  }

  const counterGeo = new THREE.BoxGeometry(ts - 0.03, KITCHEN_COUNTER_HEIGHT - 0.09, ts - 0.03);
  const topGeo = new THREE.BoxGeometry(ts + 0.02, 0.095, ts + 0.02);
  const toeKickGeo = new THREE.BoxGeometry(ts - 0.14, 0.12, ts - 0.14);
  const doorFrameMat = new THREE.MeshStandardMaterial({
    color: isRoyal ? 0x12644e : 0x5c381e,
    roughness: 0.66,
  });
  const doorKnobMat = new THREE.MeshStandardMaterial({
    color: isRoyal ? 0xe0b246 : 0xc9933b,
    roughness: 0.36,
    metalness: 0.68,
  });

  const addCabinetDoorDetail = (parent: THREE.Group, dx: number, dz: number, rotY: number) => {
    const door = new THREE.Mesh(new THREE.BoxGeometry(ts * 0.76, 0.46, 0.032), doorFrameMat);
    door.position.set(dx, 0.39, dz);
    door.rotation.y = rotY;
    parent.add(door);

    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), doorKnobMat);
    knob.position.set(
      dx + Math.sin(rotY) * 0.032 + Math.cos(rotY) * 0.22,
      0.44,
      dz + Math.cos(rotY) * 0.032 - Math.sin(rotY) * 0.22,
    );
    parent.add(knob);
  };

  const addOpenPlateCubby = (parent: THREE.Group) => {
    const cubbyBack = new THREE.Mesh(new THREE.BoxGeometry(ts * 0.78, 0.44, 0.08), darkRecessMat);
    cubbyBack.position.set(0, 0.38, ts * 0.44);
    parent.add(cubbyBack);

    const midShelf = new THREE.Mesh(new THREE.BoxGeometry(ts * 0.78, 0.045, 0.22), darkWalnutMat);
    midShelf.position.set(0, 0.38, ts * 0.42);
    parent.add(midShelf);

    const plateMat = new THREE.MeshStandardMaterial({ color: 0xfbf7ef, roughness: 0.16 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x1d4e89, roughness: 0.35 });
    for (const sx of [-0.26, 0.26]) {
      for (let p = 0; p < 4; p++) {
        const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.024, 12), plateMat);
        pl.position.set(sx, 0.19 + p * 0.03, ts * 0.44);
        parent.add(pl);
        if (p === 3) {
          const r = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.008, 6, 14), rimMat);
          r.rotation.x = Math.PI / 2;
          r.position.set(sx, 0.205 + p * 0.03, ts * 0.44);
          parent.add(r);
        }
      }
    }
  };

  // Oversized 1.5x stylized vivid 3D produce overflowing dramatically above wooden slatted crates!
  const buildCrateContents = (kind: KitchenTileDef['kind']): THREE.Group => {
    const content = new THREE.Group();
    if (kind === 'crate_veggies') {
      const carrotMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.42 });
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.46 });
      const zucMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.38 });
      const redPepMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.28 });
      const yelPepMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 });
      const scallionWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });

      // 6 chunky bright-orange tapered 3D carrots with lush green leafy tops
      for (let i = 0; i < 6; i++) {
        const col = i % 3;
        const layer = Math.floor(i / 3);
        const c = markShadow(new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.42, 9), carrotMat));
        c.position.set(-0.24 + col * 0.16, 0.24 + layer * 0.11, 0.22 - col * 0.06 - layer * 0.14);
        c.rotation.set(0.18 + layer * 0.12, col * 0.32, Math.PI / 2.25);
        content.add(c);
        const top = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.18, 7), leafMat);
        top.position.set(-0.43 + col * 0.16, 0.28 + layer * 0.11, 0.22 - col * 0.06 - layer * 0.14);
        top.rotation.z = -Math.PI / 2.1;
        content.add(top);
      }
      // Glossy emerald zucchinis
      for (let i = 0; i < 3; i++) {
        const z = markShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.3, 6, 8), zucMat));
        z.position.set(0.14 - i * 0.14, 0.25 + (i % 2) * 0.08, -0.22 + i * 0.08);
        z.rotation.set(0.12, 0.35 - i * 0.25, Math.PI / 2);
        content.add(z);
      }
      // Bright red & yellow bell peppers / tomatoes + green scallions
      const rp = markShadow(new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), redPepMat));
      rp.position.set(0.28, 0.31, 0.15);
      const yp = markShadow(new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), yelPepMat));
      yp.position.set(-0.04, 0.35, -0.02);
      const rp2 = markShadow(new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 9), redPepMat));
      rp2.position.set(0.22, 0.32, -0.2);
      content.add(rp, yp, rp2);
      for (let s = 0; s < 2; s++) {
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.44, 7), leafMat);
        stem.rotation.set(0.2, 0.25 * s, Math.PI / 2.4);
        stem.position.set(0.08, 0.38, 0.26 - s * 0.08);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 7, 7), scallionWhite);
        bulb.position.set(-0.12, 0.35, 0.26 - s * 0.08);
        content.add(stem, bulb);
      }
    } else if (kind === 'crate_dough') {
      // 4 plump overflowing cream-ivory 3D dough balls
      const doughMat = new THREE.MeshStandardMaterial({ color: 0xfaf0d7, roughness: 0.72 });
      const pos: Array<[number, number, number]> = [
        [-0.22, 0.24, -0.2],
        [0.22, 0.24, -0.2],
        [-0.22, 0.26, 0.2],
        [0.22, 0.26, 0.2],
      ];
      for (const [x, y, z] of pos) {
        const b = markShadow(new THREE.Mesh(new THREE.SphereGeometry(0.215, 14, 10), doughMat));
        b.scale.set(1.08, 0.78, 1.08);
        b.position.set(x, y, z);
        content.add(b);
      }
    } else if (kind === 'crate_mint_tea') {
      // Lush overflowing mound of 16 layered bright emerald 3D mint leaves
      const m1 = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.48 });
      const m2 = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.44 });
      const m3 = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.46 });
      for (let i = 0; i < 16; i++) {
        const a = i * 1.18;
        const r = i < 4 ? 0.1 : i < 10 ? 0.24 : 0.33;
        const mat = i % 3 === 0 ? m1 : i % 3 === 1 ? m2 : m3;
        const leaf = markShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.145, 1), mat));
        leaf.scale.set(1.25, 0.72, 0.96);
        leaf.position.set(Math.cos(a) * r, 0.24 + (i % 4) * 0.055, Math.sin(a) * r);
        leaf.rotation.set(0.2 * (i % 3), a, 0.15);
        content.add(leaf);
      }
    } else if (kind === 'crate_meat') {
      // 3 thick crimson-red 3D steaks with crisp white fat marbling & bone ring
      const meatMat = new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.4 });
      const boneMat = new THREE.MeshStandardMaterial({ color: 0xfff7ed, roughness: 0.44 });
      for (let i = 0; i < 3; i++) {
        const sx = (i - 1) * 0.22;
        const sy = 0.22 + (i % 2) * 0.08;
        const sz = i === 1 ? -0.15 : 0.14;
        const cut = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.205, 0.11, 14), meatMat));
        cut.scale.set(1.18, 1, 0.86);
        cut.position.set(sx, sy, sz);
        content.add(cut);
        const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.118, 10), boneMat);
        bone.position.set(sx + 0.07, sy + 0.005, sz);
        content.add(bone);
        const marble = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.018, 0.028), boneMat);
        marble.position.set(sx - 0.04, sy + 0.054, sz + 0.03);
        marble.rotation.y = 0.45 + i * 0.4;
        content.add(marble);
      }
    } else if (kind === 'crate_chicken') {
      // 4 plump golden-peach 3D drumsticks with crisp white knobby bone tips
      const chMat = new THREE.MeshStandardMaterial({ color: 0xf0b97d, roughness: 0.44 });
      const boneMat = new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.42 });
      const spots: Array<[number, number, number, number]> = [
        [-0.22, 0.23, -0.18, 0.35],
        [0.14, 0.24, -0.16, -0.4],
        [-0.18, 0.28, 0.18, 0.8],
        [0.18, 0.3, 0.16, -0.85],
      ];
      for (const [cx, cy, cz, ry] of spots) {
        const dGrp = new THREE.Group();
        dGrp.position.set(cx, cy, cz);
        dGrp.rotation.y = ry;
        const drum = markShadow(new THREE.Mesh(new THREE.SphereGeometry(0.165, 12, 10), chMat));
        drum.scale.set(1.32, 0.82, 0.92);
        dGrp.add(drum);
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.19, 8), boneMat);
        shaft.rotation.z = Math.PI / 2;
        shaft.position.set(0.2, 0, 0);
        dGrp.add(shaft);
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), boneMat);
        knob.position.set(0.29, 0, 0);
        dGrp.add(knob);
        content.add(dGrp);
      }
    } else if (kind === 'crate_tea_seeds') {
      // Ornate emerald-and-gold Moroccan gunpowder tea canisters + rolled green tea pearl mound
      const tinMat = new THREE.MeshStandardMaterial({ color: 0x0f6b4b, roughness: 0.32, metalness: 0.38 });
      const pearlMat = new THREE.MeshStandardMaterial({ color: 0x2f5e35, roughness: 0.65 });
      for (const [tx, tz, h] of [
        [-0.22, -0.14, 0.38],
        [0.2, -0.16, 0.32],
      ]) {
        const tin = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, h, 14), tinMat));
        tin.position.set(tx, 0.14 + h / 2, tz);
        content.add(tin);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.162, 0.015, 6, 16), brassMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.set(tx, 0.14 + h - 0.04, tz);
        content.add(rim);
      }
      const bowl = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.16, 14), brassMat));
      bowl.position.set(0.04, 0.22, 0.18);
      content.add(bowl);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.055, 7, 6), pearlMat);
        p.position.set(0.04 + Math.cos(a) * 0.095, 0.32 + (i % 2) * 0.025, 0.18 + Math.sin(a) * 0.095);
        content.add(p);
      }
    } else if (kind === 'crate_sugar') {
      // Moroccan white sugar cones (`Qaleb Sokkar`) in royal blue paper collars + sparkling sugar cube stack
      const sugarMat = new THREE.MeshStandardMaterial({ color: 0xfefefe, roughness: 0.38, metalness: 0.04 });
      const bluePaper = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.62 });
      for (const [sx, sz, h] of [
        [-0.2, -0.12, 0.44],
        [0.18, -0.16, 0.38],
      ]) {
        const cone = markShadow(new THREE.Mesh(new THREE.ConeGeometry(0.165, h, 16), sugarMat));
        cone.position.set(sx, 0.14 + h / 2, sz);
        content.add(cone);
        const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.168, 0.11, 16), bluePaper);
        wrap.position.set(sx, 0.2, sz);
        content.add(wrap);
      }
      const cubes: Array<[number, number, number]> = [
        [-0.14, 0.26, 0.22],
        [0.02, 0.26, 0.22],
        [0.18, 0.26, 0.2],
        [-0.06, 0.36, 0.22],
        [0.1, 0.36, 0.21],
      ];
      for (const [cx, cy, cz] of cubes) {
        const c = markShadow(new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.11, 0.125), sugarMat));
        c.position.set(cx, cy, cz);
        c.rotation.y = cx * 2;
        content.add(c);
      }
    } else if (kind === 'crate_sauce') {
      // 3-Bottle Moroccan Tacos Squeeze-Bottle Sauce Caddy (Algérienne gold, Fromagère cream, Andalouse crimson)
      const capMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.34 });
      const bottles: Array<[number, number, number]> = [
        [-0.24, -0.08, 0xf59e0b],
        [0.0, 0.14, 0xfef3c7],
        [0.24, -0.08, 0xdc2626],
        [-0.12, -0.24, 0xea580c],
        [0.14, 0.2, 0xfbbf24],
      ];
      for (const [bx, bz, hex] of bottles) {
        const bMat = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.24, metalness: 0.06 });
        const body = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.105, 0.32, 12), bMat));
        body.position.set(bx, 0.3, bz);
        content.add(body);
        const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.078, 0.14, 10), capMat);
        nozzle.position.set(bx, 0.52, bz);
        content.add(nozzle);
      }
    } else if (kind === 'crate_cheese') {
      // Chilled marble-inlaid crate overflowing with golden Emmental wedges + creamy mozzarella balls
      const marbleSlab = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 0.05, 0.92),
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.22, metalness: 0.08 }),
      );
      marbleSlab.position.y = 0.17;
      content.add(marbleSlab);
      const cheeseMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42 });
      const mozzMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.32 });
      for (const [wx, wz, ry] of [
        [-0.18, -0.14, 0.3],
        [0.2, -0.12, -0.7],
        [-0.08, 0.2, 1.1],
      ]) {
        const wedge = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 3), cheeseMat));
        wedge.position.set(wx, 0.28, wz);
        wedge.rotation.y = ry;
        content.add(wedge);
      }
      for (const [mx, mz] of [
        [0.22, 0.2],
        [-0.24, 0.14],
        [0.04, 0.02],
      ]) {
        const ball = markShadow(new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), mozzMat));
        ball.scale.set(1.08, 0.78, 1.05);
        ball.position.set(mx, 0.32, mz);
        content.add(ball);
      }
    }
    return content;
  };

  const dirtyReturnKey = tileKey(map.dirtyReturnTile.col, map.dirtyReturnTile.row);
  const washSinkKey = tileKey(map.washSinkTile.col, map.washSinkTile.row);

  for (const tile of map.tiles) {
    if (isWalkableTileKind(tile.kind)) continue;
    const pos = toWorld(tile.col, tile.row);
    const key = tileKey(tile.col, tile.row);
    const g = new THREE.Group();
    g.position.set(pos.x, 0, pos.z);

    // Base walnut/royal cabinet + toe-kick + overhanging tabletop
    const toe = new THREE.Mesh(toeKickGeo, darkRecessMat);
    toe.position.y = 0.06;
    g.add(toe);

    const cabinet = markShadow(new THREE.Mesh(counterGeo, warmWoodCabinetMat));
    cabinet.position.y = (KITCHEN_COUNTER_HEIGHT - 0.09) / 2 + 0.04;
    g.add(cabinet);

    const tabletop = markShadow(new THREE.Mesh(topGeo, counterTopMat));
    tabletop.position.y = KITCHEN_COUNTER_HEIGHT - 0.045;
    g.add(tabletop);

    // Add recessed cabinet door details or open island plate cubby on exposed aisle faces
    const isIslandPlateCubbyTile =
      (isRiad && tile.row === 5 && tile.col === 7) ||
      (isJemaa && ((tile.row === 3 && tile.col === 4) || (tile.row === 6 && tile.col === 9))) ||
      (isRoyal && tile.col === 6 && (tile.row === 4 || tile.row === 5));

    const openSouth = tile.row < map.rows - 1 && !solidSet.has(tileKey(tile.col, tile.row + 1));
    const openNorth = tile.row > 0 && !solidSet.has(tileKey(tile.col, tile.row - 1));
    const openEast = tile.col < map.cols - 1 && !solidSet.has(tileKey(tile.col + 1, tile.row));
    const openWest = tile.col > 0 && !solidSet.has(tileKey(tile.col - 1, tile.row));

    if (isIslandPlateCubbyTile && openSouth) {
      addOpenPlateCubby(g);
    } else {
      if (openSouth && tile.kind !== 'trash_bin') addCabinetDoorDetail(g, 0, ts * 0.485, 0);
      if (openEast && tile.kind !== 'trash_bin') addCabinetDoorDetail(g, ts * 0.485, 0, Math.PI / 2);
      if (openWest && tile.kind !== 'trash_bin') addCabinetDoorDetail(g, -ts * 0.485, 0, -Math.PI / 2);
      if (openNorth && tile.kind !== 'trash_bin') addCabinetDoorDetail(g, 0, -ts * 0.485, Math.PI);
    }

    // Surface anchor where placed items rest cleanly
    const anchor = new THREE.Group();
    anchor.position.y = KITCHEN_COUNTER_HEIGHT + 0.005;
    g.add(anchor);
    surfaceAnchors.set(key, anchor);

    // Artisanal Station Fixtures
    if (tile.kind === 'majmar_stove') {
      // Terracotta brick hearth base + ribbed cylindrical terracotta charcoal brazier
      const brickBase = markShadow(new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.07, 1.06), terracottaMat));
      brickBase.position.y = KITCHEN_COUNTER_HEIGHT + 0.035;
      g.add(brickBase);

      const brazier = markShadow(
        new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.5, 0.3, 18), terracottaMat),
      );
      brazier.position.y = KITCHEN_COUNTER_HEIGHT + 0.19;
      g.add(brazier);

      for (const ry of [0.1, 0.27]) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.475, 0.022, 6, 20), terracottaMat);
        rib.rotation.x = Math.PI / 2;
        rib.position.y = KITCHEN_COUNTER_HEIGHT + ry;
        g.add(rib);
      }

      // Glowing lower arched hearth window facing South (+Z)
      const hearthHole = new THREE.Mesh(
        new THREE.CircleGeometry(0.14, 12, 0, Math.PI),
        new THREE.MeshBasicMaterial({ color: 0xff6b1a }),
      );
      hearthHole.position.set(0, KITCHEN_COUNTER_HEIGHT + 0.07, 0.495);
      g.add(hearthHole);
      majmarEmbers.push(hearthHole);

      // Glowing hot charcoal embers bed inside brazier + iron cross-grate
      const emberBed = new THREE.Mesh(
        new THREE.CylinderGeometry(0.39, 0.37, 0.05, 16),
        new THREE.MeshBasicMaterial({ color: 0xff5a12 }),
      );
      emberBed.position.y = KITCHEN_COUNTER_HEIGHT + 0.32;
      g.add(emberBed);
      majmarEmbers.push(emberBed);

      for (let i = -2; i <= 2; i++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.024, 0.028), castIronMat);
        bar.position.set(0, KITCHEN_COUNTER_HEIGHT + 0.35, i * 0.13);
        g.add(bar);
      }
      anchor.position.y = KITCHEN_COUNTER_HEIGHT + 0.365;
    } else if (tile.kind === 'couscous_pot') {
      const ring = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.49, 0.18, 18), darkBronzeMat));
      ring.position.y = KITCHEN_COUNTER_HEIGHT + 0.09;
      g.add(ring);
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.028, 8, 20), brassMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = KITCHEN_COUNTER_HEIGHT + 0.18;
      g.add(collar);
      const embers = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.36, 0.03, 14),
        new THREE.MeshBasicMaterial({ color: 0xff6b1a }),
      );
      embers.position.y = KITCHEN_COUNTER_HEIGHT + 0.16;
      g.add(embers);
      majmarEmbers.push(embers);
      anchor.position.y = KITCHEN_COUNTER_HEIGHT + 0.19;
    } else if (tile.kind === 'griddle_pan') {
      const frame = markShadow(new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.16, 1.08), stainlessMat));
      frame.position.y = KITCHEN_COUNTER_HEIGHT + 0.08;
      g.add(frame);

      const plate = markShadow(new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.05, 0.92), castIronMat));
      plate.position.set(0, KITCHEN_COUNTER_HEIGHT + 0.17, -0.02);
      g.add(plate);

      // 3 dark rotary temperature dials on front bezel
      for (const dx of [-0.32, 0, 0.32]) {
        const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, 0.04, 12), castIronMat);
        dial.rotation.x = Math.PI / 2;
        dial.position.set(dx, KITCHEN_COUNTER_HEIGHT + 0.085, 0.55);
        g.add(dial);
        const dot = new THREE.Mesh(
          new THREE.BoxGeometry(0.015, 0.035, 0.015),
          new THREE.MeshBasicMaterial({ color: 0xfde047 }),
        );
        dot.position.set(dx, KITCHEN_COUNTER_HEIGHT + 0.095, 0.575);
        g.add(dot);
      }
      anchor.position.y = KITCHEN_COUNTER_HEIGHT + 0.2;
    } else if (tile.kind === 'tea_burner') {
      const housing = markShadow(new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.13, 0.84), stainlessMat));
      housing.position.set(-0.16, KITCHEN_COUNTER_HEIGHT + 0.065, 0);
      g.add(housing);

      const blueFlame = new THREE.Mesh(
        new THREE.TorusGeometry(0.21, 0.024, 8, 20),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
      );
      blueFlame.rotation.x = Math.PI / 2;
      blueFlame.position.set(-0.16, KITCHEN_COUNTER_HEIGHT + 0.14, 0);
      g.add(blueFlame);

      const grate = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.018, 6, 18), castIronMat);
      grate.rotation.x = Math.PI / 2;
      grate.position.set(-0.16, KITCHEN_COUNTER_HEIGHT + 0.16, 0);
      g.add(grate);

      // Side miniature engraved silver tray + 3 tiny amber Moroccan tea glasses (`kass d'atay`)
      const miniTray = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.02, 16), stainlessMat);
      miniTray.position.set(0.42, KITCHEN_COUNTER_HEIGHT + 0.02, 0.18);
      g.add(miniTray);
      const amberGlassMat = new THREE.MeshStandardMaterial({
        color: 0xf5b841,
        emissive: 0x8a520c,
        emissiveIntensity: 0.25,
        roughness: 0.16,
        transparent: true,
        opacity: 0.86,
      });
      for (const [gx, gz] of [
        [0.36, 0.12],
        [0.48, 0.14],
        [0.42, 0.26],
      ]) {
        const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.028, 0.095, 10), amberGlassMat);
        gl.position.set(gx, KITCHEN_COUNTER_HEIGHT + 0.075, gz);
        g.add(gl);
      }

      anchor.position.set(-0.16, KITCHEN_COUNTER_HEIGHT + 0.175, 0);
    } else if (tile.kind === 'pizza_oven') {
      // Hand-laid Artisan Brick Wood-Fired Pizza Oven with glowing arched hearth mouth facing South (+Z)
      const hearthSlab = markShadow(new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.1, 1.16), darkWalnutMat));
      hearthSlab.position.y = KITCHEN_COUNTER_HEIGHT + 0.05;
      g.add(hearthSlab);

      // Brick-textured domed oven body (compact height so it reads unmistakably without blocking behind)
      const dome = markShadow(
        new THREE.Mesh(
          new THREE.SphereGeometry(0.56, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
          brickOvenMat,
        ),
      );
      dome.scale.set(1.06, 1.08, 0.98);
      dome.position.set(0, KITCHEN_COUNTER_HEIGHT + 0.1, -0.04);
      g.add(dome);

      // Front brick arch portal framing the glowing hearth mouth
      const portal = markShadow(new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.44, 0.28), brickOvenMat));
      portal.position.set(0, KITCHEN_COUNTER_HEIGHT + 0.31, 0.38);
      g.add(portal);

      // Dark arched baking chamber recess + glowing crackling wood firebed inside
      const mouthBack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.16), darkRecessMat);
      mouthBack.position.set(0, KITCHEN_COUNTER_HEIGHT + 0.24, 0.45);
      g.add(mouthBack);

      const fireBed = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.26, 0.06, 12),
        new THREE.MeshBasicMaterial({ color: 0xff6b1a }),
      );
      fireBed.position.set(0, KITCHEN_COUNTER_HEIGHT + 0.14, 0.43);
      g.add(fireBed);
      majmarEmbers.push(fireBed);

      const innerGlow = new THREE.Mesh(
        new THREE.CircleGeometry(0.18, 12, 0, Math.PI),
        new THREE.MeshBasicMaterial({ color: 0xff9f2e }),
      );
      innerGlow.position.set(0, KITCHEN_COUNTER_HEIGHT + 0.14, 0.535);
      g.add(innerGlow);
      majmarEmbers.push(innerGlow);

      // Short artisan brick chimney flue at back-top of dome
      const flue = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.36, 12), brickOvenMat));
      flue.position.set(0, KITCHEN_COUNTER_HEIGHT + 0.72, -0.26);
      g.add(flue);
      const flueCap = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.05, 12), castIronMat);
      flueCap.position.set(0, KITCHEN_COUNTER_HEIGHT + 0.91, -0.26);
      g.add(flueCap);

      // Miniature wooden pizza peel resting neatly beside the oven mouth
      const peelBlade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.02, 12),
        new THREE.MeshStandardMaterial({ color: 0xd9a870, roughness: 0.62 }),
      );
      peelBlade.rotation.z = Math.PI / 2 - 0.18;
      peelBlade.position.set(0.56, KITCHEN_COUNTER_HEIGHT + 0.24, 0.16);
      g.add(peelBlade);
      const peelHandle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 0.36, 8),
        new THREE.MeshStandardMaterial({ color: 0xc49058, roughness: 0.64 }),
      );
      peelHandle.rotation.z = -0.18;
      peelHandle.position.set(0.59, KITCHEN_COUNTER_HEIGHT + 0.48, 0.16);
      g.add(peelHandle);

      // Position anchor right at the hearth ledge so baking pizza is clearly visible!
      anchor.position.set(0, KITCHEN_COUNTER_HEIGHT + 0.14, 0.34);
    } else if (tile.kind === 'cutting_board') {
      const oakMat = new THREE.MeshStandardMaterial({ color: 0xe5c293, roughness: 0.58 });
      const board = markShadow(new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.058, 0.74), oakMat));
      board.position.set(0, KITCHEN_COUNTER_HEIGHT + 0.03, 0);
      g.add(board);

      const thumbHole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 10), darkWalnutMat);
      thumbHole.position.set(-0.37, KITCHEN_COUNTER_HEIGHT + 0.03, -0.24);
      g.add(thumbHole);

      const knife = new THREE.Group();
      knife.position.set(0.28, KITCHEN_COUNTER_HEIGHT + 0.072, 0.22);
      knife.rotation.y = -0.62;
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.032, 0.045), darkWalnutMat);
      grip.position.x = -0.14;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.014, 0.092), stainlessMat);
      blade.position.x = 0.09;
      knife.add(grip, blade);
      g.add(knife);

      anchor.position.y = KITCHEN_COUNTER_HEIGHT + 0.06;
    } else if (
      tile.kind === 'crate_meat' ||
      tile.kind === 'crate_chicken' ||
      tile.kind === 'crate_veggies' ||
      tile.kind === 'crate_dough' ||
      tile.kind === 'crate_mint_tea' ||
      tile.kind === 'crate_tea_seeds' ||
      tile.kind === 'crate_sugar' ||
      tile.kind === 'crate_sauce' ||
      tile.kind === 'crate_cheese'
    ) {
      const crateGroup = new THREE.Group();
      crateGroup.position.y = KITCHEN_COUNTER_HEIGHT + 0.01;
      const slatMat = new THREE.MeshStandardMaterial({ color: 0x6c4226, roughness: 0.74 });
      const crateBottom = markShadow(new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.14, 1.04), slatMat));
      crateBottom.position.y = 0.07;
      crateGroup.add(crateBottom);

      const wallSpecs: Array<[number, number, number, number]> = [
        [0, -0.49, 1.06, 0.07],
        [0, 0.49, 1.06, 0.07],
        [-0.49, 0, 0.07, 1.06],
        [0.49, 0, 0.07, 1.06],
      ];
      for (const [wx, wz, ww, wd] of wallSpecs) {
        const wMesh = markShadow(new THREE.Mesh(new THREE.BoxGeometry(ww, 0.26, wd), slatMat));
        wMesh.position.set(wx, 0.15, wz);
        crateGroup.add(wMesh);
      }
      crateGroup.add(buildCrateContents(tile.kind));
      g.add(crateGroup);
      anchor.position.y = KITCHEN_COUNTER_HEIGHT + 0.28;
    } else if (tile.kind === 'wash_sink') {
      const sinkDeck = markShadow(new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.06, 1.12), stainlessMat));
      sinkDeck.position.y = KITCHEN_COUNTER_HEIGHT + 0.03;
      g.add(sinkDeck);

      const waterMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0c4a6e,
        emissiveIntensity: 0.2,
        roughness: 0.15,
        metalness: 0.1,
        transparent: true,
        opacity: 0.88,
      });
      const basin = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 0.82), waterMat);
      basin.position.set(-0.22, KITCHEN_COUNTER_HEIGHT + 0.048, 0.04);
      g.add(basin);

      const bubbleMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.2 });
      for (let i = 0; i < 6; i++) {
        const bub = new THREE.Mesh(new THREE.SphereGeometry(0.048 + (i % 3) * 0.018, 8, 7), bubbleMat);
        bub.position.set(
          -0.38 + (i % 3) * 0.14,
          KITCHEN_COUNTER_HEIGHT + 0.075,
          -0.22 + Math.floor(i / 3) * 0.36,
        );
        g.add(bub);
      }

      // Ribbed stainless drainboard (right half)
      for (let r = 0; r < 5; r++) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.015, 0.04), stainlessMat);
        rib.position.set(0.34, KITCHEN_COUNTER_HEIGHT + 0.066, -0.28 + r * 0.14);
        g.add(rib);
      }

      // Curved chrome gooseneck faucet
      const faucetCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.22, KITCHEN_COUNTER_HEIGHT + 0.06, -0.44),
        new THREE.Vector3(-0.22, KITCHEN_COUNTER_HEIGHT + 0.42, -0.42),
        new THREE.Vector3(-0.22, KITCHEN_COUNTER_HEIGHT + 0.5, -0.26),
        new THREE.Vector3(-0.22, KITCHEN_COUNTER_HEIGHT + 0.36, -0.15),
      ]);
      const faucet = markShadow(
        new THREE.Mesh(new THREE.TubeGeometry(faucetCurve, 14, 0.03, 8, false), stainlessMat),
      );
      g.add(faucet);

      for (const hx of [-0.36, -0.08]) {
        const tap = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.09, 8), stainlessMat);
        tap.position.set(hx, KITCHEN_COUNTER_HEIGHT + 0.1, -0.44);
        g.add(tap);
      }

      // Submerged soapy dirty plates (toggled dynamically via surf.dirtyPlateCount)
      for (let i = 0; i < 4; i++) {
        const dp = createCarryItemMesh({ id: `sink_dirty_${i}`, kind: 'plate', dirty: true }, enableShadows);
        dp.position.set(-0.22, KITCHEN_COUNTER_HEIGHT + 0.055 + i * 0.042, 0.04);
        dp.visible = false;
        g.add(dp);
        washSinkDirtyVisuals.push(dp);
      }

      anchor.position.set(-0.2, KITCHEN_COUNTER_HEIGHT + 0.08, 0.05);
    } else if (tile.kind === 'serving_pass') {
      const passMat = new THREE.MeshStandardMaterial({
        color: 0xd99b2a,
        emissive: 0x784a0b,
        emissiveIntensity: 0.28,
        roughness: 0.36,
        metalness: 0.45,
      });
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.035, 1.04), passMat);
      pad.position.y = KITCHEN_COUNTER_HEIGHT + 0.02;
      g.add(pad);

      // Gleaming brass service bell on top serving pass tile
      if (tile.row <= 4) {
        const bellBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.125, 0.025, 12), darkBronzeMat);
        bellBase.position.set(-0.34, KITCHEN_COUNTER_HEIGHT + 0.048, -0.36);
        const bellDome = markShadow(
          new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), brassMat),
        );
        bellDome.position.set(-0.34, KITCHEN_COUNTER_HEIGHT + 0.056, -0.36);
        const bellBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.03, 8), brassMat);
        bellBtn.position.set(-0.34, KITCHEN_COUNTER_HEIGHT + 0.165, -0.36);
        g.add(bellBase, bellDome, bellBtn);
      }
      anchor.position.y = KITCHEN_COUNTER_HEIGHT + 0.045;
    } else if (tile.kind === 'plate_stack') {
      const matPad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.38, 0.4, 0.028, 18),
        new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.6 }),
      );
      matPad.position.y = KITCHEN_COUNTER_HEIGHT + 0.018;
      g.add(matPad);

      const stackMeshes: THREE.Group[] = [];
      for (let i = 0; i < 6; i++) {
        const pl = createCarryItemMesh({ id: `stack_${key}_${i}`, kind: 'plate', dirty: false }, enableShadows);
        pl.position.y = KITCHEN_COUNTER_HEIGHT + 0.034 + i * 0.052;
        g.add(pl);
        stackMeshes.push(pl);
      }
      plateStackVisuals.set(key, stackMeshes);
    } else if (tile.kind === 'trash_bin') {
      const binMat = new THREE.MeshStandardMaterial({ color: 0x3a2417, roughness: 0.72 });
      const bin = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.35, 0.34, 14), binMat));
      bin.position.y = KITCHEN_COUNTER_HEIGHT + 0.15;
      g.add(bin);
      const binRim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.03, 8, 18), brassMat);
      binRim.rotation.x = Math.PI / 2;
      binRim.position.y = KITCHEN_COUNTER_HEIGHT + 0.32;
      g.add(binRim);
      const inside = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.35, 0.04, 14), darkRecessMat);
      inside.position.y = KITCHEN_COUNTER_HEIGHT + 0.305;
      g.add(inside);
    }

    // Dedicated crimson safety mount on the CO2 extinguisher's home counter tile
    if (
      tile.col === map.extinguisherHomeTile.col &&
      tile.row === map.extinguisherHomeTile.row
    ) {
      const mount = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.27, 0.045, 14),
        new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.48 }),
      );
      mount.position.y = KITCHEN_COUNTER_HEIGHT + 0.024;
      g.add(mount);
      anchor.position.y = KITCHEN_COUNTER_HEIGHT + 0.05;
    }

    // Dirty return stack visuals on `map.dirtyReturnTile`
    if (key === dirtyReturnKey) {
      for (let i = 0; i < 6; i++) {
        const dp = createCarryItemMesh({ id: `dirty_ret_${i}`, kind: 'plate', dirty: true }, enableShadows);
        dp.position.y = KITCHEN_COUNTER_HEIGHT + 0.012 + i * 0.052;
        dp.visible = false;
        g.add(dp);
        dirtyReturnVisuals.push(dp);
      }
    }

    // =========================================================================
    // NON-BLOCKING DECORATIVE MICRO-PROPS (AUTO-HIDDEN WHEN PLAYER PLACES ITEM)
    // =========================================================================
    if (tile.kind === 'counter' && key !== dirtyReturnKey) {
      if (isRiad && tile.col === 1 && tile.row === 0) {
        // NW corner counter: terracotta mortar & pestle + spare hand-painted clay tagine lid
        const prop = new THREE.Group();
        prop.position.y = KITCHEN_COUNTER_HEIGHT + 0.01;
        const mortar = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.13, 0.18, 12), terracottaMat));
        mortar.position.set(-0.24, 0.09, -0.14);
        prop.add(mortar);
        const pestle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.045, 0.28, 8), darkWalnutMat);
        pestle.position.set(-0.2, 0.2, -0.14);
        pestle.rotation.z = -0.45;
        prop.add(pestle);
        const spareLid = markShadow(
          new THREE.Mesh(
            new THREE.ConeGeometry(0.24, 0.34, 16),
            new THREE.MeshStandardMaterial({ map: texPack.taginePatternMap, roughness: 0.54 }),
          ),
        );
        spareLid.position.set(0.24, 0.17, 0.12);
        prop.add(spareLid);
        g.add(prop);
        decorPropsByTileKey.set(key, prop);
      } else if (isRiad && tile.col === 7 && tile.row === 4) {
        // Central island empty tile: charming wooden spice caddy with mortar, salt crock & bowls
        const caddy = new THREE.Group();
        caddy.position.y = KITCHEN_COUNTER_HEIGHT + 0.01;
        const tray = markShadow(new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.055, 0.48), darkWalnutMat));
        tray.position.y = 0.028;
        caddy.add(tray);
        const bowls: Array<[number, number, number]> = [
          [-0.21, 0, 0xf5b31a],
          [0.02, -0.04, 0xc92a2a],
          [0.23, 0.05, 0x2f8545],
        ];
        for (const [bx, bz, colHex] of bowls) {
          const b = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.075, 0.095, 10), terracottaMat);
          b.position.set(bx, 0.085, bz);
          const spice = new THREE.Mesh(
            new THREE.SphereGeometry(0.078, 8, 6),
            new THREE.MeshStandardMaterial({ color: colHex, roughness: 0.85 }),
          );
          spice.scale.set(1, 0.55, 1);
          spice.position.set(bx, 0.128, bz);
          caddy.add(b, spice);
        }
        g.add(caddy);
        decorPropsByTileKey.set(key, caddy);
      } else if ((isJemaa || isRoyal) && (tile.col === 1 || tile.col === 12) && tile.row === 0) {
        const dec = new THREE.Group();
        dec.position.y = KITCHEN_COUNTER_HEIGHT + 0.01;
        const vessel = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.28, 12), brassMat));
        vessel.position.y = 0.14;
        const lid = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.18, 12), brassMat);
        lid.position.y = 0.36;
        dec.add(vessel, lid);
        g.add(dec);
        decorPropsByTileKey.set(key, dec);
      }
    }

    root.add(g);
  }

  // =========================================================================
  // 4. EXACT REFERENCE-STYLE ROUNDED GOLDEN-AMBER COUNTER HIGHLIGHT
  // =========================================================================
  const highlightGroup = new THREE.Group();
  highlightGroup.visible = false;

  const highlightCoreMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.96,
  });
  const highlightHaloMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const hlCore = new THREE.Mesh(
    createRoundedRectOutlineGeometry(ts + 0.08, ts + 0.08, 0.22, 0.034),
    highlightCoreMat,
  );
  const hlHalo = new THREE.Mesh(
    createRoundedRectOutlineGeometry(ts + 0.1, ts + 0.1, 0.24, 0.072),
    highlightHaloMat,
  );
  highlightGroup.add(hlHalo, hlCore);
  root.add(highlightGroup);

  // =========================================================================
  // 5. PRE-ALLOCATED MULTI-LAYER 3D FIRE CLUSTERS (6 MAX) + CENTROID LIGHT
  // =========================================================================
  interface FireCluster {
    group: THREE.Group;
    tongues: THREE.Mesh[];
    smokePuffs: THREE.Mesh[];
    active: boolean;
    x: number;
    z: number;
  }
  const fireClusters: FireCluster[] = [];
  const fireCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff59d });
  const fireOrangeMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.92 });
  const fireCrimsonMat = new THREE.MeshBasicMaterial({ color: 0xdc2626, transparent: true, opacity: 0.88 });
  const fireSmokeMat = new THREE.MeshBasicMaterial({
    color: 0x26201e,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  const flameConeGeo = new THREE.ConeGeometry(0.18, 0.62, 7);
  const smokeGeo = new THREE.DodecahedronGeometry(0.15, 0);

  for (let i = 0; i < 6; i++) {
    const fg = new THREE.Group();
    fg.visible = false;
    const tongues: THREE.Mesh[] = [];
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.56, 7), fireCoreMat);
    core.position.y = 0.28;
    fg.add(core);
    tongues.push(core);

    for (let t = 0; t < 4; t++) {
      const a = (t / 4) * Math.PI * 2;
      const tongue = new THREE.Mesh(flameConeGeo, t % 2 === 0 ? fireOrangeMat : fireCrimsonMat);
      tongue.position.set(Math.cos(a) * 0.16, 0.26, Math.sin(a) * 0.16);
      fg.add(tongue);
      tongues.push(tongue);
    }

    const smokePuffs: THREE.Mesh[] = [];
    for (let s = 0; s < 3; s++) {
      const sm = new THREE.Mesh(smokeGeo, fireSmokeMat);
      sm.position.set((s - 1) * 0.12, 0.62 + s * 0.22, 0);
      fg.add(sm);
      smokePuffs.push(sm);
    }

    root.add(fg);
    fireClusters.push({ group: fg, tongues, smokePuffs, active: false, x: 0, z: 0 });
  }

  const fireCentroidLight = new THREE.PointLight(0xff6b1a, 0, 12, 1.45);
  fireCentroidLight.position.set(0, 2.0, 0);
  root.add(fireCentroidLight);

  // =========================================================================
  // 6. AMBIENT STEAM RIBBONS + POOLED FX PARTICLES (CHOP / WASH / CO2 / SERVE)
  // =========================================================================
  const steamGeo = new THREE.SphereGeometry(0.105, 7, 6);
  const steamMat = new THREE.MeshBasicMaterial({
    color: 0xfffaf0,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  });

  for (const tile of map.tiles) {
    if (
      tile.kind === 'majmar_stove' ||
      tile.kind === 'couscous_pot' ||
      tile.kind === 'griddle_pan' ||
      tile.kind === 'tea_burner' ||
      tile.kind === 'pizza_oven'
    ) {
      const wp = toWorld(tile.col, tile.row);
      const tk = tileKey(tile.col, tile.row);
      for (let i = 0; i < 2; i++) {
        const sm = new THREE.Mesh(steamGeo, steamMat);
        sm.position.set(wp.x, KITCHEN_COUNTER_HEIGHT + 0.55, wp.z);
        sm.visible = tile.kind === 'majmar_stove' || tile.kind === 'pizza_oven';
        root.add(sm);
        steamPuffs.push({
          mesh: sm,
          tileKey: tk,
          isMajmar: tile.kind === 'majmar_stove' || tile.kind === 'pizza_oven',
          baseX: wp.x + (i === 0 ? -0.06 : 0.06),
          baseZ: tile.kind === 'pizza_oven' ? wp.z - 0.24 : wp.z,
          phase: i * 1.9 + tile.col * 0.7,
          speed: 0.68 + i * 0.16,
        });
      }
    }
  }

  interface FxParticle {
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    life: number;
    maxLife: number;
    vx: number;
    vy: number;
    vz: number;
    gravity: number;
    grow: number;
    baseScale: number;
  }
  const fxPool: FxParticle[] = [];
  const fxGeo = new THREE.SphereGeometry(0.085, 7, 6);
  for (let i = 0; i < maxFxParticles; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(fxGeo, mat);
    mesh.visible = false;
    root.add(mesh);
    fxPool.push({
      mesh,
      mat,
      life: 0,
      maxLife: 0.5,
      vx: 0,
      vy: 0,
      vz: 0,
      gravity: 0,
      grow: 0,
      baseScale: 1,
    });
  }
  let fxCursor = 0;

  const spawnFx = (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
    maxLife: number,
    baseScale: number,
    gravity: number,
    grow: number,
  ) => {
    const p = fxPool[fxCursor];
    fxCursor = (fxCursor + 1) % fxPool.length;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.gravity = gravity;
    p.grow = grow;
    p.baseScale = baseScale;
    p.mat.color.setHex(colorHex);
    p.mat.opacity = 0.92;
    p.mesh.position.set(x, y, z);
    p.mesh.scale.setScalar(baseScale);
    p.mesh.visible = true;
  };

  let serveShakeTimer = 0;

  const syncWorldItems = (world: KitchenEngineState) => {
    const seenKeys = new Set<string>();
    activeCookingTileKeys.clear();

    // Update clean plate stacks from `world.surfaces[k].plateCount`
    for (const [k, meshes] of plateStackVisuals.entries()) {
      const stackCount = world.surfaces[k]?.plateCount ?? 0;
      for (let i = 0; i < meshes.length; i++) {
        meshes[i].visible = i < stackCount;
      }
    }

    // Update dirty return stack visuals & wash sink submerged dirty plates
    const dirtyReturnCount = world.surfaces[dirtyReturnKey]?.dirtyPlateCount ?? 0;
    for (let i = 0; i < dirtyReturnVisuals.length; i++) {
      dirtyReturnVisuals[i].visible = i < dirtyReturnCount;
    }
    const sinkDirtyCount = world.surfaces[washSinkKey]?.dirtyPlateCount ?? 0;
    for (let i = 0; i < washSinkDirtyVisuals.length; i++) {
      washSinkDirtyVisuals[i].visible = i < sinkDirtyCount;
    }

    // Toggle decorative counter micro-props off whenever a player places an item on that counter
    for (const [k, prop] of decorPropsByTileKey.entries()) {
      const surf = world.surfaces[k];
      prop.visible = !surf?.item && (surf?.dirtyPlateCount ?? 0) === 0;
    }

    // Sync placed carry items & collect active fires from `world.surfaces`
    const fireCoords: Array<[number, number]> = [];

    for (const [k, surf] of Object.entries(world.surfaces)) {
      if (!surf) continue;
      if (surf.fireIntensity > 0) {
        const [cStr, rStr] = k.split(',');
        fireCoords.push([Number(cStr), Number(rStr)]);
      }

      const item = surf.item;
      if (!item) continue;
      seenKeys.add(k);

      if (
        item.cookStatus === 'cooking' ||
        item.cookStatus === 'ready' ||
        item.cookStatus === 'burning'
      ) {
        activeCookingTileKeys.add(k);
      }

      const anchor = surfaceAnchors.get(k);
      if (!anchor) continue;

      const sig = getItemVisualSignature(item);
      if (dynamicItemSigs.get(k) !== sig) {
        const old = dynamicItemRoots.get(k);
        if (old) {
          anchor.remove(old);
          disposeObjectTree(old);
        }
        const built = createCarryItemMesh(item, enableShadows, texPack.taginePatternMap);
        anchor.add(built);
        dynamicItemRoots.set(k, built);
        dynamicItemSigs.set(k, sig);
      }
    }

    for (const [k, old] of dynamicItemRoots.entries()) {
      if (!seenKeys.has(k)) {
        const anchor = surfaceAnchors.get(k);
        if (anchor) anchor.remove(old);
        disposeObjectTree(old);
        dynamicItemRoots.delete(k);
        dynamicItemSigs.delete(k);
      }
    }

    // Sync active 3D kitchen fires
    for (let i = 0; i < fireClusters.length; i++) {
      const fc = fireClusters[i];
      if (i < fireCoords.length) {
        const [col, row] = fireCoords[i];
        const wp = toWorld(col, row);
        fc.active = true;
        fc.x = wp.x;
        fc.z = wp.z;
        fc.group.position.set(wp.x, KITCHEN_COUNTER_HEIGHT + 0.14, wp.z);
        fc.group.visible = true;
      } else {
        fc.active = false;
        fc.group.visible = false;
      }
    }
  };

  const setTargetTile = (tile: KitchenTileDef | null) => {
    if (!tile) {
      highlightGroup.visible = false;
      return;
    }
    const wp = toWorld(tile.col, tile.row);
    highlightGroup.position.set(wp.x, KITCHEN_COUNTER_HEIGHT + 0.025, wp.z);
    highlightGroup.visible = true;
  };

  const emitChopFlecks = (col: number, row: number, ingredientId?: IngredientId) => {
    const wp = toWorld(col, row);
    const colMap: Record<IngredientId, number> = {
      veggies: 0xec6f22,
      meat: 0xa22b28,
      chicken: 0xe7b685,
      dough: 0xf4e3c1,
      mint_tea: 0x22c55e,
      tea_seeds: 0x2f5e35,
      sugar: 0xfefefe,
      sauce: 0xea580c,
      cheese: 0xfacc15,
    };
    const hex = ingredientId ? colMap[ingredientId] : 0xec6f22;
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2;
      spawnFx(
        wp.x,
        KITCHEN_COUNTER_HEIGHT + 0.16,
        wp.z,
        Math.cos(a) * (0.8 + Math.random() * 1.1),
        1.5 + Math.random() * 1.1,
        Math.sin(a) * (0.8 + Math.random() * 1.1),
        hex,
        0.38,
        0.55,
        -6.8,
        -0.3,
      );
    }
  };

  const emitWashBubbles = (col: number, row: number) => {
    const wp = toWorld(col, row);
    for (let i = 0; i < 5; i++) {
      spawnFx(
        wp.x - 0.15 + (Math.random() - 0.5) * 0.45,
        KITCHEN_COUNTER_HEIGHT + 0.16,
        wp.z + (Math.random() - 0.5) * 0.45,
        (Math.random() - 0.5) * 0.5,
        1.1 + Math.random() * 0.8,
        (Math.random() - 0.5) * 0.5,
        i % 2 === 0 ? 0xe0f2fe : 0x7dd3fc,
        0.58,
        0.72,
        0.3,
        0.55,
      );
    }
  };

  const emitCo2Spray = (chefX: number, chefZ: number, chefYaw: number) => {
    const fx = Math.sin(chefYaw);
    const fz = Math.cos(chefYaw);
    for (let i = 0; i < 4; i++) {
      const spread = (Math.random() - 0.5) * 0.42;
      spawnFx(
        chefX + fx * 0.55,
        0.78,
        chefZ + fz * 0.55,
        (fx + spread) * (3.6 + Math.random() * 1.2),
        0.25 + (Math.random() - 0.5) * 0.45,
        (fz - spread) * (3.6 + Math.random() * 1.2),
        i % 2 === 0 ? 0xf8fafc : 0xbae6fd,
        0.36,
        0.9,
        -0.4,
        1.35,
      );
    }
  };

  const triggerFireOutSteam = (col: number, row: number) => {
    const wp = toWorld(col, row);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      spawnFx(
        wp.x + Math.cos(a) * 0.18,
        KITCHEN_COUNTER_HEIGHT + 0.25,
        wp.z + Math.sin(a) * 0.18,
        Math.cos(a) * 0.9,
        1.4 + Math.random() * 0.9,
        Math.sin(a) * 0.9,
        0xf1f5f9,
        0.72,
        1.1,
        0.2,
        1.1,
      );
    }
  };

  const triggerServeSparkle = (col: number, row: number) => {
    const wp = toWorld(col, row);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      spawnFx(
        wp.x,
        KITCHEN_COUNTER_HEIGHT + 0.35,
        wp.z,
        Math.cos(a) * (1.2 + Math.random() * 0.9),
        1.8 + Math.random() * 1.4,
        Math.sin(a) * (1.2 + Math.random() * 0.9),
        i % 2 === 0 ? 0xfde047 : 0x34d399,
        0.65,
        0.78,
        -3.2,
        -0.4,
      );
    }
  };

  const triggerServeShake = () => {
    serveShakeTimer = 0.24;
  };

  const updateAmbience = (elapsed: number, dt: number) => {
    // Gentle warm lantern candlelight flicker
    for (let i = 0; i < lanternFlames.length; i++) {
      const pulse = 0.94 + Math.sin(elapsed * 5.2 + i * 1.7) * 0.06;
      lanternFlames[i].scale.setScalar(pulse);
    }

    // Subtle Majmar charcoal ember glow pulse
    for (let i = 0; i < majmarEmbers.length; i++) {
      const gPulse = 0.86 + Math.sin(elapsed * 4.4 + i * 2.1) * 0.14;
      majmarEmbers[i].scale.set(gPulse, 1, gPulse);
    }

    // Smooth golden-amber counter highlight pulse
    if (highlightGroup.visible) {
      const s = 1 + Math.sin(elapsed * 5.4) * 0.016;
      highlightGroup.scale.set(s, 1, s);
      highlightHaloMat.opacity = 0.36 + Math.sin(elapsed * 5.4) * 0.12;
    }

    // Animate 3D Multi-Layer Fire Clusters + centroid flickering orange PointLight
    let activeFires = 0;
    let sumX = 0;
    let sumZ = 0;
    for (let i = 0; i < fireClusters.length; i++) {
      const fc = fireClusters[i];
      if (!fc.active) continue;
      activeFires++;
      sumX += fc.x;
      sumZ += fc.z;
      for (let t = 0; t < fc.tongues.length; t++) {
        const w = Math.sin(elapsed * (11 + t * 2.3) + i * 2.1);
        fc.tongues[t].scale.set(0.9 + w * 0.16, 0.85 + Math.abs(w) * 0.42, 0.9 - w * 0.14);
        fc.tongues[t].rotation.z = w * 0.16;
      }
      for (let s = 0; s < fc.smokePuffs.length; s++) {
        const cyc = (elapsed * 0.85 + s * 0.33 + i * 0.17) % 1;
        fc.smokePuffs[s].position.y = 0.55 + cyc * 0.95;
        fc.smokePuffs[s].scale.setScalar(0.65 + cyc * 0.9);
      }
    }
    if (activeFires > 0) {
      fireCentroidLight.position.set(sumX / activeFires, KITCHEN_COUNTER_HEIGHT + 1.15, sumZ / activeFires);
      fireCentroidLight.intensity = 4.6 + Math.sin(elapsed * 18) * 1.1;
    } else {
      fireCentroidLight.intensity = 0;
    }

    // Animate wispy rising steam ribbons over active cooking stations + gentle ambient Majmar wisps
    for (let i = 0; i < steamPuffs.length; i++) {
      const sp = steamPuffs[i];
      const isActivelyCooking = activeCookingTileKeys.has(sp.tileKey);
      const showSteam = isActivelyCooking || sp.isMajmar;
      sp.mesh.visible = showSteam;
      if (!showSteam) continue;
      const cyc = (elapsed * sp.speed + sp.phase) % 1;
      const scaleMult = isActivelyCooking ? 1.0 : 0.62;
      sp.mesh.position.set(
        sp.baseX + Math.sin(elapsed * 2.8 + sp.phase) * 0.09,
        KITCHEN_COUNTER_HEIGHT + 0.68 + cyc * (isActivelyCooking ? 0.95 : 0.62),
        sp.baseZ + Math.cos(elapsed * 2.4 + sp.phase) * 0.07,
      );
      sp.mesh.scale.setScalar((0.52 + cyc * 0.9) * scaleMult);
    }

    // Step pooled FX particles
    for (let i = 0; i < fxPool.length; i++) {
      const p = fxPool[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      const t = 1 - p.life / p.maxLife;
      p.vy += p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(Math.max(0.05, p.baseScale + t * p.grow));
      p.mat.opacity = (1 - t) * 0.88;
    }

    // Subtle joyful serve shake on root
    if (serveShakeTimer > 0) {
      serveShakeTimer = Math.max(0, serveShakeTimer - dt);
      const amp = (serveShakeTimer / 0.24) * 0.06;
      root.position.set(Math.sin(elapsed * 65) * amp, 0, Math.cos(elapsed * 58) * amp);
    } else if (root.position.x !== 0 || root.position.z !== 0) {
      root.position.set(0, 0, 0);
    }
  };

  // Animated 3D Moroccan Customers strolling, ordering, waiting, getting furious & taking dishes on East Terrace!
  const customerManager = createKitchenCustomerManager(map, enableShadows, texPack.contactShadowMap);
  root.add(customerManager.group);

  const dispose = () => {
    customerManager.dispose();
    for (const old of dynamicItemRoots.values()) {
      disposeObjectTree(old);
    }
    dynamicItemRoots.clear();
    disposeObjectTree(root);
    for (const tex of clonedTextures) {
      tex.dispose();
    }
    texPack.disposeAll();
  };

  return {
    root,
    highlightGroup,
    plateStackVisuals,
    surfaceAnchors,
    lanternFlames,
    steamPuffs,
    contactShadowMap: texPack.contactShadowMap,
    taginePatternMap: texPack.taginePatternMap,
    syncWorldItems,
    syncCustomers: customerManager.syncAndStep,
    getCustomerBubbles: customerManager.getBubbleDescriptors,
    setTargetTile,
    emitChopFlecks,
    emitWashBubbles,
    emitCo2Spray,
    triggerFireOutSteam,
    triggerServeSparkle,
    triggerServeShake,
    updateAmbience,
    dispose,
  };
}

export const buildKitchenScene = buildRiadKitchenScene;
