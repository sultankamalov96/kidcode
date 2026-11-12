// Связывает интерпретатор с редактором: цикл requestAnimationFrame и синхронизация со стором.
import { useSyncExternalStore } from 'react';
import { Interpreter } from '../interpreter';
import { audioPort } from '../audio';
import { characterSize } from '../library';
import { activeScene, useProject } from '../store/project';
import { setActiveScene } from '../store/actions';
import { useUi } from '../store/ui';
import type { StartState } from '../model/types';

export const interp = new Interpreter({
  getProject: () => useProject.getState().project,
  audio: audioPort,
  sizeOf: characterSize,
  onSceneChange: (id) => setActiveScene(id),
});

const listeners = new Set<() => void>();
let lastVersion = -1;
let lastTime = 0;
let frameHandle = 0;

function notify() {
  for (const l of listeners) l();
}

function loop(now: number) {
  const dt = lastTime ? (now - lastTime) / 1000 : 0;
  lastTime = now;
  if (interp.isRunning()) interp.step(dt);
  const running = interp.isRunning();
  if (useUi.getState().running !== running) useUi.getState().setRunning(running);
  if (interp.version !== lastVersion) {
    lastVersion = interp.version;
    notify();
  }
  frameHandle = requestAnimationFrame(loop);
}

let started = false;
export function startRuntime() {
  if (started) return;
  started = true;
  const starts = new Map<string, StartState>();
  const sync = () => {
    const scene = activeScene(useProject.getState().project);
    if (interp.sceneId !== scene.id) {
      interp.setScene(scene);
    } else {
      interp.syncScene(scene);
    }
    // Стартовая позиция поменялась (перетаскивание, отмена) — персонаж встаёт туда, если сцена не играет
    for (const c of scene.characters) {
      const prev = starts.get(c.id);
      if (prev && prev !== c.start && !interp.isRunning()) interp.resetSprite(c);
      starts.set(c.id, c.start);
    }
  };
  sync();
  useProject.subscribe((s, prev) => {
    if (s.project !== prev.project) sync();
  });
  frameHandle = requestAnimationFrame(loop);
}

export function stopRuntime() {
  cancelAnimationFrame(frameHandle);
  started = false;
}

/** Подписка компонента на кадры интерпретатора */
export function useRuntimeVersion(): number {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => interp.version,
  );
}

export function greenFlag() {
  interp.greenFlag();
}
export function stopAll() {
  interp.stopAll();
}
