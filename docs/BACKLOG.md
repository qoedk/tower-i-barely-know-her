# Backlog

What is not in v1.0.0: the open issues found by QA and the balance pass, the work the owner has planned for
after the release, and the brief's own boxed backlog (§23). The owner's wider list of ideas is
`docs/IDEAS.md`.

## Top five

1. **Run the game on real hardware and in the other browsers.** Nobody has played it by hand on a real GPU
   or a real phone, the frame rate is unmeasured outside software rendering (`npm run perf -- --headed`), and
   the Firefox and WebKit journeys have never run (the CI job `e2e-cross-browser` exists and runs for the
   first time on the release pull request). Fix what they find.
2. **Listen to the audio.** Nobody who built it has heard it. Go through `docs/LISTENING_CHECKLIST.md`;
   retake or drop any bed that fails (`.claude/rules/audio.md`).
3. **An engine rule against control-lock stalemates.** About fifty Frost towers with ten Hourglasses can
   hold Kanagawa's boss for ever without killing it (one Explorer-bot run in fifty on Easy reaches the 40
   minute limit, so a full `npm run balance` exits 1). It needs a rule, for example control resistance that
   grows while a boss is held, not a number.
4. **A superpower pass.** In paired bot runs the two powers of every tower are lopsided (ALWAYS ON is the better choice in 80% of Catapult pairs, 74% of Frost and 60% of Hourglass, ACTIVE in 59% of
   Arcane; `docs/balance/towers.md`), and Archer, Catapult,
   Frost, Arcane, Bell and Crane appear in more than 85% of winning builds once everything is unlocked.
5. **Steady the one flaky browser test** (`tests/e2e/theatre.spec.ts`, "the Greek bridge…"): its pick of the
   sunken-court tile at (14.2, 2.8) sometimes returns nothing (2 failures in 6 runs during release checks).
   Then even out the late-campaign Hard curve (Japan 36% sits below Kanagawa 48%; Hard with boosts is 78% in
   both against the brief's 85%; Kanagawa runs 13.3 minutes on Medium against 9 to 13).

## Open issues (all judged P2)

From `docs/history/QA.md` and `docs/balance/NOTES.md`:

- Bosses turn their backs when the road runs away from the camera; only the Terracotta General has a rear face.
- At 844×390 the island is small (the bars leave it about 200 px of height). Pinch zoom works.
- On a phone the open tower panel covers the tutorial's Skip button.
- Bridge hand ropes on Aztec and Norse stretch the "no rail" rule in `.claude/rules/worlds-and-maps.md`.
- Leak cracks on Her could not be made out in QA captures; not confirmed either way.
- The Nian was not captured on the field in QA (thirteen of fourteen bosses were seen).
- Greece's bosses (the Minotaur's Charge; Talos's Vent and Glowing Bronze) have no simulation scenario test of
  their own, and no browser test clicks a curiosity.
- Curiosities are pointer-only; Tab does not move focus into the canvas.
- The dev panel lacks the brief's overlays (paths, ranges, tile types) and a seed field.
- Auto quality is chosen from the core count and screen size, not from a start-up benchmark; the tiers set
  pixel ratio and particle counts only (no soft shadows or bloom exist to switch).
- No tension music beds were generated; a drone layer covers bosses.
- Not checked: per-tier tower silhouettes one by one, measured contrast ratios, colour-blind simulation of the
  scenes, the Sound Test by ear.
- The committed art review sheets (`docs/screenshots/review/`) predate the map rework.
- `vite-plugin-pwa` is listed in `package.json` but unused (the build uses `tools/pwa/plugin.ts`).
- Comments in `src/data/balance.ts` and `tools/balance/tune.ts` cite decisions "27" and "26"; they mean 17 and 29.
- Repository chores from the brief not done: tags `v0.5.0` to `v0.9.0`; a ruleset on `main` requiring CI (§19.8);
  `docs/ART_DIRECTION.md` (the art direction is BRIEF §5).

## Planned after release (owner's instructions)

1. **Training ground** (DECISIONS 22a): a practice stage with one long road, an endless march of all five
   roles, unlimited coins and no lives lost, with prompts that walk through each tower. In progress at release.
2. **Promo teaser** (DECISIONS 20): about a minute, from real gameplay footage, inside the existing spending caps.
3. **Bonus stages** (DECISIONS 26 to 28), only if time allows: a stadium concert stage, which is private to the
   owner and never pushed to this public repository, and then an impossible-geometry stage.
4. **Easter eggs are found under pressure** (DECISIONS 53): each egg takes a fresh random spot on every stage
   start, including a restart, and is hidden and unclickable before wave 1 and while paused.
5. **Fixed in 1.24.0.** The pause menu stepped aside for a selected tower and left only Resume; the pill now has a Menu button, and `tests/e2e/endless.spec.ts` quits at wave 24. **Bug (owner report, 2 Dec): there is no way out of endless mode after a while.** Late in a run the player
   can no longer get back to the map or end the run. Find when the pause button or "Quit to map" stops being
   reachable (late-wave overlays or HUD covering it, a phase the pause menu ignores, input blocked), fix it so
   leaving endless is always possible and ends with the results screen, and add an e2e test that plays endless
   well past wave 10 and then quits.

## The brief's boxed backlog (§23)

1. **Shifting architecture** (the owner's favourite idea): see the design note below.
2. App wrappers for iOS, Android and desktop. The save layer already sits behind `SaveBackend` (`src/save/backend.ts`).
3. Gamepad support.
4. More maps per world, and a harder tier beyond Hard.
5. Cloud saves.
6. Translations. Every string is already in `src/i18n/`.
7. A level editor and shareable seeds.
8. A daily challenge.
9. A photo mode.

### Design note: shifting architecture

One piece of moving architecture per stage that the player taps to re-route enemies, on a cooldown.

**What exists.** Every map's data reserves a site, `MapDef.shiftSite` (`{ x, z, kind, note }`), and nothing
reads it yet:

| World | Site (x, z) | Kind | Idea |
|---|---|---|---|
| Greece | 13, 8 | rotating stair | the stair into the sunken court swings round to climb the wall further west and skip the loop |
| Egypt | 9, 9 | swing bridge | the rope bridge swings to a second quay and sends the road straight up the gorge |
| Aztec | 15, 11 | drawbridge | a canoe bridge at the plaza sends the west causeway straight to the terrace stair |
| Norse | 12, 9 | rope bridge | the bridge is re-hung so the route skips the rock stack |
| China | 13, 9 | swing bridge | the last span of the causeway swings to the east bank and skips the moon gate |
| Japan | 4, 8 | sliding screen | a screen wall slides aside and opens a short cut to the keep |
| Kanagawa | 10, 12 | draw pier | the plank span draws back with the tide and sends the route round |

**How it could work.** Each site would name two alternative route segments that share a start junction and
an end junction. Because an enemy stores a route index and a distance along it, the simplest sound rule is:

- An enemy that has **already passed the junction** keeps the segment it is on, to the end.
- An enemy **before the junction** takes whichever segment is open when it reaches the junction.
- Both segments stay drawn as road at all times; the moving piece is what shows which is open.

**Telegraphing.** The piece moves slowly (about two seconds) with a sound, the closed segment dims, a
marker at the junction points down the open one, and the "next wave" preview shows the route in use. The
tap has a cooldown shown on the piece itself, like a superpower ring.

**Constraints.** The simulation must stay deterministic, so a shift is a `Command` in the log like any other;
the snapshot must record the site's state; the bots need to be told about both segments; and both segments
must obey the map rules of `.claude/rules/worlds-and-maps.md` (one tile wide, nothing hidden for more than a tile).
