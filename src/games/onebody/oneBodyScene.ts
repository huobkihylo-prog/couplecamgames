import * as THREE from 'three';
import {
  MAP_DEPTH,
  MAP_WIDTH,
  ONEBODY_MAPS,
  type OneBodyMapDef,
  type OneBodyStationId,
  WALL_HEIGHT,
} from './oneBodyMap';

export interface MuseumSceneRefs {
  museumGroup: THREE.Group;
  diamondVisualGroup: THREE.Group;
  diamondVitrineGroup: THREE.Group;
  diamondVitrineGlassMat: THREE.MeshStandardMaterial;
  diamondOuter: THREE.Mesh;
  diamondInner: THREE.Mesh;
  diamondHaloA: THREE.Mesh;
  diamondHaloB: THREE.Mesh;
  vaultWheel: THREE.Group;
  vaultLockGlowMat: THREE.MeshStandardMaterial;
  vaultDoorLeft: THREE.Group;
  vaultDoorRight: THREE.Group;
  vaultDoorAxis: 'x' | 'z';
  vaultDoorClosedOffset: number;
  vaultDoorSlideDist: number;
  vaultDoorLockBarLeftMat: THREE.MeshStandardMaterial;
  vaultDoorLockBarRightMat: THREE.MeshStandardMaterial;
  vaultDoorLedLeftMat: THREE.MeshStandardMaterial;
  vaultDoorLedRightMat: THREE.MeshStandardMaterial;
  laserLeds: THREE.Mesh[];
  keypadLockLed: THREE.Mesh;
  exitPadMat: THREE.MeshStandardMaterial;
  exitNeonMat: THREE.MeshStandardMaterial;
  exitChevrons: THREE.Mesh[];
  exitCurtains: THREE.Mesh[];
  dustPoints: THREE.Points;
  dustBasePositions: Float32Array;
  stationGroups: Record<OneBodyStationId, THREE.Group>;
  labCoreRingEmerald?: THREE.Mesh;
  labCoreRingMagenta?: THREE.Mesh;
  labCoreEnergyColumn?: THREE.Mesh;
  labCoreServerLeds?: THREE.Mesh[];
  labCryoCores?: THREE.Mesh[];
  labExitBeacons?: THREE.Mesh[];
  penthousePoolWaterMat?: THREE.MeshStandardMaterial;
  penthouseFireCore?: THREE.Mesh;
  penthouseFireHalo?: THREE.Mesh;
  penthouseHelipadBeacons?: THREE.Mesh[];
  riadWaterMat?: THREE.MeshStandardMaterial;
  riadWaterJet?: THREE.Mesh;
  riadWaterRipple?: THREE.Mesh;
  riadLanternFlames?: THREE.Mesh[];
}

export interface AgentRigRefs {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  headGroup: THREE.Group;
  carriedDiamond: THREE.Group;
  locatorRing: THREE.Mesh;
  blindRig: THREE.Group;
  sonarRingA: THREE.Mesh;
  sonarRingB: THREE.Mesh;
  directionArrow: THREE.Group;
  bumpArcGroup: THREE.Group;
  bumpArcMat: THREE.MeshBasicMaterial;
  setBlindHologramMode: (enabled: boolean) => void;
}

export interface FirstPersonHandsRefs {
  root: THREE.Group;
  leftHand: THREE.Group;
  rightHand: THREE.Group;
}

function createObsidianGridTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Rich dark obsidian tile base
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#0a1222');
  grad.addColorStop(0.5, '#0d172a');
  grad.addColorStop(1, '#08101e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle marble-slate sheen patches
  ctx.fillStyle = 'rgba(56, 189, 248, 0.03)';
  for (let i = 0; i < 16; i++) {
    const x = ((i * 97) % size);
    const y = ((i * 151) % size);
    ctx.fillRect(x, y, 76, 76);
  }

  // Secondary micro grid (4x4 per tile)
  ctx.strokeStyle = 'rgba(99, 102, 241, 0.16)';
  ctx.lineWidth = 1.5;
  const step = size / 4;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i * step);
    ctx.lineTo(size, i * step);
    ctx.stroke();
  }

  // Primary luminous cyan architectural border
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.42)';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, size - 3, size - 3);

  // Corner architectural intersection ticks
  ctx.fillStyle = 'rgba(56, 189, 248, 0.65)';
  const tick = 10;
  ctx.fillRect(0, 0, tick, 3);
  ctx.fillRect(0, 0, 3, tick);
  ctx.fillRect(size - tick, 0, tick, 3);
  ctx.fillRect(size - 3, 0, 3, tick);
  ctx.fillRect(0, size - 3, tick, 3);
  ctx.fillRect(0, size - tick, 3, tick);
  ctx.fillRect(size - tick, size - 3, tick, 3);
  ctx.fillRect(size - 3, size - tick, 3, tick);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(MAP_WIDTH / 2, MAP_DEPTH / 2);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/**
 * Procedural Royal Sapphire Marble floor texture with crisp 24K-gold & electric-cyan
 * geometric inlays for Map #2 ("Cyber Bank").
 */
function createSapphireGoldFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Glossy midnight-sapphire marble base (#050B1A)
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#050b1a');
  grad.addColorStop(0.5, '#09152f');
  grad.addColorStop(1, '#040916');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle diagonal marble veining & royal gold flecks
  ctx.strokeStyle = 'rgba(56, 132, 224, 0.085)';
  ctx.lineWidth = 3;
  for (let i = -2; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 110, 0);
    ctx.bezierCurveTo(i * 110 + 45, size * 0.35, i * 110 - 30, size * 0.7, i * 110 + 70, size);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(229, 181, 59, 0.065)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(0, i * 140 + 30);
    ctx.bezierCurveTo(size * 0.35, i * 140 + 60, size * 0.65, i * 140 - 10, size, i * 140 + 40);
    ctx.stroke();
  }

  // Secondary electric-cyan micro geometric grid (2x2 + subtle inner octagon framing)
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.22)';
  ctx.lineWidth = 1.5;
  const mid = size / 2;
  ctx.beginPath();
  ctx.moveTo(mid, 0);
  ctx.lineTo(mid, size);
  ctx.moveTo(0, mid);
  ctx.lineTo(size, mid);
  ctx.stroke();

  // Inner geometric diamond inlay in cyan/gold
  ctx.strokeStyle = 'rgba(229, 181, 59, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(mid, 38);
  ctx.lineTo(size - 38, mid);
  ctx.lineTo(mid, size - 38);
  ctx.lineTo(38, mid);
  ctx.closePath();
  ctx.stroke();

  // Primary 24K-gold architectural tile border
  ctx.strokeStyle = 'rgba(229, 181, 59, 0.62)';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(2, 2, size - 4, size - 4);

  // Inner parallel hairline cyan accent
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.36)';
  ctx.lineWidth = 1.25;
  ctx.strokeRect(11, 11, size - 22, size - 22);

  // Bright 24K-gold corner medallions
  ctx.fillStyle = 'rgba(245, 200, 76, 0.85)';
  const corner = 12;
  ctx.fillRect(0, 0, corner, 4);
  ctx.fillRect(0, 0, 4, corner);
  ctx.fillRect(size - corner, 0, corner, 4);
  ctx.fillRect(size - 4, 0, 4, corner);
  ctx.fillRect(0, size - 4, corner, 4);
  ctx.fillRect(0, size - corner, 4, corner);
  ctx.fillRect(size - corner, size - 4, corner, 4);
  ctx.fillRect(size - 4, size - corner, 4, corner);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(MAP_WIDTH / 2, MAP_DEPTH / 2);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/**
 * Composite 3D sculpted gold-fluted architectural corner pillar for Map #2 ("Cyber Bank").
 */
function buildGoldFlutedPillar(x: number, z: number, height: number): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const navyStoneMat = new THREE.MeshStandardMaterial({
    color: 0x0b1630,
    roughness: 0.36,
    metalness: 0.45,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe5b53b,
    emissive: 0xb47b12,
    emissiveIntensity: 0.32,
    metalness: 0.88,
    roughness: 0.18,
  });
  const goldGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xe5b53b,
    emissiveIntensity: 1.5,
    roughness: 0.15,
  });

  // Stepped architectural plinth base
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.24, 0.76), navyStoneMat);
  plinth.position.y = 0.12;
  group.add(plinth);

  const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.14, 12), goldMat);
  baseRing.position.y = 0.3;
  group.add(baseRing);

  // Main fluted shaft
  const shaftH = Math.max(1.2, height - 0.68);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.27, shaftH, 12), navyStoneMat);
  shaft.position.y = 0.36 + shaftH * 0.5;
  group.add(shaft);

  // 4 sculpted vertical 24K-gold fluting ribs
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.055, shaftH - 0.12, 0.055), goldMat);
    rib.position.set(Math.cos(angle) * 0.25, 0.36 + shaftH * 0.5, Math.sin(angle) * 0.25);
    rib.rotation.y = -angle;
    group.add(rib);
  }

  // Capital + luminous crown band
  const capRing = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.29, 0.16, 12), goldMat);
  capRing.position.y = height - 0.22;
  group.add(capRing);

  const crownSlab = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.76), navyStoneMat);
  crownSlab.position.y = height - 0.07;
  group.add(crownSlab);

  const glowHalo = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.8), goldGlowMat);
  glowHalo.position.y = height + 0.025;
  group.add(glowHalo);

  return group;
}

/**
 * Composite 3D low-poly glowing 24K-gold bullion display stack tucked in Cyber Bank alcoves.
 */
function buildGoldBullionStack(x: number, z: number, enableShadows: boolean): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const pedestalMat = new THREE.MeshStandardMaterial({
    color: 0x0a152e,
    roughness: 0.34,
    metalness: 0.52,
  });
  const trimGoldMat = new THREE.MeshStandardMaterial({
    color: 0xe5b53b,
    emissive: 0x92600a,
    emissiveIntensity: 0.35,
    metalness: 0.86,
    roughness: 0.2,
  });
  const bullionMat = new THREE.MeshStandardMaterial({
    color: 0xffd24c,
    emissive: 0xd99416,
    emissiveIntensity: 0.45,
    metalness: 0.94,
    roughness: 0.14,
  });
  const cyanStripMat = new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.6,
    roughness: 0.15,
  });

  // Two-tier armored bullion plinth
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.14, 0.84), pedestalMat);
  base.position.y = 0.07;
  group.add(base);

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.46, 0.7), pedestalMat);
  body.position.y = 0.37;
  body.castShadow = enableShadows;
  body.receiveShadow = enableShadows;
  group.add(body);

  const cyanBand = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.04, 0.74), cyanStripMat);
  cyanBand.position.y = 0.22;
  group.add(cyanBand);

  const goldDeck = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.06, 0.76), trimGoldMat);
  goldDeck.position.y = 0.62;
  group.add(goldDeck);

  // Pyramid of gleaming 24K-gold bullion bars (3 base + 2 mid + 1 top)
  const ingotGeo = new THREE.CylinderGeometry(0.08, 0.115, 0.46, 4);
  ingotGeo.rotateZ(Math.PI / 2);
  ingotGeo.rotateY(Math.PI / 4);
  const rows: Array<{ y: number; xs: number[] }> = [
    { y: 0.73, xs: [-0.26, 0, 0.26] },
    { y: 0.88, xs: [-0.13, 0.13] },
    { y: 1.03, xs: [0] },
  ];
  for (const row of rows) {
    for (const ix of row.xs) {
      const ingot = new THREE.Mesh(ingotGeo, bullionMat);
      ingot.position.set(ix, row.y, 0);
      ingot.scale.set(0.65, 1, 1.05);
      ingot.castShadow = enableShadows;
      group.add(ingot);
    }
  }

  return group;
}

/**
 * Procedural Dark Slate-Obsidian Lab Floor texture with sharp neon-emerald (#10B981)
 * & deep-teal precision grid inlays for Map #3 ("Secret Lab").
 */
function createBioLabFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Glossy dark slate-obsidian lab tiles (#060E12)
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#050c10');
  grad.addColorStop(0.5, '#08151b');
  grad.addColorStop(1, '#040a0d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle brushed laboratory ceramic-tile sheen
  ctx.fillStyle = 'rgba(16, 185, 129, 0.035)';
  ctx.fillRect(16, 16, size * 0.5 - 24, size * 0.5 - 24);
  ctx.fillRect(size * 0.5 + 8, size * 0.5 + 8, size * 0.5 - 24, size * 0.5 - 24);

  // Deep-teal sub-grid (4x4 per tile)
  ctx.strokeStyle = 'rgba(13, 148, 136, 0.24)';
  ctx.lineWidth = 1.5;
  const step = size / 4;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, size);
    ctx.moveTo(0, i * step);
    ctx.lineTo(size, i * step);
    ctx.stroke();
  }

  // Subtle precision circuit-node crosshairs at tile center
  const mid = size / 2;
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.34)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(mid - 22, mid);
  ctx.lineTo(mid + 22, mid);
  ctx.moveTo(mid, mid - 22);
  ctx.lineTo(mid, mid + 22);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(236, 72, 153, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(mid - 14, mid - 14, 28, 28);

  // Sharp neon-emerald primary tile border
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.58)';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, size - 3, size - 3);

  // Bright emerald architectural corner rivets
  ctx.fillStyle = 'rgba(52, 211, 153, 0.85)';
  const tick = 11;
  ctx.fillRect(0, 0, tick, 3.5);
  ctx.fillRect(0, 0, 3.5, tick);
  ctx.fillRect(size - tick, 0, tick, 3.5);
  ctx.fillRect(size - 3.5, 0, 3.5, tick);
  ctx.fillRect(0, size - 3.5, tick, 3.5);
  ctx.fillRect(0, size - tick, 3.5, tick);
  ctx.fillRect(size - tick, size - 3.5, tick, 3.5);
  ctx.fillRect(size - 3.5, size - tick, 3.5, tick);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(MAP_WIDTH / 2, MAP_DEPTH / 2);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/**
 * Signature 3D Centerpiece for Map #3 ("Secret Lab"):
 * Glass-enclosed Central Holographic Bio-Server Core matching exact 6.8 x 4.4 AABB footprint.
 */
function buildLabBioServerCore(
  cx: number,
  cz: number,
  w: number,
  d: number,
  h: number,
  enableShadows: boolean
): {
  group: THREE.Group;
  ringEmerald: THREE.Mesh;
  ringMagenta: THREE.Mesh;
  energyColumn: THREE.Mesh;
  serverLeds: THREE.Mesh[];
} {
  const group = new THREE.Group();
  group.position.set(cx, 0, cz);

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x0f1a24,
    metalness: 0.78,
    roughness: 0.28,
  });
  const darkDeckMat = new THREE.MeshStandardMaterial({
    color: 0x071117,
    metalness: 0.5,
    roughness: 0.35,
  });
  const emeraldNeonMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 1.9,
    roughness: 0.14,
  });
  const magentaNeonMat = new THREE.MeshStandardMaterial({
    color: 0xf472b6,
    emissive: 0xec4899,
    emissiveIntensity: 1.85,
    roughness: 0.14,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x064e3b,
    emissiveIntensity: 0.25,
    transparent: true,
    opacity: 0.28,
    metalness: 0.2,
    roughness: 0.1,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const hw = w * 0.5;
  const hd = d * 0.5;

  // Armored recessed floor plinth & lower base curb
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w, 0.28, d), darkDeckMat);
  plinth.position.y = 0.14;
  plinth.receiveShadow = enableShadows;
  group.add(plinth);

  // Heavy bottom & top glowing emerald perimeter frame rails
  const frameDefs: Array<[number, number, number, number, number]> = [
    [0, -hd + 0.08, w, 0.14, 0.16],
    [0, hd - 0.08, w, 0.14, 0.16],
    [-hw + 0.08, 0, 0.16, 0.14, d],
    [hw - 0.08, 0, 0.16, 0.14, d],
  ];
  for (const [fx, fz, fw, fh, fd] of frameDefs) {
    const botRail = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, fd), steelMat);
    botRail.position.set(fx, 0.32, fz);
    group.add(botRail);

    const botGlow = new THREE.Mesh(
      new THREE.BoxGeometry(fw + 0.04, 0.045, fd + 0.04),
      emeraldNeonMat
    );
    botGlow.position.set(fx, 0.4, fz);
    group.add(botGlow);

    const topRail = new THREE.Mesh(new THREE.BoxGeometry(fw, 0.2, fd), steelMat);
    topRail.position.set(fx, h - 0.1, fz);
    group.add(topRail);

    const topGlow = new THREE.Mesh(
      new THREE.BoxGeometry(fw + 0.04, 0.06, fd + 0.04),
      emeraldNeonMat
    );
    topGlow.position.set(fx, h + 0.02, fz);
    group.add(topGlow);
  }

  // 4 Armored dark-steel corner pillars + magenta energy conduit stripes
  const pillarGeo = new THREE.BoxGeometry(0.42, h, 0.42);
  const cornerSigns: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];
  for (const [sx, sz] of cornerSigns) {
    const pillar = new THREE.Mesh(pillarGeo, steelMat);
    pillar.position.set(sx * (hw - 0.21), h * 0.5, sz * (hd - 0.21));
    pillar.castShadow = enableShadows;
    group.add(pillar);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.46), magentaNeonMat);
    stripe.position.set(sx * (hw - 0.21), h * 0.52, sz * (hd - 0.21));
    group.add(stripe);
  }

  // Translucent tinted emerald-cyan glass containment walls on all 4 faces
  const glassH = h - 0.62;
  const glassY = 0.42 + glassH * 0.5;
  const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.5, glassH), glassMat);
  frontGlass.position.set(0, glassY, hd - 0.08);
  frontGlass.renderOrder = 4;
  group.add(frontGlass);

  const backGlass = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.5, glassH), glassMat);
  backGlass.position.set(0, glassY, -hd + 0.08);
  backGlass.renderOrder = 4;
  group.add(backGlass);

  const leftGlass = new THREE.Mesh(new THREE.PlaneGeometry(d - 0.5, glassH), glassMat);
  leftGlass.rotation.y = Math.PI / 2;
  leftGlass.position.set(-hw + 0.08, glassY, 0);
  leftGlass.renderOrder = 4;
  group.add(leftGlass);

  const rightGlass = new THREE.Mesh(new THREE.PlaneGeometry(d - 0.5, glassH), glassMat);
  rightGlass.rotation.y = Math.PI / 2;
  rightGlass.position.set(hw - 0.08, glassY, 0);
  rightGlass.renderOrder = 4;
  group.add(rightGlass);

  // Central Holographic Energy Column (pedestal + radiant core + emitter cap)
  const coreBase = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.96, 0.34, 12), steelMat);
  coreBase.position.y = 0.45;
  group.add(coreBase);

  const coreBaseRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.86, 0.04, 8, 24),
    emeraldNeonMat
  );
  coreBaseRing.rotation.x = Math.PI / 2;
  coreBaseRing.position.y = 0.62;
  group.add(coreBaseRing);

  const energyColumn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.34, h - 1.05, 12),
    new THREE.MeshStandardMaterial({
      color: 0x6ee7b7,
      emissive: 0x10b981,
      emissiveIntensity: 2.3,
      roughness: 0.12,
      metalness: 0.1,
    })
  );
  energyColumn.position.y = 0.62 + (h - 1.05) * 0.5;
  group.add(energyColumn);

  const energySleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.52, 0.52, h - 1.15, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  energySleeve.position.y = energyColumn.position.y;
  energySleeve.renderOrder = 3;
  group.add(energySleeve);

  // Hollow armored top emitter ring (keeps glowing vertical plasma core & spinning rings 100% visible from overhead CCTV)
  const coreTopCollar = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.1, 10, 24), steelMat);
  coreTopCollar.rotation.x = Math.PI / 2;
  coreTopCollar.position.y = h - 0.24;
  group.add(coreTopCollar);

  const coreTopGlowRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.62, 0.042, 8, 24),
    emeraldNeonMat
  );
  coreTopGlowRing.rotation.x = Math.PI / 2;
  coreTopGlowRing.position.y = h - 0.2;
  group.add(coreTopGlowRing);

  // 2 Counter-Rotating Neon Torus Rings orbiting the energy column
  const ringEmerald = new THREE.Mesh(
    new THREE.TorusGeometry(1.12, 0.045, 10, 32),
    emeraldNeonMat
  );
  ringEmerald.position.y = h * 0.52;
  ringEmerald.rotation.x = Math.PI * 0.36;
  group.add(ringEmerald);

  const ringMagenta = new THREE.Mesh(
    new THREE.TorusGeometry(1.36, 0.04, 10, 32),
    magentaNeonMat
  );
  ringMagenta.position.y = h * 0.52;
  ringMagenta.rotation.x = -Math.PI * 0.32;
  ringMagenta.rotation.y = Math.PI * 0.25;
  group.add(ringMagenta);

  // 4 Flanking Dark-Metal Server Rack Towers with blinking cyan/emerald LED strips
  const serverLeds: THREE.Mesh[] = [];
  const rackPositions: Array<[number, number]> = [
    [-2.15, -0.82],
    [-2.15, 0.82],
    [2.15, -0.82],
    [2.15, 0.82],
  ];
  const rackGeo = new THREE.BoxGeometry(0.76, h - 0.9, 0.96);
  const ledGeo = new THREE.BoxGeometry(0.8, 0.065, 0.64);
  for (let r = 0; r < rackPositions.length; r++) {
    const [rx, rz] = rackPositions[r];
    const rack = new THREE.Mesh(rackGeo, steelMat);
    rack.position.set(rx, 0.3 + (h - 0.9) * 0.5, rz);
    group.add(rack);

    for (let k = 0; k < 3; k++) {
      const ledColor = (r + k) % 2 === 0 ? 0x10b981 : 0x22d3ee;
      const ledMat = new THREE.MeshStandardMaterial({
        color: ledColor,
        emissive: ledColor,
        emissiveIntensity: 1.8,
        roughness: 0.15,
      });
      const ledStrip = new THREE.Mesh(ledGeo, ledMat);
      ledStrip.position.set(rx, 0.92 + k * 0.58, rz);
      group.add(ledStrip);
      serverLeds.push(ledStrip);
    }
  }

  return { group, ringEmerald, ringMagenta, energyColumn, serverLeds };
}

/**
 * Low-poly Glowing Bio-Containment Cryo Pod (10 radial segments, brushed steel caps,
 * emerald fluid core & floating crystalline specimen) tucked in non-blocking Lab corners.
 */
function buildLabCryoPod(
  x: number,
  z: number,
  enableShadows: boolean
): { group: THREE.Group; crystalCore: THREE.Mesh } {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x15222e,
    metalness: 0.82,
    roughness: 0.25,
  });
  const emeraldGlowMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 1.75,
    roughness: 0.15,
  });
  const fluidMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.95,
    transparent: true,
    opacity: 0.44,
    roughness: 0.15,
    depthWrite: false,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xa7f3d0,
    transparent: true,
    opacity: 0.24,
    roughness: 0.08,
    metalness: 0.15,
    depthWrite: false,
  });

  // Base & top brushed-steel caps
  const baseCap = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.26, 10), steelMat);
  baseCap.position.y = 0.13;
  baseCap.castShadow = enableShadows;
  group.add(baseCap);

  const baseGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.05, 10), emeraldGlowMat);
  baseGlow.position.y = 0.28;
  group.add(baseGlow);

  // Luminous emerald inner fluid cylinder
  const fluid = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.56, 10), fluidMat);
  fluid.position.y = 1.08;
  fluid.renderOrder = 3;
  group.add(fluid);

  // Tiny floating crystalline core specimen
  const crystalCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.16, 0),
    new THREE.MeshStandardMaterial({
      color: 0xf9a8d4,
      emissive: 0xec4899,
      emissiveIntensity: 1.65,
      roughness: 0.15,
      metalness: 0.3,
    })
  );
  crystalCore.position.y = 1.1;
  group.add(crystalCore);

  // Outer containment glass tube
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.66, 10), glassMat);
  glass.position.y = 1.1;
  glass.renderOrder = 4;
  group.add(glass);

  const topGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.05, 10), emeraldGlowMat);
  topGlow.position.y = 1.94;
  group.add(topGlow);

  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.45, 0.24, 10), steelMat);
  topCap.position.y = 2.08;
  group.add(topCap);

  return { group, crystalCore };
}

/**
 * Crisp glowing corner floor brackets framing high-security Lab thresholds.
 */
function buildLabFloorBrackets(
  cx: number,
  cz: number,
  spanX: number,
  spanZ: number,
  colorHex: number
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(cx, 0.018, cz);
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });
  const hx = spanX * 0.5;
  const hz = spanZ * 0.5;
  const arm = 0.45;
  const thick = 0.07;

  const corners: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];
  for (const [sx, sz] of corners) {
    const hBar = new THREE.Mesh(new THREE.PlaneGeometry(arm, thick), mat);
    hBar.rotation.x = -Math.PI / 2;
    hBar.position.set(sx * (hx - arm * 0.5), 0, sz * hz);
    group.add(hBar);

    const vBar = new THREE.Mesh(new THREE.PlaneGeometry(thick, arm), mat);
    vBar.rotation.x = -Math.PI / 2;
    vBar.position.set(sx * hx, 0, sz * (hz - arm * 0.5));
    group.add(vBar);
  }
  return group;
}

/**
 * Procedural Dark Obsidian-Plum Marble Floor texture with champagne-gold (#F59E0B)
 * & deep-rose (#F43F5E) art-deco geometric inlays for Map #4 ("Cyber Penthouse").
 */
function createPenthouseFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Glossy obsidian-plum luxury marble base (#0D0712)
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#0b0510');
  grad.addColorStop(0.5, '#150a1e');
  grad.addColorStop(1, '#09040d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle diagonal luxury rose-gold marble veining
  ctx.strokeStyle = 'rgba(244, 63, 94, 0.08)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.24);
  ctx.bezierCurveTo(size * 0.35, size * 0.32, size * 0.65, size * 0.12, size, size * 0.22);
  ctx.moveTo(0, size * 0.78);
  ctx.bezierCurveTo(size * 0.32, size * 0.64, size * 0.7, size * 0.88, size, size * 0.74);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(245, 158, 11, 0.09)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(size * 0.15, 0);
  ctx.bezierCurveTo(size * 0.3, size * 0.4, size * 0.62, size * 0.6, size * 0.88, size);
  ctx.stroke();

  // Art-deco sub-grid (2x2 champagne-gold + rose inner lines)
  const mid = size / 2;
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(mid, 0);
  ctx.lineTo(mid, size);
  ctx.moveTo(0, mid);
  ctx.lineTo(size, mid);
  ctx.stroke();

  // Art-deco diamond filigree centerpiece
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.34)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(mid, mid - 46);
  ctx.lineTo(mid + 46, mid);
  ctx.lineTo(mid, mid + 46);
  ctx.lineTo(mid - 46, mid);
  ctx.closePath();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(244, 63, 94, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(mid, mid - 24);
  ctx.lineTo(mid + 24, mid);
  ctx.lineTo(mid, mid + 24);
  ctx.lineTo(mid - 24, mid);
  ctx.closePath();
  ctx.stroke();

  // Crisp champagne-gold outer tile seam
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.56)';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, size - 3, size - 3);

  // Inner rose-crimson pinstripe border
  ctx.strokeStyle = 'rgba(244, 63, 94, 0.24)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(12, 12, size - 24, size - 24);

  // Corner champagne-gold Art-Deco brackets
  ctx.fillStyle = 'rgba(251, 191, 36, 0.85)';
  const tick = 12;
  ctx.fillRect(0, 0, tick, 3.5);
  ctx.fillRect(0, 0, 3.5, tick);
  ctx.fillRect(size - tick, 0, tick, 3.5);
  ctx.fillRect(size - 3.5, 0, 3.5, tick);
  ctx.fillRect(0, size - 3.5, tick, 3.5);
  ctx.fillRect(0, size - tick, 3.5, tick);
  ctx.fillRect(size - tick, size - 3.5, tick, 3.5);
  ctx.fillRect(size - 3.5, size - tick, 3.5, tick);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(MAP_WIDTH / 2, MAP_DEPTH / 2);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/**
 * Procedural Luminous Rose-Gold Abstract Geometric Artwork Texture
 * mounted flush on the South face of the Penthouse Central Gallery Art Wall.
 */
function createPenthouseArtworkTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 256, 128);
  bg.addColorStop(0, '#14081d');
  bg.addColorStop(0.5, '#2b0d24');
  bg.addColorStop(1, '#12071a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 128);

  // Radiant rose-gold cyber sun & geometric rings
  const sun = ctx.createRadialGradient(128, 64, 6, 128, 64, 52);
  sun.addColorStop(0, '#fef08a');
  sun.addColorStop(0.35, '#f59e0b');
  sun.addColorStop(0.7, '#f43f5e');
  sun.addColorStop(1, 'rgba(244, 63, 94, 0)');
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(128, 64, 52, 0, Math.PI * 2);
  ctx.fill();

  // Art-deco golden geometric rays & horizon bars
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 64);
  ctx.lineTo(236, 64);
  ctx.moveTo(128, 12);
  ctx.lineTo(128, 116);
  ctx.stroke();

  ctx.strokeStyle = '#fda4af';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 16, 220, 96);

  ctx.beginPath();
  ctx.moveTo(128, 22);
  ctx.lineTo(174, 64);
  ctx.lineTo(128, 106);
  ctx.lineTo(82, 64);
  ctx.closePath();
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural Luminous Turquoise Infinity Pool Water Texture with subtle underwater
 * mosaic tile grid and sunlit caustic ripple rings (prevents grey env-map washout under ACES).
 */
function createPenthouseWaterTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size * 0.5, size * 0.5, 18, size * 0.5, size * 0.5, size * 0.72);
  grad.addColorStop(0, '#0891b2');
  grad.addColorStop(0.55, '#0e7490');
  grad.addColorStop(1, '#064e63');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle submerged turquoise mosaic grid
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.22)';
  ctx.lineWidth = 1.2;
  const step = 32;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Soft glowing aqua caustic ripple rings radiating from the central fire-pit
  ctx.strokeStyle = 'rgba(165, 243, 252, 0.42)';
  ctx.lineWidth = 2.5;
  for (const r of [56, 86, 114]) {
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.5, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Bright turquoise underwater cove LED edge strip
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, size - 8, size - 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Signature 3D Centerpiece for Map #4 ("Cyber Penthouse"):
 * Sunken Luxury Infinity Pool & Floating Glass Fire-Pit matching exact 4.8 x 3.2 AABB footprint.
 */
function buildPenthouseInfinityPool(
  cx: number,
  cz: number,
  w: number,
  d: number,
  enableShadows: boolean
): {
  group: THREE.Group;
  waterMat: THREE.MeshStandardMaterial;
  fireCore: THREE.Mesh;
  fireHalo: THREE.Mesh;
} {
  const group = new THREE.Group();
  group.position.set(cx, 0, cz);

  const marbleMat = new THREE.MeshStandardMaterial({
    color: 0x100818,
    metalness: 0.56,
    roughness: 0.22,
  });
  const basinFloorMat = new THREE.MeshStandardMaterial({
    color: 0x042838,
    metalness: 0.25,
    roughness: 0.36,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.95,
    metalness: 0.85,
    roughness: 0.18,
  });
  const roseStripMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 1.35,
    roughness: 0.18,
  });

  const rimH = 0.86;
  const rimT = 0.36;
  const hw = w * 0.5;
  const hd = d * 0.5;

  // Recessed dark-teal mosaic pool floor
  const basinFloor = new THREE.Mesh(
    new THREE.BoxGeometry(w - rimT * 1.4, 0.24, d - rimT * 1.4),
    basinFloorMat
  );
  basinFloor.position.y = 0.12;
  basinFloor.receiveShadow = enableShadows;
  group.add(basinFloor);

  // 4 Outer Black-Marble Coping Rim Walls (exact 4.8 x 3.2 AABB footprint)
  const rimDefs: Array<[number, number, number, number]> = [
    [0, -hd + rimT * 0.5, w, rimT],
    [0, hd - rimT * 0.5, w, rimT],
    [-hw + rimT * 0.5, 0, rimT, d - rimT * 2],
    [hw - rimT * 0.5, 0, rimT, d - rimT * 2],
  ];
  for (const [rx, rz, rw, rd] of rimDefs) {
    const rim = new THREE.Mesh(new THREE.BoxGeometry(rw, rimH, rd), marbleMat);
    rim.position.set(rx, rimH * 0.5, rz);
    rim.castShadow = enableShadows;
    rim.receiveShadow = enableShadows;
    group.add(rim);
  }

  // Champagne-gold glowing upper perimeter coping neon frame + outer base rose glow
  const topGoldBars: Array<[number, number, number, number]> = [
    [0, -hd + 0.08, w + 0.04, 0.09],
    [0, hd - 0.08, w + 0.04, 0.09],
    [-hw + 0.08, 0, 0.09, d + 0.04],
    [hw - 0.08, 0, 0.09, d + 0.04],
  ];
  for (const [bx, bz, bw, bd] of topGoldBars) {
    const goldRail = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.06, bd), goldTrimMat);
    goldRail.position.set(bx, rimH + 0.025, bz);
    group.add(goldRail);

    const baseGlow = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.04, 0.045, bd + 0.04), roseStripMat);
    baseGlow.position.set(bx, 0.12, bz);
    group.add(baseGlow);
  }

  // Recessed Luminous Turquoise-Cyan Pool Water Plane with procedural caustics & cove glow
  const waterTex = createPenthouseWaterTexture();
  const waterMat = new THREE.MeshStandardMaterial({
    map: waterTex,
    emissiveMap: waterTex,
    color: 0x06b6d4,
    emissive: 0x22d3ee,
    emissiveIntensity: 0.9,
    transparent: true,
    opacity: 0.92,
    roughness: 0.36,
    metalness: 0.06,
    depthWrite: false,
  });
  const waterPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(w - rimT * 1.9, d - rimT * 1.9),
    waterMat
  );
  waterPlane.rotation.x = -Math.PI / 2;
  waterPlane.position.y = 0.68;
  waterPlane.renderOrder = 3;
  group.add(waterPlane);

  // Floating Architectural Glass & 24K-Gold Fire-Pit Pedestal centered in the Infinity Pool
  const firePitBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.74, 0.68, 8),
    marbleMat
  );
  firePitBase.position.y = 0.54;
  firePitBase.castShadow = enableShadows;
  group.add(firePitBase);

  const firePitGoldCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.64, 0.055, 8, 24),
    goldTrimMat
  );
  firePitGoldCollar.rotation.x = Math.PI / 2;
  firePitGoldCollar.position.y = 0.9;
  group.add(firePitGoldCollar);

  // 4 Low-Poly Glass Wind-Shield Panes around the fire core
  const shieldMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: 0xf43f5e,
    emissiveIntensity: 0.14,
    transparent: true,
    opacity: 0.18,
    roughness: 0.14,
    metalness: 0.12,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.42), shieldMat);
    pane.position.set(Math.sin(angle) * 0.48, 1.12, Math.cos(angle) * 0.48);
    pane.rotation.y = angle;
    pane.renderOrder = 4;
    group.add(pane);
  }

  // Pulsing Saturated Crimson-Amber Crystalline Flame Core + Rotating Champagne-Gold Halo Ring
  const fireCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.34, 0),
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xff2a4b,
      emissiveIntensity: 1.35,
      roughness: 0.28,
      metalness: 0.08,
      flatShading: true,
    })
  );
  fireCore.scale.set(0.96, 1.5, 0.96);
  fireCore.position.y = 1.24;
  group.add(fireCore);

  const fireHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.76, 0.038, 8, 28),
    goldTrimMat
  );
  fireHalo.position.y = 1.32;
  fireHalo.rotation.x = Math.PI * 0.36;
  group.add(fireHalo);

  return { group, waterMat, fireCore, fireHalo };
}

/**
 * Non-Blocking SW VIP Velvet Lounge Corner (L-shaped crimson sofa + glowing gold cocktail table)
 * tucked cleanly behind the laser_box area inside the SW Bar Lounge.
 */
function buildPenthouseVipLounge(enableShadows: boolean): THREE.Group {
  const group = new THREE.Group();
  group.position.set(-10.1, 0, 7.65);

  const velvetMat = new THREE.MeshStandardMaterial({
    color: 0x6b102c,
    roughness: 0.78,
    metalness: 0.06,
  });
  const cushionMat = new THREE.MeshStandardMaterial({
    color: 0x881337,
    roughness: 0.72,
    metalness: 0.08,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xb45309,
    emissiveIntensity: 0.45,
    metalness: 0.88,
    roughness: 0.2,
  });

  // South-back sofa section (flush near South perimeter wall)
  const southBase = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.34, 0.72), velvetMat);
  southBase.position.set(0.15, 0.24, 0.28);
  southBase.castShadow = enableShadows;
  group.add(southBase);

  const southBack = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.48, 0.18), cushionMat);
  southBack.position.set(0.15, 0.56, 0.56);
  group.add(southBack);

  // West-wing return cushion forming sleek L-shape
  const westBase = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.34, 1.15), velvetMat);
  westBase.position.set(-0.78, 0.24, -0.32);
  westBase.castShadow = enableShadows;
  group.add(westBase);

  const westBack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.48, 1.15), cushionMat);
  westBack.position.set(-1.05, 0.56, -0.32);
  group.add(westBack);

  // Gold sofa plinth trim
  const trimBar = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.05, 0.74), goldMat);
  trimBar.position.set(0.15, 0.07, 0.28);
  group.add(trimBar);

  // Sleek circular glowing neon-gold cocktail table + miniature glass accent
  const tableStem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.16, 0.42, 10), goldMat);
  tableStem.position.set(0.45, 0.21, -0.45);
  group.add(tableStem);

  const tableTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 0.05, 16),
    new THREE.MeshStandardMaterial({
      color: 0x160a22,
      metalness: 0.55,
      roughness: 0.15,
    })
  );
  tableTop.position.set(0.45, 0.44, -0.45);
  group.add(tableTop);

  const tableRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.025, 8, 24), goldMat);
  tableRing.rotation.x = Math.PI / 2;
  tableRing.position.set(0.45, 0.46, -0.45);
  group.add(tableRing);

  return group;
}

/**
 * Luminous Rose-Gold Holographic Abstract Painting Frame mounted flush on
 * the South face of the Central Gallery Art Wall (+0.8, -4.65).
 */
function buildPenthouseHoloArtwork(): THREE.Group {
  const group = new THREE.Group();
  group.position.set(0.8, 1.72, -4.66);

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.65,
    metalness: 0.88,
    roughness: 0.18,
  });

  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.08, 1.12, 0.08), frameMat);
  group.add(frame);

  const artTex = createPenthouseArtworkTexture();
  const canvasMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 0.94),
    new THREE.MeshStandardMaterial({
      map: artTex,
      emissiveMap: artTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.9,
      roughness: 0.18,
    })
  );
  canvasMesh.position.z = 0.048;
  group.add(canvasMesh);

  // Sleek overhead gallery picture light bar
  const lightBar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.05, 0.14), frameMat);
  lightBar.position.set(0, 0.66, 0.08);
  group.add(lightBar);

  return group;
}

/**
 * Procedural 256x256 Moroccan Zellige geometric octagram star-tile mosaic texture
 * (warm ivory travertine #EFE5D4, emerald-teal #0F766E, terracotta #C2410C, deep cobalt #1E40AF, antique gold #C99A3B).
 * 100% non-neon / non-cyber traditional Marrakech courtyard ceramic floor.
 */
function createRiadZelligeFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const mid = size / 2;

  // Warm ivory travertine plaster-stone base
  ctx.fillStyle = '#EFE5D4';
  ctx.fillRect(0, 0, size, size);

  // Subtle hand-cut stone warmth variation
  ctx.fillStyle = 'rgba(201, 154, 59, 0.08)';
  ctx.fillRect(0, 0, mid, mid);
  ctx.fillRect(mid, mid, mid, mid);

  // Subtle mortar grout framing
  ctx.strokeStyle = '#C9B79C';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, size - 2, size - 2);

  // Helper to draw an 8-pointed Moroccan Rub el Hizb octagram star (2 overlapping squares)
  const drawOctagram = (
    cx: number,
    cy: number,
    halfSide: number,
    fillColor: string,
    strokeColor: string,
    strokeWidth = 2
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    for (const rot of [0, Math.PI / 4]) {
      ctx.save();
      ctx.rotate(rot);
      ctx.fillStyle = fillColor;
      ctx.fillRect(-halfSide, -halfSide, halfSide * 2, halfSide * 2);
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = strokeWidth;
      ctx.strokeRect(-halfSide, -halfSide, halfSide * 2, halfSide * 2);
      ctx.restore();
    }
    ctx.restore();
  };

  // Seamless corner quarter-stars (deep cobalt & antique gold)
  const corners: Array<[number, number]> = [
    [0, 0],
    [size, 0],
    [0, size],
    [size, size],
  ];
  for (const [cx, cy] of corners) {
    drawOctagram(cx, cy, 34, '#1E40AF', '#C99A3B', 2.2);
    drawOctagram(cx, cy, 17, '#EFE5D4', '#C99A3B', 1.5);
  }

  // Terracotta geometric diamond petals along the 4 cardinal midpoints
  const petals: Array<[number, number]> = [
    [mid, 24],
    [mid, size - 24],
    [24, mid],
    [size - 24, mid],
  ];
  for (const [px, py] of petals) {
    ctx.beginPath();
    ctx.moveTo(px, py - 20);
    ctx.lineTo(px + 20, py);
    ctx.lineTo(px, py + 20);
    ctx.lineTo(px - 20, py);
    ctx.closePath();
    ctx.fillStyle = '#C2410C';
    ctx.fill();
    ctx.strokeStyle = '#C99A3B';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Ivory inner diamond jewel
    ctx.beginPath();
    ctx.moveTo(px, py - 8);
    ctx.lineTo(px + 8, py);
    ctx.lineTo(px, py + 8);
    ctx.lineTo(px - 8, py);
    ctx.closePath();
    ctx.fillStyle = '#EFE5D4';
    ctx.fill();
  }

  // Central grand emerald-teal Moroccan Zellige octagram star
  drawOctagram(mid, mid, 44, '#0F766E', '#C99A3B', 2.6);
  drawOctagram(mid, mid, 26, '#EFE5D4', '#C99A3B', 1.8);
  drawOctagram(mid, mid, 14, '#1E40AF', '#C99A3B', 1.6);

  // Center antique-gold mosaic rosette dot
  ctx.beginPath();
  ctx.arc(mid, mid, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#C99A3B';
  ctx.fill();

  // Connecting thin antique-gold geometric lattice lines
  ctx.strokeStyle = 'rgba(180, 130, 48, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(46, 0);
  ctx.lineTo(mid, 46);
  ctx.lineTo(size - 46, 0);
  ctx.moveTo(46, size);
  ctx.lineTo(mid, size - 46);
  ctx.lineTo(size - 46, size);
  ctx.moveTo(0, 46);
  ctx.lineTo(46, mid);
  ctx.lineTo(0, size - 46);
  ctx.moveTo(size, 46);
  ctx.lineTo(size - 46, mid);
  ctx.lineTo(size, size - 46);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(MAP_WIDTH / 2, MAP_DEPTH / 2);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/**
 * Procedural 256x256 Woven Moroccan Rabat / Berber Palace Carpet Texture
 * (warm crimson-saffron & ivory or emerald-ruby & antique gold).
 */
function createRiadRugTexture(variant: 'salon' | 'treasury'): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const primary = variant === 'salon' ? '#8B1E24' : '#0D5C53';
  const secondary = variant === 'salon' ? '#C97A1E' : '#9B1C2E';
  const cream = '#F5EAD6';
  const gold = '#D4A23C';

  // Cream woven fringe borders top & bottom
  ctx.fillStyle = cream;
  ctx.fillRect(0, 0, size, size);

  // Main rug body
  ctx.fillStyle = primary;
  ctx.fillRect(10, 14, size - 20, size - 28);

  // Double geometric border bands
  ctx.strokeStyle = gold;
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 24, size - 40, size - 48);

  ctx.strokeStyle = cream;
  ctx.lineWidth = 3;
  ctx.strokeRect(30, 34, size - 60, size - 68);

  // Inner saffron/ruby field
  ctx.fillStyle = secondary;
  ctx.fillRect(38, 42, size - 76, size - 84);

  // Traditional Moroccan stepped diamond medallion in center
  const cx = size / 2;
  const cy = size / 2;
  ctx.beginPath();
  ctx.moveTo(cx, 54);
  ctx.lineTo(size - 56, cy);
  ctx.lineTo(cx, size - 54);
  ctx.lineTo(56, cy);
  ctx.closePath();
  ctx.fillStyle = primary;
  ctx.fill();
  ctx.strokeStyle = cream;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Inner gold star diamond
  ctx.beginPath();
  ctx.moveTo(cx, cy - 36);
  ctx.lineTo(cx + 36, cy);
  ctx.lineTo(cx, cy + 36);
  ctx.lineTo(cx - 36, cy);
  ctx.closePath();
  ctx.fillStyle = gold;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx, cy - 18);
  ctx.lineTo(cx + 18, cy);
  ctx.lineTo(cx, cy + 18);
  ctx.lineTo(cx - 18, cy);
  ctx.closePath();
  ctx.fillStyle = cream;
  ctx.fill();

  // Subtle woven yarn texture lines
  ctx.fillStyle = 'rgba(255, 245, 225, 0.06)';
  for (let y = 14; y < size - 14; y += 4) {
    ctx.fillRect(10, y, size - 20, 1.5);
  }

  // Fringe tassels along North & South edges
  ctx.strokeStyle = '#DFC8A7';
  ctx.lineWidth = 2;
  for (let x = 14; x <= size - 14; x += 8) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 12);
    ctx.moveTo(x, size - 12);
    ctx.lineTo(x, size);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural 256x256 Ornate Emerald & Antique-Gold 8-Pointed Moroccan Star Mosaic Medallion
 * for the Royal Riad SE Garden Extraction Pad.
 */
function createRiadStarMedallionTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  // Warm ivory-marble stone medallion base
  ctx.fillStyle = '#EFE5D4';
  ctx.fillRect(0, 0, size, size);

  // Outer emerald zellige border frame
  ctx.strokeStyle = '#0F766E';
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, size - 20, size - 20);

  ctx.strokeStyle = '#C99A3B';
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 22, size - 44, size - 44);

  // Circular emerald & gold mosaic ring
  ctx.beginPath();
  ctx.arc(cx, cy, 94, 0, Math.PI * 2);
  ctx.fillStyle = '#0D5C53';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#D4A23C';
  ctx.stroke();

  // Grand 8-pointed golden-emerald Moroccan Rub el Hizb star
  for (const rot of [0, Math.PI / 4]) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.fillStyle = '#10B981';
    ctx.fillRect(-52, -52, 104, 104);
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 4;
    ctx.strokeRect(-52, -52, 104, 104);
    ctx.restore();
  }

  for (const rot of [0, Math.PI / 4]) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.fillStyle = '#FEF3C7';
    ctx.fillRect(-26, -26, 52, 52);
    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = 3;
    ctx.strokeRect(-26, -26, 52, 52);
    ctx.restore();
  }

  ctx.beginPath();
  ctx.arc(cx, cy, 12, 0, Math.PI * 2);
  ctx.fillStyle = '#0F766E';
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Signature 3D Centerpiece for Map #5 ("Royal Riad"):
 * Central Moroccan Carved Marble Fountain with shimmering turquoise water +
 * 4 Potted Orange Trees strictly inside the 4.0 x 3.4 AABB courtyard footprint.
 */
function buildRiadCourtyardFountain(
  cx: number,
  cz: number,
  w: number,
  d: number,
  enableShadows: boolean
): {
  group: THREE.Group;
  waterMat: THREE.MeshStandardMaterial;
  waterJet: THREE.Mesh;
  waterRipple: THREE.Mesh;
} {
  const group = new THREE.Group();
  group.position.set(cx, 0, cz);

  const marbleMat = new THREE.MeshStandardMaterial({
    color: 0xf4ead8,
    roughness: 0.42,
    metalness: 0.08,
  });
  const warmStoneMat = new THREE.MeshStandardMaterial({
    color: 0xe3d1b4,
    roughness: 0.62,
    metalness: 0.05,
  });
  const zelligeEmeraldMat = new THREE.MeshStandardMaterial({
    color: 0x0f766e,
    roughness: 0.34,
    metalness: 0.14,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc89b3c,
    roughness: 0.28,
    metalness: 0.84,
  });
  const terracottaPotMat = new THREE.MeshStandardMaterial({
    color: 0xc2410c,
    roughness: 0.72,
    metalness: 0.06,
  });
  const soilMat = new THREE.MeshStandardMaterial({
    color: 0x3f2414,
    roughness: 0.92,
    metalness: 0.02,
  });
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x5a351e,
    roughness: 0.85,
    metalness: 0.02,
  });
  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    roughness: 0.72,
    metalness: 0.04,
    flatShading: true,
  });
  const foliageLightMat = new THREE.MeshStandardMaterial({
    color: 0x16a34a,
    roughness: 0.68,
    metalness: 0.04,
    flatShading: true,
  });
  const orangeFruitMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0x9a3412,
    emissiveIntensity: 0.18,
    roughness: 0.48,
    metalness: 0.04,
  });

  // Low warm carved sandstone garden terrace plinth matching exact 4.0 x 3.4 AABB
  const terrace = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, d), warmStoneMat);
  terrace.position.y = 0.11;
  terrace.castShadow = enableShadows;
  terrace.receiveShadow = enableShadows;
  group.add(terrace);

  // Decorative emerald zellige perimeter border inset on terrace edge
  const insetRim = new THREE.Mesh(new THREE.BoxGeometry(w - 0.16, 0.05, d - 0.16), zelligeEmeraldMat);
  insetRim.position.y = 0.245;
  group.add(insetRim);

  // Raised octagonal cream-marble fountain basin centered inside terrace
  const outerOct = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.4, 0.44, 8), marbleMat);
  outerOct.position.y = 0.44;
  outerOct.castShadow = enableShadows;
  outerOct.receiveShadow = enableShadows;
  group.add(outerOct);

  const basinRimRing = new THREE.Mesh(new THREE.TorusGeometry(1.24, 0.09, 8, 8), zelligeEmeraldMat);
  basinRimRing.rotation.x = Math.PI / 2;
  basinRimRing.rotation.z = Math.PI / 8;
  basinRimRing.position.y = 0.67;
  group.add(basinRimRing);

  // Recessed turquoise-emerald shimmering water plane
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x14b8a6,
    emissive: 0x0f766e,
    emissiveIntensity: 0.34,
    transparent: true,
    opacity: 0.88,
    roughness: 0.18,
    metalness: 0.16,
  });
  const waterDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.16, 0.05, 8), waterMat);
  waterDisc.position.y = 0.63;
  group.add(waterDisc);

  // Animated concentric white-turquoise water ripple ring
  const waterRipple = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.49, 24),
    new THREE.MeshBasicMaterial({
      color: 0x99f6e4,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  waterRipple.rotation.x = -Math.PI / 2;
  waterRipple.position.y = 0.665;
  group.add(waterRipple);

  // Two-tiered scalloped marble & antique-brass central fountain column
  const lowerPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 0.56, 8), marbleMat);
  lowerPedestal.position.y = 0.86;
  lowerPedestal.castShadow = enableShadows;
  group.add(lowerPedestal);

  const lowerBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.24, 0.24, 12), marbleMat);
  lowerBowl.position.y = 1.18;
  lowerBowl.castShadow = enableShadows;
  group.add(lowerBowl);

  const lowerBowlWater = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.04, 12), waterMat);
  lowerBowlWater.position.y = 1.29;
  group.add(lowerBowlWater);

  const upperStem = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.17, 0.44, 8), brassMat);
  upperStem.position.y = 1.48;
  group.add(upperStem);

  const upperBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.13, 0.16, 10), brassMat);
  upperBowl.position.y = 1.72;
  group.add(upperBowl);

  // Animated sparkling water jet plume rising from upper brass spout
  const waterJet = new THREE.Mesh(
    new THREE.ConeGeometry(0.14, 0.52, 10, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0xccfbf1,
      emissive: 0x2dd4bf,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.72,
      roughness: 0.1,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  waterJet.rotation.x = Math.PI;
  waterJet.position.y = 2.02;
  group.add(waterJet);

  // 4 Potted Moroccan Orange Trees at terrace corners (±1.6, ±1.3 — strictly inside 4.0 x 3.4 AABB)
  const treeCoords: Array<[number, number]> = [
    [-1.58, -1.28],
    [1.58, -1.28],
    [-1.58, 1.28],
    [1.58, 1.28],
  ];
  const fruitOffsets: Array<[number, number, number]> = [
    [0.28, 0.28, 0.24],
    [-0.28, 0.3, 0.2],
    [0.22, 0.36, -0.26],
    [-0.24, 0.24, -0.24],
    [0.04, 0.52, 0.14],
  ];

  for (let i = 0; i < treeCoords.length; i++) {
    const [tx, tz] = treeCoords[i];
    const tree = new THREE.Group();
    tree.position.set(tx, 0.22, tz);

    // Glazed terracotta pot + brass rim band + dark soil
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.48, 8), terracottaPotMat);
    pot.position.y = 0.24;
    pot.castShadow = enableShadows;
    tree.add(pot);

    const potRim = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.33, 0.08, 8), brassMat);
    potRim.position.y = 0.48;
    tree.add(potRim);

    const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 8), soilMat);
    soil.position.y = 0.5;
    tree.add(soil);

    // Cedarwood trunk
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.09, 0.86, 6), trunkMat);
    trunk.position.y = 0.92;
    trunk.castShadow = enableShadows;
    tree.add(trunk);

    // Multi-layered lush low-poly emerald canopy
    const canopyMain = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), foliageMat);
    canopyMain.position.y = 1.54;
    canopyMain.rotation.y = i * 0.9;
    canopyMain.castShadow = enableShadows;
    tree.add(canopyMain);

    const canopyTop = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), foliageLightMat);
    canopyTop.position.set(0.08, 1.84, -0.05);
    canopyTop.rotation.y = i * 1.4;
    tree.add(canopyTop);

    // Bright tangerine-orange fruits nestled prominently in the upper foliage crown
    for (const [fx, fy, fz] of fruitOffsets) {
      const orange = new THREE.Mesh(new THREE.SphereGeometry(0.088, 7, 7), orangeFruitMat);
      orange.position.set(fx, 1.54 + fy, fz);
      tree.add(orange);
    }

    group.add(tree);
  }

  return { group, waterMat, waterJet, waterRipple };
}

/**
 * Pierced Antique-Brass Moroccan Wall Lantern ("Fanous") with warm flickering candlelight core.
 */
function buildRiadBrassLantern(
  x: number,
  z: number,
  facingYaw: number
): { group: THREE.Group; flameMesh: THREE.Mesh } {
  const group = new THREE.Group();
  group.position.set(x, 2.08, z);
  group.rotation.y = facingYaw;

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xb98a2f,
    metalness: 0.85,
    roughness: 0.28,
  });
  const darkBrassMat = new THREE.MeshStandardMaterial({
    color: 0x6b4519,
    metalness: 0.78,
    roughness: 0.36,
  });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.1,
    roughness: 0.16,
  });

  // Carved wall bracket & scrolled arm
  const backPlate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.06), darkBrassMat);
  backPlate.position.set(0, 0.12, 0.03);
  group.add(backPlate);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.32), brassMat);
  arm.position.set(0, 0.24, 0.18);
  group.add(arm);

  // Hanging hexagonal pierced brass dome + glowing warm amber glass core + finial
  const capDome = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.18, 6), brassMat);
  capDome.position.set(0, 0.12, 0.32);
  group.add(capDome);

  const flameMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.26, 6), flameMat);
  flameMesh.position.set(0, -0.09, 0.32);
  group.add(flameMesh);

  const bottomCup = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.12, 6), brassMat);
  bottomCup.rotation.x = Math.PI;
  bottomCup.position.set(0, -0.27, 0.32);
  group.add(bottomCup);

  return { group, flameMesh };
}

/**
 * Non-Blocking NE Tea Salon Corner: 2 plush leather Moroccan floor poufs +
 * carved cedarwood & hammered-brass mint-tea tray table tucked cleanly at (+10.35, -7.75).
 */
function buildRiadTeaSalonCorner(enableShadows: boolean): THREE.Group {
  const group = new THREE.Group();
  group.position.set(10.35, 0, -7.75);

  const crimsonLeatherMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    roughness: 0.68,
    metalness: 0.06,
  });
  const saffronLeatherMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.66,
    metalness: 0.08,
  });
  const cedarMat = new THREE.MeshStandardMaterial({
    color: 0x5a351e,
    roughness: 0.68,
    metalness: 0.05,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a23c,
    metalness: 0.88,
    roughness: 0.22,
  });
  const emeraldGlassMat = new THREE.MeshStandardMaterial({
    color: 0x0f766e,
    roughness: 0.2,
    metalness: 0.25,
  });

  // Plush Crimson Leather Pouf
  const poufA = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.34, 12), crimsonLeatherMat);
  poufA.position.set(-0.72, 0.17, 0.05);
  poufA.castShadow = enableShadows;
  group.add(poufA);

  const poufAButton = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 8), brassMat);
  poufAButton.position.set(-0.72, 0.35, 0.05);
  group.add(poufAButton);

  // Plush Saffron-Gold Leather Pouf
  const poufB = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.44, 0.34, 12), saffronLeatherMat);
  poufB.position.set(0.32, 0.17, 0.68);
  poufB.castShadow = enableShadows;
  group.add(poufB);

  const poufBButton = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 8), brassMat);
  poufBButton.position.set(0.32, 0.35, 0.68);
  group.add(poufBButton);

  // Low Carved Cedarwood & Hammered-Brass Mint-Tea Tray Table
  const tableBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.42, 8), cedarMat);
  tableBase.position.set(0.15, 0.21, -0.1);
  tableBase.castShadow = enableShadows;
  group.add(tableBase);

  const brassTray = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.46, 0.05, 16), brassMat);
  brassTray.position.set(0.15, 0.44, -0.1);
  group.add(brassTray);

  // Miniature Traditional Moroccan Teapot ("Berrad") + 2 Mint-Tea Glasses
  const potBody = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), brassMat);
  potBody.scale.set(1, 1.15, 1);
  potBody.position.set(0.08, 0.58, -0.12);
  group.add(potBody);

  const potLid = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.12, 8), brassMat);
  potLid.position.set(0.08, 0.72, -0.12);
  group.add(potLid);

  for (const [gx, gz] of [
    [0.32, -0.02],
    [0.24, -0.26],
  ]) {
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.034, 0.1, 8), emeraldGlassMat);
    glass.position.set(gx, 0.51, gz);
    group.add(glass);
  }

  return group;
}

function createHazardStripeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#181410';
  ctx.fillRect(0, 0, 256, 64);

  ctx.fillStyle = '#ff7a1a';
  for (let x = -64; x < 320; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + 18, 64);
    ctx.lineTo(x + 42, 0);
    ctx.lineTo(x + 24, 0);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createKeypadScreenTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Dark cyan LCD backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, 128);
  bg.addColorStop(0, '#042230');
  bg.addColorStop(1, '#02131c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 128);

  // Subtle scanlines
  ctx.fillStyle = 'rgba(34, 211, 238, 0.08)';
  for (let y = 0; y < 128; y += 6) {
    ctx.fillRect(0, y, 256, 2);
  }

  // Border glow
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 120);

  // Header label
  ctx.fillStyle = '#67e8f9';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('SEC-04 // VAULT', 128, 36);

  // Passcode slots
  ctx.fillStyle = '#0ea5e9';
  ctx.font = 'bold 34px monospace';
  ctx.fillText('[ *  *  *  * ]', 128, 84);

  // Sub-status bar
  ctx.fillStyle = '#fb7185';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('ACCESS LOCKED', 128, 112);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDustSpriteTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(224, 242, 254, 1)');
  grad.addColorStop(0.35, 'rgba(56, 189, 248, 0.7)');
  grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildVelvetStanchion(x: number, z: number, nextX?: number, nextZ?: number): THREE.Group {
  const group = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    metalness: 0.85,
    roughness: 0.24,
  });
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    metalness: 0.6,
    roughness: 0.35,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.06, 12), baseMat);
  base.position.set(x, 0.03, z);
  group.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.84, 10), goldMat);
  pole.position.set(x, 0.45, z);
  group.add(pole);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 10), goldMat);
  finial.position.set(x, 0.9, z);
  group.add(finial);

  if (nextX !== undefined && nextZ !== undefined) {
    const start = new THREE.Vector3(x, 0.82, z);
    const end = new THREE.Vector3(nextX, 0.82, nextZ);
    const mid = start.clone().lerp(end, 0.5);
    mid.y -= 0.16;
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const ropeGeo = new THREE.TubeGeometry(curve, 12, 0.024, 6, false);
    const ropeMat = new THREE.MeshStandardMaterial({
      color: 0xbe123c,
      roughness: 0.72,
      metalness: 0.08,
      emissive: 0x4c0519,
      emissiveIntensity: 0.35,
    });
    const rope = new THREE.Mesh(ropeGeo, ropeMat);
    group.add(rope);
  }

  return group;
}

function buildSideGlassDisplay(x: number, z: number, artifactColor: number): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x162036,
    roughness: 0.45,
    metalness: 0.35,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.82,
    roughness: 0.25,
  });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.88, 1.05), plinthMat);
  plinth.position.y = 0.44;
  group.add(plinth);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.06, 1.12), trimMat);
  trim.position.y = 0.89;
  group.add(trim);

  const artifact = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.24, 0),
    new THREE.MeshStandardMaterial({
      color: artifactColor,
      emissive: artifactColor,
      emissiveIntensity: 0.55,
      metalness: 0.75,
      roughness: 0.2,
    })
  );
  artifact.position.y = 1.24;
  group.add(artifact);

  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(0.94, 0.9, 0.94),
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.18,
      roughness: 0.08,
      metalness: 0.1,
      depthWrite: false,
    })
  );
  glass.position.y = 1.36;
  glass.renderOrder = 3;
  group.add(glass);

  return group;
}

function buildLaserBoxStation(): { group: THREE.Group; leds: THREE.Mesh[] } {
  const group = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1c2536,
    metalness: 0.72,
    roughness: 0.34,
  });
  const bevelMetal = new THREE.MeshStandardMaterial({
    color: 0x2c3952,
    metalness: 0.78,
    roughness: 0.28,
  });
  const orangeGlow = new THREE.MeshStandardMaterial({
    color: 0xff7a1a,
    emissive: 0xff6b00,
    emissiveIntensity: 1.55,
    roughness: 0.22,
  });

  // Wall-mounted chassis (local +Z faces into the room)
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.16, 1.34, 0.32), darkMetal);
  chassis.position.set(0, 1.55, 0.06);
  group.add(chassis);

  // Recessed interior bay
  const bay = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.82, 0.14), bevelMetal);
  bay.position.set(0, 1.5, 0.17);
  group.add(bay);

  // Glowing neon-orange perimeter frame (4 bars)
  const frameTop = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.06, 0.08), orangeGlow);
  frameTop.position.set(0, 2.22, 0.22);
  group.add(frameTop);

  const frameBot = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.06, 0.08), orangeGlow);
  frameBot.position.set(0, 0.88, 0.22);
  group.add(frameBot);

  const frameLeft = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.38, 0.08), orangeGlow);
  frameLeft.position.set(-0.58, 1.55, 0.22);
  group.add(frameLeft);

  const frameRight = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.38, 0.08), orangeGlow);
  frameRight.position.set(0.58, 1.55, 0.22);
  group.add(frameRight);

  // Hazard stripe header plate
  const hazardTex = createHazardStripeTexture();
  const hazardPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.96, 0.18, 0.05),
    new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.45, metalness: 0.2 })
  );
  hazardPlate.position.set(0, 2.04, 0.23);
  group.add(hazardPlate);

  // 4 distinct glossy colored laser conduits/wires looping gracefully
  const wireColors = [0x22d3ee, 0xef4444, 0xfacc15, 0x22c55e];
  const wireX = [-0.3, -0.1, 0.1, 0.3];
  wireColors.forEach((hex, idx) => {
    const x = wireX[idx];
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, 1.85, 0.23),
      new THREE.Vector3(x + (idx % 2 === 0 ? -0.05 : 0.05), 1.63, 0.36),
      new THREE.Vector3(x + (idx % 2 === 0 ? 0.04 : -0.04), 1.38, 0.34),
      new THREE.Vector3(x, 1.16, 0.23),
    ]);
    const wire = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 14, 0.032, 8, false),
      new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 0.65,
        roughness: 0.22,
        metalness: 0.25,
      })
    );
    group.add(wire);

    // Top & bottom metallic connector clamps
    const clampTop = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.08, 8), bevelMetal);
    clampTop.rotation.x = Math.PI / 2;
    clampTop.position.set(x, 1.85, 0.23);
    group.add(clampTop);

    const clampBot = clampTop.clone();
    clampBot.position.set(x, 1.16, 0.23);
    group.add(clampBot);
  });

  // Blinking LED indicators
  const leds: THREE.Mesh[] = [];
  const ledColors = [0xef4444, 0xff7a1a, 0x22d3ee];
  ledColors.forEach((hex, idx) => {
    const led = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 10, 10),
      new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 1.8,
        roughness: 0.15,
      })
    );
    led.position.set(-0.26 + idx * 0.26, 1.0, 0.25);
    group.add(led);
    leds.push(led);
  });

  // Ground conduit pipe descending to floor
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.9, 10), darkMetal);
  pipe.position.set(0, 0.45, 0.06);
  group.add(pipe);

  // Subtle floor interaction zone ring
  const floorBeacon = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.68, 24),
    new THREE.MeshBasicMaterial({
      color: 0xff7a1a,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
    })
  );
  floorBeacon.rotation.x = -Math.PI / 2;
  floorBeacon.position.set(0, 0.02, 0.95);
  group.add(floorBeacon);

  return { group, leds };
}

function buildKeypadStation(): { group: THREE.Group; lockLed: THREE.Mesh } {
  const group = new THREE.Group();
  const housingMat = new THREE.MeshStandardMaterial({
    color: 0x162238,
    metalness: 0.72,
    roughness: 0.28,
  });
  const cyanTrim = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });

  // Sleek wall bracket + angled sci-fi terminal console
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.12, 0.18), housingMat);
  bracket.position.set(0, 1.48, 0.04);
  group.add(bracket);

  const consoleGroup = new THREE.Group();
  consoleGroup.position.set(0, 1.48, 0.16);
  consoleGroup.rotation.x = -0.14;
  group.add(consoleGroup);

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.02, 0.16), housingMat);
  consoleGroup.add(body);

  // Glowing cyan side strips
  const stripL = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.96, 0.18), cyanTrim);
  stripL.position.set(-0.38, 0, 0.01);
  consoleGroup.add(stripL);
  const stripR = stripL.clone();
  stripR.position.x = 0.38;
  consoleGroup.add(stripR);

  // Glowing cyan LCD screen
  const screenTex = createKeypadScreenTexture();
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.6, 0.28),
    new THREE.MeshBasicMaterial({ map: screenTex })
  );
  screen.position.set(0, 0.29, 0.088);
  consoleGroup.add(screen);

  // 3x4 tactile beveled 3D keys
  const keyBaseMat = new THREE.MeshStandardMaterial({
    color: 0x293b5c,
    metalness: 0.45,
    roughness: 0.32,
    emissive: 0x0c4a6e,
    emissiveIntensity: 0.35,
  });
  const redKeyMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.8,
    roughness: 0.3,
  });
  const greenKeyMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.85,
    roughness: 0.3,
  });

  const keyGeo = new THREE.BoxGeometry(0.14, 0.095, 0.055);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      let mat = keyBaseMat;
      if (row === 3 && col === 0) mat = redKeyMat;
      if (row === 3 && col === 2) mat = greenKeyMat;
      const key = new THREE.Mesh(keyGeo, mat);
      key.position.set(-0.18 + col * 0.18, 0.03 - row * 0.135, 0.095);
      consoleGroup.add(key);
    }
  }

  // Pulsing red locked status LED
  const lockLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.038, 10, 10),
    new THREE.MeshStandardMaterial({
      color: 0xff2a4b,
      emissive: 0xff2a4b,
      emissiveIntensity: 2.0,
      roughness: 0.12,
    })
  );
  lockLed.position.set(0.28, 0.46, 0.09);
  consoleGroup.add(lockLed);

  // Floor beacon ring
  const floorBeacon = new THREE.Mesh(
    new THREE.RingGeometry(0.5, 0.62, 24),
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
    })
  );
  floorBeacon.rotation.x = -Math.PI / 2;
  floorBeacon.position.set(0, 0.02, 0.9);
  group.add(floorBeacon);

  return { group, lockLed };
}

function buildVaultLockStation(): {
  group: THREE.Group;
  wheel: THREE.Group;
  glowMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x2a364d,
    metalness: 0.86,
    roughness: 0.26,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.88,
    roughness: 0.2,
    emissive: 0x78350f,
    emissiveIntensity: 0.25,
  });
  const magentaGlow = new THREE.MeshStandardMaterial({
    color: 0xe879f9,
    emissive: 0xd946ef,
    emissiveIntensity: 1.45,
    roughness: 0.18,
  });

  // Heavy circular armored steel backplate
  const backplate = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.68, 0.14, 24), steelMat);
  backplate.rotation.x = Math.PI / 2;
  backplate.position.set(0, 1.48, 0.05);
  group.add(backplate);

  // 8 sculpted perimeter bolts
  const boltGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.07, 6);
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const bolt = new THREE.Mesh(boltGeo, goldMat);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(Math.cos(angle) * 0.54, 1.48 + Math.sin(angle) * 0.54, 0.12);
    group.add(bolt);
  }

  // Concentric glowing magenta & gold alignment rings
  const glowRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.026, 10, 32), magentaGlow);
  glowRing.position.set(0, 1.48, 0.13);
  group.add(glowRing);

  // Rotating safe wheel assembly
  const wheel = new THREE.Group();
  wheel.position.set(0, 1.48, 0.22);
  group.add(wheel);

  const outerRim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.048, 12, 28), goldMat);
  wheel.add(outerRim);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.12, 16), steelMat);
  hub.rotation.x = Math.PI / 2;
  wheel.add(hub);

  const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.14, 12), magentaGlow);
  hubCap.rotation.x = Math.PI / 2;
  wheel.add(hubCap);

  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.68, 8), goldMat);
    spoke.rotation.z = (i * Math.PI) / 4;
    wheel.add(spoke);
  }

  // Top alignment notch marker
  const notch = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.12, 4), magentaGlow);
  notch.rotation.z = Math.PI;
  notch.position.set(0, 2.02, 0.15);
  group.add(notch);

  // Floor beacon ring
  const floorBeacon = new THREE.Mesh(
    new THREE.RingGeometry(0.5, 0.62, 24),
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
    })
  );
  floorBeacon.rotation.x = -Math.PI / 2;
  floorBeacon.position.set(0, 0.02, 0.9);
  group.add(floorBeacon);

  return { group, wheel, glowMat: magentaGlow };
}

function buildDiamondCaseStation(): {
  group: THREE.Group;
  diamondVisualGroup: THREE.Group;
  diamondVitrineGroup: THREE.Group;
  diamondVitrineGlassMat: THREE.MeshStandardMaterial;
  diamondOuter: THREE.Mesh;
  diamondInner: THREE.Mesh;
  diamondHaloA: THREE.Mesh;
  diamondHaloB: THREE.Mesh;
} {
  const group = new THREE.Group();

  const marbleMat = new THREE.MeshStandardMaterial({
    color: 0x162238,
    metalness: 0.35,
    roughness: 0.25,
  });
  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x0b1222,
    metalness: 0.55,
    roughness: 0.22,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.88,
    roughness: 0.2,
  });
  const cyanStripMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.75,
    roughness: 0.15,
  });

  // Glowing floor inlay octagon under the pedestal
  const floorGlow = new THREE.Mesh(
    new THREE.RingGeometry(1.12, 1.34, 8),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
    })
  );
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.position.y = 0.018;
  group.add(floorGlow);

  // Tiered octagonal pedestal
  const baseTier = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.04, 0.22, 8), obsidianMat);
  baseTier.position.y = 0.11;
  group.add(baseTier);

  const glowTier = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.86, 0.06, 8), cyanStripMat);
  glowTier.position.y = 0.25;
  group.add(glowTier);

  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 0.74, 8), marbleMat);
  column.position.y = 0.65;
  group.add(column);

  const goldCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.72, 0.09, 8), goldMat);
  goldCollar.position.y = 1.04;
  group.add(goldCollar);

  // Velvet cushion pad
  const cushion = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.52, 0.08, 8),
    new THREE.MeshStandardMaterial({
      color: 0x311042,
      roughness: 0.82,
      metalness: 0.08,
      emissive: 0x4c1d95,
      emissiveIntensity: 0.3,
    })
  );
  cushion.position.y = 1.12;
  group.add(cushion);

  // Multifaceted floating Hero Diamond (grouped for instant pickup hide)
  const diamondVisualGroup = new THREE.Group();
  group.add(diamondVisualGroup);

  const diamondOuter = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.36, 0),
    new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.72,
      metalness: 0.25,
      roughness: 0.08,
      envMapIntensity: 1.8,
      flatShading: true,
    })
  );
  diamondOuter.scale.set(1.0, 1.32, 1.0);
  diamondOuter.position.y = 1.66;
  diamondVisualGroup.add(diamondOuter);

  const diamondInner = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.21, 0),
    new THREE.MeshBasicMaterial({
      color: 0xf0f9ff,
      wireframe: true,
    })
  );
  diamondInner.scale.set(1.0, 1.32, 1.0);
  diamondInner.position.y = 1.66;
  diamondVisualGroup.add(diamondInner);

  // Rotating holographic rings orbiting the Diamond
  const diamondHaloA = new THREE.Mesh(
    new THREE.TorusGeometry(0.5, 0.015, 8, 32),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
    })
  );
  diamondHaloA.position.y = 1.66;
  diamondHaloA.rotation.x = Math.PI / 3;
  diamondVisualGroup.add(diamondHaloA);

  const diamondHaloB = new THREE.Mesh(
    new THREE.TorusGeometry(0.56, 0.012, 8, 32),
    new THREE.MeshBasicMaterial({
      color: 0xe879f9,
      transparent: true,
      opacity: 0.72,
    })
  );
  diamondHaloB.position.y = 1.66;
  diamondHaloB.rotation.x = -Math.PI / 3;
  diamondHaloB.rotation.y = Math.PI / 4;
  diamondVisualGroup.add(diamondHaloB);

  // Liftable translucent faceted glass vitrine dome + sleek gold corner struts
  const diamondVitrineGroup = new THREE.Group();
  group.add(diamondVitrineGroup);

  const diamondVitrineGlassMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.16,
    roughness: 0.08,
    metalness: 0.15,
    depthWrite: false,
  });

  const glassDome = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.68, 1.18, 8, 1, false),
    diamondVitrineGlassMat
  );
  glassDome.position.y = 1.68;
  glassDome.renderOrder = 5;
  diamondVitrineGroup.add(glassDome);

  // 4 sleek vertical gold frame ribs around the glass case
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.032, 1.2, 0.032), goldMat);
    rib.position.set(Math.cos(a) * 0.66, 1.68, Math.sin(a) * 0.66);
    diamondVitrineGroup.add(rib);
  }

  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.07, 8), goldMat);
  topCap.position.y = 2.3;
  diamondVitrineGroup.add(topCap);

  return {
    group,
    diamondVisualGroup,
    diamondVitrineGroup,
    diamondVitrineGlassMat,
    diamondOuter,
    diamondInner,
    diamondHaloA,
    diamondHaloB,
  };
}

export function buildMuseumGroup(
  maxAnisotropy: number,
  enableShadows: boolean,
  isMobileGpu: boolean = false,
  mapDef: OneBodyMapDef = ONEBODY_MAPS.museum
): MuseumSceneRefs {
  const museumGroup = new THREE.Group();
  const isBank = mapDef.theme.architectureStyle === 'bank';
  const isLab = mapDef.theme.architectureStyle === 'lab';
  const isPenthouse = mapDef.theme.architectureStyle === 'penthouse';
  const isRiad = mapDef.theme.architectureStyle === 'riad';
  const mapW = mapDef.width;
  const mapD = mapDef.depth;
  const wallH = mapDef.wallHeight;

  let labCoreRingEmerald: THREE.Mesh | undefined;
  let labCoreRingMagenta: THREE.Mesh | undefined;
  let labCoreEnergyColumn: THREE.Mesh | undefined;
  let labCoreServerLeds: THREE.Mesh[] | undefined;
  let labCryoCores: THREE.Mesh[] | undefined;
  let labExitBeacons: THREE.Mesh[] | undefined;
  let penthousePoolWaterMat: THREE.MeshStandardMaterial | undefined;
  let penthouseFireCore: THREE.Mesh | undefined;
  let penthouseFireHalo: THREE.Mesh | undefined;
  let penthouseHelipadBeacons: THREE.Mesh[] | undefined;
  let riadWaterMat: THREE.MeshStandardMaterial | undefined;
  let riadWaterJet: THREE.Mesh | undefined;
  let riadWaterRipple: THREE.Mesh | undefined;
  let riadLanternFlames: THREE.Mesh[] | undefined;

  // 1. Procedural Floor (Museum / Cyber Bank / Secret Lab / Cyber Penthouse / Royal Riad Zellige)
  const floorTex = isRiad
    ? createRiadZelligeFloorTexture(maxAnisotropy)
    : isBank
      ? createSapphireGoldFloorTexture(maxAnisotropy)
      : isLab
        ? createBioLabFloorTexture(maxAnisotropy)
        : isPenthouse
          ? createPenthouseFloorTexture(maxAnisotropy)
          : createObsidianGridTexture(maxAnisotropy);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    color: 0xffffff,
    metalness: isRiad || isBank || isLab || isPenthouse ? mapDef.theme.floorMetalness : 0.36,
    roughness: isRiad || isBank || isLab || isPenthouse ? mapDef.theme.floorRoughness : 0.26,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(mapW, mapD), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = enableShadows;
  museumGroup.add(floor);

  // Under-slab plinth so arena feels like a solid diorama from tilted CCTV angles
  const underSlab = new THREE.Mesh(
    new THREE.BoxGeometry(mapW + 0.5, 0.6, mapD + 0.5),
    new THREE.MeshStandardMaterial({
      color: isRiad
        ? 0x3b2416
        : isPenthouse
          ? 0x090410
          : isLab
            ? 0x03090c
            : isBank
              ? 0x030714
              : 0x050914,
      roughness: isRiad ? 0.85 : 0.7,
      metalness: isRiad ? 0.04 : 0.3,
    })
  );
  underSlab.position.y = -0.31;
  museumGroup.add(underSlab);

  // 2. Decorative Floor Inlays guiding toward the Vault
  if (isBank) {
    const bankCarpetMat = new THREE.MeshStandardMaterial({
      color: 0x0b1c3d,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.28,
      metalness: 0.48,
      roughness: 0.22,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const goldStripMat = new THREE.MeshStandardMaterial({
      color: 0xf5c84c,
      emissive: 0xd99a1e,
      emissiveIntensity: 1.15,
      metalness: 0.85,
      roughness: 0.18,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });

    // Grand central sapphire & 24K-gold vault concourse runner
    const vaultApproach = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 6.2), bankCarpetMat);
    vaultApproach.rotation.x = -Math.PI / 2;
    vaultApproach.position.set(0, 0.008, -3.4);
    museumGroup.add(vaultApproach);

    for (const sx of [-1.14, 1.14]) {
      const goldRail = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 6.2), goldStripMat);
      goldRail.rotation.x = -Math.PI / 2;
      goldRail.position.set(sx, 0.013, -3.4);
      museumGroup.add(goldRail);
    }

    // Horizontal golden concourse inlay connecting West Wing, Vault Portal & East Wing
    const concourseLine = new THREE.Mesh(new THREE.PlaneGeometry(17.4, 0.09), goldStripMat);
    concourseLine.rotation.x = -Math.PI / 2;
    concourseLine.position.set(0, 0.012, -0.5);
    museumGroup.add(concourseLine);

    // Subtle golden guiding strips through both central security gates
    for (const gx of [-3.22, 3.22]) {
      const gateStrip = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 4.8), goldStripMat);
      gateStrip.rotation.x = -Math.PI / 2;
      gateStrip.position.set(gx, 0.012, 3.2);
      museumGroup.add(gateStrip);
    }
  } else if (isLab) {
    // Bioluminescent emerald & electric-magenta floor power conduits routing from Central Core to SE Vault
    const emeraldConduitMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 1.55,
      roughness: 0.18,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const magentaConduitMat = new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0xec4899,
      emissiveIntensity: 1.45,
      roughness: 0.18,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const conduitChannelMat = new THREE.MeshStandardMaterial({
      color: 0x0a1c22,
      metalness: 0.55,
      roughness: 0.3,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });

    const addFloorConduit = (
      cx: number,
      cz: number,
      lenX: number,
      lenZ: number,
      mat: THREE.MeshStandardMaterial
    ) => {
      const channel = new THREE.Mesh(
        new THREE.PlaneGeometry(lenX + 0.16, lenZ + 0.16),
        conduitChannelMat
      );
      channel.rotation.x = -Math.PI / 2;
      channel.position.set(cx, 0.008, cz);
      museumGroup.add(channel);

      const strip = new THREE.Mesh(new THREE.PlaneGeometry(lenX, lenZ), mat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(cx, 0.013, cz);
      museumGroup.add(strip);
    };

    // Primary power trunk: Core East face (+1.2, 0.0) -> Vault Corridor (+2.9) -> South to Vault Door (+4.8) -> into SE Vault
    addFloorConduit(2.05, -0.35, 1.8, 0.1, emeraldConduitMat);
    addFloorConduit(2.9, 2.25, 0.1, 5.2, emeraldConduitMat);
    addFloorConduit(5.65, 4.8, 5.6, 0.12, magentaConduitMat);

    // Parallel secondary magenta trace into Vault Approach + NE Research Bay
    addFloorConduit(3.15, 2.25, 0.07, 4.9, magentaConduitMat);
    addFloorConduit(5.55, -1.6, 5.4, 0.09, emeraldConduitMat);
    addFloorConduit(8.2, -3.9, 0.09, 4.7, emeraldConduitMat);

    // North-West Bio-Decontamination return conduit from Core North face toward NW Exit Pad
    addFloorConduit(-2.2, -4.0, 0.09, 2.8, emeraldConduitMat);
    addFloorConduit(-5.8, -4.0, 7.2, 0.09, emeraldConduitMat);
    addFloorConduit(-9.4, -5.0, 0.09, 2.1, magentaConduitMat);

    // Glowing Bio-Hazard Corner Floor Brackets around Vault Door threshold & NW Decontamination Pad
    museumGroup.add(buildLabFloorBrackets(3.9, 4.8, 1.5, 2.5, 0xec4899));
    museumGroup.add(buildLabFloorBrackets(-9.4, -6.6, 3.3, 2.9, 0x10b981));
  } else if (isPenthouse) {
    // Luxury Penthouse warm champagne-gold & velvet-plum pathway runner inlays
    const velvetRunnerMat = new THREE.MeshStandardMaterial({
      color: 0x260c1f,
      emissive: 0x881337,
      emissiveIntensity: 0.22,
      metalness: 0.38,
      roughness: 0.28,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const goldInlayMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 1.05,
      metalness: 0.85,
      roughness: 0.18,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const roseInlayMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 1.0,
      roughness: 0.2,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });

    const addGoldRunner = (cx: number, cz: number, lenX: number, lenZ: number, accentRose = false) => {
      const carpet = new THREE.Mesh(new THREE.PlaneGeometry(lenX, lenZ), velvetRunnerMat);
      carpet.rotation.x = -Math.PI / 2;
      carpet.position.set(cx, 0.008, cz);
      museumGroup.add(carpet);

      const railMat = accentRose ? roseInlayMat : goldInlayMat;
      const horizontal = lenX >= lenZ;
      for (const s of [-1, 1]) {
        const rail = new THREE.Mesh(
          new THREE.PlaneGeometry(horizontal ? lenX : 0.065, horizontal ? 0.065 : lenZ),
          railMat
        );
        rail.rotation.x = -Math.PI / 2;
        rail.position.set(
          horizontal ? cx : cx + s * (lenX * 0.5 + 0.04),
          0.013,
          horizontal ? cz + s * (lenZ * 0.5 + 0.04) : cz
        );
        museumGroup.add(rail);
      }
    };

    // SE Elevator Lobby -> South Promenade -> West Pool Corridor -> NW Master Vault Approach (clean non-overlapping junctions)
    addGoldRunner(4.45, 6.2, 10.6, 1.3);
    addGoldRunner(-2.3, 2.2, 1.3, 6.7);
    addGoldRunner(-5.65, -0.4, 5.2, 1.2);
    addGoldRunner(-8.0, -3.15, 1.8, 2.1, true);
    // North Art Gallery promenade connecting Pool Loop to NE Helipad approach
    addGoldRunner(2.15, -1.6, 7.4, 1.2);
  } else if (isRiad) {
    // 2 Woven Moroccan Berber/Rabat Palace Carpets (ZERO neon floor inlays!)
    const salonRugTex = createRiadRugTexture('salon');
    const salonRug = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 4.2),
      new THREE.MeshStandardMaterial({
        map: salonRugTex,
        roughness: 0.92,
        metalness: 0.02,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    salonRug.rotation.x = -Math.PI / 2;
    salonRug.position.set(8.8, 0.016, -5.8);
    salonRug.receiveShadow = enableShadows;
    museumGroup.add(salonRug);

    const treasuryRugTex = createRiadRugTexture('treasury');
    const treasuryRug = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 4.6),
      new THREE.MeshStandardMaterial({
        map: treasuryRugTex,
        roughness: 0.92,
        metalness: 0.02,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    treasuryRug.rotation.x = -Math.PI / 2;
    treasuryRug.position.set(-8.5, 0.016, 5.8);
    treasuryRug.receiveShadow = enableShadows;
    museumGroup.add(treasuryRug);
  } else {
    const inlayMat = new THREE.MeshStandardMaterial({
      color: 0x162642,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.35,
      metalness: 0.5,
      roughness: 0.25,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const mainRunway = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 10.6), inlayMat);
    mainRunway.rotation.x = -Math.PI / 2;
    mainRunway.position.set(0, 0.008, 0.6);
    museumGroup.add(mainRunway);

    // Subtle cyan edge runner lines flanking the grand runway
    const runnerLineMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.55,
    });
    for (const sx of [-1.22, 1.22]) {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 10.6), runnerLineMat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(sx, 0.012, 0.6);
      museumGroup.add(line);
    }
  }

  // 3. Multi-Tiered Low-Poly Architectural Walls (Matte Tadelakt Plaster & Cedarwood on Royal Riad — ZERO neon!)
  const wallBodyMat = new THREE.MeshStandardMaterial({
    color: isRiad || isBank || isLab || isPenthouse ? mapDef.theme.wallColorHex : 0x152038,
    roughness: isRiad ? 0.84 : isPenthouse ? 0.36 : isLab ? 0.38 : isBank ? 0.44 : 0.54,
    metalness: isRiad ? 0.02 : isPenthouse ? 0.44 : isLab ? 0.48 : isBank ? 0.34 : 0.24,
  });
  const vaultWallMat = new THREE.MeshStandardMaterial({
    color: isRiad || isBank || isLab || isPenthouse ? mapDef.theme.vaultWallColorHex : 0x1a1d3d,
    roughness: isRiad ? 0.8 : isPenthouse ? 0.32 : isLab ? 0.32 : isBank ? 0.36 : 0.44,
    metalness: isRiad ? 0.03 : isPenthouse ? 0.54 : isLab ? 0.56 : isBank ? 0.44 : 0.34,
  });
  const baseboardMat = new THREE.MeshStandardMaterial({
    color: isRiad
      ? mapDef.theme.baseboardColorHex
      : isPenthouse
        ? 0x785620
        : isBank || isLab
          ? mapDef.theme.baseboardColorHex
          : 0x0b1222,
    roughness: isRiad ? 0.68 : isPenthouse ? 0.24 : 0.38,
    metalness: isRiad ? 0.05 : isPenthouse ? 0.84 : 0.54,
  });
  const crownPrimaryMat = isRiad
    ? new THREE.MeshStandardMaterial({
        color: 0xa84a28,
        roughness: 0.72,
        metalness: 0.04,
      })
    : new THREE.MeshStandardMaterial({
        color: isPenthouse ? 0x881337 : isLab ? 0x059669 : isBank ? 0xf5c84c : 0x38bdf8,
        emissive: isPenthouse ? 0xe11d48 : isLab ? 0x059669 : isBank ? 0xd99a1e : 0x06b6d4,
        emissiveIntensity: isPenthouse ? 0.62 : isLab ? 0.78 : isBank ? 1.4 : 1.55,
        roughness: isPenthouse ? 0.42 : isLab ? 0.28 : 0.18,
        metalness: isPenthouse ? 0.22 : isLab ? 0.42 : isBank ? 0.72 : 0.18,
      });
  const crownVaultMat = isRiad
    ? new THREE.MeshStandardMaterial({
        color: 0x9a3412,
        roughness: 0.68,
        metalness: 0.06,
      })
    : new THREE.MeshStandardMaterial({
        color: isPenthouse ? 0xd97706 : isLab ? 0xbe185d : isBank ? 0xfde047 : 0xc084fc,
        emissive: isPenthouse ? 0xf59e0b : isLab ? 0xdb2777 : isBank ? 0xe5b53b : 0xa855f7,
        emissiveIntensity: isPenthouse ? 0.92 : isLab ? 0.88 : isBank ? 1.65 : 1.45,
        roughness: isPenthouse ? 0.2 : isLab ? 0.26 : 0.18,
        metalness: isPenthouse ? 0.72 : isLab ? 0.42 : isBank ? 0.78 : 0.18,
      });
  const labMidPipeMat = isLab
    ? new THREE.MeshStandardMaterial({
        color: 0xec4899,
        emissive: 0xdb2777,
        emissiveIntensity: 1.25,
        roughness: 0.2,
      })
    : null;
  const penthouseMullionMat = isPenthouse
    ? new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xb45309,
        emissiveIntensity: 0.35,
        metalness: 0.88,
        roughness: 0.2,
      })
    : null;
  const riadDadoZelligeMat = isRiad
    ? new THREE.MeshStandardMaterial({
        color: 0x0f766e,
        roughness: 0.42,
        metalness: 0.1,
      })
    : null;
  const riadArchReliefMat = isRiad
    ? new THREE.MeshStandardMaterial({
        color: 0xc29b6c,
        roughness: 0.78,
        metalness: 0.03,
      })
    : null;
  const skirtPrimaryMat = isRiad
    ? new THREE.MeshStandardMaterial({
        color: 0x4a2816,
        roughness: 0.68,
        metalness: 0.05,
      })
    : isBank
      ? new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x06b6d4,
          emissiveIntensity: 1.55,
          roughness: 0.2,
        })
      : isPenthouse
        ? new THREE.MeshStandardMaterial({
            color: 0xf59e0b,
            emissive: 0xd97706,
            emissiveIntensity: 0.95,
            metalness: 0.8,
            roughness: 0.2,
          })
        : crownPrimaryMat;
  const skirtVaultMat = isRiad
    ? riadDadoZelligeMat!
    : isBank
      ? new THREE.MeshStandardMaterial({
          color: 0x67e8f9,
          emissive: 0x22d3ee,
          emissiveIntensity: 1.7,
          roughness: 0.18,
        })
      : isPenthouse
        ? crownPrimaryMat
        : crownVaultMat;

  for (const wall of mapDef.walls) {
    if (wall.kind === 'pedestal') continue;

    // Signature Glass-Walled Central Holographic Bio-Server Core on Secret Lab
    if (isLab && wall.id === 'lab_bio_core') {
      const builtCore = buildLabBioServerCore(
        wall.x,
        wall.z,
        wall.w,
        wall.d,
        wall.h,
        enableShadows
      );
      museumGroup.add(builtCore.group);
      labCoreRingEmerald = builtCore.ringEmerald;
      labCoreRingMagenta = builtCore.ringMagenta;
      labCoreEnergyColumn = builtCore.energyColumn;
      labCoreServerLeds = builtCore.serverLeds;
      continue;
    }

    // Signature Sunken Rooftop Infinity Pool & Glass Fire-Pit on Cyber Penthouse
    if (isPenthouse && wall.id === 'penthouse_infinity_pool') {
      const builtPool = buildPenthouseInfinityPool(
        wall.x,
        wall.z,
        wall.w,
        wall.d,
        enableShadows
      );
      museumGroup.add(builtPool.group);
      penthousePoolWaterMat = builtPool.waterMat;
      penthouseFireCore = builtPool.fireCore;
      penthouseFireHalo = builtPool.fireHalo;
      continue;
    }

    // Signature Central Moroccan Marble Fountain & 4 Potted Orange Trees on Royal Riad
    if (isRiad && wall.id === 'riad_fountain') {
      const builtFountain = buildRiadCourtyardFountain(
        wall.x,
        wall.z,
        wall.w,
        wall.d,
        enableShadows
      );
      museumGroup.add(builtFountain.group);
      riadWaterMat = builtFountain.waterMat;
      riadWaterJet = builtFountain.waterJet;
      riadWaterRipple = builtFountain.waterRipple;
      continue;
    }

    const isVault = wall.kind === 'vault';
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(wall.w, wall.h, wall.d),
      isVault ? vaultWallMat : wallBodyMat
    );
    body.position.set(wall.x, wall.h * 0.5, wall.z);
    body.castShadow = enableShadows;
    body.receiveShadow = enableShadows;
    museumGroup.add(body);

    // Chamfered baseboard (dark carved Atlas cedarwood on Royal Riad)
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(wall.w + 0.08, isRiad ? 0.3 : 0.24, wall.d + 0.08),
      baseboardMat
    );
    base.position.set(wall.x, isRiad ? 0.15 : 0.12, wall.z);
    museumGroup.add(base);

    // Top crown trim (terracotta roof-tile coping on Royal Riad — ZERO neon!)
    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(wall.w + (isRiad ? 0.14 : 0.06), isRiad ? 0.14 : 0.085, wall.d + (isRiad ? 0.14 : 0.06)),
      isVault ? crownVaultMat : crownPrimaryMat
    );
    crown.position.set(wall.x, wall.h + (isRiad ? 0.05 : 0.03), wall.z);
    museumGroup.add(crown);

    // Mid-wall carved Atlas cedarwood dado rail on Royal Riad (ZERO neon!)
    if (isRiad) {
      const dadoRail = new THREE.Mesh(
        new THREE.BoxGeometry(wall.w + 0.08, 0.09, wall.d + 0.08),
        baseboardMat
      );
      dadoRail.position.set(wall.x, 1.02, wall.z);
      museumGroup.add(dadoRail);
    }

    // Mid-wall electric-magenta energy accent pipe on Secret Lab panels
    if (isLab && labMidPipeMat) {
      const midPipe = new THREE.Mesh(
        new THREE.BoxGeometry(wall.w + 0.075, 0.055, wall.d + 0.075),
        isVault ? crownPrimaryMat : labMidPipeMat
      );
      midPipe.position.set(wall.x, wall.h * 0.52, wall.z);
      museumGroup.add(midPipe);
    }

    // Lower skirting trim (emerald zellige dado tile band on Riad vault walls / dark cedar on normal walls)
    const skirt = new THREE.Mesh(
      new THREE.BoxGeometry(wall.w + 0.09, isRiad ? 0.12 : 0.045, wall.d + 0.09),
      isVault ? skirtVaultMat : skirtPrimaryMat
    );
    skirt.position.set(wall.x, isRiad ? 0.34 : 0.25, wall.z);
    museumGroup.add(skirt);

    // Architectural pilasters & Moroccan recessed arch relief plaques on longer walls
    const isHorizontal = wall.w >= wall.d;
    const span = isHorizontal ? wall.w : wall.d;
    if (span >= 3.2) {
      const count = Math.max(2, Math.floor(span / 4.2));
      for (let i = 1; i < count; i++) {
        const t = i / count - 0.5;
        const px = isHorizontal ? wall.x + t * span : wall.x;
        const pz = isHorizontal ? wall.z : wall.z + t * span;
        const pilaster = new THREE.Mesh(
          new THREE.BoxGeometry(
            isHorizontal ? (isPenthouse ? 0.14 : 0.28) : wall.w + 0.16,
            wall.h - 0.12,
            isHorizontal ? wall.d + 0.16 : isPenthouse ? 0.14 : 0.28
          ),
          isPenthouse && penthouseMullionMat ? penthouseMullionMat : baseboardMat
        );
        pilaster.position.set(px, wall.h * 0.5, pz);
        museumGroup.add(pilaster);
      }

      if (isRiad && riadArchReliefMat) {
        const relief = new THREE.Mesh(
          new THREE.BoxGeometry(
            isHorizontal ? Math.min(2.1, span * 0.38) : wall.w + 0.1,
            1.18,
            isHorizontal ? wall.d + 0.1 : Math.min(2.1, span * 0.38)
          ),
          riadArchReliefMat
        );
        relief.position.set(wall.x, 1.88, wall.z);
        museumGroup.add(relief);
      }
    }
  }

  // Translucent Panoramic Skyscraper Glass Upper Rail Accents along North & East Perimeter on Cyber Penthouse
  if (isPenthouse && penthouseMullionMat) {
    const skyGlassMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x4c1d95,
      emissiveIntensity: 0.28,
      transparent: true,
      opacity: 0.24,
      metalness: 0.25,
      roughness: 0.08,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const glassH = 0.62;
    const northGlass = new THREE.Mesh(new THREE.BoxGeometry(mapW - 0.8, glassH, 0.08), skyGlassMat);
    northGlass.position.set(0, wallH + glassH * 0.5 + 0.06, -mapD * 0.5 + 0.3);
    northGlass.renderOrder = 4;
    museumGroup.add(northGlass);

    const northCap = new THREE.Mesh(
      new THREE.BoxGeometry(mapW - 0.6, 0.06, 0.14),
      penthouseMullionMat
    );
    northCap.position.set(0, wallH + glassH + 0.09, -mapD * 0.5 + 0.3);
    museumGroup.add(northCap);

    const eastGlass = new THREE.Mesh(new THREE.BoxGeometry(0.08, glassH, mapD - 0.8), skyGlassMat);
    eastGlass.position.set(mapW * 0.5 - 0.3, wallH + glassH * 0.5 + 0.06, 0);
    eastGlass.renderOrder = 4;
    museumGroup.add(eastGlass);

    const eastCap = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.06, mapD - 0.6),
      penthouseMullionMat
    );
    eastCap.position.set(mapW * 0.5 - 0.3, wallH + glassH + 0.09, 0);
    museumGroup.add(eastCap);
  }

  // Grand Vault Archway Lintel & Dual-Axis Armored Vault Door (supports both horizontal X and vertical Z doors!)
  const doorDef = mapDef.vaultDoor;
  const isVerticalDoor = doorDef.d > doorDef.w;
  const vaultDoorAxis: 'x' | 'z' = isVerticalDoor ? 'z' : 'x';
  const doorSpan = isVerticalDoor ? doorDef.d : doorDef.w;
  const doorClosedOffset = doorSpan * 0.25;
  const doorSlideDist = doorSpan * 0.49;

  // Local +X = slide axis, local +Z = exterior approach face
  // (rotated -90 deg for West-facing Z-axis doors; rotated 180 deg on Royal Riad so SW vault faces North -Z!)
  const vaultDoorAssembly = new THREE.Group();
  vaultDoorAssembly.position.set(doorDef.x, 0, doorDef.z);
  vaultDoorAssembly.rotation.y = isVerticalDoor ? -Math.PI / 2 : isRiad ? Math.PI : 0;
  museumGroup.add(vaultDoorAssembly);

  const archLintel = new THREE.Mesh(
    new THREE.BoxGeometry(doorSpan + 0.1, 0.52, 0.68),
    isRiad ? baseboardMat : vaultWallMat
  );
  archLintel.position.set(0, wallH - 0.26, 0);
  vaultDoorAssembly.add(archLintel);

  const archGoldStrip = new THREE.Mesh(
    new THREE.BoxGeometry(doorSpan + 0.22, 0.09, 0.74),
    isRiad
      ? new THREE.MeshStandardMaterial({
          color: 0xc89b3c,
          metalness: 0.84,
          roughness: 0.26,
        })
      : new THREE.MeshStandardMaterial({
          color: isLab ? 0x34d399 : isBank ? 0xf5c84c : 0xf59e0b,
          emissive: isLab ? 0x10b981 : isBank ? 0xd99a1e : 0xd97706,
          emissiveIntensity: isLab ? 1.45 : isBank ? 1.05 : 0.75,
          metalness: isLab ? 0.45 : 0.88,
          roughness: 0.2,
        })
  );
  archGoldStrip.position.set(0, wallH - 0.52, 0);
  vaultDoorAssembly.add(archGoldStrip);

  const archTopNeon = new THREE.Mesh(
    new THREE.BoxGeometry(doorSpan + 0.16, isRiad ? 0.14 : 0.09, 0.74),
    crownVaultMat
  );
  archTopNeon.position.set(0, wallH + (isRiad ? 0.05 : 0.03), 0);
  vaultDoorAssembly.add(archTopNeon);

  // Twin Lintel Security Status LEDs / Palace Lantern Indicators (Left = Vault Lock, Right = Keypad PIN)
  const vaultDoorLedLeftMat = new THREE.MeshStandardMaterial({
    color: 0xff2a4b,
    emissive: 0xff2a4b,
    emissiveIntensity: isRiad ? 1.35 : 2.2,
    roughness: 0.14,
  });
  const vaultDoorLedRightMat = new THREE.MeshStandardMaterial({
    color: 0xff2a4b,
    emissive: 0xff2a4b,
    emissiveIntensity: isRiad ? 1.35 : 2.2,
    roughness: 0.14,
  });
  const ledPodGeo = new THREE.BoxGeometry(0.46, 0.12, 0.08);
  const ledOffsetX = Math.min(0.72, doorSpan * 0.25);
  const leftLedPod = new THREE.Mesh(ledPodGeo, vaultDoorLedLeftMat);
  leftLedPod.position.set(-ledOffsetX, wallH - 0.26, 0.36);
  vaultDoorAssembly.add(leftLedPod);

  const rightLedPod = new THREE.Mesh(ledPodGeo, vaultDoorLedRightMat);
  rightLedPod.position.set(ledOffsetX, wallH - 0.26, 0.36);
  vaultDoorAssembly.add(rightLedPod);

  // Armored 3D Double-Sliding Vault Door (Carved Atlas Cedarwood & Hammered Antique Brass on Royal Riad!)
  const doorHeight = wallH - 0.56;
  const leafWidth = doorSpan * 0.5 - 0.01;
  const doorArmorMat = new THREE.MeshStandardMaterial({
    color: isRiad ? 0x4a2816 : isPenthouse ? 0x1a0c24 : isLab ? 0x0e1a24 : isBank ? 0x0f1d3a : 0x162238,
    metalness: isRiad ? 0.06 : 0.84,
    roughness: isRiad ? 0.68 : 0.24,
  });
  const doorRibMat = new THREE.MeshStandardMaterial({
    color: isRiad ? 0xc89b3c : isPenthouse ? 0x2b1436 : isLab ? 0x182b3a : isBank ? 0x1e325c : 0x2a3b5c,
    metalness: isRiad ? 0.84 : 0.88,
    roughness: isRiad ? 0.28 : 0.2,
  });
  const doorGoldTrimMat = isRiad
    ? new THREE.MeshStandardMaterial({
        color: 0xd4a23c,
        metalness: 0.86,
        roughness: 0.24,
      })
    : new THREE.MeshStandardMaterial({
        color: isPenthouse ? 0xf59e0b : isLab ? 0x34d399 : isBank ? 0xf5c84c : 0xf59e0b,
        emissive: isPenthouse ? 0xd97706 : isLab ? 0x10b981 : isBank ? 0xb47b12 : 0x92400e,
        emissiveIntensity: isPenthouse ? 0.72 : isLab ? 0.95 : isBank ? 0.55 : 0.35,
        metalness: isLab ? 0.5 : 0.9,
        roughness: 0.18,
      });
  const vaultDoorLockBarLeftMat = new THREE.MeshStandardMaterial({
    color: 0xff2a4b,
    emissive: 0xff1e4d,
    emissiveIntensity: isRiad ? 1.15 : 2.1,
    roughness: 0.15,
  });
  const vaultDoorLockBarRightMat = new THREE.MeshStandardMaterial({
    color: 0xff2a4b,
    emissive: 0xff1e4d,
    emissiveIntensity: isRiad ? 1.15 : 2.1,
    roughness: 0.15,
  });

  // Glowing floor threshold beacon under the vertical Secret Lab vault door (turns red -> emerald green when open!)
  if (isLab) {
    const thresholdPlate = new THREE.Mesh(
      new THREE.BoxGeometry(doorSpan - 0.1, 0.03, 0.64),
      doorArmorMat
    );
    thresholdPlate.position.set(0, 0.015, 0);
    vaultDoorAssembly.add(thresholdPlate);

    const thresholdGlow = new THREE.Mesh(
      new THREE.BoxGeometry(doorSpan - 0.24, 0.035, 0.14),
      vaultDoorLockBarLeftMat
    );
    thresholdGlow.position.set(0, 0.024, 0);
    vaultDoorAssembly.add(thresholdGlow);
  }

  const buildVaultDoorLeaf = (
    side: -1 | 1,
    lockBarMat: THREE.MeshStandardMaterial
  ): THREE.Group => {
    const leaf = new THREE.Group();
    leaf.position.set(side * doorClosedOffset, 0, 0);

    const slab = new THREE.Mesh(new THREE.BoxGeometry(leafWidth, doorHeight, 0.32), doorArmorMat);
    slab.position.y = doorHeight * 0.5;
    slab.castShadow = enableShadows;
    slab.receiveShadow = enableShadows;
    leaf.add(slab);

    // Horizontal recessed armor ribs (or hammered brass palace door straps + ornamental brass studs on Royal Riad)
    for (const ry of [0.56, 1.32, 2.08]) {
      const rib = new THREE.Mesh(
        new THREE.BoxGeometry(leafWidth - 0.12, isRiad ? 0.1 : 0.13, 0.37),
        doorRibMat
      );
      rib.position.y = ry;
      leaf.add(rib);

      if (isRiad) {
        for (const sx of [-0.32, 0, 0.32]) {
          const stud = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), doorGoldTrimMat);
          stud.position.set(sx, ry, 0.19);
          leaf.add(stud);
        }
      }
    }

    // Accent frame strip (hammered brass on Royal Riad; emerald on Secret Lab; gold on Museum & Bank)
    const goldBand = new THREE.Mesh(
      new THREE.BoxGeometry(leafWidth - 0.08, 0.06, 0.38),
      doorGoldTrimMat
    );
    goldBand.position.y = doorHeight - 0.16;
    leaf.add(goldBand);

    if (isBank || isLab || isRiad) {
      const lowerBand = new THREE.Mesh(
        new THREE.BoxGeometry(leafWidth - 0.08, 0.06, 0.38),
        doorGoldTrimMat
      );
      lowerBand.position.y = 0.24;
      leaf.add(lowerBand);
    }

    // Vertical lock-seam indicator bar along the inner meeting edge
    const innerEdgeX = -side * (leafWidth * 0.5 - 0.05);
    const lockBar = new THREE.Mesh(
      new THREE.BoxGeometry(isRiad ? 0.06 : 0.08, doorHeight - 0.32, 0.39),
      lockBarMat
    );
    lockBar.position.set(innerEdgeX, doorHeight * 0.5, 0);
    leaf.add(lockBar);

    return leaf;
  };

  const vaultDoorLeft = buildVaultDoorLeaf(-1, vaultDoorLockBarLeftMat);
  const vaultDoorRight = buildVaultDoorLeaf(1, vaultDoorLockBarRightMat);
  vaultDoorAssembly.add(vaultDoorLeft, vaultDoorRight);

  // 4. Non-Blocking Architectural Props (Museum Stanchions/Displays vs Cyber Bank Pillars/Bullion vs Secret Lab Cryo Pods & Ribbed Corner Pilasters)
  if (isBank) {
    // Sculpted 24K-gold fluted corner & portal architectural pillars
    const pillarPositions: Array<[number, number, number]> = [
      [-11.0, -8.0, wallH],
      [11.0, -8.0, wallH],
      [-11.0, 8.0, wallH],
      [11.0, 8.0, wallH],
      [-4.5, -2.7, wallH],
      [4.5, -2.7, wallH],
      [-1.55, 3.2, 2.75],
      [1.55, 3.2, 2.75],
    ];
    for (const [px, pz, ph] of pillarPositions) {
      museumGroup.add(buildGoldFlutedPillar(px, pz, ph));
    }

    // Gleaming 24K-gold bullion display stacks tucked cleanly inside non-blocking NW & NE alcoves
    museumGroup.add(buildGoldBullionStack(-3.15, -7.45, enableShadows));
    museumGroup.add(buildGoldBullionStack(3.15, -7.45, enableShadows));
    museumGroup.add(buildGoldBullionStack(-10.5, -7.55, enableShadows));
    museumGroup.add(buildGoldBullionStack(10.5, -7.55, enableShadows));
  } else if (isLab) {
    // Dark metallic ribbed corner pilasters at all 4 room corners + vault corner
    const ribPilasterMat = new THREE.MeshStandardMaterial({
      color: 0x11202c,
      metalness: 0.78,
      roughness: 0.28,
    });
    const ribCornerGeo = new THREE.BoxGeometry(0.54, wallH, 0.54);
    const ribCorners: Array<[number, number]> = [
      [-11.2, -8.2],
      [11.2, -8.2],
      [-11.2, 8.2],
      [11.2, 8.2],
      [4.8, 1.2],
    ];
    for (const [cx, cz] of ribCorners) {
      const col = new THREE.Mesh(ribCornerGeo, ribPilasterMat);
      col.position.set(cx, wallH * 0.5, cz);
      museumGroup.add(col);
    }

    // 4 Glowing Bio-Containment Cryo Pods tucked cleanly into non-blocking wall corners
    labCryoCores = [];
    const cryoPositions: Array<[number, number]> = [
      [10.7, -8.0],
      [10.7, 7.8],
      [10.7, 2.0],
      [-10.8, 8.0],
    ];
    for (const [px, pz] of cryoPositions) {
      const pod = buildLabCryoPod(px, pz, enableShadows);
      museumGroup.add(pod.group);
      labCryoCores.push(pod.crystalCore);
    }

    // Softly pulsing emerald corner beacon posts framing the NW Decontamination Extraction Pad
    labExitBeacons = [];
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x111f2b,
      metalness: 0.75,
      roughness: 0.3,
    });
    const beaconPositions: Array<[number, number]> = [
      [-10.85, -7.85],
      [-7.95, -7.85],
      [-10.85, -5.35],
      [-7.95, -5.35],
    ];
    for (const [bx, bz] of beaconPositions) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.72, 8), postMat);
      post.position.set(bx, 0.36, bz);
      museumGroup.add(post);

      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 8, 8),
        new THREE.MeshStandardMaterial({
          color: 0x6ee7b7,
          emissive: 0x10b981,
          emissiveIntensity: 2.0,
          roughness: 0.12,
        })
      );
      lamp.position.set(bx, 0.78, bz);
      museumGroup.add(lamp);
      labExitBeacons.push(lamp);
    }
  } else if (isPenthouse) {
    // Two slender brushed-gold marble corner plinths tucked cleanly into the back corners of the NW Master Vault
    museumGroup.add(buildGoldFlutedPillar(-10.9, -7.9, wallH));
    museumGroup.add(buildGoldFlutedPillar(-4.8, -7.9, wallH));

    // SW VIP Velvet Lounge Corner tucked cleanly behind the laser_box area
    museumGroup.add(buildPenthouseVipLounge(enableShadows));

    // Luminous Rose-Gold Holographic Artwork Plaque flush on the South face of the Central Gallery Art Wall
    museumGroup.add(buildPenthouseHoloArtwork());
  } else if (isRiad) {
    // 4 Carved Atlas Cedarwood Palace Corner Columns
    const cornerColGeo = new THREE.BoxGeometry(0.56, wallH, 0.56);
    for (const [cx, cz] of [
      [-11.18, -8.18],
      [11.18, -8.18],
      [-11.18, 8.18],
      [11.18, 8.18],
    ] as Array<[number, number]>) {
      const col = new THREE.Mesh(cornerColGeo, baseboardMat);
      col.position.set(cx, wallH * 0.5, cz);
      museumGroup.add(col);
    }

    // 6 Pierced Antique-Brass Moroccan Wall Lanterns ("Fanous") around courtyard walls
    riadLanternFlames = [];
    const lanternDefs: Array<[number, number, number]> = [
      [-4.2, -8.38, 0], // North wall west of keypad (faces South +Z)
      [4.2, -8.38, 0], // North wall east of keypad (faces South +Z)
      [-11.38, -2.4, Math.PI / 2], // West wall (faces East +X)
      [11.38, -1.6, -Math.PI / 2], // East wall (faces West -X)
      [-4.18, 5.6, -Math.PI / 2], // SW Vault East wall interior/courtyard side (faces West -X)
      [4.2, 8.38, Math.PI], // South wall near SE Garden (faces North -Z)
    ];
    for (const [lx, lz, yaw] of lanternDefs) {
      const builtLantern = buildRiadBrassLantern(lx, lz, yaw);
      museumGroup.add(builtLantern.group);
      riadLanternFlames.push(builtLantern.flameMesh);
    }

    // NE Tea Salon Corner: Plush Moroccan Leather Poufs & Hammered-Brass Mint-Tea Tray Table
    museumGroup.add(buildRiadTeaSalonCorner(enableShadows));
  } else {
    museumGroup.add(buildVelvetStanchion(-3.6, 5.2, -3.6, 7.6));
    museumGroup.add(buildVelvetStanchion(-3.6, 7.6));
    museumGroup.add(buildVelvetStanchion(3.6, 5.2, 3.6, 7.6));
    museumGroup.add(buildVelvetStanchion(3.6, 7.6));

    museumGroup.add(buildSideGlassDisplay(-10.2, -7.2, 0xf59e0b));
    museumGroup.add(buildSideGlassDisplay(10.2, -7.2, 0x10b981));
    museumGroup.add(buildSideGlassDisplay(10.2, 6.8, 0xe879f9));
    museumGroup.add(buildSideGlassDisplay(-10.2, 6.8, 0x38bdf8));
  }

  // 5. Extraction Zone Pad (Emerald-Green Glowing Pad on Cyber Maps OR Ornate Moroccan Star Medallion on Royal Riad)
  const exitZone = mapDef.exitZone;
  const exitGroup = new THREE.Group();
  exitGroup.position.set(exitZone.x, 0, exitZone.z);
  museumGroup.add(exitGroup);

  const riadMedallionTex = isRiad ? createRiadStarMedallionTexture() : null;
  const emeraldPadMat = new THREE.MeshStandardMaterial({
    ...(riadMedallionTex ? { map: riadMedallionTex } : {}),
    color: isRiad ? 0xffffff : 0x05382b,
    emissive: isRiad ? 0x0f766e : 0x059669,
    emissiveIntensity: isRiad ? 0.16 : 0.24,
    roughness: isRiad ? 0.44 : 0.32,
    metalness: isRiad ? 0.12 : 0.28,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const exitPad = new THREE.Mesh(new THREE.PlaneGeometry(exitZone.w, exitZone.d), emeraldPadMat);
  exitPad.rotation.x = -Math.PI / 2;
  exitPad.position.y = 0.015;
  exitGroup.add(exitPad);

  const emeraldNeonMat = isRiad
    ? new THREE.MeshStandardMaterial({
        color: 0xd4a23c,
        emissive: 0x0f766e,
        emissiveIntensity: 0.32,
        roughness: 0.32,
        metalness: 0.78,
      })
    : new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: 0x10b981,
        emissiveIntensity: 1.85,
        roughness: 0.15,
      });
  const hw = exitZone.w * 0.5;
  const hd = exitZone.d * 0.5;
  const frameBars: Array<[number, number, number, number]> = [
    [0, -hd, exitZone.w + 0.1, 0.09],
    [0, hd, exitZone.w + 0.1, 0.09],
    [-hw, 0, 0.09, exitZone.d + 0.1],
    [hw, 0, 0.09, exitZone.d + 0.1],
  ];
  for (const [bx, bz, bw, bd] of frameBars) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.05, bd), emeraldNeonMat);
    bar.position.set(bx, 0.03, bz);
    exitGroup.add(bar);
  }

  // Animated Double-Chevron Arrows (standard maps), Helipad 'H' (Penthouse), OR 4 Garden Brass Lantern Bollards (Royal Riad)
  const exitChevrons: THREE.Mesh[] = [];
  if (isRiad) {
    // 4 Antique-Brass Moroccan Garden Floor Lanterns framing the Star Mosaic Extraction Pad
    const gardenBrassMat = new THREE.MeshStandardMaterial({
      color: 0xb98a2f,
      metalness: 0.84,
      roughness: 0.28,
    });
    const cornerOffs: Array<[number, number]> = [
      [-hw + 0.06, -hd + 0.06],
      [hw - 0.06, -hd + 0.06],
      [-hw + 0.06, hd - 0.06],
      [hw - 0.06, hd - 0.06],
    ];
    for (const [bx, bz] of cornerOffs) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.14, 6), gardenBrassMat);
      base.position.set(bx, 0.07, bz);
      exitGroup.add(base);

      const glassMat = new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0.92,
      });
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.24, 6), glassMat);
      glass.position.set(bx, 0.26, bz);
      exitGroup.add(glass);
      exitChevrons.push(glass);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.14, 6), gardenBrassMat);
      cap.position.set(bx, 0.45, bz);
      exitGroup.add(cap);
    }
  } else if (isPenthouse) {
    const heliGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.45,
      roughness: 0.18,
      metalness: 0.65,
      polygonOffset: true,
      polygonOffsetFactor: -4,
    });
    const heliRingOuter = new THREE.Mesh(new THREE.RingGeometry(0.96, 1.12, 32), heliGoldMat);
    heliRingOuter.rotation.x = -Math.PI / 2;
    heliRingOuter.position.y = 0.048;
    heliRingOuter.renderOrder = 2;
    exitGroup.add(heliRingOuter);

    const heliRingInnerMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 1.7,
      roughness: 0.16,
      polygonOffset: true,
      polygonOffsetFactor: -4,
    });
    const heliRingInner = new THREE.Mesh(
      new THREE.RingGeometry(0.76, 0.86, 32),
      heliRingInnerMat
    );
    heliRingInner.rotation.x = -Math.PI / 2;
    heliRingInner.position.y = 0.052;
    heliRingInner.renderOrder = 2;
    exitGroup.add(heliRingInner);

    // Procedural Glowing 3D Helipad 'H' Landing Bars (raised cleanly above emerald pad polygonOffset)
    const hBarMat = new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.96,
      polygonOffset: true,
      polygonOffsetFactor: -5,
    });
    const hLeft = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.035, 1.02), hBarMat);
    hLeft.position.set(-0.32, 0.058, 0);
    hLeft.renderOrder = 3;
    exitGroup.add(hLeft);
    exitChevrons.push(hLeft);

    const hRight = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.035, 1.02), hBarMat.clone());
    hRight.position.set(0.32, 0.058, 0);
    hRight.renderOrder = 3;
    exitGroup.add(hRight);
    exitChevrons.push(hRight);

    const hCross = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.035, 0.18), hBarMat.clone());
    hCross.position.set(0, 0.06, 0);
    hCross.renderOrder = 3;
    exitGroup.add(hCross);
    exitChevrons.push(hCross);

    // 4 Corner Rooftop Aviation Beacon Lights framing the NE Helipad
    penthouseHelipadBeacons = [];
    const bollardMat = new THREE.MeshStandardMaterial({
      color: 0x24122a,
      metalness: 0.8,
      roughness: 0.25,
    });
    const cornerOffs: Array<[number, number]> = [
      [-hw + 0.06, -hd + 0.06],
      [hw - 0.06, -hd + 0.06],
      [-hw + 0.06, hd - 0.06],
      [hw - 0.06, hd - 0.06],
    ];
    for (const [bx, bz] of cornerOffs) {
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 0.42, 8), bollardMat);
      bollard.position.set(bx, 0.21, bz);
      exitGroup.add(bollard);

      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 8, 8),
        new THREE.MeshStandardMaterial({
          color: 0xfde68a,
          emissive: 0xf59e0b,
          emissiveIntensity: 2.1,
          roughness: 0.12,
        })
      );
      beacon.position.set(bx, 0.46, bz);
      exitGroup.add(beacon);
      penthouseHelipadBeacons.push(beacon);
    }
  } else {
    const chevronShape = new THREE.Shape();
    chevronShape.moveTo(-0.75, 0.22);
    chevronShape.lineTo(0, -0.32);
    chevronShape.lineTo(0.75, 0.22);
    chevronShape.lineTo(0.55, 0.34);
    chevronShape.lineTo(0, -0.06);
    chevronShape.lineTo(-0.55, 0.34);
    chevronShape.closePath();
    const chevronGeo = new THREE.ShapeGeometry(chevronShape);

    for (let i = 0; i < 2; i++) {
      const chevronMat = new THREE.MeshBasicMaterial({
        color: 0xd1fae5,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
      });
      const chev = new THREE.Mesh(chevronGeo, chevronMat);
      chev.rotation.x = -Math.PI / 2;
      chev.position.set(0, 0.036, -0.35 + i * 0.65);
      exitGroup.add(chev);
      exitChevrons.push(chev);
    }
  }

  // Subtle vertical translucent extraction mist (soft warm amber-emerald on Royal Riad; neon emerald on cyber maps)
  const exitCurtains: THREE.Mesh[] = [];
  const curtainMat = new THREE.MeshBasicMaterial({
    color: isRiad ? 0xfbbf24 : 0x10b981,
    transparent: true,
    opacity: isRiad ? 0.08 : 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (const sx of [-hw, hw]) {
    const curtain = new THREE.Mesh(new THREE.PlaneGeometry(exitZone.d, isRiad ? 0.9 : 1.35), curtainMat.clone());
    curtain.rotation.y = Math.PI / 2;
    curtain.position.set(sx, isRiad ? 0.45 : 0.68, 0);
    curtain.renderOrder = 4;
    exitGroup.add(curtain);
    exitCurtains.push(curtain);
  }

  // 6. Build & Place All 4 High-Detail Composite Interactive Stations
  const laserBuilt = buildLaserBoxStation();
  const keypadBuilt = buildKeypadStation();
  const vaultBuilt = buildVaultLockStation();
  const diamondBuilt = buildDiamondCaseStation();

  // Ground wall-offset stations with sleek armored backing struts on Bank, Secret Lab & Cyber Penthouse
  if (isBank) {
    const strut = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 1.48, 0.42),
      new THREE.MeshStandardMaterial({
        color: 0x0c1730,
        metalness: 0.72,
        roughness: 0.3,
      })
    );
    strut.position.set(0, 0.74, -0.22);
    vaultBuilt.group.add(strut);
  } else if (isLab) {
    const labStrutMat = new THREE.MeshStandardMaterial({
      color: 0x0e1c26,
      metalness: 0.76,
      roughness: 0.28,
    });
    // Ground laser_box (-2.2, -3.0) back to Central Bio-Server Core North face (-2.6)
    const laserStrut = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.52, 0.38), labStrutMat);
    laserStrut.position.set(0, 1.48, -0.22);
    laserBuilt.group.add(laserStrut);

    // Ground keypad (+10.9, -6.2) back to East wall (+11.4)
    const keypadStrut = new THREE.Mesh(new THREE.BoxGeometry(0.74, 1.38, 0.46), labStrutMat);
    keypadStrut.position.set(0, 1.4, -0.25);
    keypadBuilt.group.add(keypadStrut);

    // Ground vault_lock (+4.2, +2.3) back to Vault West Front-Top Wall (+4.5)
    const lockStrut = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.42, 0.28), labStrutMat);
    lockStrut.position.set(0, 1.4, -0.16);
    vaultBuilt.group.add(lockStrut);
  } else if (isPenthouse) {
    const phStrutMat = new THREE.MeshStandardMaterial({
      color: 0x20102a,
      metalness: 0.76,
      roughness: 0.26,
    });
    // Ground laser_box (-11.1, +5.8) flush back to West perimeter (-11.4)
    const laserStrut = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.52, 0.32), phStrutMat);
    laserStrut.position.set(0, 1.48, -0.18);
    laserBuilt.group.add(laserStrut);

    // Ground keypad (+0.8, -5.6) flush back to Central Gallery Art Wall north face (-5.3)
    const keypadStrut = new THREE.Mesh(new THREE.BoxGeometry(0.74, 1.38, 0.32), phStrutMat);
    keypadStrut.position.set(0, 1.4, -0.18);
    keypadBuilt.group.add(keypadStrut);

    // Ground vault_lock (-10.4, -1.1) flush back to NW Vault South-Left Wall (-1.4)
    const lockStrut = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.42, 0.32), phStrutMat);
    lockStrut.position.set(0, 1.4, -0.18);
    vaultBuilt.group.add(lockStrut);
  } else if (isRiad) {
    // Carved Atlas cedarwood wall backing frames grounding all 3 wall stations cleanly on tadelakt walls
    const cedarStrutMat = new THREE.MeshStandardMaterial({
      color: 0x5a351e,
      metalness: 0.06,
      roughness: 0.68,
    });
    const laserStrut = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.56, 0.44), cedarStrutMat);
    laserStrut.position.set(0, 1.48, -0.24);
    laserBuilt.group.add(laserStrut);

    const keypadStrut = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.42, 0.44), cedarStrutMat);
    keypadStrut.position.set(0, 1.4, -0.24);
    keypadBuilt.group.add(keypadStrut);

    const lockStrut = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.46, 0.44), cedarStrutMat);
    lockStrut.position.set(0, 1.4, -0.24);
    vaultBuilt.group.add(lockStrut);
  }

  const stationGroups: Record<OneBodyStationId, THREE.Group> = {
    laser_box: laserBuilt.group,
    keypad: keypadBuilt.group,
    vault_lock: vaultBuilt.group,
    diamond_case: diamondBuilt.group,
  };

  for (const def of mapDef.stations) {
    const grp = stationGroups[def.id];
    grp.position.set(def.x, 0, def.z);
    grp.rotation.y = def.rotationY;
    museumGroup.add(grp);
  }

  // 7. Slowly Drifting 3D Dust Particles / Warm Golden Palace Motes (halved on mobile GPUs for 60fps)
  const dustCount = isMobileGpu ? 55 : 110;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustBasePositions = new Float32Array(dustCount * 3);
  const dustColors = new Float32Array(dustCount * 3);
  const palette =
    isRiad || isBank || isLab || isPenthouse
      ? mapDef.theme.dustPalette.map((hex) => new THREE.Color(hex))
      : [
          new THREE.Color(0x38bdf8),
          new THREE.Color(0xc084fc),
          new THREE.Color(0x34d399),
          new THREE.Color(0xfbbf24),
        ];

  for (let i = 0; i < dustCount; i++) {
    // Deterministic pseudo-random distribution for clean, consistent aesthetics
    const rx = Math.sin(i * 12.9898) * 43758.5453;
    const rz = Math.sin(i * 78.233 + 1.3) * 28461.231;
    const ry = Math.sin(i * 45.164 + 2.7) * 19283.71;
    const fx = (rx - Math.floor(rx) - 0.5) * (mapW - 2.2);
    const fz = (rz - Math.floor(rz) - 0.5) * (mapD - 2.2);
    const fy = 0.45 + (ry - Math.floor(ry)) * 3.2;

    dustPositions[i * 3] = fx;
    dustPositions[i * 3 + 1] = fy;
    dustPositions[i * 3 + 2] = fz;
    dustBasePositions[i * 3] = fx;
    dustBasePositions[i * 3 + 1] = fy;
    dustBasePositions[i * 3 + 2] = fz;

    const c = palette[i % palette.length];
    dustColors[i * 3] = c.r;
    dustColors[i * 3 + 1] = c.g;
    dustColors[i * 3 + 2] = c.b;
  }

  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  dustGeo.setAttribute('color', new THREE.BufferAttribute(dustColors, 3));
  const dustTex = createDustSpriteTexture();
  const dustMat = new THREE.PointsMaterial({
    size: isRiad ? 0.2 : 0.24,
    map: dustTex,
    vertexColors: true,
    transparent: true,
    opacity: isRiad ? 0.5 : 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  museumGroup.add(dustPoints);

  return {
    museumGroup,
    diamondVisualGroup: diamondBuilt.diamondVisualGroup,
    diamondVitrineGroup: diamondBuilt.diamondVitrineGroup,
    diamondVitrineGlassMat: diamondBuilt.diamondVitrineGlassMat,
    diamondOuter: diamondBuilt.diamondOuter,
    diamondInner: diamondBuilt.diamondInner,
    diamondHaloA: diamondBuilt.diamondHaloA,
    diamondHaloB: diamondBuilt.diamondHaloB,
    vaultWheel: vaultBuilt.wheel,
    vaultLockGlowMat: vaultBuilt.glowMat,
    vaultDoorLeft,
    vaultDoorRight,
    vaultDoorAxis,
    vaultDoorClosedOffset: doorClosedOffset,
    vaultDoorSlideDist: doorSlideDist,
    vaultDoorLockBarLeftMat,
    vaultDoorLockBarRightMat,
    vaultDoorLedLeftMat,
    vaultDoorLedRightMat,
    laserLeds: laserBuilt.leds,
    keypadLockLed: keypadBuilt.lockLed,
    exitPadMat: emeraldPadMat,
    exitNeonMat: emeraldNeonMat,
    exitChevrons,
    exitCurtains,
    dustPoints,
    dustBasePositions,
    stationGroups,
    labCoreRingEmerald,
    labCoreRingMagenta,
    labCoreEnergyColumn,
    labCoreServerLeds,
    labCryoCores,
    labExitBeacons,
    penthousePoolWaterMat,
    penthouseFireCore,
    penthouseFireHalo,
    penthouseHelipadBeacons,
    riadWaterMat,
    riadWaterJet,
    riadWaterRipple,
    riadLanternFlames,
  };
}

/**
 * Builds the expressive low-poly 3D Secret Agent with tactical stealth suit,
 * tri-lens glowing neon-cyan NVG visor, articulated limbs, blind-mode hologram swap,
 * pulsing sonar rings, directional arrow, and 3D crimson wall-bump shockwave arc.
 */
export function buildAgentRig(enableShadows: boolean): AgentRigRefs {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Normal stealth suit materials
  const suitMat = new THREE.MeshStandardMaterial({
    color: 0x162033,
    roughness: 0.42,
    metalness: 0.35,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x24334d,
    roughness: 0.32,
    metalness: 0.58,
  });
  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 2.1,
    roughness: 0.12,
  });
  const skinMaskMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.5,
    metalness: 0.2,
  });

  // Holographic blind-mode materials (luminous neon-cyan silhouette in pitch-black void)
  const holoCoreMat = new THREE.MeshStandardMaterial({
    color: 0x0c4a6e,
    emissive: 0x00d8ff,
    emissiveIntensity: 0.95,
    roughness: 0.2,
    metalness: 0.4,
  });
  const holoTrimMat = new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x22d3ee,
    emissiveIntensity: 2.4,
    roughness: 0.1,
  });

  const swappableSuitMeshes: Array<{ mesh: THREE.Mesh; normal: THREE.Material; holo: THREE.Material }> = [];

  const registerMesh = (mesh: THREE.Mesh, normal: THREE.Material, holo: THREE.Material) => {
    mesh.castShadow = enableShadows;
    swappableSuitMeshes.push({ mesh, normal, holo });
    return mesh;
  };

  // --- Torso ---
  const torso = registerMesh(
    new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.56, 0.28), suitMat),
    suitMat,
    holoCoreMat
  );
  torso.position.y = 0.98;
  bodyPivot.add(torso);

  // Sculpted tactical chest harness & shoulders
  const chestPlate = registerMesh(
    new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.24, 0.31), armorMat),
    armorMat,
    holoTrimMat
  );
  chestPlate.position.y = 1.12;
  bodyPivot.add(chestPlate);

  // Glowing cyan spine & collar piping
  const spineStrip = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.46, 0.045), cyanGlowMat);
  spineStrip.position.set(0, 1.0, -0.155);
  bodyPivot.add(spineStrip);

  const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.024, 8, 16), cyanGlowMat);
  collarRing.rotation.x = Math.PI / 2;
  collarRing.position.y = 1.29;
  bodyPivot.add(collarRing);

  // Carried Stolen Diamond Pack (hidden until agent steals the Hero Diamond from the Vault!)
  const carriedDiamond = new THREE.Group();
  carriedDiamond.position.set(0, 1.36, -0.34);
  carriedDiamond.visible = false;
  const carriedCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24, 0),
    new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.5,
      metalness: 0.25,
      roughness: 0.08,
      flatShading: true,
    })
  );
  carriedCore.scale.set(1, 1.32, 1);
  carriedDiamond.add(carriedCore);
  const carriedWire = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.26, 0),
    new THREE.MeshBasicMaterial({ color: 0xf0f9ff, wireframe: true })
  );
  carriedWire.scale.set(1, 1.32, 1);
  carriedDiamond.add(carriedWire);
  const carriedRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.018, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0x34d399 })
  );
  carriedRing.rotation.x = Math.PI / 2;
  carriedDiamond.add(carriedRing);
  bodyPivot.add(carriedDiamond);

  // Utility belt
  const belt = registerMesh(
    new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.31), armorMat),
    armorMat,
    holoTrimMat
  );
  belt.position.y = 0.72;
  bodyPivot.add(belt);

  // --- Head & Iconic Tri-Lens Glowing NVG Goggles ---
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.46;
  bodyPivot.add(headGroup);

  const head = registerMesh(
    new THREE.Mesh(new THREE.DodecahedronGeometry(0.21, 0), skinMaskMat),
    skinMaskMat,
    holoCoreMat
  );
  headGroup.add(head);

  // Stealth hood / visor crown
  const visorBand = registerMesh(
    new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.11, 0.22), armorMat),
    armorMat,
    holoTrimMat
  );
  visorBand.position.set(0, 0.02, 0.08);
  headGroup.add(visorBand);

  // Tri-lens glowing neon-cyan night-vision goggles (+Z is agent forward!)
  const lensGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.09, 10);
  const lensOffsets: Array<[number, number, number]> = [
    [-0.085, 0.015, 0.21],
    [0.085, 0.015, 0.21],
    [0, 0.075, 0.2],
  ];
  for (const [lx, ly, lz] of lensOffsets) {
    const housing = registerMesh(
      new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.075, 10), armorMat),
      armorMat,
      holoTrimMat
    );
    housing.rotation.x = Math.PI / 2;
    housing.position.set(lx, ly, lz - 0.015);
    headGroup.add(housing);

    const optic = new THREE.Mesh(lensGeo, cyanGlowMat);
    optic.rotation.x = Math.PI / 2;
    optic.position.set(lx, ly, lz + 0.008);
    headGroup.add(optic);
  }

  // --- Articulated Arms ---
  const createArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.33, 1.2, 0);

    const upper = registerMesh(
      new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.14), suitMat),
      suitMat,
      holoCoreMat
    );
    upper.position.y = -0.2;
    arm.add(upper);

    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.05, 0.155), cyanGlowMat);
    cuff.position.y = -0.37;
    arm.add(cuff);

    const glove = registerMesh(
      new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.13, 0.155), armorMat),
      armorMat,
      holoTrimMat
    );
    glove.position.y = -0.45;
    arm.add(glove);

    return arm;
  };
  const leftArm = createArm(-1);
  const rightArm = createArm(1);
  bodyPivot.add(leftArm, rightArm);

  // --- Articulated Legs (grounded cleanly at y = 0) ---
  const createLeg = (side: -1 | 1): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.14, 0.68, 0);

    const limb = registerMesh(
      new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 0.17), suitMat),
      suitMat,
      holoCoreMat
    );
    limb.position.y = -0.28;
    leg.add(limb);

    const boot = registerMesh(
      new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.24), armorMat),
      armorMat,
      holoTrimMat
    );
    boot.position.set(0, -0.61, 0.035);
    leg.add(boot);

    return leg;
  };
  const leftLeg = createLeg(-1);
  const rightLeg = createLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  // --- Soft Ground Tactical Locator Ring (visible in Eyes & Legs) ---
  const locatorRing = new THREE.Mesh(
    new THREE.RingGeometry(0.46, 0.57, 28),
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    })
  );
  locatorRing.rotation.x = -Math.PI / 2;
  locatorRing.position.y = 0.025;
  root.add(locatorRing);

  // --- Blind Mode ("Les Jambes") Floor Sonar & Directional Arrow Rig ---
  const blindRig = new THREE.Group();
  blindRig.visible = false;
  root.add(blindRig);

  const sonarRingA = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 0.78, 40),
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    })
  );
  sonarRingA.rotation.x = -Math.PI / 2;
  sonarRingA.position.y = 0.02;
  blindRig.add(sonarRingA);

  const sonarRingB = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 0.77, 40),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    })
  );
  sonarRingB.rotation.x = -Math.PI / 2;
  sonarRingB.position.y = 0.018;
  blindRig.add(sonarRingB);

  // Crisp glowing directional arrow at agent's feet pointing along local +Z (agent forward)
  const directionArrow = new THREE.Group();
  directionArrow.position.set(0, 0.04, 0.92);
  const arrowShape = new THREE.Shape();
  arrowShape.moveTo(0, 0.34);
  arrowShape.lineTo(0.26, -0.14);
  arrowShape.lineTo(0, -0.02);
  arrowShape.lineTo(-0.26, -0.14);
  arrowShape.closePath();
  const arrowMesh = new THREE.Mesh(
    new THREE.ShapeGeometry(arrowShape),
    new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      side: THREE.DoubleSide,
    })
  );
  arrowMesh.rotation.x = Math.PI / 2;
  directionArrow.add(arrowMesh);
  blindRig.add(directionArrow);

  // --- 3D Crimson Wall-Bump Shockwave Arc (oriented in world-space relative to root) ---
  const bumpArcGroup = new THREE.Group();
  bumpArcGroup.visible = false;
  root.add(bumpArcGroup);

  const bumpArcMat = new THREE.MeshBasicMaterial({
    color: 0xff2a4b,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Curved vertical shield-wave + floor impact arc along local +Z side of bumpArcGroup
  const wallWave = new THREE.Mesh(
    new THREE.CylinderGeometry(0.78, 0.78, 1.35, 16, 1, true, -Math.PI * 0.32, Math.PI * 0.64),
    bumpArcMat
  );
  wallWave.position.y = 0.85;
  bumpArcGroup.add(wallWave);

  const floorWave = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.96, 20, 1, -Math.PI / 2 - Math.PI * 0.34, Math.PI * 0.68),
    bumpArcMat
  );
  floorWave.rotation.x = -Math.PI / 2;
  floorWave.position.y = 0.05;
  bumpArcGroup.add(floorWave);

  const setBlindHologramMode = (enabled: boolean) => {
    for (const item of swappableSuitMeshes) {
      item.mesh.material = enabled ? item.holo : item.normal;
    }
    blindRig.visible = enabled;
  };

  return {
    root,
    bodyPivot,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    headGroup,
    carriedDiamond,
    locatorRing,
    blindRig,
    sonarRingA,
    sonarRingB,
    directionArrow,
    bumpArcGroup,
    bumpArcMat,
    setBlindHologramMode,
  };
}

/**
 * Stylized 3D neon-trimmed gloved hands rig shown in "Les Mains" when no station is in range.
 */
export function buildFirstPersonHandsRig(): FirstPersonHandsRefs {
  const root = new THREE.Group();
  root.visible = false;

  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x151e30,
    roughness: 0.42,
    metalness: 0.38,
  });
  const knuckleMat = new THREE.MeshStandardMaterial({
    color: 0x26354f,
    roughness: 0.28,
    metalness: 0.62,
  });
  const cyanNeon = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.9,
    roughness: 0.15,
  });

  const buildHand = (side: -1 | 1): THREE.Group => {
    const hand = new THREE.Group();

    // Forearm sleeve
    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.46), gloveMat);
    forearm.position.set(0, -0.02, 0.28);
    hand.add(forearm);

    // Glowing cyan wrist cuff ring
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.135, 0.045), cyanNeon);
    cuff.position.set(0, -0.015, 0.08);
    hand.add(cuff);

    // Sculpted palm
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.075, 0.19), gloveMat);
    palm.position.set(0, 0, -0.04);
    hand.add(palm);

    // Armored knuckle guard with glowing cyan edge
    const knuckleBar = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.032, 0.05), knuckleMat);
    knuckleBar.position.set(0, 0.038, -0.11);
    hand.add(knuckleBar);

    const knuckleStrip = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.015, 0.018), cyanNeon);
    knuckleStrip.position.set(0, 0.055, -0.115);
    hand.add(knuckleStrip);

    // 4 slightly curled articulated fingers
    for (let f = 0; f < 4; f++) {
      const fx = (-0.056 + f * 0.037) * (side === 1 ? 1 : -1);
      const finger = new THREE.Group();
      finger.position.set(fx, 0.008, -0.13);
      finger.rotation.x = 0.28 + f * 0.04;

      const seg1 = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.028, 0.085), gloveMat);
      seg1.position.z = -0.04;
      finger.add(seg1);

      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.025, 0.055), knuckleMat);
      tip.position.set(0, -0.012, -0.095);
      tip.rotation.x = 0.42;
      finger.add(tip);

      hand.add(finger);
    }

    // Thumb angled inward
    const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.032, 0.1), gloveMat);
    thumb.position.set(-side * 0.095, -0.005, -0.05);
    thumb.rotation.y = side * 0.55;
    thumb.rotation.x = 0.18;
    hand.add(thumb);

    return hand;
  };

  const leftHand = buildHand(-1);
  leftHand.scale.set(0.84, 0.84, 0.88);
  leftHand.position.set(-0.32, -0.26, -0.68);
  leftHand.rotation.set(0.2, 0.34, -0.18);

  const rightHand = buildHand(1);
  rightHand.scale.set(0.84, 0.84, 0.88);
  rightHand.position.set(0.32, -0.26, -0.68);
  rightHand.rotation.set(0.2, -0.34, 0.18);

  root.add(leftHand, rightHand);

  return { root, leftHand, rightHand };
}

/**
 * Disposes every geometry, material, and texture inside a Three.js scene graph cleanly.
 */
export function disposeObject3D(root: THREE.Object3D): void {
  const textures = new Set<THREE.Texture>();
  const materials = new Set<THREE.Material>();
  const geometries = new Set<THREE.BufferGeometry>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      geometries.add(mesh.geometry);
    }
    if (mesh.material) {
      const matList = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of matList) {
        materials.add(m);
        for (const value of Object.values(m)) {
          if (value instanceof THREE.Texture) {
            textures.add(value);
          }
        }
      }
    }
  });

  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
  textures.forEach((t) => t.dispose());
}
