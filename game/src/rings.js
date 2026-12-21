// GALE COAST: CROSSWIND COURIER — chunky 3D torus target rings: beveled gold
// bands, numbered pennants, shear ribbons through the hero gate, guide beam.

import { projectPoint, css, mixColor, hazeMix } from './project.js';

const RING_COLORS = {
  open: [255, 180, 64],
  passed: [96, 220, 140],
  grazed: [255, 224, 110],
  missed: [160, 128, 128],
};

function ringEllipse(ctx, cx, cy, rx, ry, tilt) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, tilt, 0, Math.PI * 2);
}

export function drawRing(ctx, cam, ring, pal, isNext, t, run) {
  const c = projectPoint(cam, ring.x, ring.y, ring.z);
  if (!c || c.depth > 2400) return null;
  const rPx = ring.r * c.scale;
  if (rPx < 3) return null;
  const col = ring.state === 'open' ? (pal.ringGlow || RING_COLORS.open) : (RING_COLORS[ring.state] || RING_COLORS.open);
  const hazed = mixColor(col, pal.haze, hazeMix(c.depth) * 0.45);
  // Foreshortening from the viewing angle: the ring faces the course, so a
  // crabbed camera sees it as a tilted ellipse.
  const tilt = Math.max(-0.3, Math.min(0.3, (cam.yaw - Math.atan2(ring.x - cam.x, ring.z - cam.z)) * 0.6));
  const ry = rPx * (0.86 - Math.abs(tilt) * 0.4);
  const tube = Math.max(3, rPx * 0.17);

  // Guide beam + mooring buoys under the next gate.
  if (isNext && ring.state === 'open') {
    const base = projectPoint(cam, ring.x, 0.5, ring.z);
    if (base) {
      const beam = ctx.createLinearGradient(c.x, c.y + ry, base.x, base.y);
      beam.addColorStop(0, 'rgba(255,224,150,0.3)');
      beam.addColorStop(1, 'rgba(255,224,150,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(c.x - rPx * 0.18, c.y + ry * 0.9);
      ctx.lineTo(c.x + rPx * 0.18, c.y + ry * 0.9);
      ctx.lineTo(base.x + rPx * 0.32, base.y);
      ctx.lineTo(base.x - rPx * 0.32, base.y);
      ctx.closePath(); ctx.fill();
      for (const sx of [-0.8, 0.8]) {
        const b = projectPoint(cam, ring.x + sx * ring.r, 0.8, ring.z);
        if (!b) continue;
        const bs = Math.max(2, b.scale * 1.8);
        ctx.fillStyle = '#d64538';
        ctx.beginPath(); ctx.arc(b.x, b.y, bs, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffe9a8';
        ctx.beginPath(); ctx.arc(b.x, b.y - bs * 1.2, bs * 0.4, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  // Shear ribbons: bold gust arrows streaming sideways through the hero
  // gate, direction from the live crab so the crosswind is visible.
  if (isNext && ring.state === 'open' && run) {
    const dir = (run.crabDeg || 0) >= 0 ? 1 : -1;
    ctx.lineWidth = Math.max(3, rPx * 0.055);
    for (let k = 0; k < 4; k++) {
      const yy = c.y - ry * 0.55 + k * ry * 0.36;
      const phase = ((t * 90 + k * 47) % (rPx * 1.5)) - rPx * 0.75;
      const x0 = c.x + phase - dir * rPx * 0.42, x1 = c.x + phase + dir * rPx * 0.42;
      ctx.strokeStyle = 'rgba(10,20,36,0.55)';
      ctx.beginPath(); ctx.moveTo(x0, yy + 2); ctx.lineTo(x1, yy + 5); ctx.stroke();
      ctx.strokeStyle = 'rgba(190,240,255,0.92)';
      ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x1, yy + 3); ctx.stroke();
      ctx.fillStyle = 'rgba(190,240,255,0.95)';
      ctx.beginPath();
      ctx.moveTo(x1 + dir * rPx * 0.09, yy + 3);
      ctx.lineTo(x1 - dir * 2, yy - rPx * 0.05);
      ctx.lineTo(x1 - dir * 2, yy + 3 + rPx * 0.05);
      ctx.closePath(); ctx.fill();
    }
  }

  // Chunky beveled torus: dark rim, gold body, bright top bevel, inner shade.
  const pulse = isNext ? 1 + Math.sin(t * 3.2) * 0.05 : 1;
  ctx.strokeStyle = css(mixColor(hazed, [90, 54, 10], 0.55), 0.95);
  ctx.lineWidth = tube * 1.24 * pulse;
  ringEllipse(ctx, c.x, c.y, rPx * pulse, ry * pulse, tilt);
  ctx.stroke();
  ctx.strokeStyle = css(hazed);
  ctx.lineWidth = tube * pulse;
  ringEllipse(ctx, c.x, c.y, rPx * pulse, ry * pulse, tilt);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,246,214,0.9)';
  ctx.lineWidth = Math.max(1.6, tube * 0.34);
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, rPx * pulse, ry * pulse, tilt, Math.PI * 1.08, Math.PI * 1.72);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(120,72,16,0.55)';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, rPx * pulse, ry * pulse, tilt, Math.PI * 0.14, Math.PI * 0.72);
  ctx.stroke();
  if (isNext) {
    ctx.strokeStyle = css(hazed, 0.3);
    ctx.lineWidth = tube * 2.1;
    ringEllipse(ctx, c.x, c.y, rPx * pulse, ry * pulse, tilt);
    ctx.stroke();
  }

  // Numbered pennant: flag at the ring's upper right, numeral ≥40 px on the
  // hero gate, smaller but legible on the receding rings.
  if (rPx > 16) {
    const fx = c.x + rPx * 0.88, fy = c.y - ry * 0.86;
    const fw = Math.max(30, rPx * 0.62), fh = Math.max(20, rPx * 0.42);
    ctx.fillStyle = ring.state === 'open' ? '#ff7a1a' : css(hazed);
    ctx.beginPath();
    ctx.moveTo(fx, fy); ctx.lineTo(fx + fw, fy + fh * 0.22); ctx.lineTo(fx, fy + fh);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.max(17, fh * 0.92)}px "Arial Narrow", Arial, sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(String(ring.index + 1), fx + 4, fy + fh * 0.74);
  }
  return { x: c.x, y: c.y, rPx, depth: c.depth };
}

export function drawRings(ctx, cam, run, pal, t) {
  // Far to near so the hero gate overdraws the receding ones cleanly.
  const list = run.world.rings
    .map((ring, i) => ({ ring, i, d: ring.z - cam.z }))
    .filter((e) => e.d > -60 && e.d < 2400)
    .sort((a, b) => b.d - a.d);
  let hero = null;
  for (const e of list) {
    const pos = drawRing(ctx, cam, e.ring, pal, e.i === run.nextRing, t, run);
    if (e.i === run.nextRing) hero = pos;
  }
  return hero;
}
