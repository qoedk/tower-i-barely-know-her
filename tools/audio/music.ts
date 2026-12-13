/**
 * bun run audio:music                      generate every required bed that has no recording yet
 * bun run audio:music --only egypt-calm regenerate and reprocess one track (an owner's retake)
 * bun run audio:music --dry-run         show the plan and its cost, call nothing that costs money
 * bun run audio:music --tension         also plan the optional tension beds
 * bun run audio:music --init            write any missing manifest entries and stop
 * bun run audio:music --no-retake       one take per track, even when a check fails
 *
 * Paid calls. The caps of BRIEF §15.5 are enforced here and every call is logged in docs/SPEND.md:
 * at most 24 generations and 45 minutes in total, never more than 60% of the allowance that was left
 * before the first generation, one take per track and at most one retake, and only when an objective
 * check fails. Nothing is retried after an API error of any kind.
 *
 * Keys come from the file named by ENV_FILE, else ./.env, and are never printed.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ManifestSchema, SCENE_IDS, type Manifest, type Track } from '../../src/audio/manifest';
import { CAPS, MANIFEST_PATH, ORDER, RAW_DIR, arg, flag, loadEnv, logSpend, readBudget, readManifest, requestedSeconds, spendTotals, today, writeBudget, writeManifest } from './common';
import { processTrack } from './process';
import { blankTrack, promptFor } from './prompts';

const API = 'https://api.elevenlabs.io';
/** Set explicitly: the API default is still the deprecated music_v1 (checked against the live docs on 2026-11-28). */
const MODEL = 'music_v2_5';
/**
 * Credits per minute of music, measured on the first generation (2,700 credits for 90 s on 2026-11-28).
 * The subscription endpoint's counter lags behind music usage, so spend is also reckoned from the log.
 */
const CREDITS_PER_MINUTE = 1800;

function initManifest(): Manifest {
  const m: Manifest = existsSync(MANIFEST_PATH) ? readManifest() : { version: 1, tracks: [] };
  for (const scene of SCENE_IDS) {
    const role = scene === 'menu' ? 'theme' : 'calm';
    if (!m.tracks.some((t) => t.id === `${scene}-${role}`)) m.tracks.push(blankTrack(scene, role));
  }
  m.tracks.sort((a, b) => ORDER.indexOf(a.world) - ORDER.indexOf(b.world) || a.role.localeCompare(b.role));
  writeManifest(ManifestSchema.parse(m));
  return m;
}

async function remainingCredits(key: string): Promise<number> {
  const r = await fetch(`${API}/v1/user/subscription`, { headers: { 'xi-api-key': key } });
  if (!r.ok) throw new Error(`Could not read the ElevenLabs allowance (HTTP ${r.status})`);
  const j = (await r.json()) as { character_count: number; character_limit: number };
  return j.character_limit - j.character_count;
}

/** Music credits used over the last two days, from the usage statistics, which update at once. */
async function musicCredits(key: string): Promise<number> {
  const now = Date.now();
  const r = await fetch(`${API}/v1/usage/character-stats?start_unix=${now - 2 * 86400000}&end_unix=${now}&breakdown_type=product_type&metric=credits`, { headers: { 'xi-api-key': key } });
  if (!r.ok) return 0;
  const j = (await r.json()) as { usage?: Record<string, number[]> };
  return (j.usage?.Music ?? []).reduce((a, b) => a + b, 0);
}

/** One paid call. Returns the audio, or a short reason it failed. Never retries. */
async function compose(key: string, prompt: string, seconds: number): Promise<{ audio: Buffer } | { error: string }> {
  try {
    const r = await fetch(`${API}/v1/music?output_format=mp3_48000_192`, {
      method: 'POST',
      headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, music_length_ms: Math.round(seconds * 1000), model_id: MODEL, force_instrumental: true }),
      signal: AbortSignal.timeout(15 * 60 * 1000),
    });
    if (!r.ok) {
      const text = (await r.text()).replace(/\s+/g, ' ').slice(0, 300);
      return { error: `HTTP ${r.status}: ${text}` };
    }
    return { audio: Buffer.from(await r.arrayBuffer()) };
  } catch (e) {
    return { error: e instanceof Error ? `${e.name}: ${e.message}` : 'request failed' };
  }
}

async function main(): Promise<void> {
  const manifest = initManifest();
  if (flag('init')) { console.log('Manifest entries are in place.'); return; }
  const only = arg('only');
  const dry = flag('dry-run');

  let plan: Track[];
  if (only) {
    let t = manifest.tracks.find((x) => x.id === only);
    if (!t && /^[a-z]+-tension$/.test(only)) {
      const scene = only.replace('-tension', '') as Track['world'];
      if ((SCENE_IDS as readonly string[]).includes(scene) && scene !== 'menu') {
        t = blankTrack(scene, 'tension');
        manifest.tracks.push(t);
        writeManifest(manifest);
      }
    }
    if (!t) throw new Error(`Unknown track ${only}`);
    plan = [t];
  } else {
    plan = manifest.tracks.filter((t) => !t.file && (t.role !== 'tension' || flag('tension')));
    if (flag('tension')) {
      for (const scene of ORDER) if (scene !== 'menu' && !manifest.tracks.some((t) => t.id === `${scene}-tension`)) plan.push(blankTrack(scene, 'tension'));
    }
  }
  if (!plan.length) { console.log('Every planned track already has a recording. Use --only <id> to retake one.'); return; }

  const key = loadEnv().get('ELEVENLABS_API_KEY');
  if (!key) throw new Error('ELEVENLABS_API_KEY is not set in the env file (ENV_FILE or ./.env). The game uses its procedural beds without it.');

  let remaining = await remainingCredits(key);
  const budget = readBudget() ?? (dry ? { baseline: remaining, cap: Math.floor(remaining * CAPS.allowanceShare) } : writeBudget(remaining));
  let rate = CREDITS_PER_MINUTE;
  const planSeconds = plan.reduce((a, t) => a + requestedSeconds(t), 0);
  const totals = spendTotals();
  console.log(`Plan: ${plan.map((t) => t.id).join(', ')} (${planSeconds} s).`);
  console.log(`Logged so far: ${totals.generations} generations, ${Math.round(totals.seconds)} s. Caps: ${CAPS.generations} generations, ${CAPS.seconds} s.`);
  console.log(`Allowance: ${remaining} credits left; music may use ${budget.cap} of the ${budget.baseline} that were left at the start; ${budget.baseline - remaining} used since.`);
  console.log(`Estimated cost of this plan: about ${Math.round((planSeconds / 60) * rate)} credits at ${rate} per minute.`);
  if (dry) return;

  mkdirSync(RAW_DIR, { recursive: true });
  for (const track of plan) {
    const seconds = requestedSeconds(track);
    // A retake is allowed once, and only after a failed objective check.
    // `--no-retake`: the owner asked for one take only, so a failed check leaves the procedural bed.
    for (let take = 1; take <= (flag('no-retake') ? 1 : 2); take++) {
      const t = spendTotals();
      const used = Math.max(budget.baseline - remaining, (t.seconds / 60) * rate);
      const cost = (seconds / 60) * rate;
      if (t.generations + 1 > CAPS.generations || t.seconds + seconds > CAPS.seconds || used + cost > budget.cap) {
        console.log(`STOP before ${track.id}: the next generation would cross a cap. The rest stay on the procedural bed.`);
        return;
      }
      const prompt = promptFor(track.world, track.role);
      console.log(`Generating ${track.id}, take ${take} (${seconds} s)…`);
      const before = await musicCredits(key);
      const res = await compose(key, prompt, seconds);
      remaining = await remainingCredits(key).catch(() => remaining);
      const credits = Math.round((await musicCredits(key).catch(() => before)) - before);
      if ('error' in res) {
        logSpend({ provider: 'elevenlabs', model: MODEL, what: `${track.id} take ${take}`, seconds: 0, outcome: `failed, not retried: ${res.error} (${credits} credits)` });
        console.log(`FAILED ${track.id}: ${res.error}. Not retried; it stays on the procedural bed.`);
        // An API failure says nothing good about the next call either; stop rather than spend against it.
        return;
      }
      if (credits > 0) rate = Math.max(rate, (credits / seconds) * 60);
      writeFileSync(resolve(RAW_DIR, `${track.id}.mp3`), res.audio);
      writeFileSync(resolve(RAW_DIR, `${track.id}.json`), JSON.stringify({ source: 'elevenlabs', model: MODEL, prompt, date: today() }, null, 2));
      const p = processTrack(track.id);
      logSpend({
        provider: 'elevenlabs', model: MODEL, what: `${track.id} take ${take}`, seconds,
        outcome: `${p.ok ? 'kept' : 'rejected'}; ${credits} credits; ${p.summary}${p.failures.length ? '; FAILED: ' + p.failures.join('; ') : ''}`,
      });
      console.log(`${p.ok ? 'PASS' : 'FAIL'}  ${track.id}: ${p.summary} (${credits} credits)`);
      for (const f of p.failures) console.log(`      ${f}`);
      if (p.ok) break;
      if (take === 2) console.log(`${track.id} failed its checks twice. It stays on the procedural bed.`);
    }
  }
  const end = spendTotals();
  console.log(`Done. Totals: ${end.generations} generations, ${Math.round(end.seconds)} s, about ${Math.round((end.seconds / 60) * rate)} credits of a ${budget.cap} cap.`);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : 'audio:music failed');
  process.exit(1);
});
