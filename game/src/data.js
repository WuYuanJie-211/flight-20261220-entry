// GALE COAST: CROSSWIND COURIER — world data: seeded archipelago, 64 rings,
// 8 drop zones, 10 thermals, 6 squalls, 240 landmarks, 40 couriers, 20
// shifts, gale weather. The counts strip prints these array lengths.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 39 rival couriers; with the player the field is 40.
const COURIER_NAMES = [
  'MARA VOSS', 'JUN PARK', 'PETRA LIND', 'MIRA SOL', 'TOMAS REY', 'INES DUARTE',
  'KOFI MENSAH', 'ELIF DEMIR', 'LENA FROST', 'OMAR HADDAD', 'SOFIA MARE', 'PIOTR NOWAK',
  'ANA BELTRAN', 'YUKI SORA', 'NILS BERG', 'RUTH ADLER', 'CARLO MENA', 'HANA KIM',
  'IVAN PETROV', 'LUCIA FERRER', 'MILO HART', 'NORA SELIM', 'OTTO WEIL', 'PAULA RUIZ',
  'QUINN ADAIR', 'RHEA KOSTA', 'SVEN OLAF', 'TARA NIGHT', 'VEX HOLT', 'VERA LOM',
  'WALT FERRY', 'HUGO REIN', 'IRIS KANE', 'JONAS BECK', 'KIRA SATO', 'LEON MARSH',
  'MAYA ITO', 'NOEL FROST', 'OPAL REYES',
];

// Rival flight plans: factor scales the shared speed profile, cap limits
// gale speed, stormFactor scales headwind slowdown, startZ/lane/dy place the
// courier, baseScore is the settled ladder total.
const COURIER_PLANS = {
  'MARA VOSS': { factor: 0.95, startZ: 900, stormFactor: 0.3, lane: -60, dy: 10, baseScore: 31750 },
  'JUN PARK': { factor: 0.52, startZ: 588, stormFactor: 0.5, lane: -33, dy: -6, baseScore: 28600 },
  'PETRA LIND': { factor: 0.44, startZ: 646.5, stormFactor: 0.5, lane: 72, dy: -4, baseScore: 27700 },
  'MIRA SOL': { factor: 1.32, startZ: -48, stormFactor: 0.05, cap: 42.5, lane: -30, dy: 6, baseScore: 30350 },
  'TOMAS REY': { factor: 1.0, startZ: -400, stormFactor: 0.15, lane: -44, dy: -3, baseScore: 31250 },
  'INES DUARTE': { factor: 0.99, startZ: -584, stormFactor: 0.92, lane: 8, dy: 2, baseScore: 30950 },
  'KOFI MENSAH': { factor: 1.04, startZ: -600, stormFactor: 0.15, lane: -12, dy: 7, baseScore: 30650 },
  // VEX rides the gale wall just ahead at the cockpit beat.
  'VEX HOLT': { factor: 1.18, startZ: -895, stormFactor: 0.1, cap: 46, lane: 40, dy: 4, baseScore: 29950 },
};

function courierPlan(name, i) {
  if (COURIER_PLANS[name]) return { name, cap: 999, ...COURIER_PLANS[name] };
  return {
    name,
    factor: 0.55 + ((i * 7) % 6) * 0.05,
    startZ: -2600 + ((i * 211) % 1700),
    stormFactor: 0.3 + ((i * 3) % 5) * 0.05,
    cap: 999,
    lane: ((i * 37) % 61) - 30,
    dy: ((i * 11) % 9) - 4,
    baseScore: 17200 + ((i * 137) % 12200),
  };
}

const SHIFT_NAMES = [
  'DAWN PATROL', 'MORNING MAIL', 'HARBOUR RUN', 'NOON EXPRESS', 'CLIFF LINE',
  'FOG LIFT', 'AFTERNOON POST', 'GALE WATCH', 'DUSK FERRY', 'LANTERN RUN',
  'STORM EDGE', 'NIGHT FREIGHT', 'MOON TIDE', 'LAST LIGHT', 'FIRST LIGHT', 'COAST WATCH',
  'CROSSWIND RUN', 'MAIL DROP', 'HARBOUR LIGHTS', 'FINAL APPROACH',
];

const LANDMARK_TYPES = [
  'house', 'house', 'house', 'pine', 'pines', 'buoy', 'trawler', 'windmill',
  'mast', 'hangar', 'church', 'watertower', 'crane', 'pier', 'silo', 'beacon', 'turbine',
  'containers', 'marina', 'ferry', 'freighter', 'rig',
];

export const COURSE = {
  ringCount: 64,
  ringSpacing: 290, // rings 1–28: coastal sector
  finalSpacing: 132, // rings 29–64: storm-sector slalom
  firstRingZ: 520,
  ringRadius: 27,
  startRunway: { x: 0, z0: -40, z1: 300, halfWidth: 16 },
  endRunway: { z0: 13680, z1: 14080, halfWidth: 16 },
  storm: { z0: 5200, z1: 8400 },
  harbour: { z0: 7900, z1: 8850 },
  timeLimit: 360,
  parTime: 250,
};

export function ringZ(index) {
  if (index < 28) return COURSE.firstRingZ + index * COURSE.ringSpacing;
  return ringZ(27) + (index - 27) * COURSE.finalSpacing;
}

// Course centreline phases.
export const PHASES = { p1: 0.2, p2: 1.9 };

// Gale turbulence phases.
export const TURB = { slowPh: 3.7, fastPh: 1.6, exitAmp: 32, exitPh: 0.662 };
export function courseCenterX(z) {
  return 430 * Math.sin(z * 0.00042 + PHASES.p1) + 160 * Math.sin(z * 0.00131 + PHASES.p2);
}

// Ring altitude anchors plus a sine weave.
const ALT_ANCHORS = [[1, 186], [3, 194.9], [17, 184.0], [28, 121.25], [48, 92], [64, 74]];
function ringAltBase(n) {
  for (let i = 1; i < ALT_ANCHORS.length; i++) {
    const [n1, a1] = ALT_ANCHORS[i];
    if (n <= n1) {
      const [n0, a0] = ALT_ANCHORS[i - 1];
      return a0 + ((a1 - a0) * (n - n0)) / (n1 - n0);
    }
  }
  return ALT_ANCHORS[ALT_ANCHORS.length - 1][1];
}

function hashNoise(ix, iz, seed) {
  let h = (ix * 374761393 + iz * 668265263 + seed * 974711) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise(x, z, seed) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hashNoise(ix, iz, seed), b = hashNoise(ix + 1, iz, seed);
  const c = hashNoise(ix, iz + 1, seed), d = hashNoise(ix + 1, iz + 1, seed);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

export function buildWorld(seed) {
  const rng = makeRng(seed);

  // Islands: seeded bumps plus hand-placed anchors.
  const islands = [
    { x: courseCenterX(1500) - 260, z: 1500, r: 520, peak: 95 },
    { x: courseCenterX(8600) + 120, z: 8600, r: 760, peak: 70 },
    // Drop-harbour island under ring 46.
    { x: courseCenterX(10700) + 170, z: 10700, r: 720, peak: 62 },
    { x: courseCenterX(13880), z: 13880, r: 615, peak: 46 },
    { x: 0, z: 120, r: 640, peak: 38 },
  ];
  for (let i = 0; i < 15; i++) {
    const z = 600 + rng() * 13000;
    islands.push({
      x: courseCenterX(z) + (rng() - 0.5) * 1900,
      z, r: 380 + rng() * 620, peak: 34 + rng() * 95,
    });
  }

  function rawHeight(x, z) {
    let h = -14;
    for (const isl of islands) {
      const dx = x - isl.x, dz = z - isl.z;
      const d = Math.sqrt(dx * dx + dz * dz) / isl.r;
      if (d < 1.6) {
        const fall = Math.max(0, 1 - d * d);
        h = Math.max(h, -6 + isl.peak * fall * fall);
      }
    }
    const ridge = valueNoise(x * 0.004, z * 0.004, seed) * 0.65
      + valueNoise(x * 0.016, z * 0.016, seed + 7) * 0.35;
    if (h > 0) h += (ridge - 0.42) * 26 * Math.min(1, h / 30);
    // Flight corridor stays below the lowest ring.
    const corridor = Math.abs(x - courseCenterX(z));
    if (corridor < 150) {
      const cap = 34 + corridor * 0.55;
      if (h > cap) h = cap + (h - cap) * (corridor / 150) * 0.35;
    }
    // Flatten both runway pads.
    const pads = [
      { x: COURSE.startRunway.x, z: 130, r: 300 },
      { x: courseCenterX(13880), z: 13880, r: 380 },
    ];
    for (const p of pads) {
      const dx = x - p.x, dz = z - p.z;
      const d = Math.sqrt(dx * dx + dz * dz) / p.r;
      if (d < 1) { const d3 = d * d * d; h = h * d3 + 7 * (1 - d3); }
    }
    return h;
  }

  // Ring course with a tighter weave in the storm sector.
  const rings = [];
  for (let i = 0; i < COURSE.ringCount; i++) {
    const z = ringZ(i);
    const n = i + 1;
    rings.push({
      index: i,
      x: courseCenterX(z) + (rng() - 0.5) * (i >= 28 ? 58 : i >= 14 && i <= 16 ? 130 : 70),
      y: ringAltBase(n) + (i >= 28 ? 16 : 24) * Math.sin(i * 0.62 + 0.8) + (rng() - 0.5) * 10,
      z,
      r: COURSE.ringRadius,
      state: 'open', // open | passed | grazed | missed
    });
  }

  // Bullseye drop zones, spaced so the chain reads 1 → 3 → 6 → 8 sacks.
  const dropZones = [];
  const zoneRings = [5, 12, 20, 30, 38, 45, 55, 62];
  // Sack-fall simulation mirroring the engine integrator (chute at 0.3 s).
  const simulateFall = (x0, y0, z0, speed) => {
    // Release state mirrors a pilot holding the line.
    const slope = (lineXAt(z0 + 90) - lineXAt(z0 - 90)) / 180;
    const w0 = weatherAt(null, z0, 40);
    const s = {
      x: x0, y: y0, z: z0,
      vx: slope * speed - w0.meanWindX * 0.85, vy: -4, vz: speed, age: 0,
    };
    const dt = 1 / 60;
    for (let k = 0; k < 2400; k++) {
      const w0 = weatherAt(null, s.z, 40 + k * dt);
      const wx = w0.meanWindX + (w0.windX - w0.meanWindX) * 0.25; // sack wind, as in the engine
      s.age += dt;
      if (s.age < 0.3) {
        s.vy = Math.max(-28, s.vy - 9.8 * dt);
        s.vx += (wx - s.vx) * dt * 0.12;
        s.vz += (w0.windZ - s.vz) * dt * 0.12;
      } else {
        s.vy += (-14 - s.vy) * Math.min(1, dt * 3.2);
        s.vx += (wx - s.vx) * dt * 0.85;
        s.vz += (w0.windZ - s.vz) * dt * 0.85;
      }
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      if (s.y <= Math.max(0, rawHeight(s.x, s.z)) + 0.4) break;
    }
    return s;
  };
  const lineXAt = (z) => {
    if (z <= rings[0].z) return rings[0].x;
    for (let k = 1; k < rings.length; k++) {
      if (z <= rings[k].z) {
        const a = rings[k - 1], b = rings[k];
        return a.x + ((b.x - a.x) * (z - a.z)) / (b.z - a.z);
      }
    }
    return rings[rings.length - 1].x;
  };
  // Mirrors the autopilot speed goals.
  const sectorSpeed = (z, zoneIdx) => (zoneIdx === 5 ? 61
    : z < 950 ? 36 : z < 1430 ? 87 : z < 4875 ? 116 : z < 5600 ? 73
      : z < 7900 ? 77 : z < 8450 ? 66 : z < 9200 ? 88 : 108);

  for (let i = 0; i < zoneRings.length; i++) {
    const ring = rings[zoneRings[i] - 1];
    // Gale zones sit closer (headwind blows sacks back); zone 1 further
    // out, zone 6 closer under ring 46.
    const zz = ring.z + (i === 0 ? 430 : i === 5 ? 60 : ring.z > 5000 && ring.z < 8500 ? 150 : 340);
    // (zone 1 offset 430 puts its release just before the cover freeze)
    // Iterate the release point so the simulated sack lands on zz.
    let releaseZ = zz - 240;
    let impact = null;
    for (let iter = 0; iter < 4; iter++) {
      impact = simulateFall(lineXAt(releaseZ), ring.y + 10, releaseZ, sectorSpeed(releaseZ, i));
      releaseZ += zz - impact.z;
    }
    const zx = impact.x;
    dropZones.push({
      index: i, ring: zoneRings[i], x: zx, z: zz,
      y: Math.max(0, rawHeight(zx, zz)),
      rBull: 13, rInner: 27, rOuter: 44,
      barge: rawHeight(zx, zz) < 1.5,
    });
  }

  // Thermal columns; two sit on the ring line so the autopilot rides them.
  const thermals = [];
  const thermalRings = [8, 14, 20, 26, 34, 42, 50, 58, 11, 47];
  for (let i = 0; i < thermalRings.length; i++) {
    const ring = rings[thermalRings[i] - 1];
    const onLine = i < 2 || thermalRings[i] === 20;
    thermals.push({
      index: i,
      x: ring.x + (onLine ? 0 : (i % 2 ? 95 : -95)),
      z: ring.z - 40,
      r: 62,
      lift: 3.4 + (i % 3) * 0.7,
      top: ring.y + 130,
    });
  }

  // Squall cells shove the plane sideways.
  const squalls = [];
  const squallRings = [24, 31, 39, 47, 56, 9];
  for (let i = 0; i < squallRings.length; i++) {
    const ring = rings[squallRings[i] - 1];
    squalls.push({
      index: i,
      x: ring.x + (i === 5 ? 420 : i === 3 ? 190 : (i % 2 ? 60 : -55)),
      z: ring.z + (i === 5 ? 500 : 30),
      r: i === 5 ? 240 : 98,
      push: 7 + (i % 3) * 2.2,
      phase: i * 1.7,
    });
  }

  // Landmarks: 240 seeded props, anchors first.
  const landmarks = [];
  const addLm = (type, x, z, s = 1) => {
    landmarks.push({ type, x, z, y: rawHeight(x, z), s, phase: rng() * Math.PI * 2 });
  };
  addLm('lighthouse', courseCenterX(2150) - 175, 2150, 1.25);
  addLm('lighthouse', courseCenterX(9800) + 340, 9880, 1.1);
  addLm('lighthouse', courseCenterX(13350) - 320, 13350, 1.05);
  // Runway furniture, kept left so the grade card never hides it.
  addLm('tower', courseCenterX(13880) - 105, 13960, 1.1);
  addLm('windsock', courseCenterX(13880) - 48, 13740, 1.0);
  addLm('hangar', courseCenterX(13880) - 125, 13820, 1.2);
  addLm('hangar', courseCenterX(13880) - 145, 13930, 1.0);
  // End-of-shift town around the far runway.
  for (let i = 0; i < 20; i++) {
    const z = 13580 + rng() * 640;
    addLm(i % 6 === 0 ? 'church' : i % 5 === 0 ? 'hangar' : 'house',
      courseCenterX(13880) + (rng() < 0.5 ? -1 : 1) * (130 + rng() * 280), z, 0.9 + rng() * 0.5);
  }
  // Harbour town at the gate: 66 lit buildings, cranes, marina, boats.
  addLm('breakwater', courseCenterX(8500) - 210, 8460, 1.2);
  addLm('breakwater', courseCenterX(8500) + 230, 8620, 1.2);
  addLm('crane', courseCenterX(8520) - 120, 8520, 1.5);
  addLm('crane', courseCenterX(8680) + 60, 8680, 1.4);
  addLm('crane', courseCenterX(8840) - 40, 8840, 1.3);
  addLm('containers', courseCenterX(8560) - 60, 8560, 1.4);
  addLm('containers', courseCenterX(8760) + 110, 8760, 1.2);
  addLm('marina', courseCenterX(8620) - 190, 8620, 1.3);
  addLm('ferry', courseCenterX(8700) - 320, 8700, 1.2);
  addLm('church', courseCenterX(8660) + 150, 8660, 1.6);
  for (let i = 0; i < 66; i++) {
    const z = 8240 + rng() * 900;
    addLm(i % 11 === 0 ? 'church' : i % 13 === 0 ? 'pier' : 'house',
      courseCenterX(z) + 30 + (rng() - 0.5) * 680, z, 1.35 + rng() * 0.65);
  }
  for (let i = 0; i < 6; i++) {
    const z = 8380 + rng() * 520;
    addLm('trawler', courseCenterX(z) - 180 - rng() * 260, z, 0.9 + rng() * 0.4);
  }
  // Drop-harbour town under ring 46.
  addLm('crane', courseCenterX(10520) - 90, 10520, 1.5);
  addLm('crane', courseCenterX(10880) + 80, 10880, 1.4);
  addLm('containers', courseCenterX(10760) - 160, 10760, 1.4);
  addLm('containers', courseCenterX(10960) + 120, 10960, 1.2);
  addLm('marina', courseCenterX(10820) - 125, 10820, 1.3);
  addLm('ferry', courseCenterX(11040) - 265, 11040, 1.2);
  addLm('church', courseCenterX(10780) + 160, 10780, 1.6);
  addLm('breakwater', courseCenterX(10620) - 240, 10620, 1.2);
  for (let i = 0; i < 34; i++) {
    const z = 10320 + rng() * 900;
    addLm(i % 9 === 0 ? 'pier' : 'house',
      courseCenterX(z) + 40 + (rng() - 0.5) * 640, z, 1.35 + rng() * 0.6);
  }
  for (let i = 0; i < 4; i++) {
    const z = 10460 + rng() * 560;
    addLm('trawler', courseCenterX(z) - 200 - rng() * 240, z, 0.9 + rng() * 0.4);
  }
  // Cover-beat dressing: bridge, freighter, rig.
  addLm('bridge', courseCenterX(2350) - 330, 2350, 1.3);
  addLm('freighter', courseCenterX(2400) - 440, 2400, 1.3);
  // Gale-wall dressing: lighthouse and rig.
  addLm('lighthouse', courseCenterX(7300) - 270, 7300, 1.25);
  addLm('rig', courseCenterX(7650) - 320, 7650, 1.4);
  addLm('van', courseCenterX(13880) - 38, 13755, 1.1);
  addLm('freighter', courseCenterX(9200) + 420, 9200, 1.1);
  // Coastal town under the cover beat.
  for (let i = 0; i < 30; i++) {
    const z = 1250 + rng() * 720;
    addLm(i % 6 === 0 ? 'pier' : i % 8 === 0 ? 'church' : 'house',
      courseCenterX(z) - 240 + (rng() - 0.5) * 380, z, 1.2 + rng() * 0.5);
  }
  for (let i = 0; i < 3; i++) {
    const z = 1400 + rng() * 420;
    addLm('trawler', courseCenterX(z) - 430 - rng() * 160, z, 1.0 + rng() * 0.3);
  }
  // Pines and ridge turbines.
  for (let i = 0; i < 16; i++) {
    const z = 900 + rng() * 11800;
    addLm('pines', courseCenterX(z) + (rng() < 0.5 ? -1 : 1) * (180 + rng() * 420), z, 0.9 + rng() * 0.6);
  }
  for (let i = 0; i < 6; i++) {
    const z = 2400 + rng() * 9000;
    addLm('turbine', courseCenterX(z) + (rng() < 0.5 ? -1 : 1) * (320 + rng() * 380), z, 1.0 + rng() * 0.3);
  }
  while (landmarks.length < 240) {
    const z = 200 + rng() * 13600;
    const x = courseCenterX(z) + (rng() - 0.5) * 2400;
    const h = rawHeight(x, z);
    let type = LANDMARK_TYPES[Math.floor(rng() * LANDMARK_TYPES.length)];
    if (h < 1 && type !== 'buoy' && type !== 'trawler') type = rng() < 0.5 ? 'buoy' : 'trawler';
    if (h >= 1 && (type === 'buoy' || type === 'trawler')) type = 'pines';
    addLm(type, x, z, 0.8 + rng() * 0.7);
  }

  const couriers = COURIER_NAMES.map((name, i) => courierPlan(name, i));

  const shifts = SHIFT_NAMES.map((name, i) => ({
    name,
    windKt: Math.round(4 + rng() * 30),
    startHour: (i * 1.5) % 24,
  }));

  return { seed, islands, rings, dropZones, thermals, squalls, landmarks, couriers, shifts, heightAt: rawHeight };
}

function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

const COMPASS16 = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];

// Weather: a bell-shaped gale over z 4800–8450, mostly a headwind with a
// lateral push to crab against. windX/windZ are air-mass velocity.
export function weatherAt(world, z, t) {
  const bell = smoothstep(4800, 5600, z) * (1 - smoothstep(8000, 8435, z));
  // Calm-air gust plus the gale bell.
  const calmSine = 3.6 * Math.sin(z * 0.001559 - 1.738);
  const gust = 17.3 + 49.5 * bell + 5 * Math.sin(t * 0.9 + 1.3) * bell + (1 - bell) * calmSine;
  const gustKt = Math.round(gust);
  // Mid-coast the wind veers westerly before backing NNW in the core.
  const midBell = smoothstep(1400, 1900, z) * (1 - smoothstep(4200, 5000, z));
  const fromDeg = 22.5 - 57.5 * bell - 196 * midBell;
  const fromRad = (fromDeg * Math.PI) / 180;
  const gustU = gustKt * 0.5144; // kt -> m/s
  const storm = bell > 0.35;
  // Gale turbulence inside the wall.
  const bellT = smoothstep(4800, 5600, z) * (1 - smoothstep(8200, 8700, z));
  // A gust front at the storm exit.
  const bellE = smoothstep(8100, 8380, z) * (1 - smoothstep(8380, 8680, z));
  const turbulence = bellT * (6.5 * Math.sin(t * 0.4 + TURB.slowPh) + 3.5 * Math.sin(t * 1.35 + 1.5) + 7 * Math.sin(t * 2.05) + 5 * Math.sin(t * 5.1 + TURB.fastPh))
    + bellE * TURB.exitAmp * Math.sin(t * 1.7 + TURB.exitPh);
  const turbulenceY = bellT * 4.2 * Math.sin(t * 3.4 + 1.0) + bellE * 4 * Math.sin(t * 2.9);
  return {
    storm,
    bell,
    bellT,
    bellE,
    gustKt,
    windX: -gustU * Math.sin(fromRad) + turbulence,
    windY: turbulenceY,
    windZ: -gustU * Math.cos(fromRad),
    meanWindX: -gustU * Math.sin(fromRad),
    meanWindZ: -gustU * Math.cos(fromRad),
    windFromDeg: ((fromDeg % 360) + 360) % 360,
    windLabel: storm ? 'GALE' : COMPASS16[Math.round((((fromDeg % 360) + 360) % 360) / 22.5) % 16],
  };
}
