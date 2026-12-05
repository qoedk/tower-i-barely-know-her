# Contributing

Thank you for looking. This is a small game with a strict shape, and changes are welcome when they keep that shape.

## Getting set up

```
bun install --frozen-lockfile
bun run dev        # hot-reloading local server
bun run verify     # typecheck, lint, unit and simulation tests, secret scan, build, browser tests
```

Bun is pinned in `package.json` (`packageManager`) and Node, which runs Vite, Vitest and Playwright, in `.nvmrc`. Browser tests need Playwright's Chromium (`bunx playwright install chromium`), or set
`E2E_CHROMIUM_PATH` to a Chromium you already have. `bun run verify` must end in `VERIFY: PASS` before a pull request
is merged.

## Where things live

Read `CLAUDE.md` first; `.claude/rules/` holds the rules for each area. The rules that matter most:

- `src/sim` is pure and deterministic: no three.js, DOM, `Date` or `Math.random`. Lint enforces it.
- Every balance number lives in `src/data/`. Every user-facing string lives in `src/i18n/`.
- The renderer, interface and audio only observe the simulation. They never decide anything.
- TypeScript is strict, with no `any`. Comments say why, not what.

## Changing balance

Edit the number in `src/data/`, then let the bots play:

```
bun run sim --world greece --difficulty medium --bot competent --seeds 10
bun run balance --world greece          # all difficulties and bots, report in docs/balance/
```

The targets are in `docs/BRIEF.md` §22.3. Say in the pull request what moved and paste the before and after rows.

## Commits and pull requests

- Trunk-based, with short-lived branches named `feat/…`, `fix/…`, `chore/…` or `docs/…`.
- [Conventional Commits](https://www.conventionalcommits.org/). Small commits that each leave the project working.
- One pull request per coherent change, using the template. Pull requests are squash-merged once CI passes.
- Never force-push a shared branch. Never commit `.env`, `node_modules` or build output.

## Originality

Every name, shape and sound in the game is original. Do not add anything that resembles a specific existing game,
and treat every culture and city with respect: monsters, automata, spirits, animals and soldiers. Gods of the
ancient pantheons are allowed; nothing sacred to a living religion.

## Reporting bugs and ideas

Use the issue templates. A seed, the world, the difficulty and the wave make a bug far easier to reproduce, because
the simulation is deterministic.
