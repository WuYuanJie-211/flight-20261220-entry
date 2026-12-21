// GALE COAST: CROSSWIND COURIER — drawn decision systems: thermals, squall
// rain curtains, bullseye zones with CCIP projection, live sacks, PAPI,
// vortex ribbons, ILS needles. Every visual reads engine state.

import { projectPoint, css, mixColor, hazeMix, VIEW_W, VIEW_H } from './project.js';
import { approachState } from './engine.js';
import { COURSE, courseCenterX } from './data.js';

export function drawThermals(ctx, cam, run, pal, t) {
  for (const th of run.world.thermals) {
    const base = projectPoint(cam, th.x, Math.max(0, run.world.heightAt(th.x, th.z)), th.z);
    if (!base || base.depth > 2200) continue;
    const top = projectPoint(cam, th.x, th.top, th.z);
    if (!top) continue;
    const active = run.inThermal && Math.hypot(run.plane.x - th.x, run.plane.z - th.z) < th.r;
    const col = active ? 'rgba(140,255,220,' : 'rgba(190,235,255,';
    for (let k = 0; k < 6; k++) {
      const f = ((t * 0.24 + k / 6 + th.index * 0.17) % 1);
      const y = base.y + (top.y - base.y) * f;
      const r = th.r * base.scale * (0.55 + f * 0.5);
      if (r < 3) continue;
      const rot = f * Math.PI * 1.6 + th.index;
      ctx.strokeStyle = `${col}${(0.85 * (1 - f * 0.5)).toFixed(2)})`;
      ctx.lineWidth = Math.max(2.4, r * 0.14);
      ctx.beginPath();
      ctx.ellipse(base.x + (top.x - base.x) * f, y, r, r * 0.24, 0, rot, rot + Math.PI * 1.3);
      ctx.stroke();
    }
    if (base.depth < 900) {
      const fs = Math.max(15, 22 * base.scale * 0.24);
      ctx.font = `900 ${fs}px "Arial Narrow", Arial, sans-serif`;
      const label = `THERMAL +${th.lift.toFixed(1)}`;
      const lw = ctx.measureText(label).width + 18;
      ctx.fillStyle = 'rgba(10,20,32,0.78)';
      ctx.beginPath(); ctx.roundRect(base.x - lw / 2, base.y - fs - 12, lw, fs + 10, 7); ctx.fill();
      ctx.fillStyle = active ? '#8cffd8' : '#dff4ff';
      ctx.textAlign = 'center';
      ctx.fillText(label, base.x, base.y - 8);
    }
  }
}

export function drawSqualls(ctx, cam, run, pal, t) {
  for (const sq of run.world.squalls) {
    const base = projectPoint(cam, sq.x, 0, sq.z);
    if (!base || base.depth > 2600) continue;
    const top = projectPoint(cam, sq.x, 300, sq.z);
    if (!top) continue;
    const w = sq.r * base.scale;
    if (w < 8) continue;
    const shaft = ctx.createLinearGradient(0, top.y, 0, base.y);
    shaft.addColorStop(0, 'rgba(52,64,84,0.4)');
    shaft.addColorStop(0.75, 'rgba(70,84,104,0.28)');
    shaft.addColorStop(1, 'rgba(90,104,124,0.08)');
    ctx.fillStyle = shaft;
    ctx.beginPath();
    ctx.moveTo(top.x - w * 0.55, top.y);
    ctx.lineTo(top.x + w * 0.55, top.y);
    ctx.lineTo(base.x + w * 0.85, base.y);
    ctx.lineTo(base.x - w * 0.85, base.y);
    ctx.closePath(); ctx.fill();
    // Diagonal rain curtain hanging from the cloud base.
    ctx.strokeStyle = 'rgba(159,196,232,0.5)';
    ctx.lineWidth = Math.max(1.4, w * 0.03);
    const curtainH = Math.min(base.y - top.y, w * 1.1);
    for (let k = 0; k < 14; k++) {
      const fx = k / 13;
      const x = top.x - w * 0.62 + fx * w * 1.24 + ((k * 29 + Math.floor(t * 90)) % 9);
      const len = curtainH * (0.55 + ((k * 37) % 10) / 22);
      ctx.beginPath(); ctx.moveTo(x, top.y + w * 0.08); ctx.lineTo(x - len * 0.22, top.y + w * 0.08 + len); ctx.stroke();
    }
    // Rain streaks inside the shaft.
    ctx.strokeStyle = 'rgba(215,232,248,0.4)';
    ctx.lineWidth = Math.max(1, w * 0.02);
    for (let k = 0; k < 9; k++) {
      const fx = ((k * 37 + Math.floor(t * 130)) % 100) / 100;
      const x = base.x - w + fx * w * 2;
      const y = top.y + ((k * 53 + Math.floor(t * 210)) % Math.max(20, base.y - top.y));
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 12); ctx.stroke();
    }
    // Cloud: three overlapping slate lobes, no disc top.
    ctx.fillStyle = 'rgba(58,74,94,0.78)';
    for (const [ox, oy, rx, ry] of [[-0.46, 0.03, 0.44, 0.17], [0, -0.07, 0.5, 0.2], [0.46, 0.03, 0.44, 0.17]]) {
      ctx.beginPath();
      ctx.ellipse(top.x + ox * w, top.y + oy * w, w * rx, w * ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(88,104,128,0.5)';
    ctx.beginPath();
    ctx.ellipse(top.x, top.y - w * 0.1, w * 0.34, w * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    if (base.depth < 1900) {
      const fs = Math.max(15, 20 * base.scale * 0.24);
      ctx.font = `900 ${fs}px "Arial Narrow", Arial, sans-serif`;
      const label = `SQUALL ${Math.round(sq.push * 1.94)}KT`;
      const lw = ctx.measureText(label).width + 18;
      const ly = top.y + w * 0.3;
      ctx.fillStyle = 'rgba(10,20,32,0.85)';
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(top.x - lw / 2, ly, lw, fs + 10, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.textAlign = 'center';
      ctx.fillText(label, top.x, ly + fs + 2);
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

// Falling sacks, drawn after the plane: open chute, outlined mail sack with
// a MAIL label, and a ground shadow so height reads at a glance.
export function drawSacks(ctx, cam, run) {
  for (const s of run.sacks) {
    const p = projectPoint(cam, s.x, s.y, s.z);
    if (!p) continue;
    // Cap the draw scale: a just-released sack is metres from the camera and
    // would otherwise fill the frame with canopy.
    const u = Math.min(22, Math.max(3, p.scale));
    const zone = run.world.dropZones[s.zone];
    if (zone) {
      const g = projectPoint(cam, s.x, zone.y + 0.4, s.z);
      if (g) {
        ctx.fillStyle = 'rgba(10,20,32,0.3)';
        ctx.beginPath(); ctx.ellipse(g.x, g.y, 1.5 * u, 0.5 * u, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (s.age >= 0.1) {
      const cy = p.y - 4.4 * u;
      ctx.fillStyle = '#ff7a1a';
      ctx.strokeStyle = 'rgba(10,20,32,0.75)';
      ctx.lineWidth = Math.max(1.4, u * 0.08);
      ctx.beginPath();
      ctx.ellipse(p.x, cy, 3.4 * u, 1.35 * u, 0, Math.PI, 0);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f4f7fb';
      ctx.beginPath();
      ctx.ellipse(p.x, cy, 1.5 * u, 1.35 * u, 0, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = 'rgba(240,246,252,0.9)';
      ctx.lineWidth = Math.max(1.2, u * 0.12);
      ctx.beginPath();
      ctx.moveTo(p.x - 3.2 * u, cy); ctx.lineTo(p.x - 0.7 * u, p.y - 0.8 * u);
      ctx.moveTo(p.x + 3.2 * u, cy); ctx.lineTo(p.x + 0.7 * u, p.y - 0.8 * u);
      ctx.moveTo(p.x, cy - 0.4 * u); ctx.lineTo(p.x, p.y - 0.8 * u);
      ctx.stroke();
    }
    const sw = 1.5 * u, sh = 1.7 * u, sx = p.x - sw / 2, sy = p.y - 0.8 * u;
    ctx.fillStyle = '#c8a165';
    ctx.strokeStyle = 'rgba(10,20,32,0.85)';
    ctx.lineWidth = Math.max(1.6, u * 0.1);
    ctx.beginPath(); ctx.roundRect(sx, sy, sw, sh, 0.16 * u); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff7a1a';
    ctx.fillRect(sx, sy + sh * 0.14, sw, sh * 0.2);
    ctx.fillStyle = '#f4f7fb';
    ctx.fillRect(sx + sw * 0.14, sy + sh * 0.48, sw * 0.72, sh * 0.3);
    if (u > 9) {
      ctx.fillStyle = '#16233a';
      ctx.font = `900 ${Math.round(u * 0.42)}px "Arial Narrow", Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('MAIL', p.x, sy + sh * 0.72);
    }
  }
}

// CCIP projection overlay: framed, labelled reticle over the active
// bullseye, drawn after the plane. Sack and chute stay world-drawn.
export function drawCcipOverlay(ctx, cam, run) {
  const ccip = run.ccip;
  const sack = run.sacks[0];
  if (!ccip && !sack) return;
  const zone = run.world.dropZones[sack ? sack.zone : ccip.zone];
  if (!zone) return;
  const p = projectPoint(cam, zone.x, zone.y, zone.z);
  if (!p || p.depth > 2400) return;
  const rx = Math.max(46, Math.min(200, zone.rBull * p.scale * 1.9 + 30));
  const ry = rx * 0.42;
  ctx.strokeStyle = 'rgba(10,20,32,0.88)';
  ctx.lineWidth = 5.5;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(244,247,251,0.95)';
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
  // Corner brackets.
  ctx.strokeStyle = '#ffb020';
  ctx.lineWidth = 3.6;
  const bl = Math.min(26, rx * 0.3);
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const bx = p.x + sx * rx, by = p.y + sy * ry;
    ctx.beginPath();
    ctx.moveTo(bx - sx * bl, by); ctx.lineTo(bx, by); ctx.lineTo(bx, by - sy * bl * 0.6);
    ctx.stroke();
  }
  // Predicted impact cross + centre dot.
  const ip = ccip ? projectPoint(cam, ccip.x, zone.y, ccip.z) : p;
  if (ip) {
    ctx.strokeStyle = '#5ee88a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ip.x - 13, ip.y); ctx.lineTo(ip.x + 13, ip.y);
    ctx.moveTo(ip.x, ip.y - 8); ctx.lineTo(ip.x, ip.y + 8);
    ctx.stroke();
  }
  ctx.fillStyle = '#ff5a3a';
  ctx.beginPath(); ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2); ctx.fill();
  // Dashed leader from the falling sack to the impact cross.
  if (sack && ip) {
    const sp = projectPoint(cam, sack.x, sack.y, sack.z);
    if (sp) {
      ctx.strokeStyle = 'rgba(94,232,138,0.75)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 6]);
      ctx.beginPath(); ctx.moveTo(sp.x, sp.y); ctx.lineTo(ip.x, ip.y); ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  // Label pill: names the overlay as a projection, placed opposite the sack.
  const label = `CCIP ▸ BULLSEYE ${zone.index + 1}`;
  ctx.font = `900 20px "Arial Narrow", Arial, sans-serif`;
  const lw = ctx.measureText(label).width + 22;
  const sackP = sack ? projectPoint(cam, sack.x, sack.y, sack.z) : null;
  const labelLeft = sackP ? sackP.x > p.x - rx * 0.2 : false;
  const lx = labelLeft
    ? Math.max(8, p.x - rx * 0.75 - lw)
    : Math.max(8, Math.min(VIEW_W - lw - 8, p.x + rx * 0.55));
  const ly = Math.max(8, p.y - ry - 56);
  ctx.strokeStyle = 'rgba(255,176,32,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(lx + lw * (labelLeft ? 0.85 : 0.3), ly + 34); ctx.lineTo(p.x + (labelLeft ? -rx * 0.7 : rx * 0.7), p.y - ry * 0.7); ctx.stroke();
  ctx.fillStyle = 'rgba(10,20,32,0.88)';
  ctx.strokeStyle = '#ffb020';
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.roundRect(lx, ly, lw, 34, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffb020';
  ctx.textAlign = 'center';
  ctx.fillText(label, lx + lw / 2, ly + 24);
}

export function drawVortex(ctx, cam, run, courier, t) {
  const c = courier;
  for (const side of [-1, 1]) {
    for (const [alpha, width, off] of [[0.8, 3.6, 0], [0.5, 2.2, 1.1]]) {
      ctx.strokeStyle = `rgba(210,240,255,${alpha})`;
      ctx.lineWidth = width;
      ctx.beginPath();
      let started = false;
      for (let k = 0; k <= 12; k++) {
        const back = k * 6;
        const wx = c.x + side * 7.4 + Math.sin(c.yaw) * -back + Math.sin(t * 6 + k * 1.3 + off) * (0.7 + off);
        const wz = c.z - Math.cos(c.yaw) * back;
        const wy = c.y + 1.8 - k * 0.22 + Math.cos(t * 6 + k * 1.3 + off) * 0.5;
        const p = projectPoint(cam, wx, wy, wz);
        if (!p) { started = false; continue; }
        if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }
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
