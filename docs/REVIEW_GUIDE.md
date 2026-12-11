# Review guide: how this game is built, and how to build it faster and cheaper

Written for an outside programmer reviewing the build process, not the game design. The game was built almost
entirely by Claude Code sessions steered by the owner (Rob). The aim of the review is to find where that process
wastes time, money or effort, and what to change.

## 1. Start here

- **Play it:** https://qoedk.github.io/tower-i-barely-know-her/
- **Current code:** `main`, version 1.17.0 (18 worlds, 36 merged pull requests, 28 Nov to 1 Dec 2026).
- **Run it:** Node 22 (`.nvmrc`), then `npm ci`, `npm run dev`. The full gate is `npm run verify`, which runs
  typecheck, lint, unit, simulation, secret scan, build and browser tests and must end in `VERIFY: PASS`.
- **Rules every session follows:** `CLAUDE.md` (short). The specification is `docs/BRIEF.md`.

## 2. How the build works

1. The owner wrote a long brief (`docs/BRIEF.md`) with phases, caps on paid generation and a Definition of Done.
2. Each Claude Code session starts by reading `CLAUDE.md`, `docs/PROGRESS.md`, `docs/DECISIONS.md` and the
   recent git log, then continues from the first unchecked item. These files are the project's memory between
   sessions.
3. Owner feedback is written down as a numbered decision in `docs/DECISIONS.md`, then built.
4. Each feature lands as one pull request, squash-merged once CI passes, with a version bump (see `CHANGELOG.md`).
5. Paid generation (ElevenLabs music) is capped and every call is logged in `docs/SPEND.md`.

Two ways of working were tried for the big fan-out (Phase 3):

- **Parallel workers in local worktrees** (28 Nov): eight sessions, one per work package, each on a `wp/<name>`
  branch under `.worktrees/`, following `docs/WORKER_GUIDE.md`, integrated by hand into a local branch. This line
  was abandoned part-way and never pushed; the owner's Mac still holds it.
- **One long cloud branch** (`feat/phase3-9iue1l`, later `claude/tower-responsiveness-mobile-a9s24e`): one
  session at a time, a pull request per feature. Everything on `main` came from this line.

So the worktree attempt was largely duplicated effort. Whether parallel workers can pay off here, and how they
should be coordinated, is one of the questions below.

## 3. What it costs today (known figures)

| Item                            | Figure                                                                      | Source          |
| ------------------------------- | --------------------------------------------------------------------------- | --------------- |
| ElevenLabs music                | 68,408 credits, exactly at the owner's raised cap; 25 tracks, no retakes    | `docs/SPEND.md` |
| Suno, images, video             | none used                                                                   | `docs/SPEND.md` |
| Claude usage (tokens, sessions) | not recorded in the repo; Rob to supply                                     |                 |
| CI wall clock per run           | 17 to 19 min                                                                | GitHub Actions  |
| CI jobs (latest `main` run)     | e2e Chromium 19 min, WebKit 14, Firefox 10, verify 3, balance smoke under 1 | GitHub Actions  |
| CI runs so far                  | 87                                                                          | GitHub Actions  |
| Repository                      | about 71 MB tracked; music beds about 2.7 MB each; promo teaser 10.6 MB     | `public/`       |

## 4. Where to look first

These are the places we think the time and money go. Please confirm, reject or add to them.

1. **Session start-up reading.** Every session reads `docs/DECISIONS.md` (about 24,000 words) and
   `docs/PROGRESS.md` (about 6,000) before doing anything, and `docs/BRIEF.md` (about 18,700) is often consulted
   too. That is tens of thousands of tokens per session before any work. Could these be split into a short
   current-state file plus an archive that sessions only open when needed?
2. **CI.** It runs on every pull request push and again on `main` after the squash merge, so each feature pays for
   about two full runs of three browser suites. Options to weigh: run Firefox and WebKit only on `main` or on a
   label, shard the Chromium e2e job, cache Playwright browsers, skip the `main` run when the merged tree equals the
   tested one.
3. **Flaky test.** `tests/e2e/theatre.spec.ts` (the Greek bridge tile pick) failed 2 times in 6 during release
   checks; CI retries once, so it hides. Flakes cost reruns and trust.
4. **Parallel work.** The worktree fan-out (section 2) collided with the cloud branch. What is the cheapest safe way
   to run several sessions at once on this codebase: separate files per worker as `docs/WORKER_GUIDE.md`
   attempts, smaller pull requests, or not at all?
5. **Paid generation versus procedural audio.** Music beds were generated (about 3,600 credits each) while the
   training ground uses procedural music (`src/audio/`). Is procedural good enough to stop paying for beds?
6. **Verification gate.** `npm run verify` takes about 3 minutes locally, most of it browser tests. Is a faster
   inner loop (typecheck, lint, unit, simulation) plus the full gate only before merge a better default for
   sessions?

## 5. What is not in the repo

- `.env` holds the owner's API keys and is never committed. Use your own keys if you need to run generation tools
  (`npm run audio:music`); nothing else needs them.
- The owner's personal notes and a private, local-only bonus stage are deliberately kept off GitHub.

## 6. How to give feedback

- Open issues, or comment on pull requests line by line. For changes, push a branch and open a pull request;
  `main` is merged by squash once CI passes. Never force-push and never commit `.env` (`CLAUDE.md`).

## 7. What Rob wants from this review

Faster and cheaper building, with the same quality bar. Rob: add the specific pain points here (for example
slow sessions, Claude usage cost, failed or repeated runs, waiting on CI).
