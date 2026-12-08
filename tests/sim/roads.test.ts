import { describe, expect, test } from 'vitest';
import type { WorldId } from '../../src/data/types';
import { WORLDS } from '../../src/data/worlds';

/**
 * The owner's bar for a road (decision 50): not a big S. Measured from the route's own corner list, so it holds
 * whatever the art looks like. A world joins `HELD` when its map has been built or reworked to the bar.
 */
/**
 * `lines` and `long`: a road that runs beside itself for `lines` tiles on end or more is going back and forth in lines on
 * purpose (the owner's "zig zag across in lines", `.claude/rules/worlds-and-maps.md`, "Real cities"), and may have straights up to `long`.
 */
export const BAR = { corners: 12, straight: 7, apart: 12, beside: 2, run: 3, lines: 8, long: 12 } as const;

/** Worlds whose roads are held to the bar. Each reworked world adds itself here. */
const HELD: WorldId[] = ['venice', 'faroe', 'india', 'atlantis', 'copenhagen', 'barcelona', 'paris', 'vienna', 'budapest', 'milan', 'oslo', 'hamburg', 'strasbourg', 'helsingor', 'tromso', 'capetown'];

export interface RoadShape { corners: number; straight: number; crossings: number; beside: number; length: number }

/** The shape of a road given as corner tiles: every tile it walks, its turns, its longest straight, and where it meets itself. */
export function roadShape(points: readonly (readonly [number, number])[]): RoadShape {
  const tiles: [number, number][] = [];
  let corners = 0, straight = 0, run = 0, last: [number, number] | null = null;
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, az] = points[i]!, [bx, bz] = points[i + 1]!;
    const dir: [number, number] = [Math.sign(bx - ax), Math.sign(bz - az)];
    const len = Math.abs(bx - ax) + Math.abs(bz - az);
    if (last && (last[0] !== dir[0] || last[1] !== dir[1])) { corners++; run = 0; }
    run += len;
    straight = Math.max(straight, run);
    last = dir;
    for (let k = i === 0 ? 0 : 1; k <= len; k++) tiles.push([ax + dir[0] * k, az + dir[1] * k]);
  }
  const seen = new Map<string, number>();
  let crossings = 0;
  for (const [i, t] of tiles.entries()) {
    const key = `${t[0]},${t[1]}`;
    if (seen.has(key) && i - seen.get(key)! >= BAR.apart) crossings++;
    seen.set(key, i);
  }
  // The longest run of tiles that have a later stretch of the same road, far along it, within two tiles.
  let beside = 0, now = 0;
  for (let i = 0; i < tiles.length; i++) {
    let near = false;
    for (let j = i + BAR.apart; j < tiles.length && !near; j++)
      near = Math.max(Math.abs(tiles[i]![0] - tiles[j]![0]), Math.abs(tiles[i]![1] - tiles[j]![1])) <= BAR.beside;
    now = near ? now + 1 : 0;
    beside = Math.max(beside, now);
  }
  return { corners, straight, crossings, beside, length: tiles.length };
}

describe('a road is not a big S (decision 50)', () => {
  test('the measure reads a plain S as plain and a road that doubles back as doubling back', () => {
    const s = roadShape([[1, 12], [16, 12], [16, 7], [5, 7], [5, 2], [20, 2]]);
    expect(s.corners).toBe(4);
    expect(s.straight).toBe(15);
    expect(s.crossings).toBe(0);
    expect(s.beside).toBeLessThan(BAR.run);
    // Out, two tiles down and back: the two legs run side by side.
    const hairpin = roadShape([[0, 0], [10, 0], [10, 2], [0, 2]]);
    expect(hairpin.beside).toBeGreaterThanOrEqual(BAR.run);
    // Back and forth in lines: long straights, but every one of them beside another.
    const lines = roadShape([[0, 0], [12, 0], [12, 2], [0, 2], [0, 4], [12, 4]]);
    expect(lines.straight).toBe(12);
    expect(lines.beside).toBeGreaterThanOrEqual(BAR.lines);
    // A loop that comes back over its own road.
    const loop = roadShape([[0, 3], [8, 3], [8, 0], [4, 0], [4, 6]]);
    expect(loop.crossings).toBe(1);
  });

  for (const id of HELD)
    test(`${id}: at least ${BAR.corners} corners, no straight over ${BAR.straight} tiles, and the road meets itself`, () => {
      const world = WORLDS[id]!;
      for (const [name, points] of Object.entries(world.map.routes)) {
        const shape = roadShape(points);
        expect(shape.corners, `${id}.${name} corners`).toBeGreaterThanOrEqual(BAR.corners);
        const most = shape.beside >= BAR.lines ? BAR.long : BAR.straight;
        expect(shape.straight, `${id}.${name} longest straight (beside itself for ${shape.beside})`).toBeLessThanOrEqual(most);
        expect(shape.crossings > 0 || shape.beside >= BAR.run, `${id}.${name} meets itself (crossings ${shape.crossings}, beside ${shape.beside})`).toBe(true);
      }
    });
});
