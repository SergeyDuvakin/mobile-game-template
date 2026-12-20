import type { GameConfig } from './config';
import { exposeGameApi, type UrlFlags } from './debug';
import { HitStop, ParticlePool, ScreenShake, Sfx, SquashStretch } from './fx';
import { Input } from './input';
import type { Platform } from './platform';
import type { Atlas } from './render/atlas';
import { drawScene } from './render/draw';
import { PALETTE } from './render/palette';
import { applyViewport, computeViewport } from './render/viewport';
import { buildBugReport, InputReplay, readSafeArea, runtimeErrors, type BugReport } from './replay';
import { defaultSave, parseSave, SAVE_KEY, serializeSave, type SaveData } from './save';
import { botInput, createSim, FixedStepLoop, forceGameOver, snapshot, step, type SimEvent, type SimState } from './sim';
import { Ui } from './ui';

export interface GameOptions {
  cfg: GameConfig;
  flags: UrlFlags;
  platform: Platform;
  atlas: Atlas | null;
  version: string;
}

/** Склейка: цикл кадров ↔ симуляция ↔ FX/звук/хаптики ↔ UI. Логики игры здесь нет — она в sim/. */
export class Game {
  readonly sim: SimState;
  readonly sfx = new Sfx();
  private readonly loop: FixedStepLoop;
  private readonly input: Input;
  private readonly ui: Ui;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly hitStop = new HitStop();
  private readonly shake = new ScreenShake(3);
  private readonly squash = new SquashStretch();
  private readonly particles = new ParticlePool(256, 5);
  private save: SaveData = defaultSave();
  private bot: boolean;
  private last = 0;
  private time = 0;
  private fps = 0;
  private fpsFrames = 0;
  private fpsWindowStart = 0;
  readonly replay: InputReplay;
  readonly canvasEl: HTMLCanvasElement;

  constructor(private readonly o: GameOptions) {
    const seed = o.flags.seed ?? Date.now() >>> 0;
    this.sim = createSim(o.cfg, seed, o.flags.level);
    this.loop = new FixedStepLoop(1 / o.cfg.sim.hz, o.cfg.sim.maxFrameDt);
    const canvas = document.getElementById('game');
    if (!(canvas instanceof HTMLCanvasElement)) throw new Error('Нет <canvas id="game">');
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D недоступен');
    this.canvas = canvas;
    this.canvasEl = canvas;
    this.ctx = ctx;
    this.bot = o.flags.bot;
    this.replay = new InputReplay(Math.max(1, Math.round(o.cfg.debug.replaySeconds * o.cfg.sim.hz)));
    this.input = new Input(canvas, window);
    this.ui = new Ui(document, {
      onPlay: () => this.input.press('start'),
      onRestart: () => this.input.press('start'),
      onMute: () => this.toggleMute(),
    });
    this.sfx.installUnlock(window);
    this.sfx.volume = o.cfg.fx.volume;
    window.addEventListener('resize', () => this.resize());
    window.visualViewport?.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => this.onVisibility());
    this.resize();
  }

  async loadSave(): Promise<void> {
    this.save = parseSave(await this.o.platform.storageGet(SAVE_KEY));
    this.sfx.setMuted(this.save.muted);
    this.ui.setMuted(this.save.muted);
  }

  start(): void {
    this.ui.sync(this.sim, this.save);
    requestAnimationFrame((t) => this.frame(t));
  }

  exposeApi(): void {
    exposeGameApi({
      version: this.o.version,
      state: () => snapshot(this.sim),
      press: (a) => this.input.press(a),
      hold: (a, on) => this.input.hold(a, on),
      setBot: (on) => {
        this.bot = on;
      },
      kill: () => {
        forceGameOver(this.sim);
        this.handleEvents(this.sim.events);
        this.ui.sync(this.sim, this.save);
      },
      config: this.o.cfg,
    });
  }

  private resize(): void {
    const parent = this.canvas.parentElement ?? document.body;
    const cs = getComputedStyle(parent);
    const w = parent.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const h = parent.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const { width, height } = this.o.cfg.view;
    const vp = computeViewport(w, h, window.devicePixelRatio || 1, width, height);
    applyViewport(this.canvas, this.ctx, vp, width, height);
    this.ctx.setTransform(vp.scale, 0, 0, vp.scale, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
  }

  private onVisibility(): void {
    this.last = 0;
    this.loop.reset();
    if (document.hidden) {
      this.input.clear();
      if (this.sim.mode === 'play') this.o.platform.gameplayStop();
    } else if (this.sim.mode === 'play') this.o.platform.gameplayStart();
  }

  private frame(now: number): void {
    const dt = this.last ? (now - this.last) / 1000 : 0;
    this.last = now;
    this.time += dt;
    const cfg = this.o.cfg;
    this.loop.stepSec = 1 / cfg.sim.hz;
    this.loop.maxFrameDt = cfg.sim.maxFrameDt;
    this.loop.advance(dt, () => this.tick(), this.o.flags.speed);
    this.shake.update(dt, cfg.fx.shakeDecay, cfg.fx.shakeMaxOffset);
    this.squash.update(dt, cfg.fx.springStiffness, cfg.fx.springDamping);
    this.particles.update(dt, cfg.fx.particleGravity);
    this.sampleFps(now, cfg.debug.fpsWindowMs);
    const drawTime = this.o.flags.e2e ? 0 : this.time;
    drawScene(this.ctx, this.sim, cfg, {
      shakeX: this.shake.x,
      shakeY: this.shake.y,
      heroScaleX: this.squash.scaleX,
      heroScaleY: this.squash.scaleY,
      particles: this.particles,
    }, this.o.atlas, drawTime);
    requestAnimationFrame((t) => this.frame(t));
  }

  getFps(): number {
    return this.fps;
  }

  makeBugReport(): BugReport {
    return buildBugReport({
      version: this.o.version,
      seed: this.sim.seed,
      tick: this.sim.tick,
      mode: this.sim.mode,
      viewport: { innerWidth: window.innerWidth, innerHeight: window.innerHeight, dpr: window.devicePixelRatio || 1 },
      safeArea: readSafeArea(document),
      config: this.o.cfg,
      errors: runtimeErrors.list(),
      frames: this.replay.frames(),
    });
  }

  private sampleFps(now: number, windowMs: number): void {
    if (!this.fpsWindowStart) this.fpsWindowStart = now;
    this.fpsFrames++;
    const elapsed = now - this.fpsWindowStart;
    if (elapsed >= windowMs) {
      this.fps = (this.fpsFrames * 1000) / elapsed;
      this.fpsFrames = 0;
      this.fpsWindowStart = now;
    }
  }

  private tick(): void {
    if (this.hitStop.consume()) return;
    const human = this.input.sample();
    const auto = this.bot ? botInput(this.sim, this.o.cfg) : null;
    const input = auto ? { ...auto, start: auto.start || human.start } : human;
    const prevMode = this.sim.mode;
    step(this.sim, input, this.o.cfg);
    this.replay.push(this.sim.tick, input);
    this.handleEvents(this.sim.events);
    if (prevMode !== this.sim.mode) this.ui.sync(this.sim, this.save);
    if (this.sim.mode === 'gameover' && this.sim.modeTick === this.o.cfg.rules.restartDelayTicks) this.ui.setRestartEnabled(true);
  }

  private handleEvents(events: readonly SimEvent[]): void {
    const fx = this.o.cfg.fx;
    const h = this.sim.hero;
    const p = this.o.platform;
    this.sfx.volume = fx.volume;
    this.sfx.pitchJitter = fx.sfxPitchJitter;
    for (const e of events) {
      switch (e.type) {
        case 'start':
          this.particles.clear();
          this.sfx.play('click');
          p.haptic('light');
          p.gameplayStart();
          break;
        case 'jump':
          this.squash.impulse(fx.squashJump);
          this.particles.emit(h.x, h.y, fx.particlesDust, { color: PALETTE.sky, speed: 30, life: 0.3, angle: -Math.PI / 2, spread: Math.PI });
          this.sfx.play('jump');
          break;
        case 'land': {
          const k = Math.min(1, e.impact / 300);
          this.squash.impulse(-fx.squashLand * k);
          this.shake.add(fx.shakeOnLand * k);
          this.particles.emit(h.x, h.y, fx.particlesDust, { color: PALETTE.sky, speed: 40, life: 0.3, angle: -Math.PI / 2, spread: Math.PI });
          this.sfx.play('land');
          break;
        }
        case 'coin':
          this.particles.emit(e.x, e.y, fx.particlesCoin, { color: PALETTE.yellow, speed: 70, life: 0.45 });
          this.sfx.play('coin');
          p.haptic('selection');
          break;
        case 'levelUp':
          this.sfx.play('levelUp');
          p.haptic('success');
          break;
        case 'hit':
          this.hitStop.trigger(fx.hitStopFrames);
          this.shake.add(fx.shakeOnHit);
          this.squash.impulse(-fx.squashLand);
          this.particles.emit(e.x, e.y, fx.particlesHit, { color: PALETTE.red, speed: 110, life: 0.5, size: 2 });
          this.sfx.play('hit');
          p.haptic('heavy');
          break;
        case 'gameover':
          this.onGameOver(e.score);
          break;
      }
    }
  }

  private onGameOver(score: number): void {
    this.sfx.play('gameover');
    this.o.platform.haptic('error');
    this.o.platform.gameplayStop();
    this.save = { ...this.save, best: Math.max(this.save.best, score), plays: this.save.plays + 1 };
    this.persist();
    void this.o.platform.submitScore(score);
  }

  private toggleMute(): void {
    const muted = this.sfx.toggleMute();
    this.save = { ...this.save, muted };
    this.ui.setMuted(muted);
    this.persist();
  }

  private persist(): void {
    void this.o.platform.storageSet(SAVE_KEY, serializeSave(this.save));
  }
}
