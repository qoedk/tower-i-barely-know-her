import { expect, test } from 'vitest';

test('isometric pitch is 35.264 degrees', () => {
  expect((Math.atan(1 / Math.SQRT2) * 180) / Math.PI).toBeCloseTo(35.264, 3);
});
