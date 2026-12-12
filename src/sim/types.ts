import type { Rng } from './rng';

export type Mode = 'title' | 'play' | 'gameover';
export type ItemKind = 'coin' | 'rock';

export interface Hero {
  /** Центр по X */
  x: number;
  /** Y ног (низ спрайта) */
  y: number;
  vx: number;
  vy: number;
  onGround: boolean;
  coyote: number;
  jumpBuffer: number;
  invuln: number;
  facing: 1 | -1;
}

export interface Item {
  id: number;
  kind: ItemKind;
  x: number;
  y: number;
  vy: number;
  r: number;
}

/** События шага: рендер/FX/звук/хаптики реагируют на них, но не влияют на симуляцию. */
export type SimEvent =
  | { type: 'start' }
  | { type: 'jump' }
  | { type: 'land'; impact: number }
  | { type: 'coin'; x: number; y: number }
  | { type: 'hit'; x: number; y: number; livesLeft: number }
  | { type: 'levelUp'; level: number }
  | { type: 'gameover'; score: number };

/** Ввод на один тик. jump/start — «нажато в этом тике» (фронт). */
export interface InputState {
  left: boolean;
  right: boolean;
  jump: boolean;
  start: boolean;
}

export const NO_INPUT: Readonly<InputState> = Object.freeze({ left: false, right: false, jump: false, start: false });

export interface SimState {
  mode: Mode;
  tick: number;
  /** Тиков с момента смены режима */
  modeTick: number;
  seed: number;
  rng: Rng;
  hero: Hero;
  items: Item[];
  nextId: number;
  score: number;
  lives: number;
  level: number;
  startLevel: number;
  spawnTimer: number;
  events: SimEvent[];
}
