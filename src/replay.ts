/**
 * Кольцевой буфер ввода и лог runtime-ошибок для баг-репорта.
 * Живёт вне sim/: симуляция остаётся чистой, сюда только копируются (tick, input).
 */
import type { GameConfig } from './config';
import type { InputState } from './sim/types';

export interface ReplayFrame {
  tick: number;
  left: boolean;
  right: boolean;
  jump: boolean;
  start: boolean;
}

export interface SafeAreaInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface BugReport {
  version: string;
  seed: number;
  tick: number;
  mode: string;
  viewport: { innerWidth: number; innerHeight: number; dpr: number };
  safeArea: SafeAreaInsets;
  config: GameConfig;
  errors: string[];
  inputLog: Array<[number, number]>;
}

const BIT_LEFT = 1;
const BIT_RIGHT = 2;
const BIT_JUMP = 4;
const BIT_START = 8;

export function packInput(input: InputState): number {
  return (input.left ? BIT_LEFT : 0) | (input.right ? BIT_RIGHT : 0) | (input.jump ? BIT_JUMP : 0) | (input.start ? BIT_START : 0);
}

export function compressInputLog(frames: readonly ReplayFrame[]): Array<[number, number]> {
  return frames.map((f) => [f.tick, packInput(f)]);
}

export class InputReplay {
  private readonly buf: Array<ReplayFrame | undefined>;
  private head = 0;
  private size = 0;

  constructor(readonly capacity: number) {
    this.buf = new Array<ReplayFrame | undefined>(Math.max(1, capacity));
  }

  push(tick: number, input: InputState): void {
    this.buf[this.head] = { tick, left: input.left, right: input.right, jump: input.jump, start: input.start };
    this.head = (this.head + 1) % this.buf.length;
    if (this.size < this.buf.length) this.size++;
  }

  frames(): ReplayFrame[] {
    const out: ReplayFrame[] = [];
    const start = this.size < this.buf.length ? 0 : this.head;
    for (let i = 0; i < this.size; i++) {
      const frame = this.buf[(start + i) % this.buf.length];
      if (frame) out.push(frame);
    }
    return out;
  }

  clear(): void {
    this.head = 0;
    this.size = 0;
  }
}

export class ErrorLog {
  private readonly items: string[] = [];

  constructor(private readonly max: number) {}

  push(message: string): void {
    const text = message.trim() || 'error';
    this.items.push(text);
    if (this.items.length > this.max) this.items.shift();
  }

  list(): string[] {
    return this.items.slice();
  }
}

export const runtimeErrors = new ErrorLog(10);

export function installErrorCapture(win: Window, log: ErrorLog = runtimeErrors): void {
  win.addEventListener('error', (e) => {
    log.push(e.message || String(e.error ?? 'error'));
  });
  win.addEventListener('unhandledrejection', (e) => {
    const reason = e.reason;
    log.push(reason instanceof Error ? reason.message : String(reason));
  });
}

export function readSafeArea(doc: Document): SafeAreaInsets {
  const probe = doc.createElement('div');
  probe.style.cssText =
    'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  doc.body.appendChild(probe);
  const cs = doc.defaultView?.getComputedStyle(probe);
  const insets: SafeAreaInsets = {
    top: parseFloat(cs?.paddingTop ?? '0') || 0,
    right: parseFloat(cs?.paddingRight ?? '0') || 0,
    bottom: parseFloat(cs?.paddingBottom ?? '0') || 0,
    left: parseFloat(cs?.paddingLeft ?? '0') || 0,
  };
  probe.remove();
  return insets;
}

export function serializeBugReport(report: BugReport): string {
  return JSON.stringify(report);
}

export function buildBugReport(partial: Omit<BugReport, 'inputLog'> & { frames: readonly ReplayFrame[] }): BugReport {
  return {
    version: partial.version,
    seed: partial.seed,
    tick: partial.tick,
    mode: partial.mode,
    viewport: partial.viewport,
    safeArea: partial.safeArea,
    config: partial.config,
    errors: partial.errors,
    inputLog: compressInputLog(partial.frames),
  };
}
