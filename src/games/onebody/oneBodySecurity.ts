import * as THREE from 'three';
import { MUSEUM_WALLS, type WallAABB } from './oneBodyMap';
import {
  type EvaluatedLaser,
  type GuardAIState,
  type GuardDef,
  type GuardRuntimeState,
  type LaserDef,
  MUSEUM_GUARDS,
  MUSEUM_LASERS,
  createInitialGuardStates,
  evaluateLaserState,
  findTrippedLaser,
  raycastWalls2D,
  stepGuardsAI,
  triggerCoughLure,
} from './oneBodySecurityLogic';

interface LaserVisual {
  def: LaserDef;
  group: THREE.Group;
  emitterA: THREE.Group;
  emitterB: THREE.Group;
  ledMatA: THREE.MeshStandardMaterial;
  ledMatB: THREE.MeshStandardMaterial;
  beamGroup: THREE.Group;
  coreMesh: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  auraMesh: THREE.Mesh;
  auraMat: THREE.MeshBasicMaterial;
  sparkA: THREE.Mesh;
  sparkB: THREE.Mesh;
  sparkMat: THREE.MeshBasicMaterial;
}

interface GuardVisual {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  visorMat: THREE.MeshStandardMaterial;
  flashlightLensMat: THREE.MeshStandardMaterial;
  coneFloorPos: Float32Array;
  coneFloorGeo: THREE.BufferGeometry;
  coneFloorMat: THREE.MeshBasicMaterial;
  coneVolumePos: Float32Array;
  coneVolumeGeo: THREE.BufferGeometry;
  coneVolumeMat: THREE.MeshBasicMaterial;
  coneOutlinePos: Float32Array;
  coneOutlineGeo: THREE.BufferGeometry;
  coneOutlineMat: THREE.LineBasicMaterial;
  questionSprite: THREE.Sprite;
  alertSprite: THREE.Sprite;
}

interface CoughRippleSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  delay: number;
  age: number;
  duration: number;
  originX: number;
  originZ: number;
}

export interface SecurityStepResult {
  trippedLaserId: string | null;
  spottingGuardId: string | null;
}

export interface OneBodySecurityController {
  securityGroup: THREE.Group;
  guards: GuardRuntimeState[];
  lasersDisabled: boolean;
  update: (
    dt: number,
    elapsed: number,
    agentX: number,
    agentZ: number,
    canDetectAgent: boolean,
    walls?: readonly WallAABB[]
  ) => SecurityStepResult;
  triggerCough: (agentX: number, agentZ: number) => string[];
  releaseSpawnCampers: (spawnX: number, spawnZ: number, clearRadius?: number) => void;
  getActiveGuardStatesSummary: () => string;
}

const COLOR_PATROL = new THREE.Color(0xf59e0b);
const COLOR_INVESTIGATE = new THREE.Color(0xf97316);
const COLOR_ALERT = new THREE.Color(0xef4444);
const COLOR_LED_ACTIVE = new THREE.Color(0xff1e4d);
const COLOR_LED_WARN = new THREE.Color(0xff7a1a);
const COLOR_LED_OFF = new THREE.Color(0x3b1320);

function createOverheadStatusTexture(symbol: '?' | '!'): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  const isAlert = symbol === '!';
  const cx = size / 2;
  const cy = size / 2;

  // Soft outer radial halo
  const glow = ctx.createRadialGradient(cx, cy, 10, cx, cy, 60);
  if (isAlert) {
    glow.addColorStop(0, 'rgba(239, 68, 68, 0.92)');
    glow.addColorStop(0.55, 'rgba(239, 68, 68, 0.42)');
    glow.addColorStop(1, 'rgba(239, 68, 68, 0)');
  } else {
    glow.addColorStop(0, 'rgba(249, 115, 22, 0.92)');
    glow.addColorStop(0.55, 'rgba(245, 158, 11, 0.4)');
    glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
  }
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  // Sleek dark hexagonal-round pill core
  ctx.beginPath();
  ctx.arc(cx, cy, 38, 0, Math.PI * 2);
  ctx.fillStyle = isAlert ? '#450a0a' : '#431407';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = isAlert ? '#ff3b5c' : '#fbbf24';
  ctx.stroke();

  // Crisp bold icon glyph
  ctx.fillStyle = isAlert ? '#fff1f2' : '#fef3c7';
  ctx.font = '900 56px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(symbol, cx, cy + 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildEmitterMount(
  housingMat: THREE.MeshStandardMaterial,
  shroudMat: THREE.MeshStandardMaterial,
  ledMat: THREE.MeshStandardMaterial
): THREE.Group {
  const mount = new THREE.Group();

  // Wall backplate
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.08), housingMat);
  plate.position.set(0, 0, 0.04);
  mount.add(plate);

  // Angled metallic emitter housing
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 0.16, 8), shroudMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0, 0.12);
  mount.add(barrel);

  // Protective top/bottom hood fins
  const finTop = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.14), housingMat);
  finTop.position.set(0, 0.095, 0.13);
  mount.add(finTop);
  const finBot = finTop.clone();
  finBot.position.y = -0.095;
  mount.add(finBot);

  // Glowing crimson LED optical lens facing local +Z
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), ledMat);
  lens.position.set(0, 0, 0.19);
  mount.add(lens);

  return mount;
}

function buildLaserVisual(
  def: LaserDef,
  housingMat: THREE.MeshStandardMaterial,
  shroudMat: THREE.MeshStandardMaterial,
  railMat: THREE.MeshStandardMaterial
): LaserVisual {
  const group = new THREE.Group();

  const dx = def.bx - def.ax;
  const dz = def.bz - def.az;
  const len = Math.hypot(dx, dz);
  const yawAtoB = Math.atan2(dx, dz);

  // Add subtle brushed-metal guide rails along walls for sweeping lasers
  if (def.mode === 'sweep' && def.sweepAmplitude) {
    const railLength = def.sweepAmplitude * 2 + 0.52;
    const isZRail = (def.sweepAxis ?? 'z') === 'z';
    const railGeo = isZRail
      ? new THREE.BoxGeometry(0.06, 0.08, railLength)
      : new THREE.BoxGeometry(railLength, 0.08, 0.06);

    const railA = new THREE.Mesh(railGeo, railMat);
    railA.position.set(def.ax, def.y, def.az);
    group.add(railA);

    const railB = new THREE.Mesh(railGeo, railMat);
    railB.position.set(def.bx, def.y, def.bz);
    group.add(railB);
  }

  const ledMatA = new THREE.MeshStandardMaterial({
    color: 0xff1e4d,
    emissive: 0xff1e4d,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });
  const ledMatB = ledMatA.clone();

  const emitterA = buildEmitterMount(housingMat, shroudMat, ledMatA);
  emitterA.position.set(def.ax, def.y, def.az);
  emitterA.rotation.y = yawAtoB;
  group.add(emitterA);

  const emitterB = buildEmitterMount(housingMat, shroudMat, ledMatB);
  emitterB.position.set(def.bx, def.y, def.bz);
  emitterB.rotation.y = yawAtoB + Math.PI;
  group.add(emitterB);

  // Dual-layer laser beam (razor-thin white-hot core + glowing crimson additive outer aura)
  const beamLen = Math.max(0.2, len - 0.34);
  const beamGroup = new THREE.Group();
  beamGroup.position.set((def.ax + def.bx) * 0.5, def.y, (def.az + def.bz) * 0.5);
  beamGroup.rotation.y = yawAtoB;
  group.add(beamGroup);

  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
  });
  const coreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, beamLen, 8), coreMat);
  coreMesh.rotation.x = Math.PI / 2;
  beamGroup.add(coreMesh);

  const auraMat = new THREE.MeshBasicMaterial({
    color: 0xff1e4d,
    transparent: true,
    opacity: 0.52,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const auraMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, beamLen, 10), auraMat);
  auraMesh.rotation.x = Math.PI / 2;
  auraMesh.renderOrder = 6;
  beamGroup.add(auraMesh);

  // Subtle glowing impact sparks where the beam meets each emitter
  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0xff5a7a,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sparkGeo = new THREE.OctahedronGeometry(0.11, 0);
  const sparkA = new THREE.Mesh(sparkGeo, sparkMat);
  sparkA.position.set(0, 0, -beamLen * 0.5);
  sparkA.renderOrder = 7;
  beamGroup.add(sparkA);

  const sparkB = new THREE.Mesh(sparkGeo, sparkMat);
  sparkB.position.set(0, 0, beamLen * 0.5);
  sparkB.renderOrder = 7;
  beamGroup.add(sparkB);

  return {
    def,
    group,
    emitterA,
    emitterB,
    ledMatA,
    ledMatB,
    beamGroup,
    coreMesh,
    coreMat,
    auraMesh,
    auraMat,
    sparkA,
    sparkB,
    sparkMat,
  };
}

function buildGuardVisual(
  guard: GuardRuntimeState,
  enableShadows: boolean,
  questionTex: THREE.CanvasTexture,
  alertTex: THREE.CanvasTexture
): GuardVisual {
  const root = new THREE.Group();
  root.position.set(guard.x, 0, guard.z);
  root.rotation.y = guard.yaw;

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Distinct broad dark-navy security uniform + amber piping (unmistakable vs cyan Agent)
  const uniformMat = new THREE.MeshStandardMaterial({
    color: 0x0f1b33,
    roughness: 0.52,
    metalness: 0.22,
  });
  const vestMat = new THREE.MeshStandardMaterial({
    color: 0x1b2b4a,
    roughness: 0.36,
    metalness: 0.45,
  });
  const amberPipingMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 1.35,
    roughness: 0.22,
    metalness: 0.4,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.0,
    roughness: 0.14,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0x263248,
    roughness: 0.55,
    metalness: 0.15,
  });
  const flashlightBodyMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    metalness: 0.8,
    roughness: 0.26,
  });
  const flashlightLensMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.6,
    roughness: 0.1,
  });

  // Soft grounded contact shadow disc beneath feet
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.54, 20),
    new THREE.MeshBasicMaterial({
      color: 0x020617,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.016;
  root.add(shadowDisc);

  // Broader security torso & tactical vest
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.34), uniformMat);
  torso.position.y = 1.02;
  torso.castShadow = enableShadows;
  bodyPivot.add(torso);

  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.36, 0.38), vestMat);
  vest.position.y = 1.08;
  vest.castShadow = enableShadows;
  bodyPivot.add(vest);

  // Glowing amber shoulder epaulets + chest security badge
  for (const sx of [-0.31, 0.31]) {
    const epaulet = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.32), amberPipingMat);
    epaulet.position.set(sx, 1.32, 0);
    bodyPivot.add(epaulet);
  }
  const chestBadge = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), amberPipingMat);
  chestBadge.position.set(-0.15, 1.15, 0.2);
  chestBadge.scale.set(1, 1.15, 0.45);
  bodyPivot.add(chestBadge);

  // Heavy duty utility belt with amber buckle
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.11, 0.36), flashlightBodyMat);
  belt.position.y = 0.72;
  bodyPivot.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.05), amberPipingMat);
  buckle.position.set(0, 0.72, 0.19);
  bodyPivot.add(buckle);

  // Head + Stylized Peaked Security Cap + Glowing Amber-Red Visor
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.54;
  bodyPivot.add(headGroup);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.32, 0.32), skinMat);
  head.castShadow = enableShadows;
  headGroup.add(head);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.12), visorMat);
  visor.position.set(0, 0.02, 0.14);
  headGroup.add(visor);

  // Peaked cap crown + forward brim + gold shield emblem
  const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.14, 8), uniformMat);
  capCrown.position.set(0, 0.2, -0.01);
  headGroup.add(capCrown);

  const capBand = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.04, 8), amberPipingMat);
  capBand.position.set(0, 0.14, -0.01);
  headGroup.add(capBand);

  const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.035, 0.24), flashlightBodyMat);
  capBrim.position.set(0, 0.12, 0.16);
  capBrim.rotation.x = 0.12;
  headGroup.add(capBrim);

  const capShield = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.04), amberPipingMat);
  capShield.position.set(0, 0.2, 0.21);
  headGroup.add(capShield);

  // Articulated Arms (Right arm holds glowing 3D flashlight forward!)
  const createArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.41, 1.24, 0);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.48, 0.17), uniformMat);
    upper.position.y = -0.22;
    upper.castShadow = enableShadows;
    arm.add(upper);

    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, 0.18), amberPipingMat);
    cuff.position.y = -0.39;
    arm.add(cuff);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.13, 0.16), flashlightBodyMat);
    hand.position.y = -0.47;
    arm.add(hand);

    if (side === 1) {
      // Handheld 3D tactical flashlight pointed forward (+Z)
      const torch = new THREE.Group();
      torch.position.set(0, -0.45, 0.14);
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.036, 0.28, 8),
        flashlightBodyMat
      );
      barrel.rotation.x = Math.PI / 2;
      torch.add(barrel);

      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.03, 10), flashlightLensMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.z = 0.145;
      torch.add(lens);

      arm.rotation.x = -0.42; // Raised slightly holding flashlight forward
      arm.add(torch);
    }

    return arm;
  };
  const leftArm = createArm(-1);
  const rightArm = createArm(1);
  bodyPivot.add(leftArm, rightArm);

  // Articulated Legs grounded cleanly at y = 0
  const createLeg = (side: -1 | 1): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.16, 0.68, 0);

    const limb = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.56, 0.2), uniformMat);
    limb.position.y = -0.28;
    limb.castShadow = enableShadows;
    leg.add(limb);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.14, 0.28), flashlightBodyMat);
    boot.position.set(0, -0.61, 0.04);
    leg.add(boot);

    return leg;
  };
  const leftLeg = createLeg(-1);
  const rightLeg = createLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  // --- Volumetric Wall-Clipped Ground-Hugging 3D Vision Cone (5.5 units, 55° FOV, forward +Z) ---
  const arcSegments = 24;

  // Floor sector triangle fan (arcSegments triangles = arcSegments * 9 floats)
  const coneFloorPos = new Float32Array(arcSegments * 9);
  const coneFloorGeo = new THREE.BufferGeometry();
  coneFloorGeo.setAttribute('position', new THREE.BufferAttribute(coneFloorPos, 3));
  const coneFloorMat = new THREE.MeshBasicMaterial({
    color: COLOR_PATROL.clone(),
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const coneFloor = new THREE.Mesh(coneFloorGeo, coneFloorMat);
  coneFloor.frustumCulled = false;
  coneFloor.renderOrder = 3;
  root.add(coneFloor);

  // Volumetric angled flashlight canopy fanning from guard chest height down to clipped floor arc
  const coneVolumePos = new Float32Array(arcSegments * 9);
  const coneVolumeGeo = new THREE.BufferGeometry();
  coneVolumeGeo.setAttribute('position', new THREE.BufferAttribute(coneVolumePos, 3));
  const coneVolumeMat = new THREE.MeshBasicMaterial({
    color: COLOR_PATROL.clone(),
    transparent: true,
    opacity: 0.11,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const coneVolume = new THREE.Mesh(coneVolumeGeo, coneVolumeMat);
  coneVolume.frustumCulled = false;
  coneVolume.renderOrder = 4;
  root.add(coneVolume);

  // Crisp glowing perimeter outline (origin + (arcSegments + 1) arc points + origin)
  const coneOutlinePos = new Float32Array((arcSegments + 3) * 3);
  const coneOutlineGeo = new THREE.BufferGeometry();
  coneOutlineGeo.setAttribute('position', new THREE.BufferAttribute(coneOutlinePos, 3));
  const coneOutlineMat = new THREE.LineBasicMaterial({
    color: COLOR_PATROL.clone(),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const coneOutline = new THREE.Line(coneOutlineGeo, coneOutlineMat);
  coneOutline.frustumCulled = false;
  coneOutline.renderOrder = 5;
  root.add(coneOutline);

  // Overhead billboarded 3D status signifiers (? for investigate, ! for alert)
  const questionSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: questionTex,
      transparent: true,
      depthTest: false,
    })
  );
  questionSprite.position.set(0, 2.48, 0);
  questionSprite.scale.set(0.95, 0.95, 1);
  questionSprite.visible = false;
  questionSprite.renderOrder = 10;
  root.add(questionSprite);

  const alertSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: alertTex,
      transparent: true,
      depthTest: false,
    })
  );
  alertSprite.position.set(0, 2.52, 0);
  alertSprite.scale.set(1.08, 1.08, 1);
  alertSprite.visible = false;
  alertSprite.renderOrder = 11;
  root.add(alertSprite);

  return {
    root,
    bodyPivot,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    visorMat,
    flashlightLensMat,
    coneFloorPos,
    coneFloorGeo,
    coneFloorMat,
    coneVolumePos,
    coneVolumeGeo,
    coneVolumeMat,
    coneOutlinePos,
    coneOutlineGeo,
    coneOutlineMat,
    questionSprite,
    alertSprite,
  };
}

const CONE_ARC_SEGMENTS = 24;
const _rayDists = new Float32Array(CONE_ARC_SEGMENTS + 1);

/**
 * Updates a guard's 3D volumetric vision cone vertices in-place so every ray stops
 * flush against solid museum walls (zero per-frame allocations).
 */
function updateWallClippedVisionCone(
  guard: GuardRuntimeState,
  vis: GuardVisual,
  walls: readonly WallAABB[]
): void {
  const range = guard.visionRange;
  const halfAngle = guard.visionHalfAngleRad;
  const floorY = 0.058;
  const outlineY = 0.074;
  const apexX = 0;
  const apexY = 0.92;
  const apexZ = 0.34;

  // Cast 25 rays in world space and record exact clipped distances
  for (let i = 0; i <= CONE_ARC_SEGMENTS; i++) {
    const localAngle = -halfAngle + (i / CONE_ARC_SEGMENTS) * (halfAngle * 2);
    const worldAngle = guard.yaw + localAngle;
    const dirX = Math.sin(worldAngle);
    const dirZ = Math.cos(worldAngle);
    _rayDists[i] = raycastWalls2D(guard.x, guard.z, dirX, dirZ, range, walls);
  }

  const floorArr = vis.coneFloorPos;
  const volArr = vis.coneVolumePos;
  const outArr = vis.coneOutlinePos;

  // Outline starts at origin
  outArr[0] = 0;
  outArr[1] = outlineY;
  outArr[2] = 0;

  for (let i = 0; i <= CONE_ARC_SEGMENTS; i++) {
    const localAngle = -halfAngle + (i / CONE_ARC_SEGMENTS) * (halfAngle * 2);
    const d = _rayDists[i];
    const lx = Math.sin(localAngle) * d;
    const lz = Math.cos(localAngle) * d;

    const oi = (i + 1) * 3;
    outArr[oi] = lx;
    outArr[oi + 1] = outlineY;
    outArr[oi + 2] = lz;
  }

  // Outline closes back to origin
  const endIdx = (CONE_ARC_SEGMENTS + 2) * 3;
  outArr[endIdx] = 0;
  outArr[endIdx + 1] = outlineY;
  outArr[endIdx + 2] = 0;

  // Fill triangle fans for floor sector + raised volumetric canopy
  for (let i = 0; i < CONE_ARC_SEGMENTS; i++) {
    const a0 = -halfAngle + (i / CONE_ARC_SEGMENTS) * (halfAngle * 2);
    const a1 = -halfAngle + ((i + 1) / CONE_ARC_SEGMENTS) * (halfAngle * 2);
    const d0 = _rayDists[i];
    const d1 = _rayDists[i + 1];
    const x0 = Math.sin(a0) * d0;
    const z0 = Math.cos(a0) * d0;
    const x1 = Math.sin(a1) * d1;
    const z1 = Math.cos(a1) * d1;

    const base = i * 9;
    floorArr[base] = 0;
    floorArr[base + 1] = floorY;
    floorArr[base + 2] = 0;
    floorArr[base + 3] = x0;
    floorArr[base + 4] = floorY;
    floorArr[base + 5] = z0;
    floorArr[base + 6] = x1;
    floorArr[base + 7] = floorY;
    floorArr[base + 8] = z1;

    volArr[base] = apexX;
    volArr[base + 1] = apexY;
    volArr[base + 2] = apexZ;
    volArr[base + 3] = x0;
    volArr[base + 4] = floorY;
    volArr[base + 5] = z0;
    volArr[base + 6] = x1;
    volArr[base + 7] = floorY;
    volArr[base + 8] = z1;
  }

  (vis.coneFloorGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  (vis.coneVolumeGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  (vis.coneOutlineGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
}

function getConeColorForState(state: GuardAIState): THREE.Color {
  if (state === 'alert') return COLOR_ALERT;
  if (state === 'investigate') return COLOR_INVESTIGATE;
  return COLOR_PATROL;
}

/**
 * Builds the complete Step 2 3D museum security system (moving/pulsing neon lasers,
 * patrolling low-poly security guards with volumetric vision cones, and pooled 3D cough rings).
 * Attach `securityGroup` inside `museumGroup` so hiding `museumGroup` in blind "Les Jambes"
 * automatically hides every single security element with zero leaks.
 */
export function buildMuseumSecuritySystem(
  enableShadows: boolean,
  laserDefs: readonly LaserDef[] = MUSEUM_LASERS,
  guardDefs: readonly GuardDef[] = MUSEUM_GUARDS,
  emitterStyle: 'cyber' | 'brass' = 'cyber'
): OneBodySecurityController {
  const securityGroup = new THREE.Group();
  securityGroup.name = 'OneBodySecurityGroup';

  // Shared materials for laser mounts (dark brushed steel for cyber maps; hammered antique brass sconces for Royal Riad)
  const isBrass = emitterStyle === 'brass';
  const housingMat = new THREE.MeshStandardMaterial({
    color: isBrass ? 0x6e471b : 0x182235,
    metalness: isBrass ? 0.8 : 0.82,
    roughness: isBrass ? 0.32 : 0.3,
  });
  const shroudMat = new THREE.MeshStandardMaterial({
    color: isBrass ? 0xc89b3c : 0x2b3954,
    metalness: isBrass ? 0.86 : 0.88,
    roughness: isBrass ? 0.24 : 0.22,
  });
  const railMat = new THREE.MeshStandardMaterial({
    color: isBrass ? 0x5a351e : 0x111827,
    metalness: isBrass ? 0.45 : 0.78,
    roughness: isBrass ? 0.48 : 0.36,
  });

  // 1. Build all active map lasers
  const laserVisuals: LaserVisual[] = laserDefs.map((def) => {
    const vis = buildLaserVisual(def, housingMat, shroudMat, railMat);
    securityGroup.add(vis.group);
    return vis;
  });

  // Pre-allocate evaluated laser slots (zero per-frame array/object allocation)
  const evaluatedLasers: EvaluatedLaser[] = laserDefs.map((def) =>
    evaluateLaserState(def, 0, false)
  );

  // 2. Build patrolling 3D security guards + shared overhead status textures
  const questionTex = createOverheadStatusTexture('?');
  const alertTex = createOverheadStatusTexture('!');
  const guards = createInitialGuardStates(guardDefs);
  const guardVisuals: GuardVisual[] = guards.map((g) => {
    const vis = buildGuardVisual(g, enableShadows, questionTex, alertTex);
    securityGroup.add(vis.root);
    return vis;
  });

  // 3. Pre-allocated pool of 6 golden-amber 3D cough soundwave ripple rings (zero per-frame GC)
  const rippleGeo = new THREE.RingGeometry(0.86, 1.0, 48);
  const ripplePool: CoughRippleSlot[] = [];
  for (let i = 0; i < 6; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xfbbf24 : 0xf97316,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(rippleGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.065;
    mesh.visible = false;
    mesh.renderOrder = 8;
    securityGroup.add(mesh);
    ripplePool.push({
      mesh,
      mat,
      active: false,
      delay: 0,
      age: 0,
      duration: 1.1,
      originX: 0,
      originZ: 0,
    });
  }
  let rippleCursor = 0;

  const controller: OneBodySecurityController = {
    securityGroup,
    guards,
    lasersDisabled: false,

    triggerCough(agentX: number, agentZ: number): string[] {
      // Spawn 2 staggered expanding 3D golden-amber neon soundwave rings (radius 0.5 -> 9.5 over 1.1s)
      const delays = [0, 0.22];
      for (const delay of delays) {
        const slot = ripplePool[rippleCursor % ripplePool.length];
        rippleCursor += 1;
        slot.active = true;
        slot.delay = delay;
        slot.age = 0;
        slot.duration = 1.1;
        slot.originX = agentX;
        slot.originZ = agentZ;
        slot.mesh.position.set(agentX, 0.065, agentZ);
        slot.mesh.scale.set(0.5, 0.5, 1);
        slot.mat.opacity = 0;
        slot.mesh.visible = delay === 0;
      }

      return triggerCoughLure(guards, agentX, agentZ);
    },

    update(
      dt: number,
      elapsed: number,
      agentX: number,
      agentZ: number,
      canDetectAgent: boolean,
      walls: readonly WallAABB[] = MUSEUM_WALLS
    ): SecurityStepResult {
      // A. Update & animate all active map lasers
      for (let i = 0; i < laserDefs.length; i++) {
        const def = laserDefs[i];
        const vis = laserVisuals[i];
        const next = evaluateLaserState(def, elapsed, controller.lasersDisabled);
        evaluatedLasers[i] = next;

        // Move sweeping emitters & beam cleanly along guide rails
        if (def.mode === 'sweep') {
          vis.emitterA.position.set(next.ax, next.y, next.az);
          vis.emitterB.position.set(next.bx, next.y, next.bz);
          vis.beamGroup.position.set(
            (next.ax + next.bx) * 0.5,
            next.y,
            (next.az + next.bz) * 0.5
          );
        }

        if (next.status === 'active') {
          vis.beamGroup.visible = true;
          const hum = 0.88 + 0.12 * Math.sin(elapsed * 26 + i * 1.7);
          vis.auraMat.opacity = 0.44 * hum + 0.12;
          const auraRadiusScale = 0.94 + 0.12 * Math.sin(elapsed * 18 + i);
          vis.auraMesh.scale.set(auraRadiusScale, 1, auraRadiusScale);
          const sparkScale = 0.78 + 0.32 * Math.sin(elapsed * 32 + i * 2.1);
          vis.sparkA.scale.setScalar(sparkScale);
          vis.sparkB.scale.setScalar(sparkScale);
          vis.sparkA.rotation.y = elapsed * 6;
          vis.sparkB.rotation.y = -elapsed * 6;
          vis.sparkMat.opacity = 0.82;

          vis.ledMatA.color.copy(COLOR_LED_ACTIVE);
          vis.ledMatA.emissive.copy(COLOR_LED_ACTIVE);
          vis.ledMatA.emissiveIntensity = 2.4;
          vis.ledMatB.color.copy(COLOR_LED_ACTIVE);
          vis.ledMatB.emissive.copy(COLOR_LED_ACTIVE);
          vis.ledMatB.emissiveIntensity = 2.4;
        } else if (next.status === 'warning') {
          // 0.5s warning flicker before reactivating (beam stays safe & hidden)
          vis.beamGroup.visible = false;
          const blink = Math.sin(elapsed * 42) > 0;
          const c = blink ? COLOR_LED_WARN : COLOR_LED_ACTIVE;
          const intensity = blink ? 3.2 : 0.45;
          vis.ledMatA.color.copy(c);
          vis.ledMatA.emissive.copy(c);
          vis.ledMatA.emissiveIntensity = intensity;
          vis.ledMatB.color.copy(c);
          vis.ledMatB.emissive.copy(c);
          vis.ledMatB.emissiveIntensity = intensity;
        } else {
          vis.beamGroup.visible = false;
          vis.ledMatA.color.copy(COLOR_LED_OFF);
          vis.ledMatA.emissive.copy(COLOR_LED_OFF);
          vis.ledMatA.emissiveIntensity = 0.25;
          vis.ledMatB.color.copy(COLOR_LED_OFF);
          vis.ledMatB.emissive.copy(COLOR_LED_OFF);
          vis.ledMatB.emissiveIntensity = 0.25;
        }
      }

      // Check active laser collision against agent
      const trippedLaser = canDetectAgent
        ? findTrippedLaser(agentX, agentZ, evaluatedLasers)
        : null;

      // B. Advance Guard AI + Wall-Occluded Line-of-Sight Detection
      const spottingGuard = stepGuardsAI(
        guards,
        dt,
        agentX,
        agentZ,
        canDetectAgent && trippedLaser === null,
        walls
      );

      // C. Sync 3D Guard Meshes, Stride Kinematics, Dynamic Vision Cones & ? / ! Sprites
      for (let i = 0; i < guards.length; i++) {
        const g = guards[i];
        const vis = guardVisuals[i];

        vis.root.position.set(g.x, 0, g.z);
        vis.root.rotation.y = g.yaw;
        updateWallClippedVisionCone(g, vis, walls);

        const stride = Math.sin(g.stridePhase) * 0.56 * g.speedNorm;
        const bounce = Math.abs(Math.cos(g.stridePhase)) * 0.055 * g.speedNorm;
        const idleBreath = Math.sin(elapsed * 2.1 + i) * 0.015 * (1 - g.speedNorm);

        vis.leftLeg.rotation.x = stride;
        vis.rightLeg.rotation.x = -stride;
        vis.leftArm.rotation.x = -stride * 0.72;
        vis.rightArm.rotation.x = -0.42 + stride * 0.24; // Keeps flashlight steady forward
        vis.bodyPivot.position.y = bounce + idleBreath;

        const targetColor = getConeColorForState(g.state);
        vis.coneFloorMat.color.lerp(targetColor, Math.min(1, dt * 12));
        vis.coneVolumeMat.color.lerp(targetColor, Math.min(1, dt * 12));
        vis.coneOutlineMat.color.lerp(targetColor, Math.min(1, dt * 12));
        vis.visorMat.color.lerp(targetColor, Math.min(1, dt * 12));
        vis.visorMat.emissive.lerp(targetColor, Math.min(1, dt * 12));
        vis.flashlightLensMat.emissive.lerp(targetColor, Math.min(1, dt * 12));

        if (g.state === 'alert') {
          const pulse = 0.5 + 0.5 * Math.sin(elapsed * 20);
          vis.coneFloorMat.opacity = 0.34 + pulse * 0.14;
          vis.coneVolumeMat.opacity = 0.16 + pulse * 0.08;
          vis.coneOutlineMat.opacity = 0.95;
          vis.questionSprite.visible = false;
          vis.alertSprite.visible = true;
          const s = 1.05 + pulse * 0.24;
          vis.alertSprite.scale.set(s, s, 1);
          vis.alertSprite.position.y = 2.52 + pulse * 0.14;
        } else if (g.state === 'investigate') {
          const bob = Math.sin(elapsed * 6.5 + i) * 0.12;
          vis.coneFloorMat.opacity = 0.32;
          vis.coneVolumeMat.opacity = 0.14;
          vis.coneOutlineMat.opacity = 0.88;
          vis.questionSprite.visible = true;
          vis.questionSprite.position.y = 2.48 + bob;
          vis.alertSprite.visible = false;
        } else {
          vis.coneFloorMat.opacity = 0.24;
          vis.coneVolumeMat.opacity = 0.1;
          vis.coneOutlineMat.opacity = 0.68;
          vis.questionSprite.visible = false;
          vis.alertSprite.visible = false;
        }
      }

      // D. Animate Pooled 3D Cough Soundwave Ripple Rings (radius 0.5 -> 9.5 over 1.1s)
      for (const slot of ripplePool) {
        if (!slot.active) continue;
        if (slot.delay > 0) {
          slot.delay -= dt;
          if (slot.delay <= 0) {
            slot.mesh.visible = true;
          }
          continue;
        }
        slot.age += dt;
        const progress = slot.age / slot.duration;
        if (progress >= 1) {
          slot.active = false;
          slot.mesh.visible = false;
          slot.mat.opacity = 0;
          continue;
        }
        const eased = 1 - Math.pow(1 - progress, 2.2);
        const radius = 0.5 + eased * 9.0; // 0.5 -> 9.5 units
        slot.mesh.scale.set(radius, radius, 1);
        slot.mat.opacity = (1 - progress) * 0.82;
      }

      return {
        trippedLaserId: trippedLaser ? trippedLaser.id : null,
        spottingGuardId: spottingGuard ? spottingGuard.id : null,
      };
    },

    releaseSpawnCampers(spawnX: number, spawnZ: number, clearRadius: number = 4.5): void {
      const rSq = clearRadius * clearRadius;
      for (const g of guards) {
        if (g.state === 'investigate' && g.investigateTarget) {
          const dx = g.investigateTarget.x - spawnX;
          const dz = g.investigateTarget.z - spawnZ;
          if (dx * dx + dz * dz <= rSq) {
            g.state = 'patrol';
            g.investigateTarget = null;
            g.investigateReached = false;
            g.pauseTimer = 0;
          }
        }
      }
    },

    getActiveGuardStatesSummary(): string {
      return guards.map((g) => `${g.id}:${g.state}`).join(',');
    },
  };

  return controller;
}
