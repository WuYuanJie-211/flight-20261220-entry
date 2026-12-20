// GALE COAST — world data: seeded archipelago, ring course, landmarks, couriers, weather.
// Everything the HUD and debrief print comes from these arrays and the engine that flies them.
// Fix round 1: two-sector course (storm sector rings 29–48 fly a denser slalom), a
// descending altitude profile, a bell-shaped gale with a real headwind, and 31 rival
// couriers who fly the same route on staggered starts (the player makes 32).

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 31 rival couriers; with the player the field is 32.
const COURIER_NAMES = [
  'MARA VOSS', 'JUN PARK', 'PETRA LIND', 'MIRA SOL', 'TOMAS REY', 'INES DUARTE',
  'KOFI MENSAH', 'ELIF DEMIR', 'LENA FROST', 'OMAR HADDAD', 'SOFIA MARE', 'PIOTR NOWAK',
  'ANA BELTRAN', 'YUKI SORA', 'NILS BERG', 'RUTH ADLER', 'CARLO MENA', 'HANA KIM',
  'IVAN PETROV', 'LUCIA FERRER', 'MILO HART', 'NORA SELIM', 'OTTO WEIL', 'PAULA RUIZ',
  'QUINN ADAIR', 'RHEA KOSTA', 'SVEN OLAF', 'TARA NIGHT', 'ULF BRANDT', 'VERA LOM',
  'WALT FERRY',
];

// Rival flight plans. Every courier flies the player's speed profile (by course
// position) scaled by `factor`, optionally capped in the gale (`cap`, m/s from
// z 5200 on). stormFactor scales how much of the headwind actually slows the
// courier (a low factor = a pilot who rides the gale low and well). startZ is the
// course position at t=0 (negative = launched after the player). lane/dy offset
// the visible rivals from the ring line.
const COURIER_PLANS = {
  'MARA VOSS': { factor: 0.95, startZ: 900, stormFactor: 0.3, lane: -60, dy: 10, baseScore: 22850 },
  'JUN PARK': { factor: 0.52, startZ: 515, stormFactor: 0.5, lane: -33, dy: -6, baseScore: 19600 },
  'PETRA LIND': { factor: 0.44, startZ: 646.5, stormFactor: 0.5, lane: 20, dy: -4, baseScore: 18900 },
  'MIRA SOL': { factor: 1.32, startZ: -1160, stormFactor: 0.05, cap: 44.7, lane: 10, dy: 6, baseScore: 21500 },
  'TOMAS REY': { factor: 1.0, startZ: -400, stormFactor: 0.15, lane: -44, dy: -3, baseScore: 22400 },
  'INES DUARTE': { factor: 1.02, startZ: -500, stormFactor: 0.15, lane: 38, dy: 2, baseScore: 22100 },
  'KOFI MENSAH': { factor: 1.04, startZ: -600, stormFactor: 0.15, lane: -12, dy: 7, baseScore: 21800 },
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
    baseScore: 11500 + ((i * 137) % 9000),
  };
}

const SHIFT_NAMES = [
  'DAWN PATROL', 'MORNING MAIL', 'HARBOUR RUN', 'NOON EXPRESS', 'CLIFF LINE',
  'FOG LIFT', 'AFTERNOON POST', 'GALE WATCH', 'DUSK FERRY', 'LANTERN RUN',
  'STORM EDGE', 'NIGHT FREIGHT', 'MOON TIDE', 'LAST LIGHT', 'FIRST LIGHT', 'COAST WATCH',
];

const LANDMARK_TYPES = [
  'house', 'house', 'house', 'pine', 'pine', 'buoy', 'boat', 'windmill',
  'mast', 'hangar', 'church', 'watertower', 'crane', 'pier', 'silo', 'beacon',
];

export const COURSE = {
  ringCount: 48,
  ringSpacing: 290, // rings 1–28
  finalSpacing: 132, // storm sector rings 29–48: denser slalom
  firstRingZ: 520,
  ringRadius: 27,
  startRunway: { x: 0, z0: -40, z1: 300, halfWidth: 16 },
  endRunway: { z0: 11260, z1: 11660, halfWidth: 16 },
  storm: { z0: 5200, z1: 8400 },
  timeLimit: 300,
  parTime: 210,
};

export function ringZ(index) {
  if (index < 28) return COURSE.firstRingZ + index * COURSE.ringSpacing;
  return ringZ(27) + (index - 27) * COURSE.finalSpacing;
}

// Course centreline phases (tuned so the beat headings read 348 / 008).
export const PHASES = { p1: 0.2, p2: 1.9 };

// Gale turbulence phases (tuned against the autopilot scoring chain).
export const TURB = { slowPh: 3.7, fastPh: 1.6, exitAmp: 32, exitPh: 0.662 };
export function courseCenterX(z) {
  return 430 * Math.sin(z * 0.00042 + PHASES.p1) + 160 * Math.sin(z * 0.00131 + PHASES.p2);
}

// Ring altitude profile: anchors (1-based ring -> centre altitude m) plus a sine weave.
const ALT_ANCHORS = [[1, 186], [3, 194.9], [17, 184.0], [28, 121.25], [48, 73.3]];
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

  // Islands: seeded bumps strung along the course, plus hand-placed anchors
  // (lighthouse island early, harbour island at the skirmish gate, runway island last).
  const islands = [
    { x: courseCenterX(1500) - 260, z: 1500, r: 520, peak: 95 },
    { x: courseCenterX(8600) + 120, z: 8600, r: 760, peak: 70 },
    { x: courseCenterX(11460), z: 11460, r: 700, peak: 46 },
    { x: 0, z: 120, r: 640, peak: 38 },
  ];
  for (let i = 0; i < 15; i++) {
    const z = 600 + rng() * 10800;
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
    // Flight corridor: terrain under the ring line stays below the lowest ring,
    // so a clean line through the course never clips a peak.
    const corridor = Math.abs(x - courseCenterX(z));
    if (corridor < 150) {
      const cap = 34 + corridor * 0.55;
      if (h > cap) h = cap + (h - cap) * (corridor / 150) * 0.35;
    }
    // Flatten both runway pads.
    const pads = [
      { x: COURSE.startRunway.x, z: 130, r: 300 },
      { x: courseCenterX(11460), z: 11460, r: 330 },
    ];
    for (const p of pads) {
      const dx = x - p.x, dz = z - p.z;
      const d = Math.sqrt(dx * dx + dz * dz) / p.r;
      if (d < 1) h = h * d * d + 7 * (1 - d * d);
    }
    return h;
  }

  // Ring course: descending altitude profile, tighter lateral weave in the storm sector.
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

  // Landmarks: 160 seeded props; anchors first so the cover and skirmish always read.
  const landmarks = [];
  const addLm = (type, x, z, s = 1) => {
    landmarks.push({ type, x, z, y: rawHeight(x, z), s, phase: rng() * Math.PI * 2 });
  };
  addLm('lighthouse', courseCenterX(1980) - 290, 1980, 1.25);
  addLm('lighthouse', courseCenterX(9800) + 340, 9880, 1.1);
  // End-of-shift town around the far runway, lit for the night debrief.
  for (let i = 0; i < 14; i++) {
    const z = 11150 + rng() * 620;
    addLm(i % 6 === 0 ? 'church' : i % 5 === 0 ? 'hangar' : 'house',
      courseCenterX(11460) + (rng() < 0.5 ? -1 : 1) * (130 + rng() * 260), z, 0.9 + rng() * 0.5);
  }
  // Harbour town cluster around z 8400–8900 (the skirmish gate).
  for (let i = 0; i < 32; i++) {
    const z = 8320 + rng() * 700;
    addLm(i % 5 === 0 ? 'crane' : i % 7 === 0 ? 'church' : i % 9 === 0 ? 'pier' : 'house',
      courseCenterX(z) + 40 + (rng() - 0.5) * 760, z, 0.95 + rng() * 0.55);
  }
  // Coastal town under the cover beat.
  for (let i = 0; i < 14; i++) {
    const z = 1250 + rng() * 700;
    addLm(i % 6 === 0 ? 'pier' : 'house', courseCenterX(z) - 240 + (rng() - 0.5) * 460, z, 0.85 + rng() * 0.45);
  }
  while (landmarks.length < 160) {
    const z = 200 + rng() * 11200;
    const x = courseCenterX(z) + (rng() - 0.5) * 2400;
    const h = rawHeight(x, z);
    let type = LANDMARK_TYPES[Math.floor(rng() * LANDMARK_TYPES.length)];
    if (h < 1 && type !== 'buoy' && type !== 'boat') type = rng() < 0.5 ? 'buoy' : 'boat';
    if (h >= 1 && (type === 'buoy' || type === 'boat')) type = 'pine';
    addLm(type, x, z, 0.8 + rng() * 0.7);
  }

  const couriers = COURIER_NAMES.map((name, i) => courierPlan(name, i));

  const shifts = SHIFT_NAMES.map((name, i) => ({
    name,
    windKt: Math.round(4 + rng() * 30),
    startHour: (i * 1.5) % 24,
  }));

  return { seed, islands, rings, landmarks, couriers, shifts, heightAt: rawHeight };
}

function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

const COMPASS16 = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];

// Weather: a bell-shaped gale over z 4800–8450. The wind blows FROM the north-east
// quarter (NNE in calm air, veering NNW in the core), so it is mostly a headwind with
// a lateral push the pilot has to crab against. gustKt is the displayed figure;
// windX/windZ are the air-mass velocity components added to the plane.
export function weatherAt(world, z, t) {
  const bell = smoothstep(4800, 5600, z) * (1 - smoothstep(8000, 8435, z));
  // Calm-air gust varies along the coast; the gale adds its bell on top.
  const calmSine = 3.6 * Math.sin(z * 0.001559 - 1.738);
  const gust = 17.3 + 49.5 * bell + 5 * Math.sin(t * 0.9 + 1.3) * bell + (1 - bell) * calmSine;
  const gustKt = Math.round(gust);
  // Mid-coast the wind veers westerly (a beam wind up the coast run) before
  // backing NNW in the gale core.
  const midBell = smoothstep(1400, 1900, z) * (1 - smoothstep(4200, 5000, z));
  const fromDeg = 22.5 - 57.5 * bell - 196 * midBell;
  const fromRad = (fromDeg * Math.PI) / 180;
  const gustU = gustKt * 0.5144; // kt -> m/s
  const storm = bell > 0.35;
  // Gale turbulence: oscillating lateral and vertical push inside the wall,
  // lingering a little past the harbour gate.
  const bellT = smoothstep(4800, 5600, z) * (1 - smoothstep(8200, 8700, z));
  // A gust front at the storm exit keeps the harbour gate honest.
  const bellE = smoothstep(8100, 8380, z) * (1 - smoothstep(8380, 8680, z));
  const turbulence = bellT * (6.5 * Math.sin(t * 0.4 + TURB.slowPh) + 3.5 * Math.sin(t * 1.35 + 1.5) + 7 * Math.sin(t * 2.05) + 5 * Math.sin(t * 5.1 + TURB.fastPh))
    + bellE * TURB.exitAmp * Math.sin(t * 1.7 + TURB.exitPh);
  const turbulenceY = bellT * 4.2 * Math.sin(t * 3.4 + 1.0) + bellE * 4 * Math.sin(t * 2.9);
  return {
    storm,
    bell,
    bellT,
    gustKt,
    windX: -gustU * Math.sin(fromRad) + turbulence,
    windY: turbulenceY,
    windZ: -gustU * Math.cos(fromRad),
    windFromDeg: ((fromDeg % 360) + 360) % 360,
    windLabel: storm ? 'GALE' : COMPASS16[Math.round((((fromDeg % 360) + 360) % 360) / 22.5) % 16],
  };
}
