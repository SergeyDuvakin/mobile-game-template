import { describe, expect, it } from 'vitest';
import { cloneConfig, type GameConfig } from '../../src/config';
import { botInput, createSim, NO_INPUT, step } from '../../src/sim';

function survive(cfg: GameConfig, seed: number, useBot: boolean, maxTicks = 60 * 120): { ticks: number; score: number } {
  const s = createSim(cfg, seed);
  step(s, { ...NO_INPUT, start: true }, cfg);
  let ticks = 0;
  while (s.mode === 'play' && ticks < maxTicks) {
    step(s, useBot ? botInput(s, cfg) : NO_INPUT, cfg);
    ticks++;
  }
  return { ticks, score: s.score };
}

describe('бот-проходилка (баланс цифрами)', () => {
  it('бот живёт дольше и набирает больше, чем бездействие', () => {
    const cfg = cloneConfig();
    let bot = 0;
    let idle = 0;
    let botScore = 0;
    let idleScore = 0;
    for (const seed of [1, 2, 3, 4, 5]) {
      const b = survive(cfg, seed, true);
      const i = survive(cfg, seed, false);
      bot += b.ticks;
      idle += i.ticks;
      botScore += b.score;
      idleScore += i.score;
    }
    expect(bot).toBeGreaterThan(idle);
    expect(botScore).toBeGreaterThan(idleScore);
  });

  it('полный цикл «прошёл → Заново → прошёл» на усложнённом конфиге', () => {
    const cfg = cloneConfig();
    cfg.spawn.rockChance = 0.95;
    cfg.spawn.startIntervalTicks = 8;
    cfg.spawn.minIntervalTicks = 4;
    const s = createSim(cfg, 11);
    let runs = 0;
    for (let t = 0; t < 60 * 600 && runs < 2; t++) {
      const prev = s.mode;
      step(s, botInput(s, cfg), cfg);
      if (prev === 'play' && s.mode === 'gameover') runs++;
    }
    expect(runs).toBe(2);
    // и после второго забега бот снова может стартовать
    for (let t = 0; t <= cfg.rules.restartDelayTicks + 1; t++) step(s, botInput(s, cfg), cfg);
    expect(s.mode).toBe('play');
  });

  it('баланс-отчёт по уровням (живёт ли игра 10 сек на каждом уровне)', () => {
    const cfg = cloneConfig();
    for (const level of [1, 3, 6]) {
      const s = createSim(cfg, 100 + level, level);
      step(s, { ...NO_INPUT, start: true }, cfg);
      let ticks = 0;
      while (s.mode === 'play' && ticks < 600) {
        step(s, botInput(s, cfg), cfg);
        ticks++;
      }
      expect(ticks, 'уровень ' + level).toBeGreaterThan(0);
    }
  });
});
