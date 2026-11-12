import { useMemo } from 'react';
import { Modal } from '../Modal';
import { useLang, useT } from '../../i18n';
import { useUi } from '../../store/ui';
import { TEMPLATES, buildTemplate } from '../../templates';
import { newProject } from '../../app/session';
import { SceneThumb } from '../ScenePanel';

export function Templates() {
  const t = useT();
  const ui = useUi();
  const lang = useLang((s) => s.lang);
  const previews = useMemo(() => TEMPLATES.map((tp) => ({ tp, p: buildTemplate(tp.id, lang) })), [lang]);
  return (
    <Modal title={t('tpl.title')} onClose={ui.close} wide>
      <div className="tpl-grid">
        {previews.map(({ tp, p }) => (
          <button key={tp.id} className="tpl-card" onClick={() => { newProject(tp.id); ui.close(); }}>
            <SceneThumb scene={p.scenes[0]} />
            <span className="tpl-title">{t(tp.titleKey)}</span>
            <span className="tpl-desc">{t(tp.descKey)}</span>
          </button>
        ))}
      </div>
    </Modal>
  );
}
