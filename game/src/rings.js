// GALE COAST — torus target rings with glow, inner depth ring and number pennants.

import { projectPoint, css, mixColor, hazeMix } from './project.js';

const RING_COLORS = {
  open: [255, 176, 64],
  passed: [96, 220, 140],
  grazed: [255, 220, 110],
  missed: [150, 120, 120],
};

export function drawRing(ctx, cam, ring, pal, isNext, t) {
  const c = projectPoint(cam, ring.x, ring.y, ring.z);
  if (!c || c.depth > 2600) return;
  const rPx = ring.r * c.scale;
  if (rPx < 3) return;
  const col = RING_COLORS[ring.state] || RING_COLORS.open;
  const hazed = mixColor(col, pal.haze, hazeMix(c.depth) * 0.5);
  const tube = Math.max(2.2, rPx * 0.075);

  // Inner depth ring: the far rim of the torus, offset along the view axis.
  const inner = projectPoint(cam, ring.x, ring.y, ring.z + 3.2);
  if (inner) {
    ctx.strokeStyle = css(mixColor(hazed, [60, 40, 20], 0.45), 0.85);
    ctx.lineWidth = tube * 0.8;
    ctx.beginPath(); ctx.arc(inner.x, inner.y, rPx * 0.94, 0, Math.PI * 2); ctx.stroke();
  }

  // Main torus rim with glow; lit arc on the sun side, shaded arc opposite.
  ctx.save();
  ctx.shadowColor = css(hazed, 0.9);
  ctx.shadowBlur = isNext ? Math.min(30, rPx * 0.22) : Math.min(14, rPx * 0.1);
  ctx.strokeStyle = css(hazed);
  ctx.lineWidth = tube;
  ctx.beginPath(); ctx.arc(c.x, c.y, rPx, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = css(mixColor(hazed, [255, 255, 255], 0.55), 0.9);
  ctx.lineWidth = tube * 0.45;
  ctx.beginPath(); ctx.arc(c.x, c.y, rPx, Math.PI * 1.05, Math.PI * 1.75); ctx.stroke();
  ctx.strokeStyle = css(mixColor(hazed, [40, 26, 10], 0.5), 0.8);
  ctx.beginPath(); ctx.arc(c.x, c.y, rPx, Math.PI * 0.1, Math.PI * 0.7); ctx.stroke();

  // Pulsing guide chevrons on the next ring only.
  if (isNext && ring.state === 'open') {
    const pulse = 0.5 + 0.5 * Math.sin(t * 4);
    ctx.strokeStyle = `rgba(255,240,200,${0.35 + pulse * 0.4})`;
    ctx.lineWidth = Math.max(2, tube * 0.5);
    for (const a of [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75]) {
      const x1 = c.x + Math.cos(a) * rPx * 1.12, y1 = c.y + Math.sin(a) * rPx * 1.12;
      const x2 = c.x + Math.cos(a) * rPx * 0.9, y2 = c.y + Math.sin(a) * rPx * 0.9;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
  }

  // Number pennant on a pole beside the ring, never over the aperture.
  if (rPx > 26) {
    const px = c.x + rPx * 1.18, py = c.y - rPx * 0.55;
    ctx.strokeStyle = 'rgba(30,34,44,0.85)';
    ctx.lineWidth = Math.max(1.6, tube * 0.3);
    ctx.beginPath(); ctx.moveTo(px, py + rPx * 0.7); ctx.lineTo(px, py - rPx * 0.28); ctx.stroke();
    ctx.fillStyle = css(mixColor(hazed, [255, 255, 255], 0.15));
    ctx.beginPath();
    ctx.moveTo(px, py - rPx * 0.28); ctx.lineTo(px + rPx * 0.52, py - rPx * 0.16); ctx.lineTo(px, py - rPx * 0.04);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(24,20,16,0.92)';
    ctx.font = `700 ${Math.max(11, rPx * 0.2)}px Arial, sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(String(ring.index + 1), px + rPx * 0.07, py - rPx * 0.1);
  }
}

export function drawRings(ctx, cam, run, pal, t) {
  // Only the live window of the course: the ring just threaded (once it is clear of
  // the camera) and the next three gates. Distant gates would read as clutter.
  const list = run.world.rings
    .filter((r) => r.index >= run.nextRing - 1 && r.index <= run.nextRing + 2)
    .sort((a, b) => b.z - a.z);
  for (const ring of list) {
    const c = projectPoint(cam, ring.x, ring.y, ring.z);
    if (!c || c.depth < 30) continue;
    drawRing(ctx, cam, ring, pal, ring.index === run.nextRing, t);
  }
}
