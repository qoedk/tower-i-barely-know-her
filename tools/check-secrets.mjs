// Scans tracked files, the staged diff and (with --history) every commit for key-like strings.
import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const patterns = [
  /sk_[a-f0-9]{32,}/i, // ElevenLabs
  /sk-[A-Za-z0-9_-]{24,}/, // generic "sk-" keys
  /gh[pousr]_[A-Za-z0-9]{30,}/, // GitHub tokens
  /AKIA[0-9A-Z]{16}/, // AWS
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /(ELEVENLABS_API_KEY|SUNO_API_KEY)\s*[=:]\s*["']?[A-Za-z0-9_-]{12,}/,
];
// Also catch the literal values in the local .env wherever they might have been pasted.
const literals = [];
if (existsSync('.env')) {
  for (const line of readFileSync('.env', 'utf8').split('\n')) {
    const m = /^\s*[A-Z0-9_]+\s*=\s*["']?([^"'\s#]{12,})/.exec(line);
    if (m) literals.push(m[1]);
  }
}
const sh = (c) => execSync(c, { encoding: 'utf8', maxBuffer: 1 << 28 });
const hits = [];
const scan = (label, text) => {
  text.split('\n').forEach((line, i) => {
    if (patterns.some((p) => p.test(line)) || literals.some((l) => line.includes(l))) hits.push(`${label}:${i + 1}`);
  });
};
const tracked = sh('git ls-files -z').split('\0').filter(Boolean);
for (const f of tracked) {
  if (/\.(mp3|webp|png|jpg|woff2?|ico|zip)$/i.test(f) || f === 'package-lock.json') continue;
  if (f === '.env' || /^\.env\.(?!example)/.test(f)) hits.push(`${f}: env file is tracked`);
  if (existsSync(f)) scan(f, readFileSync(f, 'utf8'));
}
scan('staged-diff', sh('git diff --cached -U0'));
if (process.argv.includes('--history')) scan('history', sh('git log -p --all -U0 --no-color'));
if (hits.length) {
  console.error('Possible secrets found (values not shown):\n  ' + hits.join('\n  '));
  process.exit(1);
}
console.log(`check:secrets clean (${tracked.length} tracked files${process.argv.includes('--history') ? ', full history' : ''})`);
