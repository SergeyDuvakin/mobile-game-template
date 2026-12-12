/**
 * Squash & stretch на пружине: impulse(+) — вытянуть (прыжок), impulse(−) — сплющить (приземление/удар).
 * Объём сохраняется: scaleX ≈ 1 / scaleY.
 */
export class SquashStretch {
  value = 0;
  velocity = 0;

  impulse(amount: number): void {
    this.velocity += amount;
  }

  update(dt: number, stiffness: number, damping: number): void {
    const acc = -stiffness * this.value - damping * this.velocity;
    this.velocity += acc * dt;
    this.value += this.velocity * dt;
    this.value = Math.max(-0.6, Math.min(0.6, this.value));
    if (Math.abs(this.value) < 1e-4 && Math.abs(this.velocity) < 1e-3) {
      this.value = 0;
      this.velocity = 0;
    }
  }

  get scaleY(): number {
    return 1 + this.value;
  }

  get scaleX(): number {
    return 1 / Math.max(0.4, 1 + this.value);
  }

  reset(): void {
    this.value = 0;
    this.velocity = 0;
  }
}
