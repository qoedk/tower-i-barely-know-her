# The teaser

Tools that make the one-minute teaser (`docs/promo/STORYBOARD.md`) from the built game. Nothing is recorded
in real time: there is no GPU on the build machine, so every frame is rendered at an exact virtual time.

```
npm run build && node tools/promo/make.mjs            # both cuts into tools/promo/out/
node tools/promo/make.mjs --dest /some/folder         # and copy the two .mp4 files there
```

`make.mjs` runs these in order; each can be run alone while a shot is being worked on.

| Step | What it does |
|---|---|
| `capture.mjs [--only a,b] [--every N]` | Opens `dist/` with `?debug=1`, freezes the page clock, stages each shot in `shots.mjs` through `window.__game`, and steps 1/30 s at a time: the game's own loop advances the simulation two ticks and draws, CSS and Web animations are set to the same time, and the page is saved as `out/frames/<shot>/NNNNN.jpg`. It also writes `events.json`, the frames on which the game raised a leak, a power, an egg and so on |
| `overlay.mjs [--vertical]` | Renders the caption track and the end card (`overlay.html`, Jost from `@fontsource/jost`, the game's panel style) as transparent PNGs |
| `sfx.mjs` | Renders the handful of effects named in `timeline.mjs` through `src/audio/offline.ts` |
| `build.mjs [--vertical] [--no-voice]` | ffmpeg: dissolves and cuts, captions over, music ducked under the narration, effects on their events, two-pass loudness to −16 LUFS, H.264 + AAC, yuv420p, faststart |

- `timeline.mjs` is the edit: cut times, captions, where each line of narration sits, effect cues.
- `shots.mjs` is the staging: world, seed, the defence, the wave, the camera move.
- `lib/page.js` is injected into the game page: the virtual clock and the staging helpers (`window.__promo`).
  It needs no change to `src/`; it only uses the debug API (`src/app/debug.ts`).
- `assets/narration.mp3` is the one paid asset (see `docs/promo/CREDITS.md` and `docs/SPEND.md`). Without
  it, or with `--no-voice`, the teaser is captions only.
- `out/` is ignored by git: frames, intermediate audio and the finished videos.

Shots are seeded, so a re-run gives the same frames. `PROMO_CHROMIUM` (or `E2E_CHROMIUM_PATH`) names the
browser if Playwright's own is not installed.
