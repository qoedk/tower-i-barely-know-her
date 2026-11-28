import type { JSX } from 'preact';
import type { Palette, WorldId } from '../data/types';
import { WORLDS } from '../data/worlds';

/**
 * A small floating-island vignette for the world map and the title, drawn as flat three-tone shapes in the
 * stage's own shading (light top, base left, dark right) and tinted from the world's palette. Locked or
 * unbuilt worlds are drawn in one quiet tone, so only the outline of what is coming shows.
 */

const SILHOUETTE = '#2b2b33';

function mix(hex: string, with_: string, amount: number): string {
  const parse = (h: string): [number, number, number] => {
    const n = parseInt(h.replace('#', '').padEnd(6, '0').slice(0, 6), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const a = parse(hex), b = parse(with_);
  const c = a.map((v, i) => Math.round(v + ((b[i] ?? 0) - v) * amount));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}
const light = (hex: string): string => mix(hex, '#ffffff', 0.35);
const dark = (hex: string): string => mix(hex, '#2b2b33', 0.3);

type Draw = { flat: boolean; out: JSX.Element[]; n: number };
const pts = (list: number[][]): string => list.map((p) => p.join(',')).join(' ');
function poly(d: Draw, points: number[][], fill: string): void {
  d.out.push(<polygon key={d.n++} points={pts(points)} fill={d.flat ? SILHOUETTE : fill} />);
}

/** An isometric box standing on (cx, cy), half-width r, height h. */
function box(d: Draw, cx: number, cy: number, r: number, h: number, colour: string): void {
  const k = r / 2;
  poly(d, [[cx - r, cy], [cx, cy + k], [cx, cy + k - h], [cx - r, cy - h]], colour);
  poly(d, [[cx, cy + k], [cx + r, cy], [cx + r, cy - h], [cx, cy + k - h]], dark(colour));
  poly(d, [[cx - r, cy - h], [cx, cy + k - h], [cx + r, cy - h], [cx, cy - k - h]], light(colour));
}

/** A four-sided roof or spire with its base on (cx, cy). */
function roof(d: Draw, cx: number, cy: number, r: number, h: number, colour: string): void {
  const k = r / 2;
  poly(d, [[cx - r, cy], [cx, cy + k], [cx, cy - h]], colour);
  poly(d, [[cx, cy + k], [cx + r, cy], [cx, cy - h]], dark(colour));
}

/** Her, in each world's dress. Always the tallest thing on the island. */
const MONUMENT: Record<WorldId, (d: Draw, x: number, y: number, p: Palette) => void> = {
  greece(d, x, y, p) {
    box(d, x, y, 20, 5, p.cliff);
    for (const [ox, oy] of [[-12, 0], [0, 6], [12, 0]] as const) box(d, x + ox, y - 5 + oy, 4, 30, p.high);
    box(d, x, y - 35, 20, 5, p.high);
    roof(d, x, y - 40, 20, 12, p.accent);
  },
  egypt(d, x, y, p) {
    box(d, x, y, 14, 6, p.cliff);
    box(d, x, y - 6, 7, 46, p.high);
    roof(d, x, y - 52, 7, 12, p.accent);
    roof(d, x - 30, y + 8, 14, 18, p.cliff);
  },
  aztec(d, x, y, p) {
    box(d, x, y, 24, 9, p.high);
    box(d, x, y - 9, 18, 9, p.high);
    box(d, x, y - 18, 12, 9, p.high);
    box(d, x, y - 27, 7, 12, p.accent);
    roof(d, x, y - 39, 8, 6, p.cliff);
  },
  norse(d, x, y, p) {
    box(d, x, y, 18, 12, p.cliff);
    roof(d, x, y - 12, 20, 22, p.accent);
    box(d, x, y - 26, 6, 10, p.high);
    roof(d, x, y - 36, 8, 18, p.accent);
  },
  china(d, x, y, p) {
    for (let i = 0; i < 3; i++) {
      const r = 14 - i * 3, base = y - i * 17;
      box(d, x, base, r, 10, p.high);
      box(d, x, base - 10, r + 7, 2, p.accent);
      roof(d, x, base - 12, r + 2, 5, p.accent);
    }
    roof(d, x, y - 51, 3, 12, p.cliff);
  },
  japan(d, x, y, p) {
    box(d, x, y, 22, 10, p.cliff);
    box(d, x, y - 10, 15, 11, p.high);
    box(d, x, y - 21, 21, 2, p.accent);
    roof(d, x, y - 23, 15, 6, p.accent);
    box(d, x, y - 27, 9, 10, p.high);
    box(d, x, y - 37, 14, 2, p.accent);
    roof(d, x, y - 39, 12, 10, p.accent);
  },
  kanagawa(d, x, y, p) {
    box(d, x, y, 12, 6, p.cliff);
    box(d, x, y - 6, 7, 34, p.high);
    box(d, x, y - 40, 11, 2, p.accent);
    box(d, x, y - 42, 5, 8, p.accent);
    roof(d, x, y - 50, 8, 8, p.cliff);
  },
};

const FALLBACK: Palette = {
  colors: {}, sky: ['#9CC9D6', '#F4EFE6'], ground: '#EDE6D8', path: '#E0D2B8', high: '#F7F2E8', cliff: '#CFC3AC', water: '#7FB0C0', waterDeep: '#4F8496',
  accent: '#B9795F', enemy: '#56658A', enemyTrim: '#B9795F',
};

export function Island({ world, locked = false, class: cls }: { world: WorldId; locked?: boolean; class?: string }): JSX.Element {
  const p = WORLDS[world]?.palette ?? FALLBACK;
  const flat = locked || !WORLDS[world];
  const d: Draw = { flat, out: [], n: 0 };
  // The rock beneath, tapering to a point; then the top; then what stands on it, back to front.
  poly(d, [[20, 96], [100, 132], [100, 176], [78, 160], [66, 138], [40, 126]], p.cliff);
  poly(d, [[180, 96], [100, 132], [100, 176], [124, 156], [138, 136], [164, 122]], dark(p.cliff));
  poly(d, [[100, 60], [180, 96], [100, 132], [20, 96]], p.ground);
  // Positions on the top face: u runs towards the right corner, v towards the left one.
  const at = (u: number, v: number): number[] => [100 + 80 * (u - v), 60 + 36 * (u + v)];
  const patch = (u0: number, u1: number, v0: number, v1: number, fill: string): void => poly(d, [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], fill);
  const tree = (u: number, v: number, r: number): void => {
    const [x, y] = at(u, v);
    roof(d, x!, y!, r, r * 2.4, mix(p.ground, '#4f7a4a', 0.5));
  };
  if (!flat) {
    patch(0.3, 0.72, 0.78, 1, p.water);
    patch(0.04, 0.7, 0.46, 0.58, p.path);
    patch(0.58, 0.7, 0.26, 0.46, p.path);
    tree(0.14, 0.26, 6);
    tree(0.3, 0.08, 5);
  }
  MONUMENT[world](d, 132, 88, p);
  if (!flat) tree(0.9, 0.66, 6);
  return (
    <svg class={`island ${flat ? 'flat' : ''} ${cls ?? ''}`} viewBox="0 0 200 180" aria-hidden="true" focusable="false">
      {d.out}
    </svg>
  );
}
