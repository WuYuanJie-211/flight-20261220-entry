// GALE COAST: CROSSWIND MAIL — torus target rings with glow, inner depth
// ring, numbered pennants, and a guide beam with mooring buoys on the next gate.

import { projectPoint, css, mixColor, hazeMix, VIEW_W, VIEW_H } from './project.js';

const RING_COLORS = {
  open: [255, 176, 64],
  passed: [96, 220, 140],
  grazed: [255, 220, 110],
  missed: [150, 120, 120],
};

export function drawRing(ctx, cam, ring, pal, isNext, t, planePos) {
  const c = projectPoint(cam, ring.x, ring.y, ring.z);
  if (!c || c.depth > 2600) return;
  const rPx = ring.r * c.scale;
  if (rPx < 3) return;
  const col = ring.state === 'open' ? (pal.ringGlow || RING_COLORS.open) : (RING_COLORS[ring.state] || RING_COLORS.open);
  const hazed = mixColor(col, pal.haze, hazeMix(c.depth) * 0.5);
  const tube = Math.max(3, rPx * 0.09);

  // Guide beam + mooring buoys: the next gate is anchored to the sea below.
  if (isNext && ring.state === 'open') {
    const base = projectPoint(cam, ring.x, 0.5, ring.z);
    if (base) {
      const beam = ctx.createLinearGradient(c.x, c.y + rPx, base.x, base.y);
      beam.addColorStop(0, 'rgba(255,220,150,0.28)');
      beam.addColorStop(1, 'rgba(255,220,150,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(c.x - rPx * 0.16, c.y + rPx * 0.9);
      ctx.lineTo(c.x + rPx * 0.16, c.y + rPx * 0.9);
      ctx.lineTo(base.x + rPx * 0.3, base.y);
      ctx.lineTo(base.x - rPx * 0.3, base.y);
      ctx.closePath(); ctx.fill();
      for (const sx of [-0.72, 0.72]) {
        const b = projectPoint(cam, ring.x + sx * ring.r, 0.8, ring.z);
        if (!b) continue;
        const bs = Math.max(2, b.scale * 1.6);
        ctx.fillStyle = '#d64538';
        ctx.beginPath(); ctx.ellipse(b.x, b.y, bs, bs * 0.7, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f4f7fb';
        ctx.fillRect(b.x - bs * 0.3, b.y - bs * 1.5, bs * 0.6, bs * 0.9);
      }
    }
  }

  // Inner depth ring: the far rim of the torus, offset along the view axis.
  const inner = projectPoint(cam, ring.x, ring.y, ring.z + 3.2);
  if (inner) {
    ctx.strokeStyle = css(mixColor(hazed, [60, 40, 20], 0.45), 0.85);
    ctx.lineWidth = tube * 0.8;
    ctx.beginPath(); ctx.arc(inner.x, inner.y, rPx * 0.94, 0, Math.PI * 2); ctx.stroke();
  }

  // Main torus rim with glow; lit arc on the sun side, shaded arc opposite.
  // The next gate gets a thicker rim and an outer halo ring so it reads as
  // the focal point ahead of the plane, not as background decoration.
  if (isNext && ring.state === 'open') {
    ctx.strokeStyle = 'rgba(255,214,120,0.4)';
    ctx.lineWidth = Math.max(3, tube * 0.55);
    ctx.beginPath(); ctx.arc(c.x, c.y, rPx * 1.17, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.save();
  ctx.shadowColor = css(hazed, 0.9);
  ctx.shadowBlur = isNext ? Math.min(38, rPx * 0.3) : Math.min(14, rPx * 0.1);
  ctx.strokeStyle = css(hazed);
  ctx.lineWidth = isNext ? tube * 1.35 : tube;
  ctx.beginPath(); ctx.arc(c.x, c.y, rPx, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = css(mixColor(hazed, [255, 255, 255], 0.55), 0.9);
  ctx.lineWidth = tube * 0.45;
  ctx.beginPath(); ctx.arc(c.x, c.y, rPx, Math.PI * 1.05, Math.PI * 1.75); ctx.stroke();
  ctx.strokeStyle = css(mixColor(hazed, [40, 26, 10], 0.5), 0.8);
  ctx.beginPath(); ctx.arc(c.x, c.y, rPx, Math.PI * 0.1, Math.PI * 0.7); ctx.stroke();

  // Pulsing guide chevrons on the next ring only, reaching past the halo
  // so the gate reads as the focal point even at thumbnail size.
  if (isNext && ring.state === 'open') {
    const pulse = 0.5 + 0.5 * Math.sin(t * 4);
    ctx.strokeStyle = `rgba(255,240,200,${0.4 + pulse * 0.4})`;
    ctx.lineWidth = Math.max(2.5, tube * 0.6);
    for (const a of [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75]) {
      const x1 = c.x + Math.cos(a) * rPx * 1.26, y1 = c.y + Math.sin(a) * rPx * 1.26;
      const x2 = c.x + Math.cos(a) * rPx * 0.88, y2 = c.y + Math.sin(a) * rPx * 0.88;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
  }

  // Number pennant: a gold flag on a short mast, sized to stay readable at
  // review scale; the next gate adds its distance. The pennant rides the
  // lower right of the rim, but flips to the upper right when the lower
  // anchor would sink behind the cockpit panel or off the frame bottom
  // (the ring-18 pennant was clipped by the panel in the gale-wall shot),
  // and the flag flips left when it would run off the right edge.
  if (rPx > 26) {
    const fh = Math.max(20, Math.min(64, rPx * 0.42));
    const fw = fh * 1.5;
    let ang = 0.5; // lower right, clear of chips and the heading tape
    let mx = c.x + Math.cos(ang) * rPx, my = c.y + Math.sin(ang) * rPx;
    if (my > VIEW_H * 0.55) {
      ang = -0.55; // upper right: flag stays above the panel line
      mx = c.x + Math.cos(ang) * rPx;
      my = c.y + Math.sin(ang) * rPx;
    }
    my = Math.max(fh * 1.25 + 6, Math.min(VIEW_H - 8, my));
    const flip = mx + fw > VIEW_W - 10;
    const dir = flip ? -1 : 1;
    ctx.strokeStyle = 'rgba(30,30,36,0.9)';
    ctx.lineWidth = Math.max(2, fh * 0.07);
    ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx, my - fh * 1.15); ctx.stroke();
    ctx.fillStyle = isNext ? '#ffc83d' : '#f4e4c1';
    ctx.beginPath();
    ctx.moveTo(mx, my - fh * 1.15);
    ctx.lineTo(mx + dir * fw, my - fh * 0.92);
    ctx.lineTo(mx, my - fh * 0.68);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1c1408';
    ctx.font = `800 ${Math.round(fh * 0.52)}px "Arial Narrow", Arial, sans-serif`;
    ctx.textAlign = flip ? 'right' : 'left';
    ctx.fillText(String(ring.index + 1), mx + dir * fh * 0.14, my - fh * 0.78);
    if (isNext && planePos) {
      const d = Math.round(Math.hypot(ring.x - planePos.x, ring.y - planePos.y, ring.z - planePos.z));
      ctx.font = `700 ${Math.round(Math.max(16, fh * 0.4))}px Arial, sans-serif`;
      ctx.strokeStyle = 'rgba(8,18,34,0.85)';
      ctx.lineWidth = 4;
      ctx.strokeText(`${d} m`, mx + dir * fh * 0.1, my - fh * 0.3);
      ctx.fillStyle = 'rgba(255,240,200,0.95)';
      ctx.fillText(`${d} m`, mx + dir * fh * 0.1, my - fh * 0.3);
    }
  }
}

export function drawRings(ctx, cam, run, pal, t) {
  // The live window of the course: the ring just threaded (once clear of the
  // camera) and the next three gates. Distant gates would read as clutter.
  const list = run.world.rings
    .filter((r) => r.index >= run.nextRing - 1 && r.index <= run.nextRing + 2)
    .sort((a, b) => b.z - a.z);
  for (const ring of list) {
    const c = projectPoint(cam, ring.x, ring.y, ring.z);
    if (!c || c.depth < 30) continue;
    drawRing(ctx, cam, ring, pal, ring.index === run.nextRing, t, run.plane);
  }
}
