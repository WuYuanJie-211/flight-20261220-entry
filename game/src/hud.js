// GALE COAST — HUD: heading ribbon, tapes, bottom data strip, ring chips, banners, rival tags.
// Every number printed here is read from engine state at draw time.

import { VIEW_W, VIEW_H, projectPoint } from './project.js';
import { COURSE, courseCenterX } from './data.js';
import { livePos, rivalGap } from './engine.js';

const INK = 'rgba(16,22,34,0.72)';
const PAPER = '#f4f7fb';
const AMBER = '#ffb040';
const CYAN = '#7fe3ff';
const NAVY = 'rgba(11,26,46,0.85)';
const CREAM = '#f7e9c8';
const ORANGE = '#ff7a1a';

export function fmtInt(n) {
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function flightNumbers(run) {
  const p = run.plane;
  return {
    altFt: Math.max(0, Math.round(p.y * 3.28)),
    spdKt: Math.round(p.speed * 1.94),
    hdg: Math.round(((p.yaw * 180) / Math.PI + 360) % 360),
    score: run.ringScore,
    climbFpm: Math.round(Math.sin(p.pitch) * p.speed * 197),
  };
}

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(11,26,46,${alpha})`;
  ctx.strokeStyle = 'rgba(180,210,240,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); ctx.stroke();
}

function headingRibbon(ctx, hdg) {
  const w = 400, x = 440, y = 14, h = 46;
  panel(ctx, x, y, w, h, 0.62);
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 4, y + 3, w - 8, h - 6); ctx.clip();
  ctx.textAlign = 'center';
  for (let v = Math.floor((hdg - 55) / 5) * 5; v <= hdg + 55; v += 5) {
    const val = ((v % 360) + 360) % 360;
    const px = x + w / 2 + (v - hdg) * 3.6;
    const major = val % 30 === 0;
    ctx.strokeStyle = major ? PAPER : 'rgba(220,232,245,0.55)';
    ctx.lineWidth = major ? 2.4 : 1.2;
    ctx.beginPath(); ctx.moveTo(px, y + h - 6); ctx.lineTo(px, y + h - (major ? 18 : 12)); ctx.stroke();
    if (major) {
      const label = val === 0 ? 'N' : val === 90 ? 'E' : val === 180 ? 'S' : val === 270 ? 'W' : String(val / 10);
      ctx.fillStyle = PAPER;
      ctx.font = '700 26px Arial, sans-serif';
      ctx.fillText(label, px, y + 28);
    }
  }
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 8, y + h + 2); ctx.lineTo(x + w / 2 + 8, y + h + 2); ctx.lineTo(x + w / 2, y + h - 8);
  ctx.closePath(); ctx.fill();
}

// Tape geometry, exported so the headless check can prove the value chip never
// covers a tick label: tick labels live in the outer column, the chip on the
// inner side, joined by a leader line.
export function tapeLayout(side, value, step) {
  const y = 440, h = 260, cy = y + h / 2;
  const w = 132;
  const x = side === 'left' ? 10 : VIEW_W - 10 - w;
  const range = step * 6;
  const pxPerUnit = h / range;
  const base = Math.round(value / step) * step;
  const tickLabelRects = [];
  for (let v = base - step * 3; v <= base + step * 3; v += step) {
    const py = cy - (v - value) * pxPerUnit;
    if (py < y + 14 || py > y + h - 14) continue;
    tickLabelRects.push({
      v,
      rect: side === 'left'
        ? { x: x + 2, y: py - 13, w: 48, h: 26 }
        : { x: x + w - 50, y: py - 13, w: 48, h: 26 },
      py,
    });
  }
  const chipRect = side === 'left'
    ? { x: x + 62, y: cy - 24, w: 70, h: 48 }
    : { x: x, y: cy - 24, w: 70, h: 48 };
  return { x, y, w, h, cy, pxPerUnit, chipRect, tickLabelRects };
}

function tape(ctx, side, value, step, label) {
  const L = tapeLayout(side, value, step);
  ctx.font = '700 22px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(8,18,34,0.9)';
  ctx.lineWidth = 5;
  ctx.strokeText(label, L.x + L.w / 2, L.y - 10);
  ctx.fillStyle = PAPER;
  ctx.fillText(label, L.x + L.w / 2, L.y - 10);
  panel(ctx, L.x, L.y, L.w, L.h, 0.55);
  ctx.save();
  ctx.beginPath(); ctx.rect(L.x + 2, L.y + 2, L.w - 4, L.h - 4); ctx.clip();
  ctx.font = '700 26px Arial, sans-serif';
  for (const t of L.tickLabelRects) {
    ctx.strokeStyle = 'rgba(220,232,245,0.8)';
    ctx.lineWidth = 1.8;
    if (side === 'left') {
      ctx.beginPath(); ctx.moveTo(L.x + 52, t.py); ctx.lineTo(L.x + 60, t.py); ctx.stroke();
      ctx.fillStyle = PAPER;
      ctx.textAlign = 'right';
      ctx.fillText(String(Math.max(0, t.v)), L.x + 50, t.py + 9);
    } else {
      ctx.beginPath(); ctx.moveTo(L.x + L.w - 52, t.py); ctx.lineTo(L.x + L.w - 60, t.py); ctx.stroke();
      ctx.fillStyle = PAPER;
      ctx.textAlign = 'left';
      ctx.fillText(String(Math.max(0, t.v)), L.x + L.w - 50, t.py + 9);
    }
  }
  ctx.restore();
  // Value chip on the inner side with a leader to the centre tick row.
  const c = L.chipRect;
  ctx.strokeStyle = '#ff9e1f';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  if (side === 'left') { ctx.moveTo(L.x + 60, L.cy); ctx.lineTo(c.x, L.cy); }
  else { ctx.moveTo(L.x + L.w - 60, L.cy); ctx.lineTo(c.x + c.w, L.cy); }
  ctx.stroke();
  ctx.fillStyle = '#ff9e1f';
  ctx.beginPath(); ctx.roundRect(c.x, c.y, c.w, c.h, 7); ctx.fill();
  ctx.fillStyle = '#1c1408';
  ctx.font = '800 34px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, Math.round(value))), c.x + c.w / 2, c.y + c.h / 2 + 12);
}

function horizonBall(ctx, cx, cy, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll);
  const pitchPx = Math.max(-r, Math.min(r, plane.pitch * 60));
  ctx.fillStyle = '#3f7fbf';
  ctx.fillRect(-r, -r, r * 2, r + pitchPx);
  ctx.fillStyle = '#7a5c38';
  ctx.fillRect(-r, pitchPx, r * 2, r - pitchPx);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-r, pitchPx); ctx.lineTo(r, pitchPx); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(180,210,240,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = '#ffd76e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 16, cy); ctx.lineTo(cx - 5, cy); ctx.moveTo(cx + 5, cy); ctx.lineTo(cx + 16, cy);
  ctx.stroke();
  ctx.fillStyle = '#ffd76e';
  ctx.beginPath(); ctx.arc(cx, cy, 2.6, 0, Math.PI * 2); ctx.fill();
}

function bottomStrip(ctx, run, nums) {
  const h = 104, y0 = VIEW_H - h;
  ctx.fillStyle = 'rgba(10,16,28,0.82)';
  ctx.fillRect(0, y0, VIEW_W, h);
  ctx.fillStyle = 'rgba(255,176,64,0.9)';
  ctx.fillRect(0, y0, VIEW_W, 3);
  const wind = `${run.weather.gustKt} ${run.weather.windLabel}`;
  const cells = [
    ['ALT FT', String(nums.altFt), 0, 150],
    ['SPD KT', String(nums.spdKt), 150, 150],
    ['HDG', String(nums.hdg).padStart(3, '0'), 300, 140],
    ['SCORE', fmtInt(nums.score), 512, 200],
    ['FUEL %', String(Math.round(run.fuel)), 712, 120],
    ['T+', fmtTime(run.t), 832, 120],
    ['WIND', wind, 952, 170],
    ['POS', `${livePos(run)}/32`, 1122, 158],
  ];
  for (const [label, val, x, w] of cells) {
    ctx.fillStyle = 'rgba(160,195,230,0.95)';
    ctx.font = '700 22px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 18, y0 + 32);
    ctx.fillStyle = PAPER;
    ctx.font = '800 42px "Arial Narrow", Arial, sans-serif';
    ctx.fillText(val, x + 16, y0 + 86);
    if (x > 0) {
      ctx.strokeStyle = 'rgba(180,210,240,0.22)';
      ctx.beginPath(); ctx.moveTo(x, y0 + 14); ctx.lineTo(x, VIEW_H - 12); ctx.stroke();
    }
  }
  horizonBall(ctx, 476, y0 + 52, 30, run.plane);
}

export function drawCounterBlock(ctx, run, x, y) {
  panel(ctx, x, y, 208, 96, 0.72);
  ctx.fillStyle = PAPER;
  ctx.font = '800 30px "Arial Narrow", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`RINGS ${run.ringsPassed}/${run.world.rings.length}`, x + 16, y + 40);
  ctx.fillText(`SCORE ${fmtInt(run.ringScore)}`, x + 16, y + 80);
}

export function drawBanner(ctx, run, plate) {
  const a = run.lastAward;
  if (!a || run.t - run.lastEventT >= 2.2 || a.award <= 0) return;
  const { x, y, w, h, f1, f2 } = plate;
  panel(ctx, x, y, w, h, 0.82);
  ctx.fillStyle = ORANGE;
  ctx.fillRect(x, y, w, 4);
  ctx.textAlign = 'center';
  ctx.fillStyle = PAPER;
  ctx.font = `900 ${f1}px "Arial Narrow", Arial, sans-serif`;
  ctx.fillText(a.graze ? `RING ${a.n} GRAZE +${a.award}` : `RING ${a.n} +${a.award}`, x + w / 2, y + f1 + 14);
  ctx.fillStyle = 'rgba(220,232,246,0.95)';
  const breakdown = a.graze
    ? 'GRAZE — COMBO BLEEDS'
    : `BASE 400 · CENTRE ${a.centre} · COMBO ${a.combo}${a.mult > 1 ? ' · ×1.25' : ''}`;
  let bf = f2;
  ctx.font = `700 ${bf}px "Arial Narrow", Arial, sans-serif`;
  while (ctx.measureText(breakdown).width > w - 24 && bf > 22) {
    bf -= 1;
    ctx.font = `700 ${bf}px "Arial Narrow", Arial, sans-serif`;
  }
  ctx.fillText(breakdown, x + w / 2, y + f1 + f2 + 26);
}

function ringChips(ctx, cam, run) {
  const p = run.plane;
  const chips = [];
  for (let k = 0; k < 2; k++) {
    const ring = run.world.rings[run.nextRing + k];
    if (!ring) break;
    const c = projectPoint(cam, ring.x, ring.y, ring.z);
    if (!c) continue;
    const d = Math.round(Math.hypot(ring.x - p.x, ring.y - p.y, ring.z - p.z));
    chips.push({ ring, c, d, next: k === 0 });
  }
  const placed = [];
  for (const { ring, c, d, next } of chips) {
    const text = next ? `NEXT · RING ${ring.index + 1} · ${d} m` : `RING ${ring.index + 1} · ${d} m`;
    ctx.font = '800 26px Arial, sans-serif';
    const w = ctx.measureText(text).width + 28, h = 38;
    let x = next ? c.x - w / 2 : c.x + 20;
    let y = c.y - (next ? 92 : 76);
    x = Math.max(8, Math.min(VIEW_W - w - 8, x));
    y = Math.max(66, Math.min(650, y));
    for (const q of placed) {
      if (x < q.x + q.w && x + w > q.x && y < q.y + q.h && y + h > q.y) y = q.y + q.h + 6;
    }
    placed.push({ x, y, w, h });
    // Leader from chip to ring centre.
    ctx.strokeStyle = next ? 'rgba(255,200,61,0.9)' : 'rgba(244,228,193,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y + h);
    ctx.lineTo(c.x, c.y);
    ctx.stroke();
    ctx.fillStyle = next ? '#ffc83d' : NAVY;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill();
    ctx.fillStyle = next ? '#1c1408' : CREAM;
    ctx.textAlign = 'center';
    ctx.fillText(text, x + w / 2, y + 28);
  }
}

function coastChart(ctx, run) {
  const x = 38, y = 208, w = 230, h = 160;
  panel(ctx, x, y, w, h, 0.86);
  ctx.fillStyle = 'rgba(160,195,230,0.95)';
  ctx.font = '700 22px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('COAST CHART', x + 14, y + 28);
  const zMax = COURSE.endRunway.z1;
  const px = (wx) => x + w / 2 + wx * 0.11;
  const py = (wz) => y + h - 14 - (wz / zMax) * (h - 56);
  ctx.strokeStyle = 'rgba(127,227,255,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let z = 0; z <= zMax; z += 300) {
    const X = px(courseCenterX(z)), Y = py(z);
    if (z === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
  }
  ctx.stroke();
  for (const r of run.world.rings) {
    ctx.fillStyle = r.state === 'passed' ? '#5fe08c' : r.state === 'missed' ? '#8a6a6a'
      : r.index === run.nextRing ? AMBER : 'rgba(255,220,170,0.85)';
    ctx.beginPath(); ctx.arc(px(r.x), py(r.z), r.index === run.nextRing ? 3.6 : 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(px(COURSE.startRunway.x) - 5, py(130) - 2, 10, 4);
  ctx.fillRect(px(courseCenterX(11460)) - 5, py(11460) - 2, 10, 4);
  const p = run.plane;
  ctx.save();
  ctx.translate(px(p.x), py(p.z));
  ctx.rotate(p.yaw);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(5, 5); ctx.lineTo(-5, 5); ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawRivalTags(ctx, cam, run, rivals) {
  for (const c of rivals) {
    const p = projectPoint(cam, c.x, c.y, c.z);
    if (!p) continue;
    const gap = rivalGap(run, c);
    const first = c.name.split(' ')[0];
    const text = gap === null ? first : `${first} ${gap >= 0 ? '+' : '−'}${Math.abs(gap).toFixed(1)}s`;
    ctx.font = '800 26px Arial, sans-serif';
    const w = ctx.measureText(text).width + 30, h = 36;
    const x = Math.max(8, Math.min(VIEW_W - w - 8, p.x - w / 2));
    const y = Math.max(70, Math.min(640, p.y + 34));
    // Leader + orange chevron pointing up at the rival.
    ctx.strokeStyle = 'rgba(255,122,26,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(p.x, p.y + 8); ctx.stroke();
    ctx.fillStyle = ORANGE;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y + 6); ctx.lineTo(p.x - 8, p.y + 18); ctx.lineTo(p.x + 8, p.y + 18);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = NAVY;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(text, x + w / 2, y + 27);
  }
}

export function drawHud(ctx, run, opts = {}) {
  const nums = flightNumbers(run);
  headingRibbon(ctx, nums.hdg);
  drawCounterBlock(ctx, run, 272, 186);
  tape(ctx, 'left', nums.spdKt, 20, 'SPD KT');
  tape(ctx, 'right', nums.altFt, 100, 'ALT FT');
  if (opts.chart) coastChart(ctx, run);
  bottomStrip(ctx, run, nums);
  if (opts.cam) ringChips(ctx, opts.cam, run);

  // Next-ring guide arrow when the gate sits well off centre.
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

  if (!opts.hideBanner) {
    drawBanner(ctx, run, { x: 440, y: 104, w: 440, h: 84, f1: 34, f2: 28 });
  }
  if (opts.cam && opts.rivals) drawRivalTags(ctx, opts.cam, run, opts.rivals);
}

export function drawTitleBlock(ctx, run) {
  ctx.textAlign = 'left';
  ctx.fillStyle = CREAM;
  ctx.font = '900 60px "Arial Narrow", Arial, sans-serif';
  ctx.shadowColor = 'rgba(20,16,40,0.55)'; ctx.shadowBlur = 12;
  ctx.fillText('GALE COAST', 38, 71);
  ctx.shadowBlur = 0;
  ctx.fillStyle = ORANGE;
  ctx.fillRect(40, 84, 340, 5);
  const w = run.world;
  ctx.fillStyle = PAPER;
  ctx.font = '700 26px Arial, sans-serif';
  ctx.fillText(`${w.rings.length} RINGS · ${w.landmarks.length} LANDMARKS · ${w.couriers.length + 1} COURIERS · ${w.shifts.length} SHIFTS`, 38, 118);
  ctx.font = '600 22px Arial, sans-serif';
  ctx.fillStyle = 'rgba(230,240,250,0.92)';
  ctx.fillText('Thread the coast. Beat the gale. Land before dark.', 38, 148);
}

export { INK, PAPER, AMBER, CYAN, panel };
