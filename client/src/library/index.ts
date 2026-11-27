// Каталоги библиотеки. Рисунки подгружаются отдельным чанком при первом обращении,
// файлы из админ-панели — с сервера (GET /api/assets), если он доступен.
import type { BackgroundRef, Character, ImageRef } from '../model/types';
import type { LibItem, Names, SoundItem } from './types';
import { SOUNDS } from './sounds';
import { api } from '../storage/api';
import { HAS_SERVER } from '../app/features';

export type { LibItem, SoundItem, Names };

let characters: LibItem[] = [];
let backgrounds: LibItem[] = [];
let sounds: SoundItem[] = SOUNDS;
let loading: Promise<void> | null = null;
const byId = new Map<string, LibItem>();
const urlCache = new Map<string, string>();

function svgToUrl(svg: string): string {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

export function loadLibrary(): Promise<void> {
  if (!loading) {
    loading = (async () => {
      const [c, b] = await Promise.all([import('./characters'), import('./backgrounds')]);
      characters = c.CHARACTERS.slice();
      backgrounds = b.BACKGROUNDS.slice();
      for (const it of [...characters, ...backgrounds]) byId.set(it.id, it);
      // Кадры анимации регистрируются как отдельные картинки: <id>--2, <id>--3…
      for (const it of characters) {
        it.frames?.forEach((svg, i) => byId.set(frameId(it.id, i), { id: frameId(it.id, i), category: 'frames', names: it.names, svg }));
      }
      // Дополнения из админ-панели. Без сервера просто пропускаем.
      if (HAS_SERVER) try {
        const extra = await api.get<{ items: ServerAsset[] }>('/api/assets', { timeoutMs: 3000 });
        for (const a of extra.items) {
          const names: Names = { ky: a.name_ky, ru: a.name_ru, en: a.name_en };
          if (a.kind === 'sound') {
            sounds.push({ id: a.id, names, url: a.url });
          } else {
            const item: LibItem = { id: a.id, category: a.category, names, url: a.url };
            byId.set(item.id, item);
            (a.kind === 'background' ? backgrounds : characters).push(item);
          }
        }
      } catch {
        /* сервер недоступен — работаем со встроенной библиотекой */
      }
    })();
  }
  return loading;
}

interface ServerAsset {
  id: string;
  kind: 'character' | 'background' | 'sound';
  url: string;
  name_ky: string;
  name_ru: string;
  name_en: string;
  category: string;
}

const frameId = (id: string, i: number) => `${id}--${i + 2}`;

/** Дополнительные кадры библиотечного персонажа, как ссылки для проекта */
export function libraryFrames(id: string): ImageRef[] {
  const it = byId.get(id);
  return (it?.frames ?? []).map((_, i) => ({ type: 'library', id: frameId(id, i) }));
}

export const getCharacters = () => characters;
export const getBackgrounds = () => backgrounds;
export const getSounds = () => sounds;
export const getLibItem = (id: string) => byId.get(id);
export const getSound = (id: string) => sounds.find((s) => s.id === id);

export function libName(names: Names | undefined, lang: string): string {
  if (!names) return '';
  return names[lang] ?? names.ru ?? names.en ?? '';
}

/** URL картинки для <image href> и <img src> */
export function imageUrl(ref: ImageRef | BackgroundRef): string | null {
  if (ref.type === 'none') return null;
  if (ref.type === 'custom') return ref.data;
  const cached = urlCache.get(ref.id);
  if (cached) return cached;
  const it = byId.get(ref.id);
  if (!it) return null;
  const url = it.svg ? svgToUrl(it.svg) : (it.url ?? null);
  if (url) urlCache.set(ref.id, url);
  return url;
}

/** Размер персонажа в клетках сцены при масштабе 100 % */
export const CHAR_CELLS = 3.4;
export function characterSize(c: Character): { w: number; h: number } {
  if (c.image.type === 'custom' && c.image.w && c.image.h) {
    const k = CHAR_CELLS / Math.max(c.image.w, c.image.h);
    return { w: c.image.w * k, h: c.image.h * k };
  }
  return { w: CHAR_CELLS, h: CHAR_CELLS };
}

/** Поиск по названию на всех языках */
export function searchItems<T extends { names: Names }>(items: T[], q: string): T[] {
  const s = q.trim().toLowerCase();
  if (!s) return items;
  return items.filter((it) => Object.values(it.names).some((n) => n.toLowerCase().includes(s)));
}
