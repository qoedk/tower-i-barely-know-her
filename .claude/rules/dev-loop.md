---
paths:
  - "src/data/worlds/**"
  - "src/render/**"
---

# Dev loop

- Live server: `bun run dev --host 0.0.0.0 --port <free port> --strictPort`. It is reachable over the tailnet.
- A change to world data in `src/data/worlds/` (a palette colour, for example) does not redraw the 3D scene already on
  screen, although Vite logs the hot update. Reload the page, then wait for the island to finish assembling before
  judging or screenshotting it.
- `bun run preview` serves the last `bun run build` and never picks up edits.
