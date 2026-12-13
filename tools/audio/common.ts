import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ManifestSchema, type Manifest, type SceneId, type Track } from '../../src/audio/manifest';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const RAW_DIR = resolve(ROOT, 'tools/audio/.raw');
export const OUT_DIR = resolve(ROOT, 'public/audio');
export const MANIFEST_PATH = resolve(OUT_DIR, 'manifest.json');
export const SPEND_PATH = resolve(ROOT, 'docs/SPEND.md');
export const FFMPEG = process.env.FFMPEG ?? (existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg');
export const FFPROBE = FFMPEG.replace(/ffmpeg$/, 'ffprobe');

/** Hard caps of BRIEF §15.5. They are absolute; the scripts stop rather than cross them. */
// Raised by the owner on 13 Dec 2026 for the six second cities' tracks, one take each and no more (docs/SPEND.md).
export const CAPS = { generations: 25, seconds: 2970, allowanceShare: 0.6 } as const;

/**
 * Read KEY=value pairs from the file named by ENV_FILE, else ./.env. Values go into a private map and
 * are never printed; callers ask for one key by name.
 */
export function loadEnv(): Map<string, string> {
  const path = process.env.ENV_FILE ?? resolve(ROOT, '.env');
  const out = new Map<string, string>();
  if (!existsSync(path)) return out;
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)$/.exec(line);
    if (m) out.set(m[1]!, m[2]!.trim().replace(/^["']|["']$/g, ''));
  }
  return out;
}

export function readManifest(): Manifest {
  return ManifestSchema.parse(JSON.parse(readFileSync(MANIFEST_PATH, 'utf8')));
}

export function writeManifest(m: Manifest): void {
  writeFileSync(MANIFEST_PATH, JSON.stringify(ManifestSchema.parse(m), null, 2) + '\n');
}

/** Campaign order: the order in which beds are generated when not everything fits the caps. */
export const ORDER: SceneId[] = ['menu', 'greece', 'egypt', 'aztec', 'norse', 'china', 'japan', 'kanagawa', 'saintmichel', 'venice', 'faroe', 'india', 'atlantis', 'copenhagen', 'barcelona', 'paris', 'vienna', 'budapest', 'milan', 'oslo', 'hamburg', 'strasbourg', 'helsingor', 'tromso', 'capetown'];

/** Requested lengths in seconds (§15.5). */
export const LENGTH = { theme: 90, calm: 120, tension: 90 } as const;

export function requestedSeconds(t: Track): number {
  return LENGTH[t.role];
}

export function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
export const flag = (name: string): boolean => process.argv.includes(`--${name}`);

export function run(cmd: string, args: string[]): { status: number; stdout: string; stderr: string } {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 28 });
  return { status: r.status ?? 1, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
}

export const today = (): string => new Date().toISOString().slice(0, 10);

// ---- docs/SPEND.md ---------------------------------------------------------------------------------

export interface SpendTotals { generations: number; seconds: number }

/** Count the music rows already logged. Every attempted call counts as a generation, whatever its outcome. */
export function spendTotals(): SpendTotals {
  let generations = 0;
  let seconds = 0;
  for (const line of readFileSync(SPEND_PATH, 'utf8').split('\n')) {
    const cells = line.split('|').map((c) => c.trim());
    if (cells.length < 7 || !cells[4]!.startsWith('music:')) continue;
    generations++;
    seconds += Number(/^(\d+(\.\d+)?) s/.exec(cells[5]!)?.[1] ?? 0);
  }
  return { generations, seconds };
}

/** Append one row to the spend table and bring the totals line up to date. */
export function logSpend(row: { provider: string; model: string; what: string; seconds: number; outcome: string }): void {
  const lines = readFileSync(SPEND_PATH, 'utf8').split('\n');
  let last = -1;
  lines.forEach((l, i) => { if (l.startsWith('|')) last = i; });
  const cell = (s: string): string => s.replace(/\|/g, '/').replace(/\s+/g, ' ');
  lines.splice(last + 1, 0, `| ${today()} | ${row.provider} | ${row.model} | music: ${cell(row.what)} | ${row.seconds} s | ${cell(row.outcome)} |`);
  writeFileSync(SPEND_PATH, lines.join('\n'));
  const t = spendTotals();
  const text = readFileSync(SPEND_PATH, 'utf8').replace(
    /\*\*Totals:\*\* music [^.]*\./,
    `**Totals:** music ${t.generations} of ${CAPS.generations} generations, ${Math.round(t.seconds)} of ${CAPS.seconds} s.`,
  );
  writeFileSync(SPEND_PATH, text);
}

/** The allowance read before the first generation, and the 60% of it that music may use. */
export function readBudget(): { baseline: number; cap: number } | null {
  const m = /\*\*Music credit budget:\*\* baseline (\d+)[^;]*; cap (\d+)/.exec(readFileSync(SPEND_PATH, 'utf8'));
  return m ? { baseline: Number(m[1]), cap: Number(m[2]) } : null;
}

export function writeBudget(baseline: number): { baseline: number; cap: number } {
  const cap = Math.floor(baseline * CAPS.allowanceShare);
  const line = `**Music credit budget:** baseline ${baseline} ElevenLabs credits remaining on ${today()}; cap ${cap} credits (60% of what was left).`;
  let text = readFileSync(SPEND_PATH, 'utf8');
  text = /\*\*Music credit budget:\*\*/.test(text) ? text.replace(/\*\*Music credit budget:\*\*.*/, line) : text.trimEnd() + '\n\n' + line + '\n';
  writeFileSync(SPEND_PATH, text);
  return { baseline, cap };
}
