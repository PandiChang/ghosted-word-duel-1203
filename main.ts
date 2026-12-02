// GHOSTED!'s hand-in program (Node 22, standard library only).
//
// The game itself is the static site in game/ — index.html and its ES
// modules, no build step, no network. This program delivers it the way the
// bounty asks: it copies game/ and screenshots/ into the output directory
// and writes dossier.json with buildDossier from the vendored house library
// (vendor/makefun-game.ts, copied unchanged from the kit's starter, as the
// rules require — the gate rebuilds the dossier with the same library and
// compares byte for byte).
//
// Run it locally the same way the grader does, with MAKEFUN_OUTPUT_DIR
// standing in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps for this bounty, as the kit's RULES.txt states them:
// game/ at most 993 files and directories and 48 MiB, 3–4 screenshots of at
// most 256 KiB, the dossier's source text capped at 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  // buildDossier refuses an entry the gate would refuse; its message names
  // the file and the cap, which is what a local run exists to surface.
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
  } else {
    console.error(`main.ts: hand-in failed: ${err instanceof Error ? err.message : String(err)}`);
  }
  process.exitCode = 1;
}
