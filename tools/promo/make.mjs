// Make the teaser from scratch: footage, captions, effects, then both cuts.
//   npm run build && node tools/promo/make.mjs [--dest <folder>] [--no-vertical] [--no-voice]
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const has = (flag) => process.argv.includes(flag);
const voice = has('--no-voice') ? ['--no-voice'] : [];
const run = (script, ...args) => {
  const r = spawnSync(process.execPath, [join(here, script), ...args], { stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
};
run('capture.mjs');
run('sfx.mjs');
run('overlay.mjs');
run('build.mjs', ...voice);
if (!has('--no-vertical')) {
  run('overlay.mjs', '--vertical');
  run('build.mjs', '--vertical', ...voice);
}
const i = process.argv.indexOf('--dest');
if (i >= 0) {
  const dest = resolve(process.argv[i + 1]);
  mkdirSync(dest, { recursive: true });
  for (const f of ['tower-teaser-1080p.mp4', ...(has('--no-vertical') ? [] : ['tower-teaser-vertical.mp4'])]) {
    copyFileSync(join(here, 'out', f), join(dest, f));
    console.log(`copied ${join(dest, f)}`);
  }
}
