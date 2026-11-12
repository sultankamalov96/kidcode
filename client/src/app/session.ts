// Жизненный цикл проекта: автосохранение, восстановление, предупреждение при закрытии вкладки.
import { useProject } from '../store/project';
import { buildTemplate } from '../templates';
import { endRepeat, useRepeat } from './repeat';
import { clearAutosave, loadAutosave, saveAutosave, type AutosaveRecord } from '../storage/idb';
import { useLang } from '../i18n';

export const AUTOSAVE_DELAY = 2000;

/** Новый проект из заготовки; по умолчанию — пустой с котом */
export function newProject(templateId = 'empty') {
  endRepeat();
  const p = buildTemplate(templateId, useLang.getState().lang);
  useProject.getState().load(p);
  void clearAutosave();
}

let timer: ReturnType<typeof setTimeout> | undefined;
let installed = false;

export function installSession() {
  if (installed) return;
  installed = true;
  // Через 2 секунды после каждого изменения — в IndexedDB
  useProject.subscribe((s, prev) => {
    if (s.rev === prev.rev && s.dirty === prev.dirty) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      const st = useProject.getState();
      const sample = useRepeat.getState().sample;
      void saveAutosave({ project: st.project, savedAt: Date.now(), dirty: st.dirty, ...(sample ? { sample } : {}) }).catch(() => {});
    }, AUTOSAVE_DELAY);
  });
  window.addEventListener('beforeunload', (e) => {
    if (useProject.getState().dirty) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
}

export async function findRestorable(): Promise<AutosaveRecord | null> {
  const r = await loadAutosave();
  if (!r) return null;
  const hasContent = r.project.scenes.some((s) => s.characters.length > 0 || s.texts.length > 0);
  return hasContent ? r : null;
}

/** Ссылка учителя: ?share=<токен>[&mode=repeat]. Возвращает токен и режим, а адрес очищает. */
export function takeShareParams(): { token: string; mode: 'copy' | 'repeat' } | null {
  const q = new URLSearchParams(location.search);
  const token = q.get('share');
  if (!token || !/^[a-f0-9]{32}$/.test(token)) return null;
  const mode = q.get('mode') === 'repeat' ? 'repeat' : 'copy';
  history.replaceState(null, '', location.pathname);
  return { token, mode };
}

/** Параметры ссылки снимаются один раз при загрузке страницы */
export const INITIAL_SHARE = typeof location !== 'undefined' ? takeShareParams() : null;
