// GALE COAST — volumetric courier plane: shaded polygon model, prop disc, contrails, ground shadow.

import { projectPoint, css, shadeColor, mixColor, hazeMix } from './project.js';
import { sunDirection } from './sky.js';

// Local model space: x right wing, y up, z forward. Faces carry a base livery colour;
// shading comes from the face normal against the palette sun.
function buildFaces(livery) {
  const F = [];
  const quad = (a, b, c, d, col) => F.push({ pts: [a, b, c, d], col });
  const tri = (a, b, c, col) => F.push({ pts: [a, b, c], col });
  // Fuselage: nose cone, cabin block, tail cone (each a 4-sided prism segment).
  const seg = (z0, z1, w0, w1, h0, h1, colTop, colSide) => {
    quad([-w0, h0, z0], [w0, h0, z0], [w1, h1, z1], [-w1, h1, z1], colTop);
    quad([w0, h0, z0], [w0, -h0, z0], [w1, -h1, z1], [w1, h1, z1], colSide);
    quad([-w0, -h0, z0], [-w0, h0, z0], [-w1, h1, z1], [-w1, -h1, z1], colSide);
    quad([-w0, -h0, z0], [w0, -h0, z0], [w1, -h1, z1], [-w1, -h1, z1], colSide);
  };
  seg(4.6, 2.2, 0.36, 0.92, 0.36, 0.9, livery.top, livery.side);
  seg(2.2, -0.6, 0.92, 1.0, 0.9, 0.98, livery.top, livery.side);
  seg(-0.6, -3.4, 1.0, 0.5, 0.98, 0.52, livery.top, livery.side);
  seg(-3.4, -5.2, 0.5, 0.12, 0.52, 0.14, livery.top, livery.side);
  // Cheatline: a cream band along each fuselage side so the livery reads at distance.
  const cheat = livery.cheat || livery.side;
  const stripe = (sign) => {
    quad([0.94 * sign, 0.28, 2.2], [0.94 * sign, -0.08, 2.2], [1.02 * sign, -0.08, -0.6], [1.02 * sign, 0.28, -0.6], cheat);
    quad([1.02 * sign, 0.28, -0.6], [1.02 * sign, -0.08, -0.6], [0.52 * sign, -0.02, -3.4], [0.52 * sign, 0.18, -3.4], cheat);
  };
  stripe(1); stripe(-1);
  // Canopy glass: a raised bubble so the cockpit reads from behind, on a dark frame.
  const frame = livery.frame || livery.side;
  quad([-0.66, 1.1, 2.08], [0.66, 1.1, 2.08], [0.58, 0.86, 0.22], [-0.58, 0.86, 0.22], frame);
  quad([-0.58, 1.18, 2.0], [0.58, 1.18, 2.0], [0.5, 0.92, 0.3], [-0.5, 0.92, 0.3], livery.glass);
  quad([0.58, 1.18, 2.0], [0.66, 0.5, 1.2], [0.54, 0.36, 0.3], [0.5, 0.92, 0.3], livery.glass);
  quad([-0.58, 1.18, 2.0], [-0.5, 0.92, 0.3], [-0.54, 0.36, 0.3], [-0.66, 0.5, 1.2], livery.glass);
  quad([-0.58, 1.18, 2.0], [0.58, 1.18, 2.0], [0.6, 0.5, 2.15], [-0.6, 0.5, 2.15], livery.glass);
  // Main wing with dihedral, top sunlit / underside dark, accent tips.
  const wing = (sign) => {
    const root = [0.8 * sign, 0.78, 1.55], tip = [5.6 * sign, 1.45, 0.7];
    const rootB = [0.8 * sign, 0.78, -1.1], tipB = [5.6 * sign, 1.45, -1.0];
    quad(root, tip, tipB, rootB, livery.wing);
    quad([root[0], root[1] - 0.16, root[2]], [rootB[0], rootB[1] - 0.16, rootB[2]],
      [tipB[0], tipB[1] - 0.16, tipB[2]], [tip[0], tip[1] - 0.16, tip[2]], livery.under);
    quad([4.4 * sign, 1.3, 0.85], tip, tipB, [4.4 * sign, 1.3, -0.95], livery.accent);
    quad(root, [root[0], root[1] - 0.16, root[2]], [tip[0], tip[1] - 0.16, tip[2]], tip, livery.cheat || livery.accent);
  };
  wing(1); wing(-1);
  // Tailplane and fin.
  quad([-2.3, 0.4, -4.1], [2.3, 0.4, -4.1], [2.3, 0.4, -5.3], [-2.3, 0.4, -5.3], livery.wing);
  quad([-2.3, 0.28, -4.1], [-2.3, 0.28, -5.3], [2.3, 0.28, -5.3], [2.3, 0.28, -4.1], livery.under);
  tri([0, 0.35, -3.8], [0, 2.3, -4.95], [0, 0.35, -5.35], livery.accent);
  tri([0, 0.35, -5.35], [0, 2.3, -4.95], [0, 0.35, -3.8], livery.accent);
  // Engine cowling face (behind the prop disc).
  quad([-0.34, 0.32, 4.62], [0.34, 0.32, 4.62], [0.34, -0.32, 4.62], [-0.34, -0.32, 4.62], livery.side);
  return F;
}

export const LIVERIES = {
  // Player: deep navy fuselage, cream cheatline and leading edges, orange tips and tail.
  player: {
    top: [20, 57, 107], side: [20, 57, 107], wing: [20, 57, 107],
    under: [12, 36, 68], accent: [255, 122, 26], glass: [154, 216, 255],
    cheat: [244, 228, 193], spinner: [244, 228, 193], frame: [12, 36, 68],
  },
  // Named rivals carry signature colours so the tags have a plane to point at.
  'JUN PARK': {
    top: [210, 59, 59], side: [210, 59, 59], wing: [210, 59, 59],
    under: [120, 30, 30], accent: [244, 228, 193], glass: [154, 216, 255],
    cheat: [244, 228, 193], spinner: [244, 228, 193], frame: [90, 22, 22],
  },
  'PETRA LIND': {
    top: [25, 184, 166], side: [25, 184, 166], wing: [25, 184, 166],
    under: [12, 100, 90], accent: [244, 228, 193], glass: [154, 216, 255],
    cheat: [244, 228, 193], spinner: [244, 228, 193], frame: [10, 74, 66],
  },
  'MIRA SOL': {
    top: [192, 76, 224], side: [192, 76, 224], wing: [192, 76, 224],
    under: [110, 40, 132], accent: [244, 228, 193], glass: [154, 216, 255],
    cheat: [244, 228, 193], spinner: [244, 228, 193], frame: [84, 30, 100],
  },
  rivalA: {
    top: [210, 228, 244], side: [168, 192, 220], wing: [196, 218, 238],
    under: [92, 110, 132], accent: [44, 96, 180], glass: [150, 210, 235],
  },
  rivalB: {
    top: [246, 226, 190], side: [226, 198, 150], wing: [240, 216, 172],
    under: [122, 102, 70], accent: [52, 140, 96], glass: [150, 210, 235],
  },
};

export function liveryFor(name) {
  return LIVERIES[name] || LIVERIES.rivalA;
}

const faceCache = new Map();
function facesFor(livery) {
  if (!faceCache.has(livery)) faceCache.set(livery, buildFaces(livery));
  return faceCache.get(livery);
}

function rotatePoint(pt, yaw, pitch, roll) {
  let [x, y, z] = pt;
  // Roll (right bank drops the right wing), pitch (nose up lifts +z), yaw (toward +x).
  const cr = Math.cos(roll), sr = Math.sin(roll);
  [x, y] = [x * cr + y * sr, -x * sr + y * cr];
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  [y, z] = [y * cp + z * sp, -y * sp + z * cp];
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  [x, z] = [x * cy + z * sy, -x * sy + z * cy];
  return [x, y, z];
}

function faceNormal(pts) {
  const [a, b, c] = pts;
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz) || 1;
  return [nx / len, ny / len, nz / len];
}

export function drawPlane(ctx, cam, pal, body, livery, opts = {}) {
  const sun = sunDirection(pal);
  const scale = opts.scale || 1;
  const world = facesFor(livery).map((f) => {
    const pts = f.pts.map((pt) => {
      const r = rotatePoint([pt[0] * scale, pt[1] * scale, pt[2] * scale], body.yaw, body.pitch, body.roll);
      return [body.x + r[0], body.y + r[1], body.z + r[2]];
    });
    const n = faceNormal(pts);
    const depth = pts.reduce((s, p) => s + Math.hypot(p[0] - cam.x, p[1] - cam.y, p[2] - cam.z), 0) / pts.length;
    return { pts, col: f.col, n, depth };
  });
  world.sort((a, b) => b.depth - a.depth);
  let nose = null;
  for (const f of world) {
    const proj = f.pts.map((p) => projectPoint(cam, p[0], p[1], p[2]));
    if (proj.some((p) => !p)) continue;
    const light = Math.max(0, f.n[0] * sun.x + f.n[1] * sun.y + f.n[2] * sun.z);
    let col = shadeColor(f.col, (0.25 + light * 0.95) * (opts.lightBoost || 1));
    col = mixColor(col, pal.haze, hazeMix(f.depth) * 0.55);
    ctx.fillStyle = css(col);
    ctx.beginPath();
    proj.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath(); ctx.fill();
    if (f.col === livery.glass) {
      // Canopy specular streak.
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      const p0 = proj[0];
      ctx.beginPath(); ctx.ellipse(p0.x + 4, p0.y + 2, Math.max(2, p0.scale * 0.5), Math.max(1, p0.scale * 0.16), -0.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Prop disc + blades at the nose.
  const noseLocal = rotatePoint([0, 0, 4.85 * scale], body.yaw, body.pitch, body.roll);
  nose = projectPoint(cam, body.x + noseLocal[0], body.y + noseLocal[1], body.z + noseLocal[2]);
  if (nose) {
    const r = 1.55 * scale * nose.scale;
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.ellipse(nose.x, nose.y, r * 0.32, r, body.roll * 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(40,40,46,0.75)';
    ctx.lineWidth = Math.max(1.4, r * 0.06);
    const a = body.propAngle || 0;
    for (const off of [0, Math.PI]) {
      ctx.beginPath();
      ctx.moveTo(nose.x, nose.y);
      ctx.lineTo(nose.x + Math.cos(a + off) * r * 0.3, nose.y + Math.sin(a + off) * r);
      ctx.stroke();
    }
    ctx.fillStyle = css(shadeColor(livery.spinner || livery.accent, 0.8));
    ctx.beginPath(); ctx.arc(nose.x, nose.y, Math.max(2, r * 0.12), 0, Math.PI * 2); ctx.fill();
  }
  return nose;
}

export function drawGroundShadow(ctx, cam, world, body) {
  const gy = Math.max(0, world.heightAt(body.x, body.z));
  const p = projectPoint(cam, body.x + 6, gy + 0.6, body.z + 4);
  if (!p) return;
  const alt = Math.max(0, body.y - gy);
  const w = (7 + alt * 0.05) * p.scale;
  ctx.fillStyle = `rgba(10,16,24,${Math.max(0.08, 0.27 - alt * 0.0012)})`;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, w, w * 0.3, 0, 0, Math.PI * 2); ctx.fill();
}

export function drawContrails(ctx, cam, run) {
  if (run.trail.length < 6) return;
  for (const side of [-1, 1]) {
    ctx.strokeStyle = 'rgba(250,252,255,0.4)';
    ctx.lineCap = 'round';
    let prev = null;
    for (let i = 0; i < run.trail.length; i += 2) {
      const tp = run.trail[i];
      const p = projectPoint(cam, tp.x + side * 5.2, tp.y + 1.1, tp.z - 1);
      if (!p) { prev = null; continue; }
      if (prev) {
        ctx.lineWidth = Math.max(1, (i / run.trail.length) * 7);
        ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(p.x, p.y); ctx.stroke();
      }
      prev = p;
    }
  }
}
