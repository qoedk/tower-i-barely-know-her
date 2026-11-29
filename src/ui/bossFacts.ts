import { DAMAGE_TABLE } from '../data/economy';
import { ENEMIES } from '../data/enemies';
import { PRACTICE } from '../data/practice/rules';
import type { PracticeBoss } from '../data/practice/bosses';
import type { AbilityDef, Toughness } from '../data/types';
import { t } from '../i18n/en';

/**
 * What the Training Ground's card says about a visiting boss, worked out from the boss's own data: no number here
 * is written twice. Kept apart from the components so that the unit tests can read every card without a browser.
 */
/** Trailing zeros off: 3.5, 5, 0.6. */
const short = (n: number): string => String(Math.round(n * 100) / 100);
const FAMILIES = ['physical', 'elemental', 'arcane'] as const;
type MulRow = { family: string; mul: number };
export const mulLine = (rows: MulRow[]): string => rows.map((r) => t('card.enemy.mul', { family: t(`family.${r.family}`), n: short(r.mul) })).join(t('ui.separator'));
/** One line for one ability, numbers read from the ability's own data. Empty for an ability nobody has written a line for. */
export function abilityLine(a: AbilityDef): string {
  const vars: Record<string, string | number> = {
    every: a.every ?? 0, telegraph: a.telegraph, at: (a.atHp ?? []).map((v) => `${Math.round(v * 100)}%`).join(t('card.boss.and')),
    cycle: short((a.every ?? 0) + a.telegraph + (a.params.duration ?? 0)),
  };
  for (const [k, v] of Object.entries(a.params)) {
    vars[k] = short(v);
    vars[`pct_${k}`] = Math.round(v * 100);
    vars[`less_${k}`] = Math.round((1 - v) * 100);
  }
  const key = `card.boss.ability.${a.type}`, line = t(key, vars);
  return line === key ? '' : line;
}

/** What a visiting boss resists, what hurts it and what it does, as the card and the tests read it. */
export function bossFacts(b: PracticeBoss, toughness: Toughness): {
  health: number; speed: number; resists: string[]; hurts: string; abilities: { type: string; line: string }[]; missing: { type: string; line: string }[];
} {
  const base = ENEMIES[b.kind];
  const rows: MulRow[] = FAMILIES.map((family) => ({ family, mul: DAMAGE_TABLE[family][b.def.defence] as number }));
  return {
    health: base.health * b.def.healthMul * PRACTICE.toughness[toughness] * PRACTICE.boss.health[b.kind],
    speed: base.speed * b.def.speedMul,
    resists: [
      mulLine(rows.filter((r) => r.mul < 1)), t('card.enemy.control', { n: Math.round(base.controlResist * 100) }),
      b.def.immuneFrost ? t('card.boss.frost') : '', b.def.immuneKnockback ? t('card.boss.knockback') : '',
    ].filter(Boolean),
    hurts: mulLine(rows.filter((r) => r.mul > 1)),
    abilities: b.def.abilities.map((a) => ({ type: a.type, line: abilityLine(a) })).filter((a) => a.line),
    missing: b.missing.map((type) => ({ type, line: t(`card.boss.ability.${type}`) })),
  };
}
