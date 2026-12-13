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
  // Decision 57 retuned every row from here on, once the 22% a world stopped at Venice (`WORLD_SCALING` in
  // enemies.ts). Each opens with Venice's purse knob (2.6), which the rule grows by 5% a world, keeps its bounty and
  // wave bonus at what a kill paid before (so coins per point of health are unchanged), and was set with the bots:
  // health for the rank and file so the Competent bot gets through wave 9 on Medium a few lives down, then the
  // mini-boss against the Naive bot, then the boss under the Competent bot's cliff. No boss was let grow heavier
  // than it was before the cap, which keeps the browser tests' fixed defence winning Super Easy. Each note gives 16
  // seeds as wins: Naive Easy; Competent Medium (median lives, minutes); Naive Medium; Competent Hard; Hard with boosts.
  // The Faroe Islands. The fog takes the cove's and the strand's reach for a third of every wave; the Nykur and the
  // Brutes carry the middle. The Competent bot keeps all 20 lives up to a cliff in health, so Brutes do the work.
  // 14; 16 (20, 14.0); 10; 12; 14.
  faroe: { startCoins: 2.6, bounty: 1.16, waveBonus: 1.16, enemyHealth: 1.61, lateHealth: [1.05, 1.05, 1, 1], bruteHealth: 190, miniBossHealth: 8.87, bossHealth: 13.4 },
  // Maharaja India. The road goes by three times in the stepwell and twice at the garden's cross, where towers that
  // pull and rewind can hold a Brute almost for ever: so its Brutes are several and not heavy (a heavier one stalls a
  // stage instead of costing lives). 16; 16 (18.5, 15.1); 11 (over its band); 11; 16.
  india: { startCoins: 2.6, bounty: 1.35, waveBonus: 1.35, enemyHealth: 1.3, lateHealth: [1, 1, 1, 1], bruteHealth: 13.5, miniBossHealth: 12.2, bossHealth: 14.9 },
  // Atlantis, the last shore. The Drowned Colossus carries the stage: he cannot be set back, he mends, and he walks
  // nearly as fast as a soldier. The Competent bot stops building here with coins in hand (it waits for a two-by-two
  // plot that is not there), so heavier Brutes or late waves barely move it. 16; 16 (20, 13.5); 4; 14 (over); 15.
  atlantis: { startCoins: 2.6, bounty: 1.02, waveBonus: 1.02, enemyHealth: 1.52, lateHealth: [1, 1, 1, 1], bruteHealth: 8, miniBossHealth: 6.14, bossHealth: 6.81 },
  // Copenhagen. The road folds back on itself more than any other, so a finished defence has every late wave in reach
  // two and three times over: raising late health, Brutes or the boss moves the Competent bot not at all, and the late
  // waves stay eased (`lateHealth`) for the browser tests' fixed defence. 16; 15 (20, 12.1); 6; 15 (over); 16.
  copenhagen: { startCoins: 2.6, bounty: 1.09, waveBonus: 1.09, enemyHealth: 1.97, lateHealth: [0.68, 0.68, 0.68, 0.68], bruteHealth: 21, miniBossHealth: 2.86, bossHealth: 15.6 },
  // Barcelona. The road doubles back four times. Neither boss can be set back, by a shove or a rewind: on this road both
  // could otherwise be held for ever, and the Brutes are several and not heavy for the same reason (at 28 a wave of them
  // stood under two Tide Engines for a quarter of an hour). 16; 15 (17, 16.3); 7; 11; 14.
  barcelona: { startCoins: 2.6, bounty: 0.85, waveBonus: 0.85, enemyHealth: 1.05, lateHealth: [1, 1, 1, 1], bruteHealth: 14, miniBossHealth: 3.99, bossHealth: 2.46 },
  // Paris. Three of its bridges stand side by side over the quay the road comes in by, so the water between them sees it
  // four times. The Brutes and the Opera Ghost carry the stage; the Balloon hops over a seventh of the road every time it
  // rises. 16; 16 (18, 13.5); 7; 12; 16.
  paris: { startCoins: 2.6, bounty: 1.28, waveBonus: 1.28, enemyHealth: 1.48, lateHealth: [1.3, 1.3, 1.3, 1.3], bruteHealth: 29, miniBossHealth: 3.8, bossHealth: 27.1 },
  // Vienna. The march comes in beside Her and goes round the Ring before it comes back to her, so a knot of towers at the
  // footbridge sees it first and last. Late health stays at 1: at 1.4 the browser test's fixed defence lost Super Easy in
  // wave 9, and heavier Brutes stalled a stage at 25. The Naive bot's hundred cheap towers on a road this long win it
  // Medium more often than its band asks. 16; 15 (16, 15.0); 12 (over); 9; 16.
  vienna: { startCoins: 2.6, bounty: 1.26, waveBonus: 1.26, enemyHealth: 1.22, lateHealth: [1, 1, 1, 1], bruteHealth: 22, miniBossHealth: 14.3, bossHealth: 23.8 },
  // Budapest. Brutes are many and none heavy, as is the cart on the long straights: held in the steam by a tower that
  // rewinds, a heavy one stalls the stage instead of costing lives. The Lion carries what is left.
  // 16; 14 (16, 16.9); 1 (under its band); 10; 15.
  budapest: { startCoins: 2.6, bounty: 1.1, waveBonus: 1.1, enemyHealth: 1.14, lateHealth: [1, 1, 1, 1], bruteHealth: 9.5, miniBossHealth: 9.61, bossHealth: 15.1 },
  // Milan. The Competent bot will not stand more than `3 + wave` towers, so what it feels is waves 2 and 3, when Fashion
  // Week first takes its slows away: the rank and file open light and are restored from wave 6 (`lateHealth`). Neither bot
  // notices the serpent's health (both send it the long way at the crossroads). 15; 15 (18.5, 16.2); 3; 11; 16.
  milan: { startCoins: 2.6, bounty: 0.77, waveBonus: 0.77, enemyHealth: 0.98, lateHealth: [1.5, 1.5, 1.5, 1.5], bruteHealth: 24, miniBossHealth: 5.51, bossHealth: 16.6 },
  // Oslo. The first leg runs straight out of the gate past the park, where towers that shove and rewind can hold a heavy
  // Brute until the stage runs out of time, so the rank and file stay light. The snow from wave 2 takes a sixth off most
  // towers' reach; the Striker is the one enemy both bots lose lives to. 14; 16 (11, 13.7); 2; 8; 14.
  oslo: { startCoins: 2.6, bounty: 0.67, waveBonus: 0.67, enemyHealth: 0.33, lateHealth: [1.3, 1.3, 1.3, 1.3], bruteHealth: 28.4, miniBossHealth: 10.5, bossHealth: 13.5 },
  // Hamburg. The Hummel shrugs off shoves: when he did not, a weak build held him at the gate on the Landungsbrücken quay
  // until the stage ran out of time. The drizzle from wave 2 dims the Sun Prisms and gives Storm its due.
  // 12; 14 (11, 17.0); 0 (under its band); 9; 12.
  hamburg: { startCoins: 2.6, bounty: 0.63, waveBonus: 0.57, enemyHealth: 0.33, lateHealth: [1.3, 1.3, 1.3, 1.3], bruteHealth: 32.3, miniBossHealth: 14, bossHealth: 9.52 },
  // Strasbourg. The road winds through the middle of the island and nearly every build tile sees a long stretch of it.
  // The Wels is too heavy to shove: when it could be, aimed shoves and rewinds held it on the bridge, out of every damage
  // tower's reach, until the stage ran out of time. Its boss is set by the Naive bot on Easy, not by the Competent bot's
  // cliff, so Hard is easy for a good player. 11; 16 (15.5, 13.5); 2; 15 (over); 15.
  strasbourg: { startCoins: 2.6, bounty: 0.42, waveBonus: 0.42, enemyHealth: 0.36, lateHealth: [1.3, 1.3, 1.3, 1.3], bruteHealth: 8, miniBossHealth: 14.2, bossHealth: 8.17 },
  // Helsingør. The ghost is shove-proof (a ghost cannot be pushed): before that the Naive bot's cranes and tides held it
  // at one corner of the square for up to twenty minutes. Brutes and the boss are set by the Naive bot on Easy, so Hard
  // is easy for a good player. 12; 16 (12, 13.0); 0 (under its band); 16 (over); 16.
  helsingor: { startCoins: 2.6, bounty: 0.49, waveBonus: 0.49, enemyHealth: 0.19, lateHealth: [1.3, 1.3, 1.3, 1.3], bruteHealth: 13.3, miniBossHealth: 18.9, bossHealth: 5.92 },
  // Tromsø. The streets of wooden houses run back and forth beside each other, so a tower almost anywhere on the slope
  // reaches three of them; the rank and file are light to wave 5 and twice that from wave 6, when the purse has caught
  // up. The boss is set by the Naive bot on Easy. 11; 15 (11, 13.3); 3; 12; 15.
  tromso: { startCoins: 2.6, bounty: 0.57, waveBonus: 0.57, enemyHealth: 0.45, lateHealth: [2, 2, 2, 2], bruteHealth: 6, miniBossHealth: 27.4, bossHealth: 23.4 },
  // Cape Town, the last world. Health is low early (the Competent bot opens with four towers and the runners and gulls
  // of waves 1 to 3 slip past them above this) and raised from wave 6; the weight is on the Dutchman and Adamastor, set
  // by the Naive bot on Easy. Frost is feared here, so the bots build a lot of it and the waves are long.
  // 11; 15 (15.5, 19.5); 2; 11; 15.
  capetown: { startCoins: 2.6, bounty: 0.52, waveBonus: 0.52, enemyHealth: 0.54, lateHealth: [1.5, 1.5, 1.5, 1.5], bruteHealth: 5, miniBossHealth: 25.5, bossHealth: 34.2 },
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
