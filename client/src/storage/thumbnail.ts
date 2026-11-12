// Миниатюра первой сцены для списка проектов в облаке.
import type { Scene } from '../model/types';
import { characterSize, imageUrl } from '../library';
import { loadImage } from './images';

export async function sceneThumbnail(scene: Scene, w = 160, h = 120): Promise<string | null> {
  try {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, h);
    const bg = imageUrl(scene.background);
    if (bg) g.drawImage(await loadImage(bg), 0, 0, w, h);
    const cell = w / 20;
    for (const ch of scene.characters) {
      if (!ch.start.visible) continue;
      const url = imageUrl(ch.image);
      if (!url) continue;
      const img = await loadImage(url);
      const s = characterSize(ch);
      const k = ch.start.scale / 100;
      const cw = s.w * cell * k;
      const chh = s.h * cell * k;
      g.save();
      g.translate((ch.start.x + 0.5) * cell, (ch.start.y + 0.5) * cell);
      g.rotate((ch.start.angle * Math.PI) / 180);
      g.drawImage(img, -cw / 2, -chh / 2, cw, chh);
      g.restore();
    }
    return c.toDataURL('image/jpeg', 0.7);
  } catch {
    return null;
  }
}
