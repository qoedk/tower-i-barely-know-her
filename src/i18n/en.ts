import { egyptStrings } from './parts/egypt';
import { aztecStrings } from './parts/aztec';
import { norseStrings } from './parts/norse';
import { chinaStrings } from './parts/china';
import { japanStrings } from './parts/japan';
import { kanagawaStrings } from './parts/kanagawa';
import { veniceStrings } from './parts/venice';
import { indiaStrings } from './parts/india';
import { atlantisStrings } from './parts/atlantis';
import { greeceStrings } from './parts/greece';
import { towersStrings } from './parts/towers';
import { uiStrings } from './parts/ui';
import { driveStrings } from './parts/drive';
import { metaStrings } from './parts/meta';
import { audioStrings } from './parts/audio';
import { trainingStrings } from './parts/training';
import { paradoxStrings } from './parts/paradox';
import { inkStrings } from './parts/ink';
import { rhodesStrings } from './parts/rhodes';
import { ephesusStrings } from './parts/ephesus';
import { olympiaStrings } from './parts/olympia';
import { babylonStrings } from './parts/babylon';
import { alexandriaStrings } from './parts/alexandria';
import { halicarnassusStrings } from './parts/halicarnassus';
import { wondersStrings } from './parts/wonders';
import { saintmichelStrings } from './parts/saintmichel';
import { faroeStrings } from './parts/faroe';
import { copenhagenStrings } from './parts/copenhagen';
import { barcelonaStrings } from './parts/barcelona';
import { parisStrings } from './parts/paris';
import { viennaStrings } from './parts/vienna';
import { budapestStrings } from './parts/budapest';
import { milanStrings } from './parts/milan';
import { osloStrings } from './parts/oslo';
import { hamburgStrings } from './parts/hamburg';
import { strasbourgStrings } from './parts/strasbourg';
import { helsingorStrings } from './parts/helsingor';
import { tromsoStrings } from './parts/tromso';
import { capetownStrings } from './parts/capetown';

/**
 * Every user-facing string (§2). Keys are dotted paths; `t('hud.wave', { n: 3, of: 10 })` fills {n} and {of}.
 * Game content (towers, enemies, bosses, worlds) is keyed by the ids used in src/data.
 */
const core = {
  title: 'Tower… I Barely Know Her!',
  hud: {
    resolve: 'Her resolve', coins: 'Coins', wave: 'Wave {n} of {of}', waveEndless: 'Wave {n}', play: 'Play', pause: 'Pause', resume: 'Resume',
    sendNext: 'Send next wave', sendNextBonus: '+{n}', speed: 'Speed {n}×', prepare: "Place your towers. Press Play when you're ready.",
    countdown: 'Next wave in {n}', favour: 'Favour', next: 'Next', settings: 'Settings', paused: 'Paused', saved: 'Saved',
    leak: 'She felt that.', lowLives: "She's holding. Just.", egg: 'You noticed.', noBuildPaused: 'No building while paused on Hard.',
    locked: 'Locked', bossApproaching: '[boss approaching]', powerReady: '[superpower ready]',
    twoPlaces: 'It has gone in two directions at once.',
  },
  panel: {
    upgrade: 'Upgrade', sell: 'Sell', sellFor: 'Sell for {n}', unleash: 'Unleash', ready: 'Ready', targeting: 'Target', autoCast: 'Auto-cast',
    autoOn: 'Auto: on', autoOff: 'Auto: off', autoCastNote: 'On, she fires this superpower herself when it is ready and enemies are in reach.',
    forkAuto: 'Fires by itself when ready (Auto: on).', forkManual: 'You fire it: select her and press Unleash (Auto: off).',
    tier: 'Tier {n}', maxed: 'Fully grown', choose: 'Choose her superpower', active: 'ACTIVE', alwaysOn: 'ALWAYS ON', permanent: 'This choice is permanent for this tower.',
    cooldown: 'Cooldown {n}s', range: 'Range', damage: 'Damage', rate: 'Every', silenced: 'Silenced. Tap to free.', frozen: 'Frozen. Tap to thaw.', disabled: 'Disabled',
    air: 'Hits air', ground: 'Ground only', holdToSell: 'Hold to sell', aim: 'Choose a target', cancel: 'Cancel', confirm: 'Confirm',
  },
  targeting: { first: 'First', last: 'Last', strongest: 'Strongest', weakest: 'Weakest', nearest: 'Nearest' },
  pauseMenu: { resume: 'Resume', menu: 'Menu', save: 'Save now', restart: 'Restart stage', settings: 'Settings', quit: 'Quit to map' },
  results: {
    victory: "She's still standing. So are you.", defeat: 'She forgives you. Try again?', lives: 'Lives left', time: 'Time', coins: 'Coins earned',
    eggs: 'Curiosities found', xp: 'XP', next: 'Next world', replay: 'Replay', map: 'Map', sandbox: 'Sandbox', unlocked: 'Unlocked', endless: 'Keep going (endless)',
  },
  difficulty: { superEasy: 'Super Easy', easy: 'Easy', medium: 'Medium', hard: 'Hard' },
  family: { physical: 'Physical', elemental: 'Elemental', arcane: 'Arcane', support: 'Support' },
  element: { frost: 'Frost', storm: 'Storm', sun: 'Sun', tide: 'Tide' },
  defence: { none: 'No defence', armour: 'Armour', ward: 'Ward' },
  role: { runner: 'Runner', soldier: 'Soldier', shieldbearer: 'Shieldbearer', flyer: 'Flyer', brute: 'Brute', miniBoss: 'Mini-boss', boss: 'Boss' },
  spell: { gust: 'Gust', fallingStar: 'Falling Star', stillness: 'Stillness', champion: 'The Champion' },
  tower: {
    archer: {
      name: 'Archer', nickname: 'Archer', blurb: 'Fast, reliable single-target fire.',
      upgrades: [
        { name: 'Fletching', effect: '+25% damage, faster arrows' }, { name: 'Twin Nock', effect: 'Fires two arrows; the second deals 60%' },
        { name: 'Eagle Eye', effect: '+1 range. 15% of shots deal ×2.5' }, { name: 'Bodkin Points', effect: '+30% damage. Ignores half of Armour' },
      ],
      active: { name: 'Arrowstorm', effect: 'Aimed anywhere: 40 arrows of 60 rain on a 2.5-tile circle over 6 s.' },
      alwaysOn: { name: 'Ricochet', effect: 'Every arrow bounces to 2 more enemies at 70%. +20% attack speed.' },
    },
    catapult: {
      name: 'Catapult', nickname: 'Hurler', blurb: 'Slow splash against crowds. Ground only.',
      upgrades: [
        { name: 'Counterweight', effect: '+30% damage' }, { name: 'Scatter Shot', effect: 'Each impact throws 3 fragments for 40%' },
        { name: 'Long Arm', effect: '+1.5 range, 15% faster' }, { name: 'Quake Stones', effect: '+25% blast radius. Impacts stun for 0.5 s' },
      ],
      active: { name: 'Mountainfall', effect: 'Aimed at the path: a boulder rolls 8 tiles back, dealing 300 and a 1 s stun.' },
      alwaysOn: { name: 'Rubble Fields', effect: 'Every impact leaves rubble for 4 s: 35% slow and 15 damage a second.' },
    },
    frost: {
      name: 'Frost Obelisk', nickname: 'Freezer', blurb: 'Pulses that damage and slow everything nearby.',
      upgrades: [
        { name: 'Rime', effect: 'Slow rises to 40%' }, { name: 'Deep Chill', effect: 'Pulse damage 14. Chilled enemies take +10%' },
        { name: 'Glacier', effect: 'Range 3.6. Slow lasts 3 s' }, { name: 'Flash Freeze', effect: 'Every fourth pulse freezes for 1.2 s' },
      ],
      active: { name: 'Absolute Zero', effect: 'Freezes every enemy on the map for 5 s (bosses 2 s).' },
      alwaysOn: { name: 'Permafrost', effect: 'Path in range is iced for good: 55% slow and 12 damage a second.' },
    },
  },
  world: {
    greece: { name: 'Greece', title: 'The Marble Isles' },
  },
  boss: {
    minotaur: { name: 'The Minotaur of the Ninth Stair', epithet: 'He has never once used the handrail.' },
    talos: { name: 'Talos, the Bronze Tide', epithet: 'Built to guard an island. Nobody told him which.' },
  },
  enemy: {
    greece: { runner: 'Satyrling', soldier: 'Hoplite Shade', shieldbearer: 'Bronze Aspis', flyer: 'Harpy', brute: 'Cyclops Hauler' },
  },
  error: { webgl: 'This game needs WebGL2, which this browser or device does not offer. A current Chrome, Edge, Safari or Firefox will do.', title: 'Something went quiet.', copy: 'Copy details', reload: 'Reload' },
} as const;

/** Recursively merge string tables; later tables win on a clash. */
function merge(...tables: object[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const table of tables)
    for (const [k, v] of Object.entries(table)) {
      const cur = out[k];
      out[k] = v && typeof v === 'object' && !Array.isArray(v) && cur && typeof cur === 'object' && !Array.isArray(cur) ? merge(cur, v) : v;
    }
  return out;
}

export const en: Record<string, unknown> = merge(
  core,
  egyptStrings,
  aztecStrings,
  norseStrings,
  chinaStrings,
  japanStrings,
  kanagawaStrings,
  greeceStrings,
  towersStrings,
  uiStrings,
  driveStrings,
  metaStrings,
  audioStrings,
  trainingStrings,
  paradoxStrings,
  inkStrings,
  rhodesStrings,
  ephesusStrings,
  olympiaStrings,
  babylonStrings,
  alexandriaStrings,
  halicarnassusStrings,
  wondersStrings,
  saintmichelStrings,
  veniceStrings,
  faroeStrings,
  indiaStrings,
  atlantisStrings,
  copenhagenStrings,
  barcelonaStrings,
  parisStrings,
  viennaStrings,
  budapestStrings,
  milanStrings,
  osloStrings,
  hamburgStrings,
  strasbourgStrings,
  helsingorStrings,
  tromsoStrings,
  capetownStrings,
);

type Vars = Record<string, string | number>;

/** Look up a string by dotted path and fill {placeholders}. Unknown keys return the key, so gaps are visible. */
export function t(key: string, vars?: Vars): string {
  let node: unknown = en;
  for (const part of key.split('.')) {
    if (node && typeof node === 'object' && part in (node as Record<string, unknown>)) node = (node as Record<string, unknown>)[part];
    else return key;
  }
  if (typeof node !== 'string') return key;
  return vars ? node.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? '')) : node;
}
