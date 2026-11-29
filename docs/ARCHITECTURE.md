# Architecture

The game is a deterministic simulation with a renderer, an interface and an audio layer that only observe it.
Read this before changing anything. The full specification is `docs/BRIEF.md`.

```
src/
  data/    Typed, zod-validated game data. Every tunable number lives here; balance.ts holds the per-world knobs.
  sim/     Pure rules. No three.js, DOM, Date or Math.random (lint-enforced). 60 Hz fixed ticks.
  render/  three.js view of a Sim. Reads state, reacts to events, never decides anything.
           stage.ts (StageView), geo.ts, towers/, worlds/, bosses/, and fx/ (batches, pools, effects, assembly, sky).
  ui/      Preact components over the canvas. Reads signals from app/store, calls Session and Game methods.
  audio/   Web Audio synthesis and music. Driven by sim events.
  meta/    Profiles, stars, XP, shop, codex, achievements. Turns a profile into a StageConfig.
  save/    SaveBackend, schema, migrations.
  i18n/    en.ts, every user-facing string, looked up with t('dotted.key', vars).
  app/     Boot, Game (shell), Session (one stage: loop + input), store (signals), debug API.
public/    Music beds and their manifest, icons, the web manifest and the service worker (sw.js).
tools/     sim/ (headless runner, bots), balance/ (run, tune, probe), qa/ (the tower matrix, docs/qa), screenshots/, perf/, audio/, pwa/,
           check-secrets.mjs, verify.mjs, shot.mjs.
tests/     unit/ (vitest), sim/ (vitest; bench.ts is the frozen map the tower tests run on), e2e/ (Playwright).
```

## Contracts (frozen)

Changing any of these needs the engine lead. Everything else is free to change inside its owner's files.

- `src/data/types.ts`: `TowerDef`, `UpgradeDef`, `PowerDef`, `EnemyDef`, `BossDef`, `AbilityDef`, `WaveDef`, `MapDef`, `EggDef`, `Palette`, `WorldDef`, ids.
- `src/sim/types.ts`: `StageConfig`, `Enemy`, `Tower`, `Projectile`, `Zone`, `Command`, `SimEvent`, `RunSnapshot`.
- `src/sim/sim.ts`: the `Sim` class and the `TowerBehaviour`, `AbilityImpl`, `StageEventImpl` interfaces.
- `src/render/towers/types.ts` (`TowerModel`), `src/render/worlds/types.ts` (`WorldArt`), `src/render/bosses/index.ts` (`BossModel`), `src/render/enemies.ts` (`Skin`).
- `src/app/store.ts`: signals and `HudState`, `StageResult`, `Settings`.
- `src/meta/index.ts`: the `Meta` facade the shell calls.

## The simulation

`new Sim(config, { world })` then `sim.apply(command)` and `sim.step()`. Nothing else changes state.

- Phases: `prepare` → `countdown` (5 s) → `wave` → `intermission` (8 s, last 5 are a countdown) or `between` (auto-start off) → … → `victory` / `defeat`. `step()` does nothing in `prepare`, `between`, `victory`, `defeat`.
- Tiles are unit squares centred on integer `(x, z)`. A 1×1 tower's centre is its tile; a 2×2 tower anchors at its lowest `(x, z)` and its centre is `+0.5, +0.5`. Ranges are measured in 2D.
- Enemies store `route` (index into `sim.map.routes`) and `dist` along it. Ground routes follow path tiles; air routes are named `air:<ground route name>`.
- Maps may be vertical: `MapDef.bridges` carries a route over other tiles on a deck, routes may loop and revisit tiles, and relief runs to about 4 units. Ranges stay 2D. See `docs/MAPS.md`.
- Maps may have doors: `MapDef.portals` (optional, v1.2) lets a route jump from one road tile to another in a single one-tile step (`Route.portal`, `GameMap.doorAt`, `GameMap.doorScale`). The sim emits `fx` `door` as a walker passes through. No campaign map has any. See `docs/MAPS.md`.
- Randomness: `sim.rng` only. Time: `sim.tick` only; durations are stored as absolute `until` ticks, `sec(s)` converts seconds to ticks.
- At every wave boundary transient state (enemies, projectiles, zones, tower scratch `t.s`, `sim.g`) is cleared, so a restored snapshot equals an uninterrupted run. Anything that must survive a wave boundary belongs in the snapshot.

### Helpers a tower or ability module may call

Damage and status: `damage(e, amount, family, element, tower, pierce?, continuous?)`, `dot(e, dps, family, element, tower)`, `kill`, `sweep`, `applySlow(e, src, pct, seconds, element?)`, `holdSlow(e, src, pct)` (auras, re-apply each tick), `freeze`, `stun`, `burn`, `soak`, `sunder`, `mark`, `bleed`, `hex`, `amplify(e, mul, seconds)`, `knockback(e, tiles, rewind?)`, `rewindTo(e, seconds)`.
Queries: `inRange(x, z, r, air, out)`, `pickTarget(tower, range, air, minRange?, skip?)`, `remaining(e)`, `speedOf(e)`, `enemy(id)`, `tower(id)`, `towerRange(t)`, `towerRate(t)`, `powerParams(t, which?)`, `affinity(element)`, `defenceOf(e)`, `isFrozen(e)`.
World: `spawnProjectile`, `addZone`, `spawnEnemy`, `enqueue`, `disableTower(t, seconds, kind)`, `noise(x, z, radius, kind)`, `addCoins`, `addFavour`, `emit(type, s, id, v, x, z, x2, z2)`.
Aura inputs on a `Tower`, reset each tick and written in `preUpdate`: `auraRate`, `auraRange`, `auraDamage`, `auraCdRate`. Take the max, never add (auras do not stack).
`auraLantern` (a Lantern raft's range aura, decision 39) is one more: the max among rafts, and it adds to `auraRange`.
Water forms (decision 39): `Sim.siteFor(id, x, z)` says whether a tower would stand on `land`, on `water` (as its water form) or nowhere; `GameMap.floatable` is `buildable` for open water. A placed water form has `tower.water` and its stats come from `towerStats(def, tier, true)` (`src/data/towers/index.ts`), which lays the def's optional `water` block over the land tower's. Behaviours branch on `t.water`; the view picks the model from `src/render/towers/water.ts`. `MapDef.reefs` (optional) lists water tiles the art fills with a rock; with props standing in water (`AFLOAT`) they are what `GameMap.mooredAt` reports.
Timed tower modifiers: `rangeMul`/`rangeMulUntil`, `rateMul`/`rateMulUntil`, `critNext`.
Global scratch: `sim.g` (for example `sim.g.grandPealUntil`, which `towerRate` and power cooldowns already honour).

### Events

`sim.emit` pushes a flat `SimEvent { type, s, id, v, x, z, x2, z2 }`. The renderer, audio and UI switch on `type` and `s`.
Towers emit `fire` with `s` = tower id when they attack, and `fx` with a named `s` for anything the view or audio should show. An unknown `fx` with `x2 > 0` draws a generic ring of that radius, so new effects are visible before they get bespoke art.

## How to add things

**A tower.** `src/data/towers/<id>.ts` (numbers, with a comment naming each stat), register in `src/data/towers/index.ts`.
`src/sim/towers/<id>.ts` exporting a `TowerBehaviour`, register in `src/sim/towers/index.ts`.
`src/render/towers/<id>.ts` exporting a `TowerModel`, register in `src/render/towers/index.ts`.
Strings under `tower.<id>` in `src/i18n/en.ts`. A scenario test per tier and per power in `tests/sim/`.

**A boss ability.** An `AbilityImpl` in `src/sim/abilities/<file>.ts`, registered by `type` in `src/sim/abilities/index.ts`, then used from a `BossDef` with `every` / `atHp` / `telegraph` / `params`. Set `params.halt: 1` to stand still during the wind-up and `params.cancelable: 1` to let control effects cancel it.

**A world.** `src/data/worlds/<id>.ts` exporting a `WorldDef` (palette, ASCII map, routes, scenery list, bosses, eggs, waves), register in `src/data/worlds/index.ts`. `src/render/worlds/<id>.ts` exporting a `WorldArt`, register in `src/render/worlds/index.ts`. Boss models via `registerBoss(id, builder)`. Strings under `world.<id>`, `enemy.<id>`, `boss.<id>`. The map tests in `tests/sim/core.test.ts` validate every registered world automatically.

**A balance number.** Edit the file in `src/data/`, then `npm run sim -- --world greece --difficulty medium --bot competent --seeds 10`.
Where the numbers are:

| File | Holds |
|---|---|
| `src/data/balance.ts` | `WORLD_BALANCE`: per-world multipliers for starting coins, bounty, wave bonus, enemy health, Brute health, mini-boss and boss health. A re-tune of one world touches only this file. |
| `src/data/economy.ts` | Wave bonus, the 22%-a-world coin scaling, the damage table, statuses, Favour and spells, boosts, endless. |
| `src/data/difficulty.ts` | The four modes. |
| `src/data/enemies.ts` | The five roles and both boss kinds, world scaling, the per-wave health ramp. |
| `src/data/towers/<id>.ts`, `src/data/worlds/<id>.ts` | One tower's stats, costs and powers; one world's map, waves, bosses and eggs. |

`npm run balance -- --set balance.egypt.bossHealth=3` tries a value without editing a file,
`npx tsx tools/balance/tune.ts --world <id>` finds a world's Brute and boss values by bisection, and
`npx tsx tools/balance/probe.ts --world <id>` shows how much health each wave can carry (DECISIONS 17, 29).

## Tests

- `tests/unit`: rules, meta, save and migrations, audio maths, the tools' pure parts.
- `tests/sim`: a scenario per tower tier and power, every boss ability, map rules for every registered world,
  the economy, and determinism (a bot's whole command log replayed, and save-and-resume equivalence).
  Tower scenarios run on `tests/sim/bench.ts`, a frozen copy of the first Greek map with long plain straights, so
  reworking a real island never breaks a tower test. World tests run on the real maps.
- `tests/e2e`: browser journeys through `window.__game`, on the production build. `E2E_ALL_BROWSERS=1` adds
  Firefox and WebKit; `E2E_PORT`, `E2E_WORKERS` and `E2E_CHROMIUM_PATH` adapt it to a shared machine.

## Rendering

`StageView` (`src/render/stage.ts`) builds static geometry once with `Geo` (`src/render/geo.ts`), which bakes the three-tone shading into vertex colours: one `Geo` is one draw call. Moving things are `InstancedMesh` pools. The camera is a fixed orthographic isometric; the +z face of a box is screen-left (base tone) and the +x face is screen-right (dark tone); −x and −z faces are never visible.

What was added after the first version of this page, all under `src/render/fx/`:

- **Batches** (`batch.ts`). A `Batch` holds many separately posable objects in one mesh and one draw call: each
  tile column, prop and tower is a run of vertices with a pivot, and posing one rewrites only its run. Objects
  that must let the player see behind them (a bridge deck over a boss, tall ground over a hovered tile) move to
  a translucent twin by swapping index ranges. The island, its props and all towers are a handful of calls; the
  stress scene draws 36 to 59 calls against a budget of 150.
- **Pools** (`pool.ts`, `shapes.ts`). `ShapePool` draws every small moving thing (arrows, stones, cranes,
  sparks, rings, status glyphs) as instanced meshes filled afresh each frame; a shape nobody used costs nothing.
- **Figures** (`figures.ts`): the instanced role figurines, the articulated bosses, shadows, health bars,
  status marks and death scenes. **Towers** (`towers.ts`): every tower in two draw calls, with eased poses for
  placing, upgrading, firing and selling, and the gold and starlight treatments.
- **Effects** (`effects.ts`, `bosses.ts`): particles, lightning, spells and one registration per
  boss or stage-event `fx` name. `numbers.ts` is the optional damage-number layer (pooled DOM labels).
- **Assembly** (`assembly.ts`): the block-by-block build and collapse of a stage as pure pose functions of
  time; skipped under reduced motion.
- **Sky** (`sky.ts`). A CSS gradient behind a transparent canvas (DECISIONS 7) with up to four parallax layers
  of CSS shapes per world. Shapes drift as compositor animations; the layers shift a few pixels with the camera,
  the pointer and a slow tide. It costs no draw calls. Reduced motion holds it still; the low quality tier drops
  the front layer and the pointer parallax. Menus keep a plain gradient.
- **Quality** (`ctx.ts`): Low, Medium and High set the pixel-ratio cap and particle counts. Auto picks one from
  the core count and the screen size (`autoQuality` in `src/app/session.ts`), not from a benchmark.
- There is one `WebGLRenderer` per canvas for the life of the page; a `StageView` disposes everything else it
  made when its stage closes (`npm run perf -- --cycles N` checks for leaks).

## App and UI

`Game` owns `Meta` and the current `Session`. `Session` runs the loop (fixed-step accumulator, speed 1–3×), maps input to commands, forwards events, and publishes `HudState` to `app/store` about ten times a second. Components read signals and call `game.*` / `game.session.*`; they never touch `sim` internals.
`?debug=1` installs `window.__game` (`src/app/debug.ts`) for tests and playtests. `?dev=1` enables the dev panel in any mode.

**Input** is all in `Session`. Pointer: one click or tap on a tower icon arms one placement and a double
click or tap locks it in (`placing` and `placeLocked` in the store) until cancelled; touch placement adds a
confirm step. Keyboard: a number key picks a tower and brings out the **tile cursor** (`cursorOn`,
`moveCursor`, `cursorAct`), which arrows or W A S D move over the map's grid and Enter uses to build, select
or aim; `[` and `]` step through towers. With the cursor off the same keys pan the camera. What the cursor is
over, and why a tower can or cannot go there, is written to one polite ARIA live region through
`S.announce`.

## Offline and install

The production build is a PWA. `tools/pwa/plugin.ts` is a small Vite plugin that adds the manifest and icons
to `index.html`, registers `public/sw.js` in production builds only, and after the build stamps the worker
with the list of built files. The worker is hand-written: the shell is cached on install, pages load
network-first with a short timeout, hashed files cache-first, and music is cached in the background and as it
is played. A new version takes over once every tab is closed. `npm run check:pwa` proves the build installs
and boots with the network off. The version of the game is the `version` field of `package.json`; the caches
are keyed by a hash of the built files, not by that number, and no version string is shown in the game.
## Practice stages (the Training Ground, v1.1)

A practice stage is a stage outside the campaign. It is **not** in `WORLD_IDS` or `WORLD_LIST`: its id is in `PRACTICE_IDS`, its world data (`StageWorld`: a `WorldDef` without bosses, eggs or waves) is in `src/data/practice/`, and `stageWorld(id)` resolves either kind. Anything that walks the campaign keeps using `WORLD_IDS` and sees seven.

- **Sim.** `StageConfig.practice` (optional) switches on the practice rules, all in `sim.ts` behind `this.practice`: no Prepare or waves, an endless parade from `PRACTICE.march` (`src/data/practice/rules.ts`), no lives lost, coins never short, no autosave, no victory or defeat. `Command 'Practice'` changes who marches and how tough, or clears every tower. Since v1.3 it also takes `boss` (an id from the roster in `src/data/practice/bosses.ts`: one walks in now, refused while one is on the road) and `recharge` (every ACTIVE power ready), and `clear` removes the boss with the towers. Without the field nothing changes: campaign hashes are identical.
- **App.** `Game.startTraining()` builds the config itself and `Game.leaveTraining()` returns to the screen it was opened from; the meta layer is told nothing (`Meta.onEvents` and `saveRun` ignore a practice stage). `Game.training` holds the welcome and the lesson in hand; `Session.hint` is the tile a lesson points at, published as `S.tileHint`.
- **Lessons.** Data in `src/data/lessons.ts` (who marches, the suggested tiles, the steps); the state machine in `src/meta/lessons.ts` is pure and only watches the sim and its events. Progress is `profile.training.lessons` (additive, no save version bump).
- **Cards.** `TowerCard` (every stage) and `EnemyCard` (practice only) in `src/ui/Training.tsx` read their numbers from `src/data/matchups.ts`, which reads the tower and enemy data; strings are in `src/i18n/parts/training.ts`.
- **Art and music.** `src/render/worlds/training.ts` is an ordinary `WorldArt`. The music scene is in `PRACTICE_SCENES` (`src/audio/manifest.ts`), outside `SCENE_IDS`: procedural bed only, no manifest entry.

To add another practice stage: an id in `PRACTICE_IDS`, a `StageWorld` in `PRACTICE_STAGES`, a `WorldArt`, a `PRACTICE_SCENES` entry and a bed timbre.

## Bonus stages (the Impossible Stair, v1.2)

A bonus stage is a whole stage (ten waves, two bosses, stars, a briefing) outside the campaign. Like a practice stage it is **not** in `WORLD_IDS` or `WORLD_LIST`: its id is in `BONUS_IDS`, its world (`BonusWorldDef`: a `WorldDef` under a bonus id) is in `src/data/bonus/`, and `stageWorld(id)` resolves it. `PlayId = WorldId | BonusId` is "anything with waves that can be won"; `StageId` adds the practice stages. Anything that walks the campaign keeps using `WORLD_IDS` and sees seven.

- **Scaling.** `BONUS_BALANCE` (`src/data/balance.ts`) holds the same knobs as `WORLD_BALANCE` plus `tier`, the campaign position whose §8.2 scaling the stage takes (`stageTier`, `stageBalance`). `coinScale` and `startCoins` take the stage id as an optional last argument so that a bonus stage shares a tier with a world without sharing its knobs.
- **Unlocking.** `BONUS_AFTER` names the world that must be cleared on Easy or above (`rules.bonusUnlocked`); Super Easy is always open. There is no endless mode and no Purist medal.
- **Meta.** `Meta.applyResult`, `onEvents` and `saveRun` branch on `isBonus` before anything else: a bonus stage writes only `profile.bonus[id]` (best stars and best winning time per difficulty, `cleared`, its curiosities) and the saved run. No XP, statistics, codex entries, achievements, ledger or `last`. The field is additive with defaults; the save version did not change.
- **Interface.** `BonusCard` on the world map (a `.bonus-card`, not an `.island-card`), the ordinary `Briefing` (keyed by `PlayId`) and `Results` (a best time and a note in place of XP and rank).
- **Art, sound, tools.** An ordinary `WorldArt` in `src/render/worlds/paradox.ts`; a procedural music scene in `PRACTICE_SCENES` (outside `SCENE_IDS`: no manifest entry, no recording) whose `BedTimbre.rising` adds the endless climb; `npm run sim`, `npm run balance -- --world paradox`, `tune.ts`, `probe.ts`, `npm run perf -- --world paradox` and `tools/shot.mjs --world paradox` all accept it. `npm run balance` without `--world` is still the seven worlds; `--smoke` adds the bonus stages.
- **Additions to frozen contracts, all optional or widening:** `MapDef.portals`, `Route.portal`, `StageId` (now includes `BonusId`), `StageResult.world` (`PlayId`) and two optional `rewards` fields, `Feature` (five new skin details), `BedTimbre.rising`, and `Enemy.c.scale` read by the figures.

To add another bonus stage: an id in `BONUS_IDS`, a world in `BONUS_STAGES`, a row in `BONUS_BALANCE` and `BONUS_AFTER`, a `WorldArt`, a scene and a timbre, an entry in the two small tables in `src/ui/Island.tsx`, and strings.

The Ink Mountains (`ink`, DECISIONS 38) were added exactly that way and are the worked example of a second one. Their dragon, the peaks it flies among and the mist are built in `WorldArt.animate` (`src/render/worlds/ink.ts`): real meshes at real depths behind the island, so the depth buffer decides what passes in front of what. The stage's boss effects are registered with `registerFx` from the same file.
