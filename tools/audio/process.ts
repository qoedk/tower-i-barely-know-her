/**
 * bun run audio:process [-- --only <track id>]
 *
 * Turns raw generated audio (tools/audio/.raw/<id>.mp3, written by audio:music or dropped there by hand)
 * into a game-ready bed: trims silence, normalises to about -23 LUFS with true peak at or below -2 dBTP,
 * encodes MP3 at 192 kbps, measures the result, runs the objective checks of BRIEF §15.6 and updates
 * public/audio/manifest.json. Nobody can hear in this pipeline; the checks are all it knows.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chroma, decodeMono, estimateTempo, scaleFit } from './analyse';
import { FFMPEG, FFPROBE, OUT_DIR, RAW_DIR, arg, readManifest, requestedSeconds, run, today, writeManifest } from './common';

export const TARGET = { lufs: -23, lufsTolerance: 2, truePeak: -2, maxSilence: 8, durationTolerance: 0.1 } as const;

interface Loudness { i: number; tp: number }

function measureLoudness(path: string): Loudness {
  const r = run(FFMPEG, ['-hide_banner', '-nostats', '-i', path, '-af', 'loudnorm=I=-23:TP=-2:LRA=20:print_format=json', '-f', 'null', '-']);
  const m = /\{[^{}]*"input_i"[^{}]*\}/.exec(r.stderr);
  if (!m) throw new Error(`could not measure loudness of ${path}`);
  const j = JSON.parse(m[0]) as { input_i: string; input_tp: string };
  return { i: Number(j.input_i), tp: Number(j.input_tp) };
}

function duration(path: string): number {
  const r = run(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path]);
  return Number(r.stdout.trim());
}

/** Longest stretch quieter than -55 dB, in seconds. */
function longestSilence(path: string): number {
  const r = run(FFMPEG, ['-hide_banner', '-nostats', '-i', path, '-af', 'silencedetect=noise=-55dB:d=1', '-f', 'null', '-']);
  let longest = 0;
  for (const m of r.stderr.matchAll(/silence_duration: ([\d.]+)/g)) longest = Math.max(longest, Number(m[1]));
  return longest;
}

function encode(src: string, dst: string, gainDb: number, limit = false): void {
  // Trim leading and trailing silence (the reverse trick trims the tail), apply one static gain so the
  // dynamics are untouched, and encode. Sparse music must stay sparse: no compression here.
  const trim = 'silenceremove=start_periods=1:start_threshold=-60dB:start_silence=0.05';
  // The limiter is used only when a few stray peaks would otherwise hold a quiet bed far below target.
  const lim = limit ? ',alimiter=limit=0.75:level=false:attack=5:release=80' : '';
  const af = `${trim},areverse,${trim},areverse,volume=${gainDb.toFixed(2)}dB${lim}`;
  const r = run(FFMPEG, ['-hide_banner', '-nostats', '-y', '-i', src, '-af', af, '-ar', '44100', '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '192k', '-map_metadata', '-1', dst]);
  if (r.status !== 0) throw new Error(`ffmpeg failed encoding ${dst}: ${r.stderr.split('\n').slice(-3).join(' ')}`);
}

export interface ProcessResult { id: string; ok: boolean; failures: string[]; seconds: number; loudness: number; truePeak: number; summary: string }

/** Process one raw file. The manifest entry gains its file only when every check passes. */
export function processTrack(id: string): ProcessResult {
  const manifest = readManifest();
  const track = manifest.tracks.find((t) => t.id === id);
  if (!track) throw new Error(`No manifest entry for ${id}`);
  const raw = resolve(RAW_DIR, `${id}.mp3`);
  if (!existsSync(raw)) throw new Error(`No raw audio at tools/audio/.raw/${id}.mp3`);
  const metaPath = resolve(RAW_DIR, `${id}.json`);
  const meta = existsSync(metaPath) ? (JSON.parse(readFileSync(metaPath, 'utf8')) as { source: 'elevenlabs' | 'suno'; model: string; prompt: string; date: string }) : null;
  mkdirSync(OUT_DIR, { recursive: true });
  const out = resolve(OUT_DIR, `${id}.mp3`);

  const failures: string[] = [];
  const rawL = measureLoudness(raw);
  if (rawL.tp > 0) failures.push(`raw audio clips (true peak ${rawL.tp.toFixed(1)} dBTP)`);
  // Loudness first, but never at the cost of the peak ceiling. Aim half a decibel under the ceiling
  // because MP3 encoding moves peaks slightly.
  const wanted = TARGET.lufs - rawL.i;
  const peakSafe = TARGET.truePeak - 0.5 - rawL.tp;
  const limit = wanted - peakSafe > 1.5;
  let gain = limit ? wanted : Math.min(wanted, peakSafe);
  encode(raw, out, gain, limit);
  let L = measureLoudness(out);
  if (L.tp > TARGET.truePeak) {
    gain -= L.tp - TARGET.truePeak + 0.2;
    encode(raw, out, gain, limit);
    L = measureLoudness(out);
  }
  const seconds = duration(out);
  const want = requestedSeconds(track);
  if (Math.abs(seconds - want) > want * TARGET.durationTolerance) failures.push(`duration ${seconds.toFixed(1)} s is not within 10% of ${want} s`);
  if (Math.abs(L.i - TARGET.lufs) > TARGET.lufsTolerance) failures.push(`loudness ${L.i.toFixed(1)} LUFS is outside ${TARGET.lufs} ± ${TARGET.lufsTolerance}`);
  if (L.tp > TARGET.truePeak + 0.05) failures.push(`true peak ${L.tp.toFixed(1)} dBTP is above ${TARGET.truePeak}`);
  const silence = longestSilence(out);
  if (silence > TARGET.maxSilence) failures.push(`a silence of ${silence.toFixed(1)} s is longer than ${TARGET.maxSilence} s`);

  const pcm = decodeMono(out);
  const fit = scaleFit(chroma(pcm), track.key, track.scale);
  const tempo = estimateTempo(pcm);
  // Trust the measurement over the request (§15.5), but only when it is clear: the estimate is crude and
  // a bed that fits its requested scale nearly as well as any other is left where it was asked to be.
  const requestedKey = track.key;
  const moved = fit.bestKey !== track.key && fit.bestFit - fit.requestedFit > 0.08;
  const ok = failures.length === 0;
  Object.assign(track, {
    file: ok ? `${id}.mp3` : null,
    source: ok ? (meta?.source ?? 'elevenlabs') : 'procedural',
    model: ok ? (meta?.model ?? null) : null,
    prompt: meta?.prompt ?? track.prompt,
    date: ok ? (meta?.date ?? today()) : null,
    seconds: ok ? Math.round(seconds * 100) / 100 : want,
    loudness: ok ? Math.round(L.i * 10) / 10 : null,
    truePeak: ok ? Math.round(L.tp * 10) / 10 : null,
    key: ok && moved ? fit.bestKey : track.key,
    measured: { key: fit.bestKey, fit: Math.round(fit.bestFit * 1000) / 1000, requestedFit: Math.round(fit.requestedFit * 1000) / 1000, tempo },
  });
  if (!ok && existsSync(out)) rmSync(out);
  writeManifest(manifest);
  const summary = `${seconds.toFixed(1)} s, ${L.i.toFixed(1)} LUFS, ${L.tp.toFixed(1)} dBTP, longest silence ${silence.toFixed(1)} s, scale fit ${fit.requestedFit.toFixed(2)} in ${requestedKey} (best ${fit.bestFit.toFixed(2)} in ${fit.bestKey}${moved ? ', key moved' : ''}), tempo estimate ${tempo}`;
  return { id, ok, failures, seconds, loudness: L.i, truePeak: L.tp, summary };
}

function main(): void {
  const only = arg('only');
  const ids = only ? [only] : existsSync(RAW_DIR) ? readdirSync(RAW_DIR).filter((f) => f.endsWith('.mp3')).map((f) => f.replace(/\.mp3$/, '')) : [];
  if (!ids.length) { console.log('Nothing to process: no raw audio in tools/audio/.raw'); return; }
  let bad = 0;
  for (const id of ids) {
    const r = processTrack(id);
    console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${id}: ${r.summary}`);
    for (const f of r.failures) console.log(`      ${f}`);
    if (!r.ok) bad++;
  }
  process.exit(bad ? 1 : 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
