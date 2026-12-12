import type { GameConfig } from '../config';
import { createRng } from './rng';
import type { Hero, SimState } from './types';

export function createHero(cfg: GameConfig): Hero {
  return {
    x: cfg.view.width / 2,
    y: cfg.view.groundY,
    vx: 0,
    vy: 0,
    onGround: true,
    coyote: 0,
    jumpBuffer: 0,
    invuln: 0,
    facing: 1,
  };
}

export function createSim(cfg: GameConfig, seed: number, startLevel = 1): SimState {
  const level = Math.max(1, Math.floor(startLevel));
  return {
    mode: 'title',
    tick: 0,
    modeTick: 0,
    seed: seed >>> 0,
    rng: createRng(seed),
    hero: createHero(cfg),
    items: [],
    nextId: 1,
    score: 0,
    lives: cfg.rules.lives,
    level,
    startLevel: level,
    spawnTimer: cfg.spawn.firstDelayTicks,
    events: [],
  };
}

export function startRun(s: SimState, cfg: GameConfig): void {
  s.mode = 'play';
  s.modeTick = 0;
  s.hero = createHero(cfg);
  s.items = [];
  s.score = 0;
  s.lives = cfg.rules.lives;
  s.level = s.startLevel;
  s.spawnTimer = cfg.spawn.firstDelayTicks;
  s.events.push({ type: 'start' });
}

export function endRun(s: SimState): void {
  s.mode = 'gameover';
  s.modeTick = 0;
  s.events.push({ type: 'gameover', score: s.score });
}

/** Хук для e2e/debug: мгновенный проигрыш. */
export function forceGameOver(s: SimState): void {
  if (s.mode !== 'play') return;
  s.lives = 0;
  endRun(s);
}

/** Снимок для тестов и __GAME__.state() */
export function snapshot(s: SimState) {
  return {
    mode: s.mode,
    tick: s.tick,
    score: s.score,
    lives: s.lives,
    level: s.level,
    items: s.items.length,
    heroX: Math.round(s.hero.x * 100) / 100,
    heroY: Math.round(s.hero.y * 100) / 100,
  };
}
