// Проверка файла проекта «по схеме». Своя реализация без зависимостей:
// всё, что не проходит, превращается в понятный ключ ошибки, редактор не ломается.
import { BLOCKS, clampValue } from './blocks';
import { uid } from './ids';
import type {
  BackgroundRef, Block, BlockType, Character, ImageRef, Project, Scene, Script,
  SoundRecording, StageText, TextSize,
} from './types';
import {
  FORMAT_ID, FORMAT_VERSION, GRID_H, GRID_W, MAX_CHARACTERS, MAX_RECORDINGS,
  MAX_FRAMES, MAX_REPEAT_DEPTH, MAX_SCENES, TEXT_COLORS,
} from './types';

export class ProjectError extends Error {
  constructor(public key: string, public detail?: string) {
    super(key + (detail ? `: ${detail}` : ''));
  }
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const fail = (detail: string): never => {
  throw new ProjectError('error.fileInvalid', detail);
};
const str = (v: unknown, path: string, max = 200): string => {
  if (typeof v !== 'string') fail(`${path}: string expected`);
  return (v as string).slice(0, max);
};
const num = (v: unknown, path: string, min: number, max: number): number => {
  if (typeof v !== 'number' || !Number.isFinite(v)) fail(`${path}: number expected`);
  return Math.min(max, Math.max(min, v as number));
};
const arr = (v: unknown, path: string, maxLen: number): unknown[] => {
  if (!Array.isArray(v)) fail(`${path}: array expected`);
  if ((v as unknown[]).length > maxLen) fail(`${path}: too many items`);
  return v as unknown[];
};

/** data:image/png|jpeg|svg+xml;base64,... или data:audio/... */
const DATA_IMAGE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
const DATA_AUDIO = /^data:audio\/[a-z0-9.+-]+(;codecs=[a-z0-9.,"-]+)?;base64,[A-Za-z0-9+/=]+$/i;
const LIB_ID = /^[a-z0-9_-]{1,40}$/;

function image(v: unknown, path: string): ImageRef {
  if (!isObj(v)) return fail(`${path}: object expected`);
  if (v.type === 'library') {
    const id = str(v.id, `${path}.id`, 40);
    if (!LIB_ID.test(id)) fail(`${path}.id: bad id`);
    return { type: 'library', id };
  }
  if (v.type === 'custom') {
    const data = str(v.data, `${path}.data`, 4_000_000);
    if (!DATA_IMAGE.test(data)) fail(`${path}.data: bad image`);
    const r: ImageRef = { type: 'custom', data };
    if (typeof v.w === 'number' && typeof v.h === 'number') {
      r.w = num(v.w, `${path}.w`, 1, 4096);
      r.h = num(v.h, `${path}.h`, 1, 4096);
    }
    return r;
  }
  return fail(`${path}.type: unknown`);
}

function background(v: unknown, path: string): BackgroundRef {
  if (isObj(v) && v.type === 'none') return { type: 'none' };
  return image(v, path);
}

function blocks(v: unknown, path: string, depth: number): Block[] {
  if (depth > MAX_REPEAT_DEPTH) fail(`${path}: repeat nested too deep`);
  return arr(v, path, 200).map((b, i) => {
    const p = `${path}[${i}]`;
    if (!isObj(b)) return fail(`${p}: object expected`);
    const type = str(b.type, `${p}.type`, 40) as BlockType;
    if (!BLOCKS[type]) fail(`${p}.type: unknown block ${type}`);
    const out: Block = { id: typeof b.id === 'string' && b.id.length < 64 ? b.id : uid('b'), type };
    const val = clampValue(type, b.value);
    if (val !== undefined) out.value = val;
    if (type === 'REPEAT') out.children = b.children === undefined ? [] : blocks(b.children, `${p}.children`, depth + 1);
    return out;
  });
}

function script(v: unknown, path: string): Script {
  if (!isObj(v)) return fail(`${path}: object expected`);
  return {
    id: typeof v.id === 'string' ? v.id.slice(0, 64) : uid('sc'),
    x: num(v.x ?? 0, `${path}.x`, -5000, 5000),
    y: num(v.y ?? 0, `${path}.y`, -5000, 5000),
    blocks: blocks(v.blocks, `${path}.blocks`, 1),
  };
}

function sound(v: unknown, path: string): SoundRecording {
  if (!isObj(v)) return fail(`${path}: object expected`);
  const data = str(v.data, `${path}.data`, 3_000_000);
  if (!DATA_AUDIO.test(data)) fail(`${path}.data: bad audio`);
  return {
    id: typeof v.id === 'string' ? v.id.slice(0, 64) : uid('r'),
    name: typeof v.name === 'string' ? v.name.slice(0, 40) : '',
    data,
    duration: num(v.duration ?? 0, `${path}.duration`, 0, 11),
  };
}

function character(v: unknown, path: string): Character {
  if (!isObj(v)) return fail(`${path}: object expected`);
  const s = isObj(v.start) ? v.start : {};
  const frames = v.frames === undefined ? [] : arr(v.frames, `${path}.frames`, MAX_FRAMES - 1).map((f, i) => image(f, `${path}.frames[${i}]`));
  return {
    id: typeof v.id === 'string' ? v.id.slice(0, 64) : uid('c'),
    name: str(v.name ?? '', `${path}.name`, 40),
    image: image(v.image, `${path}.image`),
    ...(frames.length ? { frames } : {}),
    start: {
      x: num(s.x ?? 10, `${path}.start.x`, 0, GRID_W - 0.001),
      y: num(s.y ?? 7, `${path}.start.y`, 0, GRID_H - 0.001),
      angle: num(s.angle ?? 0, `${path}.start.angle`, -3600, 3600),
      scale: num(s.scale ?? 100, `${path}.start.scale`, 25, 400),
      visible: s.visible !== false,
    },
    sounds: arr(v.sounds ?? [], `${path}.sounds`, MAX_RECORDINGS).map((x, i) => sound(x, `${path}.sounds[${i}]`)),
    scripts: arr(v.scripts ?? [], `${path}.scripts`, 100).map((x, i) => script(x, `${path}.scripts[${i}]`)),
  };
}

const SIZES: TextSize[] = ['small', 'medium', 'large'];

function text(v: unknown, path: string): StageText {
  if (!isObj(v)) return fail(`${path}: object expected`);
  const color = typeof v.color === 'string' && TEXT_COLORS.includes(v.color) ? v.color : '#000000';
  return {
    id: typeof v.id === 'string' ? v.id.slice(0, 64) : uid('t'),
    text: str(v.text, `${path}.text`, 80),
    x: num(v.x ?? 10, `${path}.x`, 0, GRID_W),
    y: num(v.y ?? 2, `${path}.y`, 0, GRID_H),
    size: SIZES.includes(v.size as TextSize) ? (v.size as TextSize) : 'medium',
    color,
  };
}

function scene(v: unknown, path: string): Scene {
  if (!isObj(v)) return fail(`${path}: object expected`);
  return {
    id: typeof v.id === 'string' ? v.id.slice(0, 64) : uid('s'),
    background: background(v.background ?? { type: 'none' }, `${path}.background`),
    texts: arr(v.texts ?? [], `${path}.texts`, 50).map((x, i) => text(x, `${path}.texts[${i}]`)),
    characters: arr(v.characters ?? [], `${path}.characters`, MAX_CHARACTERS).map((x, i) =>
      character(x, `${path}.characters[${i}]`),
    ),
  };
}

/** Миграции старых версий формата. Сейчас версия одна. */
function migrate(raw: Obj): Obj {
  return raw;
}

export function validateProject(raw: unknown): Project {
  if (!isObj(raw)) throw new ProjectError('error.fileInvalid', 'root');
  if (raw.format !== FORMAT_ID) throw new ProjectError('error.fileNotProject');
  if (typeof raw.version !== 'number' || raw.version > FORMAT_VERSION || raw.version < 1) {
    throw new ProjectError('error.fileVersion');
  }
  const m = migrate(raw);
  const scenes = arr(m.scenes, 'scenes', MAX_SCENES).map((s, i) => scene(s, `scenes[${i}]`));
  if (scenes.length === 0) fail('scenes: empty');
  // Уникальность id — иначе стор запутается
  const seen = new Set<string>();
  const fix = <T extends { id: string }>(o: T, p: string) => {
    if (seen.has(o.id)) o.id = uid(p);
    seen.add(o.id);
  };
  for (const s of scenes) {
    fix(s, 's');
    s.texts.forEach((t) => fix(t, 't'));
    for (const c of s.characters) {
      fix(c, 'c');
      c.scripts.forEach((sc) => fix(sc, 'sc'));
      const walk = (bs: Block[]) => bs.forEach((b) => { fix(b, 'b'); if (b.children) walk(b.children); });
      c.scripts.forEach((sc) => walk(sc.blocks));
    }
  }
  const active = typeof m.activeSceneId === 'string' && scenes.some((s) => s.id === m.activeSceneId)
    ? m.activeSceneId : scenes[0].id;
  return {
    format: FORMAT_ID,
    version: FORMAT_VERSION,
    title: typeof m.title === 'string' ? m.title.slice(0, 60) : '',
    activeSceneId: active,
    scenes,
  };
}

/** Разбор текста файла. Бросает ProjectError. */
export function parseProjectFile(text: string): Project {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new ProjectError('error.fileInvalid', 'json');
  }
  return validateProject(raw);
}
