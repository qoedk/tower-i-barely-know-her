# Game design document: Tower… I Barely Know Her!

Version 1.0.0. This describes the game **as built**, read off the code and data on the release branch
(DECISIONS 6). `docs/BRIEF.md` was the specification; where the two differ, this file and
`docs/DECISIONS.md` say what shipped and why. Every number below lives in `src/data/` and every name in
`src/i18n/`.

## 1. Pitch

A calm, isometric tower defence for the browser. Seven small island dioramas, each a world of the ancient
or old world. At the end of every road stands **Her**: a tower, a different monument on every island, and
the thing you are keeping company. Enemies walk the road; you build ten kinds of tower beside it. The tone
is dry and gentle (the title is the joke), the look is flat three-tone shapes under a drifting sky, and
nothing moves until you press Play.

Pillars: readable at a glance; generous money, hard enemies; every tower ends in a real choice; calm, never
frantic; the whole game works with a mouse, a finger or a keyboard alone.

## 2. The loop

1. **Prepare.** The island assembles block by block. Place towers. Nothing spawns before Play.
2. **Countdown**, 5 seconds, then a **wave**. Kills pay bounties; clearing a wave pays a bonus.
3. **Intermission**, 8 seconds (the last 5 are a countdown), or with auto-start off the game waits for Play.
   "Send next wave" skips the rest and pays 3 coins per second skipped.
4. Wave 5 brings the **mini-boss**, wave 10 the **boss**. Ten waves is a stage.
5. **Victory** pays stars, XP and unlocks; a won run can carry on into **endless**. **Defeat** is when
   Her resolve (lives) reaches zero or a boss reaches Her.

Pause at any time; speed is 1×, 2× or 3×. Building while paused is allowed except on Hard.

Around the stage: title (a live diorama) → profile → world map → briefing (difficulty, affinities,
bosses, towers you own) → stage → results → map. The Boost Shop, codex, achievements, settings, Sound Test
and credits hang off the map and the title.

## 3. Combat rules

- **Tiles.** Towers stand on build tiles; 2×2 towers need four level tiles. High ground (`H`) gives +15%
  range. Nothing is built under a bridge deck. Ranges are measured on the plan, so height never blocks a
  shot and a tower reaches enemies on a deck and beneath it alike.
- **Damage families against defences.**

  | | No defence | Armour | Ward |
  |---|---|---|---|
  | Physical | ×1 | ×0.5 | ×1.5 |
  | Elemental | ×1 | ×1 | ×1 |
  | Arcane | ×1 | ×1.5 | ×0.5 |

- **Elements and worlds.** Elemental towers carry an element (Frost, Storm, Sun, Tide). Each world after
  Greece shrugs one off (×0.6 damage) and fears one (×1.4).
- **Statuses.** Slow (cap 75%, bosses 50%), freeze (a second freeze within 6 s lasts half as long), stun,
  Burn, Soaked (Storm does ×1.5), Chilled/Brittle, Sundered (defence removed), Marked (+15% damage taken),
  Bleed, Hexed, Dazed. Auras never stack: the strongest applies.
- **Targeting.** Per tower: First, Last, Strongest, Weakest, Nearest.
- **Every upgrade tier adds 3% range** on top of what the tier itself gives (DECISIONS 11a).
- **Selling** is a held press and returns 100 / 80 / 70 / 60% on Super Easy / Easy / Medium / Hard.

## 4. Towers

Ten towers, each with four upgrades and then a permanent **fork**: an **ACTIVE** superpower (gold trim, a
cooldown, unleashed by hand or auto-cast) or an **ALWAYS ON** one (a starlight crown). Archer, Catapult
and Frost Obelisk are owned from the start; the rest arrive by clearing worlds.

| # | Tower (nickname) | Family | Cost | Size | Air | Base | Arrives |
|---|---|---|---|---|---|---|---|
| 1 | Archer | Physical | 100 | 1×1 | yes | 10 damage every 0.6 s, range 3.5 | start |
| 2 | Catapult (Hurler) | Physical | 180 | 2×2 | no | 45 splash (radius 1.2) every 2.4 s, range 1.5 to 5 | start |
| 3 | Frost Obelisk (Freezer) | Elemental, Frost | 140 | 1×1 | yes | pulse of 6 and a 30% slow for 2 s, every 1.5 s, range 2.8 | start |
| 4 | Storm Spire (Zapper) | Elemental, Storm | 220 | 1×1 | yes | 28, chains to 3, −25% a jump, every 1.3 s, range 3.8 | after Greece |
| 5 | Sun Prism (Burner) | Elemental, Sun | 240 | 1×1 | yes | beam ramping 20 to 80 a second over 3 s, Burn 5/s, range 4 | after Egypt |
| 6 | Arcane Shrine (Conjurer) | Arcane | 200 | 1×1 | yes | 60 every 1.8 s, Sunders armour for 4 s, range 4.2 | after Aztec |
| 7 | Bell Tower (Ringer) | Support | 160 | 1×1 | n/a | aura 2.5: +10% attack speed; pays 10 coins a wave (at most three Bells pay) | after Egypt |
| 8 | Tide Engine (Washer) | Elemental, Tide | 260 | 2×2 | no | wave of 25 every 6 s, pushes back 2 tiles, Soaks, sweeps away Runners under 30% health; +15% beside water | after Greece |
| 9 | Hourglass (Timer) | Arcane | 280 | 1×1 | yes | 20 and a 3-tile rewind of one enemy every 5 s, range 3.2 | after Norse |
| 10 | Crane Loft (Folder) | Physical | 190 | 1×1 | yes | 3 homing cranes of 18, double against Flyers, Marks for 3 s, range 5 | after Aztec |

Upgrades (cost) and the fork (cost, cooldown of the ACTIVE power):

| Tower | Tier 1 | Tier 2 | Tier 3 | Tier 4 | ACTIVE | ALWAYS ON |
|---|---|---|---|---|---|---|
| Archer | Fletching (60): +25% damage, faster arrows | Twin Nock (90): a second arrow at 60% | Eagle Eye (140): +1 range, 15% crits ×2.5 | Bodkin Points (200): +30% damage, ignores half of Armour | **Arrowstorm** (350, 45 s): aimed, 40 arrows of 60 on a 2.5-tile circle over 6 s | **Ricochet** (350): arrows bounce to 2 more at 70%, +20% attack speed |
| Catapult | Counterweight (110): +30% damage | Scatter Shot (160): 3 fragments at 40% | Long Arm (250): +1.5 range, 15% faster | Quake Stones (360): +25% radius, 0.5 s stun | **Mountainfall** (630, 60 s): aimed at the road, a boulder rolls 8 tiles back for 300 and a 1 s stun | **Rubble Fields** (630): impacts leave rubble for 4 s, 35% slow and 15/s |
| Frost Obelisk | Rime (85): slow 40% | Deep Chill (125): pulse 14, chilled take +10% | Glacier (195): range 3.6, slow lasts 3 s | Flash Freeze (280): every fourth pulse freezes 1.2 s | **Absolute Zero** (490, 70 s): freezes everything for 5 s (bosses 2 s) | **Permafrost** (490): road in range iced for good, 55% slow and 12/s |
| Storm Spire | Conductor (130): chains to 5 | Overcharge (200): +35% damage | Static Field (310): +0.6 range, 20% chance of a 0.4 s stun | Forked (440): two chains per cast | **Heaven's Verdict** (770, 60 s): 12 bolts of 400 on the strongest enemies, 1,200 on a boss | **Living Current** (770): everything in range zapped for 25 every 2 s; chains stop weakening |
| Sun Prism | Polished Facets (145): ramps 30% faster | Refraction (215): second beam at 50% | Kindle (335): Burn 15/s, jumps on death | Solar Lens (480): ramps to 180/s, +0.8 range | **Supernova** (840, 75 s): a beam sweeps every route once, 500 and a Burn of 40/s for 5 s | **Daybreak** (840): the ramp survives a change of target; everything in range burns for 25/s |
| Arcane Shrine | Glyphs (120): +25% damage | Unravel (180): Sunder lasts 8 s and removes Ward | Seeker Orbs (280): faster, pierce 2 more | Hex (400): the struck burst for 20% of max health on death | **Unmaking** (700, 75 s): the 6 strongest in range dissolve; a boss loses 12% of max health | **Open Eye** (700): everything in range Sundered for good and takes +15% |
| Bell Tower | Bronze Voice (95): +15% attack speed | Tithe (145): 20 coins a wave | Resonance (225): aura 3.2, +10% range | Toll (320): every 12 s a 0.6 s stun and a ×2 critical for each tower in the aura | **Grand Peal** (560, 90 s): for 8 s every tower attacks, and every cooldown runs, twice as fast | **Harmony** (560): +30% attack speed, +15% damage, 40 coins a wave |
| Tide Engine | Sluice Gates (155): every 5 s, push 2.5 | Undertow (235): Soaked 7 s and a 20% slow | Breaker (365): 60 damage, sweeps anything under 35% but Brutes and bosses | Twin Channels (520): two waves a cycle, push 3 | **Tsunami** (910, 90 s): carries ground enemies back up to 8 tiles (Brutes 3, bosses 1.5), 250 and Soaked | **High Tide** (910): road in range flooded for good, 30% slow and Soaked; the weak are swept after 4 s |
| Hourglass | Fine Sand (170): every 4 s | Déjà Vu (250): rewound enemies Dazed, 40% slow for 2 s | Double Glass (390): 2 enemies, 4 tiles | Entropy (560): rewound enemies lose 12% of current health (bosses 3%) | **Yesterday** (980, 100 s): every enemy returns to where it stood 6 s ago (bosses 3 s) | **Slow Hour** (980): enemies in range at 70% speed; towers in range 15% faster |
| Crane Loft | Sharper Folds (115): +30% damage | Flock (170): 5 cranes | Paper Cuts (265): Bleed 10/s for 3 s, Mark lasts 6 s | A Thousand Wings (380): 8 cranes, range 6.5 | **Murmuration** (665, 70 s): for 8 s about 40/s to every enemy on the map, double for Flyers, all Marked | **Paper Wards** (665): two great cranes, 30/s each, shared among enemies within 3 tiles of Her; each further loft with the power adds one crane; every Flyer Marked |

**Water forms** (DECISIONS 39). Four towers can also be built on open water, where the tile makes them their water form: same slot, price, tier prices, superpowers and auto-cast, different numbers.

| Tower | On water | What changes |
|---|---|---|
| Archer | Ballista barge | range 5 (6.4 from Eagle Eye), one bolt a second, 18 damage (22.5, 29.25) |
| Frost Obelisk | Fishing boat | no pulse and no damage: a net every 2.4 s at range 3.8 (4.8) slows everyone within 1.2 tiles (1.5) by 40% (50%) for 2.5 s (3.5 s) and holds them 0.4 s; bosses are slowed, not held; the net is nobody's element |
| Bell Tower | Lantern raft | ring 3 (3.8): every other tower in it reaches 12% further (16%, 20%; Harmony 30%) and gains nothing else; rafts do not stack, a raft and a Bell do; coins and the Toll as the Bell |
| Tide Engine | Water wheel | reach 4.4: every ground enemy in it stays Soaked (and from Undertow is slowed 20%); a splash every 4.5 s (3.6 s) with no pushback |

A water form needs open water under its whole footprint, at one level, with no bridge overhead and no prop moored in it; water marked as tide carries nothing. The other six towers cannot be built on water.

Each tower's model is built from its tier and its power, so it grows as it is upgraded. Every tower has a nickname and a codex line ("Zapper? I barely know her.").

## 5. Enemies

Five roles, each with a skin per world (35 skins), plus a mini-boss and a boss per world. Values are for
Greece on Medium in wave 1.

| Role | Health | Speed (tiles/s) | Defence | Bounty | Costs Her | Notes |
|---|---|---|---|---|---|---|
| Runner | 30 | 2.4 | none | 6 | 1 | swarms |
| Soldier | 70 | 1.4 | none | 10 | 1 | the baseline |
| Shieldbearer | 140 | 1.1 | Armour | 18 | 2 | answer with Arcane or a Sunder |
| Flyer | 55 | 1.9 | Ward | 12 | 1 | flies its own route; Catapult and Tide cannot reach it |
| Brute | 480 | 0.85 | none | 45 | 2 | shrugs off 90% of pushes, stuns and rewinds; the "tax" on good play (§8) |
| Mini-boss | 2,200 | 0.8 | none | 190 | 5 | 75% control resistance |
| Boss | 7,500 | 0.6 | none, Armour or Ward | 500 | defeat (25 lives on Super Easy) | 90% control resistance |

Skins by world: Greece: Satyrling, Hoplite Shade, Bronze Aspis, Harpy, Cyclops Hauler. Egypt: Scarab
Skitter, Tomb Guard, Gilded Sentinel, Dust Falcon, Crocolith. Aztec: Axolotl Dart, Obsidian Blade, Feather
Shield, Quetzal Wisp, Stone Jaguar. Norse: Rime Wolf, Draugr Raider, Shieldwall Draugr, Raven Shade,
Mountain Troll. China: Lantern Imp, Clay Spearman, Clay Tower-Shield, Lantern Wisp, Clay Colossus. Japan:
Shinobi Shade, Ashigaru, Tate Bearer, Crow Tengu, Oni Bruiser. Kanagawa: Kappa Scamp, Brine Shade, Heike
Crab, Storm Petrel, Ushi-oni.

**Scaling.** Health compounds 22% a world and speed rises 0.02 a world. Within a stage the five roles
toughen by wave (×1, 1.08, 1.17, 1.3, 1.6, 3, 3.8, 4.6, 5, 5); bosses do not. Wave counts are at least 12%
a world above Greece's. Endless adds 8% health a wave with a mini-boss every 5 waves and a boss every 10.

## 6. Worlds and maps

All seven maps were reworked after the first build (DECISIONS 16, 21, 23, 25): real height, one or two
bridges that carry the road over itself, loops and switchbacks, small prop clusters inside the island, and
a road exactly one tile wide from the gate to Her. The owner's limit is one or two bridges and two or three
levels a map, with the whole road traceable by eye in a couple of seconds. `docs/MAPS.md` is the builder's
guide.

| # | World | Her | Shrugs off / fears | Road (tiles) | Bridges | Build tiles (high) | Relief | Shape |
|---|---|---|---|---|---|---|---|---|
| 1 | Greece, The Marble Isles | a round marble lighthouse-tower | none | 51 | 2 | 158 (9) | 3 | pier, a low arch over the inlet, under its own bridge into a sunken court, a loop on the upper terrace and back over the bridge |
| 2 | Egypt, The Gilded Delta | an obelisk with a bright capstone | Sun / Tide | 50 | 2 | 139 (12) | 2.5 | a river running back to front; a rope bridge, a zigzag up the east bank, a stone causeway over the gorge |
| 3 | Aztec, The Floating Gardens | a stepped temple with a twin stair | Tide / Frost | 45 and 47 | 1 | 103 (8) | 3 | two causeways from different sides merge at a plaza; one road climbs, sweeps the middle terrace and takes a rope bridge |
| 4 | Norse, The Frostfjord | a timber stave tower | Frost / Sun | 54 | 2 | 143 (8) | 2.5 | switchbacks from the longship landing, a rock stack the road climbs and crosses back over |
| 5 | Ancient China, The Mist Terraces | a slender pagoda | Storm / Tide | 53 and 54 | 2 | 129 (8) | 3 | west and east gates take turns; both roads meet at a causeway, cross a stair bridge and pass the moon gate |
| 6 | Feudal Japan, The Castle of Falling Petals | the keep itself | Sun / Frost | 62 | 2 | 126 (7) | 3.5 | one clockwise spiral up the castle hill over a moat bridge and a barbican |
| 7 | Kanagawa, The Great Wave | a lighthouse-shrine on the last rock | Tide / Storm | 54 | 2 | 90 (17) | 2 | three big rocks joined by boardwalks; drawn as a woodblock print with key-lines |

Relief is in world units (a tile is one unit wide). Figures are from `mapStats` on the shipped data.

**Kanagawa's stage event, The Wave.** Twelve seconds into waves 4, 7 and 10 (announced when waves 3, 6
and 9 are cleared; DECISIONS 18) the sea floods the low tide tiles: ground enemies there are washed back
and towers there stop for a few seconds.

Each world has its own palette, scenery, a four-layer parallax sky (still under reduced motion), a music
bed and three hidden curiosities.

**The Impossible Stair (v1.2, a bonus stage).** Off the map, opened by clearing Kanagawa on Easy or above
(Super Easy is always open): an island of paper, pencil and ink in the spirit of impossible-architecture
prints, original in its composition. The road (59 tiles, no bridges, 125 build tiles of which 11 are high,
relief 3.5) is three short stretches joined by two pairs of doors, the Sun doors and the Moon doors, then once
round an endless staircase that climbs on all four sides and arrives at its own first step, then along the
rampart to Her, a belvedere whose pillars change sides on the way up. Also on the island: water that runs
level and falls back onto its own source, a stair built on the face of a wall, a tribar, paving of
interlocking birds. Enemies are the Tile Lizard, Faceless Pawn, Walking Door, Paper Bird and Curl-up; they
fear Sun and shrug off Frost. The Doorman (wave 5) opens a pocket door at 70% and 40% health and steps out
five tiles on, unless he is frozen, stunned or shoved while it opens. The Vanishing Point (wave 10) becomes
two at half health and, every 13 seconds, halves the range of towers on high ground for 4 seconds. It is
tuned to Japan's tier. Its stars and best times are kept on its own card and count towards nothing in the
campaign: no XP, no achievements, no endless mode.

**The Ink Mountains (a bonus stage, decision 38).** Off the map, opened by clearing Ancient China on Easy or
above (Super Easy is always open): an island painted as an ink-wash landscape scroll, original in its
composition. Ink at four dilutions on rice paper with a blue-grey and a green wash; red and gold five times
and no more (the seal, the pavilion's roof, the dragon's pearl; the thread on the dragon's spine, Her
lantern). The road (58 tiles, two bridges, 122 build tiles of which 12 are high, relief 3) is an S in three
passes: along the shore from the lakeside landing, up the pine col, back along the terrace, over the ravine by
a zigzag bridge (two short decks at a right angle, a pavilion on the islet between them) and round the crag to
Her, a slender six-storey pagoda with one lantern lit. The ravine, the lake and the east end of the crag are
left empty on purpose. A dragon flies a two-minute circuit among peaks and mist that stand at real depths
behind the island; it is scenery, and on Her side. Enemies are the Ink Imp, Brush-stroke Guard, Stone
Tortoise, Paper Crane and Boulder Ogre; they fear Storm and shrug off Tide. The Inkstone Tortoise (wave 5)
tips a blot onto the road two and a half tiles ahead every 11 seconds: towers within 2.2 tiles of it see 60%
as far for 5 seconds, and a freeze, stun or shove during the second and a half it takes to tip cancels it. The
Mist Elder (wave 10, Warded) fades into mist every 16 seconds after a two-second wind-up: for two and a half
seconds nothing can hurt it, then it steps out three tiles further on (never within six tiles of Her), and at
two thirds and one third of its health it paints four Brush-stroke Guards behind itself. It is tuned to
China's tier. Its stars and best times are kept on its own card and count towards nothing in the campaign.

## 7. Bosses

Fourteen: a mini-boss on wave 5 and a boss on wave 10 in each world. Each enters with a name card, a
darkened sky and a music duck, shows its wind-ups, and (bosses) brings Runner escorts every few seconds.

| World | Mini-boss (wave 5) | What it does | Boss (wave 10) | What it does |
|---|---|---|---|---|
| Greece | The Minotaur of the Ninth Stair | **Charge**: every 10 s paws the ground, then sprints 3 tiles ignoring slows; a freeze, stun or knockback cancels it | Talos, the Bronze Tide (Armoured) | **Vent**: every 12 s kneels 3 s and takes double damage. **Glowing Bronze** at 50%: sheds Armour, 25% faster, calls two Brutes |
| Egypt | The Unravelled Vizier | **Unravel** at 60% and 30%: six Scarab Skitters spill out | The Sphinx of Ash (Warded) | **Riddle**: every 20 s the three hardest-hitting towers are Silenced for 4 s; tap one to free it |
| Aztec | The Eagle Captain | **Rallying cry**: every 12 s enemies within 3 tiles move 30% faster for 4 s | The Jaguar Colossus (Armoured) | **Leap**: every 15 s crouches, then leaps 2.5 tiles; its **Roar** clears slows within 3 tiles; control during the crouch cancels it |
| Norse | The Draugr Jarl | **Shield Wall**: every 10 s enemies within 3 tiles gain Armour for 4 s | Hrímkaldr, the Frost Jötunn (immune to Frost) | **Blizzard**: every 18 s towers within 3 tiles freeze for 3 s; tap to thaw; Sun Prisms cannot be frozen and thaw neighbours |
| China | The Terracotta General | **Formation**: clay soldiers within 3 tiles take 40% less. **Re-forms** once at 30% health unless Soaked or frozen as he falls | The Nian | **Dread**: towers within 3 tiles attack 30% slower. **Flinch**: a Bell or a Catapult impact stuns him for a second; setting him alight lifts the Dread |
| Japan | The Masked Rōnin | **Parry**: for 2 s in every 6 deflects every Physical projectile | Gashadokuro, the Starving Giant | **Bone pile** at 66% and 33%: lies still for 5 s taking double damage while 10 skeletal Ashigaru climb out |
| Kanagawa | The Ink Octopus | **Ink Cloud**: every 12 s halves the range of towers within 2.5 tiles for 4 s | Umibōzu, the Shaven Sea (cannot be pushed back) | **Capsize**: every 20 s stuns towers within 2 tiles for 2.5 s and hurries nearby enemies. Below 40% **The Wave** breaks every 10 s |

Most bosses also summon two Brutes at half health.

## 8. Economy and difficulty

The owner's principle (DECISIONS 13, 17): **income is generous and difficulty comes from the enemies.** A
player should afford a varied defence with upgrades and superpowers by the middle waves.

- **Coins.** Kill bounties (table above), a wave bonus of 60 + 20 × wave, the Bell Tower's takings, sending
  a wave early, and curiosities (75 coins, +10% a world).
- **Coins scale with the world.** The starting purse, every bounty and the wave bonus compound 22% a world,
  the same rate as enemy health, while tower prices never move. Per-world multipliers on top of that are the
  knobs in `src/data/balance.ts`. Medium starting purses: Greece 300, Egypt 460, Aztec 625, Norse 870,
  China 1,195, Japan 1,460, Kanagawa 2,175.
- **Brutes are the bounded tax** (DECISIONS 29). Seven or eight Brutes a stage, nearly all in waves 7 and 9, are hard for
  anybody to stop and cost two lives each, so a good player finishes Medium on about 14 to 16 of 20 lives
  rather than 20, and a casual player loses most of them without losing the stage. Each world has a
  `bruteHealth` knob (1.63 in Greece to 14 in Kanagawa).
- **Bosses are long fights** set well back from the point where a good player starts to lose them.

The four modes as shipped (changes from the brief's table in bold):

| | Super Easy | Easy | Medium | Hard |
|---|---|---|---|---|
| Purpose | sandbox | relaxed | the intended game | a real fight |
| Starting coins (Greece) | 5,000 | 400 | 300 | **360** |
| Coin income | ×3 | ×1.25 | ×1 | **×1** |
| Prices | ×0.5 | ×0.9 | ×1 | ×1.1 |
| Lives | 100 | 30 | 20 | 10 |
| Enemy health | ×0.6 | **×0.65** | ×1 | **×1** |
| Boss / mini-boss health | ×0.5 | ×0.8 | ×1 | ×1.4 / **×1.2** |
| Enemy speed | ×0.9 | ×1 | ×1 | **×1.05** |
| Sell refund | 100% | 80% | 70% | 60% |
| Build while paused | yes | yes | yes | no |
| A boss reaches Her | −25 lives | defeat | defeat | defeat |
| Unlocks | everything | earned | earned | earned |
| Stars | none ("Sandbox") | up to 3 | up to 3 | up to 3 |
| XP | ×0.25 | ×1 | ×1.25 | ×1.5 |
| Dev panel | yes | no | no | no |

Measured with bots over 50 seeds (`docs/balance/NOTES.md`): on Medium a competent player wins 96 to 100% in
9.6 to 13.3 minutes, a casual one 26 to 42%; on Hard a competent player wins 36 to 62% without boosts and 78
to 100% with a mid-campaign shop; Easy is won by both every time.

## 9. Meta

- **Profiles.** Three, each with its own progress. Worlds open in order: clearing one on Easy or above opens
  the next. Super Easy has everything open and earns nothing.
- **Stars.** Per stage and difficulty (Easy, Medium, Hard): one for clearing, two with at least half the
  lives left, three with at least 90%. Nine a stage, 63 in all.
- **Boost Shop.** Stars are spent on boosts and can be refunded freely between stages. Thirteen boosts have
  three ranks costing 1, 2 and 3 stars: Deep Pockets (+10/20/30% starting coins), Bounty Hunter (+5/10/15%
  kill coins), Thick Walls (+2/4/6 lives), Bargain Builder (−3/6/9% build cost), Clever Hands (−4/8/12%
  upgrade cost), Kind Refunds (+5/10/15% sell value), Keen Sight (+3/6/9% range), Quick Draw (+3/6/9% attack
  speed), Heavy Hitters (+4/8/12% damage), Long Winter (+10/20/30% slow and freeze time), Short Fuse
  (5/10/15% faster superpowers), Favoured (+10/20/30% Favour), Treasure Nose (+25/50/100% curiosity rewards,
  and a shimmer near unfound ones at the top rank). **Second Wind** costs 5 stars: once a stage Her resolve
  holds at 1 and every enemy is stunned for 3 s. Hard cleared with boosts switched off earns a **Purist** medal.
- **XP and ranks.** 30 ranks with titles from "Passer-by" to "Knows Her, Actually"; rank n to n+1 costs
  300 + 150 × n XP. XP comes from kills, waves, bosses, clears (more on harder modes and later worlds),
  stars and curiosities.
- **Favour, spells and the Champion.** A meter of 100 filled by kills, waves and curiosities. **Gust** (25,
  rank 2): knocks enemies in a circle back 2 tiles. **Falling Star** (50, rank 3): 350 damage in a circle.
  **Stillness** (60, rank 7): freezes everything for 3 s and slows bosses. **The Champion** (100, rank 5,
  once a stage): fights on the road for 25 s, blocking up to 3 enemies.
- **Codex.** Six tabs: towers, enemies, bosses, worlds, curiosities and Her. Entries appear as things are met.
- **Her story.** Seven short chapters, one revealed for each world cleared.
- **Achievements.** 23, from "Still Standing" to "Barely? Hardly.", with a page of running statistics.
- **Curiosities (easter eggs).** 21: three hidden on every island, some only visible at certain moments.
  Finding one pays coins, Favour and XP and fills a codex entry. Nothing points at them.
- **Endless.** After a world is cleared, a won run can continue from wave 11 with its defence.
- **Tutorial.** Seven prompts on Greece, each waiting for its action; skippable.

## 10. Controls

| | Mouse | Touch | Keyboard |
|---|---|---|---|
| Pick a tower | click its icon | tap its icon | `1` to `0` |
| Place | click a tile | tap a tile, then confirm | arrows or `W A S D` move the tile cursor, `Enter` places |
| Water only (a tower with a water form) | right-click its icon | | Shift with its number |
| Keep placing (sticky) | double-click the icon, or Shift-click tiles | double-tap the icon | press the number twice |
| Cancel | `Esc`, right-click, Cancel, or the icon again | Cancel, or the icon again | `Esc` |
| Select a tower | click it | tap it | cursor and `Enter`; `[` and `]` step through towers |
| Upgrade / sell / unleash / targeting | panel buttons (sell is a hold) | the same | `U` / `X` / `Q` / `T` |
| Play or pause / speed / next wave | buttons | buttons | `Space` / `F` / `N` |
| Spells / Champion | buttons | buttons | `Z` `C` `V` / `B` |
| Zoom and pan | wheel or pinch; two-finger scroll pans when zoomed in | pinch and drag | `+` `-`; arrows or `W A S D` pan when the cursor is off |
| Tile cursor on or off | | | `G` |
| Dev panel (Super Easy, or `?dev=1`) | | four-finger tap | backtick |

**Placing one or many** (DECISIONS 22b, 32): a tap or click on a tower picks it for one placement. A One / Many switch beside the tower bar keeps the tower in hand for repeated placing; a double click, double tap or double number key is a shortcut that flips it to Many. The picked slot shows an X to put the tower away. The tower's info card opens on a long press, on mouse hover after a short pause, with the I key, or through the i button's info mode, never on a plain tap.

**Keyboard cursor**: picking a tower from the keyboard brings out a tile cursor. One polite live region
announces the tile under it, whether and why a tower can or cannot go there, placements and waves.
Curiosities are pointer-only.

## 11. Accessibility and settings

- Keyboard-only play and menus, visible focus rings, an accessible name on every control, focus held inside
  dialogs, a skip link.
- Reduced motion (follows the system setting at first run): no assembly or collapse, a still sky, no shake.
- Colour-blind patterns: badges and stripes wherever colour carries meaning. Text size up to 130%.
- Sound captions for the cues that matter (wave, boss, leak, silence, the stage event).
- **Theatre**: Full, Petals only, or Minimal controls how much falls, bursts and scatters on a defeat.
- Optional damage numbers, auto-start waves, auto-cast superpowers, quality (Auto, Low, Medium, High),
  separate master, music and effects volumes and a mute.

## 12. Audio

Every sound effect is synthesised in the browser at play time; there are no samples. Each tower has its own
sound family and register, and pitched sounds follow the key, scale and tempo of the world's music, lightly
quantised to the beat, so a battle stays in tune. Each world and the menu has a generated music bed
(ElevenLabs Music, eight tracks) with a procedural bed in the same key as the fallback. Intensity layers
join from waves 4 and 7 and while a boss is alive; music ducks under boss entrances. The Sound Test screen
lists every effect and bed by name. Nobody has listened to any of it: see `docs/AUDIO.md` and
`docs/LISTENING_CHECKLIST.md`.

## 13. Saving

- Saves live in the browser's local storage, one record per profile and one for settings, each with a
  backup copy. A record that will not parse falls back to its backup, and the player is told.
- A run is saved at every wave boundary (when a wave is cleared and when Play is pressed) and when the tab
  is hidden; "Save now" is in the pause menu. Continue on the title resumes the same wave, coins, lives and
  towers. The simulation is deterministic, so a resumed run equals an uninterrupted one.
- Saves carry a version and migrate forward. Export writes a file; import validates it and asks before
  replacing a profile; reset needs a typed confirmation.
- The build is an installable, offline-capable PWA.

## 14. Not in v1

The training ground (v1.1) and the impossible-geometry bonus stage (v1.2, §6) were built after release
(DECISIONS 22a, 30, 31); a promo teaser was also planned (DECISIONS 20). The brief's boxed backlog and the open issues are in `docs/BACKLOG.md`.
