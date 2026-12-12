/**
 * Hit-stop: заморозка симуляции на 2–5 кадров в момент удара.
 * Самый дешёвый способ сделать удар «весомым».
 */
export class HitStop {
  private frames = 0;

  trigger(frames: number): void {
    this.frames = Math.max(this.frames, Math.max(0, Math.round(frames)));
  }

  /** true — этот тик симуляции пропускаем */
  consume(): boolean {
    if (this.frames > 0) {
      this.frames--;
      return true;
    }
    return false;
  }

  get active(): boolean {
    return this.frames > 0;
  }

  reset(): void {
    this.frames = 0;
  }
}
