// The performance budgets of docs/BRIEF.md §4.3 and §22.7, and the pure pass/fail logic of the perf check.

export const BUDGETS = {
  /** 60 fps. */
  frameMs: 1000 / 60,
  drawCalls: 150,
  /** Memory may not grow by more than this share over the session. */
  heapGrowth: 0.1,
  /** Initial JavaScript, gzipped, in bytes. */
  initialJsGzip: 600 * 1024,
  /** The complete offline shell is a conservative upper bound for play before music. */
  firstLoad: 5 * 1024 * 1024,
  /** The stress scene. */
  enemies: 150,
  towers: 40,
};

export const GATES = ['frame', 'draws', 'heap', 'size'] as const;
export type Gate = (typeof GATES)[number];

export interface Row { gate: Gate; name: string; measured: string; budget: string; pass: boolean; note?: string }

export interface Measured {
  frameMsMean: number; frameMsP95: number; drawCallsMax: number; heapStart: number | null; heapEnd: number | null;
  initialJsGzip: number | null; firstLoad: number | null;
}

const kb = (bytes: number): string => `${(bytes / 1024).toFixed(0)} KiB`;
const mb = (bytes: number): string => `${(bytes / 1024 / 1024).toFixed(2)} MiB`;

export function judgeSize(m: Pick<Measured, 'initialJsGzip' | 'firstLoad'>): Row[] {
  const rows: Row[] = [];
  if (m.initialJsGzip !== null) rows.push({ gate: 'size', name: 'Initial JavaScript (gzip)', measured: kb(m.initialJsGzip), budget: kb(BUDGETS.initialJsGzip), pass: m.initialJsGzip <= BUDGETS.initialJsGzip });
  if (m.firstLoad !== null) rows.push({ gate: 'size', name: 'Offline shell before music', measured: mb(m.firstLoad), budget: mb(BUDGETS.firstLoad), pass: m.firstLoad <= BUDGETS.firstLoad });
  return rows;
}

/** Turn measurements into table rows. `frameBudgetMs` is overridable because software GL cannot reach 60 fps. */
export function judge(m: Measured, frameBudgetMs = BUDGETS.frameMs): Row[] {
  const rows: Row[] = [
    { gate: 'frame', name: 'Mean frame time', measured: `${m.frameMsMean.toFixed(1)} ms (${(1000 / m.frameMsMean).toFixed(0)} fps)`, budget: `${frameBudgetMs.toFixed(1)} ms`, pass: m.frameMsMean <= frameBudgetMs },
    { gate: 'frame', name: '95th percentile frame time', measured: `${m.frameMsP95.toFixed(1)} ms`, budget: `${(frameBudgetMs * 2).toFixed(1)} ms`, pass: m.frameMsP95 <= frameBudgetMs * 2 },
    { gate: 'draws', name: 'Draw calls (peak)', measured: String(m.drawCallsMax), budget: String(BUDGETS.drawCalls), pass: m.drawCallsMax <= BUDGETS.drawCalls },
  ];
  if (m.heapStart !== null && m.heapEnd !== null) {
    const growth = m.heapEnd / m.heapStart - 1;
    rows.push({ gate: 'heap', name: 'Heap growth over the run', measured: `${(growth * 100).toFixed(1)}% (${mb(m.heapStart)} to ${mb(m.heapEnd)})`, budget: `${BUDGETS.heapGrowth * 100}%`, pass: growth <= BUDGETS.heapGrowth });
  }
  rows.push(...judgeSize(m));
  return rows;
}

/** A fixed-width table, plus whether any row that belongs to a gated group failed. */
export function renderTable(rows: Row[], gated: readonly Gate[]): { text: string; failed: boolean } {
  const head = ['Check', 'Measured', 'Budget', 'Result'];
  const body = rows.map((r) => [r.name, r.measured, r.budget, `${r.pass ? 'PASS' : 'FAIL'}${gated.includes(r.gate) ? '' : ' (not gated)'}`]);
  const widths = head.map((h, i) => Math.max(h.length, ...body.map((b) => b[i]!.length)));
  const line = (cells: string[]): string => cells.map((c, i) => c.padEnd(widths[i]!)).join('  ').trimEnd();
  return {
    text: [line(head), line(widths.map((w) => '-'.repeat(w))), ...body.map(line)].join('\n'),
    failed: rows.some((r) => !r.pass && gated.includes(r.gate)),
  };
}

export function percentile(values: number[], p: number): number {
  if (!values.length) return NaN;
  const v = [...values].sort((a, b) => a - b);
  return v[Math.min(v.length - 1, Math.floor(p * v.length))]!;
}
