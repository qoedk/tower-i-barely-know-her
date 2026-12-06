// bun run verify: one PASS/FAIL line per step, then exactly VERIFY: PASS or VERIFY: FAIL (§18.6).
// Two stages, each using the whole machine: the fast checks run alongside the build, then the browser tests run
// alone. Overlapping them starves both (the simulation tests' own time limits trip under that load). The long
// audio renders (`bun run test:mix`) are left to CI and the deploy.
import { spawn } from 'node:child_process';

const quiet = !process.argv.includes('--verbose');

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

const first = await Promise.all([
  run('build', ['build']),
  run('typecheck', ['typecheck']),
  run('lint', ['lint']),
  run('unit tests', ['test']),
  run('simulation tests', ['test:sim']),
  run('secret scan', ['check:secrets']),
]);
const [built] = first;
const ok = first.every(Boolean) && (built ? await run('browser tests', ['test:e2e']) : false);
console.log(ok ? 'VERIFY: PASS' : 'VERIFY: FAIL');
process.exit(ok ? 0 : 1);
