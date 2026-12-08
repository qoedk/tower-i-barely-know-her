/**
 * Strings owned by the 'strasbourg' work package. Deep-merged into `en` by src/i18n/en.ts.
 * Strasbourg in early autumn, the city after Hamburg (.claude/rules/worlds-and-maps.md, "Real cities").
 */
export const strasbourgStrings = {
  world: {
    strasbourg: {
      name: 'Strasbourg', title: 'The Red Spire',
      blurb: 'An island city ringed by two arms of a slow green river, in early autumn. Half-timbered houses in sugared-almond colours, the tanners\' tall houses with their lofts open to the wind, a lock, three covered bridges and four square towers, a long stone dam with a terrace on its roof, glass-roofed boats, storks on the chimneys, and over all of it one red sandstone cathedral with a single spire.',
      event: {
        name: 'The Storks Come Home', warn: 'Bills are clattering on the rooftops. The storks are coming home.', hit: 'The storks are on their nests. The towers near them are lucky, and everything with wings hurries past.',
        note: 'From wave 2 the storks come home for 10 s in every 34, after 4 s of clattering bills. While they stand on their three nests, every tower within 2.5 tiles of a nest works 30% faster, and everything that flies hurries at 125% of its pace to keep out of their way. A tower already hurried by something stronger keeps the stronger.',
      },
      her: 'The cathedral: red-pink sandstone, a great west front laced with stone tracery round a round rose window, and one tall openwork spire on the north tower only, the south tower stopping short as it always has',
      path: 'In on the south bank, north over the Ponts Couverts between the square towers, up the lane beside the tanners\' houses, east through Petite France and up in steps to the Faux-Rempart, down the old street, east along the lane across the foot of the cathedral square, round the east end of the island, back west along the quay below the Palais Rohan, and north up the square, over its own way, to Her.',
    },
  },
  boss: {
    wels: {
      name: 'The Old Wels', epithet: 'It has been on the bottom since the bridges were wood.',
      codex: 'The great catfish of the Rhine and the Ill, as long as a barge and older than the locks, with whiskers like mooring ropes and a mouth you could post a parcel into. Unarmoured, slower than it looks, and far too heavy to shove. Every 10 seconds it thrashes its tail on the bottom and the water within 2.8 tiles goes brown, so that the towers there see only 60% as far for 5 seconds. At 60% and 30% of its health it slides under, comes up 3 tiles further along, and its splash puts out every tower within 2 tiles for 2.5 seconds.',
      counters: 'It has no armour, so anything hurts it, but nothing shoves it back. Freeze it or stun it while it thrashes and the water stays clear. When it is hurt it dives ahead, so keep some of the defence further along the road than the rest, and do not crowd every tower beside one stretch. A doused tower dries in its own time: a tap does not help.',
      counter: 'No armour. No shove moves it. Every 10 s, after 1.5 s of thrashing, towers within 2.8 tiles see 60% as far for 5 s: freeze or stun it first. At 60% and 30% it dives 3 tiles on and puts out every tower within 2 tiles of where it surfaces for 2.5 s.',
    },
    hansTrapp: {
      name: 'Hans Trapp', epithet: 'Made of straw, and proud of it.',
      codex: 'The bogeyman of the Alsace villages, tall and thin and stuffed with straw, in a wide black hat and a coat of sacking, with a stick in one hand and a sack over his shoulder. Warded, and too stiff to shove. Every 12 seconds he stops in the road and holds his arms out like a scarecrow in a field: for 4 seconds he takes only 60% of every harm, and every tower within 3 tiles loses its nerve and works at half its rate for 4 seconds. At 70% and 35% of his health he opens the sack and three men of straw climb out behind him.',
      counters: 'Freeze him or stun him while he spreads his arms and he never gets them out. Keep half the defence beyond his reach, so that something always keeps its nerve. Physical harm goes through his Ward, and the Sun Prism finds him more than anything: straw and sunshine never got on.',
      counter: 'Ward: Arcane does half, Physical half as much again. No shove moves him. Every 12 s, after 2 s, he stands for 4 s taking 60% of harm, and towers within 3 tiles work at half rate for 4 s. Freeze or stun him first. At 70% and 35% three soldiers climb out of his sack. Sun hurts him most.',
    },
  },
  ability: {
    silt: { name: 'Silt', warn: 'It is thrashing on the bottom.' },
    dive: { name: 'Dive', warn: 'It is going under.' },
    scarecrow: { name: 'Scarecrow', warn: 'He is spreading his arms.' },
    strawMen: { name: 'Men of Straw', warn: 'He is opening his sack.' },
  },
  enemy: {
    strasbourg: { runner: 'River Rat', soldier: 'Straw Man', shieldbearer: 'Tanner', flyer: 'Jackdaw', brute: 'Towing Horse' },
  },
  enemyCodex: {
    strasbourg: {
      runner: 'Up out of the river by the lock, wet, quick and in a hurry. It knows every cellar on the island.',
      soldier: 'A man of straw tied up with twine, out of the sack of the bogeyman himself. It rustles as it marches and drops a little of itself at every corner.',
      shieldbearer: 'Armoured: it walks behind a wet hide stretched on a wooden frame, the way the tanners carried them up to the lofts to dry. Sunder it, or bring Arcane.',
      flyer: 'Warded. A grey-necked jackdaw from the cathedral\'s ledges, cutting straight over the rooftops. Only towers that reach the air can touch it.',
      brute: 'A big bay horse off the towpath, used to pulling barges up the Ill, and not about to stop for anyone. Slow, and very hard to turn.',
    },
  },
  egg: {
    strasbourg: {
      bretzel: { name: 'The Bretzel', note: 'Brown and shiny, tied in its knot, with fat grains of salt on top. Somebody bought it warm, put it down for a moment and has been looking for it ever since.' },
      kougelhopf: { name: 'The Kougelhopf', note: 'A tall fluted ring of a cake with almonds round the top and sugar sifted over, still on its plate. It was meant for Sunday.' },
      type: { name: 'The Lost Letter', note: 'A single letter of cast metal type, back to front as they all are, fallen out of a printer\'s case. The page it belonged to is one letter short.' },
    },
  },
  // The Training Ground's card for each ability (see src/ui/bossFacts.ts): the numbers come from the data.
  card: {
    boss: {
      ability: {
        silt: 'Silt: every {every} s, after {telegraph} s, towers within {radius} tiles see {pct_rangeMul}% as far for {duration} s. Freeze or stun it first.',
        dive: 'Dive: at {at} health it dives {tiles} tiles on and puts out every tower within {splash} tiles of where it surfaces for {douse} s.',
        scarecrow: 'Scarecrow: every {every} s, after {telegraph} s, he stands {stand} s taking {pct_taken}% of harm; towers within {range} tiles work at {pct_rateMul}% rate for {fright} s. Stun him first.',
        strawMen: 'Men of Straw: at {at} health {count} soldiers climb out of his sack.',
      },
    },
  },
  track: { 'strasbourg-calm': 'The Red Spire' },
  ui: { stageEvent: { theStorks: 'Bills are clattering on the rooftops: while the storks are home, the towers near their nests are lucky and everything with wings hurries past.' } },
} as const;
