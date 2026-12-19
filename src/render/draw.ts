import type { GameConfig } from '../config';
import type { ParticlePool } from '../fx/particles';
import type { SimState } from '../sim/types';
import { UI_TOKENS } from '../uiTokens';
import { drawFrame, frameAt, type Atlas } from './atlas';
import { PALETTE } from './palette';

export interface RenderFx {
  shakeX: number;
  shakeY: number;
  heroScaleX: number;
  heroScaleY: number;
  particles: ParticlePool;
}

/**
 * Рендер кадра. Мир-greybox (небо/земля) — простые прямоугольники; ПЕРСОНАЖИ И ПРЕДМЕТЫ — только из атласа.
 * Если атлас не загрузился, рисуем серые плашки (greybox), игра остаётся играбельной.
 */
export function drawScene(ctx: CanvasRenderingContext2D, s: SimState, cfg: GameConfig, fx: RenderFx, atlas: Atlas | null, timeSec: number): void {
  const { width: W, height: H, groundY } = cfg.view;
  ctx.save();
  ctx.translate(Math.round(fx.shakeX), Math.round(fx.shakeY));
  drawBackground(ctx, W, H, groundY);
  for (const it of s.items) {
    const ok = atlas && drawFrame(ctx, atlas, it.kind === 'coin' ? frameAt(atlas, 'coin', timeSec + it.id * 0.13, 8) : 'rock_0', it.x, it.y, { anchorY: 0.5 });
    if (!ok) {
      ctx.fillStyle = it.kind === 'coin' ? PALETTE.yellow : PALETTE.steel;
      ctx.fillRect(Math.round(it.x - it.r), Math.round(it.y - it.r), it.r * 2, it.r * 2);
    }
  }
  drawHero(ctx, s, cfg, fx, atlas, timeSec);
  for (const p of fx.particles.items) {
    if (!p.alive) continue;
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
  }
  ctx.restore();
  drawHud(ctx, s);
}

function drawBackground(ctx: CanvasRenderingContext2D, W: number, H: number, groundY: number): void {
  const bands = [PALETTE.night, PALETTE.navy, PALETTE.blue, PALETTE.sky];
  const bandH = Math.ceil(groundY / bands.length);
  bands.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(0, i * bandH, W, bandH);
  });
  ctx.fillStyle = PALETTE.green;
  ctx.fillRect(0, groundY, W, 3);
  ctx.fillStyle = PALETTE.slate;
  ctx.fillRect(0, groundY + 3, W, H - groundY - 3);
}

function drawHero(ctx: CanvasRenderingContext2D, s: SimState, cfg: GameConfig, fx: RenderFx, atlas: Atlas | null, timeSec: number): void {
  const h = s.hero;
  if (h.invuln > 0 && Math.floor(h.invuln / 4) % 2 === 0) return;
  // тень на земле
  ctx.fillStyle = PALETTE.ink;
  const shadowW = Math.max(4, Math.round(cfg.hero.width - (cfg.view.groundY - h.y) / 6));
  ctx.fillRect(Math.round(h.x - shadowW / 2), cfg.view.groundY, shadowW, 1);

  const anim = !h.onGround ? 'hero_jump' : Math.abs(h.vx) > 10 ? 'hero_run' : 'hero_idle';
  const name = atlas ? frameAt(atlas, anim, timeSec, anim === 'hero_run' ? 10 : 2) : anim;
  const ok = atlas && drawFrame(ctx, atlas, name, h.x, h.y, { scaleX: fx.heroScaleX, scaleY: fx.heroScaleY, flipX: h.facing < 0 });
  if (!ok) {
    const w = Math.round(cfg.hero.width * fx.heroScaleX);
    const hh = Math.round(cfg.hero.height * fx.heroScaleY);
    ctx.fillStyle = PALETTE.cyan;
    ctx.fillRect(Math.round(h.x - w / 2), Math.round(h.y - hh), w, hh);
  }
}

function drawHud(ctx: CanvasRenderingContext2D, s: SimState): void {
  if (s.mode !== 'play') return;
  const hud = UI_TOKENS.hud;
  ctx.font = hud.font;
  ctx.textBaseline = 'top';
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText(hud.scoreLabel + s.score, hud.padX + hud.shadowDx, hud.padY + hud.shadowDy);
  ctx.fillStyle = PALETTE.white;
  ctx.fillText(hud.scoreLabel + s.score, hud.padX, hud.padY);
  for (let i = 0; i < s.lives; i++) {
    ctx.fillStyle = PALETTE.red;
    ctx.fillRect(hud.padX + i * hud.lifeGap, hud.livesY, hud.lifeW, hud.lifeH);
  }
  ctx.fillStyle = PALETTE.white;
  ctx.fillText(hud.levelLabel + s.level, hud.padX, hud.levelY);
}
