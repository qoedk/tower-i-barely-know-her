# QA pass after the map rework (29 Nov 2026)

One QA worker played, captured and measured all seven reworked worlds and every screen, and fixed what it
found. This file records what was checked and how, what was fixed, what is still open, and the numbers.

Everything was run in headless Chromium with software GL (`/opt/pw-browsers/chromium`), on the dev server for
captures and on the production build for the browser tests and the performance runs.
**Firefox and WebKit could not be run in this container** (only Chromium is installed). They run in CI: the
workflow had no such job, so `e2e-cross-browser` was added to `.github/workflows/ci.yml` (a Firefox and a
WebKit leg, `E2E_ALL_BROWSERS=1`). It has not run yet; treat the first run as untested ground.

## How it was checked

- **By eye.** About 150 captures taken and most read, one by one or as contact sheets: every world idle at
  1280×720, Greece and Aztec at 390×844, mid-assembly and mid-collapse (captured for all seven, a sample
  read), in a late-wave battle with twenty maxed towers of all ten types and every
  ACTIVE power fired, both bosses close up at three points on the road, Her after leaks, every easter egg spot
  zoomed in, every screen at four sizes and at 130% text.
- **By measurement**, with scripts driving `window.__game`:
  - *Occlusion.* A ray from the camera to feet, chest and head of a soldier every eighth of a tile along every
    ground route, against all static geometry. The same for five points on every buildable tile and for every
    egg spot.
  - *Picking.* The centre of every BUILD and HIGH tile projected to the screen and picked back, at 1280×720,
    1024×768, 390×844, 844×390 and after live resizes down to 320×568.
  - *Placement.* A real mouse click on every buildable tile of every world with a tower locked in.
  - *Interface audit.* On every screen: controls without an accessible name, controls off screen or covered by
    another, clipped or off-screen text, text under 12 px, targets under 40 px on touch, sideways page scroll.
  - *Keyboard.* Tab through every screen checking each stop is on screen, named and shows a focus ring.
  - *Leaks.* Live `StageView`, `Sim`, `WebGLRenderer` and `BufferGeometry` objects counted through the DevTools
    protocol across open and close cycles; heap after forced collection (`npm run perf -- --cycles 21`).

## Per world

Hidden road is the longest stretch where a soldier is fully out of sight. "Build tiles" is tiles clicked through
the real canvas and tiles placed. All seven: assembly and collapse ran without errors and the frames read (Kanagawa
assembling, Japan collapsing) looked right, bridges and props moving with their tiles; save in the middle of wave 4, reload, Continue and win worked; a full Super Easy
win produced no console errors or warnings.

| World | Hidden road (tiles) | Build tiles clicked / placed | Eggs: spots seen and clicked | Notes |
| --- | --- | --- | --- | --- |
| Greece | 0.5 at the bridge (13, 5.6) | 159 / 159 | 7 / 7 | Front quay terrace is plain: see Requests |
| Egypt | 0.25 at Her foot | 139 / 139 | 9 / 9 | |
| Aztec (redrawn map) | 0.25 at Her foot | 103 / 103 | 9 / 9 | Checked last, on the new map; two-entrance battle at wave 6 reads clearly at both sizes |
| Norse | 0.4 at the rock stack stair | 143 / 143 | 9 / 9 | Snowfall geometry was never freed (fixed) |
| China | 0.6 at each over-under stair foot | 129 / 129 | 8 / 8 | Koi spot 3 hides behind the bank: see Requests |
| Japan | none | 126 / 126 | 8 / 8 | Seven build tiles sit behind the keep; it fades when one is hovered, as designed |
| Kanagawa | none | 90 / 90 | 9 / 9 | Paw spot 1 was under the Prepare banner (fixed); The Wave with tide tiles, greyed towers and captions looked right |

The four time-gated eggs (axolotl, troll, koi, butterfly) and the rabbit were each caught while showing and
clicked through the interface. No egg is on or over a path or build tile on the current maps. No tile was
unpickable and nothing buildable lies under a deck.

Bosses, thirteen of fourteen seen on the field (the Nian was not captured: the re-forming General was still
alive when it should have appeared): Jötunn's face was lost under tall pale back spikes (fixed: spikes lowered
and darkened, head raised, eyes enlarged, side lamps); the Terracotta General had no face walking away (fixed:
slit eyes fired into the back of the helmet). Ink Octopus and Umibōzu read from both directions as they are.

## Per screen

Sizes: 1280×720, 1024×768, 390×844 and 844×390 (the brief's phone size is landscape), then 130% text at the
last three and the keyboard pass at the first.

| Screen | Result |
| --- | --- |
| Title (fresh, and with live diorama and Continue) | Clean at all sizes |
| Profiles, world map, briefing | Clean; Enter in the name field creates the profile; arrow keys move the difficulty |
| Stage HUD, prepare banner, tutorial prompt | Phone portrait: tower bar now two rows of five. Phone landscape: prompt moved beside the island |
| Tower panel, fork dialog | Clean; on a phone the panel covers the tutorial's Skip button while open (minor, open) |
| Pause menu, restart confirm, stage settings sheet | Clean; focus held inside, Esc closes in order |
| Boss bar and name card | Card moved off the island centre (bottom, smaller; top-left on a phone on its side) |
| Results, win and loss | Clean |
| Shop, codex (six tabs), achievements, settings, Sound Test, credits | Clean; Esc now leads back wherever focus rests; codex health reads "Health in wave 1" |

Accessibility: every control has an accessible name and a visible focus ring; nothing clips at 130% text; sound
captions appear for wave, bell, boss, leak, silence and the stage event; colour-blind mode adds badges to the
affinity arrows; reduced motion skips assembly and collapse and was run through a stage event without errors.
Double tap never zooms the page (`visualViewport.scale` stays 1; `touch-action: none`).

## Fixed (18)

1. **Leak: a `WebGLRenderer` (and eleven geometries) survived every stage and every title diorama**, about
   150 kB a stage. There is now one renderer per canvas.
2. **Console warning on the second stage of a session** (`texImage3D: FLIP_Y…`): the new renderer inherited the
   old one's pixel-store flags. Gone with fix 1.
3. **Norse's snowfall was never disposed** (`Points` was skipped by the disposal walk).
4. **A click on the exact centre of some tiles picked a neighbour** (Aztec, Norse, Japan): the pick ray crossed
   half levels on tile corners. This is where the browser tests click.
5. **Phone on its side: the Cancel button covered the confirm tick** for towers on the island's back rows, so
   they could not be placed.
6. **Phone portrait: three of ten tower slots were off screen with no hint.** Two rows of five.
7. **Boss name card covered the island centre.** Moved and shrunk.
8. **Kanagawa's paw egg could not be clicked behind the Prepare banner**; the banner and boss bar no longer
   take clicks.
9. **Island-wide powers (Absolute Zero, Heaven's Verdict, Grand Peal) laid bands several tiles wide over the
   whole fight.** Now one thin pale ring each.
10. Jötunn's head. 11. Terracotta General from behind.
12. **Meta counted a lost stage when a won run carried into endless later fell** (unit test added).
13. A results card from a stage that ended could appear over a stage started inside the same beat.
14. Esc did nothing on a menu page once Tab had run off the end of it.
15. Codex health label. 16. Tutorial prompt and Cancel button placement on small screens.
17. Flaky browser tests: see below.
18. **No keyboard-only tower placement** (found by this pass, fixed after it). A tile cursor (arrows or W A S D,
    Enter, G) places, selects and aims; `[` and `]` step through the towers; one polite live region says what
    happened (`tests/e2e/keyboard.spec.ts`).

## Tests

- New `tests/e2e/worlds.spec.ts` (10 tests): each of the seven worlds opens, assembles inside the draw budget,
  picks every build tile true and is won on Super Easy with no console output; Japan is reloaded mid-wave,
  continued and won; three stages in a row leave no warnings and no geometry behind; touch placement on a phone
  on its side, with a double tap locking the tower and not zooming the page.
- Flakiness: the suite draws in software and shares the machine. Workers are capped at half the cores (at most
  three, `E2E_WORKERS` overrides), the test limit is 240 s and the expect limit 15 s, boot and audio unlock wait
  up to 60 and 90 s on state, and two fixed sleeps became polls. No assertion was loosened.
- `npm run perf -- --cycles N` is new: open and close stages across all worlds and fail on heap growth between
  rounds or climbing geometry and texture counts.

## Performance

Stress scene (40 maxed towers, 150 enemies, production build, 1280×720). Frame times are software GL on a
shared four-core container and say nothing about a real GPU; draw calls, heap and sizes do not depend on it.

| World | Draw calls (budget 150) | Mean frame, software GL | Heap over the run |
| --- | --- | --- | --- |
| Greece | 37 | 51 ms | −18% |
| Egypt | 42 | 49 ms | −2% |
| Aztec | 42 | 48 ms | −4% |
| Norse | 36 | 100 ms | −2% |
| China | 40 | 72 ms | −18% |
| Japan | 37 | 59 ms | −3% |
| Kanagawa | 59 | 156 ms | −9% |

Initial JavaScript 344 kB gzipped (budget 600); first load before music 1.29 MB (budget 5).

Open and close, 21 cycles through all seven worlds with the title diorama between: heap after collection grew
**3.9% from round 2 to round 3 before the fix and 1.0% after** (24.1 → 24.3 MB on Greece). A separate
nine-cycle count of live objects showed one renderer, one stage view and a constant 438 geometries after the
fix, against two more renderers and 22 more geometries every cycle before it.

## Robustness

- Save mid-wave, reload, Continue, play to victory: all seven worlds, identical wave, coins, lives and towers.
- Damaged saves (unparseable text, empty object, unknown world, tower on a road tile, truncated run, version 0,
  a future version): the game boots to the title every time with no console output; a bad run is dropped and a
  bad profile falls back to its backup.
- Fourteen rapid start and quit cycles, some 30 ms apart: one canvas, no stray sky layers, no errors.
- Live resize through six sizes and both orientations during a wave: every tile on screen and picking true.
- Frame loop stalled during the collapse (a hidden tab): the next screen still arrives. Hiding the tab mid-run
  saves the run.
- A won run continued into endless starts wave 11 with its towers; falling there leaves `stagesLost` alone.

## Still open

- **Firefox and WebKit: not run here** (see top).
- **Frame rate on a real GPU is unmeasured** (§22.7 asks for it); Kanagawa and Norse are the heaviest in software.
- Bosses still turn their backs when the road runs away from the camera; only the General got a rear face.
- At 844×390 the island is small: the bars leave it about 200 px of height. Pinch zoom works.
- On a phone the open tower panel covers the tutorial's Skip button.
- Bridge hand ropes on Aztec and Norse still stretch the "no rail" rule in `docs/MAPS.md`; they hide nothing
  in the occlusion measure.
- Leak cracks on Her: leaks were forced and Her captured on every world, but no crack could be made out at
  that zoom. Not confirmed either way.
- Not looked at in this pass: per-tier tower silhouettes one by one, the Sound Test by ear, contrast ratios
  measured rather than judged, colour-blind simulation of the scenes themselves.

## Requests (data files this worker does not own)

1. `src/data/worlds/china.ts`, egg `china.koi`, third spot: `{ x: 9.4, y: -0.08, z: 11.4 }` →
   `{ x: 9.2, y: -0.08, z: 10.9 }`. It is within 0.1 of the pond's front edge and the bank hides it.
2. `src/data/worlds/greece.ts`, a cluster for the plain quay terrace: terrain row 12, column 15 `.` → `s`
   (and open one rim `s` tile that carries no prop, for example row 13 column 17, to hold the build count), then
   add `{ type: 'olive', x: 15, z: 12, rot: 0, scale: 0.85 }`,
   `{ type: 'amphorae', x: 15.3, z: 12.3, rot: 0, scale: 1, n: 2 }` and
   `{ type: 'column', x: 14.7, z: 11.8, rot: 0, scale: 0.7, n: 0 }`.
