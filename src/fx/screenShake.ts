import { createRng, nextFloat, type Rng } from '../sim/rng';

/**
 * Затухающая тряска камеры (модель «trauma»: смещение ∝ trauma²).
 * Смещение округляйте до целых пикселей при рендере — пиксельная сетка не плывёт.
 */
export class ScreenShake {
  trauma = 0;
  x = 0;
  y = 0;
  private readonly rng: Rng;

  constructor(seed = 1) {
    this.rng = createRng(seed);
  }

  add(amount: number): void {
    this.trauma = Math.min(1, Math.max(0, this.trauma + amount));
  }

  update(dt: number, decayPerSec: number, maxOffset: number): void {
    this.trauma = Math.max(0, this.trauma - decayPerSec * dt);
    if (this.trauma === 0) {
      this.x = 0;
      this.y = 0;
      return;
    }
    const power = this.trauma * this.trauma * maxOffset;
    this.x = (nextFloat(this.rng) * 2 - 1) * power;
    this.y = (nextFloat(this.rng) * 2 - 1) * power;
  }

  reset(): void {
    this.trauma = 0;
    this.x = 0;
    this.y = 0;
  }
}
