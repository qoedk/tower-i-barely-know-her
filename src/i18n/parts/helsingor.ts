/**
 * Strings owned by the 'helsingor' work package. Deep-merged into `en` by src/i18n/en.ts.
 * Helsingør, the castle on the Sound, the city after Strasbourg (.claude/rules/worlds-and-maps.md, "Real cities"; decision 55).
 */
export const helsingorStrings = {
  world: {
    helsingor: {
      name: 'Helsingør', title: 'The Castle on the Sound',
      blurb: 'A small old town where the sea between Denmark and Sweden is at its narrowest, so narrow that the other shore is right there across the water. A castle of pale sandstone and green copper on its point inside star-shaped ramparts and a moat, guns facing the Sound, low merchant houses in ochre and red along cobbled lanes, an old shipyard with its cranes, ferries going back and forth all day, and ships waiting to pay the king.',
      event: {
        name: 'The Sound Dues', warn: 'The trumpeters are sounding. The customs house is open.', hit: 'The bar is down. Everyone on foot stops and pays.',
        note: 'From wave 2 the bar at the customs house on the quay comes down for 9 s in every 31, after 4 s of trumpets. Whoever on foot reaches it while it is down stops there for 1.5 s and pays a tenth of the health it has left. Then, with its papers in order, nothing slows it for 4 s: freezing, stunning and shoving still work. Cormorants fly over the bar, and nobody asks anything with a title for money.',
      },
      her: 'Kronborg: a square castle of pale sandstone round a courtyard, green copper roofs, a row of copper-capped towers, and one much taller than the rest with a spire of stacked copper lanterns, inside star-shaped ramparts with guns facing the Sound',
      path: 'Off the ferry at the end of the south quay, west along the quay, north at the customs house, west along Strandgade, up a lane and west along Stengade, north up the side of the town and east under the cliff, down the far side of the square, east along the road to the castle beside Stengade, down to the shipyard quay, over the moat bridge and up through the ramparts to the castle gate.',
    },
  },
  boss: {
    battlementGhost: {
      name: 'The Ghost on the Battlements', epithet: 'It would like a word.',
      codex: 'A tall pale figure in old armour with its visor up, which walks the ramparts at the turn of the watch and has something it very much wants to tell somebody. Warded, and a shove goes straight through it. Every 9 seconds it stops, points at the 2 nearest towers within 3 tiles and asks them to remember it, and for 5 seconds they work at half their pace, thinking of nothing else. At 60% and 30% of its health it sinks through the boards and comes up 4 tiles further along the road, as if it were here and everywhere at once.',
      counters: 'Freeze or stun it while it points and nobody is asked. Physical harm goes through its Ward, and Storm finds it more than anything. Under the boards it takes almost no damage, so keep something waiting a little further along the road for when it comes up. Towers more than 3 tiles from the road are never asked.',
      counter: 'Ward: Arcane does half, Physical half as much again. No shove moves it. Every 9 s, after 1.5 s of pointing, the 2 nearest towers within 3 tiles work at half pace for 5 s: freeze or stun it first. At 60% and 30% it slips under the boards for 1.5 s and comes up 4 tiles on.',
    },
    holgerDanske: {
      name: 'Holger Danske', epithet: 'He wakes when Denmark needs him.',
      codex: 'The old hero who sleeps in the cellars under the castle with his arms folded on a stone table and his beard grown into the stone, and who is to wake when Denmark is in danger. Somebody has built towers all over his castle, and he has decided that this is it. Armoured, slow and too heavy to shove. Every 13 seconds he nods off on his feet for 3 seconds, and while he sleeps he is stone and takes less than half the harm. With half his health gone he wakes for good: every slow, freeze and stun falls off him, he walks a third faster, and three of his knights wake with him and walk behind.',
      counters: 'Arcane harm goes through his armour. Save the superpowers for when he is awake: asleep he shrugs most of it off. Slow him early, because at half health every slow falls away, and keep something strong near the end of the road for the knights.',
      counter: 'Armour: Physical does half, Arcane half as much again. No shove moves him. Every 13 s he sleeps for 3 s and takes 40% of the harm. At 50% he wakes: every slow, freeze and stun falls away, he walks 30% faster and 3 shieldbearers walk on behind him.',
    },
  },
  ability: {
    remember: { name: 'Remember Me', warn: 'It is pointing at somebody.' },
    hicEtUbique: { name: 'Here and Everywhere', warn: 'It is sinking through the boards.' },
    doze: { name: 'Forty Winks', warn: 'His head is nodding.' },
    awaken: { name: 'Denmark Is in Danger', warn: 'He is waking up.' },
  },
  enemy: {
    helsingor: { runner: 'Deckhand', soldier: 'Strolling Player', shieldbearer: 'Toll Keeper', flyer: 'Cormorant', brute: 'Lindworm' },
  },
  enemyCodex: {
    helsingor: {
      runner: 'Off a ship in the Sound with a day ashore and no shoes on, running everywhere because there is so much to see.',
      soldier: 'One of the travelling company that came to play at the castle, in a painted mask and a cloak, a wooden sword in its belt. It is still in character and will not come out of it.',
      shieldbearer: 'Armoured: it walks behind the iron-bound chest the dues are kept in, and it is not letting go of it. Sunder it, or bring Arcane.',
      flyer: 'Warded. Black and low over the water, then over the roofs, looking for a post to dry its wings on. Only towers that reach the air can touch it.',
      brute: 'A great wingless serpent out of the old stories, long and scaly and slow, that has been living in the castle moat. It is very long, and all of it is coming.',
    },
  },
  egg: {
    helsingor: {
      skull: { name: 'The Skull', note: 'Somebody turned it up digging a grave and knew at once whose it was: a jester, a fellow of infinite jest, who used to carry a prince about on his back. Somebody has been talking to it.' },
      icecream: { name: 'The Ice Cream', note: 'Three scoops in a waffle cone as long as your forearm, with a chocolate-covered marshmallow pushed in on top and jam over the lot. It was put down for a moment to take a picture of the castle.' },
      crown: { name: 'The Player King\'s Crown', note: 'Gilt paper on a cardboard band, from the play the travelling players put on at the castle. The king in that play did not keep it long either.' },
    },
  },
  // The Training Ground's card for each ability (see src/ui/bossFacts.ts): the numbers come from the data.
  card: {
    boss: {
      ability: {
        remember: 'Remember Me: every {every} s, after {telegraph} s, the {count} nearest towers within {range} tiles work at {pct_rate}% of their pace for {haunt} s. Freeze or stun it first.',
        hicEtUbique: 'Here and Everywhere: at {at} health it slips under the boards for {duration} s and comes up {tiles} tiles further on.',
        doze: 'Forty Winks: every {every} s he sleeps for {sleep} s and takes {pct_guard}% of the harm.',
        awaken: 'Denmark Is in Danger: at {at} health he wakes for good, shakes off every slow and stun, walks {pace} times as fast, and {count} knights follow him.',
      },
    },
  },
  track: { 'helsingor-calm': 'The Castle on the Sound' },
  ui: { stageEvent: { soundDues: 'The trumpeters are sounding: while the bar is down, everyone on foot stops at the customs house and pays, then walks on past every slow for a while.' } },
} as const;
