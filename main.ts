// Starfall Survey — the entrypoint that hands the game in.
//
// This program takes the game in this folder (game/ plus screenshots/) and
// lays it out for the scorer: it copies both folders into the output
// directory and writes dossier.json there, the summary the judge reads,
// built by the vendored make.fun library. It runs on Node 22 with the
// standard library only, no install and no build step.
//
// Local check:  MAKEFUN_OUTPUT_DIR=out node main.ts
// The scorer runs it the same way with /output as the target, twice, and
// both runs must write identical bytes.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps, from the bounty's gate.json. Only the text cap shapes the
// dossier's bytes; the rest refuse an entry the scorer would refuse, so the
// local run fails in exactly the places the real grading would.
const GATE_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn() {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
  if (existsSync(join(repoRoot, 'screenshots'))) {
    cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
  } else {
    mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  }

  const dossier = buildDossier(outputDir, GATE_CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`starfall-survey: dossier written (${dossier.length} bytes)`);
}

try {
  handIn();
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`starfall-survey: entry refused — ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
