# Changelog

All notable changes to this project are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

The Training Ground, after the owner had played it on a phone (decision 36).

### Added

- **Bosses on the march bar.** Beside the five role toggles there is a Mini-boss button and a Boss button. A
  press sends one down the road now: its own model, its own abilities, its health set by the toughness. The
  buttons take them in turn; the small arrow beside them opens a picker with all sixteen (the seven worlds'
  mini-bosses and bosses, and the Impossible Stair's pair). One at a time: while one is on the road the buttons
  say so. A boss that reaches Her simply leaves.
- **A boss's card in the Training Ground.** Point at or tap the boss, or press the **i** on its bar: what it
  shrugs off, what hurts it, and each ability in one line with its answer. Umibōzu's card says that The Wave is
  left at home, because the yard has no tide.
- **Two boss lessons.** "Meet a mini-boss": the Minotaur paws the ground, and a freeze in that moment cancels
  the charge. "Meet a boss": Talos kneels to vent, and that is when to hit him.
- **Every tower lesson now has three parts.** Part 1, "What it does", is the lesson as before and is all that
  "learned" asks for. Part 2, "Where to put it", marks tiles and stretches of road on the island and is
  finished by a measured result (road in reach, enemies under one stone, damage from the marked tile). Part 3,
  "Growing it", takes the four upgrades one at a time with the tower's numbers changing on the card, explains
  both superpowers at the fork, has you use one, and then offers "Try the other one" on the same tower.
- **Two more lessons, "Targets" and "Working together"**, on aiming one tower and several.
- The lesson list is in sections (Towers, Combinations, Bosses, Command), with three small marks beside each
  tower for its three parts. Any lesson or part can be started from there.

### Changed

- **"Clear all" is now "Clear map"**: one press removes every tower and the boss, and asks nothing.
- The march bar is two rows where it has to be (phones, and narrower desktops): roles and bosses above, toughness
  below. It stays within the room the stage already left for it, so it covers no more of the island than before.
- On a phone the tour's card is shorter: "All lessons" and "Stop the tour" are two small buttons in its corner,
  steps already done shrink to their ticks, and with a tower's sheet open the card is one line under the top bars.
- Lessons learned in v1.1 and v1.2 are still learned: the three-part lessons count part 1, exactly as before.
  The extra parts are saved beside them (no save version change).

### Fixed

- Esc on a pinned card in the Training Ground no longer also pauses the yard.

## [1.2.1] - 2026-11-29

Two complaints from the owner's first evening with v1.2.0 on a phone (decision 32).

### Changed

- **Picking a tower no longer opens its info card.** A click or tap on the tower bar only takes the tower in
  hand, in every stage. To read about a tower: hold a finger on it (about half a second), rest the mouse on it,
  press `I` for the tower in focus or in hand, or press the new **i** button beside the bar and then the tower.
  Keyboard focus alone no longer opens the card.
- **The card on a phone is a sheet above the bars** with its own close button and its own scrolling, so the
  tower bar it describes stays in reach. It goes at the next tap anywhere, at its close button, or at Esc.
- **One or Many is a switch beside the tower bar.** One (the default) puts a tower down and lets go; Many keeps
  it in hand so every tile places another. A double click, double tap or double number key still works and
  simply turns the switch to Many for as long as that tower is held. A choice made on the switch by hand is kept
  from stage to stage until the page is closed.
- **A clear island while placing.** The floating Cancel button is gone: the tower in hand shows a small cross
  (press it again to put it away), next to the tick and cross by the tile, Esc and right-click. The "Place your
  towers" banner steps aside while a tower is in hand. The padlock on a locked-in tower is replaced by the switch.
- The Training Ground's opening hint describes the new gestures.

### Fixed

- **The Vanishing Point's second body looked like a mistake.** When it parts at half health a line now says so,
  the boss bar becomes two thin bars under the one name, a screen reader is told, and the briefing for the
  Impossible Stair says what both of its bosses do. Nothing about the fight has changed.
- A tower slot no longer keeps its raised "hover" look after a tap on a touch screen.


## [1.2.0] - 2026-11-29

### Added

- **The Impossible Stair**: a bonus stage of architecture that cannot be built, off the map and outside the
  campaign. It opens once Kanagawa has been cleared on Easy or above (Super Easy is always open) and has all
  four difficulties, ten waves, two bosses and three curiosities of its own.
- **Doors**: two pairs of them. Whoever walks into a Sun door comes out of the other Sun door, and likewise
  the Moon doors. Point at a door, or put the keyboard cursor on it, to see a dotted line to its twin.
- **An endless staircase** that climbs on every side and arrives where it started, water that feeds its own
  waterfall, a stair built on a wall, and Her as a belvedere with a ladder that starts inside and ends outside.
- **New enemies and bosses**: the Tile Lizard, Faceless Pawn, Walking Door, Paper Bird and Curl-up; the
  Doorman, who carries a door of his own, and the Vanishing Point, which is in two places at half health and
  now and then turns high ground into low.
- **Its own music**: a procedural canon that keeps rising without getting anywhere, and sounds for the doors.
- Stars and best times for the bonus stage are kept on its card. They do not count towards the campaign's
  stars, XP, achievements or the twenty-one curiosities.

### Changed

- Maps may declare doors and seams (`MapDef.portals`, optional). No campaign map uses them and every campaign
  stage and the Training Ground play exactly as before.

## [1.1.0] - 2026-11-29

### Added

- **The Training Ground**: a practice island outside the campaign, reached from the title and the world map
  and offered once on first play. Enemies of all five roles march endlessly; nobody who reaches Her does any
  harm, coins never run out, and all ten towers are available. Choose who marches and how tough they are.
- **Tower and enemy cards**: point at, focus or tap a tower in the bar to see what it is for, what it is good
  against and struggles with, its range, speed and damage, and its two superpowers. In the Training Ground,
  enemies have cards too.
- **Seventeen lessons**: one per tower, then slow then strike, mind the sky, breaking armour, high ground,
  upgrades and the fork, superpowers, and selling. Each gives a reason, a suggested tile and the right
  enemies, and can be skipped, stopped or picked from a list. Progress is kept per profile.

### Fixed

- The stage canvas no longer animates its size when a stage opens, which could make the first clicks land on
  the wrong tile.

## [1.0.0] - 2026-11-29

The complete game: seven worlds, ten towers, fourteen bosses, the meta game, audio and an offline build.

### Added

- **Towers.** Seven more (Storm Spire, Sun Prism, Arcane Shrine, Bell Tower, Tide Engine, Hourglass, Crane
  Loft), bringing the roster to ten, each with four upgrades and a permanent choice between an ACTIVE and an
  ALWAYS ON superpower.
- **Worlds.** Egypt, Aztec, Norse, Ancient China, Feudal Japan and Kanagawa join Greece: seven islands with
  their own palettes, scenery, enemy skins, monument for Her, mini-boss and boss (fourteen bosses with their
  abilities and entrances), elemental affinities, and Kanagawa's stage event, The Wave.
- **Maps with height.** Bridges that carry the road over itself, loops, stairs and terraces on every map; a
  road exactly one tile wide; prop clusters inside the islands. Builder's guide in `docs/MAPS.md`.
- **Meta game.** Three profiles, stars, the Boost Shop, XP and thirty ranks, Favour with three spells and the
  Champion, a codex, Her story in seven chapters, 23 achievements, 21 hidden curiosities, endless mode that
  continues a won run, and the Purist medal.
- **Screens.** Title with a live diorama, profiles, world map drawn from the real maps, briefing, results,
  shop, codex, achievements, settings, Sound Test and credits; a seven-step tutorial on Greece; a dev panel
  on Super Easy.
- **Theatre.** Stages assemble and fall apart block by block; projectile models, lightning, status marks,
  boss and stage-event effects, three theatre levels, optional damage numbers, and a four-layer parallax sky
  for every world.
- **Audio.** Every effect synthesised in the browser, a sound family per tower in the key of the world's
  music, intensity layers, ducking, a generated music bed per world and for the menu with a procedural
  fallback, and sound captions.
- **Controls and accessibility.** Sticky placement (double-click or double-tap a tower to keep placing), a
  keyboard tile cursor with spoken announcements so the whole game can be played from the keyboard, touch
  placement with a confirm step, reduced motion, colour-blind patterns, text size, focus rings and
  accessible names throughout.
- **Saving.** Autosave at every wave boundary, Save now, Continue, backups, versioned migrations, export and
  import.
- **Installable, offline-capable build**: web manifest, icons and a service worker.
- **Tools.** Balance runner (`npm run balance`) with three bots, a tuner and a probe; screenshot runner
  (`npm run screenshots`); performance and leak check (`npm run perf`); offline check (`npm run check:pwa`);
  determinism tests that replay a bot's full command log in every world.
- **Repository.** Contributor documents, issue and pull request templates, Dependabot, a Firefox and WebKit
  job in CI, the game design document (`docs/GDD.md`) and the handover report (`docs/HANDOVER.md`).

### Changed

- **Economy.** Coins compound per world at the same rate as enemy health; the wave bonus is 60 + 20 a wave
  and bounties are about a quarter higher; every upgrade tier adds 3% range. Per-world tuning knobs live in
  `src/data/balance.ts`.
- **Difficulty.** Enemies toughen wave by wave within a stage. Brutes are faster, nearly immune to control
  and cost two lives; a mini-boss that gets through costs five. Hard starts on 360 coins with full income;
  Easy enemies have 65% health. Boss health was re-tuned for every world on the reworked maps.
- **Greece** was rebuilt twice: polished with about 55 props and showpiece bosses, then reworked with two
  bridges, three terraces and a sunken court.
- **Input.** A two-finger trackpad scroll pans instead of zooming; pinch or a wheel notch zooms.
- The stage is drawn in batches (a stress scene fell from 176 draw calls to about 40).
- Tower tests run on a frozen bench map so they no longer depend on a live world's layout.

### Fixed

- A WebGL renderer and its geometry leaked on every stage open.
- A click on the exact centre of some tiles picked a neighbouring tile.
- On a phone held sideways the Cancel button covered the confirm tick for the back rows; in portrait three
  tower slots were off screen.
- The boss name card covered the middle of the island.
- A stage started during font loading could be replaced by the title screen.
- A won run that later fell in endless counted as a lost stage.
- Esc did nothing on a menu page once Tab had run off its end.

## [0.2.0] - 2026-11-28

### Added

- The vertical slice: Greece playable from Prepare to Victory with three towers, two bosses, pause, three speeds,
  autosave and resume.
- The deterministic simulation core, the headless runner and the three bots (`npm run sim`).

## [0.1.0] - 2026-11-28

### Added

- Walking skeleton: TypeScript, Vite, three.js and Preact scaffold, `npm run verify`, CI and deployment to
  GitHub Pages.

[Unreleased]: https://github.com/qoedk/tower-i-barely-know-her/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/qoedk/tower-i-barely-know-her/compare/v0.2.0...v1.0.0
[0.2.0]: https://github.com/qoedk/tower-i-barely-know-her/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/qoedk/tower-i-barely-know-her/releases/tag/v0.1.0
