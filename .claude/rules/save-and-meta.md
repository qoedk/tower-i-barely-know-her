---
paths:
  - "src/save/**"
  - "src/meta/**"
  - "tests/unit/save.test.ts"
  - "tests/unit/meta.test.ts"
---

# Saves and meta progression

- **Players' saves live on their devices**, so a schema change must load every save already out there. `SAVE_VERSION` in `src/save/schema.ts` is the profile version: when the shape changes incompatibly, bump it and append a step to `MIGRATIONS` in `src/save/migrations.ts`, with a test in `tests/unit/save.test.ts`.
- A new field that has a default is additive and needs no version bump; the schema's comments record each one.
- `src/meta/index.ts` (the `Meta` facade the shell calls) is a frozen contract. `Meta` turns a profile into a `StageConfig` and records results.
- Bonus and practice stages are not campaign: `Meta.applyResult`, `onEvents` and `saveRun` branch on them first. A bonus stage writes only `profile.bonus[id]` and its saved run (no XP, statistics, codex, achievements or ledger); a practice stage writes nothing but lesson progress (`profile.training.lessons`).
- `src/meta/lessons.ts` is a pure state machine that only watches the sim and its events.
