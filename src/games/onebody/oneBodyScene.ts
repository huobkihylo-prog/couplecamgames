import * as THREE from 'three';
import {
  EXIT_ZONE,
  MAP_DEPTH,
  MAP_WIDTH,
  MUSEUM_STATIONS,
  MUSEUM_WALLS,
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
  isMobileGpu: boolean = false
): MuseumSceneRefs {
  const museumGroup = new THREE.Group();

  // 1. Glossy Dark Obsidian-Slate Floor with crisp procedural cyan/indigo grid
  const floorTex = createObsidianGridTexture(maxAnisotropy);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    color: 0xffffff,
    metalness: 0.36,
    roughness: 0.26,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(MAP_WIDTH, MAP_DEPTH), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = enableShadows;
  museumGroup.add(floor);

  // Under-slab plinth so museum feels like a solid museum diorama from tilted angles
  const underSlab = new THREE.Mesh(
    new THREE.BoxGeometry(MAP_WIDTH + 0.5, 0.6, MAP_DEPTH + 0.5),
    new THREE.MeshStandardMaterial({
      color: 0x050914,
      roughness: 0.7,
      metalness: 0.3,
    })
  );
  underSlab.position.y = -0.31;
  museumGroup.add(underSlab);

  // 2. Decorative Gallery Runway Floor Inlays guiding toward the Diamond Vault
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

  // 3. Multi-Tiered Low-Poly Gallery Walls with Baseboards, Pilasters & Neon Crown/Skirt Trim
  const wallBodyMat = new THREE.MeshStandardMaterial({
    color: 0x152038,
    roughness: 0.54,
    metalness: 0.24,
  });
  const vaultWallMat = new THREE.MeshStandardMaterial({
    color: 0x1a1d3d,
    roughness: 0.44,
    metalness: 0.34,
  });
  const baseboardMat = new THREE.MeshStandardMaterial({
    color: 0x0b1222,
    roughness: 0.4,
    metalness: 0.5,
  });
  const cyanNeonMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.55,
    roughness: 0.2,
  });
  const violetNeonMat = new THREE.MeshStandardMaterial({
    color: 0xc084fc,
    emissive: 0xa855f7,
    emissiveIntensity: 1.45,
    roughness: 0.2,
  });

  for (const wall of MUSEUM_WALLS) {
    if (wall.kind === 'pedestal') continue;

    const isVault = wall.kind === 'vault';
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(wall.w, wall.h, wall.d),
      isVault ? vaultWallMat : wallBodyMat
    );
    body.position.set(wall.x, wall.h * 0.5, wall.z);
    body.castShadow = enableShadows;
    body.receiveShadow = enableShadows;
    museumGroup.add(body);

    // Chamfered baseboard
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(wall.w + 0.08, 0.24, wall.d + 0.08),
      baseboardMat
    );
    base.position.set(wall.x, 0.12, wall.z);
    museumGroup.add(base);

    // Neon crown trim along the top edge (gives crisp architectural legibility from Les Yeux)
    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(wall.w + 0.06, 0.085, wall.d + 0.06),
      isVault ? violetNeonMat : cyanNeonMat
    );
    crown.position.set(wall.x, wall.h + 0.03, wall.z);
    museumGroup.add(crown);

    // Skirting neon accent glow strip
    const skirt = new THREE.Mesh(
      new THREE.BoxGeometry(wall.w + 0.09, 0.045, wall.d + 0.09),
      isVault ? violetNeonMat : cyanNeonMat
    );
    skirt.position.set(wall.x, 0.25, wall.z);
    museumGroup.add(skirt);

    // Architectural pilasters on longer walls for museum-grade detail
    const isHorizontal = wall.w >= wall.d;
    const span = isHorizontal ? wall.w : wall.d;
    if (span >= 3.2) {
      const count = Math.max(2, Math.floor(span / 4.2));
      for (let i = 1; i < count; i++) {
        const t = i / count - 0.5;
        const px = isHorizontal ? wall.x + t * span : wall.x;
        const pz = isHorizontal ? wall.z : wall.z + t * span;
        const pilaster = new THREE.Mesh(
          new THREE.BoxGeometry(isHorizontal ? 0.28 : wall.w + 0.16, wall.h - 0.12, isHorizontal ? wall.d + 0.16 : 0.28),
          baseboardMat
        );
        pilaster.position.set(px, wall.h * 0.5, pz);
        museumGroup.add(pilaster);
      }
    }
  }

  // Grand Vault Archway Lintel spanning the central doorway (x in [-1.45, 1.45], z = -1.8)
  const archLintel = new THREE.Mesh(
    new THREE.BoxGeometry(3.0, 0.52, 0.68),
    vaultWallMat
  );
  archLintel.position.set(0, WALL_HEIGHT - 0.26, -1.8);
  museumGroup.add(archLintel);

  const archGoldStrip = new THREE.Mesh(
    new THREE.BoxGeometry(3.12, 0.09, 0.74),
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.75,
      metalness: 0.85,
      roughness: 0.22,
    })
  );
  archGoldStrip.position.set(0, WALL_HEIGHT - 0.52, -1.8);
  museumGroup.add(archGoldStrip);

  const archTopNeon = new THREE.Mesh(new THREE.BoxGeometry(3.06, 0.09, 0.74), violetNeonMat);
  archTopNeon.position.set(0, WALL_HEIGHT + 0.03, -1.8);
  museumGroup.add(archTopNeon);

  // Twin Lintel Security Status LEDs (Left = Vault Lock, Right = Keypad PIN)
  const vaultDoorLedLeftMat = new THREE.MeshStandardMaterial({
    color: 0xff2a4b,
    emissive: 0xff2a4b,
    emissiveIntensity: 2.2,
    roughness: 0.14,
  });
  const vaultDoorLedRightMat = new THREE.MeshStandardMaterial({
    color: 0xff2a4b,
    emissive: 0xff2a4b,
    emissiveIntensity: 2.2,
    roughness: 0.14,
  });
  const ledPodGeo = new THREE.BoxGeometry(0.46, 0.12, 0.08);
  const leftLedPod = new THREE.Mesh(ledPodGeo, vaultDoorLedLeftMat);
  leftLedPod.position.set(-0.72, WALL_HEIGHT - 0.26, -1.44);
  museumGroup.add(leftLedPod);

  const rightLedPod = new THREE.Mesh(ledPodGeo, vaultDoorLedRightMat);
  rightLedPod.position.set(0.72, WALL_HEIGHT - 0.26, -1.44);
  museumGroup.add(rightLedPod);

  // Armored 3D Double-Sliding Vault Door (sealed at x = +/-0.725, slides into walls to +/-2.14)
  const doorHeight = WALL_HEIGHT - 0.56;
  const doorArmorMat = new THREE.MeshStandardMaterial({
    color: 0x162238,
    metalness: 0.82,
    roughness: 0.28,
  });
  const doorRibMat = new THREE.MeshStandardMaterial({
    color: 0x2a3b5c,
    metalness: 0.88,
    roughness: 0.22,
  });
  const doorGoldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0x92400e,
    emissiveIntensity: 0.35,
    metalness: 0.86,
    roughness: 0.22,
  });
  const vaultDoorLockBarLeftMat = new THREE.MeshStandardMaterial({
    color: 0xff2a4b,
    emissive: 0xff1e4d,
    emissiveIntensity: 2.1,
    roughness: 0.15,
  });
  const vaultDoorLockBarRightMat = new THREE.MeshStandardMaterial({
    color: 0xff2a4b,
    emissive: 0xff1e4d,
    emissiveIntensity: 2.1,
    roughness: 0.15,
  });

  const buildVaultDoorLeaf = (
    side: -1 | 1,
    lockBarMat: THREE.MeshStandardMaterial
  ): THREE.Group => {
    const leaf = new THREE.Group();
    leaf.position.set(side * 0.725, 0, -1.8);

    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.44, doorHeight, 0.32), doorArmorMat);
    slab.position.y = doorHeight * 0.5;
    slab.castShadow = enableShadows;
    slab.receiveShadow = enableShadows;
    leaf.add(slab);

    // Horizontal recessed armor ribs on front & back faces
    for (const ry of [0.56, 1.32, 2.08]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.13, 0.37), doorRibMat);
      rib.position.y = ry;
      leaf.add(rib);
    }

    // Gold armored frame accent strip
    const goldBand = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.06, 0.38), doorGoldTrimMat);
    goldBand.position.y = doorHeight - 0.16;
    leaf.add(goldBand);

    // Glowing vertical lock-seam light bar along the inner meeting edge
    const innerEdgeX = -side * 0.67;
    const lockBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, doorHeight - 0.32, 0.39), lockBarMat);
    lockBar.position.set(innerEdgeX, doorHeight * 0.5, 0);
    leaf.add(lockBar);

    return leaf;
  };

  const vaultDoorLeft = buildVaultDoorLeaf(-1, vaultDoorLockBarLeftMat);
  const vaultDoorRight = buildVaultDoorLeaf(1, vaultDoorLockBarRightMat);
  museumGroup.add(vaultDoorLeft, vaultDoorRight);

  // 4. Non-Blocking Corner Museum Props (Velvet Stanchions & Corner Glass Display Plinths)
  museumGroup.add(buildVelvetStanchion(-3.6, 5.2, -3.6, 7.6));
  museumGroup.add(buildVelvetStanchion(-3.6, 7.6));
  museumGroup.add(buildVelvetStanchion(3.6, 5.2, 3.6, 7.6));
  museumGroup.add(buildVelvetStanchion(3.6, 7.6));

  museumGroup.add(buildSideGlassDisplay(-10.2, -7.2, 0xf59e0b));
  museumGroup.add(buildSideGlassDisplay(10.2, -7.2, 0x10b981));
  museumGroup.add(buildSideGlassDisplay(10.2, 6.8, 0xe879f9));
  museumGroup.add(buildSideGlassDisplay(-10.2, 6.8, 0x38bdf8));

  // 5. Extraction Zone Pad (Emerald-Green Glowing Floor Frame + Animated Double Chevrons + Light Curtain)
  const exitGroup = new THREE.Group();
  exitGroup.position.set(EXIT_ZONE.x, 0, EXIT_ZONE.z);
  museumGroup.add(exitGroup);

  const emeraldPadMat = new THREE.MeshStandardMaterial({
    color: 0x05382b,
    emissive: 0x059669,
    emissiveIntensity: 0.24,
    roughness: 0.32,
    metalness: 0.28,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const exitPad = new THREE.Mesh(new THREE.PlaneGeometry(EXIT_ZONE.w, EXIT_ZONE.d), emeraldPadMat);
  exitPad.rotation.x = -Math.PI / 2;
  exitPad.position.y = 0.015;
  exitGroup.add(exitPad);

  const emeraldNeonMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 1.85,
    roughness: 0.15,
  });
  const hw = EXIT_ZONE.w * 0.5;
  const hd = EXIT_ZONE.d * 0.5;
  const frameBars: Array<[number, number, number, number]> = [
    [0, -hd, EXIT_ZONE.w + 0.1, 0.09],
    [0, hd, EXIT_ZONE.w + 0.1, 0.09],
    [-hw, 0, 0.09, EXIT_ZONE.d + 0.1],
    [hw, 0, 0.09, EXIT_ZONE.d + 0.1],
  ];
  for (const [bx, bz, bw, bd] of frameBars) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.05, bd), emeraldNeonMat);
    bar.position.set(bx, 0.03, bz);
    exitGroup.add(bar);
  }

  // Animated Double-Chevron Arrows pointing toward south extraction
  const exitChevrons: THREE.Mesh[] = [];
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

  // Subtle vertical translucent emerald light-curtain edge strips
  const exitCurtains: THREE.Mesh[] = [];
  const curtainMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (const sx of [-hw, hw]) {
    const curtain = new THREE.Mesh(new THREE.PlaneGeometry(EXIT_ZONE.d, 1.35), curtainMat.clone());
    curtain.rotation.y = Math.PI / 2;
    curtain.position.set(sx, 0.68, 0);
    curtain.renderOrder = 4;
    exitGroup.add(curtain);
    exitCurtains.push(curtain);
  }

  // 6. Build & Place All 4 High-Detail Composite Interactive Stations
  const laserBuilt = buildLaserBoxStation();
  const keypadBuilt = buildKeypadStation();
  const vaultBuilt = buildVaultLockStation();
  const diamondBuilt = buildDiamondCaseStation();

  const stationGroups: Record<OneBodyStationId, THREE.Group> = {
    laser_box: laserBuilt.group,
    keypad: keypadBuilt.group,
    vault_lock: vaultBuilt.group,
    diamond_case: diamondBuilt.group,
  };

  for (const def of MUSEUM_STATIONS) {
    const grp = stationGroups[def.id];
    grp.position.set(def.x, 0, def.z);
    grp.rotation.y = def.rotationY;
    museumGroup.add(grp);
  }

  // 7. Slowly Drifting 3D Luminous Dust Particles (halved on mobile GPUs for 60fps)
  const dustCount = isMobileGpu ? 55 : 110;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustBasePositions = new Float32Array(dustCount * 3);
  const dustColors = new Float32Array(dustCount * 3);
  const palette = [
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
    const fx = (rx - Math.floor(rx) - 0.5) * (MAP_WIDTH - 2.2);
    const fz = (rz - Math.floor(rz) - 0.5) * (MAP_DEPTH - 2.2);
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
    size: 0.24,
    map: dustTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.72,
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
