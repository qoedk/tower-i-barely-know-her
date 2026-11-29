# Worker guide

You are one of several workers building this game in parallel, each in its own git worktree. Read this, then
`CLAUDE.md`, `docs/ARCHITECTURE.md` and the sections of `docs/BRIEF.md` named in your task. The brief is the
specification: where your task and the brief disagree, the brief's structure wins and you say so in your report.

## Rules

1. **Own files only.** Your task lists the files and folders you own. Do not edit anything else. If you need a
   change elsewhere (a contract, a registry you do not own, `src/sim/sim.ts`, `src/render/stage.ts`), do not make
   it: describe exactly what you need under "Requests" in your report and work around it for now.
2. **Contracts are frozen** (listed in `docs/ARCHITECTURE.md`). Code to them.
3. **Strings** go in your `src/i18n/parts/<name>.ts` file as a nested object that is deep-merged into `en`
   (for example `{ tower: { storm: { name: 'Storm Spire' } } }`). No user-facing text anywhere else.
4. **Numbers** go in `src/data/`. No balance numbers in logic files. Start from the brief's values exactly.
5. **The sim is pure**: no three.js, DOM, `Date`, `Math.random` in `src/sim`. Use `sim.rng` and `sim.tick`.
6. TypeScript strict, no `any`, no new dependencies unless your task says so. Comments say why, not what.
   Write prose (comments, docs, strings) in plain British English with no em dashes.
7. Originality: every name, shape and sound is original. Nothing may resemble a specific existing game.
   Treat the seven cultures with respect: monsters, automata, spirits and soldiers. Gods of the ancient
   world are allowed (DECISIONS 24); figures sacred to living religions are not; invented geometric glyphs, never real scripts.
8. Never read, print or commit `.env`. Never call a paid API unless your task explicitly says you may.
9. Never trigger `alert`, `confirm` or `prompt` in the page.

## Setup and checks

```
npm ci                       # your worktree has no node_modules yet
npm run typecheck && npm run lint && npm test && npm run test:sim
npm run sim -- --world greece --difficulty medium --bot competent --seeds 6    # headless playthroughs
node tools/shot.mjs --world greece --out <scratch>/x.png --script "g.place('archer',5,11); g.play(); g.advance(1200)"
```

`tools/shot.mjs` starts its own server on a free port and saves a PNG you can open with the Read tool. Look at
what you build. `window.__game` (bound to `g` in `--script`) is defined in `src/app/debug.ts`.
Do not start long-lived dev servers on fixed ports; other workers share this machine.

## Finishing

Before you report: `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:sim` must pass (and
`npm run build` if you touched anything the browser loads). Commit everything on your worktree's branch with
Conventional Commit messages ending in the line `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.
Do not push, do not open pull requests, do not merge.

Report in at most 200 words: what you built, the branch name and worktree path, the checks you ran with their
results, anything unfinished, and any "Requests" for changes outside your files.
