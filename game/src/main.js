// Starfall Survey — entry point.
//
// Owns the game state, the input, and the frame loop. Play is a small state
// machine: title -> play -> complete | stranded, with R to fly again. A
// ?shot=start|play|end&seed=N query freezes the game into one deterministic
// scene for screenshots instead of starting the loop.

import { generateSystem, WORLD } from './system.js';
import { createShip, stepShip, shipSpeed } from './ship.js';
import { beginScan, updateScan, updateRefuel, scannablePlanet } from './scan.js';
import { createLog, addLog } from './log.js';
import { draw } from './render.js';
import { buildShotScene, SHOT_KINDS } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seedParam = params.get('seed');
const shotKind = params.get('shot');

/** A fresh game state for ordinary play. */
function newGame(seed) {
  const system = generateSystem(seed);
  const ship = createShip(system.station.x + 150, system.station.y + 40);
  const log = createLog();
  addLog(log, 0, 'Briefing received — six planets await survey.');
  addLog(log, 0, 'Waystation Kestrel standing by for refuel.');
  return {
    mode: 'title',
    clock: 0,
    score: 0,
    system,
    ship,
    log,
    scan: null,
    nav: null,
    docked: false,
    banner: null,
    bannerUntil: 0,
    seed,
    strandedTimer: 0,
  };
}

let state;
let shotMode = false;

if (shotKind && SHOT_KINDS.includes(shotKind)) {
  // Screenshot scene: frozen state, one frame, no updates.
  const seed = Number(seedParam) || 1;
  state = buildShotScene(shotKind, seed);
  state.strandedTimer = 0;
  shotMode = true;
  draw(ctx, state);
} else {
  const seed = seedParam ? Number(seedParam) || 1 : (Date.now() % 100000) + 1;
  state = newGame(seed);
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------------ input

const keys = { left: false, right: false, thrust: false };

function readKeys(e) {
  return {
    left: e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft',
    right: e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight',
    thrust: e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp',
  };
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  const k = readKeys(e);
  if (k.left) keys.left = true;
  if (k.right) keys.right = true;
  if (k.thrust) keys.thrust = true;

  if (state.mode === 'title' && (e.key === 'Enter' || e.key === ' ')) {
    state.mode = 'play';
    addLog(state.log, state.clock, 'Launch — survey run started.');
  } else if ((state.mode === 'complete' || state.mode === 'stranded') && (e.key === 'r' || e.key === 'R')) {
    const seed = (Date.now() % 100000) + 1;
    state = newGame(seed);
    state.mode = 'play';
  } else if (state.mode === 'play' && (e.key === 'e' || e.key === 'E')) {
    const planet = scannablePlanet(state.system, state.ship);
    if (planet) beginScan(state, planet);
  }
});

window.addEventListener('keyup', (e) => {
  const k = readKeys(e);
  if (k.left) keys.left = false;
  if (k.right) keys.right = false;
  if (k.thrust) keys.thrust = false;
});

// Click: set a course to the nearest planet near the click, else a free marker.
canvas.addEventListener('click', (e) => {
  if (shotMode) return;
  if (state.mode === 'title') {
    state.mode = 'play';
    addLog(state.log, state.clock, 'Launch — survey run started.');
    return;
  }
  if (state.mode !== 'play') return;
  const rect = canvas.getBoundingClientRect();
  const mx = ((e.clientX - rect.left) / rect.width) * canvas.width;
  const my = ((e.clientY - rect.top) / rect.height) * canvas.height;
  // Convert the click back into world coordinates (camera follows the ship).
  const camX = Math.max(-WORLD.halfWidth + 640, Math.min(WORLD.halfWidth - 640, state.ship.x - 640));
  const camY = Math.max(-WORLD.halfHeight + 360, Math.min(WORLD.halfHeight - 360, state.ship.y - 360));
  const wx = mx + camX;
  const wy = my + camY;
  let best = null;
  let bestD = 60;
  for (const p of state.system.planets) {
    const d = Math.hypot(p.x - wx, p.y - wy);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best) {
    state.nav = { x: best.x, y: best.y, label: best.name.toUpperCase() };
  } else {
    state.nav = { x: wx, y: wy, label: 'WAYPOINT' };
  }
});

// ------------------------------------------------------------------ loop

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state.mode === 'play') update(dt);
  draw(ctx, state);
  requestAnimationFrame(frame);
}

/** Advance the live game one step. */
function update(dt) {
  state.clock += dt;
  stepShip(state.ship, keys, dt);
  updateScan(state, dt);
  updateRefuel(state, dt);

  // All six planets surveyed: the run is complete.
  if (state.system.planets.every((p) => p.surveyed)) {
    state.mode = 'complete';
    state.scan = null;
    addLog(state.log, state.clock, 'Survey complete — all six planets charted.');
    return;
  }

  // Out of fuel and barely moving: stranded.
  if (state.ship.fuel <= 0 && shipSpeed(state.ship) < 8) {
    state.strandedTimer += dt;
    if (state.strandedTimer > 2) {
      state.mode = 'stranded';
      addLog(state.log, state.clock, 'Tanks dry, drift stopped — calling for a tug.');
    }
  } else {
    state.strandedTimer = 0;
  }
}
