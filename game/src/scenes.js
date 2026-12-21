// GALE COAST: CROSSWIND MAIL — scene composition: the four beats (dusk cover,
// gale-wall cockpit, harbour crab pass, dusk touchdown debrief), live play
// view and menu. The debrief grade card replaces the old black leaderboard.

import { makeCamera, chaseCamera, chaseCameraTrack, cockpitCamera, projectPoint, VIEW_W, VIEW_H } from './project.js';
import { drawSky, PALETTES } from './sky.js';
import { drawTerrain, drawRunways, drawLandmarks } from './terrain.js';
import { drawPlane, drawGroundShadow, drawContrails, LIVERIES, liveryFor } from './plane.js';
import { drawRings } from './rings.js';
import { drawHud, drawTitleBlock, panel, PAPER, AMBER, fmtInt, fmtTime } from './hud.js';
import { drawCockpit } from './cockpit.js';
import { settleRun, KG_TO_LB } from './engine.js';
import { COURSE, courseCenterX } from './data.js';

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
  drawRunways(ctx, cam, pal, run.t);
  drawLandmarks(ctx, cam, run.world, pal, run.t);
  drawRings(ctx, cam, run, pal, run.t);
  if (!opts.noShadow) drawGroundShadow(ctx, cam, run.world, run.plane);
  if (!opts.noTrail) drawContrails(ctx, cam, run);
  if (opts.rivals) {
    for (const c of opts.rivals) {
      drawPlane(ctx, cam, pal,
        { x: c.x, y: c.y, z: c.z, yaw: c.yaw, pitch: 0, roll: c.bank, propAngle: run.t * 40 },
        liveryFor(c.name), { scale: 1.0, t: run.t, flapsDeg: opts.rivalFlaps || 0 });
    }
  }
}

export function renderCover(ctx, run) {
  // Golden-hour chase: the full bush plane banked across the lower frame,
  // rings ahead on the nose line, lighthouse coast and harbour town below.
  const cam = chaseCamera(makeCamera(), run.plane, 16.8, 5.8, 0.35);
  // Parallax offset: camera stepped left of the plane's axis so the near
  // plane slides right in frame while the far ring barely moves — ring 4
  // ends clear of the plane silhouette as the focal point ahead.
  cam.x -= Math.cos(cam.yaw) * 2.6;
  cam.z += Math.sin(cam.yaw) * 2.6;
  cam.yaw += 0.045; // swing the frame right so ring 4 clears the HDG pill
  cam.pitch -= 0.06;
  const pal = PALETTES.dusk;
  const rivals = [courierByName(run, 'JUN PARK'), courierByName(run, 'PETRA LIND')].filter(Boolean);
  drawWorld(ctx, cam, run, pal, { rivals });
  drawPlane(ctx, cam, pal, run.plane, LIVERIES.player, { t: run.t, flapsDeg: run.flapsDeg, lightBoost: 1.25 });
  drawHud(ctx, run, { cam, hideBanner: true, titleSpace: true, rivals, ringScreen: ringScreenPos(cam, run) });
  drawTitleBlock(ctx, run);
}

export function renderStorm(ctx, run) {
  const cam = cockpitCamera(makeCamera(), run.plane);
  const pal = PALETTES.storm;
  drawWorld(ctx, cam, run, pal, { storm: true });
  drawCockpit(ctx, run, run.t);
}

function drawHarbourGuides(ctx, cam, run) {
  // Gold chevrons over the harbour gate and the slalom entry behind it.
  ctx.strokeStyle = '#ffc83d';
  ctx.lineWidth = 4;
  for (const idx of [27, 28]) {
    const ring = run.world.rings[idx];
    if (!ring) continue;
    const c = projectPoint(cam, ring.x, ring.y, ring.z);
    if (!c) continue;
    const rPx = ring.r * c.scale;
    const cy = c.y - rPx - 18;
    ctx.beginPath();
    ctx.moveTo(c.x - 14, cy + 10); ctx.lineTo(c.x, cy - 7); ctx.lineTo(c.x + 14, cy + 10);
    ctx.stroke();
  }
  // Wind streamlines: short streaks flowing across the frame with the gust.
  ctx.strokeStyle = 'rgba(240,248,255,0.35)';
  ctx.lineWidth = 2;
  const dir = run.crabDeg >= 0 ? 1 : -1;
  for (let i = 0; i < 14; i++) {
    const y = 180 + ((i * 67 + Math.floor(run.t * 90)) % 420);
    const x = ((i * 173 + Math.floor(run.t * 240)) % (VIEW_W + 160)) - 80;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dir * 46, y + 5);
    ctx.stroke();
  }
}

export function renderHarbour(ctx, run) {
  // High-angle chase on the ground track: the plane crabs into the crosswind
  // with flaps down, two rivals large in frame, harbour gate ahead.
  const cam = chaseCameraTrack(makeCamera(), run.plane, run.meanTrackYaw, 17.5, 7.5, 0.4);
  cam.pitch -= 0.04;
  const pal = PALETTES.day;
  const rivals = [courierByName(run, 'MIRA SOL'), courierByName(run, 'INES DUARTE')].filter(Boolean);
  drawWorld(ctx, cam, run, pal, { rivals, rivalFlaps: 20 });
  drawHarbourGuides(ctx, cam, run);
  drawPlane(ctx, cam, pal, run.plane, LIVERIES.player, { t: run.t, flapsDeg: run.flapsDeg });
  drawHud(ctx, run, { cam, rivals, missionLine: true, declutter: true, ringScreen: ringScreenPos(cam, run) });
}

// Debrief grade card (replaces the leaderboard): S badge, big score, the four
// graded metrics, and the ladder context line. All numbers from settleRun.
export function drawGradeCard(ctx, run) {
  const s = settleRun(run);
  const w = 462, h = 584, x = VIEW_W - w - 22, y = 16;
  ctx.fillStyle = 'rgba(11,26,46,0.88)';
  ctx.strokeStyle = 'rgba(180,210,240,0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff7a1a';
  ctx.fillRect(x, y, w, 6);
  const ix = x + 26;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f7e9c8';
  ctx.font = '800 28px "Arial Narrow", Arial, sans-serif';
  ctx.fillText(run.phase === 'landed' ? 'SHIFT COMPLETE — LANDED' : run.phase === 'crashed' ? 'SHIFT LOST — CRASHED' : 'SHIFT OVER — TIME', ix, y + 48);

  // Grade badge.
  const bx = x + w - 132, by = y + 64;
  ctx.fillStyle = '#ffc83d';
  ctx.beginPath(); ctx.arc(bx + 52, by + 52, 52, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(bx + 52, by + 52, 45, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#0b1a2e';
  ctx.font = '900 68px "Arial Narrow", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(s.grade, bx + 52, by + 74);
  ctx.font = '700 15px Arial, sans-serif';
  ctx.fillText('GRADE', bx + 52, by + 94);
  ctx.textAlign = 'left';

  ctx.fillStyle = PAPER;
  ctx.font = '900 84px "Arial Narrow", Arial, sans-serif';
  ctx.fillText(fmtInt(s.total), ix, y + 140);
  ctx.font = '700 21px Arial, sans-serif';
  ctx.fillStyle = 'rgba(190,215,240,0.95)';
  ctx.fillText('TOTAL SCORE', ix + 2, y + 166);

  const td = s.touchdown;
  const rows = [
    ['TOUCHDOWN', td ? `${td.fpm} FPM` : '—', 60],
    ['CENTERLINE', td ? `${td.offset.toFixed(1)} M` : '—', 38],
    ['FUEL LEFT', `${Math.round(s.fuelLeft)}%`, 60],
    // Pounds throughout, matching every HUD readout: 152 kg delivered is
    // 335 LB (419 LB aboard at the cover minus 84 LB left at landing).
    ['MAIL DELIVERED', `${Math.round(s.mailDeliveredKg * KG_TO_LB)} LB`, 38],
    ['RINGS', `${s.ringsPassed}/${s.ringsTotal}`, 60],
    ['TIME', `${fmtTime(s.timeSec)} · PAR ${fmtTime(COURSE.parTime)}`, 32],
  ];
  let ry = y + 202;
  for (const [label, val, vf] of rows) {
    ctx.fillStyle = 'rgba(210,226,244,0.95)';
    ctx.font = '700 21px Arial, sans-serif';
    ctx.fillText(label, ix, ry);
    ctx.fillStyle = PAPER;
    ctx.font = `800 ${vf}px "Arial Narrow", Arial, sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText(val, x + w - 26, ry + (vf > 40 ? 10 : 3));
    ctx.textAlign = 'left';
    ry += 48;
  }

  ry += 6;
  ctx.fillStyle = 'rgba(255,240,200,0.97)';
  ctx.font = '800 25px "Arial Narrow", Arial, sans-serif';
  ctx.fillText(`${fmtInt(s.preStorm)} + ${fmtInt(s.stormSector)} + ${s.landingAward} = ${fmtInt(s.total)}`, ix, ry);
  ry += 38;
  ctx.fillStyle = AMBER;
  ctx.font = '800 27px "Arial Narrow", Arial, sans-serif';
  ctx.fillText(`COAST LADDER #${s.playerRank} OF ${s.ladderSize}`, ix, ry);
  // Footer on its own line below a divider, a clear 30 px under the ladder
  // line so the two never strike through each other.
  ctx.strokeStyle = 'rgba(180,210,240,0.3)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(ix, ry + 16); ctx.lineTo(x + w - 26, ry + 16); ctx.stroke();
  ctx.fillStyle = 'rgba(190,215,240,0.9)';
  ctx.font = '700 21px Arial, sans-serif';
  ctx.fillText('R — FLY AGAIN · N — NEW COAST', ix, y + h - 20);
  return s;
}

export function renderDebrief(ctx, run) {
  // Dusk touchdown: low trailing chase down the lit coastal strip, plane
  // flared over the threshold with its landing light on the runway.
  const pal = PALETTES.touchdown;
  const cam = makeCamera();
  const endCx = courseCenterX(13880);
  const z0 = COURSE.endRunway.z0;
  cam.x = endCx + 5; cam.y = 19; cam.z = z0 - 58;
  cam.yaw = 0.03; cam.pitch = -0.11; cam.roll = 0;
  drawWorld(ctx, cam, run, pal, { noShadow: true, noTrail: true });
  const flared = {
    x: endCx, y: 14, z: z0 - 42,
    yaw: 0.02, pitch: 0.14, roll: 0.01,
    propAngle: run.plane.propAngle,
  };
  drawGroundShadow(ctx, cam, run.world, flared);
  drawPlane(ctx, cam, pal, flared, LIVERIES.player, { t: run.t, flapsDeg: 20, landingLight: true, lightBoost: 1.25 });
  drawGradeCard(ctx, run);
}

export function renderPlay(ctx, run, view) {
  const pal = run.weather.storm ? PALETTES.storm : run.t > 150 ? PALETTES.dusk : PALETTES.day;
  if (view === 'cockpit') {
    const cam = cockpitCamera(makeCamera(), run.plane);
    drawWorld(ctx, cam, run, pal, { storm: run.weather.storm });
    drawCockpit(ctx, run, run.t);
  } else {
    const cam = chaseCamera(makeCamera(), run.plane, 16, 5.2);
    const p = run.plane;
    const rivals = run.couriers
      .map((c) => ({ c, d: Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z) }))
      .filter((e) => e.d < 500)
      .sort((a, b) => a.d - b.d)
      .slice(0, 3)
      .map((e) => e.c);
    drawWorld(ctx, cam, run, pal, { rivals });
    drawPlane(ctx, cam, pal, run.plane, LIVERIES.player, { t: run.t, flapsDeg: run.flapsDeg });
    drawHud(ctx, run, { cam, rivals, ringScreen: ringScreenPos(cam, run) });
  }
}

export function renderMenu(ctx, run) {
  renderCover(ctx, run);
  const w = 680, x = (VIEW_W - w) / 2, y = 478;
  panel(ctx, x, y, w, 200, 0.85);
  ctx.textAlign = 'center';
  ctx.fillStyle = PAPER;
  ctx.font = '800 34px "Arial Narrow", Arial, sans-serif';
  ctx.fillText('ENTER OR CLICK TO FLY THE MAIL SHIFT', VIEW_W / 2, y + 48);
  ctx.font = '600 22px Arial, sans-serif';
  ctx.fillStyle = 'rgba(210,226,244,0.95)';
  ctx.fillText('Arrows / WASD pitch & roll · Mouse steers · Shift/Ctrl throttle', VIEW_W / 2, y + 88);
  ctx.fillText('C cockpit · F flaps · P pause · Crab the crosswind, drop the mail', VIEW_W / 2, y + 120);
  ctx.fillStyle = AMBER;
  ctx.font = '700 24px Arial, sans-serif';
  ctx.fillText('64 rings up the coast — the gale wall waits mid-route', VIEW_W / 2, y + 162);
}

export function renderBeat(ctx, run, beat) {
  if (beat === 'storm') renderStorm(ctx, run);
  else if (beat === 'harbour' || beat === 'skirmish') renderHarbour(ctx, run);
  else if (beat === 'debrief') renderDebrief(ctx, run);
  else renderCover(ctx, run);
}
