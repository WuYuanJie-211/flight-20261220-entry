// GALE COAST — scene composition: the four beats, live play view, debrief panel, menu.

import { makeCamera, chaseCamera, cockpitCamera, projectPoint, VIEW_W, VIEW_H } from './project.js';
import { drawSky, PALETTES } from './sky.js';
import { drawTerrain, drawRunways, drawLandmarks } from './terrain.js';
import { drawPlane, drawGroundShadow, drawContrails, LIVERIES, liveryFor } from './plane.js';
import { drawRings } from './rings.js';
import { drawHud, drawTitleBlock, panel, PAPER, AMBER, fmtInt, fmtTime } from './hud.js';
import { drawCockpit } from './cockpit.js';
import { settleRun } from './engine.js';
import { COURSE } from './data.js';

function ringScreenPos(cam, run) {
  const ring = run.world.rings[run.nextRing];
  if (!ring) return null;
  const p = projectPoint(cam, ring.x, ring.y, ring.z);
  return p ? { x: p.x, y: p.y } : null;
}

function courierByName(run, name) {
  return run.couriers.find((c) => c.name === name);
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
    for (const c of opts.rivals) {
      drawPlane(ctx, cam, pal,
        { x: c.x, y: c.y, z: c.z, yaw: c.yaw, pitch: 0, roll: c.bank, propAngle: run.t * 40 },
        liveryFor(c.name), { scale: 1.0 });
    }
  }
}

export function renderCover(ctx, run) {
  const cam = chaseCamera(makeCamera(), run.plane, 14.3, 3.0, 0.3);
  const pal = PALETTES.dusk;
  const rivals = [courierByName(run, 'JUN PARK'), courierByName(run, 'PETRA LIND')].filter(Boolean);
  drawWorld(ctx, cam, run, pal, { rivals });
  drawPlane(ctx, cam, pal, run.plane, LIVERIES.player);
  drawHud(ctx, run, { cam, chart: true, hideBanner: true, rivals, ringScreen: ringScreenPos(cam, run) });
  drawTitleBlock(ctx, run);
}

export function renderStorm(ctx, run) {
  const cam = cockpitCamera(makeCamera(), run.plane);
  const pal = PALETTES.storm;
  drawWorld(ctx, cam, run, pal, { storm: true });
  drawCockpit(ctx, run, run.t);
}

function drawSkirmishGuides(ctx, cam, run) {
  const p = run.plane;
  const ring29 = run.world.rings[28];
  const from = projectPoint(cam, p.x, p.y, p.z);
  const to = ring29 ? projectPoint(cam, ring29.x, ring29.y, ring29.z) : null;
  if (from && to) {
    ctx.save();
    ctx.strokeStyle = 'rgba(244,228,193,0.85)';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(to.x, to.y); ctx.stroke();
    ctx.restore();
  }
  // Gold chevrons over the harbour-gate rings still in view.
  ctx.strokeStyle = '#ffc83d';
  ctx.lineWidth = 4;
  for (const idx of [27, 28, 29]) {
    const ring = run.world.rings[idx];
    if (!ring) continue;
    const c = projectPoint(cam, ring.x, ring.y, ring.z);
    if (!c) continue;
    const rPx = ring.r * c.scale;
    const cy = c.y - rPx - 16;
    ctx.beginPath();
    ctx.moveTo(c.x - 13, cy + 9); ctx.lineTo(c.x, cy - 6); ctx.lineTo(c.x + 13, cy + 9);
    ctx.stroke();
  }
}

export function renderSkirmish(ctx, run) {
  const cam = chaseCamera(makeCamera(), run.plane, 19, 5.5);
  const pal = PALETTES.day;
  const rivals = [courierByName(run, 'MIRA SOL')].filter(Boolean);
  drawWorld(ctx, cam, run, pal, { rivals });
  drawSkirmishGuides(ctx, cam, run);
  drawPlane(ctx, cam, pal, run.plane, LIVERIES.player);
  drawHud(ctx, run, { cam, chart: false, rivals, ringScreen: ringScreenPos(cam, run) });
}

export function drawDebriefPanel(ctx, run) {
  const s = settleRun(run);
  const x = 768, y = 24, w = 512, h = 752;
  ctx.fillStyle = 'rgba(11,26,46,0.92)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.fillStyle = '#ff7a1a';
  ctx.fillRect(x, y, w, 6);
  const ix = x + 28;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f7e9c8';
  ctx.font = '800 32px "Arial Narrow", Arial, sans-serif';
  ctx.fillText(run.phase === 'landed' ? 'SHIFT COMPLETE — LANDED' : run.phase === 'crashed' ? 'SHIFT LOST — CRASHED' : 'SHIFT OVER — TIME', ix, y + 52);

  ctx.fillStyle = PAPER;
  ctx.font = '900 96px "Arial Narrow", Arial, sans-serif';
  ctx.fillText(fmtInt(s.total), ix, y + 156);
  ctx.font = '700 22px Arial, sans-serif';
  ctx.fillStyle = 'rgba(190,215,240,0.95)';
  ctx.fillText('TOTAL SCORE', ix + 2, y + 186);

  // Grade badge.
  const bx = x + w - 148, by = y + 72;
  ctx.fillStyle = '#ffc83d';
  ctx.beginPath(); ctx.roundRect(bx, by, 120, 120, 14); ctx.fill();
  ctx.fillStyle = '#0b1a2e';
  ctx.font = '900 84px "Arial Narrow", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(s.grade, bx + 60, by + 88);
  ctx.font = '700 20px Arial, sans-serif';
  ctx.fillText('GRADE', bx + 60, by + 112);
  ctx.textAlign = 'left';

  const td = s.touchdown;
  const rows = [
    ['RINGS', `${s.ringsPassed}/${s.ringsTotal}`, `+${fmtInt(s.awardsSum)}`],
    ['PACE', `${fmtTime(s.timeSec)} (PAR ${fmtTime(COURSE.parTime)})`, ''],
    ['LANDING PRECISION', td ? `${td.offset.toFixed(1)} m` : '—', `+${s.landingAward}`],
    ['FUEL LEFT', `${Math.round(s.fuelLeft)}%`, ''],
    ['STORM SECTOR', '×1.25', `(${fmtInt(s.stormSector)})`],
  ];
  let ry = y + 232;
  for (const [label, val, pts] of rows) {
    ctx.fillStyle = 'rgba(210,226,244,0.95)';
    ctx.font = '700 23px Arial, sans-serif';
    ctx.fillText(label, ix, ry);
    ctx.fillStyle = PAPER;
    ctx.font = '800 28px "Arial Narrow", Arial, sans-serif';
    ctx.fillText(val, ix + 264, ry);
    ctx.textAlign = 'right';
    ctx.fillText(pts, x + w - 28, ry);
    ctx.textAlign = 'left';
    ry += 36;
  }

  ry += 20;
  ctx.fillStyle = 'rgba(255,240,200,0.97)';
  ctx.font = '800 26px "Arial Narrow", Arial, sans-serif';
  ctx.fillText(`${fmtInt(s.preStorm)} + ${fmtInt(s.stormSector)} + ${s.landingAward} = ${fmtInt(s.total)}`, ix, ry);
  ry += 30;

  ctx.fillStyle = AMBER;
  ctx.font = '800 26px "Arial Narrow", Arial, sans-serif';
  ctx.fillText('COAST COURIER LADDER', ix, ry);
  ry += 25;
  const top = s.ladder.slice(0, 8);
  top.forEach((r, i) => {
    const yy = ry + i * 33;
    if (r.player) {
      ctx.fillStyle = 'rgba(255,176,64,0.28)';
      ctx.fillRect(x + 16, yy - 24, w - 32, 32);
    }
    ctx.fillStyle = r.player ? '#ffe1a8' : 'rgba(220,232,246,0.92)';
    ctx.font = '600 24px Arial, sans-serif';
    ctx.fillText(`${i + 1}.`, ix, yy);
    ctx.fillText(r.name, ix + 44, yy);
    ctx.textAlign = 'right';
    ctx.font = '800 26px "Arial Narrow", Arial, sans-serif';
    ctx.fillText(fmtInt(r.score), x + w - 28, yy);
    ctx.textAlign = 'left';
  });

  ctx.fillStyle = 'rgba(190,215,240,0.9)';
  ctx.font = '700 22px Arial, sans-serif';
  ctx.fillText('R — FLY AGAIN · N — NEW COAST', ix, y + h - 10);
  return s;
}

export function renderDebrief(ctx, run) {
  const pal = PALETTES.night;
  const cam = makeCamera();
  const p = run.plane;
  cam.x = p.x + 18; cam.y = 12.5; cam.z = p.z - 34;
  cam.yaw = -0.12; cam.pitch = -0.05; cam.roll = 0;
  drawWorld(ctx, cam, run, pal, {});
  // Runway floodlight so the landed plane reads bright against the night field.
  const parked = { ...p, y: 11 };
  const pp = projectPoint(cam, parked.x, parked.y, parked.z);
  if (pp) {
    const glow = ctx.createRadialGradient(pp.x, pp.y, 10, pp.x, pp.y, 280);
    glow.addColorStop(0, 'rgba(255,214,120,0.34)');
    glow.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(pp.x - 290, pp.y - 290, 580, 580);
  }
  drawPlane(ctx, cam, pal, parked, LIVERIES.player, { lightBoost: 1.7 });
  drawDebriefPanel(ctx, run);
}

export function renderPlay(ctx, run, view) {
  const pal = run.weather.storm ? PALETTES.storm : run.t > 150 ? PALETTES.dusk : PALETTES.day;
  if (view === 'cockpit') {
    const cam = cockpitCamera(makeCamera(), run.plane);
    drawWorld(ctx, cam, run, pal, { storm: run.weather.storm });
    drawCockpit(ctx, run, run.t);
  } else {
    const cam = chaseCamera(makeCamera(), run.plane, 17.5, 5);
    const p = run.plane;
    const rivals = run.couriers
      .map((c) => ({ c, d: Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z) }))
      .filter((e) => e.d < 500)
      .sort((a, b) => a.d - b.d)
      .slice(0, 3)
      .map((e) => e.c);
    drawWorld(ctx, cam, run, pal, { rivals });
    drawPlane(ctx, cam, pal, run.plane, LIVERIES.player);
    drawHud(ctx, run, { cam, chart: true, rivals, ringScreen: ringScreenPos(cam, run) });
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
  ctx.font = '600 22px Arial, sans-serif';
  ctx.fillStyle = 'rgba(210,226,244,0.95)';
  ctx.fillText('Arrows / WASD pitch & roll · Mouse steers · Shift/Ctrl throttle', VIEW_W / 2, y + 88);
  ctx.fillText('C cockpit · P pause · Thread rings · Land before fuel or time runs out', VIEW_W / 2, y + 120);
  ctx.fillStyle = AMBER;
  ctx.font = '700 24px Arial, sans-serif';
  ctx.fillText('48 rings up the coast — the gale wall waits mid-route', VIEW_W / 2, y + 160);
}

export function renderBeat(ctx, run, beat) {
  if (beat === 'storm') renderStorm(ctx, run);
  else if (beat === 'skirmish') renderSkirmish(ctx, run);
  else if (beat === 'debrief') renderDebrief(ctx, run);
  else renderCover(ctx, run);
}
