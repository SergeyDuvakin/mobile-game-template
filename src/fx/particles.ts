import { createRng, nextFloat, type Rng } from '../sim/rng';

export interface Particle {
  alive: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface EmitOptions {
  color: string;
  speed: number;
  life: number;
  size?: number;
  /** Конус направления: угол (рад) и разброс; по умолчанию во все стороны */
  angle?: number;
  spread?: number;
}

/** Лёгкий пул частиц без аллокаций в игровом цикле. */
export class ParticlePool {
  readonly items: Particle[];
  private readonly rng: Rng;

  constructor(capacity = 256, seed = 7) {
    this.rng = createRng(seed);
    this.items = Array.from({ length: capacity }, () => ({
      alive: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 1, color: '#fff',
    }));
  }

  emit(x: number, y: number, count: number, o: EmitOptions): number {
    let emitted = 0;
    for (const p of this.items) {
      if (emitted >= count) break;
      if (p.alive) continue;
      const angle = (o.angle ?? 0) + (nextFloat(this.rng) - 0.5) * (o.spread ?? Math.PI * 2);
      const speed = o.speed * (0.4 + nextFloat(this.rng) * 0.6);
      p.alive = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.maxLife = o.life * (0.6 + nextFloat(this.rng) * 0.4);
      p.life = p.maxLife;
      p.size = o.size ?? 1;
      p.color = o.color;
      emitted++;
    }
    return emitted;
  }

  update(dt: number, gravity: number): void {
    for (const p of this.items) {
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        continue;
      }
      p.vy += gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  aliveCount(): number {
    let n = 0;
    for (const p of this.items) if (p.alive) n++;
    return n;
  }

  clear(): void {
    for (const p of this.items) p.alive = false;
  }
}
