// GALE COAST — scene composition: the four beats, live play view, debrief panel, menu.

import { makeCamera, chaseCamera, cockpitCamera, projectPoint, VIEW_W, VIEW_H } from './project.js';
import { drawSky, PALETTES } from './sky.js';
import { drawTerrain, drawRunways, drawLandmarks } from './terrain.js';
import { drawPlane, drawGroundShadow, drawContrails, LIVERIES } from './plane.js';
import { drawRings } from './rings.js';
import { drawHud, drawTitleBlock, drawMissionBanner, panel, PAPER, AMBER } from './hud.js';
import { drawCockpit } from './cockpit.js';
import { settleRun } from './engine.js';

function ringScreenPos(cam, run) {
  const ring = run.world.rings[run.nextRing];
  if (!ring) return null;
  const p = projectPoint(cam, ring.x, ring.y, ring.z);
  return p ? { x: p.x, y: p.y } : null;
}

function drawWorld(ctx, cam, run, pal, opts = {}) {
  drawSky(ctx, cam, pal, run.t, { storm: opts.storm });
  drawTerrain(ctx, cam, run.world, pal, run.t);
  drawRunways(ctx, cam, pal);
  drawLandmarks(ctx, cam, run.world, pal, run.t);
  drawRings(ctx, cam, run, pal, run.t);
  drawGroundShadow(ctx, cam, run.world, run.plane);
  drawContrails(ctx, cam, run);
  if (opts.rivals) {
    const liveries = [LIVERIES.rivalA, LIVERIES.rivalB];
    run.rivals.forEach((r, i) => {
      drawPlane(ctx, cam, pal, { x: r.x, y: r.y, z: r.z, yaw: r.yaw || 0, pitch: 0, roll: r.bank, propAngle: run.t * 40 }, liveries[i], { scale: 1.35 });
    });
  }
}

export function renderCover(ctx, run) {
  const cam = chaseCamera(makeCamera(), run.plane, 10.9, 4.6, 0.3);
  const pal = PALETTES.dusk;
  drawWorld(ctx, cam, run, pal, { rivals: true });
  drawPlane(ctx, cam, pal, run.plane, LIVERIES.player);
  drawHud(ctx, run, { ringScreen: ringScreenPos(cam, run), hideEvent: true });
  drawTitleBlock(ctx, run);
}

export function renderStorm(ctx, run) {
  const cam = cockpitCamera(makeCamera(), run.plane);
  const pal = PALETTES.storm;
  drawWorld(ctx, cam, run, pal, { storm: true });
  drawHud(ctx, run, { cockpit: true, ringScreen: ringScreenPos(cam, run) });
  drawCockpit(ctx, run, run.t);
}

export function renderSkirmish(ctx, run) {
  const cam = chaseCamera(makeCamera(), run.plane, 19, 5.5);
  const pal = PALETTES.day;
  drawWorld(ctx, cam, run, pal, { rivals: true });
  drawPlane(ctx, cam, pal, run.plane, LIVERIES.player);
  drawHud(ctx, run, { ringScreen: ringScreenPos(cam, run), showWind: true });
  drawMissionBanner(ctx, run);
}

function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function drawDebriefPanel(ctx, run) {
  const s = settleRun(run);
  const w = 470, x = VIEW_W - w - 22, y = 40, h = VIEW_H - 80;
  panel(ctx, x, y, w, h, 0.88);
  ctx.textAlign = 'left';
  ctx.fillStyle = AMBER;
  ctx.font = '800 30px "Arial Narrow", Arial, sans-serif';
  ctx.fillText(run.phase === 'landed' ? 'SHIFT COMPLETE — LANDED' : run.phase === 'crashed' ? 'SHIFT LOST — CRASHED' : 'SHIFT OVER — TIME', x + 24, y + 42);
  ctx.fillStyle = PAPER;
  ctx.font = '900 84px "Arial Narrow", Arial, sans-serif';
  ctx.fillText(String(s.total), x + 22, y + 128);
  ctx.font = '700 18px Arial, sans-serif';
  ctx.fillStyle = 'rgba(190,215,240,0.95)';
  ctx.fillText('TOTAL SCORE', x + 26, y + 154);
  ctx.fillStyle = AMBER;
  ctx.font = '900 72px "Arial Narrow", Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(s.grade, x + w - 26, y + 128);
  ctx.font = '700 16px Arial, sans-serif';
  ctx.fillText('GRADE', x + w - 26, y + 154);
  ctx.textAlign = 'left';

  const rows = [
    ['RINGS', `${s.ringsPassed} / ${s.ringsTotal}`, s.ringScore],
    ['GRAZES', `${run.ringsGrazed}`, s.grazeScore],
    ['TIME', fmtTime(s.timeSec), s.timeBonus],
    ['FUEL LEFT', `${Math.round(s.fuelLeft)}%`, s.fuelBonus],
    ['LANDING', run.landedClean ? 'CLEAN' : '—', s.landingBonus],
  ];
  let ry = y + 190;
  ctx.font = '600 19px Arial, sans-serif';
  for (const [label, val, pts] of rows) {
    ctx.fillStyle = 'rgba(210,226,244,0.95)';
    ctx.fillText(label, x + 26, ry);
    ctx.fillStyle = PAPER;
    ctx.font = '800 23px "Arial Narrow", Arial, sans-serif';
    ctx.fillText(val, x + 190, ry);
    ctx.textAlign = 'right';
    ctx.fillText(`+${pts}`, x + w - 26, ry);
    ctx.textAlign = 'left';
    ctx.font = '600 19px Arial, sans-serif';
    ry += 30;
  }

  ry += 6;
  ctx.fillStyle = AMBER;
  ctx.font = '800 22px "Arial Narrow", Arial, sans-serif';
  ctx.fillText('COAST COURIER LADDER', x + 26, ry);
  ry += 8;
  const top = s.ladder.slice(0, 12);
  const showPlayer = top.some((r) => r.player);
  const rowsLadder = showPlayer ? top : [...top.slice(0, 11), s.ladder[s.playerRank - 1]];
  ctx.font = '600 18px Arial, sans-serif';
  rowsLadder.forEach((r, i) => {
    const rank = s.ladder.indexOf(r) + 1;
    const yy = ry + 24 + i * 24;
    if (r.player) {
      ctx.fillStyle = 'rgba(255,176,64,0.28)';
      ctx.fillRect(x + 14, yy - 20, w - 28, 26);
    }
    ctx.fillStyle = r.player ? '#ffe1a8' : 'rgba(220,232,246,0.92)';
    ctx.fillText(`${rank}.`, x + 26, yy);
    ctx.fillText(r.name, x + 66, yy);
    ctx.textAlign = 'right';
    ctx.fillText(String(r.score), x + w - 26, yy);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = 'rgba(190,215,240,0.85)';
  ctx.font = '600 17px Arial, sans-serif';
  ctx.fillText('R — FLY AGAIN · N — NEW COAST', x + 26, y + h - 20);
  return s;
}

export function renderDebrief(ctx, run) {
  const pal = PALETTES.night;
  const cam = makeCamera();
  const p = run.plane;
  cam.x = p.x + 26; cam.y = 15; cam.z = p.z - 47;
  cam.yaw = -0.12; cam.pitch = -0.07; cam.roll = 0;
  drawWorld(ctx, cam, run, pal, {});
  drawPlane(ctx, cam, pal, p, LIVERIES.player);
  drawDebriefPanel(ctx, run);
  // Big settled numerals on the open side of the frame.
  const s = settleRun(run);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,244,220,0.95)';
  ctx.font = '900 84px "Arial Narrow", Arial, sans-serif';
  ctx.fillText(String(s.total), 44, 120);
  ctx.font = '700 20px Arial, sans-serif';
  ctx.fillStyle = 'rgba(190,215,240,0.95)';
  ctx.fillText('FINAL SCORE', 48, 150);
  ctx.font = '800 64px "Arial Narrow", Arial, sans-serif';
  ctx.fillStyle = PAPER;
  ctx.fillText(`${s.ringsPassed}/${s.ringsTotal}`, 44, 228);
  ctx.font = '700 20px Arial, sans-serif';
  ctx.fillStyle = 'rgba(190,215,240,0.95)';
  ctx.fillText('RINGS', 48, 256);
  ctx.font = '800 64px "Arial Narrow", Arial, sans-serif';
  ctx.fillStyle = PAPER;
  ctx.fillText(fmtTime(s.timeSec), 44, 334);
  ctx.font = '700 20px Arial, sans-serif';
  ctx.fillStyle = 'rgba(190,215,240,0.95)';
  ctx.fillText('SHIFT TIME', 48, 362);
  ctx.font = '800 64px "Arial Narrow", Arial, sans-serif';
  ctx.fillStyle = PAPER;
  ctx.fillText(`${Math.round(s.fuelLeft)}%`, 44, 440);
  ctx.font = '700 20px Arial, sans-serif';
  ctx.fillStyle = 'rgba(190,215,240,0.95)';
  ctx.fillText('FUEL LEFT', 48, 468);
}

export function renderPlay(ctx, run, view) {
  const pal = run.weather.storm ? PALETTES.storm : run.t > 150 ? PALETTES.dusk : PALETTES.day;
  if (view === 'cockpit') {
    const cam = cockpitCamera(makeCamera(), run.plane);
    drawWorld(ctx, cam, run, pal, { storm: run.weather.storm });
    drawHud(ctx, run, { cockpit: true, ringScreen: ringScreenPos(cam, run) });
    drawCockpit(ctx, run, run.t);
  } else {
    const cam = chaseCamera(makeCamera(), run.plane, 17.5, 5);
    drawWorld(ctx, cam, run, pal, { rivals: true });
    drawPlane(ctx, cam, pal, run.plane, LIVERIES.player);
    drawHud(ctx, run, { ringScreen: ringScreenPos(cam, run), showWind: true });
  }
}

export function renderMenu(ctx, run) {
  renderCover(ctx, run);
  const w = 640, x = (VIEW_W - w) / 2, y = 470;
  panel(ctx, x, y, w, 196, 0.85);
  ctx.textAlign = 'center';
  ctx.fillStyle = PAPER;
  ctx.font = '800 34px "Arial Narrow", Arial, sans-serif';
  ctx.fillText('ENTER OR CLICK TO FLY THE SHIFT', VIEW_W / 2, y + 48);
  ctx.font = '600 19px Arial, sans-serif';
  ctx.fillStyle = 'rgba(210,226,244,0.95)';
  ctx.fillText('Arrows / WASD pitch & roll · Mouse steers · Shift/Ctrl throttle', VIEW_W / 2, y + 86);
  ctx.fillText('C cockpit · P pause · Thread rings · Land before fuel or time runs out', VIEW_W / 2, y + 116);
  ctx.fillStyle = AMBER;
  ctx.font = '700 20px Arial, sans-serif';
  ctx.fillText('48 rings up the coast — the gale wall waits mid-route', VIEW_W / 2, y + 156);
}

export function renderBeat(ctx, run, beat) {
  if (beat === 'storm') renderStorm(ctx, run);
  else if (beat === 'skirmish') renderSkirmish(ctx, run);
  else if (beat === 'debrief') renderDebrief(ctx, run);
  else renderCover(ctx, run);
}
