/**
 * Версионированные сохранения. Меняете формат → поднимите SAVE_VERSION и добавьте миграцию.
 * Никогда не ломайте старые сейвы игроков.
 */
export const SAVE_KEY = 'mobile-game-template.save'; // ← переименуйте под игру
export const SAVE_VERSION = 2;

export interface SaveData {
  v: typeof SAVE_VERSION;
  best: number;
  muted: boolean;
  plays: number;
}

export function defaultSave(): SaveData {
  return { v: SAVE_VERSION, best: 0, muted: false, plays: 0 };
}

type Raw = Record<string, unknown>;

/** migrations[N] превращает сейв версии N в версию N+1. */
export const migrations: Record<number, (d: Raw) => Raw> = {
  // v1 хранил рекорд в highScore и не знал про счётчик игр
  1: (d) => ({ v: 2, best: d.highScore, muted: d.muted, plays: 0 }),
};

function num(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : fallback;
}

export function parseSave(raw: string | null | undefined): SaveData {
  if (!raw) return defaultSave();
  let data: Raw;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaultSave();
    data = parsed as Raw;
  } catch {
    return defaultSave();
  }
  let v = typeof data.v === 'number' ? data.v : 1;
  if (v > SAVE_VERSION) return defaultSave();
  while (v < SAVE_VERSION) {
    const migrate = migrations[v];
    if (!migrate) return defaultSave();
    data = migrate(data);
    v++;
  }
  return { v: SAVE_VERSION, best: num(data.best, 0), muted: data.muted === true, plays: num(data.plays, 0) };
}

export function serializeSave(d: SaveData): string {
  return JSON.stringify(d);
}
