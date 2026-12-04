# Starfall Survey

[![bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/calebakinjomo/starfall-survey/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/calebakinjomo/starfall-survey/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

A 2D space exploration game for the [make.fun bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200): pilot a survey ship across a procedurally-built star system, scan six planets, manage a fuel tank that burns on every thrust, and log every discovery — gravity anomalies, ancient ruins, fuel caches, biosignatures, derelict wrecks and rare deposits.

## Play

Open `game/index.html` in a desktop browser. No install, no network, no library — plain Canvas 2D.

- **W / ↑** — thrust (burns fuel)
- **A D / ← →** — steer
- **E** — scan a planet in range (reveals its discovery)
- **Click** — set a course to a planet or a waypoint
- **R** — fly again after the run ends

Dock slow beside **Waystation Kestrel** to refuel. Survey all six planets to complete the run; run dry and drift to a stop and you are stranded.

## How it is built

- `game/src/system.js` — the seeded star system: sun, planets, station, asteroid fields, starfield
- `game/src/ship.js` — thrust, drift and fuel
- `game/src/scan.js` — scanning, discoveries and refuelling
- `game/src/log.js` — the mission log
- `game/src/render.js` — everything drawn on the canvas
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=start|play|end&seed=1`)
- `game/src/main.js` — state machine, input and the frame loop
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes `dossier.json` (run with `MAKEFUN_OUTPUT_DIR=out node main.ts`)

## Screenshots

Real renders of the game's own code, taken in headless Chromium with `?shot=…&seed=1`:

1. `1-cover.jpg` — mid-flight, ship burning toward Mire with a scan in progress
2. `2-start.jpg` — the title screen over the live system
3. `3-survey.jpg` — the completed survey, every planet charted
