import type { BlockType } from './types';

export type Category = 'events' | 'motion' | 'looks' | 'sound' | 'control' | 'end';

export const CATEGORIES: Category[] = ['events', 'motion', 'looks', 'sound', 'control', 'end'];

export const CATEGORY_COLORS: Record<Category, { fill: string; stroke: string }> = {
  events: { fill: '#ffd23f', stroke: '#c9a100' },
  motion: { fill: '#4f9dff', stroke: '#2d6fc4' },
  looks: { fill: '#a66cff', stroke: '#7443c9' },
  sound: { fill: '#3ccf6e', stroke: '#21934a' },
  control: { fill: '#ff9f43', stroke: '#c9701c' },
  end: { fill: '#ff5c5c', stroke: '#c22f2f' },
};

/** Вид параметра блока */
export type ParamKind =
  | { kind: 'none' }
  | { kind: 'number'; min: number; max: number; def: number }
  | { kind: 'color'; def: number }          // индекс цвета сообщения 0–5
  | { kind: 'text'; maxLength: number; def: string }
  | { kind: 'sound'; def: string }          // id звука библиотеки
  | { kind: 'recording'; def: string }      // id записи персонажа
  | { kind: 'speed'; def: number }          // 0 медленно, 1 обычно, 2 быстро
  | { kind: 'scene'; def: number }          // номер сцены 1–6
  | { kind: 'cell'; def: number };          // клетка сетки: y * 20 + x

export interface BlockDef {
  type: BlockType;
  category: Category;
  param: ParamKind;
  /** Ставится только в начало скрипта */
  trigger?: boolean;
  /** Ставится только в конец скрипта */
  terminal?: boolean;
  /** Блок-скобка */
  container?: boolean;
}

const none = { kind: 'none' } as const;
const num = (min: number, max: number, def: number) => ({ kind: 'number', min, max, def }) as const;

export const BLOCK_DEFS: BlockDef[] = [
  { type: 'START_FLAG', category: 'events', param: none, trigger: true },
  { type: 'START_TAP', category: 'events', param: none, trigger: true },
  { type: 'START_BUMP', category: 'events', param: none, trigger: true },
  { type: 'START_MESSAGE', category: 'events', param: { kind: 'color', def: 0 }, trigger: true },
  { type: 'SEND_MESSAGE', category: 'events', param: { kind: 'color', def: 0 } },

  { type: 'MOVE_RIGHT', category: 'motion', param: num(1, 20, 1) },
  { type: 'MOVE_LEFT', category: 'motion', param: num(1, 20, 1) },
  { type: 'MOVE_UP', category: 'motion', param: num(1, 20, 1) },
  { type: 'MOVE_DOWN', category: 'motion', param: num(1, 20, 1) },
  { type: 'TURN_CW', category: 'motion', param: num(1, 12, 1) },
  { type: 'TURN_CCW', category: 'motion', param: num(1, 12, 1) },
  { type: 'HOP', category: 'motion', param: num(1, 10, 2) },
  { type: 'GO_HOME', category: 'motion', param: none },
  { type: 'RANDOM_MOVE', category: 'motion', param: num(1, 20, 2) },
  { type: 'GO_TO', category: 'motion', param: { kind: 'cell', def: 7 * 20 + 10 } },

  { type: 'SAY', category: 'looks', param: { kind: 'text', maxLength: 60, def: '' } },
  { type: 'GROW', category: 'looks', param: num(1, 10, 2) },
  { type: 'SHRINK', category: 'looks', param: num(1, 10, 2) },
  { type: 'RESET_SIZE', category: 'looks', param: none },
  { type: 'HIDE', category: 'looks', param: none },
  { type: 'SHOW', category: 'looks', param: none },
  { type: 'NEXT_FRAME', category: 'looks', param: none },

  { type: 'PLAY_SOUND', category: 'sound', param: { kind: 'sound', def: 'pop' } },
  { type: 'PLAY_RECORDING', category: 'sound', param: { kind: 'recording', def: '' } },

  { type: 'WAIT', category: 'control', param: num(1, 50, 10) },
  { type: 'WAIT_TAP', category: 'control', param: none },
  { type: 'SPEED', category: 'control', param: { kind: 'speed', def: 1 } },
  { type: 'REPEAT', category: 'control', param: num(1, 99, 4), container: true },
  { type: 'STOP', category: 'control', param: none },

  { type: 'END', category: 'end', param: none, terminal: true },
  { type: 'FOREVER', category: 'end', param: none, terminal: true },
  { type: 'GO_SCENE', category: 'end', param: { kind: 'scene', def: 2 }, terminal: true },
];

export const BLOCKS: Record<BlockType, BlockDef> = Object.fromEntries(
  BLOCK_DEFS.map((d) => [d.type, d]),
) as Record<BlockType, BlockDef>;

/** Клетка сетки из значения блока «Перейти в клетку» */
export const cellOf = (v: number) => ({ x: v % 20, y: Math.floor(v / 20) });

export const isTrigger = (t: BlockType) => !!BLOCKS[t]?.trigger;
export const isTerminal = (t: BlockType) => !!BLOCKS[t]?.terminal;

export function defaultValue(t: BlockType): number | string | undefined {
  const p = BLOCKS[t].param;
  switch (p.kind) {
    case 'none':
      return undefined;
    default:
      return p.def;
  }
}

/** Приводит значение параметра к допустимому диапазону. */
export function clampValue(t: BlockType, v: unknown): number | string | undefined {
  const p = BLOCKS[t].param;
  switch (p.kind) {
    case 'none':
      return undefined;
    case 'number': {
      const n = Math.round(Number(v));
      if (!Number.isFinite(n)) return p.def;
      return Math.min(p.max, Math.max(p.min, n));
    }
    case 'color': {
      const n = Math.round(Number(v));
      return Number.isFinite(n) && n >= 0 && n < 6 ? n : p.def;
    }
    case 'speed': {
      const n = Math.round(Number(v));
      return n === 0 || n === 1 || n === 2 ? n : p.def;
    }
    case 'scene': {
      const n = Math.round(Number(v));
      return Number.isFinite(n) && n >= 1 && n <= 6 ? n : p.def;
    }
    case 'cell': {
      const n = Math.round(Number(v));
      return Number.isFinite(n) && n >= 0 && n < 300 ? n : p.def;
    }
    case 'text':
      return typeof v === 'string' ? v.slice(0, p.maxLength) : p.def;
    case 'sound':
    case 'recording':
      return typeof v === 'string' ? v.slice(0, 64) : p.def;
  }
}
