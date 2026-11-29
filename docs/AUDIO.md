# Audio

Nobody who built this audio has heard it. Everything below was checked with numbers only (see "What the
checks can and cannot tell you"). The owner's ears are the first: use `docs/LISTENING_CHECKLIST.md`.

## How it works

```
sim events ──> mapping.ts ──> SfxBus.play ──> synth.ts ──> cue or combat bus ──┐
                                    │              └─> reverb send ─> return ──┤
settings signal ──> engine levels   │                                           ├─> master gain ─> compressor ─> limiter ─> out
screen signal ──> scene ──> beds (recording or procedural) ─> duck ────────────┘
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
  priority (`prio`): decorative voices are cut first, important ones never for a decorative one. The battle's
  repeated sounds are limited much further: see "The calm mix".
- **Intensity layers** over the bed, each fading across about 3 s: a soft pulse from wave 4, a light shaker
  from wave 7, a low drone with slow tremolo while a boss is alive (`INTENSITY` in
  `src/audio/sounds/worlds.ts`, rules in `LAYER_RULES` in `director.ts`).
- **Ducking.** The music drops 3 dB for 3 s under a boss entrance and 6 dB for 1.5 s under a mini-boss
  entrance (`DUCK` in `director.ts`).
- **Upgrades** play a rising arpeggio with as many notes as the new tier, in the tower's own timbre.
  **Buying a superpower** resolves to the tonic: gold timbre for ACTIVE, starlight for ALWAYS ON.
  **`tower.downgrade`** (1.2.2) is one shared sound for a downgrade: the Frost Obelisk's upgrade bells, softer
  and quieter, falling; `n` is the tier the tower had (1 to 4, that many notes). Nothing in the game emits it
  yet: whoever adds the downgrade action plays `{ id: 'tower.downgrade', n: tierBefore, own: true }` (for
  instance from a `towerDowngraded` case in `mapping.ts`).
- **The Training Ground's music drifts through the other beds** (1.2.2). After `ROTATION.lead` (20 s) on its
  own procedural bed it plays the menu theme and the seven worlds' beds one after another, `hold` (105 s)
  each, with `fade` (10 s) equal-power cross-fades, in a shuffled order in which every bed is heard once
  before any returns and none plays twice running (`nextInRotation` in `director.ts`, `AudioEngine.rotate`).
  A recording is fetched `preload` (20 s) before its turn and let go after it, so at most two are held decoded;
  one that is missing or late plays that world's procedural bed instead. The director takes each bed's key,
  scale and tempo as it fades in, so the effects stay in tune with whatever is playing. The scene is still
  `training` throughout. It runs on the beat's timer, so it sleeps with the audio context, obeys the music
  volume and mute like any bed, and ends when the scene changes. `window.__audio.rotation({ lead, hold, fade,
  preload })` (debug) shortens the timings and reports what is playing.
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
| Tower families: fire, impact, upgrade, power for all ten towers, the Bell Tower's Toll, and the shared `tower.downgrade` | `src/audio/sounds/towers.ts` |
| The effects mixer: cue and combat buses, the combat bus's filter, limiter and trim (`COMBAT`), the per-family budgets (`FAMILY`), the reverb return, the master compressor and limiter | `src/audio/sfx.ts` |
| Which sounds count as combat (`combatFamily`) | `src/audio/sounds/index.ts` |
| Tower registers and the upgrade arpeggio shape | `src/audio/sounds/common.ts` |
| Enemy deaths by role, Brute footsteps, parry; boss entrance, wind-up, ability, cancel and death | `src/audio/sounds/enemies.ts` |
| Interface sounds, the gold and starlight cadences, leak gong, stage events, spells, Champion | `src/audio/sounds/ui.ts` |
| Procedural bed timbres per world, and the three intensity layers | `src/audio/sounds/worlds.ts` |
| Which event plays which sound, and the fallbacks for effects nobody has named | `src/audio/mapping.ts` |
| Duck depths, layer thresholds, quantise limit | `src/audio/director.ts` |
| Bed fades, tension threshold, the beat (intensity layers, Brute footsteps), the Training Ground's rotation | `src/audio/engine.ts` |
| The measurements (loudness, brightness, attack) and the offline battle renderer | `src/audio/measure.ts`, `src/audio/lab.ts` |
| Keys, scales, tempos, loop overlap and everything about each recording | `public/audio/manifest.json` |
| Names shown on the Sound Test screen (`sound.<id>`, `track.<id>`, `soundGroup.<group>`) | `src/i18n/parts/audio.ts` |

Sound ids are `tower.<tower>.<fire|impact|upgrade|power>`, `tower.downgrade`, `enemy.<role>.death`,
`boss.*`, `world.*`, `spell.*`, `champion.*` and `ui.*`.

### Events and fallbacks

Towers emit `fire` with `s` = tower id and `fx` with a descriptive name. Named effects are in the `FX` table
in `mapping.ts`. An unnamed effect falls back to the family of the tower that emitted it (by its id, else by
words in the effect's name such as "verdict" or "tsunami"): its power sound if the name is that tower's
ACTIVE power, the Bell's Toll for "toll", otherwise its impact. With no tower at all it plays the quiet
`ui.fx`. Chain lightning (`fx` `chain`, `v` = jump index) plays a blip one scale step higher per jump.
A `hit` carries only a damage family, so it plays the impact of the tower of that family that fired last.

## The calm mix (1.2.2)

The owner played 1.2.1 on a phone: "The shooting and killing and stuff is too loud and shrill, the effects that
is. Do something more chill for it." Measured (`npm run audio:mix`, tables in `docs/audio/mix-before.md` and
`docs/audio/mix-after.md`; the battle is the busiest 20 s of Japan's wave 8 on Medium as the competent bot
played it, with the recorded bed, at default settings):

| | 1x before | 1x after | 3x before | 3x after |
|---|---|---|---|---|
| The battle's repeated sounds against the music | +5.2 dB | −9.8 dB | +6.8 dB | −11.0 dB |
| All effects against the music (superpowers, purchases and upgrades included) | +5.8 dB | −5.8 dB | +8.5 dB | −0.4 dB |
| The same on a phone speaker (nothing below 400 Hz) | +4.7 dB | −4.9 dB | +7.4 dB | −2.1 dB |
| Effects energy above 4 kHz on a phone speaker | 2.7% | 0.1% | 2.9% | 0.1% |
| Peak of the whole mix | −2.4 dBFS | −7.1 dBFS | −0.4 dBFS | −4.3 dBFS |
| Effects played per second (asked for: 90 at 1x, 177 at 3x) | 31.8 | 10.3 | 55.0 | 10.2 |
| Voices at once, average and most | 5.4, 16 | 2.5, 8 | 10.6, 16 | 3.5, 10 |

| Family, each sound alone | Centroid before | after | Above 4 kHz before | after | Sharpest attack before | after |
|---|---|---|---|---|---|---|
| Tower fire | 1892 Hz | 515 Hz | 13.8% | 0.0% | 0.5 ms | 4.5 ms |
| Impacts | 1856 Hz | 596 Hz | 15.4% | 0.1% | 1.7 ms | 5.0 ms |
| Deaths | 2919 Hz | 473 Hz | 22.7% | 0.0% | 1.7 ms | 4.7 ms |

What was found, and what was done about it:

- **Density was most of it.** One sound, the Storm Spire's chain blip, played 211 times in 20 seconds; the battle
  asked for 90 effects a second and got 32 (55 at 3x). Now the sounds a battle repeats (`combatFamily`: tower
  fire, impacts, deaths, footsteps, parries, the coin of each kill) have a **budget per family** (`FAMILY`: four
  fires, three and a half impacts, two deaths and three others a second, with a small burst) and a **voice limit
  per family** (4, 3, 2, 3), on top of longer per-sound gaps. A refused sound that arrives within 70 ms of its
  twin makes the twin 12% fuller instead (at most 40%). Each new voice is turned down by how many are already
  sounding (`crowdGain`). At game speed 2 and 3 the gaps stretch and the budgets shrink, so fast-forward is
  thinner, not denser; cues, which are never thinned, are turned down instead (6 dB at 3x).
- **Brightness.** The bright set was noise bursts and wire plucks: Hourglass fire and the Runner's death centred
  at 8.5 kHz, Crane impact at 6.4 kHz. Every fire, impact and death was rebuilt from sines, triangles, muted
  bells and plucks and pink or brown noise under 2 kHz, an octave under the tower's register, with no attack
  under 5 ms. The combat bus then takes off what is left: a 12 dB per octave low-pass at 3.4 kHz and a 5 dB
  shelf cut above 2.5 kHz, then a soft limiter (a tanh curve; no pumping, no make-up gain) and a trim.
- **The reverb was louder than the sounds.** The generated impulse has 21 to 27 dB of gain on anything
  sustained, so every sound with a send came back several times louder than it went in; most cues peaked above
  full scale before the limiter. Its return is now 0.3 (`REVERB_RETURN`): every tail is 10 dB lower. This is the
  one change that touches cues and set pieces too: they are 5 to 10 dB quieter than they were and still 2 to
  15 dB above the battle (the tests check the important ones).
- **The Archer, the Hourglass and "any other tower that uses that sharp sound".** The owner named those two.
  What they share is the plucked string at full pick hardness (a burst of nearly white noise with a 2 ms
  attack), and the Crane Loft uses it too. All three towers' fire, upgrade and superpower now use a soft pick
  with a 4 to 6 ms attack and a low-pass at 1.8 to 2.2 kHz after the string (`a` and `lp` on a pluck layer).
  Centroid before to after: Archer fire 2583 to 845 Hz, upgrade 2616 to 1440, Arrowstorm 1927 to 846;
  Hourglass fire 8491 to 1224, upgrade 3121 to 1487, Yesterday 790 to 600; Crane fire 3257 to 872, upgrade
  1751 to 1470, Murmuration 3287 to 1411. Energy above 4 kHz in all nine: 3 to 88% before, under 2.5% after.
  The other sounds with the same fault (an attack under 2 ms or mostly above 2 kHz) were the Crane's impact
  (6411 to 1287 Hz), the Sun Prism's crackle (5400 to 1198), the Frost Obelisk's tink (2463 to 1051), the Storm
  Spire's crack and its upgrade's click, and the Runner's and Shieldbearer's deaths; all are in the tables.
  Every other tower's upgrade, the Frost Obelisk's included, is as it was (and 10 dB quieter, like every cue).
- **Also softened, because they measured bright or hot:** Tsunami (10 dB hotter than any other superpower: every
  layer down about 5 dB), Heaven's Verdict (white-noise cracks, now pink and lower), the wave-cleared and tower-freed plucks, the
  coin chime (an octave lower), the Champion's blow (a 6 ms attack). Left alone although bright, because rare:
  the egg's music box (2.0 kHz), rank up (2.2 kHz), Gust.
- **No "Soft / Bright" setting.** Keeping the bright set would have meant maintaining two of everything. The
  effects slider is unchanged (0 to 100%, default 80%, saved settings untouched); 100% is 1.9 dB above default.

To measure again after changing a sound:

```
npm run audio:mix                                                       # print the figures
npm run audio:mix -- --label after --out docs/audio/mix-after.md --compare docs/audio/mix-before.json
npm run audio:mix -- --mp3 /tmp/battle.mp3                              # also 20 s of the 1x mix to listen to
npm run audio:mix -- --world kanagawa --wave 8                          # another battle
```

Caveats. The figures are for one battle against one stretch of one bed; the beds are sparse, so their loudness
over 20 seconds swings by several dB (against Kanagawa's quiet opening the same combat sits only 2.6 dB under).
"On a phone speaker" is a 400 Hz high-pass, not a phone. Loudness is BS.1770 (checked against ffmpeg's meter,
which agrees to 0.1 LU); brightness is an energy-weighted spectral centroid, which says where the energy is,
not what annoys. Nobody has listened.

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
right length and loudness. Since 1.2.2 they also hold the calm mix in place: every combat sound under 1.5 kHz
centroid with under 3% of its energy above 4 kHz, an attack of at least 4 ms and no hard transient, and a busy
battle whose repeated sounds sit at least 6 dB under the music at 1x and 3x with the mix peaking under −2 dBFS. They cannot tell you whether anything sounds good, whether a "thwip" is a thwip,
whether a generated bed contains a voice, a cliché or a melody that grates on the fortieth loop, or whether
the key estimates are right. Only listening can.
