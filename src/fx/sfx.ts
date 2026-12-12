/**
 * Процедурный 8-бит синтезатор на WebAudio (в духе jsfxr), без звуковых файлов.
 * - разблокировка аудио по первому тапу (iOS Safari иначе молчит);
 * - лёгкий разброс высоты, чтобы повторяющиеся звуки не «пилили» уши;
 * - mute-переключатель.
 * Готовые .wav из https://sfxr.me/ можно добавить позже — интерфейс play(name) останется.
 */
export type SfxName = 'jump' | 'land' | 'coin' | 'hit' | 'click' | 'levelUp' | 'gameover';

interface Preset {
  wave: OscillatorType | 'noise';
  freq: number;
  freqEnd: number;
  dur: number;
  vol: number;
}

export const SFX_PRESETS: Record<SfxName, Preset> = {
  jump: { wave: 'square', freq: 320, freqEnd: 640, dur: 0.12, vol: 0.25 },
  land: { wave: 'noise', freq: 900, freqEnd: 200, dur: 0.07, vol: 0.2 },
  coin: { wave: 'square', freq: 880, freqEnd: 1320, dur: 0.1, vol: 0.22 },
  hit: { wave: 'noise', freq: 1200, freqEnd: 100, dur: 0.22, vol: 0.4 },
  click: { wave: 'triangle', freq: 660, freqEnd: 660, dur: 0.05, vol: 0.25 },
  levelUp: { wave: 'square', freq: 523, freqEnd: 1046, dur: 0.25, vol: 0.22 },
  gameover: { wave: 'sawtooth', freq: 440, freqEnd: 90, dur: 0.6, vol: 0.25 },
};

type AudioCtor = typeof AudioContext;

function getAudioCtor(): AudioCtor | undefined {
  const g = globalThis as { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor };
  return g.AudioContext ?? g.webkitAudioContext;
}

export class Sfx {
  muted = false;
  volume = 0.5;
  pitchJitter = 0.06;
  private ctx: AudioContext | null = null;
  private noise: AudioBuffer | null = null;

  /** Вызвать из обработчика жеста пользователя. */
  unlock(): void {
    const Ctor = getAudioCtor();
    if (!Ctor) return;
    if (!this.ctx) this.ctx = new Ctor();
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  installUnlock(target: EventTarget): void {
    const handler = () => this.unlock();
    for (const type of ['pointerdown', 'touchend', 'keydown']) target.addEventListener(type, handler, { passive: true });
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  play(name: SfxName, pitch = 1): void {
    const ctx = this.ctx;
    if (this.muted || !ctx || ctx.state !== 'running') return;
    const p = SFX_PRESETS[name];
    const jitter = 1 + (Math.random() * 2 - 1) * this.pitchJitter;
    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(p.vol * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + p.dur);
    gain.connect(ctx.destination);
    const f0 = p.freq * pitch * jitter;
    const f1 = Math.max(20, p.freqEnd * pitch * jitter);
    if (p.wave === 'noise') {
      const src = ctx.createBufferSource();
      src.buffer = this.getNoise(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(f0, now);
      filter.frequency.exponentialRampToValueAtTime(f1, now + p.dur);
      src.connect(filter).connect(gain);
      src.start(now);
      src.stop(now + p.dur);
      return;
    }
    const osc = ctx.createOscillator();
    osc.type = p.wave;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f1, now + p.dur);
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + p.dur);
  }

  private getNoise(ctx: AudioContext): AudioBuffer {
    if (this.noise) return this.noise;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noise = buf;
    return buf;
  }
}
