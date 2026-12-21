// GALE COAST: CROSSWIND COURIER — flight engine and settlement, the single
// source of truth for every printed number. Ring award: 400 + centre 0–60 +
// combo 0–40, ×1.25 in the storm sector. Eight 50 LB sacks grade 1,200/700/
// 350 on bullseye zones. Score = rings + drops + landing precision.

import { COURSE, buildWorld, courseCenterX, weatherAt, ringZ } from './data.js';

// Autopilot gains for the storm-sector slalom.
export const GAINS = { finalRoll: 3.008, finalPitch: 4.008 };

export const STEP = 1 / 60;

// Scoring constants.
export const SCORE = {
  base: 400,
  centreS: 6.14, // gaussian width (m) for the centre bonus
  comboInit: 40,
  comboKUp: 12, // combo builds slowly on centred rings…
  comboKDown: 45, // …and bleeds off fast on sloppy ones
  comboD0: 3.94, // distance (m) where the combo delta crosses zero
  stormMult: 1.25,
  stormFromRing: 29,
  grazeAward: 40,
};

// Mail: 8 sacks of 50 LB on a 190 kg load; 8.6 kg rides to the runway.
export const MAIL = { startKg: 190, sackKg: 22.68, sackLb: 50, sacks: 8, minKg: 8.56 };
export const KG_TO_LB = 2.2046;

// Bullseye drop grading by impact distance.
export const DROP_SCORE = { bullseye: 1200, inner: 700, outer: 350 };

// Medal bands on the settled total.
export const MEDALS = [
  { name: 'GOLD', min: 40000 },
  { name: 'SILVER', min: 32000 },
  { name: 'BRONZE', min: 24000 },
];

// Fuel burn terms, scaled by payload.
const BURN = { base: 0.008, throttle: 0.082, climb: 0.115, accel: 0.03, lowAlt: 0.2 };

// Landing precision award.
const LANDING = { max: 300, perMetre: 7, perSink: 26 };

export function newRun(seed) {
  const world = buildWorld(seed);
  return {
    world,
    seed,
    t: 0,
    plane: {
      x: 0.35, y: 30, z: -120,
      yaw: 0, pitch: 0.02, roll: 0,
      speed: 52, throttle: 0.72,
      propAngle: 0,
    },
    fuel: 100,
    mailKg: MAIL.startKg,
    mailDeliveredKg: 0,
    sacksLeft: MAIL.sacks,
    sacks: [], // live falling sacks {x,y,z,vx,vy,vz,age,zone}
    drops: [], // graded drops {zone, dist, grade, award}
    dropScore: 0,
    nextZone: 0,
    thermalLift: 0, // m/s of lift from the thermal under the plane now
    inThermal: false,
    squallPush: 0, // m/s lateral shove from the squall cell under the plane
    inSquall: false,
    slipstream: false,
    ccip: null, // predicted impact {x,z,zone,dist} for the next sack
    dropCooldown: 0,
    flapsDeg: 0,
    flapOverride: null, // null = auto schedule
    xwindKt: 0,
    crabDeg: 0,
    trackYaw: 0,
    ringsPassed: 0,
    ringsGrazed: 0,
    ringsMissed: 0,
    ringScore: 0,
    combo: SCORE.comboInit,
    awards: [], // per ring: {n, base, centre, combo, mult, award, dist, graze}
    scoreAtRing: {}, // n -> Σ awards[1..n]
    crossT: {}, // n -> time the player crossed ring n
    nextRing: 0,
    lastEvent: '',
    lastAward: null,
    lastEventT: -10,
    phase: 'flying', // flying | landed | crashed | timeout
    landedClean: false,
    touchdown: null, // {offset, sink, speed, fpm}
    trail: [],
    couriers: world.couriers.map((c) => ({
      ...c, z: c.startZ, x: courseCenterX(c.startZ) + c.lane, y: 160 + c.dy,
      nextRing: 0, crossT: {}, bank: 0, yaw: 0,
    })),
    weather: { storm: false, gustKt: 5, windX: 0, windZ: 0, windLabel: 'NNE', bell: 0 },
  };
}

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

// Live race position from course progress.
export function livePos(run) {
  let ahead = 0;
  for (const c of run.couriers) if (c.z > run.plane.z) ahead++;
  return ahead + 1;
}

// Checkpoint gap in seconds (positive = rival ahead on the clock).
export function rivalGap(run, courier) {
  const n = run.ringsPassed;
  if (n < 1 || courier.crossT[n] === undefined || run.crossT[n] === undefined) return null;
  return run.crossT[n] - courier.crossT[n];
}

export function ringLineAt(world, z) {
  const rings = world.rings;
  if (z <= rings[0].z) return { x: rings[0].x, y: rings[0].y };
  for (let i = 1; i < rings.length; i++) {
    if (z <= rings[i].z) {
      const a = rings[i - 1], b = rings[i];
      const f = (z - a.z) / (b.z - a.z);
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
    }
  }
  const last = rings[rings.length - 1];
  return { x: last.x, y: last.y };
}

// Auto flap schedule; a manual override (F key) wins.
function flapTarget(run) {
  if (run.flapOverride !== null) return run.flapOverride;
  const p = run.plane;
  const onFinal = !run.world.rings[run.nextRing] && p.z > COURSE.endRunway.z0 - 700;
  if (onFinal || p.speed < 52) return 20;
  if (p.z > COURSE.harbour.z0 && p.z < COURSE.harbour.z1) return 20;
  if (p.speed < 78) return 10;
  return 0;
}

// input: {pitch: -1..1, roll: -1..1, throttle: -1..1, flapOverride?: null|0|10|20}
export function stepRun(run, input, dt = STEP) {
  if (run.phase !== 'flying') return run;
  const p = run.plane;
  const prev = { x: p.x, y: p.y, z: p.z };
  if (input.flapOverride !== undefined) run.flapOverride = input.flapOverride;

  // Payload dulls the roll response.
  const rollAuthority = 1 - run.mailKg / 1600;
  p.throttle = clamp(p.throttle + (input.throttle || 0) * dt * 0.55, 0, 1);
  const targetSpeed = 26 + p.throttle * 90;
  p.speed += (targetSpeed - p.speed) * Math.min(1, dt * 0.7);

  const rollTarget = clamp(input.roll || 0, -1, 1) * 0.85 * rollAuthority;
  p.roll += (rollTarget - p.roll) * Math.min(1, dt * 3.2);
  p.yaw += Math.sin(p.roll) * 0.55 * dt * (p.speed / 60);
  p.pitch = clamp(p.pitch + clamp(input.pitch || 0, -1, 1) * dt * 0.85, -0.42, 0.42);
  if (!input.pitch) p.pitch *= (1 - dt * 0.35);

  // Flaps cut the stall sink and cost burn.
  const ft = flapTarget(run);
  run.flapsDeg += clamp(ft - run.flapsDeg, -dt * 22, dt * 22);

  run.weather = weatherAt(run.world, p.z, run.t);

  // Thermal columns: rising air adds lift that fades near the column top.
  run.thermalLift = 0;
  run.inThermal = false;
  for (const th of run.world.thermals) {
    const d = Math.hypot(p.x - th.x, p.z - th.z);
    if (d < th.r && p.y < th.top) {
      const core = 1 - d / th.r;
      run.thermalLift = Math.max(run.thermalLift, th.lift * (0.35 + 0.65 * core));
      run.inThermal = true;
    }
  }

  // Squall cells shove the plane sideways; crab uses the total wind.
  run.squallPush = 0;
  run.inSquall = false;
  for (const sq of run.world.squalls) {
    const d = Math.hypot(p.x - sq.x, p.z - sq.z);
    if (d < sq.r) {
      const core = 1 - d / sq.r;
      run.squallPush += sq.push * core * Math.sin(run.t * 1.9 + sq.phase);
      run.inSquall = true;
    }
  }

  // Rival slipstream: speed gain at lower burn when tucked behind a courier.
  run.slipstream = false;
  for (const c of run.couriers) {
    const dz = c.z - p.z, dx = c.x - p.x, dy = c.y - p.y;
    if (dz > 12 && dz < 55 && Math.abs(dx) < 14 && Math.abs(dy) < 10) {
      run.slipstream = true;
      break;
    }
  }

  let vx = Math.sin(p.yaw) * Math.cos(p.pitch) * p.speed + run.weather.windX + run.squallPush;
  let vz = Math.cos(p.yaw) * Math.cos(p.pitch) * p.speed + run.weather.windZ;
  if (run.slipstream) { vx *= 1.03; vz *= 1.05; }
  // Crosswind and the crab angle that cancels it.
  const xwindMs = run.weather.windX * Math.cos(p.yaw) - run.weather.windZ * Math.sin(p.yaw);
  run.xwindKt = Math.round(Math.abs(xwindMs) / 0.5144);
  run.crabDeg = Math.round((Math.asin(clamp(xwindMs / Math.max(20, p.speed), -1, 1)) * 180) / Math.PI);
  // Mean-wind crab (turbulence excluded).
  const meanXwindMs = run.weather.meanWindX * Math.cos(p.yaw) - run.weather.meanWindZ * Math.sin(p.yaw);
  run.meanCrabDeg = Math.round((Math.asin(clamp(meanXwindMs / Math.max(20, p.speed), -1, 1)) * 180) / Math.PI);
  // Mean ground track; the harbour camera rides it.
  run.meanTrackYaw = Math.atan2(
    Math.sin(p.yaw) * Math.cos(p.pitch) * p.speed + run.weather.meanWindX,
    Math.cos(p.yaw) * Math.cos(p.pitch) * p.speed + run.weather.meanWindZ,
  );
  run.trackYaw = Math.atan2(vx, vz);
  const sink = (p.speed < 34 ? (34 - p.speed) * 0.32 : 0)
    * (1 + run.mailKg / 700) * (1 - run.flapsDeg / 130);
  const vy = Math.sin(p.pitch) * p.speed - sink + (run.weather.windY || 0) + run.thermalLift;

  p.x += vx * dt; p.y += vy * dt; p.z += vz * dt;
  p.propAngle += dt * (14 + p.throttle * 46);
  run.t += dt;
  run.lastVy = vy;

  // Fuel burn with a smoothed climb term.
  run.altSmooth = (run.altSmooth ?? p.y) + (p.y - (run.altSmooth ?? p.y)) * Math.min(1, dt / 5);
  const climbRate = Math.max(0, (p.y - run.altSmooth) / 5);
  const accelRate = Math.abs(p.speed - (run.prevSpeed ?? p.speed)) / dt;
  run.prevSpeed = p.speed;
  const lowAlt = Math.max(0, (120 - p.y) / 100);
  const burn = (BURN.base + BURN.throttle * p.throttle
    + BURN.climb * climbRate + BURN.accel * accelRate + BURN.lowAlt * lowAlt
    + run.flapsDeg * 0.0011) * (1 + run.mailKg / 950) * (run.slipstream ? 0.82 : 1);
  run.fuel = Math.max(0, run.fuel - dt * burn);
  if (run.fuel <= 0) p.throttle = Math.max(0, p.throttle - dt * 0.5);

  // Contrail history.
  run.trail.push({ x: p.x, y: p.y, z: p.z });
  if (run.trail.length > 90) run.trail.shift();

  // Rival couriers fly their own plans.
  for (const c of run.couriers) {
    const w = weatherAt(run.world, c.z, run.t);
    let air = speedProfile(c.z) * c.factor;
    if (c.z >= 5200) air = Math.min(air, c.cap);
    c.z += (air + w.windZ * c.stormFactor) * dt;
    const line = ringLineAt(run.world, c.z);
    c.x = line.x + c.lane;
    c.y = line.y + c.dy;
    c.bank = clamp((ringLineAt(run.world, c.z + 60).x - ringLineAt(run.world, c.z - 60).x) * 0.006, -0.6, 0.6);
    c.yaw = Math.atan2(ringLineAt(run.world, c.z + 80).x - line.x, 80);
    while (c.nextRing < run.world.rings.length && c.z >= run.world.rings[c.nextRing].z) {
      c.crossT[c.nextRing + 1] = run.t;
      c.nextRing++;
    }
  }

  // Ring threading scores at the ring plane.
  const ring = run.world.rings[run.nextRing];
  if (ring && prev.z < ring.z && p.z >= ring.z) {
    const f = (ring.z - prev.z) / Math.max(0.0001, p.z - prev.z);
    const cx = prev.x + (p.x - prev.x) * f;
    const cy = prev.y + (p.y - prev.y) * f;
    const dist = Math.hypot(cx - ring.x, cy - ring.y);
    const n = ring.index + 1;
    run.crossT[n] = run.t;
    let award;
    if (dist <= ring.r) {
      ring.state = 'passed';
      run.ringsPassed++;
      const centre = Math.round(60 * Math.exp(-Math.pow(dist / SCORE.centreS, 2)));
      const comboUsed = run.combo;
      const mult = n >= SCORE.stormFromRing ? SCORE.stormMult : 1;
      award = Math.round((SCORE.base + centre + comboUsed) * mult);
      run.awards.push({ n, base: SCORE.base, centre, combo: comboUsed, mult, award, dist, graze: false });
      const k = dist <= SCORE.comboD0 ? SCORE.comboKUp : SCORE.comboKDown;
      run.combo = clamp(run.combo + Math.round(k * (1 - dist / SCORE.comboD0)), 0, 40);
      run.lastEvent = `RING ${n} +${award}`;
    } else if (dist <= ring.r * 1.4) {
      ring.state = 'grazed';
      run.ringsGrazed++;
      award = SCORE.grazeAward;
      run.awards.push({ n, base: 0, centre: 0, combo: 0, mult: 1, award, dist, graze: true });
      run.combo = Math.max(0, run.combo - 20);
      run.lastEvent = `GRAZE ${n} +${award}`;
    } else {
      ring.state = 'missed';
      run.ringsMissed++;
      award = 0;
      run.awards.push({ n, base: 0, centre: 0, combo: 0, mult: 1, award, dist, graze: false });
      run.combo = 0;
      run.lastEvent = `MISSED RING ${n}`;
    }
    run.ringScore += award;
    run.scoreAtRing[n] = run.ringScore;
    run.lastAward = run.awards[run.awards.length - 1];
    run.lastEventT = run.t;
    run.nextRing++;
  }

  // Bullseye drops: the chute opens at 0.3 s; impact grades the sack.
  run.dropCooldown = Math.max(0, run.dropCooldown - dt);
  if (input.drop && run.sacksLeft > 0 && run.dropCooldown <= 0 && run.phase === 'flying') {
    releaseSack(run);
  }
  for (let i = run.sacks.length - 1; i >= 0; i--) {
    const s = run.sacks[i];
    const sw = sackWindAt(run.world, s.z, run.t);
    stepSack(s, dt, sw.x, sw.z);
    const gy = Math.max(0, run.world.heightAt(s.x, s.z));
    if (s.y <= gy + 0.4) {
      gradeSack(run, s);
      run.sacks.splice(i, 1);
    }
  }
  // CCIP prediction (same integrator).
  run.ccip = run.sacksLeft > 0 ? predictImpact(run) : null;

  // Ground contact settles on a runway pad, crashes elsewhere.
  const groundY = Math.max(0, run.world.heightAt(p.x, p.z));
  if (p.y <= groundY + 2.2) {
    const endCx = courseCenterX((COURSE.endRunway.z0 + COURSE.endRunway.z1) / 2);
    const onStart = Math.abs(p.x - COURSE.startRunway.x) < 60 && p.z > -80 && p.z < 340;
    const onEnd = Math.abs(p.x - endCx) < 60 && p.z > COURSE.endRunway.z0 - 60 && p.z < COURSE.endRunway.z1 + 60;
    run.touchdown = {
      offset: Math.abs(p.x - (onEnd ? endCx : COURSE.startRunway.x)),
      sink: Math.max(0, -vy),
      speed: p.speed,
      fpm: Math.round(Math.max(0, -vy) * 197),
    };
    if ((onStart || onEnd) && p.speed < 46 && vy > -7) {
      run.phase = 'landed';
      run.landedClean = true;
    } else {
      run.phase = 'crashed';
    }
    p.y = groundY + 2.2;
    return run;
  }
  if (run.t >= COURSE.timeLimit) run.phase = 'timeout';
  return run;
}

// One sack integrator for live sacks, CCIP and zone placement; a chuted
// sack answers the damped wind (mean + 25% of the turbulence).
export function sackWindAt(world, z, t) {
  const w = weatherAt(world, z, t);
  return { x: w.meanWindX + (w.windX - w.meanWindX) * 0.25, z: w.windZ };
}

export function stepSack(s, dt, windX, windZ) {
  s.age += dt;
  if (s.age < 0.3) {
    s.vy = Math.max(-28, s.vy - 9.8 * dt);
    s.vx += (windX - s.vx) * dt * 0.12;
    s.vz += (windZ - s.vz) * dt * 0.12;
  } else {
    s.vy += (-14 - s.vy) * Math.min(1, dt * 3.2);
    s.vx += (windX - s.vx) * dt * 0.85;
    s.vz += (windZ - s.vz) * dt * 0.85;
  }
  s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
  return s;
}

export function releaseSack(run) {
  const p = run.plane;
  const zone = run.world.dropZones[run.nextZone] || null;
  run.sacks.push({
    x: p.x, y: p.y - 2.2, z: p.z,
    vx: Math.sin(p.yaw) * p.speed, vy: (run.lastVy || 0) - 1, vz: Math.cos(p.yaw) * p.speed,
    age: 0, zone: zone ? zone.index : -1,
  });
  run.sacksLeft--;
  run.mailKg = Math.max(MAIL.minKg, run.mailKg - MAIL.sackKg);
  run.mailDeliveredKg += MAIL.sackKg;
  run.dropCooldown = 1.2;
  run.lastEvent = `SACK AWAY — ${run.sacksLeft} LEFT`;
  run.lastEventT = run.t;
}

function gradeSack(run, s) {
  const zone = run.world.dropZones[s.zone] || run.world.dropZones[run.nextZone];
  let dist = 9999, grade = 'MISS', award = 0;
  if (zone) {
    dist = Math.hypot(s.x - zone.x, s.z - zone.z);
    if (dist <= zone.rBull) { grade = 'BULLSEYE'; award = DROP_SCORE.bullseye; }
    else if (dist <= zone.rInner) { grade = 'INNER'; award = DROP_SCORE.inner; }
    else if (dist <= zone.rOuter) { grade = 'OUTER'; award = DROP_SCORE.outer; }
  }
  run.drops.push({ zone: zone ? zone.index : -1, dist: Math.round(dist), grade, award });
  run.dropScore += award;
  if (zone && zone.index === run.nextZone) run.nextZone++;
  run.lastEvent = award > 0 ? `${grade} +${award}` : 'SACK MISSED THE ZONE';
  run.lastEventT = run.t;
}

// Predict the impact of a sack released now; the ellipse shrinks with
// flaps 20° in the 110–128 kt drop band.
export function predictImpact(run) {
  const zone = run.world.dropZones[run.nextZone];
  if (!zone) return null;
  const p = run.plane;
  const dz = zone.z - p.z;
  if (dz < -320 || dz > 900) return null;
  const s = {
    x: p.x, y: p.y - 2.2, z: p.z,
    vx: Math.sin(p.yaw) * p.speed, vy: (run.lastVy || 0) - 1, vz: Math.cos(p.yaw) * p.speed,
    age: 0,
  };
  for (let i = 0; i < 2400; i++) {
    // Forecast wind along the sack's own path.
    const w = sackWindAt(run.world, s.z, run.t + i * STEP);
    stepSack(s, STEP, w.x, w.z);
    if (s.y <= Math.max(0, run.world.heightAt(s.x, s.z)) + 0.4) break;
  }
  const kt = p.speed * 1.94;
  const disciplined = run.flapsDeg >= 18 && kt >= 110 && kt <= 128;
  return {
    x: s.x, z: s.z, zone: zone.index,
    dist: Math.hypot(s.x - zone.x, s.z - zone.z),
    ellipseR: disciplined ? 11 : 27,
    disciplined,
  };
}

// PAPI + ILS state from the plane's real position (2W/2R on a 3° slope).
export function approachState(run, body) {
  const p = body || run.plane;
  const endCx = courseCenterX((COURSE.endRunway.z0 + COURSE.endRunway.z1) / 2);
  const aimZ = COURSE.endRunway.z0 + 120;
  const distToAim = Math.max(1, aimZ - p.z);
  const glideDeg = (Math.atan2(Math.max(0, p.y - 4), distToAim) * 180) / Math.PI;
  const papi = glideDeg > 3.5 ? 'WWWW' : glideDeg > 3.1 ? 'WWWR' : glideDeg >= 2.9 ? 'WWRR'
    : glideDeg >= 2.5 ? 'WRRR' : 'RRRR';
  return {
    glideDeg: +glideDeg.toFixed(2),
    papi,
    locDots: clamp((p.x - endCx) / 18, -2.5, 2.5),
    gsDots: clamp((glideDeg - 3) / 0.35, -2.5, 2.5),
    fpm: Math.round(Math.max(0, -(run.lastVy || 0)) * 197),
    centrelineM: Math.abs(p.x - endCx),
  };
}

// Shared speed profile by course position (m/s).
export function speedProfile(z) {
  if (z < ringZ(2)) return 37;
  if (z < ringZ(3) - 40) return 87.11;
  if (z < 4875) return 116;
  if (z < 5600) return 73.2;
  if (z < 7900) return 77.1;
  if (z < 8750) return 66; // harbour approach, flaps 20
  if (z < ringZ(63) - 40) return 108; // storm-sector slalom
  return 45.5;
}

// Autopilot speed goals per leg (m/s).
function speedGoalFor(run) {
  const p = run.plane;
  const ring = run.world.rings[run.nextRing];
  if (!ring) {
    if (p.z > ringZ(63) - 40) return 42;
    return 108;
  }
  const z = p.z;
  if (z < 950) return 36.3; // climb-out, accelerating into ring 3
  if (z < ringZ(3) - 40) return 87.11; // 169 kt cover cruise
  if (z < 4875) return 116; // flat-out up the coast
  if (z < 5600) return 73.2; // 142 kt at the gale wall
  if (z < 7900) return 77.1; // working through the gale
  if (z < 8450) return 66; // 128 kt harbour approach, flaps 20
  if (z < 9200) return 88; // slalom entry, speed settled before the gates tighten
  // Sixth bullseye approach: slow to the drop profile, flaps 20.
  if (run.sacksLeft <= 3 && z > 9400 && z < 10950) return 61;
  return 108; // storm-sector slalom
}

// Deterministic autopilot for the screenshot states and chain check.
export function autopilotInput(run) {
  const p = run.plane;
  const ring = run.world.rings[run.nextRing];
  const endCx = courseCenterX((COURSE.endRunway.z0 + COURSE.endRunway.z1) / 2);
  let tx, ty, tz;
  if (ring) { tx = ring.x; ty = ring.y; tz = ring.z; }
  else if (p.z < COURSE.endRunway.z0 - 180) { tx = endCx; ty = 56; tz = COURSE.endRunway.z0 + 60; }
  else if (p.z > COURSE.endRunway.z1 + 120) { tx = endCx; ty = 90; tz = COURSE.endRunway.z0 - 300; }
  else { tx = endCx; ty = 6; tz = COURSE.endRunway.z0 + 170; }
  // Storm-sector lookahead blends the aim toward the next gate.
  if (ring && run.nextRing >= 28) {
    const nxt = run.world.rings[run.nextRing + 1];
    if (nxt && ring.z - p.z < 150) {
      const blend = run.nextRing < 30 ? 0.1 : 0.192; // gentle blend entering the slalom
      tx = ring.x * (1 - blend) + nxt.x * blend;
      ty = ring.y * (1 - blend) + nxt.y * blend;
      tz = ring.z * (1 - blend) + nxt.z * blend;
    }
  }
  // Drop run-in aims upwind by the CCIP's predicted drift.
  const zone = run.world.dropZones[run.nextZone];
  if (ring && zone && run.sacksLeft > 0 && run.ccip) {
    const zdz = zone.z - p.z;
    const zoneRing = run.world.rings[zone.ring - 1];
    // Trim toward the bullseye, capped so the next ring stays threaded.
    if (zdz > -60 && zdz < 700 && p.z > zoneRing.z - 100) {
      const inGale = p.z > 5000 && p.z < 8500;
      const trimTx = tx * (inGale ? 0.25 : 0.4) + (zone.x - (run.ccip.x - p.x) * 0.92) * (inGale ? 0.75 : 0.6);
      // The gale allows a bigger trim.
      const cap = inGale ? 60 : run.nextRing >= 28 ? 14 : 24;
      tx = clamp(trimTx, tx - cap, tx + cap);
    }
  }
  let desiredYaw = Math.atan2(tx - p.x, Math.max(30, tz - p.z));
  // Crab feed-forward holds the ground track on the ring line.
  const ff = 0.5 + 0.45 * Math.max(run.weather.bellT || 0, run.weather.bellE || 0);
  desiredYaw -= ((run.meanCrabDeg || 0) * Math.PI) / 180 * ff;
  // Final lateral correction holds the centreline.
  if (!ring) desiredYaw += clamp((endCx - p.x) * 0.005, -0.25, 0.25);
  let yawErr = desiredYaw - p.yaw;
  while (yawErr > Math.PI) yawErr -= Math.PI * 2;
  while (yawErr < -Math.PI) yawErr += Math.PI * 2;
  const dist = Math.max(40, Math.hypot(tx - p.x, tz - p.z));
  let desiredPitch = clamp(Math.atan2(ty - p.y, dist), -0.3, 0.3);
  // Terrain awareness: climb over ground crowding the path.
  const aheadX = p.x + Math.sin(p.yaw) * 160, aheadZ = p.z + Math.cos(p.yaw) * 160;
  const clearance = p.y - Math.max(0, run.world.heightAt(aheadX, aheadZ));
  const onFinal = !ring && p.z > COURSE.endRunway.z0 - 180 && p.z <= COURSE.endRunway.z1 + 120;
  if (clearance < 30 && !onFinal) desiredPitch = Math.max(desiredPitch, 0.22);
  // Final approach flares early for a gentle touchdown.
  if (!ring && p.z > COURSE.endRunway.z0 - 80 && p.z <= COURSE.endRunway.z1 + 120) {
    desiredPitch = p.y < 26
      ? clamp(-0.018 - Math.max(0, p.y - 12) * 0.006, -0.12, -0.012)
      : clamp((11 - p.y) * 0.016 - 0.012, -0.2, 0.08);
  }
  const pitchErr = desiredPitch - p.pitch;
  const goal = speedGoalFor(run);
  const desiredThrottle = clamp((goal - 26) / 90 + (goal - p.speed) * 0.04, 0, 1);
  // Control gains by leg.
  let rollGain = 3.92, pitchGain = 6.0;
  // The pilot eases the controls before the wall.
  if (p.z > 4900 && p.z < 5200) { rollGain = 0.40; pitchGain = 0.91; }
  if (run.nextRing >= 28) { rollGain = GAINS.finalRoll; pitchGain = GAINS.finalPitch; }
  if (run.nextRing >= 28 && run.nextRing < 32) rollGain = 4.6; // slalom entry, fighting the exit gust
  if (run.weather.bellT > 0.3) {
    rollGain = 3.92 * (1 - 0.45 * run.weather.bellT);
    pitchGain = 6.0 * (1 - 0.35 * run.weather.bellT);
  }
  if (!ring) pitchGain = 8.0; // crisp flare on final
  // Drop discipline: release inside the bullseye, one sack per zone.
  const zoneNow = run.world.dropZones[run.nextZone];
  const lastChance = !!(run.ccip && zoneNow && zoneNow.z - p.z < 30 && run.ccip.dist <= 32)
    || !!(run.ccip && zoneNow && zoneNow.z - p.z < -120 && run.ccip.dist <= 60);
  const drop = !!(((run.ccip && run.ccip.dist <= 13) || lastChance) && run.sacks.length === 0
    && run.sacksLeft > 0 && run.dropCooldown <= 0);
  const onDropApproach = run.sacksLeft <= 3 && p.z > 9400 && p.z < 10950;
  return {
    roll: clamp(yawErr * rollGain, -1, 1),
    pitch: clamp(pitchErr * pitchGain, -1, 1),
    throttle: clamp((desiredThrottle - p.throttle) * 4, -1, 1),
    drop,
    flapOverride: onDropApproach ? 20 : null,
  };
}

export function landingAward(run) {
  if (!run.landedClean || !run.touchdown) return 0;
  const td = run.touchdown;
  return clamp(Math.round(LANDING.max - td.offset * LANDING.perMetre - td.sink * LANDING.perSink), 0, LANDING.max);
}

export function settleRun(run) {
  const awardsSum = run.awards.reduce((s, a) => s + a.award, 0);
  const preStorm = run.awards.filter((a) => a.n < SCORE.stormFromRing).reduce((s, a) => s + a.award, 0);
  const stormSector = awardsSum - preStorm;
  const land = landingAward(run);
  const dropScore = run.dropScore || 0;
  const total = awardsSum + dropScore + land;
  const grade = total >= 40000 ? 'S' : total >= 32000 ? 'A' : total >= 24000 ? 'B' : total >= 14000 ? 'C' : 'D';
  const medal = MEDALS.find((m) => total >= m.min) || null;
  const ladder = run.world.couriers.map((c) => ({ name: c.name, score: c.baseScore, player: false }));
  ladder.push({ name: 'YOU — GALE COAST', score: total, player: true });
  ladder.sort((a, b) => b.score - a.score);
  const playerRank = ladder.findIndex((r) => r.player) + 1;
  return {
    awardsSum,
    preStorm,
    stormSector,
    dropScore,
    drops: run.drops || [],
    landingAward: land,
    total,
    grade,
    medal: medal ? medal.name : '—',
    medals: MEDALS,
    ringsPassed: run.ringsPassed,
    ringsTotal: run.world.rings.length,
    timeSec: run.t,
    fuelLeft: run.fuel,
    mailLeftKg: run.mailKg,
    mailDeliveredKg: run.mailDeliveredKg,
    phase: run.phase,
    touchdown: run.touchdown,
    ladder,
    ladderSize: ladder.length,
    playerRank,
  };
}

// Fly the autopilot to a named beat and freeze there. Beats are engine
// conditions forming one continuous run: cover = ring 6 hero, first sack
// away; storm = ring 24 through the canopy; harbour = sixth sack falling,
// ring 46 ahead; debrief = settled.
export function runToBeat(seed, beat) {
  const run = newRun(seed);
  const maxSteps = 60 * 500;
  let coverWait = 0;
  let sackSeenAt = -1;
  for (let i = 0; i < maxSteps; i++) {
    stepRun(run, autopilotInput(run));
    if (beat === 'cover' && run.ringsPassed >= 5) {
      coverWait += STEP;
      const next = run.world.rings[run.nextRing];
      const dz = next ? next.z - run.plane.z : 0;
      const p = run.plane;
      let yawErr = next ? Math.atan2(next.x - p.x, Math.max(30, next.z - p.z)) - p.yaw : 9;
      while (yawErr > Math.PI) yawErr -= Math.PI * 2;
      while (yawErr < -Math.PI) yawErr += Math.PI * 2;
      // Freeze just after the first sack leaves: it is still in the frame
      // below the plane, falling toward its barge.
      const sackFresh = run.sacks.length > 0 && run.sacks[0].age >= 0.17 && run.sacks[0].age < 0.26;
      const framed = Math.abs(p.roll) <= 0.22 && Math.abs(yawErr) < 0.1
        && dz > 100 && dz < 165 && p.speed > 80 && sackFresh;
      if (framed || dz < 70 || coverWait > 16) break;
    }
    if (beat === 'storm' && run.crossT[23] !== undefined && run.t >= run.crossT[23] + 1.3
      && (run.xwindKt >= 18 || run.t >= run.crossT[23] + 5)) break;
    if (beat === 'harbour' || beat === 'skirmish') {
      if (run.sacks.length > 0 && run.nextZone === 5 && sackSeenAt < 0) sackSeenAt = run.t;
      const ring46 = run.world.rings[45];
      if (sackSeenAt > 0 && run.t >= sackSeenAt + 0.34 && ring46.z - run.plane.z > 30) break;
      if (run.plane.z > run.world.dropZones[5].z + 260) break;
    }
    if (beat === 'debrief' && run.phase !== 'flying') break;
    if (run.phase !== 'flying') break;
  }
  return run;
}

export function chainLine(run) {
  const s = settleRun(run);
  const p = run.plane;
  return {
    t: +run.t.toFixed(2),
    rings: `${run.ringsPassed}/${run.world.rings.length}`,
    grazed: run.ringsGrazed,
    missed: run.ringsMissed,
    score: run.ringScore + (run.dropScore || 0),
    ringScore: run.ringScore,
    dropScore: run.dropScore || 0,
    drops: (run.drops || []).length,
    dropGrades: (run.drops || []).map((d) => `${d.grade}@${d.dist}m`),
    sacksLeft: run.sacksLeft,
    combo: run.combo,
    fuel: +run.fuel.toFixed(1),
    mailKg: +run.mailKg.toFixed(1),
    mailLb: Math.round(run.mailKg * KG_TO_LB),
    mailDeliveredLb: Math.round(run.mailDeliveredKg * KG_TO_LB),
    thermalLift: +(run.thermalLift || 0).toFixed(1),
    squallPush: +(run.squallPush || 0).toFixed(1),
    slipstream: !!run.slipstream,
    climbFpm: Math.round((run.lastVy || 0) * 197),
    flapsDeg: Math.round(run.flapsDeg),
    xwindKt: run.xwindKt,
    crabDeg: run.crabDeg,
    alt: Math.round(p.y * 3.28),
    spd: Math.round(p.speed * 1.94),
    hdg: Math.round(((p.yaw * 180) / Math.PI + 360) % 360),
    gustKt: run.weather.gustKt,
    windLabel: run.weather.windLabel,
    pos: livePos(run),
    phase: run.phase,
    settleTotalIfEnded: s.total,
  };
}
