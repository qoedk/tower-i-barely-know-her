// Cut the teaser from the captured frames, the caption track, the game's music and effects, and the
// narration if there is one.
//   node tools/promo/build.mjs [--vertical] [--out <file.mp4>]
// Needs: capture.mjs (frames), overlay.mjs (captions), sfx.mjs (effects) to have run; ffmpeg on PATH.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as T from './timeline.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const outDir = join(here, 'out');
const vertical = process.argv.includes('--vertical');
const argOut = process.argv.indexOf('--out');
const target = resolve(argOut >= 0 ? process.argv[argOut + 1] : join(outDir, vertical ? 'tower-teaser-vertical.mp4' : 'tower-teaser-1080p.mp4'));
mkdirSync(dirname(target), { recursive: true });
const ff = (args, capture = false) => {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-y', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status !== 0) {
    console.error(r.stderr.slice(-3000));
    process.exit(1);
  }
  return capture ? r.stderr : '';
};
const f3 = (n) => n.toFixed(3);

// ── sound ────────────────────────────────────────────────────────────────────────────────────
const narration = join(root, T.NARRATION);
const voiced = existsSync(narration) && !process.argv.includes('--no-voice');
const cues = T.SFX_EXTRA.map((c) => ({ ...c }));
for (const cut of T.CUTS) {
  const file = join(outDir, 'frames', cut.id, 'events.json');
  if (!existsSync(file)) continue;
  const seen = {};
  for (const e of JSON.parse(readFileSync(file, 'utf8'))) {
    const rule = T.EVENT_SOUNDS[e.type];
    if (!rule) continue;
    seen[e.type] = (seen[e.type] ?? 0) + 1;
    if (seen[e.type] > rule.first) continue;
    const at = cut.at + e.frame / T.FPS;
    if (at < T.DURATION - 0.5) cues.push({ at, id: rule.id(e), gain: rule.gain });
  }
}
const inputs = ['-i', join(root, T.MUSIC)];
const graph = [];
// The bed runs under everything: in gently, out with the end card.
graph.push(`[0:a]atrim=0:${T.DURATION},afade=t=in:d=1.2,afade=t=out:st=${T.DURATION - 3}:d=3,volume=1.5,aformat=channel_layouts=stereo:sample_rates=48000[bed]`);
let n = 1;
const fx = [];
for (const c of cues) {
  const file = join(outDir, 'sfx', `${c.id}.wav`);
  if (!existsSync(file)) continue;
  inputs.push('-i', file);
  graph.push(`[${n}:a]aformat=channel_layouts=stereo:sample_rates=48000,volume=${c.gain * 0.5},adelay=${Math.round(c.at * 1000)}:all=1[fx${n}]`);
  fx.push(`[fx${n}]`);
  n++;
}
let mix = '[bed]';
if (voiced) {
  inputs.push('-i', narration);
  const parts = T.VOICE.map((v, i) => {
    graph.push(`[${n}:a]atrim=${v.src[0]}:${v.src[1]},asetpts=PTS-STARTPTS,afade=t=in:d=0.03,afade=t=out:st=${f3(v.src[1] - v.src[0] - 0.06)}:d=0.06,adelay=${Math.round(v.at * 1000)}:all=1[v${i}]`);
    return `[v${i}]`;
  });
  graph.push(`${parts.join('')}amix=inputs=${parts.length}:normalize=0,highpass=f=70,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=160,volume=2.2,aformat=channel_layouts=stereo:sample_rates=48000,apad=whole_dur=${T.DURATION},asplit[voice][key]`);
  // The music ducks under the voice and comes back between lines.
  graph.push('[bed][key]sidechaincompress=threshold=0.02:ratio=6:attack=120:release=900[ducked]');
  mix = '[ducked][voice]';
}
graph.push(`${mix}${fx.join('')}amix=inputs=${(voiced ? 2 : 1) + fx.length}:normalize=0,atrim=0:${T.DURATION}[mix]`);
const dry = join(outDir, 'mix-dry.wav');
ff([...inputs, '-filter_complex', graph.join(';'), '-map', '[mix]', '-ar', '48000', dry]);
// Two-pass loudness: measure, then normalise linearly to -16 LUFS with the true peak under -1.5 dBTP.
const goal = 'I=-16:TP=-1.5:LRA=11';
const pass1 = ff(['-i', dry, '-af', `loudnorm=${goal}:print_format=json`, '-f', 'null', '-'], true);
const m = JSON.parse(pass1.slice(pass1.lastIndexOf('{')));
const wav = join(outDir, 'mix.wav');
ff(['-i', dry, '-af', `loudnorm=${goal}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,alimiter=limit=0.84:level=false`, '-ar', '48000', wav]);

// ── picture ──────────────────────────────────────────────────────────────────────────────────
const vin = [];
const vg = [];
T.CUTS.forEach((c, i) => {
  vin.push('-framerate', String(T.FPS), '-start_number', '0', '-i', join(outDir, 'frames', c.id, '%05d.jpg'));
  vg.push(`[${i}:v]fps=${T.FPS},format=yuv444p,setsar=1[s${i}]`);
});
let last = '[s0]';
for (let i = 1; i < T.CUTS.length; i++) {
  const c = T.CUTS[i];
  const d = Math.max(c.xf, 1 / T.FPS);
  vg.push(`${last}[s${i}]xfade=transition=fade:duration=${f3(d)}:offset=${f3(c.at)}[x${i}]`);
  last = `[x${i}]`;
}
const ov = T.CUTS.length;
vin.push('-framerate', String(T.FPS), '-start_number', '0', '-i', join(outDir, vertical ? 'overlay-v' : 'overlay', '%05d.png'));
if (vertical) {
  // The middle of the frame, sharp, over a soft copy of itself; captions sit in the bands.
  vg.push(`${last}split[fgi][bgi]`);
  vg.push('[bgi]scale=-2:1920,crop=1080:1920,gblur=sigma=28,eq=brightness=-0.04:saturation=0.9[bg]');
  vg.push('[fgi]crop=1500:1080,scale=1080:-2[fg]');
  vg.push('[bg][fg]overlay=0:(H-h)/2[pic]');
  last = '[pic]';
}
vg.push(`${last}[${ov}:v]overlay=0:0:format=auto,fade=t=in:d=0.7,fade=t=out:st=${T.DURATION - 0.7}:d=0.7,format=yuv420p[v]`);
ff([
  ...vin, '-i', wav,
  '-filter_complex', vg.join(';'), '-map', '[v]', '-map', `${ov + 1}:a`,
  '-t', String(T.DURATION), '-r', String(T.FPS),
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-profile:v', 'high', '-pix_fmt', 'yuv420p',
  '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', target,
]);
const probe = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration,size', '-of', 'csv=p=0', target], { encoding: 'utf8' }).trim();
console.log(`${target}\n  ${voiced ? 'narrated' : 'captions only'}, ${cues.length} effect cues, duration,size = ${probe}`);
