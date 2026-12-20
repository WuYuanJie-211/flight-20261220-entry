// GALE COAST — sky: palettes, sun and moon, parallax ridges, clouds, storm light.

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
    pts.push([x, baseY - lift * amp]);
  }
  return pts;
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
      ctx.globalAlpha = 0.35 + rng() * 0.65;
      ctx.fillRect(x, y, rng() < 0.12 ? 2.4 : 1.4, 1.4);
    }
    ctx.globalAlpha = 1;
  }

  // Sun or moon disc with glow, placed by palette azimuth/elevation against camera yaw.
  const sunX = VIEW_W / 2 + (pal.sunAz - cam.yaw) * 620;
  const sunY = horizonY - pal.sunEl * 340 - cam.pitch * 300;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 260);
  glow.addColorStop(0, css(pal.sun, 0.85));
  glow.addColorStop(0.25, css(pal.sun, 0.32));
  glow.addColorStop(1, css(pal.sun, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 280, sunY - 280, 560, 560);
  ctx.fillStyle = css(pal.sun);
  ctx.beginPath(); ctx.arc(sunX, sunY, pal.night > 0.9 ? 26 : 34, 0, Math.PI * 2); ctx.fill();
  if (pal.night > 0.9) {
    ctx.fillStyle = css(pal.skyTop, 0.38);
    ctx.beginPath(); ctx.arc(sunX + 9, sunY - 4, 19, 0, Math.PI * 2); ctx.fill();
  }

  // Two parallax ridge silhouettes.
  for (const [seed, base, amp, par, col] of [
    [31, horizonY + 4, 40, 0.14, pal.ridgeFar],
    [57, horizonY + 18, 58, 0.3, pal.ridgeNear],
  ]) {
    const pts = ridgeLine(seed, base, amp, par, cam.yaw);
    ctx.fillStyle = css(col);
    ctx.beginPath();
    ctx.moveTo(-140, horizonY + 90);
    for (const [x, y] of pts) ctx.lineTo(x, y);
    ctx.lineTo(VIEW_W + 140, horizonY + 90);
    ctx.closePath(); ctx.fill();
  }

  // Cloud deck: seeded billboard clusters drifting with time and yaw parallax.
  const rng = makeRng(4242);
  const clouds = [];
  for (let i = 0; i < 27; i++) {
    clouds.push({
      x: rng() * 1.3 - 0.15, y: rng() * 0.55, s: 30 + rng() * 76, d: 0.3 + rng() * 0.7,
    });
  }
  for (const c of clouds) {
    const cx = ((c.x * VIEW_W - cam.yaw * 260 * c.d + t * 3 * c.d) % (VIEW_W + 320) + VIEW_W + 320) % (VIEW_W + 320) - 160;
    const cy = 22 + c.y * horizonY * 0.8;
    const w = c.s * (opts.storm ? 1.9 : 1);
    ctx.fillStyle = css(pal.cloudShade, 0.4);
    ctx.beginPath(); ctx.ellipse(cx, cy + w * 0.07, w, w * 0.20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = css(pal.cloud, 0.62);
    ctx.beginPath(); ctx.ellipse(cx - w * 0.06, cy, w * 0.9, w * 0.18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + w * 0.28, cy - w * 0.05, w * 0.5, w * 0.14, 0, 0, Math.PI * 2); ctx.fill();
  }

  if (opts.storm) {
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
