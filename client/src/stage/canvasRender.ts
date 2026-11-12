// Отрисовка сцены на canvas по состоянию интерпретатора.
// Нужна для записи видео и для проигрывателя образца в режиме «Повтори».
import type { Scene } from '../model/types';
import { GRID_W, allFrames } from '../model/types';
import { imageUrl } from '../library';
import type { SpriteState } from '../interpreter';

const cache = new Map<string, HTMLImageElement>();

function img(url: string | null): HTMLImageElement | null {
  if (!url) return null;
  let im = cache.get(url);
  if (!im) {
    im = new Image();
    im.decoding = 'async';
    im.src = url;
    cache.set(url, im);
  }
  return im.complete && im.naturalWidth > 0 ? im : null;
}

/** Заранее загрузить все картинки сцен, чтобы в первом кадре видео ничего не мигало */
export async function preloadScenes(scenes: Scene[]): Promise<void> {
  const urls = new Set<string>();
  for (const s of scenes) {
    const bg = imageUrl(s.background);
    if (bg) urls.add(bg);
    for (const c of s.characters) for (const f of allFrames(c)) { const u = imageUrl(f); if (u) urls.add(u); }
  }
  await Promise.all([...urls].map((u) => new Promise<void>((ok) => {
    const im = img(u) ?? cache.get(u)!;
    if (im.complete) return ok();
    im.onload = () => ok();
    im.onerror = () => ok();
  })));
}

const TEXT_SIZES = { small: 16, medium: 26, large: 40 };
const FONT = "800 {s}px Nunito, system-ui, sans-serif";

function wrap(text: string): string[] {
  const lines: string[] = [];
  let cur = '';
  for (const w of text.split(/\s+/)) {
    if ((cur + ' ' + w).trim().length > 18 && cur) {
      lines.push(cur);
      cur = w;
    } else cur = (cur + ' ' + w).trim();
  }
  if (cur) lines.push(cur);
  return lines;
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** Нарисовать сцену. Координаты внутри — как у SVG-сцены 480×360. */
export function drawScene(g: CanvasRenderingContext2D, scene: Scene, sprites: Map<string, SpriteState>, width: number) {
  const cell = 24;
  const k = width / (GRID_W * cell);
  g.save();
  g.setTransform(k, 0, 0, k, 0, 0);
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 480, 360);
  const bg = img(imageUrl(scene.background));
  if (bg) {
    // Как preserveAspectRatio="slice"
    const s = Math.max(480 / bg.naturalWidth, 360 / bg.naturalHeight);
    const w = bg.naturalWidth * s;
    const h = bg.naturalHeight * s;
    g.drawImage(bg, (480 - w) / 2, (360 - h) / 2, w, h);
  }
  for (const t of scene.texts) {
    g.font = FONT.replace('{s}', String(TEXT_SIZES[t.size]));
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 3;
    g.strokeStyle = t.color === '#ffffff' ? '#2b2b3a' : '#ffffff';
    g.strokeText(t.text, t.x * cell, t.y * cell);
    g.fillStyle = t.color;
    g.fillText(t.text, t.x * cell, t.y * cell);
  }
  for (const c of scene.characters) {
    const s = sprites.get(c.id);
    if (!s || s.opacity <= 0) continue;
    const im = img(imageUrl(allFrames(c)[s.frame] ?? c.image));
    if (!im) continue;
    const w = s.w * cell;
    const h = s.h * cell;
    // Вписать картинку в рамку персонажа с сохранением пропорций
    const fit = Math.min(w / im.naturalWidth, h / im.naturalHeight);
    const iw = im.naturalWidth * fit;
    const ih = im.naturalHeight * fit;
    g.save();
    g.globalAlpha = s.opacity;
    g.translate((s.x + 0.5) * cell, (s.y + 0.5 - s.hop) * cell);
    g.rotate((s.angle * Math.PI) / 180);
    g.scale(s.scale / 100, s.scale / 100);
    g.drawImage(im, -iw / 2, -ih / 2, iw, ih);
    g.restore();
  }
  for (const c of scene.characters) {
    const s = sprites.get(c.id);
    if (!s || !s.say || !s.visible) continue;
    const lines = wrap(s.say);
    const x = (s.x + 0.5) * cell;
    const top = (s.y + 0.5 - s.hop - (s.h * s.scale) / 200) * cell;
    const w = Math.max(40, Math.min(200, Math.max(...lines.map((l) => l.length)) * 8.5 + 20));
    const h = lines.length * 18 + 14;
    const bx = Math.min(480 - w - 2, Math.max(2, x - w / 2));
    const by = Math.max(2, top - h - 12);
    g.fillStyle = '#fff';
    g.strokeStyle = '#2b2b3a';
    g.lineWidth = 2;
    roundRect(g, bx, by, w, h, 12);
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(x - 6, by + h - 1);
    g.lineTo(x, by + h + 10);
    g.lineTo(x + 6, by + h - 1);
    g.fill();
    g.stroke();
    g.fillRect(x - 5, by + h - 4, 10, 5);
    g.font = FONT.replace('800', '700').replace('{s}', '15');
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#2b2b3a';
    lines.forEach((l, i) => g.fillText(l, bx + w / 2, by + 22 + i * 18));
  }
  g.restore();
}
