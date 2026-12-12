import { describe, expect, it } from 'vitest';
import { HitStop, ParticlePool, ScreenShake, Sfx, SquashStretch } from '../../src/fx';

describe('juice', () => {
  it('hitStop пропускает ровно N тиков', () => {
    const hs = new HitStop();
    hs.trigger(3);
    const skipped = [hs.consume(), hs.consume(), hs.consume(), hs.consume()];
    expect(skipped).toEqual([true, true, true, false]);
    hs.trigger(2);
    hs.trigger(1);
    expect(hs.active).toBe(true);
  });

  it('screenShake затухает до нуля', () => {
    const sh = new ScreenShake(1);
    sh.add(1);
    sh.update(1 / 60, 1.5, 6);
    expect(Math.abs(sh.x) + Math.abs(sh.y)).toBeGreaterThan(0);
    for (let i = 0; i < 120; i++) sh.update(1 / 60, 1.5, 6);
    expect(sh.trauma).toBe(0);
    expect(sh.x).toBe(0);
    expect(sh.y).toBe(0);
  });

  it('squash&stretch возвращается к 1 и сохраняет объём', () => {
    const ss = new SquashStretch();
    ss.impulse(4);
    ss.update(1 / 60, 320, 15);
    expect(ss.scaleY).toBeGreaterThan(1);
    expect(ss.scaleX).toBeLessThan(1);
    for (let i = 0; i < 240; i++) ss.update(1 / 60, 320, 15);
    expect(ss.scaleY).toBeCloseTo(1, 3);
    expect(ss.scaleX).toBeCloseTo(1, 3);
  });

  it('пул частиц не растёт и частицы умирают', () => {
    const pool = new ParticlePool(16);
    expect(pool.emit(0, 0, 100, { color: '#fff', speed: 50, life: 0.2 })).toBe(16);
    expect(pool.aliveCount()).toBe(16);
    for (let i = 0; i < 30; i++) pool.update(1 / 60, 200);
    expect(pool.aliveCount()).toBe(0);
    expect(pool.items).toHaveLength(16);
  });

  it('sfx без WebAudio (node/тесты) не падает', () => {
    const sfx = new Sfx();
    expect(() => {
      sfx.unlock();
      sfx.play('coin');
    }).not.toThrow();
    expect(sfx.toggleMute()).toBe(true);
  });
});
