// Жизненный цикл проекта: автосохранение, восстановление, предупреждение при закрытии вкладки.
import { useProject } from '../store/project';
import { createCharacter, createProject } from '../model/factory';
import { clearAutosave, loadAutosave, saveAutosave, type AutosaveRecord } from '../storage/idb';
import { t } from '../i18n';
import { getLibItem, libName } from '../library';
import { useLang } from '../i18n';

export const AUTOSAVE_DELAY = 2000;

export function newProject() {
  const lang = useLang.getState().lang;
  const first = getLibItem('cat');
  const ch = first ? createCharacter(libName(first.names, lang), { type: 'library', id: 'cat' }, 4, 9) : undefined;
  const p = createProject(t('project.untitled'), ch);
  p.scenes[0].background = { type: 'library', id: 'jailoo' };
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
      void saveAutosave({ project: st.project, savedAt: Date.now(), dirty: st.dirty }).catch(() => {});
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
