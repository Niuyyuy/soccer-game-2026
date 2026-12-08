// Hand the soccer game in: copy game/ and screenshots/ into the output
// directory and write the dossier the kit library builds from them.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function fail(message) {
  console.error(`main.ts: ${message}`);
  process.exitCode = 1;
}

function main() {
  mkdirSync(outDir, { recursive: true });
  for (const name of ['game', 'screenshots', 'dossier.json']) {
    const target = join(outDir, name);
    if (existsSync(target)) rmSync(target, { recursive: true, force: true });
  }
  for (const name of ['game', 'screenshots']) {
    cpSync(join(repoRoot, name), join(outDir, name), { recursive: true });
  }
  let dossier;
  try {
    dossier = buildDossier(outDir, {
      text_max_bytes: 163840,
      screenshots: { max: 4, max_bytes: 262144 },
      game_max_files: 993,
      game_max_bytes: 50331648,
      game_path_max_bytes: 1000,
    });
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: dossier refused (${err.limit ?? 'input'}): ${err.message}`);
      if (err.cause) console.error(err.cause);
    } else {
      console.error(`main.ts: dossier failed: ${err instanceof Error ? err.message : String(err)}`);
    }
    fail('could not write dossier.json');
    return;
  }
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`main.ts: wrote ${outDir}/dossier.json (${dossier.length} bytes)`);
  console.log('main.ts: game/ and screenshots/ copied to the output directory');
}

main();
