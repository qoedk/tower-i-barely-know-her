# Audio

Nobody who built this audio has heard it. Everything below was checked with numbers only (see "What the
checks can and cannot tell you"). The owner's ears are the first: use `docs/LISTENING_CHECKLIST.md`.

## How it works

```
sim events ──> mapping.ts ──> engine.play ──> synth.ts ──> sfx bus ──┐
                                    │              └─> reverb send ──┤
settings signal ──> engine levels   │                                 ├─> master gain ─> compressor ─> limiter ─> out
screen signal ──> scene ──> beds (recording or procedural) ─> duck ──┘
                           + intensity layers (pulse, shaker, drone)
```

- **No sample files for effects.** Every sound effect is synthesised at play time from the toolkit in
  `src/audio/synth.ts`: oscillators, coloured noise, filters, envelopes, a Karplus-Strong plucked string, an
  additive inharmonic bell, grain clouds and a short convolution reverb whose impulse is generated in code.
- **Sounds are data.** A sound is a `Patch`: a list of layers, each a plain record (`src/audio/types.ts`
  explains every field). Change a number, reload, press the sound in the Sound Test.
- **Everything is in key.** `MusicDirector` (`src/audio/director.ts`) reads the world's key, scale and
  tempo from `public/audio/manifest.json` and offers `noteInScale(degree, octave)` and
  `nextGridTime(subdivision)`. Pitched layers say `note: [degree, octave]`, never a frequency, so they follow
  the bed. Each tower owns a register (`REGISTER` in `src/audio/sounds/common.ts`): Catapult and Tide low on
  the root and fifth, Sun and Bell sustaining the root, Arcane and Hourglass in the middle, Archer and Crane
  as high plucks, Frost and Storm the highest sparkle.
- **Light quantising.** Sounds marked `quant: true` (impacts, decorative tones) wait up to 60 ms for the
  next sixteenth note. Interface sounds and the player's own actions are never delayed.
- **Variation.** Each play differs a little in pitch (`cents`), level (`jitter`), timing, and for sounds
  with `degs` in which scale degree it lands on.
- **Voices.** At most 16 at once (`src/audio/voices.ts`); each sound has a minimum gap (`gap`, in ms) and a
  priority (`prio`): decorative voices are cut first, important ones never for a decorative one.
- **Intensity layers** over the bed, each fading across about 3 s: a soft pulse from wave 4, a light shaker
  from wave 7, a low drone with slow tremolo while a boss is alive (`INTENSITY` in
  `src/audio/sounds/worlds.ts`, rules in `LAYER_RULES` in `director.ts`).
- **Ducking.** The music drops 3 dB for 3 s under a boss entrance and 6 dB for 1.5 s under a mini-boss
  entrance (`DUCK` in `director.ts`).
- **Upgrades** play a rising arpeggio with as many notes as the new tier, in the tower's own timbre.
  **Buying a superpower** resolves to the tonic: gold timbre for ACTIVE, starlight for ALWAYS ON.
- **Hourglass "Yesterday"** re-renders the last six seconds of sound effects offline from the record of
  what was played, reverses the result and plays it back (`AudioEngine.yesterday`).
- **Music beds** load lazily when a scene opens. Until a recording has loaded, or if it is missing or fails,
  the **procedural bed** plays (`src/audio/bed.ts`): a slow pad, a root drone and occasional seeded notes in
  that world's timbre, from the same key, scale and tempo. Recordings loop by overlapping two buffer sources
  with a 4-second equal-power crossfade. If a world has a tension bed it crossfades in when lives fall below
  30% or a boss is alive; no tension beds exist yet, and the drone layer covers bosses meanwhile.
- **Unlocking.** Browsers allow audio only after a gesture; the engine creates or resumes its context on the
  first pointer, key or touch event and does nothing harmful before that or where Web Audio is missing.

## Where each sound's parameters live

| What | File |
|---|---|
| Tower families: fire, impact, upgrade, power for all ten towers, plus the Bell Tower's Toll | `src/audio/sounds/towers.ts` |
| Tower registers and the upgrade arpeggio shape | `src/audio/sounds/common.ts` |
| Enemy deaths by role, Brute footsteps, parry; boss entrance, wind-up, ability, cancel and death | `src/audio/sounds/enemies.ts` |
| Interface sounds, the gold and starlight cadences, leak gong, stage events, spells, Champion | `src/audio/sounds/ui.ts` |
| Procedural bed timbres per world, and the three intensity layers | `src/audio/sounds/worlds.ts` |
| Which event plays which sound, and the fallbacks for effects nobody has named | `src/audio/mapping.ts` |
| Duck depths, layer thresholds, quantise limit | `src/audio/director.ts` |
| Master compressor and limiter, bed fades, tension threshold | `src/audio/engine.ts` |
| Keys, scales, tempos, loop overlap and everything about each recording | `public/audio/manifest.json` |
| Names shown on the Sound Test screen (`sound.<id>`, `track.<id>`, `soundGroup.<group>`) | `src/i18n/parts/audio.ts` |

Sound ids are `tower.<tower>.<fire|impact|upgrade|power>`, `enemy.<role>.death`, `boss.*`, `world.*`,
`spell.*`, `champion.*` and `ui.*`.

### Events and fallbacks

Towers emit `fire` with `s` = tower id and `fx` with a descriptive name. Named effects are in the `FX` table
in `mapping.ts`. An unnamed effect falls back to the family of the tower that emitted it (by its id, else by
words in the effect's name such as "verdict" or "tsunami"): its power sound if the name is that tower's
ACTIVE power, the Bell's Toll for "toll", otherwise its impact. With no tower at all it plays the quiet
`ui.fx`. Chain lightning (`fx` `chain`, `v` = jump index) plays a blip one scale step higher per jump.
A `hit` carries only a damage family, so it plays the impact of the tower of that family that fired last.

## The interface's API (`src/audio/index.ts`)

```ts
initAudio(game)                 // once at boot
audio.listSounds()              // [{ id, group }]   names: t(`sound.${id}`), t(`soundGroup.${group}`)
audio.playSound(id)
audio.listTracks()              // [{ id, world, role, source }]   names: t(`track.${id}`), t(`trackSource.${source}`)
audio.playTrack(id); audio.stopTrack()
audio.setScene('menu' | worldId | null)
audio.ui('hover' | 'click' | 'place' | 'invalid' | 'coin' | 'tick' | 'star' | 'rankUp' | 'unlock' | 'egg' | ...)
```

The scene also follows the game by itself: the menu theme outside a stage, the stage's world inside one.

## Music beds and retakes

`public/audio/manifest.json` lists every bed: id, world, role, file, source, model, prompt, date, seconds,
loudness, true peak, key, scale, tempo, loop overlap and what the analysis measured. An entry with
`"file": null` plays the procedural bed.

```
ENV_FILE=/path/to/.env npm run audio:music -- --dry-run            # plan and cost, nothing is spent
ENV_FILE=/path/to/.env npm run audio:music -- --only egypt-calm    # retake one track (one paid call)
ENV_FILE=/path/to/.env npm run audio:music -- --only egypt-tension # make an optional tension bed
npm run audio:process -- --only egypt-calm                         # reprocess raw audio you placed by hand
```

- Keys are read from the file named by `ENV_FILE`, else `./.env`, and never printed.
- `audio:music` calls ElevenLabs Music (`POST /v1/music`, model `music_v2_5` set explicitly because the API
  default is the deprecated `music_v1`, `force_instrumental: true`), saves the raw file under
  `tools/audio/.raw/` (not committed), processes it and updates the manifest.
- Prompts are built in `tools/audio/prompts.ts` from the template in BRIEF §15.5. Edit the row there to
  steer a retake. Describe qualities; never name a game, studio, artist or band.
- Caps are enforced by the script and are absolute: 24 generations and 45 minutes in total, at most 60% of
  the allowance that was left before the first generation, one take and at most one retake, and a retake only
  when an objective check fails. Nothing is retried after an API error. Every call is logged in
  `docs/SPEND.md`. Music cost 1,800 credits a minute when this was written.
- A retake that fails its checks removes that track's file and the world falls back to the procedural bed;
  the previous recording is still in Git.
- To use audio from anywhere else (Suno, your own recording), put it at `tools/audio/.raw/<id>.mp3` and run
  `npm run audio:process -- --only <id>`. A Suno client was not written, because ElevenLabs was available.

`audio:process` trims silence, sets one static gain so the bed sits at about −23 LUFS with true peak at or
below −2 dBTP (a limiter is used only if stray peaks would otherwise hold the bed more than 1.5 dB under
target), encodes MP3 at 192 kbps, then checks: duration within 10% of the request, the raw file not clipped,
loudness within ±2 LU of −23, true peak at or below −2 dBTP, no silence longer than 8 s. It also estimates
the key (which transposition of the requested scale holds most of the pitch energy) and the tempo.
If another key fits clearly better (more than 8 points of pitch energy), the manifest's `key` follows the
measurement and the sound effects follow the manifest. The tempo estimate is recorded but not acted on:
on sparse, free-time music it is close to a guess.

## What the checks can and cannot tell you

They can tell you that every sound constructs, makes noise, stays below full scale and ends when designed
(`tests/e2e/audio.spec.ts`, in Chromium, in an `OfflineAudioContext`), that the maths of scales, the grid,
voice limiting and the event mapping is right (`tests/unit/audio.test.ts`), and that each recording has the
right length and loudness. They cannot tell you whether anything sounds good, whether a "thwip" is a thwip,
whether a generated bed contains a voice, a cliché or a melody that grates on the fortieth loop, or whether
the key estimates are right. Only listening can.
