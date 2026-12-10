import * as THREE from 'three';
import type { KitchenCarryItem } from './kitchenMap';
import type { KitchenChefGender } from '../../types/duoplay';

export interface KitchenChefSlotTheme {
  slot: 0 | 1 | 2 | 3;
  apronHex: number;
  trimHex: number;
  hatStyle: 'fez' | 'toque';
  hairStyle: 'side_bangs' | 'parted_fringe' | 'short_crop' | 'back_bun';
  skinHex: number;
  ringColor: number;
  ringHexCss: string;
  pillBgCss: string;
}

/**
 * 4 distinct handcrafted chibi chef figurine themes matching the diorama reference:
 *  - Slot 0: Deep Emerald Green apron + puffy cloud-white Chef Toque (layered side bangs)
 *  - Slot 1: Royal Sapphire Blue apron + puffy cloud-white Chef Toque (parted fringe)
 *  - Slot 2: Golden Saffron Yellow apron + Crimson Red Moroccan Fez (Tarboush) with black tassel
 *  - Slot 3: Deep Berry / Plum Purple apron + puffy cloud-white Chef Toque + sculpted back hair bun
 */
export const KITCHEN_CHEF_SLOT_THEMES: readonly KitchenChefSlotTheme[] = [
  {
    slot: 0,
    apronHex: 0x167454, // Deep Emerald Green
    trimHex: 0xd4a23c, // Antique Gold
    hatStyle: 'toque',
    hairStyle: 'side_bangs',
    skinHex: 0xf4c39c,
    ringColor: 0x10b981,
    ringHexCss: '#10B981',
    pillBgCss: 'rgba(15, 118, 110, 0.94)',
  },
  {
    slot: 1,
    apronHex: 0x1d56b8, // Royal Sapphire Blue
    trimHex: 0xd4a23c, // Antique Gold
    hatStyle: 'toque',
    hairStyle: 'parted_fringe',
    skinHex: 0xe9b089,
    ringColor: 0x38bdf8,
    ringHexCss: '#38BDF8',
    pillBgCss: 'rgba(29, 78, 216, 0.94)',
  },
  {
    slot: 2,
    apronHex: 0xe3a01c, // Golden Saffron Yellow
    trimHex: 0xfef3c7, // Warm Cream
    hatStyle: 'fez',
    hairStyle: 'short_crop',
    skinHex: 0xdea178,
    ringColor: 0xf59e0b,
    ringHexCss: '#F59E0B',
    pillBgCss: 'rgba(180, 83, 9, 0.94)',
  },
  {
    slot: 3,
    apronHex: 0x7b2685, // Deep Berry / Plum Purple
    trimHex: 0xd4a23c, // Antique Gold
    hatStyle: 'toque',
    hairStyle: 'back_bun',
    skinHex: 0xeab68e,
    ringColor: 0xec4899,
    ringHexCss: '#EC4899',
    pillBgCss: 'rgba(116, 35, 127, 0.94)',
  },
] as const;

export function getKitchenChefSlotTheme(slotIndex: number): KitchenChefSlotTheme {
  const safe = ((Math.trunc(slotIndex) % 4) + 4) % 4;
  return KITCHEN_CHEF_SLOT_THEMES[safe];
}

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

function createFallbackContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size * 0.48);
    grad.addColorStop(0, 'rgba(34, 18, 10, 0.56)');
    grad.addColorStop(0.55, 'rgba(34, 18, 10, 0.25)');
    grad.addColorStop(1, 'rgba(34, 18, 10, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Helper to create a curved Moroccan teapot S-spout using TubeGeometry.
 */
function buildCurvedSpout(mat: THREE.Material, scale = 1): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.08 * scale, 0.10 * scale, 0),
    new THREE.Vector3(0.16 * scale, 0.14 * scale, 0),
    new THREE.Vector3(0.19 * scale, 0.23 * scale, 0),
    new THREE.Vector3(0.24 * scale, 0.27 * scale, 0),
  ]);
  const geo = new THREE.TubeGeometry(curve, 12, 0.018 * scale, 7, false);
  return new THREE.Mesh(geo, mat);
}

/**
 * Builds an artisanal 3D carryable/placed Moroccan kitchen prop:
 * hand-painted clay tagine pot, gleaming brass couscoussier, polished silver Berrad teapot,
 * cobalt-and-gold rimmed porcelain plates, blistered Msemen, silver tea tray with amber tea glasses,
 * CO2 fire extinguisher, and stylized chunky raw/chopped ingredients.
 */
export function createCarryItemMesh(
  item: KitchenCarryItem,
  enableShadows: boolean,
  taginePatternMap?: THREE.Texture | null,
): THREE.Group {
  const g = new THREE.Group();
  const markShadow = (mesh: THREE.Mesh) => {
    mesh.castShadow = enableShadows;
    mesh.receiveShadow = enableShadows;
    return mesh;
  };

  if (item.kind === 'fire_extinguisher') {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xc92525, roughness: 0.34, metalness: 0.28 });
    const body = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.135, 0.44, 14), bodyMat));
    body.position.y = 0.22;
    g.add(body);

    const shoulder = markShadow(
      new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), bodyMat),
    );
    shoulder.position.y = 0.43;
    g.add(shoulder);

    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.134, 0.134, 0.09, 14),
      new THREE.MeshStandardMaterial({ color: 0xf7ecd7, roughness: 0.55 }),
    );
    band.position.y = 0.27;
    g.add(band);

    const valve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.052, 0.08, 10),
      new THREE.MeshStandardMaterial({ color: 0xd4a442, roughness: 0.28, metalness: 0.82 }),
    );
    valve.position.y = 0.54;
    g.add(valve);

    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.13, 0.025, 0.032),
      new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.5, metalness: 0.4 }),
    );
    handle.position.set(-0.04, 0.59, 0);
    handle.rotation.z = 0.22;
    g.add(handle);

    const horn = new THREE.Mesh(
      new THREE.ConeGeometry(0.05, 0.16, 10),
      new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.65 }),
    );
    horn.position.set(0.15, 0.44, 0.05);
    horn.rotation.z = -Math.PI / 2.2;
    g.add(horn);
    return g;
  }

  if (item.kind === 'plate') {
    const isDirty = item.dirty === true;
    const isBurnt = item.burnt === true;

    const plateMat = new THREE.MeshStandardMaterial({
      color: isBurnt ? 0x26211e : isDirty ? 0xd9cbb6 : 0xfbf7ef,
      roughness: isDirty ? 0.58 : 0.16,
      metalness: 0.05,
    });
    const plateBase = markShadow(
      new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.23, 0.046, 20), plateMat),
    );
    plateBase.position.y = 0.024;
    g.add(plateBase);

    // Cobalt-blue & antique-gold Moroccan porcelain rim filigree
    const cobaltRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.285, 0.011, 8, 24),
      new THREE.MeshStandardMaterial({
        color: isBurnt ? 0x1f1916 : 0x1d4e89,
        roughness: 0.3,
        metalness: 0.1,
      }),
    );
    cobaltRing.rotation.x = Math.PI / 2;
    cobaltRing.position.y = 0.049;
    g.add(cobaltRing);

    const goldRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.252, 0.008, 8, 24),
      new THREE.MeshStandardMaterial({
        color: isBurnt ? 0x4b423a : 0xd4a23c,
        roughness: 0.32,
        metalness: 0.68,
      }),
    );
    goldRing.rotation.x = Math.PI / 2;
    goldRing.position.y = 0.048;
    g.add(goldRing);

    if (isDirty) {
      const smudgeMat = new THREE.MeshStandardMaterial({ color: 0x6f4222, roughness: 0.8 });
      const s1 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.012, 10), smudgeMat);
      s1.position.set(0.05, 0.052, -0.03);
      g.add(s1);
      const s2 = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.012, 10), smudgeMat);
      s2.position.set(-0.08, 0.052, 0.06);
      g.add(s2);
    } else if (isBurnt) {
      const charMound = markShadow(
        new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.16, 1),
          new THREE.MeshStandardMaterial({ color: 0x1b1817, roughness: 0.96 }),
        ),
      );
      charMound.scale.set(1.2, 0.55, 1.15);
      charMound.position.y = 0.1;
      g.add(charMound);
    } else if (item.platedDishId) {
      const dish = item.platedDishId;
      if (dish === 'tagine_meat' || dish === 'tagine_chicken' || dish === 'tagine_veggies') {
        // Golden saffron stew bed
        const stew = markShadow(
          new THREE.Mesh(
            new THREE.CylinderGeometry(0.22, 0.2, 0.05, 16),
            new THREE.MeshStandardMaterial({
              color: dish === 'tagine_veggies' ? 0xd99626 : 0xd98a22,
              roughness: 0.35,
            }),
          ),
        );
        stew.position.y = 0.072;
        g.add(stew);

        if (dish === 'tagine_veggies') {
          const vegColors = [0x3b8c44, 0xec6f22, 0xd6362b, 0xf2c94c];
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            const veg = markShadow(
              new THREE.Mesh(
                new THREE.DodecahedronGeometry(0.052, 1),
                new THREE.MeshStandardMaterial({ color: vegColors[i % vegColors.length], roughness: 0.45 }),
              ),
            );
            veg.scale.set(1.1, 0.72, 0.95);
            veg.position.set(Math.cos(a) * 0.1, 0.112 + (i % 2) * 0.015, Math.sin(a) * 0.1);
            g.add(veg);
          }
        } else {
          const proteinColor = dish === 'tagine_meat' ? 0x6c2f18 : 0xd38b34;
          const proteinMat = new THREE.MeshStandardMaterial({ color: proteinColor, roughness: 0.45 });
          const chunk1 = markShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.085, 1), proteinMat));
          chunk1.scale.set(1.15, 0.72, 0.95);
          chunk1.position.set(-0.05, 0.115, 0.02);
          g.add(chunk1);

          const chunk2 = markShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.075, 1), proteinMat));
          chunk2.scale.set(1.1, 0.68, 0.9);
          chunk2.position.set(0.07, 0.11, -0.04);
          g.add(chunk2);
        }

        // Moroccan olives, carrot coins & preserved lemon wedge
        const oliveMat = new THREE.MeshStandardMaterial({ color: 0x5c7c28, roughness: 0.42 });
        const carrotMat = new THREE.MeshStandardMaterial({ color: 0xea6d20, roughness: 0.45 });
        for (let i = 0; i < 4; i++) {
          const a = i * 1.55 + 0.4;
          const garnish = new THREE.Mesh(
            new THREE.SphereGeometry(0.028, 8, 8),
            i % 2 === 0 ? oliveMat : carrotMat,
          );
          garnish.position.set(Math.cos(a) * 0.135, 0.105, Math.sin(a) * 0.135);
          g.add(garnish);
        }
        const lemon = new THREE.Mesh(
          new THREE.CylinderGeometry(0.042, 0.042, 0.018, 10),
          new THREE.MeshStandardMaterial({ color: 0xf7cf38, roughness: 0.4 }),
        );
        lemon.position.set(0.01, 0.138, 0.05);
        lemon.rotation.z = 0.25;
        g.add(lemon);
      } else if (dish === 'royal_couscous') {
        // Fluffy golden-cream semolina mountain
        const semolina = markShadow(
          new THREE.Mesh(
            new THREE.ConeGeometry(0.24, 0.22, 16),
            new THREE.MeshStandardMaterial({ color: 0xf2c968, roughness: 0.85 }),
          ),
        );
        semolina.position.y = 0.155;
        g.add(semolina);

        // Braised meat, pumpkin, carrot & zucchini around peak
        const toppingSpecs = [
          { x: 0.0, y: 0.235, z: 0.0, c: 0x6f2f18, r: 0.062 },
          { x: 0.11, y: 0.115, z: 0.06, c: 0xea6a1f, r: 0.044 },
          { x: -0.11, y: 0.115, z: 0.05, c: 0x3f8f47, r: 0.044 },
          { x: 0.02, y: 0.125, z: -0.11, c: 0xe59c24, r: 0.045 },
          { x: -0.07, y: 0.125, z: -0.08, c: 0x8d4522, r: 0.04 },
        ];
        for (const t of toppingSpecs) {
          const piece = new THREE.Mesh(
            new THREE.DodecahedronGeometry(t.r, 1),
            new THREE.MeshStandardMaterial({ color: t.c, roughness: 0.55 }),
          );
          piece.position.set(t.x, t.y, t.z);
          g.add(piece);
        }
      } else if (dish === 'hot_msemen') {
        // Stacked golden-brown blistered folded square Msemen
        const msemenMat = new THREE.MeshStandardMaterial({ color: 0xdca048, roughness: 0.65 });
        const blisterMat = new THREE.MeshStandardMaterial({ color: 0x8e4c1d, roughness: 0.72 });
        for (let idx = 0; idx < 2; idx++) {
          const sq = markShadow(new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.036, 0.27), msemenMat));
          sq.position.y = 0.072 + idx * 0.038;
          sq.rotation.y = idx === 0 ? 0.16 : -0.14;
          g.add(sq);
          for (let b = 0; b < 3; b++) {
            const spot = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 0.008, 8), blisterMat);
            spot.position.set((b - 1) * 0.07, 0.092 + idx * 0.038, (b % 2 === 0 ? 1 : -1) * 0.05);
            g.add(spot);
          }
        }
        // Golden honey butter pat on top
        const honey = new THREE.Mesh(
          new THREE.CylinderGeometry(0.045, 0.052, 0.015, 10),
          new THREE.MeshStandardMaterial({ color: 0xf5b31a, roughness: 0.22, metalness: 0.08 }),
        );
        honey.position.y = 0.135;
        g.add(honey);
      } else if (dish === 'mint_tea') {
        // Engraved round silver Moroccan serving tray with translucent amber tea glasses (`kass d'atay`)
        const silverMat = new THREE.MeshStandardMaterial({
          color: 0xe8edf2,
          roughness: 0.2,
          metalness: 0.88,
        });
        const tray = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.3, 0.024, 22), silverMat));
        tray.position.y = 0.058;
        g.add(tray);

        const trayRim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.014, 8, 24), silverMat);
        trayRim.rotation.x = Math.PI / 2;
        trayRim.position.y = 0.072;
        g.add(trayRim);

        // Mini silver Berrad teapot tucked on left of tray
        const potGroup = new THREE.Group();
        potGroup.position.set(-0.09, 0.07, -0.04);
        const potBody = markShadow(new THREE.Mesh(new THREE.SphereGeometry(0.088, 14, 12), silverMat));
        potBody.scale.set(0.95, 1.15, 0.95);
        potBody.position.y = 0.098;
        potGroup.add(potBody);

        const potLid = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.09, 12), silverMat);
        potLid.position.y = 0.215;
        potGroup.add(potLid);
        potGroup.add(buildCurvedSpout(silverMat, 0.62));
        g.add(potGroup);

        // 3 translucent amber Moroccan tea glasses + fresh mint sprigs
        const glassMat = new THREE.MeshStandardMaterial({
          color: 0xf5b841,
          emissive: 0x7c4a08,
          emissiveIntensity: 0.24,
          roughness: 0.14,
          metalness: 0.1,
          transparent: true,
          opacity: 0.86,
        });
        const rimGold = new THREE.MeshStandardMaterial({
          color: 0xd9a73e,
          roughness: 0.24,
          metalness: 0.85,
        });
        const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.5 });
        const glassPositions: Array<[number, number]> = [
          [0.14, 0.06],
          [0.08, -0.13],
          [-0.03, 0.14],
        ];
        for (const [gx, gz] of glassPositions) {
          const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.03, 0.092, 10), glassMat);
          glass.position.set(gx, 0.116, gz);
          g.add(glass);
          const band = new THREE.Mesh(new THREE.TorusGeometry(0.037, 0.004, 6, 12), rimGold);
          band.rotation.x = Math.PI / 2;
          band.position.set(gx, 0.148, gz);
          g.add(band);
          const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), leafMat);
          leaf.scale.set(1.3, 0.5, 0.8);
          leaf.position.set(gx, 0.164, gz);
          g.add(leaf);
        }
      } else if (dish === 'moroccan_tacos') {
        // Golden toasted folded Moroccan rectangular Tacos wrap with diagonal grill marks + sauce dip cup
        const wrapMat = new THREE.MeshStandardMaterial({ color: 0xdfa24e, roughness: 0.56 });
        const searMat = new THREE.MeshStandardMaterial({ color: 0x5c2c12, roughness: 0.72 });
        const wrap = markShadow(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.095, 0.2), wrapMat));
        wrap.position.set(-0.02, 0.095, -0.02);
        wrap.rotation.y = 0.14;
        g.add(wrap);

        // Diagonal golden-brown panini grill sear stripes across top
        for (let s = -2; s <= 2; s++) {
          const sear = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.008, 0.185), searMat);
          sear.position.set(-0.02 + s * 0.056, 0.146, -0.02);
          sear.rotation.y = 0.42;
          g.add(sear);
        }

        // Oozing melted cheese & Algérienne sauce peeking from folded ends
        const oozeMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25 });
        for (const side of [-1, 1]) {
          const ooze = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), oozeMat);
          ooze.scale.set(0.65, 0.55, 1.45);
          ooze.position.set(-0.02 + side * 0.155, 0.088, -0.02 - side * 0.02);
          g.add(ooze);
        }

        // Tiny ceramic side ramekin of creamy spiced sauce
        const cup = markShadow(
          new THREE.Mesh(
            new THREE.CylinderGeometry(0.052, 0.042, 0.055, 12),
            new THREE.MeshStandardMaterial({ color: 0xf8f4ec, roughness: 0.2 }),
          ),
        );
        cup.position.set(0.14, 0.075, 0.13);
        g.add(cup);
        const dip = new THREE.Mesh(
          new THREE.CylinderGeometry(0.044, 0.044, 0.014, 12),
          new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.22 }),
        );
        dip.position.set(0.14, 0.102, 0.13);
        g.add(dip);
      } else if (dish === 'wood_pizza') {
        // Wood-fired artisan Pizza: blistered golden crust, crimson tomato sauce, melted mozzarella & fresh basil
        const crustMat = new THREE.MeshStandardMaterial({ color: 0xdca04c, roughness: 0.62 });
        const blisterMat = new THREE.MeshStandardMaterial({ color: 0x6b3214, roughness: 0.78 });
        const sauceMat = new THREE.MeshStandardMaterial({ color: 0xc82820, roughness: 0.3 });
        const cheeseMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.28 });
        const basilMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.45 });

        const crustBase = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.24, 0.028, 22), crustMat));
        crustBase.position.y = 0.064;
        g.add(crustBase);

        const crustRim = markShadow(new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.028, 8, 24), crustMat));
        crustRim.rotation.x = Math.PI / 2;
        crustRim.position.y = 0.076;
        g.add(crustRim);

        // Authentic wood-fired char blisters around rim
        for (let b = 0; b < 5; b++) {
          const ang = b * 1.26 + 0.3;
          const spot = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), blisterMat);
          spot.scale.set(1.2, 0.5, 1.2);
          spot.position.set(Math.cos(ang) * 0.224, 0.098, Math.sin(ang) * 0.224);
          g.add(spot);
        }

        const sauceDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.012, 20), sauceMat);
        sauceDisc.position.y = 0.081;
        g.add(sauceDisc);

        // Melted mozzarella puddles
        const cheeseSpots: Array<[number, number, number]> = [
          [-0.08, -0.05, 0.056],
          [0.08, -0.06, 0.054],
          [0.01, 0.09, 0.058],
          [-0.09, 0.07, 0.044],
          [0.1, 0.05, 0.045],
          [0.0, -0.01, 0.05],
        ];
        for (const [cx, cz, cr] of cheeseSpots) {
          const pool = new THREE.Mesh(new THREE.CylinderGeometry(cr, cr * 1.05, 0.012, 12), cheeseMat);
          pool.position.set(cx, 0.09, cz);
          g.add(pool);
        }

        // Fresh emerald basil leaves
        for (let l = 0; l < 4; l++) {
          const a = l * 1.55 + 0.5;
          const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.026, 7, 6), basilMat);
          leaf.scale.set(1.35, 0.35, 0.8);
          leaf.position.set(Math.cos(a) * 0.095, 0.1, Math.sin(a) * 0.095);
          leaf.rotation.y = a;
          g.add(leaf);
        }
      }
    }
    return g;
  }

  // Cooking vessels: `tagine_pot`, `couscoussier`, `berrad_teapot`
  if (item.kind === 'tagine_pot' || item.kind === 'couscoussier' || item.kind === 'berrad_teapot') {
    const isBurnt = item.burnt === true || item.cookStatus === 'burnt';
    const isLoaded = (item.contents?.length ?? 0) > 0 || Boolean(item.cookedDishId);
    const isActiveCook =
      item.cookStatus === 'cooking' || item.cookStatus === 'ready' || item.cookStatus === 'burning';

    if (item.kind === 'tagine_pot') {
      const clayDishMat = new THREE.MeshStandardMaterial({
        color: isBurnt ? 0x26201c : 0xb85830,
        roughness: 0.56,
        metalness: 0.05,
      });
      const baseDish = markShadow(
        new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.25, 0.115, 20), clayDishMat),
      );
      baseDish.position.y = 0.058;
      g.add(baseDish);

      // Decorative cream rim trim on terracotta base
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.332, 0.015, 8, 24),
        new THREE.MeshStandardMaterial({ color: isBurnt ? 0x1b1714 : 0xe4cca8, roughness: 0.58 }),
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.115;
      g.add(rim);

      if (isLoaded) {
        // Simmering golden-saffron stew with diced veggies & meat visible inside dish
        const stewMat = new THREE.MeshStandardMaterial({
          color: isBurnt ? 0x1a1716 : item.cookStatus === 'ready' ? 0xd98a22 : 0xc77722,
          roughness: isBurnt ? 0.96 : 0.28,
        });
        const stew = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.265, 0.048, 16), stewMat);
        stew.position.y = 0.108;
        g.add(stew);

        if (!isBurnt) {
          const pieceColors = [0x783219, 0xea6d20, 0x3b8a42, 0xf2c641];
          for (let i = 0; i < 6; i++) {
            const a = i * 1.05;
            const p = new THREE.Mesh(
              new THREE.DodecahedronGeometry(0.042, 0),
              new THREE.MeshStandardMaterial({ color: pieceColors[i % pieceColors.length], roughness: 0.5 }),
            );
            p.position.set(Math.cos(a) * 0.13, 0.138, Math.sin(a) * 0.13);
            g.add(p);
          }
        }
      }

      // Hand-painted conical terracotta clay lid with cream geometric chevron pattern
      const lidGroup = new THREE.Group();
      const lidMat = new THREE.MeshStandardMaterial({
        color: isBurnt ? 0x2a2320 : 0xffffff,
        map: !isBurnt && taginePatternMap ? taginePatternMap : null,
        roughness: 0.5,
        metalness: 0.04,
      });
      if (!taginePatternMap && !isBurnt) {
        lidMat.color.setHex(0xc46036);
      }

      const cone = markShadow(new THREE.Mesh(new THREE.ConeGeometry(0.315, 0.43, 22), lidMat));
      cone.position.y = 0.215;
      lidGroup.add(cone);

      const finial = markShadow(
        new THREE.Mesh(
          new THREE.CylinderGeometry(0.062, 0.044, 0.08, 14),
          new THREE.MeshStandardMaterial({
            color: isBurnt ? 0x241e1b : 0xb85830,
            roughness: 0.5,
          }),
        ),
      );
      finial.position.y = 0.44;
      lidGroup.add(finial);

      const finialCup = new THREE.Mesh(
        new THREE.TorusGeometry(0.058, 0.012, 8, 16),
        new THREE.MeshStandardMaterial({ color: isBurnt ? 0x1a1614 : 0xe9d8bc, roughness: 0.5 }),
      );
      finialCup.rotation.x = Math.PI / 2;
      finialCup.position.y = 0.478;
      lidGroup.add(finialCup);

      if (isActiveCook || isLoaded) {
        // Slightly perched/tilted lid so the simmering golden stew peeks out deliciously!
        lidGroup.position.set(-0.075, 0.145, -0.05);
        lidGroup.rotation.set(-0.22, 0.2, 0.34);
      } else {
        lidGroup.position.set(0, 0.112, 0);
      }
      g.add(lidGroup);
      return g;
    }

    if (item.kind === 'couscoussier') {
      const brassMat = new THREE.MeshStandardMaterial({
        color: isBurnt ? 0x2f2822 : 0xd6a03c,
        roughness: isBurnt ? 0.85 : 0.26,
        metalness: isBurnt ? 0.25 : 0.84,
      });
      // Lower bulbous pot (gedra)
      const lowerPot = markShadow(new THREE.Mesh(new THREE.SphereGeometry(0.245, 18, 14), brassMat));
      lowerPot.scale.set(1.06, 0.84, 1.06);
      lowerPot.position.y = 0.17;
      g.add(lowerPot);

      // Upper perforated steamer tier (keskass)
      const upperTier = markShadow(
        new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.195, 0.22, 18), brassMat),
      );
      upperTier.position.y = 0.385;
      g.add(upperTier);

      // Decorative copper seam band
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.206, 0.016, 8, 20),
        new THREE.MeshStandardMaterial({ color: 0xa46624, roughness: 0.32, metalness: 0.78 }),
      );
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.285;
      g.add(band);

      // Curved side handles
      for (const side of [-1, 1]) {
        const handle = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.015, 7, 14, Math.PI), brassMat);
        handle.position.set(side * 0.245, 0.375, 0);
        handle.rotation.z = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        g.add(handle);
      }

      if (isLoaded) {
        const semolina = new THREE.Mesh(
          new THREE.SphereGeometry(0.205, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
          new THREE.MeshStandardMaterial({
            color: isBurnt ? 0x1a1715 : 0xf2c968,
            roughness: 0.86,
          }),
        );
        semolina.position.y = 0.468;
        g.add(semolina);
      }

      // Domed brass lid
      const lid = markShadow(
        new THREE.Mesh(new THREE.SphereGeometry(0.235, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), brassMat),
      );
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), brassMat);
      knob.position.y = 0.245;
      const lidGroup = new THREE.Group();
      lidGroup.add(lid, knob);
      if (isLoaded) {
        lidGroup.position.set(-0.08, 0.52, -0.05);
        lidGroup.rotation.z = 0.36;
      } else {
        lidGroup.position.y = 0.49;
      }
      g.add(lidGroup);
      return g;
    }

    // Polished silver Moroccan Berrad teapot (`berrad_teapot`)
    const silverMat = new THREE.MeshStandardMaterial({
      color: isBurnt ? 0x2a2623 : 0xedf2f7,
      roughness: isBurnt ? 0.85 : 0.14,
      metalness: isBurnt ? 0.2 : 0.92,
    });
    const foot = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.155, 0.06, 16), silverMat));
    foot.position.y = 0.03;
    g.add(foot);

    const belly = markShadow(new THREE.Mesh(new THREE.SphereGeometry(0.185, 18, 14), silverMat));
    belly.scale.set(0.96, 1.12, 0.96);
    belly.position.y = 0.205;
    g.add(belly);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.132, 0.07, 16), silverMat);
    collar.position.y = 0.365;
    g.add(collar);

    const pointedLid = markShadow(new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.16, 16), silverMat));
    pointedLid.position.y = 0.47;
    g.add(pointedLid);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), silverMat);
    finial.position.y = 0.558;
    g.add(finial);

    // Curved S-spout + ornate scroll handle
    g.add(buildCurvedSpout(silverMat, 1.12));
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.11, 0.365, 0),
      new THREE.Vector3(-0.265, 0.335, 0),
      new THREE.Vector3(-0.275, 0.18, 0),
      new THREE.Vector3(-0.155, 0.12, 0),
    ]);
    const handleMesh = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 12, 0.017, 7, false), silverMat);
    g.add(handleMesh);

    if (isLoaded && !isBurnt) {
      const mintLeaf = new THREE.Mesh(
        new THREE.SphereGeometry(0.034, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.48 }),
      );
      mintLeaf.scale.set(1.2, 0.55, 0.85);
      mintLeaf.position.set(0.25, 0.315, 0);
      g.add(mintLeaf);
    }
    return g;
  }

  // Raw, chopped, assembled, or sizzling/baking ingredients (Msemen, Moroccan Tacos, Wood-Fired Pizza!)
  const isChopped = item.chopped === true;
  const contents = item.contents ?? [];
  const hasContents = contents.length > 0;
  const isBurntItem = item.burnt === true || item.cookStatus === 'burnt';

  // Assembled or cooking Wood-Fired Pizza (`dough` + `sauce` + `cheese` or partial pizza assembly)
  const isPizzaAssembly =
    item.cookedDishId === 'wood_pizza' ||
    (hasContents && contents.includes('cheese'));

  if (isPizzaAssembly) {
    const isCooked = item.cookStatus === 'ready' || item.cookStatus === 'burning';
    const isBaking = item.cookStatus === 'cooking';
    const doughHex = isBurntItem ? 0x1d1917 : isCooked ? 0xdca04c : isBaking ? 0xebd197 : 0xf7e8c8;
    const crustMat = new THREE.MeshStandardMaterial({ color: doughHex, roughness: isBurntItem ? 0.96 : 0.65 });
    const disc = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.31, 0.036, 22), crustMat));
    disc.position.y = 0.022;
    g.add(disc);
    const rim = markShadow(new THREE.Mesh(new THREE.TorusGeometry(0.295, 0.034, 8, 24), crustMat));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.036;
    g.add(rim);

    if (contents.includes('sauce') || item.cookedDishId === 'wood_pizza') {
      const sauce = new THREE.Mesh(
        new THREE.CylinderGeometry(0.265, 0.265, 0.012, 20),
        new THREE.MeshStandardMaterial({ color: isBurntItem ? 0x261a18 : 0xc82820, roughness: 0.32 }),
      );
      sauce.position.y = 0.044;
      g.add(sauce);
    }
    if (contents.includes('cheese') || item.cookedDishId === 'wood_pizza') {
      const chMat = new THREE.MeshStandardMaterial({
        color: isBurntItem ? 0x241e1a : isCooked ? 0xfef08a : 0xfffbeb,
        roughness: isCooked ? 0.26 : 0.55,
      });
      const spots: Array<[number, number, number]> = [
        [-0.1, -0.06, 0.07],
        [0.11, -0.07, 0.068],
        [0.01, 0.11, 0.074],
        [-0.11, 0.08, 0.056],
        [0.12, 0.06, 0.058],
      ];
      for (const [cx, cz, cr] of spots) {
        const pool = new THREE.Mesh(new THREE.CylinderGeometry(cr, cr * 1.04, 0.014, 12), chMat);
        pool.position.set(cx, 0.054, cz);
        g.add(pool);
      }
      if (isCooked && !isBurntItem) {
        const basilMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.45 });
        for (let i = 0; i < 4; i++) {
          const a = i * 1.55 + 0.4;
          const lf = new THREE.Mesh(new THREE.SphereGeometry(0.032, 7, 6), basilMat);
          lf.scale.set(1.3, 0.35, 0.85);
          lf.position.set(Math.cos(a) * 0.12, 0.068, Math.sin(a) * 0.12);
          g.add(lf);
        }
      }
    }
    return g;
  }

  // Assembled or grilling Moroccan Tacos (`dough` + `meat`/`chicken` + `sauce`, or partial 2-item assembly)
  const isTacosAssembly =
    item.cookedDishId === 'moroccan_tacos' ||
    (hasContents &&
      (contents.includes('meat') ||
        contents.includes('chicken') ||
        (contents.includes('dough') && contents.includes('sauce'))));

  if (isTacosAssembly) {
    const isCooked = item.cookStatus === 'ready' || item.cookStatus === 'burning';
    const isGrilling = item.cookStatus === 'cooking';
    const isCompleteWrap = contents.length >= 3 || item.cookedDishId === 'moroccan_tacos';

    if (isCompleteWrap || isGrilling || isCooked || isBurntItem) {
      const wrapHex = isBurntItem ? 0x1d1917 : isCooked ? 0xdfa24e : isGrilling ? 0xebd197 : 0xf6e6c6;
      const wrapMat = new THREE.MeshStandardMaterial({ color: wrapHex, roughness: isBurntItem ? 0.96 : 0.58 });
      const wrap = markShadow(new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.115, 0.24), wrapMat));
      wrap.position.y = 0.062;
      wrap.rotation.y = 0.08;
      g.add(wrap);

      if (isCooked || isGrilling || isBurntItem) {
        const searMat = new THREE.MeshStandardMaterial({
          color: isBurntItem ? 0x0b0908 : isCooked ? 0x5c2c12 : 0xa36c36,
          roughness: 0.72,
        });
        for (let s = -2; s <= 2; s++) {
          const sear = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.01, 0.22), searMat);
          sear.position.set(s * 0.068, 0.122, 0);
          sear.rotation.y = 0.36;
          g.add(sear);
        }
      }
      if (!isBurntItem) {
        const oozeMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.26 });
        for (const side of [-1, 1]) {
          const ooze = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 6), oozeMat);
          ooze.scale.set(0.65, 0.55, 1.45);
          ooze.position.set(side * 0.185, 0.06, 0);
          g.add(ooze);
        }
      }
    } else {
      // Partial open tortilla/dough prep with visible fillings inside!
      const flatDough = markShadow(
        new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.28, 0.026, 18),
          new THREE.MeshStandardMaterial({ color: 0xf6e6c6, roughness: 0.72 }),
        ),
      );
      flatDough.position.y = 0.016;
      g.add(flatDough);

      if (contents.includes('meat') || contents.includes('chicken')) {
        const fillHex = contents.includes('meat') ? 0x8f2820 : 0xe0a564;
        const fillMat = new THREE.MeshStandardMaterial({ color: fillHex, roughness: 0.48 });
        for (let i = 0; i < 4; i++) {
          const chunk = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.055, 0.075), fillMat);
          chunk.position.set((i - 1.5) * 0.07, 0.052, (i % 2 === 0 ? 1 : -1) * 0.045);
          chunk.rotation.y = i * 0.5;
          g.add(chunk);
        }
      }
      if (contents.includes('sauce')) {
        const drizzle = new THREE.Mesh(
          new THREE.TorusGeometry(0.11, 0.02, 7, 16),
          new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.25 }),
        );
        drizzle.rotation.x = Math.PI / 2;
        drizzle.position.y = 0.052;
        g.add(drizzle);
      }
    }
    return g;
  }

  if (item.ingredientId === 'veggies') {
    g.scale.setScalar(1.32);
    if (!isChopped) {
      const carrot = markShadow(
        new THREE.Mesh(
          new THREE.ConeGeometry(0.068, 0.3, 10),
          new THREE.MeshStandardMaterial({ color: 0xec6f22, roughness: 0.5 }),
        ),
      );
      carrot.rotation.set(0.15, 0.2, Math.PI / 2.05);
      carrot.position.set(0.02, 0.085, 0.08);
      g.add(carrot);

      const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f8545, roughness: 0.52 });
      for (let i = 0; i < 3; i++) {
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.095, 6), leafMat);
        frond.position.set(-0.14, 0.105 + i * 0.01, 0.06 + (i - 1) * 0.028);
        frond.rotation.z = Math.PI / 2.4 + (i - 1) * 0.28;
        g.add(frond);
      }

      const zucchini = markShadow(
        new THREE.Mesh(
          new THREE.CapsuleGeometry(0.055, 0.19, 6, 10),
          new THREE.MeshStandardMaterial({ color: 0x3b8440, roughness: 0.46 }),
        ),
      );
      zucchini.rotation.set(0, -0.35, Math.PI / 2);
      zucchini.position.set(-0.02, 0.075, -0.08);
      g.add(zucchini);

      const pepper = markShadow(
        new THREE.Mesh(
          new THREE.SphereGeometry(0.085, 12, 10),
          new THREE.MeshStandardMaterial({ color: 0xd6362b, roughness: 0.32 }),
        ),
      );
      pepper.scale.set(1.05, 0.92, 1.0);
      pepper.position.set(0.11, 0.105, -0.02);
      g.add(pepper);
    } else {
      const carrotMat = new THREE.MeshStandardMaterial({ color: 0xec6f22, roughness: 0.45 });
      const zucMat = new THREE.MeshStandardMaterial({ color: 0x45954b, roughness: 0.45 });
      const pepperMat = new THREE.MeshStandardMaterial({ color: 0xd6362b, roughness: 0.35 });
      for (let i = 0; i < 4; i++) {
        const cCoin = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.022, 10), carrotMat));
        cCoin.position.set(-0.12 + i * 0.048, 0.022 + (i % 2) * 0.018, 0.07 - i * 0.015);
        cCoin.rotation.z = (i - 1.5) * 0.14;
        g.add(cCoin);

        const zCoin = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.022, 10), zucMat));
        zCoin.position.set(-0.08 + i * 0.055, 0.022 + ((i + 1) % 2) * 0.018, -0.08 + i * 0.012);
        g.add(zCoin);
      }
      for (let i = 0; i < 3; i++) {
        const dice = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.032, 0.045), pepperMat);
        dice.position.set(0.09 + (i - 1) * 0.04, 0.035, 0.01 + (i % 2) * 0.05);
        dice.rotation.y = i * 0.7;
        g.add(dice);
      }
    }
    return g;
  }

  if (item.ingredientId === 'meat') {
    g.scale.setScalar(1.32);
    const meatMat = new THREE.MeshStandardMaterial({ color: 0xb92b27, roughness: 0.42 });
    const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf7e6d6, roughness: 0.5 });
    if (!isChopped) {
      const steak = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.16, 0.085, 14), meatMat));
      steak.scale.set(1.22, 1, 0.84);
      steak.position.y = 0.05;
      g.add(steak);
      const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.09, 10), marbleMat);
      bone.position.set(0.07, 0.052, 0.01);
      g.add(bone);
    } else {
      const offsets: Array<[number, number, number]> = [
        [-0.09, 0.04, -0.05],
        [0.05, 0.04, -0.07],
        [-0.03, 0.04, 0.07],
        [0.09, 0.04, 0.05],
        [0.0, 0.095, 0.0],
      ];
      for (const [x, y, z] of offsets) {
        const cube = markShadow(new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.068, 0.082), meatMat));
        cube.position.set(x, y, z);
        cube.rotation.y = x * 5 + z * 3;
        g.add(cube);
      }
    }
    return g;
  }

  if (item.ingredientId === 'chicken') {
    g.scale.setScalar(1.32);
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xedb984, roughness: 0.44 });
    const boneMat = new THREE.MeshStandardMaterial({ color: 0xf9f2e7, roughness: 0.45 });
    if (!isChopped) {
      const drum = markShadow(new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), skinMat));
      drum.scale.set(1.32, 0.78, 0.88);
      drum.position.set(-0.04, 0.085, 0);
      g.add(drum);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.16, 8), boneMat);
      shaft.rotation.z = Math.PI / 2;
      shaft.position.set(0.13, 0.08, 0);
      g.add(shaft);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), boneMat);
      knob.position.set(0.21, 0.08, 0);
      g.add(knob);
    } else {
      for (let i = 0; i < 4; i++) {
        const cut = markShadow(new THREE.Mesh(new THREE.DodecahedronGeometry(0.064, 1), skinMat));
        cut.scale.set(1.15, 0.65, 0.9);
        cut.position.set((i - 1.5) * 0.072, 0.048 + (i % 2) * 0.024, (i % 2 === 0 ? 1 : -1) * 0.045);
        g.add(cut);
      }
    }
    return g;
  }

  if (item.ingredientId === 'dough') {
    const isBurnt = item.burnt === true || item.cookStatus === 'burnt';
    const isGriddling =
      item.cookedDishId === 'hot_msemen' ||
      item.cookStatus === 'cooking' ||
      item.cookStatus === 'ready' ||
      item.cookStatus === 'burning' ||
      isBurnt;

    if (isGriddling) {
      // Folded square Moroccan Msemen sizzling directly on the flat-iron griddle!
      const isGolden = item.cookStatus === 'ready' || item.cookStatus === 'burning';
      const baseColor = isBurnt ? 0x1d1917 : isGolden ? 0xdca048 : 0xf0d79e;
      const msemenMat = new THREE.MeshStandardMaterial({ color: baseColor, roughness: isBurnt ? 0.96 : 0.64 });
      const blisterMat = new THREE.MeshStandardMaterial({
        color: isBurnt ? 0x0f0d0c : isGolden ? 0x8e4c1d : 0xc68a36,
        roughness: 0.72,
      });

      const sq = markShadow(new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.042, 0.38), msemenMat));
      sq.position.y = 0.024;
      sq.rotation.y = 0.1;
      g.add(sq);

      // Blistered golden-brown griddle spots
      const spots: Array<[number, number]> = [
        [-0.09, -0.07],
        [0.08, -0.05],
        [-0.04, 0.09],
        [0.1, 0.08],
      ];
      for (const [sx, sz] of spots) {
        const spot = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.045, 0.01, 8), blisterMat);
        spot.position.set(sx, 0.046, sz);
        g.add(spot);
      }
      return g;
    }

    const doughMat = new THREE.MeshStandardMaterial({ color: 0xf7e8c8, roughness: 0.74 });
    const ball = markShadow(new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), doughMat));
    ball.scale.set(1.16, 0.72, 1.14);
    ball.position.y = 0.11;
    g.add(ball);
    return g;
  }

  if (item.ingredientId === 'tea_seeds') {
    // Ornate emerald-and-gold Moroccan gunpowder tea tin + mound of rolled green tea pearls
    g.scale.setScalar(1.28);
    const tinMat = new THREE.MeshStandardMaterial({ color: 0x0f6b4b, roughness: 0.34, metalness: 0.35 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd9a63f, roughness: 0.24, metalness: 0.85 });
    const tin = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.22, 16), tinMat));
    tin.position.y = 0.115;
    g.add(tin);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.136, 0.012, 6, 18), goldMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.19;
    g.add(band);
    const pearlMat = new THREE.MeshStandardMaterial({ color: 0x2f5e35, roughness: 0.65 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.036, 7, 6), pearlMat);
      pearl.position.set(Math.cos(a) * 0.055, 0.23, Math.sin(a) * 0.055);
      g.add(pearl);
    }
    const centerPearl = new THREE.Mesh(new THREE.SphereGeometry(0.044, 7, 6), pearlMat);
    centerPearl.position.y = 0.248;
    g.add(centerPearl);
    return g;
  }

  if (item.ingredientId === 'sugar') {
    // Authentic Moroccan white sugar cone (`Qaleb Sokkar`) + sparkling white sugar cubes
    g.scale.setScalar(1.26);
    const sugarMat = new THREE.MeshStandardMaterial({ color: 0xfefefe, roughness: 0.42, metalness: 0.04 });
    const cone = markShadow(new THREE.Mesh(new THREE.ConeGeometry(0.125, 0.3, 16), sugarMat));
    cone.position.set(-0.04, 0.15, 0);
    g.add(cone);
    const blueWrap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.116, 0.128, 0.075, 16),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.62 }),
    );
    blueWrap.position.set(-0.04, 0.045, 0);
    g.add(blueWrap);
    const cubeOffsets: Array<[number, number, number]> = [
      [0.12, 0.042, 0.06],
      [0.14, 0.042, -0.05],
      [0.13, 0.105, 0.01],
    ];
    for (const [cx, cy, cz] of cubeOffsets) {
      const cube = markShadow(new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.072, 0.072), sugarMat));
      cube.position.set(cx, cy, cz);
      cube.rotation.y = cx * 4;
      g.add(cube);
    }
    return g;
  }

  if (item.ingredientId === 'sauce') {
    // Moroccan Tacos Squeeze-Bottle Sauce Trio (Algérienne gold, Fromagère cream, Andalouse crimson)
    g.scale.setScalar(1.22);
    const bottleSpecs: Array<[number, number, number]> = [
      [-0.085, -0.02, 0xf59e0b],
      [0.085, -0.02, 0xdc2626],
      [0.0, 0.08, 0xfef3c7],
    ];
    const capMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.35 });
    for (const [bx, bz, hex] of bottleSpecs) {
      const bMat = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.26, metalness: 0.05 });
      const body = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.058, 0.19, 12), bMat));
      body.position.set(bx, 0.1, bz);
      g.add(body);
      const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.085, 10), capMat);
      nozzle.position.set(bx, 0.235, bz);
      g.add(nozzle);
    }
    return g;
  }

  if (item.ingredientId === 'cheese') {
    // Artisan golden-ivory mozzarella & emmental cheese wedge + grated curls
    g.scale.setScalar(1.3);
    const cheeseMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42 });
    const rindMat = new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.56 });
    const wedge = markShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.13, 3), cheeseMat));
    wedge.position.set(-0.02, 0.07, 0);
    wedge.rotation.y = 0.45;
    g.add(wedge);
    const creamBall = markShadow(
      new THREE.Mesh(
        new THREE.SphereGeometry(0.095, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.34 }),
      ),
    );
    creamBall.scale.set(1.1, 0.78, 1.0);
    creamBall.position.set(0.11, 0.072, 0.08);
    g.add(creamBall);
    const hole = new THREE.Mesh(new THREE.SphereGeometry(0.028, 7, 6), rindMat);
    hole.position.set(-0.03, 0.125, 0.04);
    g.add(hole);
    return g;
  }

  // Fresh Moroccan mint bouquet (`mint_tea` or fallback)
  g.scale.setScalar(1.32);
  const mintDark = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.52 });
  const mintBright = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.46 });
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.042, 0.15, 8),
    new THREE.MeshStandardMaterial({ color: 0x1c693c, roughness: 0.6 }),
  );
  stem.rotation.z = Math.PI / 2.2;
  stem.position.set(-0.08, 0.06, 0);
  g.add(stem);

  for (let i = 0; i < 6; i++) {
    const a = i * 1.05;
    const leaf = markShadow(
      new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), i % 2 === 0 ? mintDark : mintBright),
    );
    leaf.scale.set(1.3, 0.55, 0.95);
    leaf.position.set(0.03 + Math.cos(a) * 0.075, 0.08 + (i % 2) * 0.04, Math.sin(a) * 0.075);
    leaf.rotation.y = a;
    g.add(leaf);
  }
  return g;
}

/**
 * Builds one of the 4 adorable handcrafted chibi figurine chefs with:
 * - Oversized rounded head (~40% total height), warm matte skin, glossy dark eyes with white catchlights,
 *   rosy cheek blush ovals, button nose, friendly curved smile, sculpted hair (side bangs / fringe / bun)
 * - Crisp cream-white chef tunic with double-breasted buttons, rich matte colored apron with sculpted back waist bow
 * - Puffy cloud-white Chef Toque (slots 0, 1, 3) or Crimson Moroccan Fez with black silk tassel (slot 2)
 * - Soft Gaussian contact shadow oval + subtle slot color ring
 * - Pooled tiny fluffy white footstep dust puffs + animated chopping knife
 */
export function buildKitchenChefRig(
  slotOrHat: number | 'fez' | 'toque',
  enableShadows: boolean,
  contactShadowMap?: THREE.Texture | null,
  taginePatternMap?: THREE.Texture | null,
  chefGender: KitchenChefGender = 'boy',
): KitchenChefRig {
  const isGirl = chefGender === 'girl';
  const theme: KitchenChefSlotTheme =
    typeof slotOrHat === 'number'
      ? getKitchenChefSlotTheme(slotOrHat)
      : slotOrHat === 'toque'
        ? KITCHEN_CHEF_SLOT_THEMES[1]
        : KITCHEN_CHEF_SLOT_THEMES[2];
  const hatStyle = isGirl ? 'toque' : typeof slotOrHat === 'number' ? theme.hatStyle : slotOrHat;

  const root = new THREE.Group();
  root.userData.chefGender = chefGender;
  // Big expressive 1.65-world-unit tall figurine scale matching the diorama reference
  const figurineScaleGroup = new THREE.Group();
  figurineScaleGroup.scale.setScalar(1.16);
  root.add(figurineScaleGroup);

  const bodyGroup = new THREE.Group();
  figurineScaleGroup.add(bodyGroup);

  const setShadow = (mesh: THREE.Mesh) => {
    mesh.castShadow = enableShadows;
    mesh.receiveShadow = enableShadows;
    return mesh;
  };

  // Soft Gaussian radial contact shadow oval grounding the figurine
  let ownedShadowTex: THREE.CanvasTexture | null = null;
  const shadowTex = contactShadowMap ?? (ownedShadowTex = createFallbackContactShadowTexture());
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.16, 1.16),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.012;
  root.add(contactShadow);

  // Subtle color-coded floor ring so players stay readable in 4P co-op without neon glare
  const floorRing = new THREE.Mesh(
    new THREE.RingGeometry(0.47, 0.54, 28),
    new THREE.MeshBasicMaterial({
      color: theme.ringColor,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  floorRing.rotation.x = -Math.PI / 2;
  floorRing.position.y = 0.018;
  root.add(floorRing);

  // Shared figurine materials (smooth warm vinyl/clay matte aesthetic)
  const skinMat = new THREE.MeshStandardMaterial({ color: theme.skinHex, roughness: 0.58, metalness: 0.02 });
  const tunicMat = new THREE.MeshStandardMaterial({ color: isGirl ? 0xfffaf6 : 0xfdf8ef, roughness: 0.5 });
  const apronMat = new THREE.MeshStandardMaterial({ color: theme.apronHex, roughness: 0.58 });
  const trimMat = new THREE.MeshStandardMaterial({ color: theme.trimHex, roughness: 0.38, metalness: 0.35 });
  const rosePinkMat = new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.42, metalness: 0.08 });
  const softPinkMat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.5 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: isGirl ? 0x4a2a36 : 0x3b2820, roughness: 0.68 });
  const bootMat = new THREE.MeshStandardMaterial({ color: isGirl ? 0x702446 : 0x522e1c, roughness: 0.46 });
  const hairMat = new THREE.MeshStandardMaterial({ color: isGirl ? 0x3d2218 : 0x2c1a12, roughness: 0.62 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x16110e, roughness: 0.08, metalness: 0.2 });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const blushMat = new THREE.MeshBasicMaterial({
    color: isGirl ? 0xf472b6 : 0xe9877e,
    transparent: true,
    opacity: isGirl ? 0.56 : 0.48,
    depthWrite: false,
  });

  // Rounded dark-brown boots (or cute rounded Mary-Jane chef shoes for Cheffe) + short legs
  const bootGeo = isGirl
    ? new THREE.SphereGeometry(0.092, 12, 10)
    : new THREE.CapsuleGeometry(0.09, 0.092, 6, 10);
  const leftFoot = setShadow(new THREE.Mesh(bootGeo, bootMat));
  if (isGirl) {
    leftFoot.scale.set(0.96, 0.72, 1.32);
    leftFoot.position.set(-0.118, 0.072, 0.036);
  } else {
    leftFoot.rotation.x = Math.PI / 2;
    leftFoot.position.set(-0.125, 0.09, 0.03);
  }
  figurineScaleGroup.add(leftFoot);

  const rightFoot = setShadow(new THREE.Mesh(bootGeo, bootMat));
  if (isGirl) {
    rightFoot.scale.set(0.96, 0.72, 1.32);
    rightFoot.position.set(0.118, 0.072, 0.036);
  } else {
    rightFoot.rotation.x = Math.PI / 2;
    rightFoot.position.set(0.125, 0.09, 0.03);
  }
  figurineScaleGroup.add(rightFoot);

  for (const sx of [-0.118, 0.118]) {
    const leg = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.064, 0.14, 10), pantsMat));
    leg.position.set(sx, 0.195, 0);
    bodyGroup.add(leg);
  }

  // Plump chibi torso (crisp cream-white chef tunic / fitted chef blouse for Cheffe)
  const torso = setShadow(
    new THREE.Mesh(
      new THREE.CylinderGeometry(isGirl ? 0.214 : 0.228, isGirl ? 0.268 : 0.278, 0.44, 18),
      tunicMat,
    ),
  );
  torso.position.y = 0.46;
  bodyGroup.add(torso);

  // Double-breasted chef tunic buttons above apron bib
  const buttonMat = new THREE.MeshStandardMaterial({ color: isGirl ? 0xd4a23c : 0x3b2416, roughness: 0.4 });
  for (const bx of [-0.072, 0.072]) {
    for (const by of [0.645, 0.585]) {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), buttonMat);
      btn.position.set(bx, by, 0.224);
      bodyGroup.add(btn);
    }
  }

  const shoulders = setShadow(new THREE.Mesh(new THREE.SphereGeometry(isGirl ? 0.22 : 0.232, 16, 10), tunicMat));
  shoulders.scale.set(1.05, 0.58, 0.95);
  shoulders.position.y = 0.65;
  bodyGroup.add(shoulders);

  // Crisp chef collar (with delicate rose-pink accent piping for Cheffe)
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.024, 8, 18), tunicMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.695;
  bodyGroup.add(collar);
  if (isGirl) {
    const collarPiping = new THREE.Mesh(new THREE.TorusGeometry(0.158, 0.01, 6, 18), rosePinkMat);
    collarPiping.rotation.x = Math.PI / 2;
    collarPiping.position.y = 0.684;
    bodyGroup.add(collarPiping);
  }

  // Colored matte apron: flared A-line ruffled apron skirt for Cheffe vs classic wrap apron for Chef
  if (isGirl) {
    // Full flared A-line apron skirt silhouette
    const flaredSkirt = setShadow(
      new THREE.Mesh(new THREE.CylinderGeometry(0.228, 0.348, 0.34, 22), apronMat),
    );
    flaredSkirt.position.y = 0.36;
    bodyGroup.add(flaredSkirt);

    // Delicate white + rose-pink ruffled scalloped hem around flared A-line skirt
    const ruffleHem = new THREE.Mesh(new THREE.TorusGeometry(0.346, 0.022, 8, 24), softPinkMat);
    ruffleHem.rotation.x = Math.PI / 2;
    ruffleHem.position.y = 0.195;
    bodyGroup.add(ruffleHem);

    for (let r = 0; r < 14; r++) {
      const ang = (r / 14) * Math.PI * 2;
      const scallop = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), tunicMat);
      scallop.scale.set(1.0, 0.62, 1.0);
      scallop.position.set(Math.cos(ang) * 0.342, 0.184, Math.sin(ang) * 0.342);
      bodyGroup.add(scallop);
    }

    // Gold + rose-pink trim band just above the ruffle hem
    const goldBand = new THREE.Mesh(new THREE.TorusGeometry(0.334, 0.012, 6, 24), trimMat);
    goldBand.rotation.x = Math.PI / 2;
    goldBand.position.y = 0.225;
    bodyGroup.add(goldBand);

    // Sweetheart-curved apron bib + shoulder straps
    const apronBib = setShadow(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.19, 0.058), apronMat));
    apronBib.position.set(0, 0.575, 0.212);
    bodyGroup.add(apronBib);

    const bibTrim = new THREE.Mesh(new THREE.BoxGeometry(0.232, 0.022, 0.064), rosePinkMat);
    bibTrim.position.set(0, 0.665, 0.213);
    bodyGroup.add(bibTrim);

    for (const sx of [-0.095, 0.095]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.075, 0.26), apronMat);
      strap.position.set(sx, 0.668, 0.04);
      bodyGroup.add(strap);
    }
  } else {
    const apronSkirt = setShadow(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.244, 0.292, 0.34, 18, 1, false, -Math.PI * 0.66, Math.PI * 1.32),
        apronMat,
      ),
    );
    apronSkirt.position.y = 0.41;
    bodyGroup.add(apronSkirt);

    const apronBib = setShadow(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.19, 0.06), apronMat));
    apronBib.position.set(0, 0.57, 0.218);
    bodyGroup.add(apronBib);

    // Subtle gold/cream hem trim on apron front
    const apronTrim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.293, 0.296, 0.026, 18, 1, false, -Math.PI * 0.63, Math.PI * 1.26),
      trimMat,
    );
    apronTrim.position.y = 0.26;
    bodyGroup.add(apronTrim);
  }

  // Waist sash & cute sculpted back waist bow (rose-pink satin sash & bow for Cheffe!)
  const sashMat = isGirl ? rosePinkMat : apronMat;
  const sash = new THREE.Mesh(
    new THREE.CylinderGeometry(isGirl ? 0.236 : 0.252, isGirl ? 0.242 : 0.254, 0.056, 18),
    sashMat,
  );
  sash.position.y = 0.485;
  bodyGroup.add(sash);

  const bowGroup = new THREE.Group();
  bowGroup.position.set(0, 0.485, isGirl ? -0.252 : -0.258);
  const bowKnot = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), sashMat));
  bowGroup.add(bowKnot);
  for (const side of [-1, 1]) {
    const loop = setShadow(new THREE.Mesh(new THREE.SphereGeometry(isGirl ? 0.078 : 0.066, 10, 8), sashMat));
    loop.scale.set(1.36, 0.78, 0.58);
    loop.position.set(side * (isGirl ? 0.088 : 0.078), 0.018, -0.022);
    loop.rotation.z = side * 0.24;
    bowGroup.add(loop);

    const ribbon = setShadow(new THREE.Mesh(new THREE.BoxGeometry(0.048, isGirl ? 0.135 : 0.115, 0.022), sashMat));
    ribbon.position.set(side * 0.052, -0.078, -0.02);
    ribbon.rotation.z = side * -0.26;
    bowGroup.add(ribbon);
  }
  bodyGroup.add(bowGroup);

  // Oversized rounded chibi head (~40% total height)
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.97;
  bodyGroup.add(headGroup);

  const headSphere = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.305, 22, 18), skinMat));
  headSphere.scale.set(1.04, 0.96, 1.0);
  headGroup.add(headSphere);

  // Cute ears (with tiny gold pearl stud earrings on Cheffe)
  for (const side of [-1, 1]) {
    const ear = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), skinMat));
    ear.scale.set(0.65, 1.0, 0.85);
    ear.position.set(side * 0.304, -0.02, -0.01);
    headGroup.add(ear);

    if (isGirl) {
      const earring = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), trimMat);
      earring.position.set(side * 0.312, -0.068, 0.01);
      headGroup.add(earring);
    }
  }

  // Expressive glossy dark oval eyes + crisp white catchlight dots + curved brows (+ delicate 3D eyelashes for Cheffe!)
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(isGirl ? 0.049 : 0.044, 12, 10), eyeMat);
    eye.scale.set(0.88, isGirl ? 1.24 : 1.18, 0.58);
    eye.position.set(side * 0.115, 0.012, 0.276);
    headGroup.add(eye);

    const sparkle = new THREE.Mesh(new THREE.SphereGeometry(isGirl ? 0.016 : 0.014, 8, 8), catchlightMat);
    sparkle.position.set(side * 0.115 + 0.012, 0.036, 0.304);
    headGroup.add(sparkle);

    if (isGirl) {
      // Secondary lower-inner eye sparkle for adorable expressive gleam
      const subSparkle = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), catchlightMat);
      subSparkle.position.set(side * 0.115 - 0.012, -0.012, 0.301);
      headGroup.add(subSparkle);

      // Delicate curved 3D eyelashes flaring from outer upper corner of each eye
      const upperLash = new THREE.Mesh(new THREE.CapsuleGeometry(0.0065, 0.036, 4, 6), eyeMat);
      upperLash.position.set(side * 0.155, 0.044, 0.28);
      upperLash.rotation.z = side * -0.78;
      upperLash.rotation.y = side * 0.32;
      headGroup.add(upperLash);

      const secondLash = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, 0.026, 4, 6), eyeMat);
      secondLash.position.set(side * 0.16, 0.02, 0.275);
      secondLash.rotation.z = side * -1.08;
      secondLash.rotation.y = side * 0.36;
      headGroup.add(secondLash);
    }

    const brow = new THREE.Mesh(
      new THREE.TorusGeometry(0.048, isGirl ? 0.0075 : 0.009, 6, 12, Math.PI * 0.72),
      hairMat,
    );
    brow.position.set(side * 0.116, isGirl ? 0.082 : 0.07, 0.27);
    brow.rotation.z = Math.PI * 0.14;
    headGroup.add(brow);

    // Warm rosy cheek blush oval
    const blush = new THREE.Mesh(new THREE.CircleGeometry(isGirl ? 0.054 : 0.048, 12), blushMat);
    blush.scale.set(1.24, 0.78, 1);
    blush.position.set(side * 0.172, -0.058, 0.266);
    blush.rotation.y = side * 0.45;
    headGroup.add(blush);
  }

  // Tiny sculpted button nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(isGirl ? 0.025 : 0.029, 10, 8), skinMat);
  nose.scale.set(1.0, 0.85, 0.85);
  nose.position.set(0, -0.035, 0.304);
  headGroup.add(nose);

  // Gentle curved friendly smile (warm berry-rose tint for Cheffe)
  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.052, 0.009, 6, 14, Math.PI * 0.78),
    new THREE.MeshBasicMaterial({ color: isGirl ? 0xb83b5e : 0x6b2f24 }),
  );
  smile.position.set(0, -0.072, 0.286);
  smile.rotation.z = Math.PI + Math.PI * 0.11;
  headGroup.add(smile);

  // Sculpted hair cap + hairstyle
  const hairCap = setShadow(
    new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 22, 16, 0, Math.PI * 2, 0, isGirl ? Math.PI * 0.66 : Math.PI * 0.62),
      hairMat,
    ),
  );
  hairCap.position.set(0, 0.025, -0.024);
  hairCap.rotation.x = -0.22;
  headGroup.add(hairCap);

  let ponytailPivot: THREE.Group | null = null;
  if (isGirl) {
    // Curved side-swept bangs framing the forehead
    const mainBang = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), hairMat));
    mainBang.scale.set(1.42, 0.58, 0.72);
    mainBang.position.set(-0.075, 0.182, 0.228);
    mainBang.rotation.z = 0.24;
    headGroup.add(mainBang);

    const sideSweepBang = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.118, 12, 10), hairMat));
    sideSweepBang.scale.set(1.26, 0.56, 0.68);
    sideSweepBang.position.set(0.142, 0.17, 0.214);
    sideSweepBang.rotation.z = -0.34;
    headGroup.add(sideSweepBang);

    // Flowing rounded shoulder-length side hair locks framing both cheeks
    for (const side of [-1, 1]) {
      const upperLock = setShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.19, 8, 12), hairMat));
      upperLock.position.set(side * 0.275, -0.04, 0.075);
      upperLock.rotation.z = side * -0.14;
      upperLock.rotation.x = 0.1;
      headGroup.add(upperLock);

      const lowerCurl = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.092, 12, 10), hairMat));
      lowerCurl.scale.set(0.92, 1.05, 0.96);
      lowerCurl.position.set(side * 0.258, -0.175, 0.075);
      headGroup.add(lowerCurl);

      const backSideLock = setShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.17, 6, 10), hairMat));
      backSideLock.position.set(side * 0.215, -0.095, -0.14);
      backSideLock.rotation.z = side * -0.16;
      headGroup.add(backSideLock);
    }

    // Bouncy high-set ponytail peeking cleanly underneath the puffy Chef Toque + bright rose-pink satin bow!
    ponytailPivot = new THREE.Group();
    ponytailPivot.position.set(0, 0.135, -0.305);

    const scrunchie = setShadow(new THREE.Mesh(new THREE.TorusGeometry(0.076, 0.024, 8, 16), rosePinkMat));
    scrunchie.rotation.x = 0.25;
    ponytailPivot.add(scrunchie);

    // Cute rose-pink satin hair bow right at the ponytail base
    const hairBowKnot = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), rosePinkMat));
    hairBowKnot.position.set(0, 0.052, -0.025);
    ponytailPivot.add(hairBowKnot);
    for (const side of [-1, 1]) {
      const bowLoop = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.074, 10, 8), rosePinkMat));
      bowLoop.scale.set(1.38, 0.72, 0.56);
      bowLoop.position.set(side * 0.092, 0.07, -0.032);
      bowLoop.rotation.z = side * 0.32;
      ponytailPivot.add(bowLoop);

      const bowTail = setShadow(new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.125, 0.018), rosePinkMat));
      bowTail.position.set(side * 0.052, -0.028, -0.04);
      bowTail.rotation.z = side * -0.28;
      bowTail.rotation.x = 0.24;
      ponytailPivot.add(bowTail);
    }

    // Multi-tiered bouncy sculpted ponytail arc
    const ponyUpper = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.118, 14, 12), hairMat));
    ponyUpper.scale.set(0.95, 1.05, 1.18);
    ponyUpper.position.set(0, -0.03, -0.105);
    ponytailPivot.add(ponyUpper);

    const ponyMid = setShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.094, 0.16, 8, 12), hairMat));
    ponyMid.position.set(0, -0.155, -0.175);
    ponyMid.rotation.x = 0.36;
    ponytailPivot.add(ponyMid);

    const ponyTip = setShadow(new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.155, 12), hairMat));
    ponyTip.position.set(0, -0.285, -0.215);
    ponyTip.rotation.x = Math.PI + 0.25;
    ponytailPivot.add(ponyTip);

    headGroup.add(ponytailPivot);
  } else if (theme.hairStyle === 'side_bangs' || theme.hairStyle === 'parted_fringe') {
    const bangLeft = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.118, 12, 10), hairMat));
    bangLeft.scale.set(1.25, 0.62, 0.7);
    bangLeft.position.set(-0.115, 0.175, 0.228);
    bangLeft.rotation.z = 0.28;
    headGroup.add(bangLeft);

    const bangRight = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.108, 12, 10), hairMat));
    bangRight.scale.set(1.18, 0.58, 0.68);
    bangRight.position.set(0.115, 0.175, 0.228);
    bangRight.rotation.z = -0.25;
    headGroup.add(bangRight);
  } else if (theme.hairStyle === 'back_bun') {
    const bun = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.122, 14, 12), hairMat));
    bun.position.set(0, 0.06, -0.34);
    headGroup.add(bun);

    const hairBand = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.016, 6, 14), trimMat);
    hairBand.position.set(0, 0.06, -0.292);
    headGroup.add(hairBand);

    for (const side of [-1, 1]) {
      const curl = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), hairMat));
      curl.scale.set(0.9, 1.15, 0.72);
      curl.position.set(side * 0.238, 0.06, 0.12);
      headGroup.add(curl);
    }
  } else {
    const crop = setShadow(new THREE.Mesh(new THREE.TorusGeometry(0.252, 0.056, 8, 18), hairMat));
    crop.rotation.x = Math.PI / 2;
    crop.position.set(0, 0.15, -0.01);
    headGroup.add(crop);
  }

  // Headwear: Puffy multi-lobed Cloud-White Chef Toque (always used for Cheffe so ponytail + pink bow peek cleanly underneath) OR Crimson Moroccan Fez
  let fezTasselPivot: THREE.Group | null = null;
  if (hatStyle === 'fez') {
    const fezMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.62 });
    const fezBand = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.23, 0.26, 18), fezMat));
    fezBand.position.set(0, 0.35, -0.015);
    fezBand.rotation.x = -0.08;
    headGroup.add(fezBand);

    const fezTop = new THREE.Mesh(new THREE.CylinderGeometry(0.188, 0.188, 0.02, 18), fezMat);
    fezTop.position.set(0, 0.478, -0.025);
    headGroup.add(fezTop);

    fezTasselPivot = new THREE.Group();
    fezTasselPivot.position.set(0, 0.482, -0.025);
    const tasselMat = new THREE.MeshStandardMaterial({ color: 0x161413, roughness: 0.72 });
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6), tasselMat);
    cord.position.set(0.11, -0.04, 0.02);
    cord.rotation.z = -1.1;
    fezTasselPivot.add(cord);

    const drop = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.135, 8), tasselMat);
    drop.position.set(0.21, -0.145, 0.02);
    fezTasselPivot.add(drop);
    headGroup.add(fezTasselPivot);
  } else {
    const toqueMat = new THREE.MeshStandardMaterial({ color: 0xfbf8f2, roughness: 0.58 });
    const toqueBand = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.234, 0.145, 18), toqueMat));
    toqueBand.position.set(0, 0.285, -0.01);
    headGroup.add(toqueBand);

    if (isGirl) {
      // Subtle rose-pink satin headband trim circling the base of Cheffe's puffy Chef Toque
      const toqueRibbon = new THREE.Mesh(new THREE.TorusGeometry(0.232, 0.014, 6, 20), rosePinkMat);
      toqueRibbon.rotation.x = Math.PI / 2;
      toqueRibbon.position.set(0, 0.23, -0.01);
      headGroup.add(toqueRibbon);
    }

    const puffTop = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.172, 14, 12), toqueMat));
    puffTop.position.set(0, 0.478, -0.01);
    headGroup.add(puffTop);

    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const lobe = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.138, 12, 10), toqueMat));
      lobe.position.set(Math.cos(angle) * 0.128, 0.415, Math.sin(angle) * 0.128 - 0.01);
      headGroup.add(lobe);
    }
  }

  // Arms: puffed short blouse sleeves + warm forearms for Cheffe, or classic cream-white tunic sleeves for Chef
  const buildArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * (isGirl ? 0.268 : 0.278), 0.6, 0.02);

    if (isGirl) {
      const puffSleeve = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), tunicMat));
      puffSleeve.scale.set(1.04, 0.98, 1.0);
      puffSleeve.position.set(0, -0.03, 0);
      pivot.add(puffSleeve);

      const cuffTrim = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.012, 6, 14), softPinkMat);
      cuffTrim.rotation.x = Math.PI / 2;
      cuffTrim.position.y = -0.105;
      pivot.add(cuffTrim);

      const forearm = setShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.12, 6, 10), skinMat));
      forearm.position.y = -0.155;
      pivot.add(forearm);
    } else {
      const sleeve = setShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.18, 6, 10), tunicMat));
      sleeve.position.y = -0.11;
      pivot.add(sleeve);
    }

    const hand = setShadow(new THREE.Mesh(new THREE.SphereGeometry(0.066, 12, 10), skinMat));
    hand.position.set(0, -0.24, 0.03);
    pivot.add(hand);
    return pivot;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  bodyGroup.add(leftArm, rightArm);

  // Miniature steel chef knife held in right hand during chopping
  const chopKnifeGroup = new THREE.Group();
  chopKnifeGroup.position.set(0, -0.24, 0.09);
  const knifeHandle = new THREE.Mesh(
    new THREE.BoxGeometry(0.034, 0.038, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x3b2316, roughness: 0.65 }),
  );
  const knifeBlade = new THREE.Mesh(
    new THREE.BoxGeometry(0.012, 0.072, 0.2),
    new THREE.MeshStandardMaterial({ color: 0xe6edf4, roughness: 0.18, metalness: 0.88 }),
  );
  knifeBlade.position.set(0, -0.012, 0.15);
  chopKnifeGroup.add(knifeHandle, knifeBlade);
  chopKnifeGroup.visible = false;
  rightArm.add(chopKnifeGroup);

  // Raised & gently tilted carry anchor so held items stay 100% visible above 0.82 counters even when facing North
  const carryAnchor = new THREE.Group();
  carryAnchor.position.set(0, 0.78, 0.44);
  bodyGroup.add(carryAnchor);

  // Pooled tiny fluffy white footstep dust puffs (zero per-frame allocations!)
  const dustPool: Array<{ mesh: THREE.Mesh; life: number; maxLife: number; vx: number; vz: number }> = [];
  const dustGeo = new THREE.SphereGeometry(0.068, 7, 6);
  for (let i = 0; i < 5; i++) {
    const dustMat = new THREE.MeshBasicMaterial({
      color: 0xfff8ec,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const m = new THREE.Mesh(dustGeo, dustMat);
    m.visible = false;
    root.add(m);
    dustPool.push({ mesh: m, life: 0, maxLife: 0.34, vx: 0, vz: 0 });
  }
  let dustCursor = 0;
  let dustEmitTimer = 0;

  let currentHeldSig = '';
  let currentHeldMesh: THREE.Group | null = null;
  let walkPhase = 0;

  const setHeldItem = (item: KitchenCarryItem | null) => {
    const sig = item
      ? JSON.stringify([
          item.kind,
          item.ingredientId ?? '',
          item.chopped ? 1 : 0,
          item.cookedDishId ?? '',
          item.cookStatus ?? '',
          item.contents?.join(',') ?? '',
          item.platedDishId ?? '',
          item.dirty ? 1 : 0,
          item.burnt ? 1 : 0,
        ])
      : '';
    if (sig === currentHeldSig) return;
    currentHeldSig = sig;
    if (currentHeldMesh) {
      carryAnchor.remove(currentHeldMesh);
      disposeObjectTree(currentHeldMesh);
      currentHeldMesh = null;
    }
    if (item) {
      currentHeldMesh = createCarryItemMesh(item, enableShadows, taginePatternMap);
      currentHeldMesh.scale.setScalar(0.92);
      currentHeldMesh.rotation.x = -0.22;
      carryAnchor.add(currentHeldMesh);
    }
  };

  const updateAnimation = (
    dt: number,
    speedRatio: number,
    isCarrying: boolean,
    elapsed: number,
    workMode: 'none' | 'chop' | 'wash' | 'extinguish' = 'none',
  ) => {
    const clampedSpeed = Math.min(1, Math.max(0, speedRatio));
    if (clampedSpeed > 0.05) {
      walkPhase += dt * (9.2 + clampedSpeed * 5.2);
    } else {
      walkPhase += dt * 1.4;
    }

    const stride = Math.sin(walkPhase) * clampedSpeed;
    const bounce = Math.abs(Math.sin(walkPhase)) * 0.075 * clampedSpeed;
    const idleBreath = Math.sin(elapsed * 2.5 + theme.slot * 1.3) * 0.015;

    // Joyful chibi waddling side-to-side torso sway
    bodyGroup.position.y = bounce + idleBreath;
    bodyGroup.rotation.z = stride * 0.105;
    bodyGroup.rotation.x = clampedSpeed * 0.06;

    // Alternating boot/shoe steps
    const footBaseY = isGirl ? 0.072 : 0.09;
    leftFoot.position.z = 0.03 + stride * 0.135;
    rightFoot.position.z = 0.03 - stride * 0.135;
    leftFoot.position.y = footBaseY + Math.max(0, stride) * 0.045;
    rightFoot.position.y = footBaseY + Math.max(0, -stride) * 0.045;

    // Dangling Fez tassel sway
    if (fezTasselPivot) {
      fezTasselPivot.rotation.z = -stride * 0.25 + Math.sin(elapsed * 3.8) * 0.07;
    }

    // Bouncy ponytail swing for Cheffe
    if (ponytailPivot) {
      ponytailPivot.rotation.x = 0.06 + bounce * 2.4 + Math.sin(elapsed * 3.2) * 0.04;
      ponytailPivot.rotation.z = -stride * 0.28 + Math.sin(elapsed * 2.6) * 0.05;
    }

    // Arm animations
    chopKnifeGroup.visible = workMode === 'chop';
    if (workMode === 'chop') {
      const chopWave = Math.sin(elapsed * 24);
      leftArm.rotation.set(-0.92, 0.24, 0.14);
      rightArm.rotation.set(-1.12 + chopWave * 0.48, -0.18, -0.1);
      headGroup.rotation.x = 0.12 + Math.abs(chopWave) * 0.04;
    } else if (workMode === 'wash') {
      const scrub = Math.sin(elapsed * 16);
      leftArm.rotation.set(-0.98 + scrub * 0.22, 0.28, 0.16);
      rightArm.rotation.set(-0.98 - scrub * 0.22, -0.28, -0.16);
      headGroup.rotation.x = 0.1;
    } else if (workMode === 'extinguish') {
      leftArm.rotation.set(-1.18, 0.22, 0.08);
      rightArm.rotation.set(-1.18, -0.22, -0.08);
      headGroup.rotation.x = 0.04;
    } else if (isCarrying) {
      leftArm.rotation.set(-1.08 + bounce * 0.5, 0.26, 0.12);
      rightArm.rotation.set(-1.08 + bounce * 0.5, -0.26, -0.12);
      headGroup.rotation.x = 0;
    } else {
      leftArm.rotation.set(-stride * 0.58, 0, 0.12);
      rightArm.rotation.set(stride * 0.58, 0, -0.12);
      headGroup.rotation.x = 0;
    }

    // Emit cute tiny white footstep dust puffs behind running figurine
    if (clampedSpeed > 0.38) {
      dustEmitTimer += dt;
      if (dustEmitTimer >= 0.16) {
        dustEmitTimer = 0;
        const p = dustPool[dustCursor];
        dustCursor = (dustCursor + 1) % dustPool.length;
        p.life = p.maxLife;
        p.mesh.visible = true;
        p.mesh.position.set(dustCursor % 2 === 0 ? -0.12 : 0.12, 0.06, -0.26);
        p.mesh.scale.setScalar(0.65);
        p.vx = dustCursor % 2 === 0 ? -0.2 : 0.2;
        p.vz = -0.65;
      }
    }

    for (let i = 0; i < dustPool.length; i++) {
      const p = dustPool[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      const t = 1 - p.life / p.maxLife;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += 0.35 * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(0.65 + t * 0.95);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.55;
    }
  };

  const dispose = () => {
    if (currentHeldMesh) {
      disposeObjectTree(currentHeldMesh);
      currentHeldMesh = null;
    }
    disposeObjectTree(root);
    ownedShadowTex?.dispose();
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
    dispose,
  };
}
