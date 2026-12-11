/** Strings for the Temple of Artemis at Ephesus, an ancient wonder (decision 56). Deep-merged into `en` by src/i18n/en.ts. */
export const ephesusStrings = {
  world: {
    ephesus: {
      name: 'The Temple of Artemis', title: 'A Forest of Columns on Soft Ground',
      blurb: 'A marsh the river made and has not finished making: reed beds, still pools, plank bridges, and a harbour that silts up a little more every year. They built the largest temple in the world on it all the same, reasoning that soft ground takes an earthquake better than hard. The goddess stands inside, between the columns, and has not complained.',
      event: {
        name: 'High Water', warn: 'The frogs have stopped. The river is backing up into the marsh.', hit: 'The planks are under water. Nobody on foot crosses until it falls.',
        note: 'From wave 2 the river stands over both plank bridges for 8 s in every 36, after 4 s of rising. While it does, nobody on foot sets out across the planks: they wait on the bank in a line, standing in the flood, and cross together when it falls, still soaked for 3 s, which is when lightning likes them best. Whoever is already on the planks finishes the crossing. Bees fly over it, and nothing with a title waits for a river. The towers are left alone.',
      },
      her: 'The temple: a high stepped platform carrying a forest of tall, slender columns in double rows under one broad pediment, and the goddess within, tall and still under her tower crown, glimpsed between them',
      path: 'In at the harbour and along the harbour street, over the planks across the old basin, along the stone causeway and right round the sacred pool, over its own way, along the reed causeway and over the planks across the river, up on to firm ground, and west along the sacred way between the votive columns to the temple steps.',
      shrugsOff: 'Shrugs off Tide', fears: 'Fears Storm',
    },
  },
  boss: {
    moonStag: {
      name: 'The Moon Stag', epithet: 'Sacred, and it knows.',
      ability: 'One bound: every 10 s it gathers itself for a second and a half, then clears three tiles of road at once and lands at a run, so nothing slows it for 2 s.',
      codex: 'A white stag with antlers like a new moon, one of the herd that is nobody\'s to hunt. Warded, and quick on its feet. Every 10 seconds it gathers itself and clears 3 tiles of the road in one bound, bridges and all, never landing closer to Her than 6 tiles. It lands running: whatever was slowing it is left behind, and nothing slows it for 2 seconds after.',
      counters: 'Freeze it, stun it or shove it while it gathers itself and it stays where it is. Do not put every tower beside one stretch of road, because it will be past it. A rewind fetches it back to where it took off. Physical harm goes through its Ward.',
      counter: 'Ward: Arcane does half, Physical half as much again. Every 10 s, after 1.5 s, it bounds 3 tiles on and nothing slows it for 2 s. Freeze, stun or shove it first.',
    },
    marshBoar: {
      name: 'The Marsh Boar', epithet: 'Somebody forgot an offering. It was sent to mention it.',
      ability: 'Root up: every 13 s it digs its tusks in for a second and a half, then heaves, and every tower within 2.6 tiles does nothing for 3 s. Wallow: at two thirds and one third of its health it lies down in the mud for two and a half seconds, which puts out or washes off whatever was on it, and gets up caked, so that for 6 s the cake takes half of every blow.',
      codex: 'The size of a cart and the colour of the mud it came out of, with a ridge of bristles down its back and tusks like ploughshares. Armoured, slow, and far too heavy to shove. Every 13 seconds it gets its tusks under the ground and heaves, and every tower within 2.6 tiles is thrown out of true for 3 seconds. At 66% and 33% of its health it lies down in the mud for 2.5 seconds: that puts out anything burning on it and washes off every slow, mark and curse, and it gets up caked, so that for 6 seconds it takes only half of every harm.',
      counters: 'Freeze it or stun it while it digs its tusks in and the ground stays where it is. Keep half the defence more than 2.6 tiles from the road. It lies still while it wallows, and the mud is not on it yet: that is the moment for a superpower, not the six seconds after. Arcane goes through its Armour, and Storm hurts it most.',
      counter: 'Armour. No shove moves it. Every 13 s, after 1.5 s, towers within 2.6 tiles stop for 3 s: freeze or stun it first. At 66% and 33% it wallows 2.5 s, sheds every burn, slow and mark, then takes half of all harm for 6 s. Strike while it lies there.',
    },
  },
  ability: {
    bound: { name: 'One Bound', warn: 'It is gathering itself.' },
    rootUp: { name: 'Root Up', warn: 'It is digging its tusks in.' },
    wallow: { name: 'Wallow', warn: 'It is lying down in the mud.' },
  },
  enemy: {
    ephesus: { runner: 'Marsh Hare', soldier: 'Reed Heron', shieldbearer: 'Shield Clasher', flyer: 'Temple Bee', brute: 'Marsh Ox' },
  },
  enemyCodex: {
    ephesus: {
      runner: 'Long in the ear and longer in the leg, and across the causeway before the planks have stopped shaking. Nobody has ever seen one walk.',
      soldier: 'A grey heron as tall as a spearman, and armed much the same way. It stands very still, then it is a step nearer.',
      shieldbearer: 'Armoured: it walks behind a round bronze shield and beats on it as it comes, as its kind once did to cover the noise of a goddess being born. Sunder it, or bring Arcane.',
      flyer: 'Warded. The bee is the city\'s own mark, on its coins and its seals, and this one has taken that personally. It flies straight over the pools; only towers that reach the air can touch it.',
      brute: 'A wild ox out of the reed beds, black to the knees with mud, slow and wide and not to be turned. It has never met a plank bridge it trusted and crosses them anyway.',
    },
  },
  egg: {
    ephesus: {
      drum: { name: 'The Hundred and Twenty-Eighth Column', note: 'One drum of it, at least. The temple has a hundred and twenty-seven. Somebody ordered one too many and nobody has liked to say.' },
      comb: { name: 'The Honeycomb', note: 'Left out, and not for you. The bees know exactly how much of it there is.' },
      sandal: { name: 'The Left Sandal', note: 'Sunk to the strap. The marsh takes one from every pilgrim, and has never once wanted the pair.' },
    },
  },
  // The Training Ground's card for each ability (see src/ui/bossFacts.ts): the numbers come from the data.
  card: {
    boss: {
      ability: {
        bound: 'One Bound: every {every} s, after {telegraph} s, it leaps {tiles} tiles on and nothing slows it for {fleet} s. Freeze, stun or shove it first.',
        rootUp: 'Root Up: every {every} s, after {telegraph} s, every tower within {radius} tiles stops for {duration} s. Freeze or stun it while it digs in.',
        wallow: 'Wallow: at {at} health it lies {duration} s in the mud, sheds every burn, slow and mark, then takes {pct_taken}% of harm for {caked} s.',
      },
    },
  },
  ui: { stageEvent: { highWater: 'The frogs have gone quiet: the river is rising. While it stands over the planks nobody on foot crosses, and whoever waits is soaked.' } },
} as const;
