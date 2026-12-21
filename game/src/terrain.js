// GALE COAST: CROSSWIND MAIL — perspective terrain mesh with field patchwork,
// coast roads, snow caps and animated surf; lit runways with approach lights
// and PAPI; 240 landmarks from lighthouse to trawler.

import { projectPoint, projectPointNear, hazeMix, mixColor, css, shadeColor, VIEW_W, VIEW_H } from './project.js';
import { COURSE, courseCenterX, makeRng } from './data.js';
import { sunDirection } from './sky.js';

const ROWS = 76;
const COLS = 64;

function cellHash(i, j) {
  let h = (i * 2654435761 ^ j * 40503) | 0;
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

const FIELD_COLORS = [
  [96, 156, 92], [120, 170, 90], [196, 170, 96], [150, 130, 90], [74, 116, 72], [170, 150, 80],
];

export function drawTerrain(ctx, cam, world, pal, t) {
  const sun = sunDirection(pal);
  const rows = [];
  for (let i = 0; i < ROWS; i++) {
    const f = i / (ROWS - 1);
    const dz = -20 + Math.pow(f, 1.8) * 6820;
    const z = cam.z + dz;
    const cx = courseCenterX(z);
    const spread = 1500 + dz * 0.55;
    const row = [];
    for (let j = 0; j <= COLS; j++) {
      const x = cx - spread + (j / COLS) * spread * 2;
      const h = world.heightAt(x, z);
      row.push({ x, z, h, p: projectPointNear(cam, x, Math.max(h, -0.4), z) });
    }
    rows.push(row);
  }

  // Back to front.
  for (let i = ROWS - 2; i >= 0; i--) {
    const near = rows[i], far = rows[i + 1];
    for (let j = 0; j < COLS; j++) {
      const a = near[j], b = near[j + 1], c = far[j + 1], d = far[j];
      if (!a.p || !b.p || !c.p || !d.p) continue;
      if (a.p.y < -80 && b.p.y < -80 && c.p.y < -80 && d.p.y < -80) continue;
      const hAvg = (a.h + b.h + c.h + d.h) / 4;
      const slope = Math.abs(b.h - a.h) + Math.abs(d.h - a.h);
      const depth = (a.p.depth + c.p.depth) / 2;
      let col;
      if (hAvg < 0.4) {
        // Sea: three depth bands, a sun glitter lane, drifting sparkle, and
        // animated surf bands where the bottom shoals toward the beach.
        const depthT = Math.min(1, Math.max(0, -hAvg / 16));
        col = mixColor(mixColor(pal.sea, [110, 150, 175], 0.32), pal.sea, depthT);
        const glitter = Math.max(0, 1 - Math.abs((a.x - cam.x) - Math.sin(pal.sunAz) * depth * 0.35) / (260 + depth * 0.2));
        const sparkle = cellHash(Math.floor(a.x / 13) + Math.floor(t * 2), Math.floor(a.z / 13));
        const shine = glitter * glitter * (0.55 + 0.45 * sparkle);
        col = mixColor(col, pal.seaHi, Math.min(0.85, shine));
        if (hAvg > -2.4) {
          const surf = 0.5 + 0.5 * Math.sin(hAvg * 4.2 - t * 1.9 + cellHash(j, i) * 2.2);
          col = mixColor(col, [246, 250, 252], 0.18 + surf * 0.42);
        }
      } else {
        // Land: field patchwork by block hash, coast road and town streets,
        // sand at the waterline, rock on cliffs, snow on the high ground.
        const block = cellHash(Math.floor(a.x / 210), Math.floor(a.z / 210));
        let base = pal.grass;
        if (hAvg < 2.6) base = pal.sand;
        else if (hAvg > 76 || slope > 24) base = pal.rock;
        else if (block < 0.55) base = mixColor(FIELD_COLORS[Math.floor(block * 10) % FIELD_COLORS.length], pal.grass, 0.25);
        else if (cellHash(j * 3, i * 7) < 0.18) base = pal.scrub;
        const roadX = courseCenterX(a.z) - 150;
        const onRoad = Math.abs(a.x - roadX) < 7 && hAvg > 1.5;
        const inHarbour = a.z > 8260 && a.z < 9080 && Math.abs(a.x - courseCenterX(a.z)) < 430;
        const onStreet = inHarbour && (Math.abs(((a.z % 95) + 95) % 95) < 3 || Math.abs(((a.x % 95) + 95) % 95) < 3);
        const nx = (a.h - b.h) * 0.055, nz = (a.h - d.h) * 0.055;
        const band = Math.min(0.22, Math.max(0, hAvg) * 0.0022);
        const light = 0.5 + (nx * sun.x + nz * sun.z + sun.y * 0.55) * 0.62 + band;
        col = shadeColor(base, Math.max(0.24, light));
        if (hAvg > 86) col = mixColor(col, [244, 248, 252], Math.min(0.9, (hAvg - 86) / 26));
        if (slope > 30) col = mixColor(col, [66, 58, 52], 0.35); // cliff shadow
        if (onRoad || onStreet) col = shadeColor([96, 98, 104], Math.max(0.3, light));
        if (hAvg >= 0.4 && hAvg < 1.8) col = mixColor(col, [248, 252, 252], 0.4); // wet foam edge
      }
      col = mixColor(col, pal.haze, hazeMix(depth) * 0.82);
      ctx.fillStyle = css(col);
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y); ctx.lineTo(c.p.x, c.p.y); ctx.lineTo(d.p.x, d.p.y);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawRunway(ctx, cam, pal, x, z0, z1, halfWidth, lit, t) {
  // Clamp the near end in front of the camera so a runway the camera sits over still draws.
  const zNear = Math.max(z0, cam.z + 5);
  if (zNear >= z1) return;
  const corners = [
    projectPoint(cam, x - halfWidth, 7.4, zNear), projectPoint(cam, x + halfWidth, 7.4, zNear),
    projectPoint(cam, x + halfWidth, 7.4, z1), projectPoint(cam, x - halfWidth, 7.4, z1),
  ];
  if (corners.some((c) => !c)) return;
  ctx.fillStyle = css(mixColor([52, 54, 58], pal.haze, hazeMix(corners[0].depth) * 0.7));
  ctx.beginPath();
  corners.forEach((c, i) => (i === 0 ? ctx.moveTo(c.x, c.y) : ctx.lineTo(c.x, c.y)));
  ctx.closePath(); ctx.fill();
  // Shoulder lines.
  ctx.strokeStyle = 'rgba(240,244,248,0.55)';
  ctx.lineWidth = 2;
  for (const sx of [-halfWidth + 1.5, halfWidth - 1.5]) {
    const p0 = projectPoint(cam, x + sx, 7.5, zNear), p1 = projectPoint(cam, x + sx, 7.5, z1);
    if (p0 && p1) { ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke(); }
  }
  // Threshold keys: six white bars across the approach end.
  for (let k = -2.5; k <= 2.5; k++) {
    const p0 = projectPoint(cam, x + k * 4.6, 7.55, z0 + 8);
    const p1 = projectPoint(cam, x + k * 4.6, 7.55, z0 + 26);
    if (!p0 || !p1) continue;
    ctx.strokeStyle = 'rgba(245,248,250,0.95)';
    ctx.lineWidth = Math.max(2, p0.scale * 1.6);
    ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
  }
  // Aiming-point markers and touchdown-zone pairs.
  ctx.fillStyle = 'rgba(245,248,250,0.9)';
  for (const [dz, len] of [[90, 30], [150, 16], [200, 16], [250, 16]]) {
    for (const sx of [-6, 6]) {
      const p0 = projectPoint(cam, x + sx, 7.55, z0 + dz);
      const p1 = projectPoint(cam, x + sx, 7.55, z0 + dz + len);
      if (!p0 || !p1) continue;
      ctx.strokeStyle = 'rgba(245,248,250,0.9)';
      ctx.lineWidth = Math.max(2, p0.scale * 1.8);
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
    }
  }
  // Centreline dashes.
  for (let z = z0 + 40; z < z1; z += 30) {
    const p = projectPoint(cam, x, 7.6, z);
    if (!p) continue;
    ctx.fillStyle = 'rgba(240,244,248,0.85)';
    ctx.fillRect(p.x - Math.max(1, p.scale * 0.5), p.y - Math.max(1, p.scale * 0.12), Math.max(2, p.scale), Math.max(2, p.scale * 0.24));
  }
  if (!lit) return;
  // 28 edge lights (14 per side) with glow.
  for (let i = 0; i < 14; i++) {
    const z = z0 + (i / 13) * (z1 - z0);
    for (const sx of [-halfWidth, halfWidth]) {
      const p = projectPoint(cam, x + sx, 8.4, z);
      if (!p) continue;
      ctx.fillStyle = 'rgba(255,214,120,0.95)';
      ctx.shadowColor = 'rgba(255,200,90,0.9)'; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2.2, Math.min(14, p.scale * 0.6)), 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    }
  }
  // Green threshold bar and red runway-end bar.
  for (let k = -3; k <= 3; k++) {
    const p = projectPoint(cam, x + k * 4.4, 8.2, z0 + 2);
    if (p) {
      ctx.fillStyle = 'rgba(90,255,150,0.95)';
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, Math.min(10, p.scale * 0.5)), 0, Math.PI * 2); ctx.fill();
    }
    const q = projectPoint(cam, x + k * 4.4, 8.2, z1 - 2);
    if (q) {
      ctx.fillStyle = 'rgba(255,90,80,0.95)';
      ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(2, Math.min(10, q.scale * 0.5)), 0, Math.PI * 2); ctx.fill();
    }
  }
  // PAPI: four boxes left of the aiming point, two white two red (on glidepath).
  for (let i = 0; i < 4; i++) {
    const p = projectPoint(cam, x - halfWidth - 7 - i * 3.2, 8.6, z0 + 120);
    if (!p) continue;
    const s = Math.max(3, Math.min(16, p.scale * 1.1));
    ctx.fillStyle = i < 2 ? 'rgba(255,250,240,0.98)' : 'rgba(255,70,60,0.98)';
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 10;
    ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
    ctx.shadowBlur = 0;
  }
  // Approach light bars leading to the threshold, with sequenced flashers.
  for (let i = 1; i <= 8; i++) {
    const z = z0 - i * 22;
    const p = projectPoint(cam, x, 8.0, z);
    if (!p) continue;
    const w = Math.max(3, p.scale * 5);
    ctx.fillStyle = 'rgba(255,240,200,0.9)';
    ctx.fillRect(p.x - w / 2, p.y - 1.5, w, 3);
    const seq = Math.floor(t * 2.2) % 8;
    if (i - 1 === seq) {
      ctx.fillStyle = 'rgba(255,255,255,0.98)';
      ctx.shadowColor = 'rgba(255,255,255,0.9)'; ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2.5, p.scale * 0.7), 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    }
  }
}

export function drawRunways(ctx, cam, pal, t = 0) {
  const lit = pal.night > 0.15;
  drawRunway(ctx, cam, pal, COURSE.startRunway.x, COURSE.startRunway.z0, COURSE.startRunway.z1, COURSE.startRunway.halfWidth, lit, t);
  drawRunway(ctx, cam, pal, courseCenterX(13880), COURSE.endRunway.z0, COURSE.endRunway.z1, COURSE.endRunway.halfWidth, lit, t);
}

// ---- landmarks ---------------------------------------------------------------

function box(ctx, p, w, h, colTop, colSide) {
  const x = p.x, y = p.y;
  ctx.fillStyle = css(colSide);
  ctx.fillRect(x - w / 2, y - h, w, h);
  ctx.fillStyle = css(colTop);
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y - h); ctx.lineTo(x, y - h - h * 0.28); ctx.lineTo(x + w / 2, y - h);
  ctx.closePath(); ctx.fill();
}

function pineTree(ctx, x, y, s, tint) {
  ctx.fillStyle = css(tint([34, 74, 46]));
  for (let i = 0; i < 3; i++) {
    const w = (7 - i * 1.8) * s, yy = y - i * 3.4 * s;
    ctx.beginPath();
    ctx.moveTo(x - w / 2, yy); ctx.lineTo(x, yy - 6 * s); ctx.lineTo(x + w / 2, yy);
    ctx.closePath(); ctx.fill();
  }
}

function drawLandmark(ctx, cam, lm, pal, t) {
  const groundY = Math.max(lm.y, 0);
  const p = projectPoint(cam, lm.x, groundY, lm.z);
  if (!p || p.x < -160 || p.x > VIEW_W + 160 || p.y < -90 || p.y > VIEW_H + 130) return;
  const s = p.scale * lm.s;
  const haze = hazeMix(p.depth);
  const lit = pal.night > 0.15;
  const tint = (c) => mixColor(c, pal.haze, haze * 0.75);
  switch (lm.type) {
    case 'lighthouse': {
      const h = 34 * s, w = 7 * s;
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = css(tint(i % 2 ? [196, 60, 52] : [240, 238, 232]));
        const ww = w * (1 - i * 0.1);
        ctx.fillRect(p.x - ww / 2, p.y - h * (i + 1) / 4, ww, h / 4);
      }
      ctx.fillStyle = css(tint([40, 42, 52]));
      ctx.fillRect(p.x - w * 0.42, p.y - h - 4 * s, w * 0.84, 4 * s);
      // Rotating twin beams at dusk and night.
      if (lit) {
        const ang = t * 0.7 + lm.phase;
        for (const dir of [1, -1]) {
          ctx.save();
          ctx.translate(p.x, p.y - h - 2 * s);
          ctx.rotate(Math.sin(ang) * 0.5 + (dir < 0 ? Math.PI : 0));
          const beam = ctx.createLinearGradient(0, 0, 110 * s, 0);
          beam.addColorStop(0, `rgba(255,240,180,${dir > 0 ? 0.5 : 0.22})`);
          beam.addColorStop(1, 'rgba(255,240,180,0)');
          ctx.fillStyle = beam;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(110 * s, -8 * s); ctx.lineTo(110 * s, 8 * s); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = 'rgba(255,246,200,0.95)';
        ctx.shadowColor = 'rgba(255,240,180,0.9)'; ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.arc(p.x, p.y - h - 2 * s, Math.max(1.6, 1.6 * s), 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
      }
      break;
    }
    case 'house': {
      const w = 13 * s, h = 8 * s;
      box(ctx, p, w, h, tint([150, 84, 62]), tint([232, 220, 196]));
      if (lit) {
        ctx.fillStyle = 'rgba(255,205,110,0.95)';
        const cols = 2 + (Math.floor(lm.phase * 10) % 3);
        for (let i = 0; i < cols; i++) {
          ctx.fillRect(p.x - w * 0.36 + i * w * 0.26, p.y - h * 0.74, Math.max(1.4, w * 0.14), Math.max(1.4, h * 0.28));
        }
        if (lm.phase > 3.4) ctx.fillRect(p.x - w * 0.2, p.y - h * 0.34, Math.max(1.4, w * 0.14), Math.max(1.4, h * 0.24));
      }
      break;
    }
    case 'church': {
      box(ctx, p, 12 * s, 10 * s, tint([90, 92, 110]), tint([238, 234, 224]));
      ctx.fillStyle = css(tint([70, 74, 92]));
      ctx.beginPath();
      ctx.moveTo(p.x - 2.4 * s, p.y - 10 * s); ctx.lineTo(p.x, p.y - 22 * s); ctx.lineTo(p.x + 2.4 * s, p.y - 10 * s);
      ctx.closePath(); ctx.fill();
      if (lit) {
        ctx.fillStyle = 'rgba(255,220,140,0.95)';
        ctx.fillRect(p.x - 1.1 * s, p.y - 8 * s, Math.max(1.6, 2.2 * s), Math.max(2, 4.5 * s));
      }
      break;
    }
    case 'tower': {
      // Airfield control tower: shaft, lit cab, rotating beacon.
      ctx.fillStyle = css(tint([200, 204, 210]));
      ctx.fillRect(p.x - 3.4 * s, p.y - 24 * s, 6.8 * s, 24 * s);
      ctx.fillStyle = css(tint([40, 48, 64]));
      ctx.fillRect(p.x - 5.4 * s, p.y - 29 * s, 10.8 * s, 5.4 * s);
      ctx.fillStyle = lit ? 'rgba(160,225,255,0.95)' : css(tint([140, 190, 220]));
      ctx.fillRect(p.x - 4.6 * s, p.y - 28.2 * s, 9.2 * s, 3.4 * s);
      ctx.fillStyle = css(tint([60, 64, 74]));
      ctx.fillRect(p.x - 5.8 * s, p.y - 30.6 * s, 11.6 * s, 1.8 * s);
      if (lit) {
        const blink = (t * 0.9 + lm.phase) % 1 < 0.5;
        ctx.fillStyle = blink ? 'rgba(140,255,170,0.98)' : 'rgba(255,255,255,0.9)';
        ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.arc(p.x, p.y - 31.6 * s, Math.max(1.6, 1.5 * s), 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
      }
      break;
    }
    case 'windsock': {
      ctx.strokeStyle = css(tint([90, 96, 106]));
      ctx.lineWidth = Math.max(1.2, 0.8 * s);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 13 * s); ctx.stroke();
      const droop = 0.35 + 0.3 * Math.sin(t * 1.7 + lm.phase);
      ctx.fillStyle = css(tint([255, 122, 26]));
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 13 * s);
      ctx.lineTo(p.x + 7 * s, p.y - 13 * s + droop * 4 * s);
      ctx.lineTo(p.x, p.y - 10.6 * s);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = css(tint([244, 228, 193]));
      ctx.beginPath();
      ctx.moveTo(p.x + 3.4 * s, p.y - 13 * s + droop * 1.9 * s);
      ctx.lineTo(p.x + 5.2 * s, p.y - 13 * s + droop * 3 * s);
      ctx.lineTo(p.x + 3.4 * s, p.y - 11.8 * s);
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'breakwater': {
      // Harbour breakwater: long low arm with a lit end post.
      const ang = lm.phase;
      const ex = p.x + Math.cos(ang) * 34 * s, ey = p.y + Math.sin(ang) * 5 * s;
      ctx.strokeStyle = css(tint([52, 56, 64]));
      ctx.lineWidth = Math.max(2, 2.6 * s);
      ctx.beginPath(); ctx.moveTo(p.x - Math.cos(ang) * 34 * s, p.y - Math.sin(ang) * 5 * s); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.strokeStyle = css(tint([110, 118, 128]));
      ctx.lineWidth = Math.max(1, 1.1 * s);
      ctx.beginPath(); ctx.moveTo(p.x - Math.cos(ang) * 34 * s, p.y - Math.sin(ang) * 5 * s - 1.6 * s); ctx.lineTo(ex, ey - 1.6 * s); ctx.stroke();
      ctx.fillStyle = css(tint([196, 60, 52]));
      ctx.fillRect(ex - 1.2 * s, ey - 7 * s, 2.4 * s, 7 * s);
      if (lit) {
        ctx.fillStyle = 'rgba(255,90,80,0.95)';
        ctx.beginPath(); ctx.arc(ex, ey - 8 * s, Math.max(1.4, 1.3 * s), 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'turbine': {
      ctx.strokeStyle = css(tint([226, 230, 234]));
      ctx.lineWidth = Math.max(1.4, 1.2 * s);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 22 * s); ctx.stroke();
      const a = t * 2.2 + lm.phase;
      ctx.lineWidth = Math.max(1.2, 0.9 * s);
      for (let i = 0; i < 3; i++) {
        const ang = a + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - 22 * s);
        ctx.lineTo(p.x + Math.cos(ang) * 10 * s, p.y - 22 * s + Math.sin(ang) * 10 * s);
        ctx.stroke();
      }
      if (lit) {
        ctx.fillStyle = 'rgba(255,90,80,0.9)';
        ctx.beginPath(); ctx.arc(p.x, p.y - 22 * s, Math.max(1.2, 1.0 * s), 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'pines': {
      // A cluster of five pines with a shared ground shadow.
      ctx.fillStyle = 'rgba(10,16,24,0.22)';
      ctx.beginPath(); ctx.ellipse(p.x + 3 * s, p.y + 1.2 * s, 13 * s, 2.6 * s, 0, 0, Math.PI * 2); ctx.fill();
      const offs = [[-8, 0.8], [-3.5, 1.05], [1, 0.9], [5, 1.15], [9, 0.75]];
      for (const [ox, os] of offs) pineTree(ctx, p.x + ox * s, p.y, s * os, tint);
      break;
    }
    case 'pine': {
      pineTree(ctx, p.x, p.y, s, tint);
      break;
    }
    case 'windmill': {
      ctx.fillStyle = css(tint([226, 222, 210]));
      ctx.beginPath();
      ctx.moveTo(p.x - 3.4 * s, p.y); ctx.lineTo(p.x - 1.6 * s, p.y - 15 * s);
      ctx.lineTo(p.x + 1.6 * s, p.y - 15 * s); ctx.lineTo(p.x + 3.4 * s, p.y);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = css(tint([70, 66, 60]));
      ctx.lineWidth = Math.max(1, 0.7 * s);
      const a = t * 1.6 + lm.phase;
      for (let i = 0; i < 4; i++) {
        const ang = a + (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - 15 * s);
        ctx.lineTo(p.x + Math.cos(ang) * 8 * s, p.y - 15 * s + Math.sin(ang) * 8 * s);
        ctx.stroke();
      }
      break;
    }
    case 'crane': {
      ctx.strokeStyle = css(tint([196, 120, 52]));
      ctx.lineWidth = Math.max(1.2, 1.1 * s);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 20 * s);
      ctx.lineTo(p.x + 15 * s, p.y - 20 * s); ctx.lineTo(p.x + 15 * s, p.y - 12 * s);
      ctx.stroke();
      ctx.fillStyle = css(tint([120, 130, 140]));
      ctx.fillRect(p.x + 12.6 * s, p.y - 12 * s, 4.6 * s, 3.4 * s);
      if (lit) {
        ctx.fillStyle = 'rgba(255,220,150,0.9)';
        ctx.beginPath(); ctx.arc(p.x, p.y - 20 * s, Math.max(1.2, 1.0 * s), 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'mast': {
      ctx.strokeStyle = css(tint([90, 96, 106]));
      ctx.lineWidth = Math.max(1, 0.6 * s);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 26 * s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(p.x - 4 * s, p.y - 20 * s); ctx.lineTo(p.x + 4 * s, p.y - 20 * s); ctx.stroke();
      if (lit) {
        ctx.fillStyle = 'rgba(255,90,80,0.95)';
        ctx.beginPath(); ctx.arc(p.x, p.y - 26 * s, Math.max(1.3, 1.1 * s), 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'hangar': {
      ctx.fillStyle = css(tint([150, 158, 166]));
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 11 * s, 7 * s, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = css(tint([60, 66, 74]));
      ctx.fillRect(p.x - 4.4 * s, p.y - 5.4 * s, 8.8 * s, 5.4 * s);
      if (lit) {
        ctx.fillStyle = 'rgba(255,214,120,0.5)';
        ctx.fillRect(p.x - 4.4 * s, p.y - 5.4 * s, 8.8 * s, 1.1 * s);
        ctx.fillStyle = 'rgba(255,205,110,0.95)';
        ctx.fillRect(p.x + 6 * s, p.y - 3.4 * s, Math.max(1.3, 1.8 * s), Math.max(1.3, 1.8 * s));
      }
      break;
    }
    case 'watertower': {
      ctx.strokeStyle = css(tint([110, 104, 96]));
      ctx.lineWidth = Math.max(1, 0.8 * s);
      ctx.beginPath();
      ctx.moveTo(p.x - 3 * s, p.y); ctx.lineTo(p.x - 2 * s, p.y - 13 * s);
      ctx.moveTo(p.x + 3 * s, p.y); ctx.lineTo(p.x + 2 * s, p.y - 13 * s);
      ctx.stroke();
      ctx.fillStyle = css(tint([176, 120, 84]));
      ctx.beginPath(); ctx.ellipse(p.x, p.y - 15 * s, 4.6 * s, 3 * s, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'silo': {
      ctx.fillStyle = css(tint([200, 204, 208]));
      ctx.fillRect(p.x - 2.6 * s, p.y - 13 * s, 5.2 * s, 13 * s);
      ctx.beginPath(); ctx.ellipse(p.x, p.y - 13 * s, 2.6 * s, 1.6 * s, 0, Math.PI, 0); ctx.fill();
      break;
    }
    case 'pier': {
      ctx.fillStyle = css(tint([38, 48, 66]));
      ctx.fillRect(p.x - 11 * s, p.y - 1.6 * s, 22 * s, 1.6 * s);
      ctx.fillStyle = css(tint([62, 74, 97]));
      ctx.fillRect(p.x - 11 * s, p.y - 2.4 * s, 22 * s, 0.9 * s);
      ctx.fillStyle = css(tint([26, 34, 48]));
      for (let i = -2; i <= 2; i++) ctx.fillRect(p.x + i * 5 * s, p.y - 1.6 * s, 1.2 * s, 3 * s);
      ctx.fillStyle = css(tint([127, 209, 255]));
      ctx.fillRect(p.x - 11 * s, p.y + 1.2 * s, 22 * s, Math.max(0.5, 0.35 * s));
      if (lit) {
        ctx.fillStyle = 'rgba(255,220,150,0.9)';
        for (const i of [-9, 0, 9]) {
          ctx.beginPath(); ctx.arc(p.x + i * s, p.y - 3.4 * s, Math.max(1.1, 0.9 * s), 0, Math.PI * 2); ctx.fill();
        }
      }
      break;
    }
    case 'beacon': {
      ctx.fillStyle = css(tint([220, 180, 60]));
      ctx.fillRect(p.x - 1.4 * s, p.y - 9 * s, 2.8 * s, 9 * s);
      if (lit) {
        ctx.fillStyle = 'rgba(255,240,170,0.95)';
        ctx.beginPath(); ctx.arc(p.x, p.y - 10 * s, Math.max(1.3, 1.2 * s), 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'trawler': {
      // Fishing trawler: hull, wheelhouse, mast, and a V-wake astern.
      ctx.strokeStyle = 'rgba(240,248,252,0.55)';
      ctx.lineWidth = Math.max(1, 0.7 * s);
      ctx.beginPath();
      ctx.moveTo(p.x - 4 * s, p.y + 1.6 * s); ctx.lineTo(p.x - 13 * s, p.y + 5 * s);
      ctx.moveTo(p.x - 4 * s, p.y + 1.6 * s); ctx.lineTo(p.x - 12 * s, p.y - 0.5 * s);
      ctx.stroke();
      ctx.fillStyle = css(tint([52, 84, 110]));
      ctx.beginPath();
      ctx.moveTo(p.x - 7 * s, p.y); ctx.lineTo(p.x + 7.5 * s, p.y); ctx.lineTo(p.x + 5 * s, p.y + 2.4 * s); ctx.lineTo(p.x - 5 * s, p.y + 2.4 * s);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = css(tint([238, 240, 242]));
      ctx.fillRect(p.x - 1 * s, p.y - 3.6 * s, 4.6 * s, 3.6 * s);
      ctx.strokeStyle = css(tint([90, 96, 106]));
      ctx.lineWidth = Math.max(1, 0.6 * s);
      ctx.beginPath(); ctx.moveTo(p.x - 3 * s, p.y); ctx.lineTo(p.x - 3 * s, p.y - 9 * s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(p.x - 3 * s, p.y - 9 * s); ctx.lineTo(p.x + 3.4 * s, p.y - 3.4 * s); ctx.stroke();
      if (lit) {
        ctx.fillStyle = 'rgba(255,220,150,0.95)';
        ctx.beginPath(); ctx.arc(p.x + 1.2 * s, p.y - 2 * s, Math.max(1.2, 1.0 * s), 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,90,80,0.9)';
        ctx.beginPath(); ctx.arc(p.x - 3 * s, p.y - 9 * s, Math.max(1.1, 0.9 * s), 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'boat': {
      ctx.fillStyle = css(tint([238, 240, 242]));
      ctx.beginPath();
      ctx.moveTo(p.x - 5 * s, p.y); ctx.lineTo(p.x + 5 * s, p.y); ctx.lineTo(p.x + 3 * s, p.y + 2 * s); ctx.lineTo(p.x - 3 * s, p.y + 2 * s);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 9 * s); ctx.lineTo(p.x + 4.4 * s, p.y - 1 * s);
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'buoy': {
      ctx.fillStyle = css(tint([216, 70, 56]));
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 2.2 * s, 1.6 * s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(p.x - 0.4 * s, p.y - 3.4 * s, 0.8 * s, 3 * s);
      if (lit && (t * 0.8 + lm.phase) % 1 < 0.4) {
        ctx.fillStyle = 'rgba(255,240,170,0.95)';
        ctx.beginPath(); ctx.arc(p.x, p.y - 4 * s, Math.max(1.2, 1.0 * s), 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    default:
      box(ctx, p, 10 * s, 7 * s, tint([140, 90, 70]), tint([226, 214, 190]));
  }
}

export function drawLandmarks(ctx, cam, world, pal, t) {
  const visible = [];
  for (const lm of world.landmarks) {
    const dz = lm.z - cam.z;
    if (dz < -120 || dz > 5200) continue;
    visible.push(lm);
  }
  visible.sort((a, b) => b.z - a.z);
  for (const lm of visible) drawLandmark(ctx, cam, lm, pal, t);
}

export { makeRng };
