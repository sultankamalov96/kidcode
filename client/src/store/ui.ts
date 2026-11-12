import { create } from 'zustand';

export type ModalName =
  | null
  | 'addCharacter' | 'editCharacter' | 'background' | 'paint' | 'text' | 'save' | 'open'
  | 'cloudAuth' | 'cloudProjects' | 'videos' | 'feedback' | 'recorder' | 'confirm' | 'restore' | 'param' | 'templates' | 'share';

export interface PaintTarget {
  kind: 'character' | 'background' | 'newCharacter';
  charId?: string;
  /** Какой кадр рисуем (0 — основной) */
  frame?: number;
  initial?: string | null;
}

export interface ConfirmRequest {
  text: string;
  icon?: string;
  onYes: () => void;
}

interface UiState {
  modal: ModalName;
  modalArg: unknown;
  paint: PaintTarget | null;
  confirm: ConfirmRequest | null;
  showGrid: boolean;
  presentation: boolean;
  toast: { key: string; kind: 'info' | 'error'; params?: Record<string, string | number> } | null;
  running: boolean;
  open(m: ModalName, arg?: unknown): void;
  close(): void;
  openPaint(t: PaintTarget): void;
  closePaint(): void;
  ask(c: ConfirmRequest): void;
  closeConfirm(): void;
  toggleGrid(): void;
  setPresentation(v: boolean): void;
  showToast(key: string, kind?: 'info' | 'error', params?: Record<string, string | number>): void;
  setRunning(v: boolean): void;
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;

export const useUi = create<UiState>((set) => ({
  modal: null,
  modalArg: null,
  paint: null,
  confirm: null,
  showGrid: false,
  presentation: false,
  toast: null,
  running: false,
  open: (m, arg) => set({ modal: m, modalArg: arg ?? null }),
  close: () => set({ modal: null, modalArg: null }),
  openPaint: (t) => set({ paint: t }),
  closePaint: () => set({ paint: null }),
  ask: (c) => set({ confirm: c }),
  closeConfirm: () => set({ confirm: null }),
  toggleGrid: () => set((s) => ({ showGrid: !s.showGrid })),
  setPresentation: (v) => set({ presentation: v }),
  showToast: (key, kind = 'info', params) => {
    clearTimeout(toastTimer);
    set({ toast: { key, kind, params } });
    toastTimer = setTimeout(() => set({ toast: null }), 3500);
  },
  setRunning: (v) => set({ running: v }),
}));
