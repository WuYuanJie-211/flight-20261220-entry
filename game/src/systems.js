// GALE COAST: CROSSWIND COURIER — drawn decision systems: thermal columns,
// squall rain shafts, bullseye drop zones with CCIP ellipse and live sacks,
// PAPI lights, rival wingtip-vortex ribbons and ILS needles. Every visual
// reads engine state (world arrays + run), never painted decoration.

import { projectPoint, css, mixColor, hazeMix, VIEW_W, VIEW_H } from './project.js';
import { approachState } from './engine.js';
import { COURSE, courseCenterX } from './data.js';

// Rising spiral markers over sunlit fields; the column brightens when the
// plane is inside it and the lift readout is live.
export function drawThermals(ctx, cam, run, pal, t) {
  for (const th of run.world.thermals) {
    const base = projectPoint(cam, th.x, Math.max(0, run.world.heightAt(th.x, th.z)), th.z);
    if (!base || base.depth > 2200) continue;
    const top = projectPoint(cam, th.x, th.top, th.z);
    if (!top) continue;
    const active = run.inThermal && Math.hypot(run.plane.x - th.x, run.plane.z - th.z) < th.r;
    const col = active ? 'rgba(140,255,220,' : 'rgba(200,240,255,';
    for (let k = 0; k < 5; k++) {
      const f = ((t * 0.24 + k / 5 + th.index * 0.17) % 1);
      const y = base.y + (top.y - base.y) * f;
      const r = th.r * base.scale * (0.55 + f * 0.5);
      if (r < 3) continue;
      ctx.strokeStyle = `${col}${(0.5 * (1 - f * 0.6)).toFixed(2)})`;
      ctx.lineWidth = Math.max(1.6, r * 0.09);
      ctx.beginPath();
      ctx.ellipse(base.x + (top.x - base.x) * f, y, r, r * 0.24, 0, Math.PI * 0.08, Math.PI * 1.35);
      ctx.stroke();
    }
    if (base.depth < 900) {
      ctx.fillStyle = active ? '#8cffd8' : 'rgba(220,244,255,0.85)';
      ctx.font = `800 ${Math.max(13, 20 * base.scale * 0.24)}px "Arial Narrow", Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(`THERMAL +${th.lift.toFixed(1)}`, base.x, base.y - 6);
    }
  }
}

// Dark rain shafts with gust streaks; the cell the plane is inside flashes
// its push value so the squall shove is legible in the frame.
export function drawSqualls(ctx, cam, run, pal, t) {
  for (const sq of run.world.squalls) {
    const base = projectPoint(cam, sq.x, 0, sq.z);
    if (!base || base.depth > 2600) continue;
    const top = projectPoint(cam, sq.x, 300, sq.z);
    if (!top) continue;
    const w = sq.r * base.scale;
    if (w < 8) continue;
    const shaft = ctx.createLinearGradient(0, top.y, 0, base.y);
    shaft.addColorStop(0, 'rgba(52,64,84,0.34)');
    shaft.addColorStop(0.75, 'rgba(70,84,104,0.24)');
    shaft.addColorStop(1, 'rgba(90,104,124,0.07)');
    ctx.fillStyle = shaft;
    ctx.beginPath();
    ctx.moveTo(top.x - w * 0.5, top.y);
    ctx.lineTo(top.x + w * 0.5, top.y);
    ctx.lineTo(base.x + w * 0.82, base.y);
    ctx.lineTo(base.x - w * 0.82, base.y);
    ctx.closePath(); ctx.fill();
    // Rain streaks inside the shaft.
    ctx.strokeStyle = 'rgba(215,232,248,0.4)';
    ctx.lineWidth = Math.max(1, w * 0.02);
    for (let k = 0; k < 9; k++) {
      const fx = ((k * 37 + Math.floor(t * 130)) % 100) / 100;
      const x = base.x - w + fx * w * 2;
      const y = top.y + ((k * 53 + Math.floor(t * 210)) % Math.max(20, base.y - top.y));
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 12); ctx.stroke();
    }
    // Dark cloud cap.
    ctx.fillStyle = 'rgba(58,70,92,0.62)';
    ctx.beginPath();
    ctx.ellipse(top.x, top.y, w * 0.72, w * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();
    if (base.depth < 1100) {
      ctx.fillStyle = 'rgba(230,240,250,0.92)';
      ctx.font = `800 ${Math.max(13, 19 * base.scale * 0.24)}px "Arial Narrow", Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(`SQUALL ${Math.round(sq.push * 1.94)}KT`, base.x, base.y - 8);
    }
  }
}

function groundCircle(ctx, cam, cx, cy, cz, r, stroke, width, fill) {
  ctx.beginPath();
  let started = false;
  for (let k = 0; k <= 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    const p = projectPoint(cam, cx + Math.cos(a) * r, cy + 0.6, cz + Math.sin(a) * r);
    if (!p) { started = false; continue; }
    if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
  }
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
}

// Bullseye zones (barge or shore pad), the CCIP prediction ellipse, and any
// sack currently falling under its chute.
export function drawDropSystem(ctx, cam, run, pal, t) {
  for (const zone of run.world.dropZones) {
    const c = projectPoint(cam, zone.x, zone.y, zone.z);
    if (!c || c.depth > 2400) continue;
    const isNext = zone.index === run.nextZone && run.sacksLeft > 0;
    const graded = run.drops.find((d) => d.zone === zone.index);
    if (zone.barge) {
      const bw = 46 * c.scale, bh = 4 * c.scale;
      ctx.fillStyle = '#4a3a30';
      ctx.fillRect(c.x - bw, c.y - bh, bw * 2, bh * 1.6);
      ctx.fillStyle = '#6a5240';
      ctx.fillRect(c.x - bw, c.y - bh, bw * 2, bh * 0.5);
    }
    const ringCol = graded ? (graded.award >= 1200 ? '#5ee88a' : graded.award > 0 ? '#ffd76a' : '#c8c8c8') : '#ffffff';
    groundCircle(ctx, cam, zone.x, zone.y, zone.z, zone.rOuter, ringCol, Math.max(2, 3 * c.scale * 0.3), 'rgba(255,90,60,0.18)');
    groundCircle(ctx, cam, zone.x, zone.y, zone.z, zone.rInner, ringCol, Math.max(2, 3 * c.scale * 0.3), 'rgba(255,255,255,0.2)');
    groundCircle(ctx, cam, zone.x, zone.y, zone.z, zone.rBull, '#ff5a3a', Math.max(2.4, 4 * c.scale * 0.3), 'rgba(255,90,58,0.55)');
    // Zone flag + number.
    const fh = Math.max(12, 16 * c.scale * 0.5);
    ctx.strokeStyle = '#eef2f6';
    ctx.lineWidth = Math.max(1.2, c.scale * 0.2);
    ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x, c.y - fh); ctx.stroke();
    ctx.fillStyle = isNext ? '#ff5a3a' : '#8a97a5';
    ctx.beginPath();
    ctx.moveTo(c.x, c.y - fh); ctx.lineTo(c.x + fh * 0.9, c.y - fh * 0.82); ctx.lineTo(c.x, c.y - fh * 0.64);
    ctx.closePath(); ctx.fill();
    if (c.depth < 1200) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${Math.max(14, fh * 0.8)}px "Arial Narrow", Arial, sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillText(String(zone.index + 1), c.x + 3, c.y - fh * 0.66);
    }
  }

  // CCIP ellipse at the predicted impact (hidden while that zone's sack is
  // already falling — the sack itself is the marker then).
  const ccip = run.ccip;
  if (ccip && run.sacks.length === 0) {
    const zone = run.world.dropZones[ccip.zone];
    const p = projectPoint(cam, ccip.x, zone ? zone.y : 0, ccip.z);
    if (p) {
      const r = Math.max(6, ccip.ellipseR * p.scale);
      ctx.strokeStyle = ccip.dist <= zone.rBull ? '#5ee88a' : '#ffd76a';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(p.x - r * 0.5, p.y); ctx.lineTo(p.x + r * 0.5, p.y);
      ctx.moveTo(p.x, p.y - r * 0.3); ctx.lineTo(p.x, p.y + r * 0.3);
      ctx.stroke();
    }
  }

}

// Falling sacks, drawn after the plane so a just-released sack reads below
// the tail instead of vanishing behind it.
export function drawSacks(ctx, cam, run) {
  for (const s of run.sacks) {
    const p = projectPoint(cam, s.x, s.y, s.z);
    if (!p) continue;
    const u = Math.max(3, p.scale);
    if (s.age >= 0.3) {
      ctx.fillStyle = '#ff7a1a';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - 3.4 * u, 2.6 * u, 1.1 * u, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#f4f7fb';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - 3.4 * u, 1.2 * u, 1.1 * u, 0, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = 'rgba(240,246,252,0.8)';
      ctx.lineWidth = Math.max(1, u * 0.14);
      ctx.beginPath();
      ctx.moveTo(p.x - 2.4 * u, p.y - 3.2 * u); ctx.lineTo(p.x, p.y - 0.6 * u);
      ctx.moveTo(p.x + 2.4 * u, p.y - 3.2 * u); ctx.lineTo(p.x, p.y - 0.6 * u);
      ctx.stroke();
    }
    ctx.fillStyle = '#c8a165';
    ctx.fillRect(p.x - 0.9 * u, p.y - 0.7 * u, 1.8 * u, 1.5 * u);
    ctx.fillStyle = '#8a6a3e';
    ctx.fillRect(p.x - 0.9 * u, p.y - 0.7 * u, 1.8 * u, 0.4 * u);
  }
}

// Wingtip vortex ribbons trailing a rival: two translucent spirals whose
// brightness shows the slipstream the player can ride.
export function drawVortex(ctx, cam, run, courier, t) {
  const c = courier;
  for (const side of [-1, 1]) {
    ctx.strokeStyle = 'rgba(235,246,255,0.4)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    let started = false;
    for (let k = 0; k <= 10; k++) {
      const back = k * 6;
      const wx = c.x + side * 7.4 + Math.sin(c.yaw) * -back + Math.sin(t * 6 + k) * 0.7;
      const wz = c.z - Math.cos(c.yaw) * back;
      const wy = c.y + 1.8 - k * 0.22;
      const p = projectPoint(cam, wx, wy, wz);
      if (!p) { started = false; continue; }
      if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
}

// Four-light PAPI beside the far threshold, lit from the live glide angle.
export function drawPapi(ctx, cam, run, t, body) {
  const endCx = courseCenterX(13880);
  const st = approachState(run, body);
  const base = projectPoint(cam, endCx - COURSE.endRunway.halfWidth - 7, 1.4, COURSE.endRunway.z0 + 110);
  if (!base || base.depth > 1600) return;
  const u = Math.max(2.2, base.scale * 1.1);
  for (let k = 0; k < 4; k++) {
    const white = st.papi[k] === 'W';
    ctx.fillStyle = '#22262c';
    ctx.fillRect(base.x + k * u * 2.6 - u * 0.8, base.y - u * 0.8, u * 1.6, u * 1.6);
    ctx.fillStyle = white ? '#ffffff' : '#ff3a2a';
    ctx.beginPath(); ctx.arc(base.x + k * u * 2.6, base.y, u * 0.62, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = white ? 'rgba(255,255,255,0.35)' : 'rgba(255,58,42,0.35)';
    ctx.beginPath(); ctx.arc(base.x + k * u * 2.6, base.y, u * 1.25, 0, Math.PI * 2); ctx.fill();
  }
}

// ILS needles: localiser (horizontal) and glideslope (vertical) diamonds
// against dot scales, drawn as a compact instrument at (x, y).
export function drawIls(ctx, run, x, y, w) {
  const st = approachState(run);
  const h = w;
  ctx.fillStyle = 'rgba(10,20,36,0.82)';
  ctx.strokeStyle = 'rgba(180,210,240,0.45)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill(); ctx.stroke();
  const cx = x + w / 2, cy = y + h / 2;
  ctx.strokeStyle = 'rgba(200,220,244,0.5)';
  ctx.lineWidth = 1;
  for (let d = -2; d <= 2; d++) {
    ctx.beginPath(); ctx.arc(cx + d * w * 0.16, cy, 2, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy + d * h * 0.16, 2, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,215,106,0.9)';
  ctx.beginPath();
  ctx.moveTo(cx, y + 6); ctx.lineTo(cx, y + h - 6);
  ctx.moveTo(x + 6, cy); ctx.lineTo(x + w - 6, cy);
  ctx.stroke();
  const diamond = (dx, dy, col) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(dx, dy - 6); ctx.lineTo(dx + 5, dy); ctx.lineTo(dx, dy + 6); ctx.lineTo(dx - 5, dy);
    ctx.closePath(); ctx.fill();
  };
  diamond(cx + st.locDots * w * 0.16, cy + h * 0.34, '#5ee88a');
  diamond(cx + w * 0.34, cy - st.gsDots * h * 0.16, '#ffd76a');
  ctx.fillStyle = '#dfeaf6';
  ctx.font = `800 ${Math.max(11, w * 0.13)}px "Arial Narrow", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('ILS', cx, y + 15);
  ctx.fillText(`${st.glideDeg.toFixed(1)}°`, cx, y + h - 6);
  return st;
}

export { css, mixColor, hazeMix, VIEW_W, VIEW_H };
