// npm run verify: one PASS/FAIL line per step, then exactly VERIFY: PASS or VERIFY: FAIL (§18.6).
import { spawnSync } from 'node:child_process';

const steps = [
  ['typecheck', 'npm', ['run', '-s', 'typecheck']],
  ['lint', 'npm', ['run', '-s', 'lint']],
  ['unit tests', 'npm', ['run', '-s', 'test']],
  ['simulation tests', 'npm', ['run', '-s', 'test:sim']],
  ['secret scan', 'npm', ['run', '-s', 'check:secrets']],
  ['build', 'npm', ['run', '-s', 'build']],
  ['browser tests', 'npm', ['run', '-s', 'test:e2e']],
];
const quiet = !process.argv.includes('--verbose');
let ok = true;
for (const [name, cmd, args] of steps) {
  const t = Date.now();
  const r = spawnSync(cmd, args, { encoding: 'utf8', stdio: quiet ? 'pipe' : 'inherit', maxBuffer: 1 << 28 });
  const pass = r.status === 0;
  const secs = ((Date.now() - t) / 1000).toFixed(1);
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name} (${secs}s)`);
  if (!pass) {
    ok = false;
    if (quiet) console.log(((r.stdout ?? '') + (r.stderr ?? '')).split('\n').slice(-60).join('\n'));
    break;
  }
}
console.log(ok ? 'VERIFY: PASS' : 'VERIFY: FAIL');
process.exit(ok ? 0 : 1);
