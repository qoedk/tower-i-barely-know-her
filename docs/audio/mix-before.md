# Effects mix: before

Measured 2026-11-29 by `npm run audio:mix` (tools/audio/mix.ts): rendered offline in headless Chromium through the game's own
effects bus, master chain, event mapping and beat. Nobody listened; these are numbers.

Battle: japan, wave 8, medium, the busiest 20 s. Defence: 2 archer, 2 frost, 1 catapult, 2 arcane, 1 storm, 1 bell, 1 hourglass, 1 crane, 1 tide. Settings at their defaults (master 80%, music 60%, effects 80%).

## Busy battle

| | 1x | 3x |
|---|---|---|
| Effects stem, integrated loudness | -15.1 LUFS | -12.4 LUFS |
| Music stem, integrated loudness | -20.9 LUFS | -20.9 LUFS |
| Both together, integrated loudness | -14.7 LUFS | -12.2 LUFS |
| **Effects minus music** | **+5.8 dB** | **+8.5 dB** |
| Combat sounds only (no superpowers or other single cues), integrated loudness | -15.8 LUFS | -14.2 LUFS |
| **Combat sounds only, minus music** | **+5.2 dB** | **+6.8 dB** |
| **On a phone speaker: effects minus music** | **+4.7 dB** | **+7.4 dB** |
| On a phone speaker: effects centroid | 1082 Hz | 1181 Hz |
| On a phone speaker: effects energy above 2 kHz | 6.3% | 8.1% |
| On a phone speaker: effects energy above 4 kHz | 2.7% | 2.9% |
| On a phone speaker: music centroid | 463 Hz | 463 Hz |
| Effects stem, spectral centroid | 573 Hz | 533 Hz |
| Effects stem, energy above 2 kHz | 2.7% | 3.0% |
| Effects stem, energy above 4 kHz | 1.2% | 1.1% |
| Music stem, spectral centroid | 425 Hz | 426 Hz |
| Effects stem, sample peak | -2.4 dBFS | -0.3 dBFS |
| Both together, sample peak | -2.4 dBFS | -0.4 dBFS |
| Both together, true peak | -2.4 dBTP | -0.3 dBTP |
| Effects asked for per second | 89.8 | 176.6 |
| Effects played per second | 31.8 | 55.0 |
| Voices at once, most | 16 | 16 |
| Voices at once, average | 5.4 | 10.6 |

Loudness is ITU-R BS.1770 integrated (gated), measured on each stem after the whole master chain; ffmpeg's own meter read -14.7 LUFS for the 1x mix
and -12.2 for 3x. A voice is one playing effect; the engine never allows more than 16. "On a phone speaker" is the same stem after a
12 dB per octave high-pass at 400 Hz, which is roughly all a phone lets through: the low thuds that dominate the full-range figures vanish and what is left is what the owner heard.

Played most at 1x: `tower.storm.impact` 211, `tower.archer.impact` 83, `tower.archer.fire` 64, `tower.crane.impact` 62, `tower.crane.fire` 40, `tower.arcane.impact` 33, `tower.arcane.fire` 23, `ui.fx` 20, `tower.catapult.impact` 19, `tower.storm.fire` 17, `ui.coin` 14, `tower.catapult.fire` 10, `enemy.runner.death` 9, `enemy.soldier.death` 8.

Played most at 3x: `tower.storm.impact` 219, `tower.archer.impact` 124, `tower.archer.fire` 119, `tower.crane.impact` 117, `tower.crane.fire` 80, `tower.arcane.impact` 52, `ui.coin` 45, `tower.frost.impact` 41, `ui.fx` 40, `tower.arcane.fire` 39, `enemy.runner.death` 37, `tower.catapult.impact` 34, `tower.storm.fire` 32, `tower.catapult.fire` 24.

## By family

Averages over the sounds of each family, each heard alone at full effects volume through the effects bus (before the master chain).

| Family | Sounds | Centroid | On a phone | Above 2 kHz | Above 4 kHz | Peak dBFS | Level LUFS | Attack ms | Sharpness |
|---|---|---|---|---|---|---|---|---|---|
| fire | 10 | 1892 Hz | 2021 Hz | 27.2% | 13.8% | -13.6 | -27.7 | 85.6 | 0.47 |
| impact | 10 | 1856 Hz | 2099 Hz | 28.7% | 15.4% | -17.8 | -32.6 | 16.2 | 0.65 |
| death | 5 | 2919 Hz | 2957 Hz | 37.5% | 22.7% | -16.3 | -31.7 | 40.7 | 0.62 |
| other combat | 4 | 1102 Hz | 1129 Hz | 14.4% | 2.5% | -20.8 | -33.8 | 15.0 | 0.62 |

Attack is the time from the first audible sample to 90% of the peak. Sharpness is the largest jump in level within any 2 ms as a share
of the peak: 1.00 is a click, 0.20 a 10 ms fade-in.

## Combat sounds, one at a time

| Sound | Peak dBFS | RMS dBFS | Level LUFS | Seconds | Centroid Hz | On a phone Hz | Above 2 kHz | Above 4 kHz | Attack ms | Sharpness |
|---|---|---|---|---|---|---|---|---|---|---|
| `tower.archer.fire` | -19.6 | -38.2 | -32.4 | 0.11 | 2583 | 2608 | 61.8% | 14.6% | 0.5 | 1.00 |
| `tower.archer.impact` | -17.9 | -31.0 | -28.7 | 0.05 | 394 | 398 | 0.0% | 0.0% | 1.7 | 0.96 |
| `tower.catapult.fire` | -18.4 | -31.4 | -31.1 | 0.40 | 92 | 548 | 0.0% | 0.0% | 13.5 | 0.54 |
| `tower.catapult.impact` | -11.5 | -27.7 | -26.4 | 0.40 | 104 | 247 | 0.0% | 0.0% | 4.5 | 0.77 |
| `tower.frost.fire` | -13.2 | -31.4 | -26.8 | 1.27 | 1709 | 1715 | 15.9% | 1.2% | 49.6 | 0.31 |
| `tower.frost.impact` | -24.7 | -46.7 | -41.1 | 1.13 | 2463 | 2465 | 90.9% | 13.2% | 2.7 | 0.80 |
| `tower.storm.fire` | -11.7 | -33.2 | -29.8 | 1.28 | 1749 | 1947 | 19.1% | 12.3% | 116.2 | 0.26 |
| `tower.storm.impact` | -17.4 | -38.5 | -35.7 | 1.16 | 874 | 882 | 2.2% | 1.0% | 2.2 | 0.90 |
| `tower.sun.fire` | -6.3 | -18.8 | -17.0 | 1.60 | 149 | 231 | 0.0% | 0.0% | 134.2 | 0.03 |
| `tower.sun.impact` | -23.8 | -46.1 | -39.9 | 0.13 | 5400 | 5403 | 94.9% | 71.0% | 39.2 | 0.92 |
| `tower.arcane.fire` | -6.3 | -24.0 | -21.6 | 1.25 | 474 | 483 | 0.2% | 0.0% | 45.9 | 0.12 |
| `tower.arcane.impact` | -5.2 | -23.1 | -21.3 | 1.33 | 154 | 578 | 0.1% | 0.0% | 14.2 | 0.38 |
| `tower.bell.fire` | -6.7 | -24.5 | -22.3 | 1.46 | 327 | 426 | 0.0% | 0.0% | 149.7 | 0.20 |
| `tower.bell.impact` | -18.2 | -37.1 | -34.1 | 1.25 | 921 | 934 | 0.5% | 0.0% | 30.9 | 0.32 |
| `tower.tide.fire` | -7.6 | -22.8 | -22.5 | 1.60 | 86 | 386 | 0.0% | 0.0% | 344.7 | 0.23 |
| `tower.tide.impact` | -21.5 | -42.2 | -41.0 | 0.69 | 1190 | 2902 | 10.3% | 9.4% | 44.6 | 0.30 |
| `tower.hourglass.fire` | -20.3 | -40.4 | -34.5 | 0.14 | 8491 | 8583 | 96.5% | 88.4% | 0.7 | 1.00 |
| `tower.hourglass.impact` | -22.0 | -32.2 | -29.4 | 0.19 | 644 | 776 | 1.4% | 0.1% | 20.2 | 0.23 |
| `tower.crane.fire` | -26.3 | -44.5 | -39.3 | 0.14 | 3257 | 3285 | 78.7% | 21.4% | 1.0 | 1.00 |
| `tower.crane.impact` | -16.0 | -35.0 | -28.9 | 0.03 | 6411 | 6409 | 86.4% | 58.9% | 2.0 | 0.95 |
| `enemy.runner.death` | -22.4 | -40.1 | -34.0 | 0.09 | 8547 | 8549 | 97.2% | 78.2% | 8.0 | 0.53 |
| `enemy.soldier.death` | -19.4 | -35.6 | -33.2 | 0.17 | 586 | 601 | 0.0% | 0.0% | 140.4 | 0.91 |
| `enemy.shieldbearer.death` | -16.9 | -43.8 | -37.8 | 1.08 | 4188 | 4192 | 80.1% | 31.6% | 1.7 | 1.00 |
| `enemy.flyer.death` | -19.6 | -36.6 | -33.5 | 0.41 | 1188 | 1205 | 10.1% | 3.9% | 18.0 | 0.40 |
| `enemy.brute.death` | -3.0 | -20.8 | -20.2 | 1.26 | 85 | 237 | 0.0% | 0.0% | 35.2 | 0.24 |
| `enemy.brute.step` | -20.1 | -32.2 | -32.5 | 0.09 | 62 | 133 | 0.0% | 0.0% | 8.2 | 0.61 |
| `enemy.parry` | -22.0 | -42.3 | -37.5 | 1.21 | 2132 | 2139 | 21.4% | 7.9% | 19.0 | 0.64 |
| `champion.hit` | -14.8 | -27.6 | -25.9 | 0.09 | 128 | 154 | 0.0% | 0.0% | 3.5 | 0.77 |
| `ui.coin` | -26.2 | -44.2 | -39.1 | 1.22 | 2085 | 2091 | 36.2% | 2.1% | 29.4 | 0.48 |

## Everything else, one at a time

| Sound | Peak dBFS | RMS dBFS | Level LUFS | Seconds | Centroid Hz | On a phone Hz | Above 2 kHz | Above 4 kHz | Attack ms | Sharpness |
|---|---|---|---|---|---|---|---|---|---|---|
| `tower.archer.upgrade` | -4.1 | -22.7 | -18.0 | 1.51 | 2616 | 2781 | 54.0% | 19.5% | 172.1 | 0.34 |
| `tower.archer.power` | -18.8 | -36.5 | -32.7 | 6.51 | 1927 | 2405 | 26.9% | 14.5% | 282.1 | 0.60 |
| `tower.catapult.upgrade` | -2.6 | -17.2 | -15.2 | 1.65 | 202 | 335 | 0.0% | 0.0% | 198.3 | 0.27 |
| `tower.catapult.power` | -1.2 | -13.5 | -13.4 | 5.25 | 74 | 105 | 0.0% | 0.0% | 730.1 | 0.32 |
| `tower.frost.upgrade` | -2.4 | -20.4 | -17.1 | 1.53 | 1020 | 1060 | 4.5% | 0.0% | 372.7 | 0.23 |
| `tower.frost.power` | -14.3 | -28.1 | -25.2 | 2.24 | 1032 | 1086 | 3.3% | 3.0% | 1739.3 | 0.26 |
| `tower.storm.upgrade` | -5.6 | -22.0 | -19.2 | 1.47 | 888 | 905 | 1.3% | 0.4% | 205.8 | 0.26 |
| `tower.storm.power` | -2.1 | -20.7 | -20.1 | 3.82 | 478 | 2469 | 8.4% | 2.3% | 88.5 | 0.31 |
| `tower.sun.upgrade` | 1.5 | -16.3 | -14.0 | 1.54 | 427 | 483 | 0.0% | 0.0% | 166.1 | 0.38 |
| `tower.sun.power` | -0.0 | -11.2 | -9.4 | 6.71 | 168 | 359 | 0.0% | 0.0% | 1717.3 | 0.09 |
| `tower.arcane.upgrade` | 5.3 | -12.6 | -10.3 | 1.56 | 417 | 467 | 0.0% | 0.0% | 163.4 | 0.35 |
| `tower.arcane.power` | -2.0 | -18.3 | -16.0 | 2.31 | 420 | 448 | 0.2% | 0.0% | 694.7 | 0.23 |
| `tower.bell.upgrade` | -2.5 | -18.3 | -15.9 | 1.83 | 496 | 605 | 0.0% | 0.0% | 197.1 | 0.31 |
| `tower.bell.toll` | 5.9 | -11.0 | -9.6 | 3.16 | 118 | 191 | 0.0% | 0.0% | 97.3 | 0.24 |
| `tower.bell.power` | 3.3 | -14.0 | -12.2 | 4.79 | 220 | 535 | 0.0% | 0.0% | 162.6 | 0.27 |
| `tower.tide.upgrade` | -0.3 | -14.1 | -12.1 | 1.69 | 192 | 255 | 0.0% | 0.0% | 335.0 | 0.21 |
| `tower.tide.power` | 7.7 | -5.2 | -4.8 | 5.57 | 81 | 941 | 0.0% | 0.0% | 1265.1 | 0.27 |
| `tower.hourglass.upgrade` | -5.0 | -24.3 | -19.3 | 1.48 | 3121 | 3297 | 61.5% | 26.8% | 266.1 | 0.39 |
| `tower.hourglass.power` | -3.3 | -19.8 | -17.0 | 2.24 | 790 | 1224 | 5.9% | 2.8% | 570.7 | 0.27 |
| `tower.crane.upgrade` | -2.9 | -22.1 | -18.0 | 1.48 | 1751 | 1816 | 25.3% | 7.8% | 328.8 | 0.26 |
| `tower.crane.power` | -18.2 | -37.7 | -32.1 | 7.24 | 3287 | 3322 | 77.0% | 26.5% | 3077.3 | 0.45 |
| `boss.entrance.mini` | 3.2 | -11.0 | -10.0 | 2.60 | 118 | 447 | 0.0% | 0.0% | 714.6 | 0.41 |
| `boss.entrance.big` | 4.0 | -9.5 | -8.2 | 3.88 | 132 | 419 | 0.0% | 0.0% | 25.4 | 0.47 |
| `boss.telegraph` | -1.4 | -15.7 | -14.5 | 2.20 | 128 | 455 | 0.0% | 0.0% | 690.7 | 0.18 |
| `boss.ability` | 1.9 | -15.0 | -13.9 | 1.31 | 116 | 424 | 0.0% | 0.0% | 29.9 | 0.25 |
| `boss.cancel` | -11.1 | -28.2 | -26.3 | 1.24 | 177 | 512 | 0.3% | 0.0% | 62.1 | 0.17 |
| `boss.death.mini` | 5.0 | -9.7 | -9.0 | 2.38 | 115 | 435 | 0.0% | 0.0% | 693.7 | 0.28 |
| `boss.death.big` | 5.9 | -10.7 | -10.2 | 5.46 | 118 | 423 | 0.0% | 0.0% | 360.4 | 0.33 |
| `world.leak` | 8.4 | -8.4 | -8.0 | 2.05 | 78 | 175 | 0.0% | 0.0% | 111.0 | 0.40 |
| `world.eventWarn` | 0.6 | -9.7 | -7.9 | 3.17 | 157 | 230 | 0.0% | 0.0% | 393.1 | 0.14 |
| `world.event` | 2.1 | -13.6 | -12.7 | 2.73 | 128 | 541 | 0.1% | 0.0% | 272.1 | 0.25 |
| `world.door` | -11.9 | -29.6 | -27.8 | 1.33 | 164 | 296 | 0.0% | 0.0% | 14.0 | 0.39 |
| `world.pocketDoor` | -3.7 | -19.5 | -17.9 | 1.73 | 211 | 536 | 0.0% | 0.0% | 119.2 | 0.32 |
| `spell.gust` | -10.3 | -29.3 | -25.5 | 1.57 | 1351 | 1553 | 21.7% | 4.4% | 228.2 | 0.18 |
| `spell.fallingStar` | 6.6 | -11.6 | -9.6 | 1.78 | 513 | 1388 | 4.3% | 0.0% | 558.7 | 0.25 |
| `spell.stillness` | 3.0 | -8.8 | -6.5 | 4.27 | 397 | 434 | 0.0% | 0.0% | 518.8 | 0.11 |
| `champion.arrive` | 1.5 | -10.2 | -8.1 | 2.63 | 300 | 647 | 0.1% | 0.0% | 455.7 | 0.07 |
| `champion.leave` | 0.3 | -13.9 | -12.0 | 2.20 | 219 | 544 | 0.0% | 0.0% | 489.6 | 0.13 |
| `ui.hover` | -31.0 | -44.3 | -40.8 | 0.03 | 1175 | 1175 | 0.0% | 0.0% | 1.7 | 0.96 |
| `ui.click` | -21.7 | -34.6 | -32.1 | 0.03 | 591 | 591 | 0.1% | 0.0% | 2.0 | 0.92 |
| `ui.place` | -11.2 | -30.4 | -28.5 | 1.23 | 172 | 263 | 0.0% | 0.0% | 2.7 | 0.57 |
| `ui.sell` | -17.1 | -35.2 | -32.4 | 1.31 | 770 | 811 | 0.3% | 0.0% | 22.4 | 0.33 |
| `ui.invalid` | -18.9 | -33.8 | -32.0 | 0.19 | 155 | 267 | 0.0% | 0.0% | 3.2 | 0.64 |
| `ui.tick` | -16.8 | -30.3 | -27.6 | 0.04 | 853 | 854 | 0.0% | 0.0% | 2.0 | 0.91 |
| `ui.waveStart` | -0.2 | -18.7 | -16.5 | 1.80 | 348 | 458 | 0.0% | 0.0% | 169.9 | 0.18 |
| `ui.waveCleared` | -1.0 | -21.0 | -16.4 | 1.44 | 2327 | 2521 | 52.4% | 13.0% | 266.1 | 0.43 |
| `ui.star` | -6.9 | -26.8 | -24.1 | 1.32 | 754 | 788 | 0.5% | 0.0% | 31.9 | 0.36 |
| `ui.rankUp` | -0.1 | -19.2 | -14.9 | 1.87 | 2059 | 2197 | 36.8% | 12.4% | 172.1 | 0.21 |
| `ui.unlock` | -5.6 | -22.6 | -19.8 | 1.64 | 764 | 890 | 1.1% | 0.0% | 151.9 | 0.44 |
| `ui.egg` | -8.2 | -24.6 | -19.7 | 1.86 | 1906 | 1921 | 37.9% | 2.8% | 638.8 | 0.24 |
| `ui.victory` | 1.6 | -11.9 | -9.9 | 4.56 | 338 | 1188 | 3.0% | 0.9% | 963.3 | 0.34 |
| `ui.defeat` | 5.5 | -10.1 | -8.7 | 3.75 | 330 | 2158 | 6.2% | 1.0% | 1558.2 | 0.15 |
| `ui.secondWind` | -0.0 | -18.9 | -16.6 | 2.24 | 442 | 597 | 0.5% | 0.1% | 563.7 | 0.28 |
| `ui.powerReady` | -11.3 | -30.8 | -27.2 | 1.32 | 1176 | 1192 | 6.3% | 0.0% | 163.9 | 0.18 |
| `ui.power.gold` | 5.1 | -12.8 | -10.8 | 2.09 | 228 | 595 | 0.4% | 0.2% | 489.6 | 0.19 |
| `ui.power.starlight` | -1.6 | -16.1 | -13.6 | 2.48 | 621 | 644 | 0.1% | 0.1% | 413.3 | 0.08 |
| `ui.disabled` | -8.1 | -26.5 | -24.3 | 1.22 | 286 | 335 | 0.0% | 0.0% | 40.9 | 0.22 |
| `ui.freed` | -12.2 | -30.3 | -25.4 | 1.25 | 2921 | 3000 | 56.5% | 26.0% | 95.5 | 0.31 |
| `ui.fx` | -15.9 | -33.4 | -30.9 | 1.22 | 702 | 703 | 0.0% | 0.0% | 24.7 | 0.19 |

