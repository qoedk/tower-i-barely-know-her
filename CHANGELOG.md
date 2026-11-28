# Changelog

All notable changes to this project are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Seven more towers, bringing the roster to ten, each with four upgrades and two superpowers.
- Synthesised sound effects, a music director and a generated music bed for every world.
- Balance runner (`npm run balance`) that plays three bots across every world, difficulty and seed in parallel and
  writes a report to `docs/balance/`.
- Screenshot runner (`npm run screenshots`), performance check (`npm run perf`) and offline check (`npm run check:pwa`).
- Installable, offline-capable build: web manifest, icons and a service worker.
- Determinism tests that replay a bot's full command log in every registered world.
- Contributor documents, issue and pull request templates, and Dependabot.

## [0.2.0] - 2026-11-28

### Added

- The vertical slice: Greece playable from Prepare to Victory with three towers, two bosses, pause, three speeds,
  autosave and resume.
- The deterministic simulation core, the headless runner and the three bots (`npm run sim`).

## [0.1.0] - 2026-11-28

### Added

- Walking skeleton: TypeScript, Vite, three.js and Preact scaffold, `npm run verify`, CI and deployment to
  GitHub Pages.

[Unreleased]: https://github.com/qoedk/tower-i-barely-know-her/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/qoedk/tower-i-barely-know-her/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/qoedk/tower-i-barely-know-her/releases/tag/v0.1.0
