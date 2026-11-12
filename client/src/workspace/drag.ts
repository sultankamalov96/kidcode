// Перетаскивание блоков. Pointer Events: мышь и касание обрабатываются одним кодом.
import { create } from 'zustand';
import type { Block, BlockType, Project } from '../model/types';
import { createBlock } from '../model/factory';
import { uid } from '../model/ids';
import { canInsert, cutTail, insertAt, type Path } from '../model/tree';
import { layoutChain } from './layout';
import { activeScene, mapChar, mapScript, useProject } from '../store/project';
import { appendFromPalette, copyChainToCharacter } from '../store/actions';
import { interp } from '../stage/runtime';
import { useUi } from '../store/ui';
import { speakKey } from '../audio/voice';
import { useLang } from '../i18n';

/** Долгое нажатие на блок без движения — блок называет себя вслух */
export const LONG_PRESS_MS = 600;

export const SNAP_DISTANCE = 30;
const DRAG_THRESHOLD = 6;

export interface Snap {
  scriptId: string;
  parent: Path;
  index: number;
  /** Координаты места стыковки в рабочей области */
  x: number;
  y: number;
  /** x внутри скрипта для отметки */
  localX: number;
}

interface DragState {
  chain: Block[] | null;
  x: number;
  y: number;
  grabX: number;
  grabY: number;
  snap: Snap | null;
  overPalette: boolean;
  overChar: string | null;
  /** Блок, который сейчас озвучивается */
  speaking: BlockType | null;
}

export const useDrag = create<DragState>(() => ({
  chain: null,
  x: 0,
  y: 0,
  grabX: 0,
  grabY: 0,
  snap: null,
  overPalette: false,
  overChar: null,
  speaking: null,
}));

let workspaceEl: HTMLElement | null = null;
export function registerWorkspace(el: HTMLElement | null) {
  workspaceEl = el;
}

type Source =
  | { kind: 'palette'; type: BlockType }
  | { kind: 'workspace'; charId: string; scriptId: string; path: Path; param: boolean };

interface Pending {
  src: Source;
  startX: number;
  startY: number;
  /** Смещение указателя от левого верхнего угла блока (ряда) */
  grabX: number;
  grabY: number;
  started: boolean;
  before: Project | null;
  charId: string;
  pointerId: number;
  timer?: ReturnType<typeof setTimeout>;
  spoke: boolean;
}

let pending: Pending | null = null;

export function beginPointer(e: React.PointerEvent, src: Source, anchor: { left: number; top: number }) {
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  const charId = useProject.getState().selectedCharId;
  if (!charId) return;
  const r = anchor;
  pending = {
    src,
    startX: e.clientX,
    startY: e.clientY,
    grabX: e.clientX - r.left,
    grabY: Math.max(0, e.clientY - r.top),
    started: false,
    before: null,
    charId,
    pointerId: e.pointerId,
    spoke: false,
  };
  const p = pending;
  const type = blockTypeOf(src);
  if (type) {
    p.timer = setTimeout(() => {
      if (pending !== p || p.started) return;
      p.spoke = true;
      useDrag.setState({ speaking: type });
      void speakKey('block.' + type, useLang.getState().lang);
      setTimeout(() => useDrag.getState().speaking === type && useDrag.setState({ speaking: null }), 1500);
    }, LONG_PRESS_MS);
  }
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancel);
}

function blockTypeOf(src: Source): BlockType | null {
  if (src.kind === 'palette') return src.type;
  const ch = activeScene(useProject.getState().project).characters.find((c) => c.id === src.charId);
  let list = ch?.scripts.find((s) => s.id === src.scriptId)?.blocks ?? [];
  let b: Block | undefined;
  for (const i of src.path) {
    b = list[i];
    list = b?.children ?? [];
  }
  return b?.type ?? null;
}

function cleanup() {
  if (pending?.timer) clearTimeout(pending.timer);
  window.removeEventListener('pointermove', onMove);
  window.removeEventListener('pointerup', onUp);
  window.removeEventListener('pointercancel', onCancel);
  pending = null;
  useDrag.setState({ chain: null, snap: null, overPalette: false, overChar: null });
}

function start(p: Pending): boolean {
  const store = useProject.getState();
  p.before = store.project;
  if (p.src.kind === 'palette') {
    useDrag.setState({ chain: [createBlock(p.src.type)], grabX: p.grabX, grabY: p.grabY });
    return true;
  }
  const { charId, scriptId, path } = p.src;
  const ch = activeScene(store.project).characters.find((c) => c.id === charId);
  const sc = ch?.scripts.find((s) => s.id === scriptId);
  if (!sc) return false;
  const { rest, tail } = cutTail(sc.blocks, path);
  if (!tail.length) return false;
  // Хватать можно за любой блок: смещение считаем от левого края захваченного блока
  store.live((pr) => mapScript(pr, charId, scriptId, (s) => ({ ...s, blocks: rest })));
  useDrag.setState({ chain: tail, grabX: p.grabX, grabY: p.grabY });
  return true;
}

function onMove(e: PointerEvent) {
  const p = pending;
  if (!p || e.pointerId !== p.pointerId) return;
  if (!p.started) {
    if (Math.hypot(e.clientX - p.startX, e.clientY - p.startY) < DRAG_THRESHOLD) return;
    if (p.timer) clearTimeout(p.timer);
    if (!start(p)) {
      cleanup();
      return;
    }
    p.started = true;
  }
  e.preventDefault();
  const chain = useDrag.getState().chain!;
  const hit = document.elementFromPoint(e.clientX, e.clientY);
  const overPalette = !!hit?.closest('[data-drop="palette"]');
  const charCard = hit?.closest('[data-drop-char]') as HTMLElement | null;
  const overChar = charCard?.dataset.dropChar && charCard.dataset.dropChar !== p.charId ? charCard.dataset.dropChar : null;
  const snap = overPalette || overChar ? null : findSnap(chain, e.clientX - p.grabX, e.clientY - p.grabY, p.charId);
  useDrag.setState({ x: e.clientX, y: e.clientY, snap, overPalette, overChar });
}

/** Ближайшее допустимое место стыковки */
function findSnap(chain: Block[], left: number, top: number, charId: string): Snap | null {
  if (!workspaceEl) return null;
  const outer = workspaceEl.parentElement!.getBoundingClientRect();
  if (left + 20 < outer.left || left > outer.right || top + 40 < outer.top || top > outer.bottom) return null;
  const r = workspaceEl.getBoundingClientRect();
  const cx = left - r.left;
  const cy = top - r.top;
  const chainW = layoutChain(chain).width;
  const ch = activeScene(useProject.getState().project).characters.find((c) => c.id === charId);
  if (!ch) return null;
  let best: Snap | null = null;
  let bestD = SNAP_DISTANCE;
  for (const sc of ch.scripts) {
    const lay = layoutChain(sc.blocks, true);
    for (const sl of lay.slots) {
      const front = sl.parent.length === 0 && sl.index === 0;
      const sx = sc.x + (front ? -chainW : sl.x);
      const sy = sc.y;
      const d = Math.hypot(cx - sx, cy - sy);
      if (d < bestD && canInsert(sc.blocks, sl.parent, sl.index, chain)) {
        bestD = d;
        best = { scriptId: sc.id, parent: sl.parent, index: sl.index, x: sx, y: sy, localX: front ? 0 : sl.x };
      }
    }
  }
  return best;
}

function onUp(e: PointerEvent) {
  const p = pending;
  if (!p || e.pointerId !== p.pointerId) return;
  if (!p.started) {
    // После озвучки отпускание пальца не добавляет блок и не запускает скрипт
    if (!p.spoke) click(p);
    cleanup();
    return;
  }
  const d = useDrag.getState();
  const chain = d.chain!;
  const store = useProject.getState();
  const before = p.before!;
  const charId = p.charId;

  if (d.overPalette) {
    // Удаление: цепочка уже вырезана
    if (p.src.kind === 'workspace') store.pushHistory(before);
  } else if (d.overChar) {
    // Копия другому персонажу; у исходного всё остаётся на месте
    store.live(() => before);
    copyChainToCharacter(d.overChar, chain);
    useUi.getState().showToast('toast.scriptCopied');
  } else if (d.snap) {
    const s = d.snap;
    const chainW = layoutChain(chain).width;
    const front = s.parent.length === 0 && s.index === 0;
    store.live((pr) =>
      mapScript(pr, charId, s.scriptId, (sc) => ({
        ...sc,
        x: front ? sc.x - chainW : sc.x,
        blocks: insertAt(sc.blocks, s.parent, s.index, chain),
      })),
    );
    store.pushHistory(before);
    store.setLastScript(s.scriptId);
  } else if (workspaceEl && insideWorkspace(e.clientX, e.clientY)) {
    const r = workspaceEl.getBoundingClientRect();
    const lay = layoutChain(chain);
    const x = Math.max(4, e.clientX - p.grabX - r.left);
    const y = Math.max(lay.rise + 8, e.clientY - p.grabY - r.top);
    const id = uid('sc');
    store.live((pr) => mapChar(pr, charId, (c) => ({ ...c, scripts: [...c.scripts, { id, x, y, blocks: chain }] })));
    store.pushHistory(before);
    store.setLastScript(id);
  } else {
    // Отпустили мимо — всё как было
    store.live(() => before);
  }
  cleanup();
}

function insideWorkspace(x: number, y: number): boolean {
  const outer = workspaceEl?.parentElement?.getBoundingClientRect();
  return !!outer && x >= outer.left && x <= outer.right && y >= outer.top && y <= outer.bottom;
}

function onCancel(e: PointerEvent) {
  const p = pending;
  if (!p || e.pointerId !== p.pointerId) return;
  if (p.started && p.before) useProject.getState().live(() => p.before!);
  cleanup();
}

function click(p: Pending) {
  if (p.src.kind === 'palette') {
    appendFromPalette(p.charId, p.src.type);
    return;
  }
  const { charId, scriptId, path, param } = p.src;
  useProject.getState().setLastScript(scriptId);
  if (param) {
    const ch = activeScene(useProject.getState().project).characters.find((c) => c.id === charId);
    const sc = ch?.scripts.find((s) => s.id === scriptId);
    let list = sc?.blocks ?? [];
    let block: Block | undefined;
    for (const i of path) {
      block = list[i];
      list = block?.children ?? [];
    }
    if (block) useUi.getState().open('param', { charId, scriptId, blockId: block.id });
    return;
  }
  // Клик по скрипту запускает только его
  interp.runScript(charId, scriptId);
}
