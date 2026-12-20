import './style.css';
import { config, defaultConfig } from './config';
import { mountDebugPanel, parseUrlFlags } from './debug';
import { mountDebugOverlay } from './debugOverlay';
import { Game } from './game';
import { detectPlatform } from './platform';
import { loadAtlases, type Atlas } from './render/atlas';
import { installErrorCapture, serializeBugReport } from './replay';
import { applyUiTokens } from './uiTokens';

const VERSION = '0.1.0';

async function boot(): Promise<void> {
  applyUiTokens();
  installErrorCapture(window);
  const flags = parseUrlFlags(window.location.search);
  const platform = await detectPlatform(flags);
  await platform.init();
  let atlas: Atlas | null = null;
  try {
    atlas = (await loadAtlases('assets/')).get('atlas') ?? null;
  } catch (e) {
    console.warn('[atlas] не загрузился — greybox-режим', e);
  }
  const game = new Game({ cfg: config, flags, platform, atlas, version: VERSION });
  await game.loadSave();
  if (flags.e2e || flags.debug) game.exposeApi();
  game.start();
  platform.ready();
  const overlay =
    flags.debug || flags.grid
      ? mountDebugOverlay(
          {
            canvas: game.canvasEl,
            getSim: () => game.sim,
            getCfg: () => config,
            getFps: () => game.getFps(),
          },
          flags.grid,
        )
      : null;
  if (flags.debug) {
    await mountDebugPanel(config, defaultConfig, {
      copyBugReport: () => serializeBugReport(game.makeBugReport()),
      gridOn: Boolean(overlay?.visible),
      setGrid: (on) => overlay?.setVisible(on),
    });
  }
  document.body.dataset.platform = platform.name;
  document.body.dataset.atlas = atlas ? 'loaded' : 'greybox';
}

void boot();
