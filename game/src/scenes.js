// GALE COAST: CROSSWIND COURIER — scene composition in the field's visual
// language: huge centred rear-chase plane, full-bleed perspective terrain to
// a bright horizon, hero ring on the nose line, edge-only HUD, and every
// named system drawn on screen. Four beats of one continuous run: golden
// cover at ring 6, gale-wall cockpit at ring 24, harbour bullseye drop at
// ring 46, golden-hour PAPI touchdown debrief.

import { makeCamera, chaseCamera, chaseCameraTrack, cockpitCamera, projectPoint, VIEW_W, VIEW_H } from './project.js';
import { drawSky, PALETTES } from './sky.js';
import { drawTerrain, drawRunways, drawLandmarks } from './terrain.js';
import { drawPlane, drawGroundShadow, drawContrails, LIVERIES, liveryFor } from './plane.js';
import { drawRings } from './rings.js';
import { drawThermals, drawSqualls, drawDropSystem, drawSacks, drawVortex, drawPapi, drawIls } from './systems.js';
import { drawHud, drawSplitChip, panel, textShadow, fmtInt, fmtTime, FONT } from './hud.js';
import { drawCockpit } from './cockpit.js';
import { settleRun, approachState, KG_TO_LB } from './engine.js';
import { COURSE, courseCenterX } from './data.js';

function courierByName(run, name) {
  return run.couriers.find((c) => c.name === name);
}

function drawWorld(ctx, cam, run, pal, opts = {}) {
  drawSky(ctx, cam, pal, run.t, { storm: opts.storm });
  drawTerrain(ctx, cam, run.world, pal, run.t);
  drawRunways(ctx, cam, pal, run.t);
  drawLandmarks(ctx, cam, run.world, pal, run.t);
  drawThermals(ctx, cam, run, pal, run.t);
  drawSqualls(ctx, cam, run, pal, run.t);
  drawDropSystem(ctx, cam, run, pal, run.t);
  drawRings(ctx, cam, run, pal, run.t);
  if (!opts.noShadow) drawGroundShadow(ctx, cam, run.world, run.plane);
  if (!opts.noTrail) drawContrails(ctx, cam, run);
  if (opts.rivals) {
    for (const c of opts.rivals) {
      drawVortex(ctx, cam, run, c, run.t);
      drawPlane(ctx, cam, pal,
        { x: c.x, y: c.y, z: c.z, yaw: c.yaw, pitch: 0, roll: c.bank, propAngle: run.t * 40 },
        liveryFor(c.name), { scale: 1.0, t: run.t, flapsDeg: opts.rivalFlaps || 0, lightBoost: 1.15 });
    }
  }
}

export function renderCover(ctx, run) {
  // Low rear-chase hero: plane centred filling ~70% width, hero ring 6 on
  // the nose line, rings 7–8 receding, JUN ahead-left with vortex ribbons,
  // lighthouse coast, bridge, freighter, bullseye barge and the first sack
  // falling below — thermal column and squall cell both in frame.
  const cam = chaseCamera(makeCamera(), run.plane);
  const pal = PALETTES.cover;
  const rivals = [courierByName(run, 'JUN PARK')].filter(Boolean);
  drawWorld(ctx, cam, run, pal, { rivals });
  drawPlane(ctx, cam, pal, run.plane, LIVERIES.player, { t: run.t, flapsDeg: run.flapsDeg, lightBoost: 1.2 });
  drawSacks(ctx, cam, run);
  drawHud(ctx, run, { cam, rivals, title: true });
}

export function renderStorm(ctx, run) {
  // Cockpit in the gale wall: ring 24 through the glass, VEX ahead-right,
  // squall shaft and lighthouse beam outside, lightning over the swells.
  const cam = cockpitCamera(makeCamera(), run.plane);
  const pal = PALETTES.storm;
  const rivals = [courierByName(run, 'VEX HOLT')].filter(Boolean);
  drawWorld(ctx, cam, run, pal, { storm: true, rivals, noTrail: true });
  drawCockpit(ctx, run, run.t);
  for (const c of rivals) drawSplitChip(ctx, cam, run, c);
}

export function renderHarbour(ctx, run) {
  // Low track chase over the drop-harbour town: plane crabbed with flaps 20,
  // sixth sack falling to its bullseye barge, ring 46 ahead, MIRA and INES
  // large in frame with split chips, cranes and marina below.
  const cam = chaseCameraTrack(makeCamera(), run.plane, run.meanTrackYaw);
  const pal = PALETTES.day;
  const rivals = [courierByName(run, 'MIRA SOL'), courierByName(run, 'INES DUARTE')].filter(Boolean);
  drawWorld(ctx, cam, run, pal, { rivals, rivalFlaps: 20 });
  drawPlane(ctx, cam, pal, run.plane, LIVERIES.player, { t: run.t, flapsDeg: run.flapsDeg, lightBoost: 1.15 });
  drawSacks(ctx, cam, run);
  drawHud(ctx, run, { cam, rivals });
}

// Frosted debrief panel (right 63–96% of frame): S badge, exact score
// reconciliation, touchdown metrics, medal bands and a 12-row ladder with
// the player highlighted. Every number from settleRun.
export function drawGradeCard(ctx, run) {
  const s = settleRun(run);
  const x = 806, w = 424, y = 14, h = 772;
  ctx.fillStyle = 'rgba(246,248,252,0.93)';
  ctx.strokeStyle = 'rgba(120,140,165,0.6)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff7a1a';
  ctx.fillRect(x, y, w, 7);
  const ix = x + 24;
  const dark = '#16233a', mid = '#46607e';

  textShadow(ctx, run.phase === 'landed' ? 'SHIFT COMPLETE — LANDED' : run.phase === 'crashed' ? 'SHIFT LOST — CRASHED' : 'SHIFT OVER — TIME',
    ix, y + 44, `900 27px ${FONT}`, dark);

  // Grade badge + medal.
  const bx = x + w - 112, by = y + 52;
  ctx.fillStyle = '#ffc83d';
  ctx.beginPath(); ctx.arc(bx + 40, by + 40, 40, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(bx + 40, by + 40, 33, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#16233a';
  ctx.font = `900 52px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(s.grade, bx + 40, by + 57);
  ctx.font = `800 14px ${FONT}`;
  ctx.fillText(s.medal, bx + 40, by + 96);

  textShadow(ctx, fmtInt(s.total), ix, y + 118, `900 70px ${FONT}`, dark);
  textShadow(ctx, 'TOTAL SCORE', ix + 2, y + 142, `800 18px ${FONT}`, mid);

  const td = s.touchdown;
  const rows = [
    ['TOUCHDOWN', td ? `${td.fpm} FPM` : '—', 52],
    ['CENTRELINE', td ? `${td.offset.toFixed(1)} M` : '—', 38],
    ['RINGS', `${s.ringsPassed}/${s.ringsTotal}`, 52],
    ['DROPS', `${s.drops.filter((d) => d.award > 0).length}/${run.world.dropZones.length} · ${fmtInt(s.dropScore)}`, 32],
    ['FUEL LEFT', `${Math.round(s.fuelLeft)}%`, 38],
    ['MAIL DELIVERED', `${Math.round(s.mailDeliveredKg * KG_TO_LB)} LB`, 38],
    ['TIME', `${fmtTime(s.timeSec)} · PAR ${fmtTime(COURSE.parTime)}`, 32],
  ];
  let ry = y + 178;
  for (const [label, val, vf] of rows) {
    textShadow(ctx, label, ix, ry, `800 18px ${FONT}`, mid);
    textShadow(ctx, val, x + w - 24, ry + (vf > 44 ? 7 : 2), `900 ${vf}px ${FONT}`, dark, 'right');
    ry += 37;
  }

  ry += 2;
  ctx.strokeStyle = 'rgba(120,140,165,0.45)';
  ctx.beginPath(); ctx.moveTo(ix, ry); ctx.lineTo(x + w - 24, ry); ctx.stroke();
  ry += 27;
  textShadow(ctx, `${fmtInt(s.awardsSum)} + ${fmtInt(s.dropScore)} + ${s.landingAward} = ${fmtInt(s.total)}`, ix, ry, `900 24px ${FONT}`, '#b85a00');
  textShadow(ctx, 'RINGS + DROPS + LANDING', ix, ry + 21, `700 14px ${FONT}`, mid);
  ry += 40;

  // Medal bands as one row of three chips.
  const chipW = (w - 48 - 16) / 3;
  s.medals.forEach((m, i) => {
    const hit = s.medal === m.name;
    const cx0 = ix + i * (chipW + 8);
    ctx.fillStyle = hit ? '#ffc83d' : 'rgba(160,175,195,0.3)';
    ctx.beginPath(); ctx.roundRect(cx0, ry - 18, chipW, 26, 6); ctx.fill();
    textShadow(ctx, `${m.name} ≥${fmtInt(m.min)}`, cx0 + chipW / 2, ry, `900 15px ${FONT}`, hit ? '#16233a' : mid, 'center');
  });
  ry += 22;

  // Ladder: top 12 rows, player highlighted.
  textShadow(ctx, `COAST LADDER #${s.playerRank} OF ${s.ladderSize}`, ix, ry, `900 22px ${FONT}`, dark);
  ry += 6;
  const top = s.ladder.slice(0, 12);
  for (let i = 0; i < top.length; i++) {
    const row = top[i];
    ry += 16.5;
    if (row.player) {
      ctx.fillStyle = 'rgba(255,200,61,0.55)';
      ctx.beginPath(); ctx.roundRect(ix - 6, ry - 14, w - 36, 19, 5); ctx.fill();
    }
    textShadow(ctx, `${i + 1}. ${row.name}`, ix, ry, `800 16px ${FONT}`, row.player ? '#16233a' : mid);
    textShadow(ctx, fmtInt(row.score), x + w - 24, ry, `800 16px ${FONT}`, row.player ? '#16233a' : mid, 'right');
  }
  textShadow(ctx, 'R — FLY AGAIN · N — NEW COAST', ix, y + h - 18, `800 17px ${FONT}`, mid);
  return s;
}

function drawTireSmoke(ctx, cam, x, z, t) {
  for (let k = 0; k < 5; k++) {
    const p = projectPoint(cam, x + (k - 2) * 2.2, 8.2, z - k * 3.4);
    if (!p) continue;
    const r = Math.max(4, (2.2 + k * 0.9) * p.scale);
    ctx.fillStyle = `rgba(240,242,245,${0.5 - k * 0.08})`;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
  }
}

export function renderDebrief(ctx, run) {
  // Golden-hour touchdown: low trailing chase down the lit strip, plane
  // flaring on the centreline with tire smoke, PAPI 2W/2R, tower, hangars,
  // a parked courier and the mail van — bay glittering beyond the runway.
  const pal = PALETTES.touchdown;
  const cam = makeCamera();
  const endCx = courseCenterX(13880);
  const z0 = COURSE.endRunway.z0;
  cam.x = endCx + 7; cam.y = 16.5; cam.z = z0 - 47;
  cam.yaw = 0.045; cam.pitch = -0.09; cam.roll = 0;
  drawWorld(ctx, cam, run, pal, { noShadow: true, noTrail: true });
  drawPapi(ctx, cam, run, run.t, { x: endCx, y: 11.5, z: z0 - 30 });
  // Parked courier on the apron.
  drawPlane(ctx, cam, pal,
    { x: endCx - 44, y: 9.4, z: z0 + 150, yaw: 0.5, pitch: 0, roll: 0, propAngle: 0 },
    LIVERIES.rivalA, { t: run.t, flapsDeg: 0, lightBoost: 1.1 });
  const flared = {
    x: endCx, y: 11.5, z: z0 - 30,
    yaw: 0.015, pitch: 0.13, roll: 0.01,
    propAngle: run.plane.propAngle,
  };
  drawGroundShadow(ctx, cam, run.world, flared);
  drawPlane(ctx, cam, pal, flared, LIVERIES.player, { t: run.t, flapsDeg: 20, landingLight: true, lightBoost: 1.2 });
  drawTireSmoke(ctx, cam, endCx, z0 + 34, run.t);
  // ILS needles + approach readout for the flared body in frame.
  const st = drawIls(ctx, { ...run, plane: flared }, 24, 560, 150);
  panel(ctx, 24, 724, 300, 52, 0.66);
  const tdOff = run.touchdown ? run.touchdown.offset : st.centrelineM;
  textShadow(ctx, `PAPI ${st.papi} · ${st.fpm} FPM · ${tdOff.toFixed(1)}M`, 38, 758, `900 24px ${FONT}`, '#ffffff');
  drawGradeCard(ctx, run);
}

export function renderPlay(ctx, run, view) {
  const pal = run.weather.storm ? PALETTES.storm : run.t > 150 ? PALETTES.cover : PALETTES.day;
  if (view === 'cockpit') {
    const cam = cockpitCamera(makeCamera(), run.plane);
    const rivals = run.couriers
      .map((c) => ({ c, d: Math.hypot(c.x - run.plane.x, c.z - run.plane.z) }))
      .filter((e) => e.d < 500 && e.c.z > run.plane.z)
      .sort((a, b) => a.d - b.d).slice(0, 2).map((e) => e.c);
    drawWorld(ctx, cam, run, pal, { storm: run.weather.storm, rivals, noTrail: true });
    drawCockpit(ctx, run, run.t);
    for (const c of rivals) drawSplitChip(ctx, cam, run, c);
  } else {
    const cam = chaseCamera(makeCamera(), run.plane);
    const p = run.plane;
    const rivals = run.couriers
      .map((c) => ({ c, d: Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z) }))
      .filter((e) => e.d < 520)
      .sort((a, b) => a.d - b.d)
      .slice(0, 3)
      .map((e) => e.c);
    drawWorld(ctx, cam, run, pal, { rivals });
    drawPlane(ctx, cam, pal, run.plane, LIVERIES.player, { t: run.t, flapsDeg: run.flapsDeg, lightBoost: 1.15 });
    drawHud(ctx, run, { cam, rivals });
  }
}

export function renderMenu(ctx, run) {
  renderCover(ctx, run);
  const w = 720, x = (VIEW_W - w) / 2, y = 600;
  panel(ctx, x, y, w, 150, 0.85);
  ctx.textAlign = 'center';
  textShadow(ctx, 'ENTER OR CLICK TO FLY THE MAIL SHIFT', VIEW_W / 2, y + 44, `900 32px ${FONT}`, '#ffffff', 'center');
  textShadow(ctx, 'Arrows / WASD pitch & roll · Mouse steers · Shift/Ctrl throttle', VIEW_W / 2, y + 82, `700 21px ${FONT}`, '#dfeaf6', 'center');
  textShadow(ctx, 'X drop sack · C cockpit · F flaps · P pause · Ride thermals, crab the squalls', VIEW_W / 2, y + 112, `700 21px ${FONT}`, '#dfeaf6', 'center');
  textShadow(ctx, '64 rings · 8 bullseye drops · PAPI-graded landing', VIEW_W / 2, y + 140, `800 22px ${FONT}`, '#ffd76a', 'center');
}

export function renderBeat(ctx, run, beat) {
  if (beat === 'storm') renderStorm(ctx, run);
  else if (beat === 'harbour' || beat === 'skirmish') renderHarbour(ctx, run);
  else if (beat === 'debrief') renderDebrief(ctx, run);
  else renderCover(ctx, run);
}

export { approachState };
