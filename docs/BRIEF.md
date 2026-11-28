# Tower… I Barely Know Her!

**Build brief for Claude Code · version 1.0 · 28 November 2026**

| | |
|---|---|
| Owner | Rob. Not a developer. Will not answer questions during the build. |
| Deliverable | A complete, polished tower defence game that plays in the browser, in a public GitHub repository, deployed to GitHub Pages. |
| How | One autonomous run, starting from this file in an otherwise empty folder. |
| Repository | `tower-i-barely-know-her` (public, MIT) |
| Reference repo | https://github.com/kevintngo/cinderwatch (technique only, see §1.3) |

## Contents

0. Read this first
1. The game
2. Decisions already made
3. Scope and priorities
4. Platform and technology
5. Art direction
6. Core gameplay
7. Towers
8. Enemies and bosses
9. Worlds
10. Waves
11. Economy and difficulty
12. Progression and meta
13. Easter eggs
14. Interface and experience
15. Audio
16. Generated images (PanelForge)
17. Saving
18. Architecture and code standards
19. Repository, Git and GitHub
20. Tools, keys and fallbacks
21. How to work
22. QA and balance
23. Backlog (boxed for later)
24. Definition of Done
25. Final handover report

---

## 0. Read this first

You are the whole studio: producer, game designer, engineer, artist, sound designer and QA lead. This file is the complete specification.

**Rules of engagement**

1. Read the whole brief before you write any code.
2. Do not stop to ask the owner anything. When something is ambiguous, missing or blocked, pick the option that best serves the pillars in §1.2, record it in `docs/DECISIONS.md` (what, why, what else you considered, in two or three lines) and carry on.
3. Structure is fixed, numbers are not. The counts and shapes in this brief are requirements: 10 towers, 4 upgrades plus a forked 5th, 5 enemy roles, 14 bosses, 7 worlds, 10 waves per stage, a mini-boss on wave 5 and a boss on wave 10, 4 difficulty modes, 21 easter eggs. The stats, costs and timings are starting values that you are expected to tune with the simulator (§22).
4. After Phase 0 (§21), `main` is always green and always deployable.
5. Leave a trail. Keep `docs/PROGRESS.md` current so that a brand-new session with no memory of this one could read it and resume.
6. The spend caps in §15.5 and §16 are hard limits on the owner's money.
7. Prove things by looking and playing, not only by tests. A passing test suite on a game that looks wrong or plays badly is a failed build.
8. You cannot hear. Treat every audio decision accordingly (§15.6).
9. Anything that could trigger a permission prompt happens in Phase 0, while the owner is still at the desk (§21.2).

---

## 1. The game

### 1.1 Pitch

A calm, beautiful, slightly cheeky tower defence game. You build freely on small isometric dioramas of the ancient world, drawn in a minimalist, impossible-architecture style. Ten towers each do something different, grow visibly as you upgrade them, and end in a choice between two superpowers. The soundtrack is quiet enough to fall asleep to, and the fighting is tuned so that it sounds like part of the music.

### 1.2 Pillars

Use these to settle every judgement call.

1. **Serene to look at, satisfying to play.** If a feature makes the screen noisier without making the game better, cut the noise.
2. **Every tower earns its place.** Ten towers, ten distinct mechanics. If two towers feel alike, one of them is wrong.
3. **Theatre inside the calm.** Bosses make entrances. Enemies die with a flourish and a little stylised blood. The world stays elegant while it happens.
4. **Generous and tinkerable.** Free building, forgiving saves, a dev-grade Super Easy mode, and balance kept in data files the owner can edit.

### 1.3 References, and what to take from each

| Reference | Take | Leave |
|---|---|---|
| Bloons TD series | Free placement beside a fixed path, deep upgrade paths, instant readability, speed controls | Names, art, characters, monkeys, balloons |
| Cinderwatch (link above) | The production approach: everything generated in code, synthesised sound, deterministic tooling that drives a headless browser, one-developer scope. Read its README before you plan | Its code, look, names, fixed build pads and self-playing mode. It is MIT-licensed, but this is an original work |
| Monument Valley | The feeling: orthographic isometric dioramas, flat-shaded geometry, soft gradients, a small palette per level, impossible architecture, quiet audio | Any level, character, interface element, logo, sound or story beat. No small pale figure in a pointed hat |

Originality is a requirement. All names, art, levels, characters and audio are original. In prompts to any generative tool, describe qualities; never name a game, studio, artist or band.

### 1.4 The name, and the tone

"Her" is the Tower. In every world the thing you defend is a monument tower at the end of the path, and the game calls her "she". Lives are her resolve. You start the campaign barely knowing her; the codex reveals a little more of her each time you clear a world.

The writing is dry, warm and brief. The visuals never joke; the words may. Every defence tower has an "-er" nickname used in exactly one place, its codex entry, in the form "Archer? I barely know her." One groan per tower, nothing crude, no innuendo beyond the title's format.

Treat the seven cultures with respect: enemies and bosses are monsters, automata, restless spirits and soldiers, never gods or sacred figures. Use invented geometric glyphs, never real scripts or religious texts. Avoid costume clichés.

---

## 2. Decisions already made

These came from the owner. Do not reopen them.

| Topic | Decision |
|---|---|
| Platform | Browser, desktop-first, touch-capable, landscape-first. Keep the door open to wrapping it as an app later (§4.4). |
| Look | Real 3D with a locked isometric camera, flat-shaded, every model built in code. As close to the Monument Valley feeling as an original work can be. |
| Building | Free placement on any tile that is not path, water, cliff or scenery, snapped to the tile grid. Enemies follow fixed paths. |
| Moving architecture | Not in v1. The owner loves the idea of re-routing enemies, so design the path data to allow it later (§23). |
| Stages | 7 worlds, one map each, in this order: Greece, Egypt, Aztec, Norse, Ancient China, Feudal Japan, Kanagawa (finale). |
| Waves | 10 per stage. Mini-boss on wave 5, boss on wave 10. Endless mode unlocks afterwards. |
| Towers | 10. Start with 3 and unlock 7 by clearing worlds. Super Easy has everything unlocked and cheap. |
| Upgrades | Build, then 4 linear upgrades, then a permanent choice between two superpowers: one powerful with a cooldown, one weaker but always on. Every tier changes how the tower looks. |
| Enemies | 5 roles, re-skinned for each world, plus 2 unique, heavily themed bosses per world (a smaller one and a bigger one). |
| Strengths and weaknesses | Three damage families against armour and wards, plus one element each world shrugs off and one it fears. |
| Tone | Calm and geometric, with stylised blood and real theatre. |
| Difficulty | Super Easy (a dev and test mode), Easy, Medium, Hard. |
| Stage start | Nothing spawns until Play is pressed. Every wave is announced by a 5-second countdown. |
| Losing | Enemies reaching the end of the path. Enemies never damage towers. |
| Saving | Automatic after every wave, plus a Save button and a Pause button. Local to the browser, with export and import of a save file. |
| Meta | Stars, XP ranks, a Boost Shop, plus spells and a once-per-stage hero bought with saved-up Favour. |
| Easter eggs | 3 hidden in every world, subtle. Clicking one pays coins and XP. |
| Sound effects | All synthesised in code. One distinct sound family per tower, physical, magical and elemental alike. |
| Music | Quiet, subtle ambient beds generated with ElevenLabs, never cheesy or over-themed, with Suno as an alternate. Layered and adapted in code so that battles sound musical. |
| Generated images | PanelForge, where it beats code (§16). |
| Purpose | For fun, possibly shared with friends. No monetisation, ads, accounts or tracking. |
| Repository | Public and MIT so that GitHub Pages hosting is free. The owner can make it private later. |
| Language | English only, with every string in one file so translation is easy later. |

---

## 3. Scope and priorities

### 3.1 In scope for v1

Everything in §5 to §19: the full game loop, 10 towers with complete upgrade trees and 20 superpowers, 5 enemy roles with 7 skins each, 14 bosses, 7 worlds, 4 difficulties, Boost Shop, XP ranks, Favour spells and hero, 21 easter eggs, codex, achievements, tutorial, endless mode, settings, save system, synthesised sound effects, generated music with a procedural fallback, automated tests, CI, deployment and documentation.

### 3.2 Out of scope for v1

The moving-architecture mechanic, native app builds, cloud saves and accounts, multiplayer, online leaderboards, gamepad support, translations, a level editor, monetisation of any kind.

### 3.3 Priority order

Everything in scope must ship at a quality you would be happy to put your name on. This order governs where extra polish time goes:

1. Gameplay depth and balance
2. All 7 worlds complete and distinct
3. Visual polish
4. Audio richness

### 3.4 Cut list

Only if you truly cannot finish, cut in this order and record each cut in `docs/DECISIONS.md` and the handover report: Suno alternates, PanelForge art, per-world tension music beds, installable PWA support, per-world hero skins, achievements, endless mode.

Never cut: the 10 towers with full trees, the 5 enemy roles, the 14 bosses, the 7 worlds, the 4 difficulty modes, saving, easter eggs, per-tower sound effects, or a music bed per world (procedural if generation is unavailable).

---

## 4. Platform and technology

### 4.1 Targets

- Current Chrome, Edge, Safari (macOS and iPadOS) and Firefox. WebGL2 required, with a friendly message if it is missing.
- Mouse and keyboard first. Touch fully supported: tap, drag, pinch to zoom, two-finger pan.
- Landscape-first and responsive from 844×390 to 2560×1440. In portrait the game still works, zoomed out with pan.
- Runs from a static host. No backend and no runtime network calls other than its own static files.

### 4.2 Stack

Use the current stable release of everything at build time and pin exact versions in `package.json`. Check the official docs for anything you are unsure of; do not rely on memory for API details.

| Layer | Choice |
|---|---|
| Language | TypeScript, `strict` on |
| Build | Vite |
| 3D | three.js with `WebGLRenderer`. No game engine. |
| Interface | DOM and CSS layered over the canvas, built with Preact and signals. No canvas-drawn UI. |
| Audio | Web Audio API directly. No audio library needed. |
| Schema validation | zod, for game data and save files |
| Unit and simulation tests | Vitest |
| Browser tests | Playwright (Chromium, Firefox, WebKit) |
| Lint and format | ESLint and Prettier |
| Offline and install | `vite-plugin-pwa` |
| Fonts | Jost (SIL OFL), self-hosted through `@fontsource`. No CDN requests. |
| Runtime | Node, current LTS, pinned in `.nvmrc` |

### 4.3 Performance budgets

- 60 fps at 1080p on a 2020-era laptop with integrated graphics, with 150 enemies, 40 towers and full effects on screen.
- At most 150 draw calls in a busy scene. Use `InstancedMesh` for enemies, projectiles, particles and repeated scenery. Pool everything. No allocations in per-frame hot paths.
- Three automatic quality tiers (Low, Medium, High) chosen from a short start-up benchmark and changeable in settings: device-pixel-ratio cap, particle counts, soft shadows, bloom.
- Initial JavaScript at most 600 kB gzipped. First playable load at most 5 MB before music. Each world's music and art load lazily when the world is opened.

### 4.4 Keep it portable

The owner may want an installable app one day. So: ship as an installable, offline-capable PWA; use relative asset paths behind a configurable base; hide storage behind a `SaveBackend` interface and input behind an input-mapping layer; never assume a window size. That is enough for a later Capacitor or Tauri wrapper without rewrites.

---

## 5. Art direction

The whole game should look as if it was carved from a few blocks of coloured paper and set afloat in soft light.

### 5.1 Camera and scale

- `OrthographicCamera` in true isometric: 45° yaw, 35.264° pitch. Fixed. No rotation.
- One tile is one world unit. Elevation moves in steps of half a unit.
- Each stage is a floating diorama, an island suspended in a gradient void. The whole island fits on screen with at least a 6% margin at 16:9 and at 4:3. Zoom and pan exist for small screens but are never needed on a laptop.
- The monument tower stands at the highest point and is the tallest thing on the island.

### 5.2 Shading and colour

- Flat, three-tone shading. Each surface colour is defined once. Top faces render lighter, left-facing sides at the base tone and right-facing sides darker, at fixed ratios (work in OKLCH, roughly +8% lightness on top and −12% on the dark side). Implement it with one small custom shader that picks the tone from the world-space normal, or bake it into vertex colours. No specular highlights, no physically based materials, no texture maps on geometry beyond gradient ramps.
- Height gradient: solids darken and saturate very slightly towards their base. The underside of the island dissolves into the background colour as if into mist.
- Background: a vertical gradient of two or three stops per world, plus a few large, slow shapes (a sun disc, mountain silhouettes, slab-like clouds) drifting in parallax.
- No outlines, except in Kanagawa (§9.7).
- Shadows: soft blob contact shadows under everything that moves. One soft directional shadow at High quality only.
- Reserved signal colours: **shimmering gold `#E9C46A`** for coins and ACTIVE superpowers; **starlight `#DFF8FF`** for ALWAYS-ON superpowers; **bright vermilion `#D7263D`** for blood, damage and danger. Nothing else that moves or can be clicked uses them. Scenery may use warm ochres and deep reds, but always darker or duller than these and never animated.
- At most six hues on screen from the world itself. No pure black, and pure white only as a highlight.

### 5.3 Shape language

- Boxes, prisms, cylinders, cones, arches, stairs and domes. Minimal chamfers. No noisy detail. Silhouette first.
- Trees are stacked cones or spheres. Water is a flat plane with two-tone animated bands and occasional white highlight strips. Waterfalls are stepped pale ribbons.
- Every world has at least one piece of impossible architecture as decoration: an endless staircase, a waterfall that feeds itself, a bridge joining levels that should not meet.
- Build all geometry procedurally from small, well-named builder functions (`makeStairs`, `makeArch`, `makeDome`, `makeColonnade`), merged per material for few draw calls.

### 5.4 Motion

Slow and eased. Flags sway, water drifts, floating blocks bob by a few centimetres, birds cross the sky. Nothing jitters or flickers. Camera shake never exceeds 4 px. All of it respects the reduced-motion setting.

### 5.5 Characters

- Enemies and the hero are small faceless figurines of 6 to 12 primitives, instanced, with a procedural walk (bob, lean, leg swing).
- The five roles must be distinguishable by shape alone, in greyscale, at a glance: the **Runner** is small and leans forward; the **Soldier** stands upright with a spear; the **Shieldbearer** is wide behind a large disc or slab; the **Flyer** has wings and hovers above its own shadow; the **Brute** is twice the size and blocky.
- World skins change the palette, the headgear and the prop, never the silhouette class.
- Bosses are three to five times enemy size, articulated from 6 to 20 parts, each with a signature idle and a signature attack animation.

### 5.6 How towers grow

Every tier must be recognisable from the silhouette alone.

| Tier | What changes |
|---|---|
| Built | The base form |
| Upgrade 1 | One functional detail is added |
| Upgrade 2 | A second storey or second major element |
| Upgrade 3 | A banner or crest in the world's accent colour, and a new idle animation |
| Upgrade 4 | A luminous element (rune ring, halo, glowing core) and a more ornate crown |
| Superpower, ACTIVE | Gold-leaf trim on the edges, slowly falling gold motes, a glint that sweeps across the tower every few seconds, and a gold ring on the ground that fills clockwise as the cooldown recharges |
| Superpower, ALWAYS ON | A soft aurora halo in the tower's element colour, orbiting starlight motes and a slowly turning sigil on the ground |

The two superpower looks must be distinguishable in a 64 px thumbnail. Per-tower details are in §7. In each world towers keep their shape and take that world's palette plus one small cultural trim (roof profile, banner shape, finial).

### 5.7 Theatre and blood

The owner wants a bit of blood and drama without losing the calm. Think paper-cut theatre and ink on a woodblock print.

- **Hit:** a few vermilion tetrahedra flick away in the direction of the blow and fall.
- **Death:** the figure breaks into its primitives, which tumble and fade over 0.6 s. A burst of 6 to 14 flat vermilion ribbons arcs out. A flat ink stain lands on the tile, soaks in and fades over 8 s. Pool the stains, cap at 60.
- **By role:** the Runner pops like paper. The Soldier drops to its knees first. The Shieldbearer's shield spins away and clatters off the edge of the island. The Flyer spirals down trailing a ribbon. The Brute topples and the screen shifts by 2 px.
- **Mini-boss entrance (1.5 s):** music ducks 6 dB, a name card with a one-line epithet slides in, one gong, and the path tiles ripple outward from the entrance.
- **Boss entrance (3 s):** the sky darkens by one gradient stop, the camera eases 6% closer and back, a soft curtain-like vignette closes in, name card and epithet, the boss strikes its signature pose and the soundtrack gains its drone layer.
- **Boss death (about 4 s, skippable):** time slows to 0.3× for 1.2 s, glowing seams spread across the body, it breaks into blocks that tumble off the island into the void, a huge ink bloom spreads, petals in the world's accent colour fall for 5 s, the sky clears and a single bell rings.
- **A leak:** when an enemy reaches Her, her windows flash vermilion. Cracks appear on her base at 75%, 50% and 25% lives.
- **Setting:** Theatre is Full (default), Petals (same choreography with pastel petals instead of red ink) or Minimal. Reduced motion disables the slow motion, the zoom and the shake.

### 5.8 Interface style

- Type: Jost at weights 300, 400 and 500. Headings in light capitals with generous letter-spacing. Tabular numerals. Body text never below 13 px.
- Panels: off-white `#FAF7F2` at 92% opacity, 14 px corners, hairline borders in ink `#2B2B33` at 12% opacity, a soft shadow.
- Icons: one original set of about 40 single-weight line icons as inline SVG.
- Buttons: pills. Primary is ink with off-white text. Gold appears only on coin values and the Unleash button.
- Every hit target at least 44 px. Transitions 150 to 250 ms, ease-out.
- The interface stays out of the way: thin, quiet, at the edges.

### 5.9 The look test

Use this checklist in every visual review (§22.5). A screenshot passes only if every line is true.

1. The stage reads as one calm composition at 320 px wide.
2. No more than six world hues, no pure black, no stray pure white.
3. Three-tone flat shading on every solid. Nothing looks physically lit or glossy.
4. The five enemy roles are distinguishable in greyscale.
5. The path reads at a glance, and buildable tiles are clear while placing.
6. The monument is the tallest and most ornate object, and the eye lands on her.
7. There is at least one impossible-architecture flourish.
8. Each tower's tier is readable from its silhouette, and ACTIVE versus ALWAYS ON is readable at 64 px.
9. Shimmering gold appears only on coins and ACTIVE powers. Bright vermilion appears only on blood and danger.
10. Interface text has at least 4.5:1 contrast, and nothing overlaps or clips at 1280×720, 1024×768 or 844×390.
11. Nothing resembles a specific level or character from an existing game.
12. Motion is slow and eased. Nothing flickers.

---

## 6. Core gameplay

### 6.1 The loop

Choose a world, choose a difficulty, build, press Play, survive ten waves, defeat the boss, collect stars, XP and unlocks, spend stars in the Boost Shop, move on.

### 6.2 Stage flow

1. **Briefing.** A card shows the world, what it shrugs off and what it fears (§6.7), the enemy line-up, the difficulty picker with earned medals, and active boosts.
2. **Prepare.** The camera settles and the simulation is paused. A banner reads "Place your towers. Press Play when you're ready." There is no time limit. Anything sold in this state is refunded in full.
3. **Play.** Pressing Play starts a visible **5-second countdown** with one woodblock tick per second and a preview of the incoming enemies at the entrance. Building continues during it.
4. **Wave.** Enemies spawn from the wave script.
5. **Wave cleared.** When every spawned enemy is dead or has leaked: pay the wave bonus, autosave, chime. An 8-second intermission follows, and its last 5 seconds are the countdown for the next wave. A "Send next wave" button skips the wait and pays 3 coins per second skipped. If the "auto-start waves" setting is off, the game waits for Play instead.
6. **Wave 5** opens with the mini-boss entrance. **Wave 10** opens with the boss entrance.
7. **Victory** when wave 10 is cleared. **Defeat** when lives reach zero.
8. **Pause** at any time, with Space or the button. The pause menu offers Resume, Save now, Restart stage, Settings and Quit to map. Building while paused is allowed on Super Easy, Easy and Medium, not on Hard.
9. **Speed:** 1×, 2× and 3×, remembered per profile.

### 6.3 Map and placement

- Maps are tile grids of roughly 22×14 (each world may vary between 18 and 26 wide, 12 and 16 deep). Tile types: `PATH`, `BUILD`, `HIGH` (buildable high ground: +15% range), `WATER`, `BLOCKED`, `SCENERY`, `ENTRANCE`, `MONUMENT`. Elevation runs from 0 to 4 in half steps, and paths climb stairs and ramps.
- At least 45% of tiles that are neither path nor water are buildable, and each map has at least 6 `HIGH` tiles, so there are real choices and a few prized spots.
- Footprints are 1×1, except the Catapult and the Tide Engine at 2×2.
- **Mouse:** pick a tower (click or keys 1 to 0). A ghost follows the cursor with its range ring. Valid tiles tint softly; invalid tiles show a vermilion hatch. Click to place, Shift-click to keep placing, right-click or Esc to cancel.
- **Touch:** tap a tower, tap a tile, and a ghost appears with confirm and cancel buttons. Drag to adjust, then confirm.
- **Occlusion:** anything taller than 1.5 units that hides the hovered tile fades to 25% opacity while the player is hovering or placing. Scenery must never make a buildable tile unreachable. Add an automated check for it.
- **Selecting** a tower opens its panel: stats, targeting mode, the next upgrade with a preview, sell value, and the superpower.
- **Selling** is instant. The refund is the difficulty's sell rate times everything spent on that tower, or 100% if it is sold in the same pause between waves in which it was placed and has not yet fired.
- **Path data.** Model paths as a directed graph of waypoints (tile, elevation) and edges (length), with named routes from each entrance to the monument. Ground enemies follow a route. Flyers follow an air route, a gentle curve over the map that ignores terrain. Store each enemy's progress as distance along its route, which makes knockback, rewind and "furthest along" trivial. Edges must be able to switch on and off at runtime, although v1 never does it (§23).
- Author each map as a readable data file (ASCII layers for terrain, elevation and path, plus a scenery list). Validate on load and in tests: paths are continuous from entrance to monument, the buildable ratio holds, and no buildable tile is permanently occluded.

### 6.4 Combat

- A fixed-timestep simulation at 60 Hz, separate from rendering and fully deterministic for a given seed and input log.
- Targeting modes per tower, remembered: First (default), Last, Strongest, Weakest, Nearest.
- Arrows, stones, orbs and cranes are simulated projectiles with travel time. Beams, pulses and lightning are instant.
- Damage = base × family against defence (§6.5) × world affinity (§6.7) × status multipliers (§6.6) × boosts, with a minimum of 1.
- Health bars are thin and appear only after the first hit. Bosses get a named bar at the top of the screen.
- Floating damage numbers are off by default and available in settings.

### 6.5 Damage families and defences

| | No defence | Armour | Ward |
|---|---|---|---|
| **Physical** (Archer, Catapult, Crane Loft) | ×1 | ×0.5 | ×1.5 |
| **Elemental** (Frost, Storm, Sun, Tide) | ×1 | ×1 | ×1 |
| **Arcane** (Arcane Shrine, Hourglass) | ×1 | ×1.5 | ×0.5 |

Physical breaks wards, Arcane breaks armour, and Elemental is the dependable middle that each world's affinity pushes up or down. Show the defence as a small icon beside the health bar, and show a green or red arrow on each tower button when the current world or target favours or resists it. Never rely on colour alone.

### 6.6 Status effects

| Status | Source | Effect |
|---|---|---|
| Slow | Frost, Tide, Hourglass | Reduced speed. Slows multiply together, capped at 75% in total (50% for bosses). |
| Frozen | Frost | Cannot move. The target is also **Brittle**: Physical damage ×1.5. A second freeze within 6 s lasts half as long. |
| Burn | Sun | Damage over time. Reapplying refreshes it. |
| Soaked | Tide | Storm damage ×1.5. |
| Shocked | Storm | A chance of a brief stun. |
| Sundered | Arcane | Armour, and later Ward, are removed for the duration. |
| Marked | Crane Loft | Takes +15% damage from everything. |
| Bleed | Crane Loft | Physical damage over time. |
| Dazed | Hourglass | 40% slow for a moment after a rewind. |
| Hexed | Arcane | Explodes on death. |

The three combinations to teach in the tutorial and the codex: **Soaked then Storm**, **Frozen then Physical**, **Marked then everything**.

Resistance to control: knockback distance, rewind distance and freeze or stun duration are cut by 50% on Brutes, 75% on mini-bosses and 90% on bosses, unless a boss's own entry says otherwise.

### 6.7 What each world shrugs off and fears

One element is resisted (damage and effect duration ×0.6) and one is feared (×1.4) in each world. It appears on the briefing card and as arrows on the tower buttons.

| World | Shrugs off | Fears |
|---|---|---|
| Greece | nothing | nothing |
| Egypt | Sun | Tide |
| Aztec | Tide | Frost |
| Norse | Frost | Sun |
| Ancient China | Storm | Tide |
| Feudal Japan | Sun | Frost |
| Kanagawa | Tide | Storm |

### 6.8 Lives and losing

Each enemy that reaches Her removes lives equal to its life cost (§8.1). At zero lives the stage is lost. A boss that reaches Her ends the stage at once, except on Super Easy where it costs 25 lives. Enemies never attack, damage or destroy towers. Bosses may briefly disable towers as described in §9.

---

## 7. Towers

### 7.0 Rules shared by every tower

- **Prices.** The four upgrades cost 0.6×, 0.9×, 1.4× and 2× the build price. Either superpower costs 3.5×. All rounded to the nearest 5. The tables below already apply this.
- **"Air"** means the tower can hit Flyers.
- **High ground** adds 15% range. A Tide Engine built beside water works 15% faster.
- **The fifth upgrade is a fork.** The player sees two cards side by side: the ACTIVE power in gold and the ALWAYS-ON power in starlight, each with a looping preview. The choice is permanent for that tower. Sell and rebuild to change it.
- **Using an ACTIVE power.** When the gold ring is full the tower pulses gently. Select the tower and press Unleash, or press Q. Powers marked "aimed" then ask for a target. The cooldown starts on use and keeps running between waves. Each tower has an optional auto-cast toggle, off by default, which fires when at least five enemies would be affected.
- **Nicknames** are for the codex joke only (§1.4).
- All ranges are in tiles and all times in seconds.

### 7.1 Archer

Nickname "Archer" · Physical · ground and air · 1×1 · **100 coins**

Fast, reliable single-target fire. 10 damage every 0.6 s, range 3.5. A slender watchtower with one bow arm.

| Tier | Name | Cost | Effect | Adds to the look |
|---|---|---|---|---|
| 1 | Fletching | 60 | +25% damage, faster arrows | A quiver rack on the roof |
| 2 | Twin Nock | 90 | Fires two arrows. The second deals 60% and may pick a second target | A second bow arm |
| 3 | Eagle Eye | 140 | +1 range. 15% of shots deal ×2.5 | A taller cap and a pennant |
| 4 | Bodkin Points | 200 | +30% damage. Ignores half of Armour's reduction | Accent-coloured fletching and a glowing bowstring |
| 5 ACTIVE | Arrowstorm | 350 | Aimed, anywhere on the map: 40 arrows of 60 damage rain on a 2.5-tile circle over 6 s. Cooldown 45 s | Gold |
| 5 ALWAYS ON | Ricochet | 350 | Every arrow bounces to 2 more enemies at 70%. +20% attack speed | Starlight |

### 7.2 Catapult

Nickname "Hurler" · Physical · ground only · 2×2 · **180 coins**

Slow splash against crowds. 45 damage in a 1.2 radius every 2.4 s, range 5, cannot hit anything closer than 1.5. A squat stone base with a throwing arm.

| Tier | Name | Cost | Effect | Adds to the look |
|---|---|---|---|---|
| 1 | Counterweight | 110 | +30% damage | A heavier counterweight block |
| 2 | Scatter Shot | 160 | Each impact throws 3 fragments around it for 40% each | A three-cup sling |
| 3 | Long Arm | 250 | +1.5 range, 15% faster | A longer, braced arm |
| 4 | Quake Stones | 360 | +25% blast radius. Impacts stun for 0.5 s | A rumbling stone ring and dust |
| 5 ACTIVE | Mountainfall | 630 | Aimed at a path tile within 10: a colossal boulder lands and rolls 8 tiles back towards the entrance, dealing 300 and a 1 s stun to everything it crosses. Cooldown 60 s | Gold |
| 5 ALWAYS ON | Rubble Fields | 630 | Every impact leaves rubble on the path for 4 s: 35% slow and 15 damage a second | Starlight |

### 7.3 Frost Obelisk

Nickname "Freezer" · Elemental (Frost) · ground and air · 1×1 · **140 coins**

Area control. A pulse every 1.5 s to everything within 2.8: 6 damage and a 30% slow for 2 s. A pale obelisk with a floating shard.

| Tier | Name | Cost | Effect | Adds to the look |
|---|---|---|---|---|
| 1 | Rime | 85 | Slow rises to 40% | A frost ring on the ground |
| 2 | Deep Chill | 125 | Pulse damage 14. Chilled enemies take +10% damage | Two orbiting shards |
| 3 | Glacier | 195 | Range 3.6. Slow lasts 3 s | A taller, crystalline crown |
| 4 | Flash Freeze | 280 | Every fourth pulse freezes everything in range for 1.2 s | Gentle snowfall and a pulsing inner light |
| 5 ACTIVE | Absolute Zero | 490 | Freezes every enemy on the map for 5 s (bosses 2 s, flat). Cooldown 70 s | Gold |
| 5 ALWAYS ON | Permafrost | 490 | Path tiles in range are permanently iced: 55% slow and 12 damage a second to anything on them | Starlight |

### 7.4 Storm Spire

Nickname "Zapper" · Elemental (Storm) · ground and air · 1×1 · **220 coins**

Chain lightning. 28 damage every 1.3 s, jumping to 3 targets and losing 25% per jump, range 3.8. A thin copper spire topped with an orb.

| Tier | Name | Cost | Effect | Adds to the look |
|---|---|---|---|---|
| 1 | Conductor | 130 | Chains to 5 targets | A second coil ring |
| 2 | Overcharge | 200 | +35% damage | A brighter, crackling orb |
| 3 | Static Field | 310 | +0.6 range. Struck enemies are Shocked: a 20% chance of a 0.4 s stun | Three floating conductor rods |
| 4 | Forked | 440 | Each cast throws two separate chains | Twin prongs that arc to each other |
| 5 ACTIVE | Heaven's Verdict | 770 | Over 3 s, bolts strike the 12 strongest enemies on the map for 400 each. A boss takes 1,200. Cooldown 60 s | Gold |
| 5 ALWAYS ON | Living Current | 770 | Every enemy that enters range is zapped for 25, once every 2 s per enemy. Chains no longer weaken as they jump | Starlight |

### 7.5 Sun Prism

Nickname "Burner" · Elemental (Sun) · ground and air · 1×1 · **240 coins**

A beam that punishes anything that stays in it. Continuous damage on one target, ramping from 20 to 80 a second over 3 s, plus Burn (5 a second for 3 s). Range 4. A tripod cradling a glass prism.

| Tier | Name | Cost | Effect | Adds to the look |
|---|---|---|---|---|
| 1 | Polished Facets | 145 | Ramps 30% faster | Sharper facets and more glints |
| 2 | Refraction | 215 | Splits to a second target at 50% | A second, smaller prism |
| 3 | Kindle | 335 | Burn deals 15 a second and jumps to a neighbour when its target dies | A ring of embers |
| 4 | Solar Lens | 480 | Ramps up to 180 a second. +0.8 range | A large lens disc that tracks the sun |
| 5 ACTIVE | Supernova | 840 | Over 6 s a beam sweeps the whole path once: 500 damage and Burn (40 a second for 5 s) to every enemy on it. Cooldown 75 s | Gold |
| 5 ALWAYS ON | Daybreak | 840 | The beam keeps its ramp when it changes target, and everything in range burns for 25 a second | Starlight |

### 7.6 Arcane Shrine

Nickname "Conjurer" · Arcane · ground and air · 1×1 · **200 coins**

Heavy bolts that strip defences. 60 damage every 1.8 s, range 4.2. Each hit Sunders the target, removing its Armour for 4 s. A small open pavilion sheltering a floating glyph cube.

| Tier | Name | Cost | Effect | Adds to the look |
|---|---|---|---|---|
| 1 | Glyphs | 120 | +25% damage | A ring of glyphs |
| 2 | Unravel | 180 | Sunder lasts 8 s and removes Ward as well | A second cube |
| 3 | Seeker Orbs | 280 | Bolts home in and pierce through 2 enemies | Orbiting orbs |
| 4 | Hex | 400 | Struck enemies are Hexed: on death they burst for 20% of their maximum health as Arcane splash, radius 1 | A violet flame and a geometric eye |
| 5 ACTIVE | Unmaking | 700 | The 6 strongest non-boss enemies in range dissolve at once. A boss in range loses 12% of its maximum health instead. Cooldown 75 s | Gold |
| 5 ALWAYS ON | Open Eye | 700 | Every enemy in range is permanently Sundered and takes +15% damage from all sources | Starlight |

### 7.7 Bell Tower

Nickname "Ringer" · Support, deals no damage · 1×1 · **160 coins**

Makes neighbours better and earns money. Towers within 2.5 attack 10% faster. Pays 10 coins each time a wave is cleared. A belfry with a single bell.

| Tier | Name | Cost | Effect | Adds to the look |
|---|---|---|---|---|
| 1 | Bronze Voice | 95 | Aura grants +15% attack speed | A larger, burnished bell |
| 2 | Tithe | 145 | Pays 20 coins per wave | An offering bowl with coins |
| 3 | Resonance | 225 | Aura radius 3.2. The aura also grants +10% range | Three small bells |
| 4 | Toll | 320 | Every 12 s it tolls: enemies in the aura are stunned for 0.6 s, and each tower in the aura makes its next hit a ×2 critical | A great swinging bell with visible sound rings |
| 5 ACTIVE | Grand Peal | 560 | For 8 s every tower on the map attacks twice as fast and every cooldown ticks twice as fast. Cooldown 90 s | Gold |
| 5 ALWAYS ON | Harmony | 560 | Aura grants +30% attack speed and +15% damage. Pays 40 coins per wave | Starlight |

Auras from several Bell Towers do not stack; the strongest applies. Wave payments count from at most three Bell Towers.

### 7.8 Tide Engine

Nickname "Washer" · Elemental (Tide) · ground only · 2×2 · **260 coins**

Pushes enemies back and washes the weak off the road. Every 6 s a wave rolls down the path within range 3.5: 25 damage, enemies pushed back 2 tiles and Soaked for 4 s. Runners below 30% health are swept off the road and die, paying their bounty. A stone basin with a water wheel.

| Tier | Name | Cost | Effect | Adds to the look |
|---|---|---|---|---|
| 1 | Sluice Gates | 155 | Every 5 s. Pushback 2.5 | Sluice gates |
| 2 | Undertow | 235 | Soaked lasts 7 s and also slows by 20% | A bigger wheel and foam |
| 3 | Breaker | 365 | 60 damage. Sweeps away any enemy below 35% health, except Brutes and bosses | A wave-crest ornament |
| 4 | Twin Channels | 520 | Two waves per cycle on two stretches of path. Pushback 3 | Twin spouts |
| 5 ACTIVE | Tsunami | 910 | A wall of water sweeps the whole path from Her back to the entrance. Ground enemies are carried back up to 8 tiles (Brutes 3, bosses 1.5), take 250 and are Soaked. Cooldown 90 s | Gold |
| 5 ALWAYS ON | High Tide | 910 | Path within range is permanently flooded. Ground enemies there move 30% slower and stay Soaked. Any enemy below half health that has spent 4 s in the flood is swept away, except Brutes and bosses | Starlight |

### 7.9 Hourglass

Nickname "Timer" · Arcane · ground and air · 1×1 · **280 coins**

Sends the leader back. Every 5 s it rewinds the enemy furthest along within range 3.2 by 3 tiles and deals 20 damage. A frame holding an hourglass with real falling sand.

| Tier | Name | Cost | Effect | Adds to the look |
|---|---|---|---|---|
| 1 | Fine Sand | 170 | Every 4 s | A glittering sand stream |
| 2 | Déjà Vu | 250 | Rewound enemies are Dazed: 40% slow for 2 s | A ghostly after-image of the glass |
| 3 | Double Glass | 390 | Rewinds 2 enemies per cast, by 4 tiles | A second glass |
| 4 | Entropy | 560 | Rewound enemies also lose 12% of their current health (bosses 3%) | Sand that flows upward |
| 5 ACTIVE | Yesterday | 980 | Every enemy on the map returns to where it stood 6 s ago (bosses 3 s). Damage already dealt stays dealt. Cooldown 100 s | Gold |
| 5 ALWAYS ON | Slow Hour | 980 | Enemies in range move at 70% speed. Towers within range attack and recharge 15% faster | Starlight |

Keep a rolling 6-second buffer of route distance for every enemy to support Yesterday.

### 7.10 Crane Loft

Nickname "Folder" · Physical · ground and air, Flyers first · 1×1 · **190 coins**

Homing paper cranes, the anti-air specialist. Houses 3 cranes. Each seeks an enemy within 5 tiles, dives for 18 damage (double against Flyers), Marks it for 3 s, returns and relaunches after 2.5 s. A tiered loft with paper cranes perched on its eaves.

| Tier | Name | Cost | Effect | Adds to the look |
|---|---|---|---|---|
| 1 | Sharper Folds | 115 | +30% damage | Larger, crisper cranes |
| 2 | Flock | 170 | 5 cranes | More perches |
| 3 | Paper Cuts | 265 | Hits cause Bleed: 10 a second for 3 s. Mark lasts 6 s | Accent-edged wings |
| 4 | A Thousand Wings | 380 | 8 cranes. Range 6.5 | A mobile of cranes circling the roof |
| 5 ACTIVE | Murmuration | 665 | For 8 s a hundred cranes swarm every enemy on the map: about 40 damage a second each, double for Flyers, and all are Marked. Cooldown 70 s | Gold |
| 5 ALWAYS ON | Paper Wards | 665 | Two great cranes circle Her for good, sharing 60 damage a second among enemies within 3 tiles of her. Every Flyer on the map is permanently Marked | Starlight |

### 7.11 Unlock order

| When | Towers available |
|---|---|
| From the start | Archer, Catapult, Frost Obelisk |
| Clear Greece | + Storm Spire, Tide Engine |
| Clear Egypt | + Sun Prism, Bell Tower |
| Clear Aztec | + Arcane Shrine, Crane Loft |
| Clear Norse | + Hourglass |

A clear on Easy, Medium or Hard counts. Each unlock gets a short reveal on the victory screen. This order means the tower a world fears is always available before the player reaches it.

---

## 8. Enemies and bosses

### 8.1 The five roles

Values are for Greece on Medium.

| Role | Health | Speed (tiles/s) | Defence | Bounty | Life cost | Notes |
|---|---|---|---|---|---|---|
| Runner | 30 | 2.4 | none | 5 | 1 | Arrives in swarms |
| Soldier | 70 | 1.4 | none | 8 | 1 | The baseline |
| Shieldbearer | 140 | 1.1 | Armour | 14 | 2 | Sunder removes the armour |
| Flyer | 55 | 1.9 | Ward | 10 | 1 | Follows the air route. Only towers marked "air" can hit it |
| Brute | 480 | 0.7 | none | 35 | 4 | Halves control effects |
| Mini-boss | 2,200 | 0.8 | per boss | 150 | 10 | Wave 5 |
| Boss | 7,500 | 0.6 | per boss | 400 | all | Wave 10 |

### 8.2 Scaling

- Health ×1.22 for each world after Greece, compounding (Kanagawa is about ×3.3).
- Speed +2% per world. Bounty +10% per world.
- Difficulty multipliers from §11 apply on top.

### 8.3 Boss rules

- Build one general ability system and script all 14 bosses with it: timers, auras, summons, tower debuffs, route jumps, and phases triggered by health.
- Every ability is telegraphed for at least 1 s with a visible wind-up and a sound cue.
- Bosses pressure the player; they never wipe the defence. Tower disables are short, and where §9 says so the player can clear them with a tap.
- The boss bar shows name, epithet and phase markers.
- Each boss appears in the codex after the first encounter, with its counters.
- The boss's escort and phases are part of the wave script (§10).

---

## 9. Worlds

Each world is one handcrafted map with its own palette, architecture, monument, enemy skins, two bosses, music and three easter eggs. The epithets are the one-line captions for the entrance cards.

### 9.1 Greece: The Marble Isles

| | |
|---|---|
| Setting | White marble and pale sand islands on an Aegean gradient. Colonnades, a stepped amphitheatre, terracotta roofs, cobalt domes, olive trees. An endless staircase wraps the cliff. |
| Palette | marble `#F4EFE6`, sand `#E8C9A0`, Aegean `#2E7F9F`, deep sea `#1B4965`, terracotta `#C8623F`, cobalt `#3A5BA0` |
| Path | One long S-curve from a pier, up the amphitheatre steps and around a colonnade to Her. A raised terrace of HIGH tiles sits inside the curve. This is the teaching map. |
| Her | A round marble lighthouse-tower with a beacon |
| Skins | Runner: Satyrling. Soldier: Hoplite Shade. Shieldbearer: Bronze Aspis. Flyer: Harpy. Brute: Cyclops Hauler. |
| Mini-boss | **The Minotaur of the Ninth Stair.** "He has never once used the handrail." Every 10 s he paws the ground for 1.2 s, then sprints 3 tiles ignoring slows. A freeze, stun or knockback during the wind-up cancels the charge. |
| Boss | **Talos, the Bronze Tide.** "Built to guard an island. Nobody told him which." Armoured. Every 12 s he kneels to vent heat for 3 s and takes double damage. At half health his bronze glows: he sheds his Armour and moves 25% faster. |
| Shrugs off / fears | Nothing |
| Music | A lyre, a soft reed pipe far off, a frame drum like a heartbeat, sea swell. D Dorian, about 66 BPM. |
| Easter eggs | A small owl in the olive branches that blinks now and then. A toy wooden horse on wheels half hidden behind a column. One amphora in a row whose painted fish swims a lap around the pot every so often. |
| Clearing it unlocks | Storm Spire and Tide Engine |

### 9.2 Egypt: The Gilded Delta

| | |
|---|---|
| Setting | Sandstone causeways beside a turquoise river at dusk. Pylons, obelisks, date palms, a stepped quay. A canal that runs in a closed loop, uphill all the way. |
| Palette | sand `#E6C388`, ochre `#C98F4B`, river `#2A9D8F`, deep teal `#264653`, coral `#E07A5F`, dusk violet `#5B3E8A` |
| Path | Along the river bank, over a bridge, then a zigzag causeway up to Her. The river splits the build area in two, and several BUILD tiles sit beside water. |
| Her | An obelisk-tower with a bright capstone |
| Skins | Runner: Scarab Skitter. Soldier: Tomb Guard. Shieldbearer: Gilded Sentinel. Flyer: Dust Falcon. Brute: Crocolith, a stone crocodile. |
| Mini-boss | **The Unravelled Vizier.** "Forty centuries of paperwork, and still filing." At 60% and 30% health his wrappings unwind and release 6 Scarab Skitters. |
| Boss | **The Sphinx of Ash.** "She does not ask twice." Warded. Every 20 s she poses a riddle: the 3 towers that have dealt the most damage are Silenced for 4 s, bound in ribbons of sand. Tapping a silenced tower frees it at once. |
| Shrugs off / fears | Shrugs off Sun. Fears Tide. |
| Music | A long-necked lute, an end-blown reed flute, a sistrum shimmer, a low frame drum. An E Phrygian drone, about 60 BPM. Hot, still and shimmering, with none of the snake-charmer clichés. |
| Easter eggs | One cat statue in a row of identical cat statues flicks its tail. A tiny scarab rolls a bright ball along the top of a wall. In a wall of invented glyphs, one glyph is plainly a tiny defence tower. |
| Clearing it unlocks | Sun Prism and Bell Tower |

### 9.3 Aztec: The Floating Gardens

| | |
|---|---|
| Setting | A lake city of causeways and floating garden plots under jungle mist. A twin-stair temple, canals, canoes, maize and marigolds. A canal waterfall that pours back into its own source. |
| Palette | jade `#1F7A6C`, deep lake `#0B3C49`, marigold `#F28F3B`, cochineal `#B23A48`, obsidian `#2B2D42`, leaf `#A7C957` |
| Path | Two entrances, the north and west causeways, meet at a plaza and climb the temple stair to Her. The build area is a scatter of garden islands, so space is tight and every tile matters. |
| Her | A stepped temple-tower with a twin stair |
| Skins | Runner: Axolotl Dart. Soldier: Obsidian Blade. Shieldbearer: Feather Shield. Flyer: Quetzal Wisp. Brute: Stone Jaguar. |
| Mini-boss | **The Eagle Captain.** "Morale is high. Suspiciously high." Every 12 s a rallying cry gives enemies within 3 tiles +30% speed for 4 s. |
| Boss | **The Jaguar Colossus.** "A statue with somewhere to be." Armoured. Every 15 s it crouches for 1.5 s, then leaps 2.5 tiles forward along the route. A knockback, rewind or freeze during the crouch cancels the leap. Its roar on landing clears slows from enemies within 3 tiles. |
| Shrugs off / fears | Shrugs off Tide. Fears Frost. |
| Music | Clay flutes and ocarinas, a log drum played softly, seed shakers, rain and water. A minor pentatonic, about 72 BPM. Humid, close and mysterious, with no war drums. |
| Easter eggs | A pink axolotl peeks out from under a garden plot for three seconds at a time. One cacao pod hides among the maize. A carved stone disc of invented concentric patterns has one ring turned the wrong way; clicking it turns it true. |
| Clearing it unlocks | Arcane Shrine and Crane Loft |

### 9.4 Norse: The Frostfjord

| | |
|---|---|
| Setting | A dark fjord under an aurora. Snow terraces, a timber stave tower, a longship at the pier, rune stones, pines. A rope bridge that crosses over the path it came from at an angle that cannot work. |
| Palette | night `#0D1B2A`, fjord `#1B3A4B`, ice `#A9D6E5`, snow `#F1F4F6`, aurora violet `#7B2CBF`, aurora green `#2EC4B6` |
| Path | From the longship landing, switchbacks up the cliff, across the rope bridge and around a frozen tarn to Her. One long route that passes itself twice, so a well-placed tower covers two stretches. |
| Her | A tall timber stave tower with abstract carved finials |
| Skins | Runner: Rime Wolf. Soldier: Draugr Raider. Shieldbearer: Shieldwall Draugr. Flyer: Raven Shade. Brute: Mountain Troll. |
| Mini-boss | **The Draugr Jarl.** "Dead, and still chairing the meeting." Every 10 s, Shield Wall: enemies within 3 tiles gain Armour for 4 s. |
| Boss | **Hrímkaldr, the Frost Jötunn.** "Winter, with opinions." Immune to Frost. Every 18 s, Blizzard: towers within 3 tiles of him freeze solid for 3 s. Tapping a frozen tower thaws it. Sun Prisms cannot be frozen and thaw towers within 2 tiles of themselves. |
| Shrugs off / fears | Shrugs off Frost. Fears Sun. |
| Music | A bowed lyre drone, a distant horn call, a soft frame drum, wind. D Aeolian, about 58 BPM. Cold, vast and quiet, with no chanting. |
| Easter eggs | A troll-shaped boulder opens its eyes when the aurora brightens. A puffin sits, unbothered, among the ravens. A rune stone's invented runes form a small smiling face. |
| Clearing it unlocks | Hourglass |

### 9.5 Ancient China: The Mist Terraces

| | |
|---|---|
| Setting | Karst peaks in mist, terraced paddies like stacked mirrors, a zigzag bridge, a moon gate, a lacquered pavilion, paper lanterns. A stream runs along every terrace and somehow ends above where it began. |
| Palette | mist `#E9F1EC`, celadon `#9DBFAF`, pine `#2F5D50`, lacquer `#A4161A`, ink `#2A2A2E`, paper `#F6E7C1` |
| Path | Two gates, east and west, used by alternate waves. Both cross the zigzag bridge, pass through the moon gate and climb the terraces to Her. |
| Her | A slender pagoda |
| Skins | Runner: Lantern Imp. Soldier: Clay Spearman. Shieldbearer: Clay Tower-Shield. Flyer: Lantern Wisp. Brute: Clay Colossus. |
| Mini-boss | **The Terracotta General.** "Fired once. Never forgot it." Formation: clay soldiers within 3 tiles of him take 40% less damage. When destroyed he re-forms once at 30% health after 2 s, unless he was Soaked or Frozen when he fell. |
| Boss | **The Nian.** "Afraid of exactly three things." Dread: towers within 3 tiles attack 30% slower. He flinches at noise and fire: a Bell Tower toll or peal, or a Catapult impact, stuns him for 1 s (at most once every 6 s), and while he is burning his Dread is switched off. |
| Shrugs off / fears | Shrugs off Storm. Fears Tide. |
| Music | A plucked zither with slow slides, a bamboo flute in long tones, soft bronze chime-bells, one distant drum. F major pentatonic, about 56 BPM. Mostly silence, and no "Oriental riff". |
| Easter eggs | A rabbit's silhouette appears on the moon whenever the moon lines up with the moon gate. One pale koi swims among the red ones and can be clicked only when it surfaces. One lantern in a string of lanterns is, on inspection, a dumpling. |
| Clearing it unlocks | Chapter five of Her story |

### 9.6 Feudal Japan: The Castle of Falling Petals

| | |
|---|---|
| Setting | A white castle keep on a stone base at dusk. Cherry trees shedding petals, stone lanterns, a raked gravel garden, a deep-red arched bridge over a koi pond. A veranda walkway that returns to its own start one storey higher. |
| Palette | blossom `#F7CAD0`, peach `#FFE5D9`, roof charcoal `#353535`, plaster `#E5E5E5`, bridge red `#9D0208`, indigo `#2B2D42`, moss `#84A98C` |
| Path | A long clockwise spiral around the castle base, the way real castle approaches wound to slow attackers. The raked garden in the middle is open BUILD ground, with HIGH tiles on the keep's lower terraces. |
| Her | The keep itself |
| Skins | Runner: Shinobi Shade. Soldier: Ashigaru. Shieldbearer: Tate Bearer, a foot soldier behind a standing wooden shield. Flyer: Crow Tengu. Brute: Oni Bruiser. |
| Mini-boss | **The Masked Rōnin.** "Between jobs." Parry: for 2 s in every 6 he takes a stance and deflects all Physical projectiles. Elemental and Arcane damage still land. |
| Boss | **Gashadokuro, the Starving Giant.** "Assembled from everyone who lost here before you." At 66% and 33% health he collapses into a bone pile for 5 s, taking double damage, while 10 skeletal Ashigaru climb out of it. |
| Shrugs off / fears | Shrugs off Sun. Fears Frost. |
| Music | Sparse koto, breathy shakuhachi, a taiko felt more than heard, single water drops, a wind chime. The In scale on D, about 54 BPM. Silence is the main instrument. |
| Easter eggs | A tanuki statue outside the tea house gives a hollow "pon" from its belly when clicked. A single blue butterfly drifts among the falling pink petals. A daruma doll has one eye unpainted; clicking paints the other. |
| Clearing it unlocks | Chapter six of Her story |

### 9.7 Kanagawa: The Great Wave

The finale, and the one world with its own rendering rules. The whole stage is a living woodblock print.

| | |
|---|---|
| Setting | A Prussian-blue sea with clawed foam, a cream paper sky graded like hand-wiped ink, a far snow-capped cone, fishing boats, wooden piers between sea rocks, and one enormous wave held at the edge of the frame. Thin dark key-lines outline every form, and a paper grain lies over everything. |
| Palette | Prussian blue `#1D3557`, mid blue `#457B9D`, foam `#A8DADC`, paper `#F1E9D2`, sand `#E0C9A6`, key line `#2B2B33`, seal red `#B5121B` |
| Path | Boardwalks zigzag from a beached boat across piers and sandbars to the last rock. BUILD tiles are the rocks and the wider piers. Low "tide tiles" flood when the wave breaks. |
| Stage event | **The Wave.** After waves 3, 6 and 9 the great wave breaks over the low piers. Enemies on tide tiles are pushed back 2 tiles and towers on tide tiles are disabled for 3 s. A 3-second swell announces it. |
| Her | A lighthouse-shrine on the last rock |
| Skins | Runner: Kappa Scamp. Soldier: Brine Shade. Shieldbearer: Heike Crab, whose shell is its armour. Flyer: Storm Petrel. Brute: Ushi-oni. |
| Mini-boss | **The Ink Octopus.** "Signs everything in triplicate." Every 12 s an ink cloud halves the range of towers within 2.5 tiles for 4 s. |
| Boss | **Umibōzu, the Shaven Sea.** "The sea, standing up." He wades through the water beside the boardwalk, following the same route. Immune to knockback and to being swept away. Every 20 s, Capsize: he slams the pier, stunning towers within 2 tiles for 2.5 s and giving nearby enemies +30% speed for 3 s. Below 40% health The Wave breaks every 10 s. |
| Shrugs off / fears | Shrugs off Tide. Fears Storm. |
| Music | Single shamisen notes, a thin bamboo flute, wooden clappers, a small hand drum, the sea. The Yo scale on A, about 60 BPM. Dry, close and intimate, like the paper it is printed on. |
| Easter eggs | One claw of foam on the great wave is a beckoning cat's paw: a maneki-neko hidden in the pattern, waving once in a while. A fisherman in a far boat has caught a boot. The red seal stamp in the corner of the print stamps the screen when clicked. |
| Clearing it unlocks | The final chapter, the credits, and a gilded frame around the world map |

---

## 10. Waves

### 10.1 Greece on Medium

This is the template. Tune it with the simulator.

| Wave | Contents |
|---|---|
| 1 | 10 Runners |
| 2 | 8 Soldiers, then 6 Runners |
| 3 | 6 Flyers (first appearance), with 10 Runners |
| 4 | 5 Shieldbearers (first appearance), with 8 Soldiers |
| 5 | **Mini-boss**, escorted by 8 Soldiers and 6 Runners |
| 6 | 12 Flyers and 6 Shieldbearers |
| 7 | 2 Brutes (first appearance), with 12 Soldiers |
| 8 | 20 Runners in a fast swarm, 8 Flyers, 4 Shieldbearers |
| 9 | 4 Brutes, 8 Shieldbearers, 10 Soldiers |
| 10 | **Boss**, with 3 Runners every 5 s and 2 Brutes when the boss reaches half health |

### 10.2 Rules for all worlds

- A wave is a list of groups: role, count, spacing, delay from wave start, and route. Keep them in data files.
- Default spacing is 0.9 s for Runners, 1.2 s for Soldiers and Flyers, 1.8 s for Shieldbearers and 4 s for Brutes.
- From Egypt onward, any role may appear from wave 2. Enemy counts grow by 12% per world.
- In Aztec both entrances are active in the same wave from wave 4. In China the gates alternate by wave, and both are active on waves 8 to 10.
- Every wave must be clearable by more than one strategy. Verify this with the bots (§22.3).
- A stage on Medium should take 9 to 13 minutes at 1× speed.

### 10.3 Endless mode

Unlocked per stage by clearing it on Easy, Medium or Hard. After wave 10 the stage continues: waves are generated from a seeded recipe, health grows 8% per wave, a mini-boss arrives every 5 waves and a boss every 10. The best wave reached is recorded per stage and pays XP.

---

## 11. Economy and difficulty

### 11.1 Coins

- **Earned from:** enemy bounties, a wave-clear bonus of 40 + 10 × the wave number, Bell Tower payments, 3 coins per second skipped with "Send next wave", and easter eggs.
- **Spent on:** building and upgrading. Nothing else costs coins.
- With the starting values in this brief, Greece on Medium pays about 2,700 coins before the boss wave, starting coins included, and up to about 3,100 with early sends and easter eggs. That buys one or two towers at the fifth tier and a supporting cast. Players should reach their first superpower around wave 7. Tune to that.

### 11.2 The four modes

| | Super Easy | Easy | Medium | Hard |
|---|---|---|---|---|
| Purpose | Dev and test sandbox | Relaxed | The intended game | A real fight |
| Starting coins | 5,000 | 400 | 300 | 250 |
| Coin income | ×3 | ×1.25 | ×1 | ×0.9 |
| Build and upgrade prices | ×0.5 | ×0.9 | ×1 | ×1.1 |
| Lives | 100 | 30 | 20 | 10 |
| Enemy health | ×0.6 | ×0.8 | ×1 | ×1.3 |
| Boss health | ×0.5 | ×0.8 | ×1 | ×1.4 |
| Enemy speed | ×0.9 | ×1 | ×1 | ×1.1 |
| Sell refund | 100% | 80% | 70% | 60% |
| Superpower cooldowns | ×0.5 | ×1 | ×1 | ×1 |
| Build while paused | Yes | Yes | Yes | No |
| A boss reaches Her | −25 lives | Defeat | Defeat | Defeat |
| Towers, worlds, spells, hero | All unlocked | Earned | Earned | Earned |
| Stars | None, a "Sandbox" stamp instead | Up to 3 | Up to 3 | Up to 3 |
| XP | ×0.25 | ×1 | ×1.25 | ×1.5 |
| Dev panel | Yes | No | No | No |

### 11.3 Super Easy is the owner's test bench

The owner will use Super Easy to try everything quickly. Inside it every world, tower, spell and the hero is available regardless of progress, and nothing done there unlocks anything in the other modes. Easter eggs found and codex entries seen do still count.

Its **dev panel** (the backtick key, or a four-finger tap) offers: add 1,000 coins, set lives, jump to any wave, skip the current wave, spawn any enemy or boss, kill everything, toggle invulnerability, instantly recharge superpowers, fill Favour, show paths, ranges and tile types, show FPS and draw calls, set the simulation seed, and trigger each world's stage event. The same panel is available in any mode with `?dev=1` in the URL.

### 11.4 Stars

Per stage and per difficulty (Easy, Medium, Hard): one star for clearing, two for clearing with at least half of the lives left, three for at least 90%. That is 9 per stage and 63 in all.

---

## 12. Progression and meta

### 12.1 Profiles and world unlocking

Three save profiles. Clearing a world on Easy, Medium or Hard unlocks the next world and that world's tower rewards (§7.11).

### 12.2 The Boost Shop

Stars are the currency. They are never lost: boosts can be refunded freely at any time outside a stage, so the player is choosing a loadout, not making permanent decisions. Each boost has three ranks costing 1, 2 and 3 stars.

| Boost | Rank 1 / 2 / 3 |
|---|---|
| Deep Pockets | +10 / 20 / 30% starting coins |
| Bounty Hunter | +5 / 10 / 15% coins from kills |
| Thick Walls | +2 / 4 / 6 lives |
| Bargain Builder | −3 / 6 / 9% build cost |
| Clever Hands | −4 / 8 / 12% upgrade cost |
| Kind Refunds | +5 / 10 / 15% sell value |
| Keen Sight | +3 / 6 / 9% tower range |
| Quick Draw | +3 / 6 / 9% attack speed |
| Heavy Hitters | +4 / 8 / 12% damage |
| Long Winter | +10 / 20 / 30% slow and freeze duration |
| Short Fuse | −5 / 10 / 15% superpower cooldowns |
| Favoured | +10 / 20 / 30% Favour gained |
| Treasure Nose | +25 / 50 / 100% easter egg rewards. At rank 3, a faint shimmer near unfound eggs |
| Second Wind (one rank, 5 stars) | Once per stage, when lives would reach zero, survive on 1 and stun every enemy for 3 s |

Buying everything costs 83 stars against 63 available, so the loadout is a real choice. Hard offers an optional "Purist" toggle that disables boosts and awards a distinct medal.

### 12.3 XP and ranks

- **XP from:** each enemy killed (1; mini-boss 40; boss 100), each wave cleared (20), clearing a stage (300 on Easy, 500 on Medium, 800 on Hard, +10% per world after Greece), each star earned (100), each easter egg (250 the first time, 25 after), and every 5 endless waves (150).
- **Curve:** going from rank n to rank n+1 costs 300 + 150 × n XP. Ranks run to 30, each with a short title in the game's voice.
- **Ranks unlock:** rank 2 the Gust spell, rank 3 Falling Star, rank 5 the Champion, rank 7 Stillness. Later ranks are for pride.

### 12.4 Favour, spells and the Champion

Favour is a per-stage meter from 0 to 100 that starts empty. Gain 1 per kill (5 for a Brute, 20 for a mini-boss), 5 per wave cleared and 15 per easter egg found. Spend it on:

| Name | Cost | Effect |
|---|---|---|
| Gust | 25 | Aimed. Enemies in a 2.5-tile circle are blown back 2 tiles |
| Falling Star | 50 | Aimed. 350 Arcane damage in a 1.8-tile circle |
| Stillness | 60 | Every enemy is frozen for 3 s (bosses are slowed by half instead) |
| The Champion | 100, once per stage | A tall guardian in that world's dress appears at Her feet and walks the path towards the entrance for 25 s. Heavy blows of 120 splash damage every 0.8 s. Up to 3 non-boss enemies cannot pass while the Champion stands. A boss fighting the Champion is slowed by 40% |

The tension is deliberate: spend small and often on spells, or save a full meter for the Champion. The Champion has one model with a skin per world: a hoplite, a river guard, a jaguar knight, a shieldmaiden, an imperial guard, a samurai and a harpooner.

### 12.5 Codex, achievements and Her story

- **Codex** pages: Towers (stats, every tier, both superpowers, the nickname line), Enemies, Bosses (with counters), Worlds (with affinities), Curiosities (easter eggs, as silhouettes until found) and Her (the story chapters).
- **Achievements:** about 20, for example clearing a world without a leak, finishing a stage using only three tower types, owning both superpower types on the field at once, finding all 21 curiosities, winning Hard as a Purist, reaching endless wave 30.
- **Her story:** seven chapters of two or three sentences, one revealed per world cleared, written in the voice of §1.4. Keep it light and a little wistful. She is a tower; do not turn her into a person.

---

## 13. Easter eggs

- **Count:** three per world, 21 in all, as listed in §9.
- **Subtle by design.** No glow, outline or hint on Easy, Medium or Hard. They should feel like something you noticed, not something you were shown. A faint shimmer appears only with Treasure Nose at rank 3, or after 5 minutes in a stage on Super Easy.
- **Placement:** each egg has two or three authored hiding spots, and the run's seed picks one, so replaying does not make them trivial. Some are visible only at certain moments.
- **Clicking one:** a small music-box flourish, a puff of starlight, and a reward of 75 coins (growing 10% per world), 15 Favour and XP as in §12.3. An egg pays coins once per run.
- **Input priority:** a click that lands directly on an egg triggers the egg. Everywhere else, building and selecting behave as normal. Eggs never sit on or over buildable or path tiles.
- **Tracking:** the Curiosities page shows 21 silhouettes that fill in. The results screen shows how many of three were found this run without saying where the rest are.
- **Tests:** every egg is reachable and clickable from the fixed camera at every supported aspect ratio, and never occluded by a tower the player could build.

---

## 14. Interface and experience

### 14.1 Screens

Loading → Title → Profiles → World map → Briefing → Stage → Results → World map. From the map: Boost Shop, Codex, Achievements, Settings and Credits.

- **Title:** the most recently unlocked diorama drifting quietly behind the name. Continue (showing "Egypt · Medium · wave 6 of 10" when a run is in progress), Play, Settings, Credits.
- **World map:** seven floating islands in a row. Locked ones are silhouettes. Each shows its medals and its egg count.
- **Results:** stars, lives left, time taken, coins earned, XP with rank progress, eggs found, unlock reveals, then Next world, Replay or Map.

### 14.2 In-stage layout

- Top left: Her resolve (lives) and coins.
- Top centre: wave n of 10, the countdown, and icons previewing the next wave. The boss bar appears beneath it.
- Top right: speed, pause, settings.
- Bottom centre: the tower bar. Ten slots, each with cost, hotkey, lock state and the affinity arrow for this world.
- Bottom left: the Favour meter, the three spells and the Champion.
- Right: the selected tower's panel.

### 14.3 Controls

| Action | Mouse and keyboard | Touch |
|---|---|---|
| Pick a tower | Click, or keys 1 to 0 | Tap |
| Place | Click a tile. Shift keeps placing | Tap a tile, then confirm |
| Cancel | Right-click or Esc | Cancel button |
| Select a tower | Click it | Tap it |
| Upgrade | U | Button |
| Sell | X | Button, hold to confirm |
| Unleash a superpower | Q | Button |
| Cycle targeting | T | Button |
| Play and pause | Space | Button |
| Speed | F | Button |
| Send next wave | N | Button |
| Spells and Champion | Z, C, V and B | Buttons |
| Zoom and pan | Wheel; middle-drag or arrow keys | Pinch; two-finger drag |
| Dev panel | Backtick | Four-finger tap |

### 14.4 Tutorial

Greece, first play only, skippable, never shown on Super Easy. Seven short prompts that each wait for the action without blocking anything else: place an Archer, press Play, watch the countdown, upgrade a tower, deal with the first Flyer (who can hit it), sell for a refund, and choose at the fork when it first becomes affordable.

### 14.5 Settings

Master, music and effects volume with mute. Theatre level. Reduced motion. Damage numbers. Auto-start waves. Auto-cast default. Quality tier. Colour-blind patterns. Text size. Sound captions. Sound Test (plays every sound effect and music bed by name). Save: export, import, reset. Credits.

### 14.6 Accessibility

- Nothing is conveyed by colour alone: use icons, patterns and labels.
- Menus are fully operable by keyboard with visible focus, and every control has an accessible name.
- Text scales from 90% to 130%. Reduced motion is honoured everywhere. The game can be paused at any moment.
- No flashing faster than three times a second.
- Optional sound captions for cues that matter, such as "[boss approaching]" and "[superpower ready]".

### 14.7 Voice

Short, dry, kind. Examples: the Prepare banner, "Place your towers. Press Play when you're ready." A leak, "She felt that." Low lives, "She's holding. Just." Victory, "She's still standing. So are you." Defeat, "She forgives you. Try again?" An egg found, "You noticed."

### 14.8 Debug hooks

With `?debug=1`, and always in test builds, expose `window.__game`: read state (phase, wave, coins, lives, towers, enemies), place, upgrade and sell by tile, press Play, set speed, set the seed, advance the simulation by a number of ticks, and trigger any dev panel action. The browser tests and your own playtesting depend on it. Keep it out of the default production code path.

---

## 15. Audio

### 15.1 Principles

Quiet first. The music is a room you are sitting in, never a theme tune. Sound effects are soft, short and pitched so that a busy battle resolves into something close to music. Nothing is harsh, and nothing repeats mechanically: every repeated sound varies slightly in pitch, level and timing.

### 15.2 Tower sounds, all synthesised

Build a small synthesis toolkit on the Web Audio API (oscillators, noise sources, filters, envelopes, a plucked-string model, an additive bell, a short convolution or feedback reverb) and compose every sound from it. No sample files. Each tower has its own family: firing, impact, upgrade and superpower.

| Tower | Firing | Impact | Signature |
|---|---|---|---|
| Archer | A tight "thwip": a filtered noise burst with a fast downward pitch, plus a plucked-string tick | A soft wooden "tok" | Arrowstorm is a rain of quiet ticks across the stereo field |
| Catapult | A low creak and a breath of air | A sine thud with a crumble of noise grains | Mountainfall is a long rolling rumble that pans along the path |
| Frost Obelisk | A glassy bell cluster with shimmer | High, tight "tinks" on frozen targets | Absolute Zero is a reversed crystalline swell that ends in silence |
| Storm Spire | A rising hum, then a crisp crack | A quick ascending blip per chain jump, each one a scale step higher | Heaven's Verdict is a slow sequence of distant cracks |
| Sun Prism | A warm drone of two detuned triangle waves that brightens as the beam ramps | A soft crackle on burning targets | Supernova is the drone opening into a wide chord |
| Arcane Shrine | A breathy pad swell and a falling glide | A soft "whomp" with a reversed tail | Unmaking is six notes vanishing downward |
| Bell Tower | A real bell from inharmonic partials, struck quietly on each aura pulse | None | Toll is one deep bell. Grand Peal is a full peal in the world's scale |
| Tide Engine | A wooden "clunk", then a slow swell of filtered noise | A wash and a hiss as it drains | Tsunami is a layered swell with a sub-bass floor |
| Hourglass | A fine hiss of sand and a tick | A quick tape-rewind rise | Yesterday plays the last six seconds of sound effects back in reverse |
| Crane Loft | Paper flutters: short noise grains with a sweeping filter | A dry paper snap | Murmuration is a hundred overlapping flutters |

### 15.3 Other sounds

Per enemy role: a death sound (a paper tear, a wooden clatter, a ceramic crack, a falling flutter, a heavy stone thud) and footsteps for Brutes only. Bosses: an entrance motif, an ability cue and a death sequence each. A leak is one low gong. Interface: hover, click, place (a stone "thock"), invalid, coin (a glass chime), countdown tick (a woodblock), wave start (a bell), wave cleared, star awarded, rank up, unlock, egg found (a music box), victory and defeat stings.

### 15.4 How battles become musical

- A `MusicDirector` reads the current world's key, scale and tempo from the audio manifest and offers `noteInScale(degree, octave)` and `nextGridTime(subdivision)`.
- Every pitched sound takes its notes from the current scale. Each tower owns a register and a timbre so that simultaneous fire forms a consonant texture: Catapult and Tide low on the root and fifth; Sun and Bell sustaining the root; Arcane and Hourglass in the middle; Archer and Crane as high plucks; Frost and Storm as the highest sparkle.
- Light rhythmic quantising: impacts and decorative tones may be delayed by up to 60 ms to land on the nearest sixteenth note. Never delay interface feedback or the sound of the player's own action.
- Three procedural intensity layers over the bed, each fading across 2 to 4 s: a soft pulse from wave 4, a light shaker from wave 7 and a low drone with slow tremolo while a boss is alive.
- An upgrade plays a rising arpeggio with as many notes as the new tier. Buying a superpower resolves to the tonic in a gold or a starlight timbre.
- Voice management: at most 16 voices, per-type rate limits, a gentle compressor and limiter on the master, and the music ducks 3 dB under boss entrances.

### 15.5 Music beds, generated

**What to make.** Required: one calm bed per world at 120 s each and one menu theme at 90 s. That is 8 tracks and about 15.5 minutes. Optional, if the caps allow: one tension bed per world at 90 s, in the same key and tempo as that world's calm bed, crossfaded in when lives fall below 30% or a boss is alive. Victory and defeat stings are synthesised.

**Where to get it, in order of preference.**

1. **ElevenLabs Music by API**, using `ELEVENLABS_API_KEY`. Facts checked on 28 November 2026, to be confirmed against the live docs (index at https://elevenlabs.io/docs/llms.txt) before you code: the newest model id is `music_v2_5`; set the model id explicitly, because the API default is still the deprecated `music_v1`; a track can be 3 seconds to 5 minutes; output is MP3 or WAV; the JavaScript SDK is `@elevenlabs/elevenlabs-js`, with a `music.compose` call that takes a prompt, a length in milliseconds and a model id. Request instrumental output with whatever the current API calls that option.
2. **The ElevenLabs connector**, if this session has one and it can produce music.
3. **Suno through sunoapi.org**, using `SUNO_API_KEY`. This is a third-party service, not Suno's own API. Base URL `https://api.sunoapi.org`, bearer-token authentication, a generate-music endpoint with an instrumental option, a details endpoint to poll and a remaining-credits endpoint. Docs at https://docs.sunoapi.org. Download results immediately. Use it for alternates, or as the main source if ElevenLabs is unavailable.
4. **A signed-in ElevenLabs tab in the owner's Chrome**, as a last resort.
5. **The procedural fallback** in §15.7.

**Prompt template.** Fill the braces from §9.

> Instrumental ambient underscore for a calm, minimalist puzzle game. {instruments}. {scale and key}, around {tempo} BPM but unhurried and free. Very sparse: single notes and long gaps, soft dynamics, warm and intimate, a quiet room tone. No vocals, no choir, no heavy percussion, no cinematic swells, no catchy melody, no genre clichés. An even texture from the first second to the last, with no intro, build or ending, so that it loops.

For a tension bed add: "Same key and tempo. Slightly darker and fuller, with a low drone and a slow soft pulse underneath. Still restrained." For the menu theme use soft bell tones and a single plucked string in D major pentatonic at about 60 BPM, open and hopeful.

The owner's instruction is explicit: quiet, subtle, never cheesy, never a pastiche of the culture. One or two instruments used with restraint say more than a full ensemble.

**Processing.** Write `tools/audio/process` to trim silence, normalise beds to about −23 LUFS integrated with true peak at or below −2 dBTP so that they sit well under the sound effects, encode to MP3 at 192 kbps, and measure duration, loudness, estimated key and tempo. If the measured key differs from the one requested, trust the measurement and tune the sound effects to it. Loop at runtime by overlapping two buffer sources with a 4-second equal-power crossfade, which avoids MP3 gap clicks.

**Hard caps.** At most 24 generations and 45 minutes of generated audio in total across all providers. Before generating anything, read the remaining monthly allowance and never use more than 60% of what is left. One take per track, and a retake only when an objective check fails. Never loop on a failure. Log every call in `docs/SPEND.md` with provider, model, seconds and outcome.

**Manifest.** `public/audio/manifest.json` records, per track: id, world, role, file, source, model, prompt, date, seconds, loudness, key, scale, tempo and loop overlap. Generated audio is committed to the repository so that the game builds without any keys.

**Retakes by the owner.** `npm run audio:music -- --only egypt-calm` regenerates and reprocesses one track. Document it in the README.

### 15.6 Because you cannot hear

- Run objective checks on every file: duration within 10% of the request, no clipping, loudness in range, no silence longer than 8 s.
- Test the synthesis graphs in the browser: each sound constructs without error, renders non-silent output in an `OfflineAudioContext`, stays below full scale and lasts as long as designed.
- Build the **Sound Test** screen (§14.5). It lets the owner audition everything in a few minutes.
- Write `docs/LISTENING_CHECKLIST.md` for the owner: what to listen for in each world, how to retake a track, and which data file holds each sound's parameters.
- Say plainly in the handover that nobody has listened to the audio yet, and that vocals in generated tracks cannot be ruled out without a human ear.

### 15.7 Procedural fallback

The game must sound complete with no generated files at all. Implement a generative bed per world from the same scale, key and tempo: a slow pad, a drone on the root and occasional plucked notes chosen with seeded randomness, in that world's timbre. Use it whenever a track is missing from the manifest.

---

## 16. Generated images (PanelForge)

The 3D game is built in code. Use PanelForge only where an image beats code.

**What to make.**

1. Nine **style frames**: one per world, a tower line-up and an enemy line-up. Generate them at the start of the art phase, save them under `docs/art/` and use them as the visual target in the look test. They also give the owner something to react to.
2. The seven world frames double as **world-map postcards and loading images** if they pass review.
3. Two tileable **paper-grain textures**: one for Kanagawa and one, very faint, for interface panels.
4. One **social preview image**, also used as the README banner.

**How.**

- Read the connector's own prompting guide before the first prompt, and list its models to choose from.
- Draft on a cheap, fast model at 1K. Make finals on a high-quality model.
- Describe qualities, never names. No text, logos or characters in any image.
- Prompt skeleton: "Isometric orthographic diorama of {setting}, a small island floating in a soft pastel gradient, flat-shaded geometric architecture with three tones per colour, a limited palette of {hex values}, minimalist and calm, crisp clean edges, one impossible staircase, no people, no text."
- Open and look at every image. Reject it for stray text, watermarks, artefacts, off-palette colour, busy detail, or resemblance to a level from an existing game. Two retakes at most.

**Hard caps.** 30 images in total. Never automatically retry a moderation, timeout or rate-limit failure. Log every generation in `docs/SPEND.md`.

**If PanelForge is unavailable.** Skip the style frames, use in-engine screenshots for the postcards and banner, and generate the paper grain procedurally. Shipped images go in `public/art/` as WebP, at most 200 kB each.

---

## 17. Saving

- **Storage:** `localStorage` behind the `SaveBackend` interface. One key per profile and one for settings. JSON, validated with zod, carrying a `version` field and an ordered list of migrations.
- **Safety:** keep a backup copy of the last good save. If a save is corrupt, restore the backup; if that fails, start fresh and tell the player. Never crash on bad data.
- **What is saved:** the profile (rank, XP, stars per stage and difficulty, unlocked towers and worlds, boost loadout, eggs found, codex entries seen, achievements, endless records, statistics), the settings, and a snapshot of any stage in progress.
- **When:** after every cleared wave, at the end of a stage, on any change in the shop or settings, when the tab is hidden or closed, and when the player presses **Save now** in the pause menu, which confirms with a small "Saved".
- **The run snapshot** is taken at wave boundaries: world, difficulty, seed and random-number state, wave index, coins, lives, Favour, whether the Champion has been used, eggs found this run, and every tower (type, tile, tier, superpower choice, targeting mode, cooldown remaining, total spent). Loading returns to Prepare before the next wave. Quitting in the middle of a wave resumes from the start of that wave.
- **Export and import:** export downloads a dated JSON file. Import validates it, shows a summary and asks before overwriting a profile.
- **Reset:** per profile, behind a typed confirmation.
- **Tests:** round trip, migration from an older fixture, recovery from corruption, and resume equivalence: a resumed run and an uninterrupted run with the same inputs end in the same state.

---

## 18. Architecture and code standards

### 18.1 Layout

```
src/
  sim/        Pure game rules. No three.js, no DOM, no Date, no Math.random.
  data/       Towers, enemies, bosses, worlds, maps, waves, difficulty, boosts. Typed and zod-validated.
  render/     three.js scene, world builders, materials, instancing, effects, picking.
  ui/         Preact components, screens, HUD, styles.
  audio/      Synthesis toolkit, sound definitions, MusicDirector, mixer.
  meta/       Profiles, stars, XP, shop, Favour, codex, achievements.
  save/       SaveBackend, schema, migrations.
  i18n/       en.ts, every user-facing string.
  app/        Boot, game loop, input mapping, quality tiers, debug API.
tools/        Simulator CLI, bots, balance runner, screenshots, audio scripts, secret scan.
tests/        Unit, simulation, browser.
public/       audio/, art/, icons, manifest.
docs/         See §19.
```

### 18.2 The rules that keep it sane

- **The simulation is pure and deterministic.** It advances in fixed 60 Hz ticks, takes its randomness from one seeded generator and changes only in response to commands (`PlaceTower`, `Upgrade`, `ChoosePower`, `Sell`, `StartWave`, `UsePower`, `CastSpell`, and so on). The same seed and command log always produce the same state. Enforce the import boundary with a lint rule.
- **Rendering observes, it never decides.** The renderer reads simulation state and interpolates between ticks. Effects and sound are triggered by events the simulation emits.
- **The interface sends commands and reads state.** It never reaches into simulation internals.
- **Everything tunable lives in `src/data/`.** No balance numbers in logic files.
- A full stage must simulate headless at 300× real time or better on one core, and the balance runner must spread its runs across every core, so that the balance suite finishes in minutes.

### 18.3 Data shapes

A sketch, to be refined in Phase 1 and then frozen before the fan-out.

```ts
type DamageFamily = 'physical' | 'elemental' | 'arcane';
type Element = 'frost' | 'storm' | 'sun' | 'tide';
type Role = 'runner' | 'soldier' | 'shieldbearer' | 'flyer' | 'brute';

interface TowerDef {
  id: TowerId; nickname: string;
  family: DamageFamily | 'support'; element?: Element;
  footprint: 1 | 2; hitsAir: boolean; cost: number;
  base: TowerStats;
  upgrades: [UpgradeDef, UpgradeDef, UpgradeDef, UpgradeDef];
  powers: { active: PowerDef; alwaysOn: PowerDef };
}

interface EnemyDef {
  role: Role; health: number; speed: number;
  defence: 'none' | 'armour' | 'ward';
  bounty: number; lifeCost: number; controlResist: number; flying: boolean;
}

interface WorldDef {
  id: WorldId; name: string; palette: Palette; map: MapDef;
  skins: Record<Role, SkinDef>; miniBoss: BossDef; boss: BossDef;
  shrugsOff?: Element; fears?: Element;
  music: { key: string; scale: number[]; bpm: number };
  eggs: [EggDef, EggDef, EggDef]; unlocks: TowerId[];
}

interface WaveDef {
  groups: { unit: Role | 'miniBoss' | 'boss'; count: number;
            spacing: number; delay: number; route: string }[];
}
```

### 18.4 Rendering notes

- One `WorldBuilder` per world turns map data into merged static geometry, grouped by material.
- A small material library built on the three-tone shader of §5.2.
- `InstancedMesh` pools for enemies, projectiles, particles, ribbons and stain decals.
- Picking by ray against tile planes per elevation level, with the occlusion fade of §6.3.
- Post-processing kept light: a soft vignette, selective bloom on gold and starlight only, and the paper grain in Kanagawa. No tilt-shift or dithering; that is another game's look.

### 18.5 Standards

- TypeScript `strict`, no `any`, no circular imports, small modules, descriptive names.
- Comments explain why, not what. Public functions have a one-line doc comment.
- A global error boundary shows a calm error screen with a "copy details" button. A full playthrough must produce no console errors or warnings.
- No analytics, no third-party requests, no cookies.

### 18.6 Scripts

`dev`, `build`, `preview`, `typecheck`, `lint`, `format`, `test` (unit), `test:sim`, `test:e2e`, `balance`, `screenshots`, `audio:music`, `audio:process`, `check:secrets`, and **`verify`**.

`npm run verify` runs typecheck, lint, unit tests, simulation tests, the secret scan, the production build and the browser tests in order. It prints one PASS or FAIL line per step and ends with exactly `VERIFY: PASS` or `VERIFY: FAIL`, exiting 0 only on a pass.

---

## 19. Repository, Git and GitHub

### 19.1 Create it

- A **public** repository named `tower-i-barely-know-her` under the signed-in GitHub account, remote name `origin`, default branch `main`.
- Description: "A calm isometric tower defence game, built in one run with Claude Code." Topics: `tower-defense`, `threejs`, `typescript`, `game`, `webgl`.
- MIT licence. Use the GitHub account's public display name as the copyright holder (read it with `gh api user`).
- Set the repository's homepage to the live game once it is deployed.
- Use the git identity already configured on this machine. Do not change global git configuration.

### 19.2 Files a good repository has

`README.md` (banner, play link, what it is, controls, how to run, build and test, how to tune balance, how to retake a music track, credits), `LICENSE`, `CHANGELOG.md` in Keep a Changelog form, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `CREDITS.md` (which tool produced which asset), `.editorconfig`, `.gitignore`, `.gitattributes`, `.nvmrc`, `.env.example`, issue templates (bug, balance, idea), a pull request template, Dependabot for npm and for Actions.

**`CLAUDE.md`** at the root, under 150 lines: what the project is, the commands, a map of the architecture, conventions, how to add a tower, an enemy and a world, known gotchas, and where the docs live. It is the memory for every future session, so keep it accurate.

**`docs/`**: `BRIEF.md` (this file), `GDD.md` (the design as actually built), `ARCHITECTURE.md`, `ART_DIRECTION.md`, `AUDIO.md`, `BALANCE.md`, `QA_REPORT.md`, `DECISIONS.md`, `PROGRESS.md`, `BACKLOG.md`, `SPEND.md`, `LISTENING_CHECKLIST.md`, `HANDOVER.md` and `art/`.

### 19.3 How to use Git

- Trunk-based. Short-lived branches named `feat/…`, `fix/…`, `chore/…`, `docs/…`.
- Conventional Commits. Small commits that each leave the project working.
- One pull request per milestone or coherent feature, using the template: what, why, how it was tested, screenshots. Squash-merge once CI passes, then delete the branch.
- The owner has authorised you to merge your own pull requests. If the permission system blocks a merge anyway, merge the branch into `main` locally, push, and move on. Do not stall on it.
- Never force-push. Never rewrite published history. Never commit secrets, `node_modules` or build output.

### 19.4 Continuous integration

`.github/workflows/ci.yml`, on every pull request and every push to `main`:

1. **verify**: current Node LTS, `npm ci`, typecheck, lint, unit and simulation tests, secret scan, build.
2. **e2e**: Playwright on Chromium, with screenshots and traces uploaded as artefacts.
3. **balance-smoke**: 10 seeds per stage on Medium, failing only on a gross regression.

Cache dependencies. Cancel superseded runs.

### 19.5 Deployment

`.github/workflows/deploy.yml`, on push to `main` after verify passes: build with the base path `/tower-i-barely-know-her/`, upload the Pages artefact and deploy with GitHub's official Pages actions. Turn Pages on with "GitHub Actions" as the source, using `gh api`. Do not use a `gh-pages` branch. After each deploy, check that the live URL returns 200 and run the boot test against it.

### 19.6 Environments

| Environment | What it is | How |
|---|---|---|
| Development | Hot-reloading local server | `npm run dev` |
| Local production | The built game, served locally | `npm run build && npm run preview` |
| CI build | A downloadable build for every pull request | Workflow artefact |
| Production | The public game | GitHub Pages, deployed from `main` |

### 19.7 Releases

Tag each phase: `v0.1.0` for the deployed walking skeleton, `v0.2.0` for the vertical slice, then `v0.5.0`, `v0.7.0`, `v0.8.0`, `v0.9.0` and **`v1.0.0`**. Publish a GitHub Release for `v1.0.0` with notes, the play link and a zipped build.

### 19.8 At the very end

If the account's plan allows it, add a ruleset on `main` that requires the CI check on pull requests, with no required reviews. Otherwise note it in the backlog.

---

## 20. Tools, keys and fallbacks

### 20.1 Find out what you have

In Phase 0, detect and record in `docs/PROGRESS.md`: the operating system, Node and npm versions, the git identity, `gh auth status`, whether ffmpeg is installed, which browser tools you have, which connectors are attached (look for ElevenLabs, PanelForge, a Chrome or browser tool, anything for Suno), and which keys exist in the environment or `.env`. Record key names only, never values.

### 20.2 What each tool is for, and what to do without it

| Tool | How you may have it | Use it for | If it is missing |
|---|---|---|---|
| GitHub | The `gh` CLI, signed in | Repository, pull requests, Pages, releases | Install `gh` with Homebrew if Homebrew is present. If you still cannot authenticate, commit locally, finish everything else and put the exact remaining commands in the handover |
| A browser you can drive | The desktop app's built-in preview browser, the Claude in Chrome extension, or both | Playtesting, screenshots, console logs. Chrome only where the owner's signed-in session is needed | Playwright, headless |
| ElevenLabs | `ELEVENLABS_API_KEY`, a connector, or a signed-in Chrome tab | Music beds (§15.5) | Suno, then the procedural fallback |
| Suno via sunoapi.org | `SUNO_API_KEY` | Alternate music takes | Skip it |
| PanelForge | A connector | Images (§16) | Skip generated images |
| ffmpeg | Installed locally | Audio processing | Do it in JavaScript |

### 20.3 Secrets

- Keys live in `.env`, which is gitignored. `.env.example` lists the names with empty values.
- Never print, log, commit or put a key in a URL. Redact keys in any output you show.
- `npm run check:secrets` scans tracked files and the staged diff for key-like strings. It runs in `verify` and in CI.

### 20.4 Using the browser

- Prefer the built-in preview browser for the game itself. It has a clean profile.
- Use the owner's Chrome only for the game and for the tool sites named in this brief. Do not browse elsewhere in it.
- Never trigger JavaScript `alert`, `confirm` or `prompt` dialogs; they block the automation. The game uses in-page dialogs only.

### 20.5 Paid tools

Every paid call is logged in `docs/SPEND.md`. The caps in §15.5 and §16 are absolute. When a cap is reached, stop generating and use the fallbacks.

---

## 21. How to work

### 21.1 Shape of the run

A deployed walking skeleton first. Then one vertical slice that proves every system on one world. Then fan out across towers, worlds, interface and audio in parallel. Then polish, balance, test and release. Integrate continuously, and keep `main` playable throughout.

### 21.2 Phase 0: preflight and permissions

Target: the first 10 to 15 minutes, while the owner is still present. Do everything here that might raise a permission prompt.

1. Read this brief in full. Copy it to `docs/BRIEF.md`.
2. Run the preflight of §20.1.
3. `git init`, scaffold the project, and make the first commit.
4. Create the public GitHub repository, add `origin` and push.
5. Add the CI and deploy workflows, turn on Pages, and deploy a walking skeleton: a page that renders one flat-shaded isometric cube on a gradient. Confirm that the live URL works. Tag `v0.1.0`.
6. Write anything you need under `.claude/` now (subagent definitions, launch configuration, settings).
7. Make one harmless call to each connector you intend to use (list models, read a guide, check remaining credits), open the game once in each browser tool, install the Playwright browsers, and, if you plan to use workflows, launch a trivial one.
8. Create `docs/PROGRESS.md` with the phase plan as a checklist, and `docs/DECISIONS.md`.

End Phase 0 by printing exactly: **"Setup complete. You can leave me to it."**

### 21.3 Phases 1 to 7

| Phase | Goal | Done when | Tag |
|---|---|---|---|
| 1. Plan and contracts | `ARCHITECTURE.md`, the data shapes frozen, a milestone plan, `GDD.md` | The contracts compile and are documented | none |
| 2. Vertical slice | Greece, fully playable in greybox: simulation core, placement, the 3 starter towers with complete trees and superpowers, all 5 roles, 10 waves, both bosses, HUD, pause, speed, win and lose, autosave and resume, the headless simulator and the first bot | You can play Greece from Prepare to Victory on the live site | `v0.2.0` |
| 3. Fan-out | The other 7 towers. The other 6 worlds with maps, builders, skins, bosses, eggs and events. All meta systems. Every screen. The audio engine, every sound effect and the music | Every world can be finished and every screen exists | `v0.5.0` |
| 4. Art pass | Style frames, shader polish, tower tier looks, theatre and blood, three rounds of the look test per world | Every world passes §5.9 | `v0.7.0` |
| 5. Balance pass | Bots across 7 worlds and 3 difficulties, data tuned to the bands in §22.3 | `BALANCE.md` shows the bands met | `v0.8.0` |
| 6. QA and hardening | The whole of §22: scripted journeys, exploratory playtest, performance, accessibility, cross-browser, bug fixing | Zero P0 and P1 bugs | `v0.9.0` |
| 7. Release | README, docs, changelog, release, final deploy and live smoke test, handover | §24 is fully ticked | `v1.0.0` |

A phase is finished only when `npm run verify` passes, the deployed build has been smoke-tested, `docs/PROGRESS.md` is updated and the tag is pushed.

### 21.4 Working in parallel

Phases 1 and 2 are yours alone: one mind should lay the foundations. From Phase 3 on, split the work.

| Role | Owns |
|---|---|
| Engine lead (you) | `src/sim`, contracts, integration, every merge |
| Tower smith | Tower data, tower logic modules, tower visuals and effects |
| World builders, one per two worlds | That world's map, builder, palette, skins, bosses, eggs and stage event |
| Sound designer | `src/audio`, the generation scripts, the manifest |
| Interface builder | `src/ui`, `src/i18n` |
| Meta and save engineer | `src/meta`, `src/save` |
| Toolsmith | `tools/`, tests, CI |
| Art director | Reviews only. Sees screenshots, the style frames and §5.9, never the code |
| Balance analyst | Runs the bots, proposes data changes |
| Playtester | Plays the deployed game through the real interface like a player and files bugs |
| Code reviewer | Reviews diffs written by someone else |

Rules for delegating:

- Freeze the contracts before the fan-out. Any change to a contract goes through you.
- Give each worker a set of files it owns. Two workers never edit the same file. Use isolated worktrees where that cannot be avoided.
- Every task you hand out states the goal, the files owned, the interfaces to respect, the tests to add and what to return: a summary of at most 200 words, the files changed and any open issues.
- Reviews and playtests are done by a fresh worker that did not write the thing under review.
- Use subagents as the default. Where this session offers scripted workflows, use them for the widest fan-outs and for cross-checked sweeps: the six world builds, the QA sweep, adversarial verification of bug reports. Use agent teams only if they are already enabled; do not depend on them.
- Where you can choose models, use the strongest for architecture, art direction and review, and a faster one for mechanical fan-out.

### 21.5 Looking after your own context

Hand heavy reading, long logs and screenshot reviews to subagents and keep only their conclusions. Write state to `docs/PROGRESS.md` at every milestone and before any compaction. After a compaction, re-read `CLAUDE.md`, `docs/PROGRESS.md` and the brief sections for the work in hand.

### 21.6 If the run is interrupted

A new session should read `CLAUDE.md`, `docs/PROGRESS.md`, `docs/DECISIONS.md` and `git log --oneline -30`, then continue from the first unchecked item. Write those files so that this works.

### 21.7 When something blocks you

Try three times with different approaches. Then take the fallback in §20.2. Then log it in `docs/DECISIONS.md` and move on. Never sit in a retry loop, and never spend paid generations on retries.

---

## 22. QA and balance

### 22.1 Layers

1. **Unit tests** for rules: the damage table, every status and its stacking cap, the economy, refunds, star and XP awards, save migrations.
2. **Simulation scenarios**: one for every tower tier, each of the 20 superpowers, each of the 14 bosses' abilities, each status combination, each stage event, determinism and resume equivalence.
3. **Balance bots** (§22.3).
4. **Browser journeys** (§22.4) on Chromium, Firefox and WebKit.
5. **Visual review** (§22.5).
6. **Exploratory playtest** (§22.6).
7. **Performance and accessibility** (§22.7).

### 22.2 Determinism

The same seed and command log must give an identical state hash across 100 repeated runs and across a save-and-resume. Any failure here is a P0.

### 22.3 Balance by bot

Write three players that issue the same commands a human would:

- **Naive:** builds the cheapest available tower on random valid tiles near the path and upgrades at random.
- **Competent:** greedy and sensible. Maximises path coverage, uses high ground, answers the world's fears and the enemies' defences, saves for the fifth tier and uses superpowers on cooldown.
- **Explorer:** randomised build orders, to find degenerate strategies.

Run 10 seeds per stage and difficulty while iterating and 50 for the final tables, and tune the data until these hold:

| Mode | Naive wins | Competent wins | Other |
|---|---|---|---|
| Super Easy | 100% | 100% | |
| Easy | at least 70% | 100% | |
| Medium | 20 to 50% | at least 90% | Median lives left 8 to 16 of 20. Median length 9 to 13 minutes |
| Hard, no boosts | at most 5% | 40 to 70% | |
| Hard, mid-campaign boosts | | at least 85% | |

And across all Competent wins once every tower is unlocked:

- Each tower appears in at least 15% of winning builds and none in more than 85%.
- A fifth tier is reached in at least 60% of Medium wins.
- Both superpowers of every tower are worth choosing. In paired runs that are identical except for which power one tower takes, each option gives the better result (more lives left) in at least 30% of pairs across the campaign.
- Every superpower has a scenario test proving that it changes an outcome.

Record the final tables in `docs/BALANCE.md`, with a short guide for the owner on how to change a number and re-run the bots.

### 22.4 Browser journeys

Through the debug API at high speed, with screenshots on failure:

1. Boot, new profile, Greece on Medium, place towers, press Play, observe the 5-second countdown, clear wave 1, find the autosave.
2. Reload mid-stage, Continue, and confirm the same wave, coins, lives and towers.
3. Upgrade a tower to the fourth tier, choose each superpower type on two towers, use the ACTIVE one, sell a tower and check the refund.
4. Lose on purpose and check the defeat flow. Win and check stars, XP, the unlock reveal and the next world opening.
5. Open every screen: map, briefing, shop (buy and refund a boost), codex, achievements, settings, Sound Test, credits.
6. Export a save, reset the profile, import the save and confirm that it is restored.
7. Super Easy: everything unlocked, dev panel actions work, a boss can be spawned and killed.
8. Click an easter egg through the interface and confirm the reward and the codex entry.
9. Touch emulation at 844×390: place, confirm, upgrade and pause.
10. A full playthrough of each world on Super Easy at 3× speed with zero console errors.

### 22.5 Visual review

`npm run screenshots` captures every world empty, mid-battle and with its boss on the field; every tower at every tier and with both superpowers; every enemy skin; and every screen, at 1280×720, 1024×768 and 844×390. An art-director worker that has not seen the code scores each image against §5.9 and the style frames and lists concrete fixes. Apply them and repeat, at least three rounds per world, until everything passes. Keep the contact sheets in `docs/art/review/`.

### 22.6 Exploratory playtest

A playtester worker plays the deployed build through the real interface, as a player would, for at least one full stage per world and on each difficulty at least once. It looks for confusing moments, anything that feels unfair or dull, unclear feedback, text that overflows, effects that obscure the action, and anything that breaks the calm. It files each finding with a severity and a screenshot.

### 22.7 Performance and accessibility

- Stress scene: 150 enemies, 40 towers, every effect active. Measure in a real browser with a GPU, not the headless software renderer. Record frame rate, draw calls and memory after 15 minutes, and fix until the budgets of §4.3 are met. Memory must not grow by more than 10% over the session.
- Keyboard-only pass through every menu. Contrast check on the interface palette. Reduced-motion pass. Colour-blind simulation screenshots for each world.

### 22.8 The bug bar

- **P0:** a crash, lost progress, a stage that cannot be finished, broken determinism.
- **P1:** a feature that does not work as specified, a wrong rule, a major visual break.
- **P2:** polish.

Release with zero P0 and P1. List every P2 in `docs/BACKLOG.md`. `docs/QA_REPORT.md` records what was tested, how, the results, the bugs found and fixed, and what remains.

---

## 23. Backlog (boxed for later)

Do not build these. Do not design anything that would block them.

1. **Shifting architecture, the owner's favourite idea.** One piece of moving architecture per stage, such as a rotating bridge or a sliding stair, which the player taps to re-route enemies, on a cooldown. The path graph already allows edges to switch (§6.3). Reserve one plausible site for it in each map's data as `shiftSite`, and leave a design note in `docs/BACKLOG.md` covering re-routing of enemies that have not yet passed the junction and how the change would be telegraphed.
2. App wrappers for iOS, Android and desktop.
3. Gamepad support.
4. More maps per world, and a harder tier beyond Hard.
5. Cloud saves.
6. Translations.
7. A level editor and shareable seeds.
8. A daily challenge.
9. A photo mode.

---

## 24. Definition of Done

Every line needs evidence: a command's output, a file path or a URL.

**The game**

- G1. All 7 worlds can be played from Prepare to Victory on Easy, Medium and Hard, and on Super Easy.
- G2. All 10 towers have 4 upgrades and both superpowers, each tier visibly distinct, with the gold and starlight treatments.
- G3. All 5 enemy roles have 7 skins, and all 14 bosses have their abilities and entrances.
- G4. Stage flow is as specified: nothing spawns before Play, the 5-second countdown, pause, three speeds, win and lose.
- G5. The four difficulty modes match §11.2, and Super Easy has the dev panel.
- G6. Stars, the Boost Shop, XP ranks, Favour spells, the Champion, the codex, achievements, endless mode and Her story all work.
- G7. All 21 easter eggs exist, are subtle, and pay out.
- G8. Autosave after each wave, Save now, resume, export, import and three profiles all work.
- G9. Every tower has its own synthesised sound family. Every world has a music bed, generated or procedural, recorded in the manifest. The Sound Test screen exists.
- G10. Tutorial, settings and the accessibility options exist.
- G11. Theatre and blood are in, with the three theatre levels.

**Quality**

- Q1. `npm run verify` ends with `VERIFY: PASS`.
- Q2. The balance bands of §22.3 are met, or each deviation is listed with a reason.
- Q3. Every world passes the look test, with review sheets on file.
- Q4. The performance budgets of §4.3 are met, with numbers.
- Q5. Zero P0 and P1 bugs. A full playthrough of the live build shows no console errors.
- Q6. Browser journeys pass on Chromium, Firefox and WebKit.

**Delivery**

- D1. The public repository contains everything in §19, and CI is green on `main`.
- D2. The game is live on GitHub Pages and the smoke test passes against the live URL.
- D3. `v1.0.0` is tagged and released.
- D4. The docs listed in §19.2 are complete and accurate.
- D5. The secret scan is clean across the whole history.
- D6. Spending is within the caps, with totals in `docs/SPEND.md`.

---

## 25. Final handover report

Finish with one message in this form, and save the same text as `docs/HANDOVER.md`. The owner's kickoff sets a goal that is judged on this message, so include the evidence itself, not a description of it.

1. The play link and the repository link.
2. The full final output of `npm run verify`.
3. The Definition of Done checklist from §24, every line ticked, each with its evidence.
4. The output of `gh run list --branch main --limit 1`.
5. The live smoke test: the HTTP status of the play link and the test output.
6. What was cut or changed from this brief, and why.
7. Known issues, and the top five items in the backlog.
8. What was spent: music generations and minutes, images, against the caps.
9. What the owner should do first: play Greece on Super Easy, open the Sound Test with the listening checklist beside it, and where to change a balance number or retake a track.
10. One honest paragraph on what you are least sure about.

