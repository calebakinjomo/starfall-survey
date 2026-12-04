// The star system: everything the survey ship flies between.
//
// generateSystem(seed) builds one fixed system: a sun at the origin, six
// planets on spread-out orbits, a refuelling waystation near the start, three
// asteroid fields, and the background starfield. Every planet hides one
// discovery that a scan reveals; the discovery is what turns a planet from a
// dot on the map into a reason to fly there.

import { makeRng } from './rng.js';

const PLANET_NAMES = ['Vesper', 'Tarn', 'Halcyon', 'Mire', 'Kestrel', 'Aurelia'];
const PLANET_TYPES = [
  { type: 'rocky', colors: ['#b0703c', '#8a5a30'], detail: 'craters' },
  { type: 'gas giant', colors: ['#d8a860', '#b07a3a'], detail: 'bands' },
  { type: 'ice world', colors: ['#a8d0e8', '#6fa8c8'], detail: 'caps' },
  { type: 'desert', colors: ['#d8b078', '#a8824a'], detail: 'dunes' },
  { type: 'ocean', colors: ['#3a78c8', '#1e4a88'], detail: 'clouds' },
  { type: 'volcanic', colors: ['#784028', '#3c1e14'], detail: 'vents' },
];

const DISCOVERIES = [
  {
    kind: 'anomaly',
    title: 'Gravity anomaly',
    detail: 'A pocket of bent starlight — something dense is buried here.',
    points: 300,
    fuel: 0,
  },
  {
    kind: 'ruins',
    title: 'Ancient ruins',
    detail: 'Broken arches under the dust. Someone built here, long ago.',
    points: 500,
    fuel: 0,
  },
  {
    kind: 'cache',
    title: 'Fuel cache',
    detail: 'A sealed depot, still pressurised. Tanks topped up.',
    points: 200,
    fuel: 35,
  },
  {
    kind: 'biosign',
    title: 'Biosignature',
    detail: 'Microbial mats in the meltwater — the first life on this survey.',
    points: 450,
    fuel: 0,
  },
  {
    kind: 'wreck',
    title: 'Derelict wreck',
    detail: 'A surveyor hull, cold for decades. Its charts are still readable.',
    points: 350,
    fuel: 15,
  },
  {
    kind: 'deposit',
    title: 'Rare deposit',
    detail: 'Veins of iridium glitter in the ridge. Worth the detour.',
    points: 250,
    fuel: 0,
  },
];

/** The world is a rectangle centred on the sun; ships stay inside it. */
export const WORLD = { halfWidth: 2100, halfHeight: 1500 };

/** Build one star system from a seed. Deterministic: same seed, same system. */
export function generateSystem(seed) {
  const rng = makeRng(seed);

  const planets = PLANET_NAMES.map((name, i) => {
    const style = PLANET_TYPES[i % PLANET_TYPES.length];
    const orbit = 480 + i * 210 + rng.range(-40, 40);
    const angle = (i / PLANET_NAMES.length) * Math.PI * 2 + rng.range(-0.3, 0.3);
    const discovery = DISCOVERIES[i % DISCOVERIES.length];
    return {
      name,
      kind: style.type,
      colors: style.colors,
      detail: style.detail,
      orbit,
      angle,
      x: Math.cos(angle) * orbit,
      y: Math.sin(angle) * orbit,
      radius: 34 + rng.range(-6, 14) + (style.type === 'gas giant' ? 22 : 0),
      discovery,
      surveyed: false,
    };
  });

  // The waystation sits on a low orbit, close to where the ship launches.
  const stationAngle = 0.7;
  const station = {
    name: 'Waystation Kestrel',
    x: Math.cos(stationAngle) * 430,
    y: Math.sin(stationAngle) * 430,
    radius: 26,
  };

  // Asteroid fields: loose clusters of rocks between the orbits.
  const fields = [];
  for (let f = 0; f < 3; f++) {
    const cx = rng.range(-1400, 1400);
    const cy = rng.range(-1000, 1000);
    const rocks = [];
    for (let r = 0; r < 26; r++) {
      rocks.push({
        x: cx + rng.range(-190, 190),
        y: cy + rng.range(-130, 130),
        r: rng.range(2, 7),
      });
    }
    fields.push({ x: cx, y: cy, rocks });
  }

  // Two layers of background stars for a slow parallax drift.
  const stars = [];
  for (let i = 0; i < 420; i++) {
    stars.push({
      x: rng.range(-WORLD.halfWidth, WORLD.halfWidth),
      y: rng.range(-WORLD.halfHeight, WORLD.halfHeight),
      r: rng.range(0.6, 2.1),
      layer: rng.pick([0.25, 0.5]),
      twinkle: rng.range(0, Math.PI * 2),
    });
  }

  return { seed, planets, station, fields, stars, sunRadius: 92 };
}

/** How many planets have been surveyed so far. */
export function surveyedCount(system) {
  return system.planets.filter((p) => p.surveyed).length;
}

/** The nearest planet to a point, with its distance. */
export function nearestPlanet(system, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of system.planets) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return { planet: best, distance: bestD };
}
