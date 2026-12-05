# Teaser storyboard: "A small god, one job"

A 61 second teaser for *Tower… I Barely Know Her!* (DECISIONS 20). The conceit: the player is a small,
kindly, rather minor divinity looking down at a toy-sized world, and She is the tower they have been asked
to watch over. Voice as in BRIEF §14.7: short, dry, kind. The visuals never joke; the words may.

Everything on screen is the shipped game, rendered offline frame by frame from the production build
(`tools/promo/`, see `README.md` there). Numbers in captions are from `docs/history/GDD.md`: seven worlds, ten
towers, fourteen bosses, twenty-one curiosities (three a world).

## Script

Narration, first person, 81 words (445 characters). Captions carry every line, so it reads with the sound off.

> I am a small god. Minor, really. I was given one job: watch over her.
>
> She is a tower. We have barely met.
>
> Seven worlds. One road in each, and it always leads to her.
>
> So I build. Ten towers, and every one ends in a choice.
>
> Fourteen bosses come calling. I would rather they didn't.
>
> Sometimes, one gets through. She felt that.
>
> So I answer.
>
> She's still standing. So am I.
>
> Tower… I Barely Know Her. A calm tower defence. Play free, in your browser.

The game answers in its own words three times, on screen: "She felt that." (a leak), "She's still
standing. So are you." (the results card) and "You noticed." (a curiosity found).

## Shot list

1920×1080, 30 fps. Times in seconds. The edit itself lives in `tools/promo/timeline.mjs` and the staging in
`tools/promo/shots.mjs`; this table describes them.

| # | Time | Shot | What is on screen | Words (caption; **bold** is spoken) | Sound |
|---|---|---|---|---|---|
| 1 | 0.0 – 7.4 | `open` | An empty Aegean sky. At 2 s the Greek island assembles block by block (the game's own assembly), Her set down last; a slow push towards Her | **I am a small god. Minor, really.** / **I was given one job: watch over her.** | menu theme fades in; one soft chime as She lands |
| 2 | 7.4 – 10.8 | `her` | Close on Her: the marble lighthouse, lamp turning | **She is a tower. We have barely met.** | |
| 3 | 10.8 – 14.6 | `greece` | Greece, wave 7: the road full, first towers firing. Place name | SEVEN WORLDS · **One road in each. It always leads to her.** | |
| 4 | 14.6 – 18.4 | `egypt` | Egypt: the rope bridge and the causeway, enemies crossing over and under | Roads that cross over themselves. | |
| 5 | 18.4 – 22.4 | `aztec` | Aztec: all ten towers at full height with their gold-trimmed powers | TEN TOWERS · **So I build.** | |
| 6 | 22.4 – 26.2 | `norse` | Norse: forked towers at work under the aurora | **Every one ends in a choice.** | |
| 7 | 26.2 – 29.6 | `china` | China: the Nian arrives, name card, darkened sky | FOURTEEN BOSSES · **They come calling.** | boss entrance |
| 8 | 29.6 – 31.8 | `jaguar` | Aztec: the Jaguar Colossus on the causeway, name card | **I would rather they didn't.** | |
| 9 | 31.8 – 35.2 | `japan` | Japan: Gashadokuro, the Starving Giant, crossing the moat bridge | (same caption holds) | boss entrance |
| 10 | 35.2 – 40.6 | `kanagawa` | Kanagawa: the Ink Octopus lands; the warning; the Great Wave breaks over the low rocks | And the sea has opinions. | mini-boss entrance, warning, the wave |
| 11 | 40.6 – 44.2 | `leak` | Greece, a thin defence: soldiers reach Her, she flushes, her resolve drops. The game says "She felt that." | **Sometimes, one gets through.** (**She felt that.**) | leak |
| 12 | 44.2 – 47.6 | `power` | Norse: Heaven's Verdict (twelve bolts), then Supernova sweeping the road | **So I answer.** | the two powers |
| 13 | 47.6 – 50.6 | `win` | Japan cleared: the results card, "She's still standing. So are you.", three stars | **She's still standing. So am I.** | victory, a star |
| 14 | 50.6 – 53.2 | `egg` | China: the rabbit in the moon is found. The game says "You noticed." | Twenty-one small secrets. | curiosity chime |
| 15 | 53.2 – 61.0 | `end` | Kanagawa under a paper veil: the title; "A calm tower defence. She is the tower."; PLAY FREE IN YOUR BROWSER; qoedk.github.io/tower-i-barely-know-her | **Tower… I Barely Know Her. A calm tower defence. Play free, in your browser.** | menu theme out |

Cuts are short dissolves (0.3 to 0.6 s) except into the three boss shots and the superpower, which are hard cuts.

## Sound

- **Music:** the game's own menu theme (`public/audio/menu-theme.mp3`) throughout, ducked under the voice.
- **Effects:** eleven of the game's synthesised sounds, rendered through `src/audio/offline.ts` and laid to
  the frame the game raised the matching event on. Sparse on purpose.
- **Narration:** one generated take (see `CREDITS.md`), cut at its pauses and placed line by line.
- **Mix:** two-pass loudness normalisation to −16 LUFS integrated, true peak under −1 dBTP.

## Vertical cut

1080×1920: the middle of each frame, sharp, over a soft copy of itself, with the captions and the end card
re-set for the tall frame. Same sound.
