import type { GameConfig } from '../config';
import type { InputState, Item, SimState } from './types';

/**
 * Бот-проходилка: играет вместо человека. Нужен для баланса цифрами
 * (сколько живёт/набирает на каждом уровне) и для e2e «прошёл → Заново → прошёл».
 */
export function botInput(s: SimState, cfg: GameConfig): InputState {
  const input: InputState = { left: false, right: false, jump: false, start: false };
  if (s.mode !== 'play') {
    input.start = s.mode === 'title' || s.modeTick >= cfg.rules.restartDelayTicks;
    return input;
  }
  const h = s.hero;
  const half = cfg.hero.width / 2;
  const heroTop = h.y - cfg.hero.height;

  let dangerDir = 0;
  let soonest = Infinity;
  for (const it of s.items) {
    if (it.kind !== 'rock') continue;
    const dy = heroTop - (it.y + it.r);
    if (dy < -cfg.hero.height) continue;
    const t = Math.max(0, dy) / Math.max(1, it.vy);
    const dx = it.x - h.x;
    if (Math.abs(dx) < half + it.r + 8 && t < 1.1 && t < soonest) {
      soonest = t;
      dangerDir = dx >= 0 ? -1 : 1;
    }
  }
  if (dangerDir !== 0) {
    if (dangerDir < 0 && h.x - half < 10) dangerDir = 1;
    if (dangerDir > 0 && h.x + half > cfg.view.width - 10) dangerDir = -1;
    input.left = dangerDir < 0;
    input.right = dangerDir > 0;
    return input;
  }

  const target = pickCoin(s, cfg);
  if (target) {
    const dx = target.x - h.x;
    if (Math.abs(dx) > 2) {
      input.left = dx < 0;
      input.right = dx > 0;
    }
  }
  return input;
}

function pickCoin(s: SimState, cfg: GameConfig): Item | undefined {
  const h = s.hero;
  const heroTop = h.y - cfg.hero.height;
  let best: Item | undefined;
  let bestY = -Infinity;
  for (const it of s.items) {
    if (it.kind !== 'coin') continue;
    const timeToHero = Math.max(0, heroTop - it.y) / Math.max(1, it.vy);
    const timeToRun = Math.abs(it.x - h.x) / cfg.hero.speed;
    if (timeToRun <= timeToHero + 0.1 && it.y > bestY) {
      bestY = it.y;
      best = it;
    }
  }
  return best;
}
