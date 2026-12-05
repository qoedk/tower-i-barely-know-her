---
paths:
  - "src/data/**"
  - "tools/balance/**"
  - "docs/balance/**"
---

# Game data and balance

Every tunable number lives in `src/data/`, zod-validated; logic files hold none. `src/data/types.ts` is a frozen contract (every `*Def`, `Palette`, ids): extend it with optional or widening fields.

| File | Holds |
|---|---|
| `src/data/balance.ts` | `WORLD_BALANCE` (per-world multipliers: starting coins, bounty, wave bonus, enemy, Brute, mini-boss and boss health) and `BONUS_BALANCE` (the same plus `tier`). A re-tune of one world touches only its row. |
| `src/data/economy.ts` | Wave bonus, coin scaling per world, the damage table, statuses, Favour and spells, boosts, endless. |
| `src/data/difficulty.ts` | The four modes. |
| `src/data/enemies.ts` | The five roles, boss kinds, world scaling, the per-wave health ramp. |
| `src/data/towers/<id>.ts`, `src/data/worlds/<id>.ts` | One tower's stats, costs and powers; one world's map, waves, bosses and eggs. |

## Three kinds of stage

- **Campaign**: `WORLD_IDS` in `src/data/types.ts`; a world is playable once it is in `WORLD_LIST` (`src/data/worlds/index.ts`). A world's tier is its index in `WORLD_IDS`.
- **Bonus** (`BONUS_IDS`: `paradox`, `ink`): `src/data/bonus/`, unlocked by `BONUS_AFTER`, no XP or campaign records.
- **Practice** (`PRACTICE_IDS`: `training`): `src/data/practice/`, no waves.

`stageWorld(id)` (`src/data/practice/index.ts`) resolves all three. Anything that walks the campaign uses `WORLD_IDS`.

## Balancing

A change to shared data (economy, enemies, difficulty, a tower) moves every stage; check the play fingerprints (sim rule).

```
bun run sim --world <id> --difficulty medium --bot competent --seeds 10
bun run balance --world <id> --bot competent,naive --leaks --seeds 10 --no-write   # every difficulty; without --no-write it writes docs/balance/
bun run balance --set balance.egypt.bossHealth=3                                     # try a value without editing a file
bun tools/balance/tune.ts --world <id>      # Brute and boss values by bisection
bun tools/balance/probe.ts --world <id>     # how much health each wave can carry
```

The bands the report checks are in `tools/balance/stats.ts`: a competent bot wins Medium most of the time and Hard sometimes; a naive bot loses Hard. Each world is a little harder than the one before it.
