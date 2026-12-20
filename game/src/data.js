// GALE COAST — world data: seeded archipelago, ring course, landmarks, couriers, shifts.
// Everything the HUD and debrief print comes from these arrays and the engine that flies them.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const COURIER_NAMES = [
  'MARA VOSS', 'JUN PARK', 'ELIF DEMIR', 'TOMAS REY', 'INES DUARTE', 'KOFI MENSAH',
  'LENA FROST', 'OMAR HADDAD', 'SOFIA LIND', 'PIOTR NOWAK', 'ANA BELTRAN', 'YUKI SORA',
  'NILS BERG', 'RUTH ADLER', 'CARLO MENA', 'HANA KIM', 'IVAN PETROV', 'LUCIA FERRER',
  'MILO HART', 'NORA SELIM', 'OTTO WEIL', 'PAULA RUIZ', 'QUINN ADAIR', 'RHEA KOSTA',
  'SVEN OLAF', 'TARA NIGHT', 'ULF BRANDT', 'VERA LOM', 'WALT FERRY', 'XIA LIN',
  'YARA FONTE', 'ZANE CORSO',
];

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
  ringSpacing: 290,
  firstRingZ: 520,
  ringRadius: 27,
  startRunway: { x: 0, z0: -40, z1: 300, halfWidth: 16 },
  endRunway: { z0: 14360, z1: 14760, halfWidth: 16 },
  storm: { z0: 5200, z1: 8400 },
  timeLimit: 300,
  parTime: 210,
};

export function courseCenterX(z) {
  return 430 * Math.sin(z * 0.00042) + 160 * Math.sin(z * 0.00131 + 1.7);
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

  // Islands: seeded bumps strung along the course, plus two hand-placed anchors
  // (lighthouse island early, harbour island mid-course) the shot beats rely on.
  const islands = [
    { x: courseCenterX(1500) - 260, z: 1500, r: 520, peak: 95 },
    { x: courseCenterX(8600) + 120, z: 8600, r: 760, peak: 70 },
    { x: courseCenterX(14560), z: 14560, r: 700, peak: 46 },
    { x: 0, z: 120, r: 640, peak: 38 },
  ];
  for (let i = 0; i < 15; i++) {
    const z = 600 + rng() * 13800;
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
      { x: courseCenterX(14560), z: 14560, r: 330 },
    ];
    for (const p of pads) {
      const dx = x - p.x, dz = z - p.z;
      const d = Math.sqrt(dx * dx + dz * dz) / p.r;
      if (d < 1) h = h * d * d + 7 * (1 - d * d);
    }
    return h;
  }

  // Ring course.
  const rings = [];
  for (let i = 0; i < COURSE.ringCount; i++) {
    const z = COURSE.firstRingZ + i * COURSE.ringSpacing;
    rings.push({
      index: i,
      x: courseCenterX(z) + (rng() - 0.5) * 90,
      y: 152 + 66 * Math.sin(i * 0.62 + 0.8) + (rng() - 0.5) * 22,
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
  addLm('lighthouse', courseCenterX(11800) + 340, 11880, 1.1);
  // End-of-shift town around the far runway, lit for the night debrief.
  for (let i = 0; i < 14; i++) {
    const z = 14300 + rng() * 620;
    addLm(i % 6 === 0 ? 'church' : i % 5 === 0 ? 'hangar' : 'house',
      courseCenterX(14560) + (rng() < 0.5 ? -1 : 1) * (130 + rng() * 260), z, 0.9 + rng() * 0.5);
  }
  // Harbour town cluster around z 8400–8900.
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
    const z = 200 + rng() * 14300;
    const x = courseCenterX(z) + (rng() - 0.5) * 2400;
    const h = rawHeight(x, z);
    let type = LANDMARK_TYPES[Math.floor(rng() * LANDMARK_TYPES.length)];
    if (h < 1 && type !== 'buoy' && type !== 'boat') type = rng() < 0.5 ? 'buoy' : 'boat';
    if (h >= 1 && (type === 'buoy' || type === 'boat')) type = 'pine';
    addLm(type, x, z, 0.8 + rng() * 0.7);
  }

  const couriers = COURIER_NAMES.map((name, i) => ({
    name,
    baseScore: Math.round(5200 + rng() * 11800 - i * 40),
    rings: Math.round(22 + rng() * 26),
  })).sort((a, b) => b.baseScore - a.baseScore);

  const shifts = SHIFT_NAMES.map((name, i) => ({
    name,
    windKt: Math.round(4 + rng() * 30),
    startHour: (i * 1.5) % 24,
  }));

  return { seed, islands, rings, landmarks, couriers, shifts, heightAt: rawHeight };
}

export function weatherAt(world, z, t) {
  const inStorm = z >= COURSE.storm.z0 && z <= COURSE.storm.z1;
  const gust = inStorm ? 26 + 14 * Math.sin(t * 0.9) + 6 * Math.sin(t * 2.3) : 5 + 3 * Math.sin(t * 0.4);
  return { storm: inStorm, gustKt: Math.round(gust), windX: inStorm ? gust * 0.32 : gust * 0.12 };
}
