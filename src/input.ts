import type { InputState } from './sim/types';

export type HoldAction = 'left' | 'right';
export type PressAction = 'jump' | 'start';
type Zone = 'left' | 'right' | 'jump';

/**
 * Ввод: клавиатура + тач-зоны (левая треть — влево, правая — вправо, центр — прыжок).
 * sample() раз в тик симуляции; фронты (jump/start) сбрасываются после чтения.
 */
export class Input {
  private readonly keys = new Set<HoldAction>();
  private readonly pointers = new Map<number, Zone>();
  private readonly forced = new Set<HoldAction>();
  private edges = { jump: false, start: false };

  constructor(
    private readonly el: HTMLElement,
    win: Window,
  ) {
    el.style.touchAction = 'none';
    win.addEventListener('keydown', (e) => this.onKey(e, true));
    win.addEventListener('keyup', (e) => this.onKey(e, false));
    win.addEventListener('blur', () => this.clear());
    el.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    const up = (e: PointerEvent) => this.pointers.delete(e.pointerId);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private onKey(e: KeyboardEvent, down: boolean): void {
    const map: Record<string, HoldAction | PressAction | undefined> = {
      ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
      Space: 'jump', ArrowUp: 'jump', KeyW: 'jump', Enter: 'start',
    };
    const action = map[e.code];
    if (!action) return;
    if (e.target instanceof HTMLButtonElement && (action === 'jump' || action === 'start')) return;
    e.preventDefault();
    if (action === 'left' || action === 'right') {
      if (down) this.keys.add(action);
      else this.keys.delete(action);
    } else if (down && !e.repeat) {
      this.edges[action] = true;
    }
  }

  private onPointerDown(e: PointerEvent): void {
    const rect = this.el.getBoundingClientRect();
    const rel = (e.clientX - rect.left) / Math.max(1, rect.width);
    const zone: Zone = rel < 1 / 3 ? 'left' : rel > 2 / 3 ? 'right' : 'jump';
    if (zone === 'jump') this.edges.jump = true;
    this.pointers.set(e.pointerId, zone);
    try {
      this.el.setPointerCapture(e.pointerId);
    } catch {
      /* синтетические события в тестах */
    }
  }

  private held(a: HoldAction): boolean {
    if (this.keys.has(a) || this.forced.has(a)) return true;
    for (const z of this.pointers.values()) if (z === a) return true;
    return false;
  }

  sample(): InputState {
    const s: InputState = { left: this.held('left'), right: this.held('right'), jump: this.edges.jump, start: this.edges.start };
    this.edges = { jump: false, start: false };
    return s;
  }

  press(a: PressAction): void {
    this.edges[a] = true;
  }

  hold(a: HoldAction, on: boolean): void {
    if (on) this.forced.add(a);
    else this.forced.delete(a);
  }

  clear(): void {
    this.keys.clear();
    this.pointers.clear();
    this.forced.clear();
    this.edges = { jump: false, start: false };
  }
}
