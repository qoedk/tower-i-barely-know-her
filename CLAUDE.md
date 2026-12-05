# Tower… I Barely Know Her!

A calm browser tower defence game: TypeScript (strict), Vite, three.js, Preact + signals, zod, Vitest, Playwright, run with Bun. Pushing `main` deploys the live game to GitHub Pages (`.github/workflows/deploy.yml`).

Area rules load from `.claude/rules/` when you touch their files: `sim`, `data-and-balance`, `worlds-and-maps`, `towers`, `render`, `ui-and-strings`, `save-and-meta`, `audio`, `browser-tests`, `dev-loop`.

## Layout

```
src/data/    zod-validated game data; every tunable number
src/sim/     pure, deterministic rules (lint-enforced); the only thing that decides
src/render/  three.js view of a Sim; observes only
src/ui/      Preact components over the canvas; read signals from src/app/store.ts
src/audio/   synthesised effects and music, driven by sim events
src/meta/    profiles, stars, XP, shop, codex, achievements
src/save/    save backend, schema, migrations
src/i18n/    every user-facing string (en.ts merges parts/*.ts)
src/app/     boot, Game, Session (loop and input), store, debug API
tests/       unit/, sim/, e2e/
tools/       sim, balance, qa, perf, audio, pwa, screenshots, shot.mjs, verify.mjs
```

## Commands

- `bun install --frozen-lockfile`, then `bun run dev` / `build` / `preview`.
- `bun run verify` runs everything and must end in `VERIFY: PASS` before any merge.
- `bun run typecheck`, `bun run lint`, `bun run test` (unit), `bun run test:sim`, `bun run test:e2e`.

## Always

- Balance numbers live in `src/data/` only; user-facing strings in `src/i18n/` only, in plain British English with no em dashes.
- TypeScript strict, no `any`, no new dependency without a reason. Comments say why, not what.
- Every name, shape and sound is original: nothing may resemble a specific existing game or artwork.
- Paid generation (music, images) is capped and every call is logged in `docs/SPEND.md` (audio rule).
- Never read, print or commit `.env`. Never force-push. Conventional Commits; PRs are squash-merged once CI passes.
- This PC is shared with other checkouts and servers: pick free ports and never kill a process you did not start.
