// Действия редактора. Каждое — одна запись в истории отмены.
import type { BackgroundRef, Block, Character, ImageRef, Project, SoundRecording, StageText } from '../model/types';
import { GRID_H, GRID_W, MAX_CHARACTERS, MAX_FRAMES, MAX_RECORDINGS, MAX_SCENES, allFrames } from '../model/types';
import { cloneBlock, cloneCharacter, createBlock, createCharacter, createScene } from '../model/factory';
import { uid } from '../model/ids';
import { BLOCKS } from '../model/blocks';
import { canInsert, insertAt, updateBlock } from '../model/tree';
import { activeScene, mapActiveScene, mapChar, mapScene, mapScript, useProject } from './project';

const st = () => useProject.getState();

// ───── Персонажи ─────

export function addCharacter(name: string, image: ImageRef, frames?: ImageRef[]): string | null {
  const scene = activeScene(st().project);
  if (scene.characters.length >= MAX_CHARACTERS) return null;
  // Новый персонаж встаёт со сдвигом, чтобы не закрывать предыдущего
  const n = scene.characters.length;
  const c = createCharacter(name, image, 8 + (n % 4) * 1.5, 6 + Math.floor(n / 4) * 1.5);
  if (frames?.length) c.frames = frames;
  st().commit((p) => mapActiveScene(p, (s) => ({ ...s, characters: [...s.characters, c] })));
  st().select(c.id);
  return c.id;
}

export function duplicateCharacter(id: string): boolean {
  const scene = activeScene(st().project);
  const src = scene.characters.find((c) => c.id === id);
  if (!src || scene.characters.length >= MAX_CHARACTERS) return false;
  const copy = cloneCharacter(src);
  copy.start = { ...copy.start, x: Math.min(GRID_W - 1, copy.start.x + 1), y: Math.min(GRID_H - 1, copy.start.y + 1) };
  st().commit((p) =>
    mapActiveScene(p, (s) => {
      const i = s.characters.findIndex((c) => c.id === id);
      const list = s.characters.slice();
      list.splice(i + 1, 0, copy);
      return { ...s, characters: list };
    }),
  );
  st().select(copy.id);
  return true;
}

export function deleteCharacter(id: string) {
  st().commit((p) => ({
    ...p,
    scenes: p.scenes.map((s) => ({ ...s, characters: s.characters.filter((c) => c.id !== id) })),
  }));
}

export function updateCharacter(id: string, patch: Partial<Pick<Character, 'name' | 'image'>>) {
  st().commit((p) => mapChar(p, id, (c) => ({ ...c, ...patch })));
}

/** Заменить кадр index (0 — основной рисунок) */
export function setFrame(id: string, index: number, img: ImageRef) {
  st().commit((p) => mapChar(p, id, (c) => {
    const all = allFrames(c);
    all[index] = img;
    return withFrames(c, all);
  }));
}

/** Добавить кадр-копию последнего; возвращает его номер */
export function addFrame(id: string): number | null {
  let idx: number | null = null;
  st().commit((p) => mapChar(p, id, (c) => {
    const all = allFrames(c);
    if (all.length >= MAX_FRAMES) return c;
    all.push(all[all.length - 1]);
    idx = all.length - 1;
    return withFrames(c, all);
  }));
  return idx;
}

export function deleteFrame(id: string, index: number) {
  st().commit((p) => mapChar(p, id, (c) => {
    const all = allFrames(c);
    if (all.length <= 1) return c;
    all.splice(index, 1);
    return withFrames(c, all);
  }));
}

function withFrames(c: Character, all: ImageRef[]): Character {
  const [image, ...rest] = all;
  const out: Character = { ...c, image };
  if (rest.length) out.frames = rest;
  else delete out.frames;
  return out;
}

export function setCharacterStart(id: string, x: number, y: number) {
  const cx = Math.min(GRID_W - 0.01, Math.max(0, x));
  const cy = Math.min(GRID_H - 0.01, Math.max(0, y));
  st().commit((p) => mapChar(p, id, (c) => ({ ...c, start: { ...c.start, x: cx, y: cy } })));
}

// ───── Звукозаписи ─────

export function addRecording(charId: string, rec: Omit<SoundRecording, 'id'>): string | null {
  let id: string | null = null;
  st().commit((p) =>
    mapChar(p, charId, (c) => {
      if (c.sounds.length >= MAX_RECORDINGS) return c;
      id = uid('r');
      return { ...c, sounds: [...c.sounds, { ...rec, id }] };
    }),
  );
  return id;
}

export function deleteRecording(charId: string, recId: string) {
  st().commit((p) => mapChar(p, charId, (c) => ({ ...c, sounds: c.sounds.filter((s) => s.id !== recId) })));
}

// ───── Сцены ─────

export function addScene(): boolean {
  if (st().project.scenes.length >= MAX_SCENES) return false;
  const s = createScene();
  st().commit((p) => ({ ...p, scenes: [...p.scenes, s], activeSceneId: s.id }));
  return true;
}

export function deleteScene(id: string): boolean {
  const p0 = st().project;
  if (p0.scenes.length <= 1) return false;
  st().commit((p) => {
    const idx = p.scenes.findIndex((s) => s.id === id);
    const scenes = p.scenes.filter((s) => s.id !== id);
    const active = p.activeSceneId === id ? scenes[Math.max(0, idx - 1)].id : p.activeSceneId;
    return { ...p, scenes, activeSceneId: active };
  });
  return true;
}

export function moveScene(from: number, to: number) {
  if (from === to) return;
  st().commit((p) => {
    const scenes = p.scenes.slice();
    const [s] = scenes.splice(from, 1);
    scenes.splice(to, 0, s);
    return { ...p, scenes };
  });
}

/** Переключение сцены — не изменение проекта, в историю не пишется */
export function setActiveScene(id: string) {
  st().live((p) => (p.activeSceneId === id ? p : { ...p, activeSceneId: id }));
}

export function setBackground(bg: BackgroundRef) {
  st().commit((p) => mapActiveScene(p, (s) => ({ ...s, background: bg })));
}

// ───── Надписи ─────

export function addText(t: Omit<StageText, 'id'>) {
  st().commit((p) => mapActiveScene(p, (s) => ({ ...s, texts: [...s.texts, { ...t, id: uid('t') }] })));
}

export function updateText(id: string, patch: Partial<StageText>) {
  st().commit((p) => ({
    ...p,
    scenes: p.scenes.map((s) => ({ ...s, texts: s.texts.map((t) => (t.id === id ? { ...t, ...patch } : t)) })),
  }));
}

export function deleteText(id: string) {
  st().commit((p) => ({ ...p, scenes: p.scenes.map((s) => ({ ...s, texts: s.texts.filter((t) => t.id !== id) })) }));
}

// ───── Скрипты ─────

export function setBlockValue(charId: string, scriptId: string, blockId: string, value: number | string) {
  st().commit((p) => mapScript(p, charId, scriptId, (s) => ({ ...s, blocks: updateBlock(s.blocks, blockId, (b) => ({ ...b, value })) })));
}

export function clearScripts(charId: string) {
  st().commit((p) => mapChar(p, charId, (c) => ({ ...c, scripts: [] })));
}

/** Клик по блоку в палитре: добавить в конец последнего активного скрипта */
export function appendFromPalette(charId: string, type: Block['type']): void {
  const s = st();
  const block = createBlock(type);
  const ch = activeScene(s.project).characters.find((c) => c.id === charId);
  if (!ch) return;
  let script = ch.scripts.find((x) => x.id === s.lastScriptId) ?? ch.scripts[ch.scripts.length - 1];
  if (script && !BLOCKS[type].trigger) {
    const blocks = script.blocks;
    let idx = blocks.length;
    // Перед красным блоком, если он уже стоит в конце
    if (idx > 0 && BLOCKS[blocks[idx - 1].type].terminal && !BLOCKS[type].terminal) idx -= 1;
    if (canInsert(blocks, [], idx, [block])) {
      const sid = script.id;
      s.commit((p) => mapScript(p, charId, sid, (sc) => ({ ...sc, blocks: insertAt(sc.blocks, [], idx, [block]) })));
      s.setLastScript(sid);
      return;
    }
  }
  // Иначе — новый скрипт ниже остальных
  const y = ch.scripts.reduce((m, x) => Math.max(m, x.y + 100), 20);
  script = { id: uid('sc'), x: 20, y, blocks: [block] };
  const sc = script;
  s.commit((p) => mapChar(p, charId, (c) => ({ ...c, scripts: [...c.scripts, sc] })));
  s.setLastScript(sc.id);
}

/** Скопировать цепочку другому персонажу (перетаскивание на карточку) */
export function copyChainToCharacter(targetId: string, chain: Block[]) {
  const sc = { id: uid('sc'), x: 20, y: 20, blocks: chain.map(cloneBlock) };
  st().commit((p) =>
    mapChar(p, targetId, (c) => {
      const y = c.scripts.reduce((m, x) => Math.max(m, x.y + 100), 20);
      return { ...c, scripts: [...c.scripts, { ...sc, y }] };
    }),
  );
}

export function setTitle(title: string) {
  st().commit((p) => ({ ...p, title: title.slice(0, 60) }));
}

export function replaceProject(p: Project) {
  st().load(p);
}

export { mapScene };
