// GALE COAST: CROSSWIND MAIL — sky: palettes, sun and moon, snow-capped
// parallax ridges, three shaded cloud layers, storm light and rain shafts.

import { VIEW_W, VIEW_H, css, mixColor } from './project.js';
import { makeRng } from './data.js';

export const PALETTES = {
  dusk: {
    skyTop: [38, 52, 96], skyMid: [146, 96, 110], horizon: [247, 168, 92],
    sun: [255, 196, 110], sunAz: 0.15, sunEl: 0.16,
    ridgeFar: [104, 92, 122], ridgeNear: [66, 70, 96],
    cloud: [236, 176, 150], cloudShade: [120, 92, 116],
    sea: [29, 78, 110], seaHi: [250, 180, 110],
    sand: [226, 190, 138], grass: [110, 127, 74], rock: [138, 118, 100], scrub: [74, 116, 72],
    haze: [240, 170, 120], night: 0.25, stars: 0, ringGlow: [255, 176, 64],
  },
  day: {
    skyTop: [52, 116, 196], skyMid: [118, 178, 226], horizon: [196, 228, 240],
    sun: [255, 244, 200], sunAz: 0.9, sunEl: 0.5,
    ridgeFar: [140, 168, 196], ridgeNear: [92, 128, 140],
    cloud: [252, 254, 255], cloudShade: [188, 204, 220],
    sea: [30, 110, 160], seaHi: [220, 240, 255],
    sand: [226, 198, 146], grass: [96, 156, 92], rock: [128, 116, 102], scrub: [72, 118, 74],
    haze: [200, 226, 240], night: 0, stars: 0, ringGlow: [255, 176, 64],
  },
  storm: {
    skyTop: [44, 55, 78], skyMid: [90, 110, 138], horizon: [150, 165, 180],
    sun: [200, 210, 220], sunAz: 0.5, sunEl: 0.3,
    ridgeFar: [70, 84, 104], ridgeNear: [44, 56, 72],
    cloud: [143, 163, 196], cloudShade: [70, 83, 110],
    sea: [26, 58, 85], seaHi: [190, 210, 230],
    sand: [150, 132, 104], grass: [56, 84, 62], rock: [78, 72, 66], scrub: [44, 68, 50],
    haze: [130, 144, 158], night: 0.45, stars: 0, ringGlow: [255, 213, 74],
  },
  touchdown: {
    skyTop: [22, 26, 64], skyMid: [84, 60, 110], horizon: [248, 150, 84],
    sun: [255, 170, 100], sunAz: -0.2, sunEl: 0.05,
    ridgeFar: [52, 48, 84], ridgeNear: [30, 32, 58],
    cloud: [120, 96, 130], cloudShade: [52, 44, 76],
    sea: [16, 36, 66], seaHi: [255, 180, 110],
    sand: [140, 112, 84], grass: [52, 78, 54], rock: [84, 76, 72], scrub: [40, 64, 46],
    haze: [140, 100, 110], night: 0.72, stars: 0.5, ringGlow: [255, 176, 64],
  },
  night: {
    skyTop: [6, 10, 28], skyMid: [16, 28, 56], horizon: [44, 62, 92],
    sun: [232, 238, 250], sunAz: -0.4, sunEl: 0.42,
    ridgeFar: [24, 34, 56], ridgeNear: [12, 20, 36],
    cloud: [40, 54, 80], cloudShade: [18, 26, 44],
    sea: [12, 32, 58], seaHi: [190, 210, 240],
    sand: [112, 100, 80], grass: [40, 70, 52], rock: [62, 58, 54], scrub: [30, 54, 40],
    haze: [46, 64, 96], night: 1, stars: 1, ringGlow: [255, 176, 64],
  },
};

function ridgeLine(seed, baseY, amp, parallax, camYaw) {
  const rng = makeRng(seed);
  const pts = [];
  const off = -camYaw * parallax * 900;
  const bumps = [];
  for (let i = 0; i < 7; i++) bumps.push({ c: rng(), w: 0.08 + rng() * 0.16, h: 0.4 + rng() * 0.6 });
  for (let i = 0; i <= 48; i++) {
    const f = i / 48;
    const x = f * (VIEW_W + 240) - 120 + (off % 240);
    let lift = 0;
    for (const b of bumps) {
      const d = Math.abs(f - b.c) / b.w;
      if (d < 1) lift = Math.max(lift, b.h * (1 - d * d));
    }
    pts.push({ x, y: baseY - lift * amp, lift });
  }
  return pts;
}

// One shaded cumulus cluster: dark base, several offset puffs, lit top toward
// the sun, bright rim. Puff offsets are seeded by position so clusters differ.
function cloudCluster(ctx, pal, cx, cy, w, alpha, sunSide) {
  const rng = makeRng(Math.floor(cx * 3 + cy * 7 + w) & 0xffff);
  ctx.fillStyle = css(pal.cloudShade, alpha * 0.7);
  ctx.beginPath(); ctx.ellipse(cx, cy + w * 0.08, w * 0.95, w * 0.16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = css(pal.cloud, alpha);
  const puffs = 5;
  for (let i = 0; i < puffs; i++) {
    const f = i / (puffs - 1);
    const px = cx + (f - 0.5) * w * 1.35 + (rng() - 0.5) * w * 0.14;
    const py = cy - Math.sin(f * Math.PI) * w * 0.09 + (rng() - 0.5) * w * 0.05;
    const pw = w * (0.34 + Math.sin(f * Math.PI) * 0.3 + rng() * 0.08);
    ctx.beginPath(); ctx.ellipse(px, py, pw, pw * 0.42, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = css(mixColor(pal.cloud, [255, 255, 255], 0.35), alpha * 0.75);
  ctx.beginPath(); ctx.ellipse(cx + w * 0.16 * sunSide, cy - w * 0.11, w * 0.42, w * 0.08, 0, 0, Math.PI * 2); ctx.fill();
}

export function drawSky(ctx, cam, pal, t, opts = {}) {
  // Geometric horizon: project a point at sea level 6800 m ahead through the
  // same pitch rotation the terrain uses, so sky and sea always meet.
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const horizonY = VIEW_H / 2 - ((-cam.y * cp - 6800 * sp) / (-cam.y * sp + 6800 * cp)) * 693;
  const grad = ctx.createLinearGradient(0, 0, 0, horizonY + 60);
  grad.addColorStop(0, css(pal.skyTop));
  grad.addColorStop(0.55, css(pal.skyMid));
  grad.addColorStop(1, css(pal.horizon));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  if (pal.stars > 0) {
    const rng = makeRng(777);
    ctx.fillStyle = 'rgba(235,242,255,0.9)';
    for (let i = 0; i < 130; i++) {
      const x = rng() * VIEW_W, y = rng() * horizonY * 0.8;
      ctx.globalAlpha = (0.35 + rng() * 0.65) * pal.stars;
      ctx.fillRect(x, y, rng() < 0.12 ? 2.4 : 1.4, 1.4);
    }
    ctx.globalAlpha = 1;
  }

  // Sun or moon disc with glow, placed by palette azimuth/elevation against camera yaw.
  const sunX = VIEW_W / 2 + (pal.sunAz - cam.yaw) * 620;
  const sunY = horizonY - pal.sunEl * 340 - cam.pitch * 300;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 280);
  glow.addColorStop(0, css(pal.sun, 0.85));
  glow.addColorStop(0.25, css(pal.sun, 0.32));
  glow.addColorStop(1, css(pal.sun, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 300, sunY - 300, 600, 600);
  ctx.fillStyle = css(pal.sun);
  ctx.beginPath(); ctx.arc(sunX, sunY, pal.night > 0.9 ? 26 : 34, 0, Math.PI * 2); ctx.fill();
  if (pal.night > 0.9) {
    ctx.fillStyle = css(pal.skyTop, 0.38);
    ctx.beginPath(); ctx.arc(sunX + 9, sunY - 4, 19, 0, Math.PI * 2); ctx.fill();
  }
  const sunSide = pal.sunAz - cam.yaw >= 0 ? 1 : -1;

  // Two parallax ridge silhouettes with snow on the high bumps.
  for (const [seed, base, amp, par, col] of [
    [31, horizonY + 4, 46, 0.14, pal.ridgeFar],
    [57, horizonY + 18, 64, 0.3, pal.ridgeNear],
  ]) {
    const pts = ridgeLine(seed, base, amp, par, cam.yaw);
    ctx.fillStyle = css(col);
    ctx.beginPath();
    ctx.moveTo(-140, horizonY + 90);
    for (const p of pts) ctx.lineTo(p.x, p.y);
    ctx.lineTo(VIEW_W + 140, horizonY + 90);
    ctx.closePath(); ctx.fill();
    // Snow caps: white stroke along the crest where the lift is high.
    ctx.strokeStyle = css(mixColor([245, 248, 252], pal.haze, 0.25), 0.9);
    ctx.lineWidth = 3;
    ctx.beginPath();
    let pen = false;
    for (const p of pts) {
      if (p.lift > 0.62) {
        if (!pen) { ctx.moveTo(p.x, p.y + 1); pen = true; } else ctx.lineTo(p.x, p.y + 1);
      } else pen = false;
    }
    ctx.stroke();
  }

  // Cloud layer 1: high cirrus streaks, slow parallax.
  const cirrus = makeRng(913);
  ctx.fillStyle = css(pal.cloud, 0.28);
  for (let i = 0; i < 9; i++) {
    const cx = ((cirrus() * 1.3 - 0.15) * VIEW_W - cam.yaw * 120 + t * 1.2) % (VIEW_W + 400);
    const cy = 16 + cirrus() * horizonY * 0.22;
    const w = 130 + cirrus() * 190;
    ctx.beginPath(); ctx.ellipse(cx < -200 ? cx + VIEW_W + 400 : cx, cy, w, w * 0.045, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Cloud layer 2: mid cumulus clusters, shaded, drifting with time and yaw.
  const rng = makeRng(4242);
  const clouds = [];
  for (let i = 0; i < 16; i++) {
    clouds.push({ x: rng() * 1.3 - 0.15, y: rng() * 0.5, s: 46 + rng() * 92, d: 0.35 + rng() * 0.65 });
  }
  for (const c of clouds) {
    const cx = ((c.x * VIEW_W - cam.yaw * 260 * c.d + t * 3 * c.d) % (VIEW_W + 360) + VIEW_W + 360) % (VIEW_W + 360) - 180;
    const cy = 30 + c.y * horizonY * 0.72;
    cloudCluster(ctx, pal, cx, cy, c.s * (opts.storm ? 1.7 : 1), opts.storm ? 0.8 : 0.66, sunSide);
  }
  // Cloud layer 3: low scud, larger and darker, fast parallax near the horizon.
  const scud = makeRng(5150);
  for (let i = 0; i < 7; i++) {
    const sx = scud() * 1.3 - 0.15, sy = scud(), ss = 90 + scud() * 130;
    const cx = ((sx * VIEW_W - cam.yaw * 420 + t * 7) % (VIEW_W + 480) + VIEW_W + 480) % (VIEW_W + 480) - 240;
    const cy = horizonY * (0.62 + sy * 0.3);
    cloudCluster(ctx, pal, cx, cy, ss, opts.storm ? 0.85 : 0.3, sunSide);
  }

  if (opts.storm) {
    // Sunlit break on the left: a bright patch where the deck tears open.
    const breakX = VIEW_W * 0.18 - cam.yaw * 160;
    const breakGlow = ctx.createRadialGradient(breakX, horizonY - 120, 10, breakX, horizonY - 120, 300);
    breakGlow.addColorStop(0, 'rgba(255,240,200,0.4)');
    breakGlow.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = breakGlow;
    ctx.fillRect(breakX - 320, horizonY - 440, 640, 640);
    // Rain shafts: slanted translucent curtains under the storm wall.
    ctx.fillStyle = 'rgba(170,195,220,0.16)';
    for (const [rx, rw] of [[0.58, 150], [0.72, 200], [0.86, 130]]) {
      const x0 = VIEW_W * rx - cam.yaw * 200;
      ctx.beginPath();
      ctx.moveTo(x0, horizonY - 190);
      ctx.lineTo(x0 + rw, horizonY - 190);
      ctx.lineTo(x0 + rw - 60, horizonY + 30);
      ctx.lineTo(x0 - 60, horizonY + 30);
      ctx.closePath(); ctx.fill();
    }
    // Lightning: a frozen bolt plus a broad flash that lights the deck.
    const flash = 0.5 + 0.5 * Math.sin(t * 2.1);
    ctx.fillStyle = `rgba(210,225,255,${0.10 + flash * 0.10})`;
    ctx.fillRect(0, 0, VIEW_W, horizonY + 40);
    const bx = VIEW_W * 0.68 - cam.yaw * 200;
    ctx.strokeStyle = 'rgba(255,255,255,0.98)';
    ctx.lineWidth = 3;
    ctx.shadowColor = 'rgba(190,215,255,0.9)';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    let lx = bx, ly = 40;
    ctx.moveTo(lx, ly);
    const boltRng = makeRng(99);
    while (ly < horizonY - 30) {
      lx += (boltRng() - 0.5) * 46; ly += 34 + boltRng() * 30;
      ctx.lineTo(lx, ly);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  return horizonY;
}

export function sunDirection(pal) {
  // Light vector in world space (x east, y up, z along course), used for face shading.
  return {
    x: Math.sin(pal.sunAz) * Math.cos(pal.sunEl),
    y: Math.sin(pal.sunEl) + 0.25,
    z: Math.cos(pal.sunAz) * Math.cos(pal.sunEl) * 0.4,
  };
}

export { mixColor };
