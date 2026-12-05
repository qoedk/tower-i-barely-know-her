import { describe, expect, test } from 'vitest';
import type { UnitKind } from '../../src/data/types';
import {
  BELL_STATES, bellLends, cellKey, checkBell, checkBellRules, checkMatrix, checkText, runBell, runMatrix, type Finding,
} from '../../tools/qa/checks';
import { runCell, STATES, statsAt, TOWER_IDS } from '../../tools/qa/harness';
import { paperWards } from '../../tools/qa/towers';

// The tower QA matrix (decision 34), locked in: a fast subset of `bun run qa:towers`. Every tower at every tier
// and with each power faces a Soldier (no defence), a Shieldbearer (Armour) and a Flyer (Ward, in the air) on the
// Training Ground, and every measurement is held to the tower's own data: see tools/qa/checks.ts for the list.
// The full matrix (seven enemies, every Bell state) is `bun run qa:towers`, which writes docs/qa/towers.md.
const KINDS: UnitKind[] = ['soldier', 'shieldbearer', 'flyer'];
const fails = (list: Finding[]): string[] => list.filter((x) => x.level === 'FAIL').map((x) => `${x.where}: ${x.what} (expected ${x.expected}, measured ${x.actual})`);

describe('every tower × tier × power against a Soldier, a Shieldbearer and a Flyer', () => {
  // The real parade (kills, sweeps) is played against the Soldier only: it doubles a cell's cost.
  const matrix = runMatrix({ kinds: KINDS, real: ['soldier'] });

  test('every cell ran', () => {
    expect(matrix.size).toBe(TOWER_IDS.length * STATES.length * KINDS.length);
  });

  test('each does what its data and description say, each tier is at least as good as the one below, nothing is unexplained', () => {
    expect(fails(checkMatrix(matrix))).toEqual([]);
  });

  test.each(TOWER_IDS.filter((id) => id !== 'bell'))('%s: damage never falls from one tier to the next, and the range grows 3%% a tier', (id) => {
    for (const kind of KINDS) {
      let was = -1, range = 0;
      for (const st of STATES.slice(0, 5)) {
        const m = matrix.get(cellKey(id, st.label, kind))!.sponge;
        expect(m.damage, `${id} ${st.label} vs ${kind}`).toBeGreaterThanOrEqual(was * 0.97);
        expect(m.range).toBeGreaterThan(range);
        const s = statsAt(id, st.tier);
        expect(m.range).toBeCloseTo(s.range! * (1 + 0.03 * st.tier), 9);
        was = m.damage;
        range = m.range;
      }
    }
  });

  test('the harness can see a fault: a cell measured against the wrong tier fails its checks', () => {
    // Tier 1 Archer numbers filed as tier 2: the second arrow is missing and the range is short.
    const wrong = new Map(matrix);
    const key = cellKey('archer', 'T2', 'soldier');
    const t1 = runCell({ tower: 'archer', tier: 1, power: null, kind: 'soldier' });
    wrong.set(key, { sponge: { ...t1, setup: { ...t1.setup, tier: 2 } }, real: null });
    const found = fails(checkMatrix(wrong)).filter((x) => x.startsWith(key));
    expect(found.some((x) => x.includes('effective range'))).toBe(true);
    expect(found.some((x) => x.includes('arrows per shot'))).toBe(true);
  });
});

describe('every tower beside a Bell Tower at Bell tier 0 and tier 4', () => {
  const bells = BELL_STATES.filter((b) => b.label === 'Bell T0' || b.label === 'Bell T4');
  const rows = runBell({ bells });

  test('the uplift is what the Bell’s data says, for every tower, tier and power', () => {
    expect(rows.length).toBe(9 * STATES.length * bells.length);
    expect(fails(checkBell(rows))).toEqual([]);
    for (const r of rows) {
      const lend = bellLends(bells.find((b) => b.label === r.bell)!);
      const own = r.tower === 'hourglass' && r.label === 'T4+B' ? 0.15 : 0;
      expect(r.rate, `${r.tower} ${r.label} + ${r.bell}`).toBeCloseTo((1 + Math.max(own, lend.rate)) / (1 + own), 9);
      expect(r.range).toBeCloseTo(1 + lend.range, 9);
      expect(r.damage).toBeGreaterThanOrEqual(0.9);
    }
  });

  test('two Bells do not stack, one out of reach lends nothing, a sold, silenced or frozen one stops; takings follow the data', () => {
    const rules = checkBellRules(['archer', 'sun', 'tide']);
    expect(fails(rules.findings)).toEqual([]);
  });
});

describe('the words', () => {
  test('every number in a tower description is one the data holds', () => {
    expect(fails(checkText())).toEqual([]);
  });
});

describe('Paper Wards by the number of lofts', () => {
  test('2, 3, 4, 5 great cranes at 30 a second each', () => {
    expect([1, 2, 3, 4].map((n) => paperWards(n)).map((w) => [w.cranes, Math.round(w.dps)])).toEqual([[2, 60], [3, 90], [4, 120], [5, 150]]);
  });
});
