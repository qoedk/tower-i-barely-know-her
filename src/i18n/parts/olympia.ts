/**
 * Strings for the Statue of Zeus at Olympia, one of the ancient wonders (DECISIONS 56). Deep-merged into `en` by
 * src/i18n/en.ts. The chapter's own strings are in `wonders.ts`.
 */
export const olympiaStrings = {
  world: {
    olympia: {
      name: 'The Statue of Zeus at Olympia', title: 'Seated, and Still the Tallest',
      blurb: 'A sanctuary in a river valley at midsummer. A temple with a god of gold and ivory seated inside it, so large that if he stood up he would take the roof off. A row of little treasuries, an olive grove behind a wall, a sculptor\'s workshop, and next door the stadium, where there is a truce on for the games. Nobody has told the visitors.',
      event: {
        name: 'The Race is Called', warn: 'A trumpet at the stadium. A race is being called.', hit: 'They are off. Everyone on the running track is sprinting.',
        note: 'From wave 2 a race is run for 8 s in every 34, after 4 s of trumpet. While it is run, everyone on foot on the running track goes at one and a half times their own pace, and no slow holds them back. A freeze or a stun still stops a sprinter. Whatever flies takes no part, and neither boss waits for a trumpet.',
      },
      her: 'The temple of the god: a columned hall on its platform, the front open, and within it the seated figure of gold and ivory, a sceptre in one hand and a small winged figure standing on the other, his head almost at the roof',
      path: 'In at the west gate, down to the river and along its bank, over the backwater, north into the stadium and once round the running track, out through the arch, round three sides of the grove past the treasuries, and up the temple steps.',
      shrugsOff: 'Shrugs off Sun', fears: 'Fears Storm',
    },
  },
  boss: {
    armouredRunner: {
      name: 'The Runner in Armour', epithet: 'Helmet, greaves, shield, and in a hurry.',
      codex: 'The race in armour was the last event of the games: two lengths of the track in a bronze helmet and greaves, carrying a round shield. This one never stopped running it. Armoured, quicker than he looks, and too well braced behind the shield to shove. Every 10 seconds he crouches at a mark only he can see, then sprints four tiles past every slow, and while he sprints he takes half the harm. At half his health he turns as if at the post, runs four tiles back the way he came, throws the shield down and comes again a third faster, with no armour at all.',
      counters: 'Freeze him or stun him in the crouch and he never leaves the mark. Arcane goes through the bronze. When he turns he gives you the same four tiles twice, so have the defence where he will run them, and keep something for the second length: without the shield, everything hurts him.',
      ability: 'Off the mark: every 10 s he crouches for a second and a half, then sprints 4 tiles past every slow, taking half the harm. The second length: at half his health he runs 4 tiles back, drops his shield and comes again faster, with no armour.',
      counter: 'Armoured: Physical does half, Arcane half as much again. No shove moves him. Freeze or stun him in the crouch. Once the shield is down, everything hurts.',
    },
    horseFrightener: {
      name: 'The Horse-Frightener', epithet: 'Nobody has seen it. The horses have.',
      codex: 'At the turn of the old horse track stood a round altar that no team would pass quietly. Horses shied there for no reason anyone could see, and a good many chariots came to grief. This is the reason: a tall shape of dust and heat-haze with a horse\'s long skull for a face and a broken rein trailing from one hand. Warded, and there is nothing of it to shove. Every 13 seconds it stops and haunts a turn of the road three tiles ahead of itself for 7 seconds. Whoever walks through on foot bolts at 170% of their pace, past every slow, until 3 seconds after they are out of it. At two thirds of its health, and again at one third, five loose colts come down the road behind it at a gallop.',
      counters: 'Freeze it or stun it while it gathers itself and the turn stays an ordinary turn. A freeze or a stun still stops a bolter, so keep one for the far side of the haunted patch. Physical harm goes through its Ward. The colts are quick and not strong: splash and chains deal with them.',
      ability: 'The haunted turn: every 13 s, after 2 s, it haunts the road 3 tiles ahead for 7 s. Whoever walks through on foot bolts at 170% of their pace, past every slow. Loose colts: at two thirds and one third of its health, five Stray Colts gallop past it.',
      counter: 'Ward: Arcane does half, Physical half as much again. No shove moves it. Freeze or stun it as it gathers itself. A freeze or a stun still stops a bolter.',
    },
  },
  ability: {
    raceStart: { name: 'Off the Mark', warn: 'He is crouching at the mark.' },
    secondLength: { name: 'The Second Length', warn: 'He is turning at the post.' },
    hauntedTurn: { name: 'The Haunted Turn', warn: 'It is gathering itself.' },
    bolted: { name: 'Loose Colts', warn: 'Something has frightened the colts.' },
  },
  enemy: {
    olympia: { runner: 'Stray Colt', soldier: 'Truce-Breaker', shieldbearer: 'Shield-Carrier', flyer: 'Gadfly', brute: 'Prize Bull' },
  },
  enemyCodex: {
    olympia: {
      runner: 'Slipped its halter at the horse track and has been running ever since. Quick, light and easily startled.',
      soldier: 'There is a truce for the games, and everybody swore to it. He was not there that day. Bronze helmet, spear, no invitation.',
      shieldbearer: 'Armoured: he carries one of the round shields kept in the temple for the race in armour, and has not brought it back. Sunder it, or bring Arcane.',
      flyer: 'Warded. The valley is famous for its flies at midsummer, and this one has done well for itself. It takes no part in the games and flies straight over them. Only towers that reach the air can touch it.',
      brute: 'A bull of the size that wins prizes, still wearing its ribbons and no longer in a mood to be led anywhere. Slow, and very hard to turn.',
    },
  },
  egg: {
    olympia: {
      wreath: { name: 'The Olive Wreath', note: 'The whole prize. No money, no cup: a ring of leaves cut from one particular tree. People trained for years.' },
      mould: { name: 'The Sculptor\'s Mould', note: 'Fired clay, for one fold of the gold robe. The workshop was built the same size as the room the god would sit in, so that nothing about him would come as a surprise.' },
      weights: { name: 'The Jumping Weights', note: 'A stone for each hand, swung forward at the jump and thrown back at the landing. Whether this helps has been argued about ever since.' },
    },
  },
  // The Training Ground's card for each ability (see src/ui/bossFacts.ts): the numbers come from the data.
  card: {
    boss: {
      ability: {
        raceStart: 'Off the mark: every {every} s he sprints {tiles} tiles past every slow, taking {pct_taken}% of harm. Freeze or stun him in the crouch.',
        secondLength: 'The second length: at {at} health he runs {back} tiles back, drops his shield and his Armour, and comes again faster.',
        hauntedTurn: 'Haunted turn: every {every} s it haunts the road {ahead} tiles ahead for {duration} s. Walkers there bolt past every slow. Stun it first.',
        bolted: 'Loose colts: at {at} health {count} Runners gallop past it for {duration} s. Splash and chains stop them.',
      },
    },
  },
  ui: { stageEvent: { theRace: 'A trumpet at the stadium: a race is being called. Everyone on foot on the running track will sprint, and no slow will hold them back. A freeze or a stun still will.' } },
} as const;
