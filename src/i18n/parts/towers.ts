/** Strings owned by the 'towers' work package. Deep-merged into `en` by src/i18n/en.ts. */
export const towersStrings = {
  tower: {
    // `water` is a tower's water form (decision 39): its own name, what the card says changes, and its own words for
    // each tier and power. The tier and power names are the land tower's.
    archer: {
      codex: 'Archer? I barely know her.',
      water: {
        name: 'Ballista barge', blurb: 'An Archer afloat: heavy bolts from far off, at a slower crank.',
        card: 'On open water she is a Ballista barge: far more reach and heavier bolts, cranked more slowly.',
        upgrades: [
          { name: 'Fletching', effect: '+25% damage, faster bolts' }, { name: 'Twin Nock', effect: 'Fires two bolts; the second deals 60%' },
          { name: 'Eagle Eye', effect: '+1.4 range. 15% of shots deal ×2.5' }, { name: 'Bodkin Points', effect: '+30% damage. Ignores half of Armour' },
        ],
        active: { name: 'Arrowstorm', effect: 'Aimed anywhere: 40 arrows of 60 rain on a 2.5-tile circle over 6 s.' },
        alwaysOn: { name: 'Ricochet', effect: 'Every bolt bounces to 2 more enemies at 70%. +20% attack speed.' },
      },
    },
    catapult: { codex: 'Hurler? I barely know her.' },
    frost: {
      codex: 'Freezer? I barely know her.',
      water: {
        name: 'Fishing boat', blurb: 'A Frost Obelisk afloat: casts a net that slows and holds. Deals no damage.',
        card: 'On open water it is a Fishing boat: it casts a net over one enemy and everyone close by. The net slows by 40% and holds them still for a moment. No damage; bosses are slowed but not held.',
        upgrades: [
          { name: 'Rime', effect: 'The net slows by 50%' }, { name: 'Deep Chill', effect: 'A wider net: 1.5 tiles. Netted enemies take +10%' },
          { name: 'Glacier', effect: 'Range 4.8. Slow lasts 3.5 s' }, { name: 'Flash Freeze', effect: 'Every fourth net freezes for 1.2 s' },
        ],
        active: { name: 'Absolute Zero', effect: 'Freezes every enemy on the map for 5 s (bosses 2 s).' },
        alwaysOn: { name: 'Permafrost', effect: 'Path in range is iced for good: 55% slow and 12 damage a second.' },
      },
    },
    storm: {
      name: 'Storm Spire', nickname: 'Zapper', blurb: 'Chain lightning that leaps from enemy to enemy.', codex: 'Zapper? I barely know her.',
      upgrades: [
        { name: 'Conductor', effect: 'Chains to 5 targets' }, { name: 'Overcharge', effect: '+35% damage' },
        { name: 'Static Field', effect: '+0.6 range. Struck enemies are Shocked: 20% chance of a 0.4 s stun' },
        { name: 'Forked', effect: 'Each cast throws two separate chains' },
      ],
      active: { name: "Heaven's Verdict", effect: 'Over 3 s, bolts strike the 12 strongest enemies on the map for 400 each. A boss takes 1,200.' },
      alwaysOn: { name: 'Living Current', effect: 'Every enemy in range is zapped for 25, once every 2 s each. Chains no longer weaken as they jump.' },
    },
    sun: {
      name: 'Sun Prism', nickname: 'Burner', blurb: 'A beam that punishes anything that stays in it.', codex: 'Burner? I barely know her.',
      upgrades: [
        { name: 'Polished Facets', effect: 'Ramps 30% faster' }, { name: 'Refraction', effect: 'Splits to a second target at 50%' },
        { name: 'Kindle', effect: 'Burn deals 15 a second and jumps to a neighbour when its target dies' },
        { name: 'Solar Lens', effect: 'Ramps up to 180 a second. +0.8 range' },
      ],
      active: { name: 'Supernova', effect: 'Over 6 s a beam sweeps the whole path once: 500 damage and a Burn of 40 a second for 5 s.' },
      alwaysOn: { name: 'Daybreak', effect: 'The beam keeps its ramp when it changes target. Everything in range burns for 25 a second.' },
    },
    arcane: {
      name: 'Arcane Shrine', nickname: 'Conjurer', blurb: 'Heavy bolts that strip defences.', codex: 'Conjurer? I barely know her.',
      upgrades: [
        { name: 'Glyphs', effect: '+25% damage' }, { name: 'Unravel', effect: 'Sunder lasts 8 s and removes Ward as well' },
        { name: 'Seeker Orbs', effect: 'Faster bolts that pierce through 2 more enemies' },
        { name: 'Hex', effect: 'Struck enemies are Hexed: on death they burst for 20% of their maximum health' },
      ],
      active: { name: 'Unmaking', effect: 'The 6 strongest enemies in range dissolve at once. A boss in range loses 12% of its maximum health instead.' },
      alwaysOn: { name: 'Open Eye', effect: 'Every enemy in range is Sundered for good and takes +15% damage from all sources.' },
    },
    bell: {
      name: 'Bell Tower', nickname: 'Ringer', blurb: 'Makes her neighbours better and earns money. Deals no damage.', codex: 'Ringer? I barely know her.',
      upgrades: [
        { name: 'Bronze Voice', effect: 'Aura grants +15% attack speed' }, { name: 'Tithe', effect: 'Pays 20 coins per wave' },
        { name: 'Resonance', effect: 'Aura radius 3.2. The aura also grants +10% range' },
        { name: 'Toll', effect: 'Every 12 s: enemies in the aura are stunned for 0.6 s and each tower in it makes its next hit a ×2 critical' },
      ],
      active: { name: 'Grand Peal', effect: 'For 8 s every tower on the map attacks twice as fast and every cooldown ticks twice as fast.' },
      alwaysOn: { name: 'Harmony', effect: 'Aura grants +30% attack speed and +15% damage. Pays 40 coins per wave.' },
      water: {
        name: 'Lantern raft', blurb: 'A Bell Tower afloat: her neighbours see further. Earns money. Deals no damage.',
        card: 'On open water it is a Lantern raft: instead of the Bell\'s aura, every other tower in its ring, on land or water, reaches 12% further. Two rafts do not add up; a raft and a Bell Tower do. It still earns coins.',
        upgrades: [
          { name: 'Bronze Voice', effect: 'Lantern light grants +16% range' }, { name: 'Tithe', effect: 'Pays 20 coins per wave' },
          { name: 'Resonance', effect: 'Ring radius 3.8. Lantern light grants +20% range' },
          { name: 'Toll', effect: 'Every 12 s: enemies in the ring are stunned for 0.6 s and each tower in it makes its next hit a ×2 critical' },
        ],
        active: { name: 'Grand Peal', effect: 'For 8 s every tower on the map attacks twice as fast and every cooldown ticks twice as fast.' },
        alwaysOn: { name: 'Harmony', effect: 'Lantern light grants +30% range. Pays 40 coins per wave.' },
      },
    },
    tide: {
      name: 'Tide Engine', nickname: 'Washer', blurb: 'Pushes enemies back and washes the weak off the road. Ground only.', codex: 'Washer? I barely know her.',
      upgrades: [
        { name: 'Sluice Gates', effect: 'A wave every 5 s. Pushback 2.5' }, { name: 'Undertow', effect: 'Soaked lasts 7 s and also slows by 20%' },
        { name: 'Breaker', effect: '60 damage. Sweeps away any enemy below 35% health, except Brutes and bosses' },
        { name: 'Twin Channels', effect: 'Two waves per cycle. Pushback 3' },
      ],
      active: { name: 'Tsunami', effect: 'A wall of water carries ground enemies back up to 8 tiles (Brutes 3, bosses 1.5), deals 250 and Soaks them.' },
      alwaysOn: { name: 'High Tide', effect: 'Path in range is flooded for good: 30% slow and Soaked. The weak are swept away after 4 s in the flood.' },
      water: {
        name: 'Water wheel', blurb: 'A Tide Engine afloat: keeps everyone in reach Soaked. Pushes nobody back. Ground only.',
        card: 'On open water it is a Water wheel: every ground enemy in its wider reach stays Soaked (Storm hits the Soaked harder), and it splashes more often. Its splash pushes nobody back.',
        upgrades: [
          { name: 'Sluice Gates', effect: 'A splash every 3.6 s' }, { name: 'Undertow', effect: 'Soaked lasts 7 s after a splash. Enemies in reach are slowed by 20%' },
          { name: 'Breaker', effect: '60 damage. Sweeps away any enemy below 35% health, except Brutes and bosses' },
          { name: 'Twin Channels', effect: 'Two splashes per cycle' },
        ],
        active: { name: 'Tsunami', effect: 'A wall of water carries ground enemies back up to 8 tiles (Brutes 3, bosses 1.5), deals 250 and Soaks them.' },
        alwaysOn: { name: 'High Tide', effect: 'Path in range is flooded for good: 30% slow and Soaked. The weak are swept away after 4 s in the flood.' },
      },
    },
    hourglass: {
      name: 'Hourglass', nickname: 'Timer', blurb: 'Sends the leader back the way it came.', codex: 'Timer? I barely know her.',
      upgrades: [
        { name: 'Fine Sand', effect: 'Rewinds every 4 s' }, { name: 'Déjà Vu', effect: 'Rewound enemies are Dazed: 40% slow for 2 s' },
        { name: 'Double Glass', effect: 'Rewinds 2 enemies per cast, by 4 tiles' },
        { name: 'Entropy', effect: 'Rewound enemies also lose 12% of their current health (bosses 3%)' },
      ],
      active: { name: 'Yesterday', effect: 'Every enemy on the map returns to where it stood 6 s ago (bosses 3 s). Damage already dealt stays dealt.' },
      alwaysOn: { name: 'Slow Hour', effect: 'Enemies in range move at 70% speed. Towers in range attack and recharge 15% faster.' },
    },
    crane: {
      name: 'Crane Loft', nickname: 'Folder', blurb: 'Homing paper cranes that go for Flyers first.', codex: 'Folder? I barely know her.',
      upgrades: [
        { name: 'Sharper Folds', effect: '+30% damage' }, { name: 'Flock', effect: '5 cranes' },
        { name: 'Paper Cuts', effect: 'Hits cause Bleed: 10 a second for 3 s. Mark lasts 6 s' },
        { name: 'A Thousand Wings', effect: '8 cranes. Range 6.5' },
      ],
      active: { name: 'Murmuration', effect: 'For 8 s a hundred cranes swarm every enemy on the map: about 40 damage a second each, double for Flyers, and all are Marked.' },
      alwaysOn: { name: 'Paper Wards', effect: 'Two great cranes circle Her for good, each dealing 30 damage a second, shared among enemies within 3 tiles of Her. Each further loft that takes this adds one more crane. Every Flyer is Marked.' },
    },
  },
} as const;
