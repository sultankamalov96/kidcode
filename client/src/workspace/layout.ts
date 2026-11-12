// Геометрия цепочек. Блоки стоят в ряд слева направо, у «Повторить» скобка поднимается над вложенными.
import type { Block } from '../model/types';
import type { Path } from '../model/tree';

export const BW = 64; // ширина тела блока
export const BH = 60; // высота тела блока
export const TAB = 8; // выступ справа
export const PILL_H = 26; // кружок параметра под блоком
export const REP_LEFT = 48; // левая стойка «Повторить»: на ней иконка и кружок числа
export const REP_RIGHT = 16;
export const REP_TOP = 24;
export const REP_MIN_INNER = 56;
export const TOTAL_H = BH + PILL_H / 2 + 4;

export interface Item {
  block: Block;
  path: Path;
  x: number;
  w: number;
  /** На сколько скобка поднимается над рядом */
  rise: number;
  innerW?: number;
}

export interface Slot {
  parent: Path;
  index: number;
  /** Где окажется левый край вставленной цепочки, относительно начала скрипта */
  x: number;
  /** Подъём (для вложенных рядов слоты на том же уровне) */
  depth: number;
}

export interface Layout {
  items: Item[];
  width: number;
  rise: number;
  slots: Slot[];
}

function layoutList(blocks: Block[], x0: number, parent: Path, out: Layout, withSlots: boolean): { width: number; rise: number } {
  let x = x0;
  let rise = 0;
  blocks.forEach((b, i) => {
    const path = [...parent, i];
    if (withSlots) out.slots.push({ parent, index: i, x, depth: parent.length });
    if (b.type === 'REPEAT') {
      const innerStart = x + REP_LEFT;
      const inner = layoutList(b.children ?? [], innerStart, path, out, withSlots);
      const innerW = Math.max(REP_MIN_INNER, inner.width);
      if (withSlots && (b.children ?? []).length === 0) {
        out.slots.push({ parent: path, index: 0, x: innerStart, depth: path.length });
      } else if (withSlots) {
        out.slots.push({ parent: path, index: (b.children ?? []).length, x: innerStart + inner.width, depth: path.length });
      }
      const w = REP_LEFT + innerW + REP_RIGHT;
      const r = inner.rise + REP_TOP;
      out.items.push({ block: b, path, x, w, rise: r, innerW });
      rise = Math.max(rise, r);
      x += w;
    } else {
      out.items.push({ block: b, path, x, w: BW, rise: 0 });
      x += BW;
    }
  });
  if (withSlots && parent.length === 0) out.slots.push({ parent, index: blocks.length, x, depth: 0 });
  return { width: x - x0, rise };
}

export function layoutChain(blocks: Block[], withSlots = false): Layout {
  const out: Layout = { items: [], width: 0, rise: 0, slots: [] };
  const r = layoutList(blocks, 0, [], out, withSlots);
  out.width = r.width;
  out.rise = r.rise;
  // «Повторить» рисуем раньше вложенных, чтобы скобка была под ними
  out.items.sort((a, b) => a.path.length - b.path.length);
  return out;
}
