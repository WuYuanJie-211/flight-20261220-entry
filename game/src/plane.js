// GALE COAST: CROSSWIND MAIL — multi-part bush plane: shaded polygon model
// with wing struts, tundra gear, cabin windows, nav lights, deflecting flaps
// and ailerons, a mail cargo pod, prop disc, contrails and ground shadow.

import { projectPoint, css, shadeColor, mixColor, hazeMix } from './project.js';
import { sunDirection } from './sky.js';

// Local model space: x right wing, y up, z forward. Wingspan 15.2 m, length
// 11 m. Faces carry a base livery colour; shading comes from the face normal
// against the palette sun. `dyn` faces (flaps, ailerons) are rebuilt per frame
// from the control state.
function buildFaces(livery, dyn) {
  const F = [];
  const quad = (a, b, c, d, col) => F.push({ pts: [a, b, c, d], col });
  const tri = (a, b, c, col) => F.push({ pts: [a, b, c], col });
  // Fuselage: cowling, cabin block, tail cone (each a 4-sided prism segment).
  const seg = (z0, z1, w0, w1, h0, h1, colTop, colSide) => {
    quad([-w0, h0, z0], [w0, h0, z0], [w1, h1, z1], [-w1, h1, z1], colTop);
    quad([w0, h0, z0], [w0, -h0, z0], [w1, -h1, z1], [w1, h1, z1], colSide);
    quad([-w0, -h0, z0], [-w0, h0, z0], [-w1, h1, z1], [-w1, -h1, z1], colSide);
    quad([-w0, -h0, z0], [w0, -h0, z0], [w1, -h1, z1], [-w1, -h1, z1], colSide);
  };
  seg(5.2, 2.6, 0.42, 1.05, 0.42, 1.02, livery.top, livery.side);
  seg(2.6, -0.8, 1.05, 1.12, 1.02, 1.1, livery.top, livery.side);
  seg(-0.8, -3.8, 1.12, 0.55, 1.1, 0.58, livery.top, livery.side);
  seg(-3.8, -5.8, 0.55, 0.13, 0.58, 0.15, livery.top, livery.side);
  // Cowling cheeks and exhaust stub.
  quad([0.42, 0.3, 5.2], [0.62, 0.12, 4.2], [0.62, -0.3, 4.2], [0.42, -0.3, 5.2], livery.frame || livery.side);
  quad([-0.42, 0.3, 5.2], [-0.42, -0.3, 5.2], [-0.62, -0.3, 4.2], [-0.62, 0.12, 4.2], livery.frame || livery.side);
  quad([0.55, -0.55, 3.4], [0.75, -0.7, 2.9], [0.75, -0.85, 2.9], [0.55, -0.72, 3.4], livery.frame || livery.side);
  // Cheatline: a cream band along each fuselage side.
  const cheat = livery.cheat || livery.side;
  const stripe = (sign) => {
    quad([1.06 * sign, 0.3, 2.6], [1.06 * sign, -0.12, 2.6], [1.14 * sign, -0.12, -0.8], [1.14 * sign, 0.3, -0.8], cheat);
    quad([1.14 * sign, 0.3, -0.8], [1.14 * sign, -0.12, -0.8], [0.57 * sign, -0.05, -3.8], [0.57 * sign, 0.2, -3.8], cheat);
  };
  stripe(1); stripe(-1);
  // Cabin windows: four dark panes per side above the cheatline.
  const win = (sign) => {
    for (let i = 0; i < 4; i++) {
      const z0 = 2.1 - i * 0.72, z1 = z0 - 0.52;
      const wAt = (z) => (z > -0.8 ? 1.13 : 1.13 - (-0.8 - z) * 0.19);
      quad([wAt(z0) * sign, 0.82, z0], [wAt(z0) * sign, 0.42, z0], [wAt(z1) * sign, 0.42, z1], [wAt(z1) * sign, 0.82, z1], livery.glass);
    }
  };
  win(1); win(-1);
  // Canopy glass: a raised bubble on a dark frame, with a centre post.
  const frame = livery.frame || livery.side;
  quad([-0.72, 1.24, 2.45], [0.72, 1.24, 2.45], [0.64, 0.95, 0.3], [-0.64, 0.95, 0.3], frame);
  quad([-0.64, 1.32, 2.35], [0.64, 1.32, 2.35], [0.56, 1.02, 0.4], [-0.56, 1.02, 0.4], livery.glass);
  quad([0.64, 1.32, 2.35], [0.72, 0.6, 1.4], [0.6, 0.44, 0.4], [0.56, 1.02, 0.4], livery.glass);
  quad([-0.64, 1.32, 2.35], [-0.56, 1.02, 0.4], [-0.6, 0.44, 0.4], [-0.72, 0.6, 1.4], livery.glass);
  quad([-0.64, 1.32, 2.35], [0.64, 1.32, 2.35], [0.68, 0.62, 2.55], [-0.68, 0.62, 2.55], livery.glass);
  quad([-0.05, 1.34, 2.36], [0.05, 1.34, 2.36], [0.05, 1.04, 0.4], [-0.05, 1.04, 0.4], frame);
  // High wing with dihedral: root on the cabin roof, accent tips, panel lines.
  const wing = (sign) => {
    const root = [0.85 * sign, 1.08, 1.95], tip = [7.6 * sign, 2.0, 1.25];
    const rootB = [0.85 * sign, 1.08, -1.55], tipB = [7.6 * sign, 2.0, -1.35];
    const th = 0.17;
    quad(root, tip, tipB, rootB, livery.wing);
    quad([root[0], root[1] - th, root[2]], [rootB[0], rootB[1] - th, rootB[2]],
      [tipB[0], tipB[1] - th, tipB[2]], [tip[0], tip[1] - th, tip[2]], livery.under);
    quad([6.0 * sign, 1.78, 1.42], tip, tipB, [6.0 * sign, 1.78, -1.4], livery.accent);
    quad(root, [root[0], root[1] - th, root[2]], [tip[0], tip[1] - th, tip[2]], tip, cheat);
    // Panel lines: two spanwise seams on the wing top.
    for (const f of [0.38, 0.62]) {
      const lx = (0.85 + (7.6 - 0.85) * f) * sign, ly = 1.08 + (2.0 - 1.08) * f + 0.012;
      const lz0 = 1.95 + (1.25 - 1.95) * f, lz1 = -1.55 + (-1.35 + 1.55) * f;
      quad([lx - 0.05 * sign, ly, lz0], [lx + 0.05 * sign, ly, lz0], [lx + 0.05 * sign, ly, lz1], [lx - 0.05 * sign, ly, lz1], frame);
    }
    // Flap (inboard) deflects down with flapsDeg; aileron (outboard) opposes roll.
    const flapRad = ((dyn.flapsDeg || 0) * Math.PI) / 180;
    const fDrop = Math.sin(flapRad) * 0.85, fBack = (1 - Math.cos(flapRad)) * 0.85;
    quad([1.0 * sign, 1.0, -1.5], [3.4 * sign, 1.32, -1.45],
      [3.4 * sign, 1.32 - fDrop, -2.3 + fBack], [1.0 * sign, 1.0 - fDrop, -2.35 + fBack], livery.accent);
    const ail = clampNum((dyn.roll || 0) * 0.5, -0.4, 0.4) * sign;
    const aDrop = Math.sin(ail) * 0.6;
    quad([4.6 * sign, 1.58, -1.4], [7.45 * sign, 1.96, -1.33],
      [7.45 * sign, 1.96 - aDrop, -2.05], [4.6 * sign, 1.58 - aDrop, -2.1], livery.wing);
    // Wing strut: fuselage lower longeron to mid-wing.
    quad([0.95 * sign, -0.55, 0.9], [3.6 * sign, 1.3, 1.1], [3.6 * sign, 1.3, 0.82], [0.95 * sign, -0.55, 0.62], cheat);
    quad([0.95 * sign, -0.55, 0.62], [3.6 * sign, 1.3, 0.82], [3.6 * sign, 1.18, 0.82], [0.95 * sign, -0.68, 0.62], frame);
  };
  wing(1); wing(-1);
  // Tundra gear: legs, axle fairings and big tyres; tailwheel at the back.
  const gear = (sign) => {
    quad([0.7 * sign, -0.85, 1.5], [1.25 * sign, -2.05, 1.6], [1.25 * sign, -2.05, 1.25], [0.7 * sign, -0.85, 1.15], frame);
    quad([0.7 * sign, -0.85, 0.2], [1.25 * sign, -2.05, 1.25], [1.25 * sign, -2.05, 1.6], [0.7 * sign, -0.85, 0.55], frame);
    // Tyre: dark block with a hub face.
    quad([1.05 * sign, -1.75, 1.95], [1.5 * sign, -1.75, 1.95], [1.5 * sign, -2.45, 1.95], [1.05 * sign, -2.45, 1.95], frame);
    quad([1.5 * sign, -1.75, 1.95], [1.5 * sign, -1.75, 1.0], [1.5 * sign, -2.45, 1.0], [1.5 * sign, -2.45, 1.95], frame);
    quad([1.5 * sign, -1.98, 1.72], [1.52 * sign, -1.98, 1.72], [1.52 * sign, -2.22, 1.72], [1.5 * sign, -2.22, 1.72], cheat);
  };
  gear(1); gear(-1);
  quad([-0.16, -0.5, -5.2], [0.16, -0.5, -5.2], [0.16, -0.85, -5.5], [-0.16, -0.85, -5.5], frame);
  // Mail cargo pod under the fuselage, accent stripe along its side.
  quad([0.62, -0.95, 2.2], [0.62, -1.3, 2.2], [0.5, -1.3, -2.4], [0.5, -0.95, -2.4], livery.accent);
  quad([-0.62, -0.95, 2.2], [-0.5, -0.95, -2.4], [-0.5, -1.3, -2.4], [-0.62, -1.3, 2.2], livery.accent);
  quad([-0.62, -1.3, 2.2], [0.62, -1.3, 2.2], [0.5, -1.3, -2.4], [-0.5, -1.3, -2.4], livery.under);
  quad([-0.62, -0.95, 2.2], [0.62, -0.95, 2.2], [0.62, -1.3, 2.2], [-0.62, -1.3, 2.2], livery.accent);
  quad([0.63, -1.08, 2.2], [0.63, -1.2, 2.2], [0.51, -1.2, -2.4], [0.51, -1.08, -2.4], cheat);
  quad([-0.63, -1.08, 2.2], [-0.51, -1.08, -2.4], [-0.51, -1.2, -2.4], [-0.63, -1.2, 2.2], cheat);
  // Tailplane and fin with rudder stripe.
  quad([-2.9, 0.5, -4.5], [2.9, 0.5, -4.5], [2.9, 0.5, -5.9], [-2.9, 0.5, -5.9], livery.wing);
  quad([-2.9, 0.36, -4.5], [-2.9, 0.36, -5.9], [2.9, 0.36, -5.9], [2.9, 0.36, -4.5], livery.under);
  tri([0, 0.4, -4.1], [0, 2.6, -5.3], [0, 0.4, -5.9], livery.accent);
  tri([0, 0.4, -5.9], [0, 2.6, -5.3], [0, 0.4, -4.1], livery.accent);
  quad([-0.04, 1.5, -4.75], [0.04, 1.5, -4.75], [0.04, 2.05, -5.15], [-0.04, 2.05, -5.15], cheat);
  // Antenna mast on the cabin roof.
  quad([-0.05, 1.35, 0.1], [0.05, 1.35, 0.1], [0.05, 1.85, -0.1], [-0.05, 1.85, -0.1], frame);
  // Engine cowling face (behind the prop disc).
  quad([-0.4, 0.38, 5.22], [0.4, 0.38, 5.22], [0.4, -0.38, 5.22], [-0.4, -0.38, 5.22], livery.side);
  return F;
}

function clampNum(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

export const LIVERIES = {
  // Player: deep navy fuselage, cream cheatline and leading edges, orange tips and tail.
  player: {
    top: [34, 80, 142], side: [30, 74, 134], wing: [38, 86, 150],
    under: [28, 56, 98], accent: [255, 122, 26], glass: [154, 216, 255],
    cheat: [244, 228, 193], spinner: [244, 228, 193], frame: [16, 42, 78],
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
  'INES DUARTE': {
    top: [245, 178, 44], side: [245, 178, 44], wing: [245, 178, 44],
    under: [150, 100, 20], accent: [20, 57, 107], glass: [154, 216, 255],
    cheat: [244, 228, 193], spinner: [244, 228, 193], frame: [110, 74, 14],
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
  const dyn = { flapsDeg: opts.flapsDeg || 0, roll: body.roll };
  const world = buildFaces(livery, dyn).map((f) => {
    const pts = f.pts.map((pt) => {
      const r = rotatePoint([pt[0] * scale, pt[1] * scale, pt[2] * scale], body.yaw, body.pitch, body.roll);
      return [body.x + r[0], body.y + r[1], body.z + r[2]];
    });
    const n = faceNormal(pts);
    const depth = pts.reduce((s, p) => s + Math.hypot(p[0] - cam.x, p[1] - cam.y, p[2] - cam.z), 0) / pts.length;
    return { pts, col: f.col, n, depth };
  });
  world.sort((a, b) => b.depth - a.depth);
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
  // Nav lights: red port, green starboard, white tail strobe (blinks with t).
  const t = opts.t || 0;
  const lightAt = (lx, ly, lz, color, rMul = 1) => {
    const r = rotatePoint([lx * scale, ly * scale, lz * scale], body.yaw, body.pitch, body.roll);
    const p = projectPoint(cam, body.x + r[0], body.y + r[1], body.z + r[2]);
    if (!p) return;
    const rr = Math.max(2, 0.16 * scale * p.scale * rMul);
    ctx.fillStyle = color;
    ctx.shadowColor = color; ctx.shadowBlur = rr * 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  };
  lightAt(-7.6, 2.0, 0.6, 'rgba(255,70,60,0.95)');
  lightAt(7.6, 2.0, 0.6, 'rgba(80,255,140,0.95)');
  if ((t * 1.3) % 1 < 0.35) lightAt(0, 0.6, -5.9, 'rgba(255,255,255,0.95)', 1.2);
  // Landing light cone (touchdown scene): a lit wedge from the nose to the ground.
  if (opts.landingLight) {
    const nr = rotatePoint([0, -0.2 * scale, 5.2 * scale], body.yaw, body.pitch, body.roll);
    const noseP = projectPoint(cam, body.x + nr[0], body.y + nr[1], body.z + nr[2]);
    const gndP = projectPoint(cam, body.x + nr[0] + Math.sin(body.yaw) * 26, 7.6, body.z + nr[2] + Math.cos(body.yaw) * 26);
    if (noseP && gndP) {
      const cone = ctx.createLinearGradient(noseP.x, noseP.y, gndP.x, gndP.y);
      cone.addColorStop(0, 'rgba(255,240,190,0.5)');
      cone.addColorStop(1, 'rgba(255,240,190,0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(noseP.x, noseP.y);
      ctx.lineTo(gndP.x - 46, gndP.y);
      ctx.lineTo(gndP.x + 46, gndP.y);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,246,200,0.35)';
      ctx.beginPath(); ctx.ellipse(gndP.x, gndP.y, 52, 13, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Prop disc + blades at the nose.
  const noseLocal = rotatePoint([0, 0, 5.45 * scale], body.yaw, body.pitch, body.roll);
  const nose = projectPoint(cam, body.x + noseLocal[0], body.y + noseLocal[1], body.z + noseLocal[2]);
  if (nose) {
    const r = 1.9 * scale * nose.scale;
    ctx.fillStyle = 'rgba(255,255,255,0.32)';
    ctx.beginPath(); ctx.ellipse(nose.x, nose.y, r * 0.3, r, body.roll * 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(40,40,46,0.75)';
    ctx.lineWidth = Math.max(1.4, r * 0.055);
    const a = body.propAngle || 0;
    for (const off of [0, Math.PI]) {
      ctx.beginPath();
      ctx.moveTo(nose.x, nose.y);
      ctx.lineTo(nose.x + Math.cos(a + off) * r * 0.28, nose.y + Math.sin(a + off) * r);
      ctx.stroke();
    }
    ctx.fillStyle = css(shadeColor(livery.spinner || livery.accent, 0.85));
    ctx.beginPath(); ctx.arc(nose.x, nose.y, Math.max(2, r * 0.13), 0, Math.PI * 2); ctx.fill();
  }
  return nose;
}

export function drawGroundShadow(ctx, cam, world, body) {
  const gy = Math.max(0, world.heightAt(body.x, body.z));
  const p = projectPoint(cam, body.x + 7, gy + 0.6, body.z + 5);
  if (!p) return;
  const alt = Math.max(0, body.y - gy);
  const w = (9 + alt * 0.06) * p.scale;
  ctx.fillStyle = `rgba(10,16,24,${Math.max(0.08, 0.3 - alt * 0.0012)})`;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, w, w * 0.28, 0, 0, Math.PI * 2); ctx.fill();
  // Wing bar so the shadow reads as an aircraft, not a blob.
  ctx.beginPath(); ctx.ellipse(p.x, p.y, w * 1.25, w * 0.09, 0, 0, Math.PI * 2); ctx.fill();
}

export function drawContrails(ctx, cam, run) {
  if (run.trail.length < 6) return;
  for (const side of [-1, 1]) {
    ctx.strokeStyle = 'rgba(250,252,255,0.42)';
    ctx.lineCap = 'round';
    let prev = null;
    for (let i = 0; i < run.trail.length; i += 2) {
      const tp = run.trail[i];
      const p = projectPoint(cam, tp.x + side * 7.3, tp.y + 1.8, tp.z - 0.5);
      if (!p) { prev = null; continue; }
      if (prev) {
        ctx.lineWidth = Math.max(1, (i / run.trail.length) * 8);
        ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(p.x, p.y); ctx.stroke();
      }
      prev = p;
    }
  }
}
