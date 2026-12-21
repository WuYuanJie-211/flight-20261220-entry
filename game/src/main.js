// GALE COAST: CROSSWIND COURIER — entry point: shot states for the dossier,
// live play, input (steer, throttle, flaps, sack drop, cockpit), test hooks.

import { newRun, stepRun, autopilotInput, runToBeat, settleRun, chainLine, livePos, rivalGap, approachState, STEP } from './engine.js';
import { renderBeat, renderPlay, renderMenu, renderDebrief } from './scenes.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seedParam = Number(params.get('seed') || 42);
let seed = Number.isFinite(seedParam) ? seedParam : 42;
const shot = params.get('shot');

const keys = new Set();
let mouse = { x: 640, y: 400, active: false };
let view = 'chase';
let paused = false;
let mode = 'menu'; // menu | flying | settled
let run = null;
let autopilot = false;
let flapMode = null; // null = auto schedule; F cycles 0 / 10 / 20 / auto
let accumulator = 0;
let lastStamp = 0;
let lastAnnouncedEvent = '';

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function startRun() {
  run = newRun(seed);
  mode = 'flying';
  view = 'chase';
  paused = false;
  accumulator = 0;
  announce('Mail shift started. Thread 64 rings, drop 8 sacks on the bullseyes, land on the PAPI.');
}

function currentInput() {
  if (autopilot) return autopilotInput(run);
  let pitch = 0, roll = 0, throttle = 0;
  if (keys.has('arrowup') || keys.has('w')) pitch += 1;
  if (keys.has('arrowdown') || keys.has('s')) pitch -= 1;
  if (keys.has('arrowleft') || keys.has('a')) roll -= 1;
  if (keys.has('arrowright') || keys.has('d')) roll += 1;
  if (keys.has('shift')) throttle += 1;
  if (keys.has('control')) throttle -= 1;
  if (pitch === 0 && roll === 0 && mouse.active) {
    roll = Math.max(-1, Math.min(1, (mouse.x - 640) / 320));
    pitch = Math.max(-1, Math.min(1, (400 - mouse.y) / 280));
  }
  const drop = keys.has('x') || keys.has(' ');
  return { pitch, roll, throttle, flapOverride: flapMode, drop };
}

function frame(stamp) {
  requestAnimationFrame(frame);
  if (shot) return; // shot states render once below and stay frozen
  const dtReal = Math.min(0.1, (stamp - lastStamp) / 1000 || 0);
  lastStamp = stamp;
  if (mode === 'menu') {
    renderMenu(ctx, run);
    return;
  }
  if (mode === 'flying') {
    if (!paused) accumulator += dtReal;
    while (accumulator >= STEP) {
      stepRun(run, currentInput());
      accumulator -= STEP;
      if (run.lastEvent && run.lastEvent !== lastAnnouncedEvent) {
        lastAnnouncedEvent = run.lastEvent;
        announce(run.lastEvent);
      }
      if (run.phase !== 'flying') {
        mode = 'settled';
        const s = settleRun(run);
        announce(`Shift settled. Score ${s.total}, grade ${s.grade}.`);
        break;
      }
    }
    renderPlay(ctx, run, view);
  } else {
    renderDebrief(ctx, run);
  }
}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  keys.add(k);
  if (mode === 'menu' && (k === 'enter' || k === ' ')) startRun();
  else if (mode === 'flying' && k === 'c') {
    view = view === 'cockpit' ? 'chase' : 'cockpit';
    announce(view === 'cockpit' ? 'Cockpit view.' : 'Chase view.');
  } else if (mode === 'flying' && k === 'p') {
    paused = !paused;
    announce(paused ? 'Paused.' : 'Resumed.');
  } else if (mode === 'flying' && k === 'f') {
    flapMode = flapMode === null ? 0 : flapMode === 0 ? 10 : flapMode === 10 ? 20 : null;
    announce(flapMode === null ? 'Flaps auto.' : `Flaps ${flapMode} degrees.`);
  } else if (mode === 'flying' && k === 'x') {
    announce('Sack away.');
  } else if (mode === 'settled' && k === 'r') startRun();
  else if (mode === 'settled' && k === 'n') {
    seed = (seed * 31 + 7) % 100000;
    startRun();
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  mouse = {
    x: ((e.clientX - rect.left) / rect.width) * 1280,
    y: ((e.clientY - rect.top) / rect.height) * 800,
    active: true,
  };
});
canvas.addEventListener('pointerdown', () => {
  if (mode === 'menu') startRun();
});
canvas.addEventListener('wheel', (e) => {
  if (mode === 'flying' && run) {
    run.plane.throttle = Math.max(0, Math.min(1, run.plane.throttle - Math.sign(e.deltaY) * 0.06));
  }
}, { passive: true });

// Test hooks: the playtest drives the real engine through these, never a mock.
window.__gale = {
  start: () => startRun(),
  setAutopilot: (v) => { autopilot = !!v; },
  toggleCockpit: () => { view = view === 'cockpit' ? 'chase' : 'cockpit'; },
  setFlaps: (v) => { flapMode = v; },
  dropSack: () => {
    if (mode === 'menu') startRun();
    stepRun(run, { pitch: 0, roll: 0, throttle: 0, drop: true });
    renderPlay(ctx, run, view);
    return window.__gale.state();
  },
  fastForward: (seconds) => {
    if (mode === 'menu') startRun();
    const steps = Math.round(seconds / STEP);
    for (let i = 0; i < steps && run.phase === 'flying'; i++) {
      stepRun(run, autopilot ? autopilotInput(run) : currentInput());
    }
    if (run.phase !== 'flying') mode = 'settled';
    if (mode === 'settled') renderDebrief(ctx, run);
    else renderPlay(ctx, run, view);
    return window.__gale.state();
  },
  state: () => {
    const p = run.plane;
    const ring = run.world.rings[run.nextRing];
    const gaps = {};
    for (const c of run.couriers) {
      const g = rivalGap(run, c);
      if (g !== null) gaps[c.name] = +g.toFixed(2);
    }
    return {
      mode,
      view,
      seed,
      chain: chainLine(run),
      plane: { x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch, roll: p.roll, speed: p.speed },
      nextRing: ring ? { x: ring.x, y: ring.y, z: ring.z, index: ring.index } : null,
      ringsPassed: run.ringsPassed,
      score: run.ringScore + (run.dropScore || 0),
      ringScore: run.ringScore,
      dropScore: run.dropScore || 0,
      drops: run.drops,
      sacksLeft: run.sacksLeft,
      sacksAirborne: run.sacks.length,
      inThermal: run.inThermal,
      thermalLift: run.thermalLift,
      inSquall: run.inSquall,
      slipstream: run.slipstream,
      ccip: run.ccip,
      approach: approachState(run),
      fuel: run.fuel,
      mailLb: Math.round(run.mailKg * 2.2046),
      flapsDeg: Math.round(run.flapsDeg),
      xwindKt: run.xwindKt,
      awardsSum: run.awards.reduce((s, a) => s + a.award, 0),
      scoreAtRing: run.scoreAtRing,
      pos: livePos(run),
      gaps,
      phase: run.phase,
      settle: mode === 'settled' ? settleRun(run) : null,
    };
  },
};

if (shot) {
  const hint = document.getElementById('hint');
  if (hint) hint.style.display = 'none'; // dossier frames stay pure canvas
  run = runToBeat(seed, shot);
  renderBeat(ctx, run, shot);
  window.__galeReady = true;
  announce(`Shot state ${shot}.`);
} else {
  run = runToBeat(seed, 'cover');
  requestAnimationFrame(frame);
}
