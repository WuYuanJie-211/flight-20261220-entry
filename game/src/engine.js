// GALE COAST — flight engine: fixed-step simulation, ring scoring, settlement.
// The settlement function is the single source of truth for every printed number.

import { COURSE, buildWorld, courseCenterX, weatherAt } from './data.js';

export const STEP = 1 / 60;

export function newRun(seed) {
  const world = buildWorld(seed);
  return {
    world,
    seed,
    t: 0,
    plane: {
      x: 0, y: 30, z: -120,
      yaw: 0, pitch: 0.02, roll: 0,
      speed: 52, throttle: 0.72,
      propAngle: 0,
    },
    fuel: 100,
    ringsPassed: 0,
    ringsGrazed: 0,
    ringsMissed: 0,
    ringScore: 0,
    grazeScore: 0,
    nextRing: 0,
    lastEvent: '',
    lastEventT: -10,
    phase: 'flying', // flying | landed | crashed | timeout
    landedClean: false,
    trail: [],
    rivals: [
      { name: 'MARA VOSS', dz: 80, dx: -24, dy: 5, bank: 0 },
      { name: 'JUN PARK', dz: 126, dx: 28, dy: -3, bank: 0 },
    ],
    weather: { storm: false, gustKt: 5, windX: 0 },
  };
}

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

// input: {pitch: -1..1, roll: -1..1, throttle: -1..1} (throttle is a delta rate)
export function stepRun(run, input, dt = STEP) {
  if (run.phase !== 'flying') return run;
  const p = run.plane;
  const prev = { x: p.x, y: p.y, z: p.z };

  p.throttle = clamp(p.throttle + (input.throttle || 0) * dt * 0.55, 0, 1);
  const targetSpeed = 26 + p.throttle * 74;
  p.speed += (targetSpeed - p.speed) * Math.min(1, dt * 0.7);

  const rollTarget = clamp(input.roll || 0, -1, 1) * 0.85;
  p.roll += (rollTarget - p.roll) * Math.min(1, dt * 3.2);
  p.yaw += Math.sin(p.roll) * 0.55 * dt * (p.speed / 60);
  p.pitch = clamp(p.pitch + clamp(input.pitch || 0, -1, 1) * dt * 0.85, -0.42, 0.42);
  if (!input.pitch) p.pitch *= (1 - dt * 0.35);

  run.weather = weatherAt(run.world, p.z, run.t);
  const vx = Math.sin(p.yaw) * Math.cos(p.pitch) * p.speed + run.weather.windX;
  const vz = Math.cos(p.yaw) * Math.cos(p.pitch) * p.speed;
  const sink = p.speed < 34 ? (34 - p.speed) * 0.32 : 0;
  const vy = Math.sin(p.pitch) * p.speed - sink;

  p.x += vx * dt; p.y += vy * dt; p.z += vz * dt;
  p.propAngle += dt * (14 + p.throttle * 46);
  run.t += dt;

  run.fuel = Math.max(0, run.fuel - dt * (0.10 + p.throttle * 0.30));
  if (run.fuel <= 0) p.throttle = Math.max(0, p.throttle - dt * 0.5);

  // Contrail history (wingtip anchors are derived at render time).
  run.trail.push({ x: p.x, y: p.y, z: p.z });
  if (run.trail.length > 90) run.trail.shift();

  // Rivals fly the ring line ahead of the player, banking with its curvature.
  const rings = run.world.rings;
  const ringLineAt = (z) => {
    const fi = Math.max(0, Math.min(rings.length - 1.001, (z - COURSE.firstRingZ) / COURSE.ringSpacing));
    const i0 = Math.floor(fi), f = fi - i0;
    const a = rings[i0], b = rings[Math.min(rings.length - 1, i0 + 1)];
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
  };
  for (const r of run.rivals) {
    const rz = p.z + r.dz;
    const line = ringLineAt(rz);
    r.x = line.x + r.dx;
    r.y = line.y + r.dy;
    r.z = rz;
    r.bank = clamp((ringLineAt(rz + 60).x - ringLineAt(rz - 60).x) * 0.006, -0.6, 0.6);
    r.yaw = Math.atan2(ringLineAt(rz + 80).x - line.x, 80);
  }

  // Ring threading: score at the crossing of the ring plane.
  const ring = run.world.rings[run.nextRing];
  if (ring && prev.z < ring.z && p.z >= ring.z) {
    const f = (ring.z - prev.z) / Math.max(0.0001, p.z - prev.z);
    const cx = prev.x + (p.x - prev.x) * f;
    const cy = prev.y + (p.y - prev.y) * f;
    const dist = Math.hypot(cx - ring.x, cy - ring.y);
    if (dist <= ring.r) {
      ring.state = 'passed';
      run.ringsPassed++;
      const pts = 250 + Math.round(250 * (1 - dist / ring.r));
      run.ringScore += pts;
      run.lastEvent = `RING ${ring.index + 1} +${pts}`;
    } else if (dist <= ring.r * 1.4) {
      ring.state = 'grazed';
      run.ringsGrazed++;
      run.grazeScore += 40;
      run.lastEvent = `GRAZE ${ring.index + 1} +40`;
    } else {
      ring.state = 'missed';
      run.ringsMissed++;
      run.lastEvent = `MISSED RING ${ring.index + 1}`;
    }
    run.lastEventT = run.t;
    run.nextRing++;
  }

  // Ground contact: landing on either runway pad settles the run; anything else is a crash.
  const groundY = Math.max(0, run.world.heightAt(p.x, p.z));
  if (p.y <= groundY + 2.2) {
    const onStart = Math.abs(p.x - COURSE.startRunway.x) < 60 && p.z > -80 && p.z < 340;
    const endX = courseCenterX(14560);
    const onEnd = Math.abs(p.x - endX) < 60 && p.z > COURSE.endRunway.z0 - 60 && p.z < COURSE.endRunway.z1 + 60;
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

// Deterministic autopilot used by the screenshot states and the headless chain check:
// it flies the same physics a player does, steering at the next ring.
export function autopilotInput(run) {
  const p = run.plane;
  const ring = run.world.rings[run.nextRing];
  let tx, ty, tz;
  if (ring) { tx = ring.x; ty = ring.y; tz = ring.z; }
  else if (p.z < 14260) { tx = courseCenterX(14560); ty = 64; tz = 14380; }
  else if (p.z > 14900) { tx = courseCenterX(13900); ty = 90; tz = 13900; }
  else { tx = courseCenterX(14560); ty = 8; tz = 14680; }
  const desiredYaw = Math.atan2(tx - p.x, Math.max(30, tz - p.z));
  let yawErr = desiredYaw - p.yaw;
  while (yawErr > Math.PI) yawErr -= Math.PI * 2;
  while (yawErr < -Math.PI) yawErr += Math.PI * 2;
  const dist = Math.max(40, Math.hypot(tx - p.x, tz - p.z));
  let desiredPitch = clamp(Math.atan2(ty - p.y, dist), -0.3, 0.3);
  // Terrain awareness: if the ground ahead crowds the flight path, climb over it.
  const aheadX = p.x + Math.sin(p.yaw) * 160, aheadZ = p.z + Math.cos(p.yaw) * 160;
  const clearance = p.y - Math.max(0, run.world.heightAt(aheadX, aheadZ));
  const onFinal = !ring && p.z > 14260 && p.z <= 14900;
  if (clearance < 30 && !onFinal) desiredPitch = Math.max(desiredPitch, 0.22);
  const pitchErr = desiredPitch - p.pitch;
  const landing = !ring;
  const speedGoal = landing ? (p.z > 14260 ? 38 : 52) : 88;
  return {
    roll: clamp(yawErr * 2.4, -1, 1),
    pitch: clamp(pitchErr * 3.2, -1, 1),
    throttle: p.speed > speedGoal + 3 ? -0.9 : p.speed < speedGoal - 3 ? 0.5 : 0,
  };
}

export function settleRun(run) {
  const timeBonus = run.phase === 'landed'
    ? Math.max(0, Math.round((COURSE.parTime - run.t) * 2))
    : Math.max(0, Math.round((COURSE.parTime - run.t) * 0.5));
  const fuelBonus = Math.round(run.fuel * 3);
  const landingBonus = run.landedClean ? 500 : 0;
  const total = run.ringScore + run.grazeScore + timeBonus + fuelBonus + landingBonus;
  const grade = total >= 16000 ? 'S' : total >= 12500 ? 'A' : total >= 9000 ? 'B' : total >= 5500 ? 'C' : 'D';
  const ladder = run.world.couriers.map((c) => ({ name: c.name, score: c.baseScore, rings: c.rings, player: false }));
  ladder.push({ name: 'YOU — GALE COAST', score: total, rings: run.ringsPassed, player: true });
  ladder.sort((a, b) => b.score - a.score);
  const playerRank = ladder.findIndex((r) => r.player) + 1;
  return {
    ringScore: run.ringScore,
    grazeScore: run.grazeScore,
    timeBonus,
    fuelBonus,
    landingBonus,
    total,
    grade,
    ringsPassed: run.ringsPassed,
    ringsTotal: run.world.rings.length,
    timeSec: run.t,
    fuelLeft: run.fuel,
    phase: run.phase,
    ladder,
    playerRank,
  };
}

// Fly the autopilot to a named beat and freeze there. Beats are engine conditions,
// never hand-placed numbers: cover = 3 rings banked, storm = inside the storm wall,
// skirmish = harbour gate approach, debrief = the run settled on the far runway.
export function runToBeat(seed, beat) {
  const run = newRun(seed);
  const maxSteps = 60 * 400;
  let coverWait = 0;
  for (let i = 0; i < maxSteps; i++) {
    stepRun(run, autopilotInput(run));
    if (beat === 'cover' && run.ringsPassed >= 3) {
      // Hero framing: banked but not extreme, next gate large and on the nose line.
      coverWait += STEP;
      const next = run.world.rings[run.nextRing];
      const dz = next ? next.z - run.plane.z : 0;
      const p = run.plane;
      let yawErr = next ? Math.atan2(next.x - p.x, Math.max(30, next.z - p.z)) - p.yaw : 9;
      while (yawErr > Math.PI) yawErr -= Math.PI * 2;
      while (yawErr < -Math.PI) yawErr += Math.PI * 2;
      const rollAbs = Math.abs(p.roll);
      if ((rollAbs >= 0.18 && rollAbs <= 0.45 && Math.abs(yawErr) < 0.07 && dz > 80 && dz < 250) || coverWait > 12) break;
    }
    if (beat === 'storm' && run.weather.storm && run.ringsPassed >= 14) break;
    if (beat === 'skirmish' && run.ringsPassed >= 28 && run.plane.z >= 8520) break;
    if (beat === 'debrief' && run.phase !== 'flying') break;
    if (run.phase !== 'flying') break;
  }
  return run;
}

export function chainLine(run) {
  const s = settleRun(run);
  const p = run.plane;
  return {
    t: +run.t.toFixed(1),
    rings: `${run.ringsPassed}/${run.world.rings.length}`,
    grazed: run.ringsGrazed,
    missed: run.ringsMissed,
    ringScore: s.ringScore,
    grazeScore: s.grazeScore,
    fuel: +run.fuel.toFixed(1),
    alt: Math.round(p.y * 3.28),
    spd: Math.round(p.speed * 1.94),
    hdg: Math.round(((p.yaw * 180) / Math.PI + 360) % 360),
    gustKt: run.weather.gustKt,
    phase: run.phase,
    settleTotalIfEnded: s.total,
  };
}
