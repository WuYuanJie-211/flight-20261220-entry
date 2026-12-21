// GALE COAST: CROSSWIND COURIER — cockpit: slim A-pillars over open glass,
// attitude ball, lit round gauges, big glass numerals on a dark scrim, rain,
// lightning, ILS needles. The world stays visible through the glass.

import { VIEW_W, VIEW_H } from './project.js';
import { flightNumbers, fmtInt, fmtTime, panel, textShadow, FONT } from './hud.js';
import { drawIls } from './systems.js';

const PANEL_Y = 478; // panel occupies the bottom ~40% of the frame

function gaugeShell(ctx, x, y, r, label) {
  ctx.fillStyle = '#10161f';
  ctx.strokeStyle = 'rgba(190,210,232,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#9fc0dc';
  ctx.font = `800 ${Math.max(11, r * 0.2)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r * 0.62);
}

function needleGauge(ctx, x, y, r, label, valueText, frac, ticks) {
  gaugeShell(ctx, x, y, r, label);
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  ctx.strokeStyle = 'rgba(220,235,250,0.6)';
  ctx.lineWidth = 1.4;
  ctx.font = `700 ${Math.max(9, r * 0.17)}px ${FONT}`;
  ctx.fillStyle = '#cfe0f2';
  ctx.textAlign = 'center';
  for (let i = 0; i <= 4; i++) {
    const a = a0 + ((a1 - a0) * i) / 4;
    const tx = x + Math.cos(a) * r * 0.8, ty = y + Math.sin(a) * r * 0.8;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.68, y + Math.sin(a) * r * 0.68);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    if (ticks) ctx.fillText(ticks[i], x + Math.cos(a) * r * 0.52, y + Math.sin(a) * r * 0.52 + 3);
  }
  const a = a0 + (a1 - a0) * Math.max(0, Math.min(1, frac));
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72);
  ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.font = `900 ${Math.max(15, r * 0.32)}px ${FONT}`;
  const vw = ctx.measureText(valueText).width + 12;
  ctx.fillStyle = 'rgba(8,14,24,0.85)';
  ctx.beginPath(); ctx.roundRect(x - vw / 2, y + r * 0.16, vw, r * 0.34, 4); ctx.fill();
  textShadow(ctx, valueText, x, y + r * 0.42, `900 ${Math.max(15, r * 0.32)}px ${FONT}`, '#ffffff', 'center');
}

function attitudeBall(ctx, x, y, r, plane) {
  ctx.fillStyle = '#10161f';
  ctx.strokeStyle = 'rgba(190,210,232,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r - 3, 0, Math.PI * 2); ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-plane.roll * 0.85);
  const pitchPx = plane.pitch * r * 1.5;
  ctx.fillStyle = '#3d7ac2';
  ctx.fillRect(-r, -r + pitchPx, r * 2, r);
  ctx.fillStyle = '#8a6a44';
  ctx.fillRect(-r, pitchPx, r * 2, r);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r, pitchPx); ctx.lineTo(r, pitchPx); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  for (const d of [-0.4, 0.4]) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.32, pitchPx + d * r);
    ctx.lineTo(r * 0.32, pitchPx + d * r);
    ctx.stroke();
  }
  ctx.restore();
  // Fixed aircraft symbol.
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.52, y); ctx.lineTo(x - r * 0.14, y); ctx.lineTo(x, y + r * 0.1);
  ctx.lineTo(x + r * 0.14, y); ctx.lineTo(x + r * 0.52, y);
  ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(x, y, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#9fc0dc';
  ctx.font = `800 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', x, y + r + 16);
}

function glassNumerals(ctx, run, nums) {
  // Feathered dark scrim across the top band so glass numerals never wash
  // out on pale cloud; a firmer plate carries the score line.
  const scrim = ctx.createLinearGradient(0, 26, 0, 186);
  scrim.addColorStop(0, 'rgba(10,20,32,0.66)');
  scrim.addColorStop(0.72, 'rgba(10,20,32,0.6)');
  scrim.addColorStop(1, 'rgba(10,20,32,0)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 26, VIEW_W, 160);
  const items = [
    [`${nums.spdKt}`, 'KT', 150],
    [`${nums.altFt}`, 'FT', 400],
    [`${String(nums.ringNow).padStart(2, '0')}/${run.world.rings.length}`, 'RING', 640],
    [`XW ${run.xwindKt}`, `CRAB ${run.crabDeg}°`, 900],
    [`${nums.dropsDone}/${run.world.dropZones.length}`, 'DROP', 1130],
  ];
  for (const [val, label, x] of items) {
    textShadow(ctx, val, x, 92, `900 58px ${FONT}`, '#ffffff', 'center');
    textShadow(ctx, label, x, 120, `800 19px ${FONT}`, '#ffd76a', 'center');
  }
  panel(ctx, VIEW_W / 2 - 330, 132, 660, 38, 0.62);
  textShadow(ctx, `SCORE ${fmtInt(nums.score)} · ${fmtTime(run.t)} · #${nums.pos}/${nums.field} · HDG ${String(nums.hdg).padStart(3, '0')}°`,
    VIEW_W / 2, 158, `800 24px ${FONT}`, '#bfe0f4', 'center');
}

function rainOnGlass(ctx, t, gustKt) {
  ctx.strokeStyle = 'rgba(220,236,250,0.4)';
  ctx.lineWidth = 1.6;
  const slant = 6 + gustKt * 0.12;
  for (let i = 0; i < 46; i++) {
    const x = ((i * 173 + Math.floor(t * 260)) % (VIEW_W + 120)) - 60;
    const y = ((i * 97 + Math.floor(t * 420)) % 460);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - slant, y + 16 + (i % 3) * 5);
    ctx.stroke();
  }
  // Beaded droplets crawling up the glass.
  ctx.fillStyle = 'rgba(230,242,252,0.5)';
  for (let i = 0; i < 26; i++) {
    const x = (i * 211 + Math.floor(t * 40)) % VIEW_W;
    const y = (i * 131 + Math.floor(t * 90)) % 440;
    ctx.beginPath(); ctx.arc(x, y, 1.8, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawLightning(ctx, t) {
  // Deterministic strike rhythm: a bolt every ~4 s, flash for 0.12 s.
  const cycle = t % 4.3;
  if (cycle > 0.14) return;
  const seed = Math.floor(t / 4.3);
  const bx = 300 + ((seed * 337) % 680);
  ctx.fillStyle = 'rgba(240,248,255,0.28)';
  ctx.fillRect(0, 0, VIEW_W, PANEL_Y);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  let x = bx, y = 60;
  ctx.moveTo(x, y);
  for (let k = 0; k < 6; k++) {
    x += ((seed * 31 + k * 47) % 41) - 20;
    y += 42;
    ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(180,220,255,0.7)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(bx + 8, 150); ctx.lineTo(bx + 44, 210); ctx.lineTo(bx + 30, 268);
  ctx.stroke();
}

export function drawCockpit(ctx, run, t) {
  const nums = flightNumbers(run);
  const p = run.plane;

  // Slim A-pillars + brow bar: glass stays ≥65% open.
  ctx.fillStyle = '#141c28';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(58, 0); ctx.lineTo(128, PANEL_Y); ctx.lineTo(0, PANEL_Y);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(VIEW_W, 0); ctx.lineTo(VIEW_W - 58, 0); ctx.lineTo(VIEW_W - 128, PANEL_Y); ctx.lineTo(VIEW_W, PANEL_Y);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, VIEW_W, 26);
  ctx.fillStyle = '#1d2838';
  ctx.fillRect(58, 0, 4, PANEL_Y * 0.5);
  ctx.fillRect(VIEW_W - 62, 0, 4, PANEL_Y * 0.5);

  drawLightning(ctx, t);
  rainOnGlass(ctx, t, run.weather.gustKt);
  glassNumerals(ctx, run, nums);

  // Panel: bottom ~40%, gauges lit.
  const grad = ctx.createLinearGradient(0, PANEL_Y, 0, VIEW_H);
  grad.addColorStop(0, '#232f42');
  grad.addColorStop(1, '#10161f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, PANEL_Y, VIEW_W, VIEW_H - PANEL_Y);
  ctx.fillStyle = '#ff7a1a';
  ctx.fillRect(0, PANEL_Y, VIEW_W, 3);

  attitudeBall(ctx, 330, PANEL_Y + 128, 80, p);
  needleGauge(ctx, 128, PANEL_Y + 96, 56, 'SPEED KT', String(nums.spdKt), nums.spdKt / 240, ['0', '60', '120', '180', '240']);
  needleGauge(ctx, 128, PANEL_Y + 232, 56, 'ALT FT', String(nums.altFt), nums.altFt / 1200, ['0', '300', '600', '900', '1200']);
  needleGauge(ctx, 528, PANEL_Y + 96, 56, 'HEADING', `${String(nums.hdg).padStart(3, '0')}°`, nums.hdg / 360, ['N', 'E', 'S', 'W', 'N']);
  needleGauge(ctx, 528, PANEL_Y + 232, 56, 'CLIMB FPM', fmtInt(nums.climbFpm), (nums.climbFpm + 2000) / 4000, ['-2k', '-1k', '0', '1k', '2k']);
  needleGauge(ctx, 700, PANEL_Y + 96, 56, 'XW KT', String(run.xwindKt), run.xwindKt / 60, ['0', '15', '30', '45', '60']);
  needleGauge(ctx, 700, PANEL_Y + 232, 56, 'CRAB °', `${run.crabDeg}°`, (run.crabDeg + 30) / 60, ['-30', '-15', '0', '15', '30']);

  // Avionics block: fuel, mail, flaps, thermal/squall state, ILS needles.
  panel(ctx, 800, PANEL_Y + 34, 190, 150, 0.5);
  textShadow(ctx, `FUEL ${Math.round(run.fuel)}%`, 816, PANEL_Y + 66, `900 28px ${FONT}`, '#ffd76a');
  textShadow(ctx, `MAIL ${nums.mailLb} LB`, 816, PANEL_Y + 100, `900 26px ${FONT}`, '#7fe3ff');
  textShadow(ctx, `FLAPS ${Math.round(run.flapsDeg)}°`, 816, PANEL_Y + 132, `900 26px ${FONT}`, '#dfeaf6');
  textShadow(ctx, run.inThermal ? `THERMAL +${run.thermalLift.toFixed(1)}` : run.inSquall ? 'SQUALL PUSH' : `GUST ${run.weather.gustKt}KT`,
    816, PANEL_Y + 164, `800 21px ${FONT}`, run.inThermal ? '#8cffd8' : '#ffb040');
  drawIls(ctx, run, 1030, PANEL_Y + 40, 150);

  // Yoke + throttle quadrant silhouettes.
  ctx.strokeStyle = '#0c1119';
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(330, VIEW_H - 26); ctx.lineTo(330, PANEL_Y + 238);
  ctx.moveTo(262, PANEL_Y + 238); ctx.lineTo(398, PANEL_Y + 238);
  ctx.stroke();
  ctx.fillStyle = '#0c1119';
  ctx.fillRect(1052, PANEL_Y + 226, 150, 16);
  ctx.fillStyle = '#ff7a1a';
  ctx.fillRect(1052 + p.throttle * 128, PANEL_Y + 218, 16, 30);
  textShadow(ctx, 'THR', 1127, PANEL_Y + 268, `800 17px ${FONT}`, '#9fc0dc', 'center');
}
