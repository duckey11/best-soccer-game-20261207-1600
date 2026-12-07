// Emberline Cup hand-in program (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ beside this file into
// /output (or MAKEFUN_OUTPUT_DIR outside the grader), then writes
// /output/dossier.json with buildDossier from vendor/makefun-game.ts.
// Directories it creates are 0755 and files are 0644, except /output
// itself, which this program never chmods. Run it twice and the
// dossier bytes are identical, because the inputs are fixed files.
import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true, mode: 0o755 });
const gameOut = join(out, 'game');
const shotsOut = join(out, 'screenshots');
if (existsSync(gameOut)) rmSync(gameOut, { recursive: true, force: true });
if (existsSync(shotsOut)) rmSync(shotsOut, { recursive: true, force: true });
cpSync(join(here, 'game'), gameOut, { recursive: true });
chmodSync(gameOut, 0o755);
mkdirSync(shotsOut, { recursive: true, mode: 0o755 });
chmodSync(shotsOut, 0o755);
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), shotsOut, { recursive: true });

// Normalise modes inside /output only: directories 0755, files 0644.
// The root /output directory itself is left exactly as the platform made it.
function normaliseModes(dir: string): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) { chmodSync(path, 0o755); normaliseModes(path); }
    else if (entry.isFile()) chmodSync(path, 0o644);
  }
}
normaliseModes(gameOut);
normaliseModes(shotsOut);

const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(out, 'dossier.json'), dossier);
chmodSync(join(out, 'dossier.json'), 0o644);
console.log('wrote ' + join(out, 'dossier.json') + ' (' + dossier.length + ' bytes)');
