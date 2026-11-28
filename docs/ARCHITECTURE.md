# Architecture

The game is a deterministic simulation with a renderer, an interface and an audio layer that only observe it.
Read this before changing anything. The full specification is `docs/BRIEF.md`.

```
src/
  data/    Typed, zod-validated game data. Every tunable number lives here.
  sim/     Pure rules. No three.js, DOM, Date or Math.random (lint-enforced). 60 Hz fixed ticks.
  render/  three.js view of a Sim. Reads state, reacts to events, never decides anything.
  ui/      Preact components over the canvas. Reads signals from app/store, calls Session and Game methods.
  audio/   Web Audio synthesis and music. Driven by sim events.
  meta/    Profiles, stars, XP, shop, codex, achievements. Turns a profile into a StageConfig.
  save/    SaveBackend, schema, migrations.
  i18n/    en.ts, every user-facing string, looked up with t('dotted.key', vars).
  app/     Boot, Game (shell), Session (one stage: loop + input), store (signals), debug API.
tools/     Headless runner, bots, balance, screenshots, audio scripts, secret scan, verify.
tests/     unit/ (vitest), sim/ (vitest), e2e/ (Playwright).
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
- Randomness: `sim.rng` only. Time: `sim.tick` only; durations are stored as absolute `until` ticks, `sec(s)` converts seconds to ticks.
- At every wave boundary transient state (enemies, projectiles, zones, tower scratch `t.s`, `sim.g`) is cleared, so a restored snapshot equals an uninterrupted run. Anything that must survive a wave boundary belongs in the snapshot.

### Helpers a tower or ability module may call

Damage and status: `damage(e, amount, family, element, tower, pierce?, continuous?)`, `dot(e, dps, family, element, tower)`, `kill`, `sweep`, `applySlow(e, src, pct, seconds, element?)`, `holdSlow(e, src, pct)` (auras, re-apply each tick), `freeze`, `stun`, `burn`, `soak`, `sunder`, `mark`, `bleed`, `hex`, `amplify(e, mul, seconds)`, `knockback(e, tiles, rewind?)`, `rewindTo(e, seconds)`.
Queries: `inRange(x, z, r, air, out)`, `pickTarget(tower, range, air, minRange?, skip?)`, `remaining(e)`, `speedOf(e)`, `enemy(id)`, `tower(id)`, `towerRange(t)`, `towerRate(t)`, `powerParams(t, which?)`, `affinity(element)`, `defenceOf(e)`, `isFrozen(e)`.
World: `spawnProjectile`, `addZone`, `spawnEnemy`, `enqueue`, `disableTower(t, seconds, kind)`, `noise(x, z, radius, kind)`, `addCoins`, `addFavour`, `emit(type, s, id, v, x, z, x2, z2)`.
Aura inputs on a `Tower`, reset each tick and written in `preUpdate`: `auraRate`, `auraRange`, `auraDamage`, `auraCdRate`. Take the max, never add (auras do not stack).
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

## Rendering

`StageView` (`src/render/stage.ts`) builds static geometry once with `Geo` (`src/render/geo.ts`), which bakes the three-tone shading into vertex colours: one `Geo` is one draw call. Moving things are `InstancedMesh` pools. The camera is a fixed orthographic isometric; the +z face of a box is screen-left (base tone) and the +x face is screen-right (dark tone); −x and −z faces are never visible.
The sky is a CSS gradient behind a transparent canvas.

## App and UI

`Game` owns `Meta` and the current `Session`. `Session` runs the loop (fixed-step accumulator, speed 1–3×), maps input to commands, forwards events, and publishes `HudState` to `app/store` about ten times a second. Components read signals and call `game.*` / `game.session.*`; they never touch `sim` internals.
`?debug=1` installs `window.__game` (`src/app/debug.ts`) for tests and playtests. `?dev=1` enables the dev panel in any mode.
