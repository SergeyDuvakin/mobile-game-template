/**
 * ЕДИНЫЙ КОНФИГ ИГРЫ.
 * Все числа геймплея, физики и FX живут только здесь — никаких «магических чисел» в коде.
 * Панель `?debug=1` (lil-gui) меняет объект `config` на лету → «Copy JSON» → вставить сюда.
 * Единицы: пиксели логического экрана, секунды; «тики» = шаги симуляции (sim.hz штук в секунду).
 */
export interface ViewConfig {
  /** Логическое разрешение (пиксель-арт). Масштаб на экран — только целый. */
  width: number;
  height: number;
  /** Y линии земли (ноги героя). */
  groundY: number;
}
export interface HeroConfig {
  width: number;
  height: number;
  /** Макс. скорость бега, px/с */
  speed: number;
  /** Разгон и торможение, px/с² */
  accel: number;
  friction: number;
  /** Начальная скорость прыжка, px/с */
  jumpVelocity: number;
  gravity: number;
  /** Окна прощения: прыжок после схода с земли и ранний тап до приземления */
  coyoteTicks: number;
  jumpBufferTicks: number;
  /** Неуязвимость после удара */
  invulnTicks: number;
}
export interface ItemsConfig {
  coinRadius: number;
  rockRadius: number;
}
export interface SpawnConfig {
  firstDelayTicks: number;
  startIntervalTicks: number;
  minIntervalTicks: number;
  /** На сколько тиков сокращается интервал спавна за уровень */
  rampPerLevel: number;
  /** Вероятность, что упадёт камень, а не монетка (0..1) */
  rockChance: number;
  fallSpeedMin: number;
  fallSpeedMax: number;
  speedPerLevel: number;
  levelEveryPoints: number;
}
export interface RulesConfig {
  lives: number;
  coinScore: number;
  /** Защита от случайного тапа: «Заново» активна через N тиков */
  restartDelayTicks: number;
}
export interface FxConfig {
  /** Hit-stop: заморозка симуляции на N кадров при ударе (2–5) */
  hitStopFrames: number;
  /** Тряска: «травма» 0..1, затухание в секунду, макс. смещение в px */
  shakeOnHit: number;
  shakeOnLand: number;
  shakeDecay: number;
  shakeMaxOffset: number;
  /** Squash & stretch: импульсы пружины */
  squashJump: number;
  squashLand: number;
  springStiffness: number;
  springDamping: number;
  particlesCoin: number;
  particlesHit: number;
  particlesDust: number;
  particleGravity: number;
  /** Разброс высоты звука ±, доля (0.06 = ±6%) */
  sfxPitchJitter: number;
  volume: number;
}
export interface SimConfig {
  /** Частота фиксированного шага симуляции */
  hz: number;
  /** Клэмп кадра: после сворачивания вкладки игра не «телепортируется» */
  maxFrameDt: number;
}
export interface DebugConfig {
  /** Сколько секунд ввода хранить в кольцевом буфере для баг-репорта */
  replaySeconds: number;
  /** Сколько последних runtime-ошибок класть в баг-репорт */
  errorLogMax: number;
  /** Шаг px-сетки debug-оверлея */
  overlayGridPx: number;
  /** Окно усреднения FPS на оверлее, мс */
  fpsWindowMs: number;
}
export interface GameConfig {
  view: ViewConfig;
  hero: HeroConfig;
  items: ItemsConfig;
  spawn: SpawnConfig;
  rules: RulesConfig;
  fx: FxConfig;
  sim: SimConfig;
  debug: DebugConfig;
}

export const defaultConfig: GameConfig = {
  view: { width: 180, height: 320, groundY: 288 },
  hero: {
    width: 12,
    height: 14,
    speed: 95,
    accel: 900,
    friction: 1200,
    jumpVelocity: 240,
    gravity: 760,
    coyoteTicks: 6,
    jumpBufferTicks: 6,
    invulnTicks: 60,
  },
  items: { coinRadius: 4, rockRadius: 7 },
  spawn: {
    firstDelayTicks: 30,
    startIntervalTicks: 42,
    minIntervalTicks: 14,
    rampPerLevel: 4,
    rockChance: 0.4,
    fallSpeedMin: 45,
    fallSpeedMax: 85,
    speedPerLevel: 8,
    levelEveryPoints: 8,
  },
  rules: { lives: 3, coinScore: 1, restartDelayTicks: 30 },
  fx: {
    hitStopFrames: 4,
    shakeOnHit: 0.6,
    shakeOnLand: 0.12,
    shakeDecay: 1.6,
    shakeMaxOffset: 6,
    squashJump: 3.5,
    squashLand: 4.5,
    springStiffness: 320,
    springDamping: 15,
    particlesCoin: 10,
    particlesHit: 18,
    particlesDust: 5,
    particleGravity: 260,
    sfxPitchJitter: 0.06,
    volume: 0.5,
  },
  sim: { hz: 60, maxFrameDt: 0.1 },
  debug: { replaySeconds: 15, errorLogMax: 10, overlayGridPx: 16, fpsWindowMs: 500 },
};

export function cloneConfig(source: GameConfig = defaultConfig): GameConfig {
  return JSON.parse(JSON.stringify(source)) as GameConfig;
}

/** Живой конфиг, который читает игра (и крутит панель тюнинга). */
export const config: GameConfig = cloneConfig();
