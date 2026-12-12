/**
 * Seeded PRNG (mulberry32). Состояние — обычный объект: его можно клонировать,
 * сохранять и сравнивать в тестах. Одинаковый seed + одинаковый ввод = одинаковая игра.
 */
export interface Rng {
  state: number;
}

export function createRng(seed: number): Rng {
  return { state: seed >>> 0 || 0x9e3779b9 };
}

/** Число в [0, 1) */
export function nextFloat(rng: Rng): number {
  rng.state = (rng.state + 0x6d2b79f5) >>> 0;
  let t = rng.state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function range(rng: Rng, min: number, max: number): number {
  return min + (max - min) * nextFloat(rng);
}

export function intRange(rng: Rng, min: number, maxInclusive: number): number {
  return Math.floor(range(rng, min, maxInclusive + 1));
}

export function chance(rng: Rng, p: number): boolean {
  return nextFloat(rng) < p;
}
