// GALE COAST — cockpit: frame posts, lit instrument panel, stick, rain on the canopy.

import { VIEW_W, VIEW_H } from './project.js';
import { flightNumbers } from './hud.js';
import { makeRng } from './data.js';

function gauge(ctx, x, y, r, label, valueText, frac, opts = {}) {
  // Lit cream face with amber backlight ring.
  ctx.fillStyle = 'rgba(255,176,64,0.25)';
  ctx.beginPath(); ctx.arc(x, y, r + 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2ead2';
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2c2c30';
  ctx.lineWidth = 3;
  ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = '#3a3a40';
    ctx.lineWidth = i % 5 === 0 ? 2.6 : 1.4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78);
    ctx.lineTo(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92);
    ctx.stroke();
  }
  if (opts.card) {
    ctx.fillStyle = '#2c2c30';
    ctx.font = `700 ${Math.round(r * 0.42)}px Arial, sans-serif`;
    ctx.textAlign = 'center';
    const hdg = opts.card;
    for (const [deg, lab] of [[0, 'N'], [90, 'E'], [180, 'S'], [270, 'W']]) {
      const a = ((deg - hdg) * Math.PI) / 180 - Math.PI / 2;
      ctx.fillText(lab, x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6 + r * 0.14);
    }
  } else {
    const a = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
    ctx.strokeStyle = '#c23a28';
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82); ctx.stroke();
  }
  ctx.fillStyle = '#2c2c30';
  ctx.beginPath(); ctx.arc(x, y, r * 0.1, 0, Math.PI * 2); ctx.fill();
  ctx.textAlign = 'center';
  if (opts.card) {
    ctx.font = `800 ${Math.round(r * 0.32)}px "Arial Narrow", Arial, sans-serif`;
    ctx.fillText(valueText, x, y + r * 0.42);
  } else {
    ctx.font = `700 ${Math.round(r * 0.3)}px Arial, sans-serif`;
    ctx.fillText(label, x, y + r * 0.52);
    ctx.font = `800 ${Math.round(r * 0.36)}px "Arial Narrow", Arial, sans-serif`;
    ctx.fillText(valueText, x, y - r * 0.34);
  }
}

export function drawCockpit(ctx, run, t) {
  const nums = flightNumbers(run);
  const p = run.plane;

  // Rain streaks on the canopy glass (seeded, sliding with sim time).
  const rng = makeRng(2024);
  ctx.strokeStyle = 'rgba(210,230,248,0.5)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 110; i++) {
    const rx = 130 + rng() * (VIEW_W - 260);
    const speed = 60 + rng() * 160;
    const ry = ((rng() * 620 + t * speed) % 620) + 30;
    const len = 10 + rng() * 26;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - len * 0.22, ry + len);
    ctx.stroke();
  }
  // Droplets.
  ctx.fillStyle = 'rgba(220,238,252,0.4)';
  for (let i = 0; i < 60; i++) {
    const rx = 140 + rng() * (VIEW_W - 280), ry = 40 + rng() * 560;
    ctx.beginPath(); ctx.arc(rx, ry, 1 + rng() * 2.2, 0, Math.PI * 2); ctx.fill();
  }

  // Frame: side posts, top bar, glareshield.
  const frame = '#14181f';
  ctx.fillStyle = frame;
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(150, 0); ctx.lineTo(96, VIEW_H); ctx.lineTo(0, VIEW_H);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(VIEW_W, 0); ctx.lineTo(VIEW_W - 150, 0); ctx.lineTo(VIEW_W - 96, VIEW_H); ctx.lineTo(VIEW_W, VIEW_H);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, VIEW_W, 44);
  ctx.fillStyle = 'rgba(255,176,64,0.9)';
  ctx.font = '700 19px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(run.weather.storm ? `GALE WALL — GUST ${run.weather.gustKt} KT` : 'GALE COAST', VIEW_W / 2, 29);

  // Instrument panel.
  const panelY = VIEW_H - 318;
  ctx.fillStyle = '#1b212c';
  ctx.beginPath();
  ctx.moveTo(96, VIEW_H); ctx.lineTo(150, panelY); ctx.lineTo(VIEW_W - 150, panelY); ctx.lineTo(VIEW_W - 96, VIEW_H);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#232b38';
  ctx.fillRect(150, panelY, VIEW_W - 300, 26);

  const gy = panelY + 108;
  const r = 56;
  gauge(ctx, 268, gy, r, 'KT', String(nums.spdKt), nums.spdKt / 220);
  gauge(ctx, 412, gy, r, 'ALT FT', String(nums.altFt), (nums.altFt % 1000) / 1000);
  gauge(ctx, 556, gy, r, 'HDG', String(nums.hdg).padStart(3, '0'), 0, { card: nums.hdg });
  gauge(ctx, 724, gy, r, 'FUEL', `${Math.round(run.fuel)}%`, run.fuel / 100);
  gauge(ctx, 868, gy, r, 'CLIMB', String(nums.climbFpm), 0.5 + nums.climbFpm / 4000);
  gauge(ctx, 1012, gy, r, 'BANK', `${Math.round(p.roll * 57)}°`, 0.5 + p.roll / 1.8);

  // Big digital readouts under the gauges (≥60px numerals live here too).
  ctx.fillStyle = '#ffb040';
  ctx.font = '800 64px "Arial Narrow", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${nums.altFt}`, 412, panelY + 238);
  ctx.fillText(`${nums.spdKt}`, 268, panelY + 238);
  ctx.fillText(String(nums.hdg).padStart(3, '0'), 556, panelY + 238);
  ctx.fillText(`${nums.score}`, 1012, panelY + 238);
  ctx.fillStyle = 'rgba(190,215,240,0.9)';
  ctx.font = '700 16px Arial, sans-serif';
  ctx.fillText('ALT', 412, panelY + 264);
  ctx.fillText('SPD', 268, panelY + 264);
  ctx.fillText('HDG', 556, panelY + 264);
  ctx.fillText('SCORE', 1012, panelY + 264);

  // Control stick with grip, tilted by roll/pitch.
  const sx = VIEW_W / 2 + p.roll * 60, sy = VIEW_H - 60;
  ctx.strokeStyle = '#0e1116';
  ctx.lineWidth = 15;
  ctx.beginPath(); ctx.moveTo(VIEW_W / 2, VIEW_H + 10); ctx.lineTo(sx, sy); ctx.stroke();
  ctx.fillStyle = '#2a3038';
  ctx.beginPath(); ctx.roundRect(sx - 17, sy - 52, 34, 56, 12); ctx.fill();
  ctx.fillStyle = '#c23a28';
  ctx.beginPath(); ctx.arc(sx, sy - 44, 7, 0, Math.PI * 2); ctx.fill();

  // Throttle quadrant, clear of the SPD digital readout.
  ctx.fillStyle = '#232b38';
  ctx.beginPath(); ctx.roundRect(118, VIEW_H - 104, 108, 72, 10); ctx.fill();
  ctx.fillStyle = '#ffb040';
  ctx.fillRect(130, VIEW_H - 48, 84 * p.throttle, 11);
  ctx.fillStyle = 'rgba(190,215,240,0.9)';
  ctx.font = '700 14px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('THROTTLE', 130, VIEW_H - 76);
}
