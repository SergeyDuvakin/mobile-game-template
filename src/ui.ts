import type { SaveData } from './save';
import type { SimState } from './sim/types';

export interface UiHandlers {
  onPlay(): void;
  onRestart(): void;
  onMute(): void;
}

function byId<T extends HTMLElement>(doc: Document, id: string): T {
  const el = doc.getElementById(id);
  if (!el) throw new Error('В index.html нет #' + id);
  return el as T;
}

/** HTML-оверлеи экранов (title / gameover) поверх канваса. body[data-mode] — для e2e. */
export class Ui {
  private readonly title: HTMLElement;
  private readonly gameover: HTMLElement;
  private readonly restart: HTMLButtonElement;
  private readonly mute: HTMLButtonElement;
  private readonly score: HTMLElement;
  private readonly best: HTMLElement;

  constructor(
    private readonly doc: Document,
    handlers: UiHandlers,
  ) {
    this.title = byId(doc, 'screen-title');
    this.gameover = byId(doc, 'screen-gameover');
    this.restart = byId<HTMLButtonElement>(doc, 'btn-restart');
    this.mute = byId<HTMLButtonElement>(doc, 'btn-mute');
    this.score = byId(doc, 'go-score');
    this.best = byId(doc, 'go-best');
    byId(doc, 'btn-play').addEventListener('click', () => handlers.onPlay());
    this.restart.addEventListener('click', () => handlers.onRestart());
    this.mute.addEventListener('click', () => handlers.onMute());
  }

  sync(s: SimState, save: SaveData): void {
    this.doc.body.dataset.mode = s.mode;
    this.title.classList.toggle('hidden', s.mode !== 'title');
    this.gameover.classList.toggle('hidden', s.mode !== 'gameover');
    if (s.mode === 'gameover') {
      this.score.textContent = String(s.score);
      this.best.textContent = String(save.best);
      this.restart.disabled = true;
    }
  }

  setRestartEnabled(on: boolean): void {
    this.restart.disabled = !on;
  }

  setMuted(muted: boolean): void {
    this.mute.textContent = muted ? '🔇' : '🔊';
    this.mute.setAttribute('aria-pressed', String(muted));
  }
}
