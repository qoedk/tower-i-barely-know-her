import { WORLD_IDS, type BonusId, type StageId, type WorldId } from './types';

/**
 * The per-world tuning knobs, all in one place (decisions 17 and 27). Every value is a multiplier on top of the general
 * rules, so 1 means "exactly what the rules give":
 *
 * - `startCoins`, `bounty`, `waveBonus`: on the world's coin sources, after `WORLD_ECONOMY` in economy.ts has
 *   scaled them to the world.
 * - `enemyHealth`: on the five roles, after §8.2's 22% a world and the per-wave ramp.
 * - `lateHealth`: on the five roles in waves 6, 7, 8 and 9 (the last also covers wave 10's escorts and endless).
 *   Left at 1: tougher rank and file costs a casual player the stage long before a good one notices.
 * - `bruteHealth`: on Brutes alone. This is what costs a good player lives on Medium: a few Brutes per stage that
 *   only a prepared defence stops, each worth two lives, so the loss is bounded for everybody.
 * - `miniBossHealth`, `bossHealth`: on the wave 5 and wave 10 bosses, after §8.2 and the difficulty. These carry
 *   the balance pass: a `BossDef.healthMul` in a world file stays at 1 unless a boss is special by design.
 *
 * Re-tune after a map or tower change with `bun tools/balance/tune.ts --world <id>` (it prints the Brute and
 * the two boss values to put here), and check with `bun run balance --world <id> --bot competent,naive --leaks`.
 * `bun tools/balance/probe.ts --world <id>` shows how much health each wave could carry before anyone notices.
 */
export interface WorldBalance {
  startCoins: number; bounty: number; waveBonus: number; enemyHealth: number; lateHealth: [number, number, number, number]; bruteHealth: number; miniBossHealth: number; bossHealth: number;
}

export const WORLD_BALANCE: Record<WorldId, WorldBalance> = {
  greece: { startCoins: 1, bounty: 1, waveBonus: 1, enemyHealth: 1, lateHealth: [1, 1, 1, 1], bruteHealth: 1.63, miniBossHealth: 0.89, bossHealth: 1.55 },
  egypt: { startCoins: 1.25, bounty: 1, waveBonus: 1, enemyHealth: 0.9, lateHealth: [1, 1, 1, 1], bruteHealth: 1.59, miniBossHealth: 1.1, bossHealth: 1.57 },
  aztec: { startCoins: 1.4, bounty: 1, waveBonus: 1, enemyHealth: 1, lateHealth: [1, 1, 1, 1], bruteHealth: 2.2, miniBossHealth: 1.1, bossHealth: 0.9 },
  norse: { startCoins: 1.6, bounty: 1, waveBonus: 1, enemyHealth: 1, lateHealth: [1, 1, 1, 1], bruteHealth: 3.8, miniBossHealth: 1.5, bossHealth: 1.8 },
  china: { startCoins: 1.8, bounty: 1, waveBonus: 1, enemyHealth: 1, lateHealth: [1, 1, 1, 1], bruteHealth: 8, miniBossHealth: 1.0, bossHealth: 2.5 },
  japan: { startCoins: 1.8, bounty: 1, waveBonus: 1, enemyHealth: 1, lateHealth: [1, 1, 1, 1], bruteHealth: 11.1, miniBossHealth: 0.95, bossHealth: 2.7 },
  kanagawa: { startCoins: 2.2, bounty: 1, waveBonus: 1, enemyHealth: 1, lateHealth: [1, 1, 1, 1], bruteHealth: 14, miniBossHealth: 3, bossHealth: 4.4 },
  // The further shores (decision 44). Each starts from Kanagawa's row and is tuned when its world is built
  // (`bun tools/balance/tune.ts --world <id>`); until then the world is not in `WORLD_LIST` and these are unused.
  // Mont-Saint-Michel, tuned on its built map (tune.ts, then 24 seeds of the report): the Tide Warden is Armoured
  // and strides through his own flood, so he carries the stage's difficulty; Brutes cost a good player a few lives.
  saintmichel: { startCoins: 2.4, bounty: 1, waveBonus: 1, enemyHealth: 1, lateHealth: [1, 1, 1, 1], bruteHealth: 22, miniBossHealth: 4.3, bossHealth: 10.3 },
  // Venice, re-tuned on its redrawn road (decision 50; 24 seeds of the report). The road now goes round the boat
  // basin and back under its own bridge, so one knot of towers gets two and three passes: the Brutes and both
  // bosses carry more than they did on the old S to keep the stage where it was.
  venice: { startCoins: 2.6, bounty: 1, waveBonus: 1, enemyHealth: 1, lateHealth: [1, 1, 1, 1], bruteHealth: 26, miniBossHealth: 4, bossHealth: 7.5 },
  // The Faroe Islands, tuned on the reworked map (decision 50; 24 seeds of the report). The road is a seventh longer
  // than it was and passes most good tiles twice, so everything is a little heavier than on the first map and wave 9
  // is no longer eased: a plain defence gets through it on Super Easy as it is (tests/e2e/worlds.spec.ts). The fog
  // takes the cove's and the strand's reach for a third of every wave; the Nykur and the Brutes carry the middle.
  faroe: { startCoins: 2.8, bounty: 1, waveBonus: 1, enemyHealth: 1.1, lateHealth: [1.05, 1.05, 1, 1], bruteHealth: 64, miniBossHealth: 21, bossHealth: 11.5 },
  // Maharaja India, tuned on its built map and again when the road was redrawn (decision 50). The road goes by
  // three times in the stepwell and twice at the garden's cross, where towers that pull and rewind can hold a
  // Brute almost for ever: so its Brutes are several and not heavy (a heavier one stalls a stage instead of costing
  // lives). The rank and file are lighter than the tier gives, which is what lets a defence that never grows (the
  // browser tests' fixed twenty towers) hold wave 9 on Super Easy; the Tusker and the Brutes carry the difference.
  // The redrawn road gives a tower more passes for its place, so they are 0.85 where the first map had 0.8.
  india: { startCoins: 3, bounty: 1, waveBonus: 1, enemyHealth: 0.85, lateHealth: [1, 1, 1, 1], bruteHealth: 13.5, miniBossHealth: 9, bossHealth: 11 },
  // Atlantis, the last shore. By tier 11 the campaign's compounding has made coins plentiful and every tower a
  // tier 4, so the stage is tuned through the purse rather than through health: the rank and file are lighter than
  // the tier alone would make them (a fixed, modest defence must still win Super Easy), bounties and wave bonuses
  // are two thirds of the rule, and the Drowned Colossus carries the stage: he cannot be set back, he mends, and
  // he walks nearly as fast as a soldier. The Competent bot stops building on this map with coins in hand (it
  // waits for a two-by-two plot that is not there) and never floats a tower, so its figures barely move with the
  // boss's health; the Naive bot's follow the purse. When the road was redrawn as a spiral (decision 50) the Colossus
  // came down from 7 to 6: on the longer, more doubled-back road the Naive bot let him through far more often.
  atlantis: { startCoins: 2.6, bounty: 0.65, waveBonus: 0.65, enemyHealth: 0.65, lateHealth: [1, 1, 1, 1], bruteHealth: 8, miniBossHealth: 4, bossHealth: 6 },
  // Copenhagen (tier 12). The road is the longest of the campaign and folds back on itself more than any other, so
  // a defence that is fully built has every late wave in reach two and three times over: raising late health, Brutes
  // or the boss moved the Competent bot not at all (Brutes at 90 cost it nothing). What it feels is the first few
  // waves, while the purse is thin and Rush Hour sends the runners through in a crowd. So the rank and file are
  // sturdier than the tier alone would make them and the purse is a little under Atlantis's, and from wave 6 they
  // are eased again (`lateHealth`), because a fixed, modest defence must still win Super Easy; Brutes are raised to
  // make up for that easing. The Naive bot loses its lives to Brutes and to the Night Watchman.
  copenhagen: { startCoins: 2.5, bounty: 0.6, waveBonus: 0.6, enemyHealth: 1.17, lateHealth: [0.68, 0.68, 0.68, 0.68], bruteHealth: 21, miniBossHealth: 3, bossHealth: 10 },
  // Barcelona, tuned on its built map (24 seeds of the report). Two tiers past Atlantis the rule's 22% a world has
  // outrun what any defence can do, so the rank and file are well under it (0.45 here is what Atlantis's 0.65 is at
  // tier 11) and the purse is cut harder still. The road doubles back four times, which the Naive bot's thirty towers
  // use far better than the Competent bot's twelve: that bot stops building at a dozen with 30,000 coins in hand,
  // never floats a tower and cannot tap a dozing one awake, so it loses lives to the parakeets in waves 2 and 3 and
  // often to Trencadís, whatever his health (from 1.6 to 2.5 its results do not move). Neither boss can be set back, by
  // a shove or a rewind: on this road both could otherwise be held for ever. The Brutes are several and not heavy for
  // the same reason (at 28 a wave of them stood under two Tide Engines for a quarter of an hour).
  barcelona: { startCoins: 2.6, bounty: 0.4, waveBonus: 0.4, enemyHealth: 0.45, lateHealth: [1, 1, 1, 1], bruteHealth: 14, miniBossHealth: 3.5, bossHealth: 2 },
  // Paris, tuned on its built map (tune.ts, then 24 seeds of the report). The road is the longest of the campaign and
  // three of its bridges stand side by side over the quay it comes in by, so the water between them sees it four
  // times. By tier 14 the compounding has made coins plentiful, as at Atlantis: the purse is half the rule. The
  // rank and file are half the tier's weight in the first five waves, when a defence is four or five towers and an
  // unlucky choice of them used to lose the stage in wave 2, and are brought back to two thirds from wave 6 on by
  // `lateHealth` (0.5 x 1.3), which is what the browser tests' fixed defence was measured against on Super Easy.
  // The Brutes and the Opera Ghost carry the stage; the Balloon hops over a seventh of the road every time it rises.
  paris: { startCoins: 2.6, bounty: 0.52, waveBonus: 0.52, enemyHealth: 0.5, lateHealth: [1.3, 1.3, 1.3, 1.3], bruteHealth: 29, miniBossHealth: 3.3, bossHealth: 11 },
  // Vienna (tier 15). The march comes in beside Her and goes round the Ring before it comes back to her, so a knot
  // of towers at the footbridge sees it first and last and little between. What the Competent bot feels is waves 2
  // and 3, while it holds to five or six towers and the crows go over: at Atlantis's 0.65 it lost Medium there four
  // times in five, and at 0.4 it lost nothing anywhere. So the rank and file are light and the purse is under half
  // the rule (the Naive bot spent Atlantis's on fifty towers before wave 1), and the Brutes and the Basilisk carry
  // the late stage: they are what the Naive bot loses its lives to.
  // Late health stays at 1: at 1.4 the browser test's fixed eighteen towers lost Super Easy in wave 9. The Basilisk
  // is tune.ts's value (cliff 11.8). The Naive bot still wins Medium far more often than its band asks: a hundred
  // cheap towers on a road this long. Tuned with an opening purse of 1.5; raised to 2.14 when Vienna joined the
  // cities before it, the least that opens above Paris's purse (economy.test.ts: each built world opens richer than
  // the last). The Competent bot hardly felt the larger purse (16 seeds: Medium 14 wins to 15, Hard 6 to 7) but the
  // Naive bot did (Hard 7 wins to 14), so bounties and wave bonuses came down from 0.5 to 0.44 to take it back
  // (Naive Medium 13, Hard 8). Heavier Brutes were tried for the same end and stalled a stage at 25.
  vienna: { startCoins: 2.14, bounty: 0.44, waveBonus: 0.44, enemyHealth: 0.47, lateHealth: [1, 1, 1, 1], bruteHealth: 22, miniBossHealth: 5, bossHealth: 10 },
  // Budapest (tier 16). Four worlds on from Copenhagen the compounding has gone on and the towers have not: a first
  // defence of four or five towers, each at tier 4, is all the Competent bot ever stands up in waves 1 to 4 whatever
  // it holds, so the rank and file are a third of what the tier alone would make them and the first four waves are
  // thin; from wave 5 it has every late wave in reach two and three times over and loses nothing. The opening purse
  // must be larger than the world's before (decision 17; 2.2 clears Vienna's placeholder of 2.6 a tier down), so it
  // is bounties and wave bonuses that are cut, to a third of the rule, which only the Naive bot notices. What it loses to
  // is Brutes, of which there are many and none heavy, the cart on the long straights, and the Lion. A heavy Brute
  // or a heavy cart stalls the stage instead of costing lives: held in the steam by a tower that rewinds, at 20 and
  // 9 they ran two of twelve Naive stages past forty minutes. The Lion carries what is left: at 13.5 the Competent
  // bot still loses no life to him, and on Hard the Naive bot nearly always does.
  budapest: { startCoins: 2.2, bounty: 0.33, waveBonus: 0.33, enemyHealth: 0.34, lateHealth: [1, 1, 1, 1], bruteHealth: 9.5, miniBossHealth: 7, bossHealth: 13.5 },
  // Milan (tier 17), the last of the cities. Health and coins compound alike, so by this tier a full purse buys
  // every tower at its fourth tier before the first wave and what holds a defence back is room, not coins: the
  // knobs are scaled down to leave the stage a little heavier than Copenhagen in effect (rank and file late, Brutes,
  // both bosses) on a purse about an eighth larger. The Competent bot will not stand more than `3 + wave` towers
  // however rich it is, so what it feels is waves 2 and 3, when Fashion Week first takes its slows away: the rank
  // and file open light and are restored from wave 6 (`lateHealth`), and two waves carry one Brute more than
  // Copenhagen's. Neither bot notices the serpent's health (both always hurt it enough at the crossroads to send
  // it the long way), so that is set by Copenhagen's in effect, not by them. The Naive bot loses its lives to
  // Brutes and to the tram's passengers. Tuned with an opening purse of 1.05; raised to 1.81 when Milan joined the
  // cities before it, the least that opens above Budapest's purse (economy.test.ts: each built world opens richer
  // than the last). The Competent bot did not feel the larger purse at all (16 seeds: Easy 16, Medium 15, Hard 11
  // either way) and the Naive bot did (Medium 8 wins to 10, Hard 0 to 3), so what the purse gave is taken back
  // where only that bot looks: bounties and wave bonuses from 0.25 to 0.2, Brutes from 22 to 24 and the tram from
  // 3.4 to 4 (Naive Medium 7, Hard 0; the Competent bot's figures unchanged). Bounties alone, down to 0.21, still
  // left it two wins on Hard. This is the last world, so it errs towards the hard side.
  milan: { startCoins: 1.81, bounty: 0.2, waveBonus: 0.2, enemyHealth: 0.28, lateHealth: [1.5, 1.5, 1.5, 1.5], bruteHealth: 24, miniBossHealth: 4, bossHealth: 4.3 },
  // Oslo (tier 18), the last world. Two ceilings set its health, not the bots. Health compounds by 22% a world and
  // the towers do not, so the browser test's fixed defence (eighteen towers at tier 4, tests/e2e/worlds.spec.ts) only
  // just held Milan (20 lives to spare on Super Easy) and lost Oslo at Milan's figures; at these it wins with 16. And
  // heavy Brutes stall this map: the first leg runs straight out of the gate past the park, where the towers that
  // shove and rewind hold a heavy one until the stage runs out of time. So health is low throughout and the pressure
  // is on the purse (0.15), which only the Naive bot feels, and on the Striker, the one enemy both bots lose lives to
  // (7). The snow from wave 2 takes a sixth off most towers' reach, which the low health absorbs. 32 seeds: Competent
  // Medium 32, Hard 31 (above its band: nothing that would bite it is left under the ceiling), Hard with boosts 32;
  // Naive Medium 16, Hard 3.
  oslo: { startCoins: 1.81, bounty: 0.15, waveBonus: 0.15, enemyHealth: 0.14, lateHealth: [1.3, 1.3, 1.3, 1.3], bruteHealth: 8, miniBossHealth: 7, bossHealth: 3 },
  // The second cities (decision 55): named and ordered, not built. Each row is Oslo's as it stands, a placeholder that
  // the world's builder replaces, except `startCoins`: 1.81 at each later tier keeps every purse richer than the one
  // before (decision 17) whatever the others are tuned to, so it is set here once and not moved.
  // Hamburg (tier 19). Health is Oslo's over one world's compounding (0.14 / 1.22), so its enemies are as tough as
  // Oslo's and the browser test's fixed defence holds them as it held Oslo; the step up is in the purse (bounty 0.12,
  // wave bonus 0.11), which only the Naive bot feels: at Oslo's 0.15 it won Hard 9 times in 16, and at 0.10 it lost
  // every Medium. The Hummel shrugs off shoves: when he did not, a weak build that shoved and rewound him at the gate
  // on the Landungsbrücken quay held him there until the stage ran out of time. His 8 is where both bots first feel
  // him. The two Brutes of wave 4 come through on every build (4 lives) and are left so, the one real bite for the
  // Competent bot. The drizzle from wave 2 dims the Sun Prisms and gives Storm its due. 16 seeds: Competent Medium 16,
  // Hard 15 (above its band, as Oslo's), Hard with boosts 16; Naive Medium 7, Hard 2.
  hamburg: { startCoins: 1.81, bounty: 0.12, waveBonus: 0.11, enemyHealth: 0.115, lateHealth: [1.3, 1.3, 1.3, 1.3], bruteHealth: 8, miniBossHealth: 8, bossHealth: 3 },
  // Strasbourg (tier 20). Health compounds by 22% a world, two worlds on from Oslo, so 0.115 is about a fifth heavier
  // than Oslo's 0.14 in effect, and the browser test's fixed defence wins it on Super Easy with 27 to 32 lives to spare
  // (four seeds; it kept 9 at Oslo's figure). The road winds through the middle of the island and nearly every build
  // tile sees a long stretch of it, so a defence put up anywhere holds: what restrains the Naive bot is the purse, the
  // lowest of any world (0.07), which only it feels. The Competent bot is decided in waves 2 and 4, when it stands
  // five to seven towers: two seeds in sixteen let wave 2's jackdaws, hurried by the storks, through and never
  // recover. The Wels is too heavy to shove: when it could be, the bot's aimed shoves and rewinds held it on the
  // bridge, out of every damage tower's reach, until the stage ran out of time. 16 seeds: Competent Easy 16, Medium 14
  // (just under its band), Hard 11, Hard with boosts 14; Naive Easy 14, Medium 7, Hard 2.
  strasbourg: { startCoins: 1.81, bounty: 0.07, waveBonus: 0.07, enemyHealth: 0.115, lateHealth: [1.3, 1.3, 1.3, 1.3], bruteHealth: 8, miniBossHealth: 7, bossHealth: 3 },
  // Helsingør (tier 21), the first of the second cities to be built. Health compounds by 22% a world, so the same
  // effect as Oslo's 0.14 is about 0.077 here; at 0.095 the browser test's fixed defence (eighteen towers at tier 4)
  // still wins Super Easy with 38 lives to spare (Oslo's wins with 16); the Sound Dues' levy helps it there. The
  // ghost is shove-proof (a ghost cannot be pushed): before that the Naive bot's cranes and tides held it at one corner of the square for up to twenty
  // minutes. As in Oslo the purse is the lever only the Naive bot feels, cut to 0.07; it still opens at 1.81. Brutes
  // at 10 and four of them in wave 7 are what the Naive bot loses most of its lives to; the Competent bot loses its
  // four to the pair in wave 4, which is what puts Hard in its band. 16 seeds: Competent Easy 16, Medium 16 (14.5
  // lives, 13.4 minutes), Hard 11, Hard with boosts 16; Naive Easy 16, Medium 5, Hard 2 (a shade over its band).
  // As in Oslo, a Naive run can still stall past forty minutes (one of 48) with a boss held at one corner.
  helsingor: { startCoins: 1.81, bounty: 0.07, waveBonus: 0.07, enemyHealth: 0.095, lateHealth: [1.3, 1.3, 1.3, 1.3], bruteHealth: 10, miniBossHealth: 8, bossHealth: 4 },
  // Tromsø: built from the placeholder with the purse fixed at 1.81 (decision 55), which at tier 22 opens a Medium run
  // on more than twice Oslo's coins. The Competent bot does not spend an opening purse that size (it builds a few
  // towers a wave), so what it meets in waves 2 and 4 decides its run, and Oslo's 0.14 lost it wave 2 every time:
  // health is 0.08 to wave 5 and twice that from wave 6, when the purse has caught up. The streets of wooden houses
  // run back and forth beside each other, so a tower almost anywhere on the slope reaches three of them; the browser
  // test's fixed defence (eighteen towers at tier 4) is the ceiling on the late waves: at 2 it wins Super Easy with 35
  // lives to spare, at 4 to 6 it loses in wave 8. The purse knobs (0.07) bring what a run earns back to Oslo's. The
  // Naive bot, which spends the whole opening purse at once, wins far above its band whatever the late knobs say
  // (mini-boss and boss health up to 24 moved it by one run in sixteen). 16 seeds: Competent Easy 16, Medium 16,
  // Hard 13, Hard with boosts 15; Naive Easy 14, Medium 12, Hard 12.
  tromso: { startCoins: 1.81, bounty: 0.07, waveBonus: 0.07, enemyHealth: 0.08, lateHealth: [2, 2, 2, 2], bruteHealth: 6, miniBossHealth: 10, bossHealth: 10 },
  // Cape Town (tier 23), the last world. Five more steps of 22% since Oslo, so the knobs are Oslo's divided by about
  // 2.7 to stand still: 0.055 on the bounty and the wave bonus pays what Oslo's 0.15 does. The purse is not a knob
  // (1.81, above) and opens near 48,000 on Medium, more than the whole of the browser test's fixed defence (eighteen
  // towers at tier 4, tests/e2e/worlds.spec.ts), so the bots are never short and the coin knobs barely move them.
  // Health is the lever, under two ceilings. The fixed defence loses Super Easy at 0.1 x 1.3 in the late waves;
  // at these (0.05 x 1.5) it wins with 42 to 50 lives. And the Competent bot opens with four towers whatever it
  // holds: above 0.06 the runners and gulls of waves 1 to 3 slip past them. So health is low early, raised from
  // wave 6, Brutes lighter than Oslo's (5) because two leak in wave 4, and the weight is on the Dutchman (8) and
  // Adamastor (6), the only enemies the Naive bot loses lives to. Heavier bosses hit both bots alike and leave the
  // Competent one out of time. Frost is feared here, so the bots build a lot of it and the waves are long. 16 seeds:
  // Competent Medium 15, Hard 12 (above its band), Hard with boosts 13; Naive Medium 14, Hard 13 (both above: with
  // this purse it covers the road from the first wave). Medium runs about 21 minutes.
  capetown: { startCoins: 1.81, bounty: 0.055, waveBonus: 0.055, enemyHealth: 0.05, lateHealth: [1.5, 1.5, 1.5, 1.5], bruteHealth: 5, miniBossHealth: 8, bossHealth: 6 },
};

/**
 * Bonus stages (outside the campaign) carry the same knobs plus `tier`: the campaign position whose scaling they
 * take (§8.2 health and speed, the coin compounding), so a bonus stage is "about as hard as" that world without
 * being part of the chain. The Impossible Stair sits at Japan's tier (5).
 */
export const BONUS_BALANCE: Record<BonusId, WorldBalance & { tier: number }> = {
  // The Ink Mountains: China's tier (4), as the brief asked for "about as hard as China or Japan".
  ink: { tier: 4, startCoins: 1.8, bounty: 1, waveBonus: 1, enemyHealth: 1, lateHealth: [1, 1, 1, 1], bruteHealth: 3.8, miniBossHealth: 1, bossHealth: 2.2 },
  // The Colossus of Rhodes, a wonder (decision 56): Kanagawa's tier (6) and Kanagawa's purse. The town is a knot of
  // streets that a defence covers twice over, and a tower that rewinds held every Brute on the upper street for as
  // long as it liked: at Kanagawa's 14, or at 50, the Competent bot lost nothing and won Hard 15 times in 16. So the
  // Brutes come by sea instead (`CHAIN.crew`, from wave 6), up the sea stair with only the last quarter of the road
  // to walk, and they are light, because no part of a defence is spread thinner. The boss is light too: a casual
  // player meets it with fewer towers than Kanagawa's. 16 seeds: Competent Medium 16 (10 lives, 10.0 min), Hard 8,
  // Hard with boosts 16; Naive Easy 15, Medium 5, Hard 0.
  rhodes: { tier: 6, startCoins: 2.2, bounty: 1, waveBonus: 1, enemyHealth: 1, lateHealth: [1, 1, 1, 1], bruteHealth: 5, miniBossHealth: 3, bossHealth: 3 },
  // The Temple of Artemis at Ephesus, an ancient wonder (decision 56): Mont-Saint-Michel's tier (7). The road is 61
  // tiles and the river holds the walkers at the planks twice a wave, so a Brute at Mont-Saint-Michel's 22 crawled
  // the last stretch for two minutes and Medium ran over 13.5. Brutes and the Boar are therefore light; the minutes
  // the Competent bot feels come from the Moon Stag, which is heavier than Mont-Saint-Michel's and leaps the slows,
  // and from a smaller purse (bounty and wave bonus 0.85) against rank and file a third heavier. The browser test's
  // fixed twelve towers win Super Easy with about 50 lives of 100 at these.
  ephesus: { tier: 7, startCoins: 2.4, bounty: 0.85, waveBonus: 0.85, enemyHealth: 1.3, lateHealth: [1.1, 1.1, 1.1, 1.1], bruteHealth: 4.5, miniBossHealth: 5.5, bossHealth: 4.5 },
  // The Statue of Zeus at Olympia, an ancient wonder (decision 56): Venice's tier (8) and Venice's purse, not Venice's
  // Brutes. The road is 66 tiles and laps the stadium; a defence that slows and washes back held a Prize Bull at the
  // gate for over 40 minutes at 30, and Bulls that heavy made a Medium run 14 minutes long. So the Bulls are moderate
  // and the rank and file a fifth heavier, more so in waves 6 and 7, where a good defence has to hold them and the
  // Bulls at once. The Runner in Armour is light: a Naive defence that lets him through has lost five lives already.
  // 16 seeds: Competent Medium 16 (17 lives, 12.6 min), Hard 14 (over its band), Hard with boosts 16; Naive Easy 16,
  // Medium 7, Hard 0. The browser test's fixed twelve towers win Super Easy with 32 to 38 lives of 100.
  olympia: { tier: 8, startCoins: 2.6, bounty: 1, waveBonus: 1, enemyHealth: 1.2, lateHealth: [1.3, 1.3, 1, 1], bruteHealth: 16, miniBossHealth: 2.6, bossHealth: 8.5 },
  // The Hanging Gardens of Babylon, an ancient wonder (decision 56): Venice's tier (8), but not Venice's knobs. The
  // road is 59 tiles and runs beside itself along the canal, every tower is owned, and a defence that pulls and
  // rewinds holds a Brute on the river bank for as long as it likes: at Venice's 26 a Brute stalled the stage (over
  // 20 minutes on Medium) and cost the Competent bot nothing. So Brutes are several and light and both bosses are
  // far under Venice's, which is where the minutes come from. The rank and file are a quarter heavier and the purse
  // smaller, which is what the Competent bot feels, in waves 2 and 3, when the pigeons come over four or five
  // towers; from wave 7 they are eased again (`lateHealth`), because the browser test's fixed twelve towers must
  // still win Super Easy (at 1 throughout they lost in wave 9; at these they win with 37 to 49 lives of 100).
  // 16 seeds: Competent Medium 15, Hard 12 (a little over its band), Hard with boosts 14; Naive Easy 16, Medium 9
  // (a shade over: it lets every Brute through at two lives each, and there are ten), Hard 1. Medium runs about
  // 13.8 minutes, a little over the band: the length is the road's.
  babylon: { tier: 8, startCoins: 2.2, bounty: 1, waveBonus: 1, enemyHealth: 1.25, lateHealth: [1, 0.9, 0.7, 0.6], bruteHealth: 5.5, miniBossHealth: 2, bossHealth: 3.2 },
  // The Lighthouse of Alexandria, an ancient wonder (decision 56): Kanagawa's tier (6) and Kanagawa's knobs, but for Proteus, who has three shapes to get through.
  alexandria: { tier: 6, startCoins: 2.2, bounty: 1, waveBonus: 1, enemyHealth: 1, lateHealth: [1, 1, 1, 1], bruteHealth: 14, miniBossHealth: 3, bossHealth: 6.2 },
  // The Mausoleum at Halicarnassus, an ancient wonder (decision 56): Mont-Saint-Michel's tier (7), not its knobs. The
  // hoists stop the march under the towers' noses every 26 s, so the Competent bot met Mont-Saint-Michel's purse with
  // twenty lives of twenty and won Hard thirteen times in sixteen. The purse is smaller instead, and waves 6 and 7
  // (`lateHealth`), the ones either side of the first Brutes, carry most of the weight: that is where a Hard run now
  // bleeds. Brutes are near Mont-Saint-Michel's, since every one the bot pulls back walks the hill again (at 38 the
  // stage ran 13.5 minutes). The Loose Team is light for a tier-7 boss: it is armoured, unshovable and bolts past
  // every slow, and the Naive bot gave it all twenty lives at 7.
  // 16 seeds: Competent Medium 16 (15.5 lives, 12.3 min), Hard 10, Hard with boosts 14; Naive Easy 16, Medium 4,
  // Hard 0. Every band holds.
  halicarnassus: { tier: 7, startCoins: 2.4, bounty: 0.75, waveBonus: 0.75, enemyHealth: 1.2, lateHealth: [1.6, 1.6, 1, 1], bruteHealth: 26, miniBossHealth: 5, bossHealth: 2.4 },
  paradox: { tier: 5, startCoins: 1.8, bounty: 1, waveBonus: 1, enemyHealth: 1, lateHealth: [1, 1, 1, 1], bruteHealth: 5.5, miniBossHealth: 1, bossHealth: 2.8 },
};

/** The knobs for any stage; undefined for a practice stage, which has none (every knob is then 1). */
export function stageBalance(id: StageId): WorldBalance | undefined {
  return (WORLD_BALANCE as Partial<Record<StageId, WorldBalance>>)[id] ?? (BONUS_BALANCE as Partial<Record<StageId, WorldBalance>>)[id];
}

/** Position in the campaign for §8.2 scaling: a world's own index, a bonus stage's tier, 0 for a practice stage. */
export function stageTier(id: StageId): number {
  const bonus = (BONUS_BALANCE as Partial<Record<StageId, { tier: number }>>)[id];
  return bonus ? bonus.tier : Math.max(0, (WORLD_IDS as readonly string[]).indexOf(id));
}
