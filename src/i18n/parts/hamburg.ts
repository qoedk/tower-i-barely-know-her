/**
 * Strings owned by the 'hamburg' work package. Deep-merged into `en` by src/i18n/en.ts.
 * Hamburg on a grey day, the city after Oslo (.claude/rules/worlds-and-maps.md, "Real cities"; decision 55).
 */
export const hamburgStrings = {
  world: {
    hamburg: {
      name: 'Hamburg', title: 'The Wave on the Warehouse',
      blurb: 'A port city on a wide river under a sky that cannot make up its mind. Piers that float with the tide, a church tower over the harbour, red-brick warehouses on their canals, a town hall with a green tower, two lakes with a stone bridge between them, white sails, a grand hotel by the park, and on the point where the river turns, a glass wave on a brick warehouse.',
      event: {
        name: 'Drizzle', warn: 'A cloud is coming up the river. It is going to drizzle.', hit: 'Drizzle. Everyone out in it is soaked, and the Sun Prisms have nothing to work with.',
        note: 'From wave 2 it drizzles for 12 s in every 36, after 4 s of cloud coming over. While it drizzles every enemy, walking or flying, is soaked, so a Storm Spire does half as much again to them, and every Sun Prism works at 70% of its pace. Nothing with a title notices the weather.',
      },
      her: 'The Elbphilharmonie: a dark red-brick warehouse on the river\'s point, and standing on its roof a tall body of glass under a white roof that rises and falls like a wave',
      path: 'In off the river at the piers, along the quay, up past the church tower and north up the hill to the station, east past the grand hotel and the park, over the bridge between the two lakes, down the far side of the small lake, back along its south bank, round the arcades and east again a street lower, over the warehouse canal, along the new quarter and back west along the river, then up the long stair into Her.',
    },
  },
  boss: {
    hummel: {
      name: 'The Hummel', epithet: 'Hummel, Hummel!',
      codex: 'The old water-carrier, with a yoke across his shoulders and a full wooden bucket hanging from each end. The children of the town shout his name after him, and he has an answer for them that is not polite. Unarmoured, slow under his load, and too heavy to shove. Every 9 seconds he swings a bucket at the 2 nearest towers within 3 tiles, and they splutter at half their pace for 4 seconds. With half his health gone the shouting gets to him, and he stomps off in a huff for 5 seconds, faster and past every slow.',
      counters: 'He has no armour, so anything hurts him. Freeze or stun him as he swings the yoke and the water stays in the buckets. Keep the towers that matter more than 3 tiles from the road where he walks. When he stomps off, nothing slows him for 5 seconds: have something ready further up the road.',
      counter: 'No armour, slow, and no shove moves him. Every 9 s, after 1.2 s, the 2 nearest towers within 3 tiles work at half pace for 4 s: freeze or stun him first. At half health he goes 1.7 times as fast for 5 s and no slow holds him.',
    },
    stoertebeker: {
      name: 'Störtebeker', epithet: 'Down in one.',
      codex: 'The pirate of the old songs, back up the river with a red beard, a cutlass and a tankard that holds four litres. His name means "empties the cup in one go", and he does. Armoured, and too broad to shove. Every 12 seconds he stops, lifts the tankard and drains it, and 8% of his health comes back. Every 10 seconds he takes his share of your purse: 6% of your coins. At 30% of his health he sets off on the walk from the old story, for 6 seconds, past every slow, and every one of his crew he passes is spared, mended to full.',
      counters: 'Freeze or stun him while the tankard is on its way up and it goes down his coat instead. Spend your coins before he comes, not after. Keep a strong stretch of road for the end of the fight: his walk heals the crew round him, so deal with the crew first. Arcane gets through his Armour, and the Sun Prism finds him more than anything, when the sun is out.',
      counter: 'Armour: Physical does half, Arcane half as much again. No shove moves him. Every 12 s, after 2 s, he mends 8%: freeze or stun him first. Every 10 s he takes 6% of your coins. At 30% he walks 6 s past every slow, mending every crewman within 1.5 tiles to full. Sun hurts him most.',
    },
  },
  ability: {
    douse: { name: 'The Buckets', warn: 'He is swinging the yoke.' },
    morsMors: { name: 'Mors, Mors!', warn: 'Somebody shouted his name.' },
    downInOne: { name: 'Down in One', warn: 'He is lifting the tankard.' },
    plunder: { name: 'An Equal Share', warn: 'He is counting your coins.' },
    lastWalk: { name: 'The Walk', warn: 'He is setting off past his crew.' },
  },
  enemy: {
    hamburg: { runner: 'Harbour Rat', soldier: 'Docker', shieldbearer: 'Fish Wife', flyer: 'Fish-Roll Gull', brute: 'Walrus' },
  },
  enemyCodex: {
    hamburg: {
      runner: 'Small, grey and quick, out from under the piers and gone before anyone can say so. It has been in the warehouses and it knows every way through.',
      soldier: 'A docker in a peaked cap and a striped shirt, hands in his pockets, in no hurry and in nobody\'s way he would admit to.',
      shieldbearer: 'Armoured: she walks behind a fish crate the width of a market stall and shouts the price of eels at anything in front of it. Sunder her, or bring Arcane.',
      flyer: 'Warded. It flies straight up the river and over both lakes, and it will have that fish roll out of your hand. Only towers that reach the air can touch it.',
      brute: 'From the zoo on the edge of town, where it is very popular. Slow, whiskered and very heavy, with two long tusks, and it does not see why it should move.',
    },
  },
  egg: {
    hamburg: {
      fischbroetchen: { name: 'The Fish Roll', note: 'A crusty roll with pickled herring, onion rings and a gherkin, put down for one moment on the quay. The gulls have seen it.' },
      cap: { name: 'The Sailor\'s Cap', note: 'Navy wool with a black band and a short peak, the kind worn on every boat on the river. The wind off the water took it, as it takes them all.' },
      roomKey: { name: 'The Grand Hotel\'s Key', note: 'A heavy brass key on a tassel, from the grand hotel by the park, too big to forget in a pocket and somehow forgotten anyway. Somebody is standing at the desk explaining.' },
    },
  },
  // The Training Ground's card for each ability (see src/ui/bossFacts.ts): the numbers come from the data.
  card: {
    boss: {
      ability: {
        douse: 'The Buckets: every {every} s, after {telegraph} s, the {count} nearest towers within {range} tiles work at {pct_rate}% of their pace for {seconds} s. Freeze or stun him first.',
        morsMors: 'Mors, Mors!: at {at} health he goes {speedMul} times as fast for {seconds} s and no slow holds him.',
        downInOne: 'Down in One: every {every} s, after {telegraph} s, he mends {pct_heal}% of his health. Freeze or stun him first.',
        // Left at home (NEEDS_HOME in src/data/practice/bosses.ts): the yard's purse is never short, so there is nothing to share.
        plunder: 'An Equal Share stays in Hamburg. He takes a share of your coins there, and this yard\'s purse is never short.',
        lastWalk: 'The Walk: at {at} health he walks {seconds} s past every slow, mending every crewman within {reach} tiles to full.',
      },
    },
  },
  track: { 'hamburg-calm': 'The Wave on the Warehouse' },
  ui: { stageEvent: { drizzle: 'A cloud is coming up the river: while it drizzles, everyone out in it is soaked and the Sun Prisms dim.' } },
} as const;
