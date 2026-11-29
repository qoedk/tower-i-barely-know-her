import { TOWER_IDS } from '../../data/types';
import type { Patch, SoundDef, SoundParams } from '../types';
import { BOSS_SOUNDS, ENEMY_SOUNDS } from './enemies';
import { SHARED_TOWER_SOUNDS, TOWER_SOUNDS } from './towers';
import { UI_SOUNDS, WORLD_SOUNDS } from './ui';

/** Every sound effect in the game, by id. The parameter files beside this one hold the definitions. */
export const SOUNDS: Record<string, SoundDef> = { ...TOWER_SOUNDS, ...ENEMY_SOUNDS, ...BOSS_SOUNDS, ...WORLD_SOUNDS, ...SHARED_TOWER_SOUNDS, ...UI_SOUNDS };

export const TOWER_SOUND_KINDS = ['fire', 'impact', 'upgrade', 'power'] as const;

/** Sound ids in Sound Test order: towers in unlock order, then everything else by group. */
export function listSounds(): { id: string; group: string }[] {
  const order = [...TOWER_IDS, 'enemy', 'boss', 'world', 'spell', 'ui'] as string[];
  return Object.entries(SOUNDS)
    .map(([id, d]) => ({ id, group: d.group }))
    .sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
}

export function resolvePatch(def: SoundDef, p: SoundParams): Patch {
  return typeof def.patch === 'function' ? def.patch(p) : def.patch;
}

export type CombatFamily = 'fire' | 'impact' | 'death' | 'other';

/**
 * The sounds that repeat many times a second in a busy wave, by family: tower fire, impacts, enemy deaths, and
 * the rest (footsteps, parries, the coin chime of each kill, the Champion's blows, effects nobody has named). Everything else is a cue:
 * heard once, and meant to be noticed.
 */
export function combatFamily(id: string): CombatFamily | null {
  if (/^tower\.\w+\.fire$/.test(id)) return 'fire';
  if (/^tower\.\w+\.impact$/.test(id)) return 'impact';
  if (/^enemy\.\w+\.death$/.test(id)) return 'death';
  if (id.startsWith('enemy.') || id === 'ui.coin' || id === 'ui.fx' || id === 'champion.hit') return 'other';
  return null;
}
