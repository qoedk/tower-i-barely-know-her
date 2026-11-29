/** Strings owned by the 'audio' work package. Deep-merged into `en` by src/i18n/en.ts. */
const family = (fire: string, impact: string, power: string) => ({ fire, impact, upgrade: 'Upgrade arpeggio', power });

export const audioStrings = {
  /** Sound Test names, looked up as `sound.<id>` for the ids returned by `audio.listSounds()`. */
  sound: {
    tower: {
      downgrade: 'Downgrade',
      archer: family('Soft pluck', 'Wooden tok', 'Arrowstorm'),
      catapult: family('Creak and breath', 'Thud and crumble', 'Mountainfall'),
      frost: family('Small bell cluster', 'Tink', 'Absolute Zero'),
      storm: family('Hum and knock', 'Chain mallet', "Heaven's Verdict"),
      sun: family('Warm drone', 'Crackle', 'Supernova'),
      arcane: family('Swell and glide', 'Whomp', 'Unmaking'),
      bell: { ...family('Quiet bell', 'Overtone', 'Grand Peal'), toll: 'Toll' },
      tide: family('Clunk and swell', 'Wash and hiss', 'Tsunami'),
      hourglass: family('Sand and tick', 'Rewind', 'Yesterday'),
      crane: family('Paper flutter', 'Paper pat', 'Murmuration'),
    },
    enemy: {
      runner: { death: 'Runner: puff and two notes' },
      soldier: { death: 'Soldier: two wooden taps' },
      shieldbearer: { death: 'Shieldbearer: two small bells' },
      flyer: { death: 'Flyer: falling flutter' },
      brute: { death: 'Brute: stone thud', step: 'Brute: footstep' },
      parry: 'Parry',
    },
    boss: {
      entrance: { mini: 'Mini-boss entrance', big: 'Boss entrance' },
      telegraph: 'Boss wind-up',
      ability: 'Boss ability',
      cancel: 'Ability cancelled',
      death: { mini: 'Mini-boss death', big: 'Boss death' },
    },
    world: { leak: 'Leak gong', eventWarn: 'Stage event warning', event: 'Stage event', door: 'Door: knock and answer', pocketDoor: 'Pocket door' },
    spell: { gust: 'Gust', fallingStar: 'Falling Star', stillness: 'Stillness' },
    champion: { arrive: 'Champion arrives', hit: 'Champion strikes', leave: 'Champion leaves' },
    ui: {
      hover: 'Hover', click: 'Click', place: 'Place: stone thock', sell: 'Sell', invalid: 'Invalid', coin: 'Coin: glass chime',
      tick: 'Countdown: woodblock', waveStart: 'Wave start: bell', waveCleared: 'Wave cleared', star: 'Star awarded', rankUp: 'Rank up',
      unlock: 'Unlock', egg: 'Curiosity found: music box', victory: 'Victory', defeat: 'Defeat', secondWind: 'Second Wind',
      powerReady: 'Superpower ready', power: { gold: 'Superpower bought: gold', starlight: 'Superpower bought: starlight' },
      disabled: 'Tower disabled', freed: 'Tower freed', fx: 'Unnamed effect',
    },
  },
  soundGroup: {
    archer: 'Archer', catapult: 'Catapult', frost: 'Frost Obelisk', storm: 'Storm Spire', sun: 'Sun Prism', arcane: 'Arcane Shrine',
    bell: 'Bell Tower', tide: 'Tide Engine', hourglass: 'Hourglass', crane: 'Crane Loft',
    enemy: 'Enemies', boss: 'Bosses', world: 'World', spell: 'Spells and Champion', ui: 'Interface',
  },
  /** Music bed names, looked up as `track.<id>` for the ids returned by `audio.listTracks()`. */
  track: {
    'menu-theme': 'Menu theme',
    'greece-calm': 'The Marble Isles', 'egypt-calm': 'The Gilded Delta', 'aztec-calm': 'The Floating Gardens', 'norse-calm': 'The Frostfjord',
    'china-calm': 'The Mist Terraces', 'japan-calm': 'The Castle of Falling Petals', 'kanagawa-calm': 'The Great Wave',
    'greece-tension': 'The Marble Isles, tense', 'egypt-tension': 'The Gilded Delta, tense', 'aztec-tension': 'The Floating Gardens, tense',
    'norse-tension': 'The Frostfjord, tense', 'china-tension': 'The Mist Terraces, tense', 'japan-tension': 'The Castle of Falling Petals, tense',
    'kanagawa-tension': 'The Great Wave, tense',
    'saintmichel-calm': 'The Abbey in the Tide', 'venice-calm': 'The City on the Water', 'faroe-calm': 'The Falling Waters',
    'india-calm': 'The Marigold Court', 'atlantis-calm': 'The Drowned Colonnade',
  },
  trackSource: { elevenlabs: 'Generated', suno: 'Generated', procedural: 'Procedural' },
} as const;
