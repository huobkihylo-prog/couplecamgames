import * as THREE from 'three';
import {
  tileKey,
  tileToWorld,
  type KitchenCarryItem,
  type KitchenMapDef,
  type KitchenMapId,
  type KitchenTileDef,
} from './kitchenMap';
import type { IngredientId } from './kitchenRecipes';
import { getItemVisualSignature, type KitchenEngineState } from './kitchenEngine';

export const KITCHEN_COUNTER_HEIGHT = 0.96;

export interface KitchenChefRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftFoot: THREE.Mesh;
  rightFoot: THREE.Mesh;
  carryAnchor: THREE.Group;
  setHeldItem: (item: KitchenCarryItem | null) => void;
  updateAnimation: (
    dt: number,
    speedRatio: number,
    isCarrying: boolean,
    elapsed: number,
    workMode?: 'none' | 'chop' | 'wash' | 'extinguish',
  ) => void;
  dispose: () => void;
}

export interface BuiltKitchenScene {
  root: THREE.Group;
  highlightGroup: THREE.Group;
  plateStackVisuals: Map<string, THREE.Group[]>;
  surfaceAnchors: Map<string, THREE.Group>;
  lanternFlames: THREE.Mesh[];
  steamPuffs: Array<{ mesh: THREE.Mesh; baseX: number; baseZ: number; phase: number; speed: number }>;
  syncWorldItems: (world: KitchenEngineState) => void;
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

/**
 * Procedural 256x256 Moroccan Zellige geometric mosaic floor texture
 * (warm cream, emerald-teal, terracotta, antique gold) — zero external images.
 */
function createMoroccanZelligeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Warm cream limestone mortar & tile base
    ctx.fillStyle = '#F3E7D3';
    ctx.fillRect(0, 0, size, size);

    // Subtle stone micro-grain speckles for organic warmth
    for (let i = 0; i < 180; i++) {
      const gx = (i * 73) % size;
      const gy = (i * 137) % size;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(139, 94, 52, 0.045)' : 'rgba(255, 252, 245, 0.14)';
      ctx.fillRect(gx, gy, 3, 3);
    }

    // Crisp warm grout grid dividing 2x2 sub-tiles
    const half = size / 2;
    ctx.strokeStyle = 'rgba(148, 114, 78, 0.34)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, size - 2, size - 2);
    ctx.beginPath();
    ctx.moveTo(half, 0);
    ctx.lineTo(half, size);
    ctx.moveTo(0, half);
    ctx.lineTo(size, half);
    ctx.stroke();

    const drawOctagramStar = (cx: number, cy: number, outerR: number, fillHex: string, coreHex: string) => {
      ctx.save();
      ctx.translate(cx, cy);
      // Two overlapping rotated squares forming classic 8-point Moroccan Rub el Hizb star
      const s = outerR * 1.42;
      ctx.fillStyle = fillHex;
      ctx.fillRect(-s / 2, -s / 2, s, s);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-s / 2, -s / 2, s, s);

      // Gold inner diamond border
      ctx.strokeStyle = '#C89B3C';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(-s * 0.36, -s * 0.36, s * 0.72, s * 0.72);

      // Cream & accent center rosette
      ctx.fillStyle = '#FAF3E6';
      ctx.beginPath();
      ctx.arc(0, 0, outerR * 0.42, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = coreHex;
      ctx.beginPath();
      ctx.arc(0, 0, outerR * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    // Alternating emerald-teal and warm terracotta Moroccan stars across 2x2 quadrants
    drawOctagramStar(half * 0.5, half * 0.5, 24, '#0F766E', '#C89B3C');
    drawOctagramStar(half * 1.5, half * 0.5, 24, '#C2592B', '#0F766E');
    drawOctagramStar(half * 0.5, half * 1.5, 24, '#C2592B', '#0F766E');
    drawOctagramStar(half * 1.5, half * 1.5, 24, '#0F766E', '#C89B3C');

    // Antique-gold corner diamond accents on tile intersections
    const drawCornerDiamond = (cx: number, cy: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#C89B3C';
      ctx.fillRect(-8, -8, 16, 16);
      ctx.fillStyle = '#115E59';
      ctx.fillRect(-4, -4, 8, 8);
      ctx.restore();
    };
    drawCornerDiamond(half, half);
    drawCornerDiamond(0, 0);
    drawCornerDiamond(size, 0);
    drawCornerDiamond(0, size);
    drawCornerDiamond(size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 5);
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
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
 * Returns the 100% NON-NEON warm atmospheric lighting & backdrop palette for each Moroccan kitchen.
 */
export function getKitchenSceneAtmosphere(mapId: KitchenMapId): KitchenSceneAtmosphere {
  if (mapId === 'jemaa_night') {
    return {
      bgHex: 0x120e1d,
      fogDensity: 0.013,
      hemiSky: 0xffd28c,
      hemiGround: 0x3b2417,
      hemiIntensity: 0.94,
      keyColor: 0xffcb7d,
      keyIntensity: 1.32,
      hearthColor: 0xff8a30,
      hearthIntensity: 1.48,
      rimColor: 0xd97706,
      rimIntensity: 0.62,
    };
  }
  if (mapId === 'royal_wedding') {
    return {
      bgHex: 0x261b14,
      fogDensity: 0.0095,
      hemiSky: 0xfff9eb,
      hemiGround: 0x8a6d3b,
      hemiIntensity: 1.2,
      keyColor: 0xfff6e0,
      keyIntensity: 1.44,
      hearthColor: 0xf5b942,
      hearthIntensity: 1.18,
      rimColor: 0x0f766e,
      rimIntensity: 0.52,
    };
  }
  // Map #1 (`riad_kitchen`) — exact original warm sunlit Marrakech palette
  return {
    bgHex: 0x261a14,
    fogDensity: 0.011,
    hemiSky: 0xfff3db,
    hemiGround: 0x6b3e26,
    hemiIntensity: 1.05,
    keyColor: 0xfff5e4,
    keyIntensity: 1.35,
    hearthColor: 0xffa94d,
    hearthIntensity: 1.1,
    rimColor: 0x14b8a6,
    rimIntensity: 0.45,
  };
}

/**
 * Procedural 256x256 warm Marrakech sandstone & terracotta plaza cobblestone floor texture
 * for Jemaa el-Fna Night Market — zero external images.
 */
function createJemaaCobblestoneTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Deep warm mortar bed
    ctx.fillStyle = '#4A3122';
    ctx.fillRect(0, 0, size, size);

    const palette = ['#8C6245', '#7B543B', '#A17554', '#6F4B34', '#946849'];
    const rows = 4;
    const rowH = size / rows;

    for (let r = 0; r < rows; r++) {
      const offset = r % 2 === 0 ? 0 : 32;
      const cols = 4;
      const colW = size / cols;
      for (let c = -1; c <= cols; c++) {
        const x = c * colW + offset;
        const y = r * rowH;
        const color = palette[(r * 5 + (c + 2) * 3) % palette.length];
        ctx.fillStyle = color;
        const pad = 3.5;
        ctx.beginPath();
        ctx.roundRect(x + pad, y + pad, colW - pad * 2, rowH - pad * 2, 7);
        ctx.fill();

        // Warm top bevel highlight catching golden bazaar lantern light
        ctx.strokeStyle = 'rgba(255, 224, 178, 0.16)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + pad + 4, y + pad + 2);
        ctx.lineTo(x + colW - pad - 4, y + pad + 2);
        ctx.stroke();

        // Subtle lower shadow edge
        ctx.strokeStyle = 'rgba(28, 16, 10, 0.28)';
        ctx.beginPath();
        ctx.moveTo(x + pad + 4, y + rowH - pad - 2);
        ctx.lineTo(x + colW - pad - 4, y + rowH - pad - 2);
        ctx.stroke();
      }
    }

    // Subtle sandstone mineral grain speckles
    for (let i = 0; i < 240; i++) {
      const gx = (i * 59) % size;
      const gy = (i * 107) % size;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 214, 153, 0.08)' : 'rgba(30, 18, 12, 0.1)';
      ctx.fillRect(gx, gy, 2.5, 2.5);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 5);
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural 256x256 polished cream Carrara marble floor inlaid with 24K antique-gold
 * & deep emerald Moroccan octagram medallions for Royal Wedding Banquet — zero external images.
 */
function createRoyalMarbleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Luminous polished cream Carrara marble base
    ctx.fillStyle = '#F4EDE1';
    ctx.fillRect(0, 0, size, size);

    // Delicate warm marble veining across the slab
    ctx.strokeStyle = 'rgba(196, 174, 142, 0.28)';
    ctx.lineWidth = 1.6;
    for (let v = 0; v < 7; v++) {
      ctx.beginPath();
      const startY = v * 38 + 12;
      ctx.moveTo(0, startY);
      ctx.bezierCurveTo(size * 0.3, startY - 14, size * 0.65, startY + 18, size, startY - 6);
      ctx.stroke();
    }

    // Double antique-gold filigree tile border
    ctx.strokeStyle = '#C99A3B';
    ctx.lineWidth = 3;
    ctx.strokeRect(3, 3, size - 6, size - 6);
    ctx.strokeStyle = 'rgba(15, 118, 110, 0.38)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(11, 11, size - 22, size - 22);

    const drawRoyalMedallion = (cx: number, cy: number, radius: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      const s = radius * 1.42;

      // Outer 24K gold octagram halo
      ctx.fillStyle = '#C99A3B';
      ctx.fillRect(-s * 0.56, -s * 0.56, s * 1.12, s * 1.12);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-s * 0.56, -s * 0.56, s * 1.12, s * 1.12);

      // Deep emerald palace core octagram
      ctx.fillStyle = '#0F766E';
      ctx.fillRect(-s * 0.44, -s * 0.44, s * 0.88, s * 0.88);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-s * 0.44, -s * 0.44, s * 0.88, s * 0.88);

      // Luminous ivory & gold rosette center
      ctx.fillStyle = '#FBF6EC';
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.34, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#D4A43E';
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    // Grand centerpiece octagram + 4 corner gold inlays
    drawRoyalMedallion(size / 2, size / 2, 34);
    const drawCornerInlay = (cx: number, cy: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#C99A3B';
      ctx.fillRect(-10, -10, 20, 20);
      ctx.fillStyle = '#0F766E';
      ctx.fillRect(-5, -5, 10, 10);
      ctx.restore();
    };
    drawCornerInlay(0, 0);
    drawCornerInlay(size, 0);
    drawCornerInlay(0, size);
    drawCornerInlay(size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 5);
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

function disposeObject3D(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (obj.geometry) geometries.add(obj.geometry);
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        materials.add(m);
        const std = m as THREE.MeshStandardMaterial;
        if (std.map) textures.add(std.map);
        if (std.bumpMap) textures.add(std.bumpMap);
        if (std.roughnessMap) textures.add(std.roughnessMap);
      }
    }
  });

  geometries.forEach((g) => g.dispose());
  textures.forEach((t) => t.dispose());
  materials.forEach((m) => m.dispose());
}

/**
 * Builds a vivid, unmistakable 3-12 part composite 3D mesh for any carryable kitchen item
 * (pivoted at bottom-center `y = 0` so it sits flush on counters and inside the chef's hands).
 */
export function createCarryItemMesh(item: KitchenCarryItem, enableShadows: boolean): THREE.Group {
  const g = new THREE.Group();
  g.userData.itemId = item.id;

  const setShadow = (mesh: THREE.Mesh) => {
    mesh.castShadow = enableShadows;
    mesh.receiveShadow = enableShadows;
    return mesh;
  };

  if (item.kind === 'ingredient') {
    const ing = item.ingredientId ?? 'meat';
    if (item.burnt) {
      // Charred blackened ingredient (e.g. burnt Msemen on griddle)
      const charMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.95, metalness: 0.05 });
      const ashMat = new THREE.MeshStandardMaterial({ color: 0x44403c, roughness: 0.92, metalness: 0.02 });
      const disc = setShadow(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.42), charMat));
      disc.position.y = 0.04;
      disc.rotation.y = 0.18;
      g.add(disc);
      const lump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), ashMat);
      lump.scale.set(1.2, 0.55, 1.1);
      lump.position.set(0.04, 0.09, -0.02);
      g.add(lump);
      return g;
    }

    if (ing === 'meat') {
      const redMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.56, metalness: 0.04 });
      const rimMat = new THREE.MeshStandardMaterial({ color: 0xfef2f2, roughness: 0.65, metalness: 0.02 });
      if (item.chopped) {
        // Neatly diced ruby-red Moroccan stewing meat cubes
        const cubes: Array<[number, number, number, number]> = [
          [-0.12, 0.065, -0.09, 0.25],
          [0.09, 0.065, -0.1, -0.4],
          [-0.14, 0.065, 0.09, 0.6],
          [0.08, 0.065, 0.1, 0.15],
          [-0.01, 0.065, 0.0, -0.2],
          [0.01, 0.165, -0.01, 0.5],
        ];
        for (const [cx, cy, cz, ry] of cubes) {
          const cube = setShadow(new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.11, 0.135), redMat));
          cube.position.set(cx, cy, cz);
          cube.rotation.y = ry;
          g.add(cube);
        }
        const fatDot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.06), rimMat);
        fatDot.position.set(0.01, 0.225, -0.01);
        g.add(fatDot);
        return g;
      }

      // Raw T-bone / lamb cut with creamy fat marbling & white bone
      const boneMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.48, metalness: 0.04 });

      const cutA = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.13, 8), redMat));
      cutA.scale.set(1.22, 1, 0.88);
      cutA.position.y = 0.075;
      g.add(cutA);

      const fatRim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.032, 6, 12), rimMat);
      fatRim.rotation.x = Math.PI / 2;
      fatRim.scale.set(1.18, 0.86, 1);
      fatRim.position.y = 0.095;
      g.add(fatRim);

      const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.16, 8), boneMat);
      bone.position.set(0.08, 0.085, 0.02);
      g.add(bone);

      const marble = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 0.04), rimMat);
      marble.position.set(-0.07, 0.145, -0.02);
      marble.rotation.y = 0.4;
      g.add(marble);
      return g;
    }

    if (ing === 'chicken') {
      const meatMat = new THREE.MeshStandardMaterial({ color: 0xe69f58, roughness: 0.54, metalness: 0.05 });
      const glazeMat = new THREE.MeshStandardMaterial({ color: 0xc26d27, roughness: 0.36, metalness: 0.08 });
      if (item.chopped) {
        // Neatly sliced golden-amber chicken cubes
        const pieces: Array<[number, number, number, number]> = [
          [-0.12, 0.06, -0.08, 0.3],
          [0.11, 0.06, -0.07, -0.25],
          [-0.08, 0.06, 0.11, 0.7],
          [0.1, 0.06, 0.09, -0.5],
          [0.0, 0.155, 0.01, 0.2],
        ];
        for (const [px, py, pz, ry] of pieces) {
          const piece = setShadow(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.105, 0.12), px > 0 ? meatMat : glazeMat));
          piece.position.set(px, py, pz);
          piece.rotation.y = ry;
          g.add(piece);
        }
        return g;
      }

      // Raw drumstick with crisp bone
      const boneMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.45, metalness: 0.02 });

      const drum = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), meatMat));
      drum.scale.set(1.25, 0.82, 0.92);
      drum.position.set(-0.06, 0.16, 0);
      g.add(drum);

      const leg = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.12, 0.24, 8), glazeMat));
      leg.rotation.z = -Math.PI / 2;
      leg.position.set(0.14, 0.14, 0);
      g.add(leg);

      const boneTip = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.16, 8), boneMat);
      boneTip.rotation.z = -Math.PI / 2;
      boneTip.position.set(0.29, 0.14, 0);
      g.add(boneTip);

      const knuckleA = new THREE.Mesh(new THREE.SphereGeometry(0.045, 7, 7), boneMat);
      knuckleA.position.set(0.36, 0.165, 0.025);
      g.add(knuckleA);
      const knuckleB = new THREE.Mesh(new THREE.SphereGeometry(0.045, 7, 7), boneMat);
      knuckleB.position.set(0.36, 0.12, -0.025);
      g.add(knuckleB);
      return g;
    }

    if (ing === 'veggies') {
      const carrotMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.52, metalness: 0.02 });
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.68, metalness: 0.02 });
      const tomatoMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.34, metalness: 0.06 });

      if (item.chopped) {
        // Sliced carrot medallions + zucchini rounds + diced tomato wedges
        const coins: Array<[number, number, number, THREE.Material]> = [
          [-0.14, 0.04, -0.08, carrotMat],
          [-0.02, 0.04, -0.11, carrotMat],
          [0.12, 0.04, -0.07, leafMat],
          [-0.12, 0.04, 0.09, leafMat],
          [0.02, 0.04, 0.1, tomatoMat],
          [0.14, 0.04, 0.08, carrotMat],
          [-0.03, 0.11, 0.01, tomatoMat],
          [0.07, 0.105, -0.02, leafMat],
        ];
        for (const [vx, vy, vz, mat] of coins) {
          const slice = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.055, 8), mat));
          slice.position.set(vx, vy, vz);
          g.add(slice);
        }
        return g;
      }

      // Raw bundle: 2 vibrant orange carrots with leafy green tufts + ripe red tomato
      const c1 = setShadow(new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.42, 8), carrotMat));
      c1.rotation.z = -Math.PI / 2.15;
      c1.position.set(0.02, 0.11, 0.08);
      g.add(c1);

      const c2 = setShadow(new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.38, 8), carrotMat));
      c2.rotation.z = -Math.PI / 2.2;
      c2.rotation.y = 0.25;
      c2.position.set(0.04, 0.1, -0.09);
      g.add(c2);

      const tuft = new THREE.Mesh(new THREE.DodecahedronGeometry(0.09, 0), leafMat);
      tuft.position.set(-0.22, 0.13, 0.02);
      g.add(tuft);

      const tomato = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 8), tomatoMat));
      tomato.scale.set(1, 0.85, 1);
      tomato.position.set(0.11, 0.13, -0.01);
      g.add(tomato);

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.04, 0.04, 5), leafMat);
      stem.position.set(0.11, 0.24, -0.01);
      g.add(stem);
      return g;
    }

    if (ing === 'dough') {
      // Cooked on griddle -> crispy golden folded square Msemen!
      if (item.cookStatus === 'ready' || item.cookStatus === 'burning') {
        const goldenMat = new THREE.MeshStandardMaterial({ color: 0xe59a32, roughness: 0.44, metalness: 0.06 });
        const toastSpotMat = new THREE.MeshStandardMaterial({ color: 0x9a4a12, roughness: 0.56, metalness: 0.04 });

        const pastry = setShadow(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.075, 0.46), goldenMat));
        pastry.position.y = 0.045;
        pastry.rotation.y = 0.15;
        g.add(pastry);

        const topLayer = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.028, 0.38), toastSpotMat);
        topLayer.position.y = 0.092;
        topLayer.rotation.y = 0.18;
        g.add(topLayer);

        for (const [sx, sz] of [[-0.1, -0.08], [0.11, 0.06], [-0.04, 0.12]]) {
          const spot = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.012, 7), toastSpotMat);
          spot.position.set(sx, 0.11, sz);
          g.add(spot);
        }
        return g;
      }

      // Raw flour-dusted golden-cream Msemen dough ball + folded square dough sheet
      const doughMat = new THREE.MeshStandardMaterial({ color: 0xf5deb3, roughness: 0.78, metalness: 0.02 });
      const foldMat = new THREE.MeshStandardMaterial({ color: 0xe6be7a, roughness: 0.66, metalness: 0.03 });
      const flourMat = new THREE.MeshStandardMaterial({ color: 0xfffdf8, roughness: 0.9, metalness: 0.0 });

      const square = setShadow(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.065, 0.42), foldMat));
      square.position.y = 0.04;
      square.rotation.y = 0.22;
      g.add(square);

      const ball = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), doughMat));
      ball.scale.set(1.1, 0.68, 1.1);
      ball.position.y = 0.14;
      g.add(ball);

      const flourDust = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.015, 8), flourMat);
      flourDust.position.y = 0.255;
      g.add(flourDust);
      return g;
    }

    // 'mint_tea' — Lush bundle of fresh Moroccan Nana mint sprigs tied with gold twine
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.72, metalness: 0.02 });
    const leafBrightMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.62, metalness: 0.04 });
    const twineMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55, metalness: 0.12 });

    const bundle = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.34, 7), stemMat));
    bundle.rotation.z = Math.PI / 2.2;
    bundle.position.set(0.04, 0.1, 0);
    g.add(bundle);

    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.018, 6, 12), twineMat);
    tie.rotation.y = Math.PI / 2;
    tie.position.set(0.04, 0.1, 0);
    g.add(tie);

    const leafOffsets: Array<[number, number, number]> = [
      [-0.14, 0.16, 0.09],
      [-0.18, 0.2, -0.05],
      [-0.08, 0.22, -0.09],
      [-0.22, 0.14, 0.04],
    ];
    for (const [lx, ly, lz] of leafOffsets) {
      const leaf = setShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.095, 0), leafBrightMat));
      leaf.scale.set(1.15, 0.6, 0.9);
      leaf.position.set(lx, ly, lz);
      g.add(leaf);
    }
    return g;
  }

  if (item.kind === 'plate') {
    // Mint Tea serves on an ornate hammered silver mini-tray with 2 translucent emerald-mint tea glasses
    if (item.platedDishId === 'mint_tea') {
      const silverMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.9 });
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a23c, roughness: 0.26, metalness: 0.82 });
      const teaGlassMat = new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: 0x065f46,
        emissiveIntensity: 0.22,
        roughness: 0.15,
        metalness: 0.15,
        transparent: true,
        opacity: 0.84,
      });
      const mintMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6 });

      const tray = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.31, 0.045, 18), silverMat));
      tray.position.y = 0.025;
      g.add(tray);

      const trayRim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.02, 7, 18), goldMat);
      trayRim.rotation.x = Math.PI / 2;
      trayRim.position.y = 0.05;
      g.add(trayRim);

      for (const gx of [-0.13, 0.13]) {
        const glass = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.062, 0.21, 10), teaGlassMat));
        glass.position.set(gx, 0.15, 0.02);
        g.add(glass);

        const glassBand = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.012, 6, 12), goldMat);
        glassBand.rotation.x = Math.PI / 2;
        glassBand.position.set(gx, 0.23, 0.02);
        g.add(glassBand);
      }
      const mintSprig = new THREE.Mesh(new THREE.DodecahedronGeometry(0.065, 0), mintMat);
      mintSprig.position.set(0, 0.095, -0.14);
      g.add(mintSprig);
      return g;
    }

    // Crisp glazed Moroccan ceramic plate with emerald & antique-gold rim bands
    const porcelainMat = new THREE.MeshStandardMaterial({
      color: item.dirty ? 0xe7dfd1 : 0xfffdf7,
      roughness: item.dirty ? 0.56 : 0.22,
      metalness: 0.06,
    });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.3, metalness: 0.18 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a23c, roughness: 0.26, metalness: 0.78 });

    const base = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.26, 0.06, 18), porcelainMat));
    base.position.y = 0.032;
    g.add(base);

    const emeraldRim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.022, 7, 18), rimMat);
    emeraldRim.rotation.x = Math.PI / 2;
    emeraldRim.position.y = 0.062;
    g.add(emeraldRim);

    const goldRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.012, 6, 16), goldMat);
    goldRing.rotation.x = Math.PI / 2;
    goldRing.position.y = 0.064;
    g.add(goldRing);

    // Dirty plate smudges
    if (item.dirty) {
      const smudgeMat = new THREE.MeshStandardMaterial({ color: 0x7c3f1d, roughness: 0.85 });
      const sm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.012, 8), smudgeMat);
      sm1.position.set(-0.07, 0.067, 0.05);
      sm1.scale.set(1.2, 1, 0.75);
      g.add(sm1);
      const sm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.012, 7), smudgeMat);
      sm2.position.set(0.1, 0.067, -0.06);
      g.add(sm2);
      const sm3 = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.012, 6), smudgeMat);
      sm3.position.set(0.03, 0.067, 0.12);
      g.add(sm3);
      return g;
    }

    // Distinct 3D Plated Moroccan Dishes on top of the ceramic plate
    if (item.platedDishId === 'tagine_meat') {
      const sauceMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.35 });
      const beefMat = new THREE.MeshStandardMaterial({ color: 0x5c2018, roughness: 0.52 });
      const pruneMat = new THREE.MeshStandardMaterial({ color: 0x2e1065, roughness: 0.32 });
      const almondMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.4 });

      const sauce = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.025, 14), sauceMat);
      sauce.position.y = 0.072;
      g.add(sauce);

      const dome = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), beefMat));
      dome.scale.set(1.05, 0.9, 1.05);
      dome.position.y = 0.075;
      g.add(dome);

      for (const [px, pz] of [[-0.09, 0.06], [0.1, 0.04], [0.0, -0.1]]) {
        const prune = new THREE.Mesh(new THREE.SphereGeometry(0.048, 7, 7), pruneMat);
        prune.position.set(px, 0.18, pz);
        g.add(prune);
      }
      for (const [ax, az] of [[-0.04, -0.04], [0.06, -0.05], [0.01, 0.09]]) {
        const alm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.025), almondMat);
        alm.position.set(ax, 0.245, az);
        alm.rotation.y = ax * 8;
        g.add(alm);
      }
    } else if (item.platedDishId === 'tagine_chicken') {
      const saffronSauce = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.32 });
      const chickenMat = new THREE.MeshStandardMaterial({ color: 0xe69f42, roughness: 0.45 });
      const oliveMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.36 });
      const lemonMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });

      const sauce = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.025, 14), saffronSauce);
      sauce.position.y = 0.072;
      g.add(sauce);

      const dome = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), chickenMat));
      dome.scale.set(1.05, 0.88, 1.05);
      dome.position.y = 0.075;
      g.add(dome);

      for (const [ox, oz] of [[-0.1, -0.06], [0.11, -0.04], [-0.07, 0.1], [0.09, 0.09]]) {
        const olive = new THREE.Mesh(new THREE.SphereGeometry(0.042, 7, 7), oliveMat);
        olive.position.set(ox, 0.16, oz);
        g.add(olive);
      }
      const lemon = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 7, 1, false, 0, Math.PI), lemonMat);
      lemon.position.set(0, 0.24, 0);
      lemon.rotation.x = 0.35;
      g.add(lemon);
    } else if (item.platedDishId === 'tagine_veggies') {
      const brothMat = new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.36 });
      const carrotMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.46 });
      const zucchMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.5 });
      const tomatoMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.38 });

      const broth = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.025, 14), brothMat);
      broth.position.y = 0.072;
      g.add(broth);

      const vegItems: Array<[number, number, number, THREE.Material]> = [
        [-0.1, 0.12, -0.06, carrotMat],
        [0.1, 0.12, -0.06, zucchMat],
        [-0.1, 0.12, 0.09, zucchMat],
        [0.1, 0.12, 0.09, carrotMat],
        [0, 0.19, 0, tomatoMat],
      ];
      for (const [vx, vy, vz, mat] of vegItems) {
        const m = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 7), mat));
        m.scale.set(1.1, 0.72, 1.1);
        m.position.set(vx, vy, vz);
        g.add(m);
      }
    } else if (item.platedDishId === 'royal_couscous') {
      // Tall golden semolina pyramid crowned with braised meat, carrots & zucchini!
      const semolinaMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.74 });
      const meatMat = new THREE.MeshStandardMaterial({ color: 0x6b2218, roughness: 0.52 });
      const carrotMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.48 });
      const zucchMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.52 });

      const pyramid = setShadow(new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.32, 12), semolinaMat));
      pyramid.position.y = 0.22;
      g.add(pyramid);

      const meatCrown = setShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.085, 0), meatMat));
      meatCrown.position.y = 0.35;
      g.add(meatCrown);

      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const vegMat = i % 2 === 0 ? carrotMat : zucchMat;
        const piece = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.14, 0.055), vegMat);
        piece.position.set(Math.cos(ang) * 0.14, 0.19, Math.sin(ang) * 0.14);
        piece.rotation.z = Math.cos(ang) * 0.45;
        piece.rotation.x = -Math.sin(ang) * 0.45;
        g.add(piece);
      }
    } else if (item.platedDishId === 'hot_msemen') {
      // Stacked flaky golden folded square Moroccan Msemen pastries
      const goldenMat = new THREE.MeshStandardMaterial({ color: 0xe59a32, roughness: 0.42, metalness: 0.06 });
      const honeyMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.34, metalness: 0.12 });

      const layer1 = setShadow(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.065, 0.36), goldenMat));
      layer1.position.y = 0.095;
      layer1.rotation.y = 0.15;
      g.add(layer1);

      const layer2 = setShadow(new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.06, 0.33), goldenMat));
      layer2.position.y = 0.16;
      layer2.rotation.y = 0.58;
      g.add(layer2);

      const glaze = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.015, 10), honeyMat);
      glaze.position.y = 0.196;
      g.add(glaze);
    }

    return g;
  }

  if (item.kind === 'tagine_pot') {
    const isBurnt = Boolean(item.burnt);
    const hasContents = Boolean(item.contents && item.contents.length > 0);
    // Iconic traditional glazed terracotta Moroccan Tagine (charred dark soot when burnt)
    const clayMat = new THREE.MeshStandardMaterial({
      color: isBurnt ? 0x292524 : 0xc24e24,
      roughness: isBurnt ? 0.92 : 0.42,
      metalness: isBurnt ? 0.04 : 0.08,
    });
    const clayDarkMat = new THREE.MeshStandardMaterial({
      color: isBurnt ? 0x1c1917 : 0x8c3214,
      roughness: isBurnt ? 0.95 : 0.58,
      metalness: 0.05,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: isBurnt ? 0x57534e : 0xd4a23c,
      roughness: isBurnt ? 0.78 : 0.26,
      metalness: isBurnt ? 0.3 : 0.82,
    });

    const dish = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.3, 0.14, 14), clayDarkMat));
    dish.position.y = 0.07;
    g.add(dish);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.032, 8, 16), brassMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.145;
    g.add(rim);

    // Subtle rich stew rim peeking under lid when loaded
    if (hasContents) {
      const stewGlow = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.35, 0.04, 14),
        new THREE.MeshStandardMaterial({
          color: isBurnt ? 0x0c0a09 : 0xea580c,
          emissive: isBurnt ? 0x000000 : 0x9a3412,
          emissiveIntensity: isBurnt ? 0 : 0.35,
          roughness: 0.5,
        }),
      );
      stewGlow.position.y = 0.16;
      g.add(stewGlow);
    }

    const lidGroup = new THREE.Group();
    lidGroup.name = 'cooking_lid';
    const coneLid = setShadow(new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.44, 14), clayMat));
    coneLid.position.y = 0.365;
    lidGroup.add(coneLid);

    const lidBand = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.018, 6, 14), brassMat);
    lidBand.rotation.x = Math.PI / 2;
    lidBand.position.y = 0.29;
    lidGroup.add(lidBand);

    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.045, 0.08, 10), clayDarkMat);
    finial.position.y = 0.6;
    lidGroup.add(finial);
    g.add(lidGroup);
    return g;
  }

  if (item.kind === 'couscoussier') {
    const isBurnt = Boolean(item.burnt);
    const brassMat = new THREE.MeshStandardMaterial({
      color: isBurnt ? 0x3f3a34 : 0xd9a63c,
      roughness: isBurnt ? 0.88 : 0.24,
      metalness: isBurnt ? 0.25 : 0.86,
    });
    const brassDarkMat = new THREE.MeshStandardMaterial({
      color: isBurnt ? 0x1c1917 : 0xa6741e,
      roughness: isBurnt ? 0.92 : 0.36,
      metalness: isBurnt ? 0.2 : 0.78,
    });

    const lowerPot = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.27, 0.3, 14), brassMat));
    lowerPot.position.y = 0.15;
    g.add(lowerPot);

    const waistRing = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.025, 7, 14), brassDarkMat);
    waistRing.rotation.x = Math.PI / 2;
    waistRing.position.y = 0.3;
    g.add(waistRing);

    const steamerTop = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.29, 0.26, 14), brassMat));
    steamerTop.position.y = 0.43;
    g.add(steamerTop);

    const lidGroup = new THREE.Group();
    lidGroup.name = 'cooking_lid';
    const domeLid = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.33, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), brassDarkMat));
    domeLid.scale.set(1, 0.52, 1);
    domeLid.position.y = 0.56;
    lidGroup.add(domeLid);

    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), brassMat);
    knob.position.y = 0.76;
    lidGroup.add(knob);
    g.add(lidGroup);

    // Side loop handles
    for (const side of [-1, 1]) {
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 6, 10), brassDarkMat);
      handle.position.set(side * 0.35, 0.42, 0);
      g.add(handle);
    }
    return g;
  }

  if (item.kind === 'berrad_teapot') {
    const isReady = item.cookStatus === 'ready';
    // Iconic gleaming silver Moroccan Mint Teapot (Berrad) with tall spout, dome lid & handle
    const silverMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.92 });
    const silverTrimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.85 });

    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.07, 12), silverTrimMat);
    foot.position.y = 0.035;
    g.add(foot);

    const belly = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), silverMat));
    belly.scale.set(1, 0.88, 1);
    belly.position.y = 0.24;
    g.add(belly);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.12, 12), silverMat);
    neck.position.y = 0.43;
    g.add(neck);

    const dome = setShadow(new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.18, 12), silverMat));
    dome.position.y = 0.56;
    g.add(dome);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), silverTrimMat);
    finial.position.y = 0.66;
    g.add(finial);

    // Graceful curved spout + tiny mint leaf accent when freshly brewed
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.048, 0.34, 8), silverMat);
    spout.rotation.z = -0.62;
    spout.position.set(0.22, 0.34, 0);
    g.add(spout);

    if (isReady) {
      const mintAccent = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.055, 0),
        new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x15803d, emissiveIntensity: 0.35 }),
      );
      mintAccent.position.set(0.32, 0.48, 0);
      g.add(mintAccent);
    }

    // Scrolled rear handle
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.022, 7, 12, Math.PI * 1.35), silverTrimMat);
    handle.rotation.z = Math.PI * 0.32;
    handle.position.set(-0.22, 0.3, 0);
    g.add(handle);
    return g;
  }

  // 'fire_extinguisher' — Vivid crimson tank, brass valve, black handle & hose nozzle
  const redTankMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.28, metalness: 0.22 });
  const labelMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.55, metalness: 0.02 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a23c, roughness: 0.28, metalness: 0.84 });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.62, metalness: 0.15 });

  const tank = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.48, 12), redTankMat));
  tank.position.y = 0.24;
  g.add(tank);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), redTankMat);
  dome.position.y = 0.48;
  g.add(dome);

  const labelBand = new THREE.Mesh(new THREE.CylinderGeometry(0.154, 0.154, 0.16, 12, 1, true), labelMat);
  labelBand.position.y = 0.26;
  g.add(labelBand);

  const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.1, 8), brassMat);
  valve.position.y = 0.65;
  g.add(valve);

  const lever = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.032, 0.04), blackMat);
  lever.position.set(-0.07, 0.7, 0);
  lever.rotation.z = 0.24;
  g.add(lever);

  const horn = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 8), blackMat);
  horn.rotation.z = -Math.PI / 2.2;
  horn.position.set(0.18, 0.56, 0);
  g.add(horn);

  return g;
}

export interface KitchenChefSlotTheme {
  slot: 0 | 1 | 2 | 3;
  apronHex: number;
  trimHex: number;
  hatStyle: 'fez' | 'toque';
  ringColor: number;
  ringHexCss: string;
  pillBgCss: string;
}

export const KITCHEN_CHEF_SLOT_THEMES: readonly KitchenChefSlotTheme[] = [
  {
    slot: 0,
    apronHex: 0x0f766e, // Emerald
    trimHex: 0xd4a23c, // Gold
    hatStyle: 'fez',
    ringColor: 0x10b981,
    ringHexCss: '#10B981',
    pillBgCss: 'rgba(15, 118, 110, 0.94)',
  },
  {
    slot: 1,
    apronHex: 0x1d4ed8, // Royal Sapphire
    trimHex: 0xd4a23c, // Gold
    hatStyle: 'toque',
    ringColor: 0x38bdf8,
    ringHexCss: '#38BDF8',
    pillBgCss: 'rgba(29, 78, 216, 0.94)',
  },
  {
    slot: 2,
    apronHex: 0xc2592b, // Terracotta Saffron
    trimHex: 0xfef3c7, // Cream
    hatStyle: 'fez',
    ringColor: 0xf59e0b,
    ringHexCss: '#F59E0B',
    pillBgCss: 'rgba(180, 83, 9, 0.94)',
  },
  {
    slot: 3,
    apronHex: 0x7e22ce, // Amethyst Plum
    trimHex: 0xd4a23c, // Gold
    hatStyle: 'toque',
    ringColor: 0xec4899,
    ringHexCss: '#EC4899',
    pillBgCss: 'rgba(126, 34, 206, 0.94)',
  },
] as const;

export function getKitchenChefSlotTheme(slotIndex: number): KitchenChefSlotTheme {
  const safe = ((Math.trunc(slotIndex) % 4) + 4) % 4;
  return KITCHEN_CHEF_SLOT_THEMES[safe];
}

/**
 * Builds the charming 3D Low-Poly Moroccan Chef avatar with white culinary jacket,
 * slot-distinct apron & embroidered belt, glowing color-coded floor ring, bobbing walk animation,
 * outstretched carrying hands, and traditional red Moroccan Fez (`tarboush`) or white Chef Toque.
 */
export function buildKitchenChefRig(
  slotOrHat: number | 'fez' | 'toque',
  enableShadows: boolean,
): KitchenChefRig {
  const theme: KitchenChefSlotTheme =
    typeof slotOrHat === 'number'
      ? getKitchenChefSlotTheme(slotOrHat)
      : slotOrHat === 'toque'
        ? KITCHEN_CHEF_SLOT_THEMES[1]
        : KITCHEN_CHEF_SLOT_THEMES[0];
  const hatStyle = typeof slotOrHat === 'number' ? theme.hatStyle : slotOrHat;

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const setShadow = (mesh: THREE.Mesh) => {
    mesh.castShadow = enableShadows;
    mesh.receiveShadow = enableShadows;
    return mesh;
  };

  // Soft contact shadow disc grounded at floor level (prevents floating)
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.45, 20),
    new THREE.MeshBasicMaterial({
      color: 0x2c1b0e,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.018;
  root.add(shadowDisc);

  // Crisp glowing player-colored ground ring for instant multi-chef spatial clarity
  const floorRing = new THREE.Mesh(
    new THREE.RingGeometry(0.46, 0.58, 28),
    new THREE.MeshBasicMaterial({
      color: theme.ringColor,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  floorRing.rotation.x = -Math.PI / 2;
  floorRing.position.y = 0.025;
  root.add(floorRing);

  const jacketMat = new THREE.MeshStandardMaterial({ color: 0xfdfbf7, roughness: 0.58, metalness: 0.02 });
  const apronMat = new THREE.MeshStandardMaterial({ color: theme.apronHex, roughness: 0.62, metalness: 0.05 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: theme.trimHex,
    roughness: theme.trimHex === 0xfef3c7 ? 0.45 : 0.3,
    metalness: theme.trimHex === 0xfef3c7 ? 0.18 : 0.72,
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6b58a, roughness: 0.64, metalness: 0.02 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.72, metalness: 0.05 });
  const darkDetailMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.1 });

  // Feet / Moroccan leather babouches
  const leftFoot = setShadow(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 0.28), shoeMat));
  leftFoot.position.set(-0.14, 0.075, 0.03);
  bodyGroup.add(leftFoot);

  const rightFoot = setShadow(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 0.28), shoeMat));
  rightFoot.position.set(0.14, 0.075, 0.03);
  bodyGroup.add(rightFoot);

  // Lower apron skirt / pants
  const lowerBody = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.33, 0.44, 12), apronMat));
  lowerBody.position.y = 0.36;
  bodyGroup.add(lowerBody);

  // Embroidered Moroccan waist belt
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.295, 0.295, 0.08, 12), trimMat);
  belt.position.y = 0.58;
  bodyGroup.add(belt);

  // White double-breasted culinary jacket torso
  const torso = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.29, 0.46, 12), jacketMat));
  torso.position.y = 0.84;
  bodyGroup.add(torso);

  // Front brass/cream jacket buttons
  for (const bx of [-0.07, 0.07]) {
    for (const by of [0.74, 0.88]) {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), trimMat);
      btn.position.set(bx, by, 0.275);
      bodyGroup.add(btn);
    }
  }

  // Scarf / neck collar matching apron color
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.042, 7, 12), apronMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.07;
  bodyGroup.add(collar);

  // Head
  const head = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 12), skinMat));
  head.position.y = 1.29;
  bodyGroup.add(head);

  // Expressive eyes & cheerful chef mustache facing +Z
  for (const ex of [-0.085, 0.085]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 7, 7), darkDetailMat);
    eye.position.set(ex, 1.32, 0.22);
    bodyGroup.add(eye);
  }
  const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.042, 0.045), darkDetailMat);
  mustache.position.set(0, 1.22, 0.24);
  bodyGroup.add(mustache);

  // Hat: Traditional Red Moroccan Fez (Tarboush) OR Classic White Chef Toque
  if (hatStyle === 'fez') {
    const fezMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.72, metalness: 0.04 });
    const fez = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 0.28, 12), fezMat));
    fez.position.y = 1.58;
    bodyGroup.add(fez);

    const fezBand = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.018, 6, 12), trimMat);
    fezBand.rotation.x = Math.PI / 2;
    fezBand.position.y = 1.46;
    bodyGroup.add(fezBand);

    const tasselCord = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.028, 0.22, 6), darkDetailMat);
    tasselCord.position.set(0.18, 1.58, -0.05);
    tasselCord.rotation.z = -0.35;
    bodyGroup.add(tasselCord);
  } else {
    const toqueBand = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.22, 0.16, 12), jacketMat));
    toqueBand.position.y = 1.52;
    bodyGroup.add(toqueBand);

    const toqueTrim = new THREE.Mesh(new THREE.TorusGeometry(0.218, 0.015, 6, 12), apronMat);
    toqueTrim.rotation.x = Math.PI / 2;
    toqueTrim.position.y = 1.46;
    bodyGroup.add(toqueTrim);

    const puffOffsets: Array<[number, number, number, number]> = [
      [0, 1.72, 0, 0.2],
      [-0.13, 1.67, 0.08, 0.13],
      [0.13, 1.67, 0.08, 0.13],
      [0, 1.68, -0.12, 0.14],
    ];
    for (const [px, py, pz, r] of puffOffsets) {
      const puff = setShadow(new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), jacketMat));
      puff.position.set(px, py, pz);
      bodyGroup.add(puff);
    }
  }

  // Articulated Left & Right Arms + Hands
  const buildArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.34, 0.96, 0);

    const sleeve = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.34, 8), jacketMat));
    sleeve.position.y = -0.15;
    arm.add(sleeve);

    const hand = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.082, 8, 8), skinMat));
    hand.position.y = -0.34;
    arm.add(hand);

    return arm;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  bodyGroup.add(leftArm);
  bodyGroup.add(rightArm);

  // Mini gleaming chef's knife held in right hand during active chopping
  const chopKnifeGroup = new THREE.Group();
  const chopBlade = new THREE.Mesh(
    new THREE.BoxGeometry(0.028, 0.09, 0.3),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.9 }),
  );
  chopBlade.position.set(0, -0.34, 0.22);
  chopKnifeGroup.add(chopBlade);
  const chopHandle = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.045, 0.14),
    shoeMat,
  );
  chopHandle.position.set(0, -0.33, 0.03);
  chopKnifeGroup.add(chopHandle);
  chopKnifeGroup.visible = false;
  rightArm.add(chopKnifeGroup);

  // Carry anchor right in front of outstretched hands so carried items are 100% readable
  const carryAnchor = new THREE.Group();
  carryAnchor.position.set(0, 0.88, 0.56);
  bodyGroup.add(carryAnchor);

  let currentCarryMesh: THREE.Group | null = null;
  let currentCarrySig = 'empty';
  let walkCycle = 0;

  const setHeldItem = (item: KitchenCarryItem | null) => {
    const nextSig = getItemVisualSignature(item);
    if (nextSig === currentCarrySig) return;
    currentCarrySig = nextSig;

    if (currentCarryMesh) {
      carryAnchor.remove(currentCarryMesh);
      disposeObject3D(currentCarryMesh);
      currentCarryMesh = null;
    }
    if (item) {
      currentCarryMesh = createCarryItemMesh(item, enableShadows);
      carryAnchor.add(currentCarryMesh);
    }
  };

  const updateAnimation = (
    dt: number,
    speedRatio: number,
    isCarrying: boolean,
    elapsed: number,
    workMode: 'none' | 'chop' | 'wash' | 'extinguish' = 'none',
  ) => {
    const clampedSpeed = Math.max(0, Math.min(1, speedRatio));
    if (clampedSpeed > 0.05) {
      walkCycle += dt * (9.5 + clampedSpeed * 5.0);
    }

    // Crisp cute bobbing gait synced to movement speed
    const bob =
      clampedSpeed > 0.05
        ? Math.abs(Math.sin(walkCycle)) * 0.085 * clampedSpeed
        : workMode !== 'none'
          ? Math.abs(Math.sin(elapsed * 18)) * 0.032
          : Math.sin(elapsed * 2.4) * 0.015;
    bodyGroup.position.y = bob;
    bodyGroup.rotation.z = clampedSpeed > 0.05 ? Math.sin(walkCycle) * 0.065 * clampedSpeed : 0;

    // Animated feet
    const stride = clampedSpeed > 0.05 ? Math.sin(walkCycle) * 0.16 * clampedSpeed : 0;
    leftFoot.position.z = 0.03 + stride;
    rightFoot.position.z = 0.03 - stride;

    chopKnifeGroup.visible = workMode === 'chop' && !isCarrying;

    if (workMode === 'chop' && !isCarrying) {
      // Brisk knife-chopping bob on right arm + stabilizing left arm
      leftArm.rotation.x += (-1.05 - leftArm.rotation.x) * Math.min(1, dt * 18);
      const chopWave = Math.sin(elapsed * 26) * 0.45;
      rightArm.rotation.x = -1.15 + chopWave;
      leftArm.rotation.z = 0.22;
      rightArm.rotation.z = -0.14;
    } else if (workMode === 'wash' && !isCarrying) {
      // Rhythmic double-hand sink scrubbing motion
      const scrub = Math.sin(elapsed * 16) * 0.22;
      leftArm.rotation.x = -1.12 + scrub;
      rightArm.rotation.x = -1.12 - scrub;
      leftArm.rotation.z = 0.16 + Math.cos(elapsed * 16) * 0.1;
      rightArm.rotation.z = -0.16 + Math.cos(elapsed * 16) * 0.1;
    } else if (workMode === 'extinguish' && isCarrying) {
      // Braced forward stance with crisp pressurized spray recoil
      const recoil = Math.sin(elapsed * 42) * 0.06;
      leftArm.rotation.x = -1.32 + recoil;
      rightArm.rotation.x = -1.28 - recoil;
      leftArm.rotation.z = 0.2;
      rightArm.rotation.z = -0.2;
    } else {
      // Arms raise cleanly forward when carrying an item, otherwise swing gently with stride
      const targetArmX = isCarrying ? -1.25 : 0;
      const armSwing = isCarrying ? 0 : stride * 2.4;
      leftArm.rotation.x += (targetArmX - armSwing - leftArm.rotation.x) * Math.min(1, dt * 14);
      rightArm.rotation.x += (targetArmX + armSwing - rightArm.rotation.x) * Math.min(1, dt * 14);
      leftArm.rotation.z = isCarrying ? 0.18 : 0.08;
      rightArm.rotation.z = isCarrying ? -0.18 : -0.08;
    }

    // Slight energetic tilt / spray recoil on carried item
    if (currentCarryMesh) {
      const recoilZ = workMode === 'extinguish' ? Math.sin(elapsed * 46) * 0.035 : 0;
      carryAnchor.position.y = 0.88 + Math.sin(walkCycle * 2) * 0.022 * clampedSpeed;
      carryAnchor.position.z = 0.56 + recoilZ;
    }
  };

  return {
    root,
    bodyGroup,
    leftArm,
    rightArm,
    leftFoot,
    rightFoot,
    carryAnchor,
    setHeldItem,
    updateAnimation,
    dispose: () => {
      setHeldItem(null);
      disposeObject3D(root);
    },
  };
}

/**
 * Builds the complete warm, non-neon AAA Low-Poly Moroccan Riad Kitchen 3D Scene
 * for the 14 x 10 grid, including Zellige floor, tadelakt walls, pierced brass lanterns,
 * all perimeter stations, central prep island, dynamic surface items, and target highlight.
 */
export function buildRiadKitchenScene(
  map: KitchenMapDef,
  maxAnisotropy: number,
  enableShadows: boolean,
  maxFxParticles = 72,
): BuiltKitchenScene {
  const root = new THREE.Group();
  const plateStackVisuals = new Map<string, THREE.Group[]>();
  const surfaceAnchors = new Map<string, THREE.Group>();
  const renderedItemIds = new Map<string, string | null>();
  const lanternFlames: THREE.Mesh[] = [];
  const steamPuffs: Array<{ mesh: THREE.Mesh; baseX: number; baseZ: number; phase: number; speed: number }> = [];

  const setShadow = (mesh: THREE.Mesh, cast = true, receive = true) => {
    mesh.castShadow = enableShadows && cast;
    mesh.receiveShadow = enableShadows && receive;
    return mesh;
  };

  const totalW = map.cols * map.tileSize;
  const totalD = map.rows * map.tileSize;
  const isJemaa = map.theme === 'jemaa_night';
  const isRoyal = map.theme === 'royal_wedding';

  // Theme-specific 100% NON-NEON Moroccan materials (Map #1 Riad stays 100% unchanged!)
  const floorTex = isJemaa
    ? createJemaaCobblestoneTexture(maxAnisotropy)
    : isRoyal
      ? createRoyalMarbleTexture(maxAnisotropy)
      : createMoroccanZelligeTexture(maxAnisotropy);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    color: 0xffffff,
    roughness: isJemaa ? 0.64 : isRoyal ? 0.24 : 0.44,
    metalness: isJemaa ? 0.04 : isRoyal ? 0.14 : 0.06,
  });

  const tadelaktWallMat = new THREE.MeshStandardMaterial({
    color: isJemaa ? 0x6f4331 : isRoyal ? 0xf2e7d5 : 0xe2ccb0,
    roughness: isJemaa ? 0.9 : isRoyal ? 0.68 : 0.86,
    metalness: isRoyal ? 0.05 : 0.02,
  });
  const terracottaCopingMat = new THREE.MeshStandardMaterial({
    color: isJemaa ? 0x4b2a1b : isRoyal ? 0xc99a3b : 0xc2542d,
    roughness: isJemaa ? 0.78 : isRoyal ? 0.32 : 0.68,
    metalness: isRoyal ? 0.72 : 0.05,
  });
  const cedarMat = new THREE.MeshStandardMaterial({
    color: isJemaa ? 0x4e2d1a : isRoyal ? 0x0c5952 : 0x6b3e26,
    roughness: isJemaa ? 0.82 : isRoyal ? 0.56 : 0.74,
    metalness: isRoyal ? 0.12 : 0.05,
  });
  const cedarDarkMat = new THREE.MeshStandardMaterial({
    color: isJemaa ? 0x2b2523 : isRoyal ? 0xf4ece0 : 0x4a2918,
    roughness: isJemaa ? 0.54 : isRoyal ? 0.62 : 0.78,
    metalness: isJemaa ? 0.58 : 0.04,
  });
  const marbleTopMat = new THREE.MeshStandardMaterial({
    color: isJemaa ? 0xb87240 : isRoyal ? 0xf8f3e9 : 0xede2cf,
    roughness: isJemaa ? 0.34 : isRoyal ? 0.24 : 0.42,
    metalness: isJemaa ? 0.44 : isRoyal ? 0.1 : 0.05,
  });
  const emeraldZelligeMat = new THREE.MeshStandardMaterial({
    color: isJemaa ? 0x9b2226 : isRoyal ? 0x0f766e : 0x0f766e,
    roughness: isJemaa ? 0.58 : 0.34,
    metalness: isJemaa ? 0.08 : 0.14,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: isRoyal ? 0xd9a83e : 0xc89b3c,
    roughness: isRoyal ? 0.22 : 0.28,
    metalness: isRoyal ? 0.88 : 0.84,
  });
  const castIronMat = new THREE.MeshStandardMaterial({
    color: 0x262626,
    roughness: 0.56,
    metalness: 0.62,
  });
  const emberGlowMat = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    emissive: 0xd9480f,
    emissiveIntensity: isJemaa ? 0.92 : 0.72,
    roughness: 0.7,
    metalness: 0.02,
  });
  const oliveWoodMat = new THREE.MeshStandardMaterial({
    color: 0xb7844e,
    roughness: 0.62,
    metalness: 0.04,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.22,
    metalness: 0.9,
  });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x2dd4bf,
    emissive: 0x0f766e,
    emissiveIntensity: 0.25,
    roughness: 0.18,
    metalness: 0.15,
    transparent: true,
    opacity: 0.85,
  });

  // 1. Procedural Floor + Courtyard / Plaza / Palace Plinth Base
  const floorMesh = setShadow(
    new THREE.Mesh(new THREE.PlaneGeometry(totalW, totalD), floorMat),
    false,
    true,
  );
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = 0;
  root.add(floorMesh);

  const plinthMat = isRoyal
    ? new THREE.MeshStandardMaterial({ color: 0x0f5e56, roughness: 0.45, metalness: 0.16 })
    : terracottaCopingMat;
  const plinthMesh = new THREE.Mesh(
    new THREE.BoxGeometry(totalW + 0.9, 0.5, totalD + 0.9),
    plinthMat,
  );
  plinthMesh.position.y = -0.26;
  root.add(plinthMesh);

  // 2. Warm Moroccan Perimeter Architecture Walls (North, West, East with Dynamic Serving Pass Arch Cutout)
  // South edge has NO tall wall so the angled ~52° camera has a 100% unobstructed view of South counters!
  const wallH = isJemaa ? 2.85 : isRoyal ? 3.35 : 3.1;
  const wallThick = 0.44;
  const halfW = totalW / 2;
  const halfD = totalD / 2;

  // North back wall
  const northWall = setShadow(
    new THREE.Mesh(new THREE.BoxGeometry(totalW + wallThick * 2, wallH, wallThick), tadelaktWallMat),
    true,
    true,
  );
  northWall.position.set(0, wallH / 2, -halfD - wallThick / 2);
  root.add(northWall);

  const northCoping = new THREE.Mesh(
    new THREE.BoxGeometry(totalW + wallThick * 2 + 0.16, 0.2, wallThick + 0.16),
    terracottaCopingMat,
  );
  northCoping.position.set(0, wallH + 0.1, -halfD - wallThick / 2);
  root.add(northCoping);

  // Decorative dado & pilasters along North wall
  const northDado = new THREE.Mesh(
    new THREE.BoxGeometry(totalW, 0.42, 0.08),
    emeraldZelligeMat,
  );
  northDado.position.set(0, 1.32, -halfD + 0.03);
  root.add(northDado);

  for (let ax = -7.2; ax <= 7.21; ax += 3.6) {
    const pilaster = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, wallH - 0.15, 0.16),
      isRoyal ? brassMat : cedarMat,
    );
    pilaster.position.set(ax, wallH / 2, -halfD + 0.06);
    root.add(pilaster);
  }

  // West wall
  const westWall = setShadow(
    new THREE.Mesh(new THREE.BoxGeometry(wallThick, wallH, totalD), tadelaktWallMat),
    true,
    true,
  );
  westWall.position.set(-halfW - wallThick / 2, wallH / 2, 0);
  root.add(westWall);

  const westCoping = new THREE.Mesh(
    new THREE.BoxGeometry(wallThick + 0.16, 0.2, totalD + 0.16),
    terracottaCopingMat,
  );
  westCoping.position.set(-halfW - wallThick / 2, wallH + 0.1, 0);
  root.add(westCoping);

  // East wall split dynamically around the map's Serving Pass Window!
  const passTiles = map.tiles
    .filter((t) => t.kind === 'serving_pass')
    .sort((a, b) => a.row - b.row);
  const firstPassRow = passTiles.length > 0 ? passTiles[0].row : 4;
  const lastPassRow = passTiles.length > 0 ? passTiles[passTiles.length - 1].row : 5;
  const passStartZ = tileToWorld(map.cols - 1, firstPassRow, map.cols, map.rows, map.tileSize).z - map.tileSize * 0.5;
  const passEndZ = tileToWorld(map.cols - 1, lastPassRow, map.cols, map.rows, map.tileSize).z + map.tileSize * 0.5;
  const eastNorthLen = Math.max(0.2, passStartZ - -halfD);
  const eastSouthLen = Math.max(0.2, halfD - passEndZ);

  const eastWallN = setShadow(
    new THREE.Mesh(new THREE.BoxGeometry(wallThick, wallH, eastNorthLen), tadelaktWallMat),
    true,
    true,
  );
  eastWallN.position.set(halfW + wallThick / 2, wallH / 2, -halfD + eastNorthLen / 2);
  root.add(eastWallN);

  const eastWallS = setShadow(
    new THREE.Mesh(new THREE.BoxGeometry(wallThick, wallH, eastSouthLen), tadelaktWallMat),
    true,
    true,
  );
  eastWallS.position.set(halfW + wallThick / 2, wallH / 2, passEndZ + eastSouthLen / 2);
  root.add(eastWallS);

  // Serving Pass Window overhead cedarwood / gilded arch lintel
  const passSpan = passEndZ - passStartZ;
  const eastLintel = new THREE.Mesh(
    new THREE.BoxGeometry(wallThick + 0.08, 0.72, passSpan + 0.24),
    isRoyal ? brassMat : cedarMat,
  );
  eastLintel.position.set(halfW + wallThick / 2, wallH - 0.36, (passStartZ + passEndZ) / 2);
  root.add(eastLintel);

  const eastCoping = new THREE.Mesh(
    new THREE.BoxGeometry(wallThick + 0.16, 0.2, totalD + 0.16),
    terracottaCopingMat,
  );
  eastCoping.position.set(halfW + wallThick / 2, wallH + 0.1, 0);
  root.add(eastCoping);

  // 3. Hanging Pierced-Brass Moroccan Lanterns (Fanous) + Theme-Specific Perimeter Architecture
  const addBrassLantern = (lx: number, ly: number, lz: number) => {
    const lantern = new THREE.Group();
    lantern.position.set(lx, ly, lz);

    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.52, 6), brassMat);
    chain.position.y = 0.28;
    lantern.add(chain);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.18, 6), brassMat);
    cap.position.y = 0.06;
    lantern.add(cap);

    const flameMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: isJemaa ? 1.35 : 1.05,
      roughness: 0.2,
    });
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.26, 6), flameMat);
    core.position.y = -0.14;
    lantern.add(core);
    lanternFlames.push(core);

    const cageRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.018, 6, 6), brassMat);
    cageRing.rotation.x = Math.PI / 2;
    cageRing.position.y = -0.26;
    lantern.add(cageRing);

    const drop = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.14, 6), brassMat);
    drop.rotation.x = Math.PI;
    drop.position.y = -0.34;
    lantern.add(drop);

    root.add(lantern);
  };

  addBrassLantern(-5.6, 2.7, -halfD + 0.42);
  addBrassLantern(0, 2.7, -halfD + 0.42);
  addBrassLantern(5.6, 2.7, -halfD + 0.42);
  addBrassLantern(-halfW + 0.42, 2.7, -1.8);
  addBrassLantern(-halfW + 0.42, 2.7, 2.6);
  addBrassLantern(halfW - 0.42, 2.7, 0);

  // Map #2: Jemaa el-Fna Night Market Bazaar Decor (100% NON-BLOCKING outer perimeter only!)
  if (isJemaa) {
    const crimsonAwningMat = new THREE.MeshStandardMaterial({ color: 0x9b2226, roughness: 0.85, metalness: 0.02 });
    const saffronAwningMat = new THREE.MeshStandardMaterial({ color: 0xe9a024, roughness: 0.82, metalness: 0.04 });
    const stringWireMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.9 });

    // Striped crimson & saffron canvas market awning valances along outer North back edge
    const northStripes = 16;
    const stripeW = totalW / northStripes;
    for (let i = 0; i < northStripes; i++) {
      const mat = i % 2 === 0 ? crimsonAwningMat : saffronAwningMat;
      const sx = -halfW + stripeW * (i + 0.5);
      const slope = new THREE.Mesh(new THREE.BoxGeometry(stripeW - 0.02, 0.07, 1.05), mat);
      slope.position.set(sx, wallH + 0.02, -halfD + 0.25);
      slope.rotation.x = 0.34;
      root.add(slope);

      const valance = new THREE.Mesh(new THREE.BoxGeometry(stripeW - 0.02, 0.28, 0.06), mat);
      valance.position.set(sx, wallH - 0.26, -halfD + 0.72);
      root.add(valance);
    }

    // Striped market awning valances framing outer West & East edges
    const sideStripes = 10;
    const sideStripeD = totalD / sideStripes;
    for (let i = 0; i < sideStripes; i++) {
      const mat = i % 2 === 0 ? crimsonAwningMat : saffronAwningMat;
      const sz = -halfD + sideStripeD * (i + 0.5);

      const westSlope = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.07, sideStripeD - 0.02), mat);
      westSlope.position.set(-halfW + 0.2, wallH + 0.02, sz);
      westSlope.rotation.z = -0.34;
      root.add(westSlope);

      const eastSlope = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.07, sideStripeD - 0.02), mat);
      eastSlope.position.set(halfW - 0.2, wallH + 0.02, sz);
      eastSlope.rotation.z = 0.34;
      root.add(eastSlope);
    }

    // Warm string-light festoon cables & glowing golden bulbs along North & West border posts
    const northCable = new THREE.Mesh(new THREE.BoxGeometry(totalW - 0.8, 0.03, 0.03), stringWireMat);
    northCable.position.set(0, wallH - 0.42, -halfD + 0.74);
    root.add(northCable);

    const westCable = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, totalD - 0.8), stringWireMat);
    westCable.position.set(-halfW + 0.68, wallH - 0.42, 0);
    root.add(westCable);

    const addWarmBulb = (bx: number, by: number, bz: number) => {
      const bulbMat = new THREE.MeshStandardMaterial({
        color: 0xfff3c4,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.5,
        roughness: 0.15,
      });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), bulbMat);
      bulb.position.set(bx, by, bz);
      root.add(bulb);
      lanternFlames.push(bulb);
    };
    for (let x = -halfW + 1.1; x <= halfW - 1.0; x += 1.65) {
      const sag = Math.sin(((x + halfW) / totalW) * Math.PI) * 0.14;
      addWarmBulb(x, wallH - 0.52 - sag, -halfD + 0.74);
    }
    for (let z = -halfD + 1.2; z <= halfD - 1.2; z += 1.8) {
      addWarmBulb(-halfW + 0.68, wallH - 0.54, z);
    }

    // Extra hanging lanterns framing bazaar entrance
    addBrassLantern(-2.8, 2.55, -halfD + 0.55);
    addBrassLantern(2.8, 2.55, -halfD + 0.55);

    // Miniature low-poly Moroccan spice cones (saffron, paprika, cumin) on non-blocking outer NW & NE corner ledges
    const spiceColors = [0xf59e0b, 0xb91c1c, 0xb45309, 0xd97706];
    const addSpiceCluster = (cx: number, cz: number) => {
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.18, 0.62), cedarMat);
      ledge.position.set(cx, 1.55, cz);
      root.add(ledge);
      for (let s = 0; s < 3; s++) {
        const sx = cx + (s - 1) * 0.42;
        const bowl = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.12, 0.1, 10),
          new THREE.MeshStandardMaterial({ color: 0x9a4b29, roughness: 0.72 }),
        );
        bowl.position.set(sx, 1.69, cz);
        root.add(bowl);

        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(0.16, 0.28, 10),
          new THREE.MeshStandardMaterial({ color: spiceColors[s % spiceColors.length], roughness: 0.88 }),
        );
        cone.position.set(sx, 1.86, cz);
        root.add(cone);
      }
    };
    addSpiceCluster(-halfW + 1.15, -halfD - 0.08);
    addSpiceCluster(halfW - 1.15, -halfD - 0.08);
  }

  // Map #3: Royal Wedding Banquet Palace Architecture (100% NON-BLOCKING outer perimeter only!)
  if (isRoyal) {
    const gebsMat = new THREE.MeshStandardMaterial({ color: 0xfbf5ea, roughness: 0.55, metalness: 0.05 });
    const roseMat = new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.52, metalness: 0.04 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.65 });

    // Ornate carved horseshoe arch pilasters along North wall & East wall
    for (let ax = -5.4; ax <= 5.41; ax += 3.6) {
      const archRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.12, 8, 18, Math.PI * 1.15), gebsMat);
      archRing.rotation.z = -Math.PI * 0.075;
      archRing.position.set(ax, 2.25, -halfD + 0.08);
      root.add(archRing);

      const goldKeystone = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), brassMat);
      goldKeystone.position.set(ax, 3.18, -halfD + 0.12);
      root.add(goldKeystone);
    }

    // Ornate gold horseshoe arch framing the East Banquet Serving Pass
    const passMidZ = (passStartZ + passEndZ) / 2;
    const passArch = new THREE.Mesh(new THREE.TorusGeometry(passSpan * 0.48, 0.13, 8, 18, Math.PI), brassMat);
    passArch.rotation.y = Math.PI / 2;
    passArch.position.set(halfW + 0.02, wallH - 0.72, passMidZ);
    root.add(passArch);

    // Gleaming golden conical Moroccan Taifor banquet domes on outer North/East decorative corner pedestals
    const addTaiforDome = (tx: number, ty: number, tz: number) => {
      const group = new THREE.Group();
      group.position.set(tx, ty, tz);

      const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.38, 0.1, 14), brassMat);
      tray.position.y = 0.05;
      group.add(tray);

      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.72, 14), brassMat);
      cone.position.y = 0.46;
      group.add(cone);

      const band = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.032, 6, 14), emeraldZelligeMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.26;
      group.add(band);

      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), brassMat);
      finial.position.y = 0.85;
      group.add(finial);

      root.add(group);
    };
    addTaiforDome(-halfW - 0.22, wallH + 0.2, -halfD - 0.22);
    addTaiforDome(halfW + 0.22, wallH + 0.2, -halfD - 0.22);
    addTaiforDome(0, wallH + 0.2, -halfD - 0.22);

    // Brass wedding candelabras on outer North & West wall pilasters
    const addWeddingCandelabra = (cx: number, cy: number, cz: number) => {
      const cand = new THREE.Group();
      cand.position.set(cx, cy, cz);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.08, 10), brassMat);
      cand.add(base);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.42, 8), brassMat);
      stem.position.y = 0.22;
      cand.add(stem);

      const crossBar = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.035, 0.035), brassMat);
      crossBar.position.y = 0.4;
      cand.add(crossBar);

      for (const offset of [-0.18, 0, 0.18]) {
        const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.18, 8), gebsMat);
        candle.position.set(offset, 0.5, 0);
        cand.add(candle);

        const flame = new THREE.Mesh(
          new THREE.ConeGeometry(0.038, 0.11, 7),
          new THREE.MeshStandardMaterial({
            color: 0xfffbeb,
            emissive: 0xf59e0b,
            emissiveIntensity: 1.45,
            roughness: 0.15,
          }),
        );
        flame.position.set(offset, 0.64, 0);
        cand.add(flame);
        lanternFlames.push(flame);
      }

      root.add(cand);
    };
    addWeddingCandelabra(-3.6, wallH + 0.2, -halfD - 0.18);
    addWeddingCandelabra(3.6, wallH + 0.2, -halfD - 0.18);

    // Ruby-rose floral accents on non-blocking outer corner pedestals & serving pass lintel
    const addFloralCluster = (fx: number, fy: number, fz: number) => {
      const cluster = new THREE.Group();
      cluster.position.set(fx, fy, fz);
      const bush = new THREE.Mesh(new THREE.SphereGeometry(0.24, 9, 8), leafMat);
      bush.scale.set(1.2, 0.72, 1.1);
      cluster.add(bush);
      const offsets: Array<[number, number, number]> = [
        [-0.14, 0.08, 0.08],
        [0.14, 0.1, -0.04],
        [0, 0.16, 0.02],
        [0.05, 0.06, 0.15],
      ];
      for (const [rx, ry, rz] of offsets) {
        const rose = new THREE.Mesh(new THREE.SphereGeometry(0.085, 7, 7), roseMat);
        rose.position.set(rx, ry, rz);
        cluster.add(rose);
      }
      root.add(cluster);
    };
    addFloralCluster(-halfW + 0.18, wallH + 0.24, -halfD + 0.18);
    addFloralCluster(halfW - 0.18, wallH + 0.24, -halfD + 0.18);
    addFloralCluster(halfW + 0.12, wallH + 0.24, passStartZ);
    addFloralCluster(halfW + 0.12, wallH + 0.24, passEndZ);
  }

  // 4. Build All 14 x 10 Station Counters & Specialized Props
  const counterW = map.tileSize - 0.04;
  const counterBaseH = KITCHEN_COUNTER_HEIGHT - 0.12;

  for (const tile of map.tiles) {
    if (tile.kind === 'floor') continue;
    const { x, z } = tileToWorld(tile.col, tile.row, map.cols, map.rows, map.tileSize);
    const tileGroup = new THREE.Group();
    tileGroup.position.set(x, 0, z);
    root.add(tileGroup);

    const isTrash = tile.kind === 'trash_bin';

    if (!isTrash) {
      // Counter cabinet body (Riad Atlas Cedar / Jemaa Weathered Cedar / Royal Emerald Velvet)
      const cabinet = setShadow(
        new THREE.Mesh(new THREE.BoxGeometry(counterW, counterBaseH, counterW), cedarMat),
        true,
        true,
      );
      cabinet.position.y = counterBaseH / 2;
      tileGroup.add(cabinet);

      // Decorative recessed plinth/base molding (Riad Dark Cedar / Jemaa Wrought Iron / Royal Carved Gebs)
      const kick = new THREE.Mesh(
        new THREE.BoxGeometry(counterW + 0.02, isRoyal ? 0.16 : 0.1, counterW + 0.02),
        cedarDarkMat,
      );
      kick.position.y = isRoyal ? 0.08 : 0.05;
      tileGroup.add(kick);

      // Worktop slab (Riad Travertine / Jemaa Hammered Copper / Royal Ivory Marble)
      const topSlab = setShadow(
        new THREE.Mesh(new THREE.BoxGeometry(counterW - 0.02, 0.12, counterW - 0.02), marbleTopMat),
        true,
        true,
      );
      topSlab.position.y = KITCHEN_COUNTER_HEIGHT - 0.06;
      tileGroup.add(topSlab);

      // Brushed-gold edge trim under worktop on Royal Wedding counters
      if (isRoyal) {
        const goldEdge = new THREE.Mesh(
          new THREE.BoxGeometry(counterW + 0.015, 0.045, counterW + 0.015),
          brassMat,
        );
        goldEdge.position.y = KITCHEN_COUNTER_HEIGHT - 0.135;
        tileGroup.add(goldEdge);
      }

      // Interior island / spine accent strip (dynamic for all 3 layouts!)
      const isInteriorCounter =
        tile.col > 0 && tile.col < map.cols - 1 && tile.row > 0 && tile.row < map.rows - 1;
      if (isInteriorCounter) {
        const trimBand = new THREE.Mesh(
          new THREE.BoxGeometry(counterW + 0.02, 0.08, counterW + 0.02),
          isRoyal ? brassMat : emeraldZelligeMat,
        );
        trimBand.position.y = KITCHEN_COUNTER_HEIGHT - 0.18;
        tileGroup.add(trimBand);
      }
    }

    // Specialized top fixtures per station kind
    if (tile.kind === 'majmar_stove') {
      // Traditional Moroccan Terracotta Majmar Charcoal Brazier + Iron Trivet
      const brazier = setShadow(
        new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.36, 0.16, 10), terracottaCopingMat),
      );
      brazier.position.y = KITCHEN_COUNTER_HEIGHT + 0.08;
      tileGroup.add(brazier);

      const coals = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.05, 10), emberGlowMat);
      coals.position.y = KITCHEN_COUNTER_HEIGHT + 0.15;
      tileGroup.add(coals);

      const grate = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.03, 6, 12), castIronMat);
      grate.rotation.x = Math.PI / 2;
      grate.position.y = KITCHEN_COUNTER_HEIGHT + 0.18;
      tileGroup.add(grate);

      // Subtle ambient warmth puff emitter above stove
      steamPuffs.push({
        mesh: new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 7, 7),
          new THREE.MeshBasicMaterial({ color: 0xfff7ed, transparent: true, opacity: 0.24, depthWrite: false }),
        ),
        baseX: x,
        baseZ: z,
        phase: tile.col * 1.3,
        speed: 0.65,
      });
    } else if (tile.kind === 'couscous_pot') {
      // Ornate Brass-Rimmed Couscous Steamer Burner
      const hearth = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.42, 0.14, 12), castIronMat));
      hearth.position.y = KITCHEN_COUNTER_HEIGHT + 0.07;
      tileGroup.add(hearth);

      const brassCollar = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.032, 7, 14), brassMat);
      brassCollar.rotation.x = Math.PI / 2;
      brassCollar.position.y = KITCHEN_COUNTER_HEIGHT + 0.14;
      tileGroup.add(brassCollar);

      const embers = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.04, 12), emberGlowMat);
      embers.position.y = KITCHEN_COUNTER_HEIGHT + 0.145;
      tileGroup.add(embers);

      steamPuffs.push({
        mesh: new THREE.Mesh(
          new THREE.SphereGeometry(0.16, 7, 7),
          new THREE.MeshBasicMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.22, depthWrite: false }),
        ),
        baseX: x,
        baseZ: z,
        phase: 2.4,
        speed: 0.58,
      });
    } else if (tile.kind === 'griddle_pan') {
      // Flat Cast-Iron Moroccan Griddle (Maqla) for Msemen with twin brass handles
      const burnerGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.05, 14), emberGlowMat);
      burnerGlow.position.y = KITCHEN_COUNTER_HEIGHT + 0.025;
      tileGroup.add(burnerGlow);

      const plate = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.47, 0.075, 16), castIronMat));
      plate.position.y = KITCHEN_COUNTER_HEIGHT + 0.08;
      tileGroup.add(plate);

      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.026, 6, 16), castIronMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = KITCHEN_COUNTER_HEIGHT + 0.12;
      tileGroup.add(rim);

      for (const side of [-1, 1]) {
        const handle = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 6, 10), brassMat);
        handle.rotation.x = Math.PI / 2;
        handle.position.set(side * 0.54, KITCHEN_COUNTER_HEIGHT + 0.1, 0);
        tileGroup.add(handle);
      }
    } else if (tile.kind === 'tea_burner') {
      // Antique-Brass Moroccan Tea Brazier (Kanoun) for Silver Berrad
      const kanoun = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.3, 0.14, 10), brassMat));
      kanoun.position.y = KITCHEN_COUNTER_HEIGHT + 0.07;
      tileGroup.add(kanoun);

      const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 10), emberGlowMat);
      glow.position.y = KITCHEN_COUNTER_HEIGHT + 0.14;
      tileGroup.add(glow);

      steamPuffs.push({
        mesh: new THREE.Mesh(
          new THREE.SphereGeometry(0.12, 7, 7),
          new THREE.MeshBasicMaterial({ color: 0xe6fffa, transparent: true, opacity: 0.25, depthWrite: false }),
        ),
        baseX: x,
        baseZ: z,
        phase: 4.1,
        speed: 0.72,
      });
    } else if (
      tile.kind === 'crate_meat' ||
      tile.kind === 'crate_chicken' ||
      tile.kind === 'crate_veggies' ||
      tile.kind === 'crate_dough' ||
      tile.kind === 'crate_mint_tea'
    ) {
      // Open slatted wooden market crate with unmistakable 3D low-poly ingredients stacked inside
      const crateRimMat = new THREE.MeshStandardMaterial({ color: 0x8d5524, roughness: 0.78, metalness: 0.03 });
      const crateInnerMat = new THREE.MeshStandardMaterial({ color: 0x3f2414, roughness: 0.9, metalness: 0.0 });

      const bed = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.08, 1.06), crateInnerMat);
      bed.position.y = KITCHEN_COUNTER_HEIGHT + 0.04;
      tileGroup.add(bed);

      // Four raised slatted wood crate walls
      for (const s of [-1, 1]) {
        const wallZ = setShadow(new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.22, 0.08), crateRimMat));
        wallZ.position.set(0, KITCHEN_COUNTER_HEIGHT + 0.11, s * 0.53);
        tileGroup.add(wallZ);

        const wallX = setShadow(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 1.14), crateRimMat));
        wallX.position.set(s * 0.53, KITCHEN_COUNTER_HEIGHT + 0.11, 0);
        tileGroup.add(wallX);
      }

      const ingId =
        tile.kind === 'crate_meat'
          ? 'meat'
          : tile.kind === 'crate_chicken'
            ? 'chicken'
            : tile.kind === 'crate_veggies'
              ? 'veggies'
              : tile.kind === 'crate_dough'
                ? 'dough'
                : 'mint_tea';

      // Display a vivid 3D preview cluster resting prominently inside the open crate
      const previewMain = createCarryItemMesh({ id: `crate-preview-${tile.kind}`, kind: 'ingredient', ingredientId: ingId }, enableShadows);
      previewMain.scale.setScalar(1.18);
      previewMain.position.set(0.04, KITCHEN_COUNTER_HEIGHT + 0.1, 0);
      previewMain.rotation.y = 0.4;
      tileGroup.add(previewMain);

      const previewSecond = createCarryItemMesh({ id: `crate-preview2-${tile.kind}`, kind: 'ingredient', ingredientId: ingId }, false);
      previewSecond.scale.setScalar(0.86);
      previewSecond.position.set(-0.22, KITCHEN_COUNTER_HEIGHT + 0.12, -0.2);
      previewSecond.rotation.y = -0.8;
      tileGroup.add(previewSecond);
    } else if (tile.kind === 'trash_bin') {
      // SW Corner Trash Bin: Hammered Brass & Dark Iron open waste bin
      const binOuter = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.38, 0.86, 12), castIronMat));
      binOuter.position.y = 0.43;
      tileGroup.add(binOuter);

      const binRim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.045, 8, 16), brassMat);
      binRim.rotation.x = Math.PI / 2;
      binRim.position.y = 0.87;
      tileGroup.add(binRim);

      const binHole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.41, 0.41, 0.05, 12),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.95 }),
      );
      binHole.position.y = 0.855;
      tileGroup.add(binHole);
    } else if (tile.kind === 'serving_pass') {
      // Glowing warm emerald-gold service mat + directional arrow + brass service bell
      const passMat = new THREE.MeshStandardMaterial({
        color: 0x0f766e,
        emissive: 0x065f46,
        emissiveIntensity: 0.28,
        roughness: 0.35,
        metalness: 0.2,
      });
      const matSlab = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.04, 1.18), passMat);
      matSlab.position.y = KITCHEN_COUNTER_HEIGHT + 0.02;
      tileGroup.add(matSlab);

      const goldBorder = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.025, 1.24), brassMat);
      goldBorder.position.y = KITCHEN_COUNTER_HEIGHT + 0.012;
      tileGroup.add(goldBorder);

      // Gold serving chevron arrow pointing East (+X) out the window
      const arrowHead = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.3, 3), brassMat);
      arrowHead.rotation.z = -Math.PI / 2;
      arrowHead.position.set(0.14, KITCHEN_COUNTER_HEIGHT + 0.05, 0);
      tileGroup.add(arrowHead);

      const arrowTail = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.1), brassMat);
      arrowTail.position.set(-0.12, KITCHEN_COUNTER_HEIGHT + 0.05, 0);
      tileGroup.add(arrowTail);

      // Gleaming brass service bell on first (top) serving pass tile corner
      if (tile.row === firstPassRow) {
        const bellBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.04, 12), castIronMat);
        bellBase.position.set(-0.36, KITCHEN_COUNTER_HEIGHT + 0.06, -0.38);
        tileGroup.add(bellBase);

        const bellDome = new THREE.Mesh(
          new THREE.SphereGeometry(0.13, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
          brassMat,
        );
        bellDome.position.set(-0.36, KITCHEN_COUNTER_HEIGHT + 0.08, -0.38);
        tileGroup.add(bellDome);

        const bellBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 8), brassMat);
        bellBtn.position.set(-0.36, KITCHEN_COUNTER_HEIGHT + 0.22, -0.38);
        tileGroup.add(bellBtn);
      }
    } else if (tile.kind === 'plate_stack') {
      // Dynamic Clean Plates Stack (up to 6 visible stacked ceramic plates)
      const stackMeshes: THREE.Group[] = [];
      for (let p = 0; p < 6; p++) {
        const plateMesh = createCarryItemMesh({ id: `stack-plate-${p}`, kind: 'plate' }, enableShadows);
        plateMesh.position.y = KITCHEN_COUNTER_HEIGHT + 0.01 + p * 0.072;
        plateMesh.visible = p < (tile.initialPlateCount ?? 4);
        tileGroup.add(plateMesh);
        stackMeshes.push(plateMesh);
      }
      plateStackVisuals.set(tileKey(tile.col, tile.row), stackMeshes);
    } else if (tile.kind === 'wash_sink') {
      // Recessed Glazed Moroccan Ceramic Wash Sink + Gooseneck Brass Faucet
      const rim = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.08, 1.04), emeraldZelligeMat);
      rim.position.y = KITCHEN_COUNTER_HEIGHT + 0.04;
      tileGroup.add(rim);

      const water = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.05, 0.84), waterMat);
      water.position.y = KITCHEN_COUNTER_HEIGHT + 0.065;
      tileGroup.add(water);

      const spoutStem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.36, 8), brassMat);
      spoutStem.position.set(0.38, KITCHEN_COUNTER_HEIGHT + 0.24, 0);
      tileGroup.add(spoutStem);

      const spoutNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.32, 8), brassMat);
      spoutNeck.rotation.z = Math.PI / 2;
      spoutNeck.position.set(0.24, KITCHEN_COUNTER_HEIGHT + 0.4, 0);
      tileGroup.add(spoutNeck);

      const spoutTip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.1, 8), brassMat);
      spoutTip.position.set(0.09, KITCHEN_COUNTER_HEIGHT + 0.35, 0);
      tileGroup.add(spoutTip);
    } else if (tile.kind === 'cutting_board') {
      // Warm Olive-Wood Cutting Board + Gleaming Steel Chef's Knife
      const board = setShadow(new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.07, 0.78), oliveWoodMat));
      board.position.y = KITCHEN_COUNTER_HEIGHT + 0.035;
      tileGroup.add(board);

      const knifeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.015, 0.1), steelMat);
      knifeBlade.position.set(0.22, KITCHEN_COUNTER_HEIGHT + 0.085, 0.24);
      knifeBlade.rotation.y = 0.28;
      tileGroup.add(knifeBlade);

      const knifeHandle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.045), cedarDarkMat);
      knifeHandle.position.set(0.44, KITCHEN_COUNTER_HEIGHT + 0.09, 0.17);
      knifeHandle.rotation.y = 0.28;
      tileGroup.add(knifeHandle);
    }

    // Add grime-marked Dirty Plate Return Stack on active map's dirty-return slot
    if (tile.col === map.dirtyReturnTile.col && tile.row === map.dirtyReturnTile.row) {
      const dirtyMeshes: THREE.Group[] = [];
      for (let d = 0; d < 4; d++) {
        const dp = createCarryItemMesh({ id: `return-dirty-${d}`, kind: 'plate', dirty: true }, enableShadows);
        dp.position.y = KITCHEN_COUNTER_HEIGHT + 0.01 + d * 0.072;
        dp.rotation.y = d * 0.55;
        dp.visible = false;
        tileGroup.add(dp);
        dirtyMeshes.push(dp);
      }
      plateStackVisuals.set(`dirty:${tileKey(tile.col, tile.row)}`, dirtyMeshes);
    }

    // Add submerged Dirty Plates waiting to be scrubbed in active map's Wash Sink
    if (tile.kind === 'wash_sink') {
      const sinkMeshes: THREE.Group[] = [];
      for (let d = 0; d < 4; d++) {
        const dp = createCarryItemMesh({ id: `sink-dirty-${d}`, kind: 'plate', dirty: true }, false);
        dp.scale.setScalar(0.86);
        dp.position.set(-0.06 + d * 0.03, KITCHEN_COUNTER_HEIGHT + 0.055 + d * 0.04, (d % 2 === 0 ? -1 : 1) * 0.05);
        dp.rotation.z = 0.22;
        dp.visible = false;
        tileGroup.add(dp);
        sinkMeshes.push(dp);
      }
      plateStackVisuals.set(`dirty:${tileKey(tile.col, tile.row)}`, sinkMeshes);
    }

    // Dynamic surface item anchor positioned cleanly on top of each station
    const anchor = new THREE.Group();
    const surfaceLift =
      tile.kind === 'majmar_stove' || tile.kind === 'couscous_pot' || tile.kind === 'tea_burner'
        ? 0.18
        : tile.kind === 'griddle_pan'
          ? 0.13
          : tile.kind === 'cutting_board'
            ? 0.075
            : tile.kind.startsWith('crate_')
              ? 0.22
              : tile.kind === 'plate_stack'
                ? 0.32
                : 0.02;
    anchor.position.set(0, KITCHEN_COUNTER_HEIGHT + surfaceLift, 0);
    tileGroup.add(anchor);
    surfaceAnchors.set(tileKey(tile.col, tile.row), anchor);
    renderedItemIds.set(tileKey(tile.col, tile.row), null);
  }

  // Add pre-allocated steam/smoke puffs dynamically for every griddle_pan tile on the active map
  for (const tile of map.tiles) {
    if (tile.kind !== 'griddle_pan') continue;
    const griddleWorld = tileToWorld(tile.col, tile.row, map.cols, map.rows, map.tileSize);
    steamPuffs.push({
      mesh: new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 7, 7),
        new THREE.MeshBasicMaterial({ color: 0xfff7ed, transparent: true, opacity: 0.0, depthWrite: false }),
      ),
      baseX: griddleWorld.x,
      baseZ: griddleWorld.z,
      phase: 1.9,
      speed: 0.8,
    });
  }

  for (const puff of steamPuffs) {
    puff.mesh.position.set(puff.baseX, KITCHEN_COUNTER_HEIGHT + 0.65, puff.baseZ);
    root.add(puff.mesh);
  }

  // 5. Crystal-Clear Golden-Emerald Counter Selection Highlight Frame
  const highlightGroup = new THREE.Group();
  highlightGroup.visible = false;
  const hlMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.92,
  });
  const hlFillMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const hlEdgeLen = map.tileSize - 0.02;
  const hlBarThick = 0.075;
  const hlBarH = 0.045;
  for (const s of [-1, 1]) {
    const barX = new THREE.Mesh(new THREE.BoxGeometry(hlEdgeLen, hlBarH, hlBarThick), hlMat);
    barX.position.set(0, 0.025, s * (hlEdgeLen / 2));
    highlightGroup.add(barX);

    const barZ = new THREE.Mesh(new THREE.BoxGeometry(hlBarThick, hlBarH, hlEdgeLen), hlMat);
    barZ.position.set(s * (hlEdgeLen / 2), 0.025, 0);
    highlightGroup.add(barZ);
  }
  const hlPlane = new THREE.Mesh(new THREE.PlaneGeometry(hlEdgeLen - 0.12, hlEdgeLen - 0.12), hlFillMat);
  hlPlane.rotation.x = -Math.PI / 2;
  hlPlane.position.y = 0.02;
  highlightGroup.add(hlPlane);
  root.add(highlightGroup);

  // 6. Pre-allocated lightweight 3D FX Particle Pool (chop flecks, soap bubbles, CO₂ foam cone, steam puffs, serve sparkles)
  interface KitchenFxParticle {
    mesh: THREE.Mesh;
    vx: number;
    vy: number;
    vz: number;
    gravity: number;
    life: number;
    maxLife: number;
    baseScale: number;
  }

  const fxPool: KitchenFxParticle[] = [];
  const fxGeom = new THREE.OctahedronGeometry(0.082, 0);
  const fxCount = Math.max(18, Math.min(72, Math.round(maxFxParticles)));
  for (let i = 0; i < fxCount; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(fxGeom, mat);
    mesh.visible = false;
    root.add(mesh);
    fxPool.push({
      mesh,
      vx: 0,
      vy: 0,
      vz: 0,
      gravity: 0,
      life: 0,
      maxLife: 0.5,
      baseScale: 1,
    });
  }

  // 7. Pre-allocated Low-Poly 3D Kitchen Fire Clusters (6 max burning tiles) + 1 Shared Dynamic Flickering PointLight
  interface FireClusterSlot {
    group: THREE.Group;
    coreCone: THREE.Mesh;
    outerConeA: THREE.Mesh;
    outerConeB: THREE.Mesh;
    smokeA: THREE.Mesh;
    smokeB: THREE.Mesh;
    active: boolean;
    intensity: number;
    worldX: number;
    worldZ: number;
    phase: number;
  }

  const fireCoreMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const fireOrangeMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0.92,
  });
  const fireCrimsonMat = new THREE.MeshBasicMaterial({
    color: 0xdc2626,
    transparent: true,
    opacity: 0.88,
  });
  const fireSmokeMat = new THREE.MeshBasicMaterial({
    color: 0x292524,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });

  const fireCoreGeom = new THREE.ConeGeometry(0.24, 0.72, 5);
  const fireOuterGeom = new THREE.ConeGeometry(0.36, 0.96, 5);
  const fireSmokeGeom = new THREE.DodecahedronGeometry(0.18, 0);

  const fireSlots: FireClusterSlot[] = [];
  for (let i = 0; i < 6; i++) {
    const group = new THREE.Group();
    group.visible = false;

    const coreCone = new THREE.Mesh(fireCoreGeom, fireCoreMat);
    coreCone.position.y = 0.34;
    group.add(coreCone);

    const outerConeA = new THREE.Mesh(fireOuterGeom, fireOrangeMat);
    outerConeA.position.set(0.11, 0.44, 0.08);
    outerConeA.rotation.z = -0.14;
    group.add(outerConeA);

    const outerConeB = new THREE.Mesh(fireOuterGeom, fireCrimsonMat);
    outerConeB.position.set(-0.12, 0.41, -0.09);
    outerConeB.rotation.z = 0.16;
    outerConeB.scale.set(0.88, 0.92, 0.88);
    group.add(outerConeB);

    const smokeA = new THREE.Mesh(fireSmokeGeom, fireSmokeMat);
    smokeA.position.set(0.05, 1.05, 0);
    group.add(smokeA);

    const smokeB = new THREE.Mesh(fireSmokeGeom, fireSmokeMat);
    smokeB.position.set(-0.08, 1.4, 0.06);
    group.add(smokeB);

    root.add(group);
    fireSlots.push({
      group,
      coreCone,
      outerConeA,
      outerConeB,
      smokeA,
      smokeB,
      active: false,
      intensity: 0,
      worldX: 0,
      worldZ: 0,
      phase: i * 1.37,
    });
  }

  // Single shared flickering warm-orange PointLight moved to the centroid of all active fires (mobile 60fps friendly)
  const fireCentroidLight = new THREE.PointLight(0xff6b1a, 0, 12, 1.5);
  fireCentroidLight.position.set(0, KITCHEN_COUNTER_HEIGHT + 1.5, 0);
  root.add(fireCentroidLight);

  let fxCursor = 0;
  const spawnFxParticle = (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    gravity: number,
    colorHex: number,
    maxLife: number,
    baseScale: number,
  ) => {
    const p = fxPool[fxCursor % fxPool.length];
    fxCursor++;
    p.mesh.position.set(x, y, z);
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.gravity = gravity;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.baseScale = baseScale;
    const mat = p.mesh.material as THREE.MeshBasicMaterial;
    mat.color.setHex(colorHex);
    mat.opacity = 0.92;
    p.mesh.scale.setScalar(baseScale);
    p.mesh.visible = true;
  };

  const emitChopFlecks = (col: number, row: number, ingredientId?: IngredientId) => {
    const { x, z } = tileToWorld(col, row, map.cols, map.rows, map.tileSize);
    const colorHex =
      ingredientId === 'meat'
        ? 0xdc2626
        : ingredientId === 'chicken'
          ? 0xf59e0b
          : 0xf97316;
    for (let i = 0; i < 4; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.65 + Math.random() * 0.85;
      spawnFxParticle(
        x + (Math.random() - 0.5) * 0.25,
        KITCHEN_COUNTER_HEIGHT + 0.22,
        z + (Math.random() - 0.5) * 0.25,
        Math.cos(ang) * spd,
        1.45 + Math.random() * 0.85,
        Math.sin(ang) * spd,
        -5.8,
        i % 2 === 0 ? colorHex : 0xfef3c7,
        0.38,
        0.65,
      );
    }
  };

  const emitWashBubbles = (col: number, row: number) => {
    const { x, z } = tileToWorld(col, row, map.cols, map.rows, map.tileSize);
    for (let i = 0; i < 4; i++) {
      spawnFxParticle(
        x + (Math.random() - 0.5) * 0.52,
        KITCHEN_COUNTER_HEIGHT + 0.18,
        z + (Math.random() - 0.5) * 0.52,
        (Math.random() - 0.5) * 0.32,
        1.15 + Math.random() * 0.75,
        (Math.random() - 0.5) * 0.32,
        0.2,
        i % 2 === 0 ? 0xe0f2fe : 0x67e8f9,
        0.72,
        0.95 + Math.random() * 0.5,
      );
    }
  };

  const emitCo2Spray = (chefX: number, chefZ: number, chefYaw: number) => {
    const fx = Math.sin(chefYaw);
    const fz = Math.cos(chefYaw);
    const rx = fz;
    const rz = -fx;
    const nozzleX = chefX + fx * 0.72;
    const nozzleZ = chefZ + fz * 0.72;
    for (let i = 0; i < 3; i++) {
      const spread = (Math.random() - 0.5) * 1.45;
      const fwdSpeed = 4.6 + Math.random() * 2.1;
      spawnFxParticle(
        nozzleX + rx * (Math.random() - 0.5) * 0.12,
        1.12 + (Math.random() - 0.5) * 0.12,
        nozzleZ + rz * (Math.random() - 0.5) * 0.12,
        fx * fwdSpeed + rx * spread,
        0.25 + (Math.random() - 0.5) * 0.55,
        fz * fwdSpeed + rz * spread,
        -0.4,
        i % 2 === 0 ? 0xf8fafc : 0xa5f3fc,
        0.42,
        1.1 + Math.random() * 0.65,
      );
    }
  };

  const triggerFireOutSteam = (col: number, row: number) => {
    const { x, z } = tileToWorld(col, row, map.cols, map.rows, map.tileSize);
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2 + Math.random() * 0.35;
      const spd = 0.55 + Math.random() * 0.85;
      spawnFxParticle(
        x + (Math.random() - 0.5) * 0.35,
        KITCHEN_COUNTER_HEIGHT + 0.3,
        z + (Math.random() - 0.5) * 0.35,
        Math.cos(ang) * spd,
        1.65 + Math.random() * 0.9,
        Math.sin(ang) * spd,
        0.3,
        i % 2 === 0 ? 0xffffff : 0xcffafe,
        0.65,
        1.35 + Math.random() * 0.45,
      );
    }
  };

  const triggerServeSparkle = (col: number, row: number) => {
    const { x, z } = tileToWorld(col, row, map.cols, map.rows, map.tileSize);
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + Math.random() * 0.3;
      const spd = 0.9 + Math.random() * 1.1;
      spawnFxParticle(
        x,
        KITCHEN_COUNTER_HEIGHT + 0.25,
        z,
        Math.cos(ang) * spd,
        2.1 + Math.random() * 1.1,
        Math.sin(ang) * spd,
        -2.8,
        i % 2 === 0 ? 0xfef08a : 0x34d399,
        0.75,
        1.1,
      );
    }
  };

  let serveShakeTimer = 0;
  const triggerServeShake = () => {
    serveShakeTimer = 0.36;
  };

  // Dynamically map every heating tile on the active kitchen layout to its pre-allocated steam puff
  const heatingTileKeys: Array<{ key: string; puffIdx: number; isTea: boolean }> = [];
  let puffCursor = 0;
  for (const tile of map.tiles) {
    if (
      tile.kind === 'majmar_stove' ||
      tile.kind === 'couscous_pot' ||
      tile.kind === 'tea_burner'
    ) {
      heatingTileKeys.push({
        key: tileKey(tile.col, tile.row),
        puffIdx: puffCursor++,
        isTea: tile.kind === 'tea_burner',
      });
    }
  }
  for (const tile of map.tiles) {
    if (tile.kind === 'griddle_pan') {
      heatingTileKeys.push({
        key: tileKey(tile.col, tile.row),
        puffIdx: puffCursor++,
        isTea: false,
      });
    }
  }
  const cookStatusByKey = new Map<string, string>();
  const tileCoordsByKey = new Map<string, { col: number; row: number }>();
  for (const tile of map.tiles) {
    tileCoordsByKey.set(tileKey(tile.col, tile.row), { col: tile.col, row: tile.row });
  }

  const syncWorldItems = (world: KitchenEngineState) => {
    // Update clean & dirty plate stacks
    plateStackVisuals.forEach((meshes, key) => {
      if (key.startsWith('dirty:')) {
        const rawKey = key.slice(6);
        const count = world.surfaces[rawKey]?.dirtyPlateCount ?? 0;
        for (let i = 0; i < meshes.length; i++) {
          meshes[i].visible = i < count;
        }
      } else {
        const count = world.surfaces[key]?.plateCount ?? 0;
        for (let i = 0; i < meshes.length; i++) {
          meshes[i].visible = i < count;
        }
      }
    });

    // Sync active burning counter tiles into the 6 pre-allocated 3D fire clusters
    let fireIdx = 0;
    for (const [key, surf] of Object.entries(world.surfaces)) {
      if (surf.fireIntensity > 0 && fireIdx < fireSlots.length) {
        const coords = tileCoordsByKey.get(key);
        if (coords) {
          const { x, z } = tileToWorld(coords.col, coords.row, map.cols, map.rows, map.tileSize);
          const slot = fireSlots[fireIdx];
          slot.active = true;
          slot.intensity = surf.fireIntensity;
          slot.worldX = x;
          slot.worldZ = z;
          slot.group.position.set(x, KITCHEN_COUNTER_HEIGHT + 0.14, z);
          slot.group.visible = true;
          fireIdx++;
        }
      }
    }
    for (let i = fireIdx; i < fireSlots.length; i++) {
      fireSlots[i].active = false;
      fireSlots[i].intensity = 0;
      fireSlots[i].group.visible = false;
    }

    // Update dynamic items resting on counters/stoves/boards using full visual signature
    surfaceAnchors.forEach((anchor, key) => {
      const targetItem = world.surfaces[key]?.item ?? null;
      const targetSig = getItemVisualSignature(targetItem);
      const prevSig = renderedItemIds.get(key) ?? 'empty';

      // Track cooking status for live steam/smoke + lid rattle
      if (targetItem?.burnt) {
        cookStatusByKey.set(key, 'burnt');
      } else if (targetItem?.cookStatus) {
        cookStatusByKey.set(key, targetItem.cookStatus);
      } else {
        cookStatusByKey.set(key, 'idle');
      }

      if (targetSig === prevSig) return;

      while (anchor.children.length > 0) {
        const child = anchor.children[0];
        anchor.remove(child);
        disposeObject3D(child);
      }

      if (targetItem) {
        const mesh = createCarryItemMesh(targetItem, enableShadows);
        anchor.add(mesh);
      }
      renderedItemIds.set(key, targetSig);
    });
  };

  const setTargetTile = (tile: KitchenTileDef | null) => {
    if (!tile) {
      highlightGroup.visible = false;
      return;
    }
    const { x, z } = tileToWorld(tile.col, tile.row, map.cols, map.rows, map.tileSize);
    highlightGroup.position.set(x, KITCHEN_COUNTER_HEIGHT + 0.02, z);
    highlightGroup.visible = true;
  };

  const updateAmbience = (elapsed: number, dt: number) => {
    // Gentle warm lantern flicker
    for (let i = 0; i < lanternFlames.length; i++) {
      const mat = lanternFlames[i].material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.92 + Math.sin(elapsed * 4.2 + i * 1.7) * 0.18;
    }

    // Animate 3D Low-Poly Flame Clusters + position shared flickering orange PointLight at fire centroid
    let activeFireCount = 0;
    let sumFx = 0;
    let sumFz = 0;
    let sumIntensity = 0;
    for (let i = 0; i < fireSlots.length; i++) {
      const slot = fireSlots[i];
      if (!slot.active) continue;
      activeFireCount++;
      sumFx += slot.worldX;
      sumFz += slot.worldZ;
      sumIntensity += slot.intensity;

      const scaleBase = 0.42 + slot.intensity * 0.72;
      const flickerA = 0.84 + Math.sin(elapsed * 16 + slot.phase) * 0.22;
      const flickerB = 0.86 + Math.cos(elapsed * 19 + slot.phase * 1.3) * 0.2;

      slot.coreCone.scale.set(scaleBase * flickerB, scaleBase * (1.0 + Math.sin(elapsed * 22 + slot.phase) * 0.24), scaleBase * flickerB);
      slot.coreCone.rotation.y = elapsed * 2.8 + slot.phase;

      slot.outerConeA.scale.set(scaleBase * flickerA, scaleBase * (0.95 + Math.cos(elapsed * 17 + slot.phase) * 0.22), scaleBase * flickerA);
      slot.outerConeA.rotation.y = -elapsed * 2.1 + slot.phase;

      slot.outerConeB.scale.set(scaleBase * 0.9 * flickerB, scaleBase * (0.9 + Math.sin(elapsed * 20 + slot.phase + 1) * 0.2), scaleBase * 0.9 * flickerB);
      slot.outerConeB.rotation.y = elapsed * 1.9 - slot.phase;

      const smokeCycleA = ((elapsed * 1.15 + slot.phase) % 1.4) / 1.4;
      slot.smokeA.position.set(
        Math.sin(elapsed * 3.2 + slot.phase) * 0.16,
        0.7 + smokeCycleA * 1.25,
        Math.cos(elapsed * 2.6 + slot.phase) * 0.12,
      );
      slot.smokeA.scale.setScalar((0.65 + smokeCycleA * 1.05) * scaleBase);

      const smokeCycleB = ((elapsed * 1.15 + slot.phase + 0.7) % 1.4) / 1.4;
      slot.smokeB.position.set(
        Math.cos(elapsed * 2.9 + slot.phase) * 0.16,
        0.75 + smokeCycleB * 1.25,
        Math.sin(elapsed * 3.1 + slot.phase) * 0.12,
      );
      slot.smokeB.scale.setScalar((0.6 + smokeCycleB * 1.0) * scaleBase);
    }

    if (activeFireCount > 0) {
      fireCentroidLight.position.set(
        sumFx / activeFireCount,
        KITCHEN_COUNTER_HEIGHT + 1.45,
        sumFz / activeFireCount,
      );
      const avgInt = sumIntensity / activeFireCount;
      fireCentroidLight.intensity =
        (4.2 + Math.min(3.0, activeFireCount * 0.85)) *
        avgInt *
        (0.84 + Math.sin(elapsed * 24) * 0.16);
    } else {
      fireCentroidLight.intensity = 0;
    }

    // Dynamic rising steam / dark smoke + gentle clay/brass lid rattle on active stations
    for (let i = 0; i < heatingTileKeys.length; i++) {
      const info = heatingTileKeys[i];
      const puff = steamPuffs[info.puffIdx];
      if (!puff) continue;
      const status = cookStatusByKey.get(info.key) ?? 'idle';
      const isBurnt = status === 'burnt';
      const isActive = status === 'cooking' || status === 'ready' || status === 'burning';

      const mat = puff.mesh.material as THREE.MeshBasicMaterial;
      const speedMult = isBurnt ? 1.45 : isActive ? 1.35 : 0.72;
      const cycle = ((elapsed * puff.speed * speedMult + puff.phase) % 2.2) / 2.2;
      puff.mesh.position.set(
        puff.baseX + Math.sin(elapsed * 2.4 + puff.phase) * 0.13,
        KITCHEN_COUNTER_HEIGHT + 0.56 + cycle * (isBurnt ? 1.75 : 1.4),
        puff.baseZ + Math.cos(elapsed * 1.8 + puff.phase) * 0.09,
      );

      if (isBurnt) {
        mat.color.setHex(0x44403c);
        mat.opacity = Math.sin(cycle * Math.PI) * 0.62;
        puff.mesh.scale.setScalar(0.95 + cycle * 1.45);
      } else if (isActive) {
        mat.color.setHex(info.isTea ? 0xd1fae5 : 0xfffbeb);
        mat.opacity = Math.sin(cycle * Math.PI) * 0.46;
        puff.mesh.scale.setScalar(0.75 + cycle * 1.25);
      } else {
        // Subtle ambient kitchen warmth on stoves/tea burner (hidden on empty griddle)
        mat.color.setHex(info.isTea ? 0xe6fffa : 0xfff7ed);
        mat.opacity = info.key === '8,0' ? 0 : Math.sin(cycle * Math.PI) * 0.16;
        puff.mesh.scale.setScalar(0.55 + cycle * 0.9);
      }

      // Gentle clay/brass lid rattle when actively cooking or burning
      const anchor = surfaceAnchors.get(info.key);
      const itemGroup = anchor?.children[0];
      const lid = itemGroup?.getObjectByName('cooking_lid');
      if (lid) {
        if (status === 'cooking' || status === 'burning') {
          const freq = status === 'burning' ? 28 : 16;
          const amp = status === 'burning' ? 0.032 : 0.016;
          lid.position.y = Math.abs(Math.sin(elapsed * freq)) * amp;
          lid.rotation.z = Math.sin(elapsed * freq * 0.5) * (status === 'burning' ? 0.07 : 0.035);
        } else {
          lid.position.y = 0;
          lid.rotation.z = 0;
        }
      }
    }

    // Update transient FX particles (chop flecks, soap bubbles, CO₂ foam cone, steam puffs, golden serve sparkles)
    for (let i = 0; i < fxPool.length; i++) {
      const p = fxPool[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.y += dt * 4.5;
      const ratio = p.life / p.maxLife;
      p.mesh.scale.setScalar(p.baseScale * (0.45 + ratio * 0.7));
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.min(0.92, ratio * 1.15);
    }

    // Gentle highlight breathing pulse (+ red-amber shake feedback if invalid serve attempted)
    if (serveShakeTimer > 0) {
      serveShakeTimer = Math.max(0, serveShakeTimer - dt);
      if (highlightGroup.visible) {
        hlMat.color.setHex(0xef4444);
        highlightGroup.rotation.y = Math.sin(elapsed * 55) * 0.08;
      }
    } else if (highlightGroup.visible) {
      hlMat.color.setHex(0xfbbf24);
      highlightGroup.rotation.y = 0;
      const pulse = 1 + Math.sin(elapsed * 6.5) * 0.025;
      highlightGroup.scale.set(pulse, 1, pulse);
      hlMat.opacity = 0.78 + Math.sin(elapsed * 6.5) * 0.18;
    }
  };

  return {
    root,
    highlightGroup,
    plateStackVisuals,
    surfaceAnchors,
    lanternFlames,
    steamPuffs,
    syncWorldItems,
    setTargetTile,
    emitChopFlecks,
    emitWashBubbles,
    emitCo2Spray,
    triggerFireOutSteam,
    triggerServeSparkle,
    triggerServeShake,
    updateAmbience,
    dispose: () => {
      disposeObject3D(root);
      floorTex.dispose();
    },
  };
}

/** Alias for theme-aware multi-kitchen scene builder (keeps buildRiadKitchenScene intact). */
export const buildKitchenScene = buildRiadKitchenScene;
