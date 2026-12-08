/**
 * Strings owned by the 'oslo' work package. Deep-merged into `en` by src/i18n/en.ts.
 * Oslo in winter, at Christmas, the city after Milan (.claude/rules/worlds-and-maps.md, "Real cities").
 */
export const osloStrings = {
  world: {
    oslo: {
      name: 'Oslo', title: 'The Winter Harbour',
      blurb: 'A city on a fjord a few days before Christmas, with the sun low at three in the afternoon and lit windows everywhere. A park of granite figures with a stone column at its end, a palace on its hill, a long street down to the parliament and its two lions, a skating rink and a tree in the park beside it, blue trams, a fortress on the harbour, and on the water a white opera house you can walk up the roof of.',
      event: {
        name: 'Snowfall', warn: 'The first flakes are falling. It is going to snow.', hit: 'Snow. Everyone on foot trudges, and the towers see less far.',
        note: 'From wave 2 it snows for 10 s in every 36, after 4 s of thickening flakes. While it snows everybody on foot trudges at 80% of their own pace, and every tower sees 85% of its range, except the Frost Obelisk, whose weather it is. Slows still bite on top. Gulls fly over it, and nothing with a title notices the weather.',
      },
      her: 'The Opera: a low white roof that rises out of the fjord in broad slopes, the glass of the foyer under it, and a plain tall fly tower standing up from the back',
      path: 'In at the park gate, north over the bridge across the pond towards the stone column, along the foot of its terrace and down the far side of the park, up the Palace hill and along its front, down Karl Johan to the lions, back along Stortingsgata beside the way it came, past the National Theatre to the harbour, along behind the fortress and up the Opera\'s sloping roof.',
    },
  },
  boss: {
    striker: {
      name: 'The Striker', epithet: 'He scores, then he sits down.',
      codex: 'A very tall young man from up the coast with his fair hair tied up on top of his head, who has never in his life walked anywhere he could run. Unarmoured and quick. Every 11 seconds he breaks away, 4 tiles up the road past every slow. Every 8 seconds he stops and puts his laces through a ball at the 2 nearest towers within 3 tiles, and they are knocked flat for 2.5 seconds. With half his health gone he sits down on the road, crosses his legs, shuts his eyes and is quite calm.',
      counters: 'He has no armour, so anything hurts him. Freeze, stun or shove him as he gets ready to break away and he stays where he is. Keep the towers that matter a step back from the road, out of shot. When he sits down to be calm he mends 16% of his health over 4 seconds but takes a third as much again from everything: that is the moment for the superpowers.',
      counter: 'No armour. Every 11 s, after 1 s, he breaks away 4 tiles past every slow: freeze, stun or shove him first. Every 8 s he knocks the 2 nearest towers within 3 tiles flat for 2.5 s. At half health he sits for 4 s, mends 16% and takes 30% more harm. Hit him hard while he sits.',
    },
    scream: {
      name: 'The Scream', epithet: 'It heard the sky.',
      codex: 'A thin figure with its hands to its face, out of the old painting in the museum on the water, and behind it the sky still the colour of blood and oranges. Warded, and too light on its feet to shove. Every 11 seconds it stops, draws breath and screams, and every tower within 3.2 tiles puts its hands over its ears for 3 seconds. At 70% and 35% of its health the two in hats who were on the bridge behind it walk on after it.',
      counters: 'Freeze it or stun it while it draws breath and nothing comes out. A tower with its hands over its ears comes round sooner for a tap. Keep half the defence beyond its reach, so that something is always listening to you. Physical harm goes through its Ward, and the Sun Prism finds it more than anything.',
      counter: 'Ward: Arcane does half, Physical half as much again. No shove moves it. Every 11 s, after 2 s of drawing breath, every tower within 3.2 tiles is silenced for 3 s (a tap wakes one). Freeze or stun it during the breath and nothing is heard. At 70% and 35% two soldiers walk on after it. Sun hurts it most.',
    },
  },
  ability: {
    breakaway: { name: 'Breakaway', warn: 'He has seen a gap.' },
    volley: { name: 'Volley', warn: 'He is lining up a shot.' },
    zen: { name: 'Calm', warn: 'He is sitting down.' },
    scream: { name: 'The Scream', warn: 'It is drawing breath.' },
    onlookers: { name: 'The Two on the Bridge', warn: 'Somebody is walking up behind it.' },
  },
  enemy: {
    oslo: { runner: 'Kick-Sledger', soldier: 'Nisse', shieldbearer: 'Snow Shoveller', flyer: 'Harbour Gull', brute: 'Troll' },
  },
  enemyCodex: {
    oslo: {
      runner: 'Small and quick, standing on the runners of a kick-sledge and pushing off with one foot. It does not stop for corners.',
      soldier: 'A small grey farm spirit in a red cap, about as tall as a milking stool. It wants its porridge, with butter in it, and it is not in a good mood.',
      shieldbearer: 'Armoured: it walks behind a snow shovel the width of a pavement, pushing everything in front of it. Sunder it, or bring Arcane.',
      flyer: 'Warded. It flies straight over the pond, the Palace hill and the harbour, looking for somebody\'s sandwich. Only towers that reach the air can touch it.',
      brute: 'Out of the forest north of the city, with a long nose, a tail and moss in its ears. Slow, and the sun would turn it to stone, if there were any.',
    },
  },
  egg: {
    oslo: {
      porridge: { name: 'The Porridge for the Nisse', note: 'A bowl of rice porridge with a knob of butter in the middle, left out on Christmas Eve for the little grey one in the barn. If it is forgotten, he notices.' },
      mitten: { name: 'The Lost Mitten', note: 'Knitted in black and white with an eight-petalled star on the back. Somebody has one cold hand and is looking everywhere.' },
      gingerbread: { name: 'The Gingerbread Heart', note: 'A pepper-cake heart iced in white loops, on a red ribbon for hanging in a window. One corner has been tried.' },
    },
  },
  // The Training Ground's card for each ability (see src/ui/bossFacts.ts): the numbers come from the data.
  card: {
    boss: {
      ability: {
        breakaway: 'Breakaway: every {every} s, after {telegraph} s, he runs {tiles} tiles past every slow. Freeze, stun or shove him first.',
        volley: 'Volley: every {every} s he knocks the {count} nearest towers within {range} tiles flat for {stun} s.',
        zen: 'Calm: at {at} health he sits for {sit} s, mends {pct_heal}% of his health and takes {vuln} times the harm.',
        scream: 'The Scream: every {every} s, after {telegraph} s, every tower within {range} tiles is silenced for {silence} s. Freeze or stun it first; tap a tower to wake it.',
        onlookers: 'The Two on the Bridge: at {at} health {count} soldiers walk on after it.',
      },
    },
  },
  track: { 'oslo-calm': 'The Winter Harbour' },
  ui: { stageEvent: { snowfall: 'The first flakes are falling: while it snows, everyone on foot trudges and the towers see less far.' } },
} as const;
