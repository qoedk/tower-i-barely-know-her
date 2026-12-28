import { expect, test } from 'vitest';
import { WORLD_IDS } from '../../src/data/types';
import { chunkOf } from '../../src/render/fx/batch';
import { Geo } from '../../src/render/geo';
import { shadeModel, shadowTint, Sunlight } from '../../src/render/lighting';

test('each campaign island has a restrained tint, independent of the sky', () => {
  for (const id of WORLD_IDS) {
    const tint = shadowTint(id);
    expect(tint, id).toBeDefined();
    for (const amount of tint!) expect(amount).toBeGreaterThan(0);
    expect(Math.max(...tint!)).toBeLessThan(0.4);
  }
  expect(shadowTint('training')).toBeUndefined();
  expect(shadowTint('paradox')).toBeUndefined();
});

test('a gradient darkens the foot and lights the top without moving the model', () => {
  const box = new Geo().box(0, 0, 0, 1, 1, 1, '#888888');
  const { pos, col } = box.raw();
  const original = [...col],
    points = [...pos];
  shadeModel(box, shadowTint('egypt'));
  expect(pos).toEqual(points);
  for (let i = 0; i < pos.length; i += 3) {
    if (pos[i + 1] === 0) expect(col[i]).toBeLessThan(original[i]!);
    else expect(col[i]).toBeGreaterThan(original[i]!);
  }
});

test('a raised roof casts towards +x and -z only on lower surfaces, preserving mesh attributes', () => {
  const sun = new Sunlight(5, 5, shadowTint('egypt')!);
  sun.cast(chunkOf(new Geo().box(1, 1.95, 2, 0.6, 0.05, 0.6, '#999999'), false));
  const top = (x: number, y: number, z: number) => {
    const g = new Geo();
    sun.surface(g, x, y, z, '#999999');
    return g;
  };
  const shaded = top(1.5, 0, 1);
  expect(shaded.count).toBeGreaterThan(6);
  expect(top(1.5, 3, 1).count).toBe(6);
  expect(top(-0.5, 0, 2).count).toBe(6);
  const { col } = shaded.raw();
  expect(Math.min(...col)).toBeLessThan(Math.max(...col) * 0.8);
  shaded.fadeBelow = 0;
  shaded.box(2, -1, 1.5, 1, 1, 1, '#888888');
  expect(shaded.raw().alpha).toHaveLength(shaded.count);
  expect(shaded.raw().col).toHaveLength(shaded.count * 3);
});

test('phone tiers spend fewer vertices on a shadow without losing it', () => {
  const counts = (['low', 'medium', 'high'] as const).map((quality) => {
    const light = new Sunlight(5, 5, shadowTint('japan')!, quality);
    light.cast(chunkOf(new Geo().box(1, 0, 1, 0.55, 0.7, 0.7, '#fffaaa'), false));
    const g = new Geo();
    light.surface(g, 0.5, 0, 0.5, '#999999');
    return g.count;
  });
  expect(counts[0]).toBeGreaterThan(6);
  expect(counts[0]).toBeLessThan(counts[1]!);
  expect(counts[1]).toBeLessThan(counts[2]!);
});
