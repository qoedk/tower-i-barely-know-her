# Changelog

All notable changes to this project are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.27.0] - 2026-12-28

### Changed

- **Softer light across all 24 campaign islands.** Trees and buildings cast gentle shadows on the ground.
  Units, towers and cliffs have more depth, with a different shade for each island. The skies are unchanged.
  Low and medium quality settings use simpler ground shading to keep the game running smoothly on phones.

## [1.26.0] - 2026-12-28

### Added

- **Take a game with you.** Choose **Play → Set up a drive save**. Start fresh or protect a copy of your active
  profile. Store the encrypted file in a folder you sync and unlock it on another device with a game password
  or recovery key. No game account, email or sign-in cookie is needed.
- **Manage drive save** checks file writes, offers automatic updates where supported and lets you change your
  password or replace your recovery key. Other browsers can download and check a new encrypted copy. Keep a
  separate backup. See the [recovery guide](docs/CLOUD-SAVES.md) before switching devices.

### Fixed

- **Save now keeps your build.** Towers bought before wave one or between waves survive a reload, including
  their refund rights. Restoring a run after a sale keeps every occupied tile, including barges and large towers.
- **Safer profile changes.** Failed writes and changes from another tab produce a warning. A newer save stays
  protected. Imports check file size, version, progress and tower placement before replacing anything. A reset
  or import clears the previous profile's history.
- Leaving during the results delay no longer brings back a finished stage. Next world keeps the next briefing,
  restarting a resumed Hard game remembers Purist, and continuing into endless awards the stage victory once.
- Run history counts lives actually lost on the right wave. The two Seven Shores completion awards check the
  original islands. Expired burn and Sunder effects no longer change later attacks.
- Curiosities stay hidden until wave one and while paused. A restart picks different hiding places and Continue
  keeps them. Treasure Nose and the Super Easy hint respect pause.
- On small landscape screens the Play button stays usable when a tower is selected.
- Escape now goes back as soon as a menu takes keyboard focus.

### Changed

- **Saves and privacy** explains local profiles on the profile screen. Nicknames are optional. Exported JSON
  has a neutral dated filename. Keep the file private because its contents are still readable.
- The production page restricts network connections to its own origin and keeps the page address out of
  referrer headers.
- The first screen loads less JavaScript. Scenery for later islands stays available offline after installation.
- Music is cached as it plays. **Settings → Offline music** can download the remaining tracks or remove saved
  music. The Sound Test uses less memory and can retry a recording after a failed load.

## [1.25.0] - 2026-12-13

### Added

- **Recorded music for the last six cities.** Oslo, Hamburg, Strasbourg, Helsingør, Tromsø and Cape Town each have
  their own calm track in place of the procedural bed, so every world in the campaign now has one.

## [1.24.0] - 2026-12-13

### Changed

- **The late campaign is balanced again.** Enemy health grew by 22% with every world while the towers stayed as
  they were, so past Venice a stage's starting coins bought a finished defence before the first wave. Health and
  coins now grow by 22% a world as far as Venice and by 5% a world after it, and the fifteen worlds from the Faroe
  Islands to Cape Town were retuned: a Medium run opens on about 4,000 to 8,000 coins instead of up to 52,000, Hard
  is a real test for a good player again in most of them, and Easy is won by a casual player in every one. Greece
  to Venice and every bonus stage play exactly as before.

### Fixed

- **There is always a way out of an endless run.** With a tower selected, pausing showed only a small Resume pill,
  so late in a long run there was no way back to the map. The pill now has a Menu button that opens the full pause
  menu, with Save, Restart and Quit to map.
- Two browser tests that could fail on a busy machine (the Ink Mountains' wave check and Olympia's pennant) no longer
  depend on how fast the frames come.

## [1.23.1] - 2026-12-11

### Fixed

- The Mausoleum at Halicarnassus and the Statue of Zeus at Olympia go by their full names on the map and in the
  stage, like the other four wonders, instead of the names of their towns.

## [1.23.0] - 2026-12-11

### Added

- **The Statue of Zeus at Olympia, the last of the ancient wonders.** A sanctuary with the seated god of gold and
  ivory in his temple, and a road that laps the stadium's running track. From wave 2 a race is called on the track,
  and for 8 seconds everyone on foot there sprints and no slow holds them. The Runner in Armour sprints off the mark
  and runs a second length without his shield, and the Horse-Frightener haunts the road ahead and sends loose colts
  galloping. All six wonders are now built.

## [1.22.0] - 2026-12-11

### Added

- **Three more ancient wonders.** Five of the six are now built; the Statue of Zeus at Olympia follows.
  - **The Colossus of Rhodes.** A walled harbour town where the sun god stands in bronze astride the harbour mouth.
    Every forty seconds the chain across the mouth goes down, and a raiders' galley rows in beneath the statue to land its
    crew at the sea stair, near the end of the road. The Telchine, a sea-smith, hammers bronze onto everyone near it;
    the Helepolis, a siege tower, shutters the towers beside it.
  - **The Mausoleum at Halicarnassus.** A hillside town above a round bay, with a road that climbs four terraces to
    the tomb. The masons are still at work: every 26 seconds a hoist sets a block of marble on the road and the march
    has to wait. A marble lion leaps from street to street, and the four horses from the roof come down with nobody
    driving.
  - **The Temple of Artemis at Ephesus.** A forest of marble columns on a marsh of reed beds, pools and plank
    bridges, with the goddess glimpsed within. From wave 2 the river rises over the plank bridges, and everyone on
    foot waits on the bank until it falls. The Moon Stag leaps past your slows, and the Marsh Boar heaves your towers
    out of true and wallows in the mud to shrug off harm.

### Fixed

- The ancient wonders' cards on the map are the same size as the shores' cards. With only two wonders built, each
  had stretched to half the width of the screen.

## [1.21.0] - 2026-12-11

### Added

- **The ancient wonders, a chapter of their own (decision 56).** Six of the classical seven (Egypt keeps the Great
  Pyramid) as stages beside the campaign, listed on the map under "The ancient wonders". They open together once
  Kanagawa is cleared, each at a fixed difficulty, so they add nothing to the campaign's compounding. Like the bonus
  stages they keep their own stars and best times and pay no XP. Both play procedural beds. The first two arrive in
  this release; the other four follow.
  - **The Lighthouse of Alexandria.** The Pharos on its harbour island, a street grid behind it and a mole with two
    bridges between. From wave 2 the lamp's beam swings across the board, and whoever it falls on takes 30% more harm.
    The Aeolipile, a walking bronze steam engine, lets off steam that hides its company from the light; Proteus, the
    Old Man of the Sea, turns into a lion and then a boar rather than be held, and brings his seals.
  - **The Hanging Gardens of Babylon.** A mud-brick city on a broad river: in at the blue gate, over the river and
    round the canal, then up the garden's terraces. From wave 2 the sluices open and water runs over four fords,
    slowing and soaking whoever wades through. The Gate Bull tosses the nearest tower off its stride, and the Dragon
    of the Gate reaches over the front line to slow the furthest tower and calls the reed-shield guard.

### Changed

- **Cape Town's mountain stands as it does over the city.** Devil's Peak and its saddle, the long level table with
  sheer cliffs over green slopes, the Nek, the cone of Lion's Head and the back of Signal Hill, with the tablecloth on
  top. The city gains taller blocks and old houses, the waterfront its sheds, a big wheel and boats in the cove, and
  the foreshore a container quay with two cranes and a ship alongside. The stage plays as before, except that five
  more water tiles hold moored ships and no longer take a floating tower.

## [1.20.1] - 2026-12-08

The first release to publish the five new cities: 1.20.0 failed its browser tests in the deploy and never reached the site.

### Fixed

- A merge had folded Helsingør, Tromsø and Cape Town into one entry in the map screen's test.
- Hamburg's sky had no front layer, so it swayed in three depths instead of four. A fine drizzle now drifts across it.

## [1.20.0] - 2026-12-08

### Added

- **Five more cities after Oslo (decision 55)**, in campaign order. All five play procedural beds; no music was generated.
  - **Hamburg, The Wave on the Warehouse.** The Elbe with the Landungsbrücken and the far bank's cranes, the Michel,
    Planten un Blomen and Dammtor, a grand hotel by the park, both Alsters and the Lombard bridge, the Jungfernstieg,
    the Rathaus, the Speicherstadt on its canal, the HafenCity, and the Elbphilharmonie as Her, a white glass wave on a
    brick warehouse. The Hummel, the old water-carrier, douses the nearest towers and stomps off when the children shout
    his name; Störtebeker drains his tankard, takes a share of your purse and spares his crew on his last walk. Drizzle
    soaks everyone and dims the Sun Prisms.
  - **Strasbourg, The Red Spire.** The Grande Île inside the Ill: the cathedral square and its half-timbered houses,
    Petite France with its tanneries, drying lofts and locks, the Ponts Couverts, the Barrage Vauban, the Palais Rohan,
    storks on the roofs and a glass-roofed boat. Her is the cathedral in red sandstone, the rose window on the west
    front and the one openwork spire. The Old Wels silts the river, dives under a bridge and surfaces ahead; Hans Trapp,
    made of straw, stands as a scarecrow that slows nearby towers and scatters straw men. When the storks come home,
    towers near their nests are lucky and everything with wings hurries past.
  - **Helsingør, The Castle on the Sound.** Kronborg on its point inside its ramparts and moat, the old shipyard's
    halls and cranes, the harbour and the ferry, the old town's ochre and harbour-red houses, and Sweden and white sails
    on the skyline. The Ghost on the Battlements makes the nearest towers falter and rises again further on; Holger
    Danske dozes, then wakes at half health, sheds every slow and brings three knights. From wave 2 the Sound Dues bring
    the customs bar down across the quay: walkers stop, pay a tenth of their health, then shrug off slows for a while.
  - **Tromsø, The City Under the Lights.** The island city in the polar night, blue at noon and never black, its
    streets of wooden houses on the slope, the road under the long bridge and later high across it, the coastal ship,
    Polaria's leaning blocks of ice, the cable car, and the Arctic Cathedral as Her. From wave 2 the Northern Lights
    come up green or violet, and while they glow everything fears Storm or Frost instead of the Sun; the warning, the
    banner and a mark over Her say which. The Polar Expedition dashes on its sledge and lets its dogs run ahead; the Ice
    Bear lies down white on white to shrug off harm, with Arctic foxes trotting after it.
  - **Cape Town, The Table and its Cloth**, the last world. Table Mountain is Her, the tablecloth of cloud pouring over
    its edge and the cable car up its face, with Devil's Peak and a lower Lion's Head beside it. The road comes ashore
    on a jetty, crosses the swing bridge by the clock tower and climbs the City Bowl in switchbacks past the Castle, the
    Company's Garden and the Bo-Kaap's painted houses. The Flying Dutchman fades into fog and comes back unless frozen
    as it sinks; Adamastor drenches towers with squalls and throws boulders at the costliest tower. From wave 2 the Cape
    Doctor blows: walkers hurry downhill with it, toil uphill against it, and the gulls hang in it.
- **Tromsø's lights change what is feared**: a stage event may now change a world's feared element while it runs.

## [1.19.0] - 2026-12-08

### Added

- **Oslo, the seventh city.** Oslo in winter a few days before Christmas: Frogner Park and its Monolith, the frozen
  pond, the Palace, Karl Johan with its market and tree, the Storting and its lions, the Nationaltheatret, the City
  Hall, the fortress, trams, the Munch Museum and the Opera as Her. The Striker is the mini-boss and The Scream the
  boss; snowfall slows everyone on foot and shortens the towers' sight.

## [1.18.2] - 2026-12-06

### Changed

- **Local checks take under four minutes.** `bun run verify` runs the build and fast checks together, then the
  browser tests on their own with GPU drawing and 16 workers. Playwright waits for Vite's address instead of
  probing the port. The long audio-mix renders run as `bun run test:mix`, which CI and the deploy still run.

## [1.18.1] - 2026-12-05

### Changed

- **Bun runs the project.** `bun install` and `bun run …` replace npm and tsx; `bun.lock` replaces
  `package-lock.json`. Node still runs Vite, Vitest and Playwright.
- **Releases come from tags.** Pushing `main` runs the checks and publishes nothing; a `v<version>` tag on `main`
  that matches `package.json` publishes once its checks and Chromium browser tests pass. CI checks each push to
  `main` once; Firefox and WebKit run on request.
- **Instructions for Claude Code** are a short `CLAUDE.md` and path-scoped `.claude/rules/`. The builders' guides
  they replace are gone and the build record is in `docs/history/`.

## [1.18.0] - 2026-12-05

### Added

- **The address follows the game.** The screen and map are kept in the query string
  (`?page=briefing&map=milan`), so the browser's Back and Forward move between screens and a reload stays put.
  Going Back out of a stage saves it.

## [1.17.0] - 2026-12-01

### Added

- **Milan, The Marble Forest**: the eighteenth world and the last of the six cities, open once Budapest is
  cleared (decision 52). The cathedral stands east of the middle on a raised platform with its square in
  front: Her is the Duomo, a wide white front under a forest of thin spires. The glass arcade is on the
  square's west side, a cross of glass vaults with a dome where they meet. The red-brick castle and its park
  are to the north-west, the stadium stands on its podium on the western edge with its red roof girders and
  spiral ramp towers, a tower block with trees on its balconies is on the skyline, the canal runs two tiles
  wide along the south with an iron footbridge, and an orange tram runs up the east side. The road comes in
  by the canal, goes round the castle, over and under itself at the stadium's high walk, and through the
  arcade's crossing, where it meets itself again, to the cathedral. 15 turns, no straight over 7 tiles, 64
  tiles; 92 building tiles on land and 40 places to float.
  - **Fashion Week** (stage event): from wave 2 the runway lights come on for 9 s in every 33, after a 4 s
    warning. Walkers strut at 85% pace and cannot be slowed or hurried; they can still be frozen, stunned or
    shoved.
  - **The Runaway Tram** (mini-boss): armoured. Every 9 s it rings its bell for 2 s, then the four nearest
    walkers board and are out of reach until it is wrecked or arrives two tiles short of Her. Freeze or stun
    it during the bell and nobody boards.
  - **The Serpent of the Old Arms** (boss): warded. Every 9 s it swallows the nearest walker and mends. At the
    arcade's crossing it stops for 3 s: left alone on its first visit it takes the short cut; frozen, stunned
    or rewound on its second, it goes round the castle and the stadium again.
  - Three curiosities, one of them at the stadium, where somebody has left a stage up: a long runway into the
    grass, thirteen footlights, and a microphone that catches the light.
  - Both bosses in the Training Ground's roster (now 40). All eighteen worlds are built; nothing on the map
    says "Coming soon".
  - **Music**: a generated track, `milan-calm` (a mandolin, a muted grand piano, soft strings, footsteps under
    glass).

## [1.16.0] - 2026-12-01

### Added

- **Budapest, The Two Banks**: the seventeenth world, open once Vienna is cleared (decision 52). The Danube
  runs three tiles wide down the middle. Buda climbs in terraces on the west bank: the white bastion with its
  seven turrets on the hilltop, the castle with its green dome, and a funicular with two cars that pass each
  other. Pest is flat on the east: the Parliament on the quay between the bridges, who is Her, a yellow tram,
  boulevard houses, and the yellow bath-house with its steaming pool in the park. The Chain Bridge has its
  stone gateways, its chains and its lions; Margaret Bridge crosses by the island's tip. The road comes in at
  the park gate, crosses Margaret Bridge, climbs the hill in steps and comes down again, crosses the Chain
  Bridge, goes round Pest and back under the Chain Bridge to a stair along the Parliament's front. 28 turns,
  no straight over 7 tiles, 77 tiles; 129 building tiles on land and 43 places to float.
  - **Steam from the Baths** (stage event): from wave 2, after 4 s of hissing, steam lies for 10 s in every 32
    on the seven road tiles round the pool. Walkers inside take half harm and walk 30% slower, then come out
    Soaked for 5 s. Flyers and bosses are not troubled.
  - **The Runaway Paprika Cart** (mini-boss): gains 20% speed for every tile of straight road, up to more
    than double, and loses it all at a corner or a dead stop.
  - **The Lion of the Chain Bridge** (boss): armoured and not to be shoved. Frozen, stunned or sitting he takes
    a quarter. Every 14 s he sits for 4 s and shelters the walkers near him, then springs three tiles unless
    he is frozen or stunned as the sitting ends. His plinth stands empty while he walks.
  - Three curiosities; both bosses in the Training Ground's roster (now 38).
  - **Music**: a generated track, `budapest-calm` (a hammered dulcimer, a lone fiddle, a bowed bass, the river).

## [1.15.0] - 2026-12-01

### Added

- **Vienna, The Chevron Roof**: the sixteenth world, open once Paris is cleared (decision 52). The old town
  stands on raised ground with the Ring round three sides of it: town hall, parliament and museum outside, the
  band's pavilion between the rings, a palace wing and a coffee house inside. The Danube canal runs down the
  east side with the Prater and its giant wheel beyond it (the wheel turns), a tram runs its stretch of the
  Ring, the opera and a pond are in the south-east, and the yellow palace with its garden and hilltop colonnade
  is in the south-west. Her is St Stephen's, with her one tall spire and her roof of coloured tiles in
  chevrons. The road comes in from the Prater over the canal bridge, passes within three tiles of Her, goes
  down a ditch and round the whole Ring, round the tighter inner street, and crosses its own earlier stretch
  on a footbridge to her door: rings and spokes. 18 turns, no straight over 7 tiles, 78 tiles; 112 building
  tiles on land and 40 places to float, and 35 land tiles see the road twice.
  - **The Waltz** (stage event): from wave 2 the band plays for 9 s in every 31, after 4 s of tuning up.
    Walkers near the pavilion go two steps forward and one back, at half pace, and mend 3% a bar. Crows, bosses
    and Brutes do not dance.
  - **The Dancing Master** (mini-boss): every 13 s he stops and conducts four bars of his own waltz around
    himself; every 8 s he changes places with the walker furthest ahead within five tiles. A freeze, stun or
    shove during either warning stops it.
  - **The Basilisk of the Old Well** (boss): armoured. Every 12 s every tower that has him in reach turns to
    stone for 4 s. A Sun Prism is a mirror: it is not turned, and it holds him for 3 s while he takes half as
    much again. Runners follow him, and at 40% he sheds his armour and quickens.
  - Three curiosities; both bosses in the Training Ground's roster (now 36).
  - **Music**: a generated track, `vienna-calm` (a zither over a very slow waltz, a string quartet, a far
    music box).

## [1.14.0] - 2026-12-01

### Added

- **Paris, The Lamplit Quays**: the fifteenth world, open once Barcelona is cleared (decision 52). The Seine
  runs across the middle of the board with the island and its old roofs at one end and a bend round the tower
  at the other. The Left Bank stands on a high quay wall: a boulevard of mansard fronts with chimney pots, an
  old station with clocks, bookstalls on the parapet, and the Eiffel Tower, who is Her. The Right Bank is low:
  the Louvre as two wings, a gate and a glass pyramid with the road through its courtyard, a garden with a
  pond, and an old quarter. This is the road that goes back and forth in lines: it lands from a barge on the
  lower quay, walks under three of its own bridges, climbs the quay stair and then crosses the river four
  times, bridge after bridge, to end under the tower's arch. 12 turns, 68 tiles; 94 building tiles on land and
  94 places to float, and the water between the bridges sees the road four times.
  - **The Flood** (stage event): from wave 2 the Seine covers the lower quays for 10 s in every 35, after a 4 s
    warning. Towers there stop, walkers there wade 20% slower, and towers afloat see 15% further.
  - **The Runaway Balloon** (mini-boss): every 13 s it throws out ballast, then floats for 3 s in a straight
    line to the spot nine tiles along the road; in the air only towers that reach flyers can touch it. A
    freeze, stun or shove while it winds up keeps it down.
  - **The Opera Ghost** (boss): warded until half health. Every 15 s the curtain falls on the bank he stands
    on, and towers there within six tiles stop for 3.5 s; the other bank, the island and anything afloat carry
    on. Two soldiers arrive every 7 s.
  - Three curiosities; both bosses in the Training Ground's roster (now 34).
  - **Music**: a generated track, `paris-calm` (a musette accordion, a muted upright piano, a brushed snare,
    the river).

## [1.13.0] - 2026-12-01

### Added

- **Barcelona, The Unfinished Spires**: the fourteenth world, open once Copenhagen is cleared (decision 52).
  The sea lies down the right-hand edge with a beach in front of it. The Eixample fills the middle: every
  building tile is a block with cut-off corners and a courtyard, so every crossing is a diamond. A mosaic
  terrace sits on the hill at the back with its wavy tile bench, leaning columns and the lizard on the stair;
  La Rambla runs tree-lined along the front to the column at its foot; and Her is the Sagrada Família at the
  back right: eight honeycomb spires, one stopping in scaffolding, and two cranes whose jibs turn. The road
  comes in at the landing stage, goes up La Rambla, back along the Gran Via, round the frame of the grid, up
  the Diagonal in steps, and over a viaduct above its own road to the spires. 14 turns, 57 tiles; 82 building
  tiles on land and 46 places to float.
  - **The Fire-Run** (stage event): from wave 2, after four seconds of drums, sparks fly for 9 s in every 30
    along the 12 tiles of the Diagonal. Walkers under them lose 2.5% of their health a second, and Physical
    shots aimed at them are lost.
  - **Don Badall** (mini-boss), a parade giant in a nightcap: every 11 s he yawns and the nearest tower dozes
    for 4.5 s; the yawn jumps three times to towers nearby, a second shorter each time. A tap wakes a tower.
  - **Trencadís** (boss), the mosaic lizard grown large: armoured. He breathes a patch of sparks ahead of him,
    mends inside sparks instead of burning, and calls the Fire-Run at 65% and 35% health.
  - Neither boss can be shoved or rewound. Three curiosities; both bosses in the Training Ground's roster (32).
  - **Music**: a generated track, `barcelona-calm` (a nylon-string guitar, a reed pipe, far hand claps, a
    fountain).

## [1.12.0] - 2026-11-30

### Added

- **The cities** (decision 52): after Atlantis the campaign goes on through six real cities the owner has
  visited: Copenhagen, Barcelona, Paris, Vienna, Budapest and Milan. Each is laid out like the city and its
  tower is the city's monument. The six are on the map; they are built and released one at a time.
- **Copenhagen, The Merchants' Harbour**: the thirteenth world, open once Atlantis is cleared. Nyhavn's
  coloured houses on a two-tile canal with wooden ships, the three Lakes down the west edge with a causeway
  between each pair, the Round Tower in the middle of the old town, Rosenborg in the King's Garden, and
  Amalienborg on its octagon with the rider in the middle: the palace is Her. The road lands at Nyhavn's quay,
  climbs to the old town, goes out over one causeway and back over the next, passes the Round Tower's door,
  crosses a high bridge over its own ramp and comes through the Colonnade to the palace. 15 turns, no straight
  over 7 tiles, 62 tiles; 89 building tiles on land and 75 places to float.
  - **Rush Hour** (stage event): from wave 2, after four seconds of bells, bicycles ride the lane by the Lakes
    for 8 s in every 29. Walkers who reach a crossing wait at the give-way teeth, then all leave together 40%
    faster for 4 s. Flyers and bosses do not wait.
  - **The Night Watchman** (mini-boss): every 11 s he puts the lamps out, and every tower sees 45% less far for
    3 s, a second longer each time, up to 7 s. It ends the moment he falls.
  - **The Dog with Eyes like the Round Tower** (boss, from the Tinderbox): armoured and not to be shoved. He
    tosses the two nearest towers out of the fight for 4 s, bounds five tiles at 66% and 33% health (a stun,
    freeze or shove during the warning stops him), and on the witch's apron at the Round Tower's door he sits
    for 5 s and takes half as much again.
  - Three curiosities; both bosses in the Training Ground's roster (now 30).
  - **Music**: a generated track, `copenhagen-calm` (a harbour bell, a fiddle drone, a far pump organ, a bicycle
    bell, water on wooden hulls).
- The owner's four road sketches are in `docs/sketches/`, and `docs/WORLDS.md` has his rules for the cities.

### Changed

- The road bar lets a straight run to 12 tiles where the road runs beside itself for 8 tiles on end or more
  (the owner: "maybe even one could zig zag across in lines").

## [1.11.0] - 2026-11-30

### Added

- **Stage by stage** (decision 51): every stage finished, lost or restarted part-way is noted on the device, and
  the Achievements page shows it per world and difficulty: how often it was won, the share of lives kept and
  the time taken on the wins, the wave that cost the most lives, and the share of the defence that was afloat.
  **Copy my stats** puts the raw records on the clipboard (or saves them as a file where the clipboard is
  refused), so they can be sent on and used to tune the balance from real play. Each record carries the game's
  version, the outcome, the wave, lives, time, lives lost wave by wave, the towers standing at the end, spells
  and superpowers used and boosts carried. Nothing leaves the device unless the player copies it out; there is
  no name in it. The log lives in its own storage key beside the profile, holds the newest 400 runs, goes when
  the profile is reset or deleted, and is not part of an exported save.

## [1.10.1] - 2026-11-30

### Changed

- **Venice's road is redrawn** (decision 50; the owner: "just big S shapes"). It is now a walk through the city:
  up an alley and a stair to the high bridge, over the Grand Canal and the far quay in one stride, all the way
  round a boat basin, back along that quay under the bridge it came over, past the campo, over the rio on the
  little bridge and through the north bank's alleys to the square. 16 turns where there were 8, no straight
  over 7 tiles where there was one of 15, and the road passes under itself once and runs beside itself across
  the rio. Fewer building tiles lie near the road (113 where there were 140), but more than twice as many see
  six or more tiles of it. The grid is one row deeper; the north bank is half a level higher.
- **The Faroe Islands' road is redrawn** (decision 50): a knot with two loops. It lands in the cove under the
  falls, turns a hairpin on the black beach, runs north along the strand under the cliff, zigzags through the
  village, comes back west over the stair-bridge above its own strand, crosses a new plank bridge at the top of
  the falls and goes round the lake to the lighthouse. 14 turns where there were 8, no straight over 7 where
  there was one of 12; two bridges. The fog now covers the first 18 of 55 road tiles. Wave 9 is no longer eased.
- **Maharaja India's road is redrawn** (decision 50): it was the simplest road in the game. Now it goes down the
  stepwell by three short flights, out by the west steps, round a tank in the garden and back through the middle
  of its own cross walk, then over a long humped bridge above its own second flight, along the rim and up the
  terrace stair. 14 turns where there were 6, no straight over 6 where there was one of 14; it meets itself
  twice.
- **Atlantis's road is redrawn** (decision 50): a squared spiral through a ring city. In by the sea gate, round
  the outside of the ring canal, up a cut and under the arch, up the worn stair on to the island, round three
  sides of it and west over the arch, above the road it has just walked, on to the citadel and round its court
  to Her. 15 turns where there were 7, no straight over 7 where there was one of 13. **The Current** no longer
  has a 14-tile straight to run along: it runs the 14 tiles from the head of the stair round the island and over
  the arch, its arrows following the turns, with the same timing and strength. A walker in the cut under the
  arch is out of it.
- Venice's balance row follows the new road, which the bots found much easier: `bruteHealth 26,
  miniBossHealth 4, bossHealth 7.5`. The Faroes: `enemyHealth 1.1, lateHealth [1.05, 1.05, 1, 1], bruteHealth 64,
  miniBossHealth 21, bossHealth 11.5`. India: `enemyHealth 0.85` (was 0.8). Atlantis: `bossHealth 6` (was 7).

### Added

- `tests/sim/roads.test.ts`: a road on its list must have at least 12 turns, no straight over 7 tiles, and
  meet itself. `docs/WORLDS.md` says why.

## [1.10.0] - 2026-11-30

### Added

- **Atlantis, The Drowned Colonnade**: the twelfth and last world, open once Maharaja India is cleared
  (decision 49). The whole stage is on the sea bed: broken colonnades, kelp and coral, shafts of light from far
  above, and a whale passing in the distance. The last lit tower of the city is Her.
  - **The Current.** From the second wave a current runs along the Colonnade for 9 seconds in every 28, by
    turns carrying the march forward and holding it back. A warning says which, and arrows on the road show it.
  - **Lanternjaw**, the mini-boss: an anglerfish that leaves a false soldier of light ahead of itself. Towers
    set to First shoot the light; towers set to Strongest are not fooled.
  - **The Drowned Colossus**, the boss: he cannot be set back, turns the current three times, and mends himself
    unless he is burning.
  - Deep trenches to float towers over. Three curiosities, its own music, and both bosses in the Training
    Ground.
- **Maharaja India has its own music** (it shipped in v1.9.0 on procedural music).
- All twelve shores are now built, each with its own track.

## [1.9.0] - 2026-11-30

### Added

- **Maharaja India, The Marigold Court**: the eleventh world, open once the Faroe Islands are cleared
  (decision 48). A palace court in rose sandstone, marble, marigold and peacock under an evening sky. The road
  comes in at the gate, crosses the floor of a stepwell three times, goes over the garden channel and climbs
  the terrace to the Lantern Tower.
  - **The Colours.** From the second wave a cloud of thrown colour drifts across the court. Towers inside it
    see 40% less far; anyone walking through it takes 30% more. Keep some reach outside it.
  - **The Jewelled Peacock**, the mini-boss: a court automaton that shakes out a cloud of its own.
  - **The Brass Tusker**, the boss: a brass elephant that sprays a cloud over your hardest-hitting tower and
    charges twice.
  - Three curiosities, and both bosses in the Training Ground. It plays on procedural music for now; its own
    track is to come.

## [1.8.0] - 2026-11-29

### Added

- **The Faroe Islands, The Falling Waters**: the tenth world, open once Venice is cleared (decision 47). Two
  green islands of sheer black cliff and turf roofs, a sound between them, and a lake that falls off the cliff
  into the sea. The lighthouse on the headland is Her.
  - **Sea Fog.** From the second wave a fog rolls in on a rhythm: 18 seconds clear, a warning, then 12 seconds
    in which towers on low ground see only 60% as far. The cliff tops stay clear, and there are only six
    places up there.
  - **The Nykur**, the mini-boss: a water horse whose mist shortens the reach of everything not on high ground,
    and who bolts for the lake at half health.
  - **The Giant and the Witch**, the boss: two sea stacks that wake and walk. His stamp stuns the towers on
    the headland; her whistle brings the fog in out of turn.
  - Water to float on in the sound, the sea and the lake. Three curiosities, its own music, and both bosses in
    the Training Ground.

## [1.7.0] - 2026-11-29

### Added

- **Venice, The City on the Water**: the ninth world, open once Mont-Saint-Michel is cleared (decision 46).
  Three thin islands of pale stone and terracotta roofs, two arched bridges, and far more water than land:
  62 places to build against 142 to float. This is where the Ballista barge, Fishing boat, Lantern raft and
  Water wheel come into their own. Gondolas travel the canals. The bell tower on the square is Her.
  - **The Clockwork Columbine**, the mini-boss: she stops to wind herself, and is at her weakest while she does,
    then dashes past every slow.
  - **Mezzanotte, the Midnight Striker**, the boss: his High Water stops every tower afloat near him, so a
    defence that is all on the water goes quiet at the worst moment. At half health his armour falls away
    and he quickens.
  - Three curiosities, its own music, and both bosses in the Training Ground.

## [1.6.0] - 2026-11-29

The campaign goes on past the seven shores (decisions 44 and 45).

### Added

- **Mont-Saint-Michel, The Abbey in the Tide**: the eighth world, open once Kanagawa is cleared. A granite mount
  in a tidal bay, a village climbing it, and the abbey's spire at the top.
  - **The Tide.** From the second wave the sea comes in over the sands on a rhythm: 20 seconds out, a warning,
    11 seconds high. Towers on the sands stop while they are under water, and anyone on flooded road wades.
    Sand is cheap ground that is yours two thirds of the time; stone is dear and always works.
  - **Quickmire**, the mini-boss: quicksand that walks, slowing the towers near it and stopping those on sand.
  - **The Tide Warden**, the boss: a drowned knight who calls the tide in out of turn, strides through flooded
    road, and casts an anchor that holds your hardest-hitting tower.
  - Open water beside the rampart and two tide pools for the Ballista barge, Fishing boat, Lantern raft and
    Water wheel. Three curiosities. Its own music.
- **Four more shores are named on the map** and marked as coming: Venice, the Faroe Islands, Maharaja India and
  Atlantis.
- Both new bosses can be sent down the Training Ground's road.

### Changed

- The map is headed "The shores" and scrolls through twelve islands. Profile cards count the worlds that exist.
- The achievements that count worlds, stars and curiosities still mean the first seven shores, so nothing
  anyone had earned or nearly earned has moved. Stars from the new worlds can be spent in the Boost Shop.
- A stage warning runs the width of an upright phone instead of breaking into four lines.

## [1.5.2] - 2026-11-29

The owner's mobile brief (decision 43).

### Changed

- **The tower bar on a phone shows what you can build.** Towers you have won stand in a row with their prices;
  every locked tower shares one tile with the count, and that tile lists each one with what wins it. Early on
  the bar is a single row, and the island has the room. (A desktop keeps its row of padlocks.)
- **The next-wave preview is never cut off.** Each kind is shown whole, icon and count; if they do not all fit,
  a "+N" opens the full list. Play and the next-wave button always have their own place.
- **Favour says why.** A locked power, one you cannot yet afford and one that is ready look different, and a
  press on the first two tells you what is missing ("Gust opens at rank 2", "needs 25 Favour, you have 15")
  without spending anything.
- The countdown to the next wave carries an hourglass, so the number says what it counts.
- The key legends (1 to 0, Z C V B M) are hidden on touch screens. The keys still work.
- The settings cog is quieter than speed and pause.

### Fixed

- At 320 px wide the Favour bar and the tower bar ran off the right edge.

## [1.5.1] - 2026-11-29

The performance release of the responsiveness pass (decision 42).

### Changed

- **The stage is sharper on phones and tablets.** How finely it is drawn now follows a budget of pixels for each
  quality tier instead of a fixed ratio, so a phone's dense screen is no longer drawn at desktop coarseness: on
  a typical phone, low is 1.5 device pixels per CSS pixel (was 1), medium 2 (was 1.5) and high the screen's own
  (was 2). A plain desktop screen is drawn as before.
- **On "auto" quality the stage gives up sharpness before it drops frames**: after two slow seconds it draws a
  little coarser, and it takes the sharpness back when frames are quick again. A tier chosen by hand is left
  exactly as chosen.
- **A paused stage does a third of the drawing**, which is most of what a phone would otherwise spend (and heat
  up over) while the pause menu is open.

### Fixed

- **Kanagawa's horizon was drawn too low for one frame** at the start of a stage with reduced motion on (117 px
  low on a phone). Nothing in the sky eases between styles any more.

### Added

- `npm run perf` can stand in for a phone: `--size 412x915 --dpr 2.625 --touch --throttle 4 --quality medium`.
- The dev panel shows the resolution in use beside the frame rate.

## [1.5.0] - 2026-11-29

The layout release of the responsiveness pass (decision 41; findings 17 to 29 of `docs/RESPONSIVE.md`).

### Changed

- **A phone on its side has a much larger island.** The bars moved from the top and bottom to the two sides:
  Resolve, coins, the controls and the Favour on the left, the ten towers in two columns on the right, the wave
  card along the top between them. Tiles are about half as large again (47% on a 915 by 412 screen). (The Training Ground keeps its old arrangement on
  a phone on its side for now.)
- **The island steps aside for a tower's panel.** Select a tower that the panel would hide and the island slides
  just far enough to show it (up on an upright phone, left where the panel is at the side); with many towers
  selected it gives the group panel all the room there is. It slides back when the panel closes, and never moves
  a view you have zoomed.
- **Small tablets, an upright iPad and narrow windows** stack the Favour bar above the towers, with all ten
  towers in one row.
- On a very wide monitor the bars and panels keep to the middle of the screen, round the island, and the type
  is a little larger.
- On a phone on its side the selected tower's panel takes the place of the tower bar and is the full height.

### Fixed

- **The tenth tower was cut in half**, and the tower bar scrolled sideways with no hint, on an upright tablet and
  on small phones on their side. The Favour bar lay over the other end of it.
- **The Marshal's button hung out of the Favour bar** on a desktop.
- **Buttons under 44 px**: the Endless switch, "Select all", "Deselect", the "only this kind" switch and the six
  target buttons of the group panel.
- The group panel was cut off at its sixth row on a phone on its side; the pause menu touched the top and bottom
  of the screen there.
- The opening notice lay over the top of the island on a 360 px wide phone.
- The title's name lay across the island on an upright tablet.

### Added

- `node tools/qa/responsive.mjs`: the audit as a tool. Every main screen at twelve window sizes, as screenshots
  and as measurements.

## [1.4.1] - 2026-11-29

The first release of the responsiveness pass (decision 40; the audit is `docs/RESPONSIVE.md`).

### Added

- **One finger drags the view once it is zoomed in.** Before, only two fingers could move it.
- **The stage survives losing its picture.** If a phone takes the graphics away (short of memory, or after a long
  time in the background), the stage pauses and says so, and is redrawn when the picture returns.
- Buttons give a little under a finger, so a tap is answered at once.

### Changed

- **A pinch zooms about the fingers, and the mouse wheel about the pointer**, instead of about the middle of the
  screen.
- A tap may roll up to 12 px under a fingertip and still be a tap (a mouse keeps 8). A finger that slides off the
  island onto a bar keeps its drag. The finger left down after a pinch no longer taps when it lifts.
- **Notches, rounded corners, the iOS home bar and Android's gesture bar**: every bar, sheet and card now stands
  clear of them on all four sides, and the island is framed in what is left. Panels are sized to the visible
  screen, so nothing hides under a mobile browser's toolbar, and the picture follows the toolbar as it slides.
- **Installed to the home screen, the game turns with the phone** (it was locked on its side).

### Fixed

- **Sound on iPhone and iPad** could stay silent after the first tap, or after a call or Siri.
- iOS Safari's own pinch and double-tap zoom could take over the stage.
- Buttons stayed "lifted" after a tap on a touch screen.
- **Kanagawa's impossible mooring frame closes again on an upright phone.**
- The arrow keys are dealt their four directions together, so no two keys can share one at any camera angle.

## [1.4.0] - 2026-11-29

### Added

- **Water forms** (decision 39). Four towers can be built on open water, on any map that has some: the tile decides.
  An Archer on water is a **Ballista barge** (far more reach, heavier bolts, a slower crank), a Frost Obelisk a
  **Fishing boat** (casts a net that slows and briefly holds; no damage), a Bell Tower a **Lantern raft** (nearby
  towers on land and water reach further; rafts do not stack with each other but add to a Bell Tower) and a Tide
  Engine a **Water wheel** (keeps everyone in its wider reach Soaked; pushes nobody back). Same slot, price, tiers,
  superpowers and auto-cast as on land. The other six towers cannot float and say so.
- Open water that would take the tower in hand is marked with rings, where building ground has squares. The tower
  card and the tower panel describe the water form.
- **Water only**: Shift with a tower's number, or a right click on its button, offers that tower water tiles alone.
- The Training Ground points out its pond the first time a tower that can float is picked up.
- The Water wheel turns, faster while it has somebody in reach. A pond's banks go see-through in front of a boat,
  so water forms in a sunken pond (Greece, China, the Training Ground) are seen whole. Nothing floats on
  Kanagawa's sea rocks. The Marshal gives the Fishing boat a target for its net like any aiming tower.

## [1.3.1] - 2026-11-29

### Fixed

- **The opening notice no longer lies over the wave count and Play on a phone.** It, the captions and the Paused
  pill hang just under the top bar however many rows the bar has wrapped to, instead of at a fixed height.
- **Play could be pushed off the wave card on a phone**, which looked like a stage that would not go on after
  Continue: with three kinds in the next wave and the Endless switch there was only a sliver of it left. Play now
  keeps its size and the preview gives way. A stage that is waiting between waves also says so: "Press Play to
  send the next wave."
- **Notices go at a tap or a swipe**: the opening notice (for the rest of the stage) and a stage warning.

## [1.3.0] - 2026-11-29


### Backdrop and camera (decision 37)

#### Changed

- **The island is larger on a phone held upright** (decision 37). The camera turns towards the island's long axis
  and lifts a little (yaw 63°, pitch 42°, from the diagonal's 45° and 35.3°), and the island is framed in the free
  area between the bars with narrower margins: tiles are 14 to 21% larger on a 412 by 915 screen. No map, path or
  model changed. Wide screens keep the classic diagonal and gain about 4% from the closer fit; the Impossible
  Stair keeps the diagonal everywhere, because its tricks need it.
- **The whole backdrop takes part in the parallax.** Every layer of the sky sways on one slow tide, the far layer
  least, so the mountains, pyramids, pillars, the sun and the far cone slide against the clouds in front of them
  instead of standing pinned to the screen; the layers also follow a pan a little further than before. Reduced
  motion still holds everything; the low tier still drops the front layer.
- **Kanagawa has a horizon.** The far sea meets the paper sky low in the sheet, clear of the bars on every screen;
  the cone stands on that line, small and far, with a band of mist across its foot and the red sun over its
  shoulder.

#### Fixed

- **A cloud that passed behind an island was cut off in mid-air.** The island's underside was painted in the
  colour of the foot of the sky: it could not be seen, but it hid what was behind it (in Kanagawa a paper-coloured
  curtain did the same). The underside, the falls that pour off the rim and Kanagawa's key-lines now fade with
  real transparency, column by column, so a cloud is hidden by the island that can be seen and by nothing else.

### The Training Ground (decision 36)

The Training Ground, after the owner had played it on a phone (decision 36).

#### Added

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

#### Changed

- **"Clear all" is now "Clear map"**: one press removes every tower and the boss, and asks nothing.
- The march bar is two rows where it has to be (phones, and narrower desktops): roles and bosses above, toughness
  below. It stays within the room the stage already left for it, so it covers no more of the island than before.
- On a phone the tour's card is shorter: "All lessons" and "Stop the tour" are two small buttons in its corner,
  steps already done shrink to their ticks, and with a tower's sheet open the card is one line under the top bars.
- Lessons learned in v1.1 and v1.2 are still learned: the three-part lessons count part 1, exactly as before.
  The extra parts are saved beside them (no save version change).

#### Fixed

- Esc on a pinned card in the Training Ground no longer also pauses the yard.

- On the Training Ground a new ACTIVE superpower starts with Auto off, so the lessons that teach Unleash are not
  answered by the tower itself. The Auto switch beside Unleash still turns it on.

### The Ink Mountains (decision 38)

#### Added

- **The Ink Mountains, a second bonus stage** (decision 38, idea 40). An island painted as an ink-wash landscape
  scroll: karst peaks that thin into the paper, twisted pines, a ravine crossed by a zigzag bridge with a small
  pavilion on its islet, a waterfall left as bare paper, a scholar's hut, a fisherman on a still lake, cranes.
  Ink at four dilutions with a blue-grey and a green wash; red and gold are used five times (the seal, the
  pavilion roof, the dragon's pearl; the thread along the dragon's spine, Her lantern). Rice-paper grain and
  soft grey key-lines, in a different hand from Kanagawa's print.
- **A dragon.** A long Chinese dragon flies a slow circuit (two minutes) among real peaks and sheets of mist
  standing at different depths behind the island: behind some, in front of others, behind Her pagoda, over the
  rocky east end of the crag, and away into the mist, coming back as a pale shape far off. It is scenery and on
  Her side. Under reduced motion it holds one pose.
- The stage opens when Ancient China is cleared on Easy or above (Super Easy is always open). Like the
  Impossible Stair it keeps its own stars and best times and counts towards nothing in the campaign.
- New enemies (Ink Imp, Brush-stroke Guard, Stone Tortoise, Paper Crane, Boulder Ogre) and two bosses. The
  Inkstone Tortoise spills a blot on the road ahead that shortens the range of towers standing in it until it
  dries; the Mist Elder fades into mist where nothing can hurt it and steps out three tiles further on, and
  paints four foot soldiers behind itself at two thirds and one third of its health. They shrug off Tide and
  fear Storm.
- Three curiosities, one of them the dragon's pearl mirrored in the lake while the dragon is overhead.
- A procedural music scene of its own: one plucked string over a quiet pad in A minor pentatonic at 46 bpm.

### Controls

Six requests from the owner's phone (decision 35).

#### Added

- **Fastest**, a sixth targeting mode: the quickest enemy in range right now, after slows and freezes.
- **Downgrade** (key `J`), beside Upgrade: one tier back for half of what that tier cost. A tower with a
  superpower gives the power up first, for half its cost, and the fork opens again.
- **Select every tower**: double-click or double-tap a placed tower, press "Select all" in its panel, or
  Ctrl/Cmd+A. The group panel then upgrades each (cheapest first, with the total shown), downgrades each, sets
  one target for all, switches auto-cast for all, or sells all (hold, or press twice). "Only this kind" narrows
  it to the kind you started from.
- **The Marshal** (key `M`), a fifth power in the Favour row that costs nothing: he shares out First, Last,
  Strongest and Fastest among the selected towers, or all of them, and says what he did.
- **Keep going**: an Endless switch by the wave count (key `E`). On, wave 10 banks the win and the waves carry
  on, each harder, with a mini-boss or boss every fifth; off again, the wave in hand is the last.

#### Changed

- **Upgrade and Downgrade stay exactly where they are** for every tower, tier and power: the panel's two step
  buttons are fixed boxes and everything that varies scrolls beside them.
- The superpower choice is no longer permanent (see Downgrade); the fork dialog says so.

## [1.2.3] - 2026-11-29

The owner: "I don't think auto cast is working, check it. Do a QA on all towers." (decision 34).

### Fixed

- **Auto-cast works without being found first** (decision 34). It is on by default (an existing save is switched
  over once), the tower panel has an **Auto: on / off** switch beside Unleash instead of a checkbox below the fold
  on a phone, the fork says whether the power will fire by itself, and the setting also sets the towers already
  standing. A ready power now fires for a crowd it would really affect, for a boss or mini-boss, or for anyone
  about to reach Her (one enemy is enough in the Training Ground); Arrowstorm and Mountainfall aim at the thickest
  group; Absolute Zero, Tsunami and Yesterday are no longer spent on enemies still at the gate.
- **Absolute Zero freezes for its full five seconds** (bosses two) even on enemies the Obelisk's own Flash Freeze
  had just caught; it used to be halved for them.
- **Supernova's Burn lasts its five seconds**: a cooler Burn from a beam no longer renews a hotter one for ever,
  nor cuts a longer one short.

### Changed

- **Paper Wards with several Crane Lofts**: two great cranes for the first loft that takes the power and one more
  for each further loft, 30 damage a second a crane (it was 60 a second for every loft).

### Added

- `npm run qa:towers`: every tower at every tier and power against every enemy on the Training Ground, and beside
  a Bell Tower at every Bell tier, checked against the data and written to `docs/qa/towers.md`. A subset runs in
  the simulation tests.

## [1.2.2] - 2026-11-29

The owner, after playing on a phone: "The shooting and killing and stuff is too loud and shrill, the effects
that is. Do something more chill for it." Then: "just make the arrow tower a bit more less sharp, and the
hourglass, and any other tower that uses that sharp sound", and "training ground music can slowly transition
through fades of the various stages' music" (decision 33).

### Changed

- **The battle is soft, warm and under the music.** Tower fire, impacts, deaths, footsteps and the coin of each
  kill were rebuilt from sines, triangles, muted bells and plucks and soft noise, an octave lower, with no click
  at the start of any of them. In a busy late wave they now sit about 10 dB under the music (they were 5 dB over
  it), with almost nothing above 4 kHz, the range a phone speaker makes shrill.
- **A busy wave no longer piles up.** Each kind of battle sound has a budget (about ten a second in all, where a
  late wave used to play thirty to fifty-five), a few voices at most, and is turned down as more are sounding.
  At 2x and 3x the battle gets thinner, not denser or louder.
- **The Archer, the Hourglass and the Crane Loft are no longer sharp.** Their firing, upgrade and superpower
  sounds used a hard-picked string; it is a soft, felted pluck now. Every tower keeps its own upgrade sound.
- **The Training Ground's music drifts through the other stages' music**: after a short while on its own bed,
  the menu theme and the seven worlds' beds follow one another, about a minute and three quarters each, with
  ten-second cross-fades. Only the bed that is playing and the next are ever loaded.
- **The reverb is a tail again.** It had been coming back louder than the sounds that fed it; every tail is
  10 dB lower. Superpowers, boss entrances, the leak gong and the interface are 5 to 10 dB quieter for it and
  still stand clear of the battle. Tsunami, Heaven's Verdict, Murmuration and Arrowstorm were softened further.
- The effects volume slider is unchanged and saved settings are untouched; 100% is now comfortable.

### Added

- A soft shared `tower.downgrade` sound (three small bells falling), listed in the Sound Test, for the
  downgrade action to play.
- `npm run audio:mix` measures every sound and a real busy battle (at 1x and 3x, with music) through the game's
  own mixer: loudness, brightness, attack, peaks and voices. Before and after tables are in `docs/audio/`.
- Tests that hold the calm mix in place: ceilings on brightness and suddenness for every battle sound, and a
  busy battle that must stay under the music without clipping.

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

[Unreleased]: https://github.com/qoedk/tower-i-barely-know-her/compare/v1.27.0...HEAD
[1.27.0]: https://github.com/qoedk/tower-i-barely-know-her/compare/v1.26.0...v1.27.0
[1.26.0]: https://github.com/qoedk/tower-i-barely-know-her/compare/v1.25.0...v1.26.0
[1.25.0]: https://github.com/qoedk/tower-i-barely-know-her/compare/v1.24.0...v1.25.0
[1.0.0]: https://github.com/qoedk/tower-i-barely-know-her/compare/v0.2.0...v1.0.0
[0.2.0]: https://github.com/qoedk/tower-i-barely-know-her/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/qoedk/tower-i-barely-know-her/releases/tag/v0.1.0
