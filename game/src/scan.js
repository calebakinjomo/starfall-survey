// Scanning and refuelling: how a planet becomes a discovery.
//
// Fly within scan range of a planet and hold the scan: a ring closes in over
// about a second and a half, then the planet's hidden discovery is revealed,
// logged, and scored. Fuel caches found this way top the tanks up. Docking
// slow beside the waystation refuels steadily; the station is the only place
// fuel comes from for free, which is what makes every route a decision.

import { addLog } from './log.js';
import { nearestPlanet } from './system.js';

export const SCAN_RANGE = 190;
export const SCAN_SECONDS = 1.4;
export const DOCK_RANGE = 110;
export const REFUEL_PER_SECOND = 45;

/** The closest planet inside scan range, or null when none is close enough. */
export function scannablePlanet(system, ship) {
  const { planet, distance } = nearestPlanet(system, ship.x, ship.y);
  if (!planet || planet.surveyed) return null;
  return distance < SCAN_RANGE + planet.radius ? planet : null;
}

/** Begin a scan on a planet (no-op when one is already running). */
export function beginScan(state, planet) {
  if (state.scan) return;
  state.scan = { planet, progress: 0 };
}

/** Advance the active scan; reveals the discovery when the ring closes. */
export function updateScan(state, dt) {
  if (!state.scan) return;
  const { planet } = state.scan;
  const d = Math.hypot(planet.x - state.ship.x, planet.y - state.ship.y);
  if (d > SCAN_RANGE + planet.radius + 40) {
    // Drifted out of range: the scan drops, the planet keeps its secret.
    state.scan = null;
    addLog(state.log, state.clock, 'Scan lost — drifted out of range.');
    return;
  }
  state.scan.progress += dt / SCAN_SECONDS;
  if (state.scan.progress >= 1) {
    state.scan = null;
    revealDiscovery(state, planet);
  }
}

/** Apply a planet's discovery: score it, log it, pay out any fuel. */
export function revealDiscovery(state, planet) {
  planet.surveyed = true;
  const found = planet.discovery;
  state.score += found.points;
  if (found.fuel > 0) {
    state.ship.fuel = Math.min(100, state.ship.fuel + found.fuel);
  }
  const line =
    found.kind === 'cache' || found.kind === 'wreck'
      ? `${planet.name}: ${found.title} — ${found.detail} (+${found.points} pts, +${found.fuel} fuel)`
      : `${planet.name}: ${found.title} — ${found.detail} (+${found.points} pts)`;
  addLog(state.log, state.clock, line);
  state.banner = `${found.title.toUpperCase()} — ${planet.name}`;
  state.bannerUntil = state.clock + 3;
}

/** Is the ship slow and close enough to the station to refuel? */
export function dockedAtStation(system, ship) {
  const d = Math.hypot(system.station.x - ship.x, system.station.y - ship.y);
  return d < DOCK_RANGE;
}

/** Refuel while docked; logs once per docking, when the tanks fill. */
export function updateRefuel(state, dt) {
  if (!dockedAtStation(state.system, state.ship)) {
    state.docked = false;
    return;
  }
  if (!state.docked) {
    state.docked = true;
    addLog(state.log, state.clock, 'Docked at Waystation Kestrel — refuelling.');
  }
  if (state.ship.fuel < 100) {
    state.ship.fuel = Math.min(100, state.ship.fuel + REFUEL_PER_SECOND * dt);
  }
}
