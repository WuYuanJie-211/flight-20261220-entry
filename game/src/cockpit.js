// GALE COAST — cockpit: frame posts, compass tape, four dials, rain on the canopy.

import { VIEW_W, VIEW_H } from './project.js';
import { flightNumbers, drawCounterBlock, drawBanner, fmtInt } from './hud.js';
import { makeRng } from './data.js';

function dial(ctx, x, y, r, label, valueText, frac, opts = {}) {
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
  ctx.textAlign = 'center';
  if (opts.card !== undefined) {
    // Heading dial: needle points at the heading (0 = up); cardinals live on the tape.
    const a = (opts.card * Math.PI) / 180 - Math.PI / 2;
    ctx.strokeStyle = '#c23a28';
    ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8); ctx.stroke();
    ctx.fillStyle = '#2c2c30';
    ctx.font = '700 24px Arial, sans-serif';
    ctx.fillText('N', x, y - r * 0.72 + 8);
  } else {
    const a = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
    ctx.strokeStyle = '#c23a28';
    ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8); ctx.stroke();
  }
  ctx.fillStyle = '#2c2c30';
  ctx.beginPath(); ctx.arc(x, y, r * 0.09, 0, Math.PI * 2); ctx.fill();
  ctx.font = '700 24px Arial, sans-serif';
  ctx.fillText(label, x, y - r * 0.34);
  ctx.font = '800 34px "Arial Narrow", Arial, sans-serif';
  ctx.fillText(valueText, x, y + r * 0.66);
}

function compassTape(ctx, hdg) {
  const x = 470, y = 48, w = 340, h = 48;
  ctx.fillStyle = 'rgba(11,26,46,0.72)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 3, y + 3, w - 6, h - 6); ctx.clip();
  ctx.textAlign = 'center';
  for (let v = Math.floor((hdg - 55) / 5) * 5; v <= hdg + 55; v += 5) {
    const val = ((v % 360) + 360) % 360;
    const px = x + w / 2 + (v - hdg) * 3;
    const major = val % 30 === 0;
    ctx.strokeStyle = major ? '#f4f7fb' : 'rgba(220,232,245,0.55)';
    ctx.lineWidth = major ? 2.2 : 1.1;
    ctx.beginPath(); ctx.moveTo(px, y + h - 5); ctx.lineTo(px, y + h - (major ? 15 : 10)); ctx.stroke();
    if (major) {
      const label = val === 0 ? 'N' : val === 90 ? 'E' : val === 180 ? 'S' : val === 270 ? 'W' : String(val / 10);
      ctx.fillStyle = '#f4f7fb';
      ctx.font = '700 26px Arial, sans-serif';
      ctx.fillText(label, px, y + 26);
    }
  }
  ctx.restore();
  ctx.fillStyle = '#ffb040';
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 7, y + h + 2); ctx.lineTo(x + w / 2 + 7, y + h + 2); ctx.lineTo(x + w / 2, y + h - 7);
  ctx.closePath(); ctx.fill();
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
  ctx.fillStyle = 'rgba(220,238,252,0.4)';
  for (let i = 0; i < 60; i++) {
    const rx = 140 + rng() * (VIEW_W - 280), ry = 40 + rng() * 560;
    ctx.beginPath(); ctx.arc(rx, ry, 1 + rng() * 2.2, 0, Math.PI * 2); ctx.fill();
  }

  // Frame: brow bar and two slanted posts.
  const frame = '#14181f';
  ctx.fillStyle = frame;
  ctx.beginPath();
  ctx.moveTo(0, 800); ctx.lineTo(130, 800); ctx.lineTo(250, 0); ctx.lineTo(210, 0);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(1280, 800); ctx.lineTo(1150, 800); ctx.lineTo(1030, 0); ctx.lineTo(1070, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, VIEW_W, 44);
  ctx.fillStyle = 'rgba(255,176,64,0.95)';
  ctx.font = '700 26px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(run.weather.storm ? `GALE WALL — GUST ${run.weather.gustKt} KT` : 'GALE COAST', VIEW_W / 2, 31);

  compassTape(ctx, nums.hdg);
  drawCounterBlock(ctx, run, 258, 70);
  drawBanner(ctx, run, { x: 420, y: 176, w: 440, h: 95, f1: 44, f2: 28 });

  // Instrument panel.
  ctx.fillStyle = '#1b212c';
  ctx.beginPath();
  ctx.moveTo(120, VIEW_H); ctx.lineTo(190, 500); ctx.lineTo(VIEW_W - 190, 500); ctx.lineTo(VIEW_W - 120, VIEW_H);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#232b38';
  ctx.fillRect(190, 500, VIEW_W - 380, 22);

  const gy = 600, r = 80;
  dial(ctx, 300, gy, r, 'SPD KT', String(nums.spdKt), nums.spdKt / 220);
  dial(ctx, 510, gy, r, 'ALT FT', fmtInt(nums.altFt), (nums.altFt % 1000) / 1000);
  dial(ctx, 720, gy, r, 'HDG', String(nums.hdg).padStart(3, '0'), 0, { card: nums.hdg });
  dial(ctx, 930, gy, r, 'FUEL %', String(Math.round(run.fuel)), run.fuel / 100);

  // Throttle quadrant.
  ctx.fillStyle = '#232b38';
  ctx.beginPath(); ctx.roundRect(170, 692, 108, 76, 10); ctx.fill();
  ctx.fillStyle = 'rgba(190,215,240,0.95)';
  ctx.font = '700 22px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('THROTTLE', 182, 720);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(182, 734, 84, 12);
  ctx.fillStyle = '#ffb040';
  ctx.fillRect(182, 734, 84 * p.throttle, 12);

  // Control stick with grip, tilted by roll.
  const sx = VIEW_W / 2 + p.roll * 60, sy = VIEW_H - 56;
  ctx.strokeStyle = '#0e1116';
  ctx.lineWidth = 15;
  ctx.beginPath(); ctx.moveTo(VIEW_W / 2, VIEW_H + 10); ctx.lineTo(sx, sy); ctx.stroke();
  ctx.fillStyle = '#2a3038';
  ctx.beginPath(); ctx.roundRect(sx - 17, sy - 52, 34, 56, 12); ctx.fill();
  ctx.fillStyle = '#c23a28';
  ctx.beginPath(); ctx.arc(sx, sy - 44, 7, 0, Math.PI * 2); ctx.fill();
}
