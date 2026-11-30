/** Strings owned by the 'budapest' work package. Deep-merged into `en` by src/i18n/en.ts. */
export const budapestStrings = {
  world: {
    budapest: {
      name: 'Budapest', title: 'The Two Banks',
      blurb: 'Two towns that agreed to share a river. Buda climbs its hill in terraces to the castle and the white turrets of the Bastion; Pest lies flat on the other bank, with the Parliament along the quay, a yellow tram in front of it and a yellow bath-house in the park, steaming in all weathers.',
      event: {
        name: 'Steam from the Baths', warn: 'The vents are hissing. Steam is coming off the pool.', hit: 'Steam on the road round the pool. Whoever is in it is hard to see.',
        note: 'From wave 2 the steam lies on the road round the pool for 10 s in every 32, after 4 s of hissing. Whoever is on foot in it takes half the harm and walks 30% slower, and comes out damp: Soaked for 5 s, which is when Storm does half as much again. Ravens fly over it, and nothing with a title takes the waters.',
      },
      her: 'The Parliament on the Danube: a long pale front, a red-brown dome in the middle of it and more spires along the roof than anyone has finished counting',
      path: 'In at the park gate and round two sides of the pool, west along the boulevard, over Margaret Bridge, up the castle hill in steps under the Bastion, round the hilltop and down in steps past the castle, over the Chain Bridge, round a block of Pest, north along the quay under the Chain Bridge, and round the square to the door.',
    },
  },
  boss: {
    paprikaCart: {
      name: 'The Runaway Paprika Cart', epithet: 'Nobody is holding it. Nobody was ever holding it.',
      codex: 'A market cart heaped with paprika, loose on a city built on a hill. On every straight it gathers speed, a fifth of its pace for every tile, up to more than twice a walk. Every corner costs it all of that, and so does anything that stops it dead.',
      counters: 'It is slowest just after a corner, and this road is mostly corners: build at the turns of the two stairs, where it is always starting again. The long straights are the bridges, the quay and the boulevard; a freeze, a stun or a shove there sends it back to a walk.',
      counter: 'It gains 20% speed for every tile of straight road, up to ×2.2, and loses it all at every corner or when it is frozen, stunned or shoved. Build at the corners; stop it on the bridges and the quay.',
    },
    bridgeLion: {
      name: 'The Lion of the Chain Bridge', epithet: 'They say the sculptor forgot his tongue. He has not forgotten.',
      codex: 'One of the four stone lions from the ends of the bridge, down from his plinth. Armoured, and too heavy to push. Stopped, he is a statue again and takes a quarter of the harm. Every 14 seconds he sits as he sat on the plinth, for 4 seconds, and whoever is on foot within 3 tiles is behind a lion and takes half; then he springs 3 tiles up the road.',
      counters: 'Do not stop him: a frozen lion is a statue, and so is a stunned one. Slow him instead, which he feels like anybody. When he sits, spend those seconds on the crowd elsewhere, or freeze him as the sitting ends and he does not spring. Arcane goes through the Armour, and stone that has stood by a river for a hundred and seventy years does not care for Storm.',
      counter: 'Armour, and no shove moves him. Frozen, stunned or sitting he takes ×0.25: slow him, never stop him. Every 14 s, after 1.5 s of warning, he sits for 4 s, walkers within 3 tiles take half, and then he springs 3 tiles, unless he is frozen or stunned as the sitting ends.',
    },
  },
  ability: {
    runaway: { name: 'Runaway', warn: 'A long straight in front of the cart. It is gathering speed.' },
    statue: { name: 'Stone Again' },
    plinth: { name: 'The Plinth', warn: 'He is looking for somewhere to sit.' },
  },
  enemy: {
    budapest: { runner: 'Fare Dodger', soldier: 'Wooden Hussar', shieldbearer: 'Bath Chess Master', flyer: 'Ring Raven', brute: 'Walking Cauldron' },
  },
  enemyCodex: {
    budapest: {
      runner: 'Quick, light, and off the tram before the inspector reached the back. Has not paid for this either.',
      soldier: 'A painted toy with a red coat and a tall hat, carved from one piece of lime. It marches because it cannot bend.',
      shieldbearer: 'Armoured: he has carried his board out of the pool and walks behind it, still thinking about his move. Sunder it, or bring Arcane.',
      flyer: 'Warded. A black bird with a gold ring in its beak, flying straight over the river, the Bastion and the bridges. Only towers that reach the air can touch it.',
      brute: 'A kettle that hung over a fire for so long it grew legs. Slow, heavy, and somebody put in far too much paprika.',
    },
  },
  egg: {
    budapest: {
      tongue: { name: "The Lion's Tongue", note: 'The one the sculptor is said to have left out. It was there all along; you have to look from the right place.' },
      chess: { name: 'The Unfinished Game', note: 'A board left afloat, white to move. Its players will be back when they are warm enough.' },
      cake: { name: 'The Chimney Cake', note: 'Still warm, rolled in sugar, put down for a moment. A moment is a long time in this city.' },
    },
  },
  // The Training Ground's card for each ability (see src/ui/bossFacts.ts): the numbers come from the data.
  card: {
    boss: {
      ability: {
        runaway: 'Runaway: it gains {pct_gain}% speed for every tile of straight road, up to ×{most}, and loses it all at a corner or when it is stopped dead. This yard has few corners: freeze, stun or shove it.',
        statue: 'Stone Again: frozen, stunned or sitting he takes ×{taken}. Slow him; do not stop him.',
        plinth: 'The Plinth: every {every} s, after {telegraph} s of warning, he sits for {sit} s and walkers within {range} tiles take ×{guard}. Then he springs {tiles} tiles, unless he is frozen or stunned as the sitting ends.',
      },
    },
  },
  track: { 'budapest-calm': 'The Two Banks' },
  ui: { stageEvent: { bathSteam: 'The vents are hissing. Steam is coming: whoever walks through it is harder to hurt, and comes out damp.' } },
} as const;
