// main.ts — hands Tideglass Banner in.
// Copies game/ and screenshots/ from this repository into the output
// directory (/output in the grader, MAKEFUN_OUTPUT_DIR locally) and writes
// dossier.json with the kit's buildDossier, byte for byte as the scorer
// rebuilds it. Deterministic: sorted walks, no timestamps, no network.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// The caps the bounty's scorer passes buildDossier, mirrored here so a
// local run fails exactly where the gate would.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

function copyTreeSorted(from: string, to: string): number {
  let files = 0;
  mkdirSync(to, { recursive: true });
  for (const entry of readdirSync(from, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const src = join(from, entry.name);
    const dst = join(to, entry.name);
    if (entry.isDirectory()) files += copyTreeSorted(src, dst);
    else if (entry.isFile()) { cpSync(src, dst); files++; }
    else throw new Error(`refusing to hand in a non-regular file: ${src}`);
  }
  return files;
}

function main(): void {
  for (const required of ['game/index.html', 'screenshots']) {
    if (!existsSync(join(repoDir, required))) {
      throw new Error(`missing ${required} in the repository`);
    }
  }
  mkdirSync(outputDir, { recursive: true });
  // Start from a clean slate so two runs write identical bytes even when
  // the output directory already holds an older hand-in.
  for (const stale of ['game', 'screenshots', 'dossier.json']) {
    rmSync(join(outputDir, stale), { recursive: true, force: true });
  }
  const gameFiles = copyTreeSorted(join(repoDir, 'game'), join(outputDir, 'game'));
  const shots = copyTreeSorted(join(repoDir, 'screenshots'), join(outputDir, 'screenshots'));
  const dossier = buildDossier(outputDir, CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`Tideglass Banner handed in: ${gameFiles} game files, ${shots} screenshots, ` +
    `dossier.json ${dossier.length} bytes -> ${outputDir}`);
}

main();
