// GALE COAST: CROSSWIND MAIL — cockpit: A-pillars, rain on the canopy, a lit
// six-pack (ASI, attitude, altimeter, turn coordinator, heading, VSI), an
// avionics stack with GPS map and 60 px digital readouts, yoke and levers.

import { VIEW_W, VIEW_H } from './project.js';
import { flightNumbers, drawCounterBlock, drawBanner, fmtInt, panel, PAPER, AMBER } from './hud.js';
import { makeRng, courseCenterX, COURSE } from './data.js';

function dialShell(ctx, x, y, r, label) {
  ctx.fillStyle = 'rgba(255,176,64,0.28)';
  ctx.beginPath(); ctx.arc(x, y, r + 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2ead2';
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2c2c30';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#2c2c30';
  ctx.font = '700 19px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y - r * 0.42);
}

function needleDial(ctx, x, y, r, label, valueText, frac, tickLabels) {
  dialShell(ctx, x, y, r, label);
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = '#3a3a40';
    ctx.lineWidth = i % 5 === 0 ? 2.6 : 1.4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78);
    ctx.lineTo(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92);
    ctx.stroke();
    if (tickLabels && (i === 0 || i === 10)) {
      ctx.fillStyle = '#3a3a40';
      ctx.font = '700 15px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(tickLabels[i / 5], x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62 + 5);
    }
  }
  const a = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
  ctx.strokeStyle = '#c23a28';
  ctx.lineWidth = 3.6;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8); ctx.stroke();
  ctx.fillStyle = '#2c2c30';
  ctx.beginPath(); ctx.arc(x, y, r * 0.09, 0, Math.PI * 2); ctx.fill();
  ctx.font = '800 30px "Arial Narrow", Arial, sans-serif';
  ctx.fillText(valueText, x, y + r * 0.74);
}

function attitudeDial(ctx, x, y, r, plane) {
  dialShell(ctx, x, y, r, 'ATTITUDE');
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r - 3, 0, Math.PI * 2); ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-plane.roll);
  const pitchPx = Math.max(-r, Math.min(r, plane.pitch * 90));
  ctx.fillStyle = '#3f7fbf';
  ctx.fillRect(-r, -r, r * 2, r + pitchPx);
  ctx.fillStyle = '#7a5c38';
  ctx.fillRect(-r, pitchPx, r * 2, r - pitchPx);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r, pitchPx); ctx.lineTo(r, pitchPx); ctx.stroke();
  for (const off of [-30, -15, 15, 30]) {
    ctx.beginPath(); ctx.moveTo(-r * 0.3, pitchPx + off * r / 60); ctx.lineTo(r * 0.3, pitchPx + off * r / 60); ctx.stroke();
  }
  ctx.restore();
  // Fixed aircraft symbol.
  ctx.strokeStyle = '#ffd76e';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.55, y); ctx.lineTo(x - r * 0.16, y); ctx.moveTo(x + r * 0.16, y); ctx.lineTo(x + r * 0.55, y);
  ctx.stroke();
  ctx.fillStyle = '#ffd76e';
  ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
}

function turnDial(ctx, x, y, r, run) {
  dialShell(ctx, x, y, r, 'TURN');
  // Banked wings line tilts with roll; the ball slides with the crab (slip).
  ctx.save();
  ctx.translate(x, y - r * 0.12);
  ctx.rotate(-run.plane.roll * 0.8);
  ctx.strokeStyle = '#2c2c30';
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(-r * 0.62, 0); ctx.lineTo(r * 0.62, 0); ctx.stroke();
  ctx.fillStyle = '#c23a28';
  ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Slip ball in its curved tube.
  ctx.strokeStyle = '#3a3a40';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y + r * 0.34, r * 0.34, Math.PI * 0.25, Math.PI * 0.75); ctx.stroke();
  const ballOff = Math.max(-r * 0.3, Math.min(r * 0.3, run.crabDeg * r * 0.02));
  ctx.fillStyle = '#2c2c30';
  ctx.beginPath(); ctx.arc(x + ballOff, y + r * 0.52, r * 0.09, 0, Math.PI * 2); ctx.fill();
  ctx.font = '800 26px "Arial Narrow", Arial, sans-serif';
  ctx.fillStyle = '#2c2c30';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(Math.abs(run.plane.roll) * 57.3)}°`, x, y + r * 0.86);
}

function headingDial(ctx, x, y, r, hdg) {
  dialShell(ctx, x, y, r, 'HEADING');
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6 - Math.PI / 2;
    ctx.strokeStyle = '#3a3a40';
    ctx.lineWidth = i % 3 === 0 ? 2.6 : 1.4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78);
    ctx.lineTo(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92);
    ctx.stroke();
  }
  ctx.fillStyle = '#2c2c30';
  ctx.font = '700 20px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', x, y - r * 0.6 + 7);
  ctx.fillText('E', x + r * 0.62, y + 7);
  ctx.fillText('S', x, y + r * 0.68 + 7);
  ctx.fillText('W', x - r * 0.62, y + 7);
  const a = (hdg * Math.PI) / 180 - Math.PI / 2;
  ctx.strokeStyle = '#c23a28';
  ctx.lineWidth = 3.6;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8); ctx.stroke();
  ctx.fillStyle = '#2c2c30';
  ctx.beginPath(); ctx.arc(x, y, r * 0.09, 0, Math.PI * 2); ctx.fill();
  ctx.font = '800 30px "Arial Narrow", Arial, sans-serif';
  ctx.fillText(String(hdg).padStart(3, '0'), x, y + r * 0.42);
}

function compassTape(ctx, hdg) {
  const x = 512, y = 52, w = 340, h = 48;
  panel(ctx, x, y, w, h, 0.72);
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 3, y + 3, w - 6, h - 6); ctx.clip();
  ctx.textAlign = 'center';
  for (let v = Math.floor((hdg - 55) / 5) * 5; v <= hdg + 55; v += 5) {
    const val = ((v % 360) + 360) % 360;
    const px = x + w / 2 + (v - hdg) * 3;
    const major = val % 30 === 0;
    ctx.strokeStyle = major ? PAPER : 'rgba(220,232,245,0.55)';
    ctx.lineWidth = major ? 2.2 : 1.1;
    ctx.beginPath(); ctx.moveTo(px, y + h - 5); ctx.lineTo(px, y + h - (major ? 15 : 10)); ctx.stroke();
    if (major) {
      const label = val === 0 ? 'N' : val === 90 ? 'E' : val === 180 ? 'S' : val === 270 ? 'W' : String(val / 10);
      ctx.fillStyle = PAPER;
      ctx.font = '700 24px Arial, sans-serif';
      ctx.fillText(label, px, y + 25);
    }
  }
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(x + w / 2 - 7, y + h + 2); ctx.lineTo(x + w / 2 + 7, y + h + 2); ctx.lineTo(x + w / 2, y + h - 7);
  ctx.closePath(); ctx.fill();
}

function avionicsStack(ctx, run, nums) {
  const x = 892, y = 486, w = 340;
  panel(ctx, x, y, w, 300, 0.88);
  ctx.textAlign = 'left';
  ctx.fillStyle = AMBER;
  ctx.font = '800 22px "Arial Narrow", Arial, sans-serif';
  ctx.font = '800 20px "Arial Narrow", Arial, sans-serif';
  ctx.fillText('GPS MAIL ROUTE', x + 16, y + 32);
  ctx.textAlign = 'right';
  ctx.fillText(`FLAPS ${Math.round(run.flapsDeg)}°`, x + w - 16, y + 32);
  ctx.textAlign = 'left';
  // GPS map: coastline curve, rings, storm band, own ship.
  const mx = x + 16, my = y + 44, mw = w - 32, mh = 96;
  ctx.fillStyle = 'rgba(16,34,58,0.9)';
  ctx.fillRect(mx, my, mw, mh);
  const zMax = COURSE.endRunway.z1;
  const px = (wx) => mx + mw / 2 + wx * 0.11;
  const py = (wz) => my + mh - 8 - (wz / zMax) * (mh - 16);
  ctx.fillStyle = 'rgba(255,120,90,0.2)';
  ctx.fillRect(mx, py(COURSE.storm.z1), mw, py(COURSE.storm.z0) - py(COURSE.storm.z1));
  ctx.strokeStyle = 'rgba(127,227,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let z = 0; z <= zMax; z += 300) {
    const X = px(courseCenterX(z)), Y = py(z);
    if (z === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
  }
  ctx.stroke();
  for (const r of run.world.rings) {
    ctx.fillStyle = r.state === 'passed' ? '#5fe08c' : r.index === run.nextRing ? AMBER : 'rgba(255,220,170,0.85)';
    ctx.beginPath(); ctx.arc(px(r.x), py(r.z), r.index === run.nextRing ? 3.4 : 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(px(run.plane.x), py(run.plane.z), 3.6, 0, Math.PI * 2); ctx.fill();
  // Digital readouts: SPD, ALT, HDG in three separated cells — centred
  // values, divider rules between cells, so 142 / 509 / 349 parse as three
  // numbers at thumbnail size instead of one run-together string.
  const bigCells = [
    ['SPD KT', String(nums.spdKt)], ['ALT FT', fmtInt(nums.altFt)], ['HDG', String(nums.hdg).padStart(3, '0')],
  ];
  bigCells.forEach(([label, val], i) => {
    const cx0 = x + 10 + i * 107, cy0 = y + 152, cw = 103;
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.beginPath(); ctx.roundRect(cx0, cy0, cw, 76, 8); ctx.fill();
    if (i > 0) {
      ctx.strokeStyle = 'rgba(180,210,240,0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx0 - 2, cy0 + 8); ctx.lineTo(cx0 - 2, cy0 + 68); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(160,195,230,0.95)';
    ctx.font = '700 17px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx0 + cw / 2, cy0 + 21);
    ctx.fillStyle = PAPER;
    ctx.font = '800 52px "Arial Narrow", Arial, sans-serif';
    ctx.fillText(val, cx0 + cw / 2, cy0 + 68);
  });
  ctx.fillStyle = AMBER;
  ctx.font = '700 20px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SCORE', x + 16, y + 244);
  ctx.fillStyle = PAPER;
  ctx.font = '800 60px "Arial Narrow", Arial, sans-serif';
  ctx.fillText(fmtInt(nums.score), x + 16, y + 290);
  ctx.fillStyle = PAPER;
  ctx.font = '700 24px Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`FUEL ${Math.round(run.fuel)}%`, x + w - 16, y + 244);
  ctx.fillText(`MAIL ${nums.mailLb} LB`, x + w - 16, y + 269);
  ctx.fillText(`CRAB ${run.crabDeg}°`, x + w - 16, y + 294);
}

export function drawCockpit(ctx, run, t) {
  const nums = flightNumbers(run);
  const p = run.plane;

  // Rain streaks and droplets on the canopy glass (seeded, sliding with sim time).
  const rng = makeRng(2024);
  ctx.strokeStyle = 'rgba(210,230,248,0.5)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 130; i++) {
    const rx = 130 + rng() * (VIEW_W - 260);
    const speed = 60 + rng() * 170;
    const ry = ((rng() * 620 + t * speed) % 620) + 30;
    const len = 10 + rng() * 28;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - len * 0.22, ry + len);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(220,238,252,0.4)';
  for (let i = 0; i < 70; i++) {
    const rx = 140 + rng() * (VIEW_W - 280), ry = 40 + rng() * 560;
    ctx.beginPath(); ctx.arc(rx, ry, 1 + rng() * 2.2, 0, Math.PI * 2); ctx.fill();
  }
  // Wiper smear arc.
  ctx.strokeStyle = 'rgba(220,238,252,0.14)';
  ctx.lineWidth = 26;
  ctx.beginPath(); ctx.arc(VIEW_W / 2, 640, 430, Math.PI * 1.18, Math.PI * 1.62); ctx.stroke();

  // Frame: brow bar and two slanted A-pillars.
  const frame = '#14181f';
  ctx.fillStyle = frame;
  ctx.beginPath();
  ctx.moveTo(0, 800); ctx.lineTo(130, 800); ctx.lineTo(250, 0); ctx.lineTo(210, 0);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(1280, 800); ctx.lineTo(1150, 800); ctx.lineTo(1030, 0); ctx.lineTo(1070, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, VIEW_W, 44);
  ctx.fillStyle = 'rgba(255,176,64,0.95)';
  ctx.font = '700 26px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(run.weather.storm
    ? `GALE WALL — GUST ${run.weather.gustKt} KT · XW ${run.xwindKt} KT`
    : 'GALE COAST: CROSSWIND MAIL', VIEW_W / 2, 31);

  compassTape(ctx, nums.hdg);
  drawCounterBlock(ctx, run, 252, 70);
  drawBanner(ctx, run, { x: 420, y: 176, w: 440, h: 95, f1: 44, f2: 28 });

  // Instrument panel: lower 42% of the frame.
  const panelTop = 464;
  ctx.fillStyle = '#1b212c';
  ctx.beginPath();
  ctx.moveTo(120, VIEW_H); ctx.lineTo(190, panelTop); ctx.lineTo(VIEW_W - 190, panelTop); ctx.lineTo(VIEW_W - 120, VIEW_H);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#232b38';
  ctx.fillRect(190, panelTop, VIEW_W - 380, 20);
  // Panel screws and placard.
  ctx.fillStyle = 'rgba(200,215,235,0.5)';
  for (const sx of [220, 420, 620, 820, 1020]) {
    ctx.beginPath(); ctx.arc(sx, panelTop + 10, 2.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(190,215,240,0.9)';
  ctx.font = '700 18px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('GC-MAIL · COAST COURIER', 210, panelTop + 34);

  // Six-pack: ASI, attitude, altimeter over turn, heading, VSI.
  const r = 58;
  needleDial(ctx, 318, 560, r, 'SPD KT', String(nums.spdKt), nums.spdKt / 220, ['0', '110', '220']);
  attitudeDial(ctx, 500, 560, r, p);
  needleDial(ctx, 682, 560, r, 'ALT FT', fmtInt(nums.altFt), (nums.altFt % 1000) / 1000, ['0', '500', '1000']);
  turnDial(ctx, 318, 700, r, run);
  headingDial(ctx, 500, 700, r, nums.hdg);
  needleDial(ctx, 682, 700, r, 'VSI FPM', String(nums.climbFpm), (nums.climbFpm + 2000) / 4000, ['-2k', '0', '+2k']);

  avionicsStack(ctx, run, nums);

  // Throttle quadrant with prop and mixture levers.
  ctx.fillStyle = '#232b38';
  ctx.beginPath(); ctx.roundRect(138, 660, 112, 116, 10); ctx.fill();
  ctx.fillStyle = 'rgba(190,215,240,0.95)';
  ctx.font = '700 15px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THR PROP MIX', 194, 688);
  const levers = [
    ['#ffb040', p.throttle], ['#7fe3ff', 0.82], ['#ff6a5e', 0.64],
  ];
  levers.forEach(([col, v], i) => {
    const lx = 162 + i * 32;
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(lx, 700); ctx.lineTo(lx, 762); ctx.stroke();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(lx, 762 - v * 62, 8, 0, Math.PI * 2); ctx.fill();
  });

  // Yoke with grip, tilted by roll, centre bottom.
  const sx = 500 + p.roll * 46, sy = VIEW_H - 8;
  ctx.strokeStyle = '#0e1116';
  ctx.lineWidth = 14;
  ctx.beginPath(); ctx.moveTo(500, VIEW_H + 10); ctx.lineTo(sx, sy); ctx.stroke();
  ctx.save();
  ctx.translate(sx, sy - 26);
  ctx.rotate(p.roll * 0.7);
  ctx.strokeStyle = '#2a3038';
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(-62, 8); ctx.lineTo(-62, -14); ctx.lineTo(62, -14); ctx.lineTo(62, 8);
  ctx.stroke();
  ctx.fillStyle = '#c23a28';
  ctx.beginPath(); ctx.arc(0, -14, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
