---
paths:
  - "src/sim/**"
  - "src/data/types.ts"
  - "tests/sim/**"
  - "tools/sim/**"
---

# The simulation

`src/sim` decides everything; the renderer, interface and audio only observe it. It runs 60 Hz fixed ticks.

- **Pure and deterministic, lint-enforced** (`eslint.config.js`, the `src/sim/**/*.ts` block): imports only from `src/sim` and `src/data`; no three.js, Preact, `window`, `document`, `performance`, `localStorage`, `Math.random` or `Date.now`. Randomness is `sim.rng`, time is `sim.tick`; durations are absolute `until` ticks, and `sec(s)` (`src/sim/types.ts`) converts seconds to ticks.
- **One way in:** `new Sim(config, { world })`, then `sim.apply(command)` and `sim.step()`. Nothing else changes state.
- **Phases:** `prepare` → `countdown` (5 s) → `wave` → `intermission` (8 s, the last 5 a countdown) or `between` (auto-start off) → … → `victory` / `defeat`. `step()` does nothing in `prepare`, `between`, `victory` and `defeat`.
- **Geometry:** tiles are unit squares centred on integer `(x, z)`. A 1×1 tower's centre is its tile; a 2×2 tower anchors at its lowest `(x, z)` with its centre at `+0.5, +0.5`. Ranges are 2D, whatever the heights.
- **Enemies** store `route` (an index into `sim.map.routes`) and `dist` along it. Ground routes follow path tiles; air routes are named `air:<ground route name>`.
- **Wave boundaries clear transient state** (enemies, projectiles, zones, tower scratch `t.s`, `sim.g`) so a restored snapshot equals an uninterrupted run. Anything that must survive a boundary belongs in the snapshot.
- **Events are flat** `SimEvent { type, s, id, v, x, z, x2, z2 }` via `sim.emit`. A tower emits `fire` (with `s` = tower id) when it attacks and `fx` with a named `s` for anything shown or heard. An unnamed `fx` with `x2 > 0` already draws a generic ring and plays a fallback sound.
- **Frozen contracts**, shared by every layer and by saved runs: `src/sim/types.ts` (`StageConfig`, `Enemy`, `Tower`, `Projectile`, `Zone`, `Command`, `SimEvent`, `RunSnapshot`), `src/sim/sim.ts` (`Sim`, `TowerBehaviour`, `AbilityImpl`, `StageEventImpl`) and `src/data/types.ts`. Change them deliberately; prefer optional or widening additions.

## Helpers a tower, ability or stage event may call

- Damage and status: `damage(e, amount, family, element, tower, pierce?, continuous?)`, `dot(e, dps, family, element, tower)`, `kill`, `sweep`, `applySlow(e, src, pct, seconds, element?)`, `holdSlow(e, src, pct)` (auras, re-applied each tick), `freeze`, `stun`, `burn`, `soak`, `sunder`, `mark`, `bleed`, `hex`, `amplify(e, mul, seconds)`, `knockback(e, tiles, rewind?)`, `rewindTo(e, seconds)`.
- Queries: `inRange(x, z, r, air, out)`, `pickTarget(tower, range, air, minRange?, skip?)`, `remaining(e)`, `speedOf(e)`, `enemy(id)`, `tower(id)`, `towerRange(t)`, `towerRate(t)`, `powerParams(t, which?)`, `affinity(element)`, `defenceOf(e)`, `isFrozen(e)`.
- World: `spawnProjectile`, `addZone`, `spawnEnemy`, `enqueue`, `disableTower(t, seconds, kind)`, `noise(x, z, radius, kind)`, `addCoins`, `addFavour`, `emit(type, s, id, v, x, z, x2, z2)`.
- Aura inputs on a `Tower`, reset each tick and written in `preUpdate`: `auraRate`, `auraRange`, `auraDamage`, `auraCdRate`, and `auraLantern` (the Lantern raft's, which adds to `auraRange`). Take the max among sources, never add: auras do not stack.
- Timed tower modifiers: `rangeMul`/`rangeMulUntil`, `rateMul`/`rateMulUntil`, `critNext`. Global scratch: `sim.g` (for example `sim.g.grandPealUntil`, which `towerRate` and power cooldowns honour).

## Boss abilities

An `AbilityImpl` in `src/sim/abilities/<file>.ts`, registered by `type` in `src/sim/abilities/index.ts`, used from a `BossDef` with `every` / `atHp` / `telegraph` / `params`. `params.halt: 1` stands the boss still during the wind-up; `params.cancelable: 1` lets control effects cancel it. Reuse an existing ability where it fits. A stage event (a tide, say) is a `StageEventImpl` in `src/sim/events/<id>.ts`, registered in `src/sim/stageEvents.ts`.

## Practice rules

`StageConfig.practice` (optional) switches on the Training Ground rules, all in `sim.ts` behind `this.practice`: no Prepare or waves, an endless parade from `PRACTICE.march` (`src/data/practice/rules.ts`), no lives lost, coins never short, no autosave, no victory or defeat. `Command 'Practice'` changes who marches and how tough, sends a `boss` from `src/data/practice/bosses.ts`, `recharge`s every active power, or `clear`s the towers. Without the field the campaign plays exactly as before.

## Play fingerprints

`tests/sim/pins.ts` plays a fixed, bot-free run of a stage and returns a fingerprint; `tests/sim/paradox.test.ts` pins Greece to Kanagawa and the Training Ground. `bun tools/sim/pin.ts` prints the fingerprint of every campaign world and the Training Ground. Run it before and after any change to `src/sim` or to data another stage reads: a moved fingerprint means that stage now plays differently. When the change is meant to alter play, update the pin and say so.

## Checks

- `bun run test:sim` runs scenario, map, economy and determinism tests (vitest project `sim`).
- `bun run sim --world <id> --difficulty medium --bot competent --seeds 10` plays headless bot runs (a seed takes milliseconds).
