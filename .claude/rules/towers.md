---
paths:
  - "src/data/towers/**"
  - "src/sim/towers/**"
  - "src/render/towers/**"
  - "tools/qa/**"
  - "tests/sim/towers.test.ts"
  - "tests/sim/tower-matrix.test.ts"
  - "tests/sim/bench.ts"
---

# Towers

## A new tower touches

- `src/data/towers/<id>.ts` (numbers, a comment naming each stat), registered in `src/data/towers/index.ts`.
- `src/sim/towers/<id>.ts` exporting a `TowerBehaviour`, registered in `src/sim/towers/index.ts`.
- `src/render/towers/<id>.ts` exporting a `TowerModel`, registered in `src/render/towers/index.ts`.
- Strings under `tower.<id>` in `src/i18n/parts/towers.ts`; sounds in `src/audio/sounds/towers.ts`, pitched in the tower's `REGISTER` (`src/audio/sounds/common.ts`).
- A scenario test per tier and per power in `tests/sim/`.

## How towers work

- Helpers a behaviour may call (damage, statuses, queries, `spawnProjectile`, `addZone`, `emit`) are listed in the sim rule, which loads alongside this one for `src/sim/towers/`.
- **Water forms**: `Sim.siteFor(id, x, z)` says whether a tower stands on land, on water or nowhere. A placed water form has `tower.water`; its stats are `towerStats(def, tier, true)` (`src/data/towers/index.ts`), which lays the def's optional `water` block over the land stats. Behaviours branch on `t.water`; the model comes from `src/render/towers/water.ts`.
- Auras take the max among sources and never stack.

## Tests

- Tower scenarios run on `tests/sim/bench.ts`, a frozen map with long plain straights, so reworking a real island never breaks a tower test. Do not edit the bench to make a tower test pass.
- `tests/sim/tower-matrix.test.ts` is the fast subset of the tower matrix: every tower, tier and power against a Soldier, a Shieldbearer and a Flyer, each measurement held to the tower's own data (`tools/qa/checks.ts`).
- `bun run qa:towers` runs the whole matrix and writes `docs/qa/towers.md` and `towers.json`; `--tower <id>` runs one tower, `--no-write` prints only. It exits 1 on any FAIL; SUSPICIOUS cells are for a person to read.
