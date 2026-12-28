// bun run verify: one PASS/FAIL line per step, then exactly VERIFY: PASS or VERIFY: FAIL (§18.6).
// Two stages, each using the whole machine: the fast checks run alongside the build, then the browser tests run
// alone. Overlapping them starves both (the simulation tests' own time limits trip under that load). The long
// audio renders (`bun run test:mix`) are left to CI and the deploy.
import { spawn } from 'node:child_process';

const quiet = !process.argv.includes('--verbose');
const serial = process.argv.includes('--serial');

function run(name, args) {
  const t = Date.now();
  return new Promise((done) => {
    const child = spawn('bun', ['run', '--silent', ...args], { stdio: quiet ? 'pipe' : 'inherit' });
    let out = '';
    child.stdout?.on('data', (d) => (out += d));
    child.stderr?.on('data', (d) => (out += d));
    child.on('close', (code) => {
      const pass = code === 0;
      console.log(`${pass ? 'PASS' : 'FAIL'}  ${name} (${((Date.now() - t) / 1000).toFixed(1)}s)`);
      if (!pass && quiet) console.log(out.split('\n').slice(-60).join('\n'));
      done(pass);
    });
  });
}

// On memory-constrained machines, avoid running both Vitest pools alongside the build and typechecker.
// Retry a timeout under load, never an assertion failure. Each attempt keeps the original deadline.
const timeouts = serial ? ['--retry.count=2', '--retry.condition=^Test timed out in [0-9]+ms'] : [];
const checks = [
  ['build', ['build']],
  ['typecheck', ['typecheck']],
  ['lint', ['lint']],
  ['unit tests', ['test', ...timeouts]],
  ['simulation tests', ['test:sim', ...timeouts]],
  ['secret scan', ['check:secrets']],
];
const first = [];
if (serial) {
  for (const [name, args] of checks) first.push(await run(name, args));
} else {
  first.push(...await Promise.all(checks.map(([name, args]) => run(name, args))));
}
const [built] = first;
const ok = first.every(Boolean) && (built ? await run('browser tests', ['test:e2e']) : false);
console.log(ok ? 'VERIFY: PASS' : 'VERIFY: FAIL');
process.exit(ok ? 0 : 1);
