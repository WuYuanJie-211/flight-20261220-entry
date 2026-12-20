// GALE COAST — perspective terrain mesh, sea specular, coastline foam, landmarks, runways.

import { projectPoint, hazeMix, mixColor, css, shadeColor, VIEW_W, VIEW_H } from './project.js';
import { COURSE, courseCenterX, makeRng } from './data.js';
import { sunDirection } from './sky.js';

const ROWS = 46;
const COLS = 42;

function cellHash(i, j) {
  let h = (i * 2654435761 ^ j * 40503) | 0;
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

export function drawTerrain(ctx, cam, world, pal, t) {
  const sun = sunDirection(pal);
  const rows = [];
  for (let i = 0; i < ROWS; i++) {
    const f = i / (ROWS - 1);
    const dz = -60 + Math.pow(f, 1.65) * 6800;
    const z = cam.z + dz;
    const cx = courseCenterX(z);
    const spread = 1500 + dz * 0.55;
    const row = [];
    for (let j = 0; j <= COLS; j++) {
      const x = cx - spread + (j / COLS) * spread * 2;
      const h = world.heightAt(x, z);
      row.push({ x, z, h, p: projectPoint(cam, x, Math.max(h, -0.4), z) });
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
        // Sea: depth-tinted, with a sun glitter lane and drifting sparkle.
        const depthT = Math.min(1, Math.max(0, -hAvg / 16));
        col = mixColor(mixColor(pal.sea, [110, 150, 175], 0.32), pal.sea, depthT);
        const glitter = Math.max(0, 1 - Math.abs((a.x - cam.x) - Math.sin(pal.sunAz) * depth * 0.35) / (260 + depth * 0.2));
        const sparkle = cellHash(Math.floor(a.x / 26) + Math.floor(t * 2), Math.floor(a.z / 26));
        const shine = glitter * glitter * (0.35 + 0.65 * sparkle);
        col = mixColor(col, pal.seaHi, Math.min(0.85, shine));
        if (hAvg > -1.6) col = mixColor(col, [245, 250, 252], 0.35 + 0.4 * cellHash(j, i)); // foam fringe
      } else {
        let base = pal.grass;
        if (hAvg < 2.6) base = pal.sand;
        else if (hAvg > 76 || slope > 24) base = pal.rock;
        else if (cellHash(j * 3, i * 7) < 0.18) base = pal.scrub;
        // Per-polygon light: face normal from the height gradient dotted with the sun,
        // plus a height band so slopes read as shaded relief, not flat fill.
        const nx = (a.h - b.h) * 0.055, nz = (a.h - d.h) * 0.055;
        const band = Math.min(0.22, Math.max(0, hAvg) * 0.0022);
        const light = 0.5 + (nx * sun.x + nz * sun.z + sun.y * 0.55) * 0.62 + band;
        col = shadeColor(base, Math.max(0.24, light));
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

function drawRunway(ctx, cam, pal, x, z0, z1, halfWidth, lit) {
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
  // Centreline dashes and edge lights.
  for (let z = z0 + 14; z < z1; z += 30) {
    const p = projectPoint(cam, x, 7.6, z);
    if (!p) continue;
    ctx.fillStyle = 'rgba(240,244,248,0.85)';
    ctx.fillRect(p.x - Math.max(1, p.scale * 0.5), p.y - Math.max(1, p.scale * 0.12), Math.max(2, p.scale), Math.max(2, p.scale * 0.24));
  }
  if (lit) {
    for (let z = z0; z <= z1; z += 34) {
      for (const sx of [-halfWidth, halfWidth]) {
        const p = projectPoint(cam, x + sx, 8.4, z);
        if (!p) continue;
        ctx.fillStyle = 'rgba(255,214,120,0.95)';
        ctx.shadowColor = 'rgba(255,200,90,0.9)'; ctx.shadowBlur = 14;
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2.2, Math.min(14, p.scale * 0.6)), 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
      }
    }
  }
}

export function drawRunways(ctx, cam, pal) {
  const lit = pal.night > 0.15;
  drawRunway(ctx, cam, pal, COURSE.startRunway.x, COURSE.startRunway.z0, COURSE.startRunway.z1, COURSE.startRunway.halfWidth, lit);
  drawRunway(ctx, cam, pal, courseCenterX(11460), COURSE.endRunway.z0, COURSE.endRunway.z1, COURSE.endRunway.halfWidth, lit);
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

function drawLandmark(ctx, cam, lm, pal, t) {
  const groundY = Math.max(lm.y, 0);
  const p = projectPoint(cam, lm.x, groundY, lm.z);
  if (!p || p.x < -140 || p.x > VIEW_W + 140 || p.y < -80 || p.y > VIEW_H + 120) return;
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
      // Rotating beam at dusk and night.
      if (lit) {
        const ang = t * 0.7 + lm.phase;
        ctx.save();
        ctx.translate(p.x, p.y - h - 2 * s);
        ctx.rotate(Math.sin(ang) * 0.5);
        const beam = ctx.createLinearGradient(0, 0, 90 * s, 0);
        beam.addColorStop(0, 'rgba(255,240,180,0.5)');
        beam.addColorStop(1, 'rgba(255,240,180,0)');
        ctx.fillStyle = beam;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(90 * s, -7 * s); ctx.lineTo(90 * s, 7 * s); ctx.closePath(); ctx.fill();
        ctx.restore();
        ctx.fillStyle = 'rgba(255,246,200,0.95)';
        ctx.beginPath(); ctx.arc(p.x, p.y - h - 2 * s, Math.max(1.6, 1.6 * s), 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'house': {
      const w = 13 * s, h = 8 * s;
      box(ctx, p, w, h, tint([150, 84, 62]), tint([232, 220, 196]));
      if (lit) {
        ctx.fillStyle = 'rgba(255,205,110,0.95)';
        ctx.fillRect(p.x - w * 0.28, p.y - h * 0.72, Math.max(1.4, w * 0.16), Math.max(1.4, h * 0.3));
        ctx.fillRect(p.x + w * 0.1, p.y - h * 0.72, Math.max(1.4, w * 0.16), Math.max(1.4, h * 0.3));
      }
      break;
    }
    case 'church': {
      box(ctx, p, 12 * s, 10 * s, tint([90, 92, 110]), tint([238, 234, 224]));
      ctx.fillStyle = css(tint([70, 74, 92]));
      ctx.beginPath();
      ctx.moveTo(p.x - 2.4 * s, p.y - 10 * s); ctx.lineTo(p.x, p.y - 22 * s); ctx.lineTo(p.x + 2.4 * s, p.y - 10 * s);
      ctx.closePath(); ctx.fill();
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
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 10 * s, 6.4 * s, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = css(tint([60, 66, 74]));
      ctx.fillRect(p.x - 4 * s, p.y - 5 * s, 8 * s, 5 * s);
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
      // Harbour pier: lit deck top, dark posts, bright waterline so it reads against the sea.
      ctx.fillStyle = css(tint([38, 48, 66]));
      ctx.fillRect(p.x - 11 * s, p.y - 1.6 * s, 22 * s, 1.6 * s);
      ctx.fillStyle = css(tint([62, 74, 97]));
      ctx.fillRect(p.x - 11 * s, p.y - 2.4 * s, 22 * s, 0.9 * s);
      ctx.fillStyle = css(tint([26, 34, 48]));
      for (let i = -2; i <= 2; i++) ctx.fillRect(p.x + i * 5 * s, p.y - 1.6 * s, 1.2 * s, 3 * s);
      ctx.fillStyle = css(tint([127, 209, 255]));
      ctx.fillRect(p.x - 11 * s, p.y + 1.2 * s, 22 * s, Math.max(0.5, 0.35 * s));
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
    case 'pine': {
      ctx.fillStyle = css(tint([34, 74, 46]));
      for (let i = 0; i < 3; i++) {
        const w = (7 - i * 1.8) * s, y = p.y - i * 3.4 * s;
        ctx.beginPath();
        ctx.moveTo(p.x - w / 2, y); ctx.lineTo(p.x, y - 6 * s); ctx.lineTo(p.x + w / 2, y);
        ctx.closePath(); ctx.fill();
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
