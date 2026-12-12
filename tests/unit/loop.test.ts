import { describe, expect, it } from 'vitest';
import { FixedStepLoop } from '../../src/sim/loop';

describe('FixedStepLoop', () => {
  it('ровно 60 шагов за секунду при любой частоте кадров', () => {
    for (const fps of [30, 60, 120, 144]) {
      const loop = new FixedStepLoop(1 / 60, 0.25);
      let steps = 0;
      for (let i = 0; i < fps; i++) loop.advance(1 / fps, () => steps++);
      expect(steps).toBeGreaterThanOrEqual(59);
      expect(steps).toBeLessThanOrEqual(60);
    }
  });
  it('клэмпит огромный кадр (вкладка была свернута)', () => {
    const loop = new FixedStepLoop(1 / 60, 0.1);
    let steps = 0;
    loop.advance(10, () => steps++);
    expect(steps).toBe(6);
  });
  it('speed множит время, отрицательный dt игнорируется', () => {
    const loop = new FixedStepLoop(1 / 60, 0.1);
    let steps = 0;
    loop.advance(1 / 60, () => steps++, 4);
    expect(steps).toBe(4);
    loop.advance(-1, () => steps++);
    expect(steps).toBe(4);
  });
  it('alpha в [0,1)', () => {
    const loop = new FixedStepLoop(1 / 60, 0.1);
    const { alpha } = loop.advance(0.025, () => {});
    expect(alpha).toBeGreaterThanOrEqual(0);
    expect(alpha).toBeLessThan(1);
  });
});
