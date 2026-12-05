---
paths:
  - "tests/e2e/**"
  - "playwright.config.ts"
  - "tools/shot.mjs"
  - "tools/lib/**"
  - "tools/screenshots/**"
  - "tools/verify.mjs"
---

# Browser tests and screenshots

- `bun run test:e2e` serves the **production build** with `bun run preview` and drives it through `window.__game` (`?debug=1`, `src/app/debug.ts`; helpers in `tests/e2e/helpers.ts`). Run `bun run build` first, or the tests see the last build.
- The machine is shared: the default port is 4173, so set `E2E_PORT` to a free port of your own. `E2E_WORKERS` caps workers (default up to 3); WebGL runs in software, so tests get long timeouts instead of retries.
- `E2E_ALL_BROWSERS=1` adds Firefox and WebKit. `E2E_CHROMIUM_PATH` points at a Chromium other than Playwright's own (this PC has Playwright's browsers installed, so leave it unset).
- A subset: `bunx playwright test worlds art camera parallax layout --trace off`.
- `LIVE_URL=https://qoedk.github.io/tower-i-barely-know-her/ bunx playwright test boot` smoke-tests the live site.
- `bun tools/shot.mjs` starts its own server on a free port, plays a stage and saves a PNG to open with Read (flags in the file's header). `bun run screenshots` renders the published set.
- `bun run verify` (`tools/verify.mjs`) runs typecheck, lint, unit, sim, secret scan, build and the browser tests in order, stops at the first failure, and ends in exactly `VERIFY: PASS` or `VERIFY: FAIL`.
