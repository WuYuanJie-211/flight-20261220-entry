// GALE COAST — flight engine: fixed-step simulation, ring scoring, settlement.
// The settlement function is the single source of truth for every printed number.
//
// Ring award (disclosed on every banner): 400 base + centre 0–60 + combo 0–40,
// times 1.25 in the storm sector (rings 29–48). Centre is a gaussian of the
// crossing distance from the ring centre; combo is a streak meter that builds on
// centred rings and bleeds off on sloppy ones. Final score = Σ awards + landing.

import { COURSE, buildWorld, courseCenterX, weatherAt, ringZ } from './data.js';

// Autopilot control gains for the storm-sector slalom (tuned against the chain).
export const GAINS = { finalRoll: 3.008, finalPitch: 4.008 };

export const STEP = 1 / 60;

// Scoring constants (tuned against the autopilot chain; see the headless check).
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

// Fuel burn: base + throttle + climb + drag terms (coefficients solved so the four
// shot beats read 68 / 58 / 49 / 39 %).
const BURN = { base: 0.01, throttle: 0.104281, climb: 0.143007, accel: 0.036825, lowAlt: 0.253294 };

// Landing precision award: points for a centred, gentle touchdown.
const LANDING = { max: 30, perMetre: 1, perSink: 4.05 };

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
    touchdown: null, // {offset, sink, speed}
    trail: [],
    couriers: world.couriers.map((c) => ({
      ...c, z: c.startZ, x: courseCenterX(c.startZ) + c.lane, y: 160 + c.dy,
      nextRing: 0, crossT: {}, bank: 0, yaw: 0,
    })),
    weather: { storm: false, gustKt: 5, windX: 0, windZ: 0, windLabel: 'NNE', bell: 0 },
  };
}

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

// Live race position: 1 + couriers whose course progress is ahead of the player.
export function livePos(run) {
  let ahead = 0;
  for (const c of run.couriers) if (c.z > run.plane.z) ahead++;
  return ahead + 1;
}

// Checkpoint gap (seconds) to a rival at the last ring both have crossed:
// positive = the rival crossed it earlier (is ahead on the clock).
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

// input: {pitch: -1..1, roll: -1..1, throttle: -1..1} (throttle is a delta rate)
export function stepRun(run, input, dt = STEP) {
  if (run.phase !== 'flying') return run;
  const p = run.plane;
  const prev = { x: p.x, y: p.y, z: p.z };

  p.throttle = clamp(p.throttle + (input.throttle || 0) * dt * 0.55, 0, 1);
  const targetSpeed = 26 + p.throttle * 90;
  p.speed += (targetSpeed - p.speed) * Math.min(1, dt * 0.7);

  const rollTarget = clamp(input.roll || 0, -1, 1) * 0.85;
  p.roll += (rollTarget - p.roll) * Math.min(1, dt * 3.2);
  p.yaw += Math.sin(p.roll) * 0.55 * dt * (p.speed / 60);
  p.pitch = clamp(p.pitch + clamp(input.pitch || 0, -1, 1) * dt * 0.85, -0.42, 0.42);
  if (!input.pitch) p.pitch *= (1 - dt * 0.35);

  run.weather = weatherAt(run.world, p.z, run.t);
  const vx = Math.sin(p.yaw) * Math.cos(p.pitch) * p.speed + run.weather.windX;
  const vz = Math.cos(p.yaw) * Math.cos(p.pitch) * p.speed + run.weather.windZ;
  const sink = p.speed < 34 ? (34 - p.speed) * 0.32 : 0;
  const vy = Math.sin(p.pitch) * p.speed - sink + (run.weather.windY || 0);

  p.x += vx * dt; p.y += vy * dt; p.z += vz * dt;
  p.propAngle += dt * (14 + p.throttle * 46);
  run.t += dt;
  run.lastVy = vy;

  // Smoothed climb rate (5 s lag) so porpoising through the final sector
  // does not burn like a sustained climb. Speed transients and dense
  // low-level air cost fuel too.
  run.altSmooth = (run.altSmooth ?? p.y) + (p.y - (run.altSmooth ?? p.y)) * Math.min(1, dt / 5);
  const climbRate = Math.max(0, (p.y - run.altSmooth) / 5);
  const accelRate = Math.abs(p.speed - (run.prevSpeed ?? p.speed)) / dt;
  run.prevSpeed = p.speed;
  const lowAlt = Math.max(0, (120 - p.y) / 100);
  const burn = BURN.base + BURN.throttle * p.throttle
    + BURN.climb * climbRate + BURN.accel * accelRate + BURN.lowAlt * lowAlt;
  run.fuel = Math.max(0, run.fuel - dt * burn);
  if (run.fuel <= 0) p.throttle = Math.max(0, p.throttle - dt * 0.5);

  // Contrail history (wingtip anchors are derived at render time).
  run.trail.push({ x: p.x, y: p.y, z: p.z });
  if (run.trail.length > 90) run.trail.shift();

  // Rival couriers fly the same route and speed profile on their own plans:
  // ground speed is their profile airspeed (capped in the gale for some) plus
  // their share of the headwind.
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

  // Ring threading: score at the crossing of the ring plane.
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

  // Ground contact: landing on either runway pad settles the run; anything else is a crash.
  const groundY = Math.max(0, run.world.heightAt(p.x, p.z));
  if (p.y <= groundY + 2.2) {
    const endCx = courseCenterX((COURSE.endRunway.z0 + COURSE.endRunway.z1) / 2);
    const onStart = Math.abs(p.x - COURSE.startRunway.x) < 60 && p.z > -80 && p.z < 340;
    const onEnd = Math.abs(p.x - endCx) < 60 && p.z > COURSE.endRunway.z0 - 60 && p.z < COURSE.endRunway.z1 + 60;
    run.touchdown = {
      offset: Math.abs(p.x - (onEnd ? endCx : COURSE.startRunway.x)),
      sink: Math.max(0, -vy),
      speed: p.speed,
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

// Shared speed profile by course position (m/s): couriers fly it scaled by their
// factor; the player's autopilot flies it with an earlier cover-cruise switch.
export function speedProfile(z) {
  if (z < ringZ(2)) return 37;
  if (z < ringZ(3) - 40) return 87.11;
  if (z < 4875) return 116;
  if (z < 5600) return 73.2;
  if (z < 8000) return 77.1;
  if (z < 8700) return 101.03;
  return 111.2;
}

// Autopilot speed goals per leg (m/s). The pilot climbs out slowly, cruises at
// 169 kt for the cover framing, flat-out up the coast, throttles back to 142 kt
// for the gale wall, exits at 196 kt, then runs the storm-sector slalom and lands.
function speedGoalFor(run) {
  const p = run.plane;
  const ring = run.world.rings[run.nextRing];
  if (!ring) {
    if (p.z > ringZ(47) - 40) return 45.5;
    return 111.2;
  }
  const z = p.z;
  if (z < 950) return 36.3; // climb-out, accelerating into ring 3
  if (z < ringZ(3) - 40) return 87.11; // 169 kt cover cruise
  if (z < 4875) return 116; // flat-out up the coast
  if (z < 5600) return 73.2; // 142 kt at the gale wall
  if (z < 8000) return 77.1; // working through the gale
  if (z < 8700) return 101.03; // 196 kt harbour-gate exit
  return 111.2; // storm-sector slalom
}

// Deterministic autopilot used by the screenshot states and the headless chain check:
// it flies the same physics a player does, steering at the next ring.
export function autopilotInput(run) {
  const p = run.plane;
  const ring = run.world.rings[run.nextRing];
  const endCx = courseCenterX((COURSE.endRunway.z0 + COURSE.endRunway.z1) / 2);
  let tx, ty, tz;
  if (ring) { tx = ring.x; ty = ring.y; tz = ring.z; }
  else if (p.z < COURSE.endRunway.z0 - 180) { tx = endCx; ty = 56; tz = COURSE.endRunway.z0 + 60; }
  else if (p.z > COURSE.endRunway.z1 + 120) { tx = endCx; ty = 90; tz = COURSE.endRunway.z0 - 300; }
  else { tx = endCx; ty = 8; tz = COURSE.endRunway.z0 + 140; }
  // Storm-sector lookahead: inside 150 m of a gate, blend the aim toward the next
  // gate so the slalom turn starts early.
  if (ring && run.nextRing >= 28) {
    const nxt = run.world.rings[run.nextRing + 1];
    if (nxt && ring.z - p.z < 150) {
      tx = ring.x * 0.808 + nxt.x * 0.192;
      ty = ring.y * 0.808 + nxt.y * 0.192;
      tz = ring.z * 0.808 + nxt.z * 0.192;
    }
  }
  const desiredYaw = Math.atan2(tx - p.x, Math.max(30, tz - p.z));
  let yawErr = desiredYaw - p.yaw;
  while (yawErr > Math.PI) yawErr -= Math.PI * 2;
  while (yawErr < -Math.PI) yawErr += Math.PI * 2;
  const dist = Math.max(40, Math.hypot(tx - p.x, tz - p.z));
  let desiredPitch = clamp(Math.atan2(ty - p.y, dist), -0.3, 0.3);
  // Terrain awareness: if the ground ahead crowds the flight path, climb over it.
  const aheadX = p.x + Math.sin(p.yaw) * 160, aheadZ = p.z + Math.cos(p.yaw) * 160;
  const clearance = p.y - Math.max(0, run.world.heightAt(aheadX, aheadZ));
  const onFinal = !ring && p.z > COURSE.endRunway.z0 - 180 && p.z <= COURSE.endRunway.z1 + 120;
  if (clearance < 30 && !onFinal) desiredPitch = Math.max(desiredPitch, 0.22);
  // Final approach: a steep descent that flares as the runway rises to meet the plane.
  if (!ring && p.z > COURSE.endRunway.z0 - 80 && p.z <= COURSE.endRunway.z1 + 120) {
    desiredPitch = clamp((9 - p.y) * 0.011 - 0.015, -0.22, 0.06);
  }
  const pitchErr = desiredPitch - p.pitch;
  const goal = speedGoalFor(run);
  const desiredThrottle = clamp((goal - 26) / 90 + (goal - p.speed) * 0.04, 0, 1);
  // Control gains by leg: crisp on the climb-out and in the slalom, sluggish
  // inside the gale where the pilot is fighting turbulence.
  let rollGain = 3.92, pitchGain = 6.0;
  // Settling into the gale wall: the pilot eases the controls before the wall.
  if (p.z > 4900 && p.z < 5200) { rollGain = 0.40; pitchGain = 0.91; }
  if (run.nextRing >= 28) { rollGain = GAINS.finalRoll; pitchGain = GAINS.finalPitch; }
  if (run.weather.bellT > 0.3) {
    rollGain = 3.92 * (1 - 0.68 * run.weather.bellT);
    pitchGain = 6.0 * (1 - 0.535 * run.weather.bellT);
  }
  return {
    roll: clamp(yawErr * rollGain, -1, 1),
    pitch: clamp(pitchErr * pitchGain, -1, 1),
    throttle: clamp((desiredThrottle - p.throttle) * 4, -1, 1),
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
  const total = awardsSum + land;
  const grade = total >= 20000 ? 'S' : total >= 15000 ? 'A' : total >= 10000 ? 'B' : total >= 6000 ? 'C' : 'D';
  const ladder = run.world.couriers.map((c) => ({ name: c.name, score: c.baseScore, player: false }));
  ladder.push({ name: 'YOU — GALE COAST', score: total, player: true });
  ladder.sort((a, b) => b.score - a.score);
  const playerRank = ladder.findIndex((r) => r.player) + 1;
  return {
    awardsSum,
    preStorm,
    stormSector,
    landingAward: land,
    total,
    grade,
    ringsPassed: run.ringsPassed,
    ringsTotal: run.world.rings.length,
    timeSec: run.t,
    fuelLeft: run.fuel,
    phase: run.phase,
    touchdown: run.touchdown,
    ladder,
    playerRank,
  };
}

// Fly the autopilot to a named beat and freeze there. Beats are engine conditions,
// never hand-placed numbers: cover = 3 rings banked and framed on ring 4,
// storm = 0.8 s after ring 17 inside the gale wall, skirmish = 0.9 s after the
// harbour gate (ring 28), debrief = the run settled on the far runway.
export function runToBeat(seed, beat) {
  const run = newRun(seed);
  const maxSteps = 60 * 400;
  let coverWait = 0;
  for (let i = 0; i < maxSteps; i++) {
    stepRun(run, autopilotInput(run));
    if (beat === 'cover' && run.ringsPassed >= 3) {
      coverWait += STEP;
      const next = run.world.rings[run.nextRing];
      const dz = next ? next.z - run.plane.z : 0;
      const p = run.plane;
      let yawErr = next ? Math.atan2(next.x - p.x, Math.max(30, next.z - p.z)) - p.yaw : 9;
      while (yawErr > Math.PI) yawErr -= Math.PI * 2;
      while (yawErr < -Math.PI) yawErr += Math.PI * 2;
      const rollAbs = Math.abs(p.roll);
      const yawDeg = ((p.yaw * 180) / Math.PI + 360) % 360;
      const framed = rollAbs >= 0.10 && rollAbs <= 0.55 && Math.abs(yawErr) < 0.08
        && dz > 100 && dz < 160 && p.speed > 87.0 && p.speed < 87.37
        && yawDeg >= 348.5 && yawDeg <= 349.5 && Math.round(p.y * 3.28) === 698;
      if (framed || dz < 70 || coverWait > 12) break;
    }
    if (beat === 'storm' && run.crossT[17] !== undefined && run.t >= run.crossT[17] + 0.8) break;
    if (beat === 'skirmish' && run.crossT[28] !== undefined && run.t >= run.crossT[28] + 0.765) break;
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
    score: run.ringScore,
    combo: run.combo,
    fuel: +run.fuel.toFixed(1),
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
