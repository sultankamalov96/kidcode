import { Modal } from '../Modal';
import { Icon } from '../Icon';
import { useT } from '../../i18n';
import { useUi } from '../../store/ui';
import { useProject } from '../../store/project';
import { newProject } from '../../app/session';
import type { AutosaveRecord } from '../../storage/idb';
import { SceneThumb } from '../ScenePanel';
import { useRepeat } from '../../app/repeat';

export function Restore() {
  const t = useT();
  const ui = useUi();
  const rec = ui.modalArg as AutosaveRecord;
  return (
    <Modal title={t('restore.title')} onClose={() => { newProject(); ui.close(); }}>
      <div className="restore">
        <div className="restore-thumb"><SceneThumb scene={rec.project.scenes[0]} /></div>
        <p>{t('restore.text', { title: rec.project.title || t('project.untitled'), date: new Date(rec.savedAt).toLocaleString() })}</p>
      </div>
      <div className="row center">
        <button className="btn big" onClick={() => { newProject(); ui.open('templates'); }}><Icon name="plus" /> {t('restore.new')}</button>
        <button className="btn big primary" onClick={() => { useProject.getState().load(rec.project, { dirty: rec.dirty }); if (rec.sample) useRepeat.setState({ sample: rec.sample }); ui.close(); }}>
          <Icon name="play" /> {t('restore.continue')}
        </button>
      </div>
    </Modal>
  );
}
