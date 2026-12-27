# Tower… I Barely Know Her!

A calm isometric tower defence game for the browser, built in one run with Claude Code.

**Play it:** https://qoedk.github.io/tower-i-barely-know-her/

**Watch the one-minute teaser:** https://qoedk.github.io/tower-i-barely-know-her/promo/

![Greece, wave 7: towers on the terraces above the road and its two bridges](docs/screenshots/greece-battle-desktop.jpg)

The campaign runs from the Marble Isles of Greece to Cape Town. At the end of each road stands **Her**,
a different monument on each island. Enemies walk the road and you build beside it. Nothing moves until
you press Play.

- **24 campaign worlds**, with bridges, terraces, loops and stairs. Each has a mini-boss and a boss,
  for 48 campaign boss encounters and 72 hidden curiosities.
- **Eight bonus stages** and a Training Ground where you can try every tower.
- **Ten towers**, each with four upgrades and a choice between two superpowers.
- **Four difficulties**, from Super Easy with everything unlocked to Hard.
- Stars, a Boost Shop, thirty ranks, spells, a Champion, a codex, Her story, achievements and endless play.
- Play with a mouse, a finger or the keyboard. The game builds its models in code, synthesises the sound
  effects and bundles music for every campaign island.

## Saves and offline play

**Play** offers three local slots and optional [encrypted drive saves](docs/CLOUD-SAVES.md). There is no game
account, email address or sign-in cookie. **Saves and privacy** explains what stays on the device and what the host logs.

1. Choose **Set up a drive save** to start a new game or protect a copy of the active profile. Make a unique game
   password, store the recovery key separately and save the new `.towersave` file in a folder you already sync.
2. On the map or pause menu, open **Drive save** to check changes. Allow automatic updates for the selected file
   where available, or save and check a new encrypted copy. Wait for your drive to sync before switching devices.
3. On the other device choose **Play → Open a drive save**. Unlock the file with the password **or** recovery key.
   **Manage drive save → Change password or replace key** creates a replacement file. Older copies keep their old
   credentials. Keep a backup. Losing both secrets leaves no reset option.

**Local profiles** have optional nicknames. Anyone using that browser profile can open them. A protected copy leaves
the local original in place. **Settings → Export save** creates readable JSON including progress, settings and any
nickname. Keep it private. To replace a local slot, select it, choose **Settings → Import save** and check the preview.
Use one tab at a time. If storage fails, export before closing the game.

Once the offline installation finishes, the game and all islands can open without a connection. Tracks are
saved as they play. **Settings → Offline music** shows the amount left to download and lets you save the
whole soundtrack, stop, resume or remove saved music without touching a profile.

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

Use Node 22 (pinned in `.nvmrc`) and Bun (pinned in `package.json`).

```
bun install --frozen-lockfile
bun run dev        # hot-reloading local server
bun run build      # production build in dist/
bun run preview    # serve the production build locally
bun run verify     # typecheck, lint, unit and simulation tests, secret scan, build, browser tests
```

`bun run verify` prints one line per step and ends in `VERIFY: PASS` or `VERIFY: FAIL`. The parts on their own:

```
bun run test       # unit tests
bun run test:sim   # simulation scenarios, map rules, determinism
bun run test:e2e   # browser journeys on Chromium (E2E_ALL_BROWSERS=1 adds Firefox and WebKit)
LIVE_URL=https://qoedk.github.io/tower-i-barely-know-her/ bunx playwright test boot   # smoke test of the live site
```

For a dependency review, `bun audit --production` checks runtime packages and `bun audit` also checks the
build and test tools. Both use the package registry's advisory service.

Browser tests need Playwright's Chromium (`bunx playwright install chromium`), or set `E2E_CHROMIUM_PATH` to a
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
  save/    storage backend, schema, migrations and encrypted drive files
  i18n/    every user-facing string
  app/     boot, the game shell, one stage's session (loop and input), the debug API
public/    music beds and their manifest, icons, web manifest, service worker
tools/     headless runner and bots, balance, screenshots, performance, audio and PWA scripts, verify
tests/     unit/, sim/ and e2e/
docs/      decisions, the original brief, balance reports, spend log, history/
```

The simulation decides everything; the renderer, interface and audio only observe it.
`CLAUDE.md` and `.claude/rules/` explain the contracts and how to add a tower, a boss ability or a world.

## Changing a balance number

Every number lives in `src/data/`. The file to start with is **`src/data/balance.ts`**: one row of multipliers
per world (starting coins, bounty, wave bonus, enemy health, Brute health, mini-boss and boss health).
Tower stats are in `src/data/towers/<id>.ts`, the four difficulties in `src/data/difficulty.ts`, and the rest
of the economy in `src/data/economy.ts` and `src/data/enemies.ts`.

Change a number, then let the bots play:

```
bun run sim --world greece --difficulty medium --bot competent --seeds 10   # one cell, a line per seed
bun run balance --world greece --bot competent,naive --leaks                # one world, all difficulties
bun run balance --set balance.egypt.bossHealth=3 --world egypt --no-write   # try a value without editing
bun tools/balance/tune.ts --world egypt                                    # find a world's Brute and boss values
bun run balance --seeds 50 --pairs                                          # the final tables in docs/balance/
```

`docs/balance/report.md` holds win rates, lives left, time to clear, leaks per wave, tower usage and a check
of every figure against the targets; `docs/balance/NOTES.md` is the one-page summary. The reasoning behind
the current numbers is DECISIONS 17 and 29.

## Retaking a music track

Each world and the menu has a generated music bed in `public/audio/`, described in
`public/audio/manifest.json`. Nobody who built them has heard them: `docs/LISTENING_CHECKLIST.md` is the
fifteen-minute pass with the Sound Test screen (Settings, then Sound Test). To replace one:

```
ENV_FILE=/path/to/.env bun run audio:music --dry-run            # plan and cost, nothing is spent
ENV_FILE=/path/to/.env bun run audio:music --only egypt-calm    # retake one track (one paid call)
bun run audio:process --only egypt-calm                         # or process audio you put in tools/audio/.raw/
```

The script needs `ELEVENLABS_API_KEY` in the env file, enforces the spending caps and logs every call in
`docs/SPEND.md`. Prompts are in `tools/audio/prompts.ts`. Setting a track's `"file"` to `null` in the manifest
makes that world use its procedural bed. Details in `.claude/rules/audio.md`.

## Other tools

```
bun run screenshots                       # every world: prepare, battle, boss, at desktop and phone size
bun run build && bun run perf             # stress scene against the performance budgets
bun run perf --headed                  # the same in a real window with the real GPU
bun run perf --size-only               # check entry JavaScript and offline bytes without a browser
bun run perf --cycles 72               # compare three rounds of the 24 campaign worlds
bun run build && bun run check:pwa --audio   # opt in to music and load an island offline
bun run check:secrets --history        # secret scan over every commit
```

The browser tools can use Metal on macOS and GPU rendering on supported WSL setups. For comparisons, use the same hardware, renderer and viewport for both builds. Set `E2E_GPU=0` to force software rendering.

## Documents

| | |
|---|---|
| [`CLAUDE.md`](CLAUDE.md), [`.claude/rules/`](.claude/rules/) | How the code is put together and how to extend it, area by area |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | Every judgement call and owner ruling, with reasons |
| [`docs/LISTENING_CHECKLIST.md`](docs/LISTENING_CHECKLIST.md) | What to listen for |
| [Game review](docs/qa/REVIEW-2026-12-27.md) | Reproductions, release fixes and remaining risks |
| [Balance review](docs/qa/REVIEW-BALANCE-2026-12-27.md) | Results by world, difficulty, bot and seed |
| [Drive saves](docs/CLOUD-SAVES.md) | Passwords, recovery, offline files and privacy limits |
| [`docs/balance/`](docs/balance/) | Bot results and the balance notes |
| [`docs/BACKLOG.md`](docs/BACKLOG.md), [`docs/IDEAS.md`](docs/IDEAS.md) | Known issues, what comes next, and the owner's ideas |
| [`docs/history/`](docs/history/) | The build's record: progress log, v1.0.0 handover, QA and responsiveness passes, the design as built at 1.0.0 |
| [`docs/SPEND.md`](docs/SPEND.md) | Paid generation against its caps |
| [`docs/BRIEF.md`](docs/BRIEF.md) | The original specification |
| [`CHANGELOG.md`](CHANGELOG.md), [`CONTRIBUTING.md`](CONTRIBUTING.md), [`SECURITY.md`](SECURITY.md) | |

## Licence and credits

[MIT](LICENSE). Design and direction by Rob (qoedk); built with Claude Code. The music beds were generated
with ElevenLabs Music; the typeface is Jost by Owen Earl (SIL Open Font Licence). three.js, Preact, zod and
Vite do the heavy lifting. Drive saves use [libsodium.js](public/libsodium-LICENSE.txt). Asset sources are in [`CREDITS.md`](CREDITS.md).
