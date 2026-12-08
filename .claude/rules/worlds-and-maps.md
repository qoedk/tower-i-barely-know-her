---
paths:
  - "src/data/worlds/**"
  - "src/data/bonus/**"
  - "src/data/practice/**"
  - "src/render/worlds/**"
  - "src/render/bosses/**"
  - "src/sim/abilities/**"
  - "src/sim/events/**"
  - "src/sim/map.ts"
  - "src/ui/Island.tsx"
  - "tests/sim/map.test.ts"
  - "tests/sim/roads.test.ts"
---

# Worlds and maps

Worked examples: Kanagawa for a campaign world (its files in every folder below), Ink for a bonus stage, Greece for a map with height.

## A new campaign world

- Its own files: `src/data/worlds/<id>.ts` (`WorldDef`: palette of at most six named hues, map, mini-boss and boss as `BossDef`s with abilities, `fears` and `shrugsOff`, music key, three curiosities with two or three spots each, ten waves, `unlocks: []`), `src/sim/abilities/<id>.ts`, `src/sim/events/<id>.ts` (only with a stage event), `src/render/worlds/<id>.ts` (`WorldArt`: scenery, Her as the monument, enemy skins, curiosity models, sky layers, bridges, the Champion's dress, live decoration in `animate`), `src/render/bosses/<bossId>.ts` for both bosses (a signature idle and wind-up), `src/i18n/parts/<id>.ts`, `tests/sim/<id>.test.ts` (map valid and walkable, curiosity spots no tower can hide, each ability does what its data says, the stage event, one full run a competent build wins).
- One entry each in: `src/data/worlds/index.ts` (`WORLD_LIST`, campaign order), `src/sim/abilities/index.ts`, `src/sim/stageEvents.ts`, `src/render/worlds/index.ts`, `src/render/bosses/index.ts` (`registerBoss`), `src/i18n/en.ts`, `src/ui/Island.tsx` (`MONUMENT`, `GROWTH`), `src/data/balance.ts`, `src/audio/manifest.ts`, `src/audio/sounds/worlds.ts`, `tools/audio/prompts.ts` (then `bun run audio:music --init`, which is free), `tools/sim/pin.ts`, and `HELD` in `tests/sim/roads.test.ts`.
- `tests/sim/core.test.ts` validates every registered world's map by itself.
- No existing world's fingerprint may move (sim rule).

## A bonus or practice stage

- **Bonus**: an id in `BONUS_IDS`, a world in `BONUS_STAGES` (`src/data/bonus/`), a row in `BONUS_BALANCE` and `BONUS_AFTER`, a `WorldArt`, a `PRACTICE_SCENES` entry and a bed timbre, the two tables in `src/ui/Island.tsx`, strings. Its boss effects can be registered with `registerFx` from its `WorldArt` file (as `src/render/worlds/ink.ts` does).
- **A wonder** (decision 56) is a bonus stage whose id is in `WONDER_ORDER` (`src/data/bonus/index.ts`): the map lists it under "The ancient wonders" instead of among the doors off the map. It is built to a campaign world's standard (its own abilities, both bosses' models, a `tests/sim/<id>.test.ts`), opens after Kanagawa, and plays a procedural bed.
- **Practice**: an id in `PRACTICE_IDS`, a `StageWorld` (a `WorldDef` without bosses, eggs or waves) in `PRACTICE_STAGES`, a `WorldArt`, a `PRACTICE_SCENES` entry and a bed timbre.

## What a map is

`MapDef` (`src/data/types.ts`):

| Field | Meaning |
|---|---|
| `terrain` | One char per tile: `P` path, `.` build, `H` high build (+15% range), `~` water, `#` blocked, `s` scenery ground, `E` entrance, `M` Her, space for no island. |
| `elevation` | Same grid, one digit per tile: ground height in half units, `0` to `8`. Write it out in full once a map has relief. |
| `routes` | Per route, the corner tiles from an entrance to Her; segments axis-aligned, one tile a step. |
| `bridges` | Optional `{ from, to, style? }`: two path tiles in one row or column with at least one tile between. A route stepping from one end towards the other always takes it, whole. |
| `portals` | Optional `{ from, to, kind?: 'door' \| 'seam', mark? }`: a one-tile jump taken where two consecutive corners are `from` then `to`. A `door` shrinks the walker out and grows it back (frames are scenery, both sharing a `mark`); a `seam` joins tiles one step apart on screen along the (1, 1, 1) diagonal. Flyers ignore portals. |
| `airRoutes` | Control points for the flyers' curve, 1.2 above the highest ground. |
| `reefs` | Optional water tiles the art fills with a rock (`GameMap.mooredAt`). |

`mapStats(new GameMap(def))` gives route lengths, build tiles, `H` count, relief and bridges; `new GameMap(def).routes[0].points` lists distances along a route.

## Map rules the tests enforce

- **One ribbon**: the path is exactly one tile wide everywhere; `wideRoad(map)` (`src/sim/map.ts`) must be empty. Two legs crossing in a plus is fine; two running side by side is not.
- **Not a big S** (`tests/sim/roads.test.ts`, `BAR`): at least 12 corners, no straight over 7 tiles, and the road meets itself at least once (over its own earlier stretch on a bridge, or a switchback or loop running beside itself). A road that zig-zags in lines on purpose may have straights up to 12. Each world in `HELD` is held to it, each road separately.
- **Bridges**: the deck clears walkable path beneath by 1.5 units and other ground by 0.5; at most 5 deck tiles; no deck over the entrance or Her; no two decks over one tile; nothing built under a deck (`GameMap.buildable`).
- **Portals**: both ends plain `P` tiles, neither under a deck.
- **Ranges are 2D**; height never changes reach. Only `H` gives range.

## Map rules that are judgement (David's)

- One or two bridges and two or three levels of relief. Steps on the path are half a unit (a full unit at most); Her (3 to 4 units, the tallest and most ornate thing) stands highest.
- The camera looks down the diagonal from +x, +z: something raised k units is drawn over the ground k tiles behind it, at (x − k, z − k). So ground rises towards the back (smaller x and z), ground in front of a stretch of path is at most half a unit above it, no plateau stands in front of build tiles, and the path never runs behind a tall block for more than a tile.
- Decks are thin, open slabs with piers only, never a parapet or kerb; a world's `bridge` builder keeps the walking surface a full tile wide in `pal.path`.
- Props stand on `s`, `#` or `~` only, 0.2 clear of a path tile's edge; some small clusters inside the island, low or against a taller wall. Arches over the path are scenery (`Geo.arch`); there are no roofed tunnels.
- The road's shape belongs to its world (alleys, switchbacks, a spiral) and stays traceable by eye. At most two pairs of doors.

## Content

- **Respect**: enemies and bosses are monsters, automata, spirits, animals and soldiers. Gods of the ancient pantheons are allowed; nothing sacred to a living religion as an enemy, a joke or a drawing. A building may be what it is. Invented geometric marks, never a real script.
- **Calm**: slow, eased motion, nothing flashes, reduced motion holds `WorldArt.animate` still. Colour is never the only signal: a shape or mark goes with it.
- **Phones**: frame the island for an upright phone and a phone on its side; leave `diagonalOnly` unset unless the art is an optical trick.
- **Performance**: scenery bakes into the ground batch (one draw call); live decoration is a handful.

## Real cities (Copenhagen to Cape Town)

- **The layout resembles the city**: the water where the water is, five or six famous places in roughly their true relation, on a 24 by 15 board. Rob's road sketches are in `docs/sketches/` (blue is the road, the ringed eye is Her): inspiration, not instructions.
- **Her is the city's monument**, known at a glance at phone size (Amalienborg, the Sagrada Família, the Eiffel Tower, St Stephen's, the Parliament, the Duomo, the Opera, the Elbphilharmonie, Strasbourg's cathedral, Kronborg, the Arctic Cathedral, Table Mountain); other landmarks are places on the board.
- **The same style as every world**: flat colours, soft blocks, the same camera. No photographs, logos, text on buildings or current national flags.
- **Leave out** real living people, brands and shop names (a named building the owner asks for, such as Hamburg's Grand Elysée, is drawn as the building with no name, sign or logo), the Little Mermaid statue (in copyright until 2029), and anything religious: churches are architecture only. Bosses and enemies come from the city's folklore, weather, trades and habits, never a real person or a tragedy.
- **The two allowed winks at living people**, both at Rob's request: the San Siro nod in Milan, something a fan knows at once (a runway stage, friendship bracelets, the number 13), never her name, face, figure, lyrics, titles, logos or artwork; and the Striker in Oslo, a tall fair-haired footballer with a topknot who sits cross-legged when hurt, never a name, face, number, club, kit or crest.
- **Landmarks are the real buildings in this style**: true proportions and the one feature that names each (the Opera's white slope into the fjord, the Munch Museum's bent top, the City Hall's two brick towers), drawn in flat colours and clean blocks like the rest of the board, and shorter than Her.

## Look at it

`bun tools/shot.mjs --world <id> --out <scratch>/a.png` (1280x720), then `--size 412x915 --touch 1` and `--size 915x412 --touch 1` for phones. `--enemies <d,d,...> --hud 0` stands soldiers at route distances to find anyone the art hides (on the deck, under it, behind every tall block); `--script "g.dev('jumpWave', 10); g.play(); g.advance(300)"` reaches the boss. Open the PNGs: Her reads tallest, the road is traceable at a glance, no build tile is hidden, both bosses are recognisable in silhouette.
