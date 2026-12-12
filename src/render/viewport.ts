export interface Viewport {
  /** Целый масштаб логического пикселя в пиксели устройства */
  scale: number;
  cssWidth: number;
  cssHeight: number;
  dpr: number;
}

/**
 * Вписываем логический экран в доступную область (уже без safe-area) ЦЕЛЫМ масштабом
 * в пикселях устройства → пиксель-арт остаётся чётким на iPhone (dpr 2–3).
 */
export function computeViewport(availCssW: number, availCssH: number, dpr: number, logicalW: number, logicalH: number): Viewport {
  const ratio = dpr > 0 ? dpr : 1;
  const scale = Math.max(1, Math.floor(Math.min((availCssW * ratio) / logicalW, (availCssH * ratio) / logicalH)));
  return { scale, cssWidth: (logicalW * scale) / ratio, cssHeight: (logicalH * scale) / ratio, dpr: ratio };
}

export function applyViewport(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, vp: Viewport, logicalW: number, logicalH: number): void {
  canvas.width = logicalW * vp.scale;
  canvas.height = logicalH * vp.scale;
  canvas.style.width = vp.cssWidth + 'px';
  canvas.style.height = vp.cssHeight + 'px';
  ctx.imageSmoothingEnabled = false;
}
