/**
 * Токены UI: геометрия, типографика, слои, поверхности.
 * Числа канваса HUD читает draw.ts; CSS-переменные выставляет applyUiTokens() → style.css.
 * MIN_HIT_TARGET_PX = 44 — минимум Apple HIG для пальца на iPhone.
 */
import { PALETTE } from './render/palette';

export const MIN_HIT_TARGET_PX = 44;

export const UI_TOKENS = {
  minHitTargetPx: MIN_HIT_TARGET_PX,
  hud: {
    font: 'bold 10px monospace',
    padX: 4,
    padY: 4,
    shadowDx: 1,
    shadowDy: 1,
    scoreLabel: 'ОЧКИ ',
    levelLabel: 'УР ',
    lifeW: 7,
    lifeH: 6,
    lifeGap: 9,
    livesY: 17,
    levelY: 27,
  },
  z: {
    canvas: 1,
    screen: 2,
    hud: 3,
    overlay: 4,
    debugGui: 5,
  },
  surface: {
    bg: PALETTE.ink,
    panel: 'rgba(26, 28, 44, 0.86)',
    text: PALETTE.white,
    accent: PALETTE.yellow,
    accentDark: PALETTE.orange,
    screenScrim: 'rgba(26, 28, 44, 0.55)',
  },
  type: {
    titlePx: 32,
    bodyPx: 16,
    hintPx: 12,
    btnPx: 20,
    iconPx: 20,
  },
  space: {
    screenPadPx: 24,
    screenGapPx: 12,
    hudInsetPx: 8,
    btnMinWidthPx: 180,
    btnMinHeightPx: 52,
    iconRadiusPx: 8,
    btnRadiusPx: 10,
  },
} as const;

/** Прокидывает токены в CSS-переменные :root, чтобы style.css и canvas HUD не разъезжались. */
export function applyUiTokens(root: HTMLElement = document.documentElement): void {
  const s = root.style;
  const t = UI_TOKENS;
  s.setProperty('--bg', t.surface.bg);
  s.setProperty('--panel', t.surface.panel);
  s.setProperty('--text', t.surface.text);
  s.setProperty('--accent', t.surface.accent);
  s.setProperty('--accent-dark', t.surface.accentDark);
  s.setProperty('--screen-scrim', t.surface.screenScrim);
  s.setProperty('--min-hit', t.minHitTargetPx + 'px');
  s.setProperty('--z-screen', String(t.z.screen));
  s.setProperty('--z-hud', String(t.z.hud));
  s.setProperty('--z-overlay', String(t.z.overlay));
  s.setProperty('--title-size', t.type.titlePx + 'px');
  s.setProperty('--hint-size', t.type.hintPx + 'px');
  s.setProperty('--btn-size', t.type.btnPx + 'px');
  s.setProperty('--icon-size', t.type.iconPx + 'px');
  s.setProperty('--screen-pad', t.space.screenPadPx + 'px');
  s.setProperty('--screen-gap', t.space.screenGapPx + 'px');
  s.setProperty('--hud-inset', t.space.hudInsetPx + 'px');
  s.setProperty('--btn-min-w', t.space.btnMinWidthPx + 'px');
  s.setProperty('--btn-min-h', t.space.btnMinHeightPx + 'px');
  s.setProperty('--icon-radius', t.space.iconRadiusPx + 'px');
  s.setProperty('--btn-radius', t.space.btnRadiusPx + 'px');
}
