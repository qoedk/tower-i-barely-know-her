# Building maps with height

> **Read this first.** All seven maps were reworked with this guide and then simplified. The owner's limit
> (DECISIONS 25) overrides anything looser below: **one or two bridges per map, two or three levels of
> elevation, and a path the eye can trace in a couple of seconds.** Checklist items 4 to 7 were written for the
> rework itself (they compare against the old maps) and are kept as a record.
>
> The small island in the Bridges section is the fixture in `tests/sim/map.test.ts`, not a shipped map. The
> shipped maps are in `src/data/worlds/`; their final figures (road length, bridges, build tiles, relief) are
> in `docs/GDD.md` §6. Greece as shipped has two bridges, three terraces and a sunken court, and its ground
> runs from the quay up to Her at the back.

For the world builders reworking a map after DECISIONS 16. Greece (`src/data/worlds/greece.ts`,
`src/render/worlds/greece.ts`) is the worked exemplar: read its map block alongside this page.

The aim: a touch more vertical, in the spirit of impossible-architecture dioramas but not as tall. Raised
sections, a bridge that carries the path over itself, a loop or switchback that makes some tower spots
strong and others weak. Calm and readable always wins over spectacular.

## What a map is made of

`MapDef` (`src/data/types.ts`) is a frozen contract; everything below is either what was always there or an
optional addition.

| Field       | Meaning                                                                                              |
| ----------- | ---------------------------------------------------------------------------------------------------- |
| `terrain`   | One char per tile: `P` path, `.` build, `H` high build (+15% range), `~` water, `#` blocked, `s` scenery ground, `E` entrance, `M` Her, space for no island. |
| `elevation` | Same grid, one digit per tile: the height of the tile's ground in half units, `0` to `8` (4 units).   |
| `routes`    | Per route, the corner tiles from an entrance to Her. Segments are axis-aligned and one tile a step.   |
| `bridges`   | **New, optional.** `{ from: [x, z], to: [x, z], style? }` each.                                       |
| `portals`   | **New in v1.2, optional.** `{ from: [x, z], to: [x, z], kind?: 'door' \| 'seam', mark? }` each. See Doors and seams. |
| `airRoutes` | Control points for the flyers' curve. It flies 1.2 above the highest ground, so it clears everything. |

Write `elevation` out in full, as Greece does, once a map has real relief: the digits under the terrain grid
are the only way to read the shape off the page. `makeElevation` (row levels plus overrides) is still there
for simple maps.

### Bridges

A bridge joins two **path tiles** in the same row or column that have at least one tile between them. Those
in-between tiles keep whatever terrain they have (path, water, build, scenery, nothing at all) and the path
is carried over them on a deck at the height of the two ends. If the ends differ in height the deck slopes
evenly.

```
  x: 0123456789012          elevation
     ' ....PPPPP.. '  2     ' 66666666666 '    high ground: the road comes back west along row 2,
     ' ....P...P.. '  3     ' 66666666666 '    turns south down column 5
     ' ....P...P.. '  4     ' 66666666466 '    (5, 4) is the north end of the bridge, level 6
     ' ....~...P.. '  5     ' 22220222222 '    water under the deck
     ' EPPPPPPPP.. '  6     ' 22222222222 '    the first pass, level 2: (5, 6) is crossed twice
     ' ........... '  7     ' 22222222222 '    (5, 7) is build ground under the deck: nothing is built there
     ' ....P...... '  8     ' 22226222222 '    (5, 8) is the south end, a pier head at level 6
     ' ....PPPM... '  9     ' 22226668222 '

  routes:  { main: [[1, 6], [9, 6], [9, 2], [5, 2], [5, 9], [8, 9]] }
  bridges: [{ from: [5, 4], to: [5, 8] }]
```

(This island is the fixture in `tests/sim/map.test.ts`.) The rules the engine enforces, in `GameMap`:

- A route that steps from one end of a bridge towards the other **always takes the bridge**, and must cross
  it whole. Nothing else needs declaring: the route's corners are written exactly as for a flat map.
- The deck must clear walkable path beneath it by **1.5 units** (three levels: a Brute is 1.2 tall and carries
  a health bar) and any other ground by 0.5.
- At most **5 deck tiles**, no deck over the entrance or Her, no two decks over one tile.
- Every step of a route is still one tile long, so a route's length is its tile count, bridge or not.

### Doors and seams (v1.2)

A portal is a one-way jump between two **path tiles**. A route takes it where two consecutive corners are its
`from` and then its `to`; nothing else in the route changes. The step is one tile long like every other, so a
route's length is still its tile count. Only the bonus stage (`src/data/bonus/paradox.ts`) has any.

```
  routes:  { stair: [[20, 10], [16, 10], [16, 6],   [2, 10], [2, 12], ...] }     (16, 6) then (2, 10): through the door
  portals: [{ from: [16, 6], to: [2, 10], kind: 'door', mark: 'sun' }]
```

- **`door`** (the default). The walker goes on past the centre of the `from` tile for the first half of the
  step, shrinking to nothing (`GameMap.doorScale`), and grows back out of the `to` tile over the second half. It
  is never anywhere in between. The frames are scenery: put one at the edge of each tile, 0.45 from its centre
  on the side the walker goes in or comes out, and give both the same `mark`. A mark is a shape first and a
  colour second (a disc under a round head, a lozenge under a pointed one). Hovering a door tile, or putting the
  keyboard cursor on it, draws a dotted line to its twin and says where it leads.
- **`seam`**. The camera looks down the diagonal (1, 1, 1), so a point and the same point moved by
  k × (1, 1, 1) are drawn in the same place. A seam joins two tiles that are a single step apart *on screen*
  though not on the plan: `to` must be `from` moved down (or up) that diagonal, plus one tile's step, and
  `GameMap` refuses anything else. Walkers cross it in a straight line on screen with no effect and no sound.
  That is how the endless stair closes: a real spiral of sixteen tiles climbs two units and ends two tiles in
  front of where it began, which is exactly where the camera draws its first step.

What the engine guarantees: both ends are plain `P` tiles (so nothing is built on a door), neither is under a
deck, and a route never takes a portal from a deck. Ranges stay 2D: a walker is at `from` for the first half of
the step and at `to` for the second, so each door is defended by the towers beside it. A shove or a rewind
across the half-way point takes the walker back through. Flyers ignore doors. Bots need no knowledge of them
(the route's points are real tiles and coverage is measured in 2D).

Keep it readable: two pairs of doors is plenty, never hide a door behind higher ground, and let each stretch
of road between doors be short and simple so that "in here, out there" can be said in one breath.

### Loops, crossings, stairs

- A route may visit a tile twice. Over and under needs a bridge; a **level crossing** needs nothing (both
  passes simply use the same path tile, as the old Norse map did). Prefer the bridge: it reads better.
- Any difference in level between two neighbouring path tiles is a stair. The renderer draws the flight, and
  enemies climb it, on the lower tile's half of the step. A half unit a step looks best; a full unit works
  and gets a longer flight; more than that is a wall with treads on it, so avoid it.
- Plateaus, shelves, towers and sunken courts are just digits. A 2×2 tower needs four tiles at one level.
- Arches and gateways over the path are scenery (`Geo.arch`), on scenery tiles either side of it. The engine
  has no roofed tunnel on purpose: an enemy inside one is hidden for too long.

## What height does to play

Decided once, for every world:

- **Ranges are 2D.** A tower hits what is in its circle on the plan, whatever the heights: an enemy on a deck
  and one beneath it are both in reach of the same tower, and area effects, auras, zones and knockback pay
  no attention to height. Enemies are only ever at a distance along their route.
- **Nothing is built under a deck**, whatever the tile beneath is. `GameMap.buildable` refuses it and the
  placement tint leaves it out. Give those tiles `s` if you want it to be obvious on the page.
- **`H` keeps its +15% range and nothing else gives range.** A tall plateau of `.` tiles is no better than
  low ground. Use `H` where you mean it, and put it where it overlooks something.
- **Ground-only towers hit enemies on bridges**; flyers are untouched by all of this.
- `nearestDist` (catapult rubble and the like) is 2D; where the route passes a point twice the later pass wins.
- `shiftSite` is unchanged and still unused.

Bots need no knowledge of bridges (they ask `buildable` and measure 2D reach).

## Reading it from the camera

The camera never moves. It looks down the diagonal from +x, +z: on screen +x runs down-right, +z runs
down-left, and "behind" means smaller x and smaller z. One fact governs everything:

> Something raised `k` units is drawn over the ground `k` tiles behind it on the diagonal, at (x − k, z − k).

So a deck 1.5 above the road hides a tile-wide strip a tile and a half up-screen of itself, and a block that
stands a unit above its surroundings hides the tile diagonally behind it and half of the ones either side.

Do:

- **Rise towards the back.** Let the ground step up as x and z fall, so every wall faces the camera and
  hides nothing. Greece steps up from the quay through its terraces to Her at the back.
- Put the tall things (ridge, Her, high shelves) at the back, or against a wall that is taller still.
- Keep ground that is in front of a stretch of path (larger x or z) no more than **half a unit** above it.
- Keep decks thin and open underneath. The default deck and any `WorldArt.bridge` you write must be a slab
  with nothing solid between it and the ground: piers only, and only on tiles whose `under` is not road.
- Let the tiles a deck is drawn over (a tile and a half behind it) be ground you do not mind losing sight
  of: a wall, scenery, the far side of a terrace. Not a bend in the path.
- Give a bridge one clear job. One crossing per map is plenty; two is the limit (DECISIONS 25).

Do not:

- Stand a plateau in front of build tiles. The player cannot see or tap what is behind it.
- Run the path directly behind a tall block for more than a tile.
- Stack more than two or three levels (the shipped maps have 2 to 3.5 units of relief), or use steps of more
  than a unit on the path.
- Put a parapet, rail or kerb on a deck. It hides feet and breaks the ribbon (see below).

The deck fades by itself while it hides a boss, or the tile being hovered during a placement. Ordinary
enemies are allowed to pass behind a thin deck for a moment; that is the look of a bridge.

## The path is one ribbon

- **Exactly one tile wide along its whole course**: entrance, straights, stairs, decks, the approach to Her.
  No plazas, no doubled lanes, no narrower stair or bridge. `wideRoad(map)` (in `src/sim/map.ts`) lists every
  2×2 block of road tiles and the map tests fail if it is not empty. Two legs crossing in a plus is fine and
  never forms such a block; two legs running side by side does.
- Road, stair and deck are drawn the same width and the same colour with no edging, so it reads as one
  strip. A world's `bridge` builder must keep the walking surface a full tile wide in `pal.path` at each
  tile's `y`; it may colour the slab's sides and what holds it up.

## Props

- Never on build ground, never on or overhanging the path: props stand on `s`, `#` or `~` tiles only, and
  keep 0.2 clear of a path tile's edge.
- **Not all on the rim.** Bring small clusters into the island: a tree and jars beside a bend, a statue at
  the foot of a wall, a well by a pool, a garden against a stair. Turn the odd interior build tile into `s`
  for it and open an edge tile in exchange so the build count holds. Leave the best tower spots alone.
- Inside the island keep props low (under about a unit) or stand them in front of a wall that is taller than
  they are, so they hide nothing that matters. The tall pieces stay at the back and the sides.
- Easter egg spots give a world-space `y`: re-derive it from the new ground height under the prop.

## Previewing

```
export E2E_CHROMIUM_PATH=/opt/pw-browsers/chromium
node tools/shot.mjs --world greece --out /tmp/x/whole.png                       # 1280×720, the real camera
node tools/shot.mjs --world greece --size 390x844 --touch 1 --out /tmp/x/phone.png
node tools/shot.mjs --world greece --settle 750 --wait 0 --out /tmp/x/assembling.png
node tools/shot.mjs --world greece --hud 0 --focus 7,3,2.5 \
  --enemies 41,42,43,44,50,51,52 --out /tmp/x/bridge.png                        # soldiers standing at those distances
```

`--enemies` is the important one: stand soldiers on the deck, under it, and on every tile for three tiles
before and after the crossing and behind every tall block, then look for anyone you cannot see. Distances
are tile counts along the first route; print them with `new GameMap(def).routes[0].points`.

`mapStats(new GameMap(world.map))` gives route lengths, build tile count, `H` count, relief and bridges.

## Checklist

1. The path is readable everywhere from the real camera at 1280×720 and 390×844: every bend and stair can
   be followed by eye without zooming.
2. No enemy is hidden for more than a moment: nowhere on the route is a soldier fully out of sight for more
   than about a tile (check with `--enemies`).
3. The path is one tile wide along its whole course and `wideRoad` is empty.
4. At least one bridge or loop, with a build spot that covers two passes and a high tile overlooking a bend.
   Weak spots exist too.
5. Two or three levels of relief (DECISIONS 25; this line first asked for 3 to 4 units), in half-unit steps on
   the path; Her stands on the highest ground.
6. Build tile count within about 5% of the old map; at least 6 `H` tiles. Note the old and new numbers.
7. Route length within about 15% of the old one (a balance pass follows). Note the old and new lengths.
   Check the world's own scenario tests first: many of them are written against distances along the route.
8. No build tile is hidden behind higher ground; every one can be tapped.
9. Props: none on build ground or path, several clusters inside the island, eggs re-seated and still
   findable.
10. Assembly and collapse look right mid-way; draw calls stay in budget (`npm run perf`).
11. `npm run test:sim` (the map tests cover every registered world) and `npm run verify`.
