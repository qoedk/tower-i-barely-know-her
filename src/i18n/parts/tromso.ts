/**
 * Strings owned by the 'tromso' work package. Deep-merged into `en` by src/i18n/en.ts.
 * Tromsø in the polar night, under the northern lights (.claude/rules/worlds-and-maps.md, "Real cities"; decision 55).
 */
export const tromsoStrings = {
  world: {
    tromso: {
      name: 'Tromsø', title: 'The City Under the Lights',
      blurb: 'An island town far north of the Arctic Circle in the weeks when the sun does not rise at all, and noon is a long blue dusk. Rows of wooden houses climb the island\'s slope from the quay, the coastal ship ties up at the harbour, an aquarium like blocks of ice fallen against one another stands on the shore, and a long high bridge leaps the strait to the mainland, where a cable car climbs the mountain and a white church of stacked triangles stands at the bridge\'s foot. Overhead, most nights and some afternoons, the sky moves.',
      event: {
        name: 'The Northern Lights', warn: 'The lights are gathering over the mountains.', hit: 'The lights are up. While they glow, everything here fears what their colour brings.',
        note: 'From wave 2 the lights come up for 14 s in every 34, after 4 s of gathering. While they glow, nothing here fears the Sun: under green curtains everything fears Storm, under violet ones Frost. The colours take turns, and each wave starts on the other one. The Tide is shrugged off whatever the sky does. The towers that hurt more show the up arrow while it lasts.',
      },
      her: 'The Arctic Cathedral: a white church of overlapping triangular panels, each a little taller than the one behind it, rising to one tall sharp point, with a great wall of glass in the end',
      path: 'In at the north end of the harbour street, south along the quay under the bridge and past the coastal ship, up a lane and north along the first street of wooden houses, up again and south along the second, up to the top street and north along the ridge, east to the bridgehead, over the bridge high above the harbour street, down the mainland slope round below the cathedral and up to its door.',
    },
  },
  boss: {
    expedition: {
      name: 'The Expedition', epithet: 'Bound for the pole, and in a hurry.',
      codex: 'A long sledge loaded with crates, tins and a rolled tent, a driver in furs walking at the back, and a team of eight dogs in front who would very much like to go. Tromsø was where the polar expeditions set out from, and this one has not heard that the season is over. Every 10 seconds the dogs lean into the harness and the sledge runs 3 tiles past every slow. With half its load gone the dogs are let off the traces and run on ahead, and the sledge goes on more slowly, pushed.',
      counters: 'Nothing on it is armoured, so anything hurts it. Freeze, stun or shove it as the dogs lean in and it stays where it is. When it is halved, four dogs come off the traces well ahead of it: have something near Her that is quick with small, fast things. After that the sledge never runs again.',
      counter: 'No armour. Every 10 s, after 1 s, it runs 3 tiles past every slow: freeze, stun or shove it first. At half health 4 dogs run on ahead of it and the sledge slows to 60% for good.',
    },
    iceBear: {
      name: 'The Ice Bear', epithet: 'White on white.',
      codex: 'A great white bear in from the pack ice, yellowish at the edges and far bigger than you would like, walking the way bears walk, as if it owned the island. Armoured in fat and fur, and too heavy to shove. Every 12 seconds it lies down flat in the snow, white on white, and for 3.5 seconds hardly anything thrown at it finds it while it creeps along. At two thirds and a third of its health the Arctic foxes that follow it about for its leftovers come trotting after it.',
      counters: 'Freeze or stun it as it settles and it stays on its feet. While it lies flat, it takes a quarter of the harm, so save the superpowers for when it gets up. Arcane goes through its fur, and so does anything that sunders. Under green lights Storm finds it more, under violet Frost, and the rest of the time the Sun.',
      counter: 'Armour: Physical does half, Arcane full. No shove moves it. Every 12 s, after 1.5 s, it lies flat for 3.5 s, takes only 25% of the harm and creeps at half its pace: freeze or stun it first. At 66% and 33%, 3 foxes come trotting after it.',
    },
  },
  ability: {
    mush: { name: 'Mush', warn: 'The dogs are leaning into the harness.' },
    unhitch: { name: 'Off the Traces', warn: 'The driver is reaching for the traces.' },
    whiteout: { name: 'White on White', warn: 'It is lying down in the snow.' },
    followers: { name: 'The Foxes', warn: 'Something small is trotting after it.' },
  },
  enemy: {
    tromso: { runner: 'Arctic Fox', soldier: 'Trapper', shieldbearer: 'Stockfish Porter', flyer: 'Sea Eagle', brute: 'Walrus' },
  },
  enemyCodex: {
    tromso: {
      runner: 'Small, white and quick, with a tail as big as the rest of it. Follows bears about and eats what they leave.',
      soldier: 'In furs from hat to boots, on snowshoes, with a pack of traps and a very long winter behind him. Does not say much.',
      shieldbearer: 'Armoured: it walks behind a wooden rack hung with dried cod, which nothing gets through. Sunder it, or bring Arcane.',
      flyer: 'Warded. A broad brown eagle with a white tail, in over the strait from the fjords. Only towers that reach the air can touch it.',
      brute: 'Up from the shore on its flippers, with two long tusks and a moustache. Slow, heavy, and in no mood to be hurried.',
    },
  },
  egg: {
    tromso: {
      sunbun: { name: 'The Sun Bun', note: 'A round bun with yellow custard in the middle, baked for the day in January when the sun first shows over the mountains again. Somebody could not wait.' },
      bootie: { name: 'The Lost Bootie', note: 'A little fleece sock with a strap, the kind a sledge dog wears to keep the ice out of its paws. One dog is going about on three.' },
      flask: { name: 'The Flask of Coffee', note: 'Dented, still half full and still warm, set down by somebody who stayed out to watch the lights and forgot it when they came.' },
    },
  },
  // The Training Ground's card for each ability (see src/ui/bossFacts.ts): the numbers come from the data.
  card: {
    boss: {
      ability: {
        mush: 'Mush: every {every} s, after {telegraph} s, it runs {tiles} tiles past every slow. Freeze, stun or shove it first.',
        unhitch: 'Off the Traces: at {at} health {count} dogs run on ahead of it, and it slows for good.',
        whiteout: 'White on White: every {every} s, after {telegraph} s, it lies flat for {duration} s and takes {pct_wardMul}% of the harm. Freeze or stun it first.',
        followers: 'The Foxes: at {at} health {count} foxes come trotting after it.',
      },
    },
  },
  track: { 'tromso-calm': 'The City Under the Lights' },
  ui: {
    stageEvent: {
      greenLights: 'Green lights are gathering: while they glow, everything here fears Storm instead of the Sun.',
      violetLights: 'Violet lights are gathering: while they glow, everything here fears Frost instead of the Sun.',
    },
  },
} as const;
