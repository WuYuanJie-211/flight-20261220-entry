// GALE COAST: CROSSWIND COURIER — sky: bright palettes, sun glow, snow-capped
// parallax ridges, three shaded cloud layers and a haze band at the horizon.
// Every palette stays bright: the frame is daylight-to-golden-hour, never a
// dark void, so terrain and aircraft read at thumbnail size.

import { VIEW_W, VIEW_H, css, mixColor } from './project.js';
import { makeRng } from './data.js';

export const PALETTES = {
  // Golden-hour cover: warm horizon, blue upper sky, glittering sea.
  cover: {
    skyTop: [62, 118, 196], skyMid: [140, 186, 228], horizon: [252, 206, 140],
    sun: [255, 214, 130], sunAz: 0.32, sunEl: 0.2,
    ridgeFar: [150, 168, 200], ridgeNear: [96, 128, 150],
    cloud: [255, 244, 230], cloudShade: [196, 178, 190],
    sea: [34, 112, 164], seaHi: [255, 216, 150],
    sand: [238, 206, 152], grass: [104, 164, 94], rock: [150, 130, 108], scrub: [78, 128, 80],
    haze: [246, 214, 168], night: 0.08, stars: 0, ringGlow: [255, 180, 64],
  },
  day: {
    skyTop: [52, 120, 202], skyMid: [126, 184, 230], horizon: [204, 232, 242],
    sun: [255, 246, 204], sunAz: 0.9, sunEl: 0.5,
    ridgeFar: [146, 174, 200], ridgeNear: [96, 132, 144],
    cloud: [254, 255, 255], cloudShade: [190, 208, 224],
    sea: [32, 114, 164], seaHi: [226, 242, 255],
    sand: [232, 204, 150], grass: [100, 162, 96], rock: [136, 122, 106], scrub: [76, 124, 78],
    haze: [206, 228, 242], night: 0, stars: 0, ringGlow: [255, 180, 64],
  },
  // Gale wall: bright steel-blue, dark squall masses, lightning-lit edges.
  storm: {
    skyTop: [66, 88, 124], skyMid: [118, 140, 168], horizon: [178, 194, 206],
    sun: [220, 230, 240], sunAz: 0.5, sunEl: 0.3,
    ridgeFar: [96, 112, 134], ridgeNear: [62, 78, 98],
    cloud: [168, 186, 210], cloudShade: [84, 98, 124],
    sea: [30, 70, 102], seaHi: [206, 224, 238],
    sand: [172, 152, 120], grass: [70, 102, 74], rock: [94, 86, 78], scrub: [56, 86, 58],
    haze: [156, 172, 186], night: 0.22, stars: 0, ringGlow: [255, 216, 80],
  },
  // Golden-hour touchdown: warm light, lit town, bright bay beyond the strip.
  touchdown: {
    skyTop: [70, 104, 178], skyMid: [168, 150, 196], horizon: [252, 180, 104],
    sun: [255, 186, 110], sunAz: -0.25, sunEl: 0.1,
    ridgeFar: [128, 118, 162], ridgeNear: [84, 84, 118],
    cloud: [250, 206, 170], cloudShade: [150, 122, 148],
    sea: [36, 92, 138], seaHi: [255, 196, 120],
    sand: [226, 188, 138], grass: [88, 138, 82], rock: [140, 120, 102], scrub: [70, 114, 70],
    haze: [242, 192, 146], night: 0.16, stars: 0, ringGlow: [255, 180, 64],
  },
};

export function sunDirection(pal) {
  const az = pal.sunAz || 0, el = pal.sunEl || 0.3;
  return { x: Math.sin(az) * Math.cos(el), y: Math.sin(el) + 0.35, z: Math.cos(az) * Math.cos(el) };
}

function horizonY(cam) {
  const f = (VIEW_H / 2) / Math.tan(cam.fov / 2);
  return VIEW_H / 2 - Math.tan(-cam.pitch) * f;
}

function ridgeBand(ctx, pal, cam, seed, baseOff, amp, col, snow) {
  const hy = horizonY(cam);
  const rng = makeRng(seed);
  const off = -cam.yaw * 260;
  ctx.fillStyle = css(col);
  ctx.beginPath();
  ctx.moveTo(-40, hy + 4);
  const peaks = [];
  for (let x = -40; x <= VIEW_W + 40; x += 46) {
    const n = Math.sin((x + off) * 0.004 + seed) * 0.5 + Math.sin((x + off) * 0.011 + seed * 2) * 0.3
      + rng() * 0.22;
    const y = hy - baseOff - Math.max(0, n) * amp;
    peaks.push([x, y]);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(VIEW_W + 40, hy + 4);
  ctx.closePath();
  ctx.fill();
  if (snow) {
    ctx.fillStyle = 'rgba(248,251,255,0.92)';
    for (const [x, y] of peaks) {
      if (hy - y > amp * 0.62) {
        ctx.beginPath();
        ctx.moveTo(x - 13, y + 10); ctx.lineTo(x, y - 1); ctx.lineTo(x + 13, y + 10);
        ctx.lineTo(x + 5, y + 6); ctx.lineTo(x, y + 10); ctx.lineTo(x - 5, y + 6);
        ctx.closePath(); ctx.fill();
      }
    }
  }
}

function cloudCluster(ctx, pal, cx, cy, w, alpha, lit) {
  const puffs = [[0, 0, 0.42], [-0.3, 0.05, 0.3], [0.32, 0.04, 0.32], [-0.13, -0.09, 0.28], [0.15, -0.08, 0.25], [-0.44, 0.09, 0.2], [0.46, 0.08, 0.21]];
  ctx.fillStyle = css(pal.cloudShade, alpha * 0.8);
  for (const [fx, fy, fr] of puffs) {
    ctx.beginPath();
    ctx.ellipse(cx + fx * w, cy + fy * w * 0.24 + w * 0.03, fr * w, fr * w * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = css(pal.cloud, alpha);
  for (const [fx, fy, fr] of puffs) {
    ctx.beginPath();
    ctx.ellipse(cx + fx * w, cy + fy * w * 0.24, fr * w * 0.95, fr * w * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (lit) {
    ctx.fillStyle = css(pal.sun, alpha * 0.35);
    ctx.beginPath();
    ctx.ellipse(cx - w * 0.1, cy - w * 0.045, w * 0.3, w * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawSky(ctx, cam, pal, t, opts = {}) {
  const hy = horizonY(cam);
  const grad = ctx.createLinearGradient(0, 0, 0, Math.max(60, hy + 30));
  grad.addColorStop(0, css(pal.skyTop));
  grad.addColorStop(0.55, css(pal.skyMid));
  grad.addColorStop(1, css(pal.horizon));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Sun disc + glow, placed by palette azimuth against the camera yaw.
  const f = (VIEW_H / 2) / Math.tan(cam.fov / 2);
  let sunYaw = (pal.sunAz || 0) - cam.yaw;
  while (sunYaw > Math.PI) sunYaw -= Math.PI * 2;
  while (sunYaw < -Math.PI) sunYaw += Math.PI * 2;
  const sx = VIEW_W / 2 + Math.tan(sunYaw) * f;
  const sy = hy - Math.tan(pal.sunEl || 0.3) * f * 0.62;
  if (sx > -240 && sx < VIEW_W + 240) {
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 300);
    glow.addColorStop(0, css(pal.sun, 0.85));
    glow.addColorStop(0.25, css(pal.sun, 0.32));
    glow.addColorStop(1, css(pal.sun, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 300, sy - 300, 600, 600);
    ctx.fillStyle = css([255, 250, 230], 0.95);
    ctx.beginPath(); ctx.arc(sx, sy, 17, 0, Math.PI * 2); ctx.fill();
  }

  // Three cloud layers: far wisps, mid cumulus, near scud (storm: dark mass).
  const drift = (t * 3) % 1600;
  cloudCluster(ctx, pal, 240 - cam.yaw * 120, hy * 0.3, 300, 0.55, true);
  cloudCluster(ctx, pal, 880 - cam.yaw * 120, hy * 0.22, 360, 0.5, true);
  cloudCluster(ctx, pal, ((420 + drift) % 1600) - 160 - cam.yaw * 200, hy * 0.46, 380, 0.82, true);
  cloudCluster(ctx, pal, ((1150 + drift * 1.4) % 1700) - 200 - cam.yaw * 200, hy * 0.38, 420, 0.78, true);
  if (opts.storm) {
    cloudCluster(ctx, pal, 640 - cam.yaw * 260, hy * 0.14, 760, 0.9, false);
    cloudCluster(ctx, pal, 180 - cam.yaw * 260, hy * 0.27, 520, 0.85, false);
  } else {
    cloudCluster(ctx, pal, 660 - cam.yaw * 320, hy * 0.6, 430, 0.5, true);
  }

  // Snow-capped ridge silhouettes, far then near.
  ridgeBand(ctx, pal, cam, 7, 6, 74, pal.ridgeFar, true);
  ridgeBand(ctx, pal, cam, 13, 0, 44, pal.ridgeNear, false);

  // Haze band hugging the horizon.
  const hz = ctx.createLinearGradient(0, hy - 46, 0, hy + 26);
  hz.addColorStop(0, css(pal.haze, 0));
  hz.addColorStop(0.72, css(pal.haze, 0.5));
  hz.addColorStop(1, css(pal.haze, 0.12));
  ctx.fillStyle = hz;
  ctx.fillRect(0, hy - 46, VIEW_W, 72);
}

export { mixColor };
