import { ACHIEVEMENTS } from '../../data/achievements';
import { BONUS_IDS, ROLES, TOWER_IDS } from '../../data/types';
import { BONUS_STAGES } from '../../data/bonus';
import { LESSONS } from '../../data/lessons';
import { WORLD_LIST } from '../../data/worlds';
import { Meta } from '../../meta';
import { MemoryBackend } from '../backend';
import { ImportRunSchema, ProfileSchema, freshProfile, type Profile } from '../schema';

const eggs = new Set(WORLD_LIST.flatMap(w => w.eggs.map(egg => egg.id)));
const achievements = new Set(ACHIEVEMENTS.map(a => a.id));
const codex = new Set([
  ...TOWER_IDS.map(id => 'tower.' + id),
  ...WORLD_LIST.flatMap(w => ['world.' + w.id, 'boss.' + w.boss.id, 'boss.' + w.miniBoss.id,
    ...ROLES.map(role => 'enemy.' + w.id + '.' + role)]),
]);
const lessons = new Set(LESSONS.map(l => l.id));
const parts = new Set(LESSONS.flatMap(l => [l.id + ':2', l.id + ':3']));
const known = (values: string[], allowed: Set<string>): string[] => [...new Set(values.filter(s => allowed.has(s)))];

/** Never encrypt a raw JSON export. Strip unknown properties at every level, including loose local snapshots. */
export function progressText(source: Profile = freshProfile('', '')): string {
  const p = ProfileSchema.parse(source);
  const run = source.run === null ? null : ImportRunSchema.parse(source.run);
  if (source.run?.config.practice || (source.ledger && !p.ledger)) throw new Error('checkpoint');
  for (const id of BONUS_IDS) {
    const record = p.bonus[id];
    if (record) record.eggs = known(record.eggs, new Set(BONUS_STAGES[id].eggs.map(e => e.id)));
  }
  return JSON.stringify({
    version: p.version, xp: p.xp, stars: p.stars, purist: p.purist, cleared: p.cleared, boosts: p.boosts,
    eggs: known(p.eggs, eggs), codex: known(p.codex, codex), achievements: known(p.achievements, achievements),
    endless: p.endless, stats: p.stats, tutorialDone: p.tutorialDone,
    training: { lessons: known(p.training.lessons, lessons), offered: p.training.offered, stars: known(p.training.stars, parts) },
    bonus: p.bonus, last: p.last, run, ledger: p.ledger,
  });
}

/** Reuse the game's full import checks, including map geometry and ledger identity, in a disposable slot.
 * Require a lossless round trip. A future format must never be downgraded by a tolerant local decoder. */
export function openProgress(text: string): Meta {
  const value: unknown = JSON.parse(text);
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('progress');
  const raw = JSON.stringify({ app: 'tower-i-barely-know-her', exported: '', profile: { ...value, name: '', created: '' } });
  const meta = new Meta(new MemoryBackend());
  try {
    if (!meta.importApply(raw, 0) || !meta.profile.peek() || progressText(meta.profile.peek()!) !== text) throw new Error('progress');
    meta.notices.value = [];
    return meta;
  } catch {
    meta.dispose();
    throw new Error('progress');
  }
}
