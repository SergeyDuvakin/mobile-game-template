/**
 * Атласы спрайтов: public/assets/manifest.json → atlas.png + atlas.json.
 * Собираются скриптом tools/art/pack-atlas.mjs. НИКАКОГО base64 в JS.
 */
export interface AtlasFrame {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface AtlasData {
  frames: Record<string, AtlasFrame>;
  animations: Record<string, string[]>;
  meta: { image: string; size: { w: number; h: number } };
}

export interface ManifestEntry {
  name: string;
  image: string;
  data: string;
}

export interface Manifest {
  version: string;
  atlases: ManifestEntry[];
}

export interface Atlas {
  name: string;
  image: HTMLImageElement;
  data: AtlasData;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Не загрузилась картинка ' + url));
    img.src = url;
  });
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(url + ' → HTTP ' + res.status);
  return (await res.json()) as T;
}

export async function loadAtlases(base = 'assets/'): Promise<Map<string, Atlas>> {
  const manifest = await fetchJson<Manifest>(base + 'manifest.json');
  const v = '?v=' + encodeURIComponent(manifest.version);
  const list = await Promise.all(
    manifest.atlases.map(async (e) => {
      const [image, data] = await Promise.all([loadImage(base + e.image + v), fetchJson<AtlasData>(base + e.data + v)]);
      return { name: e.name, image, data } satisfies Atlas;
    }),
  );
  return new Map(list.map((a) => [a.name, a]));
}

/** Имя кадра анимации по времени (fps). Если анимации нет — само имя как кадр. */
export function frameAt(atlas: Atlas, anim: string, timeSec: number, fps: number): string {
  const frames = atlas.data.animations[anim];
  if (!frames || frames.length === 0) return anim;
  const i = Math.floor(timeSec * fps) % frames.length;
  return frames[i] ?? anim;
}

export interface DrawFrameOptions {
  /** Якорь 0..1 (0.5, 1 = низ по центру — удобно для squash от ног) */
  anchorX?: number;
  anchorY?: number;
  scaleX?: number;
  scaleY?: number;
  flipX?: boolean;
}

export function drawFrame(ctx: CanvasRenderingContext2D, atlas: Atlas, name: string, x: number, y: number, o: DrawFrameOptions = {}): boolean {
  const f = atlas.data.frames[name];
  if (!f) return false;
  const w = Math.max(1, Math.round(f.w * (o.scaleX ?? 1)));
  const h = Math.max(1, Math.round(f.h * (o.scaleY ?? 1)));
  const dx = Math.round(x - w * (o.anchorX ?? 0.5));
  const dy = Math.round(y - h * (o.anchorY ?? 1));
  if (o.flipX) {
    ctx.save();
    ctx.translate(dx + w, dy);
    ctx.scale(-1, 1);
    ctx.drawImage(atlas.image, f.x, f.y, f.w, f.h, 0, 0, w, h);
    ctx.restore();
  } else {
    ctx.drawImage(atlas.image, f.x, f.y, f.w, f.h, dx, dy, w, h);
  }
  return true;
}
