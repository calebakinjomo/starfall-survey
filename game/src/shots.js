// Deterministic screenshot scenes.
//
// ?shot=start|play|end&seed=N builds a fixed game state and renders one
// frame of it, so the screenshots are real renders of the game's own code
// with the same layout every time. Nothing here edits or composites an
// image — it only presets the state the renderer draws.

import { generateSystem } from './system.js';
import { createShip } from './ship.js';
import { createLog, addLog } from './log.js';

/** Build the frozen state for one named shot. */
export function buildShotScene(kind, seed) {
  const system = generateSystem(seed);
  const station = system.station;
  const ship = createShip(station.x + 150, station.y + 40);
  const log = createLog();
  const base = {
    mode: 'play',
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
  };

  if (kind === 'start') {
    base.mode = 'title';
    base.clock = 4.2;
    addLog(log, 0, 'Briefing received — six planets await survey.');
    addLog(log, 0, 'Waystation Kestrel standing by for refuel.');
    return base;
  }

  if (kind === 'play') {
    // Mid-flight: three planets surveyed, Vesper being scanned, fuel half spent.
    // Vesper sits near the middle of the system, so the ship, the scan target
    // and the nav line all land on screen, clear of the HUD and the log.
    const [p0, p1, p2, p3] = system.planets;
    p1.surveyed = true;
    p2.surveyed = true;
    p3.surveyed = true;
    base.mode = 'play';
    base.clock = 214;
    base.score = 1150;
    ship.x = p0.x - 420;
    ship.y = p0.y - 160;
    ship.vx = 190;
    ship.vy = 73;
    ship.angle = Math.atan2(p0.y - ship.y, p0.x - ship.x);
    ship.fuel = 62;
    ship.thrusting = true;
    ship.distance = 6840;
    base.scan = { planet: p0, progress: 0.55 };
    base.nav = { x: p0.x, y: p0.y, label: p0.name.toUpperCase() };
    base.banner = 'ANCIENT RUINS — MIRE';
    base.bannerUntil = 216;
    addLog(log, 42, 'Tarn: Fuel cache — sealed depot, still pressurised. (+200 pts, +35 fuel)');
    addLog(log, 118, 'Halcyon: Biosignature — microbial mats in meltwater. (+450 pts)');
    addLog(log, 187, 'Mire: Ancient ruins — broken arches under the dust. (+500 pts)');
    addLog(log, 205, 'Course set for Vesper — scan in progress.');
    return base;
  }

  if (kind === 'end') {
    // Survey complete: every planet charted, log full, tanks low.
    for (const p of system.planets) p.surveyed = true;
    const last = system.planets[system.planets.length - 1];
    base.mode = 'complete';
    base.clock = 612;
    base.score = 6840;
    ship.x = last.x + 180;
    ship.y = last.y - 90;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = Math.atan2(last.y - ship.y, last.x - ship.x);
    ship.fuel = 41;
    ship.distance = 21480;
    addLog(log, 42, 'Vesper: Gravity anomaly — a pocket of bent starlight. (+300 pts)');
    addLog(log, 118, 'Tarn: Fuel cache — sealed depot, still pressurised. (+200 pts, +35 fuel)');
    addLog(log, 187, 'Halcyon: Biosignature — microbial mats in meltwater. (+450 pts)');
    addLog(log, 296, 'Mire: Ancient ruins — broken arches under the dust. (+500 pts)');
    addLog(log, 431, 'Kestrel: Derelict wreck — its charts are still readable. (+350 pts, +15 fuel)');
    addLog(log, 588, 'Aurelia: Rare deposit — veins of iridium in the ridge. (+250 pts)');
    addLog(log, 612, 'Survey complete — all six planets charted.');
    return base;
  }

  return base;
}

/** The shot kinds the page understands. */
export const SHOT_KINDS = ['start', 'play', 'end'];
