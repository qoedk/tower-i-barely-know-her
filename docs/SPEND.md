# Spend log

Caps (BRIEF §15.5, §16): at most 24 music generations and 45 minutes of generated audio across all providers, never more than 60% of the remaining monthly allowance; at most 30 images.

| Date | Provider | Model | What | Seconds / images | Outcome |
|---|---|---|---|---|---|
| 2026-11-28 | elevenlabs | music_v2_5 | music: menu-theme take 1 | 90 s | kept; 2700 credits (from the usage statistics; the subscription counter lags); 89.4 s, -23.3 LUFS, -6.5 dBTP, longest silence 0.0 s, scale fit 0.81 in D (best 0.81 in G), tempo estimate 60 |
| 2026-11-28 | elevenlabs | music_v2_5 | music: greece-calm take 1 | 120 s | kept; 3600 credits; 120.0 s, -23.7 LUFS, -2.8 dBTP, longest silence 0.0 s, scale fit 0.79 in D (best 0.79 in D), tempo estimate 64.5 |
| 2026-11-28 | elevenlabs | music_v2_5 | music: egypt-calm take 1 | 120 s | kept; 3600 credits; 120.0 s, -23.3 LUFS, -9.7 dBTP, longest silence 0.0 s, scale fit 0.69 in E (best 0.86 in G#, key moved), tempo estimate 45.5 |
| 2026-11-28 | elevenlabs | music_v2_5 | music: aztec-calm take 1 | 120 s | kept; 3600 credits; 119.2 s, -23.3 LUFS, -13.9 dBTP, longest silence 0.0 s, scale fit 0.88 in A (best 0.88 in E), tempo estimate 99.5 |
| 2026-11-28 | elevenlabs | music_v2_5 | music: norse-calm take 1 | 120 s | kept; 3600 credits; 119.8 s, -23.3 LUFS, -4.0 dBTP, longest silence 0.0 s, scale fit 0.83 in D (best 0.83 in G), tempo estimate 80.5 |
| 2026-11-28 | elevenlabs | music_v2_5 | music: china-calm take 1 | 120 s | kept; 3600 credits; 120.0 s, -23.3 LUFS, -8.6 dBTP, longest silence 0.0 s, scale fit 0.51 in F (best 0.69 in C, key moved), tempo estimate 74 |
| 2026-11-28 | elevenlabs | music_v2_5 | music: japan-calm take 1 | 120 s | kept; 3600 credits; 120.0 s, -23.3 LUFS, -6.5 dBTP, longest silence 0.0 s, scale fit 0.92 in D (best 0.92 in A), tempo estimate 129.5 |
| 2026-11-28 | elevenlabs | music_v2_5 | music: kanagawa-calm take 1 | 120 s | kept; 3600 credits; 120.0 s, -24.7 LUFS, -2.8 dBTP, longest silence 0.0 s, scale fit 0.79 in A (best 0.86 in G), tempo estimate 40 |

**Totals:** music 25 of 25 generations, 2970 of 2970 s. Images 0.

**Music credit budget:** baseline 119561 ElevenLabs credits remaining on 2026-12-13; cap 90008 credits (the owner's cap of 13 Dec: 68,408 spent before it plus six tracks of 3,600; see the end of this log).

**Music spend so far:** 27,900 ElevenLabs credits (1,800 a minute, measured from the usage statistics) for 8 generations and 930 s. That is 34% of the 82,288 credits that were left, against a 60% cap. No retakes, no failed calls. Suno was not used. The optional tension beds were not generated: seven more at 90 s would cost about 18,900 credits and take the total to 46,800, inside the cap by only 2,600 credits and with no room for a single retake, which is not "comfortably".

## Teaser (DECISIONS 20)

| Date | Provider | Model | What | Seconds / images | Outcome |
|---|---|---|---|---|---|
| 2026-11-29 | elevenlabs | eleven_v4 | speech: teaser narration, 445 characters, voice "Cherine Hani – Warm Storyteller" (`eiNgkRczHJmif3gxSoyz`), one call, two takes (the tool's default) | 36.9 s + 38.7 s | take 2 kept as `tools/promo/assets/narration.mp3`; 908 credits (454 a take, from the call's own cost report). The account usage endpoint refused the connector ("requires additional permissions"), so usage before the call could not be read; a free `estimate_only` call priced it at 907.8 credits first. No retries, no failed calls |

**Teaser spend:** 908 ElevenLabs credits in one paid call of the two allowed. Running total 28,808 credits against the 49,372 cap. No music, images or video were generated for the teaser; Suno was not used.

## The further shores (DECISIONS 44)

The owner approved one generated track for each new world on 29 Nov 2026 ("New music yes"). This build environment has no API key, so the tracks are made through the ElevenLabs connector (a music node on a flow, `eleven_music_v2_5`, 120 s, instrumental, one take), downloaded to `tools/audio/.raw/` and put through `npm run audio:process`, which is the same processing and the same checks as before. A free `estimate_only` call prices each one first.

| Date | Provider | Model | What | Seconds / images | Outcome |
|---|---|---|---|---|---|
| 2026-11-29 | elevenlabs | music_v2_5 | music: saintmichel-calm take 1 | 120 s | kept; 3600 credits (the call's own cost report; the estimate said the same); 119.5 s, -23.3 LUFS, -5.2 dBTP, longest silence 0.0 s, scale fit 0.09 in D (best 0.94 in G#, key moved), tempo estimate 66 |
| 2026-11-29 | elevenlabs | music_v2_5 | music: venice-calm take 1 | 120 s | kept; 3600 credits (the call's own cost report); 120.0 s, -23.3 LUFS, -5.0 dBTP, longest silence 0.0 s, scale fit 0.83 in G (best 0.83 in G), tempo estimate 60 |
| 2026-11-29 | elevenlabs | music_v2_5 | music: faroe-calm take 1 | 120 s | kept; 3600 credits (the call's own cost report); 120.0 s, -23.3 LUFS, -9.1 dBTP, longest silence 0.0 s, scale fit 0.41 in E (best 0.84 in A#, key moved), tempo estimate 52 |
| 2026-11-30 | elevenlabs | music_v2_5 | music: india-calm take 1 | 120 s | kept; 3600 credits (the call's own cost report); 119.2 s, -23.3 LUFS, -16.0 dBTP, longest silence 1.0 s, scale fit 0.93 in C (best 0.93 in C), tempo estimate 136 |
| 2026-11-30 | elevenlabs | music_v2_5 | music: atlantis-calm take 1 | 120 s | kept; 3600 credits (the call's own cost report); 118.6 s, -23.3 LUFS, -9.8 dBTP, longest silence 0.0 s, scale fit 0.92 in F (best 0.92 in F), tempo estimate 117.5 |
| 2026-11-30 | elevenlabs | music_v2_5 | music: copenhagen-calm take 1 | 120 s | kept; 3600 credits (the call's own cost report); 120.0 s, -23.3 LUFS, -9.6 dBTP, longest silence 0.0 s, scale fit 0.92 in G (best 0.94 in F), tempo estimate 99.5 |
| 2026-12-01 | elevenlabs | music_v2_5 | music: barcelona-calm take 1 | 120 s | kept; 3600 credits (the call's own cost report); 111.1 s after trimming, -23.3 LUFS, -3.3 dBTP, longest silence 0.0 s, scale fit 0.42 in E (best 0.87 in C, key moved), tempo estimate 61.5 |
| 2026-12-01 | elevenlabs | music_v2_5 | music: paris-calm take 1 | 120 s | kept; generated in the same run as Barcelona's; 3600 credits (the call's own cost report); 120.0 s, -23.3 LUFS, -5.1 dBTP, longest silence 0.0 s, scale fit 0.44 in A (best 0.88 in C, key moved), tempo estimate 56 |
| 2026-12-01 | elevenlabs | music_v2_5 | music: vienna-calm take 1 | 120 s | kept; 3600 credits (the call's own cost report); 120.0 s, -23.3 LUFS, -2.5 dBTP, longest silence 0.0 s, scale fit 0.86 in D (best 0.87 in C), tempo estimate 107.5 |
| 2026-12-01 | elevenlabs | music_v2_5 | music: budapest-calm take 1 | 120 s | kept; 3600 credits (the call's own cost report); 120.0 s, -24.0 LUFS, -2.8 dBTP, longest silence 0.0 s, scale fit 0.91 in B (best 0.93 in F#), tempo estimate 56 |
| 2026-12-01 | elevenlabs | music_v2_5 | music: milan-calm take 1 | 120 s | kept; 3600 credits (the call's own cost report); 120.0 s, -23.3 LUFS, -6.5 dBTP, longest silence 0.0 s, scale fit 0.76 in F (best 0.84 in G), tempo estimate 117.5 |
| 2026-12-13 | elevenlabs | music_v2_5 | music: oslo-calm take 1 | 120 s | kept; 1650 credits; 120.0 s, -23.3 LUFS, -6.8 dBTP, longest silence 0.0 s, scale fit 0.90 in D (best 0.91 in A), tempo estimate 56 |
| 2026-12-13 | elevenlabs | music_v2_5 | music: hamburg-calm take 1 | 120 s | kept; 1650 credits; 119.6 s, -23.3 LUFS, -11.9 dBTP, longest silence 0.0 s, scale fit 0.92 in G (best 0.95 in A), tempo estimate 66.5 |
| 2026-12-13 | elevenlabs | music_v2_5 | music: strasbourg-calm take 1 | 120 s | kept; 1650 credits; 119.8 s, -23.3 LUFS, -5.9 dBTP, longest silence 0.0 s, scale fit 0.64 in F (best 0.75 in D, key moved), tempo estimate 112.5 |
| 2026-12-13 | elevenlabs | music_v2_5 | music: helsingor-calm take 1 | 120 s | kept; 1650 credits; 119.9 s, -23.3 LUFS, -8.1 dBTP, longest silence 0.0 s, scale fit 0.26 in E (best 0.84 in F, key moved), tempo estimate 57.5 |
| 2026-12-13 | elevenlabs | music_v2_5 | music: tromso-calm take 1 | 120 s | kept; 1650 credits; 120.0 s, -23.3 LUFS, -14.0 dBTP, longest silence 0.0 s, scale fit 0.06 in A (best 0.96 in G, key moved), tempo estimate 123.5 |
| 2026-12-13 | elevenlabs | music_v2_5 | music: capetown-calm take 1 | 120 s | kept; 1650 credits; 120.0 s, -23.3 LUFS, -2.9 dBTP, longest silence 0.0 s, scale fit 0.42 in C (best 0.44 in A#), tempo estimate 136 |

**Totals:** music 19 generations, 2,250 s (the brief's 24 and 2,700 s were its own limits; the credit cap below is what binds now). Images 0.

**Running total:** 46,808 ElevenLabs credits against the 49,372 cap (28,808 before the further shores). 2,564 left: not enough for another track or a retake. All five further shores have their own track. (India's call was refused once by the session's permission system after a container restart and nothing was charged; the owner said to try again on 30 Nov and it ran.)

**The cap was raised by the owner on 30 Nov for the six cities.** He showed the account's own page: 54,520 of 90,000 credits used, 35,480 left, renewing on 11 December ("There are still credits on 11 labs"), in answer to the question whether the cities should have generated tracks. New cap: **68,408 credits** (the old 46,808 spent plus six tracks of 3,600), one take per city at 120 s, no retakes, no tension beds. Anything beyond that is a new question for him.

**Running total with all six city tracks generated:** 68,408 credits, which is the raised cap exactly. Nothing more may be generated without asking the owner.

**Oslo (8 Dec 2026).** Rob approved one generated track for Oslo ("I confirm the spend"): one take at 120 s, about 3,600 credits, no retake, which raises the cap to 72,008 credits once it runs. A free dry run that day found 1,280 credits left on the account, too few for a track, so nothing was generated; it waits for the allowance to renew (due 11 December). Oslo ships on its procedural bed until then.

**The six second cities (13 Dec 2026).** The account renewed: a free dry run found 119,561 credits left. Rob approved a track for each of the six cities still on the procedural bed ("yes, generate the six city tracks"): Oslo, Hamburg, Strasbourg, Helsingør, Tromsø and Cape Town, one take each at 120 s, about 3,600 credits each and 21,600 in all, no retakes. The script's caps were raised to exactly that: 25 generations, 2,970 s, and a cap of 90,008 credits (68,408 before plus 21,600). This replaces the 72,008 noted for Oslo alone.

**Result (13 Dec 2026):** all six kept on their first take, each passing the checks (about -23.3 LUFS, true peak -2.9 to -14.0 dBTP, no silence). Each cost 1,650 credits by the usage statistics, 9,900 in all, under half the estimate. **Running total:** 78,308 credits (68,408 before). Every world now has a recorded track; nothing more may be generated without asking the owner.

