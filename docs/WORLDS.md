# The further shores: building a new campaign world

The campaign goes on past the seven shores (decision 44, owner's request of 29 Nov). Five worlds are named and
ordered; each is built by one worker and released by itself. A sixth stage, a chess world, is a bonus stage
(`src/data/bonus/`, like the Impossible Stair) and is not covered here.

| Order | Id | Name and title | Tier | The idea |
|---|---|---|---|---|
| 8 | `saintmichel` | Mont-Saint-Michel, The Abbey in the Tide | 7 | A tidal island. The sea comes in over the low causeway and sands on a rhythm (Kanagawa's `tide` layer and stage event are the model): ground that floods and returns. The abbey spire is Her. |
| 9 | `venice` | Venice, The City on the Water | 8 | Canals everywhere, little dry ground: the map on which the four water forms (decision 39) matter most. Arched bridges, gondolas that travel as live props. |
| 10 | `faroe` | The Faroe Islands, The Falling Waters | 9 | Sheer green sea cliffs, turf roofs, a waterfall that falls straight into the ocean. High ground and long drops: `H` tiles are the prize. |
| 11 | `india` | Maharaja India, The Marigold Court | 10 | The one land-first world: a palace, a stepwell, jali screens, marigold and peacock colours. The richest palette of the twelve. |
| 12 | `atlantis` | Atlantis, The Drowned Colonnade | 11 | Under the sea: sunken colonnades, kelp, shafts of light, whale song. The biggest new art problem, so it is last. |

The ids are already in `WORLD_IDS` (so each world's place in the scaling never moves) and each already has a
placeholder row in the tables below. A world is "built" when its `WorldDef` is in `WORLD_LIST`; until then the
map shows its card as "soon" and nothing else knows about it.

## Read first

`CLAUDE.md`, `docs/WORKER_GUIDE.md` (its rules hold here, except that you commit **without** any
`Co-Authored-By` line and never name a model in a commit), `docs/MAPS.md` (the map rules, and the owner's limit:
one or two bridges, two or three levels, a path the eye can trace in two seconds), decision 39 (water forms) and,
as the worked example of a whole world, Kanagawa: `src/data/worlds/kanagawa.ts`, `src/render/worlds/kanagawa.ts`,
`src/sim/abilities/kanagawa.ts`, `src/sim/events/kanagawa.ts`, `src/i18n/parts/kanagawa.ts`, `tests/sim/kanagawa.test.ts`.
The Ink Mountains (`ink` in the same folders, a bonus stage) is the most recent stage added and shows the same
steps end to end.

## What a world is, file by file

Create (yours alone):

| File | What |
|---|---|
| `src/data/worlds/<id>.ts` | The `WorldDef`: palette (at most six named hues), map (terrain, elevation, routes, air routes, bridges, scenery, optional `tide` and `reefs`), mini-boss and boss (`BossDef` with abilities), `fears` and `shrugsOff`, music key, three curiosities with two or three spots each, ten waves. `unlocks: []` (every tower is won by Kanagawa). |
| `src/sim/abilities/<id>.ts` | The two bosses' abilities, pure and deterministic (`sim.rng`, `sim.tick` only). Reuse an existing ability where it fits. |
| `src/sim/events/<id>.ts` | Only if the world has a stage event (Mont-Saint-Michel's tide). |
| `src/render/worlds/<id>.ts` | The `WorldArt`: scenery builders, Her as the monument (3 to 4 units, the tallest and most ornate thing on the island), enemy skins, curiosity models, sky shapes in parallax layers, bridges, the Champion's dress, live decoration in `animate` (slow, eased, honours reduced motion). |
| `src/render/bosses/<miniBossId>.ts`, `<bossId>.ts` | The two boss models with a signature idle and wind-up. |
| `src/i18n/parts/<id>.ts` | Every string: blurb, Her, the two bosses (name, epithet, counter), five enemy names, ability names, three curiosities, any stage event lines. |
| `tests/sim/<id>.test.ts` | The map is valid and walkable, every curiosity spot is where no tower can hide it, each ability does what its data says, the stage event if any, and one full run that a competent build wins. |

Register (one line or one entry each; these files are shared, so touch only your own lines):

`src/data/worlds/index.ts` (add to `WORLD_LIST`, in campaign order), `src/sim/abilities/index.ts`,
`src/sim/stageEvents.ts` (if you have an event), `src/render/worlds/index.ts`, `src/render/bosses/index.ts`,
`src/i18n/en.ts`, `src/ui/Island.tsx` (replace your `plainTower` with a drawing of Her; set your `GROWTH`),
`src/data/balance.ts` (tune your row), `src/audio/manifest.ts` and `src/audio/sounds/worlds.ts` and
`tools/audio/prompts.ts` (your row is there; refine the key, timbre and prompt if the world wants it, then run
`npx tsx tools/audio/music.ts --init`, which is free), `tools/sim/pin.ts`.

Do not touch: `src/data/types.ts`, `src/sim/sim.ts`, `src/render/stage.ts`, another world's files, anything in
`src/ui` but `Island.tsx`. If you need a change there, say so under "Requests" in your report. Never change a
number that another world reads: no existing world's hash may move (`tools/sim/pin.ts` prints them; run it
before and after).

## The road must not be a big S (owner, 30 Nov)

The owner's words on the first four of these worlds: "Venice and Faroe island maps are a bit too simple. They
are just big S shapes." He was right about all four: they had 6 to 8 turns and straights of 12 to 15 tiles,
where Greece has 10 turns and no straight over 7, Norse 14 and 6, China 16 and 6, Japan 20 and 6, Kanagawa 12
and 6 (print them all with `roadShape` in `tests/sim/roads.test.ts`). Decision 50 records it.
This overrides the earlier "a path the eye can trace in two seconds" wherever the two pull apart: readable, yes,
but with something to read.

`tests/sim/roads.test.ts` holds every world on its list to this bar, measured from the route itself:

- at least **12 turns**;
- **no straight longer than 7 tiles**;
- the road **meets itself** at least once: it crosses over or under its own earlier stretch on a bridge (as
  Greece's does), or two stretches that are at least 12 tiles apart along the road run within two tiles of each
  other for three tiles or more (a switchback, a spiral, a loop round a square or a lake). That is what gives a
  tower two passes for one place, and it is what an S does not have enough of.

A second road is allowed and welcome where the world suggests one (Aztec and China each have two gates): each
road is held to the bar by itself.

Beyond the numbers: the shape should be its world's own. Alleys and little squares in Venice, switchbacks up a
cliff and a loop round the lake in the Faroes, the stepwell's flights in India, a spiral through the ruins in
Atlantis. Look at Greece, Norse, Aztec and Kanagawa for the standard. One or two bridges and two or three levels
still hold (decision 25).

## The cities (owner, 30 Nov)

After Atlantis the campaign goes on through real cities the owner has visited: Copenhagen, Barcelona, Paris and
two more to be named. His words: "for the real cities, remember the basic layout should kinda match the city and
also the monument tower should look like the relevant monument... like the Sagrada for Barcelona, use the Louvre
as a place but the Eiffel as the tower. In Copenhagen, remember Nyhavn, the palace can be the tower, but there's
also the lakes, Round Tower, etc to include. Remember to keep the same style of the rest of the maps." And on
roads: "Remember paths shouldn't be just straight S shape. Maybe even one could zig zag across in lines."

The first three are registered and not built: `copenhagen`, `barcelona` and `paris` follow `atlantis` in
`WORLD_IDS` (tiers 12, 13 and 14), each with a placeholder balance row (Atlantis's), a procedural scene, a plain
tower on its card and its own `src/i18n/parts/<id>.ts` holding a name, a modest title and its bed's name:
Copenhagen, The Merchants' Harbour; Barcelona, The Unfinished Spires; Paris, The Lamplit Quays. The builder may
refine the title. Everything under "What a world is, file by file" above applies to them as it did to the five.

The other three are registered in the same way and not built: `vienna`, `budapest` and `milan` follow `paris`
(tiers 15, 16 and 17): Vienna, The Chevron Roof; Budapest, The Two Banks; Milan, The Marble Forest.

What that means for a builder:

- **The layout resembles the city.** Someone who knows it should be able to say where they are standing: the
  water where the water is, the famous places in roughly their true relation to one another. It is a diorama on
  a 24 by 15 board, not a street map; choose five or six places and give each room.
- **The tower (Her) is the monument,** drawn so that it is known at a glance at phone size: Amalienborg's palace
  and octagonal square in Copenhagen, the Sagrada Família's spires in Barcelona, the Eiffel Tower in Paris.
  Other landmarks are places on the board (Nyhavn's coloured houses, the three Lakes and the Round Tower in
  Copenhagen; the Eixample's blocks, La Rambla and a mosaic terrace in Barcelona; the Louvre's courtyard, the
  Seine and its bridges in Paris).
- **The same style as every other world:** flat colours, soft blocks, the house palette discipline, the same
  camera. No photographs, no logos, no text on buildings, no flags that are a current state's.
- **His sketches are in `docs/sketches/`** (blue is the road, the ringed eye is Her). They are inspiration, not
  instructions: 1 is long lines back and forth, 2 a stepped V and a long loop, 3 a frame with a staircase cut
  across it, 4 a squared spiral to the middle. Copenhagen leans on 4, Barcelona on 3, Paris on 1.
- **Long lines are allowed when they run side by side.** The bar's "no straight over 7 tiles" was written
  against a lazy S. A road that deliberately goes back and forth in lines gives a tower two and three passes,
  which is the point of the bar, so `tests/sim/roads.test.ts` lets a straight run to 12 tiles on a road that
  runs beside itself for 8 tiles on end or more. Turns and "meets itself" hold as before.
- **Things to leave out.** No real living people, brands or shop names. Not the Little Mermaid statue (its
  sculptor's heirs enforce the copyright until 2029). The Sagrada Família is drawn as architecture only: no
  religious figures or symbols anywhere, and nothing sacred among the enemies, bosses or jokes (decision 24's
  line holds). Bosses and enemies are invented, in the game's dry voice, from the city's folklore, weather,
  trades and habits, never from a real person or a tragedy.
- **Six cities, not five** (owner, later the same day): "Vienna and Budapest and add Milan (with a nod to
  Taylor Swift at San Siro... a non copyright nod that is still recognisable)". Order after Paris: `vienna`,
  `budapest`, `milan`. Suggested towers: St Stephen's spire and chevron-tiled roof in Vienna (the Ring, the
  giant wheel in the Prater and a palace garden as places); the Parliament's dome and spires on the Danube in
  Budapest (the Chain Bridge, the castle hill on the Buda side, a yellow bath-house); the Duomo's forest of
  spires in Milan (the glass arcade, the castle, the canals and San Siro with its spiral ramp towers). Churches
  are architecture only, as for the Sagrada Família.
- **The nod at San Siro is the one allowed wink at a living person, and it is the owner's own request.** It is
  a curiosity or a piece of scenery at the stadium that a fan knows at once and nobody else needs to: a stage
  with a long runway into the crowd, friendship bracelets, a glittering microphone, the number 13, two
  nights in July. Never her name, face, figure, signature, lyrics, song or album titles, logos or artwork,
  and nothing from the private concert stage, which stays untouched (`CLAUDE.md` and the session's rules).
- **Music.** A builder generates nothing paid. The owner raised the cap on 30 Nov for one 120 s track per city
  (`docs/SPEND.md`); the lead generates it when the city is integrated. Until then the city plays the
  procedural bed registered for it, so tune that bed's key, scale and tempo to the place, and say in your report
  what instruments and mood the generated track should have.

## Rules that are easy to break

- **Respect.** Monsters, automata, spirits, animals and soldiers. Nothing sacred to a living religion: no saints,
  angels, deities or holy symbols as enemies, bosses or jokes, and none drawn. Invented geometric marks, never a
  real script. A building may be what it is (an abbey, a palace); Her is always the monument.
- **Original.** No name, shape or sound that resembles a specific existing game or artwork.
- **Calm.** Slow, eased motion; nothing flashes; reduced motion holds everything still.
- **Colour is never the only signal.** Anything two states share gets a shape or a mark as well.
- **Performance.** Scenery is baked into the ground batch (one draw call); live decoration is a handful of
  draw calls. The stress budget is 150 draw calls.
- **Phones.** The island is framed for an upright phone with the turned camera (decision 37) and for a phone on
  its side (decision 41): look at both. Unless the art is an optical trick, do not set `diagonalOnly`.
- **Music is not yours to generate.** The world ships on its procedural bed. The owner has approved one
  generated track per world; the lead generates it, within the caps in `docs/SPEND.md`.

## Balance

Your tier is your index in `WORLD_IDS` (Mont-Saint-Michel is 7). Health, speed and coins scale by tier from the
shared tables; your own knobs are your `WORLD_BALANCE` row. Start from the placeholder (Kanagawa's), then:

```
npx tsx tools/balance/tune.ts --world <id>                      # prints the Brute and boss values to put in your row
npm run balance -- --world <id> --bot competent,naive --leaks --seeds 10 --no-write
npx tsx tools/balance/probe.ts --world <id>
```

Aim for the bands the report checks (`tools/balance/stats.ts`): a competent bot wins Medium most of the time
and Hard sometimes; a naive one loses Hard. Each world should be a little harder than the one before it, by
its map and its bosses more than by raw health.

## Look at what you build

```
node tools/shot.mjs --world <id> --out <scratch>/a.png                       # 1280×720
node tools/shot.mjs --world <id> --size 412x915 --touch 1 --out <scratch>/b.png
node tools/shot.mjs --world <id> --size 915x412 --touch 1 --out <scratch>/c.png
node tools/shot.mjs --world <id> --script "g.dev('jumpWave', 10); g.play(); g.advance(300)" --out <scratch>/boss.png
```

Set `E2E_CHROMIUM_PATH=/opt/pw-browsers/chromium`. Open the pictures and judge them: Her must read as the tallest
thing, the road must be traceable at a glance, nothing may hide a building tile from the camera, and both bosses
must be recognisable in silhouette.

## Before you report

`npm run typecheck`, `npm run lint`, `npm test`, `npm run test:sim`, `npm run build`, then with the build in place
`E2E_CHROMIUM_PATH=/opt/pw-browsers/chromium E2E_PORT=<a port of your own> E2E_WORKERS=1 npx playwright test worlds art camera parallax layout --trace off`.
Commit on your branch with Conventional Commit messages. Do not push, open pull requests or merge.

Report in at most 250 words: what the world is (road length, bridges, levels, the two bosses and what they do,
the stage event if any), the balance table for Medium and Hard, the checks you ran with their results, the
screenshots you looked at and what you changed because of them, anything unfinished, and any Requests.
