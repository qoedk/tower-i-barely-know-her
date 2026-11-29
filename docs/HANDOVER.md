# Handover report: v1.0.0

**Status: final for v1.0.0, completed after the merge to `main` on 29 November 2026.** The body was written
before the merge from the release branch; sections 4 and 5 and lines Q5, Q6, D1, D2 and D3 were filled in
afterwards from the real CI runs and the live site. One thing is still missing and needs the owner: the
`v1.0.0` tag and GitHub Release (see D3).

Not every line of the Definition of Done is met. Section 3 says which and why; it is not a list of ticks.

## 1. Links

- Play: https://qoedk.github.io/tower-i-barely-know-her/
- Repository: https://github.com/qoedk/tower-i-barely-know-her
- Release: **not created.** The build session's credentials may push only its working branch, so the tag push was refused (HTTP 403) and no tool for creating a Release was available. Release commit: `37d0fb9` on `main` (pull request #3). To finish: `git tag -a v1.0.0 37d0fb9 -m "v1.0.0: the full game" && git push origin v1.0.0`, then publish a Release from that tag with the notes in `CHANGELOG.md` and a zip of `dist/`.

Until the merge, the play link serves the last build deployed from `main`, which is the Greece-only
vertical slice (v0.2.0 with one balance commit), not this game.

## 2. `npm run verify`

Run on the release branch with every file of this release in place
(`E2E_CHROMIUM_PATH=/opt/pw-browsers/chromium E2E_PORT=4655 npm run verify`). Full output:

```
> tower-i-barely-know-her@1.0.0 verify
> node tools/verify.mjs

PASS  typecheck (5.9s)
PASS  lint (3.7s)
PASS  unit tests (1.8s)
PASS  simulation tests (24.2s)
PASS  secret scan (0.2s)
PASS  build (1.1s)
PASS  browser tests (139.7s)
VERIFY: PASS
```

The script prints one line per step and the detail only of a step that fails. The browser step is 39
Playwright tests on Chromium against the production build.

**One browser test is flaky, and this should be read alongside the PASS.** `tests/e2e/theatre.spec.ts:56`,
"the Greek bridge: one soldier is drawn on the deck and one beneath it, and tall ground picks true", failed
in 2 of the 6 times it ran (one of three full `npm run verify` runs, and one of three repeats of the file on its own) during these release checks, each time the same way:

```
    Error: expect(received).toEqual(expected) // deep equality

    Expected: {"x": 14, "z": 3}
    Received: null

      103 |   expect(r.apart, 'the deck is drawn clearly above the road').toBeGreaterThan(20);
      104 |   expect([1.5, 3]).toContain(r.effect);
    > 105 |   expect(r.court).toEqual({ x: 14, z: 3 });
```

The pick of the sunken-court tile at world point (14.2, 1.5, 2.8) sometimes returns no tile. The other 38
tests passed in every run. It was not investigated further (tests and source were outside this worker's
files); whether it is a test that samples too near a tile edge or a real picking fault at that spot is not
known. CI retries a failed test once, so it may pass there unnoticed.

## 3. Definition of Done (§24)

"Met" means there is evidence on file. "Partly met" and "Not met" say what is missing.

### The game

| | Line | Status | Evidence |
|---|---|---|---|
| G1 | All 7 worlds playable Prepare to Victory on Super Easy, Easy, Medium, Hard | **Met, by tests and bots, not by hand** | `tests/e2e/worlds.spec.ts` "`<world>`: opens, assembles, every build tile picks true, and Super Easy can be won without console errors" passes for all seven. `docs/balance/report.md`: bots win every world on Easy (50/50), Medium (48 to 50 of 50, Competent) and Hard (18 to 31 of 50, Competent). |
| G2 | 10 towers, 4 upgrades, both superpowers, tiers visibly distinct, gold and starlight | **Partly met** | Data: `src/data/towers/*.ts` (ten files, four upgrades and two powers each). Rules: `tests/sim/towers.test.ts`, 75 scenarios covering every tier and power. Models take `tier` and `power` (`src/render/towers/*.ts`; gold and starlight in `src/render/fx/towers.ts`). Missing: nobody reviewed every tier's silhouette one by one (`docs/QA.md`, "Not looked at"). |
| G3 | 5 roles × 7 skins; 14 bosses with abilities and entrances | **Met in the game; two bosses lack scenario tests** | Skins: `src/render/worlds/<world>.ts` and names in `src/i18n/` (35 names, listed in `docs/GDD.md` §5). Bosses: `src/data/worlds/*.ts`, `src/sim/abilities/*.ts`, `src/render/bosses/*.ts` (14 models); ability scenarios for twelve bosses in `tests/sim/{egypt,aztec,norse,china,japan,kanagawa}.test.ts`. **Gap:** Greece's Minotaur (Charge) and Talos (Vent, Glowing Bronze) have no scenario test of their own; they are exercised only by whole-stage runs (bots, determinism replays, the browser win). QA saw 13 of 14 on the field; the Nian was not captured. |
| G4 | Stage flow: nothing before Play, 5 s countdown, pause, three speeds, win, lose | **Met** | `tests/e2e/slice.spec.ts` "Greece: prepare, countdown, wave 1, autosave, reload and continue" and "Greece on Super Easy can be won; losing shows the defeat card"; `tests/e2e/screens.spec.ts` "stage keyboard controls: pick, cancel, play, speed, pause". |
| G5 | Four modes match §11.2; Super Easy has the dev panel | **Partly met** | `src/data/difficulty.ts`. Super Easy and Medium match the brief's table. Hard and Easy were changed on purpose by the balance passes (DECISIONS 17, 29): Hard 360 coins, ×1 income, ×1 enemy health, ×1.05 speed, mini-boss ×1.2; Easy enemy health ×0.65. The dev panel exists (`DevPanel` in `src/ui/Hud.tsx`: coins, lives, skip and jump wave, spawn any enemy or boss, kill all, invulnerable, recharge, fill Favour, stage event, fps, draw calls, seed shown) but lacks the brief's path, range and tile-type overlays and a seed setter. |
| G6 | Stars, shop, XP ranks, spells, Champion, codex, achievements, endless, Her story | **Met** | `tests/unit/meta.test.ts` (27 tests); `tests/e2e/screens.spec.ts` "a real win shows stars, XP and unlock reveals, then every screen opens"; `tests/e2e/art.spec.ts` "Play endless on a won run carries the same defence on into wave 11". Data: `src/data/{economy,ranks,achievements,story}.ts`. |
| G7 | 21 easter eggs exist, are subtle, pay out | **Met, with a gap in the tests** | Three per world in `src/data/worlds/*.ts` (21). `docs/QA.md`: every spot seen and clicked through the interface, including the five time-gated ones. Reward rules: `tests/unit/meta.test.ts`. There is no automated browser test that clicks an egg (§22.4 journey 8). "Subtle" is a judgement nobody outside the build has made. |
| G8 | Autosave each wave, Save now, resume, export, import, three profiles | **Met** | `tests/e2e/slice.spec.ts` (autosave, reload, continue); `tests/e2e/worlds.spec.ts` "Japan (bridges and a spiral): reload in the middle of a wave, Continue, same run…"; `tests/e2e/settings.spec.ts` "export a save, reset behind a typed confirmation, import it back"; `tests/unit/save.test.ts` (15 tests, including damaged saves and migrations). |
| G9 | A sound family per tower; a bed per world in the manifest; Sound Test | **Met, unheard** | `src/audio/sounds/towers.ts`; `public/audio/manifest.json` (8 tracks, all `elevenlabs`, with prompts and measurements); `tests/e2e/audio.spec.ts` (3 tests); `tests/e2e/settings.spec.ts` "Sound Test lists every effect and every music bed by name and plays them". No person has listened to any of it. |
| G10 | Tutorial, settings, accessibility options | **Met** | `tests/e2e/screens.spec.ts` "Continue names the stage in progress; the tutorial prompts, advances and can be skipped"; `tests/e2e/settings.spec.ts` (5 tests: persistence, keyboard-only menus, accessible names); `tests/e2e/keyboard.spec.ts`. |
| G11 | Theatre and blood, three theatre levels | **Met in code; reviewed only in part** | Setting `theatre: 'full' \| 'petals' \| 'minimal'` (`src/app/store.ts`), honoured in `src/render/fx/effects.ts`; assembly and collapse in `tests/e2e/theatre.spec.ts`. The effects worker listed fire effects, spells, damage numbers and leak cracks as not checked by eye (`docs/PROGRESS.md`); QA later fired every ACTIVE power in a late-wave battle but could not make out leak cracks. |

### Quality

| | Line | Status | Evidence |
|---|---|---|---|
| Q1 | `npm run verify` ends with `VERIFY: PASS` | **Met, with one flaky test** | Section 2. |
| Q2 | Balance bands met, or each deviation listed with a reason | **Met as "listed": bands are not all met** | 80 of 85 campaign checks are in band (`docs/balance/report.md`, "Against the targets"). Every deviation is listed below this table. |
| Q3 | Every world passes the look test, review sheets on file | **Partly met** | One art-review round, sheets in `docs/screenshots/review/` (24 images), taken **before** the map rework. After the rework the QA worker read about 150 captures (`docs/QA.md`) but they were not kept. Current pictures of all seven worlds: `docs/screenshots/*-battle-desktop.jpg`. The brief's three rounds per world by a reviewer who has not seen the code did not happen, and no style frames exist to judge against. |
| Q4 | Performance budgets of §4.3 met, with numbers | **Partly met: frame rate unmeasured** | Measured (`docs/QA.md`, stress scene of 40 towers and 150 enemies): draw calls 36 to 59 against 150; initial JavaScript 344 kB gzipped against 600; first load 1.29 MB against 5 MB; heap did not grow over the run; 21 open-and-close cycles grew the heap 1.0%. **Not measured: frames per second on a real GPU.** Software GL gave 48 to 156 ms a frame, which says nothing either way. Auto quality picks a tier from core count and screen size, not from a start-up benchmark. |
| Q5 | Zero P0 and P1; a full playthrough of the live build shows no console errors | **Partly met** | No open P0 or P1 is known (`docs/QA.md`: 18 fixed; open items judged P2 in `docs/BACKLOG.md`). All seven worlds are won on the local production build with no console output (`tests/e2e/worlds.spec.ts`). The **live** build cannot be played through until it is deployed, and nobody has played any build by hand outside the test harness. The flaky test in section 2 is unexplained. After the merge, 19 browser journeys were run against the live build with no console errors (section 5), but no person has played it through by hand. |
| Q6 | Browser journeys pass on Chromium, Firefox and WebKit | **Met, in CI** | All 39 browser tests pass in each of Chromium, Firefox and WebKit on pull request #3 (run 46220151294) and again on `main` (run 46220514187). Firefox runs headed inside a virtual display with Mesa and a null audio sink, because the runner has no graphics card or sound device; headless Firefox there cannot create a WebGL2 context at all. Nobody has opened the game in a real Firefox or Safari window. |

**Q2: where the balance is outside the brief's bands** (50 seeds; `docs/balance/report.md`, `towers.md`, `NOTES.md`):

| Deviation | Measured | Band | Why it was left |
|---|---|---|---|
| Japan, Hard, Competent wins | 36% | 40 to 70% | Tuned for Medium first; Japan's Hard sits below Kanagawa's (48%). Left for a later pass. |
| Japan and Kanagawa, Hard with mid-campaign boosts | 78% each | at least 85% | The same Brutes against ten lives; boosts do not close the gap in the last two worlds. |
| Kanagawa, Medium, median length | 13.3 min | 9 to 13 min | Its Brutes carry the most health and walk the whole road. |
| Kanagawa, Easy, Explorer bot | 1 run in 50 never ends | every run ends | A stalemate: about fifty Frost towers and ten Hourglasses hold the boss without killing it. Needs an engine rule, not a number. A full `npm run balance` therefore exits 1. |
| Tower usage, all towers unlocked | Archer 100%, Bell 100%, Catapult 96%, Arcane 95%, Crane 93%, Frost 89% | 15 to 85% of winning builds | With a generous purse the bot buys nearly everything. Nothing is unused (lowest: Sun 54%). |
| Superpower pairs | no tower has both powers better in 30% of pairs (for example Catapult: ACTIVE 3%, ALWAYS ON 80%; Arcane: 59%, 15%) | each at least 30% | Lopsided now that lives vary; wants its own pass. Not attempted. |
| Medium difficulty curve | Competent ends every world on 14 to 16 of 20 lives | (no band; the brief expects a rising curve) | The step up shows on Hard and in the casual bot's win rate, not on Medium. |
| The difficulty table itself | Hard and Easy differ from §11.2 | §11.2 | The brief's Hard could not be won by any bot on any world (DECISIONS 17). |
| The Naive bot | a "casual player": saves, mixes towers, upgrades at random | the brief's "cheapest tower on random tiles" | The brief's version lost to armour alone, so its band measured nothing (DECISIONS 29). |

The whole balance rests on bots. No person has played a stage to check that the numbers feel as intended.

### Delivery

| | Line | Status | Evidence |
|---|---|---|---|
| D1 | The repository contains everything in §19; CI green on `main` | **Partly met; CI green on `main`** | Present: README, LICENSE (MIT, "Rob (qoedk)"), CHANGELOG, CONTRIBUTING, SECURITY, CODE_OF_CONDUCT, CREDITS, `.editorconfig`, `.gitignore`, `.gitattributes`, `.nvmrc`, `.env.example`, issue templates (bug, balance, idea), PR template, Dependabot, CI and Deploy workflows, CLAUDE.md. Repository is public with the description, homepage and five topics set (`gh api repos/qoedk/tower-i-barely-know-her`). **Missing or different:** tags `v0.5.0`, `v0.7.0`, `v0.8.0`, `v0.9.0` were never made (only `v0.1.0` and `v0.2.0` exist); no ruleset on `main` (§19.8); `CLAUDE.md` is 17 lines and points to `docs/ARCHITECTURE.md` for "how to add a tower" instead of containing it; see D4 for the docs. CI on `main`: section 4. |
| D2 | Live on GitHub Pages; smoke test passes against the live URL | **Met** | Section 5. |
| D3 | `v1.0.0` tagged and released | **Not met: needs the owner** | Version 1.0.0 is merged to `main` as `37d0fb9` and deployed, but the tag push was refused (HTTP 403: the session may push only its working branch) and no Release could be created. Commands are in section 1. |
| D4 | The docs listed in §19.2 are complete and accurate | **Partly met** | Present under `docs/`: BRIEF, GDD, ARCHITECTURE, AUDIO, DECISIONS, PROGRESS, BACKLOG, SPEND, LISTENING_CHECKLIST, HANDOVER, plus MAPS, QA, IDEAS, WORKER_GUIDE. Under other names: the QA report is `docs/QA.md` (not `QA_REPORT.md`); the balance tables and guide are `docs/balance/` and the README (not `BALANCE.md`); review sheets are `docs/screenshots/review/` (not `docs/art/review/`). **Missing:** `docs/ART_DIRECTION.md` (the art direction is BRIEF §5 and was never written up as built) and `docs/art/` (no style frames were generated). The GDD was written at the end from the game as built, not in Phase 1 (DECISIONS 6). |
| D5 | Secret scan clean across the whole history | **Met** | `npm run check:secrets -- --history`, output below. CI runs the same command on a full-depth checkout. |
| D6 | Spending within caps, totals in `docs/SPEND.md` | **Met** | Section 8. |

D5 output (`tools/check-secrets.mjs` scans every tracked file, the staged diff, and with `--history` the
patch of every commit on every ref for key patterns and for the literal values of a local `.env` if one
exists; there is no `.env` in this container, so here it is the patterns only):

```
$ npm run check:secrets -- --history
> tower-i-barely-know-her@1.0.0 check:secrets
> node tools/check-secrets.mjs --history

check:secrets clean (318 tracked files, full history)
exit code 0
```

## 4. `gh run list --branch main --limit 1`

`gh` is not available in the cloud session, so this is the same information read through the GitHub API on
29 Nov 2026 for the merge commit `37d0fb9` ("feat: the full game: ten towers, seven worlds, interface, audio
(v1.0.0) (#3)"):

```
completed  success  Deploy  main  push  46220514011  03:28:31Z to 03:31:43Z
completed  success  CI      main  push  46220514187  03:28:31Z to 03:32:00Z
```

On the pull request's final head (`0bf030d`, run 46220151294) every job concluded `success`: verify, e2e,
e2e-cross-browser (firefox), e2e-cross-browser (webkit), balance-smoke. The first three attempts at the
Firefox job failed for want of a graphics context and then of a sound device on the runner; the fixes are in
`.github/workflows/ci.yml` and `playwright.config.ts`.

## 5. Live smoke test

Taken on 29 Nov 2026 after the Deploy workflow for `37d0fb9` finished:

```
$ curl -s -o /dev/null -w "HTTP %{http_code}\n" https://qoedk.github.io/tower-i-barely-know-her/
HTTP 200

$ LIVE_URL=https://qoedk.github.io/tower-i-barely-know-her/ npx playwright test boot
Running 1 test using 1 worker
  ✓  1 [chromium] › tests/e2e/boot.spec.ts:4:1 › boots without console errors (1.3s)
  1 passed (1.9s)
```

Beyond the smoke test, the placement, keyboard, screens and worlds journeys were also run against the live
URL: 18 passed in 1.1 minutes, including every one of the seven worlds opening, assembling and being won on
Super Easy without console errors, a mid-wave reload and Continue on Japan, and the phone-landscape touch
journey. This is headless Chromium driving the debug API, not a person playing.

## 6. What was cut or changed from the brief, and why

**Changed at the owner's direction during the build**

| Change | Decision | What it replaced |
|---|---|---|
| Vertical maps: bridges that carry the road over itself, loops, stairs and terraces on all seven islands, then a complexity limit of one or two bridges and two or three levels | 16, 19, 23, 25 | The brief's flatter single-level maps. Needed a terrain-engine change and a second balance pass. |
| Props brought inside the islands; the road exactly one tile wide everywhere | 21 | Props on the rim only; plazas and wider stretches. |
| Generous economy: more income, coins that scale with the world, difficulty from the enemies | 13, 17 | The brief's flat starting coins, 40 + 10 wave bonus and +10% bounty a world. |
| Every upgrade tier adds 3% range; two-finger scroll pans instead of zooming | 11 | |
| Bosses more character-like and clearly non-human; Her as the tallest, most ornate monument of each world | 11d, 15 | |
| Stages assemble and fall apart block by block | 14 | A plain cut between screens. |
| Sticky placement: double click or double tap locks a tower in | 22b | One placement per pick (Shift-click still works). |
| A layered parallax sky for every world | 16b | The brief's backlog; promoted by the owner. |
| Ancient gods may appear | 24 | The brief's "never gods or sacred figures". Nothing in the seven worlds changed because of it. |
| Bonus items planned after release: a training ground (in progress), a one-minute promo teaser, and two bonus stages if time allows, one of them private to the owner and never in this repository | 20, 22a, 26 to 28 | Not in the brief. None is part of v1.0.0. |

**Changed or cut by the build's own judgement**

| Change | Why |
|---|---|
| Hard and Easy differ from §11.2; Brutes cost 2 lives (brief: 4) and are faster and nearly immune to control; a mini-boss leak costs 5 lives (brief: 10); enemies toughen wave by wave within a stage | The brief's Hard was unwinnable by any bot, and with a generous purse nothing but the bosses tested a defence (DECISIONS 17, 29). |
| Kanagawa's Wave breaks 12 s into waves 4, 7 and 10, not between waves | Between waves there is nobody on the tide tiles to wash back (DECISIONS 18). |
| The GDD was written at release, not in Phase 1 | A second design document written up front would only have drifted (DECISIONS 6). |
| **Suno was not used** | ElevenLabs Music was available and came first in the brief's order of preference; no Suno client was written. |
| **PanelForge was not used: zero images** | So there are no style frames, postcards, paper-grain textures, social preview image or README banner (§16). The islands, the world-map cards and Kanagawa's print look are all drawn in code; the README uses screenshots. |
| No tension music beds | Seven more tracks would have left 2,600 credits under the cap and no room for a retake (`docs/SPEND.md`). A synthesised drone covers bosses. |
| Tags `v0.5.0` to `v0.9.0` were never made | Phases 3 to 6 ran as one long branch after the move to a cloud session; there was no merge to `main` to tag. |
| The sky is CSS, shading is baked into vertex colours | Fewer draw calls (DECISIONS 7, 8). |
| Quality tiers set pixel ratio and particle counts only, and Auto is not a benchmark | No soft shadows or bloom were built, so there was nothing else to switch. |
| Dev panel has fewer actions than §11.3 | No path, range or tile-type overlays and no seed setter. |
| QA process: one art-review round, no separate playtester on the deployed build, no real-GPU measurement, no Firefox or WebKit run, no colour-blind simulation screenshots or measured contrast | The build ran in a container with one headless browser and software rendering. |
| The brief's eighth, impossible-geometry stage | Briefly in scope, parked, then un-parked as a post-release bonus (DECISIONS 16c, 19a, 26). Not built. |

## 7. Known issues and the top five backlog items

Known issues (full list in `docs/BACKLOG.md`, sources `docs/QA.md` and `docs/balance/NOTES.md`):

- One flaky browser test, unexplained (section 2).
- Firefox and WebKit have never run; frame rate on a real GPU is unmeasured; nobody has played by hand or
  on a real phone; nobody has heard the audio.
- A control-lock stalemate is possible on Kanagawa with about fifty Frost towers and ten Hourglasses.
- Superpower choices are lopsided, and six towers appear in nearly every winning build.
- Late-campaign Hard is uneven: Japan 36%, Kanagawa 48%; both 78% with boosts.
- Bosses show their backs when the road runs away from the camera (only the Terracotta General has a rear face).
- At 844×390 the island is small; on a phone the tower panel covers the tutorial's Skip button.
- Leak cracks on Her and the Nian's look on the field were not confirmed by eye.
- Curiosities cannot be reached from the keyboard.
- The committed art review sheets predate the map rework.

Top five backlog items:

1. Play it on real hardware and run the other two browsers; fix what turns up.
2. Listen to the audio with the checklist; retake or drop what fails.
3. An engine rule against control-lock stalemates.
4. A superpower and tower-usage balance pass.
5. Steady the flaky bridge test, then even out Hard in Japan and Kanagawa.

After those, in the owner's order: the training ground, the promo teaser, the bonus stages.

## 8. What was spent

From `docs/SPEND.md`:

| | Used | Cap |
|---|---|---|
| Music generations | 8 (one calm bed per world and a menu theme; one take each, no retakes, no failed calls) | 24 |
| Generated audio | 930 s (15.5 min) | 2,700 s (45 min) |
| ElevenLabs credits | 27,900 of the 82,288 that were left (34%) | 60% of what was left (49,372) |
| Images (PanelForge) | 0 | 30 |
| Suno | not used | |

All eight tracks passed their objective checks (length, loudness, true peak, no long silence). Two were
measured in a different key from the one requested (Egypt, China); the manifest follows the measurement.

## 9. What the owner should do first

1. **Play Greece on Super Easy.** Open the play link, make a profile, pick Greece, choose Super Easy. Everything
   is unlocked and the dev panel is behind the backtick key (four-finger tap on a touch screen). Try a
   bridge, a 2×2 tower, a fork, and double-click a tower icon to keep placing. Then play Greece on Medium
   properly: that is the first time a person will have tested the balance.
2. **Open the Sound Test with the listening checklist beside it.** Settings, then Sound Test, with
   `docs/LISTENING_CHECKLIST.md`. It takes about fifteen minutes with headphones. Above all, check that no
   music bed has a voice or a tune you recognise.
3. **Try it on a phone and in Safari and Firefox**, and look at the first `e2e-cross-browser` run in CI.
4. **To change a balance number:** `src/data/balance.ts` holds one row of multipliers per world; tower
   stats are in `src/data/towers/<id>.ts`, the four modes in `src/data/difficulty.ts`. Then
   `npm run sim -- --world greece --difficulty medium --bot competent --seeds 10`. The README has the rest.
5. **To retake a track:** `ENV_FILE=/path/to/.env npm run audio:music -- --only egypt-calm` (one paid call,
   capped and logged), or set that track's `"file"` to `null` in `public/audio/manifest.json` to fall back
   to the procedural bed. Details in `docs/AUDIO.md`.

## 10. What we are least sure about

Nobody has played this game. Every claim above that a thing "works" means that a test drove it through a
debug API, or a bot issued commands to a headless simulation, or a worker read screenshots drawn by a
software renderer in a container. No person has held the mouse through a whole stage, no real graphics card
has drawn a frame of it, and no phone has been touched, so whether it runs at 60 frames a second, whether a
finger can comfortably place a tower on the back row, and whether it is any fun are all unknown. The balance
is the same kind of knowledge: the numbers were tuned until two bots landed in their bands, and the bots are
not people; a real player may find Medium trivial or the Brutes infuriating, and the lopsided superpowers
suggest the bots were not exercising half the choices. The audio has never been heard by anyone: it was
checked for loudness and length, not for whether it is pleasant, in tune, or free of a stray voice. Firefox
and WebKit have not run a single test, and Safari on a phone is the browser most likely to disagree about
audio unlocking, the service worker and touch. And one browser test fails some of the time for a reason
nobody has looked into. If any of those five goes badly, it will be the first hour of real play that shows
it, which is why section 9 asks for that hour before anything else.

## Addendum: after v1.0.0 (29 November 2026)

Two further releases were merged and deployed the same day, each through a pull request with all five CI
checks green (verify, e2e, e2e-cross-browser on Firefox and WebKit, balance-smoke):

| Version | Commit on `main` | Pull request | What |
|---|---|---|---|
| 1.0.0 | `37d0fb9` | #3 | The full game |
| 1.1.0 | `0ebe5cc` | #10 | The Training Ground, tower and enemy cards, seventeen lessons |
| 1.2.0 | `f7fc9f2` | #11 | The Impossible Stair bonus stage, doors (`MapDef.portals`), the promo pipeline |

Live check after the 1.2.0 deploy (Deploy run 46231612163 and CI run 46231612113 both `success`): the play
link answers HTTP 200, and 18 browser journeys pass against the live URL in 1.1 minutes: boot, the three
Impossible Stair journeys, the four Training Ground journeys, all seven worlds won on Super Easy, the Japan
reload and Continue, stage after stage on one page, and the phone-landscape touch journey.

Still needing the owner:

- **Tags and Releases.** None of `v1.0.0`, `v1.1.0` or `v1.2.0` is tagged: the build session may push only
  its working branch. For each: `git tag -a vX.Y.Z <commit> -m "vX.Y.Z" && git push origin vX.Y.Z`, then
  publish a Release from the tag with the matching `CHANGELOG.md` section.
- **Dependabot.** Six dependency pull requests were opened automatically after the first merge and have not
  been reviewed.
- **Everything only a person can judge**, unchanged from section 10: play it by hand on a real graphics card
  and a real phone, and listen to the music, the effects and the teaser's narration.

Also made, outside this repository: a one-minute promo teaser (video files handed to the owner; regenerate
with `tools/promo/`), and a private bonus stage on a local-only branch that is deliberately not published
here (DECISIONS 27 and 28). Paid spend to date: 28,808 of the 49,372 ElevenLabs credit cap; Suno and
PanelForge unused.
