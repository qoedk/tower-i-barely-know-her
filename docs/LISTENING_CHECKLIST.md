# Listening checklist

**Nobody has listened to any of this yet.** The sound effects were written as numbers and the music beds
were generated and measured, never heard. Vocals, humming or a recognisable tune in a generated track cannot
be ruled out without a human ear. Please go through this list once with headphones and once on laptop
speakers. It takes about fifteen minutes.

Open Settings, then Sound Test. Every effect and every bed is there by name.

## 1. The music beds (most important)

All eight were generated with ElevenLabs Music (`music_v2_5`), one take each, on 28 November 2026.

For every bed, listen to a full loop and through the loop point (it crossfades over 4 s):

- [ ] No voice of any kind: no singing, humming, choir, chanting or whispering.
- [ ] Quiet and sparse. It should feel like a room you are sitting in, not a theme tune.
- [ ] No cliché of the culture and no recognisable melody from anywhere else.
- [ ] No intro, build or ending that makes the loop point obvious. No click at the loop.
- [ ] Not tiring after three or four loops.
- [ ] Sound effects played over it (place a few towers and let a wave run) sound in tune with it.

| Bed | What was asked for | What the analysis measured | Listen especially for |
|---|---|---|---|
| Menu theme | Soft bells and one plucked string, D major pentatonic, 60 BPM, open and hopeful | Fits D | Too sweet or too busy for a menu you sit on |
| Greece | Lyre, distant reed pipe, heartbeat frame drum, sea swell. D Dorian, 66 | Fits D | The frame drum being too present |
| Egypt | Long-necked lute, reed flute, sistrum shimmer, low frame drum. E Phrygian drone, 60 | **Fits G sharp far better than E; the effects were moved to G sharp Phrygian** | Snake-charmer cliché. Whether the effects sound right against it: if the tower sounds clash, set `key` back to `E` in the manifest, or retake |
| Aztec | Clay flutes, soft log drum, seed shakers, rain. A minor pentatonic, 72 | Fits A | War drums, or rain that hisses like noise |
| Norse | Bowed lyre drone, distant horn, soft frame drum, wind. D Aeolian, 58 | Fits D | Chanting or a voice-like horn |
| China | Plucked zither with slides, bamboo flute, chime-bells, one drum. F major pentatonic, 56 | **Weak fit to F (51%); fits C better (69%); the effects were moved to C** | The "Oriental riff". This is the least certain bed: only half its pitch energy is in the requested scale. Check the effects against it |
| Japan | Sparse koto, shakuhachi, felt taiko, water drops, wind chime. In scale on D, 54 | Fits D very well | Too much activity; silence should dominate |
| Kanagawa | Single shamisen notes, thin flute, clappers, hand drum, the sea. Yo scale on A, 60 | Fits A fairly (79%); G fits a little better (86%) but not clearly enough to move it. A little quiet at −24.7 LUFS | Clappers too sharp; sea too loud; whether the effects sit in tune |

The key estimate is crude (it only asks which transposition of the scale holds the most energy). Where it
moved a key, trust your ears over it.

**To retake a bed:** `ENV_FILE=/path/to/.env npm run audio:music -- --only egypt-calm` (one paid call,
logged in `docs/SPEND.md`, capped). To change what is asked for, edit that world's row in
`tools/audio/prompts.ts` first. To go back to the procedural bed for a world, set `"file": null` and
`"source": "procedural"` in `public/audio/manifest.json`. To change the key the effects use, edit `"key"`
there.

## 2. The procedural beds

These play while a recording loads and whenever one is missing. To hear one, set that world's `"file"` to
`null` in the manifest and reload.

- [ ] A soft pad, a low drone and an occasional single note. Nothing rhythmic, nothing bright.
- [ ] The switch from procedural to recording when a world opens is a gentle crossfade, not a jump.

Timbres: `src/audio/sounds/worlds.ts`.

## 3. Tower sounds

Each tower should be recognisable with your eyes closed, and a field of mixed towers should sound like one
quiet instrument, not a row of alarms. Parameters: `src/audio/sounds/towers.ts`.

| Tower | Fire | Impact | Superpower |
|---|---|---|---|
| Archer | A tight "thwip" with a plucked tick | A soft wooden "tok" | Arrowstorm: a rain of quiet ticks across left and right |
| Catapult | A low creak and a breath of air | A sine thud and a crumble | Mountainfall: a long rumble that moves left to right |
| Frost Obelisk | A glassy bell cluster with shimmer | High tight "tinks" | Absolute Zero: a swell that rises backwards and stops dead |
| Storm Spire | A rising hum, then a crisp crack | A blip per chain jump, each a step higher | Heaven's Verdict: slow, distant cracks |
| Sun Prism | A warm two-voice drone that brightens | A soft crackle | Supernova: the drone opens into a wide chord |
| Arcane Shrine | A breathy swell and a falling glide | A soft "whomp" with a reversed tail | Unmaking: six notes vanishing downward |
| Bell Tower | A real-sounding bell, struck quietly | (none; a faint overtone as a fallback) | Toll: one deep bell. Grand Peal: a peal down the scale |
| Tide Engine | A wooden "clunk", then a swell of water | A wash and a hiss | Tsunami: a layered swell with a deep floor |
| Hourglass | A fine hiss of sand and a tick | A quick tape-rewind rise | Yesterday: the last six seconds of effects, backwards |
| Crane Loft | Paper flutters | A dry paper snap | Murmuration: a hundred overlapping flutters |

- [ ] Nothing harsh, nothing that makes you reach for the volume. The cracks (Storm) and snaps (Crane,
      Shieldbearer death) are the likeliest offenders: lower their `gain`.
- [ ] Frost and Storm are high but not piercing, especially in Aztec and Kanagawa.
- [ ] Twenty Archers firing together do not machine-gun: the pitches should wander through the scale.
- [ ] Upgrade a tower four times: one, two, three, then four rising notes. Buying a superpower lands on the
      home note: warm metal for gold, glassy shimmer for starlight.
- [ ] Yesterday (Hourglass ACTIVE, in a busy fight) is audibly "the battle backwards", not a blur.

## 4. Enemies, bosses and the world

Parameters: `src/audio/sounds/enemies.ts` and `src/audio/sounds/ui.ts`.

- [ ] Deaths by role: Runner a paper tear, Soldier a wooden clatter, Shieldbearer a ceramic crack, Flyer a
      falling flutter, Brute a heavy stone thud. Brutes (only) have slow footsteps in time with the music.
- [ ] A big wave dying at once is a soft patter, not a wall of noise.
- [ ] Mini-boss entrance: the music dips, one gong, a three-note low motif. Boss entrance: a longer
      five-note motif and the low drone joins the music. Each boss has its own motif.
- [ ] Boss death ends on a single bell.
- [ ] A leak is one low gong, unmistakable but not alarming.
- [ ] From wave 4 a soft pulse joins the music; from wave 7 a light shaker. Both fade in over a few seconds
      and should be felt more than heard.

## 5. Interface

- [ ] Hover is barely there. Click is a soft tick. Place is a stone "thock". Invalid is dull and polite,
      never a buzzer.
- [ ] Coin is a small glass chime and does not become a jangle when many arrive.
- [ ] Countdown is a woodblock; wave start a bell; wave cleared three rising notes.
- [ ] Star, rank up, unlock and the egg's music box each feel like a small reward.
- [ ] Victory is warm and short. Defeat is gentle, not a punishment.

## 6. Balance

- [ ] With the default settings the music sits clearly under the effects.
- [ ] At 3× speed in a late wave nothing distorts or pumps. If it does, the master compressor and limiter are
      in `src/audio/engine.ts` (`build`).
- [ ] Mute, and each of the three volume sliders, do what they say at once.

## If something is wrong

Tell Claude which sound (by its Sound Test name) and what is wrong in plain words ("too sharp", "too long",
"sounds like a telephone"). Each sound is a few lines of numbers in the files above, and the comment at the
top of `src/audio/types.ts` explains every one.
