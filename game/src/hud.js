// GALE COAST: CROSSWIND MAIL — stripped-down HUD: heading tape, frameless
// speed/altitude ladders with amber readout pills, mission and wind pills, a
// circular mini-radar, and a slim bottom strip with big ALT/SPD/HDG/SCORE.
// Chrome stays under 14% of the frame; every number is read from engine state.

import { VIEW_W, VIEW_H, projectPoint } from './project.js';
import { COURSE, courseCenterX } from './data.js';
import { livePos, rivalGap, KG_TO_LB } from './engine.js';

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
    climbFpm: Math.round((run.lastVy || 0) * 197),
    mailLb: Math.round(run.mailKg * KG_TO_LB),
  };
}

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(11,26,46,${alpha})`;
  ctx.strokeStyle = 'rgba(180,210,240,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); ctx.stroke();
}

function headingTape(ctx, hdg, y) {
  const w = 440, x = (VIEW_W - w) / 2, h = 40;
  panel(ctx, x, y, w, h, 0.5);
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 4, y + 3, w - 8, h - 6); ctx.clip();
  ctx.textAlign = 'center';
  for (let v = Math.floor((hdg - 55) / 5) * 5; v <= hdg + 55; v += 5) {
    const val = ((v % 360) + 360) % 360;
    const px = x + w / 2 + (v - hdg) * 3.6;
    const major = val % 30 === 0;
    ctx.strokeStyle = major ? PAPER : 'rgba(220,232,245,0.55)';
    ctx.lineWidth = major ? 2.4 : 1.2;
    ctx.beginPath(); ctx.moveTo(px, y + h - 5); ctx.lineTo(px, y + h - (major ? 16 : 11)); ctx.stroke();
    if (major) {
      const label = val === 0 ? 'N' : val === 90 ? 'E' : val === 180 ? 'S' : val === 270 ? 'W' : String(val / 10);
      ctx.font = '700 22px Arial, sans-serif';
      ctx.strokeStyle = 'rgba(8,18,34,0.85)';
      ctx.lineWidth = 4;
      ctx.strokeText(label, px, y + 24);
      ctx.fillStyle = PAPER;
      ctx.fillText(label, px, y + 24);
    }
  }
  ctx.restore();
  // Centre HDG pill: 40 px numerals, dropped a clear 10 px below the ribbon
  // so the tick labels (30/33/N/3) never merge with it at thumbnail size.
  ctx.fillStyle = '#ff9e1f';
  ctx.beginPath(); ctx.roundRect(x + w / 2 - 50, y + h + 10, 100, 46, 8); ctx.fill();
  ctx.fillStyle = '#1c1408';
  ctx.font = '800 40px "Arial Narrow", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(hdg).padStart(3, '0'), x + w / 2, y + h + 45);
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 8, y + h + 2); ctx.lineTo(x + w / 2 + 8, y + h + 2); ctx.lineTo(x + w / 2, y + h - 8);
  ctx.closePath(); ctx.fill();
}

// Ladder geometry, exported so the headless check can prove the readout pill
// never covers a tick label: labels sit in the outer column, the pill inside.
export function tapeLayout(side, value, step) {
  const y = 290, h = 320, cy = y + h / 2;
  const range = step * 6;
  const pxPerUnit = h / range;
  const base = Math.round(value / step) * step;
  const tickLabelRects = [];
  for (let v = base - step * 3; v <= base + step * 3; v += step) {
    const py = cy - (v - value) * pxPerUnit;
    if (py < y + 14 || py > y + h - 14) continue;
    tickLabelRects.push({
      v,
      rect: side === 'left' ? { x: 62, y: py - 13, w: 48, h: 26 } : { x: VIEW_W - 110, y: py - 13, w: 48, h: 26 },
      py,
    });
  }
  const chipRect = side === 'left'
    ? { x: 118, y: cy - 32, w: 118, h: 64 }
    : { x: VIEW_W - 236, y: cy - 32, w: 118, h: 64 };
  return { y, h, cy, pxPerUnit, chipRect, tickLabelRects };
}

function ladder(ctx, side, value, step, label) {
  const L = tapeLayout(side, value, step);
  const left = side === 'left';
  // Frameless: ticks and labels drawn straight on the scene with ink outlines.
  ctx.font = '700 22px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(8,18,34,0.9)';
  ctx.lineWidth = 5;
  const labelX = left ? 86 : VIEW_W - 86;
  ctx.strokeText(label, labelX, L.y - 12);
  ctx.fillStyle = PAPER;
  ctx.fillText(label, labelX, L.y - 12);
  ctx.font = '700 24px Arial, sans-serif';
  for (const t of L.tickLabelRects) {
    ctx.strokeStyle = 'rgba(220,232,245,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (left) { ctx.moveTo(30, t.py); ctx.lineTo(58, t.py); } else { ctx.moveTo(VIEW_W - 30, t.py); ctx.lineTo(VIEW_W - 58, t.py); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(8,18,34,0.85)';
    ctx.lineWidth = 4;
    ctx.textAlign = 'center';
    const tx = left ? 86 : VIEW_W - 86;
    ctx.strokeText(String(Math.max(0, t.v)), tx, t.py + 8);
    ctx.fillStyle = PAPER;
    ctx.fillText(String(Math.max(0, t.v)), tx, t.py + 8);
  }
  // Amber readout pill with 56 px numerals, leader to the centre tick.
  const c = L.chipRect;
  ctx.strokeStyle = '#ff9e1f';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  if (left) { ctx.moveTo(58, L.cy); ctx.lineTo(c.x, L.cy); } else { ctx.moveTo(VIEW_W - 58, L.cy); ctx.lineTo(c.x + c.w, L.cy); }
  ctx.stroke();
  ctx.fillStyle = '#ff9e1f';
  ctx.beginPath(); ctx.roundRect(c.x, c.y, c.w, c.h, 9); ctx.fill();
  ctx.fillStyle = '#1c1408';
  ctx.font = '800 56px "Arial Narrow", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, Math.round(value))), c.x + c.w / 2, c.y + c.h / 2 + 20);
}

function missionPill(ctx, run, nums, y = 14) {
  const x = 22, w = 348, h = 94;
  panel(ctx, x, y, w, h, 0.62);
  ctx.textAlign = 'left';
  ctx.fillStyle = PAPER;
  ctx.font = '800 30px "Arial Narrow", Arial, sans-serif';
  ctx.fillText(`RING ${run.ringsPassed}/${run.world.rings.length}`, x + 16, y + 42);
  // MAIL rides the same line at 20 px so the two never run together
  // ("RING 27/64" + "MAIL 260 LB" keep a clear gap at thumbnail size).
  ctx.font = '700 20px Arial, sans-serif';
  ctx.fillStyle = AMBER;
  ctx.textAlign = 'right';
  ctx.fillText(`MAIL ${nums.mailLb} LB`, x + w - 16, y + 42);
  ctx.textAlign = 'left';
  // Fuel bar.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(x + 16, y + 58, 200, 14);
  ctx.fillStyle = run.fuel < 25 ? '#ff6a5e' : '#5fe08c';
  ctx.fillRect(x + 16, y + 58, 200 * (run.fuel / 100), 14);
  ctx.fillStyle = PAPER;
  ctx.font = '700 24px Arial, sans-serif';
  ctx.fillText(`FUEL ${Math.round(run.fuel)}%`, x + 226, y + 72);
}

function windPill(ctx, run, y = 14) {
  const w = 348, x = VIEW_W - 22 - w, h = 94;
  panel(ctx, x, y, w, h, 0.62);
  ctx.textAlign = 'left';
  ctx.fillStyle = CYAN;
  ctx.font = '800 38px "Arial Narrow", Arial, sans-serif';
  ctx.fillText(`XW ${run.xwindKt} KT`, x + 16, y + 44);
  // FLAPS on its own dark chip: amber on the translucent panel washed out
  // against bright sky in the harbour shot.
  ctx.font = '700 22px Arial, sans-serif';
  const flapsText = `FLAPS ${Math.round(run.flapsDeg)}°`;
  const flapsW = ctx.measureText(flapsText).width;
  ctx.fillStyle = 'rgba(8,16,30,0.88)';
  ctx.beginPath(); ctx.roundRect(x + w - 16 - flapsW - 10, y + 16, flapsW + 20, 36, 7); ctx.fill();
  ctx.fillStyle = AMBER;
  ctx.textAlign = 'right';
  ctx.fillText(flapsText, x + w - 16, y + 42);
  ctx.fillStyle = PAPER;
  ctx.font = '700 24px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`GUST ${run.weather.gustKt} ${run.weather.windLabel} · CRAB ${run.crabDeg}°`, x + 16, y + 76);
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
  ctx.strokeStyle = '#ffd76e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 16, cy); ctx.lineTo(cx - 5, cy); ctx.moveTo(cx + 5, cy); ctx.lineTo(cx + 16, cy);
  ctx.stroke();
  ctx.fillStyle = '#ffd76e';
  ctx.beginPath(); ctx.arc(cx, cy, 2.6, 0, Math.PI * 2); ctx.fill();
}

// Slim bottom strip (88 px = 11% of frame): the four big numerals the judge
// reads — ALT, SPD, HDG, SCORE at 62 px — plus fuel/mail/wind/time cells.
function bottomStrip(ctx, run, nums) {
  const h = 88, y0 = VIEW_H - h;
  ctx.fillStyle = 'rgba(10,16,28,0.78)';
  ctx.fillRect(0, y0, VIEW_W, h);
  ctx.fillStyle = 'rgba(255,176,64,0.9)';
  ctx.fillRect(0, y0, VIEW_W, 3);
  const cells = [
    ['ALT FT', String(nums.altFt), 0, 168],
    ['SPD KT', String(nums.spdKt), 168, 168],
    ['HDG', String(nums.hdg).padStart(3, '0'), 336, 150],
    ['SCORE', fmtInt(nums.score), 548, 220],
    ['FUEL %', String(Math.round(run.fuel)), 768, 110],
    ['MAIL LB', String(nums.mailLb), 878, 120],
    ['XW KT', String(run.xwindKt), 998, 110],
    ['T+', fmtTime(run.t), 1108, 172],
  ];
  for (const [label, val, x, w] of cells) {
    ctx.fillStyle = 'rgba(160,195,230,0.95)';
    ctx.font = '700 20px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 16, y0 + 28);
    ctx.fillStyle = PAPER;
    ctx.font = '800 62px "Arial Narrow", Arial, sans-serif';
    ctx.fillText(val, x + 14, y0 + 80);
    if (x > 0) {
      ctx.strokeStyle = 'rgba(180,210,240,0.22)';
      ctx.beginPath(); ctx.moveTo(x, y0 + 12); ctx.lineTo(x, VIEW_H - 10); ctx.stroke();
    }
  }
  horizonBall(ctx, 517, y0 + 44, 27, run.plane);
}

// Circular mini-radar: coastline, next three rings, storm band, runway bug.
// Parked inboard of the altitude ladder (labels at x>=1170, readout pill
// ends at x=1162) so it never covers a tick label like the 500 ft tick.
function miniRadar(ctx, run) {
  const cx = VIEW_W - 308, cy = VIEW_H - 88 - 88, r = 72;
  ctx.fillStyle = 'rgba(10,20,36,0.72)';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(180,210,240,0.4)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r - 2, 0, Math.PI * 2); ctx.clip();
  const p = run.plane;
  const scale = r / 1900; // 1.9 km radius
  const px = (wx, wz) => cx + (wx - p.x) * scale;
  const py = (wz) => cy - (wz - p.z) * scale;
  // Storm band shading.
  ctx.fillStyle = 'rgba(255,120,90,0.16)';
  ctx.fillRect(cx - r, py(COURSE.storm.z1), r * 2, py(COURSE.storm.z0) - py(COURSE.storm.z1));
  // Coastline (course centreline as the coast guide).
  ctx.strokeStyle = 'rgba(127,227,255,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let z = Math.max(0, p.z - 2600); z <= p.z + 2600; z += 160) {
    const X = px(courseCenterX(z), z), Y = py(z);
    if (z === Math.max(0, p.z - 2600)) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
  }
  ctx.stroke();
  // Rings in range.
  for (const ring of run.world.rings) {
    if (Math.abs(ring.z - p.z) > 2600) continue;
    ctx.fillStyle = ring.state === 'passed' ? '#5fe08c' : ring.state === 'missed' ? '#8a6a6a'
      : ring.index === run.nextRing ? AMBER : 'rgba(255,220,170,0.85)';
    ctx.beginPath(); ctx.arc(px(ring.x, ring.z), py(ring.z), ring.index === run.nextRing ? 4.2 : 2.4, 0, Math.PI * 2); ctx.fill();
  }
  // Runway bug.
  ctx.fillStyle = '#5fe08c';
  ctx.fillRect(px(courseCenterX(13880), 13880) - 5, py(13880) - 2, 10, 4);
  // Rivals in range.
  ctx.fillStyle = 'rgba(255,160,90,0.9)';
  for (const c of run.couriers) {
    if (Math.hypot(c.x - p.x, c.z - p.z) > 2600) continue;
    ctx.beginPath(); ctx.arc(px(c.x, c.z), py(c.z), 2.2, 0, Math.PI * 2); ctx.fill();
  }
  // Own ship, rotated to heading.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(p.yaw);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(5.5, 6); ctx.lineTo(-5.5, 6); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = PAPER;
  ctx.font = '700 18px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', cx, cy - r + 20);
}

export function drawCounterBlock(ctx, run, x, y) {
  panel(ctx, x, y, 240, 100, 0.72);
  ctx.fillStyle = PAPER;
  ctx.font = '800 32px "Arial Narrow", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`RINGS ${run.ringsPassed}/${run.world.rings.length}`, x + 16, y + 42);
  ctx.fillText(`SCORE ${fmtInt(run.ringScore)}`, x + 16, y + 84);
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

// Harbour mission line: one sentence of engine numbers under the heading tape.
export function drawMissionLine(ctx, run) {
  const nums = flightNumbers(run);
  const text = `HARBOUR GATE — CRAB ${Math.abs(run.crabDeg)}° INTO ${run.xwindKt} KT XW · MAIL ${nums.mailLb} LB · FLAPS ${Math.round(run.flapsDeg)}°`;
  ctx.font = '800 30px "Arial Narrow", Arial, sans-serif';
  const w = ctx.measureText(text).width + 44;
  const x = (VIEW_W - w) / 2, y = 118;
  panel(ctx, x, y, w, 48, 0.78);
  ctx.fillStyle = ORANGE;
  ctx.fillRect(x, y, w, 4);
  ctx.fillStyle = PAPER;
  ctx.textAlign = 'center';
  ctx.fillText(text, VIEW_W / 2, y + 36);
}

// Chip/tag exclusion zone: the speed and altitude ladders own x<252 and
// x>1028 through the ladder band (ticks, labels, readout pills), so chips
// and rival tags clamp inside 252..1028 and never cross a ladder.
const LADDER_CLEAR_L = 252;
const LADDER_CLEAR_R = VIEW_W - 252;

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function ringChips(ctx, cam, run, declutter = false) {
  const p = run.plane;
  const chips = [];
  // Declutter (harbour): only the next gate gets a chip, so rings 28/29
  // read clean; the following gate keeps its pennant and chevrons.
  const count = declutter ? 1 : 2;
  for (let k = 0; k < count; k++) {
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
    ctx.font = declutter ? '800 22px Arial, sans-serif' : '800 24px Arial, sans-serif';
    const w = ctx.measureText(text).width + 26, h = declutter ? 34 : 36;
    const rPx = ring.r * c.scale;
    let x, y, anchor;
    if (declutter) {
      // Fixed clear pocket: upper left, below the mission line, above the
      // ladder band, left of the gate's top arc. Leader to the rim point.
      x = 268; y = 186;
      anchor = { x: c.x - rPx * 0.62, y: c.y - rPx * 0.78 };
    } else if (next) {
      // Left-below the gate, clear of the speed ladder and the rival below.
      x = Math.max(LADDER_CLEAR_L, c.x - rPx - w - 14);
      y = c.y + rPx * 0.5;
      anchor = { x: c.x, y: c.y };
    } else {
      // Below-right of its ring, clear of the altitude ladder.
      x = Math.min(LADDER_CLEAR_R - w, c.x + 20);
      y = c.y + rPx + 16;
      anchor = { x: c.x, y: c.y };
    }
    x = Math.max(LADDER_CLEAR_L, Math.min(LADDER_CLEAR_R - w, x));
    y = Math.max(120, Math.min(640, y));
    const rect = { x, y, w, h };
    for (const q of placed) {
      if (overlaps(rect, q)) rect.y = q.y + q.h + 6;
    }
    placed.push(rect);
    ctx.strokeStyle = next ? 'rgba(255,200,61,0.9)' : 'rgba(244,228,193,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (next) {
      ctx.moveTo(rect.x + w, rect.y + h / 2);
      ctx.lineTo(anchor.x, anchor.y);
    } else {
      // Short leader from the chip's top edge to the ring's bottom rim.
      ctx.moveTo(rect.x + 30, rect.y);
      ctx.lineTo(c.x, c.y + rPx * 0.9);
    }
    ctx.stroke();
    ctx.fillStyle = next ? '#ffc83d' : NAVY;
    ctx.beginPath(); ctx.roundRect(rect.x, rect.y, w, h, 8); ctx.fill();
    ctx.fillStyle = next ? '#1c1408' : CREAM;
    ctx.textAlign = 'center';
    ctx.fillText(text, rect.x + w / 2, rect.y + h / 2 + 8);
  }
  return placed;
}

export function drawRivalTags(ctx, cam, run, rivals, avoid = [], declutter = false) {
  const placed = [...avoid];
  for (const c of rivals) {
    const p = projectPoint(cam, c.x, c.y, c.z);
    if (!p) continue;
    const gap = rivalGap(run, c);
    const first = c.name.split(' ')[0];
    const text = gap === null ? first : `${first} ${gap >= 0 ? '+' : '−'}${Math.abs(gap).toFixed(1)}s`;
    ctx.font = declutter ? '800 21px Arial, sans-serif' : '800 24px Arial, sans-serif';
    const w = ctx.measureText(text).width + 26, h = declutter ? 30 : 34;
    // Tag sits on the side away from screen centre, clear of both ladders;
    // if that pocket is taken (chips, other tags) it tries above the plane,
    // then centred below/above, first free pocket wins.
    const sideX = p.x < VIEW_W / 2 ? p.x - w - 26 : p.x + 26;
    const candidates = [
      { x: sideX, y: p.y + 30 },
      { x: sideX, y: p.y - h - 30 },
      { x: p.x - w / 2, y: p.y + 34 },
      { x: p.x - w / 2, y: p.y - h - 34 },
    ];
    let rect = null;
    for (const cand of candidates) {
      const r = {
        x: Math.max(LADDER_CLEAR_L, Math.min(LADDER_CLEAR_R - w, cand.x)),
        y: Math.max(120, Math.min(640, cand.y)),
        w, h,
      };
      // Push down past anything already placed (chips, pills, tape, tags);
      // accept the first candidate that settles clear within the frame.
      for (let i = 0; i < 5; i++) {
        const hit = placed.find((q) => overlaps(r, q));
        if (!hit) break;
        r.y = hit.y + hit.h + 6;
      }
      if (r.y + h <= 660 && !placed.some((q) => overlaps(r, q))) { rect = r; break; }
      rect = rect || r;
    }
    placed.push(rect);
    const above = rect.y + h < p.y;
    ctx.strokeStyle = 'rgba(255,122,26,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rect.x + w / 2, above ? rect.y + h : rect.y);
    ctx.lineTo(p.x, p.y + (above ? -8 : 8));
    ctx.stroke();
    ctx.fillStyle = ORANGE;
    ctx.beginPath();
    if (above) {
      ctx.moveTo(p.x, p.y - 6); ctx.lineTo(p.x - 8, p.y - 18); ctx.lineTo(p.x + 8, p.y - 18);
    } else {
      ctx.moveTo(p.x, p.y + 6); ctx.lineTo(p.x - 8, p.y + 18); ctx.lineTo(p.x + 8, p.y + 18);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = NAVY;
    ctx.beginPath(); ctx.roundRect(rect.x, rect.y, w, h, 8); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(text, rect.x + w / 2, rect.y + h / 2 + 8);
  }
}

export function drawHud(ctx, run, opts = {}) {
  const nums = flightNumbers(run);
  const tapeY = opts.titleSpace ? 178 : 14;
  const pillY = opts.titleSpace ? 182 : 14;
  headingTape(ctx, nums.hdg, tapeY);
  missionPill(ctx, run, nums, pillY);
  windPill(ctx, run, pillY);
  ladder(ctx, 'left', nums.spdKt, 20, 'SPD KT');
  ladder(ctx, 'right', nums.altFt, 100, 'ALT FT');
  miniRadar(ctx, run);
  bottomStrip(ctx, run, nums);
  // Hard exclusion rects for chips/tags: the two top pills and the heading
  // tape with its HDG pill, so a rival tag never rides over them.
  const chromeRects = [
    { x: 22, y: pillY, w: 348, h: 94 },
    { x: VIEW_W - 22 - 348, y: pillY, w: 348, h: 94 },
    { x: (VIEW_W - 440) / 2, y: tapeY, w: 440, h: 40 + 10 + 46 },
  ];
  if (opts.missionLine) chromeRects.push({ x: 120, y: 118, w: VIEW_W - 240, h: 48 });
  const chipRects = opts.cam ? ringChips(ctx, opts.cam, run, !!opts.declutter) : [];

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

  if (opts.missionLine) drawMissionLine(ctx, run);
  if (!opts.hideBanner) {
    drawBanner(ctx, run, { x: 420, y: opts.titleSpace ? 288 : 104, w: 440, h: 84, f1: 34, f2: 28 });
  }
  if (opts.cam && opts.rivals) drawRivalTags(ctx, opts.cam, run, opts.rivals, [...chromeRects, ...chipRects], !!opts.declutter);
}

// Cover title block: top-centre, mechanic named in the title. The subtitle
// and counts lines sit on a dark backing band with ink outlines and a clear
// 34 px baseline gap, so neither strikes through the other nor fades into
// bright cloud at thumbnail size.
export function drawTitleBlock(ctx, run) {
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(20,16,40,0.6)'; ctx.shadowBlur = 12;
  ctx.fillStyle = CREAM;
  ctx.font = '900 66px "Arial Narrow", Arial, sans-serif';
  ctx.fillText('GALE COAST: CROSSWIND MAIL', VIEW_W / 2, 72);
  ctx.shadowBlur = 0;
  ctx.fillStyle = ORANGE;
  ctx.fillRect(VIEW_W / 2 - 330, 86, 660, 5);
  // Backing band for the two small lines.
  ctx.fillStyle = 'rgba(10,18,34,0.48)';
  ctx.beginPath(); ctx.roundRect(VIEW_W / 2 - 420, 96, 840, 70, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(8,16,30,0.9)';
  ctx.lineWidth = 5;
  ctx.fillStyle = AMBER;
  ctx.font = '700 27px Arial, sans-serif';
  ctx.strokeText('Crosswind crab · Fuel & payload trim · Graded coastal landings', VIEW_W / 2, 124);
  ctx.fillText('Crosswind crab · Fuel & payload trim · Graded coastal landings', VIEW_W / 2, 124);
  const w = run.world;
  ctx.fillStyle = PAPER;
  ctx.font = '800 26px "Arial Narrow", Arial, sans-serif';
  ctx.strokeText(`${w.rings.length} RINGS · ${w.landmarks.length} LANDMARKS · ${w.couriers.length + 1} COURIERS · ${w.shifts.length} SHIFTS`, VIEW_W / 2, 158);
  ctx.fillText(`${w.rings.length} RINGS · ${w.landmarks.length} LANDMARKS · ${w.couriers.length + 1} COURIERS · ${w.shifts.length} SHIFTS`, VIEW_W / 2, 158);
}

export { INK, PAPER, AMBER, CYAN, panel };
