import { uid } from './ids';
import { defaultValue } from './blocks';
import type { Block, BlockType, Character, ImageRef, Project, Scene } from './types';
import { FORMAT_ID, FORMAT_VERSION } from './types';

export function createBlock(type: BlockType, value?: number | string): Block {
  const b: Block = { id: uid('b'), type };
  const v = value ?? defaultValue(type);
  if (v !== undefined) b.value = v;
  if (type === 'REPEAT') b.children = [];
  return b;
}

export function createCharacter(name: string, image: ImageRef, x = 10, y = 7): Character {
  return {
    id: uid('c'),
    name,
    image,
    start: { x, y, angle: 0, scale: 100, visible: true },
    sounds: [],
    scripts: [],
  };
}

export function createScene(): Scene {
  return { id: uid('s'), background: { type: 'none' }, texts: [], characters: [] };
}

export function createProject(title: string, firstCharacter?: Character): Project {
  const scene = createScene();
  if (firstCharacter) scene.characters.push(firstCharacter);
  return {
    format: FORMAT_ID,
    version: FORMAT_VERSION,
    title,
    activeSceneId: scene.id,
    scenes: [scene],
  };
}

/** Глубокая копия блока с новыми id. */
export function cloneBlock(b: Block): Block {
  const c: Block = { ...b, id: uid('b') };
  if (b.children) c.children = b.children.map(cloneBlock);
  return c;
}

export function cloneCharacter(ch: Character): Character {
  return {
    ...structuredCloneSafe(ch),
    id: uid('c'),
    scripts: ch.scripts.map((s) => ({ ...s, id: uid('sc'), blocks: s.blocks.map(cloneBlock) })),
    sounds: ch.sounds.map((s) => ({ ...s })),
  };
}

function structuredCloneSafe<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}
