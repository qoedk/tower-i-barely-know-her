# Balance review · 27 December 2026

**17,550 simulated runs** across 24 campaign worlds and 8 bonus stages. For the seven edited worlds, both the v1.25.0 and working values were run with identical seeds. See [the main review](REVIEW-2026-12-27.md) for the stalls, control experiment, save defects and verification.

**Keep the seven edits out of 1.26.0.** With the original balance, 36 of the 216 campaign win rates missed their targets. The edits brought that to 37. They cut the number of timeouts from 36 to 32 across 10,800 campaign runs. Twenty came from a single unchanged stage, Cape Town. Fix the long encounters first and retest the early waves in Copenhagen and Vienna before adjusting the whole campaign.

These tables measure the **1.25.0 simulation** so that only balance values differ. The [release replay](REVIEW-2026-12-27.md#simulation-changes) measures the separate effect of the 1.26.0 fixes. The seven rows were left in the original working copy.

## How to read the tables

Each win column shows wins out of **50**. N is Naive, C is Competent and C+ is Competent with the [mid-campaign boosts](../../tools/balance/stats.ts#L10). **Bold** puts a result outside the [project target](../../tools/balance/stats.ts#L116). Stops count runs that reached the 40-minute simulation limit across all nine configurations. A stop counts as a non-win. A timed-out run may still be winnable.

| Win targets | SE N | SE C | E N | E C | M N | M C | H N | H C | H C+ |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Wins | 50 | 50 | 35–50 | 50 | 10–25 | 45–50 | 0–2 | 20–35 | 43–50 |

SE, E, M and H mean Super Easy, Easy, Medium and Hard. Lives, minutes and Tier 5 are for Competent on Medium. Median lives count a defeat or timeout as zero, with a target of 8 to 16. Median minutes are measured over wins at normal speed, with a target of 9 to 13. Tier 5 is the percentage of wins ending with at least one superpower, with a target of at least 60%. Comparisons use unrounded numbers.

## Seven edited worlds

Arrows run from the release to the edit. Bold applies only to the edited results. The wide tables below include all nine win checks.

| Stage | E N | E C | M N | M C | H N | H C | H C+ | Lives | Minutes | Stops |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Faroe Islands | 45 → 50 | 50 → 50 | 27 → 24 | 49 → 50 | 3 → **7** | 31 → **43** | 44 → 47 | 18 → **20** | 15.66 → **13.66** | 10 → **6** |
| India | 50 → 50 | 48 → **48** | 38 → **32** | 49 → 49 | 8 → **5** | 32 → 31 | 45 → 45 | 16.5 → **16.5** | 15.11 → **14.88** | 1 → **2** |
| Atlantis | 50 → 50 | 50 → 50 | 13 → 18 | 47 → 47 | 0 → 0 | 43 → **43** | 46 → 46 | 20 → **20** | 13.44 → 12.87 | 0 → 0 |
| Copenhagen | 49 → 47 | 50 → 50 | 17 → 14 | 42 → **39** | 2 → 1 | 38 → 29 | 44 → **38** | 18 → 15 | 12.19 → **13.19** | 0 → 0 |
| Paris | 49 → 50 | 48 → **49** | 16 → 17 | 49 → 49 | 0 → 1 | 42 → **43** | 47 → 47 | 18.5 → **18.5** | 14.69 → **14.12** | 1 → **1** |
| Vienna | 50 → 50 | 50 → 50 | 34 → **32** | 46 → **40** | 18 → **14** | 24 → 22 | 45 → **35** | 15.5 → 9 | 15.47 → **16.25** | 1 → 0 |
| Helsingør | 41 → 50 | 50 → 50 | 4 → **6** | 50 → 50 | 1 → 2 | 50 → **40** | 50 → 50 | 11 → 11 | 13.08 → 12.96 | 0 → 0 |

For Super Easy with the Naive bot, Faroe Islands changed from 48 to 50 wins.

For Super Easy with the Competent bot, India changed from 49 to 48 wins.

### Effect of the edit on individual seeds

Each row compares the same stage, difficulty, bot, boosts and seed over the two builds. A gained win was formerly a loss or timeout. A lost win used to finish successfully. A higher win count on Hard can put a stage above its intended range.

| Stage | Wins gained | Wins lost | Stops cleared | New stops | Win targets missed before | Win targets missed after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Faroe Islands | 43 | 19 | 8 | 4 | 3 | 2 |
| India | 3 | 14 | 0 | 1 | 4 | 4 |
| Atlantis | 9 | 4 | 0 | 0 | 1 | 1 |
| Copenhagen | 11 | 35 | 0 | 0 | 2 | 2 |
| Paris | 5 | 0 | 0 | 0 | 2 | 2 |
| Vienna | 16 | 40 | 1 | 0 | 2 | 4 |
| Helsingør | 15 | 13 | 0 | 0 | 2 | 2 |
| Total | 102 | 125 | 9 | 5 | 16 | 17 |

### Which changes are worth trying again?

| Stage | Recommendation |
| --- | --- |
| Faroe Islands | Keep the Easy and Super Easy relief as a separate experiment. It cleared all seven of their timeouts. Medium and Hard still have three each. Hard Competent rose from 31 wins to 43 against an upper target of 35. Check repeated displacement before touching health again. |
| India | Replay Super Easy Competent 21 and 32. Seed 21 stayed on wave 7. Seed 32 used to win in 33.75 minutes and now reaches 40 minutes on wave 10. Separate the early Hard losses from the late Easy losses. |
| Atlantis | Retest the shorter pacing. Medium Competent moved inside the duration band while keeping 47 wins. Its median is still the full 20 lives and Hard Competent still wins 43 times. |
| Copenhagen | Revisit waves 2 to 4. Hard Competent now falls in range, but Medium Competent fell to 39 wins and boosted Hard to 38. Both groups lost every unsuccessful run in those three early waves. |
| Paris | Retest the Easy improvement on its own. The change gained five wins without losing any. Easy Competent still misses once and Hard was already above target. Both versions timed out on Medium Naive 49. |
| Vienna | Hold back the opening difficulty increase. All ten Medium Competent losses and all 15 boosted Hard losses occurred by wave 4. The edit also increased median Medium duration despite clearing a late timeout. |
| Helsingør | Keep the Easy improvement for testing. Inspect wave 9 on Medium. Naive still wins only six times while Hard Competent wins 40, even after dropping ten wins. A global increase in difficulty would work against the Medium goal. |

## Campaign with the working changes

10,800 runs with 32 timeouts. 5 of 24 stages meet all nine win targets. 37 of 216 win rates fall outside the targets. For Competent on Medium, 8 stages miss the lives target, 16 miss the duration target and 0 miss the fifth-tier target.

| Stage | SE N | SE C | E N | E C | M N | M C | H N | H C | H C+ | Lives | Minutes | Tier 5 | Stops |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Greece | 50 | 50 | 50 | 50 | 21 | 50 | 0 | 31 | 49 | 16 | 9.61 | 100% | 0 |
| Egypt | 50 | 50 | 50 | 50 | 16 | 50 | 1 | 29 | 50 | 14 | 9.73 | 100% | 0 |
| Aztec | 50 | 50 | 50 | 50 | 16 | 50 | 0 | 25 | 49 | 16 | 10.89 | 100% | 0 |
| Norse | 50 | 50 | 50 | 50 | 21 | 48 | 0 | **19** | 48 | 16 | 11.30 | 100% | 0 |
| China | 50 | 50 | 50 | 50 | 11 | 50 | 0 | 28 | 47 | 14 | 12.31 | 100% | 0 |
| Japan | 50 | 50 | 50 | 50 | 16 | 50 | 0 | 20 | **40** | 14 | 11.09 | 100% | 0 |
| Kanagawa | 50 | 50 | 50 | 50 | 16 | 50 | 0 | 29 | **41** | 14 | **13.21** | 100% | 0 |
| Mont Saint-Michel | 50 | 50 | 45 | 50 | 14 | 48 | 0 | 30 | 45 | 16 | **13.22** | 100% | 0 |
| Venice | 50 | 50 | 50 | 50 | 10 | 50 | 2 | **40** | 49 | **20** | **16.10** | 100% | 0 |
| Faroe Islands | 50 | 50 | 50 | 50 | 24 | 50 | **7** | **43** | 47 | **20** | **13.66** | 100% | **6** |
| India | 50 | **48** | 50 | **48** | **32** | 49 | **5** | 31 | 45 | **16.5** | **14.88** | 100% | **2** |
| Atlantis | 50 | 50 | 50 | 50 | 18 | 47 | 0 | **43** | 46 | **20** | 12.87 | 100% | 0 |
| Copenhagen | 50 | 50 | 47 | 50 | 14 | **39** | 1 | 29 | **38** | 15 | **13.19** | 100% | 0 |
| Barcelona | 50 | 50 | 50 | **40** | 16 | **41** | 1 | 31 | **37** | **17** | **16.82** | 100% | 0 |
| Paris | 50 | 50 | 50 | **49** | 17 | 49 | 1 | **43** | 47 | **18.5** | **14.12** | 100% | **1** |
| Vienna | 50 | 50 | 50 | 50 | **32** | **40** | **14** | 22 | **35** | 9 | **16.25** | 100% | 0 |
| Budapest | 50 | 50 | 47 | 50 | **8** | 46 | 1 | 34 | 47 | **18** | **17.21** | 100% | 0 |
| Milan | 50 | 50 | 49 | 50 | **7** | 49 | **3** | **36** | 50 | **18** | **15.67** | 100% | 0 |
| Oslo | 50 | 50 | 40 | 50 | **6** | 50 | 0 | 27 | 47 | 11 | **14.79** | 100% | 0 |
| Hamburg | 50 | 50 | 36 | 50 | **0** | 47 | 2 | 27 | **40** | 16 | **16.65** | 100% | **1** |
| Strasbourg | 50 | 50 | 36 | 50 | **7** | 49 | 0 | **41** | 47 | 13 | **13.42** | 100% | 0 |
| Helsingør | 50 | 50 | 50 | 50 | **6** | 50 | 2 | **40** | 50 | 11 | 12.96 | 100% | 0 |
| Tromsø | 50 | 50 | 38 | 50 | 14 | **43** | 0 | 34 | 43 | 11.5 | **13.41** | 100% | **2** |
| Cape Town | 50 | 50 | **34** | 50 | **5** | 46 | 0 | 33 | **41** | 16 | **20.44** | 100% | **20** |

## Bonus stages

The bonus scores are diagnostic. They use the campaign targets as a reference, without assuming the bonus stages must have the same curve.

3,600 runs with 0 timeouts. 3 of 8 stages meet all nine win targets. 8 of 72 win rates fall outside the targets. For Competent on Medium, 2 stages miss the lives target, 3 miss the duration target and 0 miss the fifth-tier target.

| Stage | SE N | SE C | E N | E C | M N | M C | H N | H C | H C+ | Lives | Minutes | Tier 5 | Stops |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Impossible Stair | 50 | 50 | 50 | 50 | 18 | 50 | 0 | **19** | 47 | 14 | 10.18 | 100% | 0 |
| Ink Mountains | 50 | 50 | 50 | 50 | 13 | 46 | 0 | **11** | **36** | 10 | **8.69** | 100% | 0 |
| Rhodes | 50 | 50 | 48 | 50 | 21 | 47 | 0 | **17** | 46 | 10 | 10.02 | 100% | 0 |
| Ephesus | 50 | 50 | 50 | 50 | 13 | 50 | 0 | 33 | 50 | 15 | 12.48 | 100% | 0 |
| Olympia | 50 | 50 | 50 | 50 | 16 | 50 | 1 | **42** | 48 | **20** | **13.34** | 100% | 0 |
| Babylon | 50 | 50 | 50 | 50 | **36** | 49 | **7** | **39** | 44 | **20** | **13.70** | 100% | 0 |
| Alexandria | 50 | 50 | 50 | 50 | 18 | 50 | 0 | 24 | 44 | 15 | 12.94 | 100% | 0 |
| Halicarnassus | 50 | 50 | 50 | 50 | 13 | 50 | 0 | 34 | 47 | 15 | 12.98 | 100% | 0 |

## Runs still active after 40 simulated minutes

The number in parentheses is the wave at the cutoff. The Release rows cover just the seven edited stages. The Working rows include unchanged stages. A plus sign marks the boost loadout.

| Build | Stage | Difficulty | Bot | Seed (wave) |
| --- | --- | --- | --- | --- |
| Release | Faroe Islands | Easy | Naive | 8 (7), 12 (9), 28 (7), 43 (9), 45 (7) |
| Release | Faroe Islands | Hard | Naive | 14 (7), 49 (9) |
| Release | Faroe Islands | Medium | Naive | 19 (9) |
| Release | Faroe Islands | Super Easy | Naive | 31 (9), 47 (9) |
| Release | India | Super Easy | Competent | 21 (7) |
| Release | Paris | Medium | Naive | 49 (9) |
| Release | Vienna | Hard | Naive | 31 (10) |
| Working | Cape Town | Easy | Naive | 23 (10) |
| Working | Cape Town | Hard | Competent | 2 (10), 25 (7), 39 (10) |
| Working | Cape Town | Hard | Competent + | 17 (9), 25 (9), 29 (5), 38 (5), 39 (9), 48 (9) |
| Working | Cape Town | Hard | Naive | 21 (9), 44 (7), 46 (10) |
| Working | Cape Town | Medium | Competent | 17 (5), 25 (9) |
| Working | Cape Town | Medium | Naive | 8 (5), 9 (10), 21 (10), 23 (10), 49 (10) |
| Working | Faroe Islands | Hard | Naive | 14 (7), 46 (9), 49 (9) |
| Working | Faroe Islands | Medium | Naive | 2 (9), 14 (7), 28 (9) |
| Working | Hamburg | Hard | Naive | 21 (5) |
| Working | India | Super Easy | Competent | 21 (7), 32 (10) |
| Working | Paris | Medium | Naive | 49 (9) |
| Working | Tromsø | Hard | Naive | 44 (9), 49 (5) |

## What to check in playtests

1. **Start with Cape Town.** Twenty of its 450 games reached the time limit. Six were boosted Hard and two were Medium Competent. Its median Medium Competent win lasted 20.44 minutes at normal speed. Instrument individual units through the wave 5 mini-boss and waves 9 and 10. Distinguish repeated control, slow damage and long boss phases.
2. **Watch the end of Barcelona on Easy.** Nine of the ten Competent defeats came on wave 10. Seven of the nine Medium Competent defeats also occurred there. For Naive on Medium all 34 defeats came on wave 9. On Hamburg that bot lost all 50 attempts, 44 on wave 9. Check incoming groups, targeting, anti-air and the gap between buying and actually using a superpower.
3. **Check early difficulty spikes separately.** With the edited values, 18 of 19 Hard Competent defeats in India came on wave 3. In Oslo, 21 of 23 Hard Competent defeats came on wave 7. Compare a first visit with a return visit. Give testers the actual spells, Champion, towers and boost budget their profiles have earned by then.
4. **Check length beyond the timeouts.** Of the 24 campaign stages, 17 missed the duration band with the released balance and 16 with the edits. The median exceeded 16 minutes on Venice, Barcelona, Budapest, Hamburg and Cape Town in both. Record the longest wave and time spent waiting with no useful action. Test pause and the speed controls on a phone.
5. **Compare the bonus extremes.** Ink Mountains had 11 Hard Competent wins, or 36 with boosts. At Babylon the same bot won 39 without boosts, and Naive won 36 times on Medium. Ask whether that spread suits optional challenges before applying campaign targets to them.

## Reproducing the comparison

The review used Bun on a disposable snapshot of `d1b2b10`, changing only the [seven balance rows](../../src/data/balance.ts#L52) between the index and working blob `bb50523`. Each run constructed a fresh [stage](../../tools/sim/runner.ts#L41) and [bot](../../tools/sim/bots.ts) with the same seed. Seeds 1 to 16 and 17 to 50 were run separately, then combined by seed. The rows use campaign tower unlocks and the standard simulator spell and Champion assumptions. Each expected combination was checked for exactly one result per seed. The 1.26.0 gameplay fixes were excluded from this comparison. The working values are local to the review, so a checkout of the tag alone can only reproduce the original results.

To repeat with the project CLI, use a separate checkout per balance version. On v1.25.0 the first two commands run the campaign and bonuses. Use the third to compare the seven stages on a copy with the proposed settings. A timeout may give the command a non-zero exit. Keep the affected seed for replay.

```sh
bun run balance --bot naive,competent --seed-start 1 --seeds 50 --jobs 1 --no-write
bun run balance --world paradox,ink,rhodes,ephesus,olympia,babylon,alexandria,halicarnassus --bot naive,competent --seed-start 1 --seeds 50 --jobs 1 --no-write
bun run balance --world faroe,india,atlantis,copenhagen,paris,vienna,helsingor --bot naive,competent --seed-start 1 --seeds 50 --jobs 1 --no-write
```

The bot sample describes these builds and strategies. It does not estimate player win rates. One seed changes a 50-run rate by two percentage points. Treat a near miss as a reason to run more seeds or watch players. Keep the paired superpower and all-towers usage audits separate from these nine checks. The [tower audit](README.md) tests mechanics in isolation.

## Version 1.26.0 with original balance values

The following replay holds balance values and seeds fixed while including the combat and accounting fixes.
Each win column counts wins in 50 attempts. N is Naive, C is Competent and C+ includes the mid-campaign boosts.
Lives and minutes use the same medians as above. Stops count runs that reached the 40-minute simulation limit
across all nine configurations. Bold values miss the stated targets.

### Campaign replay

There were 36 misses across 216 win targets. Nine stages missed the lives target and seventeen missed the
duration target. Seven stages accounted for 35 timeouts, including 20 in Cape Town.

| Stage | SE N | SE C | E N | E C | M N | M C | H N | H C | H C+ | Lives | Minutes | Stops |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Greece | 50 | 50 | 50 | 50 | 21 | 50 | 0 | 31 | 49 | 16 | 9.61 | 0 |
| Egypt | 50 | 50 | 50 | 50 | 16 | 50 | 1 | 29 | 50 | 14 | 9.73 | 0 |
| Aztec | 50 | 50 | 50 | 50 | 16 | 50 | 0 | 25 | 49 | 16 | 10.89 | 0 |
| Norse | 50 | 50 | 50 | 50 | 21 | 48 | 0 | **19** | 48 | 16 | 11.30 | 0 |
| China | 50 | 50 | 50 | 50 | 11 | 50 | 0 | 28 | 47 | 14 | 12.31 | 0 |
| Japan | 50 | 50 | 50 | 50 | 16 | 50 | 0 | 20 | **40** | 14 | 11.09 | 0 |
| Kanagawa | 50 | 50 | 50 | 50 | 16 | 50 | 0 | 29 | **41** | 14 | **13.21** | 0 |
| Mont Saint-Michel | 50 | 50 | 45 | 50 | 14 | 48 | 0 | 30 | 45 | 16 | **13.22** | 0 |
| Venice | 50 | 50 | 50 | 50 | 10 | 50 | 2 | **40** | 49 | **20** | **16.10** | 0 |
| Faroe Islands | **48** | 50 | 45 | 50 | **26** | 49 | **4** | 31 | 44 | **18** | **15.66** | **9** |
| India | 50 | **49** | 50 | **48** | **38** | 49 | **7** | 32 | 45 | **16.5** | **15.11** | **1** |
| Atlantis | 50 | 50 | 50 | 50 | 13 | 47 | 0 | **43** | 46 | **20** | **13.44** | 0 |
| Copenhagen | 50 | 50 | 49 | 50 | 15 | **42** | 2 | **38** | 44 | **18** | 12.19 | 0 |
| Barcelona | 50 | 50 | 50 | **40** | 15 | **41** | 1 | 31 | **37** | **17** | **16.82** | 0 |
| Paris | 50 | 50 | 49 | **48** | 19 | 49 | 0 | **42** | 47 | **18.5** | **14.69** | **1** |
| Vienna | 50 | 50 | 50 | 50 | **34** | 46 | **18** | 24 | 45 | 15.5 | **15.47** | **1** |
| Budapest | 50 | 50 | 47 | 50 | **7** | 46 | 1 | 34 | 47 | **18** | **17.21** | 0 |
| Milan | 50 | 50 | 49 | 50 | **6** | 49 | **3** | **36** | 50 | **18** | **15.67** | 0 |
| Oslo | 50 | 50 | 40 | 50 | **5** | 50 | 0 | 27 | 47 | 11 | **14.79** | 0 |
| Hamburg | 50 | 50 | 37 | 50 | **0** | 47 | 2 | 27 | **40** | 16 | **16.65** | **1** |
| Strasbourg | 50 | 50 | 37 | 50 | **7** | 49 | 0 | **41** | 47 | 13 | **13.42** | 0 |
| Helsingør | 50 | 50 | 42 | 50 | **4** | 50 | 1 | **50** | 50 | 11 | **13.08** | 0 |
| Tromsø | 50 | 50 | 38 | 50 | 13 | **43** | 0 | 34 | 43 | 11.5 | **13.41** | **2** |
| Cape Town | 50 | 50 | **34** | 50 | **5** | 46 | 0 | 33 | **41** | 16 | **20.44** | **20** |

### Bonus replay

The eight bonus stages missed eight win targets. Two missed the lives target and three missed the duration
target. All 3,600 runs finished before the cutoff.

| Stage | SE N | SE C | E N | E C | M N | M C | H N | H C | H C+ | Lives | Minutes | Stops |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Paradox | 50 | 50 | 50 | 50 | 18 | 50 | 0 | **19** | 47 | 14 | 10.18 | 0 |
| Ink | 50 | 50 | 50 | 50 | 13 | 46 | 0 | **11** | **36** | 10 | **8.69** | 0 |
| Rhodes | 50 | 50 | 49 | 50 | 21 | 47 | 0 | **17** | 46 | 10 | 10.02 | 0 |
| Ephesus | 50 | 50 | 50 | 50 | 16 | 50 | 0 | 33 | 50 | 15 | 12.48 | 0 |
| Olympia | 50 | 50 | 50 | 50 | 15 | 50 | 1 | **42** | 48 | **20** | **13.34** | 0 |
| Babylon | 50 | 50 | 50 | 50 | **36** | 49 | **7** | **39** | 44 | **20** | **13.70** | 0 |
| Alexandria | 50 | 50 | 50 | 50 | 18 | 50 | 0 | 24 | 44 | 15 | 12.94 | 0 |
| Halicarnassus | 50 | 50 | 50 | 50 | 15 | 50 | 0 | 34 | 47 | 15 | 12.98 | 0 |
