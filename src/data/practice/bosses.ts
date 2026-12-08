import { BONUS_LIST } from '../bonus';
import type { BossDef, Palette, StageId } from '../types';
import { WORLD_LIST } from '../worlds';

/**
 * Who can be sent down the Training Ground's road on request (v1.3): every mini-boss and boss of the seven
 * campaign worlds, then the bonus stage's pair. Each keeps its own definition, so it walks, resists and casts
 * exactly as it does at home; its health is the §8.1 baseline for Greece on Medium times the yard's toughness
 * (`PRACTICE.boss.health`), the same rule the marching roles follow.
 *
 * `NEEDS_HOME` lists the abilities that only make sense on the island they come from. They are left out of the
 * definition the yard uses (so nothing half-happens) and named in `missing`, which the boss's card reads out.
 */
export type BossClass = 'miniBoss' | 'boss';

export interface PracticeBoss {
  id: string;
  kind: BossClass;
  /** The stage it comes from: its name for the picker, and its palette for the model. */
  home: StageId;
  palette: Palette;
  /** The definition in force here: its own, less the abilities in `missing`. */
  def: BossDef;
  /** Ability types that need something this island does not have. */
  missing: string[];
}

/**
 * Why an ability stays at home. Kanagawa's Wave and Mont-Saint-Michel's spring tide break over low tide tiles,
 * and the yard has none; the Faroes' witch calls a sea fog, and the yard has no sea; the Drowned Colossus turns
 * the current of the Colonnade, and the yard has no current; the witch's apron lies at the Round Tower's door in
 * Copenhagen, and the yard has no such door; Trencadís calls the fire-run down the Diagonal, and the yard has no
 * Diagonal; the Opera Ghost's curtain falls on one bank of the river, and the yard has
 * neither; the serpent's crossroads is under the dome of Milan's arcade, and the yard's road never meets itself;
 * Störtebeker's plunder is a share of the purse, and the yard's purse is never short.
 */
const NEEDS_HOME: Record<string, true> = { greatWave: true, springTide: true, witchFog: true, riptide: true, apron: true, fireRun: true, curtain: true, crossroads: true, plunder: true };

function entry(def: BossDef, kind: BossClass, home: StageId, palette: Palette): PracticeBoss {
  const missing = def.abilities.filter((a) => NEEDS_HOME[a.type]).map((a) => a.type);
  return { id: def.id, kind, home, palette, def: missing.length ? { ...def, abilities: def.abilities.filter((a) => !NEEDS_HOME[a.type]) } : def, missing };
}

const HOMES = [...WORLD_LIST, ...BONUS_LIST];

export const PRACTICE_BOSSES: PracticeBoss[] = [
  ...HOMES.map((w) => entry(w.miniBoss, 'miniBoss', w.id, w.palette)),
  ...HOMES.map((w) => entry(w.boss, 'boss', w.id, w.palette)),
];

export const practiceBoss = (id: string): PracticeBoss | undefined => PRACTICE_BOSSES.find((b) => b.id === id);
export const practiceBossesOf = (kind: BossClass): PracticeBoss[] => PRACTICE_BOSSES.filter((b) => b.kind === kind);
