import type { GameConfig } from '../config';
import { approach, circleVsRect } from './collide';
import { chance, range } from './rng';
import { endRun, startRun } from './state';
import type { InputState, Item, SimState } from './types';

/**
 * Один фиксированный шаг симуляции (1 / cfg.sim.hz секунды).
 * Чистая функция над состоянием: ни DOM, ни времени, ни Math.random.
 */
export function step(s: SimState, input: InputState, cfg: GameConfig): void {
  s.events.length = 0;
  s.tick++;
  s.modeTick++;
  if (s.mode === 'title') {
    if (input.start || input.jump) startRun(s, cfg);
    return;
  }
  if (s.mode === 'gameover') {
    if ((input.start || input.jump) && s.modeTick >= cfg.rules.restartDelayTicks) startRun(s, cfg);
    return;
  }
  const dt = 1 / cfg.sim.hz;
  updateHero(s, input, cfg, dt);
  updateSpawner(s, cfg);
  updateItems(s, cfg, dt);
}

function updateHero(s: SimState, input: InputState, cfg: GameConfig, dt: number): void {
  const h = s.hero;
  const hc = cfg.hero;
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (dir !== 0) {
    h.vx = approach(h.vx, dir * hc.speed, hc.accel * dt);
    h.facing = dir > 0 ? 1 : -1;
  } else {
    h.vx = approach(h.vx, 0, hc.friction * dt);
  }

  h.jumpBuffer = input.jump ? hc.jumpBufferTicks : Math.max(0, h.jumpBuffer - 1);
  h.coyote = h.onGround ? hc.coyoteTicks : Math.max(0, h.coyote - 1);
  if (h.jumpBuffer > 0 && h.coyote > 0) {
    h.vy = -hc.jumpVelocity;
    h.onGround = false;
    h.coyote = 0;
    h.jumpBuffer = 0;
    s.events.push({ type: 'jump' });
  }

  h.vy += hc.gravity * dt;
  h.x += h.vx * dt;
  h.y += h.vy * dt;

  const half = hc.width / 2;
  if (h.x < half) {
    h.x = half;
    h.vx = 0;
  } else if (h.x > cfg.view.width - half) {
    h.x = cfg.view.width - half;
    h.vx = 0;
  }

  if (h.y >= cfg.view.groundY) {
    if (!h.onGround) s.events.push({ type: 'land', impact: h.vy });
    h.y = cfg.view.groundY;
    h.vy = 0;
    h.onGround = true;
  } else {
    h.onGround = false;
  }
  if (h.invuln > 0) h.invuln--;
}

function updateSpawner(s: SimState, cfg: GameConfig): void {
  s.spawnTimer--;
  if (s.spawnTimer > 0) return;
  const sp = cfg.spawn;
  const lvl = s.level - 1;
  s.spawnTimer = Math.max(sp.minIntervalTicks, sp.startIntervalTicks - sp.rampPerLevel * lvl);
  const kind = chance(s.rng, sp.rockChance) ? 'rock' : 'coin';
  const r = kind === 'rock' ? cfg.items.rockRadius : cfg.items.coinRadius;
  const item: Item = {
    id: s.nextId++,
    kind,
    x: range(s.rng, r, cfg.view.width - r),
    y: -r,
    vy: range(s.rng, sp.fallSpeedMin, sp.fallSpeedMax) + sp.speedPerLevel * lvl,
    r,
  };
  s.items.push(item);
}

function updateItems(s: SimState, cfg: GameConfig, dt: number): void {
  const h = s.hero;
  const left = h.x - cfg.hero.width / 2;
  const top = h.y - cfg.hero.height;
  let write = 0;
  for (const it of s.items) {
    it.y += it.vy * dt;
    let keep = it.y - it.r <= cfg.view.groundY;
    if (keep && circleVsRect(it.x, it.y, it.r, left, top, cfg.hero.width, cfg.hero.height)) {
      if (it.kind === 'coin') {
        keep = false;
        collectCoin(s, cfg, it);
      } else if (h.invuln === 0) {
        keep = false;
        hitHero(s, cfg, it);
      }
    }
    if (keep) s.items[write++] = it;
    if (s.mode !== 'play') {
      s.items.length = write;
      return;
    }
  }
  s.items.length = write;
}

function collectCoin(s: SimState, cfg: GameConfig, it: Item): void {
  s.score += cfg.rules.coinScore;
  s.events.push({ type: 'coin', x: it.x, y: it.y });
  const level = s.startLevel + Math.floor(s.score / Math.max(1, cfg.spawn.levelEveryPoints));
  if (level > s.level) {
    s.level = level;
    s.events.push({ type: 'levelUp', level });
  }
}

function hitHero(s: SimState, cfg: GameConfig, it: Item): void {
  s.lives--;
  s.hero.invuln = cfg.hero.invulnTicks;
  s.events.push({ type: 'hit', x: it.x, y: it.y, livesLeft: s.lives });
  if (s.lives <= 0) endRun(s);
}
