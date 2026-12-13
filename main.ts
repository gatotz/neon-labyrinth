// NEON LABYRINTH — make.fun harness entry (best-maze-game-20261212-1200).
// Node 22+, no network. Copies game/ and screenshots/ to /output and writes
// dossier.json with the kit's buildDossier. Deterministic output.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-threejs.ts';

const root = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? process.env.MAKEFUN_OUTPUT ?? '/output';

function main(): void {
  mkdirSync(join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  cpSync(join(root, 'game'), join(out, 'game'), { recursive: true });
  const shots = existsSync(join(root, 'screenshots'))
    ? readdirSync(join(root, 'screenshots')).filter((f) => /\.(png|jpe?g)$/i.test(f)).sort()
    : [];
  for (const f of shots) cpSync(join(root, 'screenshots', f), join(out, 'screenshots', f));
  writeFileSync(
    join(out, 'dossier.json'),
    buildDossier(out, {
      text_max_bytes: 163840,
      screenshots: { max: 4, max_bytes: 262144 },
      game_max_files: 993,
      game_max_bytes: 50331648,
    }),
  );
  const index = readFileSync(join(out, 'game', 'index.html'), 'utf8');
  if (/https?:\/\//.test(index)) throw new Error('index.html must not reference the network');
  console.log(`wrote ${join(out, 'game')}, ${shots.length} screenshots, dossier.json`);
}

main();
