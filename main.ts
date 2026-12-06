// LUMEN DRIFT — the hand-in program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ to /output and writes /output/dossier.json,
// the summary the judge reads, with the vendored make.fun library.
//
// Run it locally with:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Serve the game itself with:  node serve.ts   (then open http://localhost:8080)
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps, as the kit's gate reads them: the dossier text is capped at 160 KiB,
// screenshots at 4 files of 256 KiB, game/ at 993 entries and 48 MiB, paths at 1000 bytes.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  for (const line of listRefusals(out)) console.error(`  ${line}`);
  process.exitCode = 1;
}

/**
 * Every refusal buildDossier would make of `out`, one line each: a file over a cap, a missing
 * index.html, a screenshot that is not a PNG or JPEG, a name the gate will not take. buildDossier
 * stops at the first it meets; this lists them all, so one local run shows the whole fix list.
 */
function listRefusals(dir: string): string[] {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  let entries = 0;
  let bytes = 0;
  let hasIndex = false;
  const walk = (path: string): void => {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      entries += 1;
      const full = join(path, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        bytes += lstatSync(full).size;
        if (full === join(gameDir, 'index.html')) hasIndex = true;
        if (Buffer.byteLength(entry.name) > 1000) found.push(`dossier cap: a path under game/ is over 1000 bytes: ${entry.name}`);
      } else found.push(`dossier: game/ holds a link or special file: ${entry.name}`);
    }
  };
  try {
    walk(gameDir);
  } catch {
    found.push('dossier: game/ is missing or cannot be read');
  }
  if (entries > 993) found.push(`dossier cap: game/ has ${entries} files and directories (max 993)`);
  if (bytes > 50331648) found.push(`dossier cap: game/ comes to ${bytes} bytes (max 50331648)`);
  if (!hasIndex) found.push('dossier: game/index.html is missing');
  const shotsDir = join(dir, 'screenshots');
  try {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > 4) found.push(`dossier cap: screenshots/ has ${shots.length} files (max 4)`);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const full = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters`);
      if (lstatSync(full).size > 262144) found.push(`dossier cap: screenshots/${name} is over 256 KiB`);
      const head = readFileSync(full).subarray(0, 8);
      if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  } catch {
    found.push('dossier: screenshots/ is missing or cannot be read');
  }
  return found;
}
