import { create } from 'zustand';
import type { Character, Project, Scene, Script } from '../model/types';
import { createProject } from '../model/factory';

export const HISTORY_LIMIT = 50;

export interface ProjectState {
  project: Project;
  selectedCharId: string | null;
  /** Последний скрипт, с которым работали: туда добавляет клик по блоку палитры */
  lastScriptId: string | null;
  past: Project[];
  future: Project[];
  /** Есть изменения, не сохранённые в файл или облако */
  dirty: boolean;
  /** Счётчик изменений — для автосохранения */
  rev: number;
  /** id проекта в облаке, если он оттуда */
  cloudId: number | null;
  /** Номер загрузки: меняется при каждом открытии или создании проекта */
  loadId: number;

  load(p: Project, opts?: { cloudId?: number | null; dirty?: boolean }): void;
  /** Изменение с записью в историю */
  commit(fn: (p: Project) => Project): void;
  /** Изменение без записи в историю (во время перетаскивания) */
  live(fn: (p: Project) => Project): void;
  /** Записать в историю снимок, сделанный до серии live-изменений */
  pushHistory(before: Project): void;
  undo(): void;
  redo(): void;
  select(charId: string | null): void;
  setLastScript(id: string | null): void;
  markSaved(cloudId?: number | null): void;
}

function fixSelection(p: Project, sel: string | null): string | null {
  const scene = p.scenes.find((s) => s.id === p.activeSceneId) ?? p.scenes[0];
  if (sel && scene.characters.some((c) => c.id === sel)) return sel;
  return scene.characters[0]?.id ?? null;
}

export const useProject = create<ProjectState>((set, get) => ({
  project: createProject(''),
  selectedCharId: null,
  lastScriptId: null,
  past: [],
  future: [],
  dirty: false,
  rev: 0,
  cloudId: null,
  loadId: 0,

  load(p, opts) {
    set({
      project: p,
      selectedCharId: fixSelection(p, null),
      lastScriptId: null,
      past: [],
      future: [],
      dirty: opts?.dirty ?? false,
      cloudId: opts?.cloudId ?? null,
      rev: get().rev + 1,
      loadId: get().loadId + 1,
    });
  },

  commit(fn) {
    const before = get().project;
    const after = fn(before);
    if (after === before) return;
    set((s) => ({
      project: after,
      past: [...s.past, before].slice(-HISTORY_LIMIT),
      future: [],
      dirty: true,
      rev: s.rev + 1,
      selectedCharId: fixSelection(after, s.selectedCharId),
    }));
  },

  live(fn) {
    const before = get().project;
    const after = fn(before);
    if (after === before) return;
    set((s) => ({ project: after, selectedCharId: fixSelection(after, s.selectedCharId) }));
  },

  pushHistory(before) {
    set((s) => ({
      past: [...s.past, before].slice(-HISTORY_LIMIT),
      future: [],
      dirty: true,
      rev: s.rev + 1,
    }));
  },

  undo() {
    const { past, project, future, selectedCharId } = get();
    if (!past.length) return;
    const prev = past[past.length - 1];
    set({
      project: prev,
      past: past.slice(0, -1),
      future: [project, ...future].slice(0, HISTORY_LIMIT),
      dirty: true,
      rev: get().rev + 1,
      selectedCharId: fixSelection(prev, selectedCharId),
    });
  },

  redo() {
    const { past, project, future, selectedCharId } = get();
    if (!future.length) return;
    const next = future[0];
    set({
      project: next,
      past: [...past, project].slice(-HISTORY_LIMIT),
      future: future.slice(1),
      dirty: true,
      rev: get().rev + 1,
      selectedCharId: fixSelection(next, selectedCharId),
    });
  },

  select(charId) {
    set({ selectedCharId: charId });
  },
  setLastScript(id) {
    set({ lastScriptId: id });
  },
  markSaved(cloudId) {
    set((s) => ({ dirty: false, cloudId: cloudId === undefined ? s.cloudId : cloudId }));
  },
}));

// ───────── Помощники неизменяемых обновлений ─────────

export function activeScene(p: Project): Scene {
  return p.scenes.find((s) => s.id === p.activeSceneId) ?? p.scenes[0];
}

export function mapScene(p: Project, sceneId: string, fn: (s: Scene) => Scene): Project {
  return { ...p, scenes: p.scenes.map((s) => (s.id === sceneId ? fn(s) : s)) };
}

export function mapActiveScene(p: Project, fn: (s: Scene) => Scene): Project {
  return mapScene(p, activeScene(p).id, fn);
}

export function mapChar(p: Project, charId: string, fn: (c: Character) => Character): Project {
  return {
    ...p,
    scenes: p.scenes.map((s) =>
      s.characters.some((c) => c.id === charId)
        ? { ...s, characters: s.characters.map((c) => (c.id === charId ? fn(c) : c)) }
        : s,
    ),
  };
}

export function mapScript(p: Project, charId: string, scriptId: string, fn: (s: Script) => Script | null): Project {
  return mapChar(p, charId, (c) => ({
    ...c,
    scripts: c.scripts.flatMap((s) => {
      if (s.id !== scriptId) return [s];
      const r = fn(s);
      return r && r.blocks.length ? [r] : [];
    }),
  }));
}

export function findChar(p: Project, charId: string | null): Character | undefined {
  if (!charId) return undefined;
  for (const s of p.scenes) {
    const c = s.characters.find((x) => x.id === charId);
    if (c) return c;
  }
  return undefined;
}

/** Хук: текущий выбранный персонаж */
export function useSelectedChar(): Character | undefined {
  return useProject((s) => findChar(s.project, s.selectedCharId));
}

export function useActiveScene(): Scene {
  return useProject((s) => activeScene(s.project));
}
