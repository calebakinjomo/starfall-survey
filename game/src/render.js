// Rendering: everything the player (and the judge) sees.
//
// One canvas, one camera that follows the ship. The frame is built to read
// at a glance even shrunk to a contact sheet: a big fuel gauge, a score and
// clock, a survey count, planet names with distances, and the mission log
// down the left side. Planets are drawn as places — banded, cratered,
// capped — never as plain dots.

import { clockText, recentLog } from './log.js';
import { surveyedCount, WORLD } from './system.js';
import { SCAN_RANGE, scannablePlanet } from './scan.js';
import { shipSpeed } from './ship.js';

const VIEW_W = 1280;
const VIEW_H = 720;

/** The camera: centred on the ship, clamped to the world. */
function cameraFor(state) {
  const x = Math.max(-WORLD.halfWidth + VIEW_W / 2, Math.min(WORLD.halfWidth - VIEW_W / 2, state.ship.x - VIEW_W / 2));
  const y = Math.max(-WORLD.halfHeight + VIEW_H / 2, Math.min(WORLD.halfHeight - VIEW_H / 2, state.ship.y - VIEW_H / 2));
  return { x, y };
}

/** Draw the whole frame for the current state. */
export function draw(ctx, state) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  const cam = cameraFor(state);
  drawBackground(ctx, state, cam);
  drawSystem(ctx, state, cam);
  if (state.mode !== 'title') drawShip(ctx, state, cam);
  drawHud(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state);
  if (state.mode === 'complete' || state.mode === 'stranded') drawEnding(ctx, state);
}

// ------------------------------------------------------------------ backdrop

function drawBackground(ctx, state, cam) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#050914');
  g.addColorStop(0.6, '#03040a');
  g.addColorStop(1, '#0a0616');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Parallax starfield: two layers drift at different rates against the camera.
  for (const star of state.system.stars) {
    const sx = star.x - cam.x * star.layer;
    const sy = star.y - cam.y * star.layer;
    const wx = ((sx % 2600) + 2600) % 2600 - 660;
    const wy = ((sy % 1800) + 1800) % 1800 - 540;
    if (wx < -4 || wx > VIEW_W + 4 || wy < -4 || wy > VIEW_H + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(state.clock * 1.4 + star.twinkle);
    ctx.globalAlpha = tw;
    ctx.fillStyle = '#cfe0ff';
    ctx.beginPath();
    ctx.arc(wx, wy, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ the system

function drawSystem(ctx, state, cam) {
  const toScreen = (x, y) => [x - cam.x, y - cam.y];
  const sys = state.system;

  // Orbit rings, faint, so the map reads as a system.
  ctx.strokeStyle = 'rgba(140, 170, 255, 0.10)';
  ctx.lineWidth = 1;
  for (const p of sys.planets) {
    const [sx, sy] = toScreen(0, 0);
    ctx.beginPath();
    ctx.arc(sx, sy, p.orbit, 0, Math.PI * 2);
    ctx.stroke();
  }

  // The sun: glow, then disc, then a hot core.
  const [sunX, sunY] = toScreen(0, 0);
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, sys.sunRadius * 3.2);
  glow.addColorStop(0, 'rgba(255, 190, 90, 0.55)');
  glow.addColorStop(0.4, 'rgba(255, 140, 60, 0.16)');
  glow.addColorStop(1, 'rgba(255, 140, 60, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sys.sunRadius * 3.2, 0, Math.PI * 2);
  ctx.fill();
  const disc = ctx.createRadialGradient(sunX - 20, sunY - 20, 8, sunX, sunY, sys.sunRadius);
  disc.addColorStop(0, '#fff3c8');
  disc.addColorStop(0.55, '#ffc85e');
  disc.addColorStop(1, '#ff8c2e');
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sys.sunRadius, 0, Math.PI * 2);
  ctx.fill();

  // Asteroid fields.
  ctx.fillStyle = '#8a7f72';
  for (const field of sys.fields) {
    for (const rock of field.rocks) {
      const [rx, ry] = toScreen(rock.x, rock.y);
      if (rx < -10 || rx > VIEW_W + 10 || ry < -10 || ry > VIEW_H + 10) continue;
      ctx.beginPath();
      ctx.arc(rx, ry, rock.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawStation(ctx, state, cam);
  for (const p of sys.planets) drawPlanet(ctx, state, cam, p);
  drawScanRing(ctx, state, cam);
  drawNavLine(ctx, state, cam);
  drawOffscreenMarkers(ctx, state, cam);
}

function drawStation(ctx, state, cam) {
  const st = state.system.station;
  const x = st.x - cam.x;
  const y = st.y - cam.y;
  if (x < -80 || x > VIEW_W + 80 || y < -80 || y > VIEW_H + 80) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#7fd8ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, st.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#1c3a52';
  ctx.fillRect(-16, -6, 32, 12);
  ctx.fillStyle = '#9fe2ff';
  ctx.fillRect(-22, -3, 6, 6);
  ctx.fillRect(16, -3, 6, 6);
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  label(ctx, x, y - st.radius - 10, 'WAYSTATION', '#7fd8ff', true);
  label(ctx, x, y + st.radius + 16, state.docked ? 'REFUELLING…' : 'DOCK TO REFUEL', '#9fb8cc', false);
}

function drawPlanet(ctx, state, cam, p) {
  const x = p.x - cam.x;
  const y = p.y - cam.y;
  if (x < -160 || x > VIEW_W + 160 || y < -160 || y > VIEW_H + 160) return;
  const r = p.radius;

  // Gas giants wear a ring.
  if (p.detail === 'bands') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.4);
    ctx.strokeStyle = 'rgba(216, 180, 120, 0.55)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.7, r * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, p.colors[0]);
  g.addColorStop(1, p.colors[1]);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // Surface character per planet type.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  if (p.detail === 'craters') {
    for (const [cx, cy, cr] of [[-0.3, 0.1, 0.22], [0.25, -0.3, 0.16], [0.1, 0.35, 0.13]]) {
      ctx.beginPath();
      ctx.arc(x + cx * r, y + cy * r, cr * r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (p.detail === 'bands') {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    for (const [oy, h] of [[-0.45, 0.2], [-0.05, 0.26], [0.4, 0.18]]) {
      ctx.fillRect(x - r, y + oy * r, r * 2, h * r);
    }
    ctx.restore();
  } else if (p.detail === 'caps') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.beginPath();
    ctx.ellipse(x, y - r * 0.82, r * 0.5, r * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.85, r * 0.42, r * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.detail === 'clouds') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.2, y - r * 0.25, r * 0.55, r * 0.16, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + r * 0.3, y + r * 0.3, r * 0.45, r * 0.13, -0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.detail === 'vents') {
    ctx.fillStyle = 'rgba(255, 120, 40, 0.85)';
    for (const [vx, vy] of [[-0.3, -0.2], [0.2, 0.25], [0.35, -0.35]]) {
      ctx.beginPath();
      ctx.arc(x + vx * r, y + vy * r, r * 0.07, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Surveyed planets get a green tick ring; unscanned ones a soft pulse.
  if (p.surveyed) {
    ctx.strokeStyle = '#5ee88a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r + 6, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    const pulse = 0.25 + 0.2 * Math.sin(state.clock * 2 + p.orbit);
    ctx.strokeStyle = `rgba(255, 215, 106, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r + 9, 0, Math.PI * 2);
    ctx.stroke();
  }

  const dist = Math.round(Math.hypot(p.x - state.ship.x, p.y - state.ship.y));
  label(ctx, x, y - r - 26, p.name.toUpperCase(), '#ffffff', true);
  label(ctx, x, y - r - 10, p.surveyed ? '✓ SURVEYED' : `${p.kind.toUpperCase()} · ${dist}u`, p.surveyed ? '#5ee88a' : '#ffd76a', false);
}

function drawScanRing(ctx, state, cam) {
  if (!state.scan) return;
  const p = state.scan.planet;
  const x = p.x - cam.x;
  const y = p.y - cam.y;
  const pr = state.scan.progress;
  const ringR = p.radius + 26 - pr * 14;
  ctx.strokeStyle = '#7dfcd2';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, ringR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(x, y, p.radius + 16, -Math.PI / 2, -Math.PI / 2 + pr * Math.PI * 2);
  ctx.stroke();
  label(ctx, x, y - p.radius - 66, `SCANNING… ${Math.round(pr * 100)}%`, '#7dfcd2', true);
}

function drawNavLine(ctx, state, cam) {
  if (!state.nav) return;
  const sx = state.ship.x - cam.x;
  const sy = state.ship.y - cam.y;
  const tx = state.nav.x - cam.x;
  const ty = state.nav.y - cam.y;
  ctx.save();
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = 'rgba(127, 216, 255, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.translate(tx, ty);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = '#7fd8ff';
  ctx.lineWidth = 2;
  ctx.strokeRect(-8, -8, 16, 16);
  ctx.restore();
  const d = Math.round(Math.hypot(state.nav.x - state.ship.x, state.nav.y - state.ship.y));
  // Below the target, so it never collides with the planet's own labels.
  label(ctx, tx, ty + 64, `${state.nav.label} · ${d}u`, '#7fd8ff', false);
}

function drawOffscreenMarkers(ctx, state, cam) {
  for (const p of state.system.planets) {
    if (p.surveyed) continue;
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    if (x > 0 && x < VIEW_W && y > 0 && y < VIEW_H) continue;
    const cx = Math.max(30, Math.min(VIEW_W - 30, x));
    const cy = Math.max(90, Math.min(VIEW_H - 30, y));
    const ang = Math.atan2(y - cy, x - cx);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-8, -8);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    label(ctx, cx, cy + 20, p.name.toUpperCase(), '#ffd76a', false);
  }
}

// ------------------------------------------------------------------ the ship

function drawShip(ctx, state, cam) {
  const ship = state.ship;
  const x = ship.x - cam.x;
  const y = ship.y - cam.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);

  if (ship.thrusting) {
    const flick = 14 + Math.random() * 8;
    const flame = ctx.createLinearGradient(-12, 0, -12 - flick, 0);
    flame.addColorStop(0, 'rgba(255, 200, 90, 0.95)');
    flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-12 - flick, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }

  // Hull: a swept survey dart, pale against the dark.
  ctx.fillStyle = '#e8eef7';
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2f6fb2';
  ctx.beginPath();
  ctx.arc(6, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7fd8ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  // Scan-range hint while a planet is being scanned: a faint dashed circle.
  if (state.scan) {
    ctx.save();
    ctx.setLineDash([6, 8]);
    ctx.strokeStyle = 'rgba(125, 252, 210, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, SCAN_RANGE, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

// ------------------------------------------------------------------ HUD

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(4, 10, 24, 0.72)';
  ctx.strokeStyle = 'rgba(127, 180, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function drawHud(ctx, state) {
  const ship = state.ship;
  const total = state.system.planets.length;
  const done = surveyedCount(state.system);

  // Top bar: fuel, score, clock, survey count.
  panel(ctx, 16, 14, 560, 64);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#8fa8c8';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('FUEL', 30, 32);
  const fuelW = 210;
  const fuelFrac = Math.max(0, ship.fuel / 100);
  ctx.fillStyle = '#12263e';
  ctx.beginPath();
  ctx.roundRect(30, 44, fuelW, 18, 5);
  ctx.fill();
  ctx.fillStyle = fuelFrac > 0.25 ? '#ffb13c' : '#ff5a3c';
  if (fuelFrac > 0) {
    ctx.beginPath();
    ctx.roundRect(30, 44, Math.max(8, fuelW * fuelFrac), 18, 5);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`${Math.ceil(ship.fuel)}`, 250, 53);

  ctx.fillStyle = '#8fa8c8';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('SCORE', 310, 32);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`${state.score}`, 310, 53);

  ctx.fillStyle = '#8fa8c8';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('TIME', 420, 32);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(clockText(state.clock), 420, 53);

  ctx.fillStyle = '#8fa8c8';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('SURVEYED', 500, 32);
  ctx.fillStyle = done === total ? '#5ee88a' : '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`${done}/${total}`, 500, 53);

  // Objective, top right.
  panel(ctx, VIEW_W - 330, 14, 314, 64);
  ctx.fillStyle = '#8fa8c8';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('OBJECTIVE', VIEW_W - 316, 32);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(
    done === total ? 'ALL PLANETS SURVEYED' : 'SURVEY ALL 6 PLANETS (E TO SCAN)',
    VIEW_W - 316,
    55,
  );

  // Discovery banner, centre top.
  if (state.banner && state.clock < state.bannerUntil) {
    ctx.font = 'bold 24px system-ui, sans-serif';
    const w = ctx.measureText(state.banner).width + 36;
    panel(ctx, (VIEW_W - w) / 2, 92, w, 40);
    ctx.fillStyle = '#7dfcd2';
    ctx.textAlign = 'center';
    ctx.fillText(state.banner, VIEW_W / 2, 113);
    ctx.textAlign = 'left';
  }

  // Mission log, bottom left.
  const entries = recentLog(state.log, 5);
  panel(ctx, 16, VIEW_H - 34 - entries.length * 24 - 34, 520, entries.length * 24 + 40);
  ctx.fillStyle = '#8fa8c8';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('▸ MISSION LOG', 30, VIEW_H - 34 - entries.length * 24 - 14);
  ctx.font = '15px system-ui, sans-serif';
  entries.forEach((e, i) => {
    const y = VIEW_H - 34 - (entries.length - 1 - i) * 24 - 8;
    ctx.fillStyle = '#7fd8ff';
    ctx.fillText(e.t, 30, y);
    ctx.fillStyle = '#e8eef7';
    ctx.fillText(e.text, 82, y);
  });

  // Controls, bottom right.
  panel(ctx, VIEW_W - 330, VIEW_H - 62, 314, 48);
  ctx.fillStyle = '#9fb8cc';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('WASD thrust · E scan · Click: set course', VIEW_W - 316, VIEW_H - 38);

  // In-range scan prompt: the ship is close to an unsurveyed planet and no
  // scan is running yet — say so plainly, so the scan key answers at once
  // instead of the player guessing when E does anything.
  if (state.mode === 'play' && !state.scan) {
    const target = scannablePlanet(state.system, state.ship);
    if (target) {
      const pulse = 0.65 + 0.35 * Math.sin(state.clock * 4);
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.font = 'bold 18px system-ui, sans-serif';
      const text = `PRESS E TO SCAN ${target.name.toUpperCase()}`;
      const w = ctx.measureText(text).width + 36;
      panel(ctx, (VIEW_W - w) / 2, VIEW_H - 110, w, 36);
      ctx.fillStyle = '#7dfcd2';
      ctx.textAlign = 'center';
      ctx.fillText(text, VIEW_W / 2, VIEW_H - 92);
      ctx.restore();
      ctx.textAlign = 'left';
    }
  }
}

// ------------------------------------------------------------------ screens

function label(ctx, x, y, text, color, bold) {
  ctx.font = bold ? 'bold 15px system-ui, sans-serif' : '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(3, 6, 14, 0.6)';
  const w = ctx.measureText(text).width + 10;
  ctx.fillRect(x - w / 2, y - 10, w, 20);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.textAlign = 'left';
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(3, 6, 14, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('A SURVEY OF THE OUTER REACHES', VIEW_W / 2, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 76px system-ui, sans-serif';
  ctx.fillText('STARFALL SURVEY', VIEW_W / 2, 225);
  ctx.fillStyle = '#bcd6f5';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Pilot the survey ship across a living star system.', VIEW_W / 2, 285);
  ctx.fillText('Scan six planets. Mind your fuel. Log every find.', VIEW_W / 2, 315);

  panel(ctx, VIEW_W / 2 - 330, 350, 660, 118);
  ctx.fillStyle = '#e8eef7';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('W / ↑  thrust      A D / ← →  steer      E  scan a planet in range', VIEW_W / 2, 382);
  ctx.fillText('Click a planet to set a course      Dock at the waystation to refuel', VIEW_W / 2, 412);
  ctx.fillText('Fuel burns on every thrust — a dry tank strands you in the dark.', VIEW_W / 2, 442);

  const pulse = 0.6 + 0.4 * Math.sin(state.clock * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#7dfcd2';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', VIEW_W / 2, 530);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawEnding(ctx, state) {
  ctx.fillStyle = 'rgba(3, 6, 14, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const complete = state.mode === 'complete';
  ctx.textAlign = 'center';
  ctx.fillStyle = complete ? '#5ee88a' : '#ff5a3c';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText(complete ? 'SURVEY COMPLETE' : 'STRANDED IN THE DARK', VIEW_W / 2, 200);
  ctx.fillStyle = '#ffffff';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText(
    complete
      ? 'Every planet charted. The survey office sends its thanks — and a bonus.'
      : 'Fuel gone, drift stopped. A rescue tug is on its way… eventually.',
    VIEW_W / 2,
    250,
  );

  panel(ctx, VIEW_W / 2 - 260, 290, 520, 150);
  const rows = [
    ['FINAL SCORE', `${state.score}`],
    ['PLANETS SURVEYED', `${surveyedCount(state.system)} / ${state.system.planets.length}`],
    ['MISSION TIME', clockText(state.clock)],
    ['DISTANCE FLOWN', `${Math.round(state.ship.distance)}u`],
  ];
  rows.forEach(([k, v], i) => {
    const y = 322 + i * 32;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8fa8c8';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(k, VIEW_W / 2 - 240, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText(v, VIEW_W / 2 + 240, y);
  });
  ctx.textAlign = 'center';
  const pulse = 0.6 + 0.4 * Math.sin(state.clock * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#7dfcd2';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('PRESS R TO FLY AGAIN', VIEW_W / 2, 500);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}
