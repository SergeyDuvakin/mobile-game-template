import { describe, expect, it } from 'vitest';
import { chance, createRng, intRange, nextFloat, range } from '../../src/sim/rng';

describe('seeded PRNG', () => {
  it('одинаковый seed → одинаковая последовательность', () => {
    const a = createRng(42);
    const b = createRng(42);
    const sa = Array.from({ length: 100 }, () => nextFloat(a));
    const sb = Array.from({ length: 100 }, () => nextFloat(b));
    expect(sa).toEqual(sb);
  });
  it('разные seed → разные последовательности', () => {
    expect(nextFloat(createRng(1))).not.toBe(nextFloat(createRng(2)));
  });
  it('значения в границах', () => {
    const r = createRng(7);
    for (let i = 0; i < 2000; i++) {
      const f = nextFloat(r);
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThan(1);
      const v = range(r, -5, 5);
      expect(v).toBeGreaterThanOrEqual(-5);
      expect(v).toBeLessThan(5);
      const n = intRange(r, 1, 6);
      expect(Number.isInteger(n) && n >= 1 && n <= 6).toBe(true);
    }
    expect(chance(r, 0)).toBe(false);
    expect(chance(r, 1)).toBe(true);
  });
  it('seed 0 не залипает', () => {
    const r = createRng(0);
    expect(new Set(Array.from({ length: 10 }, () => nextFloat(r))).size).toBe(10);
  });
});
