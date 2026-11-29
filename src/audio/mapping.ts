import { TOWER_IDS, type TowerId } from '../data/types';
import type { EventType, SimEvent } from '../sim/types';
import { hashString } from './scale';
import { SOUNDS } from './sounds';
import { REGISTER } from './sounds/common';

/**
 * Which sound answers which simulation event. Everything here is a table or a pure function, so the unit
 * tests can check that every tower and every event that should sound does, without any audio.
 */
export interface SoundCall {
  id: string;
  /** Count for sounds that depend on one: tier, chain jump, register octave. */
  n?: number;
  seed?: number;
  /** World position, for panning. */
  x?: number; z?: number;
  /** The player's own action: never quantised or delayed (§15.4). */
  own?: boolean;
  gain?: number;
}

/** Events that are deliberately silent. Brute footsteps are driven by the engine's beat, not by enemySpawn. */
export const SILENT_EVENTS: EventType[] = ['autosave', 'enemySpawn'];

type Family = 'physical' | 'elemental' | 'arcane';

/** `hit` events carry only a damage family, so an impact is credited to the tower of that family that fired last. */
const FAMILY_OF: Record<TowerId, Family | null> = {
  archer: 'physical', catapult: 'physical', crane: 'physical',
  frost: 'elemental', storm: 'elemental', sun: 'elemental', tide: 'elemental',
  arcane: 'arcane', hourglass: 'arcane', bell: null,
};
const FAMILY_DEFAULT: Record<Family, TowerId> = { physical: 'archer', elemental: 'frost', arcane: 'arcane' };

/** Effects with a sound of their own. */
const FX: Record<string, string> = {
  arrowstormHit: 'tower.archer.impact',
  stoneImpact: 'tower.catapult.impact',
  fragment: 'tower.catapult.impact',
  chain: 'tower.storm.impact',
  hexBurst: 'tower.arcane.impact',
  swept: 'tower.tide.impact',
  parry: 'enemy.parry',
  championHit: 'champion.hit',
  // The Impossible Stair: somebody through a door, the Doorman through his own, the boss in two places, up for down.
  door: 'world.door',
  pocketDoor: 'world.pocketDoor',
  twoPlaces: 'world.pocketDoor',
  upsideDown: 'world.event',
};

/** Statuses worth hearing, by the tower family that causes them. */
const STATUS: Record<string, string> = {
  frozen: 'tower.frost.impact', burn: 'tower.sun.impact', soaked: 'tower.tide.impact', soak: 'tower.tide.impact',
  sunder: 'tower.arcane.impact', hex: 'tower.arcane.impact', mark: 'tower.crane.impact', stun: 'tower.catapult.impact',
};

/**
 * Words that give away which tower an unnamed effect belongs to, for effects that carry no tower id.
 * The first word of each list is that tower's ACTIVE power, which plays the power sound.
 */
const WORDS: Record<TowerId, string[]> = {
  archer: ['arrowstorm', 'arrow', 'ricochet'],
  catapult: ['mountainfall', 'stone', 'boulder', 'rubble', 'fragment'],
  frost: ['absolutezero', 'frost', 'ice', 'freeze', 'permafrost', 'chill'],
  storm: ['verdict', 'bolt', 'chain', 'zap', 'current', 'storm', 'lightning'],
  sun: ['supernova', 'daybreak', 'beam', 'sun', 'burn', 'prism'],
  arcane: ['unmaking', 'eye', 'arcane', 'hex', 'sunder'],
  bell: ['peal', 'toll', 'harmony', 'bell'],
  tide: ['tsunami', 'tide', 'flood', 'swept', 'soak', 'wash'],
  hourglass: ['yesterday', 'rewind', 'hour', 'sand'],
  crane: ['murmuration', 'crane', 'paper', 'ward'],
};

export interface MapContext {
  /** Tower type for a tower id, or null if there is no such tower. */
  towerOf(id: number): TowerId | null;
  lastFired: Partial<Record<Family, TowerId>>;
  /** Boss ids that entered as full bosses (as opposed to mini-bosses). */
  bigBosses: Set<string>;
}

export function createMapContext(towerOf: (id: number) => TowerId | null = () => null): MapContext {
  return { towerOf, lastFired: {}, bigBosses: new Set() };
}

const isTower = (s: string): s is TowerId => (TOWER_IDS as readonly string[]).includes(s);
const known = (id: string): boolean => id in SOUNDS;

/** Longest words first, so that "tsunami" is the Tide Engine's and not the Sun Prism's. */
const WORD_LIST: [string, TowerId][] = TOWER_IDS.flatMap((id) => [id, ...WORDS[id]].map((w): [string, TowerId] => [w, id])).sort((a, b) => b[0].length - a[0].length);

function towerFromName(name: string): TowerId | null {
  const lower = name.toLowerCase();
  return WORD_LIST.find(([w]) => lower.includes(w))?.[1] ?? null;
}

/**
 * The sound for an effect name. Named effects use the table; anything else falls back to the family of the
 * tower that emitted it (by id, then by name), so a tower added later is audible before it is tuned.
 */
export function fxSound(name: string, tower: TowerId | null): { id: string; gain: number } {
  const direct = FX[name];
  if (direct) return { id: direct, gain: 1 };
  const t = tower ?? towerFromName(name);
  if (!t) return { id: 'ui.fx', gain: 1 };
  const lower = name.toLowerCase();
  if (t === 'bell' && lower.includes('toll')) return { id: 'tower.bell.toll', gain: 1 };
  // The power sound has a long rate limit, so an effect that merely announces a power just cast adds nothing.
  if (lower.includes(WORDS[t][0]!)) return { id: `tower.${t}.power`, gain: 1 };
  const sharp = /hit|impact|burst|strike|zap|bolt|jump|tick|snap|splash|pulse/.test(lower);
  return { id: `tower.${t}.impact`, gain: sharp ? 1 : 0.6 };
}

export function mapEvent(e: SimEvent, ctx: MapContext): SoundCall[] {
  const at = { x: e.x, z: e.z };
  const one = (id: string, extra: Partial<SoundCall> = {}): SoundCall[] => [{ id: known(id) ? id : 'ui.fx', ...at, ...extra }];
  switch (e.type) {
    case 'towerPlaced': return one('ui.place', { own: true });
    case 'towerUpgraded': return one(`tower.${e.s}.upgrade`, { n: e.v, own: true });
    case 'towerSold': return one('ui.sell', { own: true });
    case 'powerChosen': {
      const t = ctx.towerOf(e.id);
      return one(e.s === 'active' ? 'ui.power.gold' : 'ui.power.starlight', { n: Math.max(3, Math.min(5, t ? REGISTER[t] : 4)), own: true });
    }
    case 'powerUsed': return one(`tower.${e.s}.power`, { own: true });
    case 'powerReady': return one('ui.powerReady');
    case 'fire': {
      if (isTower(e.s)) {
        const fam = FAMILY_OF[e.s];
        if (fam) ctx.lastFired[fam] = e.s;
      }
      return one(`tower.${e.s}.fire`);
    }
    case 'hit': {
      const fam = (e.s === 'physical' || e.s === 'elemental' || e.s === 'arcane' ? e.s : 'physical') as Family;
      return one(`tower.${ctx.lastFired[fam] ?? FAMILY_DEFAULT[fam]}.impact`);
    }
    case 'status': return STATUS[e.s] ? one(STATUS[e.s]!, { gain: 0.8 }) : [];
    case 'enemySpawn': return [];
    case 'enemyDied': return one(known(`enemy.${e.s}.death`) ? `enemy.${e.s}.death` : 'enemy.brute.death');
    case 'leak': return one('world.leak');
    case 'coins': return e.v > 0 ? one('ui.coin') : [];
    case 'countdown': return e.v > 0 && e.v <= 5 ? one('ui.tick', { x: undefined, z: undefined }) : [];
    case 'waveStart': return one('ui.waveStart', { x: undefined, z: undefined });
    case 'waveCleared': return one('ui.waveCleared', { x: undefined, z: undefined });
    case 'autosave': return [];
    case 'bossEnter': {
      if (e.v === 1) ctx.bigBosses.add(e.s);
      return one(e.v === 1 ? 'boss.entrance.big' : 'boss.entrance.mini', { seed: hashString(e.s) });
    }
    case 'bossTelegraph': return one('boss.telegraph', { seed: hashString(e.s) });
    case 'bossAbility': return e.s.startsWith('cancel:') ? one('boss.cancel') : one('boss.ability', { seed: hashString(e.s) });
    case 'bossDied': return one(ctx.bigBosses.has(e.s) ? 'boss.death.big' : 'boss.death.mini', { seed: hashString(e.s) });
    case 'towerDisabled': return one('ui.disabled');
    case 'towerFreed': return one('ui.freed', { own: true });
    case 'spell': return one(`spell.${e.s}`, { own: true });
    case 'champion': return one('champion.arrive', { own: true });
    case 'championEnd': return one('champion.leave');
    case 'egg': return one('ui.egg', { own: true });
    case 'stageEventWarn': return one('world.eventWarn', { x: undefined, z: undefined });
    case 'stageEvent': return one('world.event', { x: undefined, z: undefined });
    case 'victory': return one('ui.victory', { x: undefined, z: undefined });
    case 'defeat': return one('ui.defeat', { x: undefined, z: undefined });
    case 'secondWind': return one('ui.secondWind', { x: undefined, z: undefined });
    case 'invalid': return one('ui.invalid', { own: true, x: undefined, z: undefined });
    case 'fx': {
      // Practice stages: whoever reaches Her bows out without a sound; the march is constant and nothing is at stake.
      if (e.s === 'dismissed') return [];
      const f = fxSound(e.s, ctx.towerOf(e.id));
      return one(f.id, { gain: f.gain, n: e.s === 'chain' ? e.v : undefined });
    }
  }
}

/** Left-right position on screen from a world position: the isometric camera puts +x to the right and +z to the left. */
export function panOf(x: number | undefined, z: number | undefined): number {
  if (x === undefined || z === undefined) return 0;
  return Math.max(-0.7, Math.min(0.7, (x - z) / 22));
}
