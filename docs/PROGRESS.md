# Progress

A new session should read `CLAUDE.md`, this file, `docs/DECISIONS.md` and `git log --oneline -30`, then continue from the first unchecked item.

## Environment (preflight, 28 Nov 2026)
- macOS 26.4.1, arm64, 6 cores. Node 22.14.0, npm 10.9.2. ffmpeg and ffprobe present (Homebrew).
- git identity configured (name "Rob"). `gh` signed in as `qoedk`, ssh protocol.
- Keys present in `.env` (names only): `ELEVENLABS_API_KEY` (music generation + read allowance), `SUNO_API_KEY` (sunoapi.org).
- Connectors: PanelForge (images), ElevenLabs connector (creative tools), built-in browser, Claude in Chrome, Playwright (Chromium, Firefox, WebKit installed).

## Phases
- [x] Phase 0: preflight, repo, CI, Pages, walking skeleton, tag v0.1.0
- [x] Phase 1: ARCHITECTURE.md, frozen data contracts, GDD.md
- [x] Phase 2: vertical slice (Greece playable end to end), tag v0.2.0
- [ ] Phase 3: fan-out (7 more towers, 6 more worlds, meta, screens, audio), tag v0.5.0
- [ ] Phase 4: art pass, tag v0.7.0
- [ ] Phase 5: balance pass, tag v0.8.0
- [ ] Phase 6: QA and hardening, tag v0.9.0
- [ ] Phase 7: release, tag v1.0.0, handover

## Log
- Phase 0 started. Scaffold, verify script, CI and deploy workflows written; `npm run verify` passes locally.
- Phase 0 done: public repo https://github.com/qoedk/tower-i-barely-know-her, Pages live at https://qoedk.github.io/tower-i-barely-know-her/ (HTTP 200, live boot test passed in the Deploy workflow), tag v0.1.0.
- Allowances read before any generation: ElevenLabs starter tier, 82,288 of 90,000 credits left (60% rule: use at most 49,372). sunoapi.org: 1,955.5 credits. PanelForge: models listed, nothing generated.
- Next: Phase 1 (contracts in `src/data/types.ts` and `src/sim/types.ts`, ARCHITECTURE.md, GDD.md).
- Phases 1 and 2 done: contracts frozen (see docs/ARCHITECTURE.md), sim core with 3 starter towers and Greece's two bosses, renderer, HUD, pause, speed, win/lose, autosave and resume, headless runner and three bots (`npm run sim`). Competent bot wins about 5 of 6 on Greece Medium before any tuning.
- GDD.md is written in Phase 7 from the game as built (decision 6).
- Next: Phase 3 fan-out. Work packages: (A) 7 towers, (B/C/D) 6 worlds in pairs, (E) audio, (F) UI screens + strings, (G) meta + save, (H) tools + tests. Each lands as its own PR.
- v0.2.0 tagged and live. Owner feedback applied (decision 11).
- Phase 3 wave 1 is running as eight workers in `.worktrees/<name>` on branches `wp/<name>`: towers, world1 (Greece polish + Egypt), world2 (Aztec + Norse), world3 (China + Japan), world4 (Kanagawa), audio (engine + music generation), meta (profiles, save, shop, XP, achievements), tools (balance runner, screenshots, perf, CI, PWA, repo files). Each commits on its branch and does not push.
- To integrate a finished worker: `git merge --no-ff wp/<name>` into an integration branch, run `npm run verify`, open a PR, squash-merge. Apply any "Requests" from its report by hand.
- Wave 2 (after wave 1 is merged): interface builder (all screens, settings, Sound Test, codex, shop, tutorial, single en.ts), effects and theatre pass in `src/render/stage.ts`, then art review, balance, QA.
- Integrated wp/meta into feat/phase3 (verify passes). Remaining wave-1 branches: towers, world1-4, audio, tools.
- Integrated wp/towers into feat/phase3 (verify passes, 113 sim tests). Remaining: world1-4, audio, tools.
- TODO wave 2 theatre pass: tile-by-tile stage assemble and collapse transition (decision 14); more props are already in every world builder's brief.
- **Moved to a cloud session (28 Nov).** The build continues on branch `feat/phase3-9iue1l` (pushed). The desktop's `wp/world1-4` and `wp/tools` worktrees did not come along and are not used: those work packages were restarted here. On Linux, run browser checks with `E2E_CHROMIUM_PATH=/opt/pw-browsers/chromium`.
- Wave 2 is running as seven isolated-worktree workers: world1 (Greece polish + Egypt), world2 (Aztec + Norse), world3 (China + Japan), world4 (Kanagawa), tools (balance, screenshots, perf, CI, PWA, repo files), interface (all screens, settings, Sound Test, tutorial), theatre (block assembly and collapse, effects, `src/render/stage.ts`).
- After they merge: apply their Requests, art review, Hard balance pass (bot won 0 of 10), QA, release.
- Integrated the tools worker (verify passes): `npm run balance`, `screenshots`, `perf`, `check:pwa`, `icons`, determinism tests, CI, PWA, repo files. Greece baseline over 50 seeds: Competent bot wins 50/50 on Super Easy, Easy and Medium (8.7 min), 0/50 on Hard (dies on wave 2); Naive wins 0/50 on Medium. Hard needs a data pass in Phase 5. Stress scene draws 176 calls against a budget of 150 (sent to the theatre worker).
- Integrated world1 (verify passes): Egypt complete; Greece polished (about 55 props, skins, horned Minotaur, automaton Talos, showpiece monuments). Egypt Medium: Competent bot wins 9/10 with about 4,700 to 4,900 coins, so it is too easy to be a step up; Hard is 0/6 on both worlds. Both go to the Phase 5 balance pass. Remaining: world2, world3, world4, interface, theatre.
- Integrated world2 (verify passes): Aztec and Norse complete. Competent bot on Medium: Aztec 12/12, Norse 11/12 (measured before the Sun Prism and Bell Tower were available to it). Boss health was cut below the brief's scaling to keep them beatable and wave counts only roughly follow +12% per world: revisit both in Phase 5. Frost-immune bosses now also take no frost damage. Remaining: world3, world4, interface, theatre.
- Integrated world3 (verify passes): China and Japan complete. Competent bot on Medium with five towers: China 5/6 (about 12 min), Japan 5/6 (about 14.5 min, over the 13 min target; the spiral is 72 tiles). Boss health was cut hard to stay beatable on 300 starting coins (General x0.28, Ronin x0.32). Phase 5 must scale starting coins and wave bonus per world so boss health can go back up. Open engine requests from world3: a dedicated dread field on `Tower` (Dread overwrites `rateMul`), egg meshes on `AnimateCtx`, bot should not wait for the feared-element tower, sounds for `flinch`, `reform`, `parryStance`, `boneRise` and the tanuki. Remaining: world4, interface, theatre.
- Integrated world4 (verify passes): Kanagawa complete, so all seven worlds and fourteen bosses are in. Competent bot on Medium: 9/10 with all ten towers; Hard 0/6. Deviations for Phase 5: waves 1 to 5 are under the brief's counts and both bosses are weakened (Octopus x0.45 health, Umibozu x0.6) because 300 starting coins cannot carry 3.3x health; The Wave breaks 12 s into waves 4, 7 and 10 rather than between waves. Sent to theatre: key-lines on boss meshes, a banner for `stageEventWarn`. Remaining wave 2 workers: interface, theatre.
- Integrated the interface worker (verify passes, 16 browser tests): full screen flow, HUD, tutorial, settings, Sound Test, codex, shop, achievements. Open after merge: the title uses an SVG vignette rather than the live diorama; "Endless" on Results starts a fresh run instead of continuing the won one (needs `session.ts`); `Meta` should expose the active slot index; the renderer must honour `settings.colourBlind` and `settings.damageNumbers` (sent to theatre). Remaining wave 2 worker: theatre.
- Integrated the theatre worker (verify passes): block-by-block assembly (1.6 s) and collapse (1.35 s), batched stage (stress scene 176 to 38 draw calls), lightning, projectile models, status marks, boss and stage-event effects for every world, camera fitted to real geometry, Kanagawa key-lines on terrain, props, towers and bosses. Quitting a stage now plays the collapse before the next screen; the stage honours the damage-number and colour-blind settings. Not yet visually checked: fire effects, spells, damage numbers, leak cracks, zoom and pan during transitions; no key-lines on enemies or projectiles. **Wave 2 is fully merged: all Phase 3 content is in.**
- Next: art review of all seven worlds and fourteen bosses (known: Norse's waterfall face renders as a pale checker wall; world map cards share one island shape; title is an SVG vignette), then Phase 5 balance (scale starting coins and wave bonus per world, restore boss health and wave counts to the brief, make Hard winnable), then QA and release.
- Integrated the art review (verify passes; contact sheet in `docs/screenshots/review/`): all 35 enemy skins given signature features, Ronin and Umibozu reworked, Kanagawa's shrine taller, Norse waterfall fixed, world map cards drawn from real maps, title is a live diorama, key-lines on Kanagawa enemies and projectiles, a won run continues into endless at wave 11, settings apply live. Left for QA: Jotunn's head reads as muddled; Ink Octopus and Terracotta General faces are hidden when walking away; the boss name card covers the island centre; `kanagawa.paw` egg sits above a PATH tile (§13 forbids; data fix after the balance worker lands); meta should not count a `stagesLost` after an endless continuation. Not yet looked at: Sound Test, tutorial prompts, 1024x768, leak cracks, damage numbers, per-tier tower silhouettes. Balance worker still running.
- **Owner direction (DECISIONS 16).** Order of work from here: (1) terrain engine: paths over paths, bridges, more height, with Greece as exemplar; (2) rework the other six maps the same way; (3) second balance pass; (4) QA; (5) parallax background; (6) an eighth, impossible-geometry bonus stage; (7) final QA and release.
