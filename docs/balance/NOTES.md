# Balance notes: second pass (decision 27)

50 seeds per cell, campaign towers, no boosts unless stated. Full tables: `report.md`. All towers unlocked, with the superpower pairs (20 seeds): `towers.md`.

| World | Medium Competent | Median lives | Minutes | Medium Naive | Hard Competent | Hard + boosts | Easy Naive |
|---|---|---|---|---|---|---|---|
| Greece | 100% | 16 / 20 | 9.6 | 40% | 62% | 98% | 100% |
| Egypt | 100% | 14 / 20 | 9.7 | 32% | 58% | 100% | 100% |
| Aztec | 100% | 16 / 20 | 10.9 | 34% | 52% | 98% | 100% |
| Norse | 96% | 16 / 20 | 11.3 | 42% | 50% | 96% | 100% |
| China | 100% | 14 / 20 | 12.5 | 26% | 52% | 92% | 100% |
| Japan | 100% | 14 / 20 | 10.9 | 34% | 36% | 78% | 100% |
| Kanagawa | 100% | 14 / 20 | 13.3 | 32% | 48% | 78% | 100% |

Easy Competent and both bots on Super Easy win every run. Naive on Hard wins 0 to 2%.

## Boss health 5% down and 5% up (wins of 50)

| World | Medium Competent | Medium Naive (-5%, tuned, +5%) | Hard Competent (-5%, tuned, +5%) |
|---|---|---|---|
| Greece | 50, 50, 50 | 22, 20, 18 | 33, 31, 29 |
| Egypt | 50, 50, 50 | 16, 16, 16 | 29, 29, 29 |
| Aztec | 50, 50, 50 | 19, 17, 16 | 26, 26, 25 |
| Norse | 48, 48, 48 | 22, 21, 20 | 27, 25, 24 |
| China | 50, 50, 50 | 15, 13, 13 | 25, 26, 25 |
| Japan | 50, 50, 50 | 20, 17, 15 | 18, 18, 18 |
| Kanagawa | 50, 50, 50 | 17, 16, 15 | 24, 24, 24 |

## Where the lives go on Medium

Competent: nearly all to Brutes in waves 7 and 9 (two lives each), now and then a mini-boss (five). Naive: one to
three in waves 1 to 4, the mini-boss in about half its runs, ten to thirteen to Brutes, and the boss in a few.

## Out of band, and why

- Kanagawa on Medium runs 13.3 minutes (band 9 to 13). Its Brutes carry the most health and walk the whole road.
- Hard with mid-campaign boosts is 78% in Japan and Kanagawa (brief: at least 85%).
- The Medium Competent figures do not step down world by world (14 to 16 lives everywhere); the campaign curve shows
  in Hard and in the Naive rate. Japan on Hard (36%) sits below Kanagawa (48%).
- Superpower pairs are lopsided (see `towers.md`): Catapult and Frost ALWAYS-ON, Arcane ACTIVE. Not changed here.
- Explorer: one Kanagawa run in fifty on Easy reaches the 40 minute limit (about fifty Frost towers and ten
  Hourglasses hold the boss but cannot kill it). `npm run balance` reports it as a run that did not end.
