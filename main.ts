// When the Mountain Calls — hand-in program (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ into the output directory
// (/output in the grader, MAKEFUN_OUTPUT_DIR locally) and writes dossier.json
// with make.fun's vendored buildDossier, unchanged. No network, no build step:
// game/index.html is plain static files that play offline in desktop Chrome.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const repo = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The grader mounts /output root-owned: clear its contents, never the directory.
mkdirSync(out, { recursive: true });
for (const name of readdirSync(out)) rmSync(join(out, name), { recursive: true, force: true });

cpSync(join(repo, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(repo, 'screenshots'))) {
  cpSync(join(repo, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The gate's caps for this competition: only text_max_bytes shapes the bytes;
// the rest refuse locally what the scorer would refuse after submission.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
const shots = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.')).sort();
console.log(`dossier.json written to ${out} with ${shots.length} screenshots (cover: ${shots[0] ?? 'none'})`);
