// Lanternfall entry builder.
//
// Copies the playable game and its screenshots into the output directory
// (MAKEFUN_OUTPUT_DIR, defaulting to /output), then writes dossier.json
// using the kit's vendored buildDossier with this bounty's exact caps.
// Running it twice over the same inputs produces identical bytes.

import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const entryDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

mkdirSync(outputDir, { recursive: true });
for (const folder of ['game', 'screenshots']) {
  const destination = join(outputDir, folder);
  rmSync(destination, { recursive: true, force: true });
  cpSync(join(entryDir, folder), destination, { recursive: true });
}

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log('Lanternfall dossier written to ' + join(outputDir, 'dossier.json'));
