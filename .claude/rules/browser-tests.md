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
- The machine is shared: the default port is 4173, so set `E2E_PORT` to a free port of your own. The web server is ready when Vite prints its address, and a taken port fails the run at once (`--strictPort`).
- On gaming-pc (WSL with `/dev/dxg`), Chromium runs headless and draws WebGL on the GPU (`tools/lib/gl.ts`), with one worker per core. Elsewhere it draws in software with half the cores. The tools in `tools/` make the same choice, and use Metal on a Mac. `E2E_WORKERS` overrides the count, `E2E_GPU=0` forces software. Tests get long timeouts instead of retries.
- `bun run test:e2e` skips tests tagged `@mix` (the long offline audio renders in `audio.spec.ts`); `bun run test:mix` runs only those. CI and the tag deploy run both. Tag a test `@mix` only when it is slow by nature and its subject is the audio mix.
- Tests that time touches or clicks (double tap, long press) are sensitive to load; they fail at 12 workers on this PC.
- `E2E_ALL_BROWSERS=1` adds Firefox and WebKit. `E2E_CHROMIUM_PATH` points at a Chromium other than Playwright's own (this PC has Playwright's browsers installed, so leave it unset).
- A subset: `bunx playwright test worlds art camera parallax layout --trace off`.
- `LIVE_URL=https://qoedk.github.io/tower-i-barely-know-her/ bunx playwright test boot` smoke-tests the live site.
- `bun tools/shot.mjs` starts its own server on a free port, plays a stage and saves a PNG to open with Read (flags in the file's header). `bun run screenshots` renders the published set.
- `bun run verify` (`tools/verify.mjs`) runs typecheck, lint, unit, sim and the secret scan alongside the build, then the browser tests alone (only if all of those passed), prints a PASS or FAIL line per step, and ends in exactly `VERIFY: PASS` or `VERIFY: FAIL`.
