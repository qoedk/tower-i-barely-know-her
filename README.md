# Tower… I Barely Know Her!

A calm isometric tower defence game for the browser, built in one run with Claude Code.

**Play it:** https://qoedk.github.io/tower-i-barely-know-her/

**Watch the one-minute teaser:** https://qoedk.github.io/tower-i-barely-know-her/promo/

![Greece, wave 7: towers on the terraces above the road and its two bridges](docs/screenshots/greece-battle-desktop.jpg)

Seven island worlds, from the Marble Isles of Greece to the Great Wave off Kanagawa. At the end of every road
stands **Her**: a tower, a different monument on each island, and the one you are keeping company. Enemies
walk the road; you build beside it. Nothing moves until you press Play.

- **Ten towers**, each with four upgrades and then a permanent choice between two superpowers.
- **Seven worlds** with real height: bridges that carry the road over itself, terraces, loops and stairs.
- **Fourteen bosses**, a mini-boss and a boss per world, each with an ability you can answer.
- **Four difficulties**, from a Super Easy sandbox with everything unlocked to a Hard that is a real fight.
- **A long tail**: stars, a Boost Shop, thirty ranks, spells and a Champion, a codex, Her story, achievements,
  21 hidden curiosities and an endless mode.
- Plays with a mouse, a finger or the keyboard alone. Installs as an app and works offline.
- No model files, no textures and no sound samples: every shape is built in code and every sound effect is
  synthesised as it plays.

| | |
|---|---|
| ![Feudal Japan: the boss on the spiral road around the keep](docs/screenshots/japan-boss-desktop.jpg) | ![Kanagawa: a battle on the boardwalks, drawn as a woodblock print](docs/screenshots/kanagawa-battle-desktop.jpg) |

## Controls

| | Mouse or touch | Keyboard |
|---|---|---|
| Pick a tower | click or tap its icon (twice to keep placing) | `1` to `0` (twice to keep placing) |
| Place it | click a tile; on touch, tap a tile and confirm | arrows or `W A S D` move the tile cursor, `Enter` places |
| Select a tower | click or tap it | `Enter` on it; `[` and `]` step through your towers |
| Upgrade, sell, unleash, targeting | the tower panel (hold to sell) | `U`, `X`, `Q`, `T` |
| Play or pause, speed, next wave | the buttons | `Space`, `F`, `N` |
| Spells and the Champion | the buttons | `Z`, `C`, `V` and `B` |
| Zoom and pan | wheel or pinch, drag | `+` and `-`, arrows |
| Cancel | right-click or Cancel | `Esc` |

## Run, test and build

Node 22 (pinned in `.nvmrc`).

```
npm ci
npm run dev        # hot-reloading local server
npm run build      # production build in dist/
npm run preview    # serve the production build locally
npm run verify     # typecheck, lint, unit and simulation tests, secret scan, build, browser tests
```

`npm run verify` prints one line per step and ends in `VERIFY: PASS` or `VERIFY: FAIL`. The parts on their own:

```
npm test           # unit tests
npm run test:sim   # simulation scenarios, map rules, determinism
npm run test:e2e   # browser journeys on Chromium (E2E_ALL_BROWSERS=1 adds Firefox and WebKit)
LIVE_URL=https://qoedk.github.io/tower-i-barely-know-her/ npx playwright test boot   # smoke test of the live site
```

Browser tests need Playwright's Chromium (`npx playwright install chromium`), or set `E2E_CHROMIUM_PATH` to a
Chromium you already have. `E2E_PORT` moves the test server if port 4173 is taken.

Add `?debug=1` to the URL for the `window.__game` test API, and `?dev=1` for the dev panel in any mode
(it is always there on Super Easy, behind the backtick key).

## Project layout

```
src/
  data/    every balance number: towers, enemies, worlds, waves, economy, difficulty, per-world knobs
  sim/     the rules, pure and deterministic (no three.js, DOM, Date or Math.random)
  render/  the three.js view of a simulation; fx/ holds batches, effects, the block assembly and the sky
  ui/      Preact screens and the in-stage HUD
  audio/   Web Audio synthesis, the music director and beds
  meta/    profiles, stars, shop, XP, codex, achievements, tutorial
  save/    storage backend, schema, migrations
  i18n/    every user-facing string
  app/     boot, the game shell, one stage's session (loop and input), the debug API
public/    music beds and their manifest, icons, web manifest, service worker
tools/     headless runner and bots, balance, screenshots, performance, audio and PWA scripts, verify
tests/     unit/, sim/ and e2e/
docs/      design, architecture, decisions, QA, balance reports, handover
```

The simulation decides everything; the renderer, interface and audio only observe it.
`docs/ARCHITECTURE.md` explains the contracts and how to add a tower, a boss ability or a world.

## Changing a balance number

Every number lives in `src/data/`. The file to start with is **`src/data/balance.ts`**: one row of multipliers
per world (starting coins, bounty, wave bonus, enemy health, Brute health, mini-boss and boss health).
Tower stats are in `src/data/towers/<id>.ts`, the four difficulties in `src/data/difficulty.ts`, and the rest
of the economy in `src/data/economy.ts` and `src/data/enemies.ts`.

Change a number, then let the bots play:

```
npm run sim -- --world greece --difficulty medium --bot competent --seeds 10   # one cell, a line per seed
npm run balance -- --world greece --bot competent,naive --leaks                # one world, all difficulties
npm run balance -- --set balance.egypt.bossHealth=3 --world egypt --no-write   # try a value without editing
npx tsx tools/balance/tune.ts --world egypt                                    # find a world's Brute and boss values
npm run balance -- --seeds 50 --pairs                                          # the final tables in docs/balance/
```

`docs/balance/report.md` holds win rates, lives left, time to clear, leaks per wave, tower usage and a check
of every figure against the targets; `docs/balance/NOTES.md` is the one-page summary. The reasoning behind
the current numbers is DECISIONS 17 and 29.

## Retaking a music track

Each world and the menu has a generated music bed in `public/audio/`, described in
`public/audio/manifest.json`. Nobody who built them has heard them: `docs/LISTENING_CHECKLIST.md` is the
fifteen-minute pass with the Sound Test screen (Settings, then Sound Test). To replace one:

```
ENV_FILE=/path/to/.env npm run audio:music -- --dry-run            # plan and cost, nothing is spent
ENV_FILE=/path/to/.env npm run audio:music -- --only egypt-calm    # retake one track (one paid call)
npm run audio:process -- --only egypt-calm                         # or process audio you put in tools/audio/.raw/
```

The script needs `ELEVENLABS_API_KEY` in the env file, enforces the spending caps and logs every call in
`docs/SPEND.md`. Prompts are in `tools/audio/prompts.ts`. Setting a track's `"file"` to `null` in the manifest
makes that world use its procedural bed. Details in `docs/AUDIO.md`.

## Other tools

```
npm run screenshots                       # every world: prepare, battle, boss, at desktop and phone size
npm run build && npm run perf             # stress scene against the performance budgets
npm run perf -- --headed                  # the same in a real window with the real GPU
npm run perf -- --cycles 10               # open and close stages and look for leaks
npm run build && npm run check:pwa        # the build installs and boots with the network off
npm run check:secrets -- --history        # secret scan over every commit
```

Headless Chromium draws with software GL, so frame times measured there only compare one build with another.

## Documents

| | |
|---|---|
| [`docs/GDD.md`](docs/GDD.md) | The game as built: towers, enemies, worlds, bosses, economy, meta, controls |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | How the code is put together and how to extend it |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | Every judgement call and owner ruling, with reasons |
| [`docs/MAPS.md`](docs/MAPS.md) | Building maps with height and bridges |
| [`docs/AUDIO.md`](docs/AUDIO.md), [`docs/LISTENING_CHECKLIST.md`](docs/LISTENING_CHECKLIST.md) | How the sound works, and what to listen for |
| [`docs/balance/`](docs/balance/) | Bot results and the balance notes |
| [`docs/QA.md`](docs/QA.md) | What was tested, how, and what is still open |
| [`docs/BACKLOG.md`](docs/BACKLOG.md), [`docs/IDEAS.md`](docs/IDEAS.md) | Known issues, what comes next, and the owner's ideas |
| [`docs/HANDOVER.md`](docs/HANDOVER.md) | The release report, with the Definition of Done and its evidence |
| [`docs/SPEND.md`](docs/SPEND.md) | Paid generation against its caps |
| [`docs/BRIEF.md`](docs/BRIEF.md) | The original specification |
| [`CHANGELOG.md`](CHANGELOG.md), [`CONTRIBUTING.md`](CONTRIBUTING.md), [`SECURITY.md`](SECURITY.md) | |

## Licence and credits

[MIT](LICENSE). Design and direction by Rob (qoedk); built with Claude Code. The music beds were generated
with ElevenLabs Music; the typeface is Jost by Owen Earl (SIL Open Font Licence). three.js, Preact, zod and
Vite do the heavy lifting. Which tool made which asset is in [`CREDITS.md`](CREDITS.md).
