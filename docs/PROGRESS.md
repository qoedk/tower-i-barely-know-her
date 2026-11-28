# Progress

A new session should read `CLAUDE.md`, this file, `docs/DECISIONS.md` and `git log --oneline -30`, then continue from the first unchecked item.

## Environment (preflight, 28 Nov 2026)
- macOS 26.4.1, arm64, 6 cores. Node 22.14.0, npm 10.9.2. ffmpeg and ffprobe present (Homebrew).
- git identity configured (name "Rob"). `gh` signed in as `qoedk`, ssh protocol.
- Keys present in `.env` (names only): `ELEVENLABS_API_KEY` (music generation + read allowance), `SUNO_API_KEY` (sunoapi.org).
- Connectors: PanelForge (images), ElevenLabs connector (creative tools), built-in browser, Claude in Chrome, Playwright (Chromium, Firefox, WebKit installed).

## Phases
- [ ] Phase 0: preflight, repo, CI, Pages, walking skeleton, tag v0.1.0
- [ ] Phase 1: ARCHITECTURE.md, frozen data contracts, GDD.md
- [ ] Phase 2: vertical slice (Greece playable end to end), tag v0.2.0
- [ ] Phase 3: fan-out (7 more towers, 6 more worlds, meta, screens, audio), tag v0.5.0
- [ ] Phase 4: art pass, tag v0.7.0
- [ ] Phase 5: balance pass, tag v0.8.0
- [ ] Phase 6: QA and hardening, tag v0.9.0
- [ ] Phase 7: release, tag v1.0.0, handover

## Log
- Phase 0 started. Scaffold, verify script, CI and deploy workflows written; `npm run verify` passes locally.
