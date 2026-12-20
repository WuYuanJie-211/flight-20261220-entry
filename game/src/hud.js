// GALE COAST — HUD: heading ribbon, speed/altitude tapes, bottom data strip, minimap, banners.

import { VIEW_W, VIEW_H, css } from './project.js';
import { COURSE, courseCenterX } from './data.js';

const INK = 'rgba(16,22,34,0.72)';
const PAPER = '#f4f7fb';
const AMBER = '#ffb040';
const CYAN = '#7fe3ff';

export function flightNumbers(run) {
  const p = run.plane;
  return {
    altFt: Math.max(0, Math.round(p.y * 3.28)),
    spdKt: Math.round(p.speed * 1.94),
    hdg: Math.round(((p.yaw * 180) / Math.PI + 360) % 360),
    score: run.ringScore + run.grazeScore,
    climbFpm: Math.round(Math.sin(p.pitch) * p.speed * 197),
  };
}

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(14,20,32,${alpha})`;
  ctx.strokeStyle = 'rgba(180,210,240,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); ctx.stroke();
}

function headingRibbon(ctx, hdg) {
  const w = 540, x = (VIEW_W - w) / 2, y = 14, h = 46;
  panel(ctx, x, y, w, h, 0.62);
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 4, y + 3, w - 8, h - 6); ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 5) {
    const val = ((hdg + d) % 360 + 360) % 360;
    const px = x + w / 2 + d * 4.2;
    const major = val % 30 === 0;
    ctx.strokeStyle = major ? PAPER : 'rgba(220,232,245,0.55)';
    ctx.lineWidth = major ? 2.4 : 1.2;
    ctx.beginPath(); ctx.moveTo(px, y + h - 8); ctx.lineTo(px, y + h - (major ? 22 : 15)); ctx.stroke();
    if (major) {
      const label = val === 0 ? 'N' : val === 90 ? 'E' : val === 180 ? 'S' : val === 270 ? 'W' : String(val / 10);
      ctx.fillStyle = PAPER;
      ctx.font = '700 19px Arial, sans-serif';
      ctx.fillText(label, px, y + 21);
    }
  }
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 8, y + h + 2); ctx.lineTo(x + w / 2 + 8, y + h + 2); ctx.lineTo(x + w / 2, y + h - 8);
  ctx.closePath(); ctx.fill();
}

function tape(ctx, side, value, step, label, unit) {
  const w = 92, h = 400, y = 226;
  const x = side === 'left' ? 16 : VIEW_W - 16 - w;
  panel(ctx, x, y, w, h, 0.6);
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 3, y + 3, w - 6, h - 6); ctx.clip();
  ctx.font = '600 17px Arial, sans-serif';
  const pxPerUnit = h / (step * 8);
  const base = Math.round(value / step) * step;
  for (let v = base - step * 5; v <= base + step * 5; v += step) {
    const py = y + h / 2 - (v - value) * pxPerUnit;
    if (py < y + 8 || py > y + h - 8) continue;
    ctx.strokeStyle = 'rgba(220,232,245,0.7)';
    ctx.lineWidth = 1.6;
    const tx = side === 'left' ? x + w - 22 : x + 22;
    ctx.beginPath(); ctx.moveTo(tx, py); ctx.lineTo(tx + (side === 'left' ? 14 : -14), py); ctx.stroke();
    ctx.fillStyle = PAPER;
    ctx.textAlign = side === 'left' ? 'right' : 'left';
    ctx.fillText(String(Math.max(0, v)), side === 'left' ? x + w - 26 : x + 26, py + 6);
  }
  ctx.restore();
  // Current value box.
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.roundRect(x + 6, y + h / 2 - 24, w - 12, 48, 7); ctx.fill();
  ctx.fillStyle = '#1c1408';
  ctx.font = '800 30px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, Math.round(value))), x + w / 2, y + h / 2 + 11);
  ctx.fillStyle = PAPER;
  ctx.font = '700 16px Arial, sans-serif';
  ctx.fillText(`${label} ${unit}`, x + w / 2, y - 10);
}

function bottomStrip(ctx, run, nums) {
  const h = 104;
  ctx.fillStyle = 'rgba(10,16,28,0.78)';
  ctx.fillRect(0, VIEW_H - h, VIEW_W, h);
  ctx.fillStyle = 'rgba(255,176,64,0.9)';
  ctx.fillRect(0, VIEW_H - h, VIEW_W, 3);
  const cells = [
    ['ALT FT', nums.altFt],
    ['SPD KT', nums.spdKt],
    ['HDG', String(nums.hdg).padStart(3, '0')],
    ['SCORE', nums.score],
  ];
  const cw = VIEW_W / 4;
  cells.forEach(([label, val], i) => {
    const x = i * cw;
    ctx.fillStyle = 'rgba(160,195,230,0.9)';
    ctx.font = '700 19px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 26, VIEW_H - h + 30);
    ctx.fillStyle = PAPER;
    ctx.font = '800 64px "Arial Narrow", Arial, sans-serif';
    ctx.fillText(String(val), x + 24, VIEW_H - 22);
    if (i > 0) {
      ctx.strokeStyle = 'rgba(180,210,240,0.22)';
      ctx.beginPath(); ctx.moveTo(x, VIEW_H - h + 14); ctx.lineTo(x, VIEW_H - 12); ctx.stroke();
    }
  });
}

function ringChip(ctx, run) {
  panel(ctx, 16, 14, 252, 178, 0.66);
  ctx.fillStyle = 'rgba(160,195,230,0.95)';
  ctx.font = '700 18px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('RINGS THREADED', 32, 42);
  ctx.fillStyle = PAPER;
  ctx.font = '800 52px "Arial Narrow", Arial, sans-serif';
  ctx.fillText(`${run.ringsPassed} / ${run.world.rings.length}`, 30, 94);
  // Ring pips: one per ring, coloured by outcome.
  const total = run.world.rings.length;
  for (let i = 0; i < total; i++) {
    const r = run.world.rings[i];
    const px = 32 + (i % 24) * 9.4, py = 126 + Math.floor(i / 24) * 12;
    ctx.fillStyle = r.state === 'passed' ? '#5fe08c' : r.state === 'grazed' ? '#ffd76e'
      : r.state === 'missed' ? '#8a6a6a' : i === run.nextRing ? AMBER : 'rgba(200,220,240,0.4)';
    ctx.beginPath(); ctx.arc(px, py, i === run.nextRing ? 4.2 : 3.2, 0, Math.PI * 2); ctx.fill();
  }
  // Fuel bar.
  ctx.fillStyle = 'rgba(160,195,230,0.95)';
  ctx.font = '700 16px Arial, sans-serif';
  ctx.fillText('FUEL', 32, 166);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(84, 154, 168, 13);
  ctx.fillStyle = run.fuel < 25 ? '#ff7a5c' : '#ffd76e';
  ctx.fillRect(84, 154, 168 * (run.fuel / 100), 13);
}

function minimap(ctx, run) {
  const w = 176, h = 222, x = 120, y = 206;
  panel(ctx, x, y, w, h, 0.86);
  ctx.fillStyle = 'rgba(160,195,230,0.95)';
  ctx.font = '700 15px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('COAST CHART', x + 12, y + 22);
  const zMax = 14800;
  const px = (wx) => x + w / 2 + wx * 0.028;
  const py = (wz) => y + h - 14 - (wz / zMax) * (h - 44);
  ctx.strokeStyle = 'rgba(127,227,255,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let z = 0; z <= zMax; z += 300) {
    const X = px(courseCenterX(z)), Y = py(z);
    if (z === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
  }
  ctx.stroke();
  for (const r of run.world.rings) {
    ctx.fillStyle = r.state === 'passed' ? '#5fe08c' : r.state === 'missed' ? '#8a6a6a' : r.index === run.nextRing ? AMBER : 'rgba(255,220,170,0.8)';
    ctx.beginPath(); ctx.arc(px(r.x), py(r.z), r.index === run.nextRing ? 3.6 : 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(px(0) - 5, py(130) - 2, 10, 4);
  ctx.fillRect(px(courseCenterX(14560)) - 5, py(14560) - 2, 10, 4);
  // Player triangle.
  const p = run.plane;
  ctx.save();
  ctx.translate(px(p.x), py(p.z));
  ctx.rotate(p.yaw);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(5, 5); ctx.lineTo(-5, 5); ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawHud(ctx, run, opts = {}) {
  const nums = flightNumbers(run);
  if (!opts.cockpit) {
    headingRibbon(ctx, nums.hdg);
    ringChip(ctx, run);
  }
  if (!opts.cockpit) {
    tape(ctx, 'left', nums.spdKt, 20, 'SPD', 'KT');
    tape(ctx, 'right', nums.altFt, 100, 'ALT', 'FT');
    if (!opts.hideMinimap) minimap(ctx, run);
    bottomStrip(ctx, run, nums);
  }

  // Next-ring guide arrow.
  const ring = run.world.rings[run.nextRing];
  if (ring && opts.ringScreen) {
    const { x, y } = opts.ringScreen;
    const cx = VIEW_W / 2, cy = VIEW_H / 2 - 40;
    const ang = Math.atan2(y - cy, x - cx);
    const d = Math.hypot(x - cx, y - cy);
    if (d > 90) {
      const ax = cx + Math.cos(ang) * 120, ay = cy + Math.sin(ang) * 120;
      ctx.save();
      ctx.translate(ax, ay); ctx.rotate(ang);
      ctx.fillStyle = AMBER;
      ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-8, -9); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }

  // Score event flash.
  if (!opts.hideEvent && run.lastEvent && run.t - run.lastEventT < 2.2) {
    ctx.fillStyle = 'rgba(255,240,200,0.95)';
    ctx.font = '800 44px "Arial Narrow", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 8;
    ctx.fillText(run.lastEvent, VIEW_W / 2, 190);
    ctx.shadowBlur = 0;
  }

  // Weather chip.
  if (opts.cockpit) {
    // The cockpit frame carries its own gust line; chips would clip on the posts.
  } else if (run.weather.storm) {
    panel(ctx, VIEW_W - 268, 14, 252, 96, 0.66);
    ctx.fillStyle = CYAN;
    ctx.font = '700 18px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('GALE WALL — GUST', VIEW_W - 252, 42);
    ctx.fillStyle = PAPER;
    ctx.font = '800 52px "Arial Narrow", Arial, sans-serif';
    ctx.fillText(`${run.weather.gustKt} KT`, VIEW_W - 254, 94);
  } else if (opts.showWind) {
    panel(ctx, VIEW_W - 268, 14, 252, 96, 0.6);
    ctx.fillStyle = CYAN;
    ctx.font = '700 18px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('COAST WIND', VIEW_W - 252, 42);
    ctx.fillStyle = PAPER;
    ctx.font = '800 52px "Arial Narrow", Arial, sans-serif';
    ctx.fillText(`${run.weather.gustKt} KT`, VIEW_W - 254, 94);
  }
}

export function drawTitleBlock(ctx, run) {
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,244,220,0.97)';
  ctx.font = '900 108px "Arial Narrow", Arial, sans-serif';
  ctx.shadowColor = 'rgba(20,16,40,0.55)'; ctx.shadowBlur = 14;
  ctx.fillText('GALE COAST', 296, 196);
  ctx.shadowBlur = 0;
  ctx.fillStyle = AMBER;
  ctx.fillRect(302, 212, 540, 5);
  ctx.fillStyle = PAPER;
  ctx.font = '700 26px Arial, sans-serif';
  const w = run.world;
  ctx.fillText(`${w.rings.length} RINGS · ${w.landmarks.length} LANDMARKS · ${w.couriers.length} COURIERS · ${w.shifts.length} SHIFTS`, 302, 250);
  ctx.font = '600 20px Arial, sans-serif';
  ctx.fillStyle = 'rgba(230,240,250,0.9)';
  ctx.fillText('Thread the coast. Beat the gale. Land before dark.', 302, 280);
}

export function drawMissionBanner(ctx, run) {
  const next = Math.min(run.nextRing + 1, run.world.rings.length);
  const w = 760, x = (VIEW_W - w) / 2, y = 74;
  panel(ctx, x, y, w, 58, 0.7);
  ctx.fillStyle = PAPER;
  ctx.font = '800 30px "Arial Narrow", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`THREAD THE HARBOUR GATE — RING ${next} OF ${run.world.rings.length}`, VIEW_W / 2, y + 39);
}

export { INK, PAPER, AMBER, CYAN, panel };
