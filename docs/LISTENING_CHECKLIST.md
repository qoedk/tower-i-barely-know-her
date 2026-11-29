# Listening checklist

**Nobody has listened to any of this yet.** The sound effects were written as numbers and the music beds
were generated and measured, never heard. Vocals, humming or a recognisable tune in a generated track cannot
be ruled out without a human ear. Please go through this list once with headphones and once on laptop
speakers. It takes about fifteen minutes.

Open Settings, then Sound Test. Every effect and every bed is there by name.

## 0. The calm effects of 1.2.2 (start here)

After the first evening on a phone the owner said: "The shooting and killing and stuff is too loud and shrill,
the effects that is. Do something more chill for it." And later: "just make the arrow tower a bit more less
sharp, and the hourglass, and any other tower that uses that sharp sound." Version 1.2.2 remade the battle's
sounds and the mix to answer that, again by numbers only (`docs/audio/mix-before.md`, `docs/audio/mix-after.md`). Two 20-second files of the same busy
moment were rendered for comparison, `before.mp3` and `after.mp3`. Please check these by ear.

**On a phone speaker** (where it was shrill), Settings at their defaults, a late wave with eight or more towers:

- [ ] The music is the loudest thing. The battle is a soft patter under it: taps, muted plucks, small bells.
- [ ] Nothing hisses, clicks, cracks or whistles. Nothing makes you reach for the volume.
- [ ] You can still tell that towers are firing and enemies are dying. If the battle has gone too quiet, raise
      `COMBAT.trim` in `src/audio/sfx.ts` (1.25 now; 1.8 is 3 dB more).
- [ ] At 2x and 3x the battle does not get busier or louder than at 1x, only thinner.
- [ ] A leak, a boss arriving, a superpower, wave start and wave cleared are still unmistakable.
- [ ] Effects at 100% in Settings is still comfortable; at 0% they are gone.
- [ ] The Archer and the Hourglass (and the Crane Loft, which used the same wire pluck) are no longer sharp:
      fire, upgrade and superpower are all a soft, felted pluck now. Upgrade each of the three through its tiers.
- [ ] In the Training Ground the music stays on its own bed for about twenty seconds, then drifts through the
      menu theme and the seven worlds' beds, about a minute and three quarters each, with ten-second
      cross-fades you should hardly notice. The effects change key with each bed. It stops when you leave.

**On headphones** (which play the low end a phone cannot):

- [ ] The low thuds (Catapult, Brute, Arcane "whomp") are soft bumps, not booms, and do not pile up.
- [ ] The reverb is a short tail behind each sound, not a wash. (Its return was cut by 10 dB: it had been louder
      than the sounds themselves.)
- [ ] Each tower is still its own instrument: see the table in section 3.
- [ ] Dense moments stay clear: no pumping of the music when a lot happens at once.

If a sound is now too dull to recognise, say which (by its Sound Test name); each is a few lines in
`src/audio/sounds/towers.ts` or `enemies.ts`, and the limits the tests hold them to are in
`tests/e2e/audio.spec.ts`.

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
| Archer | A soft breath and a muted pluck, like a kalimba | A soft wooden "tok" | Arrowstorm: a rain of quiet ticks across left and right |
| Catapult | A low creak and a breath of air | A soft thud and a crumble | Mountainfall: a long rumble that moves left to right |
| Frost Obelisk | A small muted bell cluster | Soft "tinks" | Absolute Zero: a swell that rises backwards and stops dead |
| Storm Spire | A rising hum, then a soft knock and a small bell | A mallet note per chain jump, each a step higher | Heaven's Verdict: slow, distant knocks of thunder |
| Sun Prism | A warm two-voice drone that brightens a little | A soft crackle | Supernova: the drone opens into a wide chord |
| Arcane Shrine | A breathy swell and a falling glide | A soft "whomp" with a reversed tail | Unmaking: six notes vanishing downward |
| Bell Tower | A real-sounding bell, struck quietly | (none; a faint overtone as a fallback) | Toll: one deep bell. Grand Peal: a peal down the scale |
| Tide Engine | A wooden "clunk", then a swell of water | A wash | Tsunami: a layered swell with a deep floor |
| Hourglass | A soft run of sand and a muted pluck | A quick tape-rewind rise | Yesterday: the last six seconds of effects, backwards |
| Crane Loft | Soft paper flutters | A dull paper pat | Murmuration: a hundred overlapping flutters |

- [ ] Nothing harsh, nothing that makes you reach for the volume. Since 1.2.2 no fire, impact or death sound
      uses a sawtooth, a square wave or white noise, and none starts in under 5 ms.
- [ ] Frost and Storm are the highest towers but sit an octave lower than they did; not piercing in any world.
- [ ] Twenty Archers firing together do not machine-gun: at most about four fire sounds a second are played,
      and the pitches wander through the scale.
- [ ] Upgrade a tower four times: one, two, three, then four rising notes, in that tower's own timbre. Buying
      a superpower lands on the home note: warm metal for gold, glassy shimmer for starlight.
- [ ] `Downgrade` (under Interface in the Sound Test, id `tower.downgrade`): three small bells falling, quieter
      than an upgrade. Nothing in the game plays it until the downgrade action is wired to it.
- [ ] Yesterday (Hourglass ACTIVE, in a busy fight) is audibly "the battle backwards", not a blur.

## 4. Enemies, bosses and the world

Parameters: `src/audio/sounds/enemies.ts` and `src/audio/sounds/ui.ts`.

- [ ] Deaths by role: Runner a puff and two soft falling notes, Soldier two wooden taps, Shieldbearer two
      small bells, Flyer a soft falling flutter, Brute a low stone thud. Brutes (only) have slow footsteps in
      time with the music.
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
- [ ] Coin is a small soft chime (an octave lower since 1.2.2) and does not become a jangle when many arrive.
- [ ] Countdown is a woodblock; wave start a bell; wave cleared three rising notes.
- [ ] Star, rank up, unlock and the egg's music box each feel like a small reward.
- [ ] Victory is warm and short. Defeat is gentle, not a punishment.

## 6. Balance

- [ ] With the default settings the battle's effects sit clearly under the music (since 1.2.2: about 10 dB
      under in a busy wave, by measurement), and single cues stand a little above it.
- [ ] At 3× speed in a late wave nothing distorts or pumps. If it does, the combat bus is `COMBAT` in
      `src/audio/sfx.ts` and the master compressor and limiter are `buildMaster` beside it.
- [ ] Mute, and each of the three volume sliders, do what they say at once.

## If something is wrong

Tell Claude which sound (by its Sound Test name) and what is wrong in plain words ("too sharp", "too long",
"sounds like a telephone"). Each sound is a few lines of numbers in the files above, and the comment at the
top of `src/audio/types.ts` explains every one.
