// Чистые операции над цепочками блоков. Не мутируют аргументы.
import { BLOCKS } from './blocks';
import type { Block, Script } from './types';
import { MAX_REPEAT_DEPTH } from './types';

/** Место в скрипте: индексы по уровням. [2] — третий блок; [2, 0] — первый блок внутри «Повторить» №3 */
export type Path = number[];

export function getList(blocks: Block[], parent: Path): Block[] | null {
  let list = blocks;
  for (const i of parent) {
    const b = list[i];
    if (!b || !b.children) return null;
    list = b.children;
  }
  return list;
}

/** Заменить список по пути parent, копируя только ветку */
function setList(blocks: Block[], parent: Path, fn: (l: Block[]) => Block[]): Block[] {
  if (parent.length === 0) return fn(blocks);
  const [i, ...rest] = parent;
  const copy = blocks.slice();
  const b = copy[i];
  copy[i] = { ...b, children: setList(b.children ?? [], rest, fn) };
  return copy;
}

/** Отрезать блок по пути и все блоки правее. */
export function cutTail(blocks: Block[], path: Path): { rest: Block[]; tail: Block[] } {
  const parent = path.slice(0, -1);
  const idx = path[path.length - 1];
  let tail: Block[] = [];
  const rest = setList(blocks, parent, (l) => {
    tail = l.slice(idx);
    return l.slice(0, idx);
  });
  return { rest, tail };
}

export function insertAt(blocks: Block[], parent: Path, index: number, chain: Block[]): Block[] {
  return setList(blocks, parent, (l) => [...l.slice(0, index), ...chain, ...l.slice(index)]);
}

export function findPath(blocks: Block[], id: string, prefix: Path = []): Path | null {
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.id === id) return [...prefix, i];
    if (b.children) {
      const p = findPath(b.children, id, [...prefix, i]);
      if (p) return p;
    }
  }
  return null;
}

export function updateBlock(blocks: Block[], id: string, fn: (b: Block) => Block): Block[] {
  return blocks.map((b) => {
    if (b.id === id) return fn(b);
    if (b.children) {
      const ch = updateBlock(b.children, id, fn);
      if (ch !== b.children) return { ...b, children: ch };
    }
    return b;
  });
}

/** Глубина вложенности «Повторить» внутри цепочки (0 — без повторов) */
export function repeatDepth(chain: Block[]): number {
  let d = 0;
  for (const b of chain) if (b.children) d = Math.max(d, 1 + repeatDepth(b.children));
  return d;
}

/**
 * Можно ли вставить цепочку в список parent на позицию index.
 * Правила: события только в начало скрипта, красные только в конец, внутри «Повторить» ни тех ни других,
 * не больше 3 уровней «Повторить».
 */
export function canInsert(blocks: Block[], parent: Path, index: number, chain: Block[]): boolean {
  const list = getList(blocks, parent);
  if (!list || chain.length === 0) return false;
  const inside = parent.length > 0;
  const triggerIdx = chain.findIndex((b) => BLOCKS[b.type].trigger);
  const termIdx = chain.findIndex((b) => BLOCKS[b.type].terminal);

  if (inside && (triggerIdx >= 0 || termIdx >= 0)) return false;
  if (parent.length + repeatDepth(chain) > MAX_REPEAT_DEPTH) return false;
  // Событие в цепочке может быть только первым, и вставлять такую цепочку можно только в самое начало
  if (triggerIdx > 0) return false;
  if (triggerIdx === 0 && index !== 0) return false;
  if (index === 0 && list.length > 0 && BLOCKS[list[0].type].trigger && triggerIdx !== 0 && !inside) {
    // Перед событием ставить нельзя
    return false;
  }
  if (triggerIdx === 0 && list.length > 0 && BLOCKS[list[0].type].trigger) return false;
  // Конечный блок только последним в цепочке и только в конец скрипта
  if (termIdx >= 0 && termIdx !== chain.length - 1) return false;
  if (termIdx >= 0 && index !== list.length) return false;
  // Если в скрипте уже есть конечный блок, после него ничего ставить нельзя
  if (!inside && list.length > 0 && BLOCKS[list[list.length - 1].type].terminal && index === list.length) return false;
  return true;
}

/** Копия скрипта/цепочки с новыми id делается в factory.cloneBlock */
export function scriptWithBlocks(s: Script, blocks: Block[]): Script {
  return { ...s, blocks };
}
