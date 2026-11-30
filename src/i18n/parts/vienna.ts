/** Strings owned by the 'vienna' work package. Deep-merged into `en` by src/i18n/en.ts. */
export const viennaStrings = {
  world: {
    vienna: {
      name: 'Vienna', title: 'The Chevron Roof',
      blurb: 'A city built in rings where its walls used to be. A boulevard with trams on it goes round the old town, a tighter street goes round inside that, and the cathedral with the zigzag roof stands a short walk from where the march comes in. That is not the way the march is going.',
      event: {
        name: 'The Waltz', warn: 'The band is tuning up in the pavilion.', hit: 'The Waltz. Everybody on the dance floor keeps time.',
        note: 'From wave 2 the band in the pavilion plays for 9 s in every 31, after 4 s of tuning up. Whoever is on foot within 3.7 tiles of it (the parquet, inside the ring of brass studs) waltzes: two steps forward and one back, which is half their usual way, and mends 3% of their health on the first beat of every bar. The floor is walked twice, once on the Ring and once on the inner street. Build round it and they are yours for a long time; leave it empty and they go on the better for the exercise. Crows do not dance, and nor does anything with a title.',
      },
      her: 'The cathedral: one tall Gothic spire, and a steep roof tiled in zigzags of yellow, green, white and black',
      path: "From the Prater over the canal bridge, west past the cathedral and south under the footbridge, round the opera's corner and on to the Ring: west, up the ramp, north past the pavilion and east. Then the inner street, a tighter turn inside the first: past the pavilion again and along the Graben, over the footbridge and down the steps to the west door.",
    },
  },
  boss: {
    dancingMaster: {
      name: 'The Dancing Master', epithet: 'And one, two, three.',
      codex: "The figure off the lid of a ballroom's musical box, life size and still wound. Every 13 seconds he stops, lifts his stick and calls a waltz of his own: for 4 bars, which is 6 seconds, every walker within 3.5 tiles of him dances at half pace and mends 3% of its health on each downbeat. Every 8 seconds he bows and changes places with whoever is furthest up the road within 5 tiles of him.",
      counters: 'He conducts standing still, so those six seconds are yours: hit him, not the dancers. Freeze, stun or shove him while the stick is going up, or while he bows, and the call is off. He can only change places with somebody: clear the road ahead of him and he bows to nobody.',
      counter: 'Every 13 s, after 2 s with his stick raised, he stops and conducts for 6 s: walkers within 3.5 tiles dance at half pace and mend 3% a bar. Every 8 s, after a 1.5 s bow, he changes places with the walker furthest ahead within 5 tiles. A freeze, a stun or a shove during either warning calls it off.',
    },
    basilisk: {
      name: 'The Basilisk of the Old Well', epithet: 'It is rude to stare. He does it anyway.',
      codex: "Hatched in a baker's well, the story goes, from an egg a cockerel laid and a toad sat on. Armoured. Every 12 seconds he looks about him, and every tower that has him within its reach turns to stone for 4 seconds. Three Piccolos come running after him every 9 seconds: somebody has to bring the water. At 40% health his scales split, the Armour goes and he walks 30% faster.",
      counters: 'He was beaten the first time with a mirror. A Sun Prism is one: it is never turned, and if one has him in reach when he looks, he sees himself and stands as stone for 3 seconds, taking half as much harm again. Towers he has not reached yet, or has walked out of reach of, are not looking: do not put the whole defence in one place. Arcane goes through the Armour, and he does not care for Storm.',
      counter: 'Armour. Every 12 s, after 2 s of warning, every tower with him in reach turns to stone for 4 s. A Sun Prism is a mirror: it is not turned, and he stands as stone for 3 s taking ×1.5. Three Piccolos follow every 9 s. At 40% health he sheds the Armour and walks 30% faster.',
    },
  },
  ability: {
    allesWalzer: { name: 'Everybody Waltz', warn: 'He is lifting his stick to call a waltz.' },
    changePartners: { name: 'Change Partners', warn: 'He is bowing to somebody further up the road.' },
    gaze: { name: 'The Gaze', warn: 'He is about to look. Every tower that can reach him is looking back.' },
  },
  enemy: {
    vienna: { runner: 'Piccolo', soldier: 'Chimney Sweep', shieldbearer: 'Head Waiter', flyer: 'Winter Crow', brute: 'Doorway Atlas' },
  },
  enemyCodex: {
    vienna: {
      runner: 'The youngest waiter in the house, quick, in a long white apron. Your order is on its way and has been since Tuesday.',
      soldier: 'Black from hat to boot, with a ladder. Meeting one is lucky. Meeting forty is a wave.',
      shieldbearer: 'Armoured: he walks behind a silver tray. He has seen you, and he will come when he comes. Sunder him, or bring Arcane.',
      flyer: 'Warded. It comes from the east every autumn and goes round the old town before it comes to the point. Only towers that reach the air can touch it.',
      brute: 'It held up a balcony for three hundred years and has put it down. Slow, and built to take weight.',
    },
  },
  egg: {
    vienna: {
      torte: { name: 'The Disputed Slice', note: 'Chocolate cake. Two houses went to law for years over which of them made the real one. Neither is watching it now.' },
      water: { name: 'The Glass of Water', note: 'It comes with every coffee, on its own small tray, with the spoon laid across the top. Nobody here ordered a coffee.' },
      horse: { name: 'The White Horse in the Cab Rank', note: 'From the riding school, where they dance. It is standing in for a friend, and standing beautifully.' },
    },
  },
  // The Training Ground's card for each ability (see src/ui/bossFacts.ts): the numbers come from the data.
  card: {
    boss: {
      ability: {
        allesWalzer: 'Everybody Waltz: every {every} s, after {telegraph} s of warning, he stops and conducts {bars} bars. Walkers within {earshot} tiles of him dance at half pace and mend on each downbeat. A freeze, a stun or a shove during the warning calls it off.',
        changePartners: 'Change Partners: every {every} s, after a {telegraph} s bow, he changes places with the walker furthest ahead of him within {reach} tiles. With nobody ahead he stays where he is.',
        gaze: 'The Gaze: every {every} s, after {telegraph} s of warning, every tower with him in reach turns to stone for {stone} s. A Sun Prism is a mirror: it is not turned, and he stands as stone for {mirror} s taking ×{vuln}.',
      },
    },
  },
  track: { 'vienna-calm': 'The Chevron Roof' },
  ui: { stageEvent: { theWaltz: 'The band is tuning up. Whoever is on the dance floor will waltz at half pace, and mend as they go.' } },
} as const;
