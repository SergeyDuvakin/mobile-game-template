/**
 * Фиксированный шаг (accumulator) + клэмп dt.
 * Рендер идёт с частотой экрана (60/120 Гц), а симуляция — строго sim.hz.
 */
export class FixedStepLoop {
  private acc = 0;

  constructor(
    public stepSec: number,
    public maxFrameDt: number,
  ) {}

  /**
   * @param frameDtSec реальное время кадра
   * @param stepFn один шаг симуляции
   * @param speed множитель времени (?speed=X для тестов и отладки)
   * @returns сколько шагов сделано и alpha для интерполяции рендера
   */
  advance(frameDtSec: number, stepFn: () => void, speed = 1): { steps: number; alpha: number } {
    const dt = Math.min(Math.max(frameDtSec, 0), this.maxFrameDt) * speed;
    this.acc += dt;
    let steps = 0;
    while (this.acc + 1e-9 >= this.stepSec) {
      stepFn();
      this.acc -= this.stepSec;
      steps++;
    }
    if (this.acc < 0) this.acc = 0;
    return { steps, alpha: this.acc / this.stepSec };
  }

  reset(): void {
    this.acc = 0;
  }
}
