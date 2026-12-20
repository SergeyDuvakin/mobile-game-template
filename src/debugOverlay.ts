/**
 * Лёгкий debug-оверлей (?grid=1 или тумблер в ?debug=1).
 * pointer-events: none — не перехватывает тапы по игре.
 */
import type { GameConfig } from './config';
import { readSafeArea } from './replay';
import type { SimState } from './sim/types';
import { UI_TOKENS } from './uiTokens';

export interface OverlaySource {
  canvas: HTMLCanvasElement;
  getSim(): SimState;
  getCfg(): GameConfig;
  getFps(): number;
}

export interface DebugOverlay {
  visible: boolean;
  setVisible(on: boolean): void;
  destroy(): void;
}

export function mountDebugOverlay(src: OverlaySource, startVisible: boolean): DebugOverlay {
  const layer = document.createElement('canvas');
  layer.id = 'debug-overlay';
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText = `position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:${UI_TOKENS.z.overlay}`;
  document.body.appendChild(layer);
  const ctx = layer.getContext('2d');
  let visible = startVisible;
  let raf = 0;

  const resize = () => {
    const dpr = window.devicePixelRatio || 1;
    layer.width = Math.max(1, Math.round(window.innerWidth * dpr));
    layer.height = Math.max(1, Math.round(window.innerHeight * dpr));
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const draw = () => {
    raf = requestAnimationFrame(draw);
    if (!ctx) return;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    if (!visible) return;
    const cfg = src.getCfg();
    drawGrid(ctx, cfg.debug.overlayGridPx);
    drawSafeArea(ctx);
    drawHitboxes(ctx, src);
    drawTouchZones(ctx, src.canvas);
    drawFps(ctx, src.getFps());
  };

  resize();
  window.addEventListener('resize', resize);
  raf = requestAnimationFrame(draw);

  return {
    get visible() {
      return visible;
    },
    setVisible(on: boolean) {
      visible = on;
    },
    destroy() {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      layer.remove();
    },
  };
}

function drawGrid(ctx: CanvasRenderingContext2D, step: number): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  ctx.save();
  ctx.strokeStyle = 'rgba(244,244,244,0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= w; x += step) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, h);
  }
  for (let y = 0; y <= h; y += step) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(244,244,244,0.7)';
  ctx.font = '10px monospace';
  ctx.textBaseline = 'top';
  for (let x = 0; x <= w; x += step * 2) ctx.fillText(String(x), x + 2, 2);
  ctx.restore();
}

function drawSafeArea(ctx: CanvasRenderingContext2D): void {
  const s = readSafeArea(document);
  ctx.save();
  ctx.strokeStyle = '#73eff7';
  ctx.lineWidth = 2;
  ctx.strokeRect(s.left + 1, s.top + 1, window.innerWidth - s.left - s.right - 2, window.innerHeight - s.top - s.bottom - 2);
  ctx.restore();
}

function mapLogical(canvas: HTMLCanvasElement, x: number, y: number, logicalW: number, logicalH: number): { x: number; y: number } {
  const r = canvas.getBoundingClientRect();
  return { x: r.left + (x / logicalW) * r.width, y: r.top + (y / logicalH) * r.height };
}

function drawHitboxes(ctx: CanvasRenderingContext2D, src: OverlaySource): void {
  const s = src.getSim();
  const cfg = src.getCfg();
  const W = cfg.view.width;
  const H = cfg.view.height;
  const r = src.canvas.getBoundingClientRect();
  const sx = r.width / W;
  const sy = r.height / H;
  ctx.save();
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#a7f070';
  const hx = s.hero.x - cfg.hero.width / 2;
  const hy = s.hero.y - cfg.hero.height;
  const hp = mapLogical(src.canvas, hx, hy, W, H);
  ctx.strokeRect(hp.x, hp.y, cfg.hero.width * sx, cfg.hero.height * sy);
  ctx.strokeStyle = '#ffcd75';
  for (const it of s.items) {
    const p = mapLogical(src.canvas, it.x - it.r, it.y - it.r, W, H);
    ctx.strokeRect(p.x, p.y, it.r * 2 * sx, it.r * 2 * sy);
  }
  ctx.restore();
}

function drawTouchZones(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement): void {
  const r = canvas.getBoundingClientRect();
  ctx.save();
  ctx.strokeStyle = 'rgba(239,125,87,0.85)';
  ctx.setLineDash([4, 3]);
  ctx.strokeRect(r.left, r.top, r.width / 3, r.height);
  ctx.strokeRect(r.left + r.width / 3, r.top, r.width / 3, r.height);
  ctx.strokeRect(r.left + (2 * r.width) / 3, r.top, r.width / 3, r.height);
  ctx.restore();
}

function drawFps(ctx: CanvasRenderingContext2D, fps: number): void {
  ctx.save();
  ctx.fillStyle = 'rgba(26,28,44,0.75)';
  ctx.fillRect(8, window.innerHeight - 28, 72, 20);
  ctx.fillStyle = '#f4f4f4';
  ctx.font = '12px monospace';
  ctx.textBaseline = 'middle';
  ctx.fillText(Math.round(fps) + ' FPS', 14, window.innerHeight - 18);
  ctx.restore();
}
