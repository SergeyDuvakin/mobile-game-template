import { describe, expect, it } from 'vitest';
import { defaultConfig } from '../../src/config';
import { buildBugReport, compressInputLog, ErrorLog, InputReplay, packInput, serializeBugReport } from '../../src/replay';
import { MIN_HIT_TARGET_PX, UI_TOKENS } from '../../src/uiTokens';

describe('кольцевой буфер ввода', () => {
  it('хранит только последние N кадров и отдаёт их по порядку', () => {
    const replay = new InputReplay(3);
    replay.push(1, { left: true, right: false, jump: false, start: false });
    replay.push(2, { left: false, right: true, jump: false, start: false });
    replay.push(3, { left: false, right: false, jump: true, start: false });
    replay.push(4, { left: false, right: false, jump: false, start: true });
    expect(replay.frames().map((f) => f.tick)).toEqual([2, 3, 4]);
    expect(replay.frames()[2]?.start).toBe(true);
  });

  it('ёмкость покрывает 15 секунд при 60 Гц', () => {
    const cap = Math.round(defaultConfig.debug.replaySeconds * defaultConfig.sim.hz);
    expect(cap).toBe(900);
  });
});

describe('баг-репорт', () => {
  it('пакует ввод в битовую маску и сериализует компактный JSON', () => {
    expect(packInput({ left: true, right: false, jump: true, start: false })).toBe(1 | 4);
    const frames = [
      { tick: 10, left: true, right: false, jump: false, start: false },
      { tick: 11, left: false, right: true, jump: true, start: true },
    ];
    expect(compressInputLog(frames)).toEqual([
      [10, 1],
      [11, 2 | 4 | 8],
    ]);
    const report = buildBugReport({
      version: '0.1.0',
      seed: 42,
      tick: 11,
      mode: 'play',
      viewport: { innerWidth: 390, innerHeight: 844, dpr: 3 },
      safeArea: { top: 47, right: 0, bottom: 34, left: 0 },
      config: defaultConfig,
      errors: ['boom'],
      frames,
    });
    const json = serializeBugReport(report);
    const parsed = JSON.parse(json) as typeof report;
    expect(parsed.seed).toBe(42);
    expect(parsed.inputLog).toEqual(report.inputLog);
    expect(parsed.errors).toEqual(['boom']);
    expect(parsed.viewport.dpr).toBe(3);
  });

  it('лог ошибок держит только последние N сообщений', () => {
    const log = new ErrorLog(2);
    log.push('a');
    log.push('b');
    log.push('c');
    expect(log.list()).toEqual(['b', 'c']);
  });
});

describe('UI-токены', () => {
  it('минимальный хит-таргет Apple HIG = 44px', () => {
    expect(MIN_HIT_TARGET_PX).toBe(44);
    expect(UI_TOKENS.minHitTargetPx).toBe(44);
    expect(UI_TOKENS.space.btnMinHeightPx).toBeGreaterThanOrEqual(44);
  });
});
