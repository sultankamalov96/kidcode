// Автосохранение в IndexedDB. Хранится одна запись — текущий проект.
import type { Project } from '../model/types';
import { validateProject } from '../model/validate';

const DB = 'kidcode';
const STORE = 'autosave';
const KEY = 'current';

export interface AutosaveRecord {
  project: Project;
  savedAt: number;
  /** Есть изменения, не сохранённые в файл или облако */
  dirty: boolean;
  /** Образец задания «Повтори», если ученик его выполняет */
  sample?: Project;
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('no idb'));
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const r = fn(t.objectStore(STORE));
    t.oncomplete = () => { db.close(); resolve(r.result); };
    t.onerror = () => { db.close(); reject(t.error); };
  });
}

export async function saveAutosave(rec: AutosaveRecord): Promise<void> {
  await tx('readwrite', (s) => s.put(rec, KEY));
}

export async function loadAutosave(): Promise<AutosaveRecord | null> {
  try {
    const r = (await tx('readonly', (s) => s.get(KEY))) as AutosaveRecord | undefined;
    if (!r) return null;
    let sample: Project | undefined;
    try { sample = r.sample ? validateProject(r.sample) : undefined; } catch { sample = undefined; }
    return { ...r, project: validateProject(r.project), sample };
  } catch {
    return null;
  }
}

export async function clearAutosave(): Promise<void> {
  try { await tx('readwrite', (s) => s.delete(KEY)); } catch { /* */ }
}
