---
paths:
  - "src/ui/**"
  - "src/i18n/**"
  - "src/app/**"
---

# Interface, app shell and strings

## Strings

- Every user-facing string is in `src/i18n/`: a part file `src/i18n/parts/<name>.ts` exports a nested object that `src/i18n/en.ts` deep-merges into `en` (later parts win on a clash). Look strings up with `t('dotted.key', vars)`. Game content is keyed by the ids in `src/data` (`tower.<id>`, `world.<id>`, `enemy.<id>`, `boss.<id>`).
- Plain British English, no em dashes.

## Layers

- `Game` (`src/app/game.ts`) owns `Meta` and the current `Session`. `Session` (`src/app/session.ts`) runs the fixed-step loop, maps all input to sim commands, and publishes `HudState` to `src/app/store.ts` about ten times a second.
- Components read signals from `src/app/store.ts` and call `game.*` or `game.session.*`. They never reach into `sim` internals.
- `src/app/store.ts` (signals, `HudState`, `StageResult`, `Settings`) and `src/meta/index.ts` (`Meta`) are frozen contracts.
- Input lives in `Session`: pointer placement (`placing`, `placeLocked`, a confirm step on touch), and the keyboard tile cursor (`cursorOn`, `moveCursor`, `cursorAct`). What the cursor is over is spoken through one polite live region via `S.announce`.
- Never call `alert`, `confirm` or `prompt`.

## Debug hooks

`?debug=1` installs `window.__game` (`src/app/debug.ts`), which the browser tests and `tools/shot.mjs` drive; `?dev=1` enables the dev panel. A new test or tool hook goes in `src/app/debug.ts`.
