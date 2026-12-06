import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AGENT_RADIUS,
  AGENT_SPAWN,
  EXIT_ZONE,
  MAP_DEPTH,
  MAP_WIDTH,
  MUSEUM_STATIONS,
  MUSEUM_WALLS,
  STATION_INTERACT_RADIUS,
  circleIntersectsWall,
  computeSurveillanceCameraParams,
  findNearestStation,
  moveAgentWithWallSlide,
} from './oneBodyMap';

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
