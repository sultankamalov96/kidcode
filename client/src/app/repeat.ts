// Режим «Повтори»: у ученика те же персонажи и фоны, но без скриптов; образец можно только смотреть.
import { create } from 'zustand';
import type { Project } from '../model/types';
import { t } from '../i18n';

interface RepeatState {
  sample: Project | null;
  playerOpen: boolean;
}

export const useRepeat = create<RepeatState>(() => ({ sample: null, playerOpen: false }));

/** Проект ученика: всё, кроме скриптов */
export function stripScripts(p: Project): Project {
  return {
    ...p,
    title: t('repeat.titlePrefix') + (p.title || ''),
    scenes: p.scenes.map((s) => ({ ...s, characters: s.characters.map((c) => ({ ...c, scripts: [] })) })),
  };
}

export function startRepeat(sample: Project): Project {
  useRepeat.setState({ sample, playerOpen: true });
  return stripScripts(sample);
}

export function endRepeat() {
  useRepeat.setState({ sample: null, playerOpen: false });
}
