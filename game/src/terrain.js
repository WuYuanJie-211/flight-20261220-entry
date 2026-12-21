// GALE COAST: CROSSWIND COURIER — perspective heightfield terrain: strong
// relief shading, foam coastline, sun-glitter water, saturated field
// patchwork, town roof mass, lit runways, 240 landmarks.

import { projectPoint, projectPointNear, hazeMix, mixColor, css, shadeColor, VIEW_W, VIEW_H } from './project.js';
import { COURSE, courseCenterX, makeRng } from './data.js';
import { sunDirection } from './sky.js';

const ROWS = 88;
const COLS = 72;

function cellHash(i, j) {
  let h = (i * 2654435761 ^ j * 40503) | 0;
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

const FIELD_COLORS = [
  [72, 148, 70], [102, 168, 72], [198, 156, 76], [138, 116, 72], [52, 110, 62], [170, 138, 70],
  [90, 142, 64], [182, 126, 64],
];

export function drawTerrain(ctx, cam, world, pal, t) {
  const sun = sunDirection(pal);
  const rows = [];
  for (let i = 0; i < ROWS; i++) {
    const f = i / (ROWS - 1);
    const dz = 6 + Math.pow(f, 1.85) * 7200;
    const z = cam.z + dz;
    const cx = courseCenterX(z);
    const spread = 700 + dz * 0.66;
    const row = [];
    for (let j = 0; j <= COLS; j++) {
      const x = cx - spread + (j / COLS) * spread * 2;
      const h = world.heightAt(x, z);
      row.push({ x, z, h, p: projectPointNear(cam, x, Math.max(h, -0.4), z) });
    }
    rows.push(row);
  }

  // Back to front, one shaded quad per cell.
  for (let i = ROWS - 2; i >= 0; i--) {
    const near = rows[i], far = rows[i + 1];
    for (let j = 0; j < COLS; j++) {
      const a = near[j], b = near[j + 1], c = far[j + 1], d = far[j];
      if (!a.p || !b.p || !c.p || !d.p) continue;
      if (a.p.y < -90 && b.p.y < -90 && c.p.y < -90 && d.p.y < -90) continue;
      if (a.p.y > VIEW_H + 120 && b.p.y > VIEW_H + 120 && c.p.y > VIEW_H + 120 && d.p.y > VIEW_H + 120) continue;
      const hAvg = (a.h + b.h + c.h + d.h) / 4;
      const slope = Math.abs(b.h - a.h) + Math.abs(d.h - a.h);
      const depth = (a.p.depth + c.p.depth) / 2;
      let col;
      if (hAvg < 0.4) {
        // Sea: depth bands, a bright sun-glitter column under the sun
        // azimuth, whitecap sparkle, and animated surf at the shore.
        const depthT = Math.min(1, Math.max(0, -hAvg / 16));
        col = mixColor(mixColor(pal.sea, [46, 100, 148], 0.4), pal.sea, depthT);
        const glitter = Math.max(0, 1 - Math.abs((a.x - cam.x) - Math.sin(pal.sunAz) * depth * 0.34) / (240 + depth * 0.22));
        const sparkle = cellHash(Math.floor(a.x / 23) + Math.floor(t * 2.4), Math.floor(a.z / 23));
        const shine = glitter * glitter * (0.5 + 0.3 * sparkle);
        col = mixColor(col, pal.seaHi, Math.min(0.62, shine));
        if (sparkle > 0.95) col = mixColor(col, [250, 252, 255], 0.4); // whitecaps
        if (hAvg > -2.6) {
          const surf = 0.5 + 0.5 * Math.sin(hAvg * 4.4 - t * 2.1 + cellHash(j, i) * 2.4);
          col = mixColor(col, [248, 252, 253], 0.22 + surf * 0.5);
        }
      } else {
        // Land: large field blocks, sand at the waterline, rock and snow up
        // high, two coast roads converging with the course, town streets.
        const block = cellHash(Math.floor(a.x / 540), Math.floor(a.z / 540));
        const jitter = cellHash(Math.floor(a.x / 173), Math.floor(a.z / 173));
        let base = pal.grass;
        if (hAvg < 2.6) base = pal.sand;
        else if (hAvg > 74 || slope > 22) base = pal.rock;
        else if (block < 0.62) base = mixColor(FIELD_COLORS[Math.floor(block * 13) % FIELD_COLORS.length], pal.grass, 0.12);
        else if (jitter < 0.16) base = pal.scrub;
        base = mixColor(base, jitter > 0.5 ? [255, 252, 240] : [20, 30, 20], Math.abs(jitter - 0.5) * 0.08);
        const roadL = courseCenterX(a.z) - 150, roadR = courseCenterX(a.z) + 190;
        const onRoad = (Math.abs(a.x - roadL) < 7 || Math.abs(a.x - roadR) < 7) && hAvg > 1.5;
        const inTown = (a.z > 8200 && a.z < 9200 || a.z > 10200 && a.z < 11400 || a.z > 1200 && a.z < 2100)
          && Math.abs(a.x - courseCenterX(a.z)) < 460;
        const onStreet = inTown && (Math.abs(((a.z % 92) + 92) % 92) < 3 || Math.abs(((a.x % 92) + 92) % 92) < 3);
        // Town roof mass: deterministic roof-colour blocks so harbour towns
        // read as built-up places, not bare fields.
        if (inTown && hAvg > 2.2) {
          const roofHash = cellHash(Math.floor(a.x / 46), Math.floor(a.z / 46));
          if (roofHash > 0.38) base = mixColor(base, roofHash > 0.72 ? [86, 100, 124] : [166, 94, 68], 0.7);
        }
        // Strong relief shading: face normal against the sun, plus a height
        // band so ridges and valleys separate at thumbnail size.
        const nx = (a.h - b.h) * 0.085, nz = (a.h - d.h) * 0.085;
        const band = Math.min(0.3, Math.max(0, hAvg) * 0.0032);
        const light = 0.46 + (nx * sun.x + nz * sun.z + sun.y * 0.55) * 1.0 + band;
        col = shadeColor(base, Math.max(0.18, Math.min(1.3, light)));
        if (hAvg > 82) col = mixColor(col, [246, 250, 253], Math.min(0.92, (hAvg - 82) / 24));
        if (slope > 14) col = mixColor(col, [58, 50, 44], 0.3); // edge darkening
        if (slope > 28) col = mixColor(col, [62, 54, 48], 0.4); // cliff shadow
        if (onRoad || onStreet) col = shadeColor([98, 100, 106], Math.max(0.3, light));
        if (hAvg >= 0.4 && hAvg < 1.9) col = mixColor(col, [250, 253, 254], 0.55); // foam edge
        if (hAvg >= 1.9 && hAvg < 3.4) col = mixColor(col, [64, 82, 56], 0.38); // vegetated shore line
      }
      col = mixColor(col, pal.haze, hazeMix(depth) * 0.5);
      ctx.fillStyle = css(col);
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y); ctx.lineTo(c.p.x, c.p.y); ctx.lineTo(d.p.x, d.p.y);
      ctx.closePath(); ctx.fill();
    }
  }
}

// One runway strip with threshold bars, centreline dashes, edge lights and
// approach light rows. PAPI lights are drawn by the systems module.
function drawRunway(ctx, cam, pal, x, z0, z1, halfWidth, lit, t) {
  const corners = [
    projectPoint(cam, x - halfWidth, 0.6, z0), projectPoint(cam, x + halfWidth, 0.6, z0),
    projectPoint(cam, x + halfWidth, 0.6, z1), projectPoint(cam, x - halfWidth, 0.6, z1),
  ];
  if (corners.some((p) => !p)) return;
  ctx.fillStyle = '#3c4148';
  ctx.beginPath();
  corners.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(240,244,248,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y); ctx.lineTo(corners[3].x, corners[3].y);
  ctx.moveTo(corners[1].x, corners[1].y); ctx.lineTo(corners[2].x, corners[2].y);
  ctx.stroke();
  // Centreline dashes + threshold bars.
  ctx.fillStyle = 'rgba(248,250,252,0.95)';
  for (let z = z0 + 26; z < z1 - 10; z += 46) {
    const a = projectPoint(cam, x - 1.1, 0.7, z), b = projectPoint(cam, x + 1.1, 0.7, z + 22);
    if (!a || !b) continue;
    ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(1.5, Math.abs(b.x - a.x)), Math.max(1.5, Math.abs(b.y - a.y)));
  }
  for (let k = -2; k <= 2; k++) {
    const a = projectPoint(cam, x + k * 5 - 1.4, 0.7, z0 + 8), b = projectPoint(cam, x + k * 5 + 1.4, 0.7, z0 + 26);
    if (!a || !b) continue;
    ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(1.5, Math.abs(b.x - a.x)), Math.max(1.5, Math.abs(b.y - a.y)));
  }
  // Edge + approach lights (sequenced flashers on final).
  const lightDot = (wx, wz, col, r) => {
    const p = projectPoint(cam, wx, 1.2, wz);
    if (!p) return;
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.4, r * p.scale * 0.12), 0, Math.PI * 2); ctx.fill();
  };
  for (let z = z0; z <= z1; z += 34) {
    lightDot(x - halfWidth - 2, z, '#ffe9a8', 2.2);
    lightDot(x + halfWidth + 2, z, '#ffe9a8', 2.2);
  }
  if (lit) {
    for (let k = 1; k <= 8; k++) {
      const z = z0 - k * 30;
      const flash = Math.floor(t * 2.2) % 8 === (8 - k) ? '#ffffff' : '#ffd76a';
      lightDot(x, z, flash, 3);
      lightDot(x - 6, z, '#ffe9a8', 1.8);
      lightDot(x + 6, z, '#ffe9a8', 1.8);
    }
  }
}

export function drawRunways(ctx, cam, pal, t = 0) {
  drawRunway(ctx, cam, pal, COURSE.startRunway.x, COURSE.startRunway.z0, COURSE.startRunway.z1, COURSE.startRunway.halfWidth, false, t);
  const endCx = courseCenterX(13880);
  drawRunway(ctx, cam, pal, endCx, COURSE.endRunway.z0, COURSE.endRunway.z1, COURSE.endRunway.halfWidth, true, t);
}

// ---- Landmarks -------------------------------------------------------------
// Boxes with roofs and lit windows, drawn far-to-near. Sizes are world metres
// scaled by projection, so a harbour town masses into a readable place.

function box3(ctx, p, w, h, d, colTop, colSide, colFront) {
  const s = p.scale;
  const hw = (w / 2) * s, hh = h * s, hd = d * s * 0.42;
  ctx.fillStyle = css(colSide);
  ctx.beginPath();
  ctx.moveTo(p.x + hw, p.y); ctx.lineTo(p.x + hw + hd, p.y - hd * 0.5);
  ctx.lineTo(p.x + hw + hd, p.y - hd * 0.5 - hh); ctx.lineTo(p.x + hw, p.y - hh);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = css(colFront || colSide);
  ctx.fillRect(p.x - hw, p.y - hh, hw * 2, hh);
  ctx.fillStyle = css(colTop);
  ctx.beginPath();
  ctx.moveTo(p.x - hw, p.y - hh); ctx.lineTo(p.x + hw, p.y - hh);
  ctx.lineTo(p.x + hw + hd, p.y - hd * 0.5 - hh); ctx.lineTo(p.x - hw + hd, p.y - hd * 0.5 - hh);
  ctx.closePath(); ctx.fill();
  return { hw, hh, hd };
}

function windows(ctx, p, hw, hh, seed, lit) {
  if (hw < 5 || hh < 7) return;
  const rng = makeRng(seed);
  const cols = Math.max(1, Math.floor(hw / 5));
  const rows = Math.max(1, Math.floor(hh / 7));
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      if (rng() < 0.42) continue;
      ctx.fillStyle = lit && rng() < 0.75 ? 'rgba(255,214,120,0.95)' : 'rgba(30,48,72,0.85)';
      ctx.fillRect(p.x - hw + 2 + i * (hw * 2 / cols), p.y - hh + 2 + j * (hh / rows), Math.max(1.4, hw * 0.16), Math.max(1.6, hh * 0.1));
    }
  }
}

const HOUSE_COLS = [
  [[196, 120, 88], [222, 196, 160]], [[150, 84, 70], [236, 224, 200]], [[110, 130, 160], [230, 226, 214]],
  [[170, 100, 80], [240, 232, 210]], [[128, 108, 88], [226, 214, 190]], [[96, 116, 132], [238, 230, 214]],
];

const CONTAINER_COLS = [[198, 74, 54], [54, 110, 168], [74, 150, 92], [214, 150, 52], [120, 84, 150]];

function tri(ctx, x1, y1, x2, y2, x3, y3, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.closePath(); ctx.fill();
}
function dot(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}
function mast(ctx, x, y, h, s, tip) {
  ctx.strokeStyle = '#dfe6ee'; ctx.lineWidth = Math.max(1, 0.8 * s);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); ctx.stroke();
  if (tip) dot(ctx, x, y - h, 1.3 * s, tip);
}

function drawLandmark(ctx, cam, lm, pal, t) {
  const p = projectPoint(cam, lm.x, Math.max(lm.y, 0), lm.z);
  if (!p || p.depth > 2600 || p.x < -160 || p.x > VIEW_W + 160) return;
  const s = p.scale * lm.s;
  const seed = Math.abs(Math.floor(lm.x * 7 + lm.z * 13));
  const lit = pal.night > 0.05 || lm.z > 8000;
  switch (lm.type) {
    case 'house': {
      const [roof, wall] = HOUSE_COLS[seed % HOUSE_COLS.length];
      const b = box3(ctx, p, 9 * lm.s, (7 + (seed % 5) * 2.2) * lm.s, 8 * lm.s, roof, shadeColor(wall, 0.72), wall);
      tri(ctx, p.x - b.hw, p.y - b.hh, p.x, p.y - b.hh * 1.34, p.x + b.hw, p.y - b.hh, css(shadeColor(roof, 0.8)));
      windows(ctx, p, b.hw, b.hh, seed, lit);
      break;
    }
    case 'church': {
      const b = box3(ctx, p, 10 * lm.s, 12 * lm.s, 16 * lm.s, [96, 84, 96], [210, 202, 188], [228, 220, 204]);
      tri(ctx, p.x - b.hw * 0.3, p.y - b.hh, p.x, p.y - b.hh - 26 * s, p.x + b.hw * 0.3, p.y - b.hh, '#5a4a5e');
      windows(ctx, p, b.hw, b.hh, seed, true);
      break;
    }
    case 'lighthouse': {
      const h = 34 * s;
      ctx.fillStyle = '#e8e2d4'; ctx.fillRect(p.x - 3.4 * s, p.y - h, 6.8 * s, h);
      ctx.fillStyle = '#c83a30';
      ctx.fillRect(p.x - 3.4 * s, p.y - h * 0.72, 6.8 * s, h * 0.16);
      ctx.fillRect(p.x - 3.4 * s, p.y - h * 0.38, 6.8 * s, h * 0.16);
      ctx.fillStyle = '#2a2f38'; ctx.fillRect(p.x - 4.2 * s, p.y - h - 4 * s, 8.4 * s, 4.4 * s);
      dot(ctx, p.x, p.y - h - 1.8 * s, 2.2 * s, '#ffe9a8');
      const ang = t * 0.7 + lm.phase;
      for (const dir of [0, Math.PI]) {
        const bx = p.x + Math.cos(ang + dir) * 150 * s, by = p.y - h + Math.sin(ang + dir) * 22 * s;
        const beam = ctx.createLinearGradient(p.x, p.y - h, bx, by);
        beam.addColorStop(0, 'rgba(255,233,168,0.4)'); beam.addColorStop(1, 'rgba(255,233,168,0)');
        tri(ctx, p.x, p.y - h - 2 * s, bx, by - 7 * s, bx, by + 7 * s, beam);
      }
      break;
    }
    case 'crane': {
      ctx.strokeStyle = '#d8732a'; ctx.lineWidth = Math.max(1.6, 1.1 * s);
      const h = 26 * s, jib = 30 * s;
      ctx.beginPath();
      ctx.moveTo(p.x - 4 * s, p.y); ctx.lineTo(p.x - 2 * s, p.y - h);
      ctx.moveTo(p.x + 4 * s, p.y); ctx.lineTo(p.x + 2 * s, p.y - h);
      ctx.moveTo(p.x - 2 * s, p.y - h); ctx.lineTo(p.x + jib, p.y - h - 3 * s);
      ctx.moveTo(p.x + 2 * s, p.y - h); ctx.lineTo(p.x - jib * 0.4, p.y - h - 2 * s);
      ctx.moveTo(p.x + jib * 0.72, p.y - h - 2 * s); ctx.lineTo(p.x + jib * 0.72, p.y - h * 0.45);
      ctx.stroke();
      ctx.fillStyle = '#8a4a1e'; ctx.fillRect(p.x + jib * 0.72 - 2.4 * s, p.y - h * 0.45, 4.8 * s, 3 * s);
      break;
    }
    case 'containers': {
      for (let i = 0; i < 5; i++) {
        const cx = p.x + (i - 2) * 7 * s, stack = 1 + ((seed + i * 3) % 3);
        for (let k = 0; k < stack; k++) {
          ctx.fillStyle = css(CONTAINER_COLS[(seed + i + k) % 5]);
          ctx.fillRect(cx - 3.2 * s, p.y - (k + 1) * 3.4 * s, 6.4 * s, 3.2 * s);
        }
      }
      break;
    }
    case 'marina': {
      for (let i = 0; i < 6; i++) {
        const mx = p.x + (i - 2.5) * 6 * s;
        mast(ctx, mx, p.y, (9 + (i % 3) * 2) * s, s);
        ctx.fillStyle = '#eef2f6';
        ctx.beginPath();
        ctx.moveTo(mx - 2.4 * s, p.y); ctx.lineTo(mx + 2.4 * s, p.y); ctx.lineTo(mx + 1.4 * s, p.y + 1.6 * s);
        ctx.lineTo(mx - 1.4 * s, p.y + 1.6 * s); ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'trawler': case 'ferry': case 'freighter': {
      const big = lm.type === 'freighter' ? 2.4 : lm.type === 'ferry' ? 1.6 : 1;
      const hullW = 16 * s * big, hullH = 3.4 * s * big;
      ctx.fillStyle = lm.type === 'freighter' ? '#37424e' : '#7a3b2e';
      ctx.beginPath();
      ctx.moveTo(p.x - hullW, p.y - hullH); ctx.lineTo(p.x + hullW, p.y - hullH);
      ctx.lineTo(p.x + hullW * 0.82, p.y); ctx.lineTo(p.x - hullW * 0.82, p.y);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#eef2f6'; ctx.fillRect(p.x - hullW * 0.2, p.y - hullH - 3 * s * big, hullW * 0.4, 3 * s * big);
      if (lm.type === 'freighter') for (let i = 0; i < 4; i++) {
        ctx.fillStyle = css(CONTAINER_COLS[i % 4]);
        ctx.fillRect(p.x - hullW * 0.85 + i * hullW * 0.34, p.y - hullH - 2.6 * s, hullW * 0.3, 2.6 * s);
      }
      ctx.strokeStyle = 'rgba(240,248,252,0.5)'; ctx.lineWidth = Math.max(1, s);
      ctx.beginPath();
      ctx.moveTo(p.x - hullW * 0.8, p.y + 1); ctx.lineTo(p.x - hullW * 2.4, p.y + 4 * s);
      ctx.moveTo(p.x + hullW * 0.8, p.y + 1); ctx.lineTo(p.x + hullW * 2.4, p.y + 4 * s);
      ctx.stroke();
      break;
    }
    case 'bridge': {
      ctx.strokeStyle = '#c8543a'; ctx.lineWidth = Math.max(2, 1.6 * s);
      const w = 90 * s, h = 20 * s;
      ctx.beginPath();
      ctx.moveTo(p.x - w, p.y); ctx.quadraticCurveTo(p.x, p.y - h * 1.7, p.x + w, p.y);
      ctx.moveTo(p.x - w, p.y + 2 * s); ctx.lineTo(p.x + w, p.y + 2 * s);
      ctx.stroke();
      ctx.lineWidth = Math.max(1, 0.7 * s);
      for (let i = -3; i <= 3; i++) {
        const bx = p.x + i * w * 0.26;
        ctx.beginPath(); ctx.moveTo(bx, p.y - h * 1.7 * (1 - Math.pow(i / 3.6, 2))); ctx.lineTo(bx, p.y + 2 * s); ctx.stroke();
      }
      break;
    }
    case 'rig': {
      ctx.strokeStyle = '#4a5560'; ctx.lineWidth = Math.max(1.4, s);
      const w = 26 * s, h = 16 * s;
      ctx.beginPath();
      ctx.moveTo(p.x - w, p.y); ctx.lineTo(p.x - w * 0.7, p.y - h);
      ctx.moveTo(p.x + w, p.y); ctx.lineTo(p.x + w * 0.7, p.y - h);
      ctx.moveTo(p.x - w * 0.7, p.y - h); ctx.lineTo(p.x + w * 0.7, p.y - h);
      ctx.stroke();
      box3(ctx, { x: p.x, y: p.y - h, scale: p.scale }, 20 * lm.s, 5 * lm.s, 10 * lm.s, [90, 100, 110], [70, 80, 92], [96, 106, 118]);
      ctx.strokeStyle = '#d8732a';
      ctx.beginPath(); ctx.moveTo(p.x, p.y - h - 4 * s); ctx.lineTo(p.x + 12 * s, p.y - h - 14 * s); ctx.stroke();
      dot(ctx, p.x + 13 * s, p.y - h - 15 * s, 1.6 * s, '#ff5a3a');
      break;
    }
    case 'turbine': case 'windmill': {
      const windmill = lm.type === 'windmill';
      const h = (windmill ? 13 : 30) * s;
      if (windmill) tri(ctx, p.x - 3 * s, p.y, p.x, p.y - h, p.x + 3 * s, p.y, '#e4dcc8');
      else mast(ctx, p.x, p.y, h, s);
      ctx.strokeStyle = windmill ? '#8a7a5e' : '#e8edf2'; ctx.lineWidth = Math.max(1.2, s);
      const blades = windmill ? 4 : 3, a0 = t * (windmill ? 0.8 : 2.2) + lm.phase;
      for (let k = 0; k < blades; k++) {
        const a = a0 + (k * Math.PI * 2) / blades;
        ctx.beginPath(); ctx.moveTo(p.x, p.y - h);
        ctx.lineTo(p.x + Math.cos(a) * (windmill ? 7 : 11) * s, p.y - h + Math.sin(a) * (windmill ? 7 : 11) * s); ctx.stroke();
      }
      break;
    }
    case 'pine': case 'pines': {
      const n = lm.type === 'pines' ? 4 : 1;
      for (let i = 0; i < n; i++) {
        const tx = p.x + (i - (n - 1) / 2) * 5 * s, th = (10 + ((seed + i * 7) % 5)) * s;
        tri(ctx, tx - 3.4 * s, p.y, tx, p.y - th, tx + 3.4 * s, p.y, '#2e5d3a');
        tri(ctx, tx - 2.4 * s, p.y - th * 0.3, tx, p.y - th * 1.08, tx + 2.4 * s, p.y - th * 0.3, '#3c7349');
      }
      break;
    }
    case 'hangar': {
      const b = box3(ctx, p, 22 * lm.s, 8 * lm.s, 18 * lm.s, [120, 128, 138], [150, 158, 168], [172, 180, 190]);
      ctx.fillStyle = 'rgba(40,52,66,0.9)'; ctx.fillRect(p.x - b.hw * 0.55, p.y - b.hh * 0.8, b.hw * 1.1, b.hh * 0.8);
      break;
    }
    case 'tower': {
      box3(ctx, p, 6 * lm.s, 22 * lm.s, 6 * lm.s, [80, 90, 102], [196, 204, 214], [220, 228, 238]);
      ctx.fillStyle = '#2c4a66'; ctx.fillRect(p.x - 4.6 * s, p.y - 26 * s, 9.2 * s, 4 * s);
      dot(ctx, p.x, p.y - 24 * s, 1.4 * s, '#ffe9a8');
      break;
    }
    case 'windsock': {
      mast(ctx, p.x, p.y, 12 * s, s);
      const flap = Math.sin(t * 3 + lm.phase) * 0.14;
      tri(ctx, p.x, p.y - 12 * s, p.x + 9 * s, p.y - (11 + flap * 4) * s, p.x, p.y - 9.6 * s, '#ff7a1a');
      break;
    }
    case 'van': {
      box3(ctx, p, 7 * lm.s, 3.4 * lm.s, 3 * lm.s, [240, 240, 244], [200, 206, 214], [244, 246, 248]);
      ctx.fillStyle = '#ff7a1a'; ctx.fillRect(p.x - 3.4 * s, p.y - 2.4 * s, 6.8 * s, 1.1 * s);
      break;
    }
    case 'breakwater': {
      ctx.strokeStyle = '#8a8f96'; ctx.lineWidth = Math.max(2, 2.4 * s);
      ctx.beginPath();
      ctx.moveTo(p.x - 40 * s, p.y); ctx.quadraticCurveTo(p.x, p.y - 4 * s, p.x + 40 * s, p.y + 3 * s);
      ctx.stroke();
      ctx.fillStyle = '#c83a30'; ctx.fillRect(p.x + 38 * s, p.y - 5 * s, 3 * s, 5 * s);
      break;
    }
    case 'buoy': {
      dot(ctx, p.x, p.y - 1.5 * s, 2 * s, '#d64538');
      dot(ctx, p.x, p.y - 4 * s, 1 * s, '#ffe9a8');
      break;
    }
    case 'pier': ctx.fillStyle = '#7a6248'; ctx.fillRect(p.x - 14 * s, p.y - 1.6 * s, 28 * s, 1.8 * s); break;
    case 'mast': case 'beacon': mast(ctx, p.x, p.y, 16 * s, s, '#ff5a3a'); break;
    case 'watertower': {
      ctx.fillStyle = '#9aa6b2';
      ctx.beginPath(); ctx.ellipse(p.x, p.y - 15 * s, 5 * s, 3.4 * s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#6a7682';
      ctx.beginPath();
      ctx.moveTo(p.x - 3 * s, p.y); ctx.lineTo(p.x - 2 * s, p.y - 12 * s);
      ctx.moveTo(p.x + 3 * s, p.y); ctx.lineTo(p.x + 2 * s, p.y - 12 * s);
      ctx.stroke();
      break;
    }
    case 'silo': {
      ctx.fillStyle = '#c9ced4'; ctx.fillRect(p.x - 2.6 * s, p.y - 14 * s, 5.2 * s, 14 * s);
      ctx.beginPath(); ctx.arc(p.x, p.y - 14 * s, 2.6 * s, Math.PI, 0); ctx.fill();
      break;
    }
    default: box3(ctx, p, 8 * lm.s, 6 * lm.s, 7 * lm.s, [150, 140, 120], [200, 192, 174], [216, 208, 190]);
  }
}

export function drawLandmarks(ctx, cam, world, pal, t) {
  const sorted = world.landmarks
    .map((lm) => ({ lm, d: Math.hypot(lm.x - cam.x, lm.z - cam.z) }))
    .filter((e) => e.d < 2600)
    .sort((a, b) => b.d - a.d);
  for (const e of sorted) drawLandmark(ctx, cam, e.lm, pal, t);
}

export { makeRng };
