// npm run qa:towers: the whole tower matrix (decision 34), written to docs/qa/towers.md and docs/qa/towers.json.
//
//   npm run qa:towers                 every tower × tier × power × enemy, the Bell beside each tower, the texts
//   npm run qa:towers -- --no-write   print the findings only
//   npm run qa:towers -- --tower sun  one tower (nothing is written)
//
// Exits 1 if any check FAILS. SUSPICIOUS cells are for a person to read; they do not fail the run.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ENEMIES } from '../../src/data/enemies';
import { TOWERS } from '../../src/data/towers';
import type { TowerId } from '../../src/data/types';
import { t as tr } from '../../src/i18n/en';
import { Sim } from '../../src/sim/sim';
import { greatCranes } from '../../src/sim/towers/crane';
import {
  BELL_STATES, bellLends, cellKey, checkBell, checkBellRules, checkMatrix, checkText, runBell, runMatrix,
  type BellRow, type Cell, type Finding, type Matrix,
} from './checks';
import { KINDS, ordinary, PARADE, SECONDS, SITE, STATES, TOWER_IDS, YARD, type Metrics, type StatusName } from './harness';

const arg = (name: string): string | undefined => { const i = process.argv.indexOf(`--${name}`); return i >= 0 ? process.argv[i + 1] : undefined; };
const n = (v: number, d = 0): string => (Math.abs(v) >= 1e5 ? v.toExponential(1) : v.toFixed(d).replace(/\.0+$/, ''));

/** Paper Wards with one to four lofts: great cranes circling Her and what they deal to one enemy beside Her. */
export function paperWards(lofts: number): { cranes: number; dps: number } {
  const sim = new Sim(
    { world: 'training', difficulty: 'medium', seed: 1, boosts: {}, towers: TOWER_IDS, spells: [], champion: false, autoStart: false, endless: false, practice: { roles: [], toughness: 'normal' } },
    { world: YARD },
  );
  for (const at of [SITE.one, ...SITE.bell[1], { x: 6, z: 10 }].slice(0, lofts)) {
    sim.apply({ type: 'PlaceTower', tower: 'crane', x: at.x, z: at.z });
    const t = sim.towers[sim.towers.length - 1]!;
    for (let i = 0; i < 4; i++) sim.apply({ type: 'Upgrade', id: t.id });
    sim.apply({ type: 'ChoosePower', id: t.id, choice: 'alwaysOn' });
  }
  const e = sim.spawnEnemy('soldier', 0, sim.map.routes[0]!.length - 1);
  e.hp = e.maxHp = PARADE.spongeHealth;
  e.baseSpeed = 0;
  const seconds = 6;
  for (let i = 0; i < seconds * 60; i++) sim.step();
  return { cranes: greatCranes(sim), dps: (e.maxHp - e.hp) / seconds };
}

function statuses(m: Metrics): string {
  const out: string[] = [];
  for (const [name, s] of Object.entries(m.status) as [StatusName, Metrics['status'][StatusName]][]) {
    if (s.n === 0) continue;
    if (name === 'knockback') out.push(`pushed back ${n(s.strength, 2)} at most (${n(s.seconds, 1)} tiles in all)`);
    else if (name === 'slow') out.push(`slow ${n(s.strength * 100)}% (${Object.entries(m.slowBy).map(([k, v]) => `${k} ${n(v.pct * 100)}% ${v.duration < 0.1 ? 'held' : `${n(v.duration, 1)} s`}`).join(', ')}), ${n(s.seconds, 1)} s each`);
    else {
      const strength = name === 'burn' || name === 'bleed' ? ` ${n(s.strength)}/s` : name === 'mark' || name === 'amplify' ? ` ×${n(s.strength, 2)}` : name === 'hex' || name === 'chill' ? ` ${n(s.strength * 100)}%` : '';
      out.push(`${name}${strength} for ${s.duration < 0.2 ? 'as long as in range' : `${n(s.duration, 2)} s`}, ${n(s.seconds, 1)} s each${name === 'sunder' && m.sunderWard ? ' (Ward too)' : ''}`);
    }
  }
  return out.join('; ') || '-';
}

const NOTE_FX = ['chain', 'fragment', 'beamSplit', 'orbHit', 'rewind', 'secondWave', 'zap', 'arrowstormHit', 'verdictBolt', 'supernovaHit', 'unmade', 'hexBurst', 'toll', 'craneHit', 'mountainfall', 'tsunami', 'yesterday', 'murmuration', 'absoluteZero', 'grandPeal'];
function notes(c: Cell): string {
  const m = c.sponge, out: string[] = [];
  const fx = NOTE_FX.filter((k) => m.fx[k]).map((k) => `${k} ${m.fx[k]}${k === 'chain' ? ` (longest ${(m.fxMaxV.chain ?? 0) + 1})` : ''}`);
  if (fx.length) out.push(fx.join(', '));
  for (const [k, z] of Object.entries(m.zones)) if (k !== 'boulder') out.push(`${k} zone ×${z.n}: ${n(z.duration, 1)} s, slow ${n(z.slow * 100)}%, ${n(z.dps)}/s`);
  if (m.rolled) out.push(`boulder rolled ${n(m.rolled, 1)} tiles`);
  if (m.flat > 0) out.push(`${n(m.flat)} health taken outright`);
  if (c.real && c.real.swept) out.push(`${c.real.swept} swept away`);
  if (c.real && (c.real.fx.hexBurst ?? 0) > 0) out.push(`${c.real.fx.hexBurst} Hex bursts`);
  return out.join('; ') || '-';
}

const line = (x: Finding): string => `- **${x.where}**: ${x.what}${x.expected !== undefined ? `. Expected ${x.expected}, measured ${x.actual}` : ''}.`;

function render(matrix: Matrix, bell: BellRow[], rules: string[], findings: { matrix: Finding[]; bell: Finding[]; text: Finding[] }): string {
  const all = [...findings.matrix, ...findings.bell, ...findings.text];
  const fails = all.filter((x) => x.level === 'FAIL'), odd = all.filter((x) => x.level === 'SUSPICIOUS');
  const L: string[] = [];
  L.push('# Tower QA matrix', '');
  L.push('Generated by `npm run qa:towers` (`tools/qa/`). Do not edit by hand: change the towers and run it again.');
  L.push('What was found and fixed when this was first run is in [README.md](README.md).', '');
  L.push('## How it is measured', '');
  L.push(`- **Stage.** The Training Ground map under the practice rules (no lives, a bottomless purse), with the harness marching the parade itself so that every cell sees the same enemies at the same ticks. A 1×1 tower stands at (${SITE.one.x}, ${SITE.one.z}), one tile from the front stretch; a 2×2 tower at (${SITE.wide.x}, ${SITE.wide.z}), 1.5 from the front stretch and 2.5 from the middle pass. Neither site is high ground or beside water.`);
  L.push(`- **Parade.** ${PARADE.roles} of one role ${PARADE.gap} s apart, or ${PARADE.bodies} mini-boss or boss "as a body" (no abilities, no defence), for ${SECONDS} s.`);
  L.push(`- **Two parades per cell.** *Sponge*: everybody has ${n(PARADE.spongeHealth)} health and cannot die, which measures what the tower puts out (damage, shots, statuses, pushes). *Real*: Training Ground health (Greece, wave 1), which measures kills, sweeps and who reaches Her.`);
  L.push('- **ACTIVE powers** are cast once by the harness as the player would: when the head of the parade has passed the tower (aimed powers at the parade). ALWAYS-ON powers need nothing.');
  L.push('- **Coins.** A practice stage pays nothing, so "bounty" is what the kills would have paid on Medium in Greece; Bell takings are measured in one campaign-rules wave on the same map.');
  L.push('- **Checks.** Every cell: range is the data value × (1 + 3% a tier); the first shot comes as the first enemy enters that range; the attack interval is the data value over the rate; every hit value is one the data explains (amount × §6.5 table × the statuses the tower itself causes); ground-only towers leave Flyers untouched; nothing is NaN. Every tier: each stat the data sets shows up with that value (damage, statuses with strength and duration, chain length, fragments, pierce, pushback and so on), no tier deals less than the one below, and every step changes something. Every power: what its description promises, with the numbers in the data. Texts: every number in a description is one the data holds.', '');
  L.push('## Result', '');
  L.push(`${matrix.size} cells (10 towers × 7 states × 7 enemies), each played twice; ${bell.length} Bell pairings (9 towers × 7 states × 7 Bell states); 30 descriptions.`, '');
  L.push(`**${fails.length} FAILURES, ${odd.length} SUSPICIOUS.**`, '');
  L.push('### Failures', '', ...(fails.length ? fails.map(line) : ['None.']), '');
  L.push('### Suspicious (for a person to judge; none of these fails the run)', '', ...(odd.length ? odd.map(line) : ['None.']), '');
  L.push('### Descriptions against the data', '', ...(findings.text.length ? findings.text.map(line) : ['Every number quoted in the 30 upgrade and superpower descriptions (`src/i18n`) is one the data holds for that step.']), '');

  L.push('## The matrix', '');
  L.push('Damage, hits and shots are from the sponge parade; kills and "reached Her" from the real one. "Rate" is the attack-rate multiplier, "every" the shortest time between two attacks.', '');
  for (const tower of [...new Set([...matrix.values()].map((c) => c.sponge.setup.tower))]) {
    const def = TOWERS[tower];
    L.push(`### ${tr(`tower.${tower}.name`)}`, '');
    L.push(`${def.family}${def.element ? ` (${def.element})` : ''}, ${def.hitsAir ? 'ground and air' : 'ground only'}, ${def.footprint}×${def.footprint}.`, '');
    L.push('| State | Enemy | Damage | a second | Hits | Shots | Every (s) | Range | Rate | Statuses applied | Kills | Reached Her | Bounty | Favour | Power uses | Seen |');
    L.push('|---|---|---:|---:|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|---:|---|');
    for (const st of STATES)
      for (const kind of KINDS) {
        const c = matrix.get(cellKey(tower, st.label, kind));
        if (!c) continue;
        const m = c.sponge, r = c.real;
        L.push(`| ${st.label} | ${kind} | ${n(m.damage)} | ${n(m.dps, 1)} | ${m.hits} | ${m.fires} | ${m.fireGap ? n(m.fireGap, 2) : '-'} | ${n(m.range, 2)} | ${n(m.rateMax, 2)} | ${statuses(m)} | ${r ? `${r.kills}/${r.enemies}` : '-'} | ${r ? r.reachedHer : '-'} | ${r ? n(r.bounty) : '-'} | ${r ? n(r.favour, 1) : '-'} | ${m.powerUses} | ${notes(c)} |`);
      }
    L.push('');
  }

  L.push('## Bell', '');
  L.push('Each of the other nine towers, at every tier and power, with one Bell Tower beside it at every Bell tier and power, against the Soldier sponge parade, compared with the same cell without the Bell. A Bell with Grand Peal casts it once, as the head of the parade passes.', '');
  L.push('What the Bell\'s data says it lends:', '');
  L.push('| Bell | Attack rate | Range | Damage | Toll | Coins a wave |', '|---|---:|---:|---:|---|---:|');
  for (const b of BELL_STATES) { const l = bellLends(b); L.push(`| ${b.label.replace('Bell ', '')} | ×${n(1 + l.rate, 2)}${b.power === 'active' ? ' (×2 more for 8 s on casting)' : ''} | ×${n(1 + l.range, 2)} | ×${n(1 + l.damage, 2)} | ${l.toll ? 'every 12 s' : '-'} | ${l.coins} |`); }
  L.push('', 'Measured. Each cell is `rate × / range × / damage ×` against the same tower without a Bell; rate and range are what the sim reports (and are checked to equal the table above exactly), damage is hits and beams over the whole parade.', '');
  L.push(`| Tower | State | ${BELL_STATES.map((b) => b.label).join(' | ')} |`, `|---|---|${BELL_STATES.map(() => '---').join('|')}|`);
  const by = new Map<string, BellRow[]>();
  for (const r of bell) { const k = `${r.tower}|${r.label}`; by.set(k, [...(by.get(k) ?? []), r]); }
  for (const [k, rows] of by) {
    const [tower, label] = k.split('|');
    L.push(`| ${tower} | ${label} | ${BELL_STATES.map((b) => { const r = rows.find((x) => x.bell === b.label); return r ? `${n(r.rate, 2)} / ${n(r.range, 2)} / ${n(r.damage, 2)}` : '-'; }).join(' | ')} |`);
  }
  L.push('', '### Bell rules', '', ...rules.map((x) => `- ${x}`), '');
  L.push('- ACTIVE cooldowns tick once a tick beside any Bell and twice a tick during a Grand Peal, for every tower with an ACTIVE power (checked in each `T4+A + Bell T4+A` pairing); the Bell\'s aura itself does not shorten cooldowns (§7.7 does not say it should). An Hourglass with Slow Hour adds its own 15% to rate and cooldowns; beside a Bell the stronger of the two rates applies, they never add.');
  L.push('- Burn and Bleed are not raised by Harmony\'s +15% damage: they are dealt by the enemy\'s own status, not by a tower (see the README, recommendations).', '');
  L.push('### Bell findings', '', ...(findings.bell.length ? findings.bell.map(line) : ['None.']), '');

  L.push('## Paper Wards with several lofts', '');
  L.push('Great cranes circling Her and the damage they share among enemies within the radius, by the number of Crane Lofts holding the power (measured on one enemy standing beside Her). Before decision 34 every loft brought its own 60 a second (60, 120, 180, 240) while the view always drew two cranes.', '');
  L.push('| Lofts with Paper Wards | Great cranes | Damage a second | Before |', '|---:|---:|---:|---:|');
  for (let i = 1; i <= 4; i++) { const w = paperWards(i); L.push(`| ${i} | ${w.cranes} | ${n(w.dps, 1)} | ${60 * i} |`); }
  L.push('');
  return L.join('\n');
}

function summary(m: Metrics): Record<string, unknown> {
  return {
    damage: +m.damage.toFixed(2), ordinary: +ordinary(m).toFixed(2), dps: +m.dps.toFixed(2), flat: +m.flat.toFixed(2), continuous: +m.continuous.toFixed(2), hits: m.hits,
    hitValues: m.hitValues, shots: m.fires, every: +m.fireGap.toFixed(3), range: +m.range.toFixed(4), rate: m.rate, rateMax: m.rateMax, firstReach: +m.firstReach.toFixed(3),
    status: Object.fromEntries(Object.entries(m.status).filter(([, s]) => s.n > 0).map(([k, s]) => [k, { n: s.n, strength: +s.strength.toFixed(3), duration: +s.duration.toFixed(3), seconds: +s.seconds.toFixed(2) }])),
    slowBy: m.slowBy, zones: m.zones, fx: m.fx, kills: m.kills, swept: m.swept, reachedHer: m.reachedHer, bounty: m.bounty, favour: m.favour, powerUses: m.powerUses, cooldown: m.cooldown,
  };
}

function main(): void {
  const only = arg('tower') as TowerId | undefined;
  if (only && !TOWERS[only]) throw new Error(`unknown tower ${only}`);
  const write = !process.argv.includes('--no-write') && !only;
  const t0 = performance.now();
  const matrix = runMatrix({ towers: only ? [only] : undefined });
  const bell = runBell({ towers: only ? (only === 'bell' ? [] : [only]) : undefined });
  const rules = checkBellRules(only ? (only === 'bell' ? [] : [only]) : undefined);
  const findings = { matrix: checkMatrix(matrix), bell: [...checkBell(bell), ...rules.findings], text: checkText() };
  const all = [...findings.matrix, ...findings.bell, ...findings.text];
  for (const x of all) console.log(`${x.level.padEnd(10)} ${x.where}: ${x.what}${x.expected !== undefined ? ` (expected ${x.expected}, measured ${x.actual})` : ''}`);
  const fails = all.filter((x) => x.level === 'FAIL').length;
  console.log(`${matrix.size} cells × 2 parades, ${bell.length} Bell pairings, ${Object.keys(ENEMIES).length} enemy kinds: ${fails} failures, ${all.length - fails} suspicious, in ${((performance.now() - t0) / 1000).toFixed(1)} s.`);
  if (write) {
    const dir = resolve('docs/qa');
    mkdirSync(dir, { recursive: true });
    writeFileSync(resolve(dir, 'towers.md'), render(matrix, bell, rules.lines, findings));
    const json = {
      seconds: SECONDS, parade: PARADE, findings: all,
      cells: [...matrix.entries()].map(([key, c]) => ({ key, sponge: summary(c.sponge), real: c.real ? summary(c.real) : null })),
      bell: bell.map((r) => ({ tower: r.tower, state: r.label, bell: r.bell, rate: r.rate, range: +r.range.toFixed(4), damage: +r.damage.toFixed(4), with: summary(r.with) })),
    };
    writeFileSync(resolve(dir, 'towers.json'), JSON.stringify(json));
    console.log('wrote docs/qa/towers.md and docs/qa/towers.json');
  }
  process.exit(fails ? 1 : 0);
}

if (process.argv[1]?.endsWith('towers.ts')) main();
