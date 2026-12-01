import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TOMATO_FLIGHT_DURATION_MS,
  TOMATO_PARTICLE_MAX_COUNT,
  TOMATO_PARTICLE_MIN_COUNT,
  TOMATO_POP_BANNER_MS,
  TOMATO_SHAKE_DURATION_MS,
  TOMATO_SPLAT_FADEOUT_MS,
  TOMATO_SPLAT_HOLD_MS,
  TOMATO_SPLAT_TOTAL_MS,
  createTomatoBurstParticles,
  createTomatoDripTendrils,
  easeInOutTomato,
  hashStringSeed,
  sampleTomatoArc,
  stepTomatoParticle,
} from './tomatoSplatPhysics';
import { MAX_REACTION_MASTER_GAIN, playTomatoSplat } from './sfxEngine';

test('tomato splat timing constants match the requested juicy pacing', () => {
  assert.equal(TOMATO_FLIGHT_DURATION_MS, 680);
  assert.equal(TOMATO_SHAKE_DURATION_MS, 350);
  assert.equal(TOMATO_POP_BANNER_MS, 800);
  assert.equal(TOMATO_SPLAT_HOLD_MS, 1800);
  assert.equal(TOMATO_SPLAT_FADEOUT_MS, 500);
  assert.equal(TOMATO_SPLAT_TOTAL_MS, 2300);
  assert.ok(MAX_REACTION_MASTER_GAIN <= 0.25);
});

test('sampleTomatoArc flies along a high curved parabolic arc with rapid spin', () => {
  const start = sampleTomatoArc(100, 420, 620, 90, 0);
  const mid = sampleTomatoArc(100, 420, 620, 90, 0.5);
  const end = sampleTomatoArc(100, 420, 620, 90, 1);

  assert.equal(Math.round(start.x), 100);
  assert.equal(Math.round(start.y), 420);
  assert.equal(Math.round(end.x), 620);
  assert.equal(Math.round(end.y), 90);

  // Midpoint rises well above the straight line midpoint ((420 + 90) / 2 = 255)
  assert.ok(mid.y < 160, `Expected high parabolic lift at t=0.5, got y=${mid.y}`);
  assert.ok(mid.scale > start.scale && mid.scale > end.scale);
  assert.ok(Math.abs(end.rotationDeg) >= 700, 'Tomato should spin rapidly across flight');

  // Top-strip throws (e.g. MIRAGE player strip at y=66) stay cleanly inside the top viewport edge
  const topStripMid = sampleTomatoArc(480, 66, 620, 66, 0.5);
  assert.ok(topStripMid.y >= 28 && topStripMid.y < 50, `Expected safe visible arc peak, got y=${topStripMid.y}`);

  // Ease-in-out symmetry
  assert.equal(easeInOutTomato(0), 0);
  assert.equal(easeInOutTomato(0.5), 0.5);
  assert.equal(easeInOutTomato(1), 1);
});

test('createTomatoBurstParticles spawns 12-16 360-degree droplets, pulp bits, and yellow seeds', () => {
  const seed = hashStringSeed('rx-tomato-test-1');
  const particles = createTomatoBurstParticles(seed, 15);

  assert.ok(
    particles.length >= TOMATO_PARTICLE_MIN_COUNT && particles.length <= TOMATO_PARTICLE_MAX_COUNT,
  );
  assert.equal(particles.length, 15);

  const droplets = particles.filter((p) => p.kind === 'droplet');
  const pulp = particles.filter((p) => p.kind === 'pulp');
  const seeds = particles.filter((p) => p.kind === 'seed');

  assert.ok(droplets.length >= 6);
  assert.ok(pulp.length >= 3);
  assert.ok(seeds.length >= 3);

  // Covers all 4 quadrants (360-degree radial spray)
  const quadrants = new Set(
    particles.map((p) => {
      const qx = p.vx >= 0 ? 1 : 0;
      const qy = p.vy >= 0 ? 2 : 0;
      return qx + qy;
    }),
  );
  assert.equal(quadrants.size, 4);

  // Gravity pulls particles downward over time and drag slows horizontal velocity
  const p0 = particles[0];
  const s1 = stepTomatoParticle(p0, 0.15);
  const s2 = stepTomatoParticle(p0, 0.45);
  const sEnd = stepTomatoParticle(p0, p0.lifeSec + 0.1);
  assert.ok(s2.y > s1.y - 40);
  assert.equal(sEnd.opacity, 0);
});

test('createTomatoDripTendrils creates 5 downward oozing juicy tendrils', () => {
  const drips = createTomatoDripTendrils(42);
  assert.equal(drips.length, 5);
  for (const d of drips) {
    assert.ok(d.length >= 24 && d.length <= 65);
    assert.ok(d.durationMs >= 1000 && d.durationMs <= 1500);
    assert.ok(d.width >= 4 && d.width <= 10);
  }
});

test('playTomatoSplat synthesizes 3-stage wet squish safely without throwing in Node or with mock AudioContext', () => {
  // No window/AudioContext in Node -> safe no-op
  assert.doesNotThrow(() => playTomatoSplat());

  // Mock AudioContext to verify slap, wet burst, droplet scatter, and strict gain <= 0.25
  const createdOscillators: Array<{ type: string; started: boolean }> = [];
  const createdFilters: Array<{ type: string; freq: number }> = [];
  const createdBuffers: number[] = [];
  const masterGains: number[] = [];

  const makeParam = () => ({
    value: 0,
    setValueAtTime(v: number) {
      this.value = v;
    },
    linearRampToValueAtTime(v: number) {
      this.value = v;
    },
    exponentialRampToValueAtTime(v: number) {
      this.value = v;
    },
  });

  const mockCtx = {
    currentTime: 1.0,
    sampleRate: 44100,
    destination: {},
    createBuffer(_ch: number, len: number, sr: number) {
      createdBuffers.push(len);
      const data = new Float32Array(len);
      return {
        sampleRate: sr,
        getChannelData: () => data,
      };
    },
    createBufferSource() {
      return {
        buffer: null,
        connect() {},
        start() {},
        stop() {},
      };
    },
    createOscillator() {
      const osc = {
        type: 'sine',
        frequency: makeParam(),
        connect() {},
        start() {
          entry.started = true;
        },
        stop() {},
      };
      const entry = { type: osc.type, started: false };
      createdOscillators.push(entry);
      return osc;
    },
    createBiquadFilter() {
      const f = {
        type: 'lowpass',
        frequency: makeParam(),
        Q: makeParam(),
        connect() {},
      };
      const idx = createdFilters.length;
      createdFilters.push({ type: f.type, freq: 0 });
      return new Proxy(f, {
        set(target, prop, val) {
          if (prop === 'type') createdFilters[idx].type = String(val);
          (target as unknown as Record<PropertyKey, unknown>)[prop] = val;
          return true;
        },
      });
    },
    createGain() {
      const g = {
        gain: {
          setValueAtTime(v: number) {
            masterGains.push(v);
          },
          linearRampToValueAtTime() {},
          exponentialRampToValueAtTime() {},
        },
        connect() {},
      };
      return g;
    },
  } as unknown as AudioContext;

  assert.doesNotThrow(() => playTomatoSplat(mockCtx));
  // First gain set is master bus (<= 0.25)
  assert.ok(masterGains.length > 0 && masterGains[0] <= 0.25);
  // Uses bandpass filters for slap (220Hz), wet burst (600-1800Hz), and droplet scatter (2000-3500Hz)
  const bpFilters = createdFilters.filter((f) => f.type === 'bandpass');
  assert.ok(bpFilters.length >= 8, `Expected slap + wet burst + droplet scatter bandpass filters, got ${bpFilters.length}`);
  assert.ok(createdOscillators.length >= 4, 'Expected slap thud + squelch LFO + droplet pop oscillators');
});
