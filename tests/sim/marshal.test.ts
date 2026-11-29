import { describe, expect, test } from 'vitest';
import { MARSHAL } from '../../src/data/marshal';
import { TOWERS } from '../../src/data/towers';
import { TARGETING, TOWER_IDS, type TowerId } from '../../src/data/types';
import { planMarshal, type MarshalTower } from '../../src/sim/marshal';
import { Rng } from '../../src/sim/rng';

const aims = (def: TowerId): boolean => !MARSHAL.aimless.includes(def);
/** Towers in a line: the first is nearest Her. */
const line = (...defs: TowerId[]): MarshalTower[] => defs.map((def, i) => ({ id: i + 1, def, toHer: 1 + i }));
const modesOf = (towers: MarshalTower[]): string[] => {
  const plan = planMarshal(towers);
  return towers.map((t) => plan.modes.get(t.id)!);
};

describe('the Marshal (decision 35)', () => {
  test('the table is data: every tower has a role, every role a full list of the modes the plan deals out', () => {
    for (const id of TOWER_IDS) expect(MARSHAL.prefer[MARSHAL.role[id]]).toBeDefined();
    for (const list of Object.values(MARSHAL.prefer)) expect([...list].sort()).toEqual([...MARSHAL.modes].sort());
    for (const m of [...MARSHAL.modes, ...MARSHAL.guard, MARSHAL.idle, MARSHAL.watch]) expect(TARGETING).toContain(m);
    // The towers the plan sets aside are exactly those that do not aim at one enemy.
    expect(MARSHAL.aimless).toEqual(['frost', 'bell', 'tide']);
  });

  test('roles decide when there is room: control holds the front, heavy hitters take the strongest, cranes the fastest', () => {
    expect(modesOf(line('hourglass'))).toEqual(['first']);
    expect(modesOf(line('sun'))).toEqual(['strongest']);
    expect(modesOf(line('arcane'))).toEqual(['strongest']);
    expect(modesOf(line('catapult'))).toEqual(['first']);
    expect(modesOf(line('archer'))).toEqual(['first']);
    expect(modesOf(line('crane'))).toEqual(['fastest']);
  });

  test('the tower nearest Her finishes leaks; quick single shots split between First and Last', () => {
    expect(modesOf(line('archer', 'archer'))).toEqual(['last', 'first']);
    // Nearest Her that can hit the air is on watch for Runners and Flyers; the next guard takes Last.
    const plan = modesOf(line('archer', 'archer', 'archer', 'archer', 'archer'));
    expect(plan[0]).toBe('fastest');
    expect(plan[1]).toBe('last');
    expect(plan[4]).toBe('first');
    expect(plan.filter((m) => m === 'first').length).toBe(2);
    // A Catapult cannot hit the air, so the watch goes to the nearest tower that can.
    const mixed = modesOf(line('catapult', 'sun', 'archer', 'catapult'));
    expect(mixed[0]).toBe('last');
    expect(mixed[1]).toBe('fastest');
  });

  test('towers that never aim are set to First and left out of the spread', () => {
    const towers = line('frost', 'bell', 'tide', 'archer', 'archer');
    const plan = planMarshal(towers);
    expect(plan.aimless).toBe(3);
    expect(towers.slice(0, 3).map((t) => plan.modes.get(t.id))).toEqual(['first', 'first', 'first']);
    expect(Object.values(plan.counts).reduce((a, b) => a + b, 0)).toBe(2);
    expect(new Set(towers.slice(3).map((t) => plan.modes.get(t.id))).size).toBe(2);
    expect(planMarshal([]).modes.size).toBe(0);
  });

  test('the plan in the owner\'s words: a spread such as "5 First, 4 Last, 3 Strongest, 3 Fastest"', () => {
    const towers = line('archer', 'crane', 'archer', 'sun', 'catapult', 'archer', 'storm', 'arcane', 'archer', 'hourglass', 'catapult', 'sun', 'archer', 'storm', 'archer');
    const { counts } = planMarshal(towers);
    expect(counts.first! + counts.last! + counts.strongest! + counts.fastest!).toBe(15);
    for (const m of MARSHAL.modes) expect(counts[m]).toBeGreaterThanOrEqual(2);
    expect(Math.max(...Object.values(counts))).toBeLessThanOrEqual(Math.ceil(15 / 4) + MARSHAL.slack);
  });

  test('even spread, for 2,000 random selections: never all on one mode, none unused from six, none overfull', () => {
    const rng = new Rng(35);
    for (let round = 0; round < 2000; round++) {
      const n = 1 + Math.floor(rng.next() * 24);
      // Some rounds are all one kind, which is the hardest case for a plan built on roles.
      const only = round % 5 === 0 ? TOWER_IDS[Math.floor(rng.next() * TOWER_IDS.length)]! : null;
      const towers: MarshalTower[] = Array.from({ length: n }, (_, i) => ({
        id: i + 1, def: only ?? TOWER_IDS[Math.floor(rng.next() * TOWER_IDS.length)]!, toHer: Math.round(rng.next() * 12 * 4) / 4,
      }));
      const plan = planMarshal(towers);
      const aiming = towers.filter((t) => aims(t.def));
      expect(plan.modes.size).toBe(n);
      expect(plan.aimless).toBe(n - aiming.length);
      for (const t of towers) expect(aims(t.def) ? MARSHAL.modes : [MARSHAL.idle]).toContain(plan.modes.get(t.id));
      const counts: Record<string, number> = {};
      for (const t of aiming) counts[plan.modes.get(t.id)!] = (counts[plan.modes.get(t.id)!] ?? 0) + 1;
      for (const m of MARSHAL.modes) expect(plan.counts[m]).toBe(counts[m] ?? 0);
      const used = Object.keys(counts).length, k = aiming.length;
      if (k >= 2) expect(used).toBeGreaterThanOrEqual(2);
      if (k >= MARSHAL.fullSpreadFrom) expect(used).toBe(MARSHAL.modes.length);
      if (k > 0) expect(Math.max(...Object.values(counts))).toBeLessThanOrEqual(Math.ceil(k / MARSHAL.modes.length) + (k >= MARSHAL.fullSpreadFrom ? MARSHAL.slack : 0));
      if (k >= MARSHAL.fullSpreadFrom) expect(Math.max(...Object.values(counts)) - Math.min(...Object.values(counts))).toBeLessThanOrEqual(MARSHAL.slack + 1);
      // From three aiming towers, one that can hit the air (if any can) watches for the fastest.
      if (k >= MARSHAL.watchFrom && aiming.some((t) => TOWERS[t.def].hitsAir))
        expect(aiming.some((t) => TOWERS[t.def].hitsAir && plan.modes.get(t.id) === MARSHAL.watch)).toBe(true);
      // Deterministic and explainable: the order the towers are given in changes nothing, and a second go changes nothing.
      const shuffled = [...towers].sort((a, b) => ((a.id * 7919 + round) % 13) - ((b.id * 7919 + round) % 13));
      expect([...planMarshal(shuffled).modes].sort((a, b) => a[0] - b[0])).toEqual([...plan.modes].sort((a, b) => a[0] - b[0]));
      expect([...planMarshal(towers).modes]).toEqual([...plan.modes]);
    }
  }, 60_000);
});
