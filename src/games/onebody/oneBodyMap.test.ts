import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AGENT_RADIUS,
  AGENT_SPAWN,
  BANK_EXIT_ZONE,
  BANK_GUARDS,
  BANK_LASERS,
  BANK_SPAWN,
  BANK_STATIONS,
  BANK_WALLS,
  EXIT_ZONE,
  LAB_EXIT_ZONE,
  LAB_GUARDS,
  LAB_LASERS,
  LAB_SPAWN,
  LAB_STATIONS,
  LAB_WALLS,
  MAP_DEPTH,
  MAP_WIDTH,
  MUSEUM_STATIONS,
  MUSEUM_WALLS,
  ONEBODY_MAP_LIST,
  ONEBODY_MAPS,
  PENTHOUSE_EXIT_ZONE,
  PENTHOUSE_GUARDS,
  PENTHOUSE_LASERS,
  PENTHOUSE_SPAWN,
  PENTHOUSE_STATIONS,
  PENTHOUSE_WALLS,
  RIAD_EXIT_ZONE,
  RIAD_GUARDS,
  RIAD_LASERS,
  RIAD_SPAWN,
  RIAD_STATIONS,
  RIAD_WALLS,
  STATION_INTERACT_RADIUS,
  circleIntersectsWall,
  computeSurveillanceCameraParams,
  findNearestStation,
  getActiveMapWalls,
  getOneBodyMap,
  isValidOneBodyMapId,
  moveAgentWithWallSlide,
  resolveOneBodyMapId,
} from './oneBodyMap';
import {
  createInitialGuardStates,
  evaluateLaserState,
  findTrippedLaser,
  isAgentSpottedByGuard,
  segmentIntersectsWallAABB,
} from './oneBodySecurityLogic';

describe('oneBodyMap geometry and physics', () => {
  it('places agent spawn completely free of wall collisions and far from stations', () => {
    for (const wall of MUSEUM_WALLS) {
      assert.equal(
        circleIntersectsWall(AGENT_SPAWN.x, AGENT_SPAWN.z, AGENT_RADIUS + 0.25, wall),
        false,
        `Agent spawn overlaps wall ${wall.id}`
      );
    }

    const nearAtSpawn = findNearestStation(AGENT_SPAWN.x, AGENT_SPAWN.z);
    assert.equal(nearAtSpawn, null, 'Agent spawn should start outside station proximity so Hands shows idle gloves first');
  });

  it('keeps exit zone free of wall collisions', () => {
    for (const wall of MUSEUM_WALLS) {
      assert.equal(
        circleIntersectsWall(EXIT_ZONE.x, EXIT_ZONE.z, AGENT_RADIUS + 0.3, wall),
        false,
        `Exit zone center overlaps wall ${wall.id}`
      );
    }
  });

  it('provides an unobstructed standing spot within 2.5 units in front of every station', () => {
    assert.equal(MUSEUM_STATIONS.length, 4);
    for (const station of MUSEUM_STATIONS) {
      const standDist = station.id === 'diamond_case' ? 1.55 : 1.15;
      const sx = station.x + station.normalX * standDist;
      const sz = station.z + station.normalZ * standDist;

      for (const wall of MUSEUM_WALLS) {
        assert.equal(
          circleIntersectsWall(sx, sz, AGENT_RADIUS, wall),
          false,
          `Standing spot for ${station.id} overlaps ${wall.id}`
        );
      }

      const detected = findNearestStation(sx, sz);
      assert.ok(detected, `Expected ${station.id} to be detected from standing spot`);
      assert.equal(detected.station.id, station.id);
      assert.ok(detected.distance <= STATION_INTERACT_RADIUS);
    }
  });

  it('slides cleanly along walls when moving diagonally into an obstacle and reports exact bump normal', () => {
    // Move directly west into the west perimeter wall (inner face at x = -11.4) while sliding north
    const startX = -10.85;
    const startZ = 2.0;
    const result = moveAgentWithWallSlide(startX, startZ, -6.0, -4.0, 0.04);

    assert.equal(result.bumped, true);
    assert.equal(result.bumpedWallId, 'wall_west');
    assert.ok(result.bumpNormalX > 0.85, `Expected eastward bump normal, got ${result.bumpNormalX}`);
    assert.ok(result.z < startZ, 'Expected smooth northward wall sliding along Z axis');
    assert.ok(result.x >= -11.4 + AGENT_RADIUS - 0.01, 'Agent must not penetrate west perimeter wall');
  });

  it('detects nearest station strictly within 2.5 units and returns null beyond 2.5 units', () => {
    const keypad = MUSEUM_STATIONS.find((s) => s.id === 'keypad')!;
    const inside = findNearestStation(keypad.x, keypad.z + 2.45);
    assert.ok(inside);
    assert.equal(inside.station.id, 'keypad');

    const outside = findNearestStation(keypad.x, keypad.z + 2.65);
    assert.equal(outside, null);
  });

  it('frames the entire 24x18 museum cleanly on both desktop widescreen and portrait mobile', () => {
    const desktop = computeSurveillanceCameraParams(1440 / 900, MAP_WIDTH, MAP_DEPTH);
    const mobile = computeSurveillanceCameraParams(390 / 844, MAP_WIDTH, MAP_DEPTH);

    assert.ok(desktop.y > 18 && desktop.z > 10);
    assert.ok(mobile.y > desktop.y, 'Portrait mobile should pull back higher so full 24-unit width fits');
    assert.ok(mobile.fov >= desktop.fov);
  });
});

describe('oneBodyMap multi-map registry, Cyber Bank, Secret Lab, Cyber Penthouse & Royal Riad', () => {
  it('registers all 5 maps (museum, bank, lab, penthouse, riad) with valid fallback and anti-repeat random resolver', () => {
    assert.equal(ONEBODY_MAP_LIST.length, 5);
    assert.ok(ONEBODY_MAPS.museum);
    assert.ok(ONEBODY_MAPS.bank);
    assert.ok(ONEBODY_MAPS.lab);
    assert.ok(ONEBODY_MAPS.penthouse);
    assert.ok(ONEBODY_MAPS.riad);
    assert.equal(isValidOneBodyMapId('museum'), true);
    assert.equal(isValidOneBodyMapId('bank'), true);
    assert.equal(isValidOneBodyMapId('lab'), true);
    assert.equal(isValidOneBodyMapId('penthouse'), true);
    assert.equal(isValidOneBodyMapId('riad'), true);
    assert.equal(isValidOneBodyMapId('random'), false);
    assert.equal(isValidOneBodyMapId(null), false);

    assert.equal(getOneBodyMap('bank').id, 'bank');
    assert.equal(getOneBodyMap('lab').id, 'lab');
    assert.equal(getOneBodyMap('penthouse').id, 'penthouse');
    assert.equal(getOneBodyMap('riad').id, 'riad');
    assert.equal(getOneBodyMap('unknown_map').id, 'museum');
    assert.equal(getOneBodyMap(undefined).id, 'museum');

    // Explicit choice always returns itself
    assert.equal(resolveOneBodyMapId('museum', 'museum'), 'museum');
    assert.equal(resolveOneBodyMapId('bank', 'bank'), 'bank');
    assert.equal(resolveOneBodyMapId('lab', 'lab'), 'lab');
    assert.equal(resolveOneBodyMapId('penthouse', 'penthouse'), 'penthouse');
    assert.equal(resolveOneBodyMapId('riad', 'riad'), 'riad');

    // Random choice never repeats previousMapId across all 5 maps
    for (let i = 0; i < 15; i += 1) {
      const r = i / 15;
      const fromMuseum = resolveOneBodyMapId('random', 'museum', () => r);
      const fromBank = resolveOneBodyMapId('random', 'bank', () => r);
      const fromLab = resolveOneBodyMapId('random', 'lab', () => r);
      const fromPenthouse = resolveOneBodyMapId('random', 'penthouse', () => r);
      const fromRiad = resolveOneBodyMapId('random', 'riad', () => r);
      assert.notEqual(fromMuseum, 'museum');
      assert.notEqual(fromBank, 'bank');
      assert.notEqual(fromLab, 'lab');
      assert.notEqual(fromPenthouse, 'penthouse');
      assert.notEqual(fromRiad, 'riad');
    }
  });

  it('keeps Cyber Bank spawn clear of walls, stations, lasers (full cycle), and starting guard cones', () => {
    const bank = getOneBodyMap('bank');
    const closedWalls = getActiveMapWalls(bank, false);

    for (const wall of closedWalls) {
      assert.equal(
        circleIntersectsWall(BANK_SPAWN.x, BANK_SPAWN.z, AGENT_RADIUS + 0.25, wall),
        false,
        `Bank spawn overlaps wall ${wall.id}`
      );
    }

    assert.equal(
      findNearestStation(BANK_SPAWN.x, BANK_SPAWN.z, BANK_STATIONS),
      null,
      'Bank spawn should start outside station proximity'
    );

    // Check lasers across a full 12-second cycle at 0.25s intervals
    assert.equal(BANK_LASERS.length, 4);
    for (let t = 0; t <= 12; t += 0.25) {
      const evaluated = BANK_LASERS.map((l) => evaluateLaserState(l, t, false));
      const hit = findTrippedLaser(BANK_SPAWN.x, BANK_SPAWN.z, evaluated);
      assert.equal(hit, null, `Bank spawn hit by laser ${hit?.id} at t=${t}s`);
    }

    // Check starting guard cones
    const guards = createInitialGuardStates(BANK_GUARDS);
    assert.equal(guards.length, 2);
    for (const guard of guards) {
      assert.equal(
        isAgentSpottedByGuard(guard, BANK_SPAWN.x, BANK_SPAWN.z, closedWalls),
        false,
        `Bank spawn spotted by starting guard ${guard.id}`
      );
    }
  });

  it('keeps Cyber Bank exit zone clear and every station unobstructed and reachable', () => {
    const bank = getOneBodyMap('bank');
    const openWalls = getActiveMapWalls(bank, true);

    for (const wall of openWalls) {
      assert.equal(
        circleIntersectsWall(BANK_EXIT_ZONE.x, BANK_EXIT_ZONE.z, AGENT_RADIUS + 0.3, wall),
        false,
        `Bank exit zone overlaps wall ${wall.id}`
      );
    }

    assert.equal(BANK_STATIONS.length, 4);
    for (const station of BANK_STATIONS) {
      const standDist = station.id === 'diamond_case' ? 1.55 : 1.15;
      const sx = station.x + station.normalX * standDist;
      const sz = station.z + station.normalZ * standDist;

      for (const wall of openWalls) {
        assert.equal(
          circleIntersectsWall(sx, sz, AGENT_RADIUS, wall),
          false,
          `Cyber Bank standing spot for ${station.id} overlaps ${wall.id}`
        );
      }

      const detected = findNearestStation(sx, sz, BANK_STATIONS);
      assert.ok(detected, `Expected Cyber Bank station ${station.id} to be detected`);
      assert.equal(detected.station.id, station.id);
      assert.ok(detected.distance <= STATION_INTERACT_RADIUS);
    }
  });

  it('blocks Cyber Bank vault entrance while closed and opens cleanly when vaultDoorOpen is true', () => {
    const bank = getOneBodyMap('bank');
    const closedWalls = getActiveMapWalls(bank, false);
    const openWalls = getActiveMapWalls(bank, true);

    assert.equal(closedWalls.length, BANK_WALLS.length + 1);
    assert.equal(openWalls.length, BANK_WALLS.length);

    // Attempt to walk north through vault doorway (BANK_VAULT_DOOR_WALL at z = -2.7, south face at -2.45)
    let bx = 0;
    let bz = -1.9;
    let blockedHit = false;
    let blockedWallId: string | null = null;
    for (let i = 0; i < 6; i += 1) {
      const step = moveAgentWithWallSlide(bx, bz, 0, -5.0, 0.05, AGENT_RADIUS, closedWalls);
      bx = step.x;
      bz = step.z;
      if (step.bumped) {
        blockedHit = true;
        blockedWallId = step.bumpedWallId;
      }
    }
    assert.equal(blockedHit, true);
    assert.equal(blockedWallId, 'vault_door');
    assert.ok(bz >= -2.45 + AGENT_RADIUS - 0.02, 'Closed vault door must block northward entry');

    let ox = 0;
    let oz = -1.9;
    let openHit = false;
    for (let i = 0; i < 6; i += 1) {
      const step = moveAgentWithWallSlide(ox, oz, 0, -5.0, 0.05, AGENT_RADIUS, openWalls);
      ox = step.x;
      oz = step.z;
      if (step.bumped) openHit = true;
    }
    assert.equal(openHit, false);
    assert.ok(oz < -3.0, 'Agent should pass cleanly through open Cyber Bank vault door');
  });

  it('keeps all Cyber Bank guard patrol segments free of wall intersections', () => {
    const bank = getOneBodyMap('bank');
    const closedWalls = getActiveMapWalls(bank, false);

    for (const guard of BANK_GUARDS) {
      const pts = guard.waypoints;
      for (let i = 0; i < pts.length; i += 1) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        for (const wall of closedWalls) {
          assert.equal(
            segmentIntersectsWallAABB(a.x, a.z, b.x, b.z, wall),
            false,
            `Guard ${guard.id} patrol segment ${i} intersects wall ${wall.id}`
          );
        }
      }
    }
  });

  it('keeps Secret Lab spawn clear of walls, stations, all 5 lasers (full cycle), and starting guard cones', () => {
    const lab = getOneBodyMap('lab');
    const closedWalls = getActiveMapWalls(lab, false);

    for (const wall of closedWalls) {
      assert.equal(
        circleIntersectsWall(LAB_SPAWN.x, LAB_SPAWN.z, AGENT_RADIUS + 0.25, wall),
        false,
        `Lab spawn overlaps wall ${wall.id}`
      );
    }

    assert.equal(
      findNearestStation(LAB_SPAWN.x, LAB_SPAWN.z, LAB_STATIONS),
      null,
      'Lab spawn should start outside station proximity'
    );

    assert.equal(LAB_LASERS.length, 5);
    for (let t = 0; t <= 12; t += 0.25) {
      const evaluated = LAB_LASERS.map((l) => evaluateLaserState(l, t, false));
      const hit = findTrippedLaser(LAB_SPAWN.x, LAB_SPAWN.z, evaluated);
      assert.equal(hit, null, `Lab spawn hit by laser ${hit?.id} at t=${t}s`);
    }

    const guards = createInitialGuardStates(LAB_GUARDS);
    assert.equal(guards.length, 2);
    for (const guard of guards) {
      assert.equal(
        isAgentSpottedByGuard(guard, LAB_SPAWN.x, LAB_SPAWN.z, closedWalls),
        false,
        `Lab spawn spotted by starting guard ${guard.id}`
      );
    }
  });

  it('keeps Secret Lab NW exit zone clear and all 4 stations unobstructed and reachable', () => {
    const lab = getOneBodyMap('lab');
    const openWalls = getActiveMapWalls(lab, true);

    for (const wall of openWalls) {
      assert.equal(
        circleIntersectsWall(LAB_EXIT_ZONE.x, LAB_EXIT_ZONE.z, AGENT_RADIUS + 0.3, wall),
        false,
        `Lab exit zone overlaps wall ${wall.id}`
      );
    }

    assert.equal(LAB_STATIONS.length, 4);
    for (const station of LAB_STATIONS) {
      const standDist = station.id === 'diamond_case' ? 1.55 : 1.15;
      const sx = station.x + station.normalX * standDist;
      const sz = station.z + station.normalZ * standDist;

      for (const wall of openWalls) {
        assert.equal(
          circleIntersectsWall(sx, sz, AGENT_RADIUS, wall),
          false,
          `Secret Lab standing spot for ${station.id} overlaps ${wall.id}`
        );
      }

      const detected = findNearestStation(sx, sz, LAB_STATIONS);
      assert.ok(detected, `Expected Secret Lab station ${station.id} to be detected`);
      assert.equal(detected.station.id, station.id);
      assert.ok(detected.distance <= STATION_INTERACT_RADIUS);
    }
  });

  it('blocks Secret Lab vertical Z-axis SE vault entrance while closed and passes cleanly when open', () => {
    const lab = getOneBodyMap('lab');
    const closedWalls = getActiveMapWalls(lab, false);
    const openWalls = getActiveMapWalls(lab, true);

    assert.equal(closedWalls.length, LAB_WALLS.length + 1);
    assert.equal(openWalls.length, LAB_WALLS.length);
    assert.ok(lab.vaultDoor.d > lab.vaultDoor.w, 'Secret Lab vault door must be vertical along Z axis');

    // Attempt to walk east through vertical SE vault doorway (LAB_VAULT_DOOR_WALL at x = 4.8, west face at 4.55)
    let bx = 4.0;
    let bz = 4.8;
    let blockedHit = false;
    let blockedWallId: string | null = null;
    for (let i = 0; i < 6; i += 1) {
      const step = moveAgentWithWallSlide(bx, bz, 5.0, 0, 0.05, AGENT_RADIUS, closedWalls);
      bx = step.x;
      bz = step.z;
      if (step.bumped) {
        blockedHit = true;
        blockedWallId = step.bumpedWallId;
      }
    }
    assert.equal(blockedHit, true);
    assert.equal(blockedWallId, 'vault_door');
    assert.ok(bx <= 4.55 - AGENT_RADIUS + 0.02, 'Closed vertical vault door must block eastward entry');

    let ox = 4.0;
    let oz = 4.8;
    let openHit = false;
    for (let i = 0; i < 6; i += 1) {
      const step = moveAgentWithWallSlide(ox, oz, 5.0, 0, 0.05, AGENT_RADIUS, openWalls);
      ox = step.x;
      oz = step.z;
      if (step.bumped) openHit = true;
    }
    assert.equal(openHit, false);
    assert.ok(ox > 5.2, 'Agent should pass cleanly eastward through open Secret Lab vault door');
  });

  it('keeps all Secret Lab guard patrol segments free of wall intersections', () => {
    const lab = getOneBodyMap('lab');
    const closedWalls = getActiveMapWalls(lab, false);

    for (const guard of LAB_GUARDS) {
      const pts = guard.waypoints;
      for (let i = 0; i < pts.length; i += 1) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        for (const wall of closedWalls) {
          assert.equal(
            segmentIntersectsWallAABB(a.x, a.z, b.x, b.z, wall),
            false,
            `Lab guard ${guard.id} patrol segment ${i} intersects wall ${wall.id}`
          );
        }
      }
    }
  });

  it('keeps Cyber Penthouse spawn clear of walls, stations, all 5 lasers (full cycle), and starting guard cones', () => {
    const ph = getOneBodyMap('penthouse');
    const closedWalls = getActiveMapWalls(ph, false);

    for (const wall of closedWalls) {
      assert.equal(
        circleIntersectsWall(PENTHOUSE_SPAWN.x, PENTHOUSE_SPAWN.z, AGENT_RADIUS + 0.25, wall),
        false,
        `Penthouse spawn overlaps wall ${wall.id}`
      );
    }

    assert.equal(
      findNearestStation(PENTHOUSE_SPAWN.x, PENTHOUSE_SPAWN.z, PENTHOUSE_STATIONS),
      null,
      'Penthouse spawn should start outside station proximity'
    );

    assert.equal(PENTHOUSE_LASERS.length, 5);
    for (let t = 0; t <= 12; t += 0.25) {
      const evaluated = PENTHOUSE_LASERS.map((l) => evaluateLaserState(l, t, false));
      const hit = findTrippedLaser(PENTHOUSE_SPAWN.x, PENTHOUSE_SPAWN.z, evaluated);
      assert.equal(hit, null, `Penthouse spawn hit by laser ${hit?.id} at t=${t}s`);
    }

    const guards = createInitialGuardStates(PENTHOUSE_GUARDS);
    assert.equal(guards.length, 2);
    for (const guard of guards) {
      assert.equal(
        isAgentSpottedByGuard(guard, PENTHOUSE_SPAWN.x, PENTHOUSE_SPAWN.z, closedWalls),
        false,
        `Penthouse spawn spotted by starting guard ${guard.id}`
      );
    }
  });

  it('keeps Cyber Penthouse NE Helipad exit clear and all 4 stations unobstructed and reachable', () => {
    const ph = getOneBodyMap('penthouse');
    const openWalls = getActiveMapWalls(ph, true);

    for (const wall of openWalls) {
      assert.equal(
        circleIntersectsWall(PENTHOUSE_EXIT_ZONE.x, PENTHOUSE_EXIT_ZONE.z, AGENT_RADIUS + 0.3, wall),
        false,
        `Penthouse exit helipad overlaps wall ${wall.id}`
      );
    }

    assert.equal(PENTHOUSE_STATIONS.length, 4);
    for (const station of PENTHOUSE_STATIONS) {
      const standDist = station.id === 'diamond_case' ? 1.55 : 1.15;
      const sx = station.x + station.normalX * standDist;
      const sz = station.z + station.normalZ * standDist;

      for (const wall of openWalls) {
        assert.equal(
          circleIntersectsWall(sx, sz, AGENT_RADIUS, wall),
          false,
          `Cyber Penthouse standing spot for ${station.id} overlaps ${wall.id}`
        );
      }

      const detected = findNearestStation(sx, sz, PENTHOUSE_STATIONS);
      assert.ok(detected, `Expected Cyber Penthouse station ${station.id} to be detected`);
      assert.equal(detected.station.id, station.id);
      assert.ok(detected.distance <= STATION_INTERACT_RADIUS);
    }
  });

  it('blocks Cyber Penthouse NW vault entrance while closed and passes cleanly when open', () => {
    const ph = getOneBodyMap('penthouse');
    const closedWalls = getActiveMapWalls(ph, false);
    const openWalls = getActiveMapWalls(ph, true);

    assert.equal(closedWalls.length, PENTHOUSE_WALLS.length + 1);
    assert.equal(openWalls.length, PENTHOUSE_WALLS.length);
    assert.ok(ph.vaultDoor.w > ph.vaultDoor.d, 'Cyber Penthouse vault door must be horizontal along X axis');

    // Attempt to walk north through horizontal NW vault doorway (PENTHOUSE_VAULT_DOOR_WALL at x = -8.0, z = -1.7, south face at -1.45)
    let bx = -8.0;
    let bz = -0.9;
    let blockedHit = false;
    let blockedWallId: string | null = null;
    for (let i = 0; i < 6; i += 1) {
      const step = moveAgentWithWallSlide(bx, bz, 0, -5.0, 0.05, AGENT_RADIUS, closedWalls);
      bx = step.x;
      bz = step.z;
      if (step.bumped) {
        blockedHit = true;
        blockedWallId = step.bumpedWallId;
      }
    }
    assert.equal(blockedHit, true);
    assert.equal(blockedWallId, 'vault_door');
    assert.ok(bz >= -1.45 + AGENT_RADIUS - 0.02, 'Closed NW vault door must block northward entry');

    let ox = -8.0;
    let oz = -0.9;
    let openHit = false;
    for (let i = 0; i < 6; i += 1) {
      const step = moveAgentWithWallSlide(ox, oz, 0, -5.0, 0.05, AGENT_RADIUS, openWalls);
      ox = step.x;
      oz = step.z;
      if (step.bumped) openHit = true;
    }
    assert.equal(openHit, false);
    assert.ok(oz < -2.1, 'Agent should pass cleanly northward through open Cyber Penthouse vault door');
  });

  it('keeps all Cyber Penthouse guard patrol segments free of wall intersections', () => {
    const ph = getOneBodyMap('penthouse');
    const closedWalls = getActiveMapWalls(ph, false);

    for (const guard of PENTHOUSE_GUARDS) {
      const pts = guard.waypoints;
      for (let i = 0; i < pts.length; i += 1) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        for (const wall of closedWalls) {
          assert.equal(
            segmentIntersectsWallAABB(a.x, a.z, b.x, b.z, wall),
            false,
            `Penthouse guard ${guard.id} patrol segment ${i} intersects wall ${wall.id}`
          );
        }
      }
    }
  });

  it('keeps Royal Riad spawn clear of walls, stations, all 5 lasers (full cycle), and starting guard cones', () => {
    const riad = getOneBodyMap('riad');
    const closedWalls = getActiveMapWalls(riad, false);

    for (const wall of closedWalls) {
      assert.equal(
        circleIntersectsWall(RIAD_SPAWN.x, RIAD_SPAWN.z, AGENT_RADIUS + 0.25, wall),
        false,
        `Royal Riad spawn overlaps wall ${wall.id}`
      );
    }

    assert.equal(
      findNearestStation(RIAD_SPAWN.x, RIAD_SPAWN.z, RIAD_STATIONS),
      null,
      'Royal Riad spawn should start outside station proximity'
    );

    assert.equal(RIAD_LASERS.length, 5);
    for (let t = 0; t <= 12; t += 0.25) {
      const evaluated = RIAD_LASERS.map((l) => evaluateLaserState(l, t, false));
      const hit = findTrippedLaser(RIAD_SPAWN.x, RIAD_SPAWN.z, evaluated);
      assert.equal(hit, null, `Royal Riad spawn hit by laser ${hit?.id} at t=${t}s`);
    }

    const guards = createInitialGuardStates(RIAD_GUARDS);
    assert.equal(guards.length, 2);
    for (const guard of guards) {
      assert.equal(
        isAgentSpottedByGuard(guard, RIAD_SPAWN.x, RIAD_SPAWN.z, closedWalls),
        false,
        `Royal Riad spawn spotted by starting guard ${guard.id}`
      );
    }
  });

  it('keeps Royal Riad SE Garden exit clear and all 4 stations unobstructed and reachable', () => {
    const riad = getOneBodyMap('riad');
    const openWalls = getActiveMapWalls(riad, true);

    for (const wall of openWalls) {
      assert.equal(
        circleIntersectsWall(RIAD_EXIT_ZONE.x, RIAD_EXIT_ZONE.z, AGENT_RADIUS + 0.3, wall),
        false,
        `Royal Riad SE exit medallion overlaps wall ${wall.id}`
      );
    }

    assert.equal(RIAD_STATIONS.length, 4);
    for (const station of RIAD_STATIONS) {
      const standDist = station.id === 'diamond_case' ? 1.55 : 1.15;
      const sx = station.x + station.normalX * standDist;
      const sz = station.z + station.normalZ * standDist;

      for (const wall of openWalls) {
        assert.equal(
          circleIntersectsWall(sx, sz, AGENT_RADIUS, wall),
          false,
          `Royal Riad standing spot for ${station.id} overlaps ${wall.id}`
        );
      }

      const detected = findNearestStation(sx, sz, RIAD_STATIONS);
      assert.ok(detected, `Expected Royal Riad station ${station.id} to be detected`);
      assert.equal(detected.station.id, station.id);
      assert.ok(detected.distance <= STATION_INTERACT_RADIUS);
    }
  });

  it('blocks Royal Riad SW Treasury Vault gate while closed and passes cleanly southward when open', () => {
    const riad = getOneBodyMap('riad');
    const closedWalls = getActiveMapWalls(riad, false);
    const openWalls = getActiveMapWalls(riad, true);

    assert.equal(closedWalls.length, RIAD_WALLS.length + 1);
    assert.equal(openWalls.length, RIAD_WALLS.length);
    assert.ok(riad.vaultDoor.w > riad.vaultDoor.d, 'Royal Riad vault door must be horizontal along X axis');

    // Attempt to walk south through horizontal SW vault doorway (RIAD_VAULT_DOOR_WALL at x = -7.3, z = 2.2, north face at 1.95)
    let bx = -7.3;
    let bz = 1.4;
    let blockedHit = false;
    let blockedWallId: string | null = null;
    for (let i = 0; i < 6; i += 1) {
      const step = moveAgentWithWallSlide(bx, bz, 0, 5.0, 0.05, AGENT_RADIUS, closedWalls);
      bx = step.x;
      bz = step.z;
      if (step.bumped) {
        blockedHit = true;
        blockedWallId = step.bumpedWallId;
      }
    }
    assert.equal(blockedHit, true);
    assert.equal(blockedWallId, 'vault_door');
    assert.ok(bz <= 1.95 - AGENT_RADIUS + 0.02, 'Closed SW vault gate must block southward entry');

    let ox = -7.3;
    let oz = 1.4;
    let openHit = false;
    for (let i = 0; i < 6; i += 1) {
      const step = moveAgentWithWallSlide(ox, oz, 0, 5.0, 0.05, AGENT_RADIUS, openWalls);
      ox = step.x;
      oz = step.z;
      if (step.bumped) openHit = true;
    }
    assert.equal(openHit, false);
    assert.ok(oz > 2.6, 'Agent should pass cleanly southward through open Royal Riad vault gate');
  });

  it('keeps all Royal Riad guard patrol segments free of wall intersections', () => {
    const riad = getOneBodyMap('riad');
    const closedWalls = getActiveMapWalls(riad, false);

    for (const guard of RIAD_GUARDS) {
      const pts = guard.waypoints;
      for (let i = 0; i < pts.length; i += 1) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        for (const wall of closedWalls) {
          assert.equal(
            segmentIntersectsWallAABB(a.x, a.z, b.x, b.z, wall),
            false,
            `Royal Riad guard ${guard.id} patrol segment ${i} intersects wall ${wall.id}`
          );
        }
      }
    }
  });
});



