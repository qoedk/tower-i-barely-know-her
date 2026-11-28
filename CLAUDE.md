# Tower… I Barely Know Her!

A browser tower defence game: TypeScript (strict), Vite, three.js, Preact + signals, zod, Vitest, Playwright.
The full specification is `docs/BRIEF.md`. Current state and the resume checklist: `docs/PROGRESS.md`.
Judgement calls: `docs/DECISIONS.md`.

## Commands
- `npm run dev` / `build` / `preview`
- `npm run verify` runs everything and must end in `VERIFY: PASS` before any merge.
- `npm test` (unit), `npm run test:sim`, `npm run test:e2e` (`E2E_ALL_BROWSERS=1` for Firefox and WebKit)
- `LIVE_URL=https://qoedk.github.io/tower-i-barely-know-her/ npx playwright test boot` is the live smoke test.

## Rules
- `src/sim` is pure and deterministic: no three.js, DOM, Date or Math.random (lint-enforced).
- Balance numbers live in `src/data/` only. User-facing strings live in `src/i18n/en.ts` only.
- Never commit `.env`. Never force-push. Conventional Commits; PRs squash-merged once CI passes.
- Paid generation is capped (BRIEF §15.5, §16); log every call in `docs/SPEND.md`.
