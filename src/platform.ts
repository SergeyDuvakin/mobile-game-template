/**
 * Единая обёртка над площадками: Telegram Mini App, Яндекс Игры, обычный Web/Safari.
 * Игра вызывает только методы Platform — никаких window.Telegram / YaGames в игровом коде.
 */
import type { UrlFlags } from './debug';

export type PlatformName = 'telegram' | 'yandex' | 'web';
export type HapticKind = 'light' | 'medium' | 'heavy' | 'success' | 'error' | 'selection';

export interface Platform {
  readonly name: PlatformName;
  init(): Promise<void>;
  /** Игра загружена (Telegram ready/expand, Яндекс LoadingAPI.ready) */
  ready(): void;
  /** Яндекс требует сообщать о начале/паузе геймплея */
  gameplayStart(): void;
  gameplayStop(): void;
  haptic(kind: HapticKind): void;
  /** Системная кнопка «Назад» (Telegram BackButton); null — спрятать */
  onBack(cb: (() => void) | null): void;
  storageGet(key: string): Promise<string | null>;
  storageSet(key: string, value: string): Promise<void>;
  /** Хуки монетизации/рейтинга: на web — no-op */
  showInterstitial(): Promise<void>;
  submitScore(score: number): Promise<void>;
}

export const LEADERBOARD_NAME = 'best';

interface TgWebApp {
  initData?: string;
  version?: string;
  ready(): void;
  expand(): void;
  isVersionAtLeast?(v: string): boolean;
  disableVerticalSwipes?(): void;
  HapticFeedback?: {
    impactOccurred(style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft'): void;
    notificationOccurred(type: 'error' | 'success' | 'warning'): void;
    selectionChanged(): void;
  };
  BackButton?: { show(): void; hide(): void; onClick(cb: () => void): void; offClick(cb: () => void): void };
  CloudStorage?: {
    getItem(key: string, cb: (err: unknown, value?: string) => void): void;
    setItem(key: string, value: string, cb?: (err: unknown, ok?: boolean) => void): void;
  };
}

interface YaSdk {
  features?: { LoadingAPI?: { ready(): void }; GameplayAPI?: { start(): void; stop(): void } };
  adv?: { showFullscreenAdv(o: { callbacks: { onClose?: (shown: boolean) => void; onError?: (e: unknown) => void } }): void };
  leaderboards?: { setScore?(name: string, score: number): Promise<void> };
  getLeaderboards?(): Promise<{ setLeaderboardScore(name: string, score: number): Promise<void> }>;
}

declare global {
  interface Window {
    Telegram?: { WebApp?: TgWebApp };
    YaGames?: { init(): Promise<YaSdk> };
  }
}

export function loadScript(src: string, timeoutMs = 4000): Promise<boolean> {
  return new Promise((resolve) => {
    const s = document.createElement('script');
    const timer = setTimeout(() => resolve(false), timeoutMs);
    s.src = src;
    s.async = true;
    s.onload = () => {
      clearTimeout(timer);
      resolve(true);
    };
    s.onerror = () => {
      clearTimeout(timer);
      resolve(false);
    };
    document.head.appendChild(s);
  });
}

class WebPlatform implements Platform {
  readonly name: PlatformName = 'web';
  async init(): Promise<void> {}
  ready(): void {}
  gameplayStart(): void {}
  gameplayStop(): void {}
  haptic(kind: HapticKind): void {
    const ms = kind === 'heavy' || kind === 'error' ? 30 : 10;
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(ms);
  }
  onBack(_cb: (() => void) | null): void {}
  async storageGet(key: string): Promise<string | null> {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  async storageSet(key: string, value: string): Promise<void> {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* приватный режим Safari */
    }
  }
  async showInterstitial(): Promise<void> {}
  async submitScore(_score: number): Promise<void> {}
}

class TelegramPlatform extends WebPlatform {
  override readonly name: PlatformName = 'telegram';
  private backCb: (() => void) | null = null;
  constructor(private readonly tg: TgWebApp) {
    super();
  }
  override ready(): void {
    this.tg.ready();
    this.tg.expand();
    this.tg.disableVerticalSwipes?.();
  }
  override haptic(kind: HapticKind): void {
    const hf = this.tg.HapticFeedback;
    if (!hf) return;
    if (kind === 'success' || kind === 'error') hf.notificationOccurred(kind);
    else if (kind === 'selection') hf.selectionChanged();
    else hf.impactOccurred(kind);
  }
  override onBack(cb: (() => void) | null): void {
    const bb = this.tg.BackButton;
    if (!bb) return;
    if (this.backCb) bb.offClick(this.backCb);
    this.backCb = cb;
    if (cb) {
      bb.onClick(cb);
      bb.show();
    } else bb.hide();
  }
  private cloud(): TgWebApp['CloudStorage'] {
    return this.tg.isVersionAtLeast?.('6.9') ? this.tg.CloudStorage : undefined;
  }
  override async storageGet(key: string): Promise<string | null> {
    const cs = this.cloud();
    const local = await super.storageGet(key);
    if (!cs) return local;
    const remote = await new Promise<string | null>((resolve) => cs.getItem(key, (err, v) => resolve(err || !v ? null : v)));
    return remote ?? local;
  }
  override async storageSet(key: string, value: string): Promise<void> {
    await super.storageSet(key, value); // локальная копия — fallback
    this.cloud()?.setItem(key, value);
  }
}

class YandexPlatform extends WebPlatform {
  override readonly name: PlatformName = 'yandex';
  constructor(private readonly sdk: YaSdk) {
    super();
  }
  override ready(): void {
    this.sdk.features?.LoadingAPI?.ready();
  }
  override gameplayStart(): void {
    this.sdk.features?.GameplayAPI?.start();
  }
  override gameplayStop(): void {
    this.sdk.features?.GameplayAPI?.stop();
  }
  override showInterstitial(): Promise<void> {
    return new Promise((resolve) => {
      if (!this.sdk.adv) return resolve();
      this.sdk.adv.showFullscreenAdv({ callbacks: { onClose: () => resolve(), onError: () => resolve() } });
    });
  }
  override async submitScore(score: number): Promise<void> {
    try {
      if (this.sdk.leaderboards?.setScore) await this.sdk.leaderboards.setScore(LEADERBOARD_NAME, score);
      else await (await this.sdk.getLeaderboards?.())?.setLeaderboardScore(LEADERBOARD_NAME, score);
    } catch (e) {
      console.warn('[yandex] лидерборд недоступен', e);
    }
  }
}

/** Мягкое определение площадки: SDK грузятся только там, где они нужны. */
export async function detectPlatform(flags: Pick<UrlFlags, 'platform'>, loc: Location = window.location): Promise<Platform> {
  const wantTg = flags.platform === 'telegram' || loc.hash.includes('tgWebAppData');
  if (wantTg && (window.Telegram?.WebApp || (await loadScript('https://telegram.org/js/telegram-web-app.js')))) {
    const tg = window.Telegram?.WebApp;
    if (tg && tg.initData !== undefined) return new TelegramPlatform(tg);
  }
  const wantYa = flags.platform === 'yandex' || /(^|\.)yandex\.|playhop|games\.s3\.yandex/.test(loc.hostname);
  if (wantYa && (window.YaGames || (await loadScript('/sdk.js')))) {
    try {
      const sdk = await Promise.race([
        window.YaGames?.init(),
        new Promise<undefined>((r) => setTimeout(() => r(undefined), 5000)),
      ]);
      if (sdk) return new YandexPlatform(sdk);
    } catch (e) {
      console.warn('[yandex] YaGames.init() не удался, работаем как web', e);
    }
  }
  return new WebPlatform();
}
