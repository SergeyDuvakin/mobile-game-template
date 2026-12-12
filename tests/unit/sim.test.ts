import { describe, expect, it } from 'vitest';
import { cloneConfig } from '../../src/config';
import { createSim, forceGameOver, NO_INPUT, snapshot, step, type InputState, type SimState } from '../../src/sim';

const cfg = cloneConfig();
const press = (p: Partial<InputState>): InputState => ({ ...NO_INPUT, ...p });
const run = (s: SimState, n: number, input: InputState = NO_INPUT) => {
  for (let i = 0; i < n; i++) step(s, input, cfg);
};

describe('симуляция', () => {
  it('title → play по тапу', () => {
    const s = createSim(cfg, 1);
    expect(s.mode).toBe('title');
    step(s, press({ start: true }), cfg);
    expect(s.mode).toBe('play');
    expect(s.events.some((e) => e.type === 'start')).toBe(true);
  });

  it('прыжок: событие jump, взлёт и приземление с событием land', () => {
    const s = createSim(cfg, 1);
    step(s, press({ start: true }), cfg);
    step(s, press({ jump: true }), cfg);
    expect(s.events.some((e) => e.type === 'jump')).toBe(true);
    run(s, 10);
    expect(s.hero.y).toBeLessThan(cfg.view.groundY);
    let landed = false;
    for (let i = 0; i < 120 && !landed; i++) {
      step(s, NO_INPUT, cfg);
      landed = s.events.some((e) => e.type === 'land');
    }
    expect(landed).toBe(true);
    expect(s.hero.y).toBe(cfg.view.groundY);
  });

  it('бег влево упирается в стену', () => {
    const s = createSim(cfg, 1);
    step(s, press({ start: true }), cfg);
    run(s, 240, press({ left: true }));
    expect(s.hero.x).toBe(cfg.hero.width / 2);
  });

  it('монетка даёт очки, камень отнимает жизнь, 0 жизней → gameover', () => {
    const s = createSim(cfg, 1);
    step(s, press({ start: true }), cfg);
    const h = s.hero;
    s.items.push({ id: 900, kind: 'coin', x: h.x, y: h.y - 5, vy: 0, r: 4 });
    step(s, NO_INPUT, cfg);
    expect(s.score).toBe(cfg.rules.coinScore);
    for (let i = 0; i < cfg.rules.lives; i++) {
      s.hero.invuln = 0;
      s.items.push({ id: 1000 + i, kind: 'rock', x: s.hero.x, y: s.hero.y - 5, vy: 0, r: 7 });
      step(s, NO_INPUT, cfg);
    }
    expect(s.lives).toBe(0);
    expect(s.mode).toBe('gameover');
  });

  it('неуязвимость после удара', () => {
    const s = createSim(cfg, 1);
    step(s, press({ start: true }), cfg);
    s.items.push({ id: 1, kind: 'rock', x: s.hero.x, y: s.hero.y - 5, vy: 0, r: 7 });
    step(s, NO_INPUT, cfg);
    s.items.push({ id: 2, kind: 'rock', x: s.hero.x, y: s.hero.y - 5, vy: 0, r: 7 });
    step(s, NO_INPUT, cfg);
    expect(s.lives).toBe(cfg.rules.lives - 1);
  });

  it('«Заново» работает только после restartDelayTicks и сбрасывает забег', () => {
    const s = createSim(cfg, 3);
    step(s, press({ start: true }), cfg);
    s.score = 5;
    forceGameOver(s);
    expect(s.mode).toBe('gameover');
    step(s, press({ start: true }), cfg);
    expect(s.mode).toBe('gameover');
    run(s, cfg.rules.restartDelayTicks);
    step(s, press({ start: true }), cfg);
    expect(s.mode).toBe('play');
    expect(s.score).toBe(0);
    expect(s.lives).toBe(cfg.rules.lives);
    expect(s.items).toHaveLength(0);
  });

  it('?level=N стартует со сложности N', () => {
    const s = createSim(cfg, 1, 5);
    step(s, press({ start: true }), cfg);
    expect(s.level).toBe(5);
  });

  it('детерминизм: одинаковый seed + ввод → одинаковое состояние', () => {
    const a = createSim(cfg, 777);
    const b = createSim(cfg, 777);
    const script = (t: number): InputState => press({ start: t === 0, left: t % 120 < 50, right: t % 120 > 70, jump: t % 45 === 0 });
    for (let t = 0; t < 3000; t++) {
      step(a, script(t), cfg);
      step(b, script(t), cfg);
    }
    expect(snapshot(a)).toEqual(snapshot(b));
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('нет NaN за длинную сессию', () => {
    const s = createSim(cfg, 99);
    step(s, press({ start: true }), cfg);
    run(s, 5000, press({ right: true }));
    for (const v of [s.hero.x, s.hero.y, s.hero.vx, s.hero.vy]) expect(Number.isFinite(v)).toBe(true);
  });
});
