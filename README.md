# Tower… I Barely Know Her!

A calm isometric tower defence game, built in one run with Claude Code.

**Play:** https://qoedk.github.io/tower-i-barely-know-her/

Work in progress. See `docs/PROGRESS.md` for the current state.

```
npm ci
npm run dev      # hot-reloading local server
npm run verify   # typecheck, lint, tests, secret scan, build, browser tests
```

## Tools

Everything below is headless. Tools that open a browser start their own server on a free port; set
`E2E_CHROMIUM_PATH` to use a Chromium you already have instead of Playwright's download.

### Tuning balance

Every number lives in `src/data/`. Change one, then let the bots of `tools/sim/bots.ts` play:

```
npm run sim -- --world greece --difficulty medium --bot competent --seeds 10   # one cell, a line per seed
npm run balance                              # every world × difficulty × bot, 10 seeds, report in docs/balance/
npm run balance -- --seeds 50 --pairs        # the final tables, with the paired superpower runs
npm run balance -- --world greece --difficulty medium,hard --bot competent --name scratch
npm run balance -- --towers all              # every tower unlocked everywhere, for the tower-usage bands
npm run balance -- --smoke                   # what CI runs: Competent on Medium, fails only on a gross regression
```

`docs/balance/report.md` (and `.json`) holds win rates, lives left, coins earned and spent, time to clear, leaks per
wave, tower usage, damage share and a check of each number against the targets of `docs/BRIEF.md` §22.3.
The report has no dates or timings in it, so a re-run after a change shows up as a clean diff.

### Screenshots

```
npm run screenshots                                   # every world: prepare, battle, boss at 1280x720 and 844x390
npm run screenshots -- --world greece --sizes desktop,tablet,phone --out /tmp/shots
node tools/shot.mjs --world greece --out /tmp/x.png --script "g.place('archer',5,11); g.play(); g.advance(1200)"
```

### Performance

```
npm run build && npm run perf                         # stress scene: 40 towers, 150 enemies, table of budgets
npm run perf -- --gate draws,heap,size                # choose which groups fail the run (default: none)
npm run perf -- --headed                              # a real window and GPU, for the numbers of record
```

Headless Chromium draws with software GL, so frame times there only compare one build with another.

### Offline and install

The production build is an installable PWA: `public/manifest.webmanifest`, icons drawn by `npm run icons`, and a
hand-written service worker (`public/sw.js`) that the build stamps with the list of files to cache.
`npm run build && npm run check:pwa` proves that it installs and boots with the network off.
