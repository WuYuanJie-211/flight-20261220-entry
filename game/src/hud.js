// GALE COAST: CROSSWIND COURIER — edge-only HUD: big SPD/ALT numerals,
// heading plate, mission pill, wind/climb readouts, bars, score, split
// chips, dual pips. Every number is read from engine state.

import { VIEW_W, VIEW_H, projectPoint } from './project.js';
import { livePos, rivalGap, KG_TO_LB } from './engine.js';

export const INK = 'rgba(10,20,36,0.66)';
export const PAPER = '#f4f7fb';
export const AMBER = '#ffb040';
export const CYAN = '#7fe3ff';
export const GREEN = '#5ee88a';
const FONT = '"Arial Narrow", Arial, sans-serif';

export function fmtInt(n) {
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function flightNumbers(run) {
  const p = run.plane;
  const ring = run.world.rings[run.nextRing];
  return {
    altFt: Math.max(0, Math.round(p.y * 3.28)),
    spdKt: Math.round(p.speed * 1.94),
    hdg: Math.round(((p.yaw * 180) / Math.PI + 360) % 360),
    score: run.ringScore + (run.dropScore || 0),
    climbFpm: Math.round((run.lastVy || 0) * 197),
    mailLb: Math.round(run.mailKg * KG_TO_LB),
    deliveredLb: Math.round(run.mailDeliveredKg * KG_TO_LB),
    ringNow: Math.min(run.nextRing + 1, run.world.rings.length),
    ringDist: ring ? Math.max(0, Math.round(ring.z - p.z)) : 0,
    dropsDone: run.world.dropZones.length - run.sacksLeft,
    pos: livePos(run),
    field: run.world.couriers.length + 1,
  };
}

export function panel(ctx, x, y, w, h, alpha = 0.66) {
  ctx.fillStyle = `rgba(10,20,36,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
}

function textShadow(ctx, text, x, y, font, col, align = 'left') {
  ctx.font = font;
  ctx.textAlign = align;
  const px = parseFloat((font.match(/(\d+(?:\.\d+)?)px/) || [0, 16])[1]);
  // Light text gets a heavy dark outline; dark text (grade card) a whisper.
  const m = /^#([0-9a-f]{6})$/i.exec(col);
  const lum = m ? (parseInt(m[1].slice(0, 2), 16) * 0.3 + parseInt(m[1].slice(2, 4), 16) * 0.59 + parseInt(m[1].slice(4, 6), 16) * 0.11) / 255 : 1;
  ctx.strokeStyle = lum < 0.42 ? 'rgba(255,255,255,0.4)' : 'rgba(6,12,24,0.92)';
  ctx.lineWidth = lum < 0.42 ? Math.max(1, px * 0.05) : Math.max(2, px * 0.16);
  ctx.lineJoin = 'round';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = col;
  ctx.fillText(text, x, y);
}

// Cover banner: title, systems subtitle, engine-true counts strip.
export function drawTitleBanner(ctx, run) {
  const h = 104;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(8,18,36,0.94)');
  grad.addColorStop(1, 'rgba(8,18,36,0.62)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, h);
  ctx.fillStyle = '#ff7a1a';
  ctx.fillRect(0, h, VIEW_W, 3);
  textShadow(ctx, 'GALE COAST: CROSSWIND COURIER', 22, 50, `900 38px ${FONT}`, '#ffffff');
  textShadow(ctx, 'Crosswind Crab Vectors · Bullseye Mail Drops · PAPI Graded Landings', 24, 84, `700 21px ${FONT}`, '#ffd9a8');
  const w = run.world;
  const counts = `${w.rings.length} RINGS · ${w.dropZones.length} DROP ZONES · ${w.landmarks.length} LANDMARKS · ${w.couriers.length + 1} COURIERS · ${w.shifts.length} SHIFTS`;
  textShadow(ctx, counts, VIEW_W - 22, 44, `800 13px ${FONT}`, '#bfe0f4', 'right');
  textShadow(ctx, 'THERMALS · SQUALLS · SLIPSTREAM · ILS', VIEW_W - 22, 72, `700 13px ${FONT}`, '#8fc4e8', 'right');
}

function headingRibbon(ctx, hdg, y) {
  const w = 460, x = (VIEW_W - w) / 2, h = 66;
  ctx.fillStyle = 'rgba(10,20,32,0.82)';
  ctx.strokeStyle = '#3d5a73';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.clip();
  ctx.font = `700 16px ${FONT}`;
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 10) {
    const val = ((hdg + d) % 360 + 360) % 360;
    const tx = VIEW_W / 2 + d * 3.4;
    ctx.fillStyle = d === 0 ? '#ffd76a' : 'rgba(220,235,250,0.8)';
    if (val % 30 === 0) {
      const label = val === 0 ? 'N' : val === 90 ? 'E' : val === 180 ? 'S' : val === 270 ? 'W' : String(val / 10).padStart(2, '0');
      ctx.fillText(label, tx, y + 21);
    } else {
      ctx.fillRect(tx - 1, y + 11, 2, 8);
    }
  }
  ctx.restore();
  ctx.fillStyle = '#ff7a1a';
  ctx.beginPath();
  ctx.moveTo(VIEW_W / 2 - 7, y); ctx.lineTo(VIEW_W / 2 + 7, y); ctx.lineTo(VIEW_W / 2, y + 9);
  ctx.closePath(); ctx.fill();
  textShadow(ctx, `${String(hdg).padStart(3, '0')}°`, VIEW_W / 2, y + 56, `900 32px ${FONT}`, '#ffffff', 'center');
}

function missionPill(ctx, run, nums, y) {
  panel(ctx, 16, y, 252, 76, 0.82);
  textShadow(ctx, `RING ${String(nums.ringNow).padStart(2, '0')}/${run.world.rings.length}`, 30, y + 36, `900 34px ${FONT}`, '#ffffff');
  textShadow(ctx, `${nums.ringDist}M`, 30, y + 64, `800 22px ${FONT}`, '#ffd76a');
  textShadow(ctx, `DROP ${nums.dropsDone}/${run.world.dropZones.length}`, 140, y + 64, `800 22px ${FONT}`, '#8cffd8');
}

function edgeNumeral(ctx, value, unit, label, x, y, align) {
  textShadow(ctx, String(value), x, y, `900 96px ${FONT}`, '#ffffff', align);
  textShadow(ctx, unit, x, y + 30, `800 24px ${FONT}`, '#ffd76a', align);
  textShadow(ctx, label, x, y - 84, `800 20px ${FONT}`, 'rgba(200,224,246,0.9)', align);
}

function windReadout(ctx, run, x, y, align) {
  const amber = run.xwindKt > 15;
  const col = amber ? '#ffb040' : '#dfeaf6';
  textShadow(ctx, `XW ${run.xwindKt}KT`, x, y, `900 34px ${FONT}`, col, align);
  textShadow(ctx, `CRAB ${run.crabDeg}°`, x, y + 34, `900 30px ${FONT}`, col, align);
  if (run.inSquall) textShadow(ctx, 'SQUALL PUSH', x, y + 64, `800 20px ${FONT}`, '#ff9a7a', align);
}

function climbReadout(ctx, run, nums, x, y, align) {
  const fpm = nums.climbFpm;
  const col = fpm >= 0 ? '#8cffd8' : '#dfeaf6';
  textShadow(ctx, `${fpm >= 0 ? '+' : ''}${fmtInt(fpm)} FPM`, x, y, `900 32px ${FONT}`, col, align);
  if (run.inThermal) {
    textShadow(ctx, `THERMAL +${run.thermalLift.toFixed(1)}`, x, y + 32, `800 21px ${FONT}`, '#8cffd8', align);
  }
  if (run.slipstream) {
    textShadow(ctx, 'SLIPSTREAM', x, y + 32, `800 21px ${FONT}`, '#ffd76a', align);
  }
}

function bars(ctx, run, nums) {
  const x = 18, w = 230;
  panel(ctx, 8, VIEW_H - 176, 252, 168, 0.52);
  const bar = (y, frac, col, label) => {
    ctx.fillStyle = 'rgba(10,20,36,0.72)';
    ctx.beginPath(); ctx.roundRect(x, y, w, 20, 6); ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.roundRect(x + 2, y + 2, Math.max(4, (w - 4) * Math.max(0, Math.min(1, frac))), 16, 5); ctx.fill();
    textShadow(ctx, label, x + 4, y - 7, `800 21px ${FONT}`, '#eaf2fa');
  };
  bar(VIEW_H - 148, run.fuel / 100, run.fuel < 25 ? '#ff7a5a' : '#ffd76a', `FUEL ${Math.round(run.fuel)}%`);
  bar(VIEW_H - 100, run.mailKg / 190, '#7fe3ff', `MAIL ${nums.mailLb} LB · ${run.sacksLeft} SACKS`);
  // Mail-trim bar: trim % is the live mail load against the 190 kg start load.
  const trimPct = Math.round((run.mailKg / 190) * 100);
  bar(VIEW_H - 52, run.mailKg / 190, '#ffb020', `MAIL TRIM ${trimPct}%`);
  ctx.fillStyle = '#4cd964';
  ctx.fillRect(x + w / 2 - 2, VIEW_H - 56, 4, 28);
}

function scoreBlock(ctx, run, nums) {
  panel(ctx, VIEW_W - 336, VIEW_H - 198, 328, 190, 0.46);
  textShadow(ctx, fmtInt(nums.score), VIEW_W - 18, VIEW_H - 56, `900 68px ${FONT}`, '#ffffff', 'right');
  textShadow(ctx, 'SCORE', VIEW_W - 18, VIEW_H - 24, `800 20px ${FONT}`, '#ffd76a', 'right');
  textShadow(ctx, `#${nums.pos}/${nums.field}`, VIEW_W - 18, VIEW_H - 128, `900 36px ${FONT}`, '#8cffd8', 'right');
  textShadow(ctx, fmtTime(run.t), VIEW_W - 18, VIEW_H - 160, `800 24px ${FONT}`, '#dfeaf6', 'right');
}

// Dual pips + crab vectors: dashed heading line and solid track line from a
// common origin, diverging by the live crab (same HUD gain as the pips).
function dualPips(ctx, run) {
  const cx = VIEW_W / 2, cy = 292;
  const vxOff = Math.max(-100, Math.min(100, -(run.crabDeg || 0) * 4.6));
  const oy = cy + 74, tipY = cy - 58;
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(10,20,36,0.65)';
  ctx.setLineDash([9, 7]);
  ctx.beginPath(); ctx.moveTo(cx, oy); ctx.lineTo(cx, tipY); ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(cx, oy); ctx.lineTo(cx, tipY); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#2bd9ff';
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(cx, oy); ctx.lineTo(cx + vxOff * 2.2, tipY); ctx.stroke();
  ctx.fillStyle = '#2bd9ff';
  ctx.beginPath(); ctx.arc(cx + vxOff * 2.2, tipY, 4.5, 0, Math.PI * 2); ctx.fill();
  textShadow(ctx, 'HDG', cx - 10, tipY - 8, `900 17px ${FONT}`, '#ffffff', 'right');
  const trkY = Math.abs(vxOff * 2.2) < 48 ? tipY + 20 : tipY - 8;
  textShadow(ctx, 'TRK', cx + vxOff * 2.2 + 10, trkY, `900 17px ${FONT}`, '#2bd9ff', 'left');
  ctx.strokeStyle = 'rgba(10,20,36,0.5)';
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(cx - 20, cy); ctx.lineTo(cx - 6, cy);
  ctx.moveTo(cx + 6, cy); ctx.lineTo(cx + 20, cy);
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(cx - 20, cy); ctx.lineTo(cx - 6, cy);
  ctx.moveTo(cx + 6, cy); ctx.lineTo(cx + 20, cy);
  ctx.moveTo(cx, cy - 12); ctx.lineTo(cx, cy - 5);
  ctx.stroke();
  const vx = cx + Math.max(-100, Math.min(100, -(run.crabDeg || 0) * 4.6));
  const vy = cy + Math.max(-42, Math.min(42, -(run.lastVy || 0) * 3.2));
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(vx, vy, 11, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(vx - 17, vy); ctx.lineTo(vx - 11, vy);
  ctx.moveTo(vx + 11, vy); ctx.lineTo(vx + 17, vy);
  ctx.stroke();
}

function eventFlash(ctx, run, y) {
  // A falling sack outranks a ring award. The pill stacks under the mission
  // pill on the left, clear of the hero ring and its numbered pennant.
  const ev = run.sacks.length > 0 ? `SACK AWAY — ${run.sacksLeft} LEFT` : run.lastEvent;
  if (!ev || (run.sacks.length === 0 && run.t - run.lastEventT > 2.6)) return;
  const big = /BULLSEYE|\+1,200/.test(ev);
  const fs = big ? 28 : 26, h = big ? 52 : 46;
  ctx.font = `900 ${fs}px ${FONT}`;
  const w = Math.min(420, ctx.measureText(ev).width + 40);
  ctx.fillStyle = 'rgba(10,20,32,0.87)';
  ctx.strokeStyle = big ? '#5ee88a' : '#ffb020';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(16, y, w, h, 10); ctx.fill(); ctx.stroke();
  textShadow(ctx, ev, 16 + w / 2, y + h / 2 + fs * 0.36, `900 ${fs}px ${FONT}`, big ? '#5ee88a' : '#ffffff', 'center');
}

// Split chip anchored at a rival's screen position: name + engine-true gap.
export function drawSplitChip(ctx, cam, run, courier) {
  const p = projectPoint(cam, courier.x, courier.y + 4, courier.z);
  if (!p || p.depth > 1600) return;
  const gap = rivalGap(run, courier);
  const name = courier.name.split(' ')[0];
  const label = gap === null ? name : `${name} ${gap >= 0 ? '+' : ''}${gap.toFixed(1)}s`;
  ctx.font = `900 30px ${FONT}`;
  const w = ctx.measureText(label).width + 22;
  const x = Math.max(8, Math.min(VIEW_W - w - 8, p.x - w / 2));
  const y = Math.max(8, p.y - 58);
  panel(ctx, x, y, w, 40, 0.85);
  ctx.fillStyle = gap !== null && gap > 0 ? '#ffb040' : '#8cffd8';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + 30);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(p.x, y + 40); ctx.lineTo(p.x, p.y - 8); ctx.stroke();
}

export function drawHud(ctx, run, opts = {}) {
  const nums = flightNumbers(run);
  const topY = opts.title ? 116 : 12;
  // Dark scrims behind the edge numerals so no white digit sits on open sky.
  panel(ctx, 6, 364, 292, 252, 0.5);
  panel(ctx, VIEW_W - 298, 364, 292, 228, 0.5);
  headingRibbon(ctx, nums.hdg, topY);
  missionPill(ctx, run, nums, topY);
  edgeNumeral(ctx, nums.spdKt, 'KT', 'SPEED', 20, 470, 'left');
  edgeNumeral(ctx, nums.altFt, 'FT', 'ALT', VIEW_W - 20, 470, 'right');
  windReadout(ctx, run, 20, 540, 'left');
  climbReadout(ctx, run, nums, VIEW_W - 20, 540, 'right');
  bars(ctx, run, nums);
  scoreBlock(ctx, run, nums);
  dualPips(ctx, run);
  eventFlash(ctx, run, topY + 86);
  if (opts.cam && opts.rivals) {
    for (const c of opts.rivals) drawSplitChip(ctx, opts.cam, run, c);
  }
  if (opts.title) drawTitleBanner(ctx, run);
}

export { textShadow, FONT };
