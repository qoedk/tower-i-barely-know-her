// npm run audio:mix: how loud, how bright and how sudden the battle is, measured (BRIEF §15.6: nobody here can hear).
//
//   npm run audio:mix -- --label before --out docs/audio/mix-before.md     measure, write the table and a .json beside it
//   npm run audio:mix -- --label after --out docs/audio/mix-after.md --compare docs/audio/mix-before.json
//   npm run audio:mix -- --mp3 /tmp/battle.mp3                              also save 20 s of the 1x mix to listen to
//   npm run audio:mix -- --world kanagawa --wave 8 --difficulty medium      another battle (default: Japan, wave 8, Medium)
//
// It opens the game in headless Chromium and asks the debug hooks (src/audio/lab.ts) to render, offline and through
// the game's own effects bus, master chain, event mapping and beat: (a) every sound effect on its own, and (b) a
// busy battle (the busiest 20 seconds of a late wave that the competent bot really played) at 1x and at 3x speed,
// with the world's music bed, as three stems: effects alone, music alone, and both.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { BattleReport, BattleSpec } from '../../src/audio/lab';
import type { SoundReport } from '../../src/audio/measure';
import { combatFamily } from '../../src/audio/sounds';
import type { DifficultyId, PlayId as WorldId } from '../../src/data/types';
import { launch, openGame, serve, watchErrors } from '../lib/browser';
import { captureBattle } from './battle';
import { FFMPEG } from './common';

const arg = (name: string, fallback: string): string => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? (process.argv[i + 1] ?? fallback) : fallback;
};

export interface Battle extends Omit<BattleReport, 'pcm'> { truePeakDb: number; ffmpegLufs: number }
export interface MixData {
  label: string; date: string; battle: string; build: string;
  sounds: Record<string, SoundReport & { group: string }>;
  x1: Battle; x3: Battle;
}

const familyOf = (id: string): string | null => { const f = combatFamily(id); return f === 'other' ? 'other combat' : f; };

/** ffmpeg's own EBU R128 meter on the same samples: a second opinion on loudness, and the true peak. */
function ebur128(pcm: Buffer): { lufs: number; truePeak: number } {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-nostats', '-f', 'f32le', '-ar', '44100', '-ac', '2', '-i', '-', '-af', 'ebur128=peak=true', '-f', 'null', '-'], { input: pcm, maxBuffer: 1 << 28 });
  const out = String(r.stderr);
  const summary = out.slice(out.lastIndexOf('Summary:'));
  return { lufs: Number(/I:\s+(-?[\d.]+) LUFS/.exec(summary)?.[1] ?? NaN), truePeak: Number(/Peak:\s+(-?[\d.]+) dBFS/.exec(summary)?.[1] ?? NaN) };
}

const f1 = (x: number): string => (Number.isFinite(x) ? x.toFixed(1) : 'n/a');
const pct = (x: number): string => `${(x * 100).toFixed(1)}%`;
const hz = (x: number): string => `${Math.round(x)} Hz`;

function soundRow(id: string, s: SoundReport): string {
  return `| \`${id}\` | ${f1(s.peakDb)} | ${f1(s.rmsDb)} | ${f1(s.lufs)} | ${s.seconds.toFixed(2)} | ${Math.round(s.centroid)} | ${Math.round(s.phoneCentroid)} | ${pct(s.above2k)} | ${pct(s.above4k)} | ${f1(s.attackMs)} | ${s.sharpness.toFixed(2)} |`;
}

function familyStats(d: MixData, fam: string): { n: number; phone: number; centroid: number; above2k: number; above4k: number; peakDb: number; lufs: number; attackMs: number; sharpness: number } {
  const rows = Object.entries(d.sounds).filter(([id]) => familyOf(id) === fam).map(([, s]) => s);
  const mean = (f: (s: SoundReport) => number): number => rows.reduce((a, s) => a + f(s), 0) / (rows.length || 1);
  return { n: rows.length, phone: mean((s) => s.phoneCentroid), centroid: mean((s) => s.centroid), above2k: mean((s) => s.above2k), above4k: mean((s) => s.above4k), peakDb: mean((s) => s.peakDb), lufs: mean((s) => s.lufs), attackMs: mean((s) => s.attackMs), sharpness: mean((s) => s.sharpness) };
}

const BATTLE_ROWS: [string, (b: Battle) => string][] = [
  ['Effects stem, integrated loudness', (b) => `${f1(b.sfx.lufs)} LUFS`],
  ['Music stem, integrated loudness', (b) => `${f1(b.music.lufs)} LUFS`],
  ['Both together, integrated loudness', (b) => `${f1(b.sum.lufs)} LUFS`],
  ['**Effects minus music**', (b) => `**${b.ratio >= 0 ? '+' : ''}${f1(b.ratio)} dB**`],
  ['Combat sounds only (no superpowers or other single cues), integrated loudness', (b) => `${f1(b.combat.lufs)} LUFS`],
  ['**Combat sounds only, minus music**', (b) => `**${b.combatRatio >= 0 ? '+' : ''}${f1(b.combatRatio)} dB**`],
  ['**On a phone speaker: effects minus music**', (b) => `**${b.sfx.phone.lufs - b.music.phone.lufs >= 0 ? '+' : ''}${f1(b.sfx.phone.lufs - b.music.phone.lufs)} dB**`],
  ['On a phone speaker: effects centroid', (b) => hz(b.sfx.phone.centroid)],
  ['On a phone speaker: effects energy above 2 kHz', (b) => pct(b.sfx.phone.above2k)],
  ['On a phone speaker: effects energy above 4 kHz', (b) => pct(b.sfx.phone.above4k)],
  ['On a phone speaker: music centroid', (b) => hz(b.music.phone.centroid)],
  ['Effects stem, spectral centroid', (b) => hz(b.sfx.centroid)],
  ['Effects stem, energy above 2 kHz', (b) => pct(b.sfx.above2k)],
  ['Effects stem, energy above 4 kHz', (b) => pct(b.sfx.above4k)],
  ['Music stem, spectral centroid', (b) => hz(b.music.centroid)],
  ['Effects stem, sample peak', (b) => `${f1(b.sfx.peakDb)} dBFS`],
  ['Both together, sample peak', (b) => `${f1(b.sum.peakDb)} dBFS`],
  ['Both together, true peak', (b) => `${f1(b.truePeakDb)} dBTP`],
  ['Effects asked for per second', (b) => f1(b.requestedPerSecond)],
  ['Effects played per second', (b) => f1(b.playedPerSecond)],
  ['Voices at once, most', (b) => String(b.voicesMax)],
  ['Voices at once, average', (b) => f1(b.voicesMean)],
];

export function renderMarkdown(d: MixData, before: MixData | null): string {
  const out: string[] = [];
  out.push(`# Effects mix: ${d.label}`, '');
  out.push(`Measured ${d.date} by \`npm run audio:mix\` (tools/audio/mix.ts): rendered offline in headless Chromium through the game's own`);
  out.push('effects bus, master chain, event mapping and beat. Nobody listened; these are numbers.', '');
  out.push(`Battle: ${d.battle}. Defence: ${d.build}. Settings at their defaults (master 80%, music 60%, effects 80%).`, '');
  out.push('## Busy battle', '');
  if (before) {
    out.push('| | 1x before | 1x after | 3x before | 3x after |', '|---|---|---|---|---|');
    for (const [name, f] of BATTLE_ROWS) out.push(`| ${name} | ${f(before.x1)} | ${f(d.x1)} | ${f(before.x3)} | ${f(d.x3)} |`);
  } else {
    out.push('| | 1x | 3x |', '|---|---|---|');
    for (const [name, f] of BATTLE_ROWS) out.push(`| ${name} | ${f(d.x1)} | ${f(d.x3)} |`);
  }
  out.push('', `Loudness is ITU-R BS.1770 integrated (gated), measured on each stem after the whole master chain; ffmpeg's own meter read ${f1(d.x1.ffmpegLufs)} LUFS for the 1x mix`);
  out.push(`and ${f1(d.x3.ffmpegLufs)} for 3x. A voice is one playing effect; the engine never allows more than 16. "On a phone speaker" is the same stem after a`);
  out.push('12 dB per octave high-pass at 400 Hz, which is roughly all a phone lets through: the low thuds that dominate the full-range figures vanish and what is left is what the owner heard.', '');
  out.push(`Played most at 1x: ${d.x1.top.slice(0, 14).map(([id, n]) => `\`${id}\` ${n}`).join(', ')}.`, '');
  out.push(`Played most at 3x: ${d.x3.top.slice(0, 14).map(([id, n]) => `\`${id}\` ${n}`).join(', ')}.`, '');
  out.push('## By family', '', 'Averages over the sounds of each family, each heard alone at full effects volume through the effects bus (before the master chain).', '');
  const fams = ['fire', 'impact', 'death', 'other combat'];
  if (before) {
    out.push('| Family | Sounds | Centroid before | after | On a phone before | after | Above 2 kHz before | after | Above 4 kHz before | after | Peak dBFS before | after | Level LUFS before | after | Attack ms before | after | Sharpness before | after |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
    for (const fam of fams) {
      const a = familyStats(before, fam), b = familyStats(d, fam);
      out.push(`| ${fam} | ${b.n} | ${hz(a.centroid)} | ${hz(b.centroid)} | ${hz(a.phone)} | ${hz(b.phone)} | ${pct(a.above2k)} | ${pct(b.above2k)} | ${pct(a.above4k)} | ${pct(b.above4k)} | ${f1(a.peakDb)} | ${f1(b.peakDb)} | ${f1(a.lufs)} | ${f1(b.lufs)} | ${f1(a.attackMs)} | ${f1(b.attackMs)} | ${a.sharpness.toFixed(2)} | ${b.sharpness.toFixed(2)} |`);
    }
  } else {
    out.push('| Family | Sounds | Centroid | On a phone | Above 2 kHz | Above 4 kHz | Peak dBFS | Level LUFS | Attack ms | Sharpness |', '|---|---|---|---|---|---|---|---|---|---|');
    for (const fam of fams) {
      const b = familyStats(d, fam);
      out.push(`| ${fam} | ${b.n} | ${hz(b.centroid)} | ${hz(b.phone)} | ${pct(b.above2k)} | ${pct(b.above4k)} | ${f1(b.peakDb)} | ${f1(b.lufs)} | ${f1(b.attackMs)} | ${b.sharpness.toFixed(2)} |`);
    }
  }
  out.push('', 'Attack is the time from the first audible sample to 90% of the peak. Sharpness is the largest jump in level within any 2 ms as a share', 'of the peak: 1.00 is a click, 0.20 a 10 ms fade-in.', '');
  const head = '| Sound | Peak dBFS | RMS dBFS | Level LUFS | Seconds | Centroid Hz | On a phone Hz | Above 2 kHz | Above 4 kHz | Attack ms | Sharpness |\n|---|---|---|---|---|---|---|---|---|---|---|';
  const section = (title: string, keep: (id: string) => boolean): void => {
    out.push(`## ${title}`, '');
    if (before) {
      out.push('| Sound | Centroid Hz before | after | Above 4 kHz before | after | Peak dBFS before | after | Level LUFS before | after | Attack ms before | after | Sharpness before | after |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|');
      for (const [id, s] of Object.entries(d.sounds)) {
        if (!keep(id)) continue;
        const a = before.sounds[id];
        out.push(`| \`${id}\` | ${a ? Math.round(a.centroid) : 'new'} | ${Math.round(s.centroid)} | ${a ? pct(a.above4k) : ''} | ${pct(s.above4k)} | ${a ? f1(a.peakDb) : ''} | ${f1(s.peakDb)} | ${a ? f1(a.lufs) : ''} | ${f1(s.lufs)} | ${a ? f1(a.attackMs) : ''} | ${f1(s.attackMs)} | ${a ? a.sharpness.toFixed(2) : ''} | ${s.sharpness.toFixed(2)} |`);
      }
      out.push('');
    }
    out.push(before ? `### ${title}: every figure, ${d.label}` : '', head);
    for (const [id, s] of Object.entries(d.sounds)) if (keep(id)) out.push(soundRow(id, s));
    out.push('');
  };
  section('Combat sounds, one at a time', (id) => familyOf(id) !== null);
  section('Everything else, one at a time', (id) => familyOf(id) === null);
  return out.join('\n').replace(/\n{3,}/g, '\n\n');
}

async function main(): Promise<void> {
  const label = arg('label', 'now');
  const world = arg('world', 'japan') as WorldId;
  const difficulty = arg('difficulty', 'medium') as DifficultyId;
  const wave = Number(arg('wave', '8'));
  const seconds = Number(arg('seconds', '20'));
  const out = arg('out', '');
  const mp3 = arg('mp3', '');
  const compare = arg('compare', '');

  const battle = captureBattle(world, difficulty, wave, seconds * 3);
  const spec = (speed: number, pcm: boolean): BattleSpec => ({ world, wave, speed, seconds, events: battle.events, towers: battle.towers, pcm });

  const server = await serve(false);
  const browser = await launch();
  const data: MixData = { label, date: new Date().toISOString().slice(0, 10), battle: `${world}, wave ${wave}, ${difficulty}, the busiest ${seconds} s`, build: battle.build, sounds: {}, x1: null as never, x3: null as never };
  try {
    const page = await browser.newPage();
    const errors = watchErrors(page);
    await openGame(page, server.url);
    await page.waitForFunction(() => '__audio' in window, null, { timeout: 60_000 });
    data.sounds = await page.evaluate(async () => {
      const a = (window as unknown as { __audio: { analyse(id: string): Promise<SoundReport>; api: { listSounds(): { id: string; group: string }[] } } }).__audio;
      const res: Record<string, SoundReport & { group: string }> = {};
      for (const { id, group } of a.api.listSounds()) res[id] = { ...(await a.analyse(id)), group };
      return res;
    });
    for (const speed of [1, 3] as const) {
      const r = await page.evaluate((s) => (window as unknown as { __audio: { battle(s: BattleSpec): Promise<BattleReport> } }).__audio.battle(s), spec(speed, true));
      const sum = Buffer.from(r.pcm!.sum, 'base64');
      const meter = ebur128(sum);
      const { pcm: _pcm, ...rest } = r;
      void _pcm;
      data[speed === 1 ? 'x1' : 'x3'] = { ...rest, truePeakDb: meter.truePeak, ffmpegLufs: meter.lufs };
      if (mp3 && speed === 1) {
        mkdirSync(dirname(mp3), { recursive: true });
        const enc = spawnSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', '44100', '-ac', '2', '-i', '-', '-b:a', '192k', mp3], { input: sum, maxBuffer: 1 << 28 });
        if (enc.status !== 0) throw new Error(`ffmpeg could not write ${mp3}: ${String(enc.stderr)}`);
        console.log(`wrote ${mp3}`);
      }
    }
    if (errors.length) console.error(`page errors:\n${errors.join('\n')}`);
  } finally {
    await browser.close();
    await server.close();
  }
  const before = compare ? (JSON.parse(readFileSync(compare, 'utf8')) as MixData) : null;
  const md = renderMarkdown(data, before);
  if (out) {
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, `${md}\n`);
    writeFileSync(out.replace(/\.md$/, '.json'), `${JSON.stringify(data, null, 1)}\n`);
    console.log(`wrote ${out}`);
  }
  const b = (x: Battle): string => `effects ${f1(x.sfx.lufs)} LUFS, music ${f1(x.music.lufs)}, ratio ${f1(x.ratio)} dB, COMBAT ratio ${f1(x.combatRatio)}, PHONE ratio ${f1(x.sfx.phone.lufs - x.music.phone.lufs)} centroid ${hz(x.sfx.phone.centroid)} >2k ${pct(x.sfx.phone.above2k)} >4k ${pct(x.sfx.phone.above4k)} (music ${hz(x.music.phone.centroid)}), full centroid ${hz(x.sfx.centroid)}, >2k ${pct(x.sfx.above2k)}, >4k ${pct(x.sfx.above4k)}, sum peak ${f1(x.sum.peakDb)} (true ${f1(x.truePeakDb)}), voices ${x.voicesMax} max ${f1(x.voicesMean)} mean, ${f1(x.requestedPerSecond)} asked ${f1(x.playedPerSecond)} played per s`;
  console.log(`1x: ${b(data.x1)}\n3x: ${b(data.x3)}`);
  console.log(`top 1x: ${data.x1.top.map(([id, n]) => `${id} ${n}`).join(', ')}\ntop 3x: ${data.x3.top.map(([id, n]) => `${id} ${n}`).join(', ')}`);
  for (const fam of ['fire', 'impact', 'death', 'other combat']) { const s = familyStats(data, fam); console.log(`${fam}: centroid ${hz(s.centroid)} (phone ${hz(s.phone)}), >4k ${pct(s.above4k)}, peak ${f1(s.peakDb)}, ${f1(s.lufs)} LUFS, attack ${f1(s.attackMs)} ms, sharp ${s.sharpness.toFixed(2)}`); }
}

if (process.argv[1]?.endsWith('mix.ts')) await main();
